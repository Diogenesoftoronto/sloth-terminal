import { afterEach, expect } from "bun:test";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { mkdtempSync, rmSync } from "node:fs";
import { Session, type Key, type Prefs } from "../src/state";
import { profile, storeProfiles, type Profile } from "../src/remote";
import { view } from "../src/view";

const cleanup: (() => void)[] = [];
afterEach(() => {
  while (cleanup.length) cleanup.pop()!();
});

export function tempDir() {
  const dir = mkdtempSync(join(tmpdir(), "sloth-studio-"));
  cleanup.push(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}
export function server(handler: (r: Request) => Response | Promise<Response>) {
  const server = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: handler });
  cleanup.push(() => server.stop(true));
  return "http://127.0.0.1:" + server.port;
}
export const missing = () => new Response("Missing", { status: 404 });
export async function until(done: () => boolean, ms = 2000) {
  const end = performance.now() + ms;
  while (!done() && performance.now() < end) await Bun.sleep(5);
  expect(done()).toBe(true);
}
export function workspace(
  endpoint: string,
  dir = tempDir(),
  mode: Prefs["mode"] = "Vim",
  profiles?: Profile[],
) {
  if (profiles) storeProfiles(dir, profiles, profiles[0].url);
  else storeProfiles(dir, [profile(endpoint, "Forest", "none")], endpoint);
  const copies: string[] = [];
  const s = new Session(
    { mode, motion: true },
    null,
    false,
    () => {},
    () => "",
    () => {},
    (v) => {
      copies.push(v);
      return true;
    },
  );
  const d = s.desk;
  d.init(dir);
  d.open();
  cleanup.push(() => d.close());
  const key = (...keys: (Key | string)[]) => {
    for (const k of keys)
      s.key(typeof k === "string" ? { name: k, sequence: k } : k);
  };
  const screen = (w = 98, h = 30, frame = 1) => {
    const rows = view(s, w, h, frame);
    expect(rows.length).toBeLessThanOrEqual(h);
    return rows
      .map((row) => {
        const line = row.map((span) => span[0]).join("");
        expect(Bun.stringWidth(line)).toBeLessThanOrEqual(w);
        return line;
      })
      .join("\n");
  };
  const sizes = () => {
    for (const [w, h] of [
      [36, 14],
      [48, 18],
      [80, 24],
      [120, 36],
      [164, 52],
    ])
      screen(w, h);
  };
  const idle = () => until(() => !d.busy);
  return {
    dir,
    d,
    s,
    copies,
    key,
    screen,
    sizes,
    idle,
    insert: (v: string) => s.insert(v),
  };
}
