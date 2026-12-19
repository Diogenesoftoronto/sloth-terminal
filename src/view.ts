import { commandRows, formRows, modelRows, modelTabs } from "./cards";
import { deskView } from "./desk-view";
import {
  TextRenderable,
  StyledText,
  fg,
  bg,
  type RenderContext,
} from "@opentui/core";
import {
  ink,
  ice,
  mint,
  muted,
  gold,
  line,
  violet,
  sky,
  type Row,
} from "./art";
import { label, hints, suggestions, required, flows } from "./model";
import { modes, type Session } from "./state";
import { pad, join, finish, shortcuts, item, panelBg } from "./layout";
export function view(s: Session, width: number, height: number, t = 0): Row[] {
  const w = Math.min(
      s.desk.compare ? 150 : s.desk.monitor ? 128 : 102,
      width - (width > 54 ? 8 : 2),
    ),
    H = height - 1;
  const rows: Row[] = [];
  const add = (str = "", color = ice) => rows.push([[str, color]]);
  if (width < 36 || height < 14) return [[["  Enlarge to 36 × 14", gold]]];
  if (s.desk.active) return deskView(s.desk, width, w, H, t);
  const onboarding = ["keys", "motion", "ready"].includes(s.page);
  const art = (onboarding || s.page === "home") && H >= 22;
  const status = s.exe ? "● CLI found" : "○ preview";
  rows.push(
    join(
      "◒  unsloth  /  " +
        (onboarding ? "setup" : s.page === "home" ? "workspace" : s.page),
      s.prefs.mode + "  " + status,
      w,
    ),
  );
  if (onboarding && H > 32)
    for (let i = 0; i < Math.floor((H - 30) / 3); i++) add();
  const moving = s.page === "motion" ? s.index === 0 : s.prefs.motion;
  const phase = moving ? t : 10;
  if (art)
    rows.push(...sky(w, phase, H >= 30, undefined, moving ? t - s.spark : 100));
  else add("─".repeat(w), line);
  if (H >= 26) add();
  let foot = "",
    info = "";
  const choice = (
    i: number,
    name: string,
    detail = "",
    prefix = "",
    nameW = 18,
  ) => {
    rows.push(
      item(i, s.index, w, name, w < 48 && prefix ? "" : detail, nameW, prefix),
    );
  };
  const title = (text: string, badge: string) => {
    rows.push(join(text, badge, w));
    if (H >= 25) add();
  };
  const room = () => Math.max(1, H - rows.length - 4);
  const range = (count: number) => {
    const len = room(),
      start = Math.max(0, Math.min(s.index - Math.floor(len / 2), count - len));
    return Array.from({ length: Math.min(count, len) }, (_, i) => start + i);
  };
  if (onboarding) {
    const step = ["keys", "motion", "ready"].indexOf(s.page);
    title(
      ["Welcome. Pick your keys.", "Set the pace.", "Ready to explore."][step],
      ["● ○ ○", "● ● ○", "● ● ●"][step],
    );
    if (s.page === "keys") {
      modes.forEach((m, i) =>
        choice(
          i,
          m,
          ["Move with arrow keys", "j k  ·  h l  ·  i", "Ctrl N / P  ·  F / B"][
            i
          ],
          "",
          9,
        ),
      );
      if (room() >= 6 && w >= 62) {
        add();
        add(
          [
            "Use ↑ and ↓ to move. Enter opens the highlighted choice.",
            "Use j and k to move, l to open and h to step back.",
            "Use Ctrl N and Ctrl P to move, Ctrl F to open and Ctrl B to go back.",
          ][s.index],
          muted,
        );
      }
      info = "Change these settings anytime with S.";
    } else if (s.page === "motion") {
      choice(
        0,
        "Animated",
        "Twilight, drifting hills and a sleepy sloth.",
        "",
        12,
      );
      choice(1, "Still", "Freeze the scene and save power.", "", 12);
      info =
        s.index === 0
          ? "F for fireflies   ·   M toggles motion in the workspace."
          : "Still preview   ·   M restores motion in the workspace.";
    } else {
      add(
        s.exe ? "✓  Unsloth detected" : "○  Unsloth was not found on PATH",
        s.exe ? mint : gold,
      );
      add(s.exe || "Build commands now. Install to run them.", muted);
      add(
        s.exe
          ? "Review every command before it runs."
          : "Setup  →  unsloth.ai/docs/get-started",
        ice,
      );
      if (room() >= 7 && w >= 60) {
        add();
        add("  T   Try a training dry run with Qwen", mint);
        add("  E   Connect to a Studio server", violet);
        if (room() >= 2) add("  N   Guide me through a remote fine-tune", gold);
        info = "Press Enter to browse all workflows.";
      } else info = "T  Try a training dry run    E  Remote Studio";
    }
    foot =
      step === 2
        ? "↵ workspace   T example   E endpoint   Esc back"
        : s.nav + " move   ↵ continue   Esc back";
  } else if (s.page === "home") {
    title(
      s.searching
        ? "Search  / " + s.query + "▏"
        : s.query
          ? "Results  / " + s.query
          : "What would you like to do?",
      (s.count ? s.index + 1 : 0) + " / " + s.count,
    );
    for (const i of range(s.count)) {
      const f = s.list[i];
      choice(
        i,
        f.title,
        w > 66 ? f.description : f.command,
        (Object.values(s.drafts.get(flows.indexOf(f)) || {}).some(Boolean)
          ? " ◆"
          : String(i + 1).padStart(2, "0")) + "   ",
      );
    }
    if (!s.count) add("No matches. Esc clears the search.", gold);
    info = s.list[s.index]?.description ?? "";
    if (w > 66)
      info = s.list[s.index]?.command
        ? "$ unsloth " + s.list[s.index].command
        : "";
    if (s.searching) info = "Try a command, a phrase or a flag like --lora-r";
    else if (w >= 77 && info)
      info +=
        "    ·    T demo   S setup   " +
        (art && moving ? "F fireflies" : "M motion");
    foot = s.searching
      ? "↵ finish search   Esc clear"
      : s.nav +
        " move   ↵ open   / find   E endpoint   F2 models   F3 API   ? help   Q quit";
  } else if (s.page === "atlas") {
    const items = s.choices;
    title(
      s.searching || s.filter
        ? "Search  /  " + s.filter + (s.searching ? "▏" : "")
        : s.group || "Studio API",
      items.length + (s.group || s.filter ? " matches" : " groups"),
    );
    if (H >= 20) {
      add(
        s.api.length +
          " operations   ·   Local Studio   ·   Read-only directory",
        muted,
      );
      add();
    }
    for (const i of range(items.length)) {
      const m = items[i];
      choice(i, m.name, m.detail, "", Math.floor(w * 0.56));
    }
    info = items[s.index]?.value ?? "No matching operations.";
    foot = s.searching
      ? "↵ finish search   Esc clear"
      : s.nav + " move   / search all   Esc back";
  } else if (s.page === "models") {
    title(
      s.searching
        ? "Search  /  " + s.filter + "▏"
        : s.filter
          ? "Results   /   " + s.filter
          : "Choose a model",
      s.count + " models",
    );
    if (H >= 17) {
      rows.push(
        modelTabs.flatMap((name, i): Row => [
          [
            w < 44 ? ["All", "Disk", "Hub", "★"][i] : " " + name + " ",
            i === s.modelTab ? ink : muted,
            i === s.modelTab ? mint : ink,
          ],
          ["  "],
        ]),
      );
      if (H >= 21) add();
    }
    rows.push(...modelRows(s, w, room(), phase));
    info =
      s.choices[s.index]?.value ?? "Press [ or ] to change tabs, / to search.";
    foot = s.searching
      ? "↵ finish search   Esc clear"
      : w >= 66
        ? "↵ select   / filter   [ ] tabs   Space star   F4 remote   Esc back"
        : "↵ pick  / find  [ ] tabs  Space ★  Esc";
  } else if (s.page === "form") {
    title(
      s.flow.title + "  ·  " + (s.index + 1) + "/" + s.count,
      "$ unsloth " + s.flow.command,
    );
    if (H >= 20) {
      add(s.flow.description, muted);
      add();
    }
    rows.push(...formRows(s, w, room(), phase));
    const f = s.selected;
    info =
      f === "review"
        ? "Check the complete command before running."
        : (s.editing ? label(f) + "   " : "") +
          (hints[label(f)] ||
            (required(f) ? "Required · " + label(f) : "") ||
            (f.endsWith("!")
              ? "Enter toggles this switch."
              : f + "   ·   Leave blank for the backend default."));
    foot = s.editing
      ? s.normal
        ? "NORMAL   i insert   h/l move   x delete   ↵ save   Esc cancel"
        : (s.vim ? "INSERT   " : "") +
          "↵ save   Tab next   Esc " +
          (s.vim ? "normal" : "cancel")
      : (s.selected.endsWith("!")
          ? "↵ toggle"
          : s.selected === "review"
            ? "↵ review"
            : "↵ edit") +
        "   R review   / jump   U undo   Esc back   Del clear   F1 help";
    const choices = suggestions(s.flow.command, f);
    if (!s.editing && choices.length)
      info = "[ ] cycle   " + choices.join("  ·  ");
    if (s.flow.command === "train" && s.values["--dry-run!"] && !s.editing)
      info = "DRY RUN  ·  " + info;
    if (s.canPick && !s.editing)
      info =
        "F2  Browse models    ·    Enter  Type an ID or path    ·    F4  Remote Studio";
    if (s.jump !== null) {
      info = "Jump to  / " + s.jump + "▏";
      foot = "↵ finish   Esc close";
    }
  } else if (s.page === "review") {
    const dryRun = !!s.values["--dry-run!"];
    title("Review command", s.exe ? (dryRun ? "DRY RUN" : "LOCAL") : "PREVIEW");
    if (H >= 18) {
      add(
        s.flow.title + "   /   " + (dryRun ? "Dry run" : s.flow.description),
        dryRun ? mint : muted,
      );
      add();
    }
    const lines = commandRows(s.args, w);
    if (H >= 23) rows.push([[pad(w), ice, panelBg]]);
    const count = Math.max(1, room() - (H >= 23 ? 1 : 0));
    s.scroll = Math.min(s.scroll, Math.max(0, lines.length - count));
    rows.push(...lines.slice(s.scroll, s.scroll + count));
    if (H >= 23) rows.push([[pad(w), ice, panelBg]]);
    if (room() >= 5) {
      add();
      add(
        s.exe
          ? "  ✓  " + s.exe
          : "  ○  Preview only. Install Unsloth to run locally.",
        s.exe ? mint : gold,
      );
      add(
        dryRun
          ? "  ✓  Dry run enabled. Check settings without starting the job."
          : "  " +
              (s.exe
                ? "Press Enter to run with your current environment."
                : "Copy or print this command for another machine."),
        muted,
      );
      if (s.values["--push-to-hub!"])
        add("  !  This export publishes to the Hugging Face Hub.", gold);
    }
    info =
      (lines.length > count ? s.nav + " scroll   " : "") +
      (s.exe
        ? "Use environment variables for secrets."
        : "Unsloth unavailable. Set UNSLOTH_BIN and restart.");
    foot =
      (s.exe ? (dryRun ? "↵ dry run   " : "↵ run   ") : "") +
      "Esc edit   C copy   P print & exit";
  } else {
    title("Keyboard guide", "?");
    for (const l of [
      "↑ ↓ / Tab     Move selection",
      "Enter         Select or save",
      "Esc / ^G      Cancel or go back",
      "/  S  M       Find, setup, motion",
      "T / F         Training demo / fireflies",
      "E / F4        Studio endpoints",
      "N  W  P       Fine-tune, watch, compare",
      "F2 / F3       Models / Studio API",
      "R  Del  F1    Review, clear, help",
      "U             Undo a field change",
      "[ ] / Space   Model tabs / star",
      "Vim           j k h l · g G · i",
      "Vim edit      Esc · h l x i a 0 $",
      "Emacs         ^N ^P ^F ^B",
      "Edit          ^A ^E ^U ^K ^D",
      "Q / Ctrl C    Quit",
    ].slice(0, room()))
      add(l);
    foot = "Press any key to return";
  }
  while (rows.length < H - 3) add();
  add(
    s.message || info,
    s.message
      ? /^(Selected|✓|★|Saved|Sent)/.test(s.message)
        ? mint
        : gold
      : muted,
  );
  add("─".repeat(w), line);
  if (w < 54 && !s.editing && s.jump === null) {
    if (s.page === "home" && !s.searching)
      foot = s.nav + "  ↵ open  E remote  / find  ?";
    if (s.page === "form") foot = "↵ edit  R review  / jump  Esc back";
    if (s.page === "review")
      foot = (s.exe ? "↵ run  " : "") + "Esc edit  C copy  P print";
  }
  rows.push(shortcuts(foot, w));
  return finish(rows, width, w, H);
}
export function styled(rows: Row[]) {
  return new StyledText(
    rows.flatMap((row, i) => [
      ...(i ? [fg(ice)("\n")] : []),
      ...row
        .filter(([str]) => str)
        .map(([str, c, b]) => bg(b || ink)(fg(c || ice)(str))),
    ]),
  );
}
export function panel(
  ctx: RenderContext,
  s: Session,
  width: number,
  height: number,
  t = 0,
) {
  return new TextRenderable(ctx, {
    width,
    height,
    wrapMode: "none",
    content: styled(view(s, width, height, t)),
  });
}
