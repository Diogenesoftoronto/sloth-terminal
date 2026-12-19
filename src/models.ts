import { readdirSync, existsSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { homedir } from "node:os";

export type Model = { name: string; detail: string; value: string };
export const hub = [
  ["unsloth/Qwen3-0.6B", "0.6B  ·  Qwen 3"],
  ["Qwen/Qwen2.5-0.5B-Instruct", "0.5B  ·  Instruct"],
  ["unsloth/Llama-3.2-1B-Instruct", "1B  ·  Llama 3.2"],
  ["unsloth/gemma-3-1b-it", "1B  ·  Gemma 3"],
  ["unsloth/Qwen3-4B", "4B  ·  Qwen 3"],
  ["unsloth/Qwen3-8B", "8B  ·  Qwen 3"],
].map(([name, detail]) => ({ name, detail, value: name }));
export function models(
  command: string,
  dir = process.env.SLOTH_MODELS_DIR || join(homedir(), ".unsloth", "models"),
) {
  const local: Model[] = [];
  try {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = resolve(dir, entry.name);
      const gguf =
        /\.gguf$/i.test(entry.name) &&
        !/mmproj/i.test(entry.name) &&
        !["train", "eval"].includes(command);
      const weights =
        entry.isDirectory() && existsSync(join(path, "config.json"));
      if ((gguf && !entry.isDirectory()) || weights) {
        let bytes = 0;
        if (gguf)
          try {
            bytes = statSync(path).size;
          } catch {}
        const size = bytes
          ? "  ·  " +
            (bytes >= 2 ** 30
              ? (bytes / 2 ** 30).toFixed(1) + " GiB"
              : Math.round(bytes / 2 ** 20) + " MiB")
          : "";
        local.push({
          name: entry.name,
          value: path,
          detail: gguf ? "Local  ·  GGUF" + size : "Local  ·  weights",
        });
      }
    }
  } catch {}
  return [...local, ...hub];
}
