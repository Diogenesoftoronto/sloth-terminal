import type { Destination } from "./desk";
import type { Profile } from "./remote";
import { elapsed } from "./guide";
import { flows, type Recipe } from "./model";
import { frameMs } from "./art";
import { studio } from "./atlas";
import { createCliRenderer } from "@opentui/core";
import { prepareRenderer } from "./render-library";
import { join } from "node:path";
import { configDir } from "./remote";
import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  readSync,
  writeSync,
} from "node:fs";
import { spawnSync } from "node:child_process";
import { Session, modes, type Prefs } from "./state";
import { panel, styled, view } from "./view";
import { ink } from "./art";
export async function launch(
  exe: string | null,
  setup: boolean,
  still: boolean,
  mode?: Prefs["mode"],
  entry?: Recipe | "demo" | Destination,
  values: Record<string, string> = {},
  target?: Profile,
  job = "",
) {
  const dir = configDir();
  const path = join(dir, "settings.json");
  let prefs: Prefs = { mode: "Arrows", motion: true },
    first = true;
  try {
    const data = JSON.parse(readFileSync(path, "utf8"));
    if (modes.includes(data.mode) && typeof data.motion === "boolean") {
      prefs = { mode: data.mode, motion: data.motion };
      first = false;
    }
  } catch {}
  if (still) prefs.motion = false;
  if (mode) prefs.mode = mode;
  let timer: ReturnType<typeof setInterval> | undefined;
  let atlas: AbortController | undefined;
  await prepareRenderer();
  const r = await createCliRenderer({
    backgroundColor: ink,
    useMouse: false,
    exitOnCtrlC: false,
    onDestroy: () => {
      clearInterval(timer);
      atlas?.abort();
    },
  });
  const save = (p: Prefs) => {
    try {
      mkdirSync(dir, { recursive: true, mode: 0o700 });
      writeFileSync(path, JSON.stringify(p) + "\n", { mode: 0o600 });
    } catch {
      s.message = "Could not save preferences to " + path;
    }
  };
  function run(a: string[]) {
    r.suspend();
    try {
      const begin = performance.now();
      const result = spawnSync(exe!, a, { stdio: "inherit" });
      const finished = performance.now();
      const status =
        result.error?.message ??
        (result.signal
          ? "Stopped by " + result.signal
          : "Exit code " + result.status);
      process.stdout.write(
        "\n  " + status + "  ·  Press Enter to return to Unsloth ",
      );
      const byte = Buffer.alloc(1);
      while (
        readSync(0, byte, 0, 1, null) &&
        byte[0] !== 10 &&
        byte[0] !== 13
      ) {}
      return (
        (result.status === 0 ? "✓  " : "") +
        status +
        "  ·  " +
        elapsed(finished - begin)
      );
    } catch (e) {
      return (e as Error).message;
    } finally {
      r.resume();
    }
  }
  const s = new Session(
    prefs,
    exe,
    first || setup,
    save,
    run,
    (printed) => {
      r.destroy();
      if (printed) {
        const fd = Number(process.env.SLOTH_CRT_PRINT_FD);
        if (process.env.SLOTH_CRT === "1" && Number.isInteger(fd) && fd > 2) {
          try {
            writeSync(fd, printed + "\n");
            return;
          } catch {}
        }
        process.stdout.write(printed + "\n");
      }
    },
    (cmd) => r.copyToClipboardOSC52(cmd),
  );
  const starsPath = join(dir, "favorites.json");
  try {
    const favorites = JSON.parse(readFileSync(starsPath, "utf8"));
    if (Array.isArray(favorites))
      s.stars = new Set(favorites.filter((x) => typeof x === "string"));
  } catch {}
  s.saveStars = (items) => {
    try {
      mkdirSync(dir, { recursive: true, mode: 0o700 });
      writeFileSync(starsPath, JSON.stringify(items) + "\n", { mode: 0o600 });
    } catch {
      s.message = "Favorites are available for this session only.";
    }
  };
  s.desk.init(dir);
  const remote = typeof entry === "string" && entry !== "demo";
  if (remote) {
    s.go("home");
    s.desk.open(entry, job);
    if (target) s.desk.openProfile(target);
  } else if (entry === "demo") s.example();
  else if (entry) {
    s.home = flows.indexOf(entry);
    s.go("form");
    Object.assign(s.values, values);
    if (Object.keys(values).length)
      s.message = "Draft loaded   ·   R to review   ·   Nothing has run";
  }
  const box = panel(r, s, r.width, r.height);
  r.root.add(box);
  let frame = 0;
  function paint() {
    if (r.isDestroyed) return;
    box.width = r.width;
    box.height = r.height;
    box.content = styled(view(s, r.width, r.height, frame));
  }
  s.desk.repaint = paint;
  r.on("resize", paint);
  r.keyInput.on("keypress", (k) => {
    if (
      k.name === "f3" &&
      s.page === "home" &&
      !s.searching &&
      !s.desk.active
    ) {
      if (atlas) return;
      const request = new AbortController();
      atlas = request;
      s.message = "Reading local Studio API…";
      paint();
      studio(request.signal)
        .then((data) => {
          if (!request.signal.aborted) s.openAtlas(data);
        })
        .catch(() => {
          if (!request.signal.aborted)
            s.message = "Start Studio locally or set SLOTH_STUDIO_PORT.";
        })
        .finally(() => {
          if (atlas === request) {
            atlas = undefined;
            paint();
          }
        });
      return;
    }
    atlas?.abort();
    atlas = undefined;
    if (
      !s.desk.active &&
      ["home", "motion", "ready"].includes(s.page) &&
      !s.searching &&
      k.name === "f" &&
      !k.ctrl
    )
      s.spark = frame;
    const was = s.page;
    s.key(k);
    if (remote && !s.desk.active && !r.isDestroyed) return s.exit();
    if (was === "ready" && s.page === "home") s.spark = frame;
    paint();
  });
  r.keyInput.on("paste", (e) => {
    s.insert(new TextDecoder().decode(e.bytes));
    paint();
  });
  timer = setInterval(() => {
    if (
      (s.page === "motion" && !s.desk.active ? s.index === 0 : prefs.motion) &&
      (s.desk.active
        ? s.desk.busy ||
          (!s.desk.menu &&
            !s.desk.request &&
            !s.desk.wizard &&
            !s.desk.tuning &&
            s.desk.screen === "models" &&
            r.height >= 21 &&
            (s.desk.compare
              ? s.desk.compare.stage === "prompt" &&
                !s.desk.compare.tuning &&
                !s.desk.compare.prompt
              : !s.desk.searching && r.height - s.desk.choices.length >= 21)) ||
          (!!s.desk.wizard &&
            !s.desk.wizard.editing &&
            ["model", "data"].includes(s.desk.wizard.stage)) ||
          (s.desk.screen === "training" &&
            !s.desk.monitor?.paused &&
            !s.desk.monitor?.data.archived) ||
          (["endpoints", "edit"].includes(s.desk.screen) && r.height >= 22)
        : (["home", "keys", "motion", "ready"].includes(s.page) &&
            r.height >= 23) ||
          (["form", "models"].includes(s.page) &&
            r.width >= 94 &&
            r.height >= 25 &&
            !s.editing))
    ) {
      frame++;
      paint();
    }
  }, frameMs);
}
