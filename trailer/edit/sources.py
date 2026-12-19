"""Shared, local-only inputs to the three camera timelines."""

import json
import os
import subprocess
from functools import lru_cache
from pathlib import Path
from zipfile import ZipFile

HERE = Path(__file__).resolve().parent
ASSETS = HERE / "assets"
SCREEN = ZipFile(HERE / "captures.zip")


def timeline(filename):
    return json.loads((HERE / filename).read_text())


@lru_cache(None)
def typeface(bold=False):
    if bold == "symbol":
        name = "Symbola"
        key = "SLOTH_SYMBOLS"
        path = "/usr/share/fonts/gdouros-symbola/Symbola.ttf"
    else:
        name = "Adwaita Mono" + (":style=Bold" if bold else "")
        key = "SLOTH_BOLD" if bold else "SLOTH_FONT"
        path = (
            "/usr/share/fonts/adwaita-mono-fonts/AdwaitaMono-"
            + ("Bold" if bold else "Regular")
            + ".ttf"
        )
    selected = os.getenv(key, path)
    if Path(selected).is_file():
        return selected
    return subprocess.check_output(
        ["fc-match", "--format=%{file}", name], text=True
    ).strip()
