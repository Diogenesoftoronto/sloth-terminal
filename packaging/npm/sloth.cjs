#!/usr/bin/env node
const { spawnSync } = require("node:child_process");
const { install, fail } = require("./install.cjs");
// npm may skip lifecycle scripts. The first invocation can finish setup too.
install()
  .then((executable) => {
    const child = spawnSync(executable, process.argv.slice(2), {
      stdio: "inherit",
    });
    if (child.error) throw child.error;
    process.exitCode = child.status ?? (child.signal === "SIGINT" ? 130 : 1);
  })
  .catch(fail);
