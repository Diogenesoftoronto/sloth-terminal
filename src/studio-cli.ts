import { parse } from "@bomb.sh/args";
import { Bookmarks } from "./bookmarks";
import {
  configDir,
  errorMessage,
  loadProfiles,
  profile,
  StudioClient,
  StudioError,
  type Profile,
} from "./remote";
import {
  readHardware,
  readTraining,
  routeId,
  running,
  type Hardware,
  type Training,
} from "./training";
import { Monitor } from "./watch";
import type { Destination } from "./desk";
import type { Prefs } from "./state";
import { cleanText, nearest } from "./guide";

export const remoteCommands = ["endpoint", "watch", "finetune", "compare"];
export function endpointList(json: boolean) {
  const { profiles, recent, warning } = loadProfiles();
  if (warning) console.error(warning);
  const bookmarks = new Bookmarks(configDir());
  const rows = profiles.map((p) => ({
    ...p,
    recent: recent === p.url,
    watch: bookmarks.read(p.url),
  }));
  return json
    ? JSON.stringify(rows, null, 2)
    : rows
        .map((p) =>
          [
            (p.recent ? "● " : "  ") + p.name.padEnd(18),
            p.url,
            p.auth,
            p.watch ? "↩  " + p.watch.job : "",
          ]
            .filter(Boolean)
            .join("   "),
        )
        .join("\n");
}

export function resolveProfile(name: string): Profile {
  const { profiles } = loadProfiles();
  const matches = profiles.filter((p) => p.name === name || p.url === name);
  if (matches.length > 1)
    throw new StudioError(
      "More than one profile matches. Use its exact URL with --profile.",
    );
  if (!matches.length)
    throw new StudioError(
      "Unknown profile. Use sloth endpoint list to see saved names and addresses.",
    );
  return matches[0];
}

export function studioOptions(verb: Destination, args: string[]) {
  const output =
    verb === "watch" && (args.includes("--json") || args.includes("--follow"));
  const bool = output
    ? ["json", "follow", "key-env"]
    : ["still", "vim", "emacs", "arrows", "key-env"];
  const fields = ["profile", "url"];
  if (verb === "watch") fields.push("job");
  const allowed = [...bool, ...fields].map((f) => "--" + f);
  const seen = new Set<string>();
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (!allowed.includes(arg)) {
      const tip = nearest(arg, allowed);
      throw new StudioError(
        "Unknown option “" +
          cleanText(arg) +
          "”. " +
          (tip
            ? "Did you mean " + tip + "?"
            : "See sloth " + verb + " --help."),
      );
    }
    if (seen.has(arg)) throw new StudioError("Choose " + arg + " only once.");
    seen.add(arg);
    if (
      fields.includes(arg.slice(2)) &&
      (!args[++i]?.trim() || args[i].startsWith("--"))
    )
      throw new StudioError("Add a value after " + arg + ".");
  }
  const opts = parse(args, { boolean: bool, string: fields });
  const keys: Prefs["mode"][] = [];
  if (opts.vim) keys.push("Vim");
  if (opts.emacs) keys.push("Emacs");
  if (opts.arrows) keys.push("Arrows");
  if (keys.length > 1) throw new StudioError("Choose one keymap.");
  if (opts.url && opts.profile)
    throw new StudioError("Choose --url or --profile.");
  if (opts["key-env"] && !opts.url && !opts.profile)
    throw new StudioError(
      "Name a --profile or --url to receive UNSLOTH_API_KEY.",
    );
  let target = opts.profile ? resolveProfile(String(opts.profile)) : undefined;
  if (opts.url)
    target = { ...profile(String(opts.url), "", "none"), source: "command" };
  if (opts["key-env"] && target)
    target = { ...target, auth: "environment", source: "command" };
  if (opts.job) routeId(String(opts.job));
  return {
    output,
    mode: keys[0],
    still: !!opts.still,
    target,
    follow: !!opts.follow,
    job: opts.job ? String(opts.job) : "",
  };
}

export async function watchOutput(options: ReturnType<typeof studioOptions>) {
  const { profiles, recent } = loadProfiles();
  const target =
    options.target || profiles.find((p) => p.url === recent) || profiles[0];
  if (!target) throw new StudioError("Choose a server with sloth endpoint.");
  if (target.auth === "session")
    throw new StudioError(
      "Use sloth watch for a private sign-in, or pass --profile with --key-env.",
    );
  const client = new StudioClient(target);
  const timeout = AbortSignal.timeout(15000);
  const [data, hardware] = await Promise.all([
    readTraining(client, timeout, options.job),
    readHardware(client, timeout).catch(() => undefined),
  ]);
  const report = (run: Training, hw?: Hardware) => {
    // A follower can attach just after the last step. Use the same compact
    // record for that case as for the last update of a running job.
    const { history, steps, rates, gradients, evaluations, ...sample } = run;
    return JSON.stringify({
      server: target.url,
      training: options.follow ? sample : run,
      hardware: run.archived ? undefined : (hw ?? null),
    });
  };
  if (!options.follow || data.archived || (data.job && !running(data))) {
    console.log(report(data, hardware));
    return;
  }
  // Compact follow mode emits one JSON record per distinct change.
  let previous = "",
    warning = "",
    closed = false;
  const { promise, resolve } = Promise.withResolvers<void>();
  const changed = () => {
    if (closed) return;
    const row = report(monitor.data, monitor.hardware);
    if (row !== previous) {
      console.log(row);
      previous = row;
    }
    if (monitor.warning && monitor.warning !== warning)
      console.error(monitor.warning);
    warning = monitor.warning;
    if (
      monitor.paused ||
      monitor.data.archived ||
      (!!monitor.data.job && !running(monitor.data))
    )
      resolve();
  };
  const monitor = new Monitor(data, changed);
  monitor.hardware = hardware;
  const finish = () => resolve();
  process.once("SIGINT", finish);
  process.once("SIGTERM", finish);
  const keepAlive = setInterval(() => {}, 60000);
  try {
    monitor.start(client);
    await promise;
    if (monitor.paused && monitor.warning) process.exitCode = 1;
  } finally {
    closed = true;
    clearInterval(keepAlive);
    process.off("SIGINT", finish);
    process.off("SIGTERM", finish);
    monitor.close();
  }
}

export async function remoteEntry(
  verb: Destination,
  rest: string[],
  exe: string | null,
) {
  if (verb === "endpoint" && rest[0] === "list") {
    if (rest.slice(1).some((arg) => arg !== "--json"))
      throw new StudioError(
        "Try sloth endpoint list or sloth endpoint list --json.",
      );
    console.log(endpointList(rest.includes("--json")));
    return;
  }
  const opts = studioOptions(verb, rest);
  if (opts.output) {
    try {
      await watchOutput(opts);
    } catch (e) {
      console.error(errorMessage(e));
      process.exitCode = 1;
    }
    return;
  }
  if (!process.stdin.isTTY || !process.stdout.isTTY)
    throw new StudioError(
      "Open sloth " + verb + " in a terminal. See sloth " + verb + " --help.",
    );
  const { launch } = await import("./tui");
  await launch(
    exe,
    false,
    opts.still,
    opts.mode,
    verb,
    {},
    opts.target,
    opts.job,
  );
}
