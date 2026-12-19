import { expect, test } from "bun:test";
import { profile } from "../src/remote";
import { missing, server, tempDir, until, workspace } from "./studio-helper";

const json = Response.json;
const complete = (model: string, content: string) =>
  json({
    model,
    choices: [{ message: { content } }],
    usage: { completion_tokens: 4 },
  });
function stream(model: string, word: string, delay = 5) {
  const data = (v: unknown) => "data: " + JSON.stringify(v) + "\n\n";
  const bytes = (text: string) => new TextEncoder().encode(text);
  let stopped = false;
  return new Response(
    new ReadableStream({
      async start(c) {
        c.enqueue(
          bytes(data({ model, choices: [{ delta: { content: word } }] })),
        );
        await Bun.sleep(delay);
        if (stopped) return;
        c.enqueue(
          bytes(
            data({ model, choices: [{ delta: { content: " tree" } }] }) +
              data({
                usage: { completion_tokens: 2 },
                timings: { predicted_per_second: 24.2 },
              }) +
              "data: [DONE]\n\n",
          ),
        );
        c.close();
      },
      cancel() {
        stopped = true;
      },
    }),
    { headers: { "content-type": "text/event-stream" } },
  );
}
test("parallel answers stream independently with shared settings, focused copy, scrolling, word highlights and no chat spillover", async () => {
  const calls: any[] = [];
  const url = server(async (r) => {
    if (r.url.endsWith("/v1/models"))
      return json({
        data: [
          { id: "base", loaded: true },
          { id: "forest", loaded: true },
        ],
      });
    const b = await r.json();
    calls.push(b);
    return stream(b.model, b.model === "base" ? "pine" : "oak", 80);
  });
  const { key, sizes, screen, d, insert, idle, copies } = workspace(url);
  key("return");
  await idle();
  key("return");
  insert("private chat");
  key("f2", "p");
  expect(screen()).toContain("Compare with");
  sizes();
  key("return");
  sizes();
  key({ name: "o", ctrl: true }, "right", "down", "down");
  insert("Short replies");
  key({ name: "s", ctrl: true });
  insert("Choose one");
  key("return");
  await until(() => d.compare!.lanes.every((l) => l.state === "streaming"));
  expect(screen()).toContain("pine");
  expect(screen()).toContain("oak");
  key("tab", "pageup");
  await idle();
  expect(calls).toHaveLength(2);
  for (const b of calls) {
    expect(b.messages).toEqual([
      { role: "system", content: "Short replies" },
      { role: "user", content: "Choose one" },
    ]);
    expect(b.temperature).toBe(0.1);
    expect(b.use_adapter).toBeUndefined();
  }
  expect(screen(150, 36)).toContain("24.2 tok/s");
  expect(screen(56, 24)).toContain("oak tree");
  key({ name: "y", ctrl: true }, { name: "t", ctrl: true });
  expect(copies).toEqual(["oak tree"]);
  expect(screen()).toContain("Unique words highlighted");
  expect(d.compare?.draft.value).toBe("");
  sizes();
  key("up");
  expect(d.compare?.draft.value).toBe("Choose one");
  key("escape", "return");
  expect(d.thread.draft.value).toBe("private chat");
});
test("two endpoints authenticate separately, ask before sending, and cancelling a new selection restores the original destination", async () => {
  const auth: string[] = [],
    targets: string[] = [];
  const left = server((r) =>
    r.url.endsWith("/v1/models")
      ? json({ data: [{ id: "A" }] })
      : complete("A", "one"),
  );
  const right = server((r) => {
    auth.push(r.headers.get("authorization") || "");
    if (r.url.endsWith("/v1/models")) return json({ data: [{ id: "B" }] });
    targets.push("right");
    return complete("B", "two");
  });
  const third = server((r) => {
    if (r.url.endsWith("/v1/models")) return json({ data: [{ id: "C" }] });
    targets.push("third");
    return missing();
  });
  const { key, d, insert, idle, screen } = workspace(left, tempDir(), "Emacs", [
    profile(left, "one", "none"),
    profile(right, "two", "session"),
    profile(third, "three", "none"),
  ]);
  d.open("compare");
  key("return");
  await idle();
  key("return", "return");
  expect(d.compare?.stage).toBe("secret");
  insert("moon-test-key");
  expect(screen()).not.toContain("moon-test-key");
  key("return");
  await idle();
  expect(d.compare?.secret.value).toBe("");
  key("return");
  insert("shared question");
  key("return");
  expect(screen()).toContain("Send this prompt");
  key("escape");
  expect(targets).toHaveLength(0);
  key("return", "y");
  await idle();
  expect(targets).toEqual(["right"]);
  key("f2", "e", { name: "n", ctrl: true }, "return");
  await idle();
  expect(screen()).toContain("Compare with  /  three");
  key("escape", "up", "return");
  await idle();
  expect(targets).toEqual(["right", "right"]);
  expect(auth).toEqual([
    "Bearer moon-test-key",
    "Bearer moon-test-key",
    "Bearer moon-test-key",
  ]);
});
test("a failed model leaves the other result intact and retry targets only the failed model", async () => {
  const calls: string[] = [];
  let skip = true;
  const url = server(async (r) => {
    if (r.url.endsWith("/v1/models"))
      return json({
        data: [
          { id: "first", loaded: true },
          { id: "second", loaded: true },
        ],
      });
    const { model } = await r.json();
    calls.push(model);
    if (model === "second" && skip) {
      skip = false;
      return new Response(null, { status: 503 });
    }
    return complete(model, "hello");
  });
  const { key, d, screen, idle, insert } = workspace(url);
  key("return");
  await idle();
  key("p", "return");
  insert("say hello");
  key("return");
  await idle();
  expect(d.compare?.lanes[0].text).toBe("hello");
  expect(d.compare?.draft.value).toBe("say hello");
  expect(screen()).toContain("failed");
  key({ name: "r", ctrl: true });
  await idle();
  expect(calls.filter((x) => x === "first")).toHaveLength(1);
  expect(calls.filter((x) => x === "second")).toHaveLength(2);
  expect(d.compare?.lanes.every((l) => l.state === "done")).toBe(true);
});
test("Studio adapter comparison disables and enables the same LoRA in order", async () => {
  let active = 0,
    peak = 0;
  const switches: boolean[] = [];
  const url = server(async (r) => {
    if (r.url.endsWith("/v1/models"))
      return json({ data: [{ id: "finetuned", loaded: true, is_lora: true }] });
    const b = await r.json();
    switches.push(b.use_adapter);
    peak = Math.max(peak, ++active);
    await Bun.sleep(15);
    active--;
    return complete(b.model, b.use_adapter ? "With" : "Without");
  });
  const { key, idle, screen, d } = workspace(url);
  key("return");
  await idle();
  key("p", "a");
  await idle();
  key({ ctrl: true, name: "s" }, "return");
  await idle();
  expect(screen()).toContain("Sequential");
  expect(switches).toEqual([false, true]);
  expect(peak).toBe(1);
  expect(d.compare?.collision).toBe(false);
});
test("cancel closes both pending streams and leaves the draft, with no late commit", async () => {
  const url = server((r) =>
    r.url.endsWith("/v1/models")
      ? json({
          data: [
            { id: "a", loaded: true },
            { id: "b", loaded: true },
          ],
        })
      : stream("model", "fragment", 80),
  );
  const { key, idle, insert, d } = workspace(url);
  key("return");
  await idle();
  key("p", "return");
  insert("my draft");
  key("return");
  await until(() => d.compare!.lanes.every((l) => l.text === "fragment"));
  key("escape");
  await Bun.sleep(100);
  expect(d.compare?.draft.value).toBe("my draft");
  expect(
    d.compare?.lanes.every(
      (l) => l.state === "stopped" && l.text === "fragment",
    ),
  ).toBe(true);
});
test("two requested models returning the same model ID are flagged", async () => {
  const url = server((r) =>
    r.url.endsWith("/v1/models")
      ? json({
          data: [
            { id: "a", loaded: true },
            { id: "b", loaded: true },
          ],
        })
      : complete("a", "hello"),
  );
  const { key, idle, insert, screen } = workspace(url);
  key("return");
  await idle();
  key("p", "return");
  insert("go");
  key("return");
  await idle();
  expect(screen()).toContain("same model");
});
test("an opaque Studio status handle must match both the loaded model list and the LoRA directory", async () => {
  let loaded = "another-model";
  const url = server((r) => {
    const p = new URL(r.url).pathname;
    if (p === "/v1/models")
      return json({ data: [{ id: "rain", loaded: true }] });
    if (p === "/api/inference/status")
      return json({ active_model: "ref:canopy", is_gguf: false });
    if (p === "/api/inference/loaded-models")
      return json({ data: [{ id: loaded, loaded: true }] });
    if (p === "/api/models/loras")
      return json({
        loras: [{ display_name: "rain", adapter_path: "/saved/rain" }],
      });
    return missing();
  });
  const a = workspace(url);
  a.key("return");
  await a.idle();
  a.key("p", "a");
  await a.idle();
  expect(a.d.compare?.stage).not.toBe("prompt");
  loaded = "rain";
  a.key("a");
  await a.idle();
  expect(a.d.compare?.lanes.map((l) => l.useAdapter)).toEqual([false, true]);
  expect(a.screen(112, 34, 1)).not.toBe(a.screen(112, 34, 23));
  a.s.prefs.motion = false;
  expect(a.screen(112, 34, 1)).toBe(a.screen(112, 34, 23));
});
