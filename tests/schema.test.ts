import { test, expect } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { operations } from "../src/atlas";
import { profile, StudioClient } from "../src/remote";
import { prepare, specification, type SchemaDoc } from "../src/schema";
import { RequestForm } from "../src/request";
const row = (value: string) => ({ name: "Operation", value, detail: "studio" });
const doc: SchemaDoc = {
  paths: {
    "/jobs/{run}": {
      post: {
        parameters: [
          { in: "path", name: "run", required: true },
          { in: "query", name: "detail", schema: { type: "boolean" } },
          { in: "header", name: "X-HF-Token" },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/Job" },
            },
          },
        },
      },
    },
    "/upload": {
      post: {
        requestBody: {
          required: true,
          content: {
            "multipart/form-data": {
              schema: {
                properties: {
                  file: { type: "string", format: "binary" },
                  notes: { type: "string" },
                },
                required: ["file"],
              },
            },
          },
        },
      },
    },
    "/status": { get: {} },
  },
  components: {
    schemas: {
      Job: {
        properties: {
          steps: { type: "integer" },
          options: { anyOf: [{ type: "array" }, { type: "null" }] },
          access_token: { type: "string" },
        },
        required: ["steps"],
      },
    },
  },
};
test("generated forms preserve typed request values and require explicit confirmation", () => {
  const spec = specification(doc, row("POST /jobs/{run}"));
  expect(spec.fields.slice(0, 2).map((f) => f.name)).toEqual(["run", "steps"]);
  const form = new RequestForm(spec, "Arrows");
  const k = (name: string) => form.key({ name, sequence: name });
  k("r");
  expect(form.message).toContain("Enter run");
  for (const v of [
    "team one",
    "15",
    "true",
    "token-value",
    '["test",4]',
    "secret-value",
  ]) {
    k("return");
    form.insert(v);
    k("tab");
  }
  k("r");
  expect(form.screen).toBe("review");
  expect(form.ready?.path).toBe("/jobs/team%20one?detail=true");
  expect(form.ready?.headers["X-HF-Token"]).toBe("token-value");
  expect(JSON.parse(form.ready!.body as string)).toEqual({
    steps: 15,
    options: ["test", 4],
    access_token: "secret-value",
  });
  expect(form.ready!.summary.join(" ")).not.toContain("secret-value");
  expect(form.ready!.summary.join(" ")).not.toContain("token-value");
  expect(k("return")).toBeUndefined();
  expect(k("y")).toBe("send");
  k("escape");
  expect(form.screen).toBe("form");
  form.values.set(spec.fields[0], "..");
  expect(() => prepare(spec, form.values)).toThrow("path segment");
  form.values.set(spec.fields[0], "one");
  form.values.set(spec.fields[1], "three");
  expect(() => prepare(spec, form.values)).toThrow("whole number");
});
test("the form does not follow remote schema references, unsafe routes or arbitrary headers", () => {
  for (const path of [
    "//remote",
    "/../hello",
    "/a?q=1",
    "/%2e%2e/x",
    "/bad\\evil",
  ]) {
    expect(() =>
      specification({ paths: { [path]: { get: {} } } }, row("GET " + path)),
    ).toThrow("safely");
  }
  expect(() =>
    specification(
      {
        paths: {
          "/x": {
            get: {
              parameters: [
                { in: "header", name: "Authorization", required: true },
              ],
            },
          },
        },
      },
      row("GET /x"),
    ),
  ).toThrow("header");
});
test("multipart uploads, inspected GETs, redacted response previews and no-clobber saves", async () => {
  const dir = mkdtempSync(join(tmpdir(), "sloth-form-"));
  const file = join(dir, "set.jsonl"),
    out = join(dir, "reply.bin");
  writeFileSync(file, "data");
  let uploaded = "";
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    async fetch(r) {
      const path = new URL(r.url).pathname;
      if (path === "/openapi.json") return Response.json(doc);
      if (path === "/upload") {
        const body = await r.formData();
        uploaded = await (body.get("file") as File).text();
        return new Response(new Uint8Array([5, 1, 0, 255]), {
          headers: { "Content-Type": "application/octet-stream" },
        });
      }
      return Response.json({ count: 2, api_key: "hidden", active: true });
    },
  });
  try {
    const client = new StudioClient(
      profile("localhost:" + server.port, "A", "none"),
    );
    const signal = AbortSignal.timeout(2000);
    expect(await client.directory(signal)).toHaveLength(3);
    const spec = client.spec(row("POST /upload"));
    const values = new Map([[spec.fields[0], file]]);
    const call = prepare(spec, values);
    expect(call.summary[0]).toContain("Upload");
    const reply = await client.send(call, signal, () => {});
    expect(uploaded).toBe("data");
    expect(reply.data.byteLength).toBe(4);
    const form = new RequestForm(spec, "Vim");
    form.reply = reply;
    form.screen = "reply";
    form.key({ name: "s" });
    form.insert(file);
    form.key({ name: "return" });
    expect(readFileSync(file, "utf8")).toBe("data");
    expect(String(form.screen)).toBe("save");
    form.input.set(out);
    form.key({ name: "return" });
    expect([...readFileSync(out)]).toEqual([5, 1, 0, 255]);
    const get = new RequestForm(client.spec(row("GET /status")), "Emacs");
    get.key({ name: "return" });
    expect(get.key({ name: "return" })).toBe("send");
    const json = await client.send(get.ready!, signal, () => {});
    expect(json.preview).toContain("active");
    expect(json.preview).not.toContain("hidden");
  } finally {
    server.stop(true);
    rmSync(dir, { recursive: true, force: true });
  }
});
const openapi = process.env.TEST_STUDIO_SCHEMA;
test.skipIf(!openapi)(
  "build every HTTP operation in the supplied Studio schema",
  () => {
    const schema = JSON.parse(readFileSync(openapi!, "utf8"));
    const entries = operations(schema.paths);
    expect(entries.length).toBeGreaterThan(0);
    for (const entry of entries) {
      const spec = specification(schema, entry);
      const form = new RequestForm(spec, "Arrows");
      expect(form.render(82, 18).rows.length, entry.value).toBeLessThanOrEqual(
        18,
      );
      expect(spec.method + " " + spec.path).toBe(entry.value);
    }
  },
);

test("Hub IDs are encoded as one path value and optional raw bodies keep nested keys out of reviews", () => {
  const paths = {
    "/model/{id}": {
      post: {
        parameters: [
          { in: "path" as const, name: "id", required: true },
          {
            in: "query" as const,
            name: "temperature",
            schema: { type: "number", minimum: 0, maximum: 2 },
          },
        ],
      },
    },
  };
  const spec = specification({ paths }, row("POST /model/{id}"));
  const [id, temp, body] = spec.fields;
  const raw = '{"model":"moon","provider":{"api_key":"sample-private-value"}}';
  const data = new Map([
    [id, "team/model"],
    [temp, "0"],
    [body, raw],
  ]);
  const call = prepare(spec, data);
  expect(call.path).toBe("/model/team%2Fmodel?temperature=0");
  expect(call.body).toBe(raw);
  expect(call.summary.join(" ")).toContain("moon");
  expect(call.summary.join(" ")).not.toContain("sample-private-value");
  data.set(temp, "2.1");
  expect(() => prepare(spec, data)).toThrow("at most 2");
  data.set(temp, "-1");
  expect(() => prepare(spec, data)).toThrow("at least 0");
  data.delete(temp);
  for (const path of ["team/../etc", "team/./model", "//host", "a\\b"]) {
    data.set(id, path);
    expect(() => prepare(spec, data)).toThrow("path segment");
  }
});
