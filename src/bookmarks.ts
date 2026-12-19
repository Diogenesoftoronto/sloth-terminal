import { readFileSync, unlinkSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { storePrivate, text, num } from "./remote";

export const watchTabs = ["Overview", "Events", "Devices", "Metrics"] as const;
export type Bookmark = {
  job: string;
  step?: number;
  tab: number;
  updated: number;
};
const file = (url: string) =>
  createHash("sha256").update(url).digest("hex") + ".json";

// A separate file per endpoint lets two Sloth windows watch different servers
// without competing to replace a shared session list.
export class Bookmarks {
  constructor(private dir?: string) {
    if (dir) this.dir = join(dir, "watches");
  }
  read(url: string): Bookmark | undefined {
    if (!this.dir) return;
    try {
      const mark = JSON.parse(readFileSync(join(this.dir, file(url)), "utf8"));
      if (!mark.job || text(mark.job) !== mark.job || !num(mark.updated))
        return;
      return {
        job: mark.job,
        step: num(mark.step),
        tab: Number.isInteger(mark.tab) && watchTabs[mark.tab] ? mark.tab : 0,
        updated: mark.updated,
      };
    } catch {
      return;
    }
  }
  save(url: string, job: string, step: number | undefined, tab: number) {
    if (!this.dir || !job) return;
    storePrivate(this.dir, file(url), { job, step, tab, updated: Date.now() });
  }
  forget(url: string) {
    if (!this.dir) return;
    try {
      unlinkSync(join(this.dir, file(url)));
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
    }
  }
}
