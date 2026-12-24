#!/usr/bin/env python3
"""T-153 · Ghép ảnh nghiệm thu phòng mẫu từ ảnh e2e chụp (cần Pillow).

Chạy sau `DCVG_PORT=4187 DCVG_T153_SHOTS=1 npx playwright test tests/e2e/t153-phong-mau.e2e.ts`:
    python3 -B scripts/pixel/anh-nghiem-thu.py
Ra docs/art/ingame/T-153/:
- phong-mau-di.gif: 20 khung 480×270 (test-results/t153-gif/) phóng ×2 nearest, 60 ms một khung, lặp.
- so-sanh.png: trái là C-kham-pha (bản 1x của Codex T-161 C), phải là phòng mẫu (phong-mau-1x.png), cùng phóng ×2.
"""
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'docs' / 'art' / 'ingame' / 'T-153'
FRAMES = sorted((ROOT / 'test-results' / 't153-gif').glob('khung-*.png'))
REF = ROOT / 'docs' / 'art' / 'proposals' / 'T-161-pixel-net' / 'c-kham-pha-1x.png'
ZOOM = 2


def up(img):
    return img.resize((img.width * ZOOM, img.height * ZOOM), Image.Resampling.NEAREST)


def gif():
    assert 12 <= len(FRAMES) <= 20, len(FRAMES)
    frames = [up(Image.open(f).convert('RGB')) for f in FRAMES]
    colours = set()
    for f in frames:
        colours.update(c for _, c in f.getcolors(1 << 16))
    assert len(colours) <= 256, len(colours)
    # Một bảng màu chung đúng các màu đã có (không trộn, không khử răng cưa).
    palette = sorted(colours)
    index = {c: i for i, c in enumerate(palette)}
    flat = [v for c in palette for v in c] + [0] * (768 - 3 * len(palette))
    out = []
    for f in frames:
        p = Image.new('P', f.size)
        p.putpalette(flat)
        p.putdata([index[c] for c in f.getdata()])
        out.append(p)
    path = OUT / 'phong-mau-di.gif'
    out[0].save(path, save_all=True, append_images=out[1:], duration=60, loop=0, optimize=False, disposal=1)
    size = path.stat().st_size
    assert size <= 3 * 1024 * 1024, size
    print(path.relative_to(ROOT), len(out), 'khung', frames[0].size, len(palette), 'màu', size, 'byte')


def compare():
    left = up(Image.open(REF).convert('RGB'))
    right = up(Image.open(OUT / 'phong-mau-1x.png').convert('RGB'))
    gap = 8
    img = Image.new('RGB', (left.width + gap + right.width, max(left.height, right.height)), (13, 7, 25))
    img.paste(left, (0, 0))
    img.paste(right, (left.width + gap, 0))
    path = OUT / 'so-sanh.png'
    img.save(path, optimize=True)
    print(path.relative_to(ROOT), img.size)


if __name__ == '__main__':
    gif()
    compare()
