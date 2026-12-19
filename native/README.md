# Sloth CRT

```sh
sloth crt
sloth crt endpoint
sloth crt demo
sloth crt open train --model unsloth/Qwen3-0.6B
sloth crt art
```

The Linux renderer opens a real pseudo-terminal. SDL2 carries input, libvterm interprets the terminal stream, and Pango and Cairo rasterize changed cells. The OpenGL ES 3 fragment shader adds gentle curvature, a phosphor mask, bloom and scanlines. Terminal block glyphs use precise cell rectangles to keep the pixel art seamless. The same shader processes the CRT versions of the recordings.

## Controls

| Key | Action |
| --- | --- |
| F6 | Cycle CRT, soft and clear |
| F11 | Toggle fullscreen |
| Ctrl + / − | Zoom in or out |
| Ctrl 0 | Reset zoom |
| Ctrl Shift V or Shift Insert | Paste plain text |
| Mouse wheel | Move in the TUI or scroll upstream output |
| Shift PgUp / PgDn | Page through upstream terminal history |

Printing a reviewed command with **P** sends it to the launching shell. Clipboard actions use the terminal's OSC 52 write sequence. If a program is running in the hosted terminal, closing the window can stop it.

## Build

Run from the project root after installing Bun dependencies. Use a C++17 compiler and pkg-config, SDL2 with SDL_GetTicks64, libvterm 0.3 or later, PangoCairo, Cairo, EGL, OpenGL ES 3, and the Linux PTY headers. The build looks for `sdl2`, `vterm`, `pangocairo`, `egl` and `glesv2` via pkg-config. On Debian-family systems the corresponding development packages include `libsdl2-dev`, `libvterm-dev`, `libpango1.0-dev`, `libcairo2-dev`, `libegl-dev` and `libgles-dev`. Check the libvterm version provided by the distribution. The supplied Linux build used libvterm 0.3.3, with its [license](LICENSE.libvterm) included here.

```sh
bun run link:cli
bun run build:crt
sloth crt --help
```

The native build emits a window host and an RGBA filter next to the compiled Sloth launcher. Keep the host alongside the launcher if you move them. Set `CXX` to choose another compiler. For a nonstandard toolchain, `SLOTH_NATIVE_FLAGS` replaces the pkg-config flags for both targets and must supply all required include paths and libraries. Older systems can need `-lutil` for forkpty.

The native path requires a working ES 3 driver. Adwaita Mono or Noto Sans Mono is recommended. Pango uses the system monospace fallback. The regular terminal version runs independently of these native libraries.

## Capture a frame

```sh
sloth crt --snapshot studio.png endpoint
sloth crt --snapshot example.png demo
```

A snapshot captures a 1600 × 1000 frame after startup. Supply a new PNG path. On Linux this mode defaults to SDL offscreen and EGL surfaceless. If a driver needs a window system, set `SDL_VIDEODRIVER` and `EGL_PLATFORM` to the working drivers for that display. A capture can include saved profile names, server addresses, local paths and model IDs. Check the result before sharing it.

The companion filter reads and writes tightly packed RGBA8 frames on standard input and output. Pass width, height, frames per second and optionally a fade-in start time in seconds. The filter reports its renderer and frame count on stderr. Use `EGL_PLATFORM=surfaceless` for headless Mesa.
