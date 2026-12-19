import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { createHash } from "node:crypto";

if (process.platform !== "linux" || process.arch !== "x64")
  throw Error("Run the Linux x64 packaging step on its target host.");
const packageFile = (dir: string) =>
  JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
const archive = "sloth-terminal-linux-x64.tar.gz";
const dest = resolve("dist", archive);
const stage = mkdtempSync(resolve("dist", "stage-"));
const folder = join(stage, "sloth-terminal");
const notices = join(folder, "notices");

try {
  mkdirSync(join(folder, "bin"), { recursive: true });
  mkdirSync(notices);
  for (const tool of ["sloth", "sloth-crt", "sloth-filter"]) {
    if (!existsSync(join("dist", tool)))
      throw Error("Build the launcher and native tools before packaging.");
    copyFileSync(join("dist", tool), join(folder, "bin", tool));
  }
  copyFileSync("packaging/README.md", join(folder, "README.md"));
  copyFileSync("LICENSE", join(folder, "LICENSE"));
  copyFileSync("packaging/Bun-LICENSE.md", join(notices, "Bun-LICENSE.md"));
  copyFileSync("native/LICENSE.libvterm", join(notices, "libvterm-LICENSE"));
  const dependencies = new Set([
    ...Object.keys(packageFile(".").dependencies),
    "@opentui/core-linux-x64",
  ]);
  const versions = ["Bun " + Bun.version, "libvterm 0.3.3"];
  for (const name of dependencies) {
    const source = join("node_modules", name);
    const info = packageFile(source);
    versions.push(name + " " + info.version);
    for (const dep of Object.keys(info.dependencies ?? {}))
      dependencies.add(dep);
    const files = readdirSync(source).filter((f) =>
      /^(license|copying|notice|authors|patents)/i.test(f),
    );
    if (!files.length) throw Error("Missing license for " + name);
    const directory = join(notices, name.replace("/", "-"));
    mkdirSync(directory);
    for (const file of files)
      copyFileSync(join(source, file), join(directory, file));
  }
  writeFileSync(join(notices, "versions.txt"), versions.join("\n") + "\n");
  const tar = Bun.spawnSync(
    [
      "tar",
      "--sort=name",
      "--owner=0",
      "--group=0",
      "--numeric-owner",
      "-czf",
      archive,
      "sloth-terminal",
    ],
    { cwd: stage, stderr: "inherit" },
  );
  if (!tar.success) throw Error("Could not create archive.");
  renameSync(join(stage, archive), dest);
  const hash = createHash("sha256").update(readFileSync(dest)).digest("hex");
  writeFileSync(dest + ".sha256", hash + "  " + archive + "\n");
  console.log("✓  " + dest);
} finally {
  rmSync(stage, { recursive: true, force: true });
}
