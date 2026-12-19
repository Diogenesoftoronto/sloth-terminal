import {
  crossing,
  gold,
  ice,
  ink,
  line,
  mint,
  muted,
  violet,
  type Row,
} from "./art";
import {
  cell,
  fit,
  item,
  join,
  panelBg,
  slot,
  twoPanels,
  windowed,
  wrap,
} from "./layout";
import type { Compare, Lane } from "./compare";
const spin = "⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏";
const nameOf = (lane: Lane) =>
  lane.useAdapter === undefined
    ? lane.model.name
    : lane.useAdapter
      ? "LoRA · " + lane.model.name
      : "Base · " + lane.model.name;
const seconds = (ms: number) =>
  ms < 1000 ? Math.round(ms) + "ms" : (ms / 1000).toFixed(2) + "s";
function timing(lane: Lane, width: number) {
  if (lane.state === "waiting") return "Waiting";
  if (lane.state === "failed") return "Failed";
  if (lane.state === "stopped") return "Stopped";
  const rate = lane.stats?.tokensPerSecond;
  const count = lane.stats?.tokens;
  return (
    [
      lane.first !== undefined ? "First " + seconds(lane.first) : "",
      lane.elapsed !== undefined && width >= 48
        ? seconds(lane.elapsed) + (width >= 60 ? " total" : "")
        : "",
      count !== undefined && (width >= 43 || !rate) ? count + " tok" : "",
      rate !== undefined ? rate.toFixed(1) + " tok/s" : "",
    ]
      .filter(Boolean)
      .join(width >= 60 ? "  ·  " : " · ") || "Ready"
  );
}
function reply(c: Compare, i: number, w: number, h: number, t: number): Row[] {
  const l = c.lanes[i];
  const on = c.focus === i,
    color = i ? violet : mint;
  const prefix = (on ? "▸ " : "  ") + (i ? "B" : "A") + "  ";
  const head: Row = [
    [prefix, on ? ink : color, on ? color : panelBg],
    [cell(nameOf(l), w - 5), on ? ink : ice, on ? color : panelBg],
  ];
  if (h <= 1) return [head];
  const rows: Row[] = [head];
  if (h >= 5) rows.push([[fit("  " + l.host, w), color]]);
  const reserve = h >= 4 ? 1 : 0;
  const available = h - rows.length - reserve;
  const full: Row[] = [];
  if (l.state === "ready") {
    if (available > 8 && w >= 30) {
      full.push(...crossing(w, Math.min(12, available - 4), t, i));
    }
    if (available > 5) full.push([]);
    full.push([["  " + (i ? "✧  Model B" : "✦  Model A"), color]]);
    for (const part of wrap(
      l.useAdapter !== undefined
        ? i
          ? "Studio will turn the adapter on."
          : "Studio will turn the adapter off."
        : i
          ? "Receives the same prompt and settings."
          : "Each round starts with a fresh context.",
      w - 5,
    ))
      full.push([["  " + part, muted]]);
  } else if (!l.text && l.state === "waiting") {
    const note =
      i && c.serial && ["waiting", "streaming"].includes(c.lanes[0].state)
        ? "Waiting for A"
        : "Generating…";
    full.push([["  " + spin[t % 10] + "  " + note, color]]);
  } else {
    const distinct = c.highlight && !c.live;
    const other = distinct
      ? new Set(c.lanes[1 - i].text.toLowerCase().match(/[\p{L}\p{N}_]+/gu))
      : undefined;
    for (const lineText of l.text.split("\n")) {
      for (const part of wrap(lineText, Math.max(1, w - 4))) {
        const row: Row = [[" │ ", on ? color : line]];
        if (other) {
          for (const chunk of part.split(/([\p{L}\p{N}_]+)/gu)) {
            if (!chunk) continue;
            const unique =
              /^[\p{L}\p{N}_]/u.test(chunk) && !other.has(chunk.toLowerCase());
            row.push([chunk, unique ? color : muted, unique ? panelBg : ink]);
          }
        } else row.push([part, ice]);
        full.push(row);
      }
    }
    if (l.state === "streaming")
      full.at(-1)?.push([["▊", "▉", "▌", "▍"][Math.floor(t / 2) % 4], color]);
  }
  if (l.error)
    for (const part of wrap(l.error, w - 4)) full.push([["  " + part, gold]]);
  if (l.stats?.model && l.stats.model !== l.model.value)
    for (const part of wrap("Server ID · " + l.stats.model, w - 4))
      full.push([["  " + part, gold]]);
  l.scroll = Math.min(l.scroll, Math.max(0, full.length - available));
  const end = full.length - l.scroll;
  rows.push(...full.slice(Math.max(0, end - available), end));
  while (rows.length < h - reserve) rows.push([]);
  if (reserve)
    rows.push([
      [cell("  " + timing(l, w), w), l.error ? gold : muted, panelBg],
    ]);
  return rows;
}

export function compareView(c: Compare, w: number, h: number, t: number) {
  const rows: Row[] = [];
  const left = () => h - rows.length;
  let info = "",
    foot = "";
  const add = (s = "", color = ice) => rows.push([[s, color]]);
  if (c.tuning) {
    rows.push(join("Shared generation settings", "A + B", w));
    rows.push(...c.tuning.render(w, left(), true));
    info = "← → adjust   ·   Del default   ·   ^R reset";
    foot = "Tab move   ^S apply   Esc cancel";
  } else if (
    c.stage === "models" ||
    c.stage === "servers" ||
    c.stage === "secret"
  ) {
    const servers = c.stage === "servers",
      secret = c.stage === "secret";
    rows.push(
      join(
        "Playground",
        servers ? "B  /  Server" : secret ? "B  /  Sign in" : "B  /  Model",
        w,
      ),
    );
    rows.push([
      [" A ", ink, mint],
      [
        cell("  " + c.base.name + "   ·   " + c.left.server.name, w - 3),
        ice,
        panelBg,
      ],
    ]);
    if (left() >= 10) add();
    if (secret) {
      add("  Key for " + c.current.name, violet);
      add("  " + c.current.url, muted);
      rows.push([
        ["  › ", mint],
        ...slot(c.secret.value, c.secret.cursor, w - 5, true),
      ]);
      info = "This key stays in memory for this comparison.";
      foot = "↵ connect   Esc back";
    } else {
      const choices = servers
        ? c.profiles.map((p) => ({ name: p.name, detail: p.url, value: p.url }))
        : c.models;
      if (c.searching)
        rows.push([
          ["/  ", violet],
          ...slot(c.query.value, c.query.cursor, w - 4),
        ]);
      else
        rows.push(
          join(
            servers
              ? "Choose a second server"
              : "Compare with  /  " + c.right.server.name,
            choices.length ? c.row + 1 + " / " + choices.length : "",
            w,
          ),
        );
      const extra = left() >= 7 ? 3 : 1;
      for (const i of windowed(choices.length, c.row, left() - extra)) {
        const m = choices[i];
        rows.push(
          item(
            i,
            c.row,
            w,
            m.name,
            w >= 56 ? m.detail : "",
            Math.floor(w * 0.44),
          ),
        );
      }
      const selected = choices[c.row];
      if (!selected) {
        if (c.query.value) add("  No matches. Esc clears your search.", gold);
        else
          for (const p of wrap(
            "No other model here. E selects a second server. A compares a loaded LoRA adapter with its base.",
            w - 3,
          ).slice(0, left()))
            add("  " + p, muted);
      } else if (extra >= 3) {
        add();
        add("  " + selected.value, violet);
        add(
          "  " +
            (servers && c.current.auth === "environment"
              ? "Enter sends UNSLOTH_API_KEY to this address."
              : servers
                ? "Enter reads this server’s model list."
                : selected.detail),
          muted,
        );
      } else add(selected.value, muted);
      info = servers
        ? c.current?.auth === "environment"
          ? "Enter sends UNSLOTH_API_KEY to this address."
          : "Each server uses its own sign-in. A compares a loaded adapter to its base."
        : "A compares a loaded Studio LoRA with its base.";
      foot = c.searching
        ? "↵ finish search   Esc clear"
        : servers
          ? "↵ connect   A adapter   Esc back"
          : "↵ select B   E server   A adapter   / filter   Esc back";
    }
  } else if (c.stage === "confirm") {
    add("Send this prompt to both models?", gold);
    if (left() > 8) add();
    for (const [i, l] of c.lanes.entries()) {
      const host = i ? c.right.server : c.left.server;
      add((i ? "  B   " : "  A   ") + nameOf(l), i ? violet : mint);
      add("      " + host.url, ice);
    }
    if (left() > 3) add();
    if (c.lanes.some((l) => l.model.loaded === false))
      add("  Studio may load cached weights or switch the active model.", gold);
    if (left() > 0) add("  " + c.draft.value, muted);
    info = "Both receive your prompt and any system instruction.";
    foot = "Y send both   Esc edit";
  } else {
    const split = w >= 76;
    const label = c.serial ? "Sequential" : "Parallel";
    const title = c.prompt ? fit(c.prompt, Math.max(12, w - 19)) : "Playground";
    rows.push(join(title, "A / B   " + label, w));
    const space = left() - (h >= 11 ? 3 : 2);
    if (split) {
      const a = Math.floor((w - 3) / 2);
      rows.push(
        ...twoPanels(
          reply(c, 0, a, space, t),
          reply(c, 1, w - 3 - a, space, t),
          a,
        ),
      );
    } else {
      const a = Math.floor(space / 2);
      rows.push(...reply(c, 0, w, a, t), ...reply(c, 1, w, space - a, t));
    }
    if (h >= 11)
      rows.push(
        join(
          c.highlight ? "Unique words highlighted" : "Shared prompt",
          [
            c.options.temperature === undefined
              ? ""
              : "Temp " + c.options.temperature,
            c.options.max_tokens ? c.options.max_tokens + " tokens" : "",
            c.options.system ? "System" : "",
          ]
            .filter(Boolean)
            .join("  ·  "),
          w,
        ),
      );
    rows.push([["─".repeat(w), line]]);
    if (c.live)
      add(
        "  " +
          spin[t % 10] +
          "  " +
          (c.serial ? "Running in sequence" : "Streaming both replies"),
        mint,
      );
    else
      rows.push([
        ["  › ", mint],
        ...slot(c.draft.value, c.draft.cursor, w - 5),
      ]);
    info = c.collision
      ? "Both replies identify the same model. Check server routing."
      : c.retryable
        ? "^R retries failed replies   ·   ↑ recall prompt"
        : c.prompt
          ? "↑ recall   PgUp/Dn scroll   ^Y copy focused   ^T highlight unique words"
          : "^S cycles prompt ideas. Each round uses a fresh context.";
    foot = c.live
      ? "Esc stop   Tab focus   PgUp/Dn scroll"
      : "↵ send   Tab focus   ^O settings   F2 change B   Esc back";
  }
  return { rows: rows.slice(0, h), info: c.message || info, foot };
}
