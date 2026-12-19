import { archive } from "./archive";

if (process.platform !== "linux" || process.arch !== "x64")
  throw Error("Run the Linux x64 packaging step on its target host.");
archive("linux-x64", "dist/sloth", "node_modules", "dist");
