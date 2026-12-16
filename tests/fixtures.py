"""Generate artificial inputs only. Requires FFmpeg built with flite, Pillow and DejaVu."""

from PIL import Image, ImageDraw, ImageFont
from pathlib import Path
import subprocess, sys


def fixtures(out):
    out.mkdir(exist_ok=True)

    def ff(*args):
        subprocess.run(["ffmpeg", "-v", "error", "-y", *map(str, args)], check=True)

    ff(
        "-f",
        "lavfi",
        "-i",
        "flite=text='Welcome to our classroom. Today we will learn how to find the highest common factor of two numbers. First we write down the factors. Then we look at the items that both lists have in common.':voice=slt",
        "-ar",
        24000,
        out / "voice.wav",
    )
    for i, (title, eq, bg, fg, color) in enumerate(
        [
            ("Addition", "3 + 4 = 7", "#101a36", "white", "#77e8cf"),
            ("Multiplication", "2 × 5 = 10", "#e6eeff", "#101a36", "#5349de"),
        ]
    ):
        im = Image.new("RGB", (1280, 720), bg)
        d = ImageDraw.Draw(im)

        def label(x, y, s, size, c):
            d.text(
                (x, y), s, font=ImageFont.truetype("DejaVuSans-Bold.ttf", size), fill=c
            )

        label(80, 68, "MATH LAB     /     0" + str(i + 1), 25, color)
        label(80, 150, title, 56, fg)
        label(75, 260, eq, 132, fg)
        for n in range(7 if not i else 10):
            x = 80 + 73 * n + 38 * (n >= (3 if not i else 5))
            d.ellipse(
                (x, 495, x + 48, 543), fill=color if n < (3 if not i else 5) else fg
            )
        label(80, 637, "VoiceSync AI    /    Synthetic voice demonstration", 20, fg)
        im.save(out / f"{i}.png")
    ff(
        "-framerate",
        "1/4",
        "-i",
        out / "%d.png",
        "-f",
        "lavfi",
        "-i",
        "sine=frequency=440:duration=8",
        "-vf",
        "fps=25",
        "-c:v",
        "libx264",
        "-pix_fmt",
        "yuv420p",
        "-c:a",
        "aac",
        out / "board.mp4",
    )


if __name__ == "__main__":
    fixtures(Path(sys.argv[1]))
