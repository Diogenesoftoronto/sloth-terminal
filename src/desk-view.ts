import { compareView } from "./compare-view";
import { wizardView } from "./wizard-view";
import { watchView } from "./watch-view";
import type { Run } from "./training";
import {
  ink,
  ice,
  mint,
  muted,
  gold,
  violet,
  line,
  linkSky,
  crossing,
  type Row,
} from "./art";
import { authNames, starters, type Desk } from "./desk";
import {
  cell,
  fit,
  join,
  size,
  slot,
  finish,
  item,
  wrap,
  windowed,
  panelBg,
  focusBg,
  shortcuts,
} from "./layout";
import type { Message } from "./remote";

const spin = "⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏";
export function sparkline(values: number[], width: number) {
  if (!values.length) return "";
  const chars = "▁▂▃▄▅▆▇█";
  const points = values.slice(-width);
  const min = Math.min(...points),
    max = Math.max(...points);
  return points
    .map(
      (v) => chars[max === min ? 3 : Math.round((7 * (v - min)) / (max - min))],
    )
    .join("");
}
function conversation(d: Desk, w: number, h: number, t: number) {
  const lines: Row[] = [];
  const history: Message[] = [...d.thread.messages];
  if (d.busy)
    history.push(
      { role: "user", content: d.thread.draft.value },
      { role: "assistant", content: d.partial || spin[t % 10] + "  Thinking…" },
    );
  if (!history.length) {
    const cached = d.model?.loaded === false;
    if (h > 9) lines.push([], [], []);
    lines.push([
      [
        "  " +
          (cached ? "○  Cached on this server" : "✦  Start a conversation"),
        cached ? gold : mint,
      ],
    ]);
    const note = cached
      ? "Sending a message may switch the active model on this server."
      : "Your conversation stays in memory until you quit or clear it.";
    for (const l of wrap(note, w - 4)) lines.push([["  " + l, muted]]);
    if (h >= 9) {
      const prompt = starters.includes(d.thread.draft.value)
        ? d.thread.draft.value
        : starters[0];
      lines.push([], [["  Tab  ·  Try a prompt", violet]]);
      for (const part of wrap(prompt, w - 4)) lines.push([["  " + part, ice]]);
    }
  } else {
    for (
      let i = history.length - 1;
      i >= 0 && lines.length < h + d.scroll + 2;
      i--
    ) {
      const turn = history[i],
        user = turn.role === "user";
      const color = user ? violet : mint;
      const block: Row[] = [
        [["  " + (user ? "You" : fit(d.model!.name, w - 5)), color]],
      ];
      for (const l of turn.content.split("\n")) {
        for (const part of wrap(l, w - 5))
          block.push([
            ["  │ ", color],
            [part, ice],
          ]);
      }
      block.push([]);
      // Bound the visible history even if a reply contains thousands of lines.
      const remaining = h + d.scroll + 2 - lines.length;
      const start = Math.max(0, block.length - remaining);
      for (let end = block.length; end > start; end -= 512)
        lines.unshift(...block.slice(Math.max(start, end - 512), end));
    }
  }
  if (d.scroll > Math.max(0, lines.length - h))
    d.scroll = Math.max(0, lines.length - h);
  const end = lines.length - d.scroll;
  return lines.slice(Math.max(0, end - h), end);
}
export function deskView(
  d: Desk,
  width: number,
  w: number,
  H: number,
  frame: number,
): Row[] {
  const t = d.prefs.motion ? frame : 12;
  const rows: Row[] = [];
  const add = (s = "", color = ice) => rows.push([[s, color]]);
  const bar = () => add("─".repeat(w), line);
  const title = (s: string, b = "") => rows.push(join(s, b, w));
  const wide = w >= 66,
    tall = H >= 24;
  const p = d.current;
  const state = p && d.checked.get(p.url);
  const latency = state ? "● " + state.ms + " ms" : "";
  const url = p?.url || "";
  const nav =
    d.prefs.mode === "Vim" ? "j/k" : d.prefs.mode === "Emacs" ? "^N/^P" : "↑↓";
  const screen = d.screen;
  const picker = screen === "endpoints";
  const online = [
    "models",
    "chat",
    "directory",
    "checkpoints",
    "training",
    "history",
    "clear",
    "actions",
  ].includes(screen);
  let foot = "",
    info = "",
    infoColor = muted;
  const hasCommands =
    !d.menu &&
    !d.busy &&
    !d.searching &&
    !d.request &&
    !d.compare &&
    !d.wizard &&
    !d.tuning &&
    !d.monitor?.confirming &&
    (picker || (online && screen !== "chat" && screen !== "clear"));
  title(
    "◒  unsloth  /  " + (online ? p?.name || "Studio" : "endpoints"),
    [
      online ? latency : d.prefs.mode,
      hasCommands && (wide ? "? commands" : "?"),
    ]
      .filter(Boolean)
      .join("   "),
  );
  if (online) {
    add("   " + url, muted);
    bar();
  } else if (H >= 21 && (screen === "endpoints" || screen === "edit")) {
    const radio = d.busy
      ? "checking"
      : picker && d.failed.has(url)
        ? "error"
        : picker && state
          ? "ok"
          : "idle";
    rows.push(
      ...linkSky(
        w,
        t,
        Math.min(10, Math.max(6, Math.floor((H - 9) / 2))),
        radio,
      ),
    );
    if (tall) add();
  } else bar();
  if (tall && online) add();
  const room = () => H - rows.length - 3;
  const space = (n = 1) => {
    while (rows.length < H - 3 - n) add();
  };
  const paragraph = (v: string, c = muted) => {
    for (const s of wrap(v, w - 4)) add("  " + s, c);
  };
  const badge = (key: string, value: string, color = ice) => {
    const n = wide ? 16 : 10;
    rows.push([
      ["  " + cell(key, n), muted, panelBg],
      [cell(value, w - 2 - n), color, panelBg],
    ]);
  };
  const searchTitle = (s: string, total: number) => {
    const count = total ? d.row + 1 + " / " + total : "0 results";
    if (d.searching)
      rows.push([
        ["/  ", mint],
        ...slot(d.filter.value, d.filter.cursor, w - 4),
      ]);
    else title(d.filter.value ? "Results  /  " + d.filter.value : s, count);
  };
  if (d.menu) {
    const menu = d.menu,
      matches = menu.matches;
    title(
      "Commands",
      matches.length ? menu.row + 1 + " / " + matches.length : "0 results",
    );
    rows.push([
      ["  / ", mint],
      ...slot(menu.query.value, menu.query.cursor, w - 5),
    ]);
    if (tall) add();
    for (const i of windowed(matches.length, menu.row, room())) {
      const action = matches[i];
      const key =
        action.key === "return"
          ? "↵"
          : action.key === "space"
            ? "Space"
            : action.key.toUpperCase();
      rows.push(
        item(
          i,
          menu.row,
          w,
          action.title,
          wide ? action.detail : "",
          Math.floor(w * 0.32),
          cell(key, 6),
        ),
      );
    }
    if (!matches.length) add("  No matches. ^U clears the filter.", gold);
    info =
      !wide && matches[menu.row]
        ? matches[menu.row].detail
        : "Type to filter   ·   Tab / Shift Tab or ^N / ^P to move";
    foot = "↵ open   ↑↓ select   ^U clear   Esc close";
  } else if (d.compare) {
    const page = compareView(d.compare, w, room(), t);
    rows.push(...page.rows);
    info = page.info;
    foot = page.foot;
    if (d.compare.message || d.compare.collision) infoColor = gold;
  } else if (d.request) {
    const preview = d.request.render(w, room());
    rows.push(...preview.rows);
    info = preview.info;
    foot = preview.foot;
    if (d.request.message) infoColor = gold;
  } else if (d.wizard) {
    const page = wizardView(d.wizard, w, room(), t, p.name, d.busy);
    rows.push(...page.rows);
    foot = page.foot;
    info = page.info;
    if (d.wizard.message) infoColor = gold;
  } else if (d.tuning) {
    title("Chat settings", d.model?.name || "");
    rows.push(...d.tuning.render(w, room()));
    info =
      d.tuning.row === 2
        ? "Type a system prompt. Leave it blank for the default."
        : "← → adjust   ·   Del default   ·   ^R reset all";
    foot = wide
      ? "Tab move   ^S apply   Esc cancel"
      : "Tab move  ^S apply  Esc cancel";
  } else if (picker) {
    title(
      d.destination === "watch"
        ? "Watch training"
        : d.destination === "finetune"
          ? "Fine-tune on Studio"
          : d.destination === "compare"
            ? "Compare models"
            : "Connect to Studio",
      d.profiles.length +
        " " +
        (d.profiles.length === 1 ? "address" : "addresses"),
    );
    if (H >= 18)
      add(
        wide
          ? "Paste a URL   ·   N fine-tune   W watch   P compare   F2 models"
          : "Choose a server or paste a URL.",
        muted,
      );
    if (tall) add();
    const extras = room() >= 10 ? 6 : room() >= 7 ? 4 : room() >= 4 ? 2 : 1;
    for (const i of windowed(d.profiles.length + 1, d.index, room() - extras)) {
      if (i === d.profiles.length) {
        rows.push(
          item(
            i,
            d.index,
            w,
            "Add endpoint",
            wide ? "HTTPS address or SSH tunnel" : "",
            Math.floor(w * 0.31),
            "+ ",
          ),
        );
        continue;
      }
      const row = d.profiles[i],
        checked = d.checked.get(row.url);
      const status = d.failed.has(row.url) ? "! " : checked ? "● " : "○ ";
      const detail = checked
        ? "Last check  ·  " +
          checked.ms +
          " ms  ·  " +
          checked.count +
          (checked.count === 1 ? " model" : " models")
        : row.source === "local"
          ? "Local Studio"
          : row.source === "command"
            ? "This invocation"
            : row.source
              ? "From environment"
              : row.url === d.recent
                ? "Recently used"
                : new URL(row.url).host;
      rows.push(
        item(i, d.index, w, row.name, detail, Math.floor(w * 0.31), status),
      );
    }
    if (!p) {
      if (extras >= 4) {
        add();
        badge("Server", "studio.example.org", mint);
        badge("Tunnel", "localhost:8888");
        badge("Access", "No key, environment or a private session key");
      }
    } else if (extras >= 4) {
      add();
      if (extras > 4) {
        add("  CONNECTION   /   " + p.name, violet);
        add();
      }
      badge("Address", p.url, mint);
      badge(
        "Access",
        authNames[p.auth] +
          (p.auth === "environment"
            ? process.env.UNSLOTH_API_KEY
              ? "  ·  set"
              : "  ·  unset"
            : ""),
        ice,
      );
      badge(
        "Transport",
        p.url.startsWith("https://")
          ? "HTTPS   ·   Encrypted"
          : "HTTP   ·   Loopback or SSH tunnel",
        muted,
      );
    } else if (extras === 2) {
      add(p.url, ice);
      add(authNames[p.auth], muted);
    } else add(p.url, ice);
    const mark = p ? d.marks.get(p.url) : undefined;
    info =
      d.requestedJob && d.destination === "watch"
        ? "Open " +
          d.requestedJob +
          (p?.auth === "environment" ? "  ·  uses UNSLOTH_API_KEY" : "")
        : mark
          ? "W  Reconnect to " +
            mark.job +
            (mark.step !== undefined ? "  ·  step " + mark.step : "") +
            (p.auth === "environment" ? "  ·  uses UNSLOTH_API_KEY" : "")
          : !p
            ? "Enter an address to create a profile. You can test it before chatting."
            : d.failed.get(p.url) ||
              (p?.auth === "environment"
                ? "Enter sends UNSLOTH_API_KEY to this address."
                : d.destination === "watch"
                  ? "Read the job status and follow training on this server."
                  : d.destination === "finetune"
                    ? "Explore models and datasets. You review the run before launch."
                    : "E to set a key. Connecting only reads the model list.");
    foot = !p
      ? "↵ add endpoint   Esc back"
      : wide
        ? nav +
          (d.destination === "watch"
            ? " move   ↵ watch   A add   E edit   "
            : " move   ↵ connect   A add   E edit   ") +
          (p.source ? "" : "D remove   ") +
          "Esc back"
        : d.destination === "watch"
          ? "↵ watch  A add  E edit  Esc back"
          : "↵ connect  A add  E edit  Esc back";
  } else if (screen === "edit") {
    title(
      d.editing < 0 ? "Add endpoint" : "Edit endpoint",
      "0" + (d.field + 1) + " / 04",
    );
    if (tall) add();
    const fieldWidth = wide ? 15 : 10;
    for (const [i, label] of ["Address", "Name", "Access", ""].entries()) {
      const active = i === d.field;
      const bg = active ? focusBg : ink;
      if (i === 3) {
        if (room() > 4) add();
        rows.push(item(3, d.field, w, "Save & connect →"));
        break;
      }
      const prefix = (active ? "  ▸ " : "    ") + cell(label, fieldWidth - 4);
      const value = [d.url, d.nickname][i];
      const row: Row = [[prefix, active ? mint : muted, bg]];
      if (i === 2)
        row.push([
          cell("‹ " + authNames[d.auth] + " ›", w - fieldWidth),
          active ? gold : ice,
          bg,
        ]);
      else if (active) {
        const v = slot(value.value, value.cursor, w - fieldWidth - 1);
        const hint = !value.value
          ? i
            ? "optional"
            : "studio.example.org"
          : "";
        row.push(...v.map(([s, c, b]): Row[number] => [s, c, b || bg]));
        row.push([
          cell(hint, w - fieldWidth - size(v.map((a) => a[0]).join(""))),
          muted,
          bg,
        ]);
      } else
        row.push([
          cell(
            value.value || (i ? "Use the host name" : "Enter a URL"),
            w - fieldWidth,
          ),
          value.value ? ice : muted,
          bg,
        ]);
      rows.push(row);
    }
    const hint = [
      "Paste an HTTPS address or use localhost:8888 for an SSH tunnel. A trailing /v1 is optional.",
      "Give this machine a familiar name. Leave it blank to use its host name.",
      d.auth === "none"
        ? "Public or local server. No key will be sent."
        : d.auth === "environment"
          ? "Read UNSLOTH_API_KEY from this process when connecting."
          : "Enter a masked key when you connect. The key stays in memory.",
      "Save this profile and read the model list. The key itself is never written to disk.",
    ][d.field];
    if (room() >= 4) {
      add();
      paragraph(hint);
    }
    info =
      d.field === 2
        ? "← → change access   ·   " + authNames[d.auth]
        : "^S save without connecting";
    foot = wide
      ? "Tab next   Shift Tab previous   ↵ continue   Esc cancel"
      : "Tab move  ↵ next  Esc cancel";
  } else if (screen === "secret") {
    if (tall) add();
    title("Session key", "PRIVATE");
    add(url, muted);
    add();
    rows.push([
      ["  › ", mint],
      ...slot(d.secret.value, d.secret.cursor, w - 5, true),
    ]);
    if (room() >= 3) {
      add();
      paragraph(
        "Paste your Studio key. It is discarded when you leave this connection.",
      );
    }
    info = "Only this server receives the key.";
    foot = "↵ connect   Esc cancel";
  } else if (screen === "clear" || screen === "forget") {
    add();
    title(
      screen === "clear"
        ? "Clear this conversation?"
        : "Forget " + p.name + "?",
    );
    paragraph(
      screen === "clear"
        ? "This removes the local transcript and draft for this model."
        : "This removes the saved address and its in-memory conversations. The server is unchanged.",
    );
    info = "Press Y to confirm.";
    foot = "Y confirm   Esc keep";
  } else if (screen === "chat") {
    title(
      d.model?.name || "Chat",
      d.scroll
        ? "↑ " + d.scroll + " lines"
        : d.lastDuration
          ? d.lastDuration.toFixed(1) + "s"
          : "CHAT",
    );
    if (tall) add();
    const reserve = H >= 18 ? 3 : 1;
    rows.push(...conversation(d, w, room() - reserve, t));
    space(reserve);
    if (reserve === 3) {
      bar();
      const opts = d.thread.options;
      const settings = [
        opts?.temperature !== undefined
          ? "temp " + opts.temperature.toFixed(1)
          : "",
        opts?.max_tokens ? opts.max_tokens + " tokens" : "",
        opts?.system ? "system prompt" : "",
      ].filter(Boolean);
      if (d.busy) add(d.partial ? "Receiving reply…" : "Sending…", mint);
      else
        add(
          "Message  /  " +
            p.name +
            (settings.length ? "   ·   " + settings.join("   ·   ") : ""),
          muted,
        );
    }
    if (d.busy)
      add(
        "  " + spin[t % 10] + "   " + (d.partial ? "Streaming" : "Generating"),
        mint,
      );
    else
      rows.push([
        ["  › ", mint],
        ...slot(d.thread.draft.value, d.thread.draft.cursor, w - 5),
      ]);
    info = d.scroll
      ? "PgDn to return to the latest reply."
      : "PgUp/Dn scroll   ↑ recall   ^Y copy reply   ^L clear";
    foot = wide
      ? "↵ send   F2 switch model   ^O settings   Esc back   ^C quit"
      : "↵ send   ^O settings   F2 models   Esc back";
  } else if (screen === "actions") {
    const matches = d.choices;
    searchTitle("Studio actions", matches.length);
    if (!d.filter.value && d.actions.length) {
      rows.push(
        d.actions.flatMap((group, i): Row => [
          [
            (wide ? " " : "") + group.name + (wide ? " " : ""),
            i === d.tab ? ink : muted,
            i === d.tab ? mint : ink,
          ],
          [" "],
        ]),
      );
    }
    if (H >= 20) add();
    const extra = room() >= 8 ? 3 : 0;
    for (const i of windowed(matches.length, d.row, room() - extra)) {
      const m = matches[i];
      rows.push(
        item(i, d.row, w, m.name, wide ? m.detail : "", Math.floor(w * 0.3)),
      );
    }
    const selected = matches[d.row];
    if (!selected) {
      info = d.filter.value
        ? "No matches. Esc clears the search."
        : "This server has no matching shortcuts. F3 opens all operations.";
    } else {
      if (extra) {
        add();
        badge("Request", selected.value, mint);
        badge("Server", p.name);
      }
      info =
        extra && wide
          ? "Enter opens a form. Review the request before sending."
          : wide
            ? selected.value
            : selected.detail;
    }
    foot = d.searching
      ? "↵ finish search   Esc clear"
      : "↵ open   [ ] tabs   / search   F3 API   Esc back";
  } else if (screen === "training") {
    const page = watchView(d.monitor!, w, room(), t, d.prefs.motion);
    rows.push(...page.rows);
    foot = page.foot;
    info = page.info;
    if (d.monitor?.warning) infoColor = gold;
  } else if (screen === "history") {
    const matches = d.choices as Run[];
    searchTitle("Training history", matches.length);
    if (tall)
      add(
        "  " +
          d.historyTotal +
          (d.historyTotal === 1 ? " run" : " runs") +
          "   ·   Page " +
          (1 + Math.floor(d.offset / 50)) +
          "   ·   Filter this page with /",
        muted,
      );
    const extra = room() >= 8 ? 4 : 0;
    for (const i of windowed(matches.length, d.row, room() - extra)) {
      const r = matches[i];
      rows.push(
        item(
          i,
          d.row,
          w,
          r.name,
          r.detail,
          Math.floor(w * 0.38),
          r.active ? "● " : r.resumable ? "↻ " : "◷ ",
        ),
      );
    }
    const selected = matches[d.row];
    if (!selected)
      add(
        d.filter.value
          ? "No matches. Esc clears the search."
          : "No saved runs on this server.",
        gold,
      );
    if (selected && extra) {
      add();
      badge("Model", selected.model || selected.value);
      badge("Started", selected.when);
      if (selected.history.length)
        badge("Loss", sparkline(selected.history, w - 20), mint);
    }
    info = selected?.resumable
      ? "M resumes from the saved checkpoint. D copies the settings to a fresh run."
      : selected?.blocked || selected?.value || "T opens current training";
    foot = d.searching
      ? "↵ finish search   Esc clear"
      : "↵ inspect   " +
        (selected?.resumable ? "M resume   " : "") +
        "D duplicate   / filter   [ ] pages   Esc back";
  } else {
    const matches = d.choices;
    const models = screen === "models";
    const dir = screen === "directory";
    searchTitle(
      models
        ? d.pickingA
          ? "Playground  /  Choose model A"
          : "Choose a model"
        : dir
          ? d.group || "Studio API"
          : "Checkpoints",
      matches.length,
    );
    if (H >= 18) {
      if (models)
        add(
          w >= 78
            ? "N fine-tune   P compare   T live   U runs   C saves   I load   F3 API   F5 more"
            : w >= 52
              ? "N tune  P compare  T live  U runs  F3 API  F5 more"
              : "N tune  P compare  T live",
          muted,
        );
      else if (dir)
        add(
          d.directory.length +
            " operations   ·   Enter to inspect fields and review a request",
          muted,
        );
      else add("Saved training runs on this server", muted);
      if (tall) add();
    }
    const extra = models && room() >= 7 ? 3 : 0;
    for (const i of windowed(matches.length, d.row, room() - extra)) {
      const m = matches[i];
      const resume = models ? d.resumeHint(m.value) : "";
      const detail = resume ? "↩ " + resume + "  ·  " + m.detail : m.detail;
      rows.push(
        item(
          i,
          d.row,
          w,
          m.name,
          wide ? detail : "",
          Math.floor(w * 0.54),
          models && "loaded" in m ? (m.loaded ? "● " : "○ ") : "",
        ),
      );
    }
    if (!matches.length) {
      add(
        d.filter.value
          ? "  No matches. Esc clears the search."
          : models
            ? "  No models available on this server."
            : "  Nothing here yet.",
        gold,
      );
      if (models && !d.filter.value && room() > 2)
        paragraph(
          "Press I to load a model by name or path. Press C to open a saved checkpoint.",
        );
    }
    if (extra && matches[d.row]) {
      add();
      badge("Model", matches[d.row].value, mint);
      badge("Details", matches[d.row].detail);
    }
    if (models && !d.searching && room() >= 7 && w >= 40) {
      space(Math.min(13, room() - 1));
      rows.push(...crossing(w, Math.min(room(), 13), t));
    }
    info =
      (models ? matches[d.row]?.detail : matches[d.row]?.value) ||
      "R refresh   ·   Esc back";
    if (models && extra && matches[d.row])
      info = d.pickingA
        ? "Choose the first model. Both will receive the same prompt."
        : "Press Enter to chat. Each model keeps a separate draft.";
    foot = d.searching
      ? "↵ finish search   Esc clear"
      : models
        ? wide
          ? nav +
            (d.pickingA
              ? " move   ↵ select A   / filter   R refresh   Esc cancel"
              : " move   ↵ chat   / filter   R refresh   Esc endpoints")
          : "↵ chat  / find  R refresh  Esc back"
        : dir
          ? "↵ inspect   C copy route   / search   Esc back"
          : "I load   E export   ↵ copy path   / filter   Esc back";
    if (!wide && models && H < 18) info = "N tune  P compare  ? more";
  }
  if (d.busy) {
    info =
      spin[t % 10] +
      "  " +
      d.busy +
      (d.request?.bytes
        ? "  ·  " + d.request.bytes.toLocaleString("en-US") + " bytes"
        : "");
    infoColor = mint;
    foot =
      d.wizard?.stage === "pending"
        ? "Esc stop waiting"
        : d.compare?.stage === "prompt"
          ? "Esc stop   Tab focus   PgUp/Dn scroll"
          : "Esc cancel" + (screen === "chat" ? "   PgUp/Dn scroll" : "");
  }
  if (d.message) {
    info = d.message;
    infoColor = gold;
  }
  if (rows.length > H - 3) rows.splice(H - 3);
  const notes = wrap(info, w);
  const visible = notes.slice(0, Math.max(1, Math.min(3, H - 2 - rows.length)));
  while (rows.length < H - 2 - visible.length) add();
  for (const note of visible) add(note, infoColor);
  bar();
  rows.push(shortcuts(foot, w));
  return finish(rows, width, w, H);
}
