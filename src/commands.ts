import type { Desk } from "./desk";
import { direction, InputLine } from "./input";
import type { Key } from "./state";
import { running } from "./training";

type Action = { key: string; title: string; detail: string };
export function commands(d: Desk) {
  const actions: Action[] = [];
  const add = (key: string, title: string, detail: string) =>
    actions.push({ key, title, detail });
  const { screen, current, monitor } = d;
  if (screen === "endpoints") {
    if (current) {
      const start = {
        endpoint: "Connect",
        finetune: "Fine-tune a model",
        watch: "Watch training",
        compare: "Compare models",
      };
      add("return", start[d.destination], current.name);
      if (d.destination !== "endpoint")
        add("f2", "Model picker", "Connect for chat or Studio actions");
      if (d.destination !== "finetune")
        add("n", start.finetune, "Choose data and plan training");
      if (d.destination !== "watch")
        add(
          "w",
          start.watch,
          d.marks.has(current.url)
            ? "Reconnect to the saved run"
            : "Follow the current job",
        );
      if (d.destination !== "compare")
        add("p", start.compare, "Choose the first model in a pair");
      add("e", "Edit connection", "Address, name and authentication");
    }
    add("a", "Add endpoint", "Local Studio or a remote server");
    if (current && !current.source)
      add("d", "Forget endpoint", "Remove this saved profile");
    return actions;
  }
  const selected = d.choices[d.row];
  if (screen === "models") {
    if (selected) {
      add(
        "return",
        d.pickingA ? "Choose model A" : "Start a chat",
        selected.name,
      );
      add("p", "Compare models", "Two replies to the same prompt");
    }
    add("i", "Load for inference", "Review a model ID or path");
  } else if (screen === "checkpoints" && selected) {
    add("i", "Load for inference", "Open this checkpoint in Studio");
    add("e", "Prepare for export", "Select GGUF, LoRA or merged weights next");
    add("return", "Copy checkpoint path", selected.value);
  } else if (selected && (screen === "directory" || screen === "actions")) {
    add("return", "Open selection", selected.name);
  } else if (selected && screen === "history") {
    add("return", "Inspect this run", selected.name);
  }
  if (screen === "training" && monitor) {
    if (!monitor.data.archived)
      add(
        "space",
        monitor.paused ? "Resume watching" : "Pause the display",
        "Training continues on the server",
      );
    add("1", "Overview", "Loss curve, rate and time remaining");
    add("2", "Events", "Steps, warnings and Studio messages");
    add("3", "Devices", "Temperature, utilization and VRAM");
    add("4", "Metrics", "Training and validation curves");
    if (
      running(monitor.data) &&
      monitor.data.job &&
      !monitor.stopping &&
      !monitor.data.archived
    )
      add("x", "Stop and save", "Review before stopping the current run");
  }
  if (
    (screen === "history" && selected) ||
    (screen === "training" && monitor?.data.job)
  ) {
    if (
      (selected && "resumable" in selected && selected.resumable) ||
      (monitor && /^(stopped|error|failed)$/.test(monitor.data.phase))
    )
      add("m", "Resume training", "Check for saved trainer state");
    add("d", "Duplicate settings", "Prepare a fresh run");
  }
  add("n", "Fine-tune a model", "Choose data, preview tokens and plan memory");
  if (screen !== "training") add("t", "Live training", "Watch the active job");
  if (d.marks.has(current.url))
    add("w", "Reconnect", "Open your last watched run");
  if (screen !== "history")
    add("u", "Training history", "Inspect a run or reuse its settings");
  if (!["directory", "checkpoints"].includes(screen))
    add("c", "Checkpoints", "Load, export or copy a saved path");
  if (screen !== "models")
    add("f2", "Model picker", "Choose a chat or comparison model");
  if (screen !== "actions")
    add("f5", "Studio actions", "Models, training, data, media and more");
  if (screen !== "directory")
    add("f3", "Studio API", "Every operation advertised by this server");
  add("r", "Refresh", "Get the latest information");
  return actions;
}

export class CommandMenu {
  row = 0;
  query = new InputLine("", 80);
  constructor(private actions: Action[]) {}
  get matches() {
    const words = this.query.value.toLowerCase().trim().split(/\s+/);
    return this.actions.filter((a) =>
      words.every((word) =>
        [a.title, a.detail, a.key].join(" ").toLowerCase().includes(word),
      ),
    );
  }
  insert(value: string) {
    this.query.insert(value);
    this.row = 0;
  }
  key(k: Key): Key | "close" | undefined {
    // The filter has text focus even before the first character. Plain h,
    // j, k, l and g must be searchable in Vim just like any other letters.
    const { next, up } = direction(k, "Emacs");
    const matches = this.matches;
    const n = k.name;
    if (
      n === "escape" ||
      (k.ctrl && n === "g") ||
      k.sequence === "?" ||
      n === "f1"
    )
      return "close";
    if (n === "return") {
      const action = matches[this.row];
      if (action) return { name: action.key, sequence: action.key };
      return;
    }
    if (next || up) {
      if (matches.length)
        this.row = (this.row + (up ? -1 : 1) + matches.length) % matches.length;
    } else if (k.sequence !== "/" || this.query.value) {
      const before = this.query.value;
      this.query.key(k);
      if (this.query.value !== before) this.row = 0;
    }
  }
}
