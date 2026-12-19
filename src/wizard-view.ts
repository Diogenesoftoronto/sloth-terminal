import {
  ice,
  ink,
  mint,
  muted,
  gold,
  violet,
  orbit,
  line,
  type Row,
} from "./art";
import {
  cell,
  fit,
  join,
  item,
  slot,
  panelBg,
  focusBg,
  windowed,
  wrap,
  twoPanels,
  size,
} from "./layout";
import { stages, type Wizard } from "./wizard";
import { gauge } from "./watch-view";

function tokenRows(g: Wizard, w: number): Row[] {
  const sample = g.preview[g.sample];
  const rows: Row[] = [];
  let used = 0,
    row: Row = [];
  const colors = [
    ["#c7ceff", "#182740"],
    ["#78f9c5", "#133330"],
  ];
  for (const [token, trained] of sample.tokens) {
    const label = token.replace(/ /g, "·");
    if (!label) continue;
    for (const part of wrap(label, w - 2)) {
      const width = size(part);
      if (used + width > w - 2) {
        rows.push(row);
        row = [];
        used = 0;
      }
      const [fg, bg] = colors[Number(trained)];
      row.push([part, fg, bg]);
      used += width;
    }
  }
  if (row.length) rows.push(row);
  if (sample.hidden)
    rows.push([[sample.hidden + " more tokens hidden by Studio", muted]]);
  return rows;
}
export function wizardView(
  g: Wizard,
  w: number,
  h: number,
  t: number,
  server: string,
  busy = "",
) {
  const rows: Row[] = [];
  const wide = w >= 72;
  const add = (label = "", color = ice) => rows.push([[label, color]]);
  const left = () => h - rows.length;
  const stage = g.stage,
    step = g.step;
  const intro =
    stage === "model"
      ? "Choose a base model"
      : stage === "data"
        ? "Choose training data"
        : stage === "hub"
          ? "Hugging Face dataset"
          : stage === "upload"
            ? "Confirm file upload"
            : stage === "inspect"
              ? "Inspect examples"
              : stage === "map"
                ? "Column roles"
                : stage === "settings"
                  ? "Configure training"
                  : stage === "tokens"
                    ? "Token preview"
                    : stage === "pending"
                      ? busy || "Check launch status"
                      : "Review fine-tune";
  let info = "",
    foot = "";
  const page = (list: Row[]) => {
    const n = left();
    g.scroll = Math.min(g.scroll, Math.max(0, list.length - n));
    rows.push(...list.slice(g.scroll, g.scroll + n));
    if (list.length > n)
      info =
        "↑↓ " +
        (g.scroll + 1) +
        "–" +
        Math.min(list.length, g.scroll + n) +
        "/" +
        list.length +
        "   " +
        info;
  };
  rows.push(join(intro, step + 1 + " / 5", w));
  if (h >= 12 && wide) {
    rows.push(
      stages.flatMap((s, i): Row => [
        [
          " " + (i < step ? "✓" : i + 1) + " " + s + " ",
          i === step ? ink : i < step ? mint : muted,
          i === step ? mint : ink,
        ],
        [i === 4 ? "" : " ─ ", line],
      ]),
    );
    if (h >= 19) add();
  } else if (h >= 9) rows.push(gauge((step + 1) / 5, w, mint, t));
  if (g.editing && g.editing !== "filter") {
    const isFile = g.editing === "file",
      isModel = g.editing === "model";
    if (left() >= 9) add();
    add(
      "  " +
        (isFile
          ? "File on this computer"
          : isModel
            ? "Hub ID or path on the server"
            : g.settings[g.row].label),
      violet,
    );
    rows.push([["  › ", mint], ...slot(g.input.value, g.input.cursor, w - 5)]);
    const note = isFile
      ? "Enter a local path. You will see the filename, size and destination before uploading."
      : isModel
        ? "Use a repository such as unsloth/Qwen3-0.6B or a directory of weights on " +
          server +
          "."
        : g.tip;
    if (left() >= 4) add();
    for (const part of wrap(note, w - 4).slice(0, left()))
      add("  " + part, muted);
    foot = isFile
      ? "↵ review upload   Esc cancel"
      : "↵ accept   ^U erase   Esc cancel";
  } else if (stage === "model" || stage === "data") {
    const models = stage === "model";
    const list = g.choices,
      selected = list[g.row];
    if (g.editing === "filter")
      rows.push([
        ["/ ", mint],
        ...slot(g.filter.value, g.filter.cursor, w - 3),
      ]);
    else
      rows.push(
        join(
          g.query
            ? "Filter  /  " + g.query
            : models
              ? g.catalog.cpu
                ? "CPU  ·  text models"
                : "On server and on the Hub"
              : fit(g.model, w - 14),
          list.length ? g.row + 1 + " / " + list.length : "0 results",
          w,
        ),
      );
    const side = w >= 84 && left() >= 11,
      width = side ? Math.floor(w * 0.6) : w;
    const listRows: Row[] = [];
    const count = left() - (side ? 0 : left() > 6 ? 3 : 1);
    for (const i of windowed(list.length, g.row, count)) {
      const r = list[i];
      listRows.push(
        item(
          i,
          g.row,
          width,
          r.name,
          width >= 50 ? r.detail : "",
          Math.floor(width * 0.53),
        ),
      );
    }
    if (!list.length)
      listRows.push([["  No matches. Esc clears the filter.", gold]]);
    if (side) {
      const other = w - width - 3;
      const panel = orbit(
        other,
        Math.min(8, Math.max(4, left() - 8)),
        t,
        g.row + step * 12,
      );
      panel.push([], [[models ? "BASE MODEL" : "TRAINING DATA", violet]]);
      if (selected) {
        for (const part of wrap(selected.value, other).slice(0, 3))
          panel.push([[part, ice]]);
        panel.push([[fit(selected.detail, other), mint]]);
      }
      if (models && g.catalog.hardware?.devices.length)
        panel.push(
          [],
          [
            [
              fit(
                g.catalog.hardware.devices.map((d) => d.name).join(" + "),
                other,
              ),
              muted,
            ],
          ],
        );
      rows.push(...twoPanels(listRows, panel, width));
    } else {
      rows.push(...listRows);
      if (selected && left() >= 1) {
        if (left() > 2) add();
        add("  " + selected.value, mint);
        if (left() > 0) add("  " + selected.detail, muted);
      }
    }
    info =
      g.catalog.blocked ||
      (models
        ? "I to enter a Hub model or server path. Paste also works."
        : "Select a dataset for a preview, or paste a Hub ID or local file path.");
    if (g.catalog.unavailable.length && !g.catalog.blocked)
      info =
        g.catalog.unavailable.join(", ") +
        " unavailable. I opens manual entry.";
    foot = g.editing
      ? "↵ finish search   Esc clear"
      : models
        ? "↵ select   I enter ID   / filter   Esc back"
        : "↵ inspect   I Hub   O upload   / filter   Esc back";
  } else if (stage === "hub") {
    if (left() > 8) add();
    g.hub.forEach((input, i) => {
      const active = i === g.row;
      const label = ["Dataset", "Subset", "Split"][i];
      rows.push([
        [
          cell((active ? "  ▸ " : "    ") + label, 14),
          active ? mint : muted,
          active ? focusBg : panelBg,
        ],
        ...(active
          ? slot(input.value, input.cursor, w - 15)
          : ([[cell(input.value || "default", w - 14), ice, panelBg]] as Row)),
      ]);
    });
    info = [
      "Repository ID, e.g. yahma/alpaca-cleaned",
      "Leave blank to use the default subset.",
      "Use a split such as train or train_sft.",
    ][g.row];
    foot = "Tab move   ^S inspect   Esc back";
  } else if (stage === "upload") {
    const file = g.file!;
    for (const [label, value] of [
      ["Upload", file.name],
      ["Size", file.bytes.toLocaleString("en-US") + " bytes"],
      ["To", server],
    ])
      rows.push([
        [cell("  " + label, 11), muted, panelBg],
        [cell(value, w - 11), ice, panelBg],
      ]);
    if (left() >= 4) add();
    for (const part of wrap(file.path, w - 4).slice(0, left()))
      add("  " + part, gold);
    info = "This file will be stored on " + server + ".";
    foot = "Y upload   Esc cancel";
  } else if (stage === "inspect" || stage === "tokens") {
    const tokens = stage === "tokens",
      data = g.inspection!;
    const count = tokens ? g.preview.length : data.examples.length;
    const header = count
      ? "Sample " + (g.sample + 1) + " / " + count
      : "No samples";
    const details: Row[] = [];
    if (tokens) {
      const sample = g.preview[g.sample];
      rows.push(join(sample.count + " tokens", header, w));
      rows.push([
        [" Trained " + (sample.trained ?? "—") + " ", mint, "#133330"],
        ["  Context only  ", violet, "#182740"],
      ]);
      if (sample.from) add("Truncated from " + sample.from + " tokens", gold);
      details.push(...tokenRows(g, w));
    } else {
      const label =
        (data.count === undefined
          ? ""
          : data.count.toLocaleString("en-US") + " rows  ·  ") + data.format;
      rows.push(join(label, header, w));
      if (left() >= 7) add("  " + g.dataset?.name, muted);
      if (data.warning)
        for (const part of wrap(data.warning, w - 4))
          details.push([["  " + part, gold]]);
      for (const col of data.columns) {
        const value = data.examples[g.sample]?.[col];
        const role = g.roles[col];
        details.push([
          ["  " + col, violet],
          [role ? "   →   " + role : "", mint],
        ]);
        if (value !== undefined)
          for (const part of wrap(value || "∅", w - 6))
            details.push([
              ["  │ ", line],
              [part, value ? ice : muted],
            ]);
        if (h >= 17) details.push([]);
      }
    }
    info = tokens
      ? "Green tokens contribute to the loss."
      : "Check the examples before choosing settings.";
    if (data.manual && !tokens) info = "Map columns with M before continuing.";
    page(details);
    foot = tokens
      ? "[ ] sample   ↑↓ scroll   Esc review"
      : "↵ next   [ ] sample   M map   Esc back";
  } else if (stage === "map" || stage === "settings") {
    const mapping = stage === "map";
    const items = mapping
      ? g.inspection!.columns.map((col) => ({
          label: col,
          value: g.roles[col] || "skip",
          cycle: true,
        }))
      : g.settings.map((o) => ({
          label: o.label,
          value:
            o.key === "steps" && !+g.values.steps
              ? "Use epochs"
              : g.values[o.key] || "Automatic",
          cycle: !!o.values,
        }));
    const detail = w >= 80 && left() >= 10,
      width = detail ? Math.floor(w * 0.57) : w;
    const list: Row[] = [];
    for (const i of windowed(items.length, g.row, left())) {
      const on = i === g.row,
        bg = on ? focusBg : ink;
      const { label, value, cycle } = items[i];
      const part = Math.min(22, Math.floor(width * 0.55));
      list.push([
        [on ? "  ▸ " : "    ", mint, bg],
        [cell(label, part - 4), on ? mint : ice, bg],
        [
          cell(cycle ? "‹ " + value + " ›" : value, width - part),
          on ? gold : muted,
          bg,
        ],
      ]);
    }
    const hint = mapping
      ? "Assign " +
        g.roleOptions.slice(1, 3).join(" and ") +
        ". Skip columns that should be ignored."
      : g.tip;
    if (detail) {
      const right = w - width - 3,
        panel: Row[] = [];
      for (const [key, value] of [
        ["MODEL", g.model],
        ["DATASET", g.dataset!.name],
      ]) {
        panel.push([[key, violet]]);
        for (const l of wrap(value, right).slice(0, 2)) panel.push([[l, ice]]);
        panel.push([]);
      }
      if (!mapping)
        panel.push(
          [
            ["Batch per device  ", muted],
            [String(+g.values.batch * +g.values.accum), mint],
          ],
          [],
        );
      for (const l of wrap(hint, right)) panel.push([[l, muted]]);
      rows.push(...twoPanels(list, panel, width));
    } else rows.push(...list);
    info =
      detail && !mapping
        ? "S sets a one-step test. Enter asks Studio to estimate memory."
        : hint;
    foot = mapping
      ? "←→ assign   ↵ apply   R reset   Esc back"
      : "↵ review   ←→ change   I edit   S test   R reset   Esc back";
  } else if (stage === "pending" && busy) {
    if (left() >= 9) rows.push(...orbit(w, Math.min(10, left() - 5), t), []);
    add("  " + g.model, mint);
    if (g.dataset) add("  " + g.dataset.name, ice);
    if (left() >= 3) add();
    for (const l of wrap(
      "Waiting for Studio to confirm this request. Closing the display does not stop an accepted run.",
      w - 4,
    ))
      add("  " + l, muted);
    info = "Request  ·  " + g.requestId;
    foot = "Esc stop waiting";
  } else if (stage === "pending") {
    add("Check before retrying", gold);
    for (const l of wrap(
      "Studio may have accepted the launch. Check the request ID or open the training dashboard with T.",
      w,
    ))
      add(l, ice);
    add(g.requestId, muted);
    info = "Checking the request does not submit another job.";
    foot = "R check   Esc models";
  } else {
    const plan = g.plan!,
      data = g.inspection!,
      v = g.values,
      summary: Row[] = [];
    const field = (name: string, value: string, color = ice) => {
      const label = w < 45 ? 10 : 15;
      for (const [i, part] of wrap(value, w - label - 1).entries())
        summary.push([
          [cell(i ? "" : "  " + name, label), muted, panelBg],
          [cell(part, w - label), color, panelBg],
        ]);
    };
    const blocked = plan.error || g.catalog.blocked;
    if (blocked) for (const l of wrap(blocked, w)) summary.push([[l, gold]]);
    field("Server", server);
    field("Base", g.model, mint);
    field(
      "Data",
      g.dataset!.name +
        "  ·  " +
        data.format +
        (data.count !== undefined ? "  ·  " + data.count + " rows" : ""),
    );
    if (v.project) field("Run", v.project);
    field(
      "Method",
      v.method + (g.adapter ? "  ·  rank " + v.rank : "") + "  ·  lr " + v.lr,
    );
    field(
      "Schedule",
      (+v.steps
        ? v.steps + " step" + (+v.steps === 1 ? "" : "s")
        : v.epochs + " epoch" + (+v.epochs === 1 ? "" : "s")) +
        "  ·  save every " +
        v.save,
    );
    field(
      "Batch",
      v.batch + " × " + v.accum + " accumulation  ·  " + v.context + " ctx",
    );
    if (g.catalog.cpu) field("Device", "CPU");
    else
      field(
        "Devices",
        (plan.mode || v.parallel) +
          (plan.gpuIds.length ? "  ·  GPU " + plan.gpuIds.join(", ") : ""),
      );
    if (left() > 11) summary.push([]);
    const estimate = plan.perDevice ?? plan.estimate;
    const unit = g.catalog.cpu
      ? "planner estimate"
      : plan.perDevice !== undefined
        ? "per GPU"
        : "estimated";
    summary.push([
      ["  Memory   ", muted],
      [
        estimate !== undefined
          ? "≈ " + estimate.toFixed(2) + " GB  ·  " + unit
          : "No estimate available",
        estimate !== undefined ? gold : muted,
      ],
    ]);
    for (const device of plan.hardware?.devices || []) {
      if (plan.gpuIds.length && !plan.gpuIds.includes(device.id)) continue;
      if (device.total && device.used !== undefined) {
        const free = Math.max(0, device.total - device.used);
        const right = free.toFixed(1) + " GB free";
        const label = "  GPU " + device.id + "  ";
        summary.push([
          [label, ice],
          ...gauge(
            free / device.total,
            Math.max(1, w - size(label) - size(right) - 3),
            mint,
          ),
          ["  " + right, mint],
        ]);
      }
    }
    for (const warning of plan.warnings)
      for (const l of wrap(warning, w - 4)) summary.push([["  " + l, gold]]);
    if (plan.reason && !g.catalog.cpu)
      for (const l of wrap(plan.reason, w - 4))
        summary.push([["  " + l, muted]]);
    if (left() > summary.length + 2)
      summary.push(
        [],
        [
          [
            fit(
              "  V preview tokens   ·   F3 all Studio fields   ·   ^Y copy JSON",
              w,
            ),
            violet,
          ],
        ],
      );
    info = blocked
      ? "Training blocked. Esc to adjust settings."
      : "Launch uses server resources and may unload chat.";
    page(summary);
    foot =
      (blocked ? "" : "Y launch   ") +
      "V tokens   F3 all fields   ^Y copy   Esc edit";
  }
  return { rows: rows.slice(0, h), foot, info: g.message || info };
}
