import { test, expect } from "bun:test";
import { server, workspace, missing } from "./studio-helper";
import { profile, StudioClient } from "../src/remote";
import { replayForm, studioForm } from "../src/handoff";
const string = { type: "string" },
  boolean = { type: "boolean" };
const json = Response.json;
const operation = (required: string, properties: Record<string, object>) => ({
  post: {
    summary: "Studio form",
    requestBody: {
      required: true,
      content: {
        "application/json": {
          schema: {
            type: "object",
            required: [required],
            properties,
          },
        },
      },
    },
  },
});
const start = "/api/train/start",
  infer = "/api/inference/load",
  open = "/api/export/load-checkpoint";
const schema = {
  paths: {
    [start]: operation("model_name", {
      model_name: string,
      local_datasets: { type: "array", items: string },
      project_name: string,
      enable_wandb: boolean,
      trust_remote_code: boolean,
      hf_token: string,
      wandb_api_key: string,
      preference: { type: "object" },
      start_request_id: string,
      resume_from_checkpoint: string,
    }),
    [infer]: operation("model_path", {
      model_path: string,
      is_lora: boolean,
      load_in_4bit: boolean,
    }),
    [open]: operation("checkpoint_path", {
      checkpoint_path: string,
      load_in_4bit: boolean,
    }),
    "/api/export/export/gguf": operation("save_directory", {
      save_directory: string,
      quantization_method: string,
      expected_checkpoint: string,
    }),
  },
};
const run = {
  id: "rain",
  status: "stopped",
  model_name: "base",
  output_dir: "ref:stopped",
  display_name: "Rain canopy",
  can_resume: true,
};
const config = {
  model_name: "base",
  project_name: "Rain canopy",
  local_datasets: ["ref:forest"],
  enable_wandb: true,
  trust_remote_code: true,
  hf_token: "private",
  wandb_api_key: "private",
  preference: { api_key: "private", beta: 0.2 },
  start_request_id: "stale",
  resume_from_checkpoint: "ref:older",
};
const fixture = () => {
  const calls: { path: string; body: any }[] = [];
  let resumable = true;
  const url = server(async (r) => {
    const path = new URL(r.url).pathname;
    if (r.method === "POST") calls.push({ path, body: await r.json() });
    if (path === "/v1/models")
      return json({ data: [{ id: "base", loaded: true }] });
    if (path === "/openapi.json") return json(schema);
    if (path === "/api/train/runs") return json({ runs: [run], total: 1 });
    if (path === "/api/train/runs/rain")
      return json({ run: { ...run, can_resume: resumable }, config });
    if (path === "/api/train/status")
      return json({
        phase: "completed",
        job_id: "new-job",
        metric_history: {},
      });
    if (path === start) return json({ status: "queued", job_id: "new-job" });
    if (path === "/api/models/checkpoints")
      return json({
        models: [
          {
            name: "Rain canopy",
            peft_type: "LORA",
            is_quantized: false,
            base_model: "base",
            checkpoints: [
              { path: "ref:adapter", display_name: "step 5" },
              { display_name: "missing path" },
            ],
          },
        ],
      });
    if (path === open) return json({ success: true, message: "loaded" });
    if (path === infer)
      return json({ status: "loaded", model_identifier: "base" });
    return missing();
  });
  return {
    url,
    calls,
    block: () => {
      resumable = false;
    },
  };
};
test("history resumes only the current checkpoint and never reuses credentials, request ID or remote-code approval", async () => {
  const { url, calls, block } = fixture();
  const a = workspace(url);
  a.key("return");
  await a.idle();
  a.key("?");
  a.insert("history");
  a.sizes();
  a.key("return");
  await a.idle();
  expect(a.screen()).toContain("Can resume");
  a.key("d");
  await a.idle();
  a.key("r");
  const first = JSON.parse(a.d.request!.ready!.body as string);
  expect(first).not.toHaveProperty("resume_from_checkpoint");
  expect(first).toMatchObject({
    model_name: "base",
    preference: { beta: 0.2 },
    local_datasets: ["ref:forest"],
  });
  expect(JSON.stringify(first)).not.toMatch(
    /private|trust_remote_code|enable_wandb|stale/,
  );
  a.key("escape", "escape", "m");
  await a.idle();
  a.key("r");
  const second = JSON.parse(a.d.request!.ready!.body as string);
  expect(second.resume_from_checkpoint).toBe("ref:stopped");
  expect(second.start_request_id).not.toBe(first.start_request_id);
  a.key("return");
  expect(calls.length).toBe(0);
  a.key("y");
  await a.idle();
  expect(calls[0]).toEqual({ path: start, body: second });
  expect(a.d.monitor?.data.job).toBe("new-job");
  block();
  const client = new StudioClient(profile(url, "", "none"));
  await expect(
    replayForm(client, AbortSignal.timeout(1500), "Vim", "rain", true),
  ).rejects.toThrow("no resumable checkpoint");
  expect(calls.filter((c) => c.path === start)).toHaveLength(1);
});
test("checkpoint shortcuts prefill the server path, leave the user in control and never substitute base weights", async () => {
  const { url, calls } = fixture();
  const a = workspace(url);
  a.key("return");
  await a.idle();
  a.key("c");
  await a.idle();
  expect(a.d.choices).toHaveLength(1);
  a.key("i");
  await a.idle();
  a.key("r");
  expect(JSON.parse(a.d.request!.ready!.body as string)).toEqual({
    model_path: "ref:adapter",
    is_lora: true,
    load_in_4bit: false,
  });
  a.key("escape", "escape", "e");
  await a.idle();
  a.key("r");
  expect(JSON.parse(a.d.request!.ready!.body as string)).toEqual({
    checkpoint_path: "ref:adapter",
    load_in_4bit: false,
  });
  expect(calls).toHaveLength(0);
  a.key("y");
  await a.idle();
  expect(calls[0].path).toBe(open);
  a.key("g");
  await a.idle();
  expect(a.d.request?.spec.path).toBe("/api/export/export/gguf");
  const f = a.d.request!;
  expect(
    f.values.get(
      f.fields.find((field) => field.name === "expected_checkpoint")!,
    ),
  ).toBe("ref:adapter");
  expect(calls).toHaveLength(1);
});
test("a server schema cannot turn a checkpoint into a file upload", async () => {
  const url = server(() =>
    json({
      paths: {
        [infer]: {
          post: {
            requestBody: {
              content: {
                "multipart/form-data": {
                  schema: {
                    properties: {
                      model_path: { type: "string", format: "binary" },
                    },
                  },
                },
              },
            },
          },
        },
      },
    }),
  );
  const client = new StudioClient(profile(url, "", "none"));
  await expect(
    studioForm(client, AbortSignal.timeout(1500), "Emacs", infer, "Load", {
      model_path: "/etc/hosts",
    }),
  ).rejects.toThrow("upload fields");
});
test("command menu dispatches in context, filters with Emacs and preserves model selection", async () => {
  const { url } = fixture();
  const a = workspace(url, undefined, "Emacs");
  a.key("f1");
  expect(a.screen()).toContain("Add endpoint");
  a.key("escape", "return");
  await a.idle();
  a.key("?");
  a.insert("checkpoint");
  expect(a.d.menu?.matches[0].title).toBe("Checkpoints");
  a.key({ name: "u", ctrl: true }, { name: "n", ctrl: true });
  expect(a.d.menu?.row).toBe(1);
  a.key({ name: "g", ctrl: true });
  expect(a.d.menu).toBeUndefined();
  expect(a.d.row).toBe(0);
  a.key("return");
  a.insert("?");
  expect(a.d.thread.draft.value).toBe("?");
});

test("Vim command search treats the first typed letter as text", async () => {
  const { url } = fixture();
  const a = workspace(url);
  a.key("return");
  await a.idle();
  for (const [query, title] of [
    ["history", "Training history"],
    ["load", "Load for inference"],
    ["job", "Live training"],
    ["key", undefined],
    ["garden", undefined],
  ] as const) {
    a.key("?", ...query);
    expect(a.d.menu?.query.value).toBe(query);
    expect(a.d.menu?.matches[0]?.title).toBe(title);
    expect(a.d.screen).toBe("models");
    a.key("escape");
  }
  a.key("?", ..."history", "return");
  await a.idle();
  expect(a.d.screen).toBe("history");
});

test("a profile's command menu can open comparison or training without a detour through chat", async () => {
  const { url } = fixture();
  const a = workspace(url);
  a.key("?", ..."compare", "return");
  await a.idle();
  expect(a.screen()).toContain("Choose model A");
  a.key("escape", "escape");
  expect(a.d.screen).toBe("endpoints");
  a.key("?", ..."watch", "return");
  await a.idle();
  expect(a.d.monitor?.data.job).toBe("new-job");
});

test("a training-only profile can open the wizard when chat is unavailable", async () => {
  let allowed = false;
  const url = server((req) => {
    const path = new URL(req.url).pathname;
    if (path === "/v1/models") return new Response(null, { status: 403 });
    if (path === "/api/train/hardware")
      return allowed
        ? json({ backend: "cpu" })
        : new Response(null, { status: 401 });
    if (path === "/api/models/list")
      return json({ models: [{ id: "train-only" }] });
    return missing();
  });
  const a = workspace(url);
  a.key("n");
  await a.idle();
  expect(a.d.wizard).toBeUndefined();
  expect(a.d.screen).toBe("endpoints");
  allowed = true;
  a.key("return");
  await a.idle();
  expect(a.screen()).toContain("Choose a base model");
  expect(a.screen()).toContain("train-only");
});
