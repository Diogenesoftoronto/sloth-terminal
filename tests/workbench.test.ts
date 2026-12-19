import { test, expect } from "bun:test";
import { createTestRenderer } from "@opentui/core/testing";
import { buildRegistry } from "textbook-sh";
import { Session, type Prefs } from "../src/state";
import { build, flows, shell, split } from "../src/model";
import { view } from "../src/view";
import { sky } from "../src/art";
function session(
  mode: Prefs["mode"] = "Arrows",
  first = false,
  exe: string | null = null,
) {
  const calls: string[][] = [],
    saved: Prefs[] = [],
    prints: (string | undefined)[] = [];
  const s = new Session(
    { mode, motion: true },
    exe,
    first,
    (p) => saved.push({ ...p }),
    (a) => {
      calls.push(a);
      return "done";
    },
    (p) => prints.push(p),
  );
  const keys = (...names: string[]) => {
    for (const n of names)
      s.key({
        name: n.replace(/^\^/, ""),
        ctrl: n.startsWith("^"),
        sequence: n,
      });
  };
  return { s, keys, calls, saved, prints };
}
test("OpenUI deck includes commands and validates required inputs", () => {
  expect(new Set(flows.map((f) => f.title)).size).toBe(flows.length);
  for (const f of flows) expect(new Set(f.fields).size).toBe(f.fields.length);
  const gen = flows.find((f) => f.command === "inference")!;
  expect(() => build(gen, { model: "one" })).toThrow("prompt");
  expect(
    build(gen, {
      model: "my model",
      prompt: "hello world",
      "--think!": "on",
      extra: '--image "a b.png"',
    }),
  ).toEqual([
    "inference",
    "my model",
    "hello world",
    "--think",
    "--image",
    "a b.png",
  ]);
});
test("quoting round-trips literal arguments and rejects incomplete input", () => {
  const args = ["", "'", "abc def", '"$HOME"', "a\\b", ";", "こんにちは"];
  expect(split(shell(args))).toEqual(["unsloth", ...args]);
  expect(() => split("incomplete '")).toThrow();
  expect(() => split("abc\\")).toThrow();
});
test("onboarding remembers only preferences and T starts a dry run", () => {
  const { keys, s, saved, calls } = session("Arrows", true, "unsloth");
  keys("down", "return", "j", "return", "t", "r");
  expect(saved).toEqual([{ mode: "Vim", motion: false }]);
  expect(s.page).toBe("review");
  expect(calls).toEqual([]);
  keys("return");
  expect(calls).toEqual([
    [
      "train",
      "--model",
      "unsloth/Qwen3-0.6B",
      "--dataset",
      "yahma/alpaca-cleaned",
      "--dry-run",
    ],
  ]);
  expect(s.page).toBe("form");
});
test("preview cannot run and prints a reusable command", () => {
  const { keys, s, calls, prints } = session();
  keys("return", "r", "return", "p");
  expect(s.message).toBe("");
  expect(calls).toHaveLength(0);
  expect(prints).toEqual(["unsloth chat"]);
});
test("Vim insert, normal, cancel, field jump and draft preservation", () => {
  const { keys, s } = session("Vim");
  keys("j", "l", "i");
  s.insert("abc");
  keys("escape", "x", "return", "/");
  s.insert("dry");
  keys("return", "return", "h", "l");
  expect(s.values["--model"]).toBe("ab");
  expect(s.values["--dry-run!"]).toBe("on");
  keys("i", "x", "escape", "escape");
  expect(s.values["--model"]).toBe("ab");
});
test("Emacs movement, kill and unicode editing", () => {
  const { keys, s } = session("Emacs");
  keys("^n", "^p", "^f", "return");
  s.insert("a雪b");
  keys("^b", "^k", "^a", "^d", "return");
  expect(s.values["model?"]).toBe("雪");
  keys("^g");
  expect(s.page).toBe("home");
});
test("filtered list runs the selected workflow and retains literal argv", () => {
  const { keys, s, calls } = session("Arrows", false, "unsloth");
  keys("/");
  s.insert("custom command");
  keys("return", "return", "return");
  s.insert('chat "a b" ; echo $USER');
  keys("return", "r", "return");
  expect(calls).toEqual([["chat", "a b", ";", "echo", "$USER"]]);
  keys("escape", "/");
  s.insert("no such workflow");
  keys("return", "return");
  expect(s.page).toBe("home");
  keys("escape");
  expect(s.count).toBe(flows.length);
});
test("layout stays inside the terminal across sizes and states", () => {
  const { s } = session();
  for (const [w, h] of [
    [36, 14],
    [50, 23],
    [68, 26],
    [80, 24],
    [126, 41],
  ]) {
    for (const page of [
      "keys",
      "motion",
      "ready",
      "home",
      "form",
      "review",
      "help",
    ] as const) {
      s.go(page);
      s.args = ["chat", "中".repeat(100)];
      const rows = view(s, w, h);
      expect(rows.length).toBeLessThan(h);
      for (const row of rows)
        expect(Bun.stringWidth(row.map((x) => x[0]).join(""))).toBeLessThan(w);
    }
  }
});
test("sky changes over time and reduced motion freezes it", () => {
  expect(sky(78, 0)).not.toEqual(sky(78, 9));
  const { s } = session();
  s.prefs.motion = false;
  expect(view(s, 80, 24, 1)).toEqual(view(s, 80, 24, 19));
});
test("Textbook discovers and renders every story through OpenTUI", async () => {
  const registry = await buildRegistry();
  expect(registry.allStories.length).toBe(15);
  const { renderer, renderOnce, captureCharFrame } = await createTestRenderer({
    width: 92,
    height: 30,
  });
  try {
    for (const story of registry.allStories) {
      const node = await story.render(renderer);
      renderer.root.add(node);
      await renderOnce();
      expect(captureCharFrame()).toContain("unsloth");
      node.destroyRecursively();
    }
  } finally {
    renderer.destroy();
  }
});
test("choice cycling respects the agent syntax for MCP and start", () => {
  const { keys, s } = session();
  keys("/");
  s.insert("mcp setup");
  keys("return", "return", "]", "]");
  expect(s.values.agent).toBe("claude-code");
  keys("escape", "escape", "/");
  s.insert("coding agent");
  keys("return", "return", "]", "]");
  expect(s.values["agent?"]).toBe("claude");
});

import { operations, overview } from "../src/atlas";
import { models } from "../src/models";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

test("picker filters Hub models and returns a literal value to the form", () => {
  const { s, keys } = session();
  keys("return", "f2", "/");
  s.insert("gemma-3-1b-it");
  keys("return", "return");
  expect(s.page).toBe("form");
  expect(s.values["model?"]).toBe("unsloth/gemma-3-1b-it");
  keys("f2", "escape");
  expect(s.values["model?"]).toBe("unsloth/gemma-3-1b-it");
});
test("local models exclude projector files and training skips GGUF", () => {
  const root = mkdtempSync(join(tmpdir(), "sloth-picker"));
  try {
    for (const file of ["moon light.gguf", "mmproj-f16.gguf", "readme.txt"])
      writeFileSync(join(root, file), "");
    expect(
      models("chat", root)
        .filter((m) => m.detail.startsWith("Local"))
        .map((m) => m.value),
    ).toEqual([join(root, "moon light.gguf")]);
    expect(models("train", root).some((m) => m.value.endsWith(".gguf"))).toBe(
      false,
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
test("Studio directory groups operations and filters across categories without executing", () => {
  const { s, keys, calls } = session();
  const rows = operations({
    "/test": {
      get: { tags: ["audio"], summary: "Audio catalog" },
      post: { tags: ["chat"], summary: "Chat" },
      parameters: {},
    },
    "/upload": { put: { tags: ["audio"], summary: "Test upload" } },
  });
  expect(rows).toHaveLength(3);
  expect(overview(rows)).toHaveLength(2);
  s.openAtlas(rows);
  keys("return");
  expect(s.choices.length).toBe(2);
  keys("/");
  s.insert("chat");
  keys("return", "return");
  expect(s.message).toBe("POST /test");
  keys("escape", "escape");
  expect(s.page).toBe("home");
  expect(calls).toHaveLength(0);
});

test("every art frame is a rectangular cell grid and fireflies fade out", () => {
  for (const [w, h] of [
    [18, 5],
    [49, 9],
    [62, 11],
    [72, 11],
    [102, 15],
    [147, 36],
  ]) {
    for (const t of [0, 15, 63, 205, 217, 245]) {
      const rows = sky(w, t, true, h);
      expect(rows.length).toBe(h);
      expect(
        rows.every(
          (row) => Bun.stringWidth(row.map((s) => s[0]).join("")) === w,
        ),
      ).toBe(true);
    }
  }
  expect(sky(100, 53, true, 22, 12)).not.toEqual(sky(100, 53, true, 22));
  expect(sky(100, 53, true, 22, 50)).toEqual(sky(100, 53, true, 22));
});

test("F2 follows the highlighted workflow and cancellation restores the original row", () => {
  const { s, keys } = session();
  keys("down", "down", "f2");
  expect(s.page).toBe("models");
  keys("escape");
  expect(s.page).toBe("home");
  expect(s.index).toBe(2);
  keys("f2", "/");
  s.insert("gemma-3-1b-it");
  keys("return", "return");
  expect(s.flow.command).toBe("inference");
  expect(s.values.model).toBe("unsloth/gemma-3-1b-it");
  keys("down", "f2", "escape");
  expect(s.selected).toBe("prompt");
  keys("r");
  expect(s.message).toContain("prompt");
});
test("favorites follow model IDs and undo history stays inside a workflow", () => {
  const { s, keys } = session();
  let saved: string[] = [];
  s.saveStars = (items) => {
    saved = items;
  };
  keys("return", "f2", "/");
  s.insert("gemma-3-1b-it");
  keys("return", "space", "[");
  expect(saved).toEqual(["unsloth/gemma-3-1b-it"]);
  expect(s.count).toBe(1);
  keys("return", "escape", "down", "return", "return");
  s.insert("local");
  keys("return", "escape", "up", "return", "u");
  expect(s.values["model?"]).toBeUndefined();
  keys("f2", "[", "space");
  expect(saved).toEqual([]);
  expect(s.count).toBe(0);
  keys("escape", "escape", "down", "return");
  expect(s.values["--model"]).toBe("local");
  keys("u");
  expect(s.values["--model"]).toBeUndefined();
});
