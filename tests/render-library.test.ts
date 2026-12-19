import { test, expect } from "bun:test";
import {
  lstatSync,
  readFileSync,
  readdirSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { cacheLibrary } from "../src/render-library";
import { tempDir } from "./studio-helper";

test("renderer cache reuses matching bytes, separates builds and leaves no staging files", () => {
  const dir = join(tempDir(), "Local App Data", "native");
  const bytes = Buffer.from("bundled renderer");
  const file = cacheLibrary(dir, bytes, "dll");
  expect(file.endsWith(".dll")).toBe(true);
  expect(readFileSync(file)).toEqual(bytes);
  const previous = lstatSync(file);
  expect(cacheLibrary(dir, bytes, "dll")).toBe(file);
  expect(lstatSync(file).ino).toBe(previous.ino);
  if (process.platform !== "win32") {
    expect(lstatSync(dir).mode & 0o077).toBe(0);
    expect(previous.mode & 0o077).toBe(0);
  }
  const next = cacheLibrary(dir, Buffer.from("new renderer"), "dll");
  expect(next).not.toBe(file);
  expect(readFileSync(file)).toEqual(bytes);
  expect(cacheLibrary(dir, bytes, "dylib")).not.toBe(file);
  expect(readdirSync(dir)).toHaveLength(3);
});

test("renderer cache refuses a same-size modification or an unexpected link", () => {
  const dir = tempDir();
  const bytes = Buffer.from([0, 1, 2, 3, 4]);
  const file = cacheLibrary(dir, bytes, "dll");
  writeFileSync(file, Buffer.from([0, 1, 2, 3, 5]));
  expect(() => cacheLibrary(dir, bytes, "dll")).toThrow("cache changed");
  if (process.platform !== "win32") {
    unlinkSync(file);
    const other = join(dir, "other");
    writeFileSync(other, bytes);
    symlinkSync(other, file);
    expect(() => cacheLibrary(dir, bytes, "dll")).toThrow("cache changed");
    expect(readFileSync(other)).toEqual(bytes);
  }
});
