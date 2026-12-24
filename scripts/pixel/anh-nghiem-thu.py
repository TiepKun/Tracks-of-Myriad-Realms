#!/usr/bin/env python3
"""T-153 · Ghép ảnh nghiệm thu phòng mẫu từ ảnh e2e chụp (cần Pillow).

Chạy sau `DCVG_PORT=4187 DCVG_T153_SHOTS=1 npx playwright test tests/e2e/t153-phong-mau.e2e.ts` và
`DCVG_PORT=4187 npx playwright test tests/e2e/t137-hang-re-gai.e2e.ts` (ca t137 chụp Cửa Rễ 3D vào .playwright-mcp/):
    python3 -B scripts/pixel/anh-nghiem-thu.py
Ra docs/art/ingame/T-153/:
- phong-mau-di.gif: 20 khung 480×270 (test-results/t153-gif/) phóng ×2 nearest, 60 ms một khung, lặp. Khung có vật che
  đang mờ dần sinh màu trộn; quá 256 màu thì dồn về một bảng 256 màu chung (chỉ GIF, ảnh PNG giữ đúng màu).
- so-sanh.png: trái là C-kham-pha (bản 1x của Codex T-161 C), phải là phòng mẫu (phong-mau-1x.png), cùng phóng ×2.
- truoc-sau.png: trái là Cửa Rễ 3D cũ ở cửa bắc (ảnh 1280×720 của e2e t137), phải là phòng mẫu pixel 2D gần cùng chỗ
  đứng (phong-mau-1x.png ×2 = 960×540, đặt giữa ô 1280×720). Không phóng lẻ ảnh nào.
- nam-phong.png (bước 2): năm phòng Hang Rễ Gai cạnh nhau (bản 1x của ảnh nghiệm thu từng phòng, ô thứ sáu là Nhạn bị
  rễ trói ở Lòng Rễ thu từ ảnh ×4 về 1x đúng lưới), lưới 3 × 2 phóng ×2 nearest. Chạy riêng:
      python3 -B scripts/pixel/anh-nghiem-thu.py nam-phong
- game-vao-hang.gif (phần nối game): khung chụp từ game thật 1920×1080 (HUD thật) bởi ca "khung GIF" của
  tests/e2e/t153-game-hang.e2e.ts (DCVG_T153_SHOTS=1, ra test-results/t153-game-gif/): Lối Rễ 3D tới Khe Gai, vào Cửa
  Rễ 2D. Thu ×1/2 nearest (960×540: texel 4 × 4 của phòng 2D thành 2 × 2, vẫn đều), một bảng 256 màu chung (khung 3D
  nhiều màu), khung tên `-khe-gai`, `-vao` giữ lâu hơn. Chạy riêng:
      python3 -B scripts/pixel/anh-nghiem-thu.py game-vao-hang
"""
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'docs' / 'art' / 'ingame' / 'T-153'
FRAMES = sorted((ROOT / 'test-results' / 't153-gif').glob('khung-*.png'))
REF = ROOT / 'docs' / 'art' / 'proposals' / 'T-161-pixel-net' / 'c-kham-pha-1x.png'
OLD_3D = ROOT / '.playwright-mcp' / 'T-137-cua-gai-khoa.png'
BG = (13, 7, 25)
ZOOM = 2


def up(img):
    return img.resize((img.width * ZOOM, img.height * ZOOM), Image.Resampling.NEAREST)


def gif():
    assert 12 <= len(FRAMES) <= 20, len(FRAMES)
    frames = [up(Image.open(f).convert('RGB')) for f in FRAMES]
    colours = set()
    for f in frames:
        colours.update(c for _, c in f.getcolors(1 << 16))
    out = []
    if len(colours) <= 256:
        # Một bảng màu chung đúng các màu đã có (không trộn, không khử răng cưa).
        palette = sorted(colours)
        index = {c: i for i, c in enumerate(palette)}
        flat = [v for c in palette for v in c] + [0] * (768 - 3 * len(palette))
        for f in frames:
            p = Image.new('P', f.size)
            p.putpalette(flat)
            p.putdata([index[c] for c in f.getdata()])
            out.append(p)
    else:
        # Vật che mờ dần trộn màu: dồn mọi khung về một bảng 256 màu chung, không chấm nhiễu.
        sheet = Image.new('RGB', (frames[0].width, frames[0].height * len(frames)))
        for i, f in enumerate(frames):
            sheet.paste(f, (0, i * f.height))
        pal = sheet.quantize(colors=256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
        out = [f.quantize(palette=pal, dither=Image.Dither.NONE) for f in frames]
    path = OUT / 'phong-mau-di.gif'
    out[0].save(path, save_all=True, append_images=out[1:], duration=60, loop=0, optimize=False, disposal=1)
    size = path.stat().st_size
    assert size <= 3 * 1024 * 1024, size
    print(path.relative_to(ROOT), len(out), 'khung', frames[0].size, len(colours), 'màu gốc', size, 'byte')


def compare():
    left = up(Image.open(REF).convert('RGB'))
    right = up(Image.open(OUT / 'phong-mau-1x.png').convert('RGB'))
    gap = 8
    img = Image.new('RGB', (left.width + gap + right.width, max(left.height, right.height)), BG)
    img.paste(left, (0, 0))
    img.paste(right, (left.width + gap, 0))
    path = OUT / 'so-sanh.png'
    img.save(path, optimize=True)
    print(path.relative_to(ROOT), img.size)


def before_after():
    if not OLD_3D.exists():
        print('bỏ qua truoc-sau.png: chưa có', OLD_3D.relative_to(ROOT), '(chạy e2e t137 trước)')
        return
    left = Image.open(OLD_3D).convert('RGB')
    right = up(Image.open(OUT / 'phong-mau-1x.png').convert('RGB'))
    gap = 8
    img = Image.new('RGB', (left.width * 2 + gap, left.height), BG)
    img.paste(left, (0, 0))
    img.paste(right, (left.width + gap + (left.width - right.width) // 2, (left.height - right.height) // 2))
    path = OUT / 'truoc-sau.png'
    img.save(path, optimize=True)
    print(path.relative_to(ROOT), img.size)


def five_rooms():
    cells = [Image.open(OUT / f).convert('RGB') for f in
             ('phong-mau-1x.png', 'loi-gai-1x.png', 'hanh-lang-gai-1x.png', 'them-re-1x.png', 'long-re-1x.png')]
    big = Image.open(OUT / 'long-re-nhan.png').convert('RGB')
    small = big.resize((big.width // 4, big.height // 4), Image.Resampling.NEAREST)
    assert small.resize(big.size, Image.Resampling.NEAREST).tobytes() == big.tobytes(), 'ảnh ×4 không đúng lưới'
    cells.append(small)
    gap = 4
    w, h = cells[0].size
    img = Image.new('RGB', (3 * w + 2 * gap, 2 * h + gap), BG)
    for i, c in enumerate(cells):
        img.paste(c, ((i % 3) * (w + gap), (i // 3) * (h + gap)))
    img = up(img)
    path = OUT / 'nam-phong.png'
    img.save(path, optimize=True)
    print(path.relative_to(ROOT), img.size)


GAME_FRAMES = ROOT / 'test-results' / 't153-game-gif'
GAME_MS = 220
HOLD_MS = {'khe-gai': 700, 'vao': 800, 'cuoi': 1400}


def game_gif():
    files = sorted(GAME_FRAMES.glob('khung-*.png'))
    assert 12 <= len(files) <= 20, len(files)
    frames = []
    for f in files:
        big = Image.open(f).convert('RGB')
        frames.append(big.resize((big.width // 2, big.height // 2), Image.Resampling.NEAREST))
    sheet = Image.new('RGB', (frames[0].width, frames[0].height * len(frames)))
    for i, f in enumerate(frames):
        sheet.paste(f, (0, i * f.height))
    pal = sheet.quantize(colors=256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    out = [f.quantize(palette=pal, dither=Image.Dither.NONE) for f in frames]
    ms = [HOLD_MS.get(f.stem.split('-', 2)[2] if f.stem.count('-') >= 2 else '', GAME_MS) for f in files]
    path = OUT / 'game-vao-hang.gif'
    out[0].save(path, save_all=True, append_images=out[1:], duration=ms, loop=0, optimize=False, disposal=1)
    size = path.stat().st_size
    assert size <= 3 * 1024 * 1024, size
    print(path.relative_to(ROOT), len(out), 'khung', frames[0].size, ms, size, 'byte')


if __name__ == '__main__':
    import sys
    jobs = {'gif': gif, 'so-sanh': compare, 'truoc-sau': before_after, 'nam-phong': five_rooms, 'game-vao-hang': game_gif}
    for name in sys.argv[1:] or ['gif', 'so-sanh', 'truoc-sau']:
        jobs[name]()
