import { test, expect } from "bun:test";
import { join } from "node:path";
import { tempDir, server, missing } from "./studio-helper";
import { profile, storeProfiles } from "../src/remote";
import { Bookmarks } from "../src/bookmarks";
import metadata from "../package.json";

const secret = "private-cli-test-value";
const cli = process.env.TEST_SLOTH_CLI
  ? [process.env.TEST_SLOTH_CLI]
  : [process.execPath, "src/cli.ts"];
async function run(dir: string, ...args: string[]) {
  const proc = Bun.spawn([...cli, ...args], {
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
    env: {
      ...process.env,
      XDG_CONFIG_HOME: dir,
      UNSLOTH_API_KEY: secret,
      UNSLOTH_STUDIO_URL: "",
      SLOTH_STUDIO_URL: "",
      NO_COLOR: "1",
    },
  });
  const timer = setTimeout(() => proc.kill("SIGKILL"), 5500);
  const [code, out, err] = await Promise.all([
    proc.exited,
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
  ]);
  clearTimeout(timer);
  expect(out + err).not.toContain(secret);
  return { code, out, err };
}
const job = "garden";
const snapshot = (done = false) => ({
  job_id: job,
  is_training_running: !done,
  phase: done ? "completed" : "training",
  details: { step: done ? 2 : 1, total_steps: 2, loss: done ? 2 : 3 },
  metric_history: {
    loss_history: done ? [3, 2] : [3],
    step_history: done ? [1, 2] : [1],
  },
});
test("watch JSON uses selected profiles and never volunteers a key to a new URL", async () => {
  const dir = tempDir(),
    config = join(dir, "sloth-terminal");
  const auth: (string | null)[] = [];
  const url = server((r) => {
    auth.push(r.headers.get("authorization"));
    if (r.url.endsWith("/status")) return Response.json(snapshot());
    if (r.url.endsWith("/hardware"))
      return Response.json({ backend: "cpu", devices: [] });
    return missing();
  });
  storeProfiles(config, [profile(url, "Forest", "session")], url);
  new Bookmarks(config).save(url, job, 1, 2);
  const list = await run(dir, "endpoint", "list", "--json");
  expect(JSON.parse(list.out)[0]).toMatchObject({
    name: "Forest",
    recent: true,
    watch: { job, step: 1, tab: 2 },
  });
  const denied = await run(dir, "watch", "--json", "--profile", "Forest");
  expect(denied.code).not.toBe(0);
  expect(denied.err).toContain("--key-env");
  expect(auth).toHaveLength(0);
  const raw = await run(dir, "watch", "--json", "--url", url);
  expect(JSON.parse(raw.out)).toMatchObject({
    server: url,
    training: { job, step: 1, history: [3] },
    hardware: { backend: "cpu" },
  });
  expect(auth.splice(0)).toEqual([null, null]);
  const key = await run(
    dir,
    "watch",
    "--profile",
    "Forest",
    "--key-env",
    "--json",
  );
  expect(key.code).toBe(0);
  expect(auth).toEqual(["Bearer " + secret, "Bearer " + secret]);
}, 10000);

test("watch follow writes parseable, compact updates to stdout through authoritative completion", async () => {
  let done = false;
  const url = server((r) => {
    if (r.url.endsWith("/status")) return Response.json(snapshot(done));
    if (r.url.includes("/progress")) {
      done = true;
      const payload = JSON.stringify({ job_id: job, step: 2, loss: 2 });
      return new Response(
        "event: progress\ndata: " +
          payload +
          "\n\nevent: complete\ndata: " +
          payload +
          "\n\n",
        { headers: { "Content-Type": "text/event-stream" } },
      );
    }
    return missing();
  });
  const result = await run(tempDir(), "watch", "--url", url, "--follow");
  expect(result.code, result.err).toBe(0);
  const rows = result.out
    .trim()
    .split("\n")
    .map((l) => JSON.parse(l));
  expect(rows[0].training).toMatchObject({ job, phase: "training", step: 1 });
  expect(rows.at(-1).training).toMatchObject({
    job,
    phase: "completed",
    step: 2,
    loss: 2,
  });
  expect(rows.every((x) => !x.training.history)).toBe(true);
  expect(result.err).toBe("");
  const ended = await run(tempDir(), "watch", "--url", url, "--follow");
  expect(ended.code).toBe(0);
  expect(JSON.parse(ended.out)).toEqual(rows.at(-1));
  expect(
    JSON.parse((await run(tempDir(), "watch", "--url", url, "--json")).out)
      .training.history,
  ).toEqual([3, 2]);
}, 8000);

test("commands explain missing and incompatible choices without opening a TUI", async () => {
  const dir = tempDir();
  expect((await run(dir, "--version")).out.trim()).toBe(
    "sloth " + metadata.version,
  );
  expect((await run(dir, "compare", "--profle", "name")).err).toContain(
    "--profile",
  );
  expect((await run(dir, "finetune", "--emacs", "--vim")).err).toContain(
    "one keymap",
  );
  expect((await run(dir, "watch", "--profile")).err).toContain("value");
  expect((await run(dir, "watch", "--json", "--key-env")).err).toContain(
    "--url",
  );
  expect(
    (
      await run(
        dir,
        "watch",
        "--json",
        "--url",
        "http://remote.invalid",
        "--key-env",
      )
    ).code,
  ).not.toBe(0);
  expect((await run(dir, "compare", "--help")).out).toContain("sloth compare");
}, 10000);
test("an interactive URL is independent of stored auth and an explicit run takes precedence over a bookmark", async () => {
  const { studioOptions } = await import("../src/studio-cli");
  const { workspace } = await import("./studio-helper");
  const calls: (string | null)[] = [];
  const url = server((req) => {
    calls.push(req.headers.get("authorization"));
    const path = new URL(req.url).pathname;
    if (path === "/v1/models") return Response.json({ data: [] });
    if (path === "/api/train/status") return Response.json(snapshot(true));
    if (path === "/api/train/runs/earlier")
      return Response.json({
        run: { id: "earlier", status: "completed" },
        metrics: { final_num_tokens: 128 },
      });
    return missing();
  });
  const dir = tempDir();
  const { d, idle } = workspace(url, dir, "Vim", [
    profile(url, "Saved", "session"),
  ]);
  d.bookmarks.save(url, job, 3, 2);
  const options = studioOptions("watch", ["--job", "earlier", "--url", url]);
  expect(options.target?.auth).toBe("none");
  d.open("watch", options.job);
  d.openProfile(options.target!);
  await idle();
  expect(d.monitor?.data).toMatchObject({
    job: "earlier",
    archived: true,
    tokens: 128,
  });
  expect(calls.every((x) => x === null)).toBe(true);
  expect((await Bun.file(join(dir, "endpoints.json")).json()).profiles).toEqual(
    [profile(url, "Saved", "session")],
  );
  expect(
    studioOptions("compare", ["--url", url, "--key-env"]).target?.auth,
  ).toBe("environment");
  expect(() => studioOptions("watch", ["--job", ".."])).toThrow(
    "Invalid Studio identifier",
  );
});
