import { createHash } from "node:crypto";
import {
  lstatSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { resolveRenderLib, setRenderLibPath } from "@opentui/core";

function cacheDir() {
  const root =
    process.platform === "win32"
      ? process.env.LOCALAPPDATA || join(homedir(), "AppData", "Local")
      : process.env.XDG_CACHE_HOME ||
        (process.platform === "darwin"
          ? join(homedir(), "Library", "Caches")
          : join(homedir(), ".cache"));
  return join(root, "sloth-terminal", "native");
}

// The Windows loader can't always open DLLs inside Bun's virtual filesystem.
// Give it a real path without depending on the current directory or a network.
export function cacheLibrary(
  dir: string,
  bytes: Buffer,
  ext: "dll" | "dylib" | "so",
) {
  const hash = createHash("sha256").update(bytes).digest("hex");
  const path = join(dir, "opentui-" + hash + "." + ext);
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  if (!lstatSync(path, { throwIfNoEntry: false })) {
    const temp = join(dir, "." + crypto.randomUUID());
    try {
      writeFileSync(temp, bytes, { flag: "wx", mode: 0o600 });
      try {
        renameSync(temp, path);
      } catch (error) {
        // Another terminal may already have loaded the same copy.
        if (!lstatSync(path, { throwIfNoEntry: false })) throw error;
      }
    } finally {
      rmSync(temp, { force: true });
    }
  }
  const stat = lstatSync(path);
  if (
    !stat.isFile() ||
    stat.size !== bytes.length ||
    !readFileSync(path).equals(bytes)
  )
    throw new Error(
      "OpenTUI cache changed. Remove " + path + " and run Sloth again.",
    );
  return path;
}

export async function prepareRenderer() {
  try {
    resolveRenderLib();
  } catch (error) {
    if (!Bun.isStandaloneExecutable) throw error;
    const ext =
      process.platform === "win32"
        ? "dll"
        : process.platform === "darwin"
          ? "dylib"
          : "so";
    const file = Bun.embeddedFiles.find((blob) => {
      const name = (blob as Blob & { name?: string }).name;
      return (
        name &&
        /^(?:lib)?opentui(?:-[a-z0-9]+)?\.(?:dll|dylib|so)$/i.test(name) &&
        name.endsWith("." + ext)
      );
    });
    if (!file) throw error;
    const path = cacheLibrary(
      cacheDir(),
      Buffer.from(await file.arrayBuffer()),
      ext,
    );
    setRenderLibPath(path);
    resolveRenderLib();
  }
}
