import { RequestForm } from "./request";
import { Tuning } from "./tuning";
import type { Generation } from "./remote";
import { actionPages, type ActionPage } from "./actions";
import { overview } from "./atlas";
import { InputLine, direction } from "./input";
import type { Model } from "./models";
import {
  StudioClient,
  baseURL,
  errorMessage,
  loadProfiles,
  profile,
  storeProfiles,
  type Profile,
  type RemoteModel,
  type Training,
  type Message,
  type Auth,
} from "./remote";
import type { Key, Prefs } from "./state";

export const authKinds: Auth[] = ["none", "environment", "session"];
export const authNames = {
  none: "No key",
  environment: "UNSLOTH_API_KEY",
  session: "Ask each session",
};
export const starters = [
  "Write a three-line poem about the moon.",
  "Explain how a language model works using only kitchen utensils.",
  "Design a tiny programming challenge and give me one hint.",
  "Teach me a surprising fact about sloths in two sentences.",
];
type Screen =
  | "endpoints"
  | "edit"
  | "secret"
  | "forget"
  | "models"
  | "chat"
  | "directory"
  | "training"
  | "checkpoints"
  | "clear"
  | "actions";
type Thread = { messages: Message[]; draft: InputLine; options?: Generation };
export class Desk {
  active = false;
  request?: RequestForm;
  tuning?: Tuning;
  screen: Screen = "endpoints";
  profiles: Profile[] = [];
  private suggestions: Profile[] = [];
  recent = "";
  index = 0;
  row = 0;
  field = 0;
  editing = -1;
  url = new InputLine("", 2048);
  nickname = new InputLine("", 60);
  auth: Auth = "none";
  secret = new InputLine("", 4096);
  searching = false;
  filter = new InputLine("", 120);
  models: RemoteModel[] = [];
  model?: RemoteModel;
  directory: Model[] = [];
  actions: ActionPage[] = [];
  tab = 0;
  group = "";
  checkpoints: Model[] = [];
  training?: Training;
  checked = new Map<string, { ms: number; count: number }>();
  failed = new Map<string, string>();
  message = "";
  busy = "";
  partial = "";
  scroll = 0;
  lastDuration = 0;
  private controller?: AbortController;
  private client?: StudioClient;
  private threads = new Map<string, Thread>();
  thread: Thread = { messages: [], draft: new InputLine() };
  repaint = () => {};
  save = (_profiles: Profile[], _recent: string) => {};
  constructor(
    public prefs: Prefs,
    private copy: (text: string) => boolean,
  ) {}
  init(dir: string) {
    const { profiles, suggestions, warning, recent } = loadProfiles(dir);
    this.profiles = profiles;
    this.suggestions = suggestions;
    this.message = warning;
    this.recent = recent;
    this.index = Math.max(
      0,
      profiles.findIndex((p) => p.url === recent),
    );
    this.save = (rows, last) => storeProfiles(dir, rows, last);
  }
  open() {
    if (!this.profiles.length)
      this.profiles = [
        {
          url: "http://127.0.0.1:8888",
          name: "This computer",
          auth: "none",
          source: "local",
        },
      ];
    this.active = true;
    this.screen = "endpoints";
    this.resetFilter();
  }
  private persist() {
    try {
      this.save(this.profiles, this.recent);
    } catch {
      this.message = "Could not save endpoints. Changes last for this session.";
    }
  }
  private resetFilter() {
    this.filter.set("");
    this.searching = false;
    this.row = 0;
    this.group = "";
  }
  get current() {
    return this.profiles[this.index];
  }
  get selection() {
    if (this.screen === "actions")
      return this.filter.value
        ? this.actions.flatMap((g) => g.items)
        : (this.actions[this.tab]?.items ?? []);
    if (this.screen === "directory") {
      if (this.filter.value) return this.directory;
      if (this.group)
        return this.directory.filter((m) => m.detail === this.group);
      return overview(this.directory);
    }
    if (this.screen === "checkpoints") return this.checkpoints;
    return this.models;
  }
  get choices() {
    const query = this.filter.value.toLowerCase().trim();
    return !query
      ? this.selection
      : this.selection.filter((m) =>
          [m.name, m.detail, m.value].join(" ").toLowerCase().includes(query),
        );
  }
  get input() {
    if (this.searching) return this.filter;
    if (this.screen === "secret") return this.secret;
    if (this.screen === "edit") return [this.url, this.nickname][this.field];
    if (this.screen === "chat" && !this.busy) return this.thread.draft;
  }
  insert(value: string) {
    if (this.busy) return;
    if (this.request) return this.request.insert(value);
    if (this.tuning) {
      if (this.tuning.row === 2) this.tuning.system.insert(value);
      return;
    }
    if (this.screen === "endpoints") {
      // A pasted address is a draft. Never initiate network activity on paste.
      try {
        const url = baseURL(value);
        const existing = this.profiles.findIndex((p) => p.url === url);
        if (existing >= 0) {
          this.index = existing;
          this.message = "Already saved. Press Enter to connect.";
        } else {
          this.edit();
          this.url.set(url);
          this.field = 1;
          this.message = "Address filled in. Name this server or press Enter.";
        }
      } catch (e) {
        this.message = errorMessage(e);
      }
      return;
    }
    const address = this.url.value;
    this.input?.insert(value);
    this.checkAccess(address);
    if (this.searching) this.row = 0;
  }
  private checkAccess(before: string) {
    if (this.screen !== "edit" || this.url.value === before) return;
    const previous = this.profiles[this.editing];
    if (
      previous &&
      previous.name === this.nickname.value &&
      (previous.source ||
        this.suggestions.some(
          (p) => p.url === previous.url && p.name === previous.name,
        ) ||
        previous.name === new URL(previous.url).host)
    )
      this.nickname.set("");
    if (this.auth === "none") return;
    this.auth = "none";
    this.message = "Address changed. Choose access again for this server.";
  }
  private edit(index = -1) {
    this.editing = index;
    const p = this.profiles[index];
    this.url.set(p?.url || "");
    this.nickname.set(p?.name || "");
    this.auth = p?.auth || "none";
    this.field = 0;
    this.screen = "edit";
  }
  private commit(connect: boolean) {
    let next: Profile;
    try {
      next = profile(this.url.value, this.nickname.value, this.auth);
    } catch (e) {
      this.message = errorMessage(e);
      this.field = this.message.includes("name") ? 1 : 0;
      return;
    }
    const other = this.profiles.findIndex((p) => p.url === next.url);
    if (other !== -1 && other !== this.editing) {
      this.message =
        "Already listed as " +
        this.profiles[other].name +
        ". Edit that entry instead.";
      this.field = 0;
      return;
    }
    if (this.editing < 0) {
      this.profiles.unshift(next);
      this.index = 0;
    } else {
      const old = this.profiles[this.editing];
      if (old.url !== next.url || old.auth !== next.auth)
        this.forgetHost(old.url);
      this.index = this.editing;
      this.profiles[this.index] = next;
      this.restoreSuggestion(old.url);
    }
    this.screen = "endpoints";
    this.message = "Saved " + next.name + ".";
    this.persist();
    if (connect) this.connect();
  }
  private restoreSuggestion(url: string) {
    const row = this.suggestions.find((p) => p.url === url);
    if (row && !this.profiles.some((p) => p.url === url))
      this.profiles.push(row);
  }
  private forgetHost(url: string) {
    this.checked.delete(url);
    this.failed.delete(url);
    if (this.recent === url) this.recent = "";
    for (const key of this.threads.keys())
      if (key.startsWith(url + "\n")) this.threads.delete(key);
    this.client = undefined;
    this.thread = { messages: [], draft: new InputLine() };
  }
  cancel() {
    if (this.busy && this.screen === "endpoints") this.client = undefined;
    this.controller?.abort();
    this.controller = undefined;
    this.partial = "";
    this.busy = "";
    this.secret.set("");
  }
  close() {
    this.cancel();
    this.client = undefined;
    this.request = undefined;
    this.tuning = undefined;
    this.active = false;
    this.screen = "endpoints";
    this.message = "";
    this.model = undefined;
    this.models = [];
    this.directory = [];
    this.actions = [];
    this.training = undefined;
    this.checkpoints = [];
  }
  private async run(
    label: string,
    action: (signal: AbortSignal) => Promise<() => void>,
    timeout = 10000,
  ) {
    this.cancel();
    const work = new AbortController();
    this.controller = work;
    const signal = AbortSignal.any([work.signal, AbortSignal.timeout(timeout)]);
    this.busy = label;
    this.message = "";
    try {
      const done = await action(signal);
      if (this.controller === work) done();
    } catch (e) {
      if (this.controller !== work) return;
      this.message = errorMessage(signal.aborted ? signal.reason : e);
      if (this.screen === "endpoints" && this.current) {
        this.client = undefined;
        this.failed.set(this.current.url, this.message);
        this.checked.delete(this.current.url);
      }
    } finally {
      if (this.controller === work) {
        this.busy = "";
        this.controller = undefined;
        this.partial = "";
        this.repaint();
      }
    }
  }
  private connect(refresh = false) {
    const p = this.current;
    if (!p) return this.edit();
    if (!refresh) {
      if (p.auth === "session" && !this.secret.value.trim()) {
        this.screen = "secret";
        this.secret.set("");
        return;
      }
      this.screen = "endpoints";
      try {
        this.client = new StudioClient(p, this.secret.value);
      } catch (e) {
        this.message = errorMessage(e);
        return;
      } finally {
        this.secret.set("");
      }
    }
    const client = this.client!;
    const previous = refresh ? this.choices[this.row]?.value : undefined;
    const start = performance.now();
    void this.run("Checking models", async (signal) => {
      const list = await client.models(signal);
      return () => {
        const ms = Math.max(1, Math.round(performance.now() - start));
        this.checked.set(p.url, { ms, count: list.length });
        this.failed.delete(p.url);
        this.recent = p.url;
        this.screen = "models";
        this.models = list;
        if (refresh)
          this.row = Math.max(
            0,
            this.choices.findIndex((m) => m.value === previous),
          );
        else this.resetFilter();
        if (!p.source) this.persist();
      };
    });
  }
  private explore(
    screen: "directory" | "training" | "checkpoints" | "actions",
  ) {
    const client = this.client!;
    const label = {
      directory: "Reading the Studio API",
      training: "Reading training metrics",
      checkpoints: "Finding checkpoints",
      actions: "Finding Studio actions",
    }[screen];
    void this.run(
      label,
      async (signal) => {
        if (screen === "training") {
          const metrics = await client.training(signal);
          return () => {
            this.training = metrics;
            this.screen = screen;
          };
        }
        if (screen === "checkpoints") {
          const data = await client.checkpoints(signal);
          return () => {
            this.checkpoints = data;
            this.screen = screen;
            this.resetFilter();
          };
        }
        const data = await client.directory(signal);
        return () => {
          this.directory = data;
          this.actions = actionPages(data);
          this.tab = 0;
          this.screen = screen;
          this.resetFilter();
        };
      },
      15000,
    );
  }
  private startChat() {
    const model = this.choices[this.row] as RemoteModel | undefined;
    if (!model) return;
    this.model = model;
    const id = this.current.url + "\n" + model.value;
    if (!this.threads.has(id))
      this.threads.set(id, { messages: [], draft: new InputLine() });
    this.thread = this.threads.get(id)!;
    this.screen = "chat";
    this.scroll = 0;
    this.lastDuration = 0;
  }
  resumeHint(model: string) {
    const thread = this.threads.get(this.current?.url + "\n" + model);
    const turns = (thread?.messages.length || 0) / 2;
    return thread?.draft.value
      ? "Draft waiting"
      : turns
        ? turns + " " + (turns === 1 ? "turn" : "turns")
        : "";
  }
  private send() {
    const client = this.client!,
      model = this.model!,
      thread = this.thread;
    const content = thread.draft.value.trim();
    if (!content) return;
    const turn: Message = { role: "user", content };
    const start = performance.now();
    this.scroll = 0;
    void this.run(
      "Waiting for " + model.name,
      async (signal) => {
        let answer = "",
          painted = -Infinity;
        await client.chat(
          model.value,
          [...thread.messages, turn],
          (delta) => {
            if (signal.aborted) return;
            answer += delta;
            this.partial = answer;
            const now = performance.now();
            if (now - painted >= 40) {
              painted = now;
              this.repaint();
            }
          },
          signal,
          thread.options,
        );
        return () => {
          thread.messages.push(turn, { role: "assistant", content: answer });
          thread.draft.set("");
          this.lastDuration = (performance.now() - start) / 1000;
        };
      },
      180000,
    );
  }
  private toModels() {
    this.screen = "models";
    this.resetFilter();
    this.row = Math.max(
      0,
      this.models.findIndex((m) => m.value === this.model?.value),
    );
  }
  key(k: Key) {
    const { name: n, ctrl } = k,
      seq = k.sequence ?? n,
      stop = n === "escape" || (ctrl && n === "g");
    const { next, up, back, enter, first, last } = direction(
      k,
      this.prefs.mode,
    );
    this.message = "";
    if (this.busy) {
      if (stop) {
        this.cancel();
        this.message =
          this.screen === "chat"
            ? "Stopped. Your prompt is ready to edit."
            : "Cancelled.";
      } else if (this.screen === "chat") {
        if (n === "pageup") this.scroll += 6;
        if (n === "pagedown") this.scroll = Math.max(0, this.scroll - 6);
      }
      return;
    }
    if (this.request) {
      const form = this.request;
      const action = form.key(k);
      if (action === "close") this.request = undefined;
      if (action === "send") {
        const client = this.client!;
        void this.run(
          "Sending " + form.spec.method,
          async (signal) => {
            const result = await client.send(form.ready!, signal, (bytes) => {
              if (signal.aborted) return;
              form.bytes = bytes;
            });
            return () => {
              form.reply = result;
              form.screen = "reply";
              form.scroll = 0;
              form.ready = undefined;
            };
          },
          180000,
        );
      }
      return;
    }
    if (this.tuning) {
      const action = this.tuning.key(k);
      if (action === "apply") {
        this.thread.options = this.tuning.value;
        this.message = "Chat settings updated.";
      }
      if (action) this.tuning = undefined;
      return;
    }
    if (this.searching) {
      if (stop) {
        this.searching = false;
        this.filter.set("");
      } else if (n === "return" || n === "down") this.searching = false;
      else this.filter.key(k);
      this.row = 0;
      return;
    }
    if (this.screen === "secret") {
      if (stop) {
        this.secret.set("");
        this.screen = "endpoints";
      } else if (n === "return") this.connect();
      else this.secret.key(k);
      return;
    }
    if (this.screen === "edit") {
      if (stop) {
        this.screen = "endpoints";
        return;
      }
      if ((n === "s" && ctrl) || (n === "return" && ctrl))
        return this.commit(n === "return");
      if (n === "return" && this.field === 3) return this.commit(true);
      if (n === "return" && this.field === 0) {
        try {
          this.url.set(profile(this.url.value, "", "none").url);
        } catch (e) {
          this.message = errorMessage(e);
          return;
        }
      }
      if (
        n === "tab" ||
        n === "down" ||
        n === "up" ||
        n === "return" ||
        (ctrl && (n === "n" || n === "p"))
      ) {
        this.field =
          (this.field +
            (n === "up" || (n === "tab" && k.shift) || n === "p" ? -1 : 1) +
            4) %
          4;
      } else if (
        this.field === 2 &&
        ["right", "left", "space", "[", "]"].includes(n)
      ) {
        this.auth =
          authKinds[
            (authKinds.indexOf(this.auth) +
              (["left", "["].includes(n) ? -1 : 1) +
              3) %
              3
          ];
      } else {
        const address = this.url.value;
        this.input?.key(k);
        this.checkAccess(address);
      }
      return;
    }
    if (this.screen === "forget" || this.screen === "clear") {
      if (n === "y" && !ctrl) {
        if (this.screen === "forget") {
          const old = this.current.url;
          this.forgetHost(old);
          this.profiles.splice(this.index, 1);
          this.restoreSuggestion(old);
          this.index = Math.max(
            0,
            Math.min(this.index, this.profiles.length - 1),
          );
          this.message = "Endpoint removed.";
          this.persist();
        } else {
          this.thread.messages = [];
          this.thread.draft.set("");
          this.lastDuration = 0;
          this.scroll = 0;
        }
      }
      this.screen = this.screen === "forget" ? "endpoints" : "chat";
      return;
    }
    if (this.screen === "chat") {
      if (stop || n === "f2") {
        this.screen = "models";
        return;
      }
      if (ctrl && n === "o") {
        this.tuning = new Tuning(
          this.thread.options ?? {},
          this.model?.context,
        );
        return;
      }
      if (n === "tab") {
        const draft = this.thread.draft;
        let pos = starters.indexOf(draft.value);
        if (draft.value && pos < 0) return;
        if (pos < 0 && k.shift) pos = 0;
        draft.set(
          starters[
            (pos + (k.shift ? -1 : 1) + starters.length) % starters.length
          ],
        );
        this.message =
          "Tab for another idea. Edit the prompt or press Enter to send.";
        return;
      }
      if (n === "return") return this.send();
      if (n === "pageup" || n === "pagedown") {
        this.scroll = Math.max(0, this.scroll + (n === "pageup" ? 6 : -6));
        return;
      }
      if (n === "l" && ctrl) {
        this.screen = "clear";
        return;
      }
      if (n === "y" && ctrl) {
        const last = this.thread.messages.at(-1);
        this.message = last
          ? this.copy(last.content)
            ? "Reply sent to the clipboard."
            : "Clipboard unavailable."
          : "No reply yet.";
        return;
      }
      if (n === "up" && !this.thread.draft.value) {
        this.thread.draft.set(this.thread.messages.at(-2)?.content || "");
        return;
      }
      this.thread.draft.key(k);
      return;
    }
    if (n === "q" && !ctrl) return this.close();
    if (back) {
      if (this.filter.value || this.group) {
        this.resetFilter();
        return;
      }
      if (this.screen === "endpoints") return this.close();
      if (this.screen === "models") {
        this.client = undefined;
        this.models = [];
        this.model = undefined;
        this.directory = [];
        this.actions = [];
        this.training = undefined;
        this.checkpoints = [];
        this.screen = "endpoints";
        this.resetFilter();
      } else this.toModels();
      return;
    }
    const endpoints = this.screen === "endpoints";
    if (endpoints) {
      if (!ctrl && (n === "a" || seq === "+")) return this.edit();
      if (!ctrl && n === "e") return this.edit(this.current ? this.index : -1);
      if (!ctrl && (n === "delete" || n === "d") && this.current) {
        if (this.current.source)
          this.message =
            "This is a suggested address. Only saved profiles can be removed.";
        else this.screen = "forget";
        return;
      }
      if (enter || n === "r") return this.connect();
    } else {
      if (n === "f2") return this.toModels();
      if (n === "f3") return this.explore("directory");
      if (n === "f5") return this.explore("actions");
      if (
        this.screen === "actions" &&
        this.actions.length &&
        (seq === "[" || seq === "]")
      ) {
        const count = this.actions.length;
        this.tab = (this.tab + (seq === "]" ? 1 : -1) + count) % count;
        this.resetFilter();
        return;
      }
      if (n === "t") return this.explore("training");
      if (
        n === "c" &&
        this.screen !== "directory" &&
        this.screen !== "checkpoints"
      )
        return this.explore("checkpoints");
      if (n === "r")
        return this.screen === "models" || this.screen === "endpoints"
          ? this.connect(true)
          : this.explore(this.screen);
      if (this.screen === "training") return;
      if (seq === "/") {
        this.searching = true;
        this.filter.set("");
        this.row = 0;
        return;
      }
      const item = this.choices[this.row];
      if (item && this.screen === "models" && enter) return this.startChat();
      if (
        item &&
        this.screen === "directory" &&
        enter &&
        !this.group &&
        !this.filter.value
      ) {
        this.group = item.name;
        this.row = 0;
        return;
      }
      if (
        item &&
        (this.screen === "directory" || this.screen === "actions") &&
        enter
      ) {
        try {
          this.request = new RequestForm(
            this.client!.spec(item),
            this.prefs.mode,
          );
        } catch (e) {
          this.message = (e as Error).message;
        }
        return;
      }
      if (
        item &&
        (this.screen === "checkpoints" || this.screen === "directory") &&
        (n === "c" || enter)
      ) {
        this.message = this.copy(item.value) ? "Copied." : item.value;
        return;
      }
    }
    const count = endpoints ? this.profiles.length + 1 : this.choices.length;
    if (!count) return;
    const i = endpoints ? "index" : "row";
    if (next || up) this[i] = (this[i] + (next ? 1 : -1) + count) % count;
    if (first || last) this[i] = first ? 0 : count - 1;
    if (n === "pageup" || n === "pagedown")
      this[i] = Math.max(
        0,
        Math.min(count - 1, this[i] + (n === "pageup" ? -6 : 6)),
      );
  }
}
