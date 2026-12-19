import {
  errorMessage,
  HttpError,
  num,
  StudioClient,
  StudioError,
} from "./remote";
import {
  JobChanged,
  mergeProgress,
  readHardware,
  readTraining,
  running,
  type Hardware,
  type Training,
} from "./training";
import type { Bookmark } from "./bookmarks";

export type LogEntry = {
  label: string;
  body: string;
  kind: "step" | "note" | "warning";
};
export const figure = (v?: number) =>
  v === undefined
    ? "—"
    : Math.abs(v) > 0 && Math.abs(v) < 0.001
      ? v.toExponential(2)
      : String(Number(v.toFixed(4)));
export const duration = (v?: number) => {
  if (v === undefined || v < 0) return "—";
  const n = Math.round(v);
  return (
    (n >= 3600 ? Math.floor(n / 3600) + "h " : "") +
    (n >= 60 ? (Math.floor(n / 60) % 60) + "m " : "") +
    (n % 60) +
    "s"
  );
};
export class Monitor {
  hardware?: Hardware;
  hardwareRead = false;
  hardwareError = "";
  logs: LogEntry[] = [];
  tab = 0;
  scroll = 0;
  paused = false;
  stream = false;
  warning = "";
  notice = "";
  confirming = false;
  stopping = false;
  lastUpdate = Date.now();
  retryAt = 0;
  private current?: AbortController;
  private timers = new Set<ReturnType<typeof setTimeout>>();
  private cursor?: number;
  private lastSaved = 0;
  private seenWarnings = new Set<string>();
  private savedTab = -1;
  private savedStep?: number;
  private lastLogged = -1;
  private lastMessage = "";
  private lastJob = "";
  private latest = 0;
  private connecting = false;
  private feed?: AbortController;
  private reconnectAt = 0;
  private verifyAfter = 0;

  constructor(
    public data: Training,
    private changed: () => void = () => {},
    private save: (
      job: string,
      step: number | undefined,
      tab: number,
    ) => void = () => {},
    mark?: Bookmark,
  ) {
    if (mark && mark.job === data.job) {
      this.tab = mark.tab;
      this.cursor = mark.step;
      this.add(
        "↩",
        "Reconnected" +
          (mark.step !== undefined ? " from step " + mark.step : "") +
          ".",
      );
    }
    this.record(data, true);
  }
  private add(label: string, body: string, kind: LogEntry["kind"] = "note") {
    if (!body) return;
    this.logs.push({ label, body, kind });
    if (this.scroll && this.tab === 1) this.scroll++;
    if (this.logs.length > 500) this.logs.shift();
  }
  private record(data: Training, snapshot = false) {
    if (data.message && data.message !== this.lastMessage) {
      this.add(
        data.phase,
        data.message,
        /error|fail/.test(data.phase) ? "warning" : "note",
      );
      this.lastMessage = data.message;
    }
    for (const warning of data.warnings || []) {
      if (this.seenWarnings.has(warning)) continue;
      this.seenWarnings.add(warning);
      this.add("warning", warning, "warning");
    }
    if (snapshot && data.steps) {
      // Studio can emit only the latest step when several finish between
      // events. Fill those gaps from its indexed loss history on every poll.
      const present = new Set(
        this.logs.filter((l) => l.kind === "step").map((l) => l.label),
      );
      const start = Math.max(0, data.steps.length - 200);
      for (let i = start; i < data.steps.length; i++) {
        const step = data.steps[i];
        if (
          step > 0 &&
          step < (data.step ?? Infinity) &&
          !present.has("#" + step)
        )
          this.step(
            step,
            data.history[i],
            data.rates?.length === data.history.length
              ? data.rates[i]
              : undefined,
            data.gradients?.length === data.history.length
              ? data.gradients[i]
              : undefined,
            undefined,
            true,
          );
      }
    }
    if (data.step !== undefined && data.step > 0)
      this.step(data.step, data.loss, data.lr, data.grad, data.evaluation);
  }
  private step(
    step: number,
    loss?: number,
    lr?: number,
    grad?: number,
    evaluation?: number,
    historical = false,
  ) {
    if (step <= this.lastLogged && !historical) return;
    const before =
      historical && step < this.lastLogged
        ? this.logs.findIndex(
            (l) => l.kind === "step" && Number(l.label.slice(1)) > step,
          )
        : -1;
    this.lastLogged = Math.max(this.lastLogged, step);
    this.add(
      "#" + step,
      [
        "loss " + figure(loss),
        lr !== undefined ? "lr " + figure(lr) : "",
        grad !== undefined ? "grad " + figure(grad) : "",
        evaluation !== undefined ? "eval " + figure(evaluation) : "",
      ]
        .filter(Boolean)
        .join("   ·   "),
      "step",
    );
    if (before >= 0) this.logs.splice(before, 0, this.logs.pop()!);
  }
  private update(force = false) {
    const now = Date.now();
    const { job, step } = this.data;
    if (
      job &&
      !this.data.archived &&
      (this.savedTab !== this.tab ||
        this.lastJob !== job ||
        (step !== this.savedStep && (force || now - this.lastSaved >= 5000)))
    ) {
      this.lastJob = job;
      this.lastSaved = now;
      this.savedTab = this.tab;
      try {
        this.save(job, step, this.tab);
        this.savedStep = step;
      } catch {
        this.savedTab = -1;
        this.notice = "Could not save this session. Watching in memory.";
      }
    }
    if (force || now - this.latest > 45) {
      this.latest = now;
      this.changed();
    }
  }
  selectTab(tab: number) {
    this.tab = tab;
    this.scroll = 0;
    this.update(true);
  }
  private later(ms: number, fn: () => void) {
    const timer = setTimeout(() => {
      this.timers.delete(timer);
      fn();
    }, ms);
    timer.unref();
    this.timers.add(timer);
  }
  private disconnect() {
    this.current?.abort();
    this.current = undefined;
    this.feed?.abort();
    this.feed = undefined;
    for (const timer of this.timers) clearTimeout(timer);
    this.timers.clear();
    this.stream = false;
    this.connecting = false;
    this.retryAt = 0;
  }
  close() {
    this.disconnect();
    this.update(true);
  }
  pause() {
    this.disconnect();
    this.paused = true;
    this.update(true);
  }
  start(client: StudioClient, refresh = false) {
    this.disconnect();
    this.paused = false;
    this.warning = "";
    this.confirming = false;
    this.reconnectAt = this.verifyAfter;
    this.update(true);
    if (this.data.archived) return;
    this.current = new AbortController();
    const { signal } = this.current;
    let failures = 0;
    const poll = async () => {
      const job = this.data.job;
      const timeout = AbortSignal.any([signal, AbortSignal.timeout(10000)]);
      try {
        const snapshot = await readTraining(client, timeout, job);
        if (signal.aborted) return;
        const old = this.data;
        // SSE can overtake a status request. Merge common fields without
        // replacing a new sample with an older HTTP response.
        const late =
          (snapshot.step ?? 0) < (old.step ?? 0) && running(snapshot);
        const same = snapshot.job === old.job && !!old.job;
        this.data =
          late && same
            ? {
                ...old,
                phase: snapshot.phase,
                message: snapshot.message,
                warnings: snapshot.warnings,
              }
            : same && !snapshot.archived
              ? {
                  ...snapshot,
                  startStep: snapshot.startStep ?? old.startStep,
                  tokens: snapshot.tokens ?? old.tokens,
                  tokenRate: old.tokenRate,
                  grad: snapshot.grad ?? old.grad,
                  evaluation: snapshot.evaluation ?? old.evaluation,
                  history: snapshot.history.length
                    ? snapshot.history
                    : old.history,
                  steps: snapshot.history.length ? snapshot.steps : old.steps,
                }
              : snapshot;
        if (failures) this.add("↩", "Live connection restored.");
        this.lastUpdate = Date.now();
        this.warning = "";
        this.retryAt = failures = 0;
        this.record(this.data, true);
        if (this.data.archived || (this.data.job && !running(this.data))) {
          this.disconnect();
          this.update(true);
          return;
        }
        if (running(this.data)) this.listen(client, signal);
        this.update(true);
      } catch (error) {
        if (signal.aborted) return;
        const reason = timeout.aborted ? timeout.reason : error;
        this.warning = errorMessage(reason);
        if (!failures) this.add("!", this.warning, "warning");
        if (
          reason instanceof JobChanged ||
          (reason instanceof HttpError &&
            [401, 403, 404].includes(reason.status))
        ) {
          this.pause();
          return;
        }
        failures++;
        this.retryAt =
          Date.now() + Math.min(30000, 1500 * 2 ** Math.min(5, failures - 1));
        this.update(true);
      }
      if (!signal.aborted)
        this.later(
          failures ? this.retryAt - Date.now() : this.stream ? 6000 : 2500,
          poll,
        );
    };
    const devices = async () => {
      try {
        const hw = await readHardware(
          client,
          AbortSignal.any([signal, AbortSignal.timeout(6000)]),
        );
        if (signal.aborted) return;
        this.hardware = hw;
        this.hardwareError = "";
      } catch (e) {
        if (signal.aborted) return;
        this.hardware = undefined;
        this.hardwareError = errorMessage(e);
      }
      this.hardwareRead = true;
      this.changed();
      if (!signal.aborted && (running(this.data) || !this.data.job))
        this.later(this.hardwareError ? 12000 : 2500, devices);
    };
    void devices();
    if (refresh) void poll();
    else if (running(this.data) || !this.data.job) {
      if (running(this.data)) this.listen(client, signal);
      this.later(2500, poll);
    }
  }
  private listen(client: StudioClient, signal: AbortSignal) {
    if (
      this.connecting ||
      signal.aborted ||
      !this.data.job ||
      Date.now() < this.reconnectAt
    )
      return;
    this.connecting = true;
    const job = this.data.job;
    const feed = new AbortController();
    this.feed = feed;
    let stale = setTimeout(() => feed.abort(), 35000);
    stale.unref();
    const after = this.cursor ?? this.data.step;
    const received = (kind: string, payload: unknown) => {
      if (signal.aborted || feed.signal.aborted) return true;
      const p = payload as Record<string, unknown>;
      if (!p || p.job_id !== job) return true;
      clearTimeout(stale);
      stale = setTimeout(() => feed.abort(), 35000);
      stale.unref();
      this.stream = true;
      this.lastUpdate = Date.now();
      if (kind === "error")
        this.add(
          "!",
          client.safeText(p.error || p.message) || "Progress stream ended.",
          "warning",
        );
      if (kind === "progress" || kind === "heartbeat" || kind === "complete") {
        const value = num(p.step);
        if (value !== undefined && value >= 0)
          this.cursor = Math.max(this.cursor ?? 0, value);
        this.data = mergeProgress(this.data, p);
        this.record(this.data);
        this.update();
      }
      if (kind === "complete" || kind === "error") {
        // A complete event can also indicate a stopped job. Ask Studio
        // for the authoritative phase. Give it time to persist the final
        // state before resubscribing to a stream that already ended.
        this.verifyAfter = Date.now() + 5000;
        this.later(50, () => {
          if (!signal.aborted) this.start(client, true);
        });
        return true;
      }
    };
    void client
      .progress(job, after, AbortSignal.any([signal, feed.signal]), received)
      .catch((e) => {
        if (signal.aborted) return;
        this.reconnectAt =
          Date.now() +
          (e instanceof HttpError && [404, 405].includes(e.status)
            ? 60000
            : 3000);
      })
      .finally(() => {
        clearTimeout(stale);
        if (signal.aborted) return;
        this.connecting = this.stream = false;
        this.reconnectAt = Math.max(this.reconnectAt, Date.now() + 2500);
        this.changed();
      });
  }
  async stop(client: StudioClient, signal: AbortSignal) {
    if (
      !this.data.job ||
      !running(this.data) ||
      this.stopping ||
      this.data.archived
    )
      throw new StudioError("There is no active job to stop.");
    const result = await client.json("/api/train/stop", signal, {
      save: true,
      expected_job_id: this.data.job,
    });
    if (!["idle", "stopped"].includes(result.status))
      throw new StudioError(
        "Studio did not confirm the stop. Refresh the run.",
      );
    if (!signal.aborted) {
      this.stopping = true;
      this.notice =
        client.safeText(result.message) ||
        "Stop requested. Waiting for the checkpoint.";
      this.add("save", this.notice);
      this.start(client, true);
    }
  }
}
