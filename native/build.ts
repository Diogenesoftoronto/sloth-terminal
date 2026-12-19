import { mkdirSync } from "node:fs";
import { split } from "../src/model";
mkdirSync("dist", { recursive: true });
const frag = await Bun.file("native/glass.frag").text();
await Bun.write(
  "dist/shader.hpp",
  'static constexpr auto glassFragment = R"GLSL(' + frag + ')GLSL";\n',
);
const cxx = split(process.env.CXX || "c++");
for (const target of ["filter", "crt"]) {
  const flags = process.env.SLOTH_NATIVE_FLAGS;
  let deps: string[];
  if (flags) deps = split(flags);
  else {
    const packages =
      target === "filter"
        ? ["glesv2", "egl"]
        : ["glesv2", "sdl2", "pangocairo", "vterm >= 0.3"];
    const r = Bun.spawnSync(["pkg-config", "--cflags", "--libs", ...packages], {
      stderr: "inherit",
    });
    if (!r.success)
      throw Error("See native/README.md for the Linux build dependencies.");
    deps = split(r.stdout.toString());
  }
  const command = [
    ...cxx,
    "-std=c++17",
    "-O2",
    "-Wall",
    "-Wextra",
    "-Idist",
    "native/" + target + ".cpp",
    ...deps,
    "-o",
    "dist/sloth-" + target,
  ];
  const r = Bun.spawnSync(command, { stdout: "inherit", stderr: "inherit" });
  if (!r.success) process.exit(r.exitCode || 1);
  console.log("✓  dist/sloth-" + target);
}
