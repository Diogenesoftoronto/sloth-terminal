import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
export function launchCrt(args: string[]) {
  if (args[0] === "--help" || args[0] === "-h") {
    console.log(
      [
        "  Sloth Terminal  /  CRT",
        "",
        "  sloth crt                     Open the native workspace",
        "  sloth crt endpoint            Choose a Studio connection",
        "  sloth crt watch               Reconnect to a training run",
        "  sloth crt finetune            Plan a remote fine-tune",
        "  sloth crt compare             Compare two models",
        "  sloth crt open train          Edit a training draft",
        "  sloth crt art                 Visit the lake",
        "  sloth crt --snapshot ui.png   Capture a single frame",
        "",
        "  F6  CRT / soft / clear    F11  fullscreen    Ctrl +/-  zoom",
        "  Ctrl Shift V  paste       Ctrl 0  reset zoom",
      ].join("\n"),
    );
    return 0;
  }
  const bundled = import.meta.path.startsWith("/$bunfs/");
  const directory = bundled
    ? dirname(process.execPath)
    : resolve(import.meta.dir, "../dist");
  const native = join(directory, "sloth-crt");
  const opts: string[] = [];
  if (args[0] === "--snapshot") {
    const file = args[1];
    if (!file?.toLowerCase().endsWith(".png") || existsSync(file)) {
      console.error(
        "Choose a new PNG filename, e.g. sloth crt --snapshot sloth.png",
      );
      return 2;
    }
    opts.push("--snapshot", file);
    args = args.slice(2);
  }
  if (!existsSync(native)) {
    console.error(
      "Build the Linux window with bun run build:crt, or use sloth tui in this terminal.",
    );
    return 1;
  }
  if (!args.length || args[0].startsWith("-")) args = ["tui", ...args];
  if (
    ![
      "tui",
      "open",
      "endpoint",
      "endpoints",
      "remote",
      "watch",
      "finetune",
      "compare",
      "art",
      "demo",
    ].includes(args[0]) ||
    args.includes("--help") ||
    args.includes("-h") ||
    (args[0] === "art" && args.includes("--still"))
  ) {
    console.error(
      "Choose a screen with sloth crt tui, endpoint, demo, open or art. Try sloth crt --help.",
    );
    return 2;
  }
  const entry = bundled ? [] : [resolve(process.argv[1])];
  const env = { ...process.env };
  if (opts.length && process.platform === "linux") {
    env.SDL_VIDEODRIVER ??= "offscreen";
    env.EGL_PLATFORM ??= "surfaceless";
  }
  const result = Bun.spawnSync(
    [native, ...opts, "--", process.execPath, ...entry, ...args],
    { env, stdin: "inherit", stdout: "inherit", stderr: "inherit" },
  );
  if (result.success && opts.length) console.log("Saved " + resolve(opts[1]));
  if (!result.success)
    console.error(
      "The native window closed with an error. Use sloth tui for terminal mode.",
    );
  return result.exitCode ?? 1;
}
