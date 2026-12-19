import { Desk } from "./desk";
import { cleanInput, direction, InputLine } from "./input";
import { search } from "./guide";
import { overview } from "./atlas";
import { models, type Model } from "./models";
import { build, label, shell, suggestions, flows, type Values } from "./model";
export const modes = ["Arrows", "Vim", "Emacs"] as const;
export type Prefs = { mode: (typeof modes)[number]; motion: boolean };
export type Key = {
  name: string;
  ctrl?: boolean;
  shift?: boolean;
  meta?: boolean;
  sequence?: string;
};
type Page =
  | "atlas"
  | "models"
  | "keys"
  | "motion"
  | "ready"
  | "home"
  | "form"
  | "review"
  | "help";
export class Session {
  page: Page;
  desk: Desk;
  spark = -100;
  private pickerOrigin: "home" | "form" = "form";
  private returnIndex = 0;
  modelTab = 0;
  stars = new Set<string>();
  saveStars = (_items: string[]) => {};
  private history = new Map<number, { key: string; value?: string }[]>();
  change(key: string, value?: string) {
    const id = flows.indexOf(this.flow);
    if (value === this.values[key]) return;
    const undo = this.history.get(id) || [];
    undo.push({ key, value: this.values[key] });
    this.history.set(id, undo.slice(-60));
    if (!value) delete this.values[key];
    else this.values[key] = value;
  }
  undo() {
    const record = this.history.get(flows.indexOf(this.flow))?.pop();
    if (!record) {
      this.message = "No edits to undo in this form.";
      return;
    }
    if (record.value === undefined) delete this.values[record.key];
    else this.values[record.key] = record.value;
    this.index = this.fields.indexOf(record.key);
    this.message = "Undid change to " + label(record.key) + ".";
  }
  prev: Page = "home";
  index = 0;
  home = 0;
  field = 0;
  api: Model[] = [];
  group = "";
  catalog: Model[] = [];
  openAtlas(data: Model[]) {
    this.api = data;
    this.filter = "";
    this.group = "";
    this.field = this.index;
    this.catalog = overview(data);
    this.go("atlas");
  }
  get browsing() {
    return this.page === "models" || this.page === "atlas";
  }
  filter = "";
  get choices() {
    let raw = this.page === "atlas" && this.filter ? this.api : this.catalog;
    if (this.page === "models" && this.modelTab) {
      raw = raw.filter((m) =>
        this.modelTab === 3
          ? this.stars.has(m.value)
          : m.detail.startsWith("Local") === (this.modelTab === 1),
      );
    }
    const query = this.filter.toLowerCase();
    return query
      ? raw.filter((m) =>
          (m.name + " " + m.detail + " " + m.value)
            .toLowerCase()
            .includes(query),
        )
      : raw;
  }
  get canPick() {
    return ["model", "base-model"].includes(label(this.selected));
  }
  private pickModel() {
    const fromHome = this.page === "home";
    if (fromHome) {
      if (!this.count) return;
      this.home = this.index;
    }
    const field =
      !fromHome && this.canPick
        ? this.index
        : this.fields.findIndex((f) => label(f) === "model");
    if (field < 0) {
      this.message = "Choose Chat, Fine-tune or Inference to pick a model.";
      return;
    }
    this.pickerOrigin = fromHome ? "home" : "form";
    this.returnIndex = this.index;
    this.field = field;
    this.modelTab = 0;
    this.catalog = models(this.flow.command);
    this.filter = "";
    const current = this.values[this.fields[field]];
    this.go(
      "models",
      Math.max(
        0,
        this.catalog.findIndex((m) => m.value === current),
      ),
    );
  }
  drafts = new Map<number, Values>();
  jump: string | null = null;
  editing = false;
  normal = false;
  cursor = 0;
  buffer = "";
  query = "";
  searching = false;
  message = "";
  args: string[] = [];
  scroll = 0;
  constructor(
    public prefs: Prefs,
    public exe: string | null,
    first: boolean,
    public save: (p: Prefs) => void,
    public run: (a: string[]) => string,
    public exit: (printed?: string) => void,
    public copy: (cmd: string) => boolean = () => false,
  ) {
    this.desk = new Desk(prefs, copy);
    this.page = first ? "keys" : "home";
    this.index = first ? modes.indexOf(prefs.mode) : 0;
  }
  get list() {
    return this.query ? search(this.query) : flows;
  }
  get flow() {
    return this.list[this.home];
  }
  get values() {
    const id = flows.indexOf(this.flow);
    if (!this.drafts.has(id)) this.drafts.set(id, {});
    return this.drafts.get(id)!;
  }
  get fields() {
    return [...this.flow.fields, "extra", "review"];
  }
  get selected() {
    return this.fields[this.index];
  }
  get vim() {
    return this.prefs.mode === "Vim";
  }
  get emacs() {
    return this.prefs.mode === "Emacs";
  }
  get nav() {
    return this.vim ? "j/k" : this.emacs ? "^N/^P" : "↑↓";
  }
  get count() {
    switch (this.page) {
      case "atlas":
      case "models":
        return this.choices.length;
      case "keys":
        return 3;
      case "motion":
        return 2;
      case "home":
        return this.list.length;
      case "form":
        return this.fields.length;
      default:
        return 1;
    }
  }
  go(page: Page, index = 0) {
    this.page = page;
    this.index = index;
    this.scroll = 0;
    this.message = "";
  }
  insert(text: string) {
    if (this.desk.active) return this.desk.insert(text);
    const clean = cleanInput(text);
    if (this.browsing && this.searching) {
      this.filter += clean;
      this.index = 0;
      return;
    }
    if (this.jump !== null) {
      this.jump += clean;
      this.findField();
    } else if (this.searching) {
      this.query += clean;
      this.index = 0;
    } else if (this.editing && !this.normal) {
      const a = Array.from(this.buffer);
      a.splice(this.cursor, 0, ...Array.from(clean));
      this.buffer = a.join("");
      this.cursor += Array.from(clean).length;
    }
  }
  findField() {
    const i = this.fields.findIndex((f) =>
      f.toLowerCase().includes(this.jump!.toLowerCase()),
    );
    if (i >= 0) this.index = i;
    else this.message = "No matching field.";
  }
  edit(k: Key) {
    const n = k.name,
      a = Array.from(this.buffer);
    if (n === "return" || n === "tab") {
      this.change(this.selected, this.buffer);
      this.editing = false;
      if (n === "tab")
        this.index =
          (this.index + (k.shift ? -1 : 1) + this.count) % this.count;
      return;
    }
    if (n === "escape" || (k.ctrl && n === "g")) {
      if (this.vim && !this.normal && n === "escape") {
        this.normal = true;
        this.cursor = Math.max(0, this.cursor - 1);
      } else this.editing = false;
      return;
    }
    if (this.normal) {
      if (n === "i" || n === "a") {
        this.normal = false;
        if (k.shift) this.cursor = n === "a" ? a.length : 0;
        else if (n === "a") this.cursor = Math.min(a.length, this.cursor + 1);
      }
      if (n === "h" || n === "left") this.cursor = Math.max(0, this.cursor - 1);
      if (n === "l" || n === "right")
        this.cursor = Math.min(a.length, this.cursor + 1);
      if (n === "0") this.cursor = 0;
      if (k.sequence === "$") this.cursor = Math.max(0, a.length - 1);
      if (n === "x") a.splice(this.cursor, 1);
      if (this.normal)
        this.cursor = Math.min(this.cursor, Math.max(0, a.length - 1));
    } else {
      const edit = new InputLine(
        this.buffer,
        Math.max(this.buffer.length, 65536),
      );
      edit.cursor = this.cursor;
      edit.key(k);
      this.buffer = edit.value;
      this.cursor = edit.cursor;
      return;
    }
    this.buffer = a.join("");
  }
  example() {
    this.query = "";
    this.home = flows.findIndex((f) => f.command === "train");
    this.go("form");
    if (Object.keys(this.values).length) {
      this.message = "Continuing your existing training draft.";
      return;
    }
    Object.assign(this.values, {
      "--model": "unsloth/Qwen3-0.6B",
      "--dataset": "yahma/alpaca-cleaned",
      "--dry-run!": "on",
    });
    this.message = "Dry run enabled. Press R to review the training recipe.";
  }
  review() {
    try {
      this.args = build(this.flow, this.values);
      this.field = this.index;
      this.go("review");
    } catch (e) {
      this.message = (e as Error).message;
      const missing = this.fields.findIndex(
        (f) => this.message === "Enter " + label(f) + " first.",
      );
      if (missing >= 0) this.index = missing;
    }
  }
  key(k: Key) {
    const n = k.name,
      seq = k.sequence ?? n;
    this.message = "";
    if (k.ctrl && n === "c") {
      this.desk.close();
      return this.exit();
    }
    if (this.desk.active) return this.desk.key(k);
    if (this.editing) return this.edit(k);
    const back = n === "escape" || (k.ctrl && n === "g");
    if (this.jump !== null) {
      if (back || n === "return") this.jump = null;
      else if (n === "backspace") {
        this.jump = Array.from(this.jump).slice(0, -1).join("");
        this.findField();
      } else if (!k.ctrl && Array.from(seq).length === 1) this.insert(seq);
      return;
    }
    if (this.browsing && this.searching) {
      if (back) {
        this.filter = "";
        this.searching = false;
      } else if (n === "return" || n === "down") this.searching = false;
      else if (n === "backspace")
        this.filter = Array.from(this.filter).slice(0, -1).join("");
      else if (!k.ctrl && Array.from(seq).length === 1) this.insert(seq);
      this.index = 0;
      return;
    }
    if (this.searching) {
      if (back) {
        this.query = "";
        this.searching = false;
      } else if (n === "return" || n === "down") this.searching = false;
      else if (n === "backspace")
        this.query = Array.from(this.query).slice(0, -1).join("");
      else if (!k.ctrl && Array.from(seq).length === 1) this.insert(seq);
      this.index = 0;
      return;
    }
    if (this.page === "help") {
      this.page = this.prev;
      return;
    }
    if (seq === "?") {
      this.prev = this.page;
      this.page = "help";
      return;
    }
    if (n === "q" && !k.ctrl) return this.exit();
    if (
      n === "f4" ||
      (!k.ctrl &&
        ["e", "w", "n", "p"].includes(n) &&
        ["ready", "home"].includes(this.page))
    ) {
      if (this.page === "ready") {
        this.go("home");
        this.save(this.prefs);
      }
      this.desk.open(
        n === "n"
          ? "finetune"
          : n === "p"
            ? "compare"
            : n === "w"
              ? "watch"
              : "endpoint",
      );
      return;
    }
    const nav = direction(
      k,
      this.page === "keys" ? (k.ctrl ? "Emacs" : "Vim") : this.prefs.mode,
    );
    if (nav.back) {
      switch (this.page) {
        case "atlas":
          if (this.group || this.filter) {
            this.group = "";
            this.filter = "";
            this.catalog = overview(this.api);
            this.index = 0;
          } else this.go("home", this.field);
          break;
        case "models":
          this.go(this.pickerOrigin, this.returnIndex);
          break;
        case "review":
          this.go("form", this.field);
          break;
        case "form":
          this.go("home", this.home);
          break;
        case "ready":
          this.go("motion", +!this.prefs.motion);
          break;
        case "motion":
          this.go("keys", modes.indexOf(this.prefs.mode));
          break;
        case "keys":
          this.go("home");
          break;
        case "home":
          this.query = "";
          this.index = 0;
      }
      return;
    }
    const { next, up, enter } = nav;
    if (this.page === "review") {
      if (n === "p" && !k.ctrl) return this.exit(shell(this.args));
      if (n === "c" && !k.ctrl) {
        this.message = this.copy(shell(this.args))
          ? "Sent to terminal clipboard."
          : "Clipboard unavailable. Press P to print and exit.";
        return;
      }
      if (next) this.scroll++;
      if (up) this.scroll = Math.max(0, this.scroll - 1);
      if (n === "return") {
        if (!this.exe) {
          this.message = "Install Unsloth and restart to run this command.";
          return;
        }
        const status = this.run(this.args);
        this.go("form", this.field);
        this.message = status;
      }
      return;
    }
    if (next || up) {
      this.index =
        (this.index + (next ? 1 : -1) + this.count) % Math.max(1, this.count);
      return;
    }
    if (n === "pageup" || n === "pagedown") {
      this.index = Math.min(
        Math.max(0, this.count - 1),
        Math.max(0, this.index + (n === "pageup" ? -6 : 6)),
      );
      return;
    }
    if (nav.first) {
      this.index = 0;
      return;
    }
    if (nav.last) {
      this.index = Math.max(0, this.count - 1);
      return;
    }
    if (this.page === "home") {
      if (n === "f2") return this.pickModel();
      if (n === "t") {
        this.example();
        return;
      }
      if (seq === "/") {
        this.searching = true;
        this.query = "";
        this.index = 0;
      } else if (n === "s") this.go("keys", modes.indexOf(this.prefs.mode));
      else if (n === "m") {
        this.prefs.motion = !this.prefs.motion;
        this.save(this.prefs);
      } else if (enter && this.count) {
        this.home = this.index;
        this.go("form");
      }
      return;
    }
    if (this.browsing) {
      if (this.page === "models") {
        if (seq === "[" || seq === "]") {
          this.modelTab = (this.modelTab + (seq === "]" ? 1 : 3)) % 4;
          this.filter = "";
          this.index = 0;
          return;
        }
        if ((n === "space" || seq === "*") && this.count) {
          const model = this.choices[this.index];
          if (this.stars.delete(model.value))
            this.message = "Removed from favorites.";
          else {
            this.stars.add(model.value);
            this.message = "★  Saved to favorites.";
          }
          this.saveStars([...this.stars]);
          this.index = Math.min(this.index, Math.max(0, this.count - 1));
          return;
        }
      }
      if (seq === "/") {
        this.filter = "";
        this.searching = true;
        this.index = 0;
      } else if (enter && this.count) {
        const model = this.choices[this.index];
        if (this.page === "atlas") {
          if (this.filter || this.group) {
            this.message = model.value;
            return;
          }
          this.group = model.name;
          this.catalog = this.api.filter((m) => m.detail === this.group);
          this.index = 0;
          return;
        }
        this.go("form", this.field);
        this.change(this.selected, model.value);
        this.message = "Selected  ·  " + model.name;
      }
      return;
    }
    if (this.page === "form") {
      if (n === "f2") return this.pickModel();
      if (seq === "[" || seq === "]") {
        const list = suggestions(this.flow.command, this.selected);
        if (list.length) {
          const current = list.indexOf(this.values[this.selected]);
          const delta = seq === "]" ? 1 : -1;
          this.change(
            this.selected,
            list[
              current < 0
                ? delta > 0
                  ? 0
                  : list.length - 1
                : (current + delta + list.length) % list.length
            ],
          );
        }
        return;
      }
      if (seq === "/") {
        this.jump = "";
        return;
      }
      if (n === "r" || (k.ctrl && n === "return")) return this.review();
      if (n === "u" || (k.ctrl && n === "z")) return this.undo();
      if (n === "delete") {
        this.change(this.selected);
        return;
      }
      if (n === "f1" && !this.exe) {
        this.message = "Install Unsloth for command help.";
        return;
      }
      if (n === "f1" && this.exe) {
        const path = this.flow.command.split(" ").filter(Boolean);
        if (
          ["start", "connect"].includes(this.flow.command) &&
          suggestions(this.flow.command, "agent?").includes(
            this.values["agent?"],
          )
        )
          path.push(this.values["agent?"]);
        this.message = this.run([...path, "--help"]);
        return;
      }
      if (enter || n === "space" || (this.vim && n === "i")) {
        const f = this.selected;
        if (f === "review") return this.review();
        if (f.endsWith("!")) this.change(f, this.values[f] ? "" : "on");
        else {
          this.editing = true;
          this.normal = false;
          this.buffer = this.values[f] ?? "";
          this.cursor = Array.from(this.buffer).length;
        }
      }
      return;
    }
    if (this.page === "ready" && n === "t") {
      this.example();
      this.save(this.prefs);
      return;
    }
    if (!enter) return;
    if (this.page === "keys") {
      this.prefs.mode = modes[this.index];
      this.go("motion", +!this.prefs.motion);
    } else if (this.page === "motion") {
      this.prefs.motion = !this.index;
      this.go("ready");
    } else if (this.page === "ready") {
      this.go("home");
      this.save(this.prefs);
    }
  }
}
