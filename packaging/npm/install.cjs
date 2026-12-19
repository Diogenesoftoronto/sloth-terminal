// This tiny npm package and its checksums ship with the matching GitHub release.
const { createHash } = require("node:crypto");
const fs = require("node:fs");
const { join } = require("node:path");
const { spawnSync } = require("node:child_process");
const { version } = require("./package.json");
const manifest = require("./checksums.json");
const windows = process.platform === "win32";
const platform = (windows ? "windows" : process.platform) + "-" + process.arch;
const name = "sloth-terminal-" + platform + (windows ? ".zip" : ".tar.gz");
const target = join(__dirname, "sloth-terminal");
const executable = join(target, "bin", windows ? "sloth.exe" : "sloth");

async function install() {
  if (fs.existsSync(executable)) return executable;
  if (!manifest[name]) throw Error("No Sloth build for " + platform + ".");
  if (typeof fetch !== "function")
    throw Error("Install Node 18 or newer first.");
  const stage = fs.mkdtempSync(join(__dirname, ".install-"));
  try {
    const base =
      "https://github.com/Diogenesoftoronto/sloth-terminal/releases/download/v";
    const response = await fetch(base + version + "/" + name, {
      signal: AbortSignal.timeout(180000),
    });
    if (!response.ok)
      throw Error("Download failed with HTTP " + response.status);
    const bytes = Buffer.from(await response.arrayBuffer());
    if (createHash("sha256").update(bytes).digest("hex") !== manifest[name])
      throw Error("Checksum mismatch for " + name + ".");
    const archive = join(stage, name);
    fs.writeFileSync(archive, bytes);
    const result = spawnSync(
      windows ? "tar.exe" : "tar",
      ["-xf", archive, "-C", stage],
      { stdio: "inherit" },
    );
    if (result.error || result.status !== 0)
      throw Error(
        "Could not extract the Sloth build. Check that tar is installed.",
      );
    const root = join(stage, "sloth-terminal");
    const check = spawnSync(
      join(root, "bin", windows ? "sloth.exe" : "sloth"),
      ["--version"],
      { encoding: "utf8" },
    );
    if (check.status !== 0 || check.stdout.trim() !== "sloth " + version)
      throw Error(
        "Could not start Sloth on " +
          platform +
          ". Linux builds require glibc.",
      );
    try {
      fs.renameSync(root, target);
    } catch (error) {
      if (!fs.existsSync(executable)) throw error;
    }
    return executable;
  } finally {
    fs.rmSync(stage, { recursive: true, force: true });
  }
}
function fail(error) {
  console.error("Sloth · " + error.message);
  process.exitCode = 1;
}
module.exports = { install, fail };
if (require.main === module) install().catch(fail);
