"""Firefly. One CPU fine-tune, two terminal sessions and a base-versus-adapter comparison."""

import bisect
from itertools import pairwise
from pathlib import Path
from zipfile import ZipFile

import cv2
import movie as m
import numpy as np
from movie import back, blend, cream, font, mint, place, raster, text, u
from PIL import Image, ImageDraw
from scipy.interpolate import PchipInterpolator
from sources import HERE, timeline

shots = timeline("run-timeline.json")
screen = ZipFile(HERE / "firefly.zip")
times = [e[0] for e in shots]
# Times, field of view, and focus measured in original terminal coordinates.
track = [
    (1.64, 1.63, 0.58, 0.20, -0.6),
    (2.26, 0.90, 0.50, 0.50, 0),
    (3.34, 1.026, 0.5, 0.54, 0.12),
    (3.82, 0.86, 0.50, 0.5, 0),
    (4.98, 0.93, 0.493, 0.5, 0),
    (5.78, 1.21, 0.405, 0.316, 0),
    (6.20, 1.13, 0.431, 0.37, 0),
    (7.12, 0.94, 0.49, 0.46, 0),
    (7.61, 1.36, 0.365, 0.35, 0),
    (8.8, 1.45, 0.34, 0.343, 0),
    (9.2, 1.04, 0.486, 0.424, 0),
    (9.98, 1.012, 0.5, 0.44, 0),
    (10.58, 1.41, 0.35, 0.39, 0),
    (11.47, 1.46, 0.346, 0.437, 0),
    (12.65, 1.335, 0.378, 0.38, 0),
    (13.2, 1.04, 0.48, 0.424, 0.16),
    (14.02, 1.55, 0.318, 0.317, 0),
    (14.63, 1.38, 0.362, 0.36, 0),
    (15.39, 1.32, 0.367, 0.466, 0),
    (15.7, 1.29, 0.37, 0.33, 0),
    (16.18, 1.08, 0.436, 0.51, 0),
    (16.62, 1.33, 0.357, 0.380, 0),
    (17.24, 1.43, 0.348, 0.326, 0),
    (17.47, 0.955, 0.484, 0.45, 0),
    (18.03, 1.138, 0.429, 0.398, 0),
    (18.95, 1.29, 0.38, 0.412, 0),
    (19.75, 1.017, 0.5, 0.427, 0),
    (21.2, 1.035, 0.5, 0.407, 0),
    (21.73, 0.901, 0.496, 0.49, 0),
    (22.30, 0.865, 0.50, 0.5, 0),
    (23.67, 1.036, 0.5, 0.436, 0),
    (24.76, 0.954, 0.5, 0.54, 0),
    (25.82, 1.019, 0.5, 0.447, 0),
    (27.25, 1.051, 0.5, 0.473, 0),
    (28.6, 0.941, 0.5, 0.495, 0),
    (29.49, 1.039, 0.503, 0.418, 0),
    (29.79, 0.976, 0.495, 0.49, 0),
    (31.16, 1.031, 0.49, 0.445, 0),
    (31.73, 1.026, 0.5, 0.407, 0),
    (32.48, 1.04, 0.5, 0.426, 0),
    (33.14, 0.891, 0.50, 0.49, 0),
    (34.21, 0.984, 0.5, 0.457, 0),
    (35.94, 1.042, 0.5, 0.438, 0),
    (37.29, 1.022, 0.5, 0.48, 0),
    (38.07, 0.882, 0.50, 0.5, 0),
    (39.14, 0.985, 0.485, 0.49, 0),
    (39.92, 1.191, 0.425, 0.39, 0),
    (40.85, 1.256, 0.396, 0.33, 0),
    (41.4, 1.01, 0.5, 0.405, 0),
    (42.30, 1.164, 0.429, 0.409, 0),
    (42.98, 1.034, 0.5, 0.398, 0),
    (43.62, 1.00, 0.49, 0.432, 0),
    (44.73, 0.869, 0.50, 0.5, 0),
    (45.71, 1.015, 0.5, 0.414, 0),
    (46.55, 0.93, 0.49, 0.50, 0),
    (47.32, 1.012, 0.496, 0.48, 0),
    (47.95, 1.204, 0.418, 0.688, 0),
    (49.84, 1.052, 0.491, 0.647, 0),
    (50.58, 0.868, 0.50, 0.5, 0),
    (51.92, 1.255, 0.395, 0.35, 0),
    (52.84, 1.134, 0.439, 0.327, 0),
    (53.69, 1.017, 0.495, 0.352, 0),
    (54.77, 1.039, 0.50, 0.36, 0),
    (56.68, 1.067, 0.502, 0.344, 0),
    (57.28, 0.918, 0.50, 0.49, 0),
    (58.12, 1.173, 0.414, 0.406, 0),
    (59.1, 1.147, 0.431, 0.424, 0),
    (60.31, 0.925, 0.49, 0.485, 0),
    (61.5, 1.105, 0.448, 0.406, 0),
    (62.18, 1.323, 0.369, 0.403, 0),
    (63, 1.012, 0.5, 0.438, 0),
    (64.43, 1.255, 0.389, 0.39, 0),
    (65.39, 1.347, 0.359, 0.448, 0),
    (66.4, 0.874, 0.50, 0.50, 0),
    (67.38, 1.272, 0.49, 0.23, -0.4),
    (67.75, 1.49, 0.53, 0.17, -0.7),
]
curve = PchipInterpolator([s[0] for s in track], [s[1:] for s in track])
hints = [
    (2.51, 3.61, "ENTER", "Sequoia"),
    (4.68, 6.17, "N", "Fine-tune"),
    (7.49, 8.886, "I", "Server path"),
    (10.46, 12.71, "[  ]", "Inspect examples"),
    (13.12, 15.45, "I", "12 steps"),
    (17.69, 19.22, "ENTER", "Plan memory"),
    (19.48, 21.28, "V", "Token preview"),
    (21.44, 22.91, "Y", "Start training"),
    (23.6, 28.72, "CPU", "Time compressed"),
    (28.84, 29.68, "2", "Events"),
    (31.61, 33.94, "1", "Reconnected"),
    (34.25, 37.89, "CPU", "Time compressed"),
    (38, 39.26, "4", "Loss and gradients"),
    (39.61, 40.88, "U", "Training history"),
    (40.97, 42.03, "C", "Checkpoints"),
    (42.15, 44.06, "I", "Load for inference"),
    (45.19, 46.23, "P", "Compare"),
    (46.23, 47.91, "A", "Base and adapter"),
    (50.41, 53.26, "A", "Base weights"),
    (53.27, 55.08, "B", "LoRA enabled"),
    (55.15, 57.29, "CTRL T", "Highlight unique words"),
    (58.18, 60.82, "E", "Prepare export"),
    (60.94, 62.92, "L", "LoRA"),
    (63.08, 65.4, "Y", "Save the adapter"),
]


def terminal(t):
    index = max(0, bisect.bisect_right(times, t) - 1)
    # Show the last event frame while the shell reopens.
    if shots[index][2] == "q":
        index -= 1
    raw = raster(shots[index][1], 21, screen)
    if (
        index
        and t - times[index] < 0.072
        and shots[index][2] in ("\r", "\x1b", "n", "u", "c", "p", "a", "e", "4")
    ):
        raw = blend(
            raster(shots[index - 1][1], 21, screen),
            raw,
            u(t, times[index] - 0.016, times[index] + 0.06),
        )
    z, x, y, angle = curve(min(67.75, max(1.64, t)))
    return place(raw, z, x, y, angle, back(t))


def command(frame, t, start, label, rate, sz, y):
    im = Image.fromarray(frame)
    d = ImageDraw.Draw(im)
    length = font(sz, True).getlength(label)
    left = round(960 - length / 2 - 65)
    d.rounded_rectangle(
        (left - 36, y - 66, 1920 - left + 36, y + 66),
        24,
        fill="#091323",
        outline="#5b9491",
        width=2,
    )
    text(d, left, y, "›", sz + 9, mint, True)
    typed = label[: max(0, int((t - start) / rate) + 1)]
    text(d, left + 69, y, typed, sz, cream, True)
    cursor = round(left + 78 + font(sz, True).getlength(typed))
    if len(typed) < len(label) or t % 1 < 0.62:
        d.rectangle((cursor, y - sz * 0.5, cursor + sz * 0.43, y + sz * 0.5), mint)
    return np.asarray(im)


def linkframe(t):
    if t < 2.16:
        lake = m.muse(t * 1.96)
        f = u(t, 0.07, 0.37) * (1 - u(t, 1.78, 2.09))
        layer = command(
            lake, t, 0.31, "sloth endpoint", 0.094, 56, round(831 + 45 * (1 - f))
        )
        frame = blend(lake, layer, f)
        if t > 1.64:
            frame = blend(frame, terminal(t), u(t, 1.64, 2.16))
    elif 29.49 < t < 31.8:
        frame = terminal(t)
        amount = u(t, 29.49, 29.88) * (1 - u(t, 31.34, 31.8))
        dark = cv2.convertScaleAbs(cv2.GaussianBlur(frame, (0, 0), 6), alpha=0.39)
        shell = command(
            dark,
            t,
            29.86,
            "sloth watch --profile Sequoia",
            0.045,
            48,
            round(540 + (1 - amount) * 46),
        )
        frame = blend(frame, shell, amount)
    elif t >= 66.97:
        v = u(t, 66.97, 67.89)
        lake = m.glow(
            place(
                m.art(t - 65.5),
                1.24 - 0.23 * v,
                0.57 - 0.07 * v,
                0.439 + 0.061 * v,
                -0.42 * (1 - v),
            )
        )
        frame = lake if t >= 67.75 else blend(terminal(t), lake, u(t, 66.97, 67.75))
        f = u(t, 67.85, 68.44)
        if f:
            original = frame
            frame = command(
                frame, t, 68.37, "sloth endpoint", 0.091, 49, round(857 + 46 * (1 - f))
            )
            im = Image.fromarray(frame)
            if t > 69.64:
                text(
                    ImageDraw.Draw(im),
                    960,
                    987,
                    "sloth finetune     /     sloth watch     /     sloth compare",
                    27,
                    cream,
                    True,
                    "mm",
                )
            frame = blend(original, np.asarray(im), f)
    else:
        frame = terminal(t)
    # Keep dashboard counters and the growing log clear of tutorial hints.
    baseline = 681 if 22.1 < t < 39.55 else 734 if 2.5 < t < 3.7 else 900
    frame = m.keyOverlay(frame, t, hints, baseline)
    if t < 0.18 or t > 71.34:
        frame = cv2.convertScaleAbs(frame, alpha=u(t, 0, 0.18) * (1 - u(t, 71.34, 72)))
    return frame


def makechapters():
    points = [
        (0, "Firefly"),
        (3.45, "Connect to Studio"),
        (5.84, "Pick Qwen and a dataset"),
        (10.05, "Inspect the examples"),
        (12.83, "Configure LoRA"),
        (17.66, "Memory and token preview"),
        (22.08, "Live training"),
        (29.72, "Reconnect to the worker"),
        (38.05, "Metrics and checkpoints"),
        (42, "Load for inference"),
        (45.34, "Base versus LoRA"),
        (57.7, "Export the adapter"),
        (66.23, "Sloth Terminal"),
        (72, ""),
    ]
    data = ";FFMETADATA1\ntitle=Sloth Terminal — Firefly\ncomment=Real terminal capture with time compression. CPU LoRA on four examples. Muse Video 2, Lyria 3.5 and Eleven v3 via fal.\n"
    for (start, name), (end, _) in pairwise(points):
        data += f"[CHAPTER]\nTIMEBASE=1/1000\nSTART={round(start * 1000)}\nEND={round(end * 1000)}\ntitle={name}\n"
    Path("run-chapters.txt").write_text(data)
