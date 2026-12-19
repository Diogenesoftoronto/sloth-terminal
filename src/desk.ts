import { Compare, type CompareAction } from "./compare";
import { CommandMenu, commands } from "./commands";
import { replayForm, studioForm } from "./handoff";
import { Wizard, type WizardAction } from "./wizard";
import {
  catalog,
  checkLaunch,
  inspect,
  planTraining,
  previewTokens,
  startTraining,
  upload,
  StartRejected,
} from "./fine-tune";
import { Bookmarks, watchTabs, type Bookmark } from "./bookmarks";
import { Monitor } from "./watch";
import {
  archivedTraining,
  JobChanged,
  readRuns,
  readTraining,
  running,
  type Run,
  type Training,
} from "./training";
import { RequestForm } from "./request";
import { Tuning } from "./tuning";
import type { Generation } from "./remote";
import { actionPages, type ActionPage } from "./actions";
import { overview } from "./atlas";
import { InputLine, direction } from "./input";
import type { Model } from "./models";
import {
  StudioClient,
  HttpError,
  baseURL,
  errorMessage,
  loadProfiles,
  profile,
  storeProfiles,
  type Profile,
  type RemoteModel,
  type Checkpoint,
  type Message,
  type Auth,
} from "./remote";
import type { Key, Prefs } from "./state";

export const authKinds: Auth[] = ["none", "environment", "session"];
export const authNames = {
  none: "No key",
  environment: "UNSLOTH_API_KEY",
  session: "Ask each session",
};
export const starters = [
  "Write a three-line poem about the moon.",
  "Explain how a language model works using only kitchen utensils.",
  "Design a tiny programming challenge and give me one hint.",
  "Teach me a surprising fact about sloths in two sentences.",
];
export type Destination = "endpoint" | "watch" | "finetune" | "compare";
type Screen =
  | "endpoints"
  | "edit"
  | "secret"
  | "forget"
  | "models"
  | "chat"
  | "directory"
  | "training"
  | "history"
  | "checkpoints"
  | "clear"
  | "actions";
type Thread = { messages: Message[]; draft: InputLine; options?: Generation };
export class Desk {
  active = false;
  menu?: CommandMenu;
  compare?: Compare;
  pickingA = false;
  wizard?: Wizard;
  request?: RequestForm;
  tuning?: Tuning;
  screen: Screen = "endpoints";
  profiles: Profile[] = [];
  private suggestions: Profile[] = [];
  recent = "";
  index = 0;
  row = 0;
  field = 0;
  editing = -1;
  url = new InputLine("", 2048);
  nickname = new InputLine("", 60);
  auth: Auth = "none";
  secret = new InputLine("", 4096);
  searching = false;
  filter = new InputLine("", 120);
  models: RemoteModel[] = [];
  model?: RemoteModel;
  directory: Model[] = [];
  actions: ActionPage[] = [];
  tab = 0;
  group = "";
  checkpoints: Checkpoint[] = [];
  monitor?: Monitor;
  history: Run[] = [];
  historyTotal = 0;
  offset = 0;
  destination: Destination = "endpoint";
  requestedJob = "";
  bookmarks = new Bookmarks();
  marks = new Map<string, Bookmark>();
  private returnToHistory = false;
  checked = new Map<string, { ms: number; count: number }>();
  failed = new Map<string, string>();
  message = "";
  busy = "";
  partial = "";
  scroll = 0;
  lastDuration = 0;
  private controller?: AbortController;
  private client?: StudioClient;
  private threads = new Map<string, Thread>();
  thread: Thread = { messages: [], draft: new InputLine() };
  repaint = () => {};
  save = (_profiles: Profile[], _recent: string) => {};
  constructor(
    public prefs: Prefs,
    private copy: (text: string) => boolean,
  ) {}
  init(dir: string) {
    const { profiles, suggestions, warning, recent } = loadProfiles(dir);
    this.profiles = profiles;
    this.bookmarks = new Bookmarks(dir);
    for (const p of profiles) {
      const mark = this.bookmarks.read(p.url);
      if (mark) this.marks.set(p.url, mark);
    }
    this.suggestions = suggestions;
    this.message = warning;
    this.recent = recent;
    this.index = Math.max(
      0,
      profiles.findIndex((p) => p.url === recent),
    );
    this.save = (rows, last) => storeProfiles(dir, rows, last);
  }
  open(destination: Destination = "endpoint", job = "") {
    this.destination = destination;
    this.requestedJob = job;
    if (destination === "watch") {
      const last = this.profiles.reduce(
        (best, p, i) =>
          (this.marks.get(p.url)?.updated ?? 0) >
          (this.marks.get(this.profiles[best]?.url)?.updated ?? 0)
            ? i
            : best,
        this.index,
      );
      this.index = last;
    }
    if (!this.profiles.length)
      this.profiles = [
        {
          url: "http://127.0.0.1:8888",
          name: "This computer",
          auth: "none",
          source: "local",
        },
      ];
    this.active = true;
    this.screen = "endpoints";
    this.resetFilter();
  }
  openProfile(target: Profile) {
    if (target.source === "command") {
      // Use exactly the requested access mode for this invocation. In
      // particular an explicit URL never inherits a stored key preference.
      this.profiles.unshift(target);
      this.index = 0;
      const mark = this.bookmarks.read(target.url);
      if (mark) this.marks.set(target.url, mark);
      return this.connect();
    }
    const i = this.profiles.findIndex(
      (p) => p.url === target.url && p.auth === target.auth,
    );
    if (i < 0) {
      this.message = "The saved endpoint changed. Choose the profile again.";
      return;
    }
    this.index = i;
    this.connect();
  }
  private persist() {
    try {
      this.save(this.profiles, this.recent);
    } catch {
      this.message = "Could not save endpoints. Changes last for this session.";
    }
  }
  private resetFilter() {
    this.filter.set("");
    this.searching = false;
    this.row = 0;
    this.group = "";
  }
  get current() {
    return this.profiles[this.index];
  }
  get selection() {
    if (this.screen === "actions")
      return this.filter.value
        ? this.actions.flatMap((g) => g.items)
        : (this.actions[this.tab]?.items ?? []);
    if (this.screen === "directory") {
      if (this.filter.value) return this.directory;
      if (this.group)
        return this.directory.filter((m) => m.detail === this.group);
      return overview(this.directory);
    }
    if (this.screen === "checkpoints") return this.checkpoints;
    if (this.screen === "history") return this.history;
    return this.models;
  }
  get choices() {
    const query = this.filter.value.toLowerCase().trim();
    return !query
      ? this.selection
      : this.selection.filter((m) =>
          [m.name, m.detail, m.value].join(" ").toLowerCase().includes(query),
        );
  }
  get input() {
    if (this.searching) return this.filter;
    if (this.screen === "secret") return this.secret;
    if (this.screen === "edit") return [this.url, this.nickname][this.field];
    if (this.screen === "chat" && !this.busy) return this.thread.draft;
  }
  insert(value: string) {
    if (this.busy) return;
    if (this.menu) return this.menu.insert(value);
    if (this.compare) return this.compare.insert(value);
    if (this.request) return this.request.insert(value);
    if (this.wizard) return this.wizard.insert(value);
    if (this.tuning) {
      if (this.tuning.row === 2) this.tuning.system.insert(value);
      return;
    }
    if (this.screen === "endpoints") {
      // A pasted address is a draft. Never initiate network activity on paste.
      try {
        const url = baseURL(value);
        const existing = this.profiles.findIndex((p) => p.url === url);
        if (existing >= 0) {
          this.index = existing;
          this.message = "Already saved. Press Enter to connect.";
        } else {
          this.edit();
          this.url.set(url);
          this.field = 1;
          this.message = "Address filled in. Name this server or press Enter.";
        }
      } catch (e) {
        this.message = errorMessage(e);
      }
      return;
    }
    const address = this.url.value;
    this.input?.insert(value);
    this.checkAccess(address);
    if (this.searching) this.row = 0;
  }
  private checkAccess(before: string) {
    if (this.screen !== "edit" || this.url.value === before) return;
    const previous = this.profiles[this.editing];
    if (
      previous &&
      previous.name === this.nickname.value &&
      (previous.source ||
        this.suggestions.some(
          (p) => p.url === previous.url && p.name === previous.name,
        ) ||
        previous.name === new URL(previous.url).host)
    )
      this.nickname.set("");
    if (this.auth === "none") return;
    this.auth = "none";
    this.message = "Address changed. Choose access again for this server.";
  }
  private edit(index = -1) {
    this.editing = index;
    const p = this.profiles[index];
    this.url.set(p?.url || "");
    this.nickname.set(p?.name || "");
    this.auth = p?.auth || "none";
    this.field = 0;
    this.screen = "edit";
  }
  private commit(connect: boolean) {
    let next: Profile;
    try {
      next = profile(this.url.value, this.nickname.value, this.auth);
    } catch (e) {
      this.message = errorMessage(e);
      this.field = this.message.includes("name") ? 1 : 0;
      return;
    }
    const other = this.profiles.findIndex((p) => p.url === next.url);
    if (other !== -1 && other !== this.editing) {
      this.message =
        "Already listed as " +
        this.profiles[other].name +
        ". Edit that entry instead.";
      this.field = 0;
      return;
    }
    if (this.editing < 0) {
      this.profiles.unshift(next);
      this.index = 0;
    } else {
      const old = this.profiles[this.editing];
      if (old.url !== next.url || old.auth !== next.auth)
        this.forgetHost(old.url);
      this.index = this.editing;
      this.profiles[this.index] = next;
      this.restoreSuggestion(old.url);
    }
    this.screen = "endpoints";
    this.message = "Saved " + next.name + ".";
    this.persist();
    if (connect) this.connect();
  }
  private restoreSuggestion(url: string) {
    const row = this.suggestions.find((p) => p.url === url);
    if (row && !this.profiles.some((p) => p.url === url))
      this.profiles.push(row);
  }
  private forgetHost(url: string) {
    this.marks.delete(url);
    try {
      this.bookmarks.forget(url);
    } catch {
      this.message = "Could not remove the run bookmark.";
    }
    this.checked.delete(url);
    this.failed.delete(url);
    if (this.recent === url) this.recent = "";
    for (const key of this.threads.keys())
      if (key.startsWith(url + "\n")) this.threads.delete(key);
    this.client = undefined;
    this.thread = { messages: [], draft: new InputLine() };
  }
  cancel() {
    if (this.busy && this.screen === "endpoints") this.client = undefined;
    this.controller?.abort();
    this.controller = undefined;
    this.partial = "";
    this.busy = "";
    this.secret.set("");
  }
  close() {
    this.cancel();
    this.menu = undefined;
    this.client = undefined;
    this.request = undefined;
    this.tuning = undefined;
    this.compare?.cancel();
    this.compare = undefined;
    this.pickingA = false;
    this.wizard = undefined;
    this.active = false;
    this.screen = "endpoints";
    this.message = "";
    this.model = undefined;
    this.models = [];
    this.directory = [];
    this.actions = [];
    this.leaveMonitor();
    this.history = [];
    this.checkpoints = [];
  }
  private async run(
    label: string,
    action: (signal: AbortSignal) => Promise<() => void>,
    timeout = 10000,
  ) {
    this.cancel();
    const work = new AbortController();
    this.controller = work;
    const signal = AbortSignal.any([work.signal, AbortSignal.timeout(timeout)]);
    this.busy = label;
    this.message = "";
    try {
      const done = await action(signal);
      if (this.controller === work) done();
    } catch (e) {
      if (this.controller !== work) return;
      this.message = errorMessage(signal.aborted ? signal.reason : e);
      if (this.screen === "endpoints" && this.current) {
        this.client = undefined;
        this.failed.set(this.current.url, this.message);
        this.checked.delete(this.current.url);
      }
    } finally {
      if (this.controller === work) {
        this.busy = "";
        this.controller = undefined;
        this.partial = "";
        this.repaint();
      }
    }
  }
  private connect(refresh = false) {
    const p = this.current;
    if (!p) return this.edit();
    if (!refresh) {
      if (p.auth === "session" && !this.secret.value.trim()) {
        this.screen = "secret";
        this.secret.set("");
        return;
      }
      this.screen = "endpoints";
      try {
        this.client = new StudioClient(p, this.secret.value);
      } catch (e) {
        this.message = errorMessage(e);
        return;
      } finally {
        this.secret.set("");
      }
    }
    const client = this.client!;
    const previous = refresh ? this.choices[this.row]?.value : undefined;
    const start = performance.now();
    const target = refresh ? "endpoint" : this.destination;
    const monitoring = target === "watch";
    const last = monitoring ? this.marks.get(p.url) : undefined;
    const mark =
      this.requestedJob && last?.job !== this.requestedJob ? undefined : last;
    void this.run(
      monitoring ? "Reconnecting to training" : "Checking models",
      async (signal) => {
        // Model lists can be slow while weights are moving, or unavailable
        // to a training-only API key. They are optional for a direct watch.
        const [list, run] = await Promise.all([
          monitoring
            ? client
                .models(AbortSignal.any([signal, AbortSignal.timeout(1200)]))
                .catch(() => [])
            : client.models(signal).catch(async (error) => {
                // A training-only profile may lack access to chat models.
                // Verify Studio training access before opening its catalog.
                if (
                  target !== "finetune" ||
                  !(error instanceof HttpError) ||
                  ![403, 404].includes(error.status)
                )
                  throw error;
                await client.json("/api/train/hardware", signal);
                return [];
              }),
          monitoring
            ? readTraining(
                client,
                signal,
                this.requestedJob || mark?.job,
              ).catch((error) => {
                if (error instanceof JobChanged) return error;
                throw error;
              })
            : undefined,
        ]);
        return () => {
          const ms = Math.max(1, Math.round(performance.now() - start));
          this.checked.set(p.url, { ms, count: list.length });
          this.failed.delete(p.url);
          this.recent = p.url;
          this.screen = "models";
          this.models = list;
          if (refresh)
            this.row = Math.max(
              0,
              this.choices.findIndex((m) => m.value === previous),
            );
          else this.resetFilter();
          if (!p.source) this.persist();
          if (!refresh) {
            this.destination = "endpoint";
            this.requestedJob = "";
            if (run instanceof JobChanged) this.message = run.message;
            else if (run) this.follow(run, mark);
            if (target === "finetune") this.newTraining();
            this.pickingA = target === "compare";
          }
        };
      },
      monitoring ? 15000 : 10000,
    );
  }
  private comparison() {
    const base = this.choices[this.row] as RemoteModel | undefined;
    if (!base) {
      this.message = "Load a chat model first with F5.";
      return;
    }
    this.pickingA = false;
    this.compare = new Compare(
      { server: this.current, client: this.client!, models: this.models },
      base,
      this.profiles,
      this.prefs.mode,
    );
  }
  private play(action: CompareAction) {
    const c = this.compare!;
    if (action === "close") {
      c.cancel();
      this.compare = undefined;
      return;
    }
    if (action === "copy") {
      const answer = c.lanes[c.focus]?.text;
      this.message = !answer
        ? "No reply yet."
        : this.copy(answer)
          ? "Copied reply " + (c.focus ? "B" : "A") + "."
          : "Clipboard unavailable.";
      return;
    }
    if (action === "connect")
      return void this.run(
        "Checking models on " + c.current.name,
        (signal) => c.connect(signal),
        15000,
      );
    if (action === "adapter")
      return void this.run(
        "Checking the active LoRA adapter",
        (signal) => c.adapter(signal),
        15000,
      );
    void this.run(
      action === "retry" ? "Retrying failed replies" : "Comparing models",
      (signal) => c.generate(signal, () => this.repaint(), action === "retry"),
      300000,
    );
  }
  private newTraining() {
    const client = this.client!;
    const selected =
      this.screen === "models" ? this.choices[this.row]?.value : undefined;
    void this.run(
      "Finding trainable models and datasets",
      async (signal) => {
        const options = await catalog(client, signal, this.models, selected);
        return () => {
          if (this.screen !== "models") this.toModels();
          this.wizard = new Wizard(options, this.prefs.mode);
        };
      },
      30000,
    );
  }
  private guide(action: WizardAction) {
    const g = this.wizard!,
      client = this.client!;
    if (action === "close") {
      this.wizard = undefined;
      if (g.stage === "pending")
        this.message = "Launch outcome unknown. T checks the active run.";
      return;
    }
    if (action === "copy") {
      this.message = this.copy(JSON.stringify(g.payload, null, 2))
        ? "Training JSON copied."
        : "Clipboard unavailable.";
      return;
    }
    const label = {
      upload: "Uploading " + (g.file?.name || "dataset"),
      inspect: "Inspecting " + (g.dataset?.name || "dataset"),
      plan: "Estimating memory with Studio",
      launch: "Submitting one training job",
      check: "Checking the launch request",
      preview: "Tokenizing samples with Studio",
      advanced: "Reading the full Studio form",
    }[action];
    if (action === "launch") g.go("pending");
    void this.run(
      label,
      async (signal) => {
        if (action === "upload") {
          const dataset = await upload(client, signal, g.file!);
          return () => {
            g.dataset = dataset;
            g.catalog.datasets.unshift(dataset);
            g.go("data");
            this.guide("inspect");
          };
        }
        if (action === "inspect") {
          const info = await inspect(client, signal, g.dataset!);
          return () => g.inspected(info);
        }
        if (action === "plan") {
          const plan = await planTraining(client, signal, g.payload);
          return () => g.reviewed(plan);
        }
        if (action === "preview") {
          const samples = await previewTokens(
            client,
            signal,
            g.payload,
            g.dataset!,
          );
          return () => {
            g.preview = samples;
            g.go("tokens");
          };
        }
        if (action === "advanced") {
          const form = await studioForm(
            client,
            signal,
            this.prefs.mode,
            "/api/train/start",
            "Advanced training",
            { ...g.payload, start_request_id: g.requestId },
          );
          return () => {
            this.request = form;
            this.message = "Advanced copy · Changes stay in this form.";
          };
        }
        try {
          const result =
            action === "check"
              ? await checkLaunch(client, signal, g.requestId)
              : await startTraining(client, signal, g.payload, g.requestId);
          return () => {
            if (result.pending) {
              g.message = "Studio is preparing the run. R checks again.";
              return;
            }
            this.wizard = undefined;
            this.follow({
              job: result.job,
              running: true,
              phase: "queued",
              message: result.message || "Studio accepted the run.",
              history: [],
            });
          };
        } catch (e) {
          if (
            !signal.aborted &&
            (e instanceof StartRejected ||
              (action === "launch" &&
                e instanceof HttpError &&
                [400, 401, 403, 404, 409, 422, 429].includes(e.status)))
          ) {
            return () => {
              g.reviewed(g.plan!);
              this.message = errorMessage(e);
            };
          }
          throw e;
        }
      },
      180000,
    );
  }
  private leaveMonitor() {
    this.monitor?.close();
    this.monitor = undefined;
    this.returnToHistory = false;
  }
  private previousRun(job: string, resume: boolean) {
    const client = this.client!;
    void this.run(
      "Checking saved trainer settings",
      async (signal) => {
        const form = await replayForm(
          client,
          signal,
          this.prefs.mode,
          job,
          resume,
        );
        return () => {
          this.request = form;
          this.message = resume
            ? "Resume draft ready. R reviews all settings."
            : "New run from saved settings. R reviews the draft.";
        };
      },
      18000,
    );
  }
  private prepareModel(exporting = false) {
    const point =
      this.screen === "checkpoints"
        ? (this.choices[this.row] as Checkpoint | undefined)
        : undefined;
    const client = this.client!;
    const path = exporting
      ? "/api/export/load-checkpoint"
      : "/api/inference/load";
    const field = exporting ? "checkpoint_path" : "model_path";
    void this.run(
      "Reading model settings",
      async (signal) => {
        const form = await studioForm(
          client,
          signal,
          this.prefs.mode,
          path,
          exporting ? "Prepare checkpoint for export" : "Load for inference",
          {
            [field]: point?.value || this.choices[this.row]?.value,
            load_in_4bit: point?.quantized,
            is_lora: exporting ? undefined : point?.adapter,
          },
          point ? [field] : [],
        );
        return () => {
          this.request = form;
        };
      },
      15000,
    );
  }
  private loadedModels(names: string[], compare: boolean) {
    const client = this.client!;
    void this.run("Finding the loaded model", async (signal) => {
      const list = await client.models(signal);
      return () => {
        this.request = undefined;
        this.models = list;
        this.toModels();
        // Studio returns local paths from load, but display IDs from /v1/models.
        const aliases = names
          .filter((name) => /^(?:\/|[A-Za-z]:[\\/])/.test(name))
          .map((name) => name.split(/[\\/]/).filter(Boolean).at(-1));
        let match = list.findIndex(
          (m) => m.loaded !== false && names.includes(m.value),
        );
        if (match < 0)
          match = list.findIndex(
            (m) => m.loaded === true && aliases.includes(m.value),
          );
        this.row = Math.max(0, match);
        this.pickingA = compare && match < 0;
        if (compare && match >= 0) this.comparison();
        if (match < 0)
          this.message = "Select the loaded model by its server name.";
      };
    });
  }
  private exportDraft(checkpoint: string, format: string) {
    const client = this.client!;
    void this.run(
      "Checking export settings",
      async (signal) => {
        const form = await studioForm(
          client,
          signal,
          this.prefs.mode,
          "/api/export/export/" + format,
          "Export  /  " +
            (format === "lora"
              ? "LoRA"
              : format === "gguf"
                ? "GGUF"
                : "Merged weights"),
          { expected_checkpoint: checkpoint },
          ["expected_checkpoint"],
        );
        return () => {
          this.request = form;
        };
      },
      15000,
    );
  }
  private follow(data: Training, mark?: Bookmark, history = false) {
    this.leaveMonitor();
    this.returnToHistory = history;
    const url = this.current.url;
    this.screen = "training";
    this.resetFilter();
    this.monitor = new Monitor(
      data,
      () => this.repaint(),
      (job, step, tab) => {
        this.marks.set(url, { job, step, tab, updated: Date.now() });
        this.bookmarks.save(url, job, step, tab);
      },
      mark,
    );
    this.monitor.start(this.client!);
  }
  private watch(mark?: Bookmark, row?: Run) {
    const client = this.client!;
    void this.run(
      mark
        ? "Reconnecting to " + mark.job
        : row
          ? "Opening run"
          : "Reading training metrics",
      async (signal) => {
        const data =
          row && !row.active
            ? await archivedTraining(client, signal, row.value)
            : await readTraining(client, signal, mark?.job || row?.value);
        return () => this.follow(data, mark, !!row);
      },
      15000,
    );
  }
  private runs(offset = 0) {
    const client = this.client!;
    void this.run("Reading training history", async (signal) => {
      const { runs, total } = await readRuns(client, signal, offset);
      return () => {
        this.leaveMonitor();
        this.history = runs;
        this.historyTotal = total;
        this.offset = offset;
        this.screen = "history";
        this.resetFilter();
      };
    });
  }
  private explore(screen: "directory" | "checkpoints" | "actions") {
    const client = this.client!;
    const label = {
      directory: "Reading the Studio API",
      checkpoints: "Finding checkpoints",
      actions: "Finding Studio actions",
    }[screen];
    void this.run(
      label,
      async (signal) => {
        if (screen === "checkpoints") {
          const data = await client.checkpoints(signal);
          return () => {
            this.leaveMonitor();
            this.checkpoints = data;
            this.screen = screen;
            this.resetFilter();
          };
        }
        const data = await client.directory(signal);
        return () => {
          this.leaveMonitor();
          this.directory = data;
          this.actions = actionPages(data);
          this.tab = 0;
          this.screen = screen;
          this.resetFilter();
        };
      },
      15000,
    );
  }
  private startChat() {
    const model = this.choices[this.row] as RemoteModel | undefined;
    if (!model) return;
    this.model = model;
    const id = this.current.url + "\n" + model.value;
    if (!this.threads.has(id))
      this.threads.set(id, { messages: [], draft: new InputLine() });
    this.thread = this.threads.get(id)!;
    this.screen = "chat";
    this.scroll = 0;
    this.lastDuration = 0;
  }
  resumeHint(model: string) {
    const thread = this.threads.get(this.current?.url + "\n" + model);
    const turns = (thread?.messages.length || 0) / 2;
    return thread?.draft.value
      ? "Draft waiting"
      : turns
        ? turns + " " + (turns === 1 ? "turn" : "turns")
        : "";
  }
  private send() {
    const client = this.client!,
      model = this.model!,
      thread = this.thread;
    const content = thread.draft.value.trim();
    if (!content) return;
    const turn: Message = { role: "user", content };
    const start = performance.now();
    this.scroll = 0;
    void this.run(
      "Waiting for " + model.name,
      async (signal) => {
        let answer = "",
          painted = -Infinity;
        await client.chat(
          model.value,
          [...thread.messages, turn],
          (delta) => {
            if (signal.aborted) return;
            answer += delta;
            this.partial = answer;
            const now = performance.now();
            if (now - painted >= 40) {
              painted = now;
              this.repaint();
            }
          },
          signal,
          thread.options,
        );
        return () => {
          thread.messages.push(turn, { role: "assistant", content: answer });
          thread.draft.set("");
          this.lastDuration = (performance.now() - start) / 1000;
        };
      },
      180000,
    );
  }
  private toModels() {
    this.leaveMonitor();
    this.screen = "models";
    this.resetFilter();
    this.row = Math.max(
      0,
      this.models.findIndex((m) => m.value === this.model?.value),
    );
  }
  key(k: Key) {
    const { name: n, ctrl } = k,
      seq = k.sequence ?? n,
      stop = n === "escape" || (ctrl && n === "g");
    const { next, up, back, enter, first, last } = direction(
      k,
      this.prefs.mode,
    );
    this.message = "";
    if (this.busy) {
      if (stop) {
        this.cancel();
        this.compare?.cancel();
        this.message =
          this.screen === "chat" || this.compare?.stage === "prompt"
            ? "Stopped. Your prompt is ready to edit."
            : "Cancelled.";
      } else if (this.compare?.stage === "prompt") {
        this.compare.scroll(k);
      } else if (this.screen === "chat") {
        if (n === "pageup") this.scroll += 6;
        if (n === "pagedown") this.scroll = Math.max(0, this.scroll - 6);
      }
      return;
    }
    if (this.compare) {
      const action = this.compare.key(k);
      if (action) this.play(action);
      return;
    }
    if (this.request) {
      const form = this.request;
      if (form.screen === "reply" && !ctrl) {
        if (form.loaded && (n === "f2" || n === "p"))
          return this.loadedModels(form.loaded, n === "p");
        if (form.checkpoint && ["g", "l", "m"].includes(n))
          return this.exportDraft(
            form.checkpoint,
            n === "g" ? "gguf" : n === "l" ? "lora" : "merged",
          );
      }
      const action = form.key(k);
      if (action === "close") this.request = undefined;
      if (action === "send") {
        const client = this.client!;
        void this.run(
          "Sending " + form.spec.method,
          async (signal) => {
            const result = await client.send(form.ready!, signal, (bytes) => {
              if (signal.aborted) return;
              form.bytes = bytes;
            });
            return () => {
              if (
                (this.wizard ||
                  this.screen === "training" ||
                  this.screen === "history") &&
                form.spec.method === "POST" &&
                form.spec.path === "/api/train/start" &&
                result.status < 300
              ) {
                try {
                  const reply = JSON.parse(
                    new TextDecoder().decode(result.data),
                  );
                  if (
                    reply.job_id &&
                    typeof reply.job_id === "string" &&
                    client.safeText(reply.job_id) === reply.job_id &&
                    [
                      "queued",
                      "accepted",
                      "running",
                      "started",
                      "success",
                    ].includes(reply.status)
                  ) {
                    this.wizard = undefined;
                    this.request = undefined;
                    this.follow({
                      job: reply.job_id,
                      running: true,
                      phase: "queued",
                      message: client.safeText(reply.message),
                      history: [],
                    });
                    return;
                  }
                } catch {}
              }
              if (
                result.status < 300 &&
                form.spec.method === "POST" &&
                ["/api/inference/load", "/api/export/load-checkpoint"].includes(
                  form.spec.path,
                ) &&
                typeof form.ready?.body === "string"
              ) {
                try {
                  const response = JSON.parse(
                    new TextDecoder().decode(result.data),
                  );
                  const sent = JSON.parse(form.ready.body);
                  if (
                    form.spec.path === "/api/inference/load" &&
                    ["loaded", "already_loaded"].includes(response.status)
                  )
                    form.loaded = [
                      response.display_name,
                      response.model,
                      sent.model_path,
                    ]
                      .map((v) => client.safeText(v))
                      .filter(Boolean);
                  if (
                    form.spec.path === "/api/export/load-checkpoint" &&
                    response.success === true &&
                    typeof sent.checkpoint_path === "string"
                  )
                    form.checkpoint = sent.checkpoint_path;
                } catch {}
              }
              form.reply = result;
              form.screen = "reply";
              form.scroll = 0;
              form.ready = undefined;
            };
          },
          180000,
        );
      }
      return;
    }
    if (this.wizard) {
      const action = this.wizard.key(k);
      if (action) this.guide(action);
      return;
    }
    if (this.tuning) {
      const action = this.tuning.key(k);
      if (action === "apply") {
        this.thread.options = this.tuning.value;
        this.message = "Chat settings updated.";
      }
      if (action) this.tuning = undefined;
      return;
    }
    if (this.searching) {
      if (stop) {
        this.searching = false;
        this.filter.set("");
      } else if (n === "return" || n === "down") this.searching = false;
      else this.filter.key(k);
      this.row = 0;
      return;
    }
    if (this.screen === "secret") {
      if (stop) {
        this.secret.set("");
        this.screen = "endpoints";
      } else if (n === "return") this.connect();
      else this.secret.key(k);
      return;
    }
    if (this.screen === "edit") {
      if (stop) {
        this.screen = "endpoints";
        return;
      }
      if ((n === "s" && ctrl) || (n === "return" && ctrl))
        return this.commit(n === "return");
      if (n === "return" && this.field === 3) return this.commit(true);
      if (n === "return" && this.field === 0) {
        try {
          this.url.set(profile(this.url.value, "", "none").url);
        } catch (e) {
          this.message = errorMessage(e);
          return;
        }
      }
      if (
        n === "tab" ||
        n === "down" ||
        n === "up" ||
        n === "return" ||
        (ctrl && (n === "n" || n === "p"))
      ) {
        this.field =
          (this.field +
            (n === "up" || (n === "tab" && k.shift) || n === "p" ? -1 : 1) +
            4) %
          4;
      } else if (
        this.field === 2 &&
        ["right", "left", "space", "[", "]"].includes(n)
      ) {
        this.auth =
          authKinds[
            (authKinds.indexOf(this.auth) +
              (["left", "["].includes(n) ? -1 : 1) +
              3) %
              3
          ];
      } else {
        const address = this.url.value;
        this.input?.key(k);
        this.checkAccess(address);
      }
      return;
    }
    if (this.screen === "forget" || this.screen === "clear") {
      if (n === "y" && !ctrl) {
        if (this.screen === "forget") {
          const old = this.current.url;
          this.forgetHost(old);
          this.profiles.splice(this.index, 1);
          this.restoreSuggestion(old);
          this.index = Math.max(
            0,
            Math.min(this.index, this.profiles.length - 1),
          );
          this.message = "Endpoint removed.";
          this.persist();
        } else {
          this.thread.messages = [];
          this.thread.draft.set("");
          this.lastDuration = 0;
          this.scroll = 0;
        }
      }
      this.screen = this.screen === "forget" ? "endpoints" : "chat";
      return;
    }
    if (this.screen === "chat") {
      if (stop || n === "f2") {
        this.screen = "models";
        return;
      }
      if (ctrl && n === "o") {
        this.tuning = new Tuning(
          this.thread.options ?? {},
          this.model?.context,
        );
        return;
      }
      if (n === "tab") {
        const draft = this.thread.draft;
        let pos = starters.indexOf(draft.value);
        if (draft.value && pos < 0) return;
        if (pos < 0 && k.shift) pos = 0;
        draft.set(
          starters[
            (pos + (k.shift ? -1 : 1) + starters.length) % starters.length
          ],
        );
        this.message =
          "Tab for another idea. Edit the prompt or press Enter to send.";
        return;
      }
      if (n === "return") return this.send();
      if (n === "pageup" || n === "pagedown") {
        this.scroll = Math.max(0, this.scroll + (n === "pageup" ? 6 : -6));
        return;
      }
      if (n === "l" && ctrl) {
        this.screen = "clear";
        return;
      }
      if (n === "y" && ctrl) {
        const last = this.thread.messages.at(-1);
        this.message = last
          ? this.copy(last.content)
            ? "Reply sent to the clipboard."
            : "Clipboard unavailable."
          : "No reply yet.";
        return;
      }
      if (n === "up" && !this.thread.draft.value) {
        this.thread.draft.set(this.thread.messages.at(-2)?.content || "");
        return;
      }
      this.thread.draft.key(k);
      return;
    }
    if (this.monitor?.confirming) {
      const m = this.monitor;
      m.confirming = false;
      if (!ctrl && n === "y") {
        const client = this.client!;
        void this.run(
          "Asking Studio to stop and save",
          async (signal) => {
            await m.stop(client, signal);
            return () => {};
          },
          30000,
        );
      }
      return;
    }
    if (this.menu) {
      const picked = this.menu.key(k);
      if (picked) {
        this.menu = undefined;
        if (picked !== "close") this.key(picked);
      }
      return;
    }
    if (seq === "?" || n === "f1") {
      this.menu = new CommandMenu(commands(this));
      return;
    }
    if (n === "q" && !ctrl) return this.close();
    if (back) {
      if (this.filter.value || this.group) {
        this.resetFilter();
        return;
      }
      if (this.screen === "endpoints") return this.close();
      if (this.screen === "training" && this.returnToHistory) {
        const job = this.monitor?.data.job;
        this.leaveMonitor();
        this.screen = "history";
        this.row = Math.max(
          0,
          this.history.findIndex((row) => row.value === job),
        );
        return;
      }
      if (this.screen === "models") {
        if (this.pickingA) {
          this.pickingA = false;
          return;
        }
        this.client = undefined;
        this.models = [];
        this.model = undefined;
        this.directory = [];
        this.actions = [];
        this.leaveMonitor();
        this.history = [];
        this.checkpoints = [];
        this.screen = "endpoints";
        this.resetFilter();
      } else this.toModels();
      return;
    }
    const endpoints = this.screen === "endpoints";
    if (endpoints) {
      if (!ctrl && (n === "a" || seq === "+")) return this.edit();
      if (!ctrl && n === "e") return this.edit(this.current ? this.index : -1);
      if (!ctrl && (n === "delete" || n === "d") && this.current) {
        if (this.current.source)
          this.message =
            "This is a suggested address. Only saved profiles can be removed.";
        else this.screen = "forget";
        return;
      }
      if (!ctrl && this.current && ["n", "p", "w", "f2"].includes(n)) {
        this.destination =
          n === "w"
            ? "watch"
            : n === "n"
              ? "finetune"
              : n === "p"
                ? "compare"
                : "endpoint";
        if (this.destination !== "watch") this.requestedJob = "";
        return this.connect();
      }
      if (enter || n === "r") return this.connect();
    } else {
      if (n === "f2") return this.toModels();
      if (n === "f3") return this.explore("directory");
      if (n === "f5") return this.explore("actions");
      if (
        n === "i" &&
        !ctrl &&
        (this.screen === "models" ||
          (this.screen === "checkpoints" && this.choices[this.row]))
      )
        return this.prepareModel();
      if (
        n === "e" &&
        !ctrl &&
        this.screen === "checkpoints" &&
        this.choices[this.row]
      )
        return this.prepareModel(true);
      if (!ctrl && (n === "m" || n === "d")) {
        const job =
          this.screen === "history"
            ? this.choices[this.row]?.value
            : this.screen === "training"
              ? this.monitor?.data.job
              : "";
        if (job) return this.previousRun(job, n === "m");
      }
      if (
        this.screen === "actions" &&
        this.actions.length &&
        (seq === "[" || seq === "]")
      ) {
        const count = this.actions.length;
        this.tab = (this.tab + (seq === "]" ? 1 : -1) + count) % count;
        this.resetFilter();
        return;
      }
      if (n === "n" && !ctrl) return this.newTraining();
      if (n === "t" && !ctrl) return this.watch();
      if (n === "w" && !ctrl)
        return this.watch(this.marks.get(this.current.url));
      if (n === "u" && !ctrl) return this.runs();
      if (
        n === "c" &&
        this.screen !== "directory" &&
        this.screen !== "checkpoints"
      )
        return this.explore("checkpoints");
      if (this.screen === "training") {
        const m = this.monitor!;
        if (n === "r") {
          if (m.data.archived) return this.runs();
          return m.start(this.client!, true);
        }
        if (n === "space" && !m.data.archived)
          return m.paused ? m.start(this.client!, true) : m.pause();
        if (
          n === "x" &&
          !ctrl &&
          running(m.data) &&
          m.data.job &&
          !m.data.archived &&
          !m.stopping
        ) {
          m.confirming = true;
          return;
        }
        if (n === "tab" || seq === "[" || seq === "]" || /^[1-4]$/.test(seq)) {
          m.selectTab(
            /^[1-4]$/.test(seq)
              ? Number(seq) - 1
              : (m.tab + (k.shift || seq === "[" ? -1 : 1) + watchTabs.length) %
                  watchTabs.length,
          );
          return;
        }
        const by =
          n === "pageup" ? -6 : n === "pagedown" ? 6 : up ? -1 : next ? 1 : 0;
        if (by && !m.tab) m.tab = 1;
        m.scroll = Math.max(0, m.scroll + (m.tab === 1 ? -by : by));
        if (last) m.scroll = m.tab === 1 ? 0 : 1e6;
        if (first) m.scroll = m.tab === 1 ? 1e6 : 0;
        return;
      }
      if (this.screen === "history") {
        if (n === "r") return this.runs(this.offset);
        if (seq === "[" && this.offset)
          return this.runs(Math.max(0, this.offset - 50));
        if (seq === "]" && this.offset + 50 < this.historyTotal)
          return this.runs(this.offset + 50);
        if (enter && this.choices[this.row])
          return this.watch(undefined, this.choices[this.row] as Run);
      } else if (n === "r") {
        return this.screen === "models" || this.screen === "endpoints"
          ? this.connect(true)
          : this.explore(this.screen);
      }
      if (seq === "/") {
        this.searching = true;
        this.filter.set("");
        this.row = 0;
        return;
      }
      const item = this.choices[this.row];
      if (
        this.screen === "models" &&
        ((n === "p" && !ctrl) || (enter && this.pickingA))
      )
        return this.comparison();
      if (item && this.screen === "models" && enter) return this.startChat();
      if (
        item &&
        this.screen === "directory" &&
        enter &&
        !this.group &&
        !this.filter.value
      ) {
        this.group = item.name;
        this.row = 0;
        return;
      }
      if (
        item &&
        (this.screen === "directory" || this.screen === "actions") &&
        enter
      ) {
        try {
          this.request = new RequestForm(
            this.client!.spec(item),
            this.prefs.mode,
          );
        } catch (e) {
          this.message = (e as Error).message;
        }
        return;
      }
      if (
        item &&
        (this.screen === "checkpoints" || this.screen === "directory") &&
        (n === "c" || enter)
      ) {
        this.message = this.copy(item.value) ? "Copied." : item.value;
        return;
      }
    }
    const count = endpoints ? this.profiles.length + 1 : this.choices.length;
    if (!count) return;
    const i = endpoints ? "index" : "row";
    if (next || up) this[i] = (this[i] + (next ? 1 : -1) + count) % count;
    if (first || last) this[i] = first ? 0 : count - 1;
    if (n === "pageup" || n === "pagedown")
      this[i] = Math.max(
        0,
        Math.min(count - 1, this[i] + (n === "pageup" ? -6 : 6)),
      );
  }
}
