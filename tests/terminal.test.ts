import { test, expect } from "bun:test";
import { mkdtempSync, rmSync, readFileSync, symlinkSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";

const binary = process.env.TEST_SLOTH_CLI;
const root = resolve(import.meta.dir, "..");
async function terminal(
  args: string[],
  run: (state: {
    key: (k: string) => void;
    wait: (word: string) => Promise<void>;
    exit: () => Promise<void>;
    directory: string;
    resize: (w: number, h: number) => void;
  }) => Promise<void>,
) {
  const directory = mkdtempSync(join(tmpdir(), "sloth-pty-"));
  const decoder = new TextDecoder();
  let output = "";
  const env = {
    ...process.env,
    TERM: "xterm-256color",
    XDG_CONFIG_HOME: directory,
    UNSLOTH_BIN: "/no/sloth-test-backend",
    SLOTH_MODELS_DIR: directory,
    PATH: directory + ":" + process.env.PATH,
  };
  if (binary) symlinkSync(resolve(binary), join(directory, "sloth"));
  const cmd = binary ? ["sloth"] : [process.execPath, join(root, "src/cli.ts")];
  const child = Bun.spawn([...cmd, ...args], {
    env,
    cwd: directory,
    terminal: {
      cols: 104,
      rows: 32,
      data(_, data) {
        output += decoder.decode(data, { stream: true });
      },
    },
  });
  const pty = child.terminal!;
  const wait = async (word: string) => {
    const start = performance.now();
    while (!output.includes(word) && performance.now() - start < 2800)
      await Bun.sleep(12);
    if (!output.includes(word))
      throw Error(
        "Missing " +
          word +
          " from " +
          args.join(" ") +
          " in terminal output. Last output " +
          JSON.stringify(output.slice(-240)),
      );
    output = "";
  };
  const exit = async () => {
    const start = performance.now();
    while (child.exitCode === null && performance.now() - start < 2200)
      await Bun.sleep(12);
    expect(child.exitCode).toBe(0);
  };
  try {
    await run({
      key: (k) => pty.write(k),
      wait,
      exit,
      directory,
      resize: (w, h) => pty.resize(w, h),
    });
  } finally {
    if (child.exitCode === null) child.kill("SIGKILL");
    await child.exited;
    pty.close();
    rmSync(directory, { recursive: true, force: true });
  }
}
test("endpoint starts from another directory, accepts paste and exits back to the shell", async () => {
  await terminal(
    ["endpoint", "--still", "--vim"],
    async ({ key, wait, exit, directory }) => {
      await wait("Connect to Studio");
      key("\x1b[200~https://studio.example.org/mount/v1\x1b[201~");
      await wait("Address filled in");
      key("Aurora");
      await Bun.sleep(80);
      key("\x13");
      await wait("Saved Aurora");
      const file = JSON.parse(
        readFileSync(
          join(directory, "sloth-terminal", "endpoints.json"),
          "utf8",
        ),
      );
      expect(file.profiles).toEqual([
        {
          name: "Aurora",
          url: "https://studio.example.org/mount",
          auth: "none",
        },
      ]);
      key("\x1b");
      await exit();
    },
  );
}, 10000);
test("art pauses, handles an unknown key, steps and redraws after resize", async () => {
  await terminal(["art"], async ({ key, wait, exit, resize }) => {
    await wait("SPACE pause");
    key(" ");
    await wait("SPACE play");
    key("x");
    await Bun.sleep(40);
    key("\x1b[C");
    await wait("█");
    key("f");
    await wait("SPACE pause");
    resize(44, 20);
    await wait("F glow");
    key("q");
    await wait("\x1b[?1049l");
    await exit();
  });
}, 10000);
test.skipIf(!binary || !process.env.TEST_SLOTH_CRT)(
  "CRT uses its adjacent native renderer via PATH and refuses to overwrite snapshots",
  () => {
    const directory = mkdtempSync(join(tmpdir(), "sloth-glass-"));
    try {
      symlinkSync(resolve(binary!), join(directory, "sloth"));
      const env = {
        ...process.env,
        XDG_CONFIG_HOME: directory,
        PATH: directory + ":" + process.env.PATH,
      };
      const snap = () =>
        Bun.spawnSync(
          ["sloth", "crt", "--snapshot", "shot.png", "endpoint", "--still"],
          { cwd: directory, env },
        );
      const res = snap();
      expect(res.exitCode, res.stderr.toString()).toBe(0);
      const data = readFileSync(join(directory, "shot.png"));
      expect(data.subarray(1, 4).toString()).toBe("PNG");
      expect([data.readUInt32BE(16), data.readUInt32BE(20)]).toEqual([
        1600, 1000,
      ]);
      expect(data.length).toBeGreaterThan(55000);
      expect(snap().exitCode).toBe(2);
      expect(readFileSync(join(directory, "shot.png")).equals(data)).toBe(true);
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  },
  10000,
);
test("terminal connects by profile, runs a filtered command, and leaves the server running on exit", async () => {
  const requests: string[] = [];
  const studio = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch(req) {
      const url = new URL(req.url);
      requests.push(url.pathname);
      if (url.pathname === "/v1/models")
        return Response.json({ data: [{ id: "Pine", loaded: true }] });
      if (url.pathname === "/api/train/status")
        return Response.json({
          job_id: "job-forest",
          phase: "training",
          is_training_running: true,
          details: { step: 8, total_steps: 100, loss: 2.4 },
          metric_history: { steps: [1, 8], loss: [4.6, 2.4] },
        });
      return new Response(null, { status: 404 });
    },
  });
  const previous = process.env.SLOTH_STUDIO_URL;
  try {
    process.env.SLOTH_STUDIO_URL = "http://127.0.0.1:" + studio.port;
    await terminal(
      ["endpoint", "--profile", "From environment", "--still", "--emacs"],
      async ({ key, wait, exit, resize }) => {
        await wait("Choose a model");
        key("?");
        await wait("Commands");
        key("live");
        await wait("Live training");
        key("\r");
        await wait("job-forest");
        key("2");
        await wait("Studio messages");
        resize(54, 21);
        await wait("Step 8 / 100");
        key("q");
        await exit();
      },
    );
    expect(requests).toContain("/api/train/status");
    expect(requests).not.toContain("/api/train/stop");
  } finally {
    if (previous === undefined) delete process.env.SLOTH_STUDIO_URL;
    else process.env.SLOTH_STUDIO_URL = previous;
    studio.stop(true);
  }
}, 15000);
