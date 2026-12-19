import { parse } from "@openuidev/lang-core";
import source from "./workflows.openui" with { type: "text" };
const spec = (...names: string[]) => ({
  params: names.map((name) => ({ name, required: true })),
});
const doc = parse(
  source,
  new Map([
    ["Deck", spec("items")],
    ["Flow", spec("title", "command", "description", "fields")],
  ]),
);
if (!doc.root || doc.meta.errors?.length)
  throw Error(JSON.stringify(doc.meta.errors));
type Flow = {
  title: string;
  command: string;
  description: string;
  fields: string;
};
export const flows = (doc.root.props.items as { props: Flow }[]).map(
  ({ props: p }) => ({ ...p, fields: p.fields.split(" ").filter(Boolean) }),
);
export type Recipe = (typeof flows)[number];
export type Values = Record<string, string>;
export const label = (f: string) => f.replace(/^--/, "").replace(/[!?*]$/, "");
export const required = (f: string) =>
  f.endsWith("*") || (!f.startsWith("--") && !f.endsWith("?"));
export function split(s: string) {
  const args: string[] = [];
  let quote = "",
    word = "",
    active = false,
    escape = false;
  for (const c of s) {
    if (escape) {
      word += c;
      escape = false;
      continue;
    }
    if (c === "\\" && quote !== "'") {
      escape = active = true;
      continue;
    }
    if (quote) {
      if (c === quote) quote = "";
      else word += c;
      continue;
    }
    if (c === "'" || c === '"') {
      quote = c;
      active = true;
      continue;
    }
    if (/\s/.test(c)) {
      if (active) args.push(word);
      active = false;
      word = "";
      continue;
    }
    word += c;
    active = true;
  }
  if (quote || escape) throw Error("Finish the quote or escape in arguments.");
  if (active) args.push(word);
  return args;
}
export function build(flow: Recipe, v: Values) {
  const a = split(flow.command);
  if (
    ["start", "connect"].includes(flow.command) &&
    !v["agent?"]?.trim() &&
    flow.fields.some((f) => f.startsWith("--") && v[f]?.trim())
  ) {
    throw Error("Choose an agent before setting agent options.");
  }
  for (const f of flow.fields) {
    const val = v[f];
    if (!val?.trim()) {
      if (required(f)) throw Error("Enter " + label(f) + " first.");
      continue;
    }
    if (f.startsWith("--")) a.push("--" + label(f));
    if (!f.endsWith("!")) a.push(val);
  }
  a.push(...split(v.extra || ""));
  if (!a.length) throw Error("Enter a command first.");
  return a;
}
export const shell = (a: string[]) =>
  ["unsloth", ...a]
    .map((s) =>
      /^[\w@/.=:,+-]+$/.test(s) ? s : "'" + s.replaceAll("'", "'\\''") + "'",
    )
    .join(" ");
export const hints: Values = {
  model: "Hub ID or local path",
  checkpoint: "Directory containing the trained checkpoint",
  "output-dir": "Directory to write results into",
  prompt: "Enter a prompt as plain text, without surrounding quotes",
  image: "Image path for a vision model",
  "system-prompt": "Instructions to apply before the first message",
  "max-new-tokens": "Maximum number of generated tokens",
  "max-seq-length": "Context window in tokens",
  "batch-size": "Examples processed in one batch",
  "lora-r": "Adapter rank. Larger values use more memory.",
  "lora-alpha": "Scaling parameter for the LoRA update",
  "lora-dropout": "Fraction dropped during training, for example 0.05",
  "gradient-accumulation-steps": "Batches per optimizer update",
  "save-steps": "Number of steps between checkpoints",
  "repo-id": "Hub destination, for example username/model-name",
  "push-to-hub": "Publish the exported model to the Hugging Face Hub",
  "env-var": "Name of the variable containing your API key, never the key",
  "no-launch": "Print setup instructions instead of launching the agent",
  dataset: "Hub dataset ID",
  "local-dataset": "Path to local data",
  config: "YAML or JSON path",
  tasks: "mmlu,gsm8k or a task file",
  format: "gguf or merged-16bit",
  quantization: "q4_k_m",
  agent: "e.g. codex or claude",
  "training-type": "lora or full",
  "dry-run": "Inspect settings without applying changes",
  extra: "Quote values with spaces. No shell expansion.",
  "learning-rate": "e.g. 0.0002",
  "num-epochs": "e.g. 1",
  port: "8888",
  host: "127.0.0.1",
};

// Suggested values remain editable for backend versions with additional choices.
const options: Record<string, string[]> = {
  "training-type": ["lora", "full"],
  "format-type": [
    "auto",
    "alpaca",
    "chatml",
    "sharegpt",
    "conversational",
    "raw",
  ],
  "gradient-checkpointing": ["unsloth", "true", "none"],
  format: ["gguf", "merged-16bit", "merged-4bit", "lora"],
  quantization: ["q4_k_m", "q8_0", "q5_k_m", "f16"],
  backend: ["unsloth", "hf", "vllm"],
  engine: ["auto", "vllm", "sglang", "strata"],
  "engine-precision": ["auto", "bf16", "fp16", "int4", "int8", "fp8"],
  "engine-parallelism": ["tensor", "pipeline", "data"],
  "gpu-memory-mode": ["auto", "manual"],
  kernel: ["xformers", "flash_attn", "causal_conv1d", "mamba_ssm"],
  agent: [
    "codex",
    "claude",
    "openclaw",
    "opencode",
    "hermes",
    "pi",
    "dsh",
    "antigravity",
    "vibe",
    "vscode",
  ],
};
export function suggestions(command: string, field: string) {
  if (command === "mcp add" && label(field) === "agent")
    return ["codex", "claude-code", "cursor", "generic"];
  return options[label(field)] ?? [];
}
