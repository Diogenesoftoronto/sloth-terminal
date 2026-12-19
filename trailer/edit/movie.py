import bisect
import functools
import json
import math
import wave

import cv2
import imageio_ffmpeg
import interlude
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from sources import ASSETS, SCREEN, timeline, typeface

cv2.setNumThreads(3)
ff = imageio_ffmpeg.get_ffmpeg_exe()
W, H, F = 1920, 1080, 30
TL = timeline("timeline.json")
times = [e[0] for e in TL]
mint = "#83f8cb"
cream = "#e7efff"
lilac = "#cab3ff"
muted = "#91a8c3"
gold = "#ffd38c"
ink = "#0b101b"
cyan = "#70ddee"


def smooth(x):
    v = min(1, max(0, x))
    return v * v * (3 - 2 * v)


def u(t, a, b):
    return smooth((t - a) / (b - a))


def between(t, a, b, span=0.25):
    return u(t, a, a + span) * (1 - u(t, b - span, b))


def ease(t, keys):
    i = bisect.bisect_right([k[0] for k in keys], t) - 1
    if i < 0:
        return np.array(keys[0][1:])
    if i == len(keys) - 1:
        return np.array(keys[-1][1:])
    v, w = keys[i : i + 2]
    p = u(t, v[0], w[0])
    return np.array(v[1:]) * (1 - p) + np.array(w[1:]) * p


@functools.lru_cache(80)
def font(px, b=False):
    return ImageFont.truetype(typeface(b), px)


def text(d, x, y, s, n, c, b=False, anchor="lm"):
    d.text((int(x), int(y)), s, font=font(n, b), fill=c, anchor=anchor)


def color(s, default):
    return "#" + s.strip("#") if len(s.strip("#")) == 6 else default


@functools.lru_cache(32)
def raster(path, dx, captures=SCREEN):
    rows = json.loads(captures.read(path))
    w = sum(len(a[0]) for a in rows[0])
    h = len(rows)
    img = Image.new("RGB", (dx * w, h * dx * 2), ink)
    d = ImageDraw.Draw(img)
    for y, row in enumerate(rows):
        x = 0
        v = y * dx * 2
        for a, f, b in row:
            f = color(f, cream)
            b = color(b, ink)
            n = len(a) * dx
            if b != ink:
                d.rectangle((x, v, x + n - 1, v + dx * 2 - 1), b)
            if a[0] in "█▀▄" and len(set(a)) == 1:
                d.rectangle(
                    (
                        x,
                        v + (dx if a[0] == "▄" else 0),
                        x + n - 1,
                        v + (dx if a[0] == "▀" else dx * 2) - 1,
                    ),
                    f,
                )
            elif a[0] == "─" and len(set(a)) == 1:
                d.line((x, v + dx, x + n, v + dx), f, 2)
            elif a.strip():
                for j, ch in enumerate(a):
                    if ch == " ":
                        continue
                    if ch in "█▀▄":
                        d.rectangle(
                            (
                                x + j * dx,
                                v + (dx if ch == "▄" else 0),
                                x + (j + 1) * dx - 1,
                                v + (dx if ch == "▀" else dx * 2) - 1,
                            ),
                            f,
                        )
                    elif 0x2800 <= ord(ch) <= 0x28FF:
                        # Preserve the dashboard's two by four dot plot even
                        # on systems where the selected font lacks Braille.
                        for b, bit in enumerate((1, 2, 4, 64, 8, 16, 32, 128)):
                            if ord(ch) & bit:
                                cx = x + j * dx + dx * (0.25 if b < 4 else 0.75)
                                cy = v + dx * (0.25 + 0.5 * (b % 4))
                                r = max(1, dx * 0.105)
                                d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=f)
                    elif ch == "▏":
                        d.rectangle(
                            (x + j * dx, v + 4, x + j * dx + 2, v + dx * 2 - 5), f
                        )
                    else:
                        text(
                            d,
                            x + j * dx + dx / 2,
                            v + dx * 0.99,
                            ch,
                            int(dx * 1.61),
                            f,
                            "symbol" if ch in "◒✦↵▸✓★◆◇◉◌↑↓│●○⠙›" else False,
                            "mm",
                        )
            x += n
    return np.asarray(img)


def art(t):
    return raster(f"art{int(max(0, t) * 12.5) % 156}.json", 15)


def place(img, scale, cx, cy, angle=0, bg=None, xpos=960, ypos=540):
    h, w = img.shape[:2]
    m = cv2.getRotationMatrix2D((cx * w, cy * h), angle, scale * W / w)
    m[:, 2] += (xpos - cx * w, ypos - cy * h)
    if bg is None:
        return cv2.warpAffine(img, m, (W, H), borderMode=cv2.BORDER_REPLICATE)
    return cv2.warpAffine(img, m, (W, H), dst=bg, borderMode=cv2.BORDER_TRANSPARENT)


def glow(a, amt=0.18):
    small = cv2.resize(a, (320, 180))
    bright = cv2.subtract(small, (74, 74, 74, 0))
    bloom = cv2.GaussianBlur(bright, (0, 0), 3)
    return cv2.addWeighted(a, 1, cv2.resize(bloom, (W, H)), amt, 0)


def blend(a, b, f):
    return cv2.addWeighted(a, 1 - f, b, f, 0)


def back(t):
    img = cv2.resize(art(t * 0.25), (120, 68))
    return cv2.resize((cv2.GaussianBlur(img, (0, 0), 9) * 0.28).astype("uint8"), (W, H))


# Continuous camera track in terminal coordinates.
cam = [
    (6.8, 1.61, 0.554, 0.335, -1.1),
    (7.46, 0.83, 0.5, 0.5, 0),
    (8.2, 0.862, 0.5, 0.5, 0),
    (8.94, 1.31, 0.365, 0.674, 0.35),
    (9.365, 0.923, 0.49, 0.454, 0),
    (10.12, 1.058, 0.473, 0.40, 0),
    (11.54, 1.268, 0.365, 0.335, 0),
    (12.31, 1.20, 0.395, 0.355, -0.31),
    (13.36, 1.37, 0.344, 0.343, 0),
    (14.4, 1.48, 0.32, 0.305, 0),
    (16.25, 1.415, 0.349, 0.31, 0),
    (17.215, 1.10, 0.451, 0.347, 0),
    (17.93, 0.86, 0.5, 0.5, 0.35),
    (18.25, 0.875, 0.5, 0.496, 0.18),
    (18.79, 0.988, 0.501, 0.39, 0),
    (19.5, 1.05, 0.5, 0.353, 0),
    (27.2, 1.12, 0.444, 0.437, 0.4),
    (27.74, 0.84, 0.5, 0.5, 0),
    (28.35, 1.117, 0.467, 0.406, 0),
    (29.6, 1.36, 0.36, 0.313, -0.23),
    (30.38, 1.324, 0.36, 0.331, 0),
    (31.07, 1.17, 0.405, 0.57, 0),
    (31.74, 1.097, 0.468, 0.563, 0),
    (32.4, 0.98, 0.49, 0.517, 0),
    (33.25, 1.192, 0.408, 0.454, 0),
    (33.94, 1.023, 0.494, 0.373, 0),
    (34.55, 1.079, 0.477, 0.351, 0),
    (55.2, 1.24, 0.419, 0.446, 0.1),
    (55.85, 0.833, 0.5, 0.5, 0),
    (56.65, 0.855, 0.5, 0.5, 0),
    (57.2, 1.17, 0.414, 0.364, 0),
    (58.8, 1.14, 0.446, 0.576, -0.24),
    (59.8, 1.37, 0.361, 0.30, 0),
    (60.88, 1.187, 0.449, 0.35, 0),
    (62.25, 1.16, 0.44, 0.36, 0.25),
    (64.79, 1.23, 0.427, 0.345, 0),
    (65.46, 0.843, 0.5, 0.50, 0),
    (66.19, 0.861, 0.5, 0.5, 0),
    (67.44, 1.57, 0.588, 0.325, -0.35),
]


def tui(t):
    i = max(0, bisect.bisect_right(times, t) - 1)
    raw = raster("term/" + TL[i][1] + ".json", 22)
    z, x, y, angle = ease(t, cam)
    # Camera damping between menu movements. Keep pixel text sharp after the movement.
    if (
        i
        and t - times[i] < 0.108
        and TL[i][2] in ["j", "k", "\r", "\x1bOR", "\x1bOQ", "\x1b"]
    ):
        raw = blend(
            raster("term/" + TL[i - 1][1] + ".json", 22),
            raw,
            u(t, times[i] - 0.015, times[i] + 0.095),
        )
    return place(raw, z, x, y, angle, back(t))


# Real CLI excerpts on a single scrolling shell. The output appears in chronological order.
events = [
    (34.05, 0.32, "❯  sloth train   ·   Qwen2.5-0.5B-Instruct", mint),
    (34.5, 0.31, "   forest.jsonl  /  4 rows  /  LoRA rank 16", muted),
    (35.0, 0.19, "   CPU   ·   batch size 1   ·   128 tokens", muted),
    (35.28, 0.53, "   training   ━━━━━━━━━━━━━━━━━━━━━━━━━━━   1/1", lilac),
    (35.85, 0.22, "   loss 3.5346   ·   learning rate 0.0002", cream),
    (36.26, 0.41, "✓  Saved adapter_model.safetensors", mint),
    (36.98, 0.53, "❯  sloth list-checkpoints", cream),
    (37.69, 0.29, "   forest-out    /    1 checkpoint", gold),
    (39.1, 0.86, "❯  sloth eval   ·   base Qwen2.5   ·   orbit.jsonl", mint),
    (40.18, 0.38, "   Which planet is called the Red Planet?", muted),
    (40.72, 0.18, "   ✓  Mars", cream),
    (41.30, 0.4, "   Which planet is closest to the Sun?", muted),
    (41.91, 0.2, "   ✓  Mercury", cream),
    (42.52, 0.37, "   Which planet is largest in the Solar System?", muted),
    (43.12, 0.2, "   ✓  Jupiter", cream),
    (43.85, 0.31, "   Exact matches     3 / 3", gold),
    (45.49, 0.79, "❯  sloth export   ·   forest-out   →   GGUF", mint),
    (46.53, 0.33, "   Loading base model + LoRA weights", muted),
    (47.14, 0.36, "   Exporting GGUF (Q4_K_M)...", muted),
    (48.45, 0.41, "✓  model.Q4_K_M.gguf    /    379.4 MiB", gold),
    (49.51, 0.69, "❯  sloth inference   ·   model.Q4_K_M.gguf", mint),
    (50.55, 0.38, "   Loading the local export...", muted),
    (52.02, 1.16, "   What is the capital of Japan?", cream),
    (54.31, 0.18, "   Tokyo", gold),
    (54.99, 0.19, "✓  Exit code 0", mint),
]

with wave.open("master.wav") as wavefile:
    pcm = (
        np.frombuffer(wavefile.readframes(wavefile.getnframes()), "<i2")
        .astype(float)
        .reshape(-1, 1600, 2)
    )
    levels = (pcm**2).mean(axis=(1, 2)) ** 0.5 / 32768


def shell(t):
    im = Image.new("RGB", (2430, 1460), ink)
    d = ImageDraw.Draw(im)
    advance = sum(u(t, a - 0.13, a + 0.38) for a, *_ in events)
    cursor = 0
    cy = 0
    top = 800 - min(6, advance) * 107 - max(0, advance - 6) * 107
    for i, (a, dur, s, col) in enumerate(events):
        if t < a:
            break
        y = top + i * 107
        txt = s[: int(len(s) * min(1, (t - a) / dur))]
        cursor = 150 + font(56).getlength(txt)
        cy = y
        if y < 0:
            continue
        if txt.startswith("❯"):
            txt = "›" + txt[1:]
        text(d, 150, y, txt, 56, col)
    if int(t * 3.4) % 2 == 0 or t - events[max(0, i - 1)][0] < 0.35:
        d.rectangle((cursor + 7, cy - 28, cursor + 31, cy + 29), mint)
    if 47.5 < t < 48.45:
        for i in range(26):
            x = 153 + i * 40
            d.rounded_rectangle(
                (x, cy + 90, x + 32, cy + 100),
                3,
                mint if i / 26 < u(t, 47.5, 48.45) else "#233644",
            )
    for i in range(20):
        v = int(30 + levels[int(t * F) - abs(i - 10)] * 830)
        d.rounded_rectangle(
            (151 + i * 15, 1232 - v * 0.15, 158 + i * 15, 1236 + v * 0.15),
            4,
            fill="#456877",
        )
    text(
        d,
        518,
        1234,
        "LOCAL CPU    /    RUN EXCERPTS    /    TIME COMPRESSED",
        28,
        muted,
    )
    interlude.insert(im, t)
    z, x, y, angle = ease(
        t,
        [
            (34, 1.06, 0.47, 0.47, 0),
            (36.5, 0.96, 0.5, 0.5, 0.23),
            (38.6, 1.019, 0.487, 0.45, 0),
            (39.8, 0.94, 0.5, 0.476, 0),
            (43.4, 1.011, 0.495, 0.417, -0.1),
            (44.9, 1.016, 0.492, 0.4, 0),
            (46, 1, 0.48, 0.414, 0),
            (48.9, 1.014, 0.497, 0.426, 0),
            (50.5, 0.987, 0.493, 0.439, 0.2),
            (52.5, 0.955, 0.495, 0.465, 0),
            (54.77, 1.46, 0.34, 0.47, 0),
            (55.65, 1, 0.5, 0.5, 0),
        ],
    )
    return place(np.asarray(im), z, x, y, angle, back(t))


vid = cv2.VideoCapture(str(ASSETS / "muse.mp4"))


def muse(t):
    i = min(int(t * 24), 143)
    if int(vid.get(1)) != i:
        vid.set(1, i)
    ok, f = vid.read()
    assert ok
    original = cv2.cvtColor(cv2.resize(f, (W, H)), cv2.COLOR_BGR2RGB)
    if t < 5.64:
        return original
    v = u(t, 5.62, 6.86)
    center = 0.49 - 0.014 * v
    img = place(original, 1 + 0.66 * v, center, 0.496)
    term = Image.new("RGB", (W, H), (8, 17, 25))
    d = ImageDraw.Draw(term)
    for y in range(0, H, 6):
        d.line((0, y, W, y), fill=(10, 22, 30))
    text(d, 787, 528, "›", 86, mint, True)
    message = "sloth"[: max(0, int((t - 5.92) / 0.132))]
    text(d, 867, 531, message, 73, cream)
    x = 867 + font(73).getlength(message)
    d.rectangle((x + 12, 495, x + 43, 563), mint)
    a = u(t, 5.75, 6.11)
    w = int(1090 + 1160 * v)
    h = int(w * 0.59)
    inset = cv2.resize(np.array(term), (w, h))
    layer = img.copy()
    x = round(939 - w / 2)
    y = round(539 - h / 2)
    layer[max(y, 0) : min(H, y + h), max(x, 0) : min(W, x + w)] = inset[
        max(0, -y) : min(H - y, h), max(0, -x) : min(W - x, w)
    ]
    return blend(img, layer, a)


def poem(t):
    # The terminal fills with the same moving pixel landscape as the launch scene.
    sc = place(art((t - 18.9) * 0.84 + 2), 1.64 - 0.021 * (t - 19), 0.365, 0.723)
    between(t, 19.32, 27.48, 0.64)
    sc = glow(sc)
    grad = np.interp(
        np.arange(H), [0, 205, 680, 1050], [0.26, 0.075, 0.115, 0.51]
    ).astype(np.float32)
    sc = (sc * grad[:, None, None]).astype(np.uint8)
    im = Image.fromarray(sc)
    d = ImageDraw.Draw(im)
    x = round(215 - 4 * (t - 19))
    text(d, x, 252, "◆", 32, mint, "symbol")
    text(d, x + 61, 252, "Qwen2.5   /   0.5B Instruct    ·    CPU", 30, mint, True)
    lines = (ASSETS / "poem.txt").read_text().strip().splitlines()
    for i, (a, duration) in enumerate([(19.45, 2.14), (22.23, 2.3), (25.28, 1.17)]):
        if t < a:
            continue
        line = lines[i]
        chars = min(len(line), int((t - a) / duration * len(line)))
        b = line[:chars]
        y = 408 + i * 117
        text(d, x, y, b, 65, cream if i != 2 else gold)
        if chars < len(line):
            xx = int(x + font(65).getlength(b))
            d.rectangle((xx + 6, y - 31, xx + 12, y + 31), mint)
    for i in range(37):
        k = (t * 0.16 + i * 0.718) % 1
        dx = int((math.sin(i * 98) + 1) * W / 2 + 42 * math.sin(i + t))
        dy = int(1060 - k * 880 + 10 * math.cos(t * 0.4 + i))
        if dx < 1630 and 180 < dy < 735:
            continue
        col = tuple(int(b * math.sin(k * math.pi)) for b in [241, 197, 123])
        d.ellipse((dx - 2, dy - 2, dx + 2, dy + 2), col)
    if t > 26.51:
        text(d, x, 837, "✓   Exit code 0", 31, mint)
    return np.asarray(im)


def outro(t):
    p = u(t, 66.96, 68.12)
    a = place(
        art(t - 65.58),
        1.22 - 0.21 * p,
        0.56 - 0.06 * p,
        0.45 + 0.05 * p,
        -0.6 * (1 - p),
    )
    a = glow(a, 0.20)
    v = u(t, 68, 68.69)
    im = Image.fromarray(a)
    d = ImageDraw.Draw(im)
    y = int(861 + 40 * (1 - v))
    d.rounded_rectangle(
        (774, y - 52, 1146, y + 52), 20, fill="#081622", outline="#77968d", width=2
    )
    text(d, 829, y, "›", 58, mint, True)
    s = "sloth"[: max(0, int((t - 68.44) * 7))]
    text(d, 898, y, s, 45, cream, True)
    if t % 1 < 0.65:
        d.rectangle(
            (
                int(911 + font(45).getlength(s)),
                y - 24,
                int(928 + font(45).getlength(s)),
                y + 24,
            ),
            mint,
        )
    if t >= 69.6:
        text(
            d,
            960,
            979,
            "E   endpoint     /     F2   models     /     F3   Studio",
            27,
            cream,
            True,
            "mm",
        )
    return blend(a, np.asarray(im), v)


hints = [
    (8.33, 9.13, "j   j", "move"),
    (9.52, 11.9, "F2", "models"),
    (12.41, 13.4, "ENTER", "select"),
    (18.5, 19.2, "R", "review"),
    (30.5, 31.66, "/", "jump to field"),
    (33.7, 34.6, "R", "review"),
    (56.43, 58.7, "F3", "Studio directory"),
    (59.55, 61, "/", "search"),
]


def keyOverlay(a, t, controls=None, baseline=900):
    for start, end, key, meaning in hints if controls is None else controls:
        if start <= t <= end:
            f = between(t, start, end, 0.16)
            w = round(font(25, True).getlength(key) + font(26).getlength(meaning)) + 86
            h = 75
            y = round(baseline + 22 * (1 - f))
            x = 1810 - w
            rect = a[y : y + h, x : x + w]
            im = Image.fromarray(rect)
            d = ImageDraw.Draw(im)
            d.rounded_rectangle(
                (0, 0, w - 1, h - 1), 18, fill="#122333", outline="#476675", width=2
            )
            m = round(font(25, True).getlength(key)) + 33
            d.rounded_rectangle((11, 12, m + 10, h - 12), 10, fill=mint)
            text(d, 11 + m // 2, 37, key, 25, ink, True, "mm")
            text(d, m + 28, 37, meaning, 26, cream)
            a = a.copy()
            a[y : y + h, x : x + w] = blend(rect, np.asarray(im), f)
    return a


def frame(t):
    if t < 6.74:
        img = muse(t)
    elif t < 7.16:
        img = blend(muse(t), tui(t), u(t, 6.74, 7.16))
    elif t < 19.06:
        img = tui(t)
    elif t < 19.44:
        img = blend(tui(t), poem(t), u(t, 19.06, 19.44))
    elif t < 27:
        img = poem(t)
    elif t < 27.44:
        img = blend(poem(t), tui(t), u(t, 27, 27.44))
    elif t < 33.99:
        img = tui(t)
    elif t < 34.29:
        img = blend(tui(t), shell(t), u(t, 33.99, 34.29))
    elif t < 55.19:
        img = shell(t)
    elif t < 55.56:
        img = blend(shell(t), tui(t), u(t, 55.19, 55.56))
    elif t < 66.85:
        img = tui(t)
    elif t < 67.39:
        img = blend(tui(t), outro(t), u(t, 66.85, 67.39))
    else:
        img = outro(t)
    if t < 0.32 or t > 71.32:
        img = cv2.convertScaleAbs(img, alpha=between(t, 0, 71.98, 0.48))
    return keyOverlay(img, t)
