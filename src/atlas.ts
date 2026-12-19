import type { Model } from "./models";
type Operation = { tags?: string[]; summary?: string };
const clean = (s: string) =>
  s.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, " ");
export function operations(paths: Record<string, Record<string, Operation>>) {
  const rows: Model[] = [];
  for (const [path, verbs] of Object.entries(paths)) {
    for (const [verb, op] of Object.entries(verbs)) {
      if (!/^(get|post|put|delete|patch|head|options|trace)$/.test(verb))
        continue;
      rows.push({
        name: clean(op.summary || path),
        detail: clean(op.tags?.[0] || "studio"),
        value: verb.toUpperCase() + " " + clean(path),
      });
    }
  }
  return rows.sort(
    (a, b) => a.detail.localeCompare(b.detail) || a.name.localeCompare(b.name),
  );
}
export async function studio(cancel?: AbortSignal) {
  const port = Number(process.env.SLOTH_STUDIO_PORT || 8888);
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw Error("Invalid SLOTH_STUDIO_PORT");
  const r = await fetch("http://127.0.0.1:" + port + "/openapi.json", {
    signal: cancel
      ? AbortSignal.any([cancel, AbortSignal.timeout(5000)])
      : AbortSignal.timeout(5000),
    redirect: "error",
  });
  if (!r.ok) throw Error("Studio returned " + r.status);
  const data = (await r.json()) as { paths: Parameters<typeof operations>[0] };
  return operations(data.paths);
}
export function overview(rows: Model[]) {
  const groups = new Map<string, number>();
  for (const row of rows)
    groups.set(row.detail, (groups.get(row.detail) || 0) + 1);
  return Array.from(groups, ([name, n]) => ({
    name,
    detail: n + " operations",
    value: "Enter to explore " + name,
  }));
}
