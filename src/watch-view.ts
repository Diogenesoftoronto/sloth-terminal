import { gold, ice, ink, line, mint, muted, violet, type Row } from "./art";
import { cell, fit, join, panelBg, size, twoPanels, wrap } from "./layout";
import { watchTabs } from "./bookmarks";
import { duration, figure, type Monitor } from "./watch";
import { progressRate, running, type Device } from "./training";

const clamp = (n: number) => Math.min(1, Math.max(0, n));
export function gauge(
  ratio: number,
  width: number,
  color = mint,
  phase?: number,
): Row {
  const used = Math.round(clamp(ratio) * width);
  const star = phase === undefined ? -1 : Math.floor(phase / 2) % (width + 12);
  return [
    ...(star >= 0 && star < used
      ? ([
          ["━".repeat(star), color],
          ["━", ice],
          ["━".repeat(used - star - 1), color],
        ] as Row)
      : ([["━".repeat(used), color]] as Row)),
    ["─".repeat(width - used), line],
  ];
}

// Two columns and four rows of dots per cell. Rasterize the line between
// samples so a sharp spike is still visible when many steps share a column.
export function plot(
  samples: number[],
  width: number,
  height: number,
  color = mint,
  frame?: number,
): Row[] {
  if (height < 1 || width < 4) return [];
  if (samples.length < 2) {
    const prompt = samples.length
      ? "Waiting for a second sample"
      : "Waiting for the first step";
    const row: Row = [[fit("  " + prompt, width), muted]];
    return Array.from({ length: height }, (_, i) =>
      i === Math.floor(height / 2) ? row : [],
    );
  }
  const axis = width >= 32 ? 8 : 0;
  const cols = width - axis,
    maxX = cols * 2 - 1,
    maxY = height * 4 - 1;
  const lo = Math.min(...samples),
    hi = Math.max(...samples);
  const grid = new Uint8Array(cols * height);
  const dots = [1, 2, 4, 64, 8, 16, 32, 128];
  const put = (x: number, y: number) => {
    grid[Math.floor(y / 4) * cols + Math.floor(x / 2)] |=
      dots[(x % 2) * 4 + (y % 4)];
  };
  let lastX = 0,
    lastY = 0;
  samples.forEach((v, i) => {
    const x = Math.round((maxX * i) / (samples.length - 1));
    const y = Math.round(
      maxY * (hi === lo ? 0.5 : clamp((hi - v) / (hi - lo))),
    );
    const n = i ? Math.max(1, x - lastX, Math.abs(y - lastY)) : 1;
    if (i)
      for (let j = 0; j < n; j++)
        put(
          Math.round(lastX + ((x - lastX) * j) / n),
          Math.round(lastY + ((y - lastY) * j) / n),
        );
    put(x, y);
    lastX = x;
    lastY = y;
  });
  const rows: Row[] = [];
  for (let y = 0; y < height; y++) {
    const label =
      y === 0 ? figure(hi) : y === height - 1 && hi !== lo ? figure(lo) : "";
    const row: Row = axis
      ? [
          [cell(label, axis - 1), muted],
          ["┊", line],
        ]
      : [];
    for (let x = 0; x < cols; x++) {
      const dot = grid[y * cols + x];
      const lit = frame !== undefined && x === cols - 1 && frame % 20 < 10;
      const fg = dot ? (lit ? ice : color) : line;
      const glyph = dot
        ? String.fromCodePoint(0x2800 + dot)
        : y === height - 1
          ? "╌"
          : x % 8 === 0 && y % 2 === 0
            ? "·"
            : " ";
      const tail = row.at(-1);
      if (tail && tail[1] === fg && tail[2] === panelBg) tail[0] += glyph;
      else row.push([glyph, fg, panelBg]);
    }
    rows.push(row);
  }
  return rows;
}

const gb = (v?: number) =>
  v === undefined ? "—" : String(Number(v.toFixed(1)));
const pct = (v?: number) => (v === undefined ? "—" : Math.round(v) + "%");
function deviceRows(d: Device, w: number, small = false): Row[] {
  const memory = gb(d.used) + "/" + gb(d.total) + " GB";
  if (small)
    return [
      [
        ["GPU " + d.id + " ", muted],
        [pct(d.utilization), mint],
        ["  VRAM ", muted],
        [memory, ice],
      ],
    ];
  const rows: Row[] = [
    join(
      "GPU " + d.id + "  " + d.name,
      d.temperature === undefined ? "" : Math.round(d.temperature) + "°C",
      w,
    ),
  ];
  const meter = (
    label: string,
    value: string,
    ratio: number | undefined,
    c: string,
  ): Row => {
    const fill = w - size(value) - 9;
    return [
      [cell(label, 7), muted],
      ...(ratio === undefined
        ? ([["·".repeat(Math.max(1, fill)), line]] as Row)
        : gauge(ratio, Math.max(1, fill), c)),
      ["  " + value, c],
    ];
  };
  rows.push(
    meter(
      "Load",
      pct(d.utilization),
      d.utilization === undefined ? undefined : d.utilization / 100,
      mint,
    ),
  );
  rows.push(
    meter(
      "VRAM",
      memory,
      !d.total || d.used === undefined ? undefined : d.used / d.total,
      gold,
    ),
  );
  if (d.power !== undefined)
    rows.push([
      ["Power  ", muted],
      [Math.round(d.power) + " W", ice],
    ]);
  return rows;
}

function devicePanel(m: Monitor, w: number, h: number, compact = false) {
  const rows: Row[] = [];
  const devices = m.hardware?.devices || [];
  if (!devices.length) {
    const reason = m.data.archived
      ? "Archived run · no live device readings"
      : m.hardwareError
        ? "GPU readings unavailable"
        : !m.hardwareRead
          ? "Reading devices…"
          : m.hardware?.backend === "cpu"
            ? "CPU host · no GPU"
            : "No GPU reported";
    rows.push([[reason, muted]]);
    if (!compact && m.hardwareError)
      for (const l of wrap(m.hardwareError, w)) rows.push([[l, muted]]);
  } else {
    for (const gpu of devices) {
      if (rows.length) rows.push([]);
      rows.push(...deviceRows(gpu, w, compact && h < 3));
    }
  }
  if (m.data.peak !== undefined)
    rows.push([
      ["Peak allocated  ", muted],
      [gb(m.data.peak) + " GB", ice],
    ]);
  if (compact && devices.length > 1 && rows.length > h && h >= 4)
    return [
      ...rows.slice(0, h - 1),
      [["3   All " + devices.length + " devices", violet]] as Row,
    ];
  const scroll = compact
    ? 0
    : (m.scroll = Math.min(m.scroll, Math.max(0, rows.length - h)));
  return rows.slice(scroll, scroll + h);
}

function logPanel(m: Monitor, w: number, h: number, full = false) {
  const rows: Row[] = [];
  const labelW = w >= 60 ? 14 : 9;
  for (const entry of m.logs) {
    const fg =
      entry.kind === "warning" ? gold : entry.kind === "step" ? mint : violet;
    const parts = full
      ? wrap(entry.body, w - labelW - 2)
      : [fit(entry.body, w - labelW - 2)];
    parts.forEach((part, i) =>
      rows.push([
        [cell(i ? "" : entry.label, labelW), fg],
        ["│ ", line],
        [part, ice],
      ]),
    );
  }
  if (!rows.length) rows.push([["Waiting for Studio events…", muted]]);
  const scroll = full
    ? (m.scroll = Math.min(m.scroll, Math.max(0, rows.length - h)))
    : 0;
  const end = rows.length - scroll;
  return rows.slice(Math.max(0, end - h), end);
}

function metricsPanel(m: Monitor, w: number, h: number) {
  const d = m.data;
  const all: Row[] = [];
  const each = Math.max(2, Math.min(8, Math.floor(h / 4) - 1));
  for (const [label, values, current, color] of [
    ["Training loss", d.history, d.loss, mint],
    ["Evaluation loss", d.evaluations, d.evaluation, gold],
    ["Learning rate", d.rates, d.lr, violet],
    ["Gradient norm", d.gradients, d.grad, ice],
  ] as const) {
    all.push(join(label, figure(current), w));
    if (values && values.length > 1) all.push(...plot(values, w, each, color));
    else all.push([["No series reported", muted]]);
  }
  m.scroll = Math.min(m.scroll, Math.max(0, all.length - h));
  return all.slice(m.scroll, m.scroll + h);
}

export function watchView(
  m: Monitor,
  w: number,
  h: number,
  frame: number,
  motion: boolean,
) {
  const d = m.data;
  const rows: Row[] = [];
  const active = running(d);
  const status = d.archived
    ? "ARCHIVE"
    : m.paused
      ? "PAUSED"
      : m.retryAt
        ? "OFFLINE"
        : !active && d.job
          ? "FINAL"
          : m.stream
            ? "LIVE"
            : "POLL";
  const pulse =
    motion && active && !m.paused
      ? ["◐", "◓", "◑", "◒"][Math.floor(frame / 3) % 4]
      : "●";
  rows.push(
    join("Training  /  " + (d.job || "Standby"), pulse + " " + status, w),
  );
  if (m.confirming) {
    rows.push([], [["Stop and save a checkpoint?", gold]]);
    for (const l of wrap(
      "Studio will stop " +
        d.job +
        " at its next safe step. This affects the remote worker.",
      w,
    ))
      rows.push([[l, ice]]);
    return {
      rows,
      info: "Esc keeps training.",
      foot: "Y stop and save   Esc cancel",
    };
  }
  if (h >= 10) {
    const short = w < 55;
    rows.push(
      watchTabs.flatMap((tab, i): Row => [
        [
          (short ? "" : " ") +
            (i + 1) +
            " " +
            (short ? ["Run", "Log", "GPU", "Stats"][i] : tab) +
            (short ? "" : " "),
          i === m.tab ? ink : muted,
          i === m.tab ? mint : ink,
        ],
        [" "],
      ]),
    );
    if (h >= 18) rows.push([]);
  }
  const step = d.step,
    total = d.total;
  const ratio =
    step !== undefined && total && total > 0 ? clamp(step / total) : undefined;
  const stepCount =
    step === undefined ? "—" : step + (total ? " / " + total : "");
  const phase = d.phase.replaceAll("_", " ").toUpperCase();
  rows.push(
    join(
      phase,
      "Step " +
        stepCount +
        (ratio === undefined ? "" : "  ·  " + Math.round(ratio * 100) + "%"),
      w,
    ),
  );
  if (ratio !== undefined && (h >= 11 || m.tab === 0))
    rows.push(
      gauge(ratio, w, mint, active && motion && !m.paused ? frame : undefined),
    );
  const left = () => h - rows.length;
  if (m.tab === 1) rows.push(...logPanel(m, w, left(), true));
  else if (m.tab === 2) rows.push(...devicePanel(m, w, left()));
  else if (m.tab === 3) rows.push(...metricsPanel(m, w, left()));
  else {
    if (h >= 15) rows.push([]);
    const eta = active
      ? "ETA " + duration(d.eta)
      : "Time " + duration(d.elapsed);
    const summary: Row = [
      ["Loss ", muted],
      [figure(d.loss), gold],
      ["   " + eta, ice],
    ];
    const rate = progressRate(d);
    if (w >= 52 && rate !== "—") summary.push(["   " + rate, mint]);
    if (w >= 78) summary.push(["   LR ", muted], [figure(d.lr), ice]);
    if (w >= 98) summary.push(["   Epoch ", muted], [figure(d.epoch), violet]);
    rows.push(summary);
    if (d.archived && d.model)
      rows.push(join(d.model, fit(d.dataset || "", Math.floor(w * 0.42)), w));
    const split = w >= 76 && left() >= 6;
    const right = Math.min(43, Math.floor(w * 0.38)),
      chart = split ? w - right - 3 : w;
    const chartH = Math.max(
      1,
      Math.min(13, Math.floor(left() * (split ? 0.58 : 0.43))),
    );
    const graph: Row[] = plot(
      d.history,
      chart,
      chartH,
      mint,
      motion && active && !m.paused ? frame : undefined,
    );
    if (!active && d.job && d.history.length < 2) {
      const label = d.history.length
        ? "●  One loss sample  ·  " + figure(d.history[0])
        : "No loss samples recorded";
      graph[Math.floor(chartH / 2)] = [[fit(label, chart), muted]];
    }
    if (split) {
      const panel = devicePanel(m, right, chartH, true);
      if (chartH - panel.length >= 2)
        panel.push([], join("Elapsed", duration(d.elapsed), right));
      if (chartH - panel.length >= 1)
        panel.push(
          join("Tokens", d.tokens?.toLocaleString("en-US") || "—", right),
        );
      rows.push(...twoPanels(graph, panel, chart));
    } else {
      rows.push(...graph);
      if (left() > 1) rows.push(...devicePanel(m, w, 1, true));
      if (left() > 2 && w < 52)
        rows.push(join("Rate  " + progressRate(d), "LR " + figure(d.lr), w));
    }
    if (left() >= 4) rows.push([]);
    if (left() >= 2)
      rows.push(join("Studio events", m.logs.length + " entries", w));
    if (left() > 0) rows.push(...logPanel(m, w, left()));
  }
  const retry = m.retryAt
    ? "Retry in " +
      Math.max(0, Math.ceil((m.retryAt - Date.now()) / 1000)) +
      "s  ·  "
    : "";
  const info = m.warning
    ? retry + m.warning
    : m.paused
      ? "Display paused. The server keeps training."
      : m.notice ||
        (m.tab === 1
          ? "Live step log and Studio messages   ·   PgUp/PgDn scroll"
          : m.tab
            ? "↑↓ scroll   ·   Tab switches views"
            : d.archived
              ? "Saved run   ·   T opens current training"
              : !d.job
                ? "Waiting for a job. N starts a guided fine-tune."
                : "1–4 views   ·   R refresh   ·   C checkpoints" +
                  (active ? "   ·   X stop and save" : ""));
  const foot =
    !active && d.job && /^(stopped|error|failed)$/.test(d.phase)
      ? "M resume   D duplicate   U runs   C saves   Esc back"
      : !active && d.job && !d.archived
        ? "C checkpoints   D duplicate   U runs   N new   Esc back"
        : d.archived
          ? "U runs   T current   C checkpoints   Esc back"
          : (m.paused ? "Space resume" : "Space pause") +
            "   Tab view   U runs   N new   Esc back";
  return { rows, info, foot };
}
