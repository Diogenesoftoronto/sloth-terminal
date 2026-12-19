import { direction, InputLine } from "./input";
import {
  StudioClient,
  StudioError,
  errorMessage,
  type CompletionStats,
  type Generation,
  type Profile,
  type RemoteModel,
} from "./remote";
import type { Key, Prefs } from "./state";
import { Tuning } from "./tuning";

type Source = { server: Profile; client: StudioClient; models: RemoteModel[] };
export type Lane = {
  host: string;
  model: RemoteModel;
  useAdapter?: boolean;
  state: "ready" | "waiting" | "streaming" | "done" | "failed" | "stopped";
  text: string;
  error: string;
  elapsed?: number;
  first?: number;
  stats?: CompletionStats;
  scroll: number;
};
export const lane = (
  server: Profile,
  model: RemoteModel,
  useAdapter?: boolean,
): Lane => ({
  host: server.name,
  model,
  useAdapter,
  state: "ready",
  text: "",
  error: "",
  scroll: 0,
});
export type CompareAction =
  "close" | "connect" | "send" | "retry" | "copy" | "adapter";
const stopped = (l: Lane) => l.state === "failed" || l.state === "stopped";
export const prompts = [
  "Give a two-word name to a moonlit forest. Return only the name.",
  "Explain the difference between weather and climate to a curious six-year-old.",
  "Return a JSON object with three ways to reduce the memory used by a model.",
  "Write a three-line poem about the moon.",
];

export class Compare {
  stage: "models" | "servers" | "secret" | "prompt" | "confirm" = "models";
  row = 0;
  focus = 0;
  query = new InputLine("", 120);
  searching = false;
  secret = new InputLine("", 4096);
  draft = new InputLine();
  tuning?: Tuning;
  options: Generation = { temperature: 0, max_tokens: 256 };
  lanes: Lane[];
  right: Source;
  prompt = "";
  message = "";
  highlight = false;
  private lastOptions: Generation = {};
  private sent = false;
  private chosen?: Source;
  constructor(
    readonly left: Source,
    readonly base: RemoteModel,
    readonly profiles: Profile[],
    readonly mode: Prefs["mode"],
  ) {
    this.right = left;
    this.lanes = [lane(left.server, base)];
    if (
      !this.models.length &&
      this.profiles.some((p) => p.url !== left.server.url)
    )
      this.servers();
  }
  get same() {
    return this.left.server.url === this.right.server.url;
  }
  get models() {
    const q = this.query.value.toLowerCase().trim();
    return this.right.models.filter(
      (m) =>
        (!this.same || m.value !== this.base.value) &&
        (!q || [m.name, m.value, m.detail].join(" ").toLowerCase().includes(q)),
    );
  }
  get current() {
    return this.profiles[this.row];
  }
  get serial() {
    return (
      this.same &&
      this.lanes.some(
        (l) => l.useAdapter !== undefined || l.model.loaded !== true,
      )
    );
  }
  get retryable() {
    return this.lanes.some(stopped) && !!this.prompt;
  }
  get live() {
    return this.lanes.some((l) => ["waiting", "streaming"].includes(l.state));
  }
  get collision() {
    const [a, b] = this.lanes;
    return !!(
      this.same &&
      b &&
      a.model.value !== b.model.value &&
      a.stats?.model &&
      a.stats.model === b.stats?.model
    );
  }
  private servers() {
    this.stage = "servers";
    this.query.set("");
    this.searching = false;
    this.row = Math.max(
      0,
      this.profiles.findIndex((p) => p.url !== this.left.server.url),
    );
  }
  private select(model: RemoteModel, adapter = false) {
    this.chosen = this.right;
    this.lanes = [
      lane(this.left.server, this.base, adapter ? false : undefined),
      lane(this.right.server, model, adapter ? true : undefined),
    ];
    this.focus = 0;
    this.prompt = "";
    this.sent = false;
    this.stage = "prompt";
    this.message = "";
  }
  async connect(signal: AbortSignal) {
    const server = this.current;
    let client: StudioClient;
    try {
      client = new StudioClient(server, this.secret.value);
    } finally {
      this.secret.set("");
    }
    const models = await client.models(signal);
    return () => {
      this.right = { server, client, models };
      this.stage = "models";
      this.row = 0;
      this.query.set("");
      this.message = !this.models.length
        ? "No other models here. E selects a different endpoint."
        : "";
    };
  }
  async adapter(signal: AbortSignal) {
    if (this.base.loaded === false)
      throw new StudioError("Load the adapter before comparing it.");
    if (!this.base.adapter) {
      const status = await this.left.client.json(
        "/api/inference/status?model=" + encodeURIComponent(this.base.value),
        signal,
      );
      // API keys can see opaque ref: handles in status while the OpenAI
      // compatibility routes expose the adapter's display name. In that
      // case verify that the selected name is resident before offering A/B.
      const ids = [status.active_model, status.model_identifier].filter(
        Boolean,
      );
      let active = ids.includes(this.base.value);
      if (
        !active &&
        !status.is_gguf &&
        (!ids.length ||
          ids.every((id) => typeof id === "string" && id.startsWith("ref:")))
      ) {
        const { data } = await this.left.client.json(
          "/api/inference/loaded-models",
          signal,
        );
        active =
          Array.isArray(data) &&
          data.some((m) => m?.id === this.base.value && m.loaded !== false);
      }
      if (status.is_gguf || !active)
        throw new StudioError(
          "Select an active LoRA model, or compare two separate models.",
        );
      const data = await this.left.client.json("/api/models/loras", signal);
      const match =
        Array.isArray(data.loras) &&
        data.loras.some((row: any) =>
          [row?.adapter_path, row?.display_name, row?.id].some(
            (x) => x === this.base.value,
          ),
        );
      if (!match)
        throw new StudioError(
          "No loaded LoRA adapter matched this model. Load an adapter in Studio first.",
        );
    }
    return () => {
      this.right = this.left;
      this.select(this.base, true);
    };
  }
  insert(value: string) {
    if (this.tuning) {
      if (this.tuning.row === 2) this.tuning.system.insert(value);
      return;
    }
    if (this.stage === "secret") this.secret.insert(value);
    else if (this.stage === "prompt" && !this.live) this.draft.insert(value);
    else if (this.searching) {
      this.query.insert(value);
      this.row = 0;
    }
  }
  scroll(k: Key) {
    const n = k.name;
    if (n === "tab") {
      this.focus = 1 - this.focus;
      return;
    }
    const target = this.lanes[this.focus];
    if (n === "pageup" || n === "pagedown")
      target.scroll = Math.max(0, target.scroll + (n === "pageup" ? 6 : -6));
  }
  cancel() {
    this.secret.set("");
    for (const l of this.lanes)
      if (l.state === "waiting" || l.state === "streaming") l.state = "stopped";
  }
  async generate(signal: AbortSignal, repaint: () => void, retry = false) {
    const content = retry ? this.prompt : this.draft.value.trim();
    if (!content) throw new StudioError("Enter a prompt first.");
    const indexes = [0, 1].filter((i) => !retry || stopped(this.lanes[i]));
    this.prompt = content;
    if (!retry) this.lastOptions = { ...this.options };
    this.sent = true;
    let painted = -Infinity;
    for (const i of indexes) {
      const l = this.lanes[i];
      this.lanes[i] = {
        ...lane(
          i ? this.right.server : this.left.server,
          l.model,
          l.useAdapter,
        ),
        state: "waiting",
      };
    }
    const run = async (i: number) => {
      if (signal.aborted) return;
      const current = this.lanes[i];
      const start = performance.now();
      const { client } = i ? this.right : this.left;
      try {
        const result = await client.chat(
          current.model.value,
          [{ role: "user", content }],
          (delta) => {
            if (signal.aborted) return;
            const now = performance.now();
            current.first ??= now - start;
            current.state = "streaming";
            current.text += delta;
            if (now - painted >= 40) {
              painted = now;
              repaint();
            }
          },
          signal,
          { ...this.lastOptions, use_adapter: current.useAdapter, usage: true },
        );
        if (signal.aborted) return;
        current.stats = result;
        current.state = "done";
      } catch (e) {
        current.state = signal.aborted ? "stopped" : "failed";
        if (!signal.aborted) current.error = errorMessage(e);
      } finally {
        if (!signal.aborted) {
          current.elapsed = performance.now() - start;
          repaint();
        }
      }
    };
    // A shared Studio with a single active weight set must finish generation
    // before another request switches that weight set or toggles the adapter.
    if (this.serial) for (const i of indexes) await run(i);
    else await Promise.all(indexes.map(run));
    if (signal.aborted) {
      this.cancel();
      return () => {};
    }
    return () => {
      if (!this.retryable && this.draft.value.trim() === content)
        this.draft.set("");
      if (this.collision)
        this.message =
          "Both replies identify the same model. Check server routing before comparing.";
      else if (this.retryable)
        this.message =
          "One or more replies failed. ^R retries only those replies.";
    };
  }
  key(k: Key): CompareAction | void {
    const n = k.name,
      seq = k.sequence ?? n,
      stop = n === "escape" || (k.ctrl && n === "g");
    const { next, up, enter, back, first, last } = direction(k, this.mode);
    this.message = "";
    if (this.tuning) {
      const result = this.tuning.key(k);
      if (result === "apply") this.options = this.tuning.value;
      if (result) this.tuning = undefined;
      return;
    }
    if (this.stage === "secret") {
      if (stop) {
        this.secret.set("");
        this.stage = "servers";
      } else if (n === "return") return "connect";
      else this.secret.key(k);
      return;
    }
    if (this.stage === "confirm") {
      this.stage = "prompt";
      if (n === "y" && !k.ctrl) return "send";
      return;
    }
    if (this.stage === "prompt") {
      if (stop) return "close";
      if (n === "f2") {
        this.stage = "models";
        this.searching = false;
        this.query.set("");
        this.row = 0;
        return;
      }
      if (k.ctrl && n === "o") {
        const contexts = this.lanes.flatMap((l) =>
          l.model.context ? [l.model.context] : [],
        );
        this.tuning = new Tuning(
          this.options,
          contexts.length ? Math.min(...contexts) : undefined,
        );
        return;
      }
      if (k.ctrl && n === "y") return "copy";
      if (k.ctrl && n === "r" && this.retryable) return "retry";
      if (k.ctrl && n === "t") {
        this.highlight = !this.highlight;
        return;
      }
      if (n === "tab" || n === "pageup" || n === "pagedown")
        return this.scroll(k);
      if (n === "up" && !this.draft.value) {
        this.draft.set(this.prompt || prompts[0]);
        return;
      }
      if (k.ctrl && n === "s") {
        const idx = prompts.indexOf(this.draft.value);
        if (this.draft.value && idx < 0) {
          this.message = "Clear the draft with ^U before cycling ideas.";
          return;
        }
        this.draft.set(prompts[(idx + 1) % prompts.length]);
        return;
      }
      if (n === "return") {
        if (!this.draft.value.trim()) {
          this.message = "Use ^S for a sample prompt.";
          return;
        }
        if (
          !this.sent &&
          (!this.same || this.lanes.some((l) => l.model.loaded === false))
        ) {
          this.stage = "confirm";
          return;
        }
        return "send";
      }
      this.draft.key(k);
      return;
    }
    if (this.searching) {
      if (stop) {
        this.query.set("");
        this.searching = false;
      } else if (n === "return" || n === "down") this.searching = false;
      else this.query.key(k);
      this.row = 0;
      return;
    }
    if (!k.ctrl && n === "a") return "adapter";
    if (this.stage === "servers") {
      if (back) {
        this.stage = "models";
        this.row = 0;
        return;
      }
      if (enter && this.current) {
        if (this.current.url === this.left.server.url) {
          this.right = this.left;
          this.stage = "models";
          this.row = 0;
          return;
        }
        if (this.current.auth === "session") {
          this.secret.set("");
          this.stage = "secret";
          return;
        }
        return "connect";
      }
    } else {
      if (back) {
        if (this.query.value) {
          this.query.set("");
          this.row = 0;
          return;
        }
        if (this.chosen) {
          this.right = this.chosen;
          this.stage = "prompt";
          return;
        }
        return "close";
      }
      if (n === "e" && !k.ctrl) {
        this.servers();
        return;
      }
      if (seq === "/") {
        this.query.set("");
        this.searching = true;
        this.row = 0;
        return;
      }
      if (enter && this.models[this.row]) {
        this.select(this.models[this.row]);
        return;
      }
    }
    const count =
      this.stage === "servers" ? this.profiles.length : this.models.length;
    if (!count) return;
    if (next || up) this.row = (this.row + (next ? 1 : -1) + count) % count;
    if (first || last) this.row = first ? 0 : count - 1;
    if (n === "pageup" || n === "pagedown")
      this.row = Math.min(
        count - 1,
        Math.max(0, this.row + (n === "pageup" ? -6 : 6)),
      );
  }
}
