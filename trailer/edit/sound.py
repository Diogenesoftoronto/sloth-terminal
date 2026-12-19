import subprocess
from pathlib import Path

import imageio_ffmpeg
import numpy as np
from cues import jobs
from scipy.io import wavfile
from scipy.ndimage import gaussian_filter1d
from scipy.signal import butter, sosfilt
from sources import ASSETS
from sources import timeline as load_timeline

R = 48000


def read(n, channels=1):
    raw = subprocess.check_output(
        [
            imageio_ffmpeg.get_ffmpeg_exe(),
            "-loglevel",
            "error",
            "-i",
            str(n),
            "-vn",
            "-ar",
            "48000",
            "-ac",
            str(channels),
            "-f",
            "s16le",
            "-",
        ]
    )
    pcm = np.frombuffer(raw, dtype="<i2").astype(np.float32) / 32768
    return pcm if channels == 1 else pcm.reshape(-1, channels)


def shape(s, lo, hi):
    return sosfilt(butter(2, [lo, hi], fs=R, btype="bandpass", output="sos"), s, axis=0)


def stamp(v):
    n = round(v * 1000)
    return f"00:{n // 60000:02}:{n // 1000 % 60:02},{n % 1000:03}"


# Cut between phrases at the low-energy valleys next to the aligned text.
cuts = {
    "opening": [4.52, 6.05, 9.46, 12.62],
    "training": [2.2, 6.9, 8.66, 13.8, 18.4],
    "poem": [],
    "tokyo": [],
    "mars": [],
    "directory": [3.36, 8.3, 9.9],
    "studio": [1.94, 4.82],
    "response": [2.45, 5.68, 9.34, 11.2],
}
parts = {}
for key, lines, job in jobs():
    audio = read(ASSETS / (key + ".mp3"))
    boundaries = [0, *cuts[key], len(audio) / R]
    for i, record in enumerate(lines):
        v = audio[round(boundaries[i] * R) : round(boundaries[i + 1] * R)]
        chunks = v[: len(v) // 480 * 480].reshape(-1, 480)
        en = np.sqrt(np.mean(chunks**2, axis=1))
        active = np.nonzero(en > 0.0055)[0]
        begin = max(0, active[0] * 480 - 1680)
        end = min(len(v), active[-1] * 480 + 4700)
        v = v[begin:end].copy()
        if key == "poem":
            v = (
                v[: round(2.41 * R)].tolist()
                + v[round(2.64 * R) : round(5.81 * R)].tolist()
                + v[round(6.13 * R) :].tolist()
            )
            v = np.array(v)
        v = shape(v, 76, 14800)
        v += 0.075 * shape(v, 2150, 3900)
        v[:195] *= np.linspace(0, 1, 195)
        v[-510:] *= np.linspace(1, 0, 510)
        rms = np.mean(en[en > 0.014] ** 2) ** 0.5
        v = np.tanh(0.285 * v / rms) * 0.59
        parts[record["id"]] = (record["start"], v, record["caption"])


def mixFilm(name, secs, track_start, vol, master, srtn):
    rng = np.random.default_rng(581)
    N = secs * R
    mix = np.zeros((N, 2), np.float32)
    duck = np.ones(secs * 100)

    def add(at, d, vol=1, p=0):
        i = round(at * R)
        if i < 0:
            d = d[-i:]
            i = 0
        if i >= N:
            return
        d = d[: N - i]
        if len(d.shape) == 1:
            d = d[:, None] * np.sqrt([1 - p, 1 + p])
        mix[i : i + len(d)] += d * vol

    timeline = load_timeline(
        "timeline.json" if name == "film" else name + "-timeline.json"
    )
    srt = []

    def cue(t, e, phrase):
        if len(phrase) > 47:
            n = min(
                [j for j, c in enumerate(phrase) if c == " "],
                key=lambda j: abs(j - len(phrase) / 2),
            )
            phrase = phrase[:n] + "\n" + phrase[n + 1 :]
        srt.append(f"{len(srt) + 1}\n{stamp(t)} --> {stamp(e)}\n{phrase}\n")

    keys = [a for a in parts if a.startswith(name)]
    for i, k in enumerate(keys):
        t, a, phrase = parts[k]
        nxt = parts[keys[i + 1]][0] if i + 1 < len(keys) else secs
        add(t, a)
        if k in ("film-05", "film-12", "link-03", "tour-3"):
            for j in range(4):
                add(t + 0.089 * j + 0.071, a, 0.083 * 0.56**j, 0.73 * (-1) ** j)
        e = t + len(a) / R
        assert e < nxt
        duck[max(0, round((t - 0.14) * 100)) : round((e + 0.15) * 100)] = 0.395
        if k == "film-05":
            cue(t, t + 2.53, "Moonlight dances on the forest floor,")
            cue(t + 2.71, t + 5.53, "Silent shadows stretch, moon’s glow,")
            cue(t + 5.79, min(e + 0.22, nxt - 0.06), "Peace in the stillness.")
        else:
            cue(
                t,
                min(e + 0.22, nxt - 0.045),
                phrase.replace("F two", "F2").replace("F three", "F3"),
            )
    Path(srtn).write_text("\n".join(srt))
    mus = read(ASSETS.parent.parent / "Into-the-Forest.mp3", 2)[
        round(track_start * R) : round(track_start * R) + N
    ].copy()
    dynamics = np.sqrt(
        gaussian_filter1d(np.mean(mus.reshape(-1, 480, 2) ** 2, axis=(1, 2)), 90)
    )
    g = (
        np.clip(0.111 / (dynamics + 0.02), 0.37, 1.21)
        * gaussian_filter1d(duck, 13)
        * vol
    )
    g[:22] *= np.linspace(0, 1, 22)
    g[-175:] *= np.linspace(1, 0, 175)
    add(0, mus * np.repeat(g, 480)[:, None])
    if name in ("film", "run"):
        amb = read(ASSETS / "muse.mp4", 2)
        if name == "run":
            amb = amb[: round(2.2 * R)]
        amb[-24000:] *= np.linspace(1, 0, 24000)[:, None]
        add(0, amb, 0.26)

    def clack(t, strong=False):
        x = np.arange(int(R * 0.078)) / R
        f = rng.uniform(310, 550)
        y = shape(rng.normal(size=len(x)), 650, 8800) * np.exp(
            -x * 170
        ) + 0.55 * np.sin(6.28 * x * f) * np.exp(-x * 88)
        add(t, y, 0.103 if strong else 0.046, rng.uniform(-0.28, 0.28))

    for t, _, k in timeline:
        if k:
            clack(t, k in ["\r", "\x1bOQ", "\x1bOR"])
    if name == "film":
        for i in range(1, 6):
            clack(5.92 + i * 0.132)
            clack(68.44 + i / 7)
    elif name == "tour":
        for i in range(1, 15):
            clack(60.25 + i / 12)
    elif name == "run":
        for start, speed, count in (
            (0.31, 0.094, 14),
            (29.86, 0.045, 30),
            (68.37, 0.091, 14),
        ):
            for i in range(count):
                clack(start + speed * i)
    else:
        for i in range(1, 15):
            clack(24.52 + i / 14)
    for t in (
        [
            1.5,
            4.45,
            5.93,
            8.98,
            13,
            16.26,
            18.48,
            20.9,
            23.1,
            26.92,
            29.55,
            32.72,
            35.88,
            38.4,
            40,
            41.64,
            44.55,
            50.44,
            53.87,
            55.19,
            57.25,
            59.95,
        ]
        if name == "tour"
        else [
            1.95,
            3.48,
            5.92,
            8.96,
            10.42,
            12.85,
            17.92,
            19.5,
            21.3,
            22.46,
            29.9,
            31.5,
            32.64,
            38.2,
            39.86,
            41.31,
            42.48,
            45.5,
            46.5,
            50.4,
            55.21,
            57.4,
            58.59,
            60.98,
            63.64,
            66.21,
            67.37,
        ]
        if name == "run"
        else [6.88, 9.55, 12.45, 19.22, 27.24, 34, 39, 45.4, 55.4, 56.55, 65.53, 67.3]
        if name == "film"
        else [1.2, 4.6, 5.8, 8.45, 10, 12.85, 17.52, 19.26, 22.61, 23.81]
    ):
        x = np.arange(25200) / R
        y = shape(rng.normal(size=len(x)), 250, 3400)
        add(t - 0.31, y * np.exp(-(((x - 0.28) / 0.084) ** 2)), 0.052)
    for t in (
        [4.46, 13, 16.78, 23.94, 30.65, 41.64, 53.87, 60.12]
        if name == "tour"
        else [3.77, 10.55, 18.2, 25.68, 31.52, 37.74, 44.97, 55.09, 64.72, 67.56]
        if name == "run"
        else [6.9, 18.91, 36.2, 43.84, 48.58, 54.37, 67.46]
        if name == "film"
        else [4.6, 8.97, 19.26, 24.1]
    ):
        for i, f in enumerate([659.26, 987.77]):
            x = np.arange(R) / R
            add(
                t + 0.085 * i,
                (np.sin(6.283 * f * x) + 0.16 * np.sin(12.566 * f * x))
                * (1 - np.exp(-x * 250))
                * np.exp(-x * 7),
                0.035,
                (-1) ** i * 0.32,
            )
    mix = np.tanh(mix * 1.36) * 0.95
    mix[-R:] *= np.linspace(1, 0, R)[:, None]
    wavfile.write(master, R, (mix * 32767).astype(np.int16))


def mix_all():
    mixFilm("film", 72, 0, 1, "master.wav", "voice.srt")
    mixFilm("link", 27, 45.5, 0.93, "link-master.wav", "link.srt")

    assign = [
        (0.13, "link-00"),
        (2.06, "link-01"),
        (5.18, "link-02"),
        (16.8, "link-03"),
        (26.96, "film-14"),
        (41.72, "link-07"),
        (44.67, "link-05"),
        (53.58, "link-04"),
        (56.91, "link-08"),
        (59.85, "film-15"),
        (61.54, "film-16"),
    ]
    for i, (t, source) in enumerate(assign):
        parts["tour-" + str(i)] = (t, *parts[source][1:])
    mixFilm("tour", 64, 9.21, 0.928, "tour-master.wav", "tour.srt")
    # Reuse complete takes from the original ElevenLabs sessions.
    for i, (t, source) in enumerate(
        [
            (0.18, "film-00"),
            (4.62, "film-01"),
            (6.63, "film-03"),
            (12.32, "film-06"),
            (32.32, "link-04"),
            (40.72, "film-08"),
            (45.67, "link-02"),
            (66.75, "film-15"),
            (68.83, "film-16"),
        ]
    ):
        parts["run-" + str(i)] = (t, *parts[source][1:])
    mixFilm("run", 72, 0, 0.98, "run-master.wav", "run.srt")
