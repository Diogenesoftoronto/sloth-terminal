"""Render the captured Sloth sessions locally, without connecting to a model."""

import argparse
import os
import shutil
import subprocess
from pathlib import Path

import cv2
import numpy as np
from PIL import Image
from sources import HERE

CUTS = {
    "main": ("Sloth-Terminal", 72, "", "voice.srt"),
    "connection": ("Studio-Connection", 27, "link-", "link.srt"),
    "tour": ("Studio-Tour", 64, "tour-", "tour.srt"),
    "run": ("Firefly", 72, "run-", "run.srt"),
}


def render(name, proof, clear):
    # The main film's meters read the local sound mix on import.
    import movie

    title, seconds, prefix, captions = CUTS[name]
    if name == "main":
        camera = movie.frame
        shutil.copyfile(HERE / "chapters.txt", "chapters.txt")
    else:
        if name == "run":
            import runmovie as sequence
        elif name == "connection":
            import linkmovie as sequence
        else:
            import tourmovie as sequence
        sequence.makechapters()
        camera = sequence.linkframe

    if proof:
        samples = np.linspace(0.82, seconds - 1.2, 24)
        images = [
            cv2.resize(camera(t), (400, 225), interpolation=cv2.INTER_AREA)
            for t in samples
        ]
        contact = np.vstack(
            [np.hstack(images[i : i + 4]) for i in range(0, len(images), 4)]
        )
        Image.fromarray(contact).save(title + "-proof.jpg", quality=94)
        return

    target = Path(title + ("-Clear" if clear else "") + ".mp4")
    temp = target.with_suffix(".partial.mp4")
    encode = [
        movie.ff,
        "-v",
        "error",
        "-y",
        "-f",
        "rawvideo",
        "-s",
        "1920x1080",
        "-pix_fmt",
        "rgba",
        "-r",
        "30",
        "-i",
        "-",
        "-i",
        prefix + "master.wav",
        "-i",
        captions,
        "-i",
        prefix + "chapters.txt",
        "-map",
        "0:v",
        "-map",
        "1:a",
        "-map",
        "2:s",
        "-map_metadata",
        "3",
        "-map_chapters",
        "3",
        "-c:v",
        "libx264",
        "-pix_fmt",
        "yuv420p",
        "-crf",
        "15",
        "-preset",
        "veryfast",
        "-threads",
        "7",
        "-c:a",
        "aac",
        "-b:a",
        "256k",
        "-c:s",
        "mov_text",
        "-metadata:s:s:0",
        "language=eng",
        "-disposition:s:0",
        "0",
        "-movflags",
        "+faststart",
        str(temp),
    ]
    gpu = encoder = None
    try:
        if not clear:
            native = HERE.parent.parent / "dist/sloth-filter"
            if not native.is_file():
                raise SystemExit(
                    "Build the CRT filter with bun run build:crt or render with --clear."
                )
            gpu = subprocess.Popen(
                [
                    str(native),
                    "1920",
                    "1080",
                    "30",
                    {"main": "5.91", "run": "1.61"}.get(name, "-1"),
                ],
                stdin=subprocess.PIPE,
                stdout=subprocess.PIPE,
                env={"EGL_PLATFORM": "surfaceless", **os.environ},
            )
        encoder = subprocess.Popen(encode, stdin=gpu.stdout if gpu else subprocess.PIPE)
        if gpu:
            gpu.stdout.close()
        src = gpu.stdin if gpu else encoder.stdin
        with src:
            for i in range(30 * seconds):
                if i % 150 == 0:
                    print(f"{title}   {i // 30} / {seconds} s", flush=True)
                src.write(cv2.cvtColor(camera(i / 30), cv2.COLOR_RGB2RGBA).tobytes())
        if gpu and gpu.wait():
            raise RuntimeError("Shader pass failed")
        if encoder.wait():
            raise RuntimeError("FFmpeg encode failed")
        temp.replace(target)
        shutil.copyfile(captions, title + ".en.srt")
        print(target.resolve())
    finally:
        for p in (gpu, encoder):
            if p and p.poll() is None:
                p.kill()
                p.wait()
        temp.unlink(missing_ok=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cut", choices=[*CUTS, "all"], default="main")
    parser.add_argument("--clear", action="store_true", help="Skip the native CRT pass")
    parser.add_argument(
        "--proof",
        action="store_true",
        help="Write 24-frame contact sheets and sound mixes only",
    )
    parser.add_argument("--output", type=Path, default=HERE / "build")
    args = parser.parse_args()
    if args.output.resolve() in {HERE, HERE.parent}:
        parser.error("Choose a separate output directory for new renders.")
    args.output.mkdir(parents=True, exist_ok=True)
    os.chdir(args.output)
    from sound import mix_all

    mix_all()
    for name in CUTS if args.cut == "all" else [args.cut]:
        render(name, args.proof, args.clear)


if __name__ == "__main__":
    main()
