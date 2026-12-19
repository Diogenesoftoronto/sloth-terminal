import { ink, ice, mint, muted, type Row } from "./art";
export const size = Bun.stringWidth;
export const pad = (n: number) => " ".repeat(Math.max(0, n));
export const fit = (s: string, w: number) => {
  if (size(s) <= w) return s;
  let r = "";
  for (const c of s) {
    if (size(r + c) >= w) break;
    r += c;
  }
  return r + "…";
};
export const join = (a: string, b: string, w: number): Row => {
  const left = fit(a, Math.max(1, w - size(b) - 1));
  return [
    [left, mint],
    [pad(w - size(left) - size(b)) + b, muted],
  ];
};
export function wrap(s: string, w: number) {
  const out: string[] = [];
  let current = "",
    len = 0;
  for (const c of s) {
    if (len + size(c) > w) {
      const word = current.lastIndexOf(" ") + 1;
      const cut =
        word > 0 && size(current.slice(word)) + size(c) <= w
          ? word
          : current.length;
      out.push(current.slice(0, cut));
      current = current.slice(cut);
      len = size(current);
    }
    current += c;
    len += size(c);
  }
  out.push(current);
  return out;
}
export function finish(rows: Row[], width: number, w: number, H: number) {
  return rows.slice(0, H).map((r) => {
    let remaining = w;
    const out: Row = [[pad((width - w) >> 1)]];
    for (const [v, c, b] of r) {
      if (!remaining) break;
      const part = fit(v, remaining);
      remaining -= size(part);
      out.push([part, c, b]);
    }
    return out;
  });
}
export const panelBg = "#111f31",
  focusBg = "#193936";
export function cell(s: string, w: number) {
  const body = fit(s, w);
  return body + pad(w - size(body));
}
export function slot(
  value: string,
  cursor: number,
  w: number,
  mask = false,
): Row {
  const a = Array.from(value);
  if (mask) a.fill("•");
  const before = a.slice(Math.max(0, cursor - w), cursor);
  let used = size(before.join(""));
  while (used > w - 2) used -= size(before.shift()!);
  return [
    [before.join(""), ice],
    [a[cursor] || " ", ink, mint],
    [
      fit(
        a.slice(cursor + 1, cursor + 1 + w).join(""),
        w - used - size(a[cursor] || " "),
      ),
      ice,
    ],
  ];
}
export function windowed(count: number, index: number, height: number) {
  const start = Math.max(
    0,
    Math.min(index - Math.floor(height / 2), count - height),
  );
  return Array.from(
    { length: Math.max(0, Math.min(count, height)) },
    (_, i) => i + start,
  );
}
export function item(
  i: number,
  index: number,
  w: number,
  name: string,
  detail: string = "",
  nameWidth = Math.floor(w * 0.56),
  prefix = "",
): Row {
  const on = i === index;
  const bg = on ? focusBg : ink;
  const body = w - 8 - size(prefix);
  const split = detail ? Math.min(body - 3, nameWidth) : body;
  return [
    [on ? "  ▸ " : "    ", mint, bg],
    [prefix, on ? mint : muted, bg],
    [cell(name, split), on ? mint : ice, bg],
    [detail ? cell("  " + detail, body - split) : "", on ? ice : muted, bg],
    [on ? "  ↵ " : "    ", mint, bg],
  ];
}
// Present whole shortcuts, without leaving a clipped key at the right edge.
export function shortcuts(text: string, w: number): Row {
  const parts = text
    .trim()
    .split(/\s{2,}/u)
    .map((part) => part.split(/ (.+)/u));
  const total = parts.reduce(
    (n, [key, action]) => n + size(key) + size(action || "") + 5,
    -2,
  );
  const roomy = total <= w;
  const spans: Row = [];
  let left = w;
  for (const [key, action] of parts) {
    const label = roomy ? " " + key + " " : key;
    const n =
      size(label) + (action ? size(action) + 1 : 0) + (spans.length ? 2 : 0);
    if (n > left) {
      if (!spans.length) return [[fit(text, w), mint]];
      break;
    }
    if (spans.length) spans.push(["  "]);
    spans.push([
      label,
      key === "↵" ? mint : "#c7baff",
      roomy ? "#1e2b44" : ink,
    ]);
    if (action) spans.push([" " + action, ice]);
    left -= n;
  }
  return spans;
}
export function twoPanels(a: Row[], b: Row[], left: number, space = 3) {
  return Array.from({ length: Math.max(a.length, b.length) }, (_, i) => {
    const row = a[i] || [];
    const fill = pad(left + space - size(row.map((a) => a[0]).join("")));
    return [...row, [fill] as Row[number], ...(b[i] || [])];
  });
}
