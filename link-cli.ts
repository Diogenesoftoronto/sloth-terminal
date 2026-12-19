import { lstatSync, mkdirSync, readlinkSync, symlinkSync } from "node:fs";
import { homedir } from "node:os";
import { delimiter, join, resolve } from "node:path";

// Link only the launcher. The optional native renderer stays beside its target.
const dir = join(homedir(), ".local", "bin");
const dest = join(dir, "sloth");
const target = resolve(import.meta.dir, "dist", "sloth");
mkdirSync(dir, { recursive: true });
const here = lstatSync(dest, { throwIfNoEntry: false });
if (!here) symlinkSync(target, dest);
else if (
  !here.isSymbolicLink() ||
  resolve(dir, readlinkSync(dest)) !== target
) {
  console.error(
    "An existing command already uses " + dest + ". Left it unchanged.",
  );
  process.exit(1);
}
console.log("✓  Linked " + dest);
if (
  !process.env.PATH?.split(delimiter).some((p) => resolve(p) === resolve(dir))
) {
  console.log(
    'Add the command to this shell with  export PATH="$HOME/.local/bin:$PATH"',
  );
}
console.log("Try sloth endpoint or sloth --help.");
