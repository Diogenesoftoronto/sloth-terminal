# Sloth Terminal

Fine-tune a model, follow a run over SSH, then compare the base model with its LoRA adapter. Sloth Terminal connects to Unsloth Studio and runs local Unsloth commands.

```sh
sloth endpoint
```

[Install](#get-started) · [Watch Firefly · 72 seconds](https://github.com/Diogenesoftoronto/sloth-terminal/releases/download/v0.2.0/Firefly.mp4) · [Connect in 27 seconds](https://github.com/Diogenesoftoronto/sloth-terminal/releases/download/v0.1.0/Studio-Connection.mp4) · [All films](trailer/README.md)

[![Recorded Sloth session showing the model picker, training and comparison](trailer/Firefly.webp)](https://github.com/Diogenesoftoronto/sloth-terminal/releases/download/v0.2.0/Firefly.mp4)

[Lake at dusk](trailer/Poster.png) · [Onboarding](trailer/Onboarding.png) · [Workspace](trailer/Workspace.png) · [Training draft](trailer/Training.png) · [Edit the films](trailer/edit/README.md)

## Get started

### Linux and macOS

```sh
curl -fsSL https://github.com/Diogenesoftoronto/sloth-terminal/releases/latest/download/install.sh | sh
```

The installer verifies the archive and links `sloth` into `~/.local/bin`. It prints a PATH command if needed. Set `SLOTH_PREFIX` on the `sh` side of the pipe to choose a different prefix.

### Homebrew

```sh
brew tap diogenesoftoronto/sloth https://github.com/Diogenesoftoronto/sloth-terminal.git && brew install diogenesoftoronto/sloth/sloth
```

### Windows PowerShell

```powershell
irm https://github.com/Diogenesoftoronto/sloth-terminal/releases/latest/download/install.ps1 | iex
```

PowerShell verifies the ZIP, installs under the current user's LocalAppData and updates the user PATH. Set `$env:SLOTH_NO_PATH = '1'` to skip PATH changes.

### npm

```sh
npm install --global https://github.com/Diogenesoftoronto/sloth-terminal/releases/latest/download/sloth-terminal.tgz
```

The GitHub-hosted npm package needs Node 18 or newer and tar. It fetches the verified binary at install time or on first use if lifecycle scripts are disabled.

### Standalone or source

[Download a release](https://github.com/Diogenesoftoronto/sloth-terminal/releases/latest) for Linux with glibc, macOS or Windows on x64 or ARM64. The downloads include the Bun runtime and OpenTUI library. For manual installation, verify the [checksums](https://github.com/Diogenesoftoronto/sloth-terminal/releases/latest/download/SHA256SUMS) and add the extracted `sloth-terminal/bin` directory to PATH. The optional C++ CRT window ships with Linux x64. See the [installation guide](packaging/README.md) for details.

To build from source, install [Bun](https://bun.sh) and run these commands in the project directory.

```sh
bun install --frozen-lockfile
bun run link:cli
sloth
```

The link command builds the executable for this host and links it into `~/.local/bin`. It leaves existing unrelated commands alone. Keep the checkout in place and put that bin directory on PATH. Rebuild with `bun run build` after editing the source. To remove just the link, run `unlink ~/.local/bin/sloth` if you created it with this project.

On first launch, choose arrows, Vim or Emacs, then preview animation or still mode. Press **T** for a filled-in training example, **E** to choose a Studio server or **Enter** for the workspace. Press **S** to revisit setup.

The remote client, preview forms and art work without Python. To run local jobs, [install Unsloth](https://unsloth.ai/docs/get-started) and activate its environment, or set `UNSLOTH_BIN` to the executable. Sloth detects it on startup. The optional [Linux CRT window](native/README.md) uses a native C++ renderer and the same live terminal session.

## Connect to Studio

```sh
sloth endpoint
sloth endpoint --vim
sloth endpoint --emacs --still
sloth crt endpoint
```

![Studio server picker in the optional CRT window](trailer/Endpoint.png)

1. Paste a URL in the picker, or press **A** to add a server manually. Use an HTTPS address such as `studio.example.org`, a mounted path such as `https://example.org/lab/v1`, or a loopback address such as `localhost:8888`. A trailing `/v1` is optional. For a private machine, you can forward its port over SSH and enter the local address.
2. Give it a name. Use **← →** on Access to choose no key, `UNSLOTH_API_KEY`, or a masked key entered for the connection. **Ctrl S** saves the profile without connecting. **Enter** on Save & connect reads the model list. Pasting alone never contacts the server.
3. Choose a model. **/** filters, **R** refreshes, and **Enter** opens chat. A cached model may need loading first. **I** opens an editable model load request. After a successful load, **F2** refreshes the picker and **P** opens comparison.
4. Try **Tab** for prompt ideas or type your own. **Ctrl O** adjusts temperature, maximum reply length and the system prompt for this model. **Ctrl S** applies settings. **Enter** sends. **Esc** interrupts generation and keeps the prompt editable.

| In a connection | Controls |
| --- | --- |
| Server picker | E edits, D then Y removes a saved address, Esc leaves |
| Server picker | N opens the training guide, W reconnects to training, P compares models, F2 opens the model list |
| Conversation | F2 switches models, ↑ recalls the last prompt in an empty editor, PgUp / PgDn scroll |
| Conversation | Ctrl Y copies the reply, Ctrl L then Y clears the local conversation |
| Model list | N guides a fine-tune, P compares replies, T watches live training, U opens history |
| Model list | W reconnects to the last run, C opens checkpoints, I loads weights, R refreshes |
| Picker or dashboard | ? or F1 opens searchable commands. Type a phrase, then press Enter |
| Studio actions | F5 opens shortcuts, [ and ] change tab, / searches across tabs |
| Studio API | F3 reads this server's schema, Enter opens a group or operation, C copies the route |
| Request | Enter edits, Space or [ and ] cycle choices, / filters fields, R reviews |
| Review | Enter sends GET or HEAD, Y confirms other methods. Esc returns to the form. |
| Result | Arrows or PgUp / PgDn scroll, S saves the full response to a new file |

The shortcuts appear only for operations the server advertises. The API forms support path, query and recognized header parameters, JSON values, multipart uploads and binary downloads. Use JSON syntax for arrays and objects. File inputs use paths on this computer. A field such as a training dataset path can instead refer to a path on the server. Inspect the address, parameters and uploads before confirming. Cancelling a request stops the client from waiting. A job the server already accepted can keep running.

The client uses `/v1/models` and `/v1/chat/completions` for chat, and the selected server's Studio endpoints for other tools. It rejects redirects, credentials embedded in URLs and plain HTTP beyond loopback. `SLOTH_STUDIO_URL` or `UNSLOTH_STUDIO_URL` suggests a server without sending a key. `SLOTH_STUDIO_PORT` changes the local port from 8888. Studio permissions, installed models, hardware and version determine what can run.

## From dataset to adapter

The [72-second recording](https://github.com/Diogenesoftoronto/sloth-terminal/releases/download/v0.2.0/Firefly.mp4) follows a real 12-step CPU LoRA run on [four examples](trailer/forest.jsonl). [Recording notes](trailer/README.md#firefly) include timings and limitations.

```sh
sloth endpoint list
sloth finetune --profile Sequoia
sloth watch --profile Sequoia
sloth compare --profile Sequoia
```

Replace `Sequoia` with a saved name or exact URL. Omit `--profile` to choose a connection. Use `--url https://studio.example.org` for a one-time connection without a saved profile. An explicit URL starts without credentials. Add `--key-env` to pass `UNSLOTH_API_KEY` to that URL. Each screen accepts `--vim`, `--emacs`, `--arrows` and `--still`.

### Plan a fine-tune

1. Press **N** in the workspace or the connected model picker. Choose base weights, or press **I** for a Hub ID or a path on the server.
2. Pick a dataset on the server. **I** sets a Hub dataset, subset and split. **O** chooses a file on your computer. Review the destination and confirm before uploading.
3. Inspect sample rows with **[** and **]**. **M** maps custom columns. Studio determines the available formats and hardware.
4. Choose a training method and adjust settings with **← →** or **I**. **S** fills a one-step test. **Enter** requests a memory plan from Studio. Estimates can differ from actual memory use.
5. Review the model, schedule, data and device budget. **V** previews tokens, **Ctrl Y** copies the JSON and **F3** opens a separate draft with the server's full training fields. **Y** launches the reviewed job. If a response is lost, use **R** to check the launch request before retrying.

### Watch, reconnect or resume

**1–4** switch between overview, events, devices and metrics. Sloth streams Studio progress, polls snapshots to fill gaps and falls back to polling when streaming is unavailable. Events come from Studio messages, warnings and indexed metrics. Rates, ETA, temperatures, power and VRAM depend on what the worker reports. **Space** pauses the display. **R** refreshes it. Closing the terminal leaves the worker running.

**W** reconnects to a bookmarked job and tab. If the worker has moved on, Sloth looks up that job in history. **T** follows the current job. **X** then **Y** asks Studio to stop the displayed job and save a checkpoint. To continue a stopped run, open **U** for history, select it and press **M**. Studio must confirm that the checkpoint includes resumable trainer state. **D** creates a fresh draft from the saved settings. Both paths require review.

```sh
sloth endpoint list --json
sloth watch --profile Sequoia --json
sloth watch --profile Sequoia --follow
sloth watch --url https://studio.example.org --key-env --job JOB_ID --json
```

`--json` prints a snapshot, including loss history. `--follow` writes compact newline-delimited JSON as the display changes. Redirect it to a file or a metrics consumer. Diagnostics go to stderr. `--job` works in the dashboard and with JSON output. Use a profile with environment access for unattended jobs.

### Compare and export

Press **C** for checkpoints. **I** prepares an inference load request and **E** prepares an export. Review with **R**, then confirm with **Y**. Once Studio loads a checkpoint for export, **G**, **L** or **M** opens a GGUF, LoRA or merged export form pinned to that checkpoint. The destination is on the server.

Press **P** on a loaded model. Select a second model, use **E** to choose another endpoint, or **A** to compare an active Studio LoRA with its base weights. The adapter comparison sends the same prompt twice in sequence with the adapter disabled and enabled. Two independent endpoints can stream in parallel. Check both destinations before sending.

**Ctrl O** changes shared generation settings and **Ctrl S** cycles prompts. **Tab** focuses either reply. **PgUp / PgDn** scroll, **Ctrl T** highlights words unique to each reply and **Ctrl Y** copies the focused reply. **Esc** stops generation and **Ctrl R** retries only failed or interrupted replies. Each round starts with fresh context.

## Local workflows

```sh
sloth demo
sloth help train
sloth list --lora-r
sloth models qwen
sloth open train --model unsloth/Qwen3-0.6B --dataset yahma/alpaca-cleaned --dry-run
sloth --print train --config "my recipe.yaml" --dry-run
sloth train --config recipe.yaml --dry-run
sloth atlas audio --json
sloth -- --help
```

**Sloth forwards upstream arguments directly** and preserves argument boundaries, streams and exit status. Use `sloth -- <args>` to bypass reserved wrapper commands. The Custom command form accepts any upstream command. Interactive runs can show a short completion message with elapsed time and a follow-up command. Set `SLOTH_QUIET=1` to suppress that message. The text guides and art respect `NO_COLOR`. Use `--json` with list, models or atlas for structured output.

Enable completion for the current shell with `source <(sloth completion bash)`, `source <(sloth completion zsh)` after compinit, or `sloth completion fish | source`.

| Screen | Controls |
| --- | --- |
| Workspace | ↑ ↓ or Tab / Shift Tab move, Enter opens, / searches by name, description or flag |
| Workspace | T opens the example, F releases fireflies, M toggles motion, S opens setup, ? shows help, Q exits |
| Workspace | F2 picks a model for a compatible workflow, E or F4 opens Studio, F3 reads the local API directory |
| Form | Enter edits or toggles, / jumps to a field, [ and ] cycle suggestions, Delete clears, U undoes |
| Form | R reviews, F1 shows backend help, F4 visits Studio and leaves the draft in place |
| Model picker | / filters, [ and ] change tabs, Space stars a model, Enter selects |
| Editor | Enter saves, Tab saves and advances, Ctrl A / E move to either end, Ctrl U / K cut the prefix or suffix |
| Review | ↑ ↓ scroll, Enter runs, Esc edits, C copies, P prints the command and exits |
| Vim | j / k move, h / l go back or open, g / G jump, i edits. In local form editors Esc enters normal mode with h l 0 $ x i a I A. Enter saves and another Esc cancels. |
| Emacs | Ctrl N / P move, Ctrl F / B open or go back and move inside text, Ctrl D deletes, Ctrl G cancels |

**F2** reads the immediate children of `SLOTH_MODELS_DIR` or `~/.unsloth/models`. It recognizes directories containing config.json and compatible GGUF files. Hub picks are suggestions. Browsing never downloads weights. You can always type a different model ID or path.

**F3** from the local workspace is a read-only directory at `127.0.0.1`. Its CLI equivalent is `sloth atlas`. Connect with `sloth endpoint` to review and send requests. The [Studio index](trailer/Studio.md) records the 38 groups found in the tested installation.

Required fields have an asterisk. Blank optional fields use backend defaults. Use **More arguments** for repeated flags or options specific to your version. Single and double quotes group words there. A backslash escapes the next character outside single quotes. Individual value fields accept literal text. Arguments never pass through a shell. When the upstream CLI takes the terminal, press Enter after it finishes to return to the form.

## A minute by the lake

```sh
sloth art
sloth art --still
sloth crt
```

In the animated scene, press **F** to wake the fireflies, **Space** to pause or play and **← →** to step a frame at a time. **Q** or **Esc** returns to the shell. A pipe gets a still frame. In the native window, **F6** cycles CRT, soft and clear, **F11** toggles fullscreen, and **Ctrl + / − / 0** adjusts or resets zoom.

## Data and privacy

Keymap, motion, favorite model IDs and server profiles live under `$XDG_CONFIG_HOME/sloth-terminal` or `~/.config/sloth-terminal`. Profiles store a name, address, access method and last selected saved address. They omit bearer keys. Each watched server has a small bookmark in the `watches` subdirectory containing job ID, step, tab and timestamp. Removing a saved endpoint removes its bookmark. Chat drafts, settings and turns live in process memory, separated by model and server. The selected server receives prompts, conversation context and API requests and can have its own retention policy.

If the operating system cannot open the bundled OpenTUI library directly, Sloth writes a verified copy to a per-user cache. Windows uses `%LOCALAPPDATA%\sloth-terminal\native`. macOS and Linux use `sloth-terminal/native` under the user cache directory. Sloth checks the bytes against the executable on each fallback load. You can remove this cache after closing all Sloth windows.

Keep secrets out of CLI arguments, which can appear in reviews, clipboard contents, shell history and process lists. Named credential fields are masked where recognized. Inspect raw JSON and downloaded responses as potentially private. Text responses are limited to 16 MiB and binary responses to 128 MiB. The response preview can be shortened or redacted. Saving writes the original bytes to a new private file.

## Development

```sh
bun run stories
bun run check
bun test
TEST_UNSLOTH_BIN="$(command -v unsloth)" bun test
TEST_STUDIO_SCHEMA=/path/to/openapi.json bun test tests/schema.test.ts
TEST_SLOTH_CLI="$(command -v sloth)" TEST_SLOTH_CRT=1 bun test tests/terminal.test.ts
```

Run `bun run bundle:linux` after building the launcher and native tools to package Linux x64. On a Linux x64 build host with npm, tar, zip and the native tools, `bun run bundle:all` builds all six archives and the matching installers. Copy the generated `sloth.rb` to `Formula/sloth.rb` with each release. Set `TEST_SLOTH_RELEASE` to the generated directory when running the packaging tests.

Textbook discovers 15 offline OpenTUI stories. OpenUI Lang parses [the 19 workflows](src/workflows.openui) into the same forms the CLI uses. A positional field is required unless suffixed with `?`. Flags take values by default, `!` marks a switch, and `*` marks a required option. Bombshell's `@bomb.sh/args` parses the wrapper's options separately from backend arguments.

The optional integration checks compare flags to the installed CLI, resolve a dry run, render forms from a supplied Studio schema and exercise the compiled command through a pseudo-terminal. See the [recording and test notes](trailer/README.md) for the CPU training and export checks.

## License

Sloth Terminal is available under the [MIT License](LICENSE). Third-party components retain their own licenses.
