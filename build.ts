export {};
// OpenTUI's Linux entry point references both libc variants. Only bundle the
// native package that Bun installed for the current host.
const alternate =
  process.platform === "linux"
    ? (
        process.report?.getReport() as {
          header?: { glibcVersionRuntime?: string };
        }
      )?.header?.glibcVersionRuntime
      ? "-musl"
      : ""
    : null;
const external =
  alternate === null
    ? []
    : ["--external", "@opentui/core-linux-" + process.arch + alternate];
const result = Bun.spawnSync(
  [
    process.execPath,
    "build",
    "src/cli.ts",
    "--compile",
    "--no-compile-autoload-dotenv",
    "--no-compile-autoload-bunfig",
    "--outfile",
    process.platform === "win32" ? "dist/sloth.exe" : "dist/sloth",
    "--loader",
    ".openui:text",
    ...external,
  ],
  { stdout: "inherit", stderr: "inherit" },
);
process.exit(result.exitCode);
