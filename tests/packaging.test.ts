import { test, expect } from "bun:test";
import { join, resolve } from "node:path";
import {
  mkdirSync,
  readFileSync,
  existsSync,
  writeFileSync,
  readlinkSync,
  renameSync,
} from "node:fs";
import { digest } from "../packaging/archive";
import { tempDir } from "./studio-helper";
import metadata from "../package.json";

const release = process.env.TEST_SLOTH_RELEASE
  ? resolve(process.env.TEST_SLOTH_RELEASE)
  : "";
const expected = "sloth " + metadata.version;
const suite = test.skipIf(!release);
suite(
  "release manifest covers the six launchers and matches every installer",
  () => {
    const file = (name: string) => readFileSync(join(release, name), "utf8");
    const tar = Bun.spawnSync([
      "tar",
      "-xOzf",
      join(release, "sloth-terminal.tgz"),
      "package/checksums.json",
    ]);
    expect(tar.success).toBe(true);
    const npm = JSON.parse(tar.stdout.toString());
    expect(Object.keys(npm)).toHaveLength(6);
    for (const line of file("SHA256SUMS").trim().split("\n")) {
      const [hash, name] = line.split("  ");
      expect(digest(join(release, name))).toBe(hash);
      if (!name.endsWith(".tar.gz") && !name.endsWith(".zip")) continue;
      expect(npm[name]).toBe(hash);
      expect(
        file(name.endsWith("zip") ? "install.ps1" : "install.sh"),
      ).toContain(hash);
      if (!name.endsWith("zip")) expect(file("sloth.rb")).toContain(hash);
      expect(file(name + ".sha256").trim()).toBe(line);
    }
  },
  15000,
);
suite(
  "POSIX install validates the archive, protects other commands, accepts spaces and works twice",
  () => {
    const dir = tempDir(),
      prefix = join(dir, "test installation"),
      bin = join(prefix, "bin"),
      exe = join(bin, "sloth");
    mkdirSync(bin, { recursive: true });
    // Local substitute for the download only. Use the real tarball, digest and executable.
    writeFileSync(
      join(dir, "curl"),
      `#!/bin/sh
while [ "$1" != "-o" ]; do
  case "$1" in https://*) url=$1 ;; esac
  shift
done
if [ "${"$"}{CORRUPT:-}" ]; then printf 'oops' > "$2"; else cp "$RELEASE/${"$"}{url##*/}" "$2"; fi
`,
      { mode: 0o755 },
    );
    const install = (to: string, corrupt = false) =>
      Bun.spawnSync(["sh", join(release, "install.sh")], {
        env: {
          ...process.env,
          RELEASE: release,
          SLOTH_PREFIX: to,
          PATH: dir + ":" + process.env.PATH,
          CORRUPT: corrupt ? "1" : "",
        },
      });
    const conflict = join(dir, "other");
    mkdirSync(join(conflict, "bin"), { recursive: true });
    const unrelated = join(conflict, "bin", "sloth");
    writeFileSync(unrelated, "unrelated");
    expect(install(conflict).exitCode).not.toBe(0);
    expect(readFileSync(unrelated, "utf8")).toBe("unrelated");
    expect(install(prefix, true).stderr.toString()).toContain(
      "Checksum mismatch",
    );
    expect(existsSync(exe)).toBe(false);
    const first = install(prefix);
    expect(first.success, first.stderr.toString()).toBe(true);
    const target = readlinkSync(exe);
    expect(install(prefix).success).toBe(true);
    expect(readlinkSync(exe)).toBe(target);
    expect(Bun.spawnSync([exe, "--version"]).stdout.toString().trim()).toBe(
      expected,
    );
    expect(install(prefix, true).exitCode).not.toBe(0);
    expect(Bun.spawnSync([exe, "watch", "--help"]).stdout.toString()).toContain(
      "sloth watch",
    );
    // Replace the executable atomically. A just-exited process can still
    // hold the previous inode open briefly on Linux.
    const replacement = join(dir, "replacement");
    writeFileSync(replacement, "#!/bin/sh\necho 'unexpected command'\n", {
      mode: 0o755,
    });
    renameSync(replacement, target);
    expect(install(prefix).stderr.toString()).toContain(
      "Installed file changed",
    );
  },
  30000,
);
suite(
  "npm package installs offline from the release and enforces its integrity manifest",
  () => {
    const dir = tempDir();
    const hook = join(dir, "mock-download.cjs");
    writeFileSync(
      hook,
      `const fs=require("node:fs");
if(process.argv[1]?.endsWith("install.cjs")||process.argv[1]?.endsWith("sloth.cjs")){
  global.fetch=async(url)=>{
    const match=/^https:\\/\\/github.com\\/Diogenesoftoronto\\/sloth-terminal\\/releases\\/download\\/v[^/]+\\/([^/]+)$/.exec(url);
    if(!match)throw Error("Unexpected URL");
    return new Response(process.env.CORRUPT?"tampered":fs.readFileSync(process.env.RELEASE+"/"+match[1]));
  };
}`,
    );
    const env = {
      ...process.env,
      RELEASE: release,
      NODE_OPTIONS: "--require=" + hook,
      npm_config_cache: join(dir, "cache"),
      npm_config_audit: "false",
    };
    const npm = [
      "npm",
      "install",
      "--offline",
      "--global",
      "--prefix",
      dir,
      "--no-fund",
      join(release, "sloth-terminal.tgz"),
    ];
    const invalid = Bun.spawnSync(npm, { env: { ...env, CORRUPT: "1" } });
    expect(invalid.exitCode).not.toBe(0);
    expect(invalid.stderr.toString()).toContain("Checksum mismatch");
    const result = Bun.spawnSync(npm, { env });
    expect(result.success, result.stderr.toString()).toBe(true);
    const cmd = join(dir, "bin", "sloth");
    const check = Bun.spawnSync([cmd, "--version"], {
      env: { ...process.env, HOME: dir },
    });
    expect(check.stdout.toString().trim(), check.stderr.toString()).toBe(
      expected,
    );
  },
  45000,
);
