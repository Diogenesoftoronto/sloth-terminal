import { direction, InputLine } from "./input";
import {
  gguf,
  uploadFile,
  type Dataset,
  type Inspection,
  type Payload,
  type Plan,
  type Preview,
  type TrainingCatalog,
} from "./fine-tune";
import type { Model } from "./models";
import type { Key, Prefs } from "./state";
import { StudioError } from "./remote";

export type Stage =
  | "model"
  | "data"
  | "hub"
  | "upload"
  | "inspect"
  | "map"
  | "settings"
  | "review"
  | "tokens"
  | "pending";
type Edit = "model" | "file" | "filter" | "option";
export type WizardAction =
  | "close"
  | "upload"
  | "inspect"
  | "plan"
  | "launch"
  | "check"
  | "advanced"
  | "preview"
  | "copy";
export type Setting = {
  key: string;
  label: string;
  tip: string;
  values?: string[];
  numeric?: boolean;
  min?: number;
  max?: number;
};
export const stages = ["Model", "Dataset", "Inspect", "Configure", "Review"];
const stageIndex: Record<Stage, number> = {
  model: 0,
  data: 1,
  hub: 1,
  upload: 1,
  inspect: 2,
  map: 2,
  settings: 3,
  review: 4,
  tokens: 4,
  pending: 4,
};
const methods = ["QLoRA", "LoRA", "Full", "Pretrain"];
const options: Setting[] = [
  {
    key: "method",
    label: "Method",
    tip: "QLoRA keeps the base in 4-bit. LoRA trains an adapter. Full updates all weights.",
    values: methods,
  },
  {
    key: "epochs",
    label: "Epochs",
    tip: "Passes through the training set. A step limit overrides this.",
    values: ["1", "2", "3", "5", "10"],
    numeric: true,
  },
  {
    key: "steps",
    label: "Step limit",
    tip: "Stop after this many updates. Set to 0 to use epochs.",
    values: ["0", "1", "10", "50", "100", "250", "500", "1000"],
    numeric: true,
    min: 0,
  },
  {
    key: "context",
    label: "Context",
    tip: "Maximum tokens per example. Longer contexts need more memory.",
    values: [
      "128",
      "256",
      "512",
      "1024",
      "2048",
      "4096",
      "8192",
      "16384",
      "32768",
      "65536",
    ],
    numeric: true,
    min: 1,
  },
  {
    key: "batch",
    label: "Batch size",
    tip: "Examples per device. Try 1 if the model barely fits.",
    values: ["1", "2", "4", "8", "16", "32"],
    numeric: true,
  },
  {
    key: "accum",
    label: "Accumulation",
    tip: "Steps before each optimizer update. Increases effective batch size.",
    values: ["1", "2", "4", "8", "16", "32"],
    numeric: true,
  },
  {
    key: "lr",
    label: "Learning rate",
    tip: "Step size. Full training usually needs a smaller rate than LoRA.",
    values: ["5e-6", "1e-5", "2e-5", "5e-5", "1e-4", "2e-4", "5e-4", "1e-3"],
    numeric: true,
  },
  {
    key: "rank",
    label: "LoRA rank",
    tip: "More rank adds capacity and adapter memory. Alpha follows rank.",
    values: ["4", "8", "16", "32", "64", "128", "256"],
    numeric: true,
  },
  {
    key: "save",
    label: "Save every",
    tip: "Checkpoint interval in update steps. Studio keeps the latest two.",
    values: ["1", "10", "25", "50", "100", "250", "500"],
    numeric: true,
  },
  {
    key: "packing",
    label: "Pack samples",
    tip: "Combine short examples to reduce padding. Disable for a tiny dataset.",
    values: ["off", "on"],
  },
  {
    key: "completion",
    label: "Learn from",
    tip: "Train on assistant replies only, or include prompts in the objective.",
    values: ["all tokens", "replies"],
  },
  {
    key: "parallel",
    label: "Device layout",
    tip: "Let Studio choose or request a single device, replication or sharding.",
    values: [
      "auto",
      "single",
      "layer_split",
      "ddp",
      "fsdp2",
      "tp",
      "pp",
      "cp",
      "ep",
    ],
  },
  {
    key: "devices",
    label: "GPU indices",
    tip: "Optional physical indices separated by commas, such as 0,2. Blank uses automatic selection.",
  },
  {
    key: "project",
    label: "Run name",
    tip: "Optional name to find this run again in Studio history.",
  },
];

export class Wizard {
  stage: Stage = "model";
  row = 0;
  scroll = 0;
  sample = 0;
  query = "";
  filter = new InputLine("", 120);
  input = new InputLine("", 2048);
  hub = [
    new InputLine("", 512),
    new InputLine("", 160),
    new InputLine("train", 160),
  ];
  editing?: Edit;
  file?: ReturnType<typeof uploadFile>;
  model = "";
  dataset?: Dataset;
  inspection?: Inspection;
  roles: Record<string, string> = Object.create(null);
  custom = false;
  values: Record<string, string> = {};
  plan?: Plan;
  preview: Preview[] = [];
  requestId = "";
  message = "";
  constructor(
    public catalog: TrainingCatalog,
    public mode: Prefs["mode"],
  ) {
    this.reset();
  }
  get step() {
    return stageIndex[this.stage];
  }
  get choices(): Model[] {
    const rows =
      this.stage === "model" ? this.catalog.models : this.catalog.datasets;
    const q = this.query.trim().toLowerCase();
    return q
      ? rows.filter((row) =>
          [row.value, row.name, row.detail].join(" ").toLowerCase().includes(q),
        )
      : rows;
  }
  get adapter() {
    return ["LoRA", "QLoRA"].includes(this.values.method);
  }
  get raw() {
    return (
      this.values.method === "Pretrain" ||
      ["raw", "raw_text", "text"].includes(this.inspection?.format || "")
    );
  }
  get settings() {
    return options
      .filter((o) => {
        if (this.catalog.cpu && ["devices", "parallel"].includes(o.key))
          return false;
        if (!this.adapter && o.key === "rank") return false;
        if (this.raw && o.key === "completion") return false;
        if (
          (this.inspection?.image || this.inspection?.audio) &&
          ["packing", "completion"].includes(o.key)
        )
          return false;
        return true;
      })
      .map((o) =>
        o.key !== "method"
          ? o
          : {
              ...o,
              values: gguf(this.model)
                ? ["LoRA"]
                : this.catalog.cpu
                  ? methods.slice(1)
                  : methods,
            },
      );
  }
  get roleOptions() {
    return this.inspection?.image
      ? ["", "image", "text"]
      : this.inspection?.audio
        ? ["", "audio", "text", "speaker"]
        : ["", "user", "assistant", "system"];
  }
  get tip() {
    return this.settings[this.row]?.tip;
  }
  get payload(): Payload {
    const v = this.values;
    const data = this.dataset!;
    const inspection = this.inspection!;
    const multimodal = inspection.image || inspection.audio;
    const body: Payload = {
      model_name: this.model,
      project_name: v.project || undefined,
      training_type: this.adapter
        ? "LoRA/QLoRA"
        : v.method === "Full"
          ? "Full Finetuning"
          : "Continued Pretraining",
      load_in_4bit: v.method === "QLoRA",
      use_lora: this.adapter,
      ...(gguf(this.model) ? { model_format: "gguf" } : {}),
      ...(this.adapter ? { lora_r: +v.rank, lora_alpha: +v.rank } : {}),
      ...(data.local
        ? { local_datasets: [data.value] }
        : {
            hf_dataset: data.value,
            subset: data.subset,
            train_split: data.split || "train",
          }),
      format_type: this.raw
        ? "raw"
        : this.custom || inspection.format === "custom_heuristic"
          ? "auto"
          : inspection.format,
      custom_format_mapping:
        this.custom || Object.keys(this.roles).length
          ? { ...this.roles }
          : undefined,
      is_dataset_image: inspection.image,
      is_dataset_audio: inspection.audio,
      num_epochs: +v.epochs,
      max_steps: +v.steps || undefined,
      max_seq_length: +v.context,
      learning_rate: v.lr,
      batch_size: +v.batch,
      gradient_accumulation_steps: +v.accum,
      save_steps: +v.save,
      packing: !multimodal && v.packing === "on",
      train_on_completions:
        !this.raw && !multimodal && v.completion === "replies",
      optim: this.catalog.cpu ? "adamw_torch" : "adamw_8bit",
      gradient_checkpointing: this.catalog.cpu ? "" : "unsloth",
      ...(this.catalog.cpu
        ? {}
        : {
            parallel_mode: v.parallel,
            gpu_ids: v.devices ? v.devices.split(",").map(Number) : undefined,
          }),
    };
    return Object.fromEntries(
      Object.entries(body).filter(([, value]) => value !== undefined),
    );
  }
  private reset() {
    this.values = {
      method: this.catalog.cpu || gguf(this.model) ? "LoRA" : "QLoRA",
      epochs: "1",
      steps: "0",
      context: this.catalog.cpu ? "512" : "2048",
      batch: "1",
      accum: "1",
      lr: "2e-4",
      rank: "16",
      save: "100",
      packing: "off",
      completion: "all tokens",
      parallel: "auto",
      devices: "",
      project: "",
    };
  }
  go(stage: Stage, row = 0) {
    this.stage = stage;
    this.query = "";
    this.filter.set("");
    this.editing = undefined;
    this.row = Math.max(0, row);
    this.scroll = this.sample = 0;
    this.message = "";
  }
  selectModel(model: string) {
    this.model = model;
    if (gguf(model) && this.catalog.cpu) {
      this.message =
        "CPU training needs weights such as safetensors. Pick a base model.";
      return;
    }
    if (gguf(model)) this.values.method = "LoRA";
    this.go(
      "data",
      this.catalog.datasets.findIndex((d) => d.value === this.dataset?.value),
    );
  }
  inspected(info: Inspection) {
    this.inspection = info;
    this.roles = Object.assign(Object.create(null), info.mapping);
    this.custom = info.manual;
    this.go("inspect");
  }
  reviewed(plan: Plan) {
    this.plan = plan;
    this.requestId = "sloth-" + crypto.randomUUID();
    this.preview = [];
    this.go("review");
  }
  insert(value: string) {
    if (this.stage === "hub") this.hub[this.row].insert(value);
    else if (this.editing === "filter") {
      this.filter.insert(value);
      this.query = this.filter.value;
      this.row = 0;
    } else if (this.editing) this.input.insert(value);
    else if (this.stage === "model") {
      this.editing = "model";
      this.input.set(value);
    } else if (this.stage === "data") {
      if (/^(?:[~/.]|[a-z]:[\\/])/i.test(value.trim())) {
        this.editing = "file";
        this.input.set(value);
      } else {
        this.go("hub");
        this.hub[0].set(value);
      }
    }
  }
  private change(delta: number): void {
    const setting = this.settings[this.row];
    const list = setting.values;
    if (!list) return this.editOption();
    const key = setting.key;
    const before = this.adapter;
    const i = list.indexOf(this.values[key]);
    this.values[key] = list[(i + delta + list.length) % list.length];
    if (key === "method" && before !== this.adapter)
      this.values.lr = this.adapter ? "2e-4" : "2e-5";
  }
  private editOption(): void {
    const opt = this.settings[this.row];
    if (opt.values && !opt.numeric) return this.change(1);
    this.input.set(this.values[opt.key]);
    this.editing = "option";
  }
  private acceptOption(value: string) {
    const setting = this.settings[this.row];
    if (setting.key === "lr") {
      if (
        !/^(?:\d*\.)?\d+(e[-+]?\d+)?$/i.test(value) ||
        !(+value > 0) ||
        !Number.isFinite(+value)
      )
        return "Use a positive learning rate, for example 2e-4.";
    } else if (
      setting.numeric &&
      (!/^\d+$/.test(value) ||
        !Number.isSafeInteger(+value) ||
        +value < (setting.min ?? 1))
    )
      return "Enter a whole number of at least " + (setting.min ?? 1) + ".";
    if (setting.key === "devices" && value) {
      value = value.replace(/\s/g, "");
      const indices = value.split(",").map(Number);
      if (
        !/^\d+(,\d+)*$/.test(value) ||
        new Set(indices).size !== indices.length ||
        indices.some((n) => !Number.isSafeInteger(n))
      )
        return "Use unique device indices such as 0,2.";
    }
    if (setting.key === "project" && Array.from(value).length > 80)
      return "Use up to 80 characters.";
    this.values[setting.key] = value;
    this.editing = undefined;
    return "";
  }
  private editKey(k: Key, stop: boolean) {
    if (stop) {
      if (this.editing === "filter") {
        this.query = "";
        this.row = 0;
      }
      this.editing = undefined;
      return;
    }
    if (this.editing === "filter") {
      if (k.name === "return" || k.name === "down") {
        this.editing = undefined;
        return;
      }
      this.filter.key(k);
      this.query = this.filter.value;
      this.row = 0;
      return;
    }
    if (k.name !== "return") return this.input.key(k);
    const value = this.input.value.trim();
    if (this.editing === "option") {
      this.message = this.acceptOption(value);
      return;
    }
    if (!value) {
      this.message = "Enter a value or press Esc to go back.";
      return;
    }
    if (this.editing === "file") {
      try {
        this.file = uploadFile(value);
        this.go("upload");
      } catch (e) {
        this.message =
          e instanceof StudioError ? e.message : "Choose a readable file.";
      }
    } else this.selectModel(value);
  }
  key(k: Key): WizardAction | void {
    const n = k.name,
      seq = k.sequence ?? n,
      stop = n === "escape" || (k.ctrl && n === "g");
    const { back, enter, next, up, first, last } = direction(k, this.mode);
    this.message = "";
    if (this.editing) return this.editKey(k, !!stop);
    if (this.stage === "hub") {
      if (stop) {
        this.go("data");
        return;
      }
      if (
        n === "return" ||
        n === "tab" ||
        n === "down" ||
        n === "up" ||
        (k.ctrl && ["n", "p", "s"].includes(n))
      ) {
        if ((n === "return" && this.row === 2) || (k.ctrl && n === "s")) {
          const [id, subset, split] = this.hub.map((input) =>
            input.value.trim(),
          );
          if (!id || /\s/.test(id)) {
            this.row = 0;
            this.message = "Enter a Hugging Face dataset ID.";
            return;
          }
          this.dataset = {
            name: id,
            value: id,
            local: false,
            detail: "Hub",
            subset: subset || undefined,
            split: split || "train",
          };
          return "inspect";
        }
        this.row =
          (this.row + (n === "up" || n === "p" || k.shift ? -1 : 1) + 3) % 3;
      } else this.hub[this.row].key(k);
      return;
    }
    if (this.stage === "pending") {
      if (n === "r" || n === "return") return "check";
      if (stop) return "close";
      return;
    }
    if (this.stage === "upload") {
      if (stop || n === "n") this.go("data");
      else if (!k.ctrl && n === "y") return "upload";
      return;
    }
    if (this.stage === "model" || this.stage === "data") {
      const model = this.stage === "model";
      if (back) {
        if (this.query) {
          this.query = "";
          this.row = 0;
          return;
        }
        if (model) return "close";
        this.go(
          "model",
          this.catalog.models.findIndex((m) => m.value === this.model),
        );
        return;
      }
      if (seq === "/") {
        this.filter.set("");
        this.query = "";
        this.row = 0;
        this.editing = "filter";
        return;
      }
      if (!k.ctrl && (n === "i" || (!model && n === "o"))) {
        if (!model && n === "i") {
          this.go("hub");
          return;
        }
        this.editing = model ? "model" : "file";
        this.input.set("");
        return;
      }
      const m = this.choices[this.row];
      if (enter && m) {
        if (model) return this.selectModel(m.value);
        this.dataset = m as Dataset;
        return "inspect";
      }
    } else if (this.stage === "inspect" || this.stage === "tokens") {
      const tokens = this.stage === "tokens";
      if (stop) {
        this.go(
          tokens ? "review" : "data",
          tokens
            ? 0
            : this.catalog.datasets.findIndex(
                (d) => d.value === this.dataset?.value,
              ),
        );
        return;
      }
      if (enter && n !== "right" && n !== "l") {
        if (tokens) this.go("review");
        else if (this.inspection!.manual && !this.validMapping())
          this.go("map");
        else this.go("settings");
        return;
      }
      if (n === "m" && !tokens) {
        this.go("map");
        return;
      }
      const count = tokens
        ? this.preview.length
        : (this.inspection?.examples.length ?? 0);
      if (
        (seq === "[" ||
          seq === "]" ||
          n === "left" ||
          n === "right" ||
          n === "h" ||
          n === "l") &&
        count
      ) {
        this.sample =
          (this.sample +
            count +
            (seq === "[" || n === "left" || n === "h" ? -1 : 1)) %
          count;
        this.scroll = 0;
      } else this.moveScroll(k);
      return;
    } else if (this.stage === "map" || this.stage === "settings") {
      const mapping = this.stage === "map";
      if (stop) {
        this.go("inspect");
        return;
      }
      const delta =
        back || seq === "["
          ? -1
          : seq === "]" || n === "space" || (enter && n !== "return")
            ? 1
            : 0;
      if (delta) {
        if (mapping) {
          const col = this.inspection!.columns[this.row];
          const roles = this.roleOptions;
          const value =
            roles[
              (roles.indexOf(this.roles[col] || "") + delta + roles.length) %
                roles.length
            ];
          if (!value) delete this.roles[col];
          else this.roles[col] = value;
          this.custom = true;
        } else this.change(delta);
        return;
      }
      if (mapping && n === "r") {
        this.roles = Object.assign(
          Object.create(null),
          this.inspection!.mapping,
        );
        this.custom = this.inspection!.manual;
        return;
      }
      if (!mapping && !k.ctrl) {
        if (n === "i") return this.editOption();
        if (n === "s") {
          Object.assign(this.values, {
            steps: "1",
            batch: "1",
            context: "256",
            accum: "1",
            packing: "off",
            save: "1",
          });
          this.message = "One-step test · 256 context · batch 1";
          return;
        }
        if (n === "r") {
          this.reset();
          this.row = 0;
          this.message = "Defaults restored.";
          return;
        }
      }
      if (n === "return" || (k.ctrl && n === "s")) {
        if (mapping) {
          if (
            (this.custom || this.inspection!.manual) &&
            !this.validMapping()
          ) {
            this.message =
              "Assign " +
              this.roleOptions.slice(1, 3).join(" and ") +
              " columns first.";
            return;
          }
          this.go("inspect");
        } else {
          if (
            (this.inspection!.manual || this.custom) &&
            !this.validMapping()
          ) {
            this.go("map");
            return;
          }
          if (
            this.catalog.cpu &&
            (this.inspection?.audio || this.inspection?.image)
          ) {
            this.message = "CPU training supports text only.";
            return;
          }
          return "plan";
        }
        return;
      }
    } else if (this.stage === "review") {
      if (back) {
        this.go("settings");
        return;
      }
      if (k.ctrl && n === "y") return "copy";
      if (n === "f3") return "advanced";
      if (!k.ctrl && n === "v") return "preview";
      if (!k.ctrl && n === "r") return "plan";
      if (!k.ctrl && n === "y") {
        if (this.plan?.error || this.catalog.blocked) {
          this.message = this.plan?.error || this.catalog.blocked;
          return;
        }
        return "launch";
      }
      this.moveScroll(k);
      return;
    }
    const count =
      this.stage === "map"
        ? this.inspection!.columns.length
        : this.stage === "settings"
          ? this.settings.length
          : this.choices.length;
    if (!count) return;
    if (next || up) this.row = (this.row + (next ? 1 : -1) + count) % count;
    if (first || last) this.row = first ? 0 : count - 1;
    if (n === "pageup" || n === "pagedown")
      this.row = Math.min(
        count - 1,
        Math.max(0, this.row + (n === "pageup" ? -6 : 6)),
      );
  }
  private validMapping() {
    const roles = Object.values(this.roles);
    return this.roleOptions.slice(1, 3).every((r) => roles.includes(r));
  }
  private moveScroll(k: Key) {
    const { up, next, first, last } = direction(k, this.mode);
    this.scroll = first
      ? 0
      : last
        ? 1e6
        : Math.max(
            0,
            this.scroll +
              (k.name === "pageup"
                ? -6
                : k.name === "pagedown"
                  ? 6
                  : up
                    ? -1
                    : next
                      ? 1
                      : 0),
          );
  }
}
