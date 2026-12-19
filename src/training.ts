import { HttpError, StudioClient, StudioError, num, text } from "./remote";
import type { Model } from "./models";

export type Device = {
  id: number;
  name: string;
  utilization?: number;
  used?: number;
  total?: number;
  temperature?: number;
  power?: number;
};
export type Hardware = { backend: string; devices: Device[] };
export type Training = {
  job: string;
  phase: string;
  message: string;
  running?: boolean;
  archived?: boolean;
  model?: string;
  dataset?: string;
  warnings?: string[];
  step?: number;
  total?: number;
  epoch?: number;
  loss?: number;
  lr?: number;
  grad?: number;
  evaluation?: number;
  history: number[];
  steps?: number[];
  rates?: number[];
  gradients?: number[];
  evaluations?: number[];
  elapsed?: number;
  eta?: number;
  startStep?: number;
  tokens?: number;
  tokenRate?: number;
  peak?: number;
};
export type Run = Model & {
  active: boolean;
  resumable: boolean;
  blocked: string;
  history: number[];
  model: string;
  when: string;
};
export const running = (s: Training) =>
  s.running ??
  (!!s.job &&
    !/^(idle|completed|stopped|failed|error|cancelled|busy)$/i.test(s.phase));
export function progressRate(s: Training) {
  if (s.tokenRate !== undefined) return s.tokenRate.toFixed(1) + " tok/s";
  if (
    !s.elapsed ||
    s.step === undefined ||
    s.startStep === undefined ||
    s.step <= s.startStep
  )
    return "—";
  const rate = (s.step - s.startStep) / s.elapsed;
  return rate < 1
    ? (1 / rate).toFixed(1) + " s/step"
    : rate.toFixed(2) + " steps/s";
}
const values = (data: unknown): number[] =>
  Array.isArray(data) ? data.slice(-2048).filter(Number.isFinite) : [];
const list = (data: unknown): any[] => (Array.isArray(data) ? data : []);
const gib = (v: unknown) =>
  num(v) === undefined ? undefined : Number(v) / 2 ** 30;
function curves(metrics: any) {
  const history = values(metrics.loss_history ?? metrics.loss);
  const steps = values(
    metrics.loss_step_history ?? metrics.step_history ?? metrics.steps,
  );
  const rates = values(metrics.lr_history ?? metrics.lr);
  const gradients = values(metrics.grad_norm_history ?? metrics.grad_norm);
  const evaluations = values(metrics.eval_loss_history ?? metrics.eval_loss);
  return {
    history,
    steps: steps.length === history.length ? steps : undefined,
    rates,
    gradients,
    evaluations,
    evaluation: evaluations.at(-1),
    grad: gradients.at(-1),
  };
}
export class JobChanged extends StudioError {
  constructor() {
    super(
      "This run is no longer active or in history. T opens the current job.",
    );
  }
}
export function routeId(id: string) {
  if (!id || id === "." || id === ".." || id !== text(id))
    throw new StudioError("Invalid Studio identifier.");
  return encodeURIComponent(id);
}

export async function readHardware(
  client: StudioClient,
  signal: AbortSignal,
): Promise<Hardware> {
  const data = await client.json("/api/train/hardware", signal);
  const rows = Array.isArray(data.devices)
    ? data.devices
    : data.available === false
      ? []
      : [data];
  return {
    backend: text(data.backend),
    devices: rows
      .filter(
        (d: any) =>
          d &&
          d.available !== false &&
          (d.name ||
            d.vram_total_gb ||
            num(d.gpu_utilization_pct) !== undefined),
      )
      .map((d: any, i: number) => ({
        id: num(d.index) ?? num(d.visible_ordinal) ?? i,
        name: client.safeText(d.name) || text(d.backend) || "Device",
        utilization: num(d.gpu_utilization_pct),
        used: num(d.vram_used_gb),
        total: num(d.vram_total_gb),
        temperature: num(d.temperature_c),
        power: num(d.power_draw_w),
      })),
  };
}

export async function readRuns(
  client: StudioClient,
  signal: AbortSignal,
  offset = 0,
) {
  const data = await client.json(
    "/api/train/runs?limit=50&offset=" + offset,
    signal,
  );
  if (!Array.isArray(data.runs))
    throw new StudioError("Studio did not return a list of runs.");
  const runs: Run[] = [];
  for (const run of data.runs) {
    const id = client.safeText(run?.id);
    if (!id || id !== run.id) continue;
    const model = client.safeText(run.model_name);
    const loss = num(run.final_loss);
    runs.push({
      value: id,
      active: run.status === "running",
      resumable: run.can_resume === true,
      blocked: client.safeText(run.resume_blocked_reason),
      model,
      name:
        client.safeText(run.display_name || run.project_name) || model || id,
      detail: [
        run.can_resume === true ? "Can resume" : text(run.status),
        loss !== undefined ? "loss " + loss.toFixed(3) : "",
        client.safeText(run.dataset_name),
      ]
        .filter(Boolean)
        .join("  ·  "),
      when: text(run.started_at).replace("T", " ").slice(0, 16),
      history: values(run.loss_sparkline),
    });
  }
  return { runs, total: num(data.total) ?? runs.length };
}

export async function archivedTraining(
  client: StudioClient,
  signal: AbortSignal,
  job: string,
): Promise<Training> {
  const data = await client
    .json("/api/train/runs/" + routeId(job), signal)
    .catch((e) => {
      if (e instanceof HttpError && e.status === 404) throw new JobChanged();
      throw e;
    });
  const r = data.run;
  if (r?.id !== job || !text(r?.status)) throw new JobChanged();
  const m = data.metrics || {};
  const points = curves(m);
  return {
    job,
    phase: text(r.status),
    archived: true,
    running: false,
    message: client.safeText(
      r.error_message || r.display_name || r.project_name || r.model_name,
    ),
    model: client.safeText(r.model_name),
    dataset: client.safeText(r.dataset_name),
    step: num(r.final_step) ?? points.steps?.at(-1),
    total: num(r.total_steps),
    epoch: num(m.final_epoch),
    loss: num(r.final_loss) ?? points.history.at(-1),
    lr: points.rates.at(-1),
    elapsed: num(r.duration_seconds),
    tokens: num(m.final_num_tokens),
    peak: gib(r.gpu_peak_allocated_bytes),
    ...points,
  };
}

export async function readTraining(
  client: StudioClient,
  signal: AbortSignal,
  expected = "",
): Promise<Training> {
  const s = await client.json("/api/train/status", signal);
  const phase = text(s.phase);
  if (!phase)
    throw new StudioError("This server did not report a training phase.");
  const job = client.safeText(s.job_id);
  if (s.job_id && job !== s.job_id)
    throw new StudioError("Invalid job ID from Studio.");
  if (expected && job !== expected)
    return archivedTraining(client, signal, expected);
  const details = s.details || {};
  // Recent Studio versions give us one consistent snapshot, including the curves.
  // Older versions expose history on a second route guarded by the job ID.
  let metrics = s.metric_history;
  if (job && !metrics) {
    try {
      metrics = await client.json(
        "/api/train/metrics?expected_job_id=" + encodeURIComponent(job),
        signal,
      );
      if (metrics.job_id !== job) throw new JobChanged();
    } catch (error) {
      if (!(error instanceof HttpError && error.status === 404)) throw error;
    }
  }
  metrics ||= {};
  const points = curves(metrics);
  const snapshot: Training = {
    job,
    phase,
    message: client.safeText(s.error || s.message),
    running:
      typeof s.is_training_running === "boolean"
        ? s.is_training_running
        : undefined,
    warnings: list(s.warnings)
      .slice(-32)
      .map((w) => client.safeText(w?.message ?? w))
      .filter(Boolean),
    step:
      Math.max(num(details.step) ?? -1, num(metrics.current_step) ?? -1) >= 0
        ? Math.max(num(details.step) ?? -1, num(metrics.current_step) ?? -1)
        : points.steps?.at(-1),
    total: num(details.total_steps),
    epoch: num(details.epoch),
    loss:
      num(details.loss) ?? num(metrics.current_loss) ?? points.history.at(-1),
    lr:
      num(details.learning_rate) ??
      num(metrics.current_lr) ??
      points.rates.at(-1),
    elapsed: num(details.elapsed_seconds),
    eta: num(details.eta_seconds),
    startStep: num(details.session_start_step),
    tokens: num(details.num_tokens),
    peak: gib(s.memory_peaks?.gpu_peak_allocated_bytes),
    ...points,
  };
  // Studio stores some final counters only with the archived run. Keep
  // the live phase and job ID even when run history is scoped or delayed.
  if (job && !running(snapshot) && snapshot.tokens === undefined) {
    try {
      const final = await archivedTraining(
        client,
        AbortSignal.any([signal, AbortSignal.timeout(1400)]),
        job,
      );
      snapshot.tokens = final.tokens;
      snapshot.peak ??= final.peak;
      snapshot.elapsed ??= final.elapsed;
      snapshot.total ??= final.total;
      snapshot.epoch ??= final.epoch;
      snapshot.model = final.model;
      snapshot.dataset = final.dataset;
      if (!snapshot.history.length && final.history.length) {
        snapshot.history = final.history;
        snapshot.steps = final.steps;
        snapshot.rates = final.rates;
        snapshot.gradients = final.gradients;
        snapshot.evaluations = final.evaluations;
        snapshot.loss ??= final.loss;
        snapshot.grad ??= final.grad;
        snapshot.evaluation ??= final.evaluation;
      }
    } catch {
      signal.throwIfAborted();
    }
  }
  return snapshot;
}

// Progress events may be a replay. Never rewind a newer HTTP snapshot or
// attribute another worker's steps to this job.
export function mergeProgress(current: Training, data: any): Training {
  if (!current.job || data?.job_id !== current.job || !running(current))
    return current;
  const step = num(data.step);
  if (step === undefined || step < (current.step ?? 0)) return current;
  const elapsed = num(data.elapsed_seconds) ?? current.elapsed;
  const tokens = num(data.num_tokens) ?? current.tokens;
  const startStep = num(data.session_start_step) ?? current.startStep;
  let tokenRate = current.tokenRate;
  if (
    elapsed &&
    tokens &&
    current.elapsed !== undefined &&
    current.tokens !== undefined &&
    tokens > current.tokens &&
    elapsed > current.elapsed
  ) {
    tokenRate = (tokens - current.tokens) / (elapsed - current.elapsed);
  } else if (elapsed && tokens && startStep === 0 && tokenRate === undefined)
    tokenRate = tokens / elapsed;
  const loss = num(data.loss),
    lr = num(data.learning_rate);
  const grad = num(data.grad_norm),
    evaluation = num(data.eval_loss);
  const append = (samples: number[] = [], v?: number) => {
    if (v === undefined || (step === current.step && samples.length))
      return samples;
    return [...samples.slice(-2047), v];
  };
  return {
    ...current,
    step,
    elapsed,
    startStep,
    tokens,
    tokenRate,
    loss: loss ?? current.loss,
    lr: lr ?? current.lr,
    grad: grad ?? current.grad,
    evaluation: evaluation ?? current.evaluation,
    epoch: num(data.epoch) ?? current.epoch,
    eta: num(data.eta_seconds) ?? current.eta,
    total: num(data.total_steps) || current.total,
    peak: gib(data.memory_peaks?.gpu_peak_allocated_bytes) ?? current.peak,
    history: append(current.history, loss),
    rates: append(current.rates, lr),
    gradients: append(current.gradients, grad),
    evaluations: append(current.evaluations, evaluation),
    steps:
      current.steps || !current.history.length
        ? append(current.steps, loss === undefined ? undefined : step)
        : undefined,
  };
}
