import { Monitor } from "./watch";
import { Wizard } from "./wizard";
import { Compare } from "./compare";
import { StudioClient } from "./remote";
import { defineStories, story } from "textbook-sh";
import { frameMs } from "./art";
import { models } from "./models";
import { RequestForm } from "./request";
import { specification } from "./schema";
import { Session } from "./state";
import { panel, styled, view } from "./view";

export default defineStories({
  title: "Unsloth/Workbench",
  description: "Offline views with no backend calls.",
});
type Scene =
  | "keys"
  | "home"
  | "form"
  | "review"
  | "models"
  | "endpoint"
  | "chat"
  | "request"
  | "guide"
  | "inspect"
  | "plan"
  | "playground"
  | "answers"
  | "commands"
  | "training";
function scene(name: string, page: Scene) {
  return story({
    name,
    render(renderer) {
      const s = new Session(
        { mode: "Vim", motion: true },
        null,
        false,
        () => {},
        () => "",
        () => {},
      );
      if (
        page === "endpoint" ||
        page === "chat" ||
        page === "request" ||
        page === "training" ||
        page === "guide" ||
        page === "inspect" ||
        page === "plan" ||
        page === "playground" ||
        page === "answers" ||
        page === "commands"
      ) {
        const d = s.desk;
        d.open();
        d.profiles.unshift({
          url: "https://studio.example.org",
          name: "Moonrise",
          auth: "session",
        });
        if (page !== "endpoint") {
          d.checked.set(d.current.url, { ms: 32, count: 2 });
          d.models = [
            {
              name: "Qwen2.5-0.5B-Instruct",
              value: "qwen",
              detail: "Loaded  ·  32,768 ctx",
              loaded: true,
            },
          ];
          d.screen = "models";
        }
        if (page === "commands") {
          d.key({ name: "?", sequence: "?" });
        } else if (page === "guide" || page === "inspect" || page === "plan") {
          const w = (d.wizard = new Wizard(
            {
              models: models("train", "/dev/null"),
              datasets: [
                {
                  name: "Forest guide",
                  value: "forest.jsonl",
                  detail: "On server  ·  4 rows",
                  local: true,
                },
              ],
              cpu: false,
              blocked: "",
              unavailable: [],
              hardware: {
                backend: "cuda",
                devices: [{ id: 0, name: "RTX 4090", used: 3, total: 24 }],
              },
            },
            s.prefs.mode,
          ));
          if (page !== "guide") {
            w.selectModel("unsloth/Qwen3-0.6B");
            w.dataset = w.catalog.datasets[0];
            w.inspected({
              columns: ["instruction", "output"],
              format: "alpaca",
              manual: false,
              mapping: {},
              count: 4,
              image: false,
              audio: false,
              warning: "",
              examples: [
                {
                  instruction: "How do you follow the trail after dusk?",
                  output: "Follow the white blazes back to the bridge.",
                },
              ],
            });
            if (page === "plan") {
              w.values.project = "Moonrise";
              w.reviewed({
                mode: "single",
                hardware: w.catalog.hardware,
                gpuIds: [0],
                estimate: 4.8,
                warnings: [],
                error: "",
                reason: "",
              });
            }
          }
        } else if (page === "playground" || page === "answers") {
          const server = { ...d.current, auth: "none" as const };
          d.models.push({
            name: "Moonrise LoRA",
            value: "tuned",
            loaded: true,
            detail: "Loaded",
          });
          const c = (d.compare = new Compare(
            { server, client: new StudioClient(server), models: d.models },
            d.models[0],
            d.profiles,
            s.prefs.mode,
          ));
          c.key({ name: "return" });
          if (page === "answers") {
            c.prompt = "Give a two-word name to a moonlit forest.";
            c.highlight = true;
            c.lanes.forEach((l, i) => {
              l.state = "done";
              l.text = i ? "Whispering Grove" : "Moonlit Path";
              l.first = i ? 520 : 428;
              l.elapsed = i ? 830 : 750;
              l.stats = { tokens: 4 };
            });
          }
        } else if (page === "chat") {
          d.key({ name: "return" });
          d.thread.messages.push(
            {
              role: "user",
              content: "Which planet is known as the Red Planet?",
            },
            { role: "assistant", content: "Mars." },
          );
          d.thread.draft.set("How long is a Martian day?");
        } else if (page === "request") {
          d.screen = "directory";
          const path = "/v1/models";
          const spec = specification(
            {
              paths: {
                [path]: {
                  get: {
                    description: "List the models on this server.",
                    parameters: [
                      {
                        in: "query",
                        name: "output_modalities",
                        schema: { type: "string" },
                      },
                    ],
                  },
                },
              },
            },
            {
              name: "List models",
              value: "GET " + path,
              detail: "openai-compat",
            },
          );
          d.request = new RequestForm(spec, s.prefs.mode);
        } else if (page === "training") {
          d.screen = "training";
          d.monitor = new Monitor({
            phase: "training",
            message: "Saving checkpoint",
            job: "forest",
            elapsed: 421,
            eta: 258,
            epoch: 0.6,
            startStep: 0,
            tokens: 214208,
            tokenRate: 508.8,
            step: 60,
            total: 100,
            loss: 1.33,
            lr: 0.0002,
            history: [
              4.6, 4.3, 4.8, 4.1, 3.2, 3.7, 2.8, 2.2, 2.4, 1.9, 2.1, 1.7, 1.33,
            ],
          });
          d.monitor.hardware = {
            backend: "cuda",
            devices: [
              {
                id: 0,
                name: "RTX 4090",
                temperature: 61,
                utilization: 91,
                used: 14.8,
                total: 24,
                power: 280,
              },
            ],
          };
        }
      } else {
        s.home = 1;
        s.example();
        if (page === "review") s.review();
        else if (page === "models") {
          s.catalog = models("train", "/dev/null");
          s.stars.add(s.catalog[0].value);
          s.go("models");
        } else s.go(page);
      }
      const width = Math.min(renderer.width, 110),
        height = Math.min(renderer.height, 32);
      const node = panel(renderer, s, width, height);
      if (
        [
          "keys",
          "home",
          "form",
          "models",
          "endpoint",
          "training",
          "guide",
          "playground",
        ].includes(page)
      ) {
        let frame = 0;
        const timer = setInterval(() => {
          node.content = styled(view(s, width, height, ++frame));
        }, frameMs);
        node.once("destroyed", () => clearInterval(timer));
      }
      return node;
    },
  });
}
export const Welcome = scene("First launch", "keys");
export const Workspace = scene("Workspace", "home");
export const Train = scene("Fine-tuning", "form");
export const Models = scene("Model picker", "models");
export const Review = scene("Dry run", "review");
export const Endpoint = scene("Connect to Studio", "endpoint");
export const Chat = scene("Remote chat", "chat");
export const Training = scene("Training metrics", "training");
export const Request = scene("Studio request", "request");
export const Commands = scene("Studio commands", "commands");
export const Guide = scene("Select training weights", "guide");
export const Examples = scene("Inspect a dataset", "inspect");
export const Plan = scene("Review training memory", "plan");
export const Playground = scene("Compare models", "playground");
export const Highlights = scene("Compare replies", "answers");
