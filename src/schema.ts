// Only the OpenAPI features needed by Studio's published HTTP operations.
// Resolve local references, never load schemas from a second host.
import type { Model } from "./models";
import { cleanInput } from "./input";
import { statSync } from "node:fs";
import { basename } from "node:path";

type Schema = {
  $ref?: string;
  type?: string;
  title?: string;
  description?: string;
  minimum?: number;
  maximum?: number;
  format?: string;
  enum?: unknown[];
  default?: unknown;
  anyOf?: Schema[];
  oneOf?: Schema[];
  allOf?: Schema[];
  items?: Schema;
  required?: string[];
  properties?: Record<string, Schema>;
};
type Location = "path" | "query" | "header" | "body" | "json";
type Parameter = {
  name: string;
  in: Location;
  description?: string;
  required?: boolean;
  schema?: Schema;
};
type Operation = {
  parameters?: Parameter[];
  description?: string;
  requestBody?: {
    required?: boolean;
    content?: Record<string, { schema?: Schema }>;
  };
};
export type SchemaDoc = {
  paths: Record<string, Record<string, Operation>>;
  components?: { schemas?: Record<string, Schema> };
};
export type Field = {
  name: string;
  in: Location;
  type: string;
  hint: string;
  required: boolean;
  secret: boolean;
  minimum?: number;
  maximum?: number;
  choices: string[];
  file: boolean;
  many: boolean;
  fallback: string;
};
export type Spec = {
  title: string;
  method: string;
  path: string;
  description: string;
  fields: Field[];
  multipart: boolean;
  needsBody: boolean;
};
export type Prepared = {
  method: string;
  path: string;
  headers: Record<string, string>;
  body?: string | FormData;
  summary: string[];
  confirm: boolean;
};
const safe = (v: unknown) =>
  typeof v === "string" ? cleanInput(v).slice(0, 2400) : "";
export const privateName = (s: string) =>
  /password|secret|credential|(?:^|[_-])(?:api[_-]?key|access[_-]?key|token|authorization|cookie|refresh[_-]?token|auth[_-]?token|access[_-]?token)(?:$|[_-])/i.test(
    s,
  );
const apiHeaders = new Set([
  "x-unsloth-hf-token",
  "x-hf-token",
  "last-event-id",
]);
export function previewValue(field: Field, value: string) {
  if (field.secret) return "••••••";
  if (!["json", "array", "object"].includes(field.type)) return value;
  try {
    return JSON.stringify(JSON.parse(value), (key, v) =>
      privateName(key) ? "••••••" : v,
    );
  } catch {
    return value;
  }
}
export function specification(doc: SchemaDoc, row: Model): Spec {
  const space = row.value.indexOf(" ");
  const method = row.value.slice(0, space),
    path = row.value.slice(space + 1);
  const op = doc.paths?.[path]?.[method.toLowerCase()];
  if (
    !op ||
    !["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"].includes(
      method,
    ) ||
    !/^\/(?!\/)/.test(path) ||
    /[\\?#\s%]/.test(path) ||
    path.split("/").some((s) => s === "." || s === "..")
  )
    throw Error("This route cannot be opened safely.");
  const resolve = (arg: Schema = {}, depth = 0): Schema => {
    if (depth > 10 || !arg || typeof arg !== "object") return {};
    if (arg.$ref) {
      const prefix = "#/components/schemas/";
      if (!arg.$ref.startsWith(prefix)) return {};
      return resolve(
        doc.components?.schemas?.[arg.$ref.slice(prefix.length)] || {},
        depth + 1,
      );
    }
    const variants = arg.anyOf || arg.oneOf || arg.allOf;
    if (Array.isArray(variants)) {
      const options = variants.filter((s) => s && s.type !== "null");
      if (options.length === 1)
        return { ...resolve(options[0], depth + 1), ...arg };
      return { ...arg, type: "json" };
    }
    return arg;
  };
  const fields: Field[] = [];
  const add = (p: Parameter) => {
    if (typeof p.name !== "string" || safe(p.name) !== p.name)
      throw Error("Invalid parameter name.");
    if (p.in === "header" && !apiHeaders.has(p.name.toLowerCase())) {
      if (p.required) throw Error("This route needs an unsupported header.");
      return;
    }
    const schema = resolve(p.schema);
    const type = schema.type || "string";
    const many = type === "array";
    const inner = many ? resolve(schema.items) : schema;
    const file = inner.format === "binary";
    const secret = privateName(p.name) || inner.format === "password";
    const choices = Array.isArray(schema.enum)
      ? schema.enum.map((x) => safe(String(x)))
      : type === "boolean"
        ? ["true", "false"]
        : [];
    fields.push({
      name: p.name,
      in: p.in,
      type,
      file,
      many,
      secret,
      choices,
      required: !!p.required,
      minimum: typeof schema.minimum === "number" ? schema.minimum : undefined,
      maximum: typeof schema.maximum === "number" ? schema.maximum : undefined,
      hint: safe(p.description || schema.description || schema.title),
      fallback:
        secret || file || schema.default == null
          ? ""
          : safe(
              typeof schema.default === "string"
                ? schema.default
                : JSON.stringify(schema.default),
            ),
    });
  };
  for (const param of op.parameters || []) {
    if (["path", "query", "header"].includes(param.in)) add(param);
  }
  const content = op.requestBody?.content;
  const multipart = !!content?.["multipart/form-data"];
  const needsBody = !!op.requestBody?.required;
  if (content) {
    const raw =
      content[multipart ? "multipart/form-data" : "application/json"]?.schema;
    if (!raw) throw Error("Unsupported request format.");
    const schema = resolve(raw);
    if (schema.properties && Object.keys(schema.properties).length) {
      for (const [name, child] of Object.entries(schema.properties))
        add({
          name,
          in: "body",
          required: needsBody && !!schema.required?.includes(name),
          schema: child,
        });
    } else
      add({
        name: "Body JSON",
        in: "json",
        required: needsBody,
        schema: { ...schema, type: "json" },
      });
  } else if (["POST", "PUT", "PATCH"].includes(method)) {
    // Some Studio routes parse the body directly and publish no body schema.
    add({
      name: "Body JSON",
      in: "json",
      schema: {
        type: "json",
        description:
          "This route has no published body fields. Leave blank unless the server expects JSON.",
      },
    });
  }
  fields.sort((a, b) => Number(b.required) - Number(a.required));
  return {
    title: row.name,
    method,
    path,
    fields,
    multipart,
    needsBody,
    description: safe(op.description),
  };
}

function typed(field: Field, raw: string) {
  const kind = field.type;
  const invalid = (label: string): never => {
    throw Error("Enter " + label + " for " + field.name + ".");
  };
  if (field.choices.length && !field.choices.includes(raw))
    return invalid(field.choices.join(" or "));
  if (kind === "boolean") {
    if (!["true", "false"].includes(raw)) return invalid("true or false");
    return raw === "true";
  }
  if (kind === "integer" || kind === "number") {
    if (
      !Number.isFinite(Number(raw)) ||
      (kind === "integer" && !Number.isSafeInteger(Number(raw)))
    )
      return invalid(kind === "integer" ? "a whole number" : "a number");
    const n = Number(raw);
    if (field.minimum !== undefined && n < field.minimum)
      return invalid("a value of at least " + field.minimum);
    if (field.maximum !== undefined && n > field.maximum)
      return invalid("a value of at most " + field.maximum);
    return n;
  }
  if (kind === "json" || kind === "object" || kind === "array") {
    let v: unknown;
    try {
      v = JSON.parse(raw);
    } catch {
      return invalid("valid JSON");
    }
    if (kind === "array" && !Array.isArray(v)) return invalid("a JSON array");
    if (kind === "object" && (!v || typeof v !== "object" || Array.isArray(v)))
      return invalid("a JSON object");
    return v;
  }
  return raw;
}
export function prepare(spec: Spec, values: Map<Field, string>): Prepared {
  const query = new URLSearchParams();
  const headers: Record<string, string> = {};
  const summary: string[] = [];
  const bodyFields: Record<string, unknown> = Object.create(null);
  const form = new FormData();
  let path = spec.path,
    hasBody = false,
    json: unknown;
  for (const field of spec.fields) {
    const val = values.get(field);
    if (!val?.trim()) {
      if (field.required) throw Error("Enter " + field.name + " first.");
      continue;
    }
    const data = typed(field, val);
    const name = field.name;
    let printable = previewValue(field, val);
    if (field.in === "path") {
      if (
        val.includes("\\") ||
        val
          .split("/")
          .some((segment) => segment === "." || segment === ".." || !segment)
      )
        throw Error("Use a valid path segment for " + name + ".");
      path = path.replaceAll("{" + name + "}", () => encodeURIComponent(val));
    } else if (field.in === "header") {
      if (/[\r\n]/.test(val) || !apiHeaders.has(name.toLowerCase()))
        throw Error("Invalid request header.");
      headers[name] = val;
    } else if (field.in === "query") {
      for (const value of Array.isArray(data) ? data : [data])
        query.append(name, String(value));
    } else {
      hasBody = true;
      if (field.in === "json") json = data;
      else if (spec.multipart) {
        const files: string[] = [];
        for (const part of Array.isArray(data) ? data : [data]) {
          if (field.file) {
            if (
              typeof part !== "string" ||
              !statSync(part, { throwIfNoEntry: false })?.isFile()
            )
              throw Error("Choose a readable file for " + name + ".");
            const file = Bun.file(part);
            form.append(name, file, basename(part));
            files.push(
              part + " (" + file.size.toLocaleString("en-US") + " bytes)",
            );
          } else
            form.append(
              name,
              typeof part === "string" ? part : JSON.stringify(part),
            );
        }
        if (files.length) printable = "Upload " + files.join(", ");
      } else bodyFields[name] = data;
    }
    summary.push(field.in + "  ·  " + name + " = " + printable);
  }
  if (/[{}]/.test(path))
    throw Error("Fill every path parameter before sending.");
  if (query.size) path += "?" + query.toString();
  const body =
    hasBody || spec.needsBody
      ? spec.multipart
        ? form
        : JSON.stringify(json === undefined ? bodyFields : json)
      : undefined;
  if (typeof body === "string") headers["Content-Type"] = "application/json";
  return {
    path,
    method: spec.method,
    headers,
    body,
    summary,
    confirm: !["GET", "HEAD"].includes(spec.method),
  };
}
