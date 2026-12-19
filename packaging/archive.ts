import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { createHash } from "node:crypto";

const packageFile = (dir: string) =>
  JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
export const digest = (file: string) =>
  createHash("sha256").update(readFileSync(file)).digest("hex");
export function run(args: string[], cwd: string) {
  const result = Bun.spawnSync(args, {
    cwd,
    stdout: "inherit",
    stderr: "inherit",
  });
  if (!result.success) throw Error("Failed to run " + args[0] + " " + args[1]);
}
export function archive(
  platform: string,
  binary: string,
  modules: string,
  output: string,
) {
  const windows = platform.startsWith("windows-");
  const crt = platform === "linux-x64";
  const name = "sloth-terminal-" + platform + (windows ? ".zip" : ".tar.gz");
  const dest = resolve(output, name);
  const stage = mkdtempSync(join(tmpdir(), "sloth-archive-"));
  const folder = join(stage, "sloth-terminal");
  const notices = join(folder, "notices");
  try {
    mkdirSync(join(folder, "bin"), { recursive: true });
    mkdirSync(notices);
    copyFileSync(binary, join(folder, "bin", windows ? "sloth.exe" : "sloth"));
    if (crt)
      for (const tool of ["sloth-crt", "sloth-filter"]) {
        if (!existsSync(join("dist", tool)))
          throw Error("Build the native tools with bun run build:crt first.");
        copyFileSync(join("dist", tool), join(folder, "bin", tool));
      }
    copyFileSync("packaging/README.md", join(folder, "README.md"));
    copyFileSync("LICENSE", join(folder, "LICENSE"));
    copyFileSync("packaging/Bun-LICENSE.md", join(notices, "Bun-LICENSE.md"));
    if (crt)
      copyFileSync(
        "native/LICENSE.libvterm",
        join(notices, "libvterm-LICENSE"),
      );
    const dependencies = new Set([
      ...Object.keys(packageFile(".").dependencies),
      "@opentui/core-" + platform.replace("windows-", "win32-"),
    ]);
    const versions = ["Bun " + Bun.version, ...(crt ? ["libvterm 0.3.3"] : [])];
    for (const name of dependencies) {
      const source = join(modules, name);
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
    mkdirSync(output, { recursive: true });
    if (existsSync(dest)) rmSync(dest);
    run(
      windows
        ? ["zip", "-Xqr", dest, "sloth-terminal"]
        : [
            "tar",
            "--sort=name",
            "--mtime=@0",
            "--owner=0",
            "--group=0",
            "--numeric-owner",
            "-czf",
            dest,
            "sloth-terminal",
          ],
      stage,
    );
    const sha = digest(dest);
    writeFileSync(dest + ".sha256", sha + "  " + name + "\n");
    console.log("✓  " + dest);
    return { sha, name };
  } finally {
    rmSync(stage, { recursive: true, force: true });
  }
}
