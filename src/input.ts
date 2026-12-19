import type { Key, Prefs } from "./state";
export const cleanInput = (value: string) =>
  value.replace(/[\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/g, " ");
export function direction(k: Key, mode: Prefs["mode"]) {
  const n = k.name;
  const vim = mode === "Vim" && !k.ctrl,
    emacs = mode === "Emacs" && k.ctrl;
  const next =
    n === "down" ||
    (n === "tab" && !k.shift) ||
    (vim && n === "j") ||
    (emacs && n === "n");
  const up =
    n === "up" ||
    (n === "tab" && k.shift) ||
    (vim && n === "k") ||
    (emacs && n === "p");
  const back =
    n === "escape" ||
    n === "left" ||
    (k.ctrl && n === "g") ||
    (vim && n === "h") ||
    (emacs && n === "b");
  const enter =
    n === "return" ||
    n === "right" ||
    (vim && n === "l") ||
    (emacs && n === "f");
  const first = n === "home" || (vim && k.sequence === "g");
  const last = n === "end" || (vim && k.sequence === "G");
  return { next, up, back, enter, first, last };
}
export class InputLine {
  cursor = 0;
  value = "";
  constructor(
    value = "",
    readonly limit = 32768,
  ) {
    this.set(value);
  }
  set(value: string) {
    const chars = Array.from(cleanInput(value)).slice(0, this.limit);
    this.cursor = chars.length;
    this.value = chars.join("");
  }
  insert(value: string) {
    const a = Array.from(this.value);
    const add = Array.from(cleanInput(value.slice(0, this.limit * 2))).slice(
      0,
      this.limit - a.length,
    );
    this.value =
      a.slice(0, this.cursor).join("") +
      add.join("") +
      a.slice(this.cursor).join("");
    this.cursor += add.length;
  }
  key(k: Key) {
    const n = k.name,
      a = Array.from(this.value);
    if (n === "left" || (k.ctrl && n === "b"))
      this.cursor = Math.max(0, this.cursor - 1);
    else if (n === "right" || (k.ctrl && n === "f"))
      this.cursor = Math.min(a.length, this.cursor + 1);
    else if (n === "home" || (k.ctrl && n === "a")) this.cursor = 0;
    else if (n === "end" || (k.ctrl && n === "e")) this.cursor = a.length;
    else if (n === "backspace") {
      if (this.cursor) a.splice(--this.cursor, 1);
    } else if (n === "delete" || (k.ctrl && n === "d"))
      a.splice(this.cursor, 1);
    else if (k.ctrl && n === "u") {
      a.splice(0, this.cursor);
      this.cursor = 0;
    } else if (k.ctrl && n === "k") a.splice(this.cursor);
    else if (k.ctrl && n === "w") {
      const start = Array.from(
        a
          .slice(0, this.cursor)
          .join("")
          .replace(/\S+\s*$/u, ""),
      ).length;
      a.splice(start, this.cursor - start);
      this.cursor = start;
    } else if (
      !k.ctrl &&
      !k.meta &&
      k.sequence &&
      Array.from(k.sequence).length === 1
    )
      return this.insert(k.sequence);
    this.value = a.join("");
  }
}
