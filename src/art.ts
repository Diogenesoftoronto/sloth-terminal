export const ink = "#0b101b",
  mint = "#79f6c1",
  ice = "#e5f1ff",
  muted = "#92a6c2",
  gold = "#ffca80",
  violet = "#baa6ff",
  line = "#334762";
export type Span = [string, string?, string?];
export type Row = Span[];
export const frameMs = 80;
const { sin, cos, round, floor, abs, min, max, sqrt, PI } = Math;
const tau = 2 * PI;
function noise(i: number) {
  const a = sin(i * 129.793 + 17.1) * 43758.5453;
  return a - floor(a);
}
const type = [
  ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  ["10001", "11001", "11001", "10101", "10011", "10011", "10001"],
  ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
];
// A terminal cell holds a pair of independently shaded pixels. Text and
// punctuation sit on a separate layer so the night sky remains legible.
class Canvas {
  pixels: string[][];
  marks = new Map<number, [string, string]>();
  constructor(
    readonly w: number,
    readonly h: number,
  ) {
    this.pixels = Array.from({ length: h }, () => Array<string>(w).fill(ink));
  }
  dot(x: number, y: number, c: string) {
    x = round(x);
    y = round(y);
    if (x < 0 || x >= this.w || y < 0 || y >= this.h) return;
    this.pixels[y][x] = c;
    this.marks.delete((y >> 1) * this.w + x);
  }
  write(x: number, y: number, text: string, c: string) {
    x = round(x);
    y = round(y);
    if (y < 0 || y >= this.h / 2) return;
    for (const a of text) {
      if (x >= 0 && x < this.w) this.marks.set(y * this.w + x, [a, c]);
      x++;
    }
  }
  ellipse(x: number, y: number, rx: number, ry: number, color: string) {
    for (let j = Math.ceil(y - ry); j <= y + ry; j++) {
      const dx = rx * sqrt(max(0, 1 - ((j - y) / ry) ** 2));
      for (let i = Math.ceil(x - dx); i <= x + dx; i++) this.dot(i, j, color);
    }
  }
  stroke(x: number, y: number, u: number, v: number, c: string, r = 0) {
    const n = max(1, Math.ceil(max(abs(u - x), abs(v - y))));
    for (let i = 0; i <= n; i++) {
      const a = x + ((u - x) * i) / n,
        b = y + ((v - y) * i) / n;
      if (r) this.ellipse(a, b, r, r, c);
      else this.dot(a, b, c);
    }
  }
  rows(): Row[] {
    const out: Row[] = [];
    for (let j = 0; j < this.h; j += 2) {
      const row: Row = [];
      for (let i = 0; i < this.w; i++) {
        const top = this.pixels[j][i],
          bottom = this.pixels[j + 1][i];
        const mark = this.marks.get((j >> 1) * this.w + i);
        const [ch, fg] = mark ?? (top === bottom ? ["█", top] : ["▀", top]);
        const bg = mark ? top : top === bottom ? ink : bottom;
        const last = row.at(-1);
        if (last && last[1] === fg && last[2] === bg) last[0] += ch;
        else row.push([ch, fg, bg]);
      }
      out.push(row);
    }
    return out;
  }
}
const aurora = [
  "#131d37",
  "#162647",
  "#193055",
  "#183c5b",
  "#144f65",
  "#176371",
  "#1b807e",
  "#32a38f",
  "#55c8a6",
];
const dusk = [
  "#151d39",
  "#222751",
  "#383569",
  "#5d4678",
  "#985885",
  "#db7585",
  "#ffa789",
];
function valley(c: Canvas, t: number) {
  const { w, h } = c,
    water = round(h * 0.8),
    deep = h >= 40;
  const mx = round(w * 0.49),
    my = round(h * (h < 26 ? 0.69 : 0.64)),
    radius = max(2, round(h * 0.085));
  for (let x = 0; x < w; x++) {
    const wave = sin(x * 0.08 + t * 0.035) + sin(x * 0.135 - t * 0.025) * 0.46;
    const crest = h * (0.16 + 0.085 * wave);
    const beam =
      0.6 + 0.25 * cos(x * 0.35 + t * 0.07) + 0.14 * sin(x * 0.7 - t * 0.08);
    for (let y = 0; y < water; y++) {
      const height = y / water;
      let color =
        y < h * 0.24 ? ink : dusk[min(6, max(0, floor((height - 0.26) * 10)))];
      const shine =
        (1 - abs(y - crest) / (h * (y > crest ? 0.13 : 0.28))) * beam;
      if (shine > 0.07) color = aurora[min(8, floor(shine * 9))];
      if (y < water && Math.hypot(mx - x, my - y) < radius * 1.8)
        color = "#f79783";
      c.pixels[y][x] = color;
    }
  }
  c.ellipse(mx, my, radius, radius, "#ffeaaa");
  for (let i = 0; i < (w * h) / 28; i++) {
    const n = sin(t * 0.17 + 17 * i);
    const x = floor(noise(i) * w),
      y = floor(noise(i + 84) * h * 0.28);
    c.write(
      x,
      y,
      n > 0.965 ? "✦" : n > 0.79 ? "+" : "·",
      n > 0.965 ? gold : n > 0.66 ? ice : "#63769c",
    );
  }
  for (let k = 0; k < 2; k++) {
    const p = (t + 83 * k) % 158;
    for (let j = 9; j >= 0; j--) {
      const d = p * 1.55 - j;
      if (d > 0 && d < w * 0.72)
        c.dot(
          w * (k ? 0.67 : 0.93) - d,
          d * 0.31,
          j === 0
            ? "#fcffed"
            : j < 3
              ? "#91e2f5"
              : j < 6
                ? "#647bc1"
                : "#454d87",
        );
    }
  }
  // Ridges move at separate rates; a central gap keeps the setting sun visible.
  for (let layer = 0; layer < 3; layer++) {
    const color = ["#4c4272", "#282e58", "#112940"][layer];
    for (let x = 0; x < w; x++) {
      const z = x * 0.126 + t * (0.003 + layer * 0.005) + layer * 9;
      const ridge =
        0.42 * sin(z) +
        0.35 * sin(2.2 * z + 0.22) +
        0.18 * cos(z * 5) +
        0.05 * sin(z * 9);
      const y = round(
        h *
          (0.635 +
            0.063 * layer +
            0.09 * ridge +
            0.08 * cos((x / w - 0.49) * tau)),
      );
      for (let j = y; j < water; j++) c.dot(x, j, color);
      if (layer === 0 && y < h * 0.55) c.dot(x, y, "#9671a2");
    }
  }
  // Dark silhouettes frame a reflective band of water.
  function fir(x: number, y: number, n: number, color: string) {
    for (let j = 0; j < n; j++) {
      const r = floor((j + 1) * 0.34 * (j % 3 === 2 ? 0.65 : 1));
      for (let i = -r; i <= r; i++) c.dot(x + i, y - n + j, color);
    }
  }
  for (let i = 0; i < w; i += 2) {
    const edge = abs(i / w - 0.5) * 2;
    if (edge > 0.33)
      fir(
        i,
        water,
        round((0.35 + noise(i + 48)) * (1 + h * 0.108 * edge ** 2)),
        "#102634",
      );
  }
  const lake = ["#112239", "#152d47", "#203b53", "#284961", "#365772"];
  for (let y = water; y < h; y++) {
    const v = (y - water) / (h - water);
    for (let x = 0; x < w; x++) {
      const ripple =
        sin(x * 0.52 + t * 0.19 + y * 6.7) + sin(x * 0.13 - t * 0.08 + y * 5.7);
      const src =
        c.pixels[max(0, water - 1 - (y - water))][
          min(w - 1, max(0, round(x + 2 * ripple)))
        ];
      let col =
        lake[
          min(
            4,
            max(
              0,
              round(1.5 + 0.6 * ripple - v + (src === "#112940" ? -1 : 0)),
            ),
          )
        ];
      if (
        abs(x - mx + ripple * 1.65) < (1.25 - v * 0.7) * radius &&
        sin(y * 3.8 + t * 0.15 + x * 0.4) > -0.5
      )
        col = v > 0.68 ? "#986286" : v > 0.3 ? "#ec8a87" : "#ffd39a";
      else if (ripple > 1.65) col = "#43707f";
      c.dot(x, y, col);
    }
  }
  for (const dir of [-1, 1]) {
    const edge = dir === 1 ? w - 1 : 0;
    for (let i = 0; i < w * 0.32; i++) {
      const x = edge - i * dir;
      const y = round(
        h - 1 - h * 0.13 * (1 - i / (w * 0.32)) + 0.55 * sin(i * 0.6),
      );
      for (let j = y; j < h; j++) c.dot(x, j, "#0a1d29");
      if (i % 3 === 0)
        fir(
          x,
          y,
          round((0.4 + noise(i * dir + 10)) * (1 - i / (w * 0.32)) * h * 0.22),
          "#0a1d29",
        );
    }
  }
  if (deep) {
    const x = round(0.237 * w),
      y = water - 1;
    c.ellipse(x, y, 7, 1, "#0c1b2d");
    for (let i = -4; i <= 4; i++) {
      for (let j = y - 3; j <= y; j++) c.dot(x + i, j, "#683d4a");
      c.dot(x + i, y - 6 + round(abs(i) * 0.67), "#f3a36f");
    }
    c.ellipse(x, y - 4, 2, 1, "#683d4a");
    for (const k of [-2, 1]) {
      c.dot(x + k, y - 2, gold);
      c.dot(x + k, y - 1, "#ff944d");
    }
    for (let j = 0; j < 6; j++)
      c.dot(
        x + 2 + sin(t * 0.09 + j * 0.67) + j * 0.49,
        y - 5 - j,
        j < 3 ? "#a17a95" : "#755c88",
      );
  }
  for (let i = 0; i < (deep ? 23 : 9); i++) {
    const x = noise(i * 9 + 5) * w + sin(t * 0.055 + i) * 2,
      y = h * (0.77 + 0.16 * noise(i * 7)) + cos(t * 0.078 + i) * 1.6;
    const g = sin(t * 0.12 + 2 * i);
    if (g > 0) c.dot(x, y, g > 0.87 ? "#ffed9c" : "#6aa478");
  }
}

const outline = "#2b1c31",
  fur = "#bf6745",
  rim = "#fbaf62",
  shade = "#713f42",
  mask = "#583340",
  cream = "#ffe2a0";
function sloth(c: Canvas, t: number, cx: number, scale: number) {
  const s = scale,
    phase = (t * tau) / 68,
    lean = sin(phase),
    sway = lean * 1.35 * s;
  const sleep = t % 264 > 216,
    blink = sleep || t % 62 > 59 || t % 151 > 148;
  const branch = round(2 * s),
    mx = round(cx + sway),
    my = round(
      branch + (9.7 + 0.35 * cos(phase * 2) + 0.48 * sin(t * 0.094)) * s,
    );
  const px = (a: number) => mx + a * s,
    py = (b: number) => my + b * s;
  const oval = (x: number, y: number, w: number, h: number, color: string) =>
    c.ellipse(px(x), py(y), w * s, h * s, color);
  // The branch anchors the hands. Only the shoulders follow the arc of the swing.
  for (let i = -13 * s; cx + i < c.w; i++) {
    const x = cx + i,
      y = branch + sin((i * 0.23) / s) * s * 0.55;
    c.stroke(x, y, x, y + 1.6 * s, shade);
    c.dot(x, y, i % 4 === 0 ? rim : "#d48549");
    if (noise(i) > 0.7) c.dot(x, y + s, "#955039");
  }
  for (const [i, a] of [
    [-11, -1],
    [-9, 1],
    [9, -1],
    [12, 1],
  ]) {
    const x = cx + i * s,
      y = branch + sin(i * 0.23) * s * 0.55;
    const tip = y + (a * 2 + 0.45 * sin(phase * 1.5 + i)) * s;
    c.stroke(x, y, x + a * s * 2, tip, "#408768");
    c.ellipse(x + a * s * 2, tip, 2 * s, 0.9 * s, "#219076");
    c.dot(x + a * s * 2, tip - 0.45 * s, mint);
  }
  oval(0, -3, 8, 6, outline);
  oval(0, -3, 7.35, 5.4, shade);
  for (const side of [-1, 1]) {
    const hand = cx + side * 6 * s,
      elbow = px(side * 9) - sway * 0.45;
    for (const [r, color] of [
      [2.42, outline],
      [1.8, fur],
      [1.1, rim],
    ] as const) {
      c.stroke(hand, branch + 2 * s, elbow, py(-2.5), color, r * s);
      c.stroke(elbow, py(-2.5), px(side * 7), py(1), color, r * s);
    }
    for (let j = -1; j <= 1; j++) {
      const x = hand + j * 1.38 * s;
      c.stroke(x, branch - 1.1 * s, x, branch + 1.5 * s, outline, 0.84 * s);
      c.stroke(
        x,
        branch - 0.85 * s,
        x - side * 0.36 * s,
        branch + 1.08 * s,
        cream,
        0.5 * s,
      );
    }
  }
  // Copper fur, a cream heart-shaped face and the sloth's dark eye bands.
  oval(0, 0, 9.8, 7.55, outline);
  oval(0, -0.15, 9.15, 6.9, fur);
  oval(0, -0.7, 8.85, 6.23, rim);
  oval(0, 0.1, 8.55, 5.83, "#e48b50");
  for (const i of [-1, 0, 1])
    c.stroke(
      px(-0.7 + i * 1.5),
      py(-6),
      px(i * 1.5 + 0.7),
      py(-7.1 + (i === 0 ? -0.4 : 0)),
      rim,
      0.62 * s,
    );
  oval(0, 1, 7.9, 5.15, cream);
  const gaze = sleep
    ? 0
    : sin(0.048 * t) > 0.45
      ? 0.56
      : sin(0.048 * t) < -0.4
        ? -0.55
        : 0;
  for (const side of [-1, 1]) {
    oval(side * 3, -1, 4.5, 3.8, cream);
    oval(side * 4.1, 0.2, 3.65, 2.65, mask);
    oval(side * 6, 1.5, 1.8, 1.95, mask);
    oval(side * 6.2, 2.7, 0.97, 0.45, "#e69072");
    const eye = side * 3.4 + gaze;
    if (blink) {
      c.stroke(px(eye - 1.3), py(0), px(eye), py(0.65), cream);
      c.stroke(px(eye), py(0.65), px(eye + 1.3), py(0), cream);
    } else {
      oval(eye, 0, 1.88, 1.96, "#2a1c29");
      oval(eye, 0.08, 1.3, 1.5, "#100f21");
      oval(eye - 0.41, -0.6, 0.6, 0.65, "#fff9ec");
      if (s > 1.35) oval(eye + 0.6, 0.65, 0.28, 0.28, "#e69d63");
    }
  }
  oval(0, 2.55, 3.38, 2.45, "#fff1c7");
  oval(0, 1.55, 1.55, 1.03, outline);
  oval(-0.35, 1.16, 0.53, 0.26, "#946463");
  if (t % 264 > 206 && t % 264 < 219) oval(0, 3.68, 0.92, 1.06, mask);
  else {
    for (const side of [-1, 1])
      c.stroke(px(0), py(3.85), px(side * 1.75), py(3.05), mask);
  }
  if (sleep) {
    const z = (t % 44) / 44;
    c.write(px(8 + 2 * z), py(-2 - z * 5) / 2, z < 0.5 ? "z" : "Z", ice);
  } else {
    // A moth flies a figure eight, hovering at the tip of the nose.
    const q = ((t % 216) / 216) * tau,
      fly = px(7.5 + 5.25 * cos(q)),
      fy = py(-2.4 + 3.1 * sin(q * 2) - 3.3 * cos(q));
    const flutter = 0.55 + 0.65 * abs(sin(t * 0.75));
    if (q < 2.4 || q > 3.8) {
      c.ellipse(fly, fy, 1.1 * s, 0.7 * s, "#784277");
      for (const a of [-1, 1])
        c.ellipse(
          fly + a * flutter * s,
          fy - 0.4 * s,
          0.75 * s,
          flutter * s,
          "#ff91b7",
        );
      c.dot(fly, fy, ice);
    }
  }
}
const letters = [
  "#ecffda",
  "#b4ffdb",
  "#82fada",
  "#58e1cf",
  "#58c8d9",
  "#799fea",
  "#b7a4ff",
];
function logo(c: Canvas, t: number, left: number, y: number, s: number) {
  const sweep = (t % 105) * 0.73 - 12;
  for (let pass = 0; pass < 2; pass++)
    for (let g = 0; g < 7; g++)
      for (let j = 0; j < 7; j++)
        for (let i = 0; i < 5; i++) {
          if (type[g][j][i] !== "1") continue;
          const x = (g * 6 + i) * s + left,
            v = j * s + y;
          if (!pass) {
            for (let dy = -1; dy <= s + 1; dy++)
              for (let dx = -1; dx <= s; dx++) c.dot(x + dx, v + dy, ink);
          } else {
            const sheen = abs(g * 6 + i + j * 0.55 - sweep);
            for (let dy = 0; dy < s; dy++)
              for (let dx = 0; dx < s; dx++)
                c.dot(x + dx, v + dy, sheen < 1.65 ? ice : letters[j]);
          }
        }
}
export function sky(
  width: number,
  t: number,
  panorama = false,
  height?: number,
  sparks = 100,
): Row[] {
  const w = Math.max(1, Math.floor(width)),
    rows = height ?? (w >= 62 ? (panorama ? 15 : 11) : 7);
  const c = new Canvas(w, rows * 2);
  valley(c, t);
  const show = w >= 62 && rows >= 10;
  const scale = show ? min(2.7, (rows * 2 - 2) / 20, (w - 42) / 25, w / 70) : 0;
  const cx = w - 1 - round(13 * scale) - max(0, round((w - 99) * 0.075));
  const space = show ? floor(cx - 12 * scale) : w;
  const size =
    rows < 6 ? 0 : min(floor((space - 1) / 41), max(1, floor(rows / 10)));
  if (size >= 1) {
    const left = round((space - 41 * size) * 0.5),
      top = max(1, round(rows * 0.65 - 3.5 * size));
    logo(c, t, left, top, size);
    if (rows >= 14) {
      const text = "L O C A L   A I   W O R K B E N C H";
      const x = round((space - text.length) / 2),
        y = Math.ceil((top + 7 * size + 1) / 2);
      for (let j = x - 1; j <= x + text.length; j++) {
        c.dot(j, y * 2, ink);
        c.dot(j, y * 2 + 1, ink);
      }
      c.write(x, y, text, "#abc8e3");
    }
  } else if (w >= 13) c.write((w - 13) / 2, 2, "U N S L O T H", ice);
  if (show) sloth(c, t, cx, scale);
  if (sparks >= 0 && sparks < 48) {
    for (let i = 0; i < 54; i++) {
      const age = sparks - floor(noise(2 * i) * 10);
      if (age < 0 || age > 34) continue;
      const x =
        w * 0.49 +
        (noise(i + 2) - 0.5) * w * 0.039 * age +
        sin(age * 0.26 + i) * 1.3;
      const y = c.h * (0.78 - noise(i + 6) * age * 0.046 + age * age * 0.00071);
      if (age % 8 === 0) c.write(x, y / 2, "✦", ice);
      else c.dot(x, y, age > 28 ? "#878661" : i % 2 ? gold : mint);
    }
  }
  return c.rows();
}

// The link crosses the same lake as the welcome scene. The radio mast and
// packet trail respond to actual connection state.
export function linkSky(
  width: number,
  t: number,
  rows = 8,
  state: "idle" | "checking" | "ok" | "error" = "idle",
): Row[] {
  const c = new Canvas(width, rows * 2);
  valley(c, t);
  const floorY = round(c.h * 0.8),
    a = round(width * 0.185),
    b = width - a - 1;
  const lamp = state === "ok" ? mint : state === "error" ? "#ff9680" : gold;
  for (const x of [a, b]) {
    c.ellipse(x, floorY, 8, 1.5, "#0b2130");
    c.stroke(x - 6, floorY - 1, x + 6, floorY - 1, "#18344b");
  }
  // Illuminated cabin and chimney.
  for (let i = -5; i <= 5; i++) {
    const roof = floorY - 7 + round(abs(i) * 0.68);
    c.stroke(a + i, roof, a + i, floorY - 1, i % 2 ? "#71414e" : "#623a49");
    c.dot(a + i, roof, "#ffac73");
    c.dot(a + i, roof + 1, "#bd665a");
  }
  c.stroke(a - 3, floorY - 5, a - 3, floorY - 8, "#a35b57");
  c.stroke(a, floorY - 3, a, floorY - 1, "#2a263d");
  for (const side of [-1, 1]) {
    c.stroke(a + 3 * side, floorY - 3, a + 3 * side, floorY - 2, gold);
    c.dot(a + 2 * side, floorY - 3, "#ee754b");
    for (let i = 0; i < 3; i++)
      c.dot(
        a + 3 * side + sin(t * 0.17 + i),
        floorY + 2 + i,
        i ? "#98556a" : gold,
      );
  }
  for (let j = 0; j < 4; j++)
    c.dot(a - 3 - j * 0.7 + sin(t * 0.14 + j), floorY - 9 - j, "#896583");
  // An optical relay on the far bank.
  const top = max(2, floorY - 11);
  for (const k of [-1, 1]) {
    c.stroke(b + 4 * k, floorY - 1, b, top + 1, "#94a8cf");
    c.stroke(b + 3 * k, floorY - 1, b - 2 * k, top + 4, "#4d6896");
    c.stroke(b + 4 * k, floorY - 1, b + 6 * k, floorY - 1, "#e5b486");
    for (let i = 0; i < 3; i++) {
      const r = 3 + i * 2;
      if ((floor(t / 6) + i) % 4 !== 0)
        for (let j = -2; j <= 2; j++)
          c.dot(
            b + k * (r - (abs(j) === 2 ? 1 : 0)),
            top + j,
            i === 0 ? lamp : i === 1 ? "#69abbf" : "#5481a2",
          );
    }
  }
  c.ellipse(b, top, 1, 1, lamp);
  c.dot(b, top, sin(t * 0.35) > 0.3 ? ice : lamp);
  const path = (x: number) => {
    const f = (x - a) / (b - a);
    return max(
      1,
      round(
        (floorY - 7) * (1 - f) + top * f - sin(f * PI) * max(3, c.h * 0.25),
      ),
    );
  };
  const left = a + 2,
    right = b - 8;
  for (let x = left; x < right; x += 3)
    c.dot(x, path(x), state === "ok" ? "#6bbcc7" : "#687da4");
  if (state !== "error") {
    const dx = right - left;
    for (let i = 0; i < (state === "checking" ? 3 : 1); i++) {
      const q = (t * (state === "checking" ? 0.041 : 0.019) + i / 3) % 1;
      const x = left + round(dx * (i % 2 ? 1 - q : q));
      for (let j = 3; j >= 0; j--) {
        const xx = x + j * (i % 2 ? 1 : -1);
        if (xx < left || xx >= right) continue;
        c.dot(xx, path(xx), [ice, lamp, "#b4938b", "#697499"][j]);
      }
    }
  }
  return c.rows();
}

// An orbital diagram for the field guide. Depth separates the far arcs from
// the illuminated front half, while a small moon moves along each orbit.
export function orbit(width: number, rows: number, t: number, seed = 0): Row[] {
  const c = new Canvas(width, rows * 2);
  const cx = (width - 1) * 0.5,
    cy = rows - 0.5,
    r = Math.min(rows - 1, width * 0.36),
    phase = t * 0.036 + seed * 1.173;
  for (let y = 0; y < c.h; y++)
    for (let x = 0; x < c.w; x++) {
      const d = Math.hypot((x - cx) * 0.62, y - cy);
      c.dot(
        x,
        y,
        d < r * 0.62
          ? "#223e56"
          : d < r * 1.16
            ? "#162f46"
            : d < r * 1.45
              ? "#13273c"
              : "#111f31",
      );
    }
  for (let i = 0; i < width * 0.36; i++) {
    const x = noise(i + 155) * width,
      y = noise(i + 10) * rows;
    if (abs(x - cx) < r * 0.8) continue;
    c.write(
      x,
      y,
      sin(phase * 4 + i) > 0.84 ? "+" : "·",
      sin(phase * 4 + i) > 0.84 ? gold : "#507294",
    );
  }
  for (const side of [-1, 1]) {
    if (side > 0) {
      c.ellipse(cx, cy, r * 0.52, r * 0.52, "#294466");
      c.ellipse(cx - 0.4, cy - 0.45, r * 0.43, r * 0.43, "#886aae");
      c.ellipse(cx - 0.65, cy - 0.95, r * 0.36, r * 0.36, "#ffaf8e");
      c.ellipse(cx - 1, cy - 1.5, r * 0.23, r * 0.23, "#fff2aa");
    }
    for (let k = 0; k < 3; k++) {
      const theta = 0.5 * sin(phase * 0.5) + 0.62 * (k - 1);
      const point = (a: number) => {
        const u = r * 1.54 * cos(a),
          v = r * (0.24 + 0.15 * sin(phase + k)) * sin(a);
        return [
          cx + u * cos(theta) - v * sin(theta),
          cy + 0.72 * (u * sin(theta) + v * cos(theta)),
        ];
      };
      for (let i = 0; i <= 64; i++) {
        const [x, y] = point(((PI * i) / 64) * side);
        c.dot(x, y, side < 0 ? "#2b5670" : [mint, "#71bad6", violet][k]);
      }
      const a = phase * (1.3 + 0.29 * k) + k * 2.13;
      if (Math.sign(sin(a)) === side) {
        const [x, y] = point(a);
        c.ellipse(x, y, 0.92, 0.92, side > 0 ? ice : "#709bbd");
      }
    }
  }
  return c.rows();
}

// A pair of lantern balloons cross the valley. The same wind drives the
// ribbons and the reflections, with the basket trailing the canopy.
export function crossing(
  width: number,
  rows: number,
  t: number,
  side?: number,
): Row[] {
  const c = new Canvas(width, rows * 2);
  const clock = t + (side === 1 ? 85 : 0);
  valley(c, clock);
  const scale = min(1.7, rows / 9, width / 39);
  const balloon = (
    x: number,
    y: number,
    s: number,
    purple: boolean,
    phase: number,
  ) => {
    const accent = purple ? violet : mint;
    const shadow = purple ? "#604684" : "#107e76";
    const sun = purple ? "#ed99b5" : "#5bce98";
    const drift = sin(phase) * 0.65 * s;
    const at = (u: number, v: number) => [x + u * s, y + v * s] as const;
    const oval = (u: number, v: number, r: number, h: number, color: string) =>
      c.ellipse(...at(u, v), s * r, s * h, color);
    const segment = (
      a: number,
      b: number,
      d: number,
      e: number,
      color: string,
    ) => c.stroke(...at(a, b), ...at(d, e), color);
    for (const d of [-1, 1]) segment(d * 2.5, 2, d + drift, 6, "#875e62");
    oval(0, 0, 4.2, 4.5, shadow);
    oval(-0.5, -0.6, 3.6, 3.84, sun);
    oval(-0.5, -0.3, 1.85, 4.56, accent);
    segment(-1, -3, -2, -2, ice);
    for (let u = -3; u <= 3; u++)
      c.dot(...at(u, 1.6 - 0.12 * u * u), u % 2 ? gold : ice);
    c.dot(...at(drift, 4), sin(phase * 7) > 0 ? ice : gold);
    segment(-1 + drift, 5, 1 + drift, 5, "#d78655");
    segment(-1 + drift, 6, 1 + drift, 6, "#714055");
    for (let u = 0; u < 7 * s; u++) {
      const bend = sin(phase * 4 - u * 0.64);
      c.dot(x - 3 * s - u, y + s * 0.7 + bend, u % 3 ? shadow : accent);
    }
    if (y + 6 * s < c.h * 0.8)
      for (let j = round(c.h * 0.84); j < c.h; j++) {
        const ripple = sin(phase * 4 + j * 2);
        c.dot(x + ripple * 1.4, j, ripple > 0.7 ? accent : shadow);
      }
  };
  const phase = clock * 0.048;
  if (side === undefined && width >= 65 && rows >= 9) {
    sloth(c, t, width * 0.81, min((rows * 2 - 1) / 18, width / 83));
  }
  balloon(
    width * ((side === 1 ? 0.61 : 0.29) + 0.14 * sin(phase * 0.39)),
    rows * (0.65 + 0.09 * cos(phase)),
    scale,
    side === 1,
    phase,
  );
  if (width >= 61 && side === undefined)
    balloon(
      width * (0.49 + 0.08 * cos(phase * 0.24)),
      rows * (0.47 + 0.085 * sin(phase * 0.8)),
      scale * 0.57,
      true,
      phase + 5,
    );
  return c.rows();
}
