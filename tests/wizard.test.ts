import { expect, test } from "bun:test";
import { join } from "node:path";
import { writeFileSync } from "node:fs";
import { server, workspace, missing, tempDir } from "./studio-helper";
import { Wizard } from "../src/wizard";
import { planTraining } from "../src/fine-tune";
import { profile, StudioClient } from "../src/remote";

const json = Response.json;
function studio(
  options: {
    manual?: boolean;
    cpu?: boolean;
    blocked?: boolean;
    refuse?: boolean;
    pending?: boolean;
    fail?: boolean;
  } = {},
) {
  const calls: { path: string; body: any }[] = [];
  let uploaded = "";
  const endpoint = server(async (r) => {
    const path = new URL(r.url).pathname;
    let body;
    if (path === "/api/hub/datasets/upload") {
      const form = await r.formData();
      uploaded = await (form.get("file") as File).text();
    } else if (r.method === "POST") body = await r.json();
    calls.push({ path, body });
    if (path === "/v1/models")
      return json({ data: [{ id: "lab/Model-7B", loaded: true }] });
    if (path === "/api/models/list")
      return json({
        models: [
          { id: "lab/Model-7B", name: "Model 7B" },
          { id: "lab/GG-GGUF", is_gguf: true },
        ],
      });
    if (path === "/api/models/local")
      return json({ models: [{ id: "ref:moon", name: "Moon" }] });
    if (path === "/api/health")
      return json({
        chat_only: !!options.cpu || !!options.blocked,
        cpu_training: options.cpu,
        chat_only_reason: "no_torch",
      });
    if (path === "/api/train/hardware")
      return json(
        options.cpu
          ? { backend: "cpu", available: false }
          : {
              available: true,
              name: "GPU 0",
              index: 0,
              vram_total_gb: 16,
              vram_used_gb: 10,
            },
      );
    if (path === "/api/hub/datasets/local")
      return json({
        datasets: [
          {
            id: "data",
            label: "birds.jsonl",
            path: "/remote/data/birds.jsonl",
            rows: 3,
          },
        ],
      });
    if (path === "/api/hub/datasets/upload")
      return json({
        stored_path: "/remote/upload/forest.jsonl",
        filename: "forest.jsonl",
      });
    if (path === "/api/hub/datasets/check-format")
      return json({
        requires_manual_mapping: options.manual,
        detected_format: options.manual ? "unknown" : "alpaca",
        columns: ["query", "answer", "token"],
        preview_samples: [
          { query: "Name a star", answer: "Sun", token: "should not show" },
          { query: "Name a planet", answer: "Mars" },
        ],
        total_rows: 3,
      });
    if (path === "/api/train/parallel/plan")
      return json({
        mode: "single",
        gpu_ids: [0],
        estimate: { required_gb: 9.81, per_gpu_gb: { single: 9.81 } },
        error: options.refuse ? { message: "Layout unavailable" } : null,
      });
    if (path === "/api/train/token-preview")
      return json({
        samples: [
          {
            num_tokens: 2,
            num_trained: 1,
            tokens: [
              [1, " Prompt", false],
              [2, "Sun", true],
            ],
            truncated_from: 8,
          },
        ],
      });
    if (path === "/api/train/start")
      return options.fail
        ? new Response("", { status: 502 })
        : json({
            job_id: "job_sequoia",
            status: options.pending ? "pending" : "queued",
            message: "Queued",
          });
    if (path.startsWith("/api/train/start-requests/"))
      return json({
        start_request_id: path.split("/").at(-1),
        job_id: "job_sequoia",
        state: "accepted",
      });
    if (path === "/openapi.json")
      return json({
        paths: {
          "/api/train/start": {
            post: {
              summary: "Start training",
              requestBody: {
                required: true,
                content: {
                  "application/json": {
                    schema: {
                      required: ["model_name", "format_type"],
                      properties: {
                        model_name: { type: "string" },
                        format_type: { type: "string" },
                        local_datasets: {
                          type: "array",
                          items: { type: "string" },
                        },
                        num_epochs: { type: "integer" },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      });
    return missing();
  });
  const a = workspace(endpoint);
  const begin = async () => {
    a.key("return");
    await a.idle();
    a.key("n");
    await a.idle();
    expect(a.d.wizard?.stage).toBe("model");
  };
  const review = async () => {
    await begin();
    a.key("return", "return");
    await a.idle();
    a.key("return", "s", "return");
    await a.idle();
  };
  const requests = (p: string) => calls.filter((c) => c.path === p);
  return { ...a, begin, review, requests, uploaded: () => uploaded };
}
test("guided fine-tune inspects, maps, edits exact values, estimates, previews, and launches only once", async () => {
  const a = studio({ manual: true });
  await a.begin();
  const { key, idle, screen, insert, d, sizes, requests } = a;
  sizes();
  key("return");
  expect(screen()).toContain("birds.jsonl");
  sizes();
  key("return");
  await idle();
  expect(screen()).toContain("Name a star");
  expect(screen()).not.toContain("should not show");
  key("]");
  expect(screen()).toContain("Name a planet");
  sizes();
  key("return", "return");
  expect(screen()).toContain("Assign user and assistant");
  key("l", "j", "l", "l", "return", "return");
  expect(d.wizard?.stage).toBe("settings");
  key("s", "j", "j", "i", { ctrl: true, name: "u" });
  insert("-5");
  key("return");
  expect(screen()).toContain("whole number");
  key({ ctrl: true, name: "u" });
  insert("42");
  key("return", "return");
  await idle();
  sizes();
  expect(screen()).toContain("9.81 GB");
  expect(screen()).toContain("exceeds currently free VRAM");
  expect(
    requests("/api/train/parallel/plan")[0].body.local_datasets,
  ).toBeUndefined();
  expect(requests("/api/train/start")).toHaveLength(0);
  key("v");
  await idle();
  expect(screen()).toContain("Truncated from 8");
  sizes();
  key("escape", { ctrl: true, name: "y" });
  expect(JSON.parse(a.copies[0]).max_steps).toBe(42);
  key("f3");
  await idle();
  expect(d.request?.values.size).toBe(4);
  key("escape", "return");
  expect(requests("/api/train/start")).toHaveLength(0);
  key("y", "y");
  await idle();
  const posts = requests("/api/train/start");
  expect(posts).toHaveLength(1);
  expect(posts[0].body).toMatchObject({
    model_name: "lab/Model-7B",
    training_type: "LoRA/QLoRA",
    load_in_4bit: true,
    use_lora: true,
    max_steps: 42,
    batch_size: 1,
    max_seq_length: 256,
    local_datasets: ["/remote/data/birds.jsonl"],
    custom_format_mapping: { query: "user", answer: "assistant" },
  });
  expect(posts[0].body.start_request_id).toMatch(/^sloth-/);
  expect(d.monitor?.data.job).toBe("job_sequoia");
});
test("upload has a distinct confirmation, sends only the reviewed file, and uses the returned server path", async () => {
  const a = studio({ cpu: true });
  await a.begin();
  expect(
    a.d.wizard?.choices.find((r) => r.value.endsWith("GGUF")),
  ).toBeUndefined();
  a.insert("/models/qwen");
  a.key("return", "o");
  const file = join(tempDir(), "forest.jsonl");
  writeFileSync(file, '{"q":"Moon"}');
  a.insert(file);
  a.key("return", "return");
  expect(a.screen()).toContain("Confirm file upload");
  a.sizes();
  expect(a.uploaded()).toBe("");
  writeFileSync(file, '{"q":"changed"}');
  a.key("y");
  await a.idle();
  expect(a.uploaded()).toBe("");
  expect(a.d.message).toContain("file changed");
  a.key("escape", "o");
  a.insert(file);
  a.key("return", "y");
  await a.idle();
  expect(a.uploaded()).toBe('{"q":"changed"}');
  expect(
    a.requests("/api/hub/datasets/check-format")[0].body.dataset_name,
  ).toBe("/remote/upload/forest.jsonl");
  a.key("return", "s", "return");
  await a.idle();
  expect(a.d.wizard?.payload).toMatchObject({
    local_datasets: ["/remote/upload/forest.jsonl"],
    optim: "adamw_torch",
    load_in_4bit: false,
  });
  expect(JSON.stringify(a.d.wizard?.payload)).not.toContain(file);
});
test("Hub subset and split pass through, full fine-tuning clears quantization, and refusal blocks launch", async () => {
  const a = studio({ refuse: true });
  await a.begin();
  a.key("return", "i");
  a.insert("land/trees");
  a.key("return");
  a.insert("maple");
  a.key("return", { ctrl: true, name: "u" });
  a.insert("small");
  a.sizes();
  a.key("return");
  await a.idle();
  expect(a.requests("/api/hub/datasets/check-format")[0].body).toMatchObject({
    dataset_name: "land/trees",
    subset: "maple",
    train_split: "small",
  });
  a.key("return", "right", "right", "return");
  await a.idle();
  expect(a.d.wizard?.payload).toMatchObject({
    hf_dataset: "land/trees",
    subset: "maple",
    train_split: "small",
    use_lora: false,
    load_in_4bit: false,
    training_type: "Full Finetuning",
  });
  a.key("y");
  expect(a.screen()).toContain("Layout unavailable");
  expect(a.requests("/api/train/start")).toHaveLength(0);
});
for (const [name, options] of [
  ["pending", { pending: true }],
  ["lost response", { fail: true }],
] as const)
  test(
    name + " uses the start ID to reconcile without duplicate POSTs",
    async () => {
      const a = studio(options);
      await a.review();
      a.key("y");
      await a.idle();
      expect(a.d.wizard?.stage).toBe("pending");
      a.sizes();
      const id = a.requests("/api/train/start")[0].body.start_request_id;
      a.key("y", "r");
      await a.idle();
      expect(a.requests("/api/train/start")).toHaveLength(1);
      expect(a.requests("/api/train/start-requests/" + id)).toHaveLength(1);
      expect(a.d.monitor?.data.job).toBe("job_sequoia");
    },
  );
test("chat-only server is blocked unless CPU training is explicitly available", async () => {
  const a = studio({ blocked: true });
  await a.review();
  a.key("y");
  expect(a.d.wizard?.stage).toBe("review");
  expect(a.requests("/api/train/start")).toHaveLength(0);
});
test("an older Studio can lack the planner and never shows fabricated memory figures", async () => {
  const endpoint = server(() => missing());
  const plan = await planTraining(
    new StudioClient(profile(endpoint, "", "none")),
    new AbortController().signal,
    { model_name: "test" },
  );
  expect(plan.estimate).toBeUndefined();
  expect(plan.warnings[0]).toContain("no memory planner");
});
test("Emacs movement on configure retains ordinary typing in the editor", () => {
  const g = new Wizard(
    { cpu: false, blocked: "", models: [], datasets: [], unavailable: [] },
    "Emacs",
  );
  g.go("settings");
  g.key({ name: "n", ctrl: true });
  g.key({ name: "i" });
  g.key({ name: "u", ctrl: true });
  g.insert("3");
  g.key({ name: "return" });
  expect(g.values.epochs).toBe("3");
});
test("a loaded adapter advertised by display name is not offered as base weights", async () => {
  const { catalog } = await import("../src/fine-tune");
  const { profile, StudioClient } = await import("../src/remote");
  const endpoint = server((r) =>
    r.url.endsWith("models/loras")
      ? json({ loras: [{ adapter_path: "/saved/tree", display_name: "tree" }] })
      : missing(),
  );
  const rows = await catalog(
    new StudioClient(profile(endpoint, "", "none")),
    AbortSignal.timeout(2000),
    [
      { name: "tree", value: "tree", detail: "Loaded", loaded: true },
      {
        name: "river",
        value: "river",
        detail: "Loaded",
        loaded: true,
        adapter: true,
      },
      { name: "base", value: "base", detail: "Weights", loaded: true },
    ],
  );
  expect(rows.models.map((m) => m.value)).toContain("base");
  expect(rows.models.map((m) => m.value)).not.toContain("tree");
  expect(rows.models.map((m) => m.value)).not.toContain("river");
});
