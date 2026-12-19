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
        page === "training"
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
        if (page === "chat") {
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
          d.training = {
            phase: "training",
            message: "Saving checkpoint",
            job: "forest",
            step: 60,
            total: 100,
            loss: 1.33,
            lr: 0.0002,
            history: [
              4.6, 4.3, 4.8, 4.1, 3.2, 3.7, 2.8, 2.2, 2.4, 1.9, 2.1, 1.7, 1.33,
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
      if (["keys", "home", "form", "models", "endpoint"].includes(page)) {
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
