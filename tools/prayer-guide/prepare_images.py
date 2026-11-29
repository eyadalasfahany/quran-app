"""Prepare the developer's prayer-guide illustrations for R2 (ADR 0101).

    python3 tools/prayer-guide/prepare_images.py <source_dir> [out_dir]      # needs: pip install pillow

Each drawing is turned into a single-colour WebP: its darkness becomes opacity (white paper is fully transparent, black
lines fully opaque, the grey shading in between), so the app can tint it to the theme with `tintColor`. The taslim to
the right is the taslim drawing mirrored. Output: <out_dir>/<id>.webp, 720 × 720, ready for audio.taybah-app.com/guide/v1/.
"""

import sys
from pathlib import Path

from PIL import Image, ImageOps

SIZE = 720  # the card draws about 236 pt: 708 px at 3x
# Step drawing id -> (source file, mirror). The ids are the `sketch` values in steps.ts.
SOURCES = {
    "takbir": ("Arab Man in Prayer Posture.png", False),
    "qiyam": ("Man in Peaceful Prayer Pose.png", False),
    "ruku": ("Muslim Man in Rukūʿ Prayer Position.png", False),
    "itidal": ("Grayscale Itidal Prayer Illustration.png", False),
    "sujood": ("Muslim Man in Sujud Prayer.png", False),
    "julus": ("Muslim Man in Meditative Sitting Posture.png", False),
    "tashahhud": ("Serene Muslim Man in Tashahhud.png", False),
    "seated": ("Seated Bearded Man in White Thobe.png", False),
    # The drawing turns the head to the man's left; mirrored, it is the taslim to the right.
    "taslim-left": ("Seated Muslim Man in Taslim Pose.png", False),
    "taslim-right": ("Seated Muslim Man in Taslim Pose.png", True),
    "wudu-niyyah": ("Peaceful Wudu Intention at the Sink.png", False),
    "wudu-hands": ("Muslim Man Washing Hands Under Faucet.png", False),
    "wudu-mouth": ("Muslim Man Rinsing at the Sink.png", False),
    "wudu-nose": ("Monochrome Istinshaq at the Sink.png", False),
    "wudu-face": ("Man Washing Face at Basin Sink.png", False),
    "wudu-arms": ("Man Washing Forearm at Sink.png", False),
    "wudu-head": ("Bearded Man Washing Hair by Sink.png", False),
    "wudu-ears": ("Wudu Ear Washing by the Sink.png", False),
    "wudu-feet": ("Man Washing Foot at Faucet.png", False),
}


def to_tintable(src: Path, mirror: bool) -> Image.Image:
    img = Image.open(src).convert("RGBA")
    paper = Image.new("RGBA", img.size, (255, 255, 255, 255))
    gray = Image.alpha_composite(paper, img).convert("L")  # any colour (skin, water) becomes a grey tone
    if mirror:
        gray = ImageOps.mirror(gray)
    gray = ImageOps.pad(gray, (max(gray.size),) * 2, color=255).resize((SIZE, SIZE), Image.LANCZOS)
    # Darkness -> opacity, slightly boosted so thin lines stay solid; near-white paper drops to nothing.
    alpha = gray.point(lambda v: 0 if v > 247 else min(255, int((255 - v) * 1.15)))
    out = Image.new("LA", (SIZE, SIZE), 0)
    out.putalpha(alpha)
    return out


def main() -> None:
    src_dir = Path(sys.argv[1])
    out_dir = Path(sys.argv[2] if len(sys.argv) > 2 else Path(__file__).resolve().parents[2] / "design-assets" / "prayer-guide")
    out_dir.mkdir(parents=True, exist_ok=True)
    total = 0
    for image_id, (name, mirror) in SOURCES.items():
        path = out_dir / f"{image_id}.webp"
        to_tintable(src_dir / name, mirror).save(path, "WEBP", quality=78, method=6)
        total += path.stat().st_size
        print(f"{image_id:14} {path.stat().st_size // 1024:4} KB  <- {name}{' (mirrored)' if mirror else ''}")
    print(f"{len(SOURCES)} images, {total // 1024} KB in {out_dir}")


if __name__ == "__main__":
    main()
