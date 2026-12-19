# Sloth Terminal for Linux

From the directory containing the extracted `sloth-terminal` folder, put the included commands on PATH for this shell.

```sh
export PATH="$PWD/sloth-terminal/bin:$PATH"
sloth endpoint
```

Paste an HTTPS Studio address or use a loopback address for a local server or SSH tunnel. Set a name, choose an access method with the arrow keys, and press Enter on **Save & connect**. The picker never contacts a server on paste. **Esc** goes back. **Ctrl C** leaves the application.

## Studio

| Keys | In the model list |
| --- | --- |
| / | Search the server's models |
| Enter | Open chat with the selection |
| F5 | Browse shortcuts for model loading, training, data, media and Studio settings |
| F3 | Browse all published operations and inspect request fields |
| T / C | Read training status or browse checkpoints |
| R | Refresh |

In chat, **Tab** suggests prompts, **Ctrl O** adjusts settings and **F2** switches models. **Esc** stops generation and keeps the prompt. In a Studio form, **R** reviews the request. **Enter** sends GET or HEAD requests. Other methods require **Y**. Check the destination and any files you selected before sending. Credentials and messages can reach the selected server. Use a server you trust.

Sloth stores its settings, favorite model IDs and named server profiles in the sloth-terminal directory inside `$XDG_CONFIG_HOME` or `~/.config`. Profiles contain an address and access choice. Session keys and local conversation drafts stay in memory.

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

This build targets Linux x86-64 with glibc. Bun is bundled. Keep the binaries together. The optional native window uses SDL2, PangoCairo, OpenGL ES 3 and the system's monospace fonts. In that window **F6** cycles the filter, **F11** toggles fullscreen and **Ctrl Shift V** pastes. The optional filter for video work uses EGL. See [third-party notices](notices) for dependency licenses.
