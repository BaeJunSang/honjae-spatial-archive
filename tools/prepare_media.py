"""Convert local exhibition originals into web assets under assets/.

Run from the repository root:
  uv run --with pillow --with pymupdf --with numpy python tools/prepare_media.py \
      --bible "C:/Users/tkstk/Documents/혼재_전시바이블" \
      --photos "<folder that holds the extracted '03_혼재 부스' zip>" \
      --trailers "<folder with the three 혼재_*_트레일러*.mp4>"

Originals are never copied into the repo; only resized outputs are written.
"""
import argparse, subprocess, sys
from pathlib import Path

import numpy as np
import pymupdf
from PIL import Image

OUT = Path("assets")
TEX_MAX = 2048
PHOTO_MAX = 1600

# print PDFs -> textures: (pdf relative to bible/06_인쇄물_브랜딩, page index, output name)
PDF_TEX = [
    ("책상배너/4_오리진_1800x550.pdf", 0, "desk_origin"),
    ("책상배너/2_중앙좌_1200x550.pdf", 0, "desk_center_l"),
    ("책상배너/3_중앙우_1200x550.pdf", 0, "desk_center_r"),
    ("책상배너/1_세버런스_1800x550.pdf", 0, "desk_severance"),
    ("레드프린팅_X배너_offlimits.pdf", 0, "xbanner_1"),
    ("레드프린팅_X배너_offlimits.pdf", 1, "xbanner_2"),
    *[("레드프린팅_포스터(A3)_offlimits.pdf", i, f"poster_{i + 1}") for i in range(4)],
    *[("레드프린팅_포토카드_offlimits.pdf", i, f"card_{i + 1}") for i in range(7)],
]
IMG_TEX = [  # (path relative to bible, output name)
    ("06_인쇄물_브랜딩/혼재_로고.png", "logo_honjae"),
    ("08_바이블/assets/logo_offlimits_w.png", "logo_offlimits"),
]

# Hanging banners from DSC_5602 (banners photographed straight on, rotated 90 deg).
# Corner order: top-left, top-right, bottom-right, bottom-left as seen from the front of the booth.
# Banner top lies at small X in the photo; the photo's Y axis runs across the banner.
BANNER_SRC = "포스터·스탠디/DSC_5602.JPG"
BANNERS = {
    # right banner (blue / pink / red-haired characters): viewer-left edge = inner edge
    "banner_r": {"hang": [(735, 1965), (735, 855), (3450, 855), (3450, 1965)],
                  "floor": [(3450, 1965), (3450, 855), (5430, -40), (5430, 1965)]},
    # left banner (red hakama character): viewer-left edge = outer edge
    "banner_l": {"hang": [(735, 3090), (735, 2045), (3450, 2045), (3450, 3090)],
                  "floor": [(3450, 3090), (3450, 2045), (5420, 2100), (5420, 3990)]},
}  # corners inset ~20 px from the measured edges so no wall or floor shows at the sides
BANNER_W, BANNER_HANG, BANNER_FLOOR = 1.2, 2.87, 3.13  # metres, hang + floor = 6.0
BANNER_PX_PER_M = 400

# photos: (path relative to --photos or bible assets, output name)
PHOTOS = [
    ("공간 전경/DSC_5643.JPG", "space_front"),
    ("공간 전경/DSC_5639.JPG", "space_entrance_left"),
    ("공간 전경/DSC_5640.JPG", "curtain_left"),
    ("게임 화면/DSC_6219.JPG", "pc_play"),
    ("포스터·스탠디/DSC_5602.JPG", "banner_flat"),
    ("포스터·스탠디/DSC_5601.JPG", "xbanner"),
    ("게임 화면/DSC_5658.JPG", "tv32"),
    ("bible:08_바이블/assets/p_banner.jpg", "banner_front"),
    ("bible:08_바이블/assets/p_obs_tv.jpg", "tv44"),
    ("bible:08_바이블/assets/p_goods.jpg", "goods"),
    ("bible:08_바이블/assets/p_tv.jpg", "goods_posters"),
    ("bible:08_바이블/assets/p_goods_tv.jpg", "goods_tv"),
]

PLAY = "04_게임흐름_콘텐츠/플레이영상_90초"
TRAILERS = {"dmitri": "혼재_드미트리_트레일러_ver_1.1.mp4",
            "suzune": "혼재_스즈네_트레일러_ver_1.1.mp4",
            "ren": "혼재_렌_트레일러.mp4"}
LOOP_ARGS = ["-an", "-c:v", "libx264", "-crf", "30", "-preset", "slow", "-pix_fmt", "yuv420p", "-movflags", "+faststart"]
FULL_ARGS = ["-c:v", "libx264", "-crf", "28", "-preset", "slow", "-pix_fmt", "yuv420p",
             "-c:a", "aac", "-b:a", "96k", "-movflags", "+faststart"]


def ff(*args):
    subprocess.run(["ffmpeg", "-v", "error", "-y", *map(str, args)], check=True)


def save(im: Image.Image, path: Path, limit: int, quality=84):
    im = im.convert("RGB")
    im.thumbnail((limit, limit), Image.LANCZOS)
    path.parent.mkdir(parents=True, exist_ok=True)
    im.save(path, quality=quality, optimize=True)  # Pillow writes no EXIF unless asked


def perspective_coeffs(dst, src):
    """Coefficients for Image.transform(PERSPECTIVE): maps output (dst) points to input (src)."""
    a, b = [], []
    for (x, y), (u, v) in zip(dst, src):
        a += [[x, y, 1, 0, 0, 0, -u * x, -u * y], [0, 0, 0, x, y, 1, -v * x, -v * y]]
        b += [u, v]
    return np.linalg.solve(np.array(a, float), np.array(b, float)).tolist()


def rectify(im, quad, w, h):
    return im.transform((w, h), Image.PERSPECTIVE,
                        perspective_coeffs([(0, 0), (w, 0), (w, h), (0, h)], quad), Image.BICUBIC)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--bible", type=Path, required=True)
    ap.add_argument("--photos", type=Path, required=True)
    ap.add_argument("--trailers", type=Path, required=True)
    ap.add_argument("--skip-video", action="store_true")
    a = ap.parse_args()
    tex, pho, vid = OUT / "tex", OUT / "photo", OUT / "video"

    for rel, page, name in PDF_TEX:
        doc = pymupdf.open(a.bible / "06_인쇄물_브랜딩" / rel)
        r = doc[page].rect
        zoom = min(TEX_MAX / max(r.width, r.height) * 1.5, 8)
        pix = doc[page].get_pixmap(matrix=pymupdf.Matrix(zoom, zoom))
        save(Image.frombytes("RGB", (pix.width, pix.height), pix.samples), tex / f"{name}.jpg", TEX_MAX)
    for rel, name in IMG_TEX:
        im = Image.open(a.bible / rel)
        im.thumbnail((TEX_MAX, TEX_MAX), Image.LANCZOS)
        im.save(tex / f"{name}.png", optimize=True)

    src = Image.open(a.photos / BANNER_SRC)
    w = int(BANNER_W * BANNER_PX_PER_M)
    for name, q in BANNERS.items():
        hang = rectify(src, q["hang"], w, int(BANNER_HANG * BANNER_PX_PER_M))
        floor = rectify(src, q["floor"], w, int(BANNER_FLOOR * BANNER_PX_PER_M))
        full = Image.new("RGB", (w, hang.height + floor.height))
        full.paste(hang, (0, 0))
        full.paste(floor, (0, hang.height))
        save(full, tex / f"{name}.jpg", TEX_MAX * 2, quality=86)  # 480 x 2400

    for rel, name in PHOTOS:
        p = a.bible / rel[6:] if rel.startswith("bible:") else a.photos / rel
        save(Image.open(p), pho / f"{name}.jpg", PHOTO_MAX, quality=82)

    if a.skip_video:
        return
    vid.mkdir(parents=True, exist_ok=True)
    play = a.bible / PLAY
    for key, f in [("astra", "Astra"), ("nexus", "Nexus"), ("sueur", "Sueur")]:
        ff("-ss", 30, "-t", 15, "-i", play / f"{f}_1P_90s_720p.mp4", "-vf", "scale=-2:360", *LOOP_ARGS, vid / f"loop_{key}.mp4")
        ff("-i", play / f"{f}_1P_90s_720p.mp4", "-vf", "scale=-2:540", *FULL_ARGS, vid / f"full_{key}.mp4")
    ff("-ss", 20, "-t", 15, "-i", play / "Nexus_3P_90s_720p.mp4", "-vf", "scale=-2:360", *LOOP_ARGS, vid / "loop_obs.mp4")
    ff("-i", play / "Nexus_3P_90s_720p.mp4", "-vf", "scale=-2:540", *FULL_ARGS, vid / "full_obs.mp4")
    for key, f in TRAILERS.items():
        ff("-i", a.trailers / f, "-vf", "scale=-2:540", *FULL_ARGS, vid / f"full_{key}.mp4")
    # 32-inch TV loop: 5 s from each trailer
    parts = []
    for i, f in enumerate(TRAILERS.values()):
        part = vid / f"_part{i}.mp4"
        ff("-ss", 18, "-t", 5, "-i", a.trailers / f, "-vf", "scale=-2:360,fps=30", *LOOP_ARGS, part)
        parts.append(part)
    lst = vid / "_list.txt"
    lst.write_text("".join(f"file '{p.name}'\n" for p in parts), encoding="utf-8")
    ff("-f", "concat", "-safe", 0, "-i", lst, "-c", "copy", vid / "loop_trailer.mp4")
    for p in [*parts, lst]:
        p.unlink()

    big = [p for p in vid.glob("*.mp4") if p.stat().st_size > 50e6]
    total = sum(p.stat().st_size for p in vid.glob("*.mp4")) / 1e6
    print(f"video total {total:.1f} MB, files over 50MB: {[p.name for p in big]}")
    if big:
        sys.exit(1)


if __name__ == "__main__":
    main()
