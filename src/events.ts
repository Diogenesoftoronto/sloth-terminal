// Split on SSE records, never on network chunks. A multibyte character and
// even the two halves of CRLF can land in different packets.
export async function events(
  response: Response,
  receive: (event: string, payload: string, id: string) => boolean | void,
  maxBytes = Infinity,
) {
  if (!response.body) throw new SyntaxError("Missing event stream");
  const decoder = new TextDecoder();
  let pending = "",
    data: string[] = [],
    event = "",
    id = "",
    bytes = 0,
    record = 0;
  const dispatch = () => {
    const stop =
      data.length > 0 && receive(event || "message", data.join("\n"), id);
    event = "";
    data = [];
    record = 0;
    return stop;
  };
  const line = (s: string) => {
    if (!s) return dispatch();
    if (s.startsWith(":")) return;
    const colon = s.indexOf(":");
    const key = colon < 0 ? s : s.slice(0, colon);
    const value = colon < 0 ? "" : s.slice(colon + 1).replace(/^ /, "");
    record += s.length;
    if (record > 2 ** 20) throw new SyntaxError("Oversized SSE record");
    if (key === "event") event = value;
    else if (key === "id") id = value;
    else if (key === "data") data.push(value);
  };
  for await (const chunk of response.body) {
    bytes += chunk.length;
    if (bytes > maxBytes) throw new RangeError("Oversized stream");
    pending += decoder.decode(chunk, { stream: true });
    let nl: number;
    while ((nl = pending.indexOf("\n")) >= 0) {
      if (line(pending.slice(0, nl).replace(/\r$/, ""))) return;
      pending = pending.slice(nl + 1);
    }
    if (pending.length > 2 ** 20) throw new SyntaxError("Oversized SSE line");
  }
  if (!line((pending + decoder.decode()).replace(/\r$/, ""))) dispatch();
}
