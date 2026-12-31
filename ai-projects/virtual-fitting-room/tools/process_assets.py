"""Process generated source images into web-ready app assets.

Usage:  python tools/process_assets.py

Source images live in design/source/; outputs go to
public/assets/**. Garment flat-lays get their studio background removed so they
can be dragged and layered onto a model as transparent cut-outs:

  * light  -> garment shot on a clean warm-white sweep, removed by border flood fill
  * chroma -> garment shot on a flat chroma-blue backdrop, removed by colour key
"""
from __future__ import annotations

import os

from PIL import Image, ImageChops, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "design", "source")
OUT_GARMENTS = os.path.join(ROOT, "public", "assets", "garments")
OUT_MODELS = os.path.join(ROOT, "public", "assets", "models")
OUT_PERSONS = os.path.join(ROOT, "public", "assets", "persons")
DEBUG = os.path.join(ROOT, "tools", "_debug")

GARMENTS = [
    # slug, source (relative to SRC), mode, tolerance
    ("trench", "风衣.png", "light", 26),
    ("dress", "chroma/吊带裙-蓝底.png", "chroma", 0),
    ("cardigan", "chroma/针织开衫-蓝底.png", "chroma", 0),
    ("shirt", "chroma/白衬衫-蓝底.png", "chroma", 0),
]

CARD_BG = (243, 238, 229)


def border_bg_color(img: Image.Image, band: int = 12) -> tuple[int, int, int]:
    w, h = img.size
    px = img.load()
    samples = []
    for x in range(0, w, max(1, w // 60)):
        for y in list(range(0, band, 3)) + list(range(h - band, h, 3)):
            samples.append(px[x, y])
    for y in range(0, h, max(1, h // 60)):
        for x in list(range(0, band, 3)) + list(range(w - band, w, 3)):
            samples.append(px[x, y])
    samples.sort(key=lambda c: c[0] + c[1] + c[2])
    return samples[len(samples) // 2]


def flood_from_border(mask: Image.Image) -> Image.Image:
    """mask: L image, 0 = removable, 255 = keep. Flood-fills removable pixels
    connected to the border with 128 (pure Python, so run on a modest size)."""
    w, h = mask.size
    px = mask.load()
    for x in range(w):
        for y in (0, h - 1):
            if px[x, y] == 0:
                ImageDraw.floodfill(mask, (x, y), 128)
    for y in range(h):
        for x in (0, w - 1):
            if px[x, y] == 0:
                ImageDraw.floodfill(mask, (x, y), 128)
    return mask


def finish(rgba: Image.Image, alpha: Image.Image, slug: str) -> dict:
    bbox = alpha.point(lambda v: 255 if v > 24 else 0).getbbox()
    if not bbox:
        raise RuntimeError(f"no foreground found for {slug}")
    pad = 8
    bbox = (max(0, bbox[0] - pad), max(0, bbox[1] - pad), min(rgba.width, bbox[2] + pad), min(rgba.height, bbox[3] + pad))
    cut = rgba.crop(bbox)

    target = 900
    if max(cut.size) > target:
        s = target / max(cut.size)
        cut = cut.resize((round(cut.width * s), round(cut.height * s)), Image.LANCZOS)

    os.makedirs(OUT_GARMENTS, exist_ok=True)
    out_path = os.path.join(OUT_GARMENTS, f"{slug}-cutout.webp")
    cut.save(out_path, "WEBP", quality=90, method=6)
    make_card(cut, os.path.join(OUT_GARMENTS, f"{slug}-card.webp"))
    return {"slug": slug, "size": cut.size, "aspect": round(cut.width / cut.height, 4)}


def make_card(cut: Image.Image, path: str, size: int = 640):
    """Consistent product card: cut-out centred on warm paper with a soft shadow."""
    canvas = Image.new("RGBA", (size, size), CARD_BG + (255,))
    scale = min((size * 0.78) / cut.width, (size * 0.78) / cut.height)
    item = cut.resize((round(cut.width * scale), round(cut.height * scale)), Image.LANCZOS)
    x = (size - item.width) // 2
    y = (size - item.height) // 2
    # soft contact shadow from the alpha channel
    shadow = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    a = item.split()[3].point(lambda v: int(v * 0.22))
    shadow.paste(Image.new("RGBA", item.size, (40, 30, 20, 255)), (x + 6, y + 14), a)
    shadow = shadow.filter(ImageFilter.GaussianBlur(14))
    canvas = Image.alpha_composite(canvas, shadow)
    canvas.alpha_composite(item, (x, y))
    canvas.convert("RGB").save(path, "WEBP", quality=84, method=6)


def cut_light(src_path: str, slug: str, tol: int, work: int = 1100) -> dict:
    src = Image.open(src_path).convert("RGB")
    s = work / max(src.size)
    img = src.resize((round(src.width * s), round(src.height * s)), Image.LANCZOS)
    bg = border_bg_color(img)
    diff = ImageChops.difference(img, Image.new("RGB", img.size, bg))
    r, g, b = diff.split()
    m = ImageChops.lighter(ImageChops.lighter(r, g), b)
    cand = m.point(lambda v: 255 if v > tol else 0)
    cand = cand.filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.MinFilter(3))
    flood_from_border(cand)
    alpha = cand.point(lambda v: 0 if v == 128 else 255)
    alpha = alpha.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(0.8))
    rgba = img.convert("RGBA")
    rgba.putalpha(alpha)
    return finish(rgba, alpha, slug)


def cut_chroma(src_path: str, slug: str, work: int = 1000) -> dict:
    src = Image.open(src_path).convert("RGB")
    s = work / max(src.size)
    img = src.resize((round(src.width * s), round(src.height * s)), Image.LANCZOS)
    bg = border_bg_color(img, band=10)

    # blue excess: how much bluer than the backdrop-neutral pixels are
    r, g, b = img.split()
    diff = ImageChops.difference(img, Image.new("RGB", img.size, bg))
    dr, dg, db = diff.split()
    dist = ImageChops.lighter(ImageChops.lighter(dr, dg), db)

    # hard mask of pixels clearly not backdrop, then close 1px gaps, then flood
    hard = dist.point(lambda v: 255 if v > 46 else 0)
    hard = hard.filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.MinFilter(3))
    flooded = flood_from_border(hard.copy())
    bg_region = flooded.point(lambda v: 255 if v == 128 else 0)
    # grow the background region 1px into the soft edge, then feather the alpha
    bg_region = bg_region.filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(1.1))
    alpha = bg_region.point(lambda v: 255 - v)
    # keep the interior fully opaque (flood fill only touched the border-connected area)
    alpha = ImageChops.lighter(alpha, flooded.point(lambda v: 255 if v == 255 else 0))

    # despill: neutralise any chroma-blue fringe left on straps / edges
    ap = alpha
    rgb = img.load()
    w, h = img.size
    for y in range(h):
        for x in range(w):
            pr, pg, pb = rgb[x, y]
            limit = max(pr, pg) + 10
            if pb > limit and pb > pg + 14:
                rgb[x, y] = (pr, pg, limit)
    rgba = img.convert("RGBA")
    rgba.putalpha(ap)
    return finish(rgba, ap, slug)


def foreground_box(img: Image.Image, tol: int = 24, min_cover: float = 0.05) -> dict:
    w, h = img.size
    sw = 200
    small = img.resize((sw, round(sw * h / w)), Image.LANCZOS)
    bg = border_bg_color(small, band=3)
    diff = ImageChops.difference(small, Image.new("RGB", small.size, bg))
    r, g, b = diff.split()
    m = ImageChops.lighter(ImageChops.lighter(r, g), b).point(lambda v: 255 if v > tol else 0)
    px = m.load()
    _, sh = small.size
    rows = [sum(1 for x in range(sw) if px[x, y]) / sw for y in range(sh)]
    cols = [sum(1 for y in range(sh) if px[x, y]) / sh for x in range(sw)]
    ys = [i for i, c in enumerate(rows) if c > min_cover]
    xs = [i for i, c in enumerate(cols) if c > min_cover]
    return {
        "box": [round(xs[0] / sw, 4), round(ys[0] / sh, 4), round((xs[-1] + 1) / sw, 4), round((ys[-1] + 1) / sh, 4)],
        "rows": [round(c, 2) for c in rows[::8]],
        "cols": [round(c, 2) for c in cols[::10]],
    }


def export_model():
    src = Image.open(os.path.join(SRC, "模特底图.png")).convert("RGB")
    s = 1000 / src.width
    big = src.resize((1000, round(src.height * s)), Image.LANCZOS)
    os.makedirs(OUT_MODELS, exist_ok=True)
    big.save(os.path.join(OUT_MODELS, "model-default.webp"), "WEBP", quality=86, method=6)
    big.save(os.path.join(OUT_MODELS, "model-default.jpg"), "JPEG", quality=86)
    thumb = src.resize((220, round(src.height * 220 / src.width)), Image.LANCZOS)
    thumb.save(os.path.join(OUT_MODELS, "model-default-thumb.webp"), "WEBP", quality=82)
    return {"size": big.size, "aspect": round(big.width / big.height, 4), **foreground_box(src)}


def export_person():
    src = Image.open(os.path.join(SRC, "示例真人照.png")).convert("RGB")
    w = 900
    img = src.resize((w, round(src.height * w / src.width)), Image.LANCZOS)
    os.makedirs(OUT_PERSONS, exist_ok=True)
    img.save(os.path.join(OUT_PERSONS, "sample-person.webp"), "WEBP", quality=86, method=6)
    return {"size": img.size, "aspect": round(img.width / img.height, 4), **foreground_box(src)}


def debug_preview(slugs: list[str]):
    os.makedirs(DEBUG, exist_ok=True)
    tile = 360
    sheet = Image.new("RGB", (tile * len(slugs), tile), (70, 90, 110))
    for i, slug in enumerate(slugs):
        cut = Image.open(os.path.join(OUT_GARMENTS, f"{slug}-cutout.webp")).convert("RGBA")
        cut.thumbnail((tile - 20, tile - 20), Image.LANCZOS)
        sheet.paste(cut, (i * tile + (tile - cut.width) // 2, (tile - cut.height) // 2), cut)
    sheet.save(os.path.join(DEBUG, "cutouts.jpg"), quality=85)
    cards = Image.new("RGB", (240 * len(slugs), 240), CARD_BG)
    for i, slug in enumerate(slugs):
        c = Image.open(os.path.join(OUT_GARMENTS, f"{slug}-card.webp")).convert("RGB").resize((240, 240), Image.LANCZOS)
        cards.paste(c, (i * 240, 0))
    cards.save(os.path.join(DEBUG, "cards.jpg"), quality=85)


if __name__ == "__main__":
    for slug, rel, mode, tol in GARMENTS:
        p = os.path.join(SRC, rel)
        res = cut_light(p, slug, tol) if mode == "light" else cut_chroma(p, slug)
        print(slug, res)
    print("model", export_model())
    print("person", export_person())
    debug_preview([g[0] for g in GARMENTS])
