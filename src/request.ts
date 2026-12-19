import { writeFileSync } from "node:fs";
import {
  prepare,
  previewValue,
  type Spec,
  type Field,
  type Prepared,
} from "./schema";
import type { Reply } from "./remote";
import { direction, InputLine } from "./input";
import type { Key, Prefs } from "./state";
import { ice, gold, mint, muted, line, type Row } from "./art";
import { fit, item, slot, windowed, wrap } from "./layout";

export class RequestForm {
  screen: "form" | "review" | "reply" | "save" = "form";
  values = new Map<Field, string>();
  index = 0;
  scroll = 0;
  query = "";
  editing?: "field" | "query";
  input = new InputLine("", 65536);
  ready?: Prepared;
  reply?: Reply;
  loaded?: string[];
  checkpoint?: string;
  message = "";
  bytes = 0;
  constructor(
    public spec: Spec,
    private mode: Prefs["mode"],
  ) {}
  get fields() {
    const q = this.query.trim().toLowerCase();
    return !q
      ? this.spec.fields
      : this.spec.fields.filter((f) => f.name.toLowerCase().includes(q));
  }
  get field() {
    return this.fields[this.index];
  }
  review() {
    try {
      this.ready = prepare(this.spec, this.values);
      this.screen = "review";
      this.scroll = 0;
      this.bytes = 0;
    } catch (e) {
      this.message = (e as Error).message;
      const missing = this.spec.fields.findIndex(
        (f) => f.required && !this.values.get(f)?.trim(),
      );
      if (missing >= 0) {
        this.query = "";
        this.index = missing;
      }
    }
  }
  insert(value: string) {
    if (this.editing || this.screen === "save") this.input.insert(value);
    if (this.editing === "query") {
      this.query = this.input.value;
      this.index = 0;
    }
  }
  key(k: Key): "close" | "send" | void {
    const { next, up, back, enter, first, last } = direction(k, this.mode),
      n = k.name,
      seq = k.sequence ?? n;
    const stop = n === "escape" || (k.ctrl && n === "g");
    this.message = "";
    if (this.screen === "save") {
      if (stop) {
        this.screen = "reply";
        return;
      }
      if (n === "return") {
        try {
          writeFileSync(this.input.value, this.reply!.data, {
            flag: "wx",
            mode: 0o600,
          });
          this.message = "Saved " + this.input.value;
          this.screen = "reply";
        } catch {
          this.message = "Choose a new file in a writable directory.";
        }
      } else this.input.key(k);
      return;
    }
    if (this.screen !== "form") {
      if (back) {
        this.screen = "form";
        this.ready = undefined;
        this.reply = undefined;
        this.loaded = undefined;
        this.checkpoint = undefined;
        this.scroll = 0;
        return;
      }
      if (
        this.screen === "review" &&
        (this.ready!.confirm ? n === "y" && !k.ctrl : n === "return")
      )
        return "send";
      if (n === "s" && this.reply) {
        this.screen = "save";
        this.input.set("");
        return;
      }
      if (next || n === "pagedown") this.scroll += next ? 1 : 7;
      if (up || n === "pageup")
        this.scroll = Math.max(0, this.scroll - (up ? 1 : 7));
      if (first) this.scroll = 0;
      if (last) this.scroll = Number.MAX_SAFE_INTEGER;
      return;
    }
    if (this.editing) {
      if (stop || n === "return" || n === "tab") {
        if (this.editing === "field" && !stop && this.field) {
          if (this.input.value) this.values.set(this.field, this.input.value);
          else this.values.delete(this.field);
          if (n === "tab")
            this.index =
              (this.index + (k.shift ? -1 : 1) + this.fields.length + 1) %
              (this.fields.length + 1);
        }
        if (this.editing === "query" && stop) {
          this.query = "";
          this.index = 0;
        }
        this.editing = undefined;
        this.input.set("");
      } else {
        this.input.key(k);
        if (this.editing === "query") {
          this.query = this.input.value;
          this.index = 0;
        }
      }
      return;
    }
    if (back) {
      if (this.query) {
        this.query = "";
        this.index = 0;
        return;
      }
      return "close";
    }
    if (seq === "/") {
      this.editing = "query";
      this.input.set("");
      this.query = "";
      this.index = 0;
      return;
    }
    const count = this.fields.length + 1;
    if (next || up) {
      this.index = (this.index + (next ? 1 : -1) + count) % count;
      return;
    }
    if (n === "pagedown" || n === "pageup") {
      this.index = Math.max(
        0,
        Math.min(count - 1, this.index + (n === "pageup" ? 7 : -7)),
      );
      return;
    }
    if (first || last) {
      this.index = first ? 0 : count - 1;
      return;
    }
    const f = this.field;
    if (n === "r" || (!f && enter)) return this.review();
    if (!f) return;
    if (n === "delete") {
      this.values.delete(f);
      return;
    }
    if ((seq === "[" || seq === "]" || n === "space") && f.choices.length) {
      const i = f.choices.indexOf(this.values.get(f) || "");
      this.values.set(
        f,
        f.choices[
          ((i < 0 && seq === "[" ? 0 : i) +
            (seq === "[" ? -1 : 1) +
            f.choices.length) %
            f.choices.length
        ],
      );
      return;
    }
    if (enter || n === "i") {
      this.editing = "field";
      this.input.set(this.values.get(f) || "");
    }
  }
  render(w: number, h: number) {
    const rows: Row[] = [];
    const add = (v = "", c = ice) => rows.push([[v, c]]);
    const spec = this.spec;
    add(spec.title, mint);
    rows.push([
      [spec.method, spec.method === "GET" ? mint : gold],
      ["  " + spec.path, ice],
    ]);
    if (h >= 13) add();
    let info = "",
      foot = "";
    if (this.screen === "form") {
      if (this.editing === "query" || this.query)
        add("/  " + this.query + (this.editing === "query" ? "▏" : ""), gold);
      else if (h >= 12 && spec.description)
        add(fit(spec.description, w), muted);
      if (h >= 12) add();
      const fields = this.fields;
      const count = Math.max(1, h - rows.length - (h >= 13 ? 3 : 0));
      for (const i of windowed(fields.length + 1, this.index, count)) {
        const f = fields[i];
        if (!f) {
          rows.push(item(i, this.index, w, "Review request →"));
          continue;
        }
        if (this.editing === "field" && i === this.index) {
          rows.push([
            ["  › ", mint],
            ...slot(this.input.value, this.input.cursor, w - 5, f.secret),
          ]);
        } else {
          const value = this.values.get(f);
          const preview = value
            ? previewValue(f, value)
            : f.fallback
              ? "default · " + previewValue(f, f.fallback)
              : f.file
                ? "file path"
                : f.type;
          rows.push(
            item(
              i,
              this.index,
              w,
              (f.required ? "* " : "  ") + f.name,
              preview,
              Math.floor(w * 0.43),
            ),
          );
        }
      }
      const f = this.field;
      if (f) {
        const limits =
          f.minimum !== undefined && f.maximum !== undefined
            ? f.minimum + " to " + f.maximum
            : f.minimum !== undefined
              ? "min " + f.minimum
              : f.maximum !== undefined
                ? "max " + f.maximum
                : "";
        info = [
          f.in,
          f.file ? (f.many ? "array of file paths" : "local file") : f.type,
          f.required ? "required" : "optional",
          limits,
          f.choices.length ? "[ ] " + f.choices.join(" / ") : "",
        ]
          .filter(Boolean)
          .join("   ·   ");
        if (h >= 13 && f.hint) {
          add();
          for (const text of wrap(f.hint, w).slice(0, 2)) add(text, muted);
        }
      } else
        info = spec.fields.length
          ? "Review all values and the destination."
          : "This operation has no form fields.";
      foot = this.editing
        ? "↵ finish  Esc cancel"
        : "↵ open   R review   / filter   Del reset   Esc back";
    } else if (this.screen === "save") {
      add("Save the complete response", gold);
      add("The raw file can contain private data.", muted);
      add();
      rows.push([
        ["  › ", mint],
        ...slot(this.input.value, this.input.cursor, w - 5),
      ]);
      info = "Existing files are left untouched.";
      foot = "↵ save   Esc cancel";
    } else {
      const reply = this.reply;
      const lines: string[] = [];
      if (reply) {
        add(
          "HTTP " +
            reply.status +
            "  ·  " +
            reply.mime +
            "  ·  " +
            reply.data.length.toLocaleString("en-US") +
            " bytes  ·  " +
            reply.ms +
            " ms",
          reply.status < 400 ? mint : gold,
        );
        lines.push(...reply.preview.split("\n").flatMap((l) => wrap(l, w - 3)));
        info = "Response preview   ·   Sensitive fields may be hidden";
        foot = "↑↓ scroll   S save raw   Esc back";
        if (this.loaded) {
          info = "Studio loaded the model. F2 refreshes the picker.";
          foot = "F2 models   P compare   S save raw   Esc back";
        } else if (this.checkpoint) {
          info = "Checkpoint ready. Choose a format to review export settings.";
          foot = "G GGUF   L LoRA   M merged   S save raw   Esc back";
        }
      } else {
        add(
          this.ready!.confirm
            ? "Review before sending. This can change the server."
            : "Review request",
          this.ready!.confirm ? gold : mint,
        );
        for (const v of this.ready!.summary) lines.push(...wrap(v, w - 3));
        if (!lines.length) lines.push("No parameters or files.");
        info = this.bytes
          ? "Received " + this.bytes.toLocaleString("en-US") + " bytes"
          : "Check the server above before sending.";
        foot =
          (this.ready!.confirm ? "Y send" : "↵ send") +
          "   ↑↓ scroll   Esc edit";
      }
      if (h >= 9) add("─".repeat(w), line);
      const room = Math.max(1, h - rows.length);
      this.scroll = Math.min(this.scroll, Math.max(0, lines.length - room));
      for (const text of lines.slice(this.scroll, this.scroll + room))
        add("  " + text);
    }
    return { rows: rows.slice(0, h), foot, info: this.message || info };
  }
}
