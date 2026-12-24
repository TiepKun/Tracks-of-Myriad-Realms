#!/usr/bin/env python3
"""T-153 bước 1 · Xuất atlas pixel cho phòng mẫu Cửa Rễ (Hang Rễ Gai, phòng 1) từ nét Codex T-161.

Chạy từ bất kỳ đâu, bằng Python 3 có Pillow (nét Codex dựng bằng Pillow 11.3):
    python3 -B scripts/pixel/xuat-phong-mau.py            # ghi src/assets/pixel/cua-re/
    python3 -B scripts/pixel/xuat-phong-mau.py --xem out  # thêm ảnh xem nhanh out-1x.png, out-4x.png (không ghi vào repo)

Nguồn hình (không dùng asset ngoài, không đọc ảnh nào):
- Nhà Chinh Phục `walker()` và Cú La Bàn `owl_walk()`: hàm vẽ của Codex trong
  docs/art/proposals/T-161-pixel-net/c-build.py (phương án C, lưới 480×270), dùng nguyên.
- Hang: hàm vẽ của Codex trong docs/art/proposals/T-161-pixel-net/b-build.py (phương án B, lưới 320×180):
  tinh thể `crystals`, rễ gai `thorn`, cổng `gate`, đá `boulder`, mặt gờ `floor_face`, khung chữ `frame`/`write`.
  Hình B giữ nguyên lưới texel (một texel B = một texel của khung 480×270), không phóng lẻ.
- `wall`, `rock_floor`, `reflected` chép từ b-build.py, chỉ thêm tham số cỡ (bản gốc cố định 320×180).
- Phần GHÉP TẠM (chờ Codex vẽ lại khi có credit) đánh dấu `# GHÉP TẠM` bên dưới và liệt kê trong
  docs/art/ingame/T-153/README.md: bố cục sàn phòng 3/4, vách rễ hai bên, khối vách rễ trong phòng, gốc rễ,
  gai chặn cửa, Khe Gai, khung nảy của pet và khung nhún của người (chỉ dời nguyên hình 1–4 texel), viền sáng của pet.

Hệ tọa độ (khớp ROOM_PROJ trong src/render/pixel/project.ts, test tests/render/pixel/room-atlas.test.ts kiểm):
  texel_x = LEFT + x_m * PPM_X,  texel_y = TOP + z_m * PPM_Z - cao_m * PPM_Y
"""
import importlib.util
import json
import math
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'docs' / 'art' / 'proposals' / 'T-161-pixel-net'
OUT = ROOT / 'src' / 'assets' / 'pixel' / 'cua-re'


def load(name, file):
    spec = importlib.util.spec_from_file_location(name, SRC / file)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


c = load('t161_c', 'c-build.py')  # chỉ định nghĩa hàm; phần dựng ảnh của Codex nằm sau `if __name__ == '__main__'`
b = load('t161_b', 'b-build.py')
Art, rng = b.Art, b.rng
N0, N1, N2, N3, N4, N5, N6, N7, N8 = b.N0, b.N1, b.N2, b.N3, b.N4, b.N5, b.N6, b.N7, b.N8
Q0, Q1, Q2, Q3, Q4, Q5 = b.Q0, b.Q1, b.Q2, b.Q3, b.Q4, b.Q5

# Phép chiếu 3/4 (sàn co theo z, vật dựng đứng giữ nguyên). Phòng Cửa Rễ 20 × 28 m.
PPM_X, PPM_Z, PPM_Y = 32, 24, 32
ROOM_W, ROOM_D = 20, 28
LEFT, TOP, RIGHT, BOTTOM = 64, 112, 64, 48
W = LEFT + ROOM_W * PPM_X + RIGHT          # 768
H = TOP + ROOM_D * PPM_Z + BOTTOM          # 832


def tx(x):
    return LEFT + round(x * PPM_X)


def ty(z, y=0.0):
    return TOP + round(z * PPM_Z) - round(y * PPM_Y)


# ------------------------------------------------------------------------
# Chép từ b-build.py, chỉ thêm tham số cỡ.
def wall(a, w, oy):
    """b.wall(): vách đá tách lớp, nhiều khe nhỏ lùi vào tối. Thêm bề rộng `w`, dời chân vách `oy`."""
    for row in [0, 1]:
        x = -12
        while x < w:
            ww = rng.randrange(11, 27)
            y = (rng.randrange(20, 51) if row else rng.randrange(48, 76)) + oy
            dx = rng.randrange(-7, 7)
            col = N2 if row else N1
            a.poly(col, x, -2, x+ww-3, -2, x+ww+dx, y-14, x+ww-5+dx, y, x+ww//3+dx, y-4, x+dx, y-15)
            a.poly(N3 if row else N2, x+1, -1, x+ww//3, -1, x+dx+4, y-13, x+dx, y-17)
            a.poly(N1 if row else N0, x+ww-6, 1, x+ww-2, 1, x+ww+dx, y-14, x+ww-6+dx, y-23, x+ww-9, y-24)
            a.line(N3, x+5, 3, x+dx+3, y-21, x+dx+6, y-12)
            x += ww
    for x in range(-4, w+19, 14):
        h = rng.randint(11, 40) + oy // 2
        dx = rng.randrange(-5, 7)
        a.poly(N1, x, 0, x+11, 0, x+3+dx, h)
        a.line(N3, x+9, 0, x+4+dx, h-6)
    for _ in range(45 * w // 320):
        x, y = rng.randint(0, w-1), rng.randint(12, 64+oy)
        a.line(N2, x, y, x+1, y+3)
    for k in range(0, w, 320):
        for offset in [-12, 45, 88, 122, 245, 310]:
            d = -1 if offset % 2 else 1
            o = offset + k
            b.thorn(a, [(o, -4, 6), (o+6*d, 16+oy//3, 5), (o+19*d, 33+oy//2, 4),
                        (o+12*d, 46+oy//2, 3), (o+16*d, 69+oy//2, 1)], [(.3, 1, 7), (.57, -1, 6)], True)
        for x, y in [(10, 44), (36, 40), (70, 47), (123, 35), (153, 48), (238, 34), (284, 52), (316, 36)]:
            y += oy
            for i in [-1, 0, 1]:
                u = x + k + i*4
                v = y + abs(i)*5
                a.poly(Q0, u-2, y+18, u, v, u+2, y+18)
                a.line(Q1, u, v, u, y+13)
                a.line(Q2, u, v, u, v+3)


def rock_floor(a, back, edge, deep=False, size=None):
    """b.rock_floor(): gạch hình thoi 30 × 16, vết nứt và viền bắt sáng. Thêm `size` (bản gốc cố định 320×180)."""
    size = size or a.im.size
    surf0 = N3 if deep else N4
    floor = Art(size, bg=surf0)
    for row in range(-1, size[1]//8 + 2):
        for col in range(-1, size[0]//30 + 2):
            x, y = col*30 + (row % 2)*15, row*8 + 1
            surf = N3 if deep else N4
            lip = N4 if deep else N5
            seam = N2 if deep else N3
            if rng.random() < .16:
                surf = seam
            floor.poly(surf, x-15, y, x, y-8, x+15, y, x, y+8, edge=seam)
            floor.line(lip, x-12, y, x-2, y-6)
            if rng.random() < .55:
                floor.line(lip, x, y-7, x+5, y-4)
            for _ in range(rng.randrange(1, 4)):
                u = x + rng.randint(-8, 7)
                v = y + rng.randint(-2, 2)
                floor.line(rng.choice([lip, seam]), u, v, u+rng.randint(1, 4), v)
            if rng.random() < .14:
                floor.line(seam, x+12, y+1, x+6, y+1, x+5, y-1, x+1, y-2, x-2, y-1)
    from PIL import ImageDraw
    mask = Image.new('L', size)
    ImageDraw.Draw(mask).polygon([*back, *reversed(edge)], fill=255)
    a.im.paste(floor.im, (0, 0), mask)
    a.line(N2, *back)
    a.line(N5 if deep else N6, *edge)
    a.line(N3, *[(x, y+1) for x, y in edge])
    for (x, y), (u, v) in zip(edge, edge[1:]):
        a.line(N6 if deep else N7, x, y, round((x+u)*.5), round((y+v)*.5))


def reflected(a, x, y, r, fire=False):
    """b.reflected(): đổi màu có chọn lọc theo bậc sáng. Thêm giới hạn theo cỡ ảnh (bản gốc cố định 320×180)."""
    to_rgb = lambda s: tuple(bytes.fromhex(s[1:])) + (255,)
    if fire is None:
        bands = [(N1, N2, N3, N4, N5), (N2, N3, N4, N5, N5), (N2, N3, N4, N5, N6)]
    elif fire:
        bands = [(N2, N3, N4, N5, N6), (N3, b.D, b.R, N5, N6), (b.D, b.R, b.M, b.C, b.T)]
    else:
        bands = [(N2, N3, N4, N5, N6), (N2, N3, Q0, N6, N7), (N2, Q0, Q1, Q2, Q3)]
    src = [to_rgb(col) for col in (N1, N2, N3, N4, N5)]
    ramps = [dict(zip(src, [to_rgb(t) for t in band])) for band in bands]
    px = a.im.load()
    w, h = a.im.size
    for v in range(max(0, y-r//2), min(h, y+r//2+1)):
        drift = rng.randint(-2, 2)
        for u in range(max(0, x-r), min(w, x+r+1)):
            f = ((u-x+drift)**2 + (v-y)**2*4) / (r*r)
            if f < 1:
                shade = ramps[2 if f < .22 else 1 if f < .59 else 0]
                px[u, v] = shade.get(px[u, v], px[u, v])


# ------------------------------------------------------------------------
# Khối dùng chung.
def cracks(a, pts):
    """Vết gãy lan theo mặt đá (nguyên mẫu trong b.grotto)."""
    for x, y, d in pts:
        a.line(N3, x, y, x+6*d, y-1, x+8*d, y-4, x+13*d, y-3, x+17*d, y-5)
        a.line(N2, x, y, x+5*d, y-1, x+7*d, y-4)
        a.line(N5, x+3*d, y, x+6*d, y, x+8*d, y-3)
        a.line(N3, x+6*d, y-1, x+10*d, y+1, x+10*d, y+2)
        a.line(N5, x+13*d, y-2, x+17*d, y-4)


def pebbles(a, pts):
    """Sỏi lấm tấm (nguyên mẫu trong b.grotto)."""
    for x, y in pts:
        a.line(N3, x-4, y+1, x+1, y+1)
        a.line(N6, x-2, y-1, x, y-1)
        a.line(N2, x-2, y, x+1, y)
        a.dot(x+4, y+3, N5)


def outline_rim(img, colour, inner):
    """GHÉP TẠM (T-093 B: viền sáng để pet không chìm nền tối): thêm một vòng `colour` quanh viền mực `inner`."""
    src = img.load()
    out = Image.new('RGBA', (img.width+2, img.height+2))
    out.paste(img, (1, 1))
    dst = out.load()
    ink = tuple(bytes.fromhex(inner[1:])) + (255,)
    rim = tuple(bytes.fromhex(colour[1:])) + (255,)
    for y in range(img.height):
        for x in range(img.width):
            if src[x, y] != ink:
                continue
            for u, v in ((x-1, y), (x+1, y), (x, y-1), (x, y+1)):
                inside = 0 <= u < img.width and 0 <= v < img.height
                if not inside or src[u, v][3] == 0:
                    if dst[u+1, v+1][3] == 0:
                        dst[u+1, v+1] = rim
    return out


def sheet_of(frames, ax, ay, cols=None):
    """Ghép các khung cùng cỡ thành một tấm (theo `Sheet` của src/render/pixel/pixel.ts)."""
    fw, fh = frames[0].size
    assert all(f.size == (fw, fh) for f in frames)
    cols = cols or len(frames)
    rows = math.ceil(len(frames) / cols)
    img = Image.new('RGBA', (fw*cols, fh*rows))
    for i, f in enumerate(frames):
        img.paste(f, ((i % cols)*fw, (i // cols)*fh))
    return img, {'w': fw, 'h': fh, 'ax': ax, 'ay': ay, 'cols': cols}


def single(img, ax, ay):
    return {'w': img.width, 'h': img.height, 'ax': ax, 'ay': ay, 'cols': 1, 'clips': {}}


# ------------------------------------------------------------------------
# Nhân vật (Codex C, nguyên nét).
def hero_sheet():
    man = c.sprite(c.walker, c.INK, (44, 57))   # 43 × 56, bước sang phải màn hình
    assert man.size == (43, 56), man.size
    lift = 1                                     # GHÉP TẠM: khung nhún = nguyên hình dời lên 1 texel
    fw, fh = man.width, man.height + lift
    frames = []
    for img in (man, man.transpose(Image.Transpose.FLIP_LEFT_RIGHT)):
        for up in (0, lift):
            f = Image.new('RGBA', (fw, fh))
            f.paste(img, (0, lift - up))
            frames.append(f)
    sheet, s = sheet_of(frames, fw // 2, fh - 2)  # chân giữa khung, khớp cả khung lật
    # Nhịp T-150 C: đi 480 ms, chạy 360 ms một chu kỳ (hai bước). Chỉ có một nét bước của Codex nên chu kỳ = nhún.
    s['clips'] = {
        'dung-phai': {'frames': [0], 'ms': 1000, 'loop': True},
        'di-phai': {'frames': [0, 1, 0, 1], 'ms': 120, 'loop': True},
        'chay-phai': {'frames': [0, 1, 0, 1], 'ms': 90, 'loop': True},
        'dung-trai': {'frames': [2], 'ms': 1000, 'loop': True},
        'di-trai': {'frames': [2, 3, 2, 3], 'ms': 120, 'loop': True},
        'chay-trai': {'frames': [2, 3, 2, 3], 'ms': 90, 'loop': True},
    }
    return sheet, s


def pet_sheet():
    owl = c.sprite(c.owl_walk, c.INK, (42, 42))  # 39 × 40, nhìn 3/4 trước
    assert owl.size == (39, 40), owl.size
    owl = outline_rim(owl, N8, c.INK)            # GHÉP TẠM: viền sáng ngoài (Cú tím trên sàn tím)
    hops = (0, 2, 4)                             # GHÉP TẠM: khung nảy = nguyên hình dời lên
    fw, fh = owl.width, owl.height + hops[-1]
    frames = []
    for img in (owl, owl.transpose(Image.Transpose.FLIP_LEFT_RIGHT)):
        for up in hops:
            f = Image.new('RGBA', (fw, fh))
            f.paste(img, (0, hops[-1] - up))
            frames.append(f)
    sheet, s = sheet_of(frames, fw // 2, fh - 3)
    # Pet nảy theo nhịp T-150 C (A: 600 ms một chu kỳ đi).
    s['clips'] = {
        'dung-phai': {'frames': [0, 1], 'ms': [500, 300], 'loop': True},
        'di-phai': {'frames': [0, 1, 2, 1], 'ms': 150, 'loop': True},
        'dung-trai': {'frames': [3, 4], 'ms': [500, 300], 'loop': True},
        'di-trai': {'frames': [3, 4, 5, 4], 'ms': 150, 'loop': True},
    }
    return sheet, s


def shadow_sheet():
    """Bóng tiếp xúc theo b.grotto (hai ô van N2/N0), cỡ người và cỡ pet."""
    frames = []
    for rx, ry, ix, iy in ((16, 4, 12, 2), (13, 3, 9, 2)):
        a = Art((36, 12))
        a.oval(18, 6, rx, ry, N2)
        a.oval(19, 7, ix, iy, N0)
        frames.append(a.im)
    return sheet_of(frames, 18, 6)


# ------------------------------------------------------------------------
# Phòng.
DOOR_X = tx(10)                 # cửa bắc cua-hrg-2 (x 10 m) trên chân vách z = 0
GAP = (tx(8.5), tx(11.5))       # Khe Gai: lối nam ra-loi-re (x 10 m), rộng 3 m
SOUTH = ty(ROOM_D)


def background():
    rng.seed(1531)
    a = Art((W, H), bg=N0)
    # Vách bắc (b.wall, cao thêm cho khung 480×270).
    wall(a, W, 36)
    # Sàn: mép sau theo chân vách, mép trước là gờ đá rơi xuống vực; Khe Gai khoét lối xuống ở giữa.  # GHÉP TẠM
    back = [(-8, TOP - 4)]
    for x in range(24, W + 9, 44):
        back.append((x, TOP - 6 + rng.randint(-3, 3)))
    edge = [(-2, SOUTH + 6)]
    for x in range(30, GAP[0] - 6, 46):
        edge.append((x, SOUTH + 5 + rng.randint(-2, 3)))
    edge += [(GAP[0] - 8, SOUTH + 6), (GAP[0] + 2, H + 4), (GAP[1] - 2, H + 4), (GAP[1] + 8, SOUTH + 6)]
    for x in range(GAP[1] + 40, W - 10, 46):
        edge.append((x, SOUTH + 5 + rng.randint(-2, 3)))
    edge.append((W + 2, SOUTH + 6))
    b.floor_face(a, edge, 40)
    rock_floor(a, back, edge)
    # Bậc đá xuống Khe Gai (kiểu bậc cổng của b.gate).  # GHÉP TẠM
    for i in range(4):
        y = SOUTH + 6 + i*10
        l, r = GAP[0] + 4 + i, GAP[1] - 4 - i
        a.box(l - 2, y, r + 2, y + 9, N1)
        a.box(l, y, r, y + 6, N3)
        a.box(l, y, r, y + 1, N5)
        a.line(N6, l, y + 2, r, y + 2)
        a.line(N7, l + 2, y + 2, l + 7, y + 2)
        a.line(N7, r - 8, y + 2, r - 2, y + 2)
    # Ánh sáng: tinh thể hồng, ánh ấm từ Khe Gai (ngoài là Lối Rễ), ánh gem trên cửa, vài vũng mờ.
    for x, y, r, warm in [(DOOR_X, TOP + 20, 46, None), (tx(15), ty(22), 56, False), (tx(5.5), ty(6), 50, False),
                          ((GAP[0] + GAP[1]) // 2, SOUTH + 8, 70, True), ((GAP[0] + GAP[1]) // 2, SOUTH - 30, 44, True),
                          (tx(10), ty(13), 70, None), (tx(3), ty(24), 40, None), (tx(17), ty(20), 46, None),
                          (tx(13), ty(5), 40, None), (tx(7), ty(17), 50, None), (tx(2.5), ty(8), 30, None),
                          (tx(17.5), ty(4), 34, None)]:
        reflected(a, x, y, r, warm)
    cracks(a, [(tx(2) + rng.randint(-6, 6), ty(z) + rng.randint(-3, 3), rng.choice((-1, 1)))
               for z in (3, 7, 12, 18, 23, 26)] +
           [(tx(x), ty(z), d) for x, z, d in [(8, 4, 1), (12, 9, -1), (6, 22, 1), (14, 17, 1), (9, 25, -1),
                                             (18, 25, -1), (12, 2.5, 1), (5, 13, 1), (15, 6, -1)]])
    pebbles(a, [(tx(x), ty(z)) for x, z in [(7.5, 9), (12.5, 14.5), (4.5, 25), (16, 19), (11, 21.5), (8, 2),
                                           (14, 11), (6.5, 15), (18.5, 6), (3, 3.5), (13.5, 26), (9.5, 18)]])
    for x, z, r in [(1.0, 2.5, 5), (0.6, 22, 6), (19.3, 2, 6), (19.4, 24, 5), (12, 0.6, 4), (7.5, 0.5, 3),
                    (4.5, 9.5, 3), (16.5, 17, 4), (3, 27, 4), (17, 27.2, 5)]:
        b.boulder(a, tx(x), ty(z), r)
    # Gai mảnh mọc sát chân vách (b.crystals cỡ nhỏ, bước qua được).
    for x, z, h, d in [(0.6, 4, 12, 1), (0.5, 25.5, 10, 1), (19.5, 5, 11, -1), (19.5, 21, 12, -1),
                       (6.5, 0.4, 9, 1), (13.6, 0.4, 10, -1)]:
        b.crystals(a, tx(x), ty(z), h, d)
    floor_roots(a)
    floor_detail(a)
    # Hai cột đá (b.stone_column nguyên nét) và cụm tinh thể ở chân vách bắc hai bên cửa.
    for dx in (-84, 84):
        b.stone_column(a, DOOR_X + dx, TOP + 4)
    for x, h, d in [(DOOR_X - 132, 26, -1), (DOOR_X + 128, 22, 1), (tx(2.2), 30, 1), (tx(17.8), 28, -1), (DOOR_X - 210, 18, 1)]:
        b.crystals(a, x, TOP + 2, h, d)
    # Cửa bắc sang Lõi Gai (b.gate nguyên nét), chân bậc chạm sàn ở z ≈ 0,4 m.
    g = Art((80, 84))
    b.gate(g, 40)
    a.im.alpha_composite(g.im, (DOOR_X - 40, TOP + 10 - 78))
    # Dấu khắc của Nhạn dưới chân cầu thang (nguyên mẫu trong b.grotto).
    for i in range(3):
        r = 6 - i
        y = TOP + 24 + i*4
        a.line(N2, DOOR_X - r, y - 1, DOOR_X, y + 2, DOOR_X + r, y - 1)
        a.line([Q3, Q1, N6][i], DOOR_X - r, y - 2, DOOR_X, y + 1, DOOR_X + r, y - 2)
    for _ in range(140):
        x, y = rng.randint(LEFT, W - RIGHT), rng.randint(TOP, SOUTH)
        a.dot(x, y, rng.choice([Q1, Q1, Q2, N7]))
    return a.im


def cut(a, ax, ay, edge=N0):
    """b.Art.cutout() (viền 1 texel quanh hình), giữ lại điểm chân sau khi cắt sát khung."""
    spr = Art((a.im.width + 2, a.im.height + 2))
    spr.paste(a, 1, 1, edge)
    l, t, r, btm = spr.im.getbbox()
    return spr.im.crop((l, t, r, btm)), ax + 1 - l, ay + 1 - t


def side_wall(a, x0, x1, inward):
    """GHÉP TẠM: vách rễ hai bên phòng. Gờ đá cao (rock_floor sâu như gờ trái của b.grotto), mép trong viền sáng,
    rễ b.thorn chạy dọc, nhánh rễ chĩa vào phòng, tinh thể b.crystals."""
    inner = x1 if inward > 0 else x0
    outer = x0 if inward > 0 else x1
    pts = []
    for y in range(-6, H + 12, 14):
        pts.append((inner + inward * rng.randint(-4, 3), y))
    band = Art((W, H))
    rock_floor(band, [(min(outer, inner), -8), (max(outer, inner), -8)], [(min(outer, inner), H + 12), (max(outer, inner), H + 12)], True)
    mask = Image.new('L', (W, H))
    from PIL import ImageDraw
    ImageDraw.Draw(mask).polygon([(outer, -8), *pts, (outer, H + 12)], fill=255)
    a.im.paste(band.im, (0, 0), mask)
    a.poly(N0, (outer, -8), *[(px - inward * 22, py) for px, py in pts], (outer, H + 12))
    a.poly(N1, *[(px - inward * 22, py) for px, py in pts], *[(px - inward * 16, py) for px, py in reversed(pts)])
    for (px, py), (qx, qy) in zip(pts, pts[1:]):
        a.line(N7, px, py, qx, qy)
        a.line(N5, px - inward, py + 1, qx - inward, qy + 1)
    for k in range(3):
        x = inner - inward * (14 + 16*k)
        knots = [(x + inward * rng.randint(-7, 7), y, 6 + ((k + y // 90) % 3) * 3) for y in range(-30, H + 60, 64)]
        thorns = [(f/12, rng.choice((-1, 1)), rng.randint(7, 12)) for f in range(1, 12)]
        b.thorn(a, knots, thorns, shine=k == 0)
    y = 150
    while y < H - 70:
        b.crystals(a, inner - inward * rng.randint(2, 10), y, rng.randint(14, 30), inward)
        y += rng.randint(70, 150)


def floor_detail(a):
    """GHÉP TẠM: chi tiết sàn: mảnh tinh thể nhỏ (b.crystals cỡ nhỏ, bước qua được) quanh điểm gặp gap-hang-cua-re
    (ổ Nấm Ô Nhiễm Gai) và rải rác; hai rễ lớn bò vào giữa phòng."""
    ex, ey = tx(10), ty(13)
    for k in range(6):
        ang = k * 2 * math.pi / 6 + .3
        b.crystals(a, round(ex + math.cos(ang) * 2.9 * PPM_X), round(ey + math.sin(ang) * 2.9 * PPM_Z), rng.randint(6, 10),
                   rng.choice((-1, 1)))
    for x, z, h in [(7.2, 4.5, 7), (13, 7.5, 6), (5.5, 18.5, 8), (12.5, 24.5, 7), (16.5, 25.5, 6), (8, 10, 6)]:
        b.crystals(a, tx(x), ty(z), h, rng.choice((-1, 1)))


def floor_roots(a):
    """GHÉP TẠM: rễ chui ra khỏi vách bò trên sàn (theo nhánh rễ chĩa vào lối đi của b.grotto), nằm sát sàn."""
    for side, z0, ln in [(1, 3.5, 3.4), (1, 23, 3.0), (-1, 2.2, 3.0), (-1, 19.5, 3.8), (-1, 25.5, 2.6)]:
        x0 = LEFT - 10 if side > 0 else W - RIGHT + 10
        y0 = ty(z0)
        x1 = x0 + side * round(ln * PPM_X)
        b.thorn(a, [(x0, y0, 10), (x0 + side * 30, y0 + rng.randint(-6, 6), 7), ((x0 + x1) // 2 + side * 10, y0 + rng.randint(-8, 8), 5),
                    (x1, y0 + rng.randint(-8, 8), 1)], [(.3, -1, 9), (.5, 1, 8), (.75, -1, 7)], shine=True)
    for side, x0, ln in [(1, 2.5, 2.6), (-1, 17.0, 2.8)]:
        # Từ chân vách bắc xuống sàn.
        y0 = TOP - 4
        x = tx(x0)
        b.thorn(a, [(x, y0, 9), (x + side * 12, y0 + 22, 7), (x + side * 30, y0 + round(ln * PPM_Z), 4),
                    (x + side * 48, y0 + round(ln * PPM_Z) + 10, 0)], [(.35, 1, 9), (.6, -1, 8), (.8, 1, 6)], shine=True)


def foreground():
    """Trả (vách hai bên, lớp trước). Vách hai bên ghép vào ảnh nền: vách đứng ở x ≤ 0 và x ≥ rộng phòng, góc nhìn 3/4
    thẳng hướng bắc không thấy mặt vách bên nên vách không bao giờ ở trước nhân vật (review T-153: trước đây vách nằm ở
    lớp trước và cắt mép người đi sát vách). Lớp trước chỉ còn Khe Gai ở mép nam. Cùng thứ tự gọi rng như bản đầu nên
    hình không đổi."""
    rng.seed(1532)
    walls = Art((W, H))
    side_wall(walls, 0, LEFT, 1)
    side_wall(walls, W - RIGHT, W, -1)
    a = Art((W, H))
    # Khe Gai: hai rễ gai lớn ôm lối xuống, gai hồng phát sáng.  # GHÉP TẠM
    l, r = GAP
    b.thorn(a, [(l - 60, H + 24, 15), (l - 34, SOUTH + 22, 12), (l - 12, SOUTH, 9), (l + 4, SOUTH - 12, 5),
                (l + 14, SOUTH - 18, 1)], [(.3, -1, 12), (.5, 1, 10), (.7, -1, 10), (.85, 1, 7)], shine=True)
    b.thorn(a, [(r + 60, H + 24, 15), (r + 34, SOUTH + 22, 12), (r + 12, SOUTH, 9), (r - 4, SOUTH - 12, 5),
                (r - 14, SOUTH - 18, 1)], [(.3, 1, 12), (.5, -1, 10), (.7, 1, 10), (.85, -1, 7)], shine=True)
    b.crystals(a, l - 36, H - 6, 38, -1)
    b.crystals(a, r + 36, H - 4, 32, 1)
    for x, y in [(l - 20, SOUTH - 26), (r + 18, SOUTH - 30), (l + 8, SOUTH + 30), (r - 10, SOUTH + 34)]:
        b.sparkle(a, x, y, 2, Q4)
    return walls.im, a.im


def root_block(x0, x1, z0, z1, height, seed, face_left):
    """GHÉP TẠM: khối vách rễ trong phòng (khớp collider hộp): gờ đá cao như gờ trái của b.grotto (mặt trên
    rock_floor sâu, mặt nam b.floor_face), rễ gai b.thorn vắt qua, tinh thể b.crystals trên đỉnh và ở chân."""
    rng.seed(seed)
    l, r = tx(x0), tx(x1)
    top, foot = ty(z0, height), ty(z1)
    front = ty(z1, height)
    pad = 24
    a = Art((r - l + 2*pad, foot - top + 2*pad))
    ox, oy = l - pad, top - pad
    L_, R_ = pad, r - l + pad
    T_, F_, B_ = pad, front - oy, foot - oy
    jag = lambda k=3: rng.randint(-k, k)
    back = [(L_ + 2, T_ + 10)] + [(x, T_ + jag(2)) for x in range(L_ + 10, R_ - 6, 14)] + [(R_ - 2, T_ + 10)]
    edge = [(L_ + jag(2), F_ - 6)] + [(x, F_ + jag(2)) for x in range(L_ + 8, R_ - 4, 12)] + [(R_ + jag(2), F_ - 6)]
    b.floor_face(a, edge, B_ - F_)
    for x, y in edge:   # khép chân mặt gờ xuống đúng mặt sàn
        a.box(x - 6, B_ - 10, x + 6, B_ - 1, N1)
    a.line(N0, edge[0][0], B_, edge[-1][0], B_)
    rock_floor(a, back, edge, True)
    # Hai mép bên bắt sáng (T-093 B: viền sáng để khối không chìm nền).
    a.line(N5, back[0], edge[0])
    a.line(N5, back[-1], edge[-1])
    # Rễ gai vắt chéo từ đỉnh xuống sàn phía trước.
    span = R_ - L_
    for i in range(3):
        sx = L_ + 8 + rng.randint(0, span - 16)
        ex = L_ + 8 + rng.randint(0, span - 16)
        ys = [T_ + 4 + j * (F_ - T_) // 4 for j in range(5)]
        knots = [(sx + (ex - sx) * j // 4 + jag(6), y, 9 - j) for j, y in enumerate(ys)]
        knots += [(ex + jag(4), B_ - 8, 3), (ex + jag(8), B_ + 6, 0)]
        b.thorn(a, knots, [(f/7, rng.choice((-1, 1)), rng.randint(7, 11)) for f in range(1, 7)], shine=(i == 0))
    for _ in range(3):
        b.crystals(a, L_ + rng.randint(10, span - 10), T_ + rng.randint(16, F_ - T_ - 6), rng.randint(10, 18),
                   rng.choice((-1, 1)))
    for x in (L_ + 6, R_ - 8):
        b.crystals(a, x + jag(4), B_ + 2, rng.randint(14, 22), -1 if x < (L_ + R_)//2 else 1)
    foot_x, foot_y = tx((x0 + x1) / 2) - ox, ty(z1) - oy
    return cut(a, foot_x, foot_y)


def root_stump(x, z, seed):
    """GHÉP TẠM: gốc rễ (khớp collider tròn r 1,4 m): các rễ b.thorn uốn vòng chồng lên nhau thành búi, tinh thể ở giữa."""
    rng.seed(seed)
    a = Art((150, 130))
    cx, cy = 75, 100
    a.oval(cx, cy + 2, 50, 14, N2)
    a.oval(cx, cy + 3, 40, 10, N1)
    for (ax_, ay_), (bx_, by_), hgt, rr, shine in [((-52, 6), (40, -4), 54, 11, False), ((46, 8), (-36, -6), 62, 12, True),
                                                   ((-30, 14), (52, 0), 40, 9, False), ((-48, -8), (18, -10), 70, 10, True),
                                                   ((30, -10), (-50, 4), 46, 9, False)]:
        p0 = (cx + ax_, cy + ay_)
        p1 = (cx + bx_, cy + by_)
        mid = ((p0[0] + p1[0]) // 2 + rng.randint(-6, 6), (p0[1] + p1[1]) // 2 - hgt)
        knots = [(p0[0], p0[1], 2), ((p0[0] + mid[0]) // 2, (p0[1] + mid[1]) // 2, rr - 3), (mid[0], mid[1], rr),
                 ((p1[0] + mid[0]) // 2, (p1[1] + mid[1]) // 2, rr - 2), (p1[0], p1[1], 1)]
        b.thorn(a, knots, [(.25, 1, 8), (.45, -1, 10), (.6, 1, 9), (.8, -1, 7)], shine=shine)
    b.crystals(a, cx - 4, cy - 2, 30, 1)
    b.crystals(a, cx - 34, cy + 8, 16, -1)
    b.crystals(a, cx + 34, cy + 10, 14, 1)
    return cut(a, cx, cy)


def crystal_cluster(seed):
    """Cụm tinh thể lớn (b.crystals nguyên nét, cỡ như cụm tiền cảnh của B) khớp collider tròn r 1,2 m."""
    rng.seed(seed)
    a = Art((120, 96))
    cx, cy = 60, 80
    b.crystals(a, cx, cy, 46, -1)
    b.crystals(a, cx - 30, cy + 6, 18, -1)
    b.crystals(a, cx + 28, cy + 5, 22, 1)
    return cut(a, cx, cy)


def door_thorns():
    """GHÉP TẠM: gai chặn cửa bắc khi phòng chưa xong: hàng gai tinh thể (mẫu gai chân vách của b.wall) và hai rễ gai
    b.thorn bắt chéo trước cổng b.gate."""
    rng.seed(1535)
    a = Art((96, 96))
    b.thorn(a, [(10, 22, 2), (28, 40, 5), (48, 58, 6), (68, 74, 4), (86, 88, 1)],
            [(.2, 1, 8), (.35, -1, 9), (.5, 1, 10), (.65, -1, 9), (.8, 1, 7)], shine=True)
    b.thorn(a, [(86, 20, 2), (70, 38, 5), (48, 56, 6), (28, 74, 4), (10, 88, 1)],
            [(.2, -1, 8), (.35, 1, 9), (.5, -1, 10), (.65, 1, 9), (.8, -1, 7)], shine=True)
    for i, x in enumerate(range(18, 80, 6)):
        h = 14 + (i * 7) % 15
        y = 90 - abs(x - 48) // 6
        a.poly(Q0, x - 3, y, x, y - h, x + 3, y)
        a.line(Q2, x, y - h, x, y - h + 5)
        a.line(Q1, x, y - h + 5, x, y - 2)
        if i % 3 == 0:
            a.dot(x, y - h, Q4)
    b.sparkle(a, 48, 56, 3, Q5)
    b.sparkle(a, 30, 70, 2, Q4)
    b.sparkle(a, 68, 44, 2, Q4)
    # Chân gai trùng chân bậc cổng (z = 0,4 m): giữa cạnh dưới khung.
    return cut(a, 48, 90)


def name_plate(text):
    """Bảng tên vùng theo b.cave_hud (khung, ngọc, chữ của Codex), đổi chữ thành tên phòng."""
    wd = b.width(text, True)
    a = Art((wd + 40, 26))
    b.frame(a, 0, 0, wd + 33, 20, N6, N2, N8)
    b.gem(a, 10, 10, 5, 8, Q1)
    b.gem(a, 10, 10, 4, 6, Q3)
    a.poly(Q4, 6, 10, 10, 4, 10, 13)
    a.line(Q5, 6, 10, 10, 4)
    a.line(Q5, 10, 7, 10, 12)
    b.write(a, 18, 8, text, b.W, True, shadow=N0)
    return a.im.crop(a.im.getbbox())


# ------------------------------------------------------------------------
def build():
    OUT.mkdir(parents=True, exist_ok=True)
    files = {}
    sheets = {}

    def put(name, img, sheet, source):
        path = OUT / f'{name}.png'
        img.save(path, optimize=True)
        files[name] = source
        sheet = dict(sheet)
        sheet.setdefault('clips', {})
        sheet['file'] = f'{name}.png'
        sheets[name] = sheet

    nen = background()
    walls, truoc = foreground()
    nen.alpha_composite(walls)
    nen.save(OUT / 'nen.png', optimize=True)
    truoc.save(OUT / 'truoc.png', optimize=True)
    files['nen'] = 'ghep-tam'
    files['truoc'] = 'ghep-tam'

    img, s = hero_sheet()
    put('nguoi', img, s, 'codex')
    img, s = pet_sheet()
    put('cu-la-ban', img, s, 'codex')
    img, s = shadow_sheet()
    put('bong', img, {**s, 'clips': {}}, 'codex')

    props = []
    blocks = [
        ('vach-re-tay', {'kind': 'box', 'x': 2.5, 'z': 15, 'w': 3, 'd': 10}, 2.2, 1541, False),
        ('vach-re-dong', {'kind': 'box', 'x': 17.5, 'z': 12, 'w': 3, 'd': 8}, 2.0, 1542, True),
    ]
    for name, col, height, seed, face_left in blocks:
        x0, x1 = col['x'] - col['w']/2, col['x'] + col['w']/2
        z0, z1 = col['z'] - col['d']/2, col['z'] + col['d']/2
        img, ax, ay = root_block(x0, x1, z0, z1, height, seed, face_left)
        put(name, img, single(img, ax, ay), 'ghep-tam')
        props.append({'id': name, 'sheet': name, 'x': col['x'], 'z': z1, 'sortZ': z1, 'collider': col})
    img, ax, ay = root_stump(5.5, 6, 1543)
    put('goc-re', img, single(img, ax, ay), 'ghep-tam')
    props.append({'id': 'goc-re', 'sheet': 'goc-re', 'x': 5.5, 'z': 6, 'sortZ': 6,
                  'collider': {'kind': 'circle', 'x': 5.5, 'z': 6, 'r': 1.4}})
    img, ax, ay = crystal_cluster(1544)
    put('tinh-the', img, single(img, ax, ay), 'codex')
    props.append({'id': 'tinh-the', 'sheet': 'tinh-the', 'x': 15, 'z': 22, 'sortZ': 22,
                  'collider': {'kind': 'circle', 'x': 15, 'z': 22, 'r': 1.2}})

    img, ax, ay = door_thorns()
    put('gai-cua', img, single(img, ax, ay), 'ghep-tam')
    plate = name_plate('Cửa Rễ')
    put('bang-ten', plate, single(plate, 0, 0), 'codex')

    manifest = {
        'id': 'hrg-1-cua-re',
        'note': 'Tự sinh bởi scripts/pixel/xuat-phong-mau.py (T-153), đừng sửa tay.',
        'proj': {'ppmX': PPM_X, 'ppmZ': PPM_Z, 'ppmY': PPM_Y, 'left': LEFT, 'top': TOP, 'w': W, 'h': H},
        'layers': {'nen': 'nen.png', 'truoc': 'truoc.png'},
        'sheets': sheets,
        'props': props,
        # Gai vẽ ở z 0,4 nhưng nằm trong ô cửa của vách bắc: khóa sâu 0 để người áp sát cửa (z ≥ 0,35) luôn ở trước gai.
        'gates': [{'gateId': 'cua-hrg-2', 'sheet': 'gai-cua', 'x': 10, 'z': 0.4, 'sortZ': 0, 'whenLocked': True}],
        'hud': {'name': {'sheet': 'bang-ten', 'x': 8, 'y': 8, 'text': 'Cửa Rễ'}},
        'sources': files,
    }
    (OUT / 'manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    print('ghi', OUT.relative_to(ROOT), len(sheets), 'tấm +', 'nen/truoc', W, 'x', H)
    return manifest, nen, truoc


def preview(base, manifest, nen, truoc, hero=(10, 21), pet=(8.8, 22.3), cam=None):
    """Ghép xem nhanh (không phải ảnh nghiệm thu; ảnh nghiệm thu chụp từ trang phong-mau.html)."""
    world = nen.copy()
    items = []
    for p in manifest['props']:
        items.append((p['sortZ'], p['sheet'], p['x'], p['z'], 0))
    items.append((hero[1], 'nguoi', hero[0], hero[1], 0))
    items.append((pet[1], 'cu-la-ban', pet[0], pet[1], 0))
    sh = Image.open(OUT / 'bong.png')
    for who, (x, z) in ((0, hero), (1, pet)):
        world.alpha_composite(sh.crop((who * 36, 0, who * 36 + 36, 12)), (tx(x) - 18, ty(z) - 6))
    for _, name, x, z, f in sorted(items, key=lambda t: t[0]):
        s = manifest['sheets'][name]
        img = Image.open(OUT / s['file'])
        cellimg = img.crop((f * s['w'], 0, f * s['w'] + s['w'], s['h']))
        world.alpha_composite(cellimg, (tx(x) - s['ax'], ty(z) - s['ay']))
    world.alpha_composite(truoc)
    hx, hy = tx(hero[0]), ty(hero[1])
    cx = min(max(0, hx - 240), W - 480) if cam is None else cam[0]
    cy = min(max(0, hy - 157), H - 270) if cam is None else cam[1]
    view = world.crop((cx, cy, cx + 480, cy + 270))
    plate = Image.open(OUT / 'bang-ten.png')
    view.alpha_composite(plate, (8, 8))
    view.save(f'{base}-1x.png')
    view.resize((1920, 1080), Image.Resampling.NEAREST).save(f'{base}-4x.png')
    world.save(f'{base}-world.png')


if __name__ == '__main__':
    m, nen, truoc = build()
    if '--xem' in sys.argv:
        base = sys.argv[sys.argv.index('--xem') + 1]
        preview(base, m, nen, truoc)
