#!/usr/bin/env bun
import { remoteCommands, remoteEntry } from "./studio-cli";
import type { Destination } from "./desk";
import metadata from "../package.json";
import { parse } from "@bomb.sh/args";
import { spawnSync } from "node:child_process";
import { shell } from "./model";
import { studio, overview } from "./atlas";
import { frameMs, sky } from "./art";
const argv = process.argv.slice(2);
const [requested, ...rest] = argv;
const verb = ["endpoints", "remote"].includes(requested)
  ? "endpoint"
  : requested;
const exe = Bun.which(process.env.UNSLOTH_BIN || "unsloth");
import {
  draft,
  receipt,
  guide,
  endpointGuide,
  cleanText,
  commands,
  completion,
  describe,
  findFlow,
  miss,
  modelList,
  nearest,
  workflowList,
} from "./guide";
function die(message: string, code = 2): never {
  console.error(message);
  process.exit(code);
}
let last: string[] = [];
let spark = -100,
  paused = false;
function draw(frame: number) {
  const cols = process.stdout.columns || 81;
  const rows = process.stdout.rows || 25;
  const animated =
    process.stdout.isTTY &&
    process.stdin.isTTY &&
    verb === "art" &&
    !rest.includes("--still");
  const color =
    process.stdout.isTTY &&
    process.env.NO_COLOR === undefined &&
    process.env.TERM !== "dumb";
  const width = Math.min(verb === "art" ? 164 : 102, Math.max(1, cols - 1));
  const height =
    verb === "art" && process.stdout.isTTY
      ? Math.max(1, Math.min(42, rows - 2))
      : undefined;
  const scene = sky(
    width,
    frame,
    rows > 17 && verb === "art",
    height,
    frame - spark,
  );
  const left = " ".repeat(Math.floor((cols - width) / 2));
  const top = 1 + Math.max(0, Math.floor((rows - scene.length - 1) / 2));
  const ansi = (hex: string, channel: number) => {
    const n = parseInt(hex.slice(1), 16);
    return (
      "\x1b[" +
      channel +
      ";2;" +
      [n >> 16, (n >> 8) & 255, n & 255].join(";") +
      "m"
    );
  };
  const lines = scene.map((row) => {
    let line = left,
      fg = "",
      bg = "";
    for (const [str, c, b] of row) {
      if (!color) {
        const ramp = " .:-=+*#%█";
        const v = parseInt((c || "#000000").slice(1), 16);
        const light =
          (v >> 16) * 0.3 + ((v >> 8) & 255) * 0.6 + (v & 255) * 0.1;
        line += str.replace(/[█▀]/g, ramp[Math.floor(light / 25.6)]);
        continue;
      }
      if (c && fg !== c) {
        line += ansi(c, 38);
        fg = c;
      }
      if (b && bg !== b) {
        line += ansi(b, 48);
        bg = b;
      }
      line += str;
    }
    return line + (color ? "\x1b[0m" : "");
  });
  if (!animated) {
    console.log(lines.join("\n"));
    return;
  }
  const hint =
    cols > 54
      ? "SPACE " +
        (paused ? "play" : "pause") +
        "    F fireflies    ← → step    Q close"
      : "SPACE " + (paused ? "play" : "pause") + "   F glow   Q close";
  lines.push(
    " ".repeat(Math.max(0, Math.floor((cols - hint.length) / 2))) +
      hint.slice(0, Math.max(1, cols - 1)),
  );
  let output = last.length ? "" : "\x1b[2J";
  lines.forEach((l, i) => {
    if (l !== last[i]) output += "\x1b[" + (top + i) + ";1H" + l + "\x1b[K";
  });
  last = lines;
  if (output) process.stdout.write(output);
}

if (verb === "--version" || verb === "-V") {
  console.log("sloth " + metadata.version);
} else if (
  (remoteCommands.includes(verb) &&
    rest.some((x) => x === "--help" || x === "-h")) ||
  (["help", "-h", "--help"].includes(verb) &&
    [...remoteCommands, "endpoints", "remote"].includes(rest[0]))
) {
  console.log(endpointGuide(remoteCommands.includes(verb) ? verb : rest[0]));
} else if (remoteCommands.includes(verb)) {
  try {
    await remoteEntry(verb as Destination, rest, exe);
  } catch (e) {
    die((e as Error).message);
  }
} else if (
  ["help", "--help", "-h"].includes(verb) ||
  (verb === undefined && !process.stdout.isTTY)
) {
  const word = rest.join(" ").trim();
  if (word) {
    const f = findFlow(word);
    if (!f) die(miss(word));
    console.log(describe(f));
  } else console.log(guide(exe));
} else if (verb === "list" || verb === "models") {
  const args = parse(rest, { boolean: ["json"] });
  const term = rest
    .filter((x) => x !== "--json")
    .join(" ")
    .trim();
  console.log(
    (verb === "list" ? workflowList : modelList)(term, Boolean(args.json)),
  );
} else if (verb === "crt") {
  const { launchCrt } = await import("./crt");
  process.exit(launchCrt(rest));
} else if (verb === "completion") {
  if (rest.length !== 1 || !["bash", "zsh", "fish"].includes(rest[0]))
    die("Choose a shell with sloth completion bash, zsh or fish.");
  console.log(completion(rest[0]));
} else if (verb === "open" || verb === "demo") {
  if (verb === "demo" && rest.length)
    die("Use sloth demo on its own, or sloth open train with your own flags.");
  let entry;
  try {
    entry = verb === "demo" ? undefined : draft(rest);
  } catch (e) {
    die((e as Error).message);
  }
  if (!process.stdout.isTTY || !process.stdin.isTTY)
    die(
      "Open a terminal for the interactive form. Try sloth help " +
        (entry?.flow.command || "train") +
        " for a text guide.",
    );
  const { launch } = await import("./tui");
  await launch(
    exe,
    false,
    false,
    undefined,
    entry?.flow ?? "demo",
    entry?.values,
  );
} else if (verb === "atlas") {
  const opts = parse(rest, { boolean: ["json"] });
  const query = opts._.join(" ").toLowerCase();
  try {
    const rows = await studio();
    const results = rows.filter((r) =>
      (r.name + " " + r.detail + " " + r.value).toLowerCase().includes(query),
    );
    if (opts.json) console.log(JSON.stringify(results, null, 2));
    else if (query)
      console.log(
        results.map((r) => r.name.padEnd(38) + " " + r.value).join("\n"),
      );
    else {
      const groups = overview(rows);
      console.log(
        "Studio API   /   " +
          groups.length +
          " groups   /   " +
          rows.length +
          " operations\n",
      );
      const cols = Math.max(
        1,
        Math.min(3, Math.floor((process.stdout.columns || 96) / 30)),
      );
      for (let i = 0; i < groups.length; i += cols)
        console.log(
          groups
            .slice(i, i + cols)
            .map(
              (r) =>
                r.name.padEnd(20) +
                r.detail.split(" ")[0].padStart(3) +
                "       ",
            )
            .join(""),
        );
    }
  } catch {
    die("Start Studio locally and set SLOTH_STUDIO_PORT if needed.", 1);
  }
} else if (["art", "tui"].includes(verb) || !verb) {
  const opts = parse(rest, {
    boolean: ["setup", "still", "vim", "emacs", "arrows"],
  });
  const allowed =
    verb === "art"
      ? ["--still"]
      : ["--setup", "--still", "--vim", "--emacs", "--arrows"];
  const bad = rest.find((a) => !allowed.includes(a));
  if (bad) {
    const tip = nearest(bad, allowed);
    die(
      "Unknown option “" +
        cleanText(bad) +
        "”. " +
        (tip
          ? "Did you mean " + tip + "?"
          : "Try " + allowed.join(" or ") + "."),
    );
  }
  if (verb === "art") {
    if (opts.still || !process.stdout.isTTY || !process.stdin.isTTY) draw(12);
    else {
      let frame = 0;
      process.stdout.write("\x1b[?1049h\x1b[?25l");
      const stop = () => {
        if (process.stdin.isTTY) process.stdin.setRawMode(false);
        process.stdout.write("\x1b[0m\x1b[?25h\x1b[?1049l");
        process.exit(0);
      };
      process.on("SIGINT", stop);
      process.on("SIGTERM", stop);
      if (process.stdin.isTTY) {
        process.stdin.setRawMode(true);
        process.stdin.on("data", (key) => {
          const input = key.toString();
          if (input === " ") paused = !paused;
          else if (input === "f" || input === "F") {
            spark = frame;
            paused = false;
          } else if (input === "\x1b[C" || input === "\x1b[D") {
            paused = true;
            frame = Math.max(0, frame + (input.endsWith("C") ? 1 : -1));
          } else if (["q", "Q", "\x03", "\x1b"].includes(input)) return stop();
          else return;
          draw(frame);
        });
      }
      process.stdout.on("resize", () => {
        last = [];
        draw(frame);
      });
      draw(frame);
      setInterval(() => {
        if (!paused && !process.stdout.writableNeedDrain) draw(++frame);
      }, frameMs);
    }
  } else {
    if (!process.stdin.isTTY || !process.stdout.isTTY)
      die("An interactive terminal is required. Use sloth --help.");
    if ([opts.vim, opts.emacs, opts.arrows].filter(Boolean).length > 1)
      die("Choose one keymap.");
    const { launch } = await import("./tui");
    await launch(
      exe,
      !!opts.setup,
      !!opts.still,
      opts.vim
        ? "Vim"
        : opts.emacs
          ? "Emacs"
          : opts.arrows
            ? "Arrows"
            : undefined,
    );
  }
} else if (verb === "--print") console.log(shell(rest));
else {
  if (!exe && verb !== "--" && !commands.includes(verb)) {
    const suggestion = nearest(verb, commands);
    if (suggestion)
      die("Did you mean sloth " + suggestion + "? Try sloth --help.", 127);
  }
  if (!exe)
    die(
      "Unsloth not found. Install Unsloth or set UNSLOTH_BIN to its executable.\nhttps://unsloth.ai/docs/get-started",
      127,
    );
  const started = performance.now();
  const result = spawnSync(exe, verb === "--" ? rest : argv, {
    stdio: "inherit",
  });
  if (result.error) die(result.error.message, 126);
  if (
    process.stdout.isTTY &&
    process.stderr.isTTY &&
    process.stdin.isTTY &&
    verb !== "--" &&
    process.env.TERM !== "dumb" &&
    !process.env.SLOTH_QUIET &&
    !argv.some((a) => ["-h", "--help", "--json", "--silent", "-q"].includes(a))
  ) {
    if (
      result.status === 0 &&
      ["train", "inference", "export", "eval", "doctor"].includes(verb)
    )
      console.error(
        receipt(verb, performance.now() - started, rest.includes("--dry-run")),
      );
    if (result.status === 2) {
      const tip = !commands.includes(verb) ? nearest(verb, commands) : null;
      if (tip) console.error("  ↳  Did you mean sloth " + tip + "?");
      else if (findFlow(verb))
        console.error(
          "  ↳  sloth help " + verb + "   ·   See examples and flags",
        );
    }
  }
  process.exit(result.status ?? (result.signal === "SIGINT" ? 130 : 1));
}
