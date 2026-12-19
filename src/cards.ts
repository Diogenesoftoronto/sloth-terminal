import {
  gold,
  ice,
  ink,
  line,
  mint,
  muted,
  orbit,
  violet,
  type Row,
} from "./art";
import type { Session } from "./state";
import {
  cell,
  fit,
  focusBg,
  item,
  pad,
  panelBg,
  size,
  slot,
  twoPanels,
  windowed,
  wrap,
} from "./layout";
import { label, required, hints, shell, suggestions } from "./model";

const isRequired = (f: string) =>
  f !== "extra" && f !== "review" && required(f);
const nameOf = (f: string) =>
  f === "extra"
    ? "More arguments"
    : f === "review"
      ? "Review command"
      : label(f);
function card(w: number) {
  const rows: Row[] = [];
  const add = (v = "", color = ice) =>
    rows.push([["  " + cell(v, w - 4) + "  ", color, panelBg]]);
  const note = (s: string, c = muted, limit = 3) => {
    const lines = wrap(s, w - 4);
    lines
      .slice(0, limit)
      .forEach((v, i) =>
        add(
          i === limit - 1 && lines.length > limit ? fit(v + " …", w - 4) : v,
          c,
        ),
      );
  };
  return { rows, add, note };
}
function guidance(s: Session, w: number, h: number, t: number) {
  const field = s.selected;
  const { rows, add, note } = card(w);
  const choices = suggestions(s.flow.command, field);
  const filled = Object.entries(s.values).filter(([, v]) => v?.trim());
  const missing = s.flow.fields.filter(
    (f) => required(f) && !s.values[f]?.trim(),
  );
  if (h >= 14) rows.push(...orbit(w, Math.min(7, h - 9), t, s.home));
  add();
  add(nameOf(field), mint);
  const help =
    field === "review"
      ? "Check the exact command before running it."
      : hints[label(field)] ||
        (field.endsWith("!")
          ? "Press Enter to switch this option on. Leave it unset for the backend default."
          : isRequired(field)
            ? "This value is required."
            : "Optional. Leave blank to use the Unsloth default.");
  note(help, ice, 3);
  const value = s.editing ? s.buffer : s.values[field];
  if (value) {
    add();
    note(field.endsWith("!") ? "✓  Enabled" : value, gold, 3);
  } else if (choices.length) {
    add();
    note("Cycle with [ ]   " + choices.join("  ·  "), violet, 3);
  }
  if (h - rows.length >= 3) {
    add();
    add("─".repeat(w - 4), line);
    add("DRAFT   /   " + filled.length + " set", violet);
    if (missing.length) add("Needs " + missing.map(label).join(", "), gold);
    else if (!filled.length) add("Using defaults", muted);
    else
      for (const [k, v] of filled) {
        add(
          nameOf(k) + "   " + (k.endsWith("!") ? "on" : v),
          k === field ? mint : muted,
        );
      }
  }
  return rows.slice(0, h);
}

export function formRows(s: Session, w: number, h: number, t: number) {
  const show = w >= 86 && h >= 12;
  const left = show ? Math.floor(w * 0.616) : w;
  const rows: Row[] = [];
  const names = Math.min(29, Math.floor(left * 0.44));
  const values = left - names - 8;
  for (const i of windowed(s.count, s.index, h)) {
    const f = s.fields[i];
    const on = s.index === i,
      back = on ? focusBg : ink;
    if (f === "review") {
      rows.push(item(i, s.index, left, "Review command →"));
      continue;
    }
    if (on && s.editing) {
      const contents = slot(s.buffer, s.cursor, left - 6);
      const used = size(contents.map((a) => a[0]).join(""));
      rows.push([
        ["  › ", mint, focusBg],
        ...contents.map(([v, c, b]): Row[number] => [v, c, b || focusBg]),
        [pad(left - used - 4), ice, focusBg],
      ]);
      continue;
    }
    const name = f === "extra" && !s.flow.command ? "Arguments" : nameOf(f);
    const value = s.values[f];
    const toggle = f.endsWith("!");
    const selected = toggle ? (value ? "● on" : "○ default") : value || "·";
    const missing = isRequired(f) && !value;
    const suffix = isRequired(f) ? " *" : "";
    const color = on ? mint : missing ? gold : ice;
    rows.push([
      [on ? "  ▸ " : "    ", mint, back],
      [cell(fit(name, names - size(suffix)) + suffix, names), color, back],
      ["  ", muted, back],
      [cell(selected, values), value ? (toggle ? mint : gold) : muted, back],
      [on ? " ↵" : "  ", mint, back],
    ]);
  }
  if (!show) return rows;
  const sidebar = guidance(s, w - left - 3, h, t);
  return twoPanels(rows, sidebar, left);
}

export const modelTabs = ["All", "On disk", "Hub", "★ Favorites"];
export function modelRows(s: Session, w: number, h: number, t: number) {
  const show = w >= 86 && h >= 11;
  const left = show ? Math.floor(w * 0.61) : w;
  const rows: Row[] = [];
  const matches = s.choices;
  for (const i of windowed(matches.length, s.index, h)) {
    const m = matches[i];
    const tag = s.stars.has(m.value)
      ? "★ "
      : m.detail.startsWith("Local")
        ? "● "
        : "◇ ";
    const detail =
      left >= 79
        ? m.detail
        : left >= 52
          ? m.detail.includes("GGUF")
            ? "GGUF"
            : m.detail.split("  ·")[0]
          : "";
    rows.push(
      item(i, s.index, left, m.name, detail, Math.max(24, left - 20), tag),
    );
  }
  const selected = matches[s.index];
  if (!selected) {
    rows.push([
      [
        s.modelTab === 3 && !s.filter
          ? "  Star a model with Space in the All tab."
          : "  No matches. Try a different filter.",
        gold,
      ],
    ]);
    return rows;
  }
  if (!show) return rows;
  const width = w - left - 3;
  const { rows: side, add, note } = card(width);
  const local = selected.detail.startsWith("Local");
  if (h >= 14)
    side.push(
      ...orbit(width, Math.min(7, h - 9), t, s.catalog.indexOf(selected)),
    );
  add();
  add(
    (local ? "ON DISK" : "HUGGING FACE") +
      (s.stars.has(selected.value) ? "   ★" : ""),
    violet,
  );
  note(selected.name, mint);
  add();
  note(selected.detail, ice, 2);
  note(
    local
      ? "Use the local path."
      : "Select an ID now. Unsloth may download weights when you run it.",
    muted,
    4,
  );
  return twoPanels(rows, side.slice(0, h), left);
}

// Render syntactic groups from the same POSIX quoting used for Copy and Print.
// Coloring is independent of word wrapping, including long paths with spaces.
export function commandRows(args: string[], w: number) {
  const result: Row[] = [];
  const text = shell(args);
  const lines = wrap(text, w - 6);
  const tokens = ["unsloth", ...args].map((arg, i) => ({
    word: i === 0 ? "unsloth" : " " + shell([arg]).slice(8),
    color:
      i === 0 ? mint : arg.startsWith("--") ? violet : i === 1 ? ice : gold,
  }));
  let cur = 0,
    offset = 0;
  for (const [i, l] of lines.entries()) {
    const row: Row = [[i === 0 ? "  › " : "    ", mint, panelBg]];
    let start = 0;
    while (start < l.length && cur < tokens.length) {
      const token = tokens[cur];
      const count = Math.min(token.word.length - offset, l.length - start);
      row.push([l.slice(start, start + count), token.color, panelBg]);
      start += count;
      offset += count;
      if (offset >= token.word.length) {
        cur++;
        offset = 0;
      }
    }
    row.push([pad(w - 4 - size(l)), ice, panelBg]);
    result.push(row);
  }
  return result;
}
