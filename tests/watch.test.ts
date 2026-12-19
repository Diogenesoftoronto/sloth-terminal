import { test, expect } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { profile, StudioClient } from "../src/remote";
import {
  mergeProgress,
  readTraining,
  progressRate,
  type Training,
} from "../src/training";
import { plot } from "../src/watch-view";
import { events } from "../src/events";
import { server, missing, until, workspace } from "./studio-helper";
const json = Response.json;
const job = "job_forest";
const detail = {
  step: 8,
  total_steps: 20,
  epoch: 0.4,
  loss: 1.4,
  learning_rate: 0.00015,
  elapsed_seconds: 50,
  eta_seconds: 72,
};
const status = (id = job) => ({
  phase: "training",
  job_id: id,
  is_training_running: true,
  message: "Saving checkpoint",
  details: detail,
  warnings: ["Short dataset"],
  metric_history: {
    steps: [1, 4, 8],
    loss: [4.5, 2.3, 1.4],
    lr: [0.0002, 0.00018, 0.00015],
    grad_norm: [0.61, 0.52, 0.3],
    eval_loss: [1.7, 1.5],
  },
});
test("live watch replays per endpoint, keeps credentials and logs private, pauses locally, and pins the save request", async () => {
  const cursors: string[] = [],
    stops: unknown[] = [];
  let disconnects = 0;
  let event: ReadableStreamDefaultController<Uint8Array> | undefined;
  const push = (id: string, step: number) => {
    const data = {
      job_id: id,
      step,
      loss: 1.31,
      total_steps: 20,
      learning_rate: 0.00014,
      elapsed_seconds: 55,
      eta_seconds: 67,
      session_start_step: 0,
      num_tokens: 5500,
    };
    event!.enqueue(
      new TextEncoder().encode(
        "id: " +
          step +
          "\r\nevent: progress\r\ndata: " +
          JSON.stringify(data) +
          "\r\n\r\n",
      ),
    );
  };
  const endpoint = server(async (r) => {
    const u = new URL(r.url);
    if (u.pathname === "/v1/models") return json({ data: [{ id: "base" }] });
    if (u.pathname === "/api/train/status") return json(status());
    if (u.pathname === "/api/train/hardware")
      return json({
        backend: "cuda",
        devices: [
          {
            index: 1,
            name: "RTX 4090",
            vram_used_gb: 18.8,
            vram_total_gb: 24,
            gpu_utilization_pct: 94,
            temperature_c: 73,
            power_draw_w: 284,
          },
          {
            index: 3,
            name: "A100",
            vram_used_gb: 60.75,
            vram_total_gb: 80,
            gpu_utilization_pct: 0,
          },
        ],
      });
    if (u.pathname === "/api/train/progress") {
      cursors.push(
        r.headers.get("last-event-id") +
          " " +
          u.searchParams.get("expected_job_id") +
          " " +
          r.method,
      );
      return new Response(
        new ReadableStream<Uint8Array>({
          start(c) {
            event = c;
            c.enqueue(new TextEncoder().encode("retry: 3000\n\n"));
          },
          cancel() {
            disconnects++;
          },
        }),
        { headers: { "content-type": "text/event-stream" } },
      );
    }
    if (u.pathname === "/api/train/stop") {
      stops.push(await r.json());
      return json({ status: "stopped", message: "Stop requested" });
    }
    return missing();
  });
  const profiles = [profile(endpoint, "Night", "session")];
  const a = workspace(endpoint, undefined, "Vim", profiles);
  a.key("return");
  a.insert("session-secret");
  a.key("return");
  await a.idle();
  a.key("t");
  await a.idle();
  await until(() => !!event && !!a.d.monitor?.hardware);
  expect(cursors[0]).toBe("8 job_forest POST");
  push(job, 9);
  await until(() => a.d.monitor?.data.step === 9);
  expect(a.screen()).toContain("45%");
  expect(a.screen()).toContain("100.0 tok/s");
  expect(a.screen()).toContain("94%");
  expect(a.screen()).toContain("18.8/24 GB");
  expect(a.screen()).toContain("1m 7s");
  expect(a.screen(98, 30, 2)).not.toBe(a.screen(98, 30, 7));
  a.sizes();
  a.key("2");
  expect(a.screen()).toContain("Short dataset");
  expect(a.screen()).toContain("#9");
  a.sizes();
  a.key("3");
  expect(a.screen()).toContain("A100");
  expect(a.screen()).toContain("0%");
  a.sizes();
  a.key("4");
  expect(a.screen()).toContain("Gradient norm");
  a.sizes();
  a.key("space");
  expect(a.screen()).toContain("PAUSED");
  expect(stops).toHaveLength(0);
  await until(() => disconnects === 1);
  a.key("space");
  await until(() => cursors.length === 2);
  expect(cursors[1]).toBe("9 job_forest POST");
  a.key("x", "escape");
  expect(stops).toHaveLength(0);
  a.key("x", "y");
  await a.idle();
  expect(stops).toEqual([{ save: true, expected_job_id: job }]);
  a.d.close();
  const file = join(a.dir, "watches", readdirSync(join(a.dir, "watches"))[0]);
  const meta = readFileSync(file, "utf8");
  expect(meta).not.toContain("session-secret");
  expect(meta).not.toContain("Saving checkpoint");
  expect(Object.keys(JSON.parse(meta)).sort()).toEqual([
    "job",
    "step",
    "tab",
    "updated",
  ]);
  expect(statSync(file).mode & 0o777).toBe(0o600);
  const b = workspace(endpoint, a.dir, "Emacs", profiles);
  expect(b.screen()).toContain("Reconnect to " + job);
  b.key("w");
  expect(b.d.screen).toBe("secret");
  b.insert("session-secret");
  b.key("return");
  await b.idle();
  expect(b.d.monitor?.tab).toBe(3);
  b.key({ ctrl: true, name: "g" }, { ctrl: true, name: "g" }, "d", "y");
  expect(b.d.bookmarks.read(endpoint)).toBeUndefined();
});
test("when a worker is replaced, resume reads the bookmarked history only and never follows the new job", async () => {
  const paths: string[] = [];
  const endpoint = server((r) => {
    const u = new URL(r.url);
    paths.push(u.pathname);
    if (u.pathname === "/v1/models") return json({ data: [] });
    if (u.pathname === "/api/train/status") return json(status("job_other"));
    if (u.pathname === "/api/train/runs")
      return json({
        total: 1,
        runs: [
          {
            id: job,
            status: "completed",
            model_name: "Moondust",
            loss_sparkline: [3.2, 2.5, 1.2],
          },
        ],
      });
    if (u.pathname === "/api/train/runs/" + job)
      return json({
        run: {
          id: job,
          status: "completed",
          model_name: "Moondust",
          final_step: 45,
          total_steps: 45,
          final_loss: 1.2,
        },
        metrics: { loss_history: [3.2, 2.5, 1.2] },
      });
    return missing();
  });
  const a = workspace(endpoint);
  a.d.marks.set(endpoint, { job, tab: 0, step: 13, updated: Date.now() });
  a.key("w");
  await a.idle();
  expect(a.screen()).toContain("ARCHIVE");
  expect(a.screen()).toContain("Moondust");
  expect(a.screen()).not.toContain("job_other");
  a.key("x", "y", "u");
  await a.idle();
  expect(a.screen()).toContain("Training history");
  a.key("return");
  await a.idle();
  a.key("escape");
  expect(a.d.screen).toBe("history");
  expect(paths).not.toContain("/api/train/stop");
  expect(paths).not.toContain("/api/train/progress");
});
test("mismatched steps cannot overwrite a job and an unreported rate stays unknown", async () => {
  const base: Training = {
    job,
    phase: "training",
    message: "",
    step: 12,
    history: [3, 2],
    elapsed: 10,
  };
  expect(mergeProgress(base, { job_id: "other", step: 99 })).toBe(base);
  expect(mergeProgress(base, { job_id: job, step: 3 })).toBe(base);
  expect(progressRate(base)).toBe("—");
  const endpoint = server((r) =>
    json(
      r.url.endsWith("/status")
        ? { job_id: job, phase: "training" }
        : { job_id: "other", current_step: 100 },
    ),
  );
  const client = new StudioClient(profile(endpoint, "", "none"));
  await expect(
    readTraining(client, new AbortController().signal),
  ).rejects.toThrow("no longer active");
});
test("SSE handles UTF-8 boundaries, comments, multiple data lines and a final packet without a newline", async () => {
  const bytes = new TextEncoder().encode(
    ": keepalive\r\nevent: note\r\nid: 7\r\ndata: 🌲\r\ndata: trail\r\n\r\ndata: end",
  );
  const chunks = Array.from(bytes, (x) => new Uint8Array([x]));
  const out: string[][] = [];
  await events(
    new Response(
      new ReadableStream({
        pull(c) {
          if (!chunks.length) c.close();
          else c.enqueue(chunks.shift());
        },
      }),
    ),
    (event, data, id) => {
      out.push([event, data, id]);
    },
  );
  expect(out).toEqual([
    ["note", "🌲\ntrail", "7"],
    ["message", "end", "7"],
  ]);
});
test("dense plots preserve large spikes and fit each row", () => {
  const data = Array(2048).fill(1);
  data[900] = 12;
  const p = plot(data, 61, 6);
  expect(p).toHaveLength(6);
  for (const row of p)
    expect(Bun.stringWidth(row.map((v) => v[0]).join(""))).toBe(61);
  expect(p[0].map((v) => v[0]).join("")).toMatch(/[\u2801-\u28ff]/);
});
test("status fills dropped steps in order and saving a changed tab does not keep rewriting idle sessions", async () => {
  const { Monitor } = await import("../src/watch");
  const endpoint = server((r) =>
    r.url.endsWith("status")
      ? json({
          job_id: job,
          phase: "completed",
          details: { step: 3, loss: 1 },
          metric_history: {
            loss_history: [4, 2, 1],
            loss_step_history: [1, 2, 3],
          },
        })
      : missing(),
  );
  const saved: number[] = [];
  const m = new Monitor(
    {
      job,
      phase: "training",
      message: "",
      step: 3,
      loss: 1,
      steps: [1, 3],
      history: [4, 1],
    },
    () => {},
    (_j, _n, tab) => saved.push(tab),
  );
  m.start(new StudioClient(profile(endpoint, "", "none")), true);
  await until(() => m.data.phase === "completed");
  const steps = m.logs.filter((l) => l.kind === "step");
  expect(steps.map((l) => l.label)).toEqual(["#1", "#2", "#3"]);
  expect(steps[1].body).toBe("loss 2");
  m.selectTab(1);
  m.close();
  m.close();
  expect(saved).toEqual([0, 1]);
});
test("a training-only profile can watch without inference access and receives the matching final counters", async () => {
  const url = server((r) => {
    const path = new URL(r.url).pathname;
    if (path === "/v1/models") return new Response(null, { status: 403 });
    if (path === "/api/train/status")
      return json({
        ...status(),
        is_training_running: false,
        phase: "completed",
      });
    if (path === "/api/train/runs/" + job)
      return json({
        run: { id: job, status: "completed" },
        metrics: { final_num_tokens: 597 },
      });
    return missing();
  });
  const a = workspace(url);
  a.d.open("watch");
  a.key("return");
  await a.idle();
  expect(a.d.monitor?.data.tokens).toBe(597);
  expect(a.d.monitor?.data.phase).toBe("completed");
  expect(a.d.monitor?.data.archived).not.toBe(true);
});
