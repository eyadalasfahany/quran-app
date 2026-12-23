from pathlib import Path
import re

svg = Path(r"d:\projects\quran-app\design-assets\home-v2\sky-asr-bare.svg").read_text(encoding="utf-8")
print("viewBox", re.search(r'viewBox="([^"]+)"', svg).group(1))
print("wh", re.search(r'width="([^"]+)" height="([^"]+)"', svg).groups())
m = re.search(r'id="Vector_2" d="([^"]+)"', svg)
d = m.group(1)
coords = [(float(x), float(y)) for x, y in re.findall(r"(?:M|L)([\d.]+) ([\d.]+)", d)]
print("n", len(coords), "first", coords[0], "last", coords[-1])
print("apex", min(coords, key=lambda p: p[1]))
print("left", min(coords, key=lambda p: p[0]))
print("right", max(coords, key=lambda p: p[0]))

# Frame HomeV2 places sky at left:20 top:-38.4 width:310 height:176.4 in a ~350 content?
# Path box PATH_HEIGHT=138, SKY_TOP=-38, SKY_HEIGHT=176
# Map SVG y -> path y: pathY = SKY_TOP + svgY * (SKY_HEIGHT / viewBoxH)
vb_w, vb_h = 310.0, 176.386
sky_top, sky_h = -38.0, 176.0
scale_y = sky_h / vb_h
for name, (sx, sy) in {
    "right_end": coords[0],
    "apex": min(coords, key=lambda p: p[1]),
    "left_end": min(coords, key=lambda p: p[0]),
}.items():
    print(name, "svg", sx, sy, "-> pathY", sky_top + sy * scale_y)

# If sky stretched to full width W with preserveAspectRatio slice:
# scale = max(W/vb_w, sky_h/vb_h)
for W in (310, 350, 390):
    scale = max(W / vb_w, sky_h / vb_h)
    # centered
    ox = (W - vb_w * scale) / 2
    oy = sky_top + (sky_h - vb_h * scale) / 2
    def map_pt(sx, sy):
        return ox + sx * scale, oy + sy * scale
    r = map_pt(*coords[0])
    a = map_pt(*min(coords, key=lambda p: p[1]))
    l = map_pt(*min(coords, key=lambda p: p[0]))
    print(f"W={W} scale={scale:.4f} right={r} apex={a} left={l}")
    # Compare to SUN_ARC ellipse at same W
    inset, apexY, baseY = 34, 20, 112
    print(f"  ellipse ends ({inset},{baseY}) ({W-inset},{baseY}) apex ({W/2},{apexY})")
