# Sloth Terminal · Into the forest

[Firefly](https://github.com/Diogenesoftoronto/sloth-terminal/releases/download/v0.2.0/Firefly.mp4) · [Main film](https://github.com/Diogenesoftoronto/sloth-terminal/releases/download/v0.1.0/Sloth-Terminal.mp4) · [Clear screen](https://github.com/Diogenesoftoronto/sloth-terminal/releases/download/v0.1.0/Sloth-Terminal-Clear.mp4) · [Quick connection](https://github.com/Diogenesoftoronto/sloth-terminal/releases/download/v0.1.0/Studio-Connection.mp4) · [Studio tour](https://github.com/Diogenesoftoronto/sloth-terminal/releases/download/v0.1.0/Studio-Tour.mp4) · [Instrumental score](Into-the-Forest.mp3)

All five films use 1080p H.264 video at 30 fps, stereo AAC, selectable English captions and chapter markers. [Firefly captions](Firefly.en.srt) are also available separately. The original main cuts share [these captions](Sloth-Terminal.en.srt). Separate captions are available for the [quick connection](Studio-Connection.en.srt) and the [extended Studio tour](Studio-Tour.en.srt).

[Re-edit the films offline](edit/README.md) · [Trailer still](Poster.png) · [Connection still](Connect.png)

## Production

The openings of Firefly and the main film use [Muse Video 2](https://fal.ai/models/meta/muse-video-2/text-to-video) and the original instrumental uses [Lyria 3.5](https://fal.ai/models/google/lyria-3.5). Sarah narrates and George reads the model's words using [ElevenLabs Eleven v3](https://fal.ai/models/fal-ai/elevenlabs/tts/eleven-v3/api). All three models were accessed through fal. The speech was generated separately from Qwen.

The terminal sequences use recorded pseudo-terminal states from the compiled app, recomposed for 16:9 with a moving camera, key hints and sound design. The real runs are retimed for clarity. The original main film’s training, evaluation and export sequence uses typeset excerpts from actual logs, accompanied by animated diagrams. The CRT cuts use the application's [native shader](../native/glass.frag).

## Firefly

[Watch the 72-second film](https://github.com/Diogenesoftoronto/sloth-terminal/releases/download/v0.2.0/Firefly.mp4) · [English captions](Firefly.en.srt) · [Animated preview](Firefly.webp)

Firefly follows one real training job through two terminal sessions. We used Sloth with an authenticated, local Unsloth Studio 2026.12.11 server and a CPU-only PyTorch installation. The edit retimes 477 recorded terminal states and adds the camera, command lettering, key hints and music. It reuses the original Muse opening, ElevenLabs narration and Lyria score.

| Time | What happened |
| --- | --- |
| 00:00 | Open `sloth endpoint`, then connect to the Sequoia profile. |
| 00:06 | Choose Qwen2.5-0.5B-Instruct and inspect [four training examples](forest.jsonl). |
| 00:13 | Set rank 16 LoRA, 12 steps, batch size 1, context length 256 and a save interval of 6 steps. |
| 00:18 | Review the server’s memory estimate and token preview. |
| 00:22 | Launch the run and follow the loss chart and events. |
| 00:30 | Close the terminal at step 4. Run `sloth watch --profile Sequoia` to reconnect at step 5. |
| 00:38 | Check the metrics and choose the final checkpoint. |
| 00:42 | Load the checkpoint for inference. |
| 00:45 | Send one prompt with the adapter off and on. **Ctrl T** highlights the words unique to each reply. |
| 00:58 | Prepare the checkpoint for export and save the LoRA weights on the server. |
| 01:06 | Return to the lake. |

Training loss moved from 3.5346 to 1.141. Four records cannot establish a quality improvement. In rehearsal, the first prompt asked for a two-word forest name and both replies said “Lunar Grove.” The final run reproduced the same adapter weights. The film uses a longer prompt about following a trail in moonlight. The replies are the model's own words.

The exported adapter and step 12 checkpoint had identical SHA-256 hashes. In a separate run, we also asked Studio to stop and save at step 5, resumed from that checkpoint and watched steps 6–12 complete. Closing the terminal alone leaves training in progress.

## Main film · 72 seconds

| Time | What happened |
| --- | --- |
| 00:00 | The camera follows a firefly to the terminal. |
| 00:07 | The workspace opens and F2 selects a local Qwen2.5-0.5B-Instruct Q4_K_M model. |
| 00:13 | A typed prompt asks for three lines about the moon. The poem is the actual CPU inference result. |
| 00:27 | The training form selects Qwen, a local dataset and LoRA settings. |
| 00:34 | One CPU optimizer step on four [forest records](forest.jsonl) produced loss 3.5346. The run saved a rank 16 adapter. |
| 00:39 | The base Qwen2.5 model scored three exact matches on the three [orbit questions](orbit.jsonl). This tiny check says nothing about the effect of fine-tuning or overall accuracy. |
| 00:45 | The trained adapter was merged and exported to Q4_K_M. The 379.4 MiB GGUF loaded and answered “Tokyo” when asked for Japan’s capital. |
| 00:55 | F3 browses the local Studio directory, including dataset, image, audio and video operations. |
| 01:05 | Back to the animated lake. |

## Studio recordings

The 27-second cut adds a named server, signs in using an environment key, selects the loaded model, streams an answer, opens training and checkpoint views, and reviews and sends `GET /v1/models`. The response was HTTP 200. The closing command is `sloth endpoint`.

The 64-second cut follows a single connection through the following tasks.

| Time | Keys and actions |
| --- | --- |
| 00:00 | Paste an address, name the profile Moonrise, select access and connect. |
| 00:06 | Tab cycles prompt ideas. Ctrl O opens chat settings. Set temperature to 0, choose 32 tokens and add a one-word instruction. |
| 00:14 | Ask which planet is called the Red Planet. Qwen replies “Mars.” |
| 00:18 | F5 opens the available Studio actions. Inspect model loading, training, LoRA fields and export choices. |
| 00:27 | Inspect dataset upload, then review and send a real request to list data recipes. |
| 00:33 | Open the speech, image and video request forms. No media generation jobs were submitted to Studio. |
| 00:40 | Read the server's hardware information. |
| 00:44 | F3 opens the live API directory. Move through all 38 groups and search the research routes. |
| 00:54 | Check the saved adapter and training status, then return to the conversation. |

Both Studio recordings used a real authenticated **loopback** server with a CPU-only PyTorch installation, using the remote client's connection and streaming code. They did not use a remote GPU. The local train and export commands ran separately with `UNSLOTH_FORCE_CPU=1`. Automated checks built and rendered forms for the 874 HTTP operations published by Unsloth 2026.12.11. Only selected operations ran live. See the [human-readable API index](Studio.md) and [JSON index](studio-index.json).

## Reproduce the small CPU tests

Use a compatible Unsloth environment and run from the project root. Point `BASE` to a local Qwen2.5-0.5B-Instruct Transformers checkpoint. The tests used an isolated Studio home. Choose a fresh output name for each run. An installed llama.cpp converter or a download may be needed for export.

```sh
export UNSLOTH_FORCE_CPU=1
sloth train --model "$BASE" --local-dataset "$PWD/trailer/forest.jsonl" \
  --format-type alpaca --training-type lora --max-steps 1 --lora-r 16 \
  --batch-size 1 --gradient-accumulation-steps 1 --max-seq-length 128 \
  --warmup-steps 0 --no-load-in-4bit --output-dir forest-out
sloth list-checkpoints
sloth eval "$BASE" --backend hf --device cpu --tasks ./trailer/orbit.jsonl \
  --batch-size 1 --limit 3 --output-dir ./scores
```

Set `ADAPTER` to the checkpoint path printed above, then run the round-trip check.

```sh
sloth export "$ADAPTER" ./forest-gguf --format gguf --quantization q4_k_m
sloth inference "$PWD/forest-gguf/model.Q4_K_M.gguf" \
  'What is the capital of Japan? Answer with one word.' \
  --temperature 0 --max-new-tokens 16 --no-server
```

The test models, transient Studio credentials and Python environment are excluded from the distribution. The Studio directory describes this release's published API. Hardware support, server settings and permissions can differ between installations.
