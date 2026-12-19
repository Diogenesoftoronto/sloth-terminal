import { basename } from "node:path";
import { statSync } from "node:fs";
import { hub, type Model } from "./models";
import {
  HttpError,
  StudioClient,
  StudioError,
  num,
  text,
  type RemoteModel,
} from "./remote";
import { readHardware, routeId, type Hardware } from "./training";
import { privateName } from "./schema";

export type Dataset = Model & {
  local: boolean;
  split?: string;
  subset?: string;
};
export type Inspection = {
  columns: string[];
  format: string;
  manual: boolean;
  mapping: Record<string, string>;
  examples: Record<string, string>[];
  count?: number;
  image: boolean;
  audio: boolean;
  warning: string;
};
export type TrainingCatalog = {
  models: Model[];
  datasets: Dataset[];
  cpu: boolean;
  blocked: string;
  hardware?: Hardware;
  unavailable: string[];
};
export type Plan = {
  mode: string;
  warnings: string[];
  error: string;
  estimate?: number;
  perDevice?: number;
  hardware?: Hardware;
  gpuIds: number[];
  reason: string;
};
export type Preview = {
  tokens: [string, boolean][];
  count: number;
  trained?: number;
  from?: number;
  hidden?: number;
};
export type Launch = { job: string; pending: boolean; message: string };
export class StartRejected extends StudioError {}
export type Payload = Record<string, unknown>;

const array = (value: unknown): any[] => (Array.isArray(value) ? value : []);
const allowedMapping = new Set([
  "user",
  "assistant",
  "system",
  "image",
  "text",
  "audio",
  "speaker",
]);
export const gguf = (id: string) => /(?:\.gguf$|[-_]gguf(?:$|\/))/i.test(id);
async function datasetApi(
  client: StudioClient,
  path: string,
  signal: AbortSignal,
  body?: object,
) {
  try {
    return await client.json("/api/hub/datasets/" + path, signal, body);
  } catch (e) {
    if (signal.aborted || !(e instanceof HttpError && e.status === 404))
      throw e;
    return client.json("/api/datasets/" + path, signal, body);
  }
}
export async function catalog(
  client: StudioClient,
  signal: AbortSignal,
  live: RemoteModel[],
  selected?: string,
): Promise<TrainingCatalog> {
  const unavailable: string[] = [];
  const discovery = AbortSignal.any([signal, AbortSignal.timeout(7000)]);
  const optional = async <T>(name: string, promise: Promise<T>) => {
    try {
      return await promise;
    } catch {
      unavailable.push(name);
      return undefined;
    }
  };
  const [list, local, files, hardware, health, loras] = await Promise.all([
    optional("Catalog", client.json("/api/models/list", discovery)),
    optional("Local models", client.json("/api/models/local", discovery)),
    optional("Datasets", datasetApi(client, "local", discovery)),
    optional("Devices", readHardware(client, discovery)),
    optional("Health", client.json("/api/health", discovery)),
    client.json("/api/models/loras", discovery).catch(() => undefined),
  ]);
  signal.throwIfAborted();
  const cpu = health?.cpu_training === true;
  const blocked =
    health?.chat_only === true &&
    !cpu &&
    !health?.hardware_detecting &&
    !health?.hardware_detection_deferred &&
    !health?.mlx_inference
      ? "Training unavailable on this server" +
        (health.chat_only_reason
          ? " · " +
            client.safeText(health.chat_only_reason).replaceAll("_", " ")
          : "")
      : "";
  const choices = new Map<string, Model>();
  const adapters = new Set(
    array(loras?.loras).flatMap((a) => [
      a?.adapter_path,
      a?.display_name,
      a?.id,
    ]),
  );
  function add(id: unknown, detail: string, name?: string) {
    const value = client.safeText(id);
    if (
      !value ||
      value !== id ||
      adapters.has(value) ||
      choices.has(value) ||
      (cpu && gguf(value))
    )
      return;
    choices.set(value, { value, name: name || value, detail });
  }
  const offer = (row: any, source: string) => {
    if (
      !row ||
      row.is_mlx ||
      row.is_lora ||
      row.is_embedding ||
      row.is_decision ||
      (cpu && (row.is_gguf || row.is_vision || row.is_audio))
    )
      return;
    const id =
      typeof row === "string" ? row : row.id || row.path || row.model_name;
    add(
      id,
      [
        source,
        row.is_vision
          ? "Vision"
          : row.is_audio
            ? "Audio"
            : row.is_gguf
              ? "GGUF"
              : "Weights",
      ].join("  ·  "),
      client.safeText(row.name),
    );
  };
  for (const row of array(local?.models)) offer(row, "On server");
  for (const m of live)
    if (
      !m.adapter &&
      !gguf(m.value) &&
      !/embed|audio|image/i.test(m.task || "")
    )
      add(m.value, "On server", m.name);
  for (const row of array(list?.models))
    if (!row?.is_gguf) offer(row, "Studio");
  for (const m of hub) add(m.value, m.detail + "  ·  Hub");
  for (const row of array(list?.models)) if (row?.is_gguf) offer(row, "Studio");
  const models = [...choices.values()];
  const i = models.findIndex((m) => m.value === selected);
  if (i > 0) models.unshift(...models.splice(i, 1));
  const datasets: Dataset[] = [];
  for (const d of array(files?.datasets)) {
    const path = client.safeText(d?.path);
    if (!path || path !== d.path) continue;
    datasets.push({
      name: client.safeText(d.label || d.id) || path,
      value: path,
      local: true,
      detail:
        "On server" +
        (num(d.rows) !== undefined ? "  ·  " + d.rows + " rows" : ""),
    });
  }
  for (const [id, label] of [
    ["yahma/alpaca-cleaned", "Instructions"],
    ["HuggingFaceH4/ultrachat_200k", "Dialogue"],
    ["stanfordnlp/imdb", "Classification"],
  ])
    datasets.push({
      value: id,
      name: id,
      local: false,
      detail: "Hub  ·  " + label,
      split: id.endsWith("ultrachat_200k") ? "train_sft" : "train",
    });
  return { models, datasets, cpu, blocked, hardware, unavailable };
}
export function uploadFile(path: string) {
  const stats = statSync(path, { throwIfNoEntry: false });
  if (!stats?.isFile() || !stats.size)
    throw new StudioError("Choose a non-empty dataset file on this computer.");
  return {
    path,
    name: basename(path),
    bytes: stats.size,
    mtime: stats.mtimeMs,
  };
}
export async function upload(
  client: StudioClient,
  signal: AbortSignal,
  file: ReturnType<typeof uploadFile>,
): Promise<Dataset> {
  const check = uploadFile(file.path);
  if (check.mtime !== file.mtime || check.bytes !== file.bytes)
    throw new StudioError("This file changed. Review the upload again.");
  const form = new FormData();
  form.append("file", Bun.file(file.path), file.name);
  const result = await datasetApi(client, "upload", signal, form);
  const path = client.safeText(result.stored_path);
  if (!path || path !== result.stored_path)
    throw new StudioError(
      "Studio did not return a dataset path. Check the server before retrying.",
    );
  return {
    value: path,
    name: client.safeText(result.filename) || file.name,
    local: true,
    detail: "Uploaded  ·  On server",
  };
}
export async function inspect(
  client: StudioClient,
  signal: AbortSignal,
  dataset: Dataset,
): Promise<Inspection> {
  const d = await datasetApi(client, "check-format", signal, {
    dataset_name: dataset.value,
    train_split: dataset.split || "train",
    subset: dataset.subset,
  });
  const columns: string[] = array(d.columns).filter(
    (x) => text(x) && text(x) === x,
  );
  if (!columns.length || !d.detected_format)
    throw new StudioError(
      "No dataset columns found. Check the dataset ID, subset and split.",
    );
  const mapping: Record<string, string> = Object.create(null);
  for (const name of columns) {
    const role = d.suggested_mapping?.[name];
    if (allowedMapping.has(role)) mapping[name] = role;
    if (name === d.detected_image_column) mapping[name] = "image";
    if (name === d.detected_audio_column) mapping[name] = "audio";
    if ((d.is_audio || d.is_image) && name === d.detected_text_column)
      mapping[name] = "text";
    if (name === d.detected_speaker_column) mapping[name] = "speaker";
  }
  function print(key: string, val: unknown) {
    if (privateName(key)) return "••••••";
    const serialized =
      typeof val === "string"
        ? val
        : JSON.stringify(val, (k, v) => (privateName(k) ? "••••••" : v));
    return client.safeText(serialized);
  }
  const examples = array(d.preview_samples)
    .slice(0, 20)
    .map((row) =>
      Object.fromEntries(columns.map((col) => [col, print(col, row?.[col])])),
    );
  return {
    format: client.safeText(d.detected_format),
    columns,
    examples,
    mapping,
    manual: d.requires_manual_mapping === true,
    image: d.is_image === true,
    audio: d.is_audio === true,
    count: num(d.total_rows),
    warning: client.safeText(d.warning),
  };
}
export async function planTraining(
  client: StudioClient,
  signal: AbortSignal,
  body: Payload,
): Promise<Plan> {
  const relevant = [
    "model_name",
    "training_type",
    "load_in_4bit",
    "batch_size",
    "max_seq_length",
    "lora_r",
    "gradient_checkpointing",
    "optim",
    "packing",
    "parallel_mode",
    "gpu_ids",
    "is_dataset_image",
    "is_dataset_audio",
    "model_format",
    "gguf_variant",
  ];
  const request = Object.fromEntries(
    relevant.filter((k) => body[k] !== undefined).map((k) => [k, body[k]]),
  );
  const [result, hardware] = await Promise.all([
    client.json("/api/train/parallel/plan", signal, request).catch((e) => {
      if (e instanceof HttpError && [404, 405].includes(e.status))
        return { warnings: ["This Studio version has no memory planner."] };
      throw e;
    }),
    readHardware(client, signal).catch(() => undefined),
  ]);
  const mode = text(result.mode);
  const warnings = array(result.warnings)
    .map((w) => client.safeText(w?.message || w))
    .filter(Boolean);
  const estimate = num(result.estimate?.required_gb);
  const perDevice =
    num(result.estimate?.per_gpu_gb?.[mode]) ??
    (mode === "single" ? estimate : undefined);
  const gpuIds: number[] = array(result.gpu_ids).filter(Number.isInteger);
  const devices =
    hardware?.devices.filter((d) => !gpuIds.length || gpuIds.includes(d.id)) ||
    [];
  if (perDevice && devices.length) {
    const free = devices.flatMap((d) =>
      d.total && d.used !== undefined ? [Math.max(0, d.total - d.used)] : [],
    );
    if (free.length && perDevice > Math.min(...free))
      warnings.unshift(
        "The estimate exceeds currently free VRAM. Try a shorter context or smaller batch.",
      );
  }
  return {
    mode,
    estimate,
    perDevice,
    gpuIds,
    warnings,
    hardware,
    reason: client.safeText(result.reason),
    error: result.error
      ? client.safeText(
          result.error.message || result.error.detail || result.error,
        ) || "Studio refused this configuration."
      : "",
  };
}
export async function previewTokens(
  client: StudioClient,
  signal: AbortSignal,
  body: Payload,
  dataset: Dataset,
): Promise<Preview[]> {
  const d = await client.json("/api/train/token-preview", signal, {
    model_name: body.model_name,
    load_in_4bit: body.load_in_4bit,
    dataset_name: dataset.value,
    subset: dataset.subset,
    train_split: dataset.split,
    format_type: body.format_type,
    custom_format_mapping: body.custom_format_mapping,
    train_on_completions: body.train_on_completions,
    max_seq_length: body.max_seq_length,
    is_cpt: body.training_type === "Continued Pretraining",
    num_samples: 3,
  });
  const results: Preview[] = array(d.samples).map((s) => ({
    tokens: array(s?.tokens)
      .slice(0, 8192)
      .map(
        (t) =>
          [client.safeText(t?.[1]).replaceAll("\n", "↵"), t?.[2] === true] as [
            string,
            boolean,
          ],
      ),
    count: num(s?.num_tokens) ?? 0,
    trained: num(s?.num_trained),
    from: num(s?.truncated_from),
    hidden: num(s?.num_hidden),
  }));
  if (!results.length)
    throw new StudioError("Studio returned no token samples.");
  return results;
}

function launchState(client: StudioClient, result: any): Launch {
  const message = client.safeText(result.message || result.error);
  const status = result.state || result.status;
  if (["error", "rejected", "cancelled", "failed"].includes(status))
    throw new StartRejected(message || "Studio rejected the training request.");
  const job = client.safeText(result.job_id);
  const pending = status === "pending";
  if (
    !pending &&
    (!job ||
      job !== result.job_id ||
      !["accepted", "queued", "started", "running", "success"].includes(status))
  )
    throw new StudioError(
      "The launch response was unclear. Check status before retrying.",
    );
  return { pending, job, message };
}
export async function startTraining(
  client: StudioClient,
  signal: AbortSignal,
  body: Payload,
  id: string,
) {
  const data = await client.json("/api/train/start", signal, {
    ...body,
    start_request_id: id,
  });
  return launchState(client, data);
}
export async function checkLaunch(
  client: StudioClient,
  signal: AbortSignal,
  id: string,
) {
  const data = await client.json(
    "/api/train/start-requests/" + routeId(id),
    signal,
  );
  if (data.start_request_id !== id)
    throw new StudioError("Unexpected launch ID. Check training history.");
  return launchState(client, data);
}
