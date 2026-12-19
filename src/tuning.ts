import { InputLine } from "./input";
import type { Key } from "./state";
import type { Generation } from "./remote";
import { gold, ice, ink, mint, muted, type Row } from "./art";
import { cell, focusBg, item, pad, slot, size, wrap } from "./layout";

export class Tuning {
  row = 0;
  temperature?: number;
  tokens?: number;
  system: InputLine;
  private limits: (number | undefined)[];
  constructor(value: Generation, context?: number) {
    this.temperature = value.temperature;
    this.tokens = value.max_tokens;
    this.system = new InputLine(value.system, 8192);
    this.limits = [
      undefined,
      ...[32, 64, 128, 256, 512, 1024, 2048, 4096, 8192, 16384].filter(
        (n) => !context || n < context,
      ),
    ];
    if (this.tokens && !this.limits.includes(this.tokens))
      this.limits.push(this.tokens);
  }
  get value(): Generation {
    return {
      temperature: this.temperature,
      max_tokens: this.tokens,
      system: this.system.value.trim() || undefined,
    };
  }
  key(k: Key): "cancel" | "apply" | void {
    const n = k.name,
      seq = k.sequence ?? n;
    if (n === "escape" || (k.ctrl && n === "g")) return "cancel";
    if ((k.ctrl && n === "s") || (n === "return" && this.row === 3))
      return "apply";
    if (k.ctrl && n === "r") {
      this.temperature = this.tokens = undefined;
      this.system.set("");
      return;
    }
    if (
      ["up", "down", "tab", "return"].includes(n) ||
      (k.ctrl && ["p", "n"].includes(n))
    ) {
      const back = n === "up" || (k.shift && n === "tab") || n === "p";
      this.row = (this.row + (back ? -1 : 1) + 4) % 4;
      return;
    }
    if (this.row === 2) return this.system.key(k);
    if (n === "delete") {
      if (this.row === 0) this.temperature = undefined;
      if (this.row === 1) this.tokens = undefined;
      return;
    }
    const step =
      n === "left" || seq === "["
        ? -1
        : n === "right" || seq === "]" || n === "space"
          ? 1
          : 0;
    if (!step) return;
    if (this.row === 0) {
      const i =
        this.temperature === undefined
          ? 0
          : Math.round(this.temperature * 10) + 1;
      const index = (i + step + 22) % 22;
      this.temperature = index ? (index - 1) / 10 : undefined;
    }
    if (this.row === 1) {
      const n = this.limits.length;
      this.tokens =
        this.limits[(this.limits.indexOf(this.tokens) + step + n) % n];
    }
  }
  render(w: number, h: number, pair = false) {
    const rows: Row[] = [];
    if (h >= 12) rows.push([]);
    const temperature =
      this.temperature === undefined
        ? "Server default"
        : this.temperature.toFixed(1);
    const tokens = this.tokens?.toLocaleString("en-US") ?? "Server default";
    const field = (i: number, label: string, value: string) => {
      const selected = this.row === i;
      const bg = selected ? focusBg : ink;
      const left = w < 45 ? 14 : 21;
      rows.push([
        [selected ? "  ▸ " : "    ", mint, bg],
        [cell(label, left - 4), selected ? mint : ice, bg],
        [cell("‹ " + value + " ›", w - left), selected ? gold : muted, bg],
      ]);
    };
    field(0, "Temperature", temperature);
    field(1, "Max tokens", tokens);
    if (this.row === 2) {
      const input = slot(this.system.value, this.system.cursor, w - 5);
      rows.push([
        ["  › ", mint, focusBg],
        ...input,
        [pad(w - 4 - size(input.map((a) => a[0]).join(""))), ice, focusBg],
      ]);
    } else
      rows.push(
        item(
          2,
          this.row,
          w,
          "System",
          this.system.value || "Optional instruction",
          w < 45 ? 9 : 16,
        ),
      );
    if (h >= 9) rows.push([]);
    rows.push(
      item(
        3,
        this.row,
        w,
        pair ? "Apply to both models →" : "Apply to this chat →",
      ),
    );
    const tips = [
      "Lower values make replies more predictable. Higher values encourage more variation.",
      "Limit how many tokens the model can generate in one reply. The prompt also needs space in the context window.",
      "System prompt · Give the model a role or style. This instruction goes to the server with each message.",
      pair
        ? "Both models receive the same settings with your next prompt."
        : "These settings stay with this model and server until you quit. The next message uses the new values.",
    ];
    if (h - rows.length >= 3) {
      rows.push([]);
      for (const line of wrap(tips[this.row], w - 4).slice(0, h - rows.length))
        rows.push([["  " + line, muted]]);
    }
    return rows;
  }
}
