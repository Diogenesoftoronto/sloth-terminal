import { test, expect } from "bun:test";
import { flows } from "../src/model";
const cmd = (args: string[], bin: string) =>
  Bun.spawnSync([process.execPath, "src/cli.ts", ...args], {
    env: { ...process.env, UNSLOTH_BIN: bin, NO_COLOR: "1", COLUMNS: "220" },
  });
test("Bombshell wrapper flags, structured inventory and static art", () => {
  const inventory = cmd(["list", "--json"], "missing");
  expect(JSON.parse(inventory.stdout.toString())).toEqual(flows);
  expect(cmd(["art", "--still"], "missing").stdout.toString()).toContain("█");
  expect(cmd(["tui", "--vim", "--emacs"], "missing").exitCode).toBe(2);
});
test("missing backend has an actionable error and code 127", () => {
  const r = cmd(["chat"], "/missing/sloth/no-such-executable");
  expect(r.exitCode).toBe(127);
  expect(r.stderr.toString()).toContain("UNSLOTH_BIN");
});
test("pass-through preserves argument boundaries, wrapper names, stderr and status", () => {
  const args = [
    "--",
    "-e",
    'console.log(JSON.stringify(process.argv.slice(1)));console.error("error test");process.exit(12)',
    "--",
    "list",
    "--vim",
    "a b",
    "$HOME",
    "--",
    "",
  ];
  const r = cmd(args, process.execPath);
  expect(r.exitCode).toBe(12);
  expect(r.stderr.toString()).toContain("error test");
  expect(JSON.parse(r.stdout.toString())).toEqual(args.slice(4));
});
const installed = process.env.TEST_UNSLOTH_BIN;
test.skipIf(!installed)(
  "each form matches the installed CLI help",
  () => {
    for (const f of flows) {
      if (!f.command) continue;
      const path = f.command.split(" ");
      if (["connect", "start"].includes(f.command)) path.push("codex");
      const r = cmd([...path, "--help"], installed!);
      expect(r.exitCode, f.command + " " + r.stderr.toString()).toBe(0);
      for (const field of f.fields.filter((x) => x.startsWith("--"))) {
        const flag = field.replace(/[!*]$/, "");
        expect(r.stdout.toString(), f.command + " " + flag).toMatch(
          new RegExp(flag + "(?![a-z0-9-])"),
        );
      }
    }
  },
  30000,
);
test.skipIf(!installed)(
  "real training configuration resolves offline",
  () => {
    const r = cmd(
      [
        "train",
        "--model",
        "unsloth/Qwen3-0.6B",
        "--dataset",
        "yahma/alpaca-cleaned",
        "--dry-run",
      ],
      installed!,
    );
    expect(r.exitCode).toBe(0);
    expect(r.stdout.toString()).toContain("training_type: lora");
  },
  15000,
);

import { draft, nearest, elapsed, completion } from "../src/guide";
import { build } from "../src/model";

test("guide and picker expose plain, script-friendly output", () => {
  const r = cmd(["help", "inference"], "missing");
  expect(r.stdout.toString()).toContain("sloth open inference");
  expect(r.stdout.toString()).toContain("required");
  expect(r.stdout.toString()).not.toContain("\x1b");
  expect(
    JSON.parse(
      cmd(["list", "--lora-r", "--json"], "missing").stdout.toString(),
    ).map((f: { command: string }) => f.command),
  ).toEqual(["train"]);
  expect(
    JSON.parse(
      cmd(["models", "gemma", "--json"], "missing").stdout.toString(),
    )[0].value,
  ).toContain("gemma");
  expect(cmd(["open", "trian"], "missing").stderr.toString()).toContain(
    "sloth open train",
  );
  expect(cmd(["tui", "--viim"], "missing").stderr.toString()).toContain(
    "--vim",
  );
});
test("load a draft with spaces, switches, repeated and version-specific flags", () => {
  const { flow, values } = draft([
    "inference",
    "local model",
    "Hello, world!",
    "--image",
    "left eye.jpg",
    "--think",
    "--image",
    "right eye.jpg",
    "--new-flag",
    "don't change",
  ]);
  expect(build(flow, values)).toEqual([
    "inference",
    "local model",
    "Hello, world!",
    "--image",
    "left eye.jpg",
    "--think",
    "--image",
    "right eye.jpg",
    "--new-flag",
    "don't change",
  ]);
  const train = draft(["train", "--model=demo", "--dry-run"]);
  expect(build(train.flow, train.values)).toEqual([
    "train",
    "--model",
    "demo",
    "--dry-run",
  ]);
  expect(draft(["studio", "stop"]).flow.command).toBe("studio stop");
  expect(() => draft(["train", "--model"])).toThrow("Add a value");
});
test("completions follow the workflow catalog and mistypes stay suggestions", () => {
  for (const shell of ["bash", "fish", "zsh"]) {
    const out = completion(shell);
    expect(out).toContain("--lora-r");
    expect(out).toContain("models");
  }
  expect(nearest("art", ["train"])).toBeUndefined();
  expect(elapsed(85000)).toBe("1m 25s");
});

test("the command shown in help, CRT and completion is sloth endpoint", () => {
  const help = cmd(["--help"], "missing").stdout.toString();
  expect(help).toContain("sloth endpoint ");
  expect(help).not.toContain("sloth endpoints");
  for (const args of [
    ["help", "endpoint"],
    ["endpoint", "--help"],
    ["endpoint", "-h"],
  ]) {
    const out = cmd(args, "missing");
    expect(out.exitCode).toBe(0);
    expect(out.stdout.toString()).toContain("UNSLOTH_API_KEY");
  }
  for (const name of ["endpoint", "endpoints", "remote"]) {
    const r = cmd([name], "missing");
    expect(r.exitCode).toBe(2);
    expect(r.stderr.toString()).toContain("sloth endpoint --help");
  }
  expect(cmd(["crt", "--help"], "missing").stdout.toString()).toContain(
    "sloth crt endpoint ",
  );
  for (const shell of ["bash", "fish", "zsh"]) {
    expect(completion(shell)).toContain("endpoint ");
    expect(completion(shell)).not.toContain("endpoints");
  }
});
