import {
  specification,
  privateName,
  type SchemaDoc,
  type Prepared,
} from "./schema";
import {
  mkdirSync,
  readFileSync,
  renameSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
import { operations } from "./atlas";
import type { Model } from "./models";

export const configDir = () =>
  join(
    process.env.XDG_CONFIG_HOME || join(homedir(), ".config"),
    "sloth-terminal",
  );
export type Auth = "none" | "environment" | "session";
export type Profile = {
  name: string;
  url: string;
  auth: Auth;
  source?: "local" | "environment";
};
export type RemoteModel = Model & {
  loaded?: boolean;
  context?: number;
  task?: string;
};
export type Message = { role: "user" | "assistant"; content: string };
export type Generation = {
  temperature?: number;
  max_tokens?: number;
  system?: string;
};
export type Training = {
  phase: string;
  message: string;
  job: string;
  step?: number;
  total?: number;
  loss?: number;
  lr?: number;
  history: number[];
};
export class StudioError extends Error {}
const bad = (message: string): never => {
  throw new StudioError(message);
};
const strip = /[\x00-\x09\x0b-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/g;
const text = (input: unknown) =>
  typeof input === "string"
    ? input.replace(strip, "").replaceAll("\n", " ").slice(0, 1024)
    : "";
const num = (input: unknown) =>
  typeof input === "number" && Number.isFinite(input) ? input : undefined;

export function baseURL(input: string) {
  const raw = input.trim();
  if (!raw || raw.length > 2048 || /[\s\\?#@]/.test(raw) || text(raw) !== raw)
    return bad("Use a base URL without passwords, query strings or fragments.");
  const local = /^(localhost|127\.\d+\.\d+\.\d+|\[::1\])(:|\/|$)/i.test(raw);
  const withScheme = raw.includes("://")
    ? raw
    : (local ? "http://" : "https://") + raw;
  let url: URL;
  try {
    url = new URL(withScheme);
  } catch {
    return bad("Check the address, for example https://studio.example.org");
  }
  if (
    url.username ||
    url.password ||
    !url.hostname ||
    !/^https?:$/.test(url.protocol)
  )
    return bad("Use a Studio HTTPS address or a local HTTP tunnel.");
  if (
    url.protocol === "http:" &&
    !/^(localhost|127\.\d+\.\d+\.\d+|\[::1\])$/.test(url.hostname)
  )
    return bad(
      "Use HTTPS for a remote host or forward it to localhost over SSH.",
    );
  return url.origin + url.pathname.replace(/\/+$/, "").replace(/\/v1$/i, "");
}

export function profile(url: string, name: string, auth: Auth): Profile {
  const base = baseURL(url);
  if (!["environment", "session", "none"].includes(auth))
    return bad("Choose an authentication method.");
  const label = text(name).trim() || new URL(base).host;
  if (Bun.stringWidth(label) > 60)
    return bad("Choose a shorter name (up to 60 columns).");
  return { name: label, url: base, auth };
}

export function loadProfiles(dir = configDir(), env = process.env) {
  const profiles: Profile[] = [];
  const suggestions: Profile[] = [];
  const warnings: string[] = [];
  let recent = "";
  try {
    const contents = JSON.parse(
      readFileSync(join(dir, "endpoints.json"), "utf8"),
    );
    if (!Array.isArray(contents.profiles)) throw Error();
    recent = text(contents.recent);
    for (const item of contents.profiles) {
      try {
        const row = profile(item.url, item.name, item.auth);
        if (!profiles.some((p) => p.url === row.url)) profiles.push(row);
      } catch {
        warnings.push("Skipped an invalid saved endpoint.");
      }
    }
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "ENOENT")
      warnings.push("Could not read endpoints.json.");
  }
  const suggest = (url: string, name: string, source: Profile["source"]) => {
    try {
      const row = profile(url, name, "none");
      if (!suggestions.some((p) => p.url === row.url))
        suggestions.push({ ...row, source });
      if (!profiles.some((p) => p.url === row.url))
        profiles.push({ ...row, source });
    } catch {
      warnings.push("Check your Studio address or port.");
    }
  };
  const address = env.SLOTH_STUDIO_URL || env.UNSLOTH_STUDIO_URL;
  if (address) suggest(address, "From environment", "environment");
  suggest(
    "http://127.0.0.1:" + (env.SLOTH_STUDIO_PORT || "8888"),
    "This computer",
    "local",
  );
  return { profiles, suggestions, recent, warning: warnings[0] || "" };
}
export function storeProfiles(
  dir: string,
  profiles: Profile[],
  recent: string,
) {
  const saved = profiles
    .filter((p) => !p.source)
    .map((p) => profile(p.url, p.name, p.auth));
  const filename = join(dir, "endpoints.json");
  const temp = filename + "." + crypto.randomUUID();
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  try {
    writeFileSync(
      temp,
      JSON.stringify(
        {
          profiles: saved,
          recent: saved.find((p) => p.url === recent)?.url || "",
        },
        null,
        2,
      ) + "\n",
      { mode: 0o600, flag: "wx" },
    );
    renameSync(temp, filename);
  } finally {
    try {
      unlinkSync(temp);
    } catch {}
  }
}

const invalid = () =>
  bad("Unexpected response. Check the Studio base URL and API version.");
export function errorMessage(e: unknown) {
  if (e instanceof StudioError) return e.message;
  if (e instanceof SyntaxError)
    return "Expected JSON from Studio. Check the API path or sign-in page.";
  if (e instanceof Error && e.name === "TimeoutError")
    return "Studio took too long. Check your tunnel or try again.";
  return "Could not reach Studio. Check the host, port, TLS and network.";
}
async function responseText(res: Response, max: number) {
  if (!res.body) return invalid();
  const decoder = new TextDecoder();
  let out = "",
    n = 0;
  for await (const chunk of res.body) {
    n += chunk.length;
    if (n > max)
      return bad("Studio returned more data than the terminal can display.");
    out += decoder.decode(chunk, { stream: true });
  }
  return out + decoder.decode();
}

export type Reply = {
  status: number;
  mime: string;
  data: Uint8Array;
  preview: string;
  ms: number;
};
export class StudioClient {
  private schema?: SchemaDoc;
  private readonly base: string;
  #key: string;
  constructor(
    p: Profile,
    sessionKey = "",
    environmentKey = process.env.UNSLOTH_API_KEY,
  ) {
    this.base = baseURL(p.url);
    this.#key =
      p.auth === "environment"
        ? environmentKey?.trim() || ""
        : p.auth === "session"
          ? sessionKey.trim()
          : "";
    if (p.auth === "environment" && !this.#key)
      bad("UNSLOTH_API_KEY is unset. Edit this endpoint to use a session key.");
    if (p.auth === "session" && !this.#key)
      bad("Enter a session key to connect.");
    if (/[^\x21-\x7E]/.test(this.#key))
      bad("Check your key for spaces or line breaks.");
  }
  private async request(
    path: string,
    signal: AbortSignal,
    body?: object,
    api?: Prepared,
  ) {
    const headers: Record<string, string> = {
      Accept: body ? "text/event-stream, application/json" : "application/json",
    };
    if (api) Object.assign(headers, api.headers, { Accept: "*/*" });
    if (this.#key) headers.Authorization = "Bearer " + this.#key;
    if (body) headers["Content-Type"] = "application/json";
    const res = await fetch(this.base + path, {
      headers,
      method: api?.method || (body ? "POST" : "GET"),
      body: api?.body ?? (body ? JSON.stringify(body) : undefined),
      signal,
      redirect: "manual",
      credentials: "omit",
    });
    if (!res.ok && (!api || res.status < 400)) {
      void res.body?.cancel().catch(() => {});
      if ([401, 403].includes(res.status))
        return bad(
          "Access denied (" +
            res.status +
            "). Check the key and its permissions.",
        );
      if (res.status >= 300 && res.status < 400)
        return bad(
          "Studio redirected the request. Enter the final URL directly.",
        );
      if (res.status === 404)
        return bad(
          "No " + path.split("?")[0] + " here. Check the server and base path.",
        );
      if (res.status === 429)
        return bad("Rate limit reached. Give Studio a moment and try again.");
      if (res.status === 409)
        return bad(
          "Studio is busy or the active job changed. Refresh and retry.",
        );
      if (body && [400, 422, 503].includes(res.status))
        return bad(
          "Studio rejected this prompt (" +
            res.status +
            "). Check the loaded model and context size.",
        );
      return bad(
        "Studio returned HTTP " + res.status + ". Check the server and retry.",
      );
    }
    return res;
  }
  private async get(path: string, signal: AbortSignal) {
    const res = await this.request(path, signal);
    const data = JSON.parse(await responseText(res, 16 * 1024 * 1024));
    if (!data || typeof data !== "object") return invalid();
    return data;
  }
  async models(signal: AbortSignal) {
    const data = await this.get("/v1/models", signal);
    if (!Array.isArray(data.data)) return invalid();
    const models = new Map<string, RemoteModel>();
    for (const m of data.data) {
      const id = text(m?.id);
      if (!id || id !== m.id) continue;
      const loaded = typeof m.loaded === "boolean" ? m.loaded : undefined;
      const context =
        num(m.context_length) ||
        num(m.max_context_length) ||
        num(m.native_context_length);
      const task = text(m.task);
      const detail = [
        loaded === true ? "Loaded" : loaded === false ? "Cached" : "Available",
        text(m.quant),
        context ? context.toLocaleString("en-US") + " ctx" : "",
        task,
      ]
        .filter(Boolean)
        .join("  ·  ");
      models.set(id, { name: id, value: id, loaded, detail, context, task });
    }
    if (data.data.length && !models.size) return invalid();
    return [...models.values()].sort(
      (a, b) => Number(!!b.loaded) - Number(!!a.loaded),
    );
  }
  async directory(signal: AbortSignal) {
    const schema = await this.get("/openapi.json", signal);
    const { paths } = schema;
    if (!paths || typeof paths !== "object" || Array.isArray(paths))
      return invalid();
    this.schema = schema;
    return operations(paths);
  }
  spec(row: Model) {
    if (!this.schema) throw new StudioError("Read the Studio directory first.");
    return specification(this.schema, row);
  }
  async send(
    call: Prepared,
    signal: AbortSignal,
    progress: (n: number) => void,
  ): Promise<Reply> {
    const begin = performance.now();
    const res = await this.request(call.path, signal, undefined, call);
    const mime =
      text(res.headers.get("content-type")?.split(";")[0]) ||
      "application/octet-stream";
    const textual =
      mime.startsWith("text/") || mime.includes("json") || mime.includes("xml");
    const limit = (textual ? 16 : 128) * 1024 * 1024;
    const chunks: Uint8Array[] = [];
    let n = 0;
    if (res.body)
      for await (const chunk of res.body) {
        n += chunk.length;
        if (n > limit)
          return bad(
            "Response exceeds the " +
              limit / 1024 / 1024 +
              " MiB limit. Narrow the request.",
          );
        chunks.push(chunk);
        progress(n);
      }
    const data = Buffer.concat(chunks, n);
    let preview = n
      ? textual
        ? new TextDecoder().decode(data)
        : "Binary response. Press S to save a copy."
      : "No response body.";
    if (n && mime.includes("json")) {
      try {
        preview = JSON.stringify(
          JSON.parse(preview),
          (k, v) => (privateName(k) ? "••••••" : v),
          2,
        );
      } catch {}
    }
    if (this.#key) preview = preview.replaceAll(this.#key, "••••••");
    preview = preview.replace(strip, "");
    if (preview.length > 65536)
      preview =
        preview.slice(0, 65536) +
        "\n… Preview shortened. Save the full response with S.";
    return {
      status: res.status,
      mime,
      data,
      preview,
      ms: Math.round(performance.now() - begin),
    };
  }
  async training(signal: AbortSignal): Promise<Training> {
    const status = await this.get("/api/train/status", signal);
    const phase = text(status.phase);
    if (!phase) return invalid();
    const job = text(status.job_id);
    const metrics = job
      ? await this.get(
          "/api/train/metrics?expected_job_id=" + encodeURIComponent(job),
          signal,
        )
      : {};
    if (job && metrics.job_id !== job)
      return bad("Training job changed. Refresh to see the current run.");
    const history: number[] = Array.isArray(metrics.loss_history)
      ? metrics.loss_history.filter(Number.isFinite).slice(-512)
      : [];
    return {
      phase,
      job,
      message: text(status.message),
      step: num(metrics.current_step) ?? num(status.details?.step),
      total: num(status.details?.total_steps),
      loss: num(metrics.current_loss) ?? num(status.details?.loss),
      lr: num(metrics.current_lr) ?? num(status.details?.learning_rate),
      history,
    };
  }
  async checkpoints(signal: AbortSignal) {
    const { models } = await this.get("/api/models/checkpoints", signal);
    if (!Array.isArray(models)) return invalid();
    const rows: Model[] = [];
    for (const run of models) {
      for (const point of Array.isArray(run?.checkpoints)
        ? run.checkpoints
        : []) {
        const loss = num(point?.loss);
        rows.push({
          name: [text(run.name), text(point?.display_name)]
            .filter(Boolean)
            .join(" / "),
          detail: [
            text(run.peft_type),
            num(run.lora_rank) ? "rank " + run.lora_rank : "",
            loss !== undefined ? "loss " + loss : "",
          ]
            .filter(Boolean)
            .join("  ·  "),
          value: text(point?.path) || text(run.base_model),
        });
      }
    }
    return rows;
  }
  async chat(
    model: string,
    messages: Message[],
    update: (delta: string) => void,
    signal: AbortSignal,
    options: Generation = {},
  ) {
    const { system, temperature, max_tokens } = options;
    const history = system
      ? [{ role: "system", content: system }, ...messages]
      : messages;
    const res = await this.request("/v1/chat/completions", signal, {
      model,
      messages: history,
      stream: true,
      temperature,
      max_tokens,
    });
    let length = 0;
    const emit = (value: unknown) => {
      if (typeof value !== "string") return;
      const safe = value.replace(strip, "");
      length += safe.length;
      if (length > 262144)
        return bad("Reply exceeded the display limit. Try a shorter request.");
      if (safe) update(safe);
    };
    if ((res.headers.get("content-type") || "").includes("application/json")) {
      const data = JSON.parse(await responseText(res, 2 * 1024 * 1024));
      emit(data?.choices?.[0]?.message?.content);
    } else {
      if (!res.body) return invalid();
      const decoder = new TextDecoder();
      let buffer = "",
        event: string[] = [],
        done = false,
        finished = false;
      const dispatch = () => {
        const data = event.join("\n").trim();
        event = [];
        if (!data) return;
        if (data === "[DONE]") {
          done = true;
          return;
        }
        const packet = JSON.parse(data);
        if (packet?.error)
          return bad(
            "Studio stopped generating. Check your model and try again.",
          );
        const choice = packet?.choices?.[0];
        if (choice?.finish_reason) finished = true;
        emit(choice?.delta?.content ?? choice?.message?.content);
      };
      const line = (s: string) => {
        if (!s) dispatch();
        else if (s.startsWith("data:")) event.push(s.slice(5).trimStart());
      };
      let bytes = 0;
      for await (const chunk of res.body) {
        bytes += chunk.length;
        if (bytes > 16 * 1024 * 1024)
          return bad("Stream too large. Try a shorter request.");
        buffer += decoder.decode(chunk, { stream: true });
        let nl: number;
        while ((nl = buffer.indexOf("\n")) >= 0 && !done) {
          line(buffer.slice(0, nl).replace(/\r$/, ""));
          buffer = buffer.slice(nl + 1);
        }
        if (done) break;
      }
      if (!done) {
        line((buffer + decoder.decode()).replace(/\r$/, ""));
        if (event.length) dispatch();
        if (!done && !finished)
          return bad("Stream interrupted. Your prompt is ready to retry.");
      }
    }
    if (!length)
      return bad("No text came back. Choose a chat model and retry.");
  }
}
