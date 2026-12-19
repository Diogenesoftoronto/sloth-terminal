from math import cos, pi, sin

import numpy as np
from PIL import Image, ImageDraw


def curve(p):
    p = min(1, max(0, p))
    return p * p * (3 - 2 * p)


def fade(t, a, b, f=0.26):
    return curve((t - a) / f) * curve((b - t) / f)


rng = np.random.default_rng(6861)
stars = rng.uniform(0, 1, (238, 4))
craters = rng.uniform(0, 1, (84, 4))


# Sample a spinning, textured sphere on a low-resolution grid. Everything,
# including atmospheric light, moves in the same physical coordinate frame.
def planet(p, t):
    size = 64
    y, x = np.mgrid[-size:size, -size:size] / (size * 0.69)
    r = (x * x + y * y) ** 0.5
    z = np.clip(1 - r * r, 0, 1) ** 0.5
    theta = [0.25, -0.15, 0.12][p]
    u = x * cos(theta) + y * sin(theta)
    v = -x * sin(theta) + y * cos(theta)
    lon = np.arctan2(u, z) + t * (0.68 if p != 2 else 0.53)
    lat = np.arcsin(np.clip(v, -1, 1))
    a = (
        np.sin(7 * lon + np.sin(5 * lat))
        + np.cos(14 * lat + 0.55 * np.sin(9 * lon))
        + 0.38 * np.sin(21 * lon + 19 * lat)
    )
    grain = np.sin(83 * lat + 14 * np.sin(lon * 7)) * 0.06 + 0.07 * np.cos(
        76 * lon - 3 * lat
    )

    def color(v):
        return np.array(v, dtype=float)[None, None, :]

    def mask(t, c, b):
        return np.where(t[:, :, None], color(c), b)

    if p == 0:
        surface = mask(a < -0.55, (162, 76, 63), color((214, 106, 63)))
        surface = mask(a > 1.0, (249, 153, 79), surface)
        surface = mask(
            np.abs(lat - 0.18 - 0.21 * np.cos(lon * 4) + grain * 0.45) < 0.055,
            (109, 72, 71),
            surface,
        )
        surface = mask(lat < -1.05 + 0.055 * a, (245, 225, 185), surface)
    elif p == 1:
        surface = mask(a < 0.15, (166, 158, 152), color((202, 184, 164)))
        for cx, cy, sz, light in craters:
            d = np.cos(lon - 2 * pi * cx) * np.cos(lat) * np.cos(
                (cy - 0.5) * pi
            ) + np.sin(lat) * np.sin((cy - 0.5) * pi)
            rr = 0.014 * sz**2 + 0.002
            surface = mask(d > 1 - rr, (215, 204, 185), surface)
            surface = mask(d > 1 - rr * 0.76, (121, 119, 124), surface)
    else:
        angle = lon - 2.65
        dist = np.hypot(np.sin(angle * 0.5) * 1.94, 2.35 * (lat - 0.32))
        h = (
            lat
            + 0.025 * np.sin(lon * 6 + np.sin(lat * 16))
            + 0.032 * np.sin(lon * 4) * np.cos(19 * lat)
            + 0.01 * a
            + np.exp(-dist * 6) * 0.18
        )
        stripe = (
            np.cos(h * 19)
            + np.sin(h * 36) * 0.74
            + np.cos(h * 77) * 0.16
            + np.cos(h * 6) * 0.8
        )
        surface = mask(stripe < -0.36, (200, 126, 86), color((236, 205, 157)))
        surface = mask(stripe > 0.95, (255, 239, 202), surface)
        surface = mask(np.abs(lat) > 0.88, (165, 121, 108), surface)
        surface = mask(dist < 0.32, (244, 196, 144), surface)
        surface = mask(dist < 0.245, (191, 84, 57), surface)
        surface = mask(dist < 0.13, (224, 127, 76), surface)
    light = np.clip(-x * 0.48 - y * 0.39 + 0.72 * z, 0.0, 1.0) ** 0.72
    shade = surface * (0.27 + 0.83 * light[:, :, None] + grain[:, :, None])
    shade += color((25, 16, 38)) * (1 - light[:, :, None])
    atmosphere = np.clip(1 - z, 0, 1) ** 3
    shade += atmosphere[:, :, None] * color(
        [(111, 60, 52), (58, 78, 88), (83, 55, 72)][p]
    )
    shaded = np.clip(shade, 0, 255).astype(np.uint8)
    return Image.fromarray(
        np.concatenate((shaded, (255 * (r <= 1.0)).astype("uint8")[:, :, None]), axis=2)
    )


def wire(d, t, x, y, r, color, phase):
    pts = []
    for k in range(8):
        u = r * (1 if k & 1 else -1)
        v = r * (1 if k & 2 else -1)
        z = r * (1 if k & 4 else -1)
        a = 0.81 * t + phase
        u, z = u * cos(a) - z * sin(a), u * sin(a) + z * cos(a)
        b = 0.53 + 0.18 * sin(t * 0.54)
        v, z = v * cos(b) - z * sin(b), v * sin(b) + z * cos(b)
        pts.append((x + u, y + v, z))
    for i in range(8):
        for delta in (1, 2, 4):
            j = i ^ delta
            if j > i:
                opacity = 0.34 + 0.56 * min(
                    1, max(0, 0.54 + (pts[i][2] + pts[j][2]) / (5 * r))
                )
                d.line(
                    [pts[i][:2], pts[j][:2]], fill=(*color, int(opacity * 231)), width=4
                )
    for u, v, z in pts:
        d.rectangle((u - 4, v - 4, u + 4, v + 4), fill=(*color, 248))


def insert(img, t):
    if t < 34.1 or t > 54.95:
        return
    layer = Image.new("RGBA", (610, 1000))
    d = ImageDraw.Draw(layer)
    for a, b, c, q in stars:
        x = round(605 * a)
        y = round((b * 975 - 8 * t * (c + 0.22)) % 975)
        alpha = int((61 + 47 * sin(q * 98 + t * (0.3 + c))) * min(1, a * 3.5))
        d.rectangle(
            (x, y, x + int(2 + q * 3), y + int(2 + q * 3)), (147, 208, 253, alpha)
        )
    for k, (a, b) in enumerate([(39.42, 41.45), (41.04, 42.67), (42.24, 45.67)]):
        if a < t < b:
            w = fade(t, a, b, 0.35)
            dt = t - a
            x = 300 + int((0.5 - curve(dt / (b - a))) * 66)
            y = (
                480
                + int(170 * (1 - curve(dt / 0.39)) - 125 * (1 - curve((b - t) / 0.36)))
                + int(18 * sin(t * 3))
            )
            side = max(2, round([481, 398, 615][k] * (0.65 + 0.35 * w)))
            p = planet(k, dt).resize((side, side), Image.Resampling.NEAREST)
            p.putalpha(p.getchannel(3).point(lambda v, w=w: round(v * w)))
            layer.alpha_composite(p, (x - side // 2, y - side // 2))
    if 34 < t < 39.65:
        a = fade(t, 34.1, 39.65, 0.55)
        packet = Image.new("RGBA", layer.size)
        pen = ImageDraw.Draw(packet)
        for k in range(4):
            center = 286 + 136 * k
            xkeep = 74
            pen.rounded_rectangle(
                (xkeep - 32, center - 31, xkeep + 32, center + 31),
                9,
                outline=(103, 143, 205, 205),
                width=3,
            )
            for r in range(3):
                pen.line(
                    (
                        xkeep - 21,
                        center + 10 * r - 10,
                        xkeep + 20 - (r == 2) * 15,
                        center + 10 * r - 10,
                    ),
                    (111, 245, 205, 230),
                    width=3,
                )
            for j in range(58):
                u = j / 58
                v = round(105 + 210 * u)
                z = round(center * (1 - curve(u)) + 486 * curve(u))
                if j % 3 == 0:
                    pen.rectangle((v, z, v + 2, z + 2), (126, 143, 204, 160))
            for off in [0, 0.44]:
                u = ((t - 34) * 0.66 + k * 0.25 + off) % 1
                v = round(105 + 210 * u)
                z = round(center * (1 - curve(u)) + 486 * curve(u))
                pen.rectangle((v - 4, z - 4, v + 4, z + 4), (173, 255, 220, 255))
        wire(pen, t, 416, 486, 85, (126, 244, 204), 0)
        wire(pen, t, 416, 486, 43, (188, 160, 255), 0.22)
        packet.putalpha(packet.getchannel(3).point(lambda v: round(v * a)))
        layer.alpha_composite(packet)
    elif 45.46 < t < 54.95:
        a = fade(t, 45.46, 53.14, 0.64)
        packet = Image.new("RGBA", layer.size)
        pen = ImageDraw.Draw(packet)
        m = curve((t - 46.24) / 2.57)
        for k in range(4):
            wire(
                pen,
                t * 0.72,
                293 + (-107 + 215 * (k % 2)) * (1 - m),
                485 + (-108 + 210 * (k // 2)) * (1 - m),
                69 + (k * 28 - 38) * m,
                [(123, 195, 255), (175, 143, 251), (245, 188, 120), (132, 248, 203)][k],
                0.1 + k * 0.37 * (1 - m),
            )
        packet.putalpha(packet.getchannel(3).point(lambda v: round(v * a)))
        layer.alpha_composite(packet)
    img.paste(layer, (1777, 124), layer)
