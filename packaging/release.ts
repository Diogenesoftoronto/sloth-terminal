// Linux x64 release host with the CRT tools built. Cross-build in a clean
// temporary tree so optional dependencies never disturb the developer's install.
import {
  chmodSync,
  copyFileSync,
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import metadata from "../package.json";
import { archive, digest, run } from "./archive";

if (process.platform !== "linux" || process.arch !== "x64")
  throw Error("Use Linux x64 to assemble all release targets.");
const { version } = metadata;
const output = resolve(process.argv[2] || "dist/release/v" + version);
const stage = mkdtempSync(join(tmpdir(), "sloth-release-"));
const platforms = [
  "linux-x64",
  "linux-arm64",
  "darwin-arm64",
  "darwin-x64",
  "windows-arm64",
  "windows-x64",
];
const checksums: Record<string, string> = {};
const substitutions: Record<string, string> = { version };

function template(name: string) {
  return readFileSync("packaging/" + name + ".in", "utf8").replace(
    /@([a-z0-9-]+)@/g,
    (_, key) => {
      if (!substitutions[key]) throw Error("No replacement for " + key);
      return substitutions[key];
    },
  );
}

try {
  mkdirSync(output, { recursive: true });
  for (const name of ["package.json", "bun.lock"])
    copyFileSync(name, join(stage, name));
  cpSync("src", join(stage, "src"), { recursive: true });
  run(
    [
      process.execPath,
      "install",
      "--production",
      "--frozen-lockfile",
      "--ignore-scripts",
      "--cpu=*",
      "--os=*",
      "--libc=*",
    ],
    stage,
  );
  for (const platform of platforms) {
    const file = join(
      stage,
      platform.startsWith("windows-") ? "sloth.exe" : "sloth",
    );
    run(
      [
        process.execPath,
        "build",
        "src/cli.ts",
        "--compile",
        "--target=bun-" + platform,
        "--no-compile-autoload-dotenv",
        "--no-compile-autoload-bunfig",
        "--loader",
        ".openui:text",
        "--outfile",
        file,
      ],
      stage,
    );
    // Check the actual bytes of each native FFI library, not just the launcher header.
    const native = platform.startsWith("windows-")
      ? "opentui.dll"
      : platform.startsWith("darwin-")
        ? "libopentui.dylib"
        : "libopentui.so";
    const lib = join(
      stage,
      "node_modules/@opentui/core-" + platform.replace("windows-", "win32-"),
      native,
    );
    if (!readFileSync(file).includes(readFileSync(lib)))
      throw Error("Missing OpenTUI library for " + platform);
    const { sha, name } = archive(
      platform,
      file,
      join(stage, "node_modules"),
      output,
    );
    substitutions[platform] = checksums[name] = sha;
  }
  for (const file of ["install.sh", "install.ps1", "sloth.rb"])
    writeFileSync(join(output, file), template(file));
  chmodSync(join(output, "install.sh"), 0o755);
  const pkg = join(stage, "npm");
  cpSync("packaging/npm", pkg, { recursive: true });
  copyFileSync("LICENSE", join(pkg, "LICENSE"));
  copyFileSync("packaging/README.md", join(pkg, "README.md"));
  writeFileSync(
    join(pkg, "checksums.json"),
    JSON.stringify(checksums, null, 2) + "\n",
  );
  writeFileSync(
    join(pkg, "package.json"),
    JSON.stringify(
      {
        name: metadata.name,
        version,
        description: metadata.description,
        license: "MIT",
        private: true,
        repository: "github:Diogenesoftoronto/sloth-terminal",
        engines: { node: ">=18" },
        bin: { sloth: "sloth.cjs" },
        scripts: { postinstall: "node install.cjs" },
      },
      null,
      2,
    ) + "\n",
  );
  run(
    [
      "npm",
      "pack",
      "--ignore-scripts",
      "--silent",
      "--pack-destination",
      stage,
    ],
    pkg,
  );
  copyFileSync(
    join(stage, "sloth-terminal-" + version + ".tgz"),
    join(output, "sloth-terminal.tgz"),
  );
  copyFileSync("LICENSE", join(output, "LICENSE"));
  for (const file of [
    "install.sh",
    "install.ps1",
    "sloth.rb",
    "sloth-terminal.tgz",
    "LICENSE",
  ])
    checksums[file] = digest(join(output, file));
  writeFileSync(
    join(output, "SHA256SUMS"),
    Object.keys(checksums)
      .sort()
      .map((k) => checksums[k] + "  " + k + "\n")
      .join(""),
  );
  console.log(
    "Installation assets ready in " +
      output +
      ". Copy sloth.rb to Formula/sloth.rb for this release.",
  );
} finally {
  rmSync(stage, { recursive: true, force: true });
}
