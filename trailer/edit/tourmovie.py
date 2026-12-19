import bisect
from pathlib import Path

import cv2
import movie as m
import numpy as np
from movie import (
    back,
    blend,
    cream,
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
from scipy.interpolate import PchipInterpolator
from sources import timeline

T = timeline("tour-timeline.json")
ts = [x[0] for x in T]
cues = [
    (0, 0.846, 0.50, 0.49, 0.1),
    (1.16, 0.935, 0.499, 0.52, 0),
    (1.92, 1.31, 0.379, 0.531, -0.18),
    (3, 1.42, 0.341, 0.533, 0),
    (4.28, 1.193, 0.418, 0.558, 0),
    (4.86, 1.004, 0.472, 0.413, 0.05),
    (5.65, 1.145, 0.432, 0.353, 0),
    (6.34, 1.21, 0.397, 0.414, -0.12),
    (7.12, 1.173, 0.42, 0.705, 0),
    (7.93, 1.037, 0.482, 0.639, 0),
    (8.53, 0.887, 0.498, 0.49, 0),
    (9.39, 1.249, 0.383, 0.345, -0.16),
    (10.71, 1.298, 0.368, 0.341, 0),
    (12.81, 1.156, 0.426, 0.353, 0.12),
    (13.05, 0.995, 0.471, 0.449, 0),
    (13.82, 1.226, 0.392, 0.706, 0),
    (15.96, 1.276, 0.383, 0.717, 0),
    (16.29, 1.051, 0.462, 0.617, 0),
    (16.83, 1.147, 0.429, 0.366, -0.12),
    (17.33, 1.31, 0.368, 0.346, 0),
    (17.79, 1.004, 0.491, 0.36, 0),
    (18.33, 0.948, 0.496, 0.419, 0),
    (19.38, 1.166, 0.414, 0.361, 0),
    (20.16, 1.073, 0.451, 0.365, 0),
    (21.77, 1.149, 0.427, 0.38, -0.09),
    (22.89, 1.195, 0.407, 0.381, 0),
    (24.87, 1.265, 0.379, 0.402, 0.1),
    (25.67, 0.991, 0.481, 0.428, 0),
    (26.71, 1.113, 0.448, 0.415, 0),
    (27.69, 1.165, 0.413, 0.361, -0.13),
    (28.41, 1.219, 0.395, 0.366, 0),
    (29.38, 1.033, 0.466, 0.405, 0),
    (30.34, 1.196, 0.407, 0.318, 0),
    (31.77, 1.278, 0.384, 0.345, -0.15),
    (32.33, 0.978, 0.484, 0.43, 0),
    (33.35, 1.14, 0.436, 0.348, 0),
    (34.22, 1.218, 0.396, 0.357, 0),
    (35.34, 1.047, 0.47, 0.402, 0.1),
    (36.89, 1.21, 0.395, 0.381, 0),
    (37.92, 1.054, 0.461, 0.408, 0),
    (39.46, 1.21, 0.403, 0.353, -0.11),
    (40.18, 1.05, 0.465, 0.407, 0),
    (41.49, 1.184, 0.409, 0.34, 0),
    (42.07, 1.295, 0.378, 0.328, 0),
    (43.56, 1.21, 0.404, 0.454, 0),
    (44.08, 1.008, 0.482, 0.401, 0.11),
    (44.84, 0.984, 0.49, 0.425, 0),
    (45.65, 1.112, 0.45, 0.405, 0),
    (46.51, 1.076, 0.47, 0.519, 0),
    (49.37, 1.109, 0.445, 0.552, 0),
    (50.03, 0.884, 0.496, 0.53, 0),
    (50.91, 1.258, 0.38, 0.34, -0.16),
    (52.68, 1.115, 0.432, 0.409, 0),
    (53.37, 0.98, 0.495, 0.433, 0),
    (54.42, 1.16, 0.425, 0.345, 0),
    (55.98, 1.247, 0.387, 0.326, -0.12),
    (56.63, 0.95, 0.495, 0.448, 0),
    (57.88, 1.166, 0.414, 0.347, 0),
    (58.47, 1.024, 0.476, 0.417, 0),
    (59.02, 0.873, 0.5, 0.506, 0.08),
    (59.98, 1.197, 0.50, 0.361, 0),
    (60.57, 1.41, 0.50, 0.21, 0),
]
spline = PchipInterpolator([x[0] for x in cues], np.array([x[1:] for x in cues]))
indicators = [
    (0.07, 1.38, "STUDIO", "loopback test"),
    (1.45, 2.54, "PASTE", "server URL"),
    (2.98, 4.25, "→", "access"),
    (4.39, 5.65, "ENTER", "connect"),
    (6.69, 8.38, "TAB", "prompt ideas"),
    (8.88, 9.92, "CTRL  O", "chat settings"),
    (10.06, 11.17, "→", "token limit"),
    (11.25, 12.81, "TAB", "system prompt"),
    (12.87, 13.94, "CTRL  S", "apply"),
    (16.19, 17.42, "ENTER", "send"),
    (17.47, 18.35, "F2", "models"),
    (18.44, 19.58, "F5", "Studio actions"),
    (19.69, 20.52, "ENTER", "inspect form"),
    (20.8, 22.14, "]", "training"),
    (22.26, 23, "ENTER", "inspect"),
    (23.07, 25.27, "/", "find a field"),
    (25.44, 26.48, "ESC", "back"),
    (26.85, 27.69, "]", "data"),
    (27.75, 28.74, "ENTER", "upload form"),
    (29.38, 30.55, "R", "review"),
    (30.59, 31.98, "ENTER", "send GET"),
    (32.54, 33.31, "]", "media"),
    (33.37, 34.34, "ENTER", "speech form"),
    (35.82, 36.94, "ENTER", "image form"),
    (38.34, 39.68, "ENTER", "video form"),
    (39.98, 40.75, "]", "Studio"),
    (40.89, 41.53, "R", "review"),
    (41.6, 43.13, "ENTER", "send GET"),
    (44.48, 45.67, "F3", "API directory"),
    (46.07, 49.87, "j", "all 38 groups"),
    (50.4, 52.7, "/", "search every group"),
    (53.77, 55.04, "C", "checkpoints"),
    (55.12, 56.38, "T", "training status"),
    (57.1, 58.36, "ENTER", "resume chat"),
]
chapters = [
    (0, "Connect to Studio"),
    (4.45, "Pick a model"),
    (6.79, "Prompt ideas"),
    (8.98, "Chat settings"),
    (13.64, "Ask Qwen"),
    (18.48, "Studio actions"),
    (20.9, "Training and export forms"),
    (26.92, "Data recipes"),
    (32.72, "Speech, image and video forms"),
    (40, "Read system hardware"),
    (44.55, "Studio API"),
    (50.44, "Research"),
    (53.87, "Checkpoints and training"),
    (57.25, "Return to chat"),
    (59.94, "Sloth Terminal"),
]
m.hints = indicators


def terminal(t):
    i = max(0, bisect.bisect_right(ts, t) - 1)
    raw = raster("tour/" + T[i][1] + ".json", 22)
    z, x, y, angle = spline(t)
    if (
        i
        and t - ts[i] < 0.079
        and T[i][2]
        in (
            "j",
            "]",
            "\x1b[15~",
            "\x1b",
            "\x0f",
            "\x13",
            "\r",
            "\x1bOQ",
            "\x1bOR",
            "t",
            "c",
        )
    ):
        raw = blend(
            raster("tour/" + T[i - 1][1] + ".json", 22),
            raw,
            u(t, ts[i] - 0.013, ts[i] + 0.076),
        )
    return place(raw, z, x, y, angle, back(t))


def end(t):
    img = Image.new("RGB", (1920, 1080), ink)
    d = ImageDraw.Draw(img)
    i = min(55, max(0, int((t - 59.69) * 12.5)))
    sc = raster(f"linkart{i}.json", 15)
    w = round(1978 - u(t, 59.81, 62.74) * 203)
    view = Image.fromarray(cv2.resize(sc, (w, int(w * sc.shape[0] / sc.shape[1]))))
    img.paste(view, ((1920 - w) // 2, 68))
    text(d, 960, 747, "S L O T H    /    S T U D I O", 31, mint, True, "mm")
    line = "sloth endpoint"
    n = max(0, int((t - 60.25) * 12))
    x = 960 - round(font(64, True).getlength(line) / 2)
    text(d, x - 70, 865, "›", 75, mint, True)
    text(d, x, 865, line[:n], 64, cream, True)
    cx = x + int(font(64, True).getlength(line[:n])) + 18
    if n <= len(line) or int(t * 3) % 2 == 0:
        d.rectangle((cx, 834, cx + 21, 900), mint)
    if t > 61.61:
        text(
            d,
            960,
            976,
            "F2  models       F3  API       F5  actions",
            30,
            cream,
            True,
            "mm",
        )
    return np.asarray(img)


def linkframe(t):
    if t < 59.82:
        img = terminal(t)
    elif t < 60.43:
        img = blend(terminal(t), end(t), u(t, 59.82, 60.43))
    else:
        img = end(t)
    img = keyOverlay(img, t)
    if t < 0.22 or t > 63.44:
        img = cv2.convertScaleAbs(img, alpha=u(t, 0, 0.22) * (1 - u(t, 63.44, 63.99)))
    return img


def makechapters():
    content = [
        ";FFMETADATA1",
        "title=Sloth Terminal — Studio tour",
        "comment=Local Qwen and Studio. Retimed screen captures. ElevenLabs Eleven v3 and Lyria 3.5 via fal.",
    ]
    for i, (a, k) in enumerate(chapters):
        b = chapters[i + 1][0] if i + 1 < len(chapters) else 64
        content.extend(
            [
                "[CHAPTER]",
                "TIMEBASE=1/1000",
                "START=" + str(round(a * 1000)),
                "END=" + str(round(b * 1000)),
                "title=" + k,
            ]
        )
    Path("tour-chapters.txt").write_text("\n".join(content))
