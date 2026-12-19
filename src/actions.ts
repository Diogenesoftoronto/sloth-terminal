import type { Model } from "./models";

// Each shortcut opens the same schema-driven form as F3. Only offer actions
// advertised by the selected server. Availability can change across releases.
const groups = {
  Models: [
    [
      "Browse model IDs",
      "Models available to this Studio server",
      "GET /api/models/list",
    ],
    [
      "Load a model",
      "Choose weights and a context window",
      "POST /api/inference/load",
    ],
    [
      "See what's running",
      "Inspect loaded models and context sizes",
      "GET /api/inference/loaded-models",
    ],
    [
      "Unload a model",
      "Release memory on the server",
      "POST /api/inference/unload",
    ],
    ["Create embeddings", "Turn text into vectors", "POST /v1/embeddings"],
  ],
  Train: [
    [
      "Check hardware",
      "See utilization before you start",
      "GET /api/train/hardware",
    ],
    [
      "Preview tokens",
      "Check how a sample will be tokenized",
      "POST /api/train/token-preview",
    ],
    [
      "Start training",
      "Configure a new run on this server",
      "POST /api/train/start",
    ],
    ["Training history", "Browse earlier runs", "GET /api/train/runs"],
    [
      "Open a checkpoint",
      "Prepare a model for export",
      "POST /api/export/load-checkpoint",
    ],
    [
      "Export GGUF",
      "Choose a quantization for local inference",
      "POST /api/export/export/gguf",
    ],
    [
      "Export LoRA",
      "Save the adapter on its own",
      "POST /api/export/export/lora",
    ],
    [
      "Merge weights",
      "Export the fine-tuned model",
      "POST /api/export/export/merged",
    ],
  ],
  Data: [
    [
      "Find datasets",
      "List local datasets on the server",
      "GET /api/datasets/local",
    ],
    [
      "Upload a dataset",
      "Choose a file on this computer",
      "POST /api/datasets/upload",
    ],
    [
      "Check the format",
      "Inspect fields before training",
      "POST /api/datasets/check-format",
    ],
    ["Data recipes", "Browse saved recipes", "GET /api/data-recipe/recipes"],
    [
      "Validate a recipe",
      "Check a generation pipeline",
      "POST /api/data-recipe/validate",
    ],
    ["Generate a dataset", "Run a data recipe", "POST /api/data-recipe/jobs"],
    [
      "Search knowledge",
      "Look up passages in indexed documents",
      "POST /api/rag/search",
    ],
    [
      "Knowledge bases",
      "Explore document collections",
      "GET /api/rag/knowledge-bases",
    ],
  ],
  Media: [
    ["Text to speech", "Synthesize a voice clip", "POST /v1/audio/speech"],
    [
      "Audio models",
      "See available audio models",
      "GET /api/inference/audio/catalog",
    ],
    [
      "Generate audio",
      "Configure audio generation",
      "POST /api/inference/audio/generate",
    ],
    [
      "Load an image model",
      "Choose diffusion weights",
      "POST /api/inference/images/load",
    ],
    [
      "Create an image",
      "Set a prompt, size and seed",
      "POST /v1/images/generations",
    ],
    [
      "Image gallery",
      "Browse generated images",
      "GET /api/inference/images/gallery",
    ],
    [
      "Load a video model",
      "Prepare video generation",
      "POST /api/inference/video/load",
    ],
    [
      "Create a video",
      "Queue a clip on the server",
      "POST /api/inference/video/generate",
    ],
    ["Video gallery", "Browse saved clips", "GET /api/inference/video/gallery"],
  ],
  Studio: [
    [
      "Hardware",
      "Inspect devices and system memory",
      "GET /api/system/hardware",
    ],
    [
      "Disk space",
      "Check space for weights and outputs",
      "GET /api/system/disk",
    ],
    ["Providers", "Inspect configured providers", "GET /api/providers/"],
    ["Skills", "Browse installed skills", "GET /api/skills"],
    ["Scheduled tasks", "Inspect scheduled work", "GET /api/scheduled-tasks"],
    ["Task history", "Check completed runs", "GET /api/scheduled-tasks/runs"],
  ],
};
export type ActionPage = { name: string; items: Model[] };
export function actionPages(directory: Model[]): ActionPage[] {
  const routes = new Set(directory.map((m) => m.value));
  return Object.entries(groups)
    .map(([name, list]) => ({
      name,
      items: list
        .filter(([, , route]) => routes.has(route))
        .map(([name, detail, value]) => ({ name, detail, value })),
    }))
    .filter((section) => section.items.length);
}
