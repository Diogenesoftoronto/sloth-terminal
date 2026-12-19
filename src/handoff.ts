import { RequestForm } from "./request";
import { StudioClient, StudioError } from "./remote";
import { privateName } from "./schema";
import { JobChanged, routeId } from "./training";
import type { Prefs } from "./state";

// These are editable drafts. Only prefill JSON fields published by this
// server. A server-provided path must never become a local file attachment.
export async function studioForm(
  client: StudioClient,
  signal: AbortSignal,
  mode: Prefs["mode"],
  path: string,
  title: string,
  body: Record<string, unknown>,
  required: string[] = [],
) {
  const operations = await client.directory(signal);
  const row = operations.find((r) => r.value === "POST " + path);
  if (!row) throw new StudioError("This server has no " + path + " form.");
  const spec = client.spec(row);
  if (spec.multipart)
    throw new StudioError("Use F3 to review this server's upload fields.");
  spec.title = title;
  const form = new RequestForm(spec, mode);
  for (const f of spec.fields) {
    if (f.in !== "body" || f.secret || f.file || !Object.hasOwn(body, f.name))
      continue;
    const value = body[f.name];
    if (value == null || value === "") continue;
    if (typeof value === "string" && client.safeText(value) !== value) {
      throw new StudioError("Review " + f.name + " manually in F3.");
    }
    form.values.set(
      f,
      typeof value === "string" ? value : JSON.stringify(value),
    );
  }
  for (const field of required) {
    if (!spec.fields.some((f) => f.name === field && form.values.has(f)))
      throw new StudioError(
        "This server did not provide a valid " + field + ".",
      );
  }
  // Put the handoff target and edited settings above the remaining defaults.
  const rank = (f: (typeof spec.fields)[number]) =>
    required.includes(f.name) ? 0 : f.required ? 1 : form.values.has(f) ? 2 : 3;
  spec.fields.sort((a, b) => rank(a) - rank(b));
  return form;
}

// Keep trainer settings and Studio resource handles. Do not replay a prior
// approval to run model code, credentials, monitoring destinations or IDs.
const excluded =
  /^(?:trust_remote_code|approved_remote_code_fingerprint|start_request_id|resume_from_checkpoint|resume_expected_model|output_dir|enable_wandb|wandb_.*|enable_tensorboard|tensorboard_.*|native_path_lease|push_to_hub|hub_.*|.*_script|.*_code)$/i;
export async function replayForm(
  client: StudioClient,
  signal: AbortSignal,
  mode: Prefs["mode"],
  job: string,
  resume: boolean,
) {
  const { run, config } = await client.json(
    "/api/train/runs/" + routeId(job),
    signal,
  );
  if (run?.id !== job) throw new JobChanged();
  if (
    resume &&
    (run.can_resume !== true ||
      !run.output_dir ||
      typeof run.output_dir !== "string" ||
      client.safeText(run.output_dir) !== run.output_dir)
  )
    throw new StudioError(
      client.safeText(run.resume_blocked_reason) ||
        "Studio has no resumable checkpoint for this run. D copies its settings.",
    );
  if (!config || typeof config !== "object" || Array.isArray(config))
    throw new StudioError("Studio did not return the saved training settings.");
  const settings = JSON.parse(
    JSON.stringify(config, (k, v) =>
      k && (privateName(k) || excluded.test(k)) ? undefined : v,
    ),
  );
  if (resume) settings.resume_from_checkpoint = run.output_dir;
  settings.start_request_id = "sloth-" + crypto.randomUUID();
  const form = await studioForm(
    client,
    signal,
    mode,
    "/api/train/start",
    (resume ? "Resume from checkpoint" : "New run with saved settings") +
      "  /  " +
      (client.safeText(run.display_name || run.project_name) || job),
    settings,
    resume ? ["resume_from_checkpoint", "model_name"] : ["model_name"],
  );
  form.spec.description = resume
    ? "Use the saved trainer state. Check the model, dataset and schedule before resuming."
    : "Starts a new run. Credentials and code permissions need your review.";
  return form;
}
