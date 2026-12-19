# Sloth Terminal

The installers add the `sloth` command. For a manual installation, put the extracted `sloth-terminal/bin` directory on PATH. On Linux or macOS you can do this for the current shell.

```sh
export PATH="$PWD/sloth-terminal/bin:$PATH"
sloth endpoint
sloth finetune
sloth watch
sloth compare
```

Paste an HTTPS Studio address or use a loopback address for a local server or SSH tunnel. Set a name, choose an access method with the arrow keys, and press Enter on **Save & connect**. The picker never contacts a server on paste. **Esc** goes back. **Ctrl C** leaves the application.

## Studio

| Keys | In the model list |
| --- | --- |
| / | Search the server's models |
| ? or F1 | Search actions available on the current screen |
| Enter | Open chat with the selection |
| I | Load a model by name or server path |
| F5 | Browse shortcuts for model loading, training, data, media and Studio settings |
| F3 | Browse all published operations and inspect request fields |
| N / P | Open guided training or compare two models |
| T / W | Follow current training or resume a saved dashboard |
| U / C | Browse training history or checkpoints |
| R | Refresh |

In chat, **Tab** suggests prompts, **Ctrl O** adjusts settings and **F2** switches models. **Esc** stops generation and keeps the prompt. In a Studio form, **R** reviews the request. **Enter** sends GET or HEAD requests. Other methods require **Y**. Check the destination and any files you selected before sending. Credentials and messages can reach the selected server. Use a server you trust.

In guided training, select a base model and dataset, inspect examples and adjust settings. **S** fills a one-step test. **Enter** asks Studio for a memory plan. **V** previews tokens and **Y** launches the reviewed job.

Use **1–4** to visit the dashboard, events, hardware and metrics. **Space** pauses updates locally. **X** then **Y** requests a stop with a checkpoint. Once Studio confirms the checkpoint is resumable, **M** in history opens a resume draft. **D** copies the settings to a fresh job. From checkpoints, press **I** to load a model or **E** to prepare an export.

In comparison, select the second model or press **E** to choose another server. **A** compares a loaded LoRA adapter against its base. Use **Tab** to change focus, **Ctrl T** to highlight different words and **Ctrl Y** to copy a reply.

Use `sloth endpoint list` to find saved names. Open any Studio screen directly with `--profile NAME` or use `--url URL` for a one-time connection. An explicit URL uses no key unless you pass `--key-env`. For scripts, `sloth watch --json` prints a snapshot and `sloth watch --follow` writes newline-delimited JSON. Use `--job ID` for a specific run. Each command has its own `--help`.

Sloth stores its settings, favorite model IDs and named server profiles in the sloth-terminal directory inside `$XDG_CONFIG_HOME` or `~/.config`. Profiles contain an address and access choice. A training bookmark stores the job ID, step, tab and timestamp. Session keys and local conversation drafts stay in memory.

On systems that require a real file for native libraries, the interactive command caches its bundled OpenTUI library and checks its contents before loading. Windows keeps this copy under `%LOCALAPPDATA%\sloth-terminal\native`. After closing Sloth, you can delete that directory to recreate the library on the next launch.

## Local workspace

```sh
sloth
sloth --help
sloth art
sloth demo
sloth open train
sloth crt endpoint
```

Choose Vim, Emacs or arrow keys on first launch. Press **F2** to browse models, **F4** to visit a Studio connection without losing work, **R** to review a local command and **P** to print it. Revisit preferences with **S** in the workspace. In the animated lake scene use **F** for fireflies, **Space** to pause, **← →** to step and **Q** to leave.

Use an existing [Unsloth installation](https://unsloth.ai/docs/get-started) for local jobs. The launcher finds `unsloth` on PATH or reads `UNSLOTH_BIN`. Server connections, command previews and animation work without Python. No model weights are included.

Builds are provided for Linux with glibc, macOS and Windows on x64 and ARM64. Bun is bundled. Keep the binaries together. The CRT tools ship in the Linux x64 archive. The optional native window uses SDL2, PangoCairo, OpenGL ES 3 and the system's monospace fonts. In that window **F6** cycles the filter, **F11** toggles fullscreen and **Ctrl Shift V** pastes. The optional filter for video work uses EGL. See [third-party notices](notices) for dependency licenses.
