import bisect
from pathlib import Path

import cv2
import movie as m
import numpy as np
from movie import (
    back,
    blend,
    cream,
    ease,
    font,
    ink,
    keyOverlay,
    mint,
    place,
    raster,
    text,
    u,
)
from PIL import Image, ImageDraw
from sources import timeline

LT = timeline("link-timeline.json")
ts = [x[0] for x in LT]
# Follow the selected row into the prompt and climb back up with the reply.
track = [
    (0, 0.861, 0.5, 0.5, 0),
    (0.95, 0.938, 0.5, 0.48, 0),
    (1.50, 1.26, 0.399, 0.513, -0.35),
    (2.55, 1.42, 0.354, 0.55, 0),
    (3.3, 1.32, 0.383, 0.571, 0),
    (4.21, 1.105, 0.45, 0.597, 0),
    (4.95, 0.91, 0.5, 0.438, 0),
    (5.67, 1.187, 0.404, 0.336, 0),
    (5.86, 0.946, 0.5, 0.529, 0),
    (6.28, 1.306, 0.348, 0.718, 0.14),
    (7.11, 1.39, 0.358, 0.71, 0),
    (8.34, 1.16, 0.463, 0.675, 0),
    (8.61, 1.03, 0.471, 0.526, 0),
    (8.94, 1.172, 0.409, 0.343, -0.13),
    (9.60, 1.27, 0.381, 0.334, 0),
    (10.05, 0.91, 0.5, 0.451, 0),
    (10.62, 1.114, 0.45, 0.388, 0),
    (11.43, 1.159, 0.429, 0.328, -0.1),
    (11.89, 0.988, 0.5, 0.378, 0),
    (12.69, 1.196, 0.407, 0.343, 0),
    (13.19, 0.938, 0.5, 0.455, 0),
    (14.46, 1.178, 0.395, 0.361, 0.12),
    (15.7, 1.198, 0.399, 0.411, 0),
    (16.23, 1.239, 0.399, 0.322, 0),
    (17.27, 1.229, 0.384, 0.339, 0.21),
    (17.99, 1.05, 0.466, 0.389, 0),
    (18.71, 1.2, 0.414, 0.34, 0),
    (19.31, 1.15, 0.412, 0.392, -0.14),
    (20.32, 1.181, 0.409, 0.51, 0),
    (21.21, 1.245, 0.399, 0.53, 0.19),
    (21.89, 0.937, 0.5, 0.494, 0),
    (22.58, 1.084, 0.447, 0.406, 0),
    (23.38, 1.185, 0.408, 0.344, 0),
    (23.95, 0.862, 0.5, 0.5, 0),
    (24.46, 1.5, 0.5, 0.243, -0.24),
]
indicators = [
    (0.05, 1.24, "API", "local test"),
    (1.24, 2.62, "A", "add endpoint"),
    (3.43, 4.51, "→", "access"),
    (4.65, 5.74, "ENTER", "select"),
    (8.34, 9.56, "ENTER", "send"),
    (10, 10.45, "F2", "models"),
    (10.46, 11.47, "T", "training"),
    (11.55, 12.79, "C", "checkpoints"),
    (12.86, 13.64, "F3", "Studio"),
    (13.72, 15.52, "/", "search"),
    (16.02, 17.44, "/", "find route"),
    (17.54, 18.27, "ENTER", "inspect"),
    (18.31, 19.21, "R", "review"),
    (19.26, 20.57, "ENTER", "send"),
    (21.32, 22.33, "ESC", "back"),
    (22.56, 23.42, "ENTER", "resume"),
]


def terminal(t):
    i = max(0, bisect.bisect_right(ts, t) - 1)
    raw = raster("link/" + LT[i][1] + ".json", 22)
    z, x, y, angle = ease(t, track)
    if (
        i
        and LT[i][2] in ("\r", "\x1b", "\x1bOR", "\x1bOQ", "c", "t")
        and t - ts[i] < 0.081
    ):
        raw = blend(
            raster("link/" + LT[i - 1][1] + ".json", 22),
            raw,
            u(t, ts[i] - 0.015, ts[i] + 0.075),
        )
    return place(raw, z, x, y, angle, back(t))


def finale(t):
    i = max(0, round((t - 24.16) * 12.5))
    img = Image.new("RGB", (1920, 1080), ink)
    scene = raster(f"linkart{i}.json", 15)
    w = round(1860 - 64 * u(t, 24.28, 26.73))
    scene = cv2.resize(scene, (w, int(w * scene.shape[0] / scene.shape[1])))
    img.paste(Image.fromarray(scene), ((1920 - w) // 2, 88))
    draw = ImageDraw.Draw(img)
    text(draw, 960, 775, "STUDIO    /    CONNECT", 32, mint, True, "mm")
    line = "sloth endpoint"
    x = 960 - round(font(61, True).getlength(line) / 2)
    text(draw, x - 70, 893, "›", 68, mint, True)
    n = max(0, int((t - 24.52) * 14))
    text(draw, x, 893, line[:n], 61, cream, True)
    cx = x + int(font(61, True).getlength(line[:n])) + 12
    if n <= len(line) or int(t * 3) % 2 == 0:
        draw.rectangle((cx, 861, cx + 21, 925), mint)
    return np.asarray(img)


def linkframe(t):
    m.hints = indicators
    if t < 24.21:
        a = terminal(t)
    elif t < 24.57:
        a = blend(terminal(t), finale(t), u(t, 24.21, 24.57))
    else:
        a = finale(t)
    a = keyOverlay(a, t)
    if t < 0.16 or t >= 26.38:
        a = cv2.convertScaleAbs(a, alpha=u(t, 0, 0.16) * (1 - u(t, 26.38, 26.98)))
    return a


def makechapters():
    starts = [0, 1200, 4600, 5800, 10000, 12850, 16000, 19260, 22610, 24160, 27000]
    chapters = [
        "Studio over loopback",
        "Save an endpoint",
        "Pick a loaded model",
        "Stream a reply",
        "Training and checkpoints",
        "Studio API",
        "Review the request",
        "Live model list",
        "Return to chat",
        "Connect",
    ]
    metadata = [
        ";FFMETADATA1",
        "title=Sloth Terminal — Connect to Studio",
        "comment=Recorded on a loopback Unsloth Studio instance. ElevenLabs Eleven v3 and Lyria 3.5 via fal.",
    ]
    for a, b, k in zip(starts, starts[1:], chapters):
        metadata.extend(
            [
                "[CHAPTER]",
                "TIMEBASE=1/1000",
                "START=" + str(a),
                "END=" + str(b),
                "title=" + k,
            ]
        )
    Path("link-chapters.txt").write_text("\n".join(metadata))
