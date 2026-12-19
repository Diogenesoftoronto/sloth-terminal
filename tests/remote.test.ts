import { afterEach, expect, test } from "bun:test";
import { join } from "node:path";
import { tmpdir } from "node:os";
import {
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import {
  baseURL,
  loadProfiles,
  profile,
  storeProfiles,
  StudioClient,
} from "../src/remote";
import { Session, type Key } from "../src/state";
import { view } from "../src/view";
import { sparkline } from "../src/desk-view";
import { linkSky, orbit } from "../src/art";
import { commandRows } from "../src/cards";
import { shell } from "../src/model";

const cleanup: (() => void)[] = [];
afterEach(() => {
  while (cleanup.length) cleanup.pop()!();
});
function temp() {
  const dir = mkdtempSync(join(tmpdir(), "sloth-endpoint-"));
  cleanup.push(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}
function serve(handler: (r: Request) => Response | Promise<Response>) {
  const server = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: handler });
  cleanup.push(() => server.stop(true));
  return "http://127.0.0.1:" + server.port;
}
function setup() {
  const calls: string[][] = [];
  const copies: string[] = [];
  const s = new Session(
    { mode: "Vim", motion: false },
    null,
    false,
    () => {},
    (a) => {
      calls.push(a);
      return "";
    },
    () => {},
    (v) => {
      copies.push(v);
      return true;
    },
  );
  const dir = temp();
  s.desk.init(dir);
  s.desk.profiles = [
    { ...profile("localhost:8888", "Test", "none"), source: "local" },
  ];
  s.desk.index = 0;
  const k = (...keys: (Key | string)[]) => {
    for (const key of keys)
      s.key(typeof key === "string" ? { name: key, sequence: key } : key);
  };
  const screen = (w = 98, h = 30, t = 1) =>
    view(s, w, h, t)
      .map((r) => r.map((a) => a[0]).join(""))
      .join("\n");
  const idle = async () => {
    for (let i = 0; i < 100 && s.desk.busy; i++) await Bun.sleep(5);
    expect(s.desk.busy).toBe("");
  };
  return { dir, s, k, idle, screen, calls, copies, d: s.desk };
}
test("endpoint normalization preserves mount paths and rejects credentials and insecure addresses", () => {
  expect(baseURL("localhost:7788/v1/")).toBe("http://localhost:7788");
  expect(baseURL("https://Studio.Example.org/team/gpu/v1")).toBe(
    "https://studio.example.org/team/gpu",
  );
  expect(baseURL("[::1]:7788/")).toBe("http://[::1]:7788");
  expect(baseURL("gpu.example.org")).toBe("https://gpu.example.org");
  for (const url of [
    "",
    "http://remote.example",
    "http://localhost.example.com",
    "https://a:x@example.org",
    "https://host/?secret",
    "https://host#fragment",
    "ftp://host",
    "https://s\nite",
    "https://host\\evil",
    "127.0.0.1:99999",
  ])
    expect(() => baseURL(url)).toThrow();
});
test("only saved profile fields reach a private file, environment suggestions are opt-in", () => {
  const dir = temp();
  const entry = profile("lab.example.org", "Lab", "environment");
  const extra = { ...entry, key: "must-not-persist" };
  storeProfiles(dir, [extra, { ...entry, source: "local" }], entry.url);
  const path = join(dir, "endpoints.json");
  const data = JSON.parse(readFileSync(path, "utf8"));
  expect(data).toEqual({ profiles: [entry], recent: entry.url });
  expect(statSync(path).mode & 0o777).toBe(0o600);
  const result = loadProfiles(dir, {
    SLOTH_STUDIO_URL: "https://test.org/v1",
    SLOTH_STUDIO_PORT: "4123",
    UNSLOTH_API_KEY: "no",
  });
  expect(result.profiles.map((p) => p.url)).toEqual([
    entry.url,
    "https://test.org",
    "http://127.0.0.1:4123",
  ]);
  expect(result.profiles[1].auth).toBe("none");
  writeFileSync(path, "{}");
  expect(loadProfiles(dir, {}).warning).toContain("endpoints.json");
});
test("Studio picker, model details, streaming chat, drafts, training, checkpoints and directory share one explicit connection", async () => {
  const calls: { url: string; token: string | null; body?: any }[] = [];
  const server = serve(async (r) => {
    const { pathname, search } = new URL(r.url);
    const body = r.method === "POST" ? await r.json() : undefined;
    calls.push({
      url: pathname + search,
      token: r.headers.get("authorization"),
      body,
    });
    if (pathname === "/lab/v1/models")
      return Response.json({
        data: [
          { id: "cold", loaded: false },
          { id: "qwen", loaded: true, quant: "Q4", max_context_length: 8192 },
        ],
      });
    if (pathname === "/lab/api/train/status")
      return Response.json({
        phase: "training",
        job_id: "run #2",
        details: { step: 7, total_steps: 10 },
      });
    if (pathname === "/lab/api/train/metrics")
      return Response.json({
        job_id: "run #2",
        current_loss: 1.1,
        loss_history: [4, 3, 1.1],
        current_step: 7,
      });
    if (pathname === "/lab/api/models/checkpoints")
      return Response.json({
        models: [
          {
            name: "Night",
            peft_type: "LoRA",
            lora_rank: 16,
            checkpoints: [
              {
                display_name: "checkpoint-1",
                path: "/remote/runs/one",
                loss: 2,
              },
            ],
          },
        ],
      });
    if (pathname === "/lab/openapi.json")
      return Response.json({
        paths: {
          "/listen": { post: { tags: ["audio"], summary: "Generate music" } },
        },
      });
    if (pathname === "/lab/v1/chat/completions") {
      const encoder = new TextEncoder();
      const packet = encoder.encode(
        ':alive\r\n\r\ndata: {"choices":[{"delta":{"content":"Moon 🌙"}}]}\r\n\r\ndata: {"choices":[{"delta":{"content":"\\n雪\\u001b[2J"}}]}\n\ndata: [DONE]\n\n',
      );
      return new Response(
        new ReadableStream({
          async start(c) {
            const i = packet.indexOf(240) + 2;
            c.enqueue(packet.slice(0, i));
            await Bun.sleep(6);
            c.enqueue(packet.slice(i));
            c.close();
          },
        }),
        { headers: { "Content-Type": "text/event-stream" } },
      );
    }
    return new Response("", { status: 404 });
  });
  const { dir, d, s, k, idle, screen, calls: local, copies } = setup();
  k("j", "l", "i");
  s.insert("my-local-model");
  k("return", "f4");
  expect(screen()).toContain("Connect to Studio");
  k("j", "return");
  expect(d.screen).toBe("edit");
  s.insert(server + "/lab/v1");
  k("return");
  s.insert("Night lab");
  k("return", "left", "return", "return");
  expect(calls).toHaveLength(0);
  expect(d.screen).toBe("secret");
  s.insert("temporary-test-key");
  expect(screen()).not.toContain("temporary-test-key");
  k("return");
  await idle();
  expect(d.screen).toBe("models");
  expect(d.models[0].value).toBe("qwen");
  expect(screen()).toContain("8,192 ctx");
  expect(d.secret.value).toBe("");
  expect(readFileSync(join(dir, "endpoints.json"), "utf8")).not.toContain(
    "temporary-test-key",
  );
  k("return");
  s.insert("First turn");
  k("return");
  await idle();
  expect(d.thread.messages.at(-1)?.content).toBe("Moon 🌙\n雪[2J");
  k({ ctrl: true, name: "y" });
  expect(copies[0]).toContain("Moon");
  s.insert("Second turn");
  k("return");
  await idle();
  expect(calls.at(-1)?.body.messages).toHaveLength(3);
  expect(calls.at(-1)?.body.model).toBe("qwen");
  s.insert("do not lose this");
  k("f2", "j", "return");
  expect(d.thread.messages).toHaveLength(0);
  expect(d.thread.draft.value).toBe("");
  k("f2", "k", "return");
  expect(d.thread.draft.value).toBe("do not lose this");
  k("f2", "t");
  await idle();
  expect(screen()).toContain("70%");
  expect(screen()).toContain("1.1");
  expect(calls.at(-1)?.url).toEndWith("expected_job_id=run%20%232");
  k("c");
  await idle();
  expect(screen()).toContain("Night / checkpoint-1");
  k("return");
  expect(copies.at(-1)).toBe("/remote/runs/one");
  k("f3");
  await idle();
  expect(screen()).toContain("1 operations");
  k("/");
  s.insert("music");
  k("return", "c");
  expect(copies.at(-1)).toBe("POST /listen");
  expect(calls.every((c) => c.token === "Bearer temporary-test-key")).toBe(
    true,
  );
  k("escape", "escape", "escape", "escape");
  expect(d.active).toBe(false);
  expect(s.page).toBe("form");
  expect(s.values["--model"]).toBe("my-local-model");
  expect(local).toHaveLength(0);
});
test("a redirect never forwards keys or follows to another service, status failures are actionable", async () => {
  let redirected = 0;
  const target = serve(() => {
    redirected++;
    return Response.json({ data: [] });
  });
  const start = serve((r) =>
    new URL(r.url).pathname.startsWith("/private")
      ? new Response("private", { status: 401 })
      : Response.redirect(target),
  );
  const get = (url: string) =>
    new StudioClient(
      profile(url, "A", "environment"),
      "",
      "sent-only-to-chosen-host",
    ).models(AbortSignal.timeout(3000));
  await expect(get(start)).rejects.toThrow("redirected");
  expect(redirected).toBe(0);
  await expect(get(start + "/private")).rejects.toThrow("401");
  expect(
    () => new StudioClient(profile(start, "No key", "environment"), "", ""),
  ).toThrow("unset");
});
test("cancelled requests cannot overwrite a later choice or append a partial turn", async () => {
  const block = serve(async () => {
    await Bun.sleep(60);
    return Response.json({ data: [{ id: "too-late" }] });
  });
  const ok = serve(async (r) => {
    if (r.method === "POST") {
      await Bun.sleep(60);
      return Response.json({ choices: [{ message: { content: "reply" } }] });
    }
    return Response.json({ data: [{ id: "picked" }] });
  });
  const { d, k, idle, s } = setup();
  d.profiles = [profile(block, "First", "none"), profile(ok, "Second", "none")];
  k("e", "return", "escape", "j", "return");
  await idle();
  expect(d.models[0].name).toBe("picked");
  k("return");
  s.insert("draft");
  k("return", "escape");
  await Bun.sleep(100);
  expect(d.thread.messages).toHaveLength(0);
  expect(d.thread.draft.value).toBe("draft");
  k("return");
  await idle();
  expect(d.thread.messages.at(-1)?.content).toBe("reply");
  k({ name: "l", ctrl: true }, "n");
  expect(d.thread.messages).toHaveLength(2);
  k({ name: "l", ctrl: true }, "y");
  expect(d.thread.messages).toHaveLength(0);
  k("escape", "escape", "d", "n");
  expect(d.profiles).toHaveLength(2);
  k("d", "y");
  expect(d.profiles).toHaveLength(1);
});
test("remote layouts are readable at compact sizes, with safe cropping of wide characters and still scenes", () => {
  const { k, d, s, screen } = setup();
  k("e");
  const check = () => {
    for (const [w, h] of [
      [36, 14],
      [49, 23],
      [81, 25],
      [106, 35],
    ]) {
      const text = screen(w, h);
      expect(text.split("\n").length).toBeLessThan(h);
      expect(text.split("\n").every((l) => Bun.stringWidth(l) < w)).toBe(true);
      expect(text).toBe(screen(w, h, 32));
      expect(text).not.toContain("\x1b");
    }
  };
  check();
  k("a");
  s.insert("x".repeat(110));
  check();
  k("tab");
  s.insert("雪".repeat(40));
  check();
  k("escape");
  d.models = [{ name: "Model", detail: "Ready", value: "model" }];
  d.screen = "models";
  check();
  k("return");
  s.insert("星".repeat(80));
  check();
  expect(sparkline([4, 3, 2, 1], 4)).toBe("█▆▃▁");
  for (const fn of [
    linkSky,
    (w: number, t: number, h: number) => orbit(w, h, t),
  ]) {
    for (const t of [1, 8, 35, 176])
      expect(
        fn(64, t, 7).every(
          (row) => Bun.stringWidth(row.map((a) => a[0]).join("")) === 64,
        ),
      ).toBe(true);
  }
});
test("syntax-colored command preserves the exact shell-quoted arguments", () => {
  const args = [
    "train",
    "--model",
    "l'été",
    "--extra",
    "世界 and more",
    "--flag",
    "",
    "--dry-run",
  ];
  for (const w of [36, 48, 72, 102]) {
    const lines = commandRows(args, w);
    const actual = lines
      .flatMap((row) => row.slice(1, -1).map((s) => s[0]))
      .join("");
    expect(actual).toBe(shell(args));
  }
});

test("paste chooses or drafts an endpoint without connecting and changing a server forgets key access", () => {
  const { s, k, screen, d } = setup();
  k("e");
  s.insert("https://remote.example.org/team/v1/");
  expect(d.screen).toBe("edit");
  expect(d.field).toBe(1);
  expect(d.url.value).toBe("https://remote.example.org/team");
  expect(d.busy).toBe("");
  s.insert("Night lab");
  k("tab", "right", { ctrl: true, name: "s" });
  expect(d.current.auth).toBe("environment");
  k("j");
  s.insert("https://remote.example.org/team");
  expect(d.index).toBe(0);
  expect(screen()).toContain("Already saved");
  k("e", "backspace");
  expect(d.auth).toBe("none");
  expect(screen()).toContain("Address changed");
  expect(d.busy).toBe("");
  k("escape");
  s.insert("https://user:secret@site.invalid/");
  expect(d.screen).toBe("endpoints");
  expect(screen()).not.toContain("secret");
});
test("suggestions and per-model settings respect the draft, cancellation and server defaults", async () => {
  const requests: any[] = [];
  const url = serve(async (r) => {
    if (r.method === "GET")
      return Response.json({
        data: [
          { id: "moon", context_length: 2048, max_context_length: 32768 },
          { id: "forest" },
        ],
      });
    requests.push(await r.json());
    return Response.json({ choices: [{ message: { content: "done" } }] });
  });
  const { s, d, k, idle, screen } = setup();
  d.profiles = [profile(url, "Server", "none")];
  k("e", "return");
  await idle();
  expect(d.models[0].context).toBe(2048);
  k("return", "tab");
  expect(d.thread.draft.value).toContain("three-line");
  k("tab");
  expect(d.thread.draft.value).toContain("kitchen");
  k({ ctrl: true, name: "u" });
  s.insert("test");
  k("tab");
  expect(d.thread.draft.value).toBe("test");
  k({ ctrl: true, name: "o" }, "right", "down", "right", "down");
  s.insert("Speak in rhyme.");
  expect(screen()).toContain("Speak in rhyme.");
  k({ ctrl: true, name: "s" });
  expect(d.thread.draft.value).toBe("test");
  k({ ctrl: true, name: "o" }, "right", "escape", "return");
  await idle();
  expect(requests[0]).toEqual({
    model: "moon",
    stream: true,
    max_tokens: 32,
    temperature: 0,
    messages: [
      { role: "system", content: "Speak in rhyme." },
      { role: "user", content: "test" },
    ],
  });
  k("f2", "j", "r");
  await idle();
  expect(d.row).toBe(1);
  expect(screen()).toContain("1 turn");
  k("return");
  s.insert("plain");
  k("return");
  await idle();
  expect(requests[1]).toEqual({
    model: "forest",
    stream: true,
    messages: [{ role: "user", content: "plain" }],
  });
});
test("F5 picks only supported actions and uses the same request review as the API directory", async () => {
  let calls = 0;
  const url = serve(async (r) => {
    switch (new URL(r.url).pathname) {
      case "/v1/models":
        return Response.json({ data: [] });
      case "/openapi.json":
        return Response.json({
          paths: {
            "/api/system/disk": { get: {} },
            "/api/models/list": { get: {} },
            "/api/train/start": { post: {} },
            "/unrelated-route": { post: {} },
          },
        });
      case "/api/system/disk":
        calls++;
        return Response.json({ ok: true });
      default:
        throw Error("Unexpected request");
    }
  });
  const { d, s, k, idle, screen } = setup();
  d.profiles = [profile(url, "Solo", "none")];
  k("e", "return");
  await idle();
  expect(screen()).toContain("F5");
  k("f5");
  await idle();
  expect(d.actions.map((g) => g.name)).toEqual(["Models", "Train", "Studio"]);
  expect(screen()).toContain("Browse model IDs");
  k("]", "return", "r", "return");
  expect(d.request?.screen).toBe("review");
  expect(calls).toBe(0);
  k("escape", "escape", "/");
  s.insert("disk");
  k("return", "return", "r");
  expect(screen()).toContain("GET");
  expect(calls).toBe(0);
  k("return");
  await idle();
  expect(calls).toBe(1);
  expect(screen()).toContain("HTTP 200");
});

test("editing a suggested address keeps loopback available and uses the new host as its label", () => {
  const { s, d, k, dir } = setup();
  d.init(dir);
  d.index = d.profiles.findIndex((p) => p.source === "local");
  const local = d.current.url;
  k("e", { ctrl: true, name: "e" });
  expect(d.screen).toBe("endpoints");
  k("e", { ctrl: true, name: "u" });
  s.insert("https://new.example.org");
  k({ ctrl: true, name: "s" });
  expect(d.current.name).toBe("new.example.org");
  expect(d.profiles.filter((p) => p.url === local)).toHaveLength(1);
  expect(d.profiles.find((p) => p.url === local)?.source).toBe("local");
  expect(
    JSON.parse(readFileSync(join(dir, "endpoints.json"), "utf8")).profiles,
  ).toHaveLength(1);
  d.index = d.profiles.findIndex((p) => p.url === local);
  k("e", { ctrl: true, name: "s" });
  expect(d.current.source).toBeUndefined();
  k("d", "y");
  expect(d.profiles.find((p) => p.url === local)?.source).toBe("local");
});
