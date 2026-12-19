# Re-edit the films

This folder contains the camera paths, source takes, motion graphics, sound mix and subtitle timing for the finished films. Rendering uses local files only. It needs no fal key, running Studio instance or model weights.

## Render

These commands assume Python 3.12, uv and the project root as the working directory. Install Adwaita Mono and Symbola to match the delivered typography. Fontconfig selects alternative fonts if needed. To supply exact font files, set `SLOTH_FONT`, `SLOTH_BOLD` and `SLOTH_SYMBOLS` to their paths.

```sh
uv venv --python 3.12 trailer/edit/.venv
source trailer/edit/.venv/bin/activate
uv pip install -r trailer/edit/requirements.txt
python trailer/edit/render.py --proof --cut all
python trailer/edit/render.py --cut main --clear
```

For the native CRT pass, build the [Linux filter](../../native/README.md) first, then run the following.

```sh
bun run build:crt
python trailer/edit/render.py --cut main
python trailer/edit/render.py --cut connection
python trailer/edit/render.py --cut tour
python trailer/edit/render.py --cut run
```

The default output directory is `trailer/edit/build`. Pass `--output` to select another working directory. Rerendering replaces matching output files there. Proof mode writes contact sheets with 24 samples per cut, audio mixes and subtitles. It skips the CRT pass. The complete renders embed chapters and selectable captions.

To recreate the silent loop in the main README from Firefly, use FFmpeg with the `libwebp_anim` encoder. The script accepts the rendered movie and the desired WebP path.

```sh
sh trailer/edit/preview.sh trailer/edit/build/Firefly.mp4 trailer/Firefly.webp
```

## Where to edit

| File | Purpose |
| --- | --- |
| [movie.py](movie.py) | Main film, command lettering, camera movement, terminal rasterization and key hints |
| [interlude.py](interlude.py) | Procedural planet, adapter and export animation |
| [linkmovie.py](linkmovie.py) | Short Studio connection and closing command |
| [tourmovie.py](tourmovie.py) | Extended Studio walkthrough, timecodes, camera and chapters |
| [runmovie.py](runmovie.py) | Firefly camera, key hints, timing and chapter titles |
| [firefly.zip](firefly.zip) | 477 terminal states captured during training, reconnection, comparison and export |
| [captures.zip](captures.zip) | 768 recorded terminal states, 156 lake frames and 56 antenna frames, stored as JSON |
| [timeline.json](timeline.json), [link-timeline.json](link-timeline.json), [tour-timeline.json](tour-timeline.json), [run-timeline.json](run-timeline.json) | Entries give the time in seconds, the recorded frame ID and the key that triggered it |
| [cues.py](cues.py) | Dialogue transcript and placement of Sarah and George's takes |
| [sound.py](sound.py) | Phrase boundaries, mix levels, music ducking, keyboard sounds, tour and Firefly cue times and SRT generation |
| [chapters.txt](chapters.txt) | Main cut chapter titles and start times |

The eight original Eleven v3 recordings and the six-second Muse Video 2 opening are in [assets](assets). The mixer also reads the [Lyria 3.5 instrumental](../Into-the-Forest.mp3). Editing caption text does not regenerate speech. To change the spoken words, replace the corresponding audio take and adjust the phrase boundaries. The editor uses the captured screen states, so changes to the live app do not silently alter existing footage.

The CPU demonstration prints real results from a short test. If a new recording uses different weights, data or results, update the excerpts and the [test notes](../README.md) to match.
