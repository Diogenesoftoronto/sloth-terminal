import { flows, shell, hints, label, required, type Recipe } from "./model";
import { models } from "./models";
import { ice, gold, mint, muted, violet } from "./art";
const tty = !!process.stdout.isTTY && process.env.TERM !== "dumb";
const width = process.stdout.columns || 90;
export const cleanText = (s: string) => s.replace(/[\x00-\x1f\x7f-\x9f]/g, " ");
function paint(color: string, s: string) {
  if (!tty || process.env.NO_COLOR !== undefined) return s;
  const n = parseInt(color.slice(1), 16);
  return (
    "\x1b[38;2;" +
    [n >> 16, (n >> 8) & 255, n & 255].join(";") +
    "m" +
    s +
    "\x1b[0m"
  );
}
const tint = (s: string) => paint(mint, s);
const dim = (s: string) => paint(muted, s);
const badge = (s: string) => paint(violet, s);
function pair(key: string, desc: string, len = 23) {
  const gap = " ".repeat(Math.max(2, len - Bun.stringWidth(key)));
  const indent =
    Bun.stringWidth(key + gap + desc) + 4 >= width ? "\n      " : gap;
  return "  " + tint(key) + indent + dim(desc);
}
function mast(title: string, note: string) {
  if (!tty || width < 56)
    return "  " + tint("UNSLOTH") + "  /  " + title + "\n  " + dim(note);
  const face = process.env.NO_COLOR === undefined ? "◕  ◕" : "o  o";
  return [
    "",
    paint(gold, "   ╭──────╮  ") +
      badge(" S L O T H   /   ") +
      paint(ice, title),
    paint(gold, "  ( ") + paint(ice, face) + paint(gold, " )   ") + dim(note),
    paint(gold, "   ╰─ ▿ ─╯"),
  ].join("\n");
}
const recipes: Record<string, string> = {
  train: "train --config recipe.yaml --dry-run",
  inference: 'inference unsloth/Qwen3-0.6B "Write a haiku"',
  chat: "chat unsloth/Qwen3-0.6B",
  eval: "eval ./checkpoint --tasks gsm8k --limit 3",
  export: "export ./checkpoint ./out --format gguf --quantization q4_k_m",
  studio: "studio --host 127.0.0.1 --port 8888",
  run: "run --model unsloth/Qwen3-0.6B",
  start: "start codex --no-launch",
  "mcp add": "mcp add codex --dry-run",
  "list-checkpoints": "list-checkpoints --outputs-dir ./outputs",
  "install-kernels": "install-kernels --dry-run",
  doctor: "doctor --gpus",
};
export const slug = (r: Recipe) => r.command || "custom";
export function findFlow(term: string) {
  const word = term.trim().toLowerCase();
  if (word === "mcp") return flows.find((f) => f.command === "mcp add");
  return flows.find((f) => slug(f) === word || f.title.toLowerCase() === word);
}
export function search(term: string) {
  const words = term.toLowerCase().trim().split(/\s+/);
  const matches = flows.filter((f) =>
    words.every((w) =>
      [slug(f), f.title, f.description, ...f.fields]
        .join(" ")
        .toLowerCase()
        .includes(w),
    ),
  );
  return matches.sort(
    (a, b) => Number(slug(b) === term) - Number(slug(a) === term),
  );
}
export function nearest(word: string, options: string[]) {
  // Adjacent transpositions such as "trian" count as one keystroke.
  if (word.length > 50 || !word) return;
  let best = 3,
    result;
  for (const opt of options) {
    const a = word.toLowerCase(),
      b = opt.toLowerCase();
    const d = Array.from({ length: a.length + 1 }, (_, i) =>
      Array.from({ length: b.length + 1 }, (_, j) => i + j),
    );
    for (let i = 1; i <= a.length; i++)
      for (let j = 1; j <= b.length; j++) {
        d[i][j] = Math.min(
          d[i - 1][j] + 1,
          d[i][j - 1] + 1,
          d[i - 1][j - 1] + Number(a[i - 1] !== b[j - 1]),
        );
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
          d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    const dist = d[a.length][b.length];
    if (dist < best && dist <= Math.max(1, Math.floor(opt.length / 3))) {
      best = dist;
      result = opt;
    }
  }
  return result;
}
export function miss(query: string) {
  const match = nearest(query, flows.map(slug));
  return (
    "No workflow named “" +
    cleanText(query) +
    "”. " +
    (match
      ? "Did you mean “" + match + "”? Try sloth open " + match + "."
      : "Try sloth list or search by flag, e.g. sloth list lora.")
  );
}
export function guide(exe: string | null) {
  const note = exe
    ? "●  Unsloth found   ·   ready to run"
    : "○  Preview mode   ·   build commands offline";
  return [
    mast("TERMINAL", note),
    pair("sloth", "Open the workspace"),
    pair("sloth endpoint", "Connect to Studio and chat with a remote model"),
    pair("sloth watch", "Reconnect to a training dashboard"),
    pair("sloth finetune", "Inspect data, plan memory and launch training"),
    pair("sloth compare", "Stream two answers to a shared prompt"),
    pair("sloth demo", "Try a guided LoRA dry run"),
    pair("sloth open <name>", "Open a form with optional arguments"),
    pair("sloth models [term]", "Browse local files and Hub picks"),
    pair("sloth list [term]", "Search workflows, flags and descriptions"),
    pair("sloth help <name>", "Get an example and a field guide"),
    pair("sloth atlas [term]", "Read the local Studio API directory"),
    pair("sloth crt", "Open the optional Linux CRT window"),
    pair("sloth art", "Visit the lake. Press F for fireflies."),
    "",
    badge("  RUN"),
    pair("sloth <command>", "Pass arguments to Unsloth"),
    pair("sloth --print <args>", "Print a reusable command without running it"),
    pair("sloth -- <args>", "Forward even reserved names verbatim"),
    "",
    dim("  tui  --setup  --still  --vim  --emacs  --arrows"),
    dim("  list / models / atlas  --json     art  --still"),
    dim("  completion  bash | zsh | fish"),
    !exe ? dim("  Set UNSLOTH_BIN to your Unsloth executable.") : "",
  ]
    .filter((l, i, a) => l || i < a.length - 1)
    .join("\n");
}
export function endpointGuide(verb = "endpoint") {
  const connection = [
    "",
    pair("--profile <name>", "Use a saved name or its exact URL"),
    pair("--url <url>", "Use a Studio address for this invocation"),
    pair("--key-env", "Send UNSLOTH_API_KEY to the named profile or URL"),
    dim("  --still    --vim    --emacs    --arrows"),
  ];
  if (verb === "watch")
    return [
      mast("WATCH", "Reconnect to a run without interrupting training."),
      pair("sloth watch", "Pick a server and reopen its last watched job"),
      pair("--job <id>", "Select a specific live or archived run"),
      pair("--json", "Print the current metrics and device snapshot"),
      pair("--follow", "Write compact JSON lines until training finishes"),
      "",
      pair("1 / 2 / 3 / 4", "Overview, events, devices and metrics"),
      pair("Space / R", "Pause the display or refresh the connection"),
      pair("T / W / U", "Current job, bookmarked job or history"),
      pair("X then Y", "Stop and save the displayed job"),
      pair("M / D", "Resume a saved run or reuse its settings"),
      pair("C", "Open checkpoints for inference or export"),
      ...connection,
      "",
      tint("  sloth watch --profile Sequoia --follow"),
    ].join("\n");
  if (verb === "finetune")
    return [
      mast("FINE-TUNE", "From a base model to a monitored run."),
      pair("sloth finetune", "Open the five-step Studio guide"),
      pair("I / Enter", "Type a model ID or select weights on the server"),
      pair("O / I in datasets", "Upload a file or choose a Hub dataset"),
      pair("[ ]", "Inspect sample rows or tokenized examples"),
      pair("S in settings", "Set up a one-step test before a longer run"),
      pair("Enter", "Ask Studio to estimate memory and review"),
      pair("V / F3 / Ctrl Y", "Preview tokens, edit all fields or copy JSON"),
      pair("Y", "Submit the reviewed run and start watching"),
      ...connection,
      "",
      tint("  sloth finetune --profile Sequoia --vim"),
    ].join("\n");
  if (verb === "compare")
    return [
      mast("COMPARE", "Run one prompt with the same settings on both sides."),
      pair("sloth compare", "Pick a server and choose models A and B"),
      pair(
        "E / A",
        "Choose another endpoint or compare a loaded LoRA with its base",
      ),
      pair("Ctrl S / Ctrl O", "Cycle prompt ideas or adjust shared settings"),
      pair("Enter / Esc", "Send a prompt or interrupt generation"),
      pair("Tab / PgUp / PgDn", "Focus a reply and scroll it"),
      pair(
        "Ctrl T / Ctrl Y",
        "Highlight unique words or copy the focused reply",
      ),
      pair("Ctrl R", "Retry only failed or interrupted replies"),
      pair("F2", "Choose a different model B"),
      ...connection,
      "",
      tint("  sloth compare --profile Sequoia --emacs"),
    ].join("\n");
  return [
    mast("STUDIO", "Choose a saved server or add a new one."),
    pair("sloth endpoint", "Pick a Studio server, then a model"),
    pair("sloth endpoint list", "List saved and suggested servers · --json"),
    pair("sloth watch", "Reconnect to live training or inspect a saved job"),
    pair("sloth finetune", "Plan and review a new training job"),
    pair("sloth compare", "Choose models A and B for a shared prompt"),
    pair(
      "sloth watch --json",
      "One current snapshot · --job <id> for a specific run",
    ),
    pair(
      "sloth watch --follow",
      "Stream changes as JSON lines until the run ends",
    ),
    pair("sloth crt endpoint", "Open the same picker in a CRT window"),
    "",
    pair("Enter", "Connect and read the model list"),
    pair("A / E / D", "Add, edit or remove a server"),
    pair("N / W / P", "Fine-tune, watch or compare on the selected server"),
    pair("? or F1", "Search the commands for this screen"),
    pair("F2 / F3", "Switch models or browse the Studio API"),
    pair("F5", "Open shortcuts for models, training, data and media"),
    pair("T / W", "Follow current training or reconnect to the saved run"),
    pair("U / C", "Read run history or browse checkpoints"),
    pair("N / P", "Fine-tune a model or compare two replies"),
    pair("1–4 / Space", "Switch dashboard tabs or pause local updates"),
    pair("X then Y", "Ask Studio to stop this job and save a checkpoint"),
    pair(
      "M / D in history",
      "Resume a stopped run or copy settings into a new one",
    ),
    pair("I / E in checkpoints", "Load for inference or prepare an export"),
    "",
    dim("  Use HTTPS, or localhost:8888 for a local server or SSH tunnel."),
    dim("  Choose no key, UNSLOTH_API_KEY or a key for this connection."),
    ...connection,
  ].join("\n");
}
export function workflowList(term: string, json: boolean) {
  const rows = search(term);
  if (json) return JSON.stringify(rows, null, 2);
  if (!rows.length) return miss(term);
  if (!tty)
    return rows.map((f) => slug(f).padEnd(25) + f.description).join("\n");
  const matches = rows.map((f) => pair(slug(f), f.description));
  return [
    mast(
      "WORKFLOWS",
      rows.length +
        " of " +
        flows.length +
        (term
          ? "   ·   " + cleanText(term)
          : "   ·   search with sloth list <term>"),
    ),
    ...matches,
    "",
    dim("  ↳  ") +
      tint("sloth open " + slug(rows[0])) +
      dim("   ·   ") +
      tint("sloth help " + slug(rows[0])),
    "",
  ].join("\n");
}
export function modelList(term: string, json: boolean) {
  const results = models("chat").filter((m) =>
    (m.name + " " + m.detail).toLowerCase().includes(term.toLowerCase()),
  );
  if (json) return JSON.stringify(results, null, 2);
  if (!tty) return results.map((m) => cleanText(m.value)).join("\n");
  const lines = [
    mast(
      "MODELS",
      results.length + " matches   ·   F2 in a model field to pick one",
    ),
  ];
  for (const local of [true, false]) {
    const list = results.filter((m) => m.detail.startsWith("Local") === local);
    if (list.length)
      lines.push(
        badge(local ? "  ON DISK" : "  HUB PICKS"),
        ...list.map((m) => pair(cleanText(m.name), m.detail, 42)),
        "",
      );
  }
  lines.push(
    dim("  Local files come from SLOTH_MODELS_DIR or ~/.unsloth/models."),
    dim("  Hub picks are suggestions. Browsing downloads nothing."),
    "",
  );
  return lines.join("\n");
}
export function describe(f: Recipe) {
  const cmd = slug(f);
  const lines = [
    mast(f.title.toUpperCase(), f.description),
    pair("Open", "sloth open " + cmd),
  ];
  if (f.command)
    lines.push(
      pair("Example", "sloth " + (recipes[cmd] || cmd)),
      pair("Upstream help", "sloth " + cmd + " --help"),
    );
  if (f.fields.length)
    lines.push(
      "",
      badge("  FIELDS"),
      ...f.fields.map((k) =>
        pair(
          k.replace(/[!?*]$/, ""),
          (required(k) ? "required" : k.endsWith("!") ? "switch" : "optional") +
            (hints[label(k)] ? "   ·   " + hints[label(k)] : ""),
          30,
        ),
      ),
    );
  lines.push(
    "",
    dim("  Preview with sloth --print before running a command."),
    "",
  );
  return lines.join("\n");
}
export const commands = Array.from(
  new Set([
    "tui",
    "endpoint",
    "watch",
    "finetune",
    "compare",
    "--version",
    "crt",
    "open",
    "help",
    "demo",
    "list",
    "models",
    "art",
    "atlas",
    "completion",
    "--print",
    "--help",
    ...flows.flatMap((f) => (f.command ? [f.command.split(" ")[0]] : [])),
  ]),
);
export function completion(shell: string) {
  const top = commands.join(" ");
  const actions = Array.from(
    new Set(flows.map(slug).map((s) => s.split(" ")[0])),
  ).join(" ");
  const flags = flows
    .filter((f) => f.command)
    .map((f) => [
      f.command.split(" ")[0],
      [
        ...f.fields
          .filter((k) => k.startsWith("--"))
          .map((k) => "--" + label(k)),
        "--help",
      ].join(" "),
    ]);
  const map = new Map([
    ...flags,
    ["open", actions],
    ["help", actions + " endpoint watch finetune compare"],
    [
      "crt",
      "tui open demo art endpoint watch finetune compare --snapshot --help",
    ],
    [
      "endpoint",
      "list --json --profile --url --key-env --still --vim --emacs --arrows --help",
    ],
    [
      "watch",
      "--json --follow --profile --job --url --key-env --still --vim --emacs --arrows --help",
    ],
    [
      "finetune",
      "--profile --url --key-env --still --vim --emacs --arrows --help",
    ],
    [
      "compare",
      "--profile --url --key-env --still --vim --emacs --arrows --help",
    ],
    ["tui", "--setup --still --vim --emacs --arrows"],
    [
      "studio",
      "stop update reset-password verify-install run --port --host --api-only --help",
    ],
    ["mcp", "add"],
    ["art", "--still"],
    ["models", "--json"],
    ["list", "--json"],
    ["atlas", "--json"],
    ["completion", "bash zsh fish"],
  ] as [string, string][]);
  if (shell === "fish")
    return [
      "complete -c sloth -n '__fish_use_subcommand' -a '" + top + "'",
      ...Array.from(
        map,
        ([k, v]) =>
          "complete -c sloth -n '__fish_seen_subcommand_from " +
          k +
          "' -a '" +
          v +
          "'",
      ),
    ].join("\n");
  const z = shell === "zsh";
  return [
    "_sloth_complete() {",
    "  local opts='" + top + "'",
    z
      ? '  if (( CURRENT > 2 )); then case "$words[2]" in'
      : '  if (( COMP_CWORD > 1 )); then case "${COMP_WORDS[1]}" in',
    ...Array.from(map, ([k, v]) => "    " + k + ") opts='" + v + "' ;;"),
    "    *) opts='' ;;",
    "  esac; fi",
    z
      ? "  compadd -- ${=opts} || _files"
      : '  COMPREPLY=( $(compgen -W "$opts" -- "${COMP_WORDS[COMP_CWORD]}") )',
    "}",
    z
      ? "compdef _sloth_complete sloth"
      : "complete -o default -F _sloth_complete sloth",
  ].join("\n");
}

// Pre-fill only unambiguous form fields. Keep unknown/repeated options in
// their original order for the backend's version-specific parser.
export function draft(args: string[]) {
  const two =
    args.length >= 2 ? findFlow(args.slice(0, 2).join(" ")) : undefined;
  const flow = two ?? findFlow(args[0] || "");
  if (!flow)
    throw Error(
      args.length
        ? miss(args[0])
        : "Choose a workflow, e.g. sloth open chat. Browse with sloth list.",
    );
  const values: Record<string, string> = {};
  const pos = flow.fields.filter((f) => !f.startsWith("--"));
  let i = two ? 2 : 1;
  for (; i < args.length; i++) {
    const token = args[i];
    if (token.startsWith("-")) {
      const eq = token.indexOf("=");
      const name = eq < 0 ? token : token.slice(0, eq);
      const key = flow.fields.find(
        (f) => f.startsWith("--") && f.replace(/[!*]$/, "") === name,
      );
      if (!key || key in values) break;
      if (key.endsWith("!")) {
        if (eq >= 0) break;
        values[key] = "on";
      } else {
        if (eq < 0 && (!args[i + 1] || args[i + 1].startsWith("--")))
          throw Error(
            "Add a value after " +
              name +
              " or leave it out to edit the field in Sloth.",
          );
        values[key] = eq < 0 ? args[++i] : token.slice(eq + 1);
        if (!values[key].trim())
          throw Error(
            "Empty value for " + name + ". Leave it out to use the default.",
          );
      }
    } else {
      const next = pos.shift();
      if (!next || !token.trim()) break;
      values[next] = token;
    }
  }
  if (i < args.length)
    values.extra = shell(args.slice(i)).slice("unsloth ".length);
  return { flow, values };
}
export function elapsed(ms: number) {
  const secs = Math.floor(ms / 1000);
  if (secs < 1) return Math.round(ms) + " ms";
  if (secs < 60) return (ms / 1000).toFixed(1) + "s";
  return (
    Math.floor(secs / 60) + "m " + String(secs % 60).padStart(2, "0") + "s"
  );
}
export function receipt(command: string, ms: number, dry: boolean) {
  const next: Record<string, string> = {
    train: dry ? "sloth open train" : "sloth list-checkpoints",
    inference: "sloth open chat",
    export: "sloth open inference",
    eval: "sloth open export",
    doctor: "sloth models",
  };
  const label = dry ? "Dry run complete" : "Finished";
  return (
    tint("  ✓  " + label) +
    dim("   ·   " + elapsed(ms)) +
    (next[command] ? dim("   ↳   ") + tint(next[command]) : "")
  );
}
