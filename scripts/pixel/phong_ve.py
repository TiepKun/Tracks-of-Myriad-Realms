"""T-153 · Nét vẽ dùng chung cho atlas phòng pixel 2D của Hang Rễ Gai (scripts/pixel/xuat-phong-mau.py nhập module này).

Nguồn hình (không dùng asset ngoài, không đọc ảnh nào ngoài nét Codex trong repo):
- Hàm vẽ của Codex trong docs/art/proposals/T-161-pixel-net/b-build.py (B, lưới 320×180) và c-build.py (C, 480×270),
  dùng nguyên. Hình B giữ nguyên lưới texel (một texel B = một texel của khung 480×270), không phóng lẻ.
- `wall`, `rock_floor`, `reflected`, `cracks`, `pebbles`: chép từ b-build.py, chỉ thêm tham số cỡ (bản gốc cố định
  320×180); `reflected` thêm bảng màu theo phòng (màu lấy từ bảng của B và C).
- Khung Đài Lửa (T-149, bộ C người dùng chọn): docs/art/proposals/T-149-vfx-hang-gif/c-dai-lua-*.png, đúng lưới 4 điểm
  ảnh một texel nên thu về 1 texel không mất nét.
- Bảng màu 'Nhạn' của T-093 B (người dùng chọn): docs/art/proposals/T-093-hang-re-gai/b-bang-mau.json.
- Mọi hàm ghi "GHÉP TẠM" là bố cục ghép từ các hàm trên (chờ Codex vẽ lại ở T-162), liệt kê trong
  docs/art/ingame/T-153/README.md.

Hệ tọa độ (khớp `roomProjection` của src/render/pixel/project.ts, test tests/render/pixel/room-atlas.test.ts kiểm):
  texel_x = LEFT + x_m · PPM_X,  texel_y = TOP + z_m · PPM_Z − cao_m · PPM_Y
"""
import importlib.util
import math
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'docs' / 'art' / 'proposals' / 'T-161-pixel-net'
VFX = ROOT / 'docs' / 'art' / 'proposals' / 'T-149-vfx-hang-gif'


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


class Room:
    """Phép chiếu 3/4 của một phòng (sàn co theo z, vật dựng đứng giữ nguyên). Lề tây/bắc/đông/nam: 64/112/64/48."""

    PPM_X, PPM_Z, PPM_Y = 32, 24, 32
    LEFT, TOP, RIGHT, BOTTOM = 64, 112, 64, 48

    def __init__(self, size, south_x, door_x):
        self.ROOM_W, self.ROOM_D = size
        self.W = self.LEFT + self.ROOM_W * self.PPM_X + self.RIGHT
        self.H = self.TOP + self.ROOM_D * self.PPM_Z + self.BOTTOM
        self.SOUTH = self.ty(self.ROOM_D)
        # Lối nam (Khe Gai ở Cửa Rễ, cửa về phòng trước ở phòng khác): rộng 3 m quanh x của cổng nam.
        self.GAP = (self.tx(south_x - 1.5), self.tx(south_x + 1.5))
        # Cửa bắc trên chân vách z = 0 (None: phòng không có cửa đi tiếp).
        self.DOOR_X = None if door_x is None else self.tx(door_x)

    def tx(self, x):
        return self.LEFT + round(x * self.PPM_X)

    def ty(self, z, y=0.0):
        return self.TOP + round(z * self.PPM_Z) - round(y * self.PPM_Y)

    def proj(self):
        return {'ppmX': self.PPM_X, 'ppmZ': self.PPM_Z, 'ppmY': self.PPM_Y, 'left': self.LEFT, 'top': self.TOP,
                'w': self.W, 'h': self.H}


def rgba(s):
    return tuple(bytes.fromhex(s[1:])) + (255,)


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
    mask = Image.new('L', size)
    ImageDraw.Draw(mask).polygon([*back, *reversed(edge)], fill=255)
    a.im.paste(floor.im, (0, 0), mask)
    a.line(N2, *back)
    a.line(N5 if deep else N6, *edge)
    a.line(N3, *[(x, y+1) for x, y in edge])
    for (x, y), (u, v) in zip(edge, edge[1:]):
        a.line(N6 if deep else N7, x, y, round((x+u)*.5), round((y+v)*.5))


# Bảng ánh hắt theo phòng (GHÉP TẠM: thêm bảng ngoài ba bảng của b.reflected; màu lấy từ bảng của B và C).
# Mỗi bảng là ba vòng (ngoài, giữa, trong) thay cho các bậc N1..N5 của đá.
GLOW_BANDS = {
    # Tím than lạnh của Hành Lang Gai: V0..V3 của B.
    'tim': [(N2, N3, N4, N5, N6), (N2, N3, b.V0, N5, N6), (N2, N3, b.V0, b.V1, b.V2)],
    # Hổ phách ấm của Thềm Rễ (phòng nghỉ): màu gỗ/sa thạch D, R, M, C của B, dịu hơn ánh lửa.
    'am': [(N2, N3, N4, N5, N6), (N2, N3, N4, b.R, N6), (N2, N3, b.D, b.R, b.M)],
    # Đỏ thịt rễ của Lòng Rễ: D, RED, P của B và WINE của C.
    'do': [(N2, N3, N4, N5, N6), (N2, N3, b.D, c.WINE, N7), (N2, b.D, c.WINE, b.RED, b.P)],
}


def reflected(a, x, y, r, fire=False):
    """b.reflected(): đổi màu có chọn lọc theo bậc sáng. Thêm giới hạn theo cỡ ảnh (bản gốc cố định 320×180) và bảng
    màu theo phòng (`fire` là khóa của GLOW_BANDS)."""
    to_rgb = lambda s: tuple(bytes.fromhex(s[1:])) + (255,)
    if isinstance(fire, str):
        bands = GLOW_BANDS[fire]
    elif fire is None:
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
    ink = rgba(inner)
    rim = rgba(colour)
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


def cut(a, ax, ay, edge=N0):
    """b.Art.cutout() (viền 1 texel quanh hình), giữ lại điểm chân sau khi cắt sát khung."""
    spr = Art((a.im.width + 2, a.im.height + 2))
    spr.paste(a, 1, 1, edge)
    l, t, r, btm = spr.im.getbbox()
    return spr.im.crop((l, t, r, btm)), ax + 1 - l, ay + 1 - t


def cut_frames(arts, ax, ay, edge=N0):
    """Như `cut` cho nhiều khung cùng cỡ: viền từng khung, cắt cả loạt theo khung bao chung (cùng cỡ, cùng điểm chân)."""
    outs = []
    for a in arts:
        spr = Art((a.im.width + 2, a.im.height + 2))
        spr.paste(a, 1, 1, edge)
        outs.append(spr.im)
    boxes = [o.getbbox() for o in outs]
    l, t = min(bx[0] for bx in boxes), min(bx[1] for bx in boxes)
    r, btm = max(bx[2] for bx in boxes), max(bx[3] for bx in boxes)
    return [o.crop((l, t, r, btm)) for o in outs], ax + 1 - l, ay + 1 - t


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
# Khối phòng (bước 1, Cửa Rễ). Mọi hàm nhận phép chiếu `R` của phòng.
def side_wall(a, R, x0, x1, inward):
    """GHÉP TẠM: vách rễ hai bên phòng. Gờ đá cao (rock_floor sâu như gờ trái của b.grotto), mép trong viền sáng,
    rễ b.thorn chạy dọc, nhánh rễ chĩa vào phòng, tinh thể b.crystals."""
    W, H = R.W, R.H
    inner = x1 if inward > 0 else x0
    outer = x0 if inward > 0 else x1
    pts = []
    for y in range(-6, H + 12, 14):
        pts.append((inner + inward * rng.randint(-4, 3), y))
    band = Art((W, H))
    rock_floor(band, [(min(outer, inner), -8), (max(outer, inner), -8)], [(min(outer, inner), H + 12), (max(outer, inner), H + 12)], True)
    mask = Image.new('L', (W, H))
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


def floor_ring(a, R, x, z, n=6, radius=2.9, sizes=(6, 10)):
    """GHÉP TẠM: vòng mảnh tinh thể nhỏ (b.crystals cỡ nhỏ, bước qua được) quanh điểm gặp (ổ quái Nhiễm Gai)."""
    ex, ey = R.tx(x), R.ty(z)
    for k in range(n):
        ang = k * 2 * math.pi / n + .3
        b.crystals(a, round(ex + math.cos(ang) * radius * R.PPM_X), round(ey + math.sin(ang) * radius * R.PPM_Z),
                   rng.randint(*sizes), rng.choice((-1, 1)))


def floor_crystals(a, R, pts):
    """Mảnh tinh thể nhỏ rải rác (b.crystals cỡ nhỏ, bước qua được)."""
    for x, z, h in pts:
        b.crystals(a, R.tx(x), R.ty(z), h, rng.choice((-1, 1)))


def floor_roots(a, R, side_roots, north_roots):
    """GHÉP TẠM: rễ chui ra khỏi vách bò trên sàn (theo nhánh rễ chĩa vào lối đi của b.grotto), nằm sát sàn.
    `side_roots`: (bên, z, dài m) từ vách tây (1) hay đông (−1). `north_roots`: (bên, x, dài m) từ chân vách bắc."""
    for side, z0, ln in side_roots:
        x0 = R.LEFT - 10 if side > 0 else R.W - R.RIGHT + 10
        y0 = R.ty(z0)
        x1 = x0 + side * round(ln * R.PPM_X)
        b.thorn(a, [(x0, y0, 10), (x0 + side * 30, y0 + rng.randint(-6, 6), 7), ((x0 + x1) // 2 + side * 10, y0 + rng.randint(-8, 8), 5),
                    (x1, y0 + rng.randint(-8, 8), 1)], [(.3, -1, 9), (.5, 1, 8), (.75, -1, 7)], shine=True)
    for side, x0, ln in north_roots:
        y0 = R.TOP - 4
        x = R.tx(x0)
        b.thorn(a, [(x, y0, 9), (x + side * 12, y0 + 22, 7), (x + side * 30, y0 + round(ln * R.PPM_Z), 4),
                    (x + side * 48, y0 + round(ln * R.PPM_Z) + 10, 0)], [(.35, 1, 9), (.6, -1, 8), (.8, 1, 6)], shine=True)


def stairs_down(a, R):
    """GHÉP TẠM: bậc đá xuống lối nam (kiểu bậc cổng của b.gate)."""
    for i in range(4):
        y = R.SOUTH + 6 + i*10
        l, r = R.GAP[0] + 4 + i, R.GAP[1] - 4 - i
        a.box(l - 2, y, r + 2, y + 9, N1)
        a.box(l, y, r, y + 6, N3)
        a.box(l, y, r, y + 1, N5)
        a.line(N6, l, y + 2, r, y + 2)
        a.line(N7, l + 2, y + 2, l + 7, y + 2)
        a.line(N7, r - 8, y + 2, r - 2, y + 2)


def north_gate(a, R):
    """Cửa bắc sang phòng sau (b.gate nguyên nét), chân bậc chạm sàn ở z ≈ 0,4 m."""
    g = Art((80, 84))
    b.gate(g, 40)
    a.im.alpha_composite(g.im, (R.DOOR_X - 40, R.TOP + 10 - 78))


def carving(a, x, top):
    """Dấu khắc của Nhạn (nguyên mẫu trong b.grotto)."""
    for i in range(3):
        r = 6 - i
        y = top + 24 + i*4
        a.line(N2, x - r, y - 1, x, y + 2, x + r, y - 1)
        a.line([Q3, Q1, N6][i], x - r, y - 2, x, y + 1, x + r, y - 2)


def south_front(a, R, sparkle=Q4):
    """GHÉP TẠM: lối nam ở mép nam (lớp trước): hai rễ gai lớn ôm lối xuống, gai hồng phát sáng."""
    l, r = R.GAP
    H, SOUTH = R.H, R.SOUTH
    b.thorn(a, [(l - 60, H + 24, 15), (l - 34, SOUTH + 22, 12), (l - 12, SOUTH, 9), (l + 4, SOUTH - 12, 5),
                (l + 14, SOUTH - 18, 1)], [(.3, -1, 12), (.5, 1, 10), (.7, -1, 10), (.85, 1, 7)], shine=True)
    b.thorn(a, [(r + 60, H + 24, 15), (r + 34, SOUTH + 22, 12), (r + 12, SOUTH, 9), (r - 4, SOUTH - 12, 5),
                (r - 14, SOUTH - 18, 1)], [(.3, 1, 12), (.5, -1, 10), (.7, 1, 10), (.85, -1, 7)], shine=True)
    b.crystals(a, l - 36, H - 6, 38, -1)
    b.crystals(a, r + 36, H - 4, 32, 1)
    for x, y in [(l - 20, SOUTH - 26), (r + 18, SOUTH - 30), (l + 8, SOUTH + 30), (r - 10, SOUTH + 34)]:
        b.sparkle(a, x, y, 2, sparkle)


def root_block(R, x0, x1, z0, z1, height, seed, top_deep=True):
    """GHÉP TẠM: khối vách rễ trong phòng (khớp collider hộp): gờ đá cao như gờ trái của b.grotto (mặt trên
    rock_floor sâu, mặt nam b.floor_face), rễ gai b.thorn vắt qua, tinh thể b.crystals trên đỉnh và ở chân."""
    rng.seed(seed)
    l, r = R.tx(x0), R.tx(x1)
    top, foot = R.ty(z0, height), R.ty(z1)
    front = R.ty(z1, height)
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
    rock_floor(a, back, edge, top_deep)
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
    foot_x, foot_y = R.tx((x0 + x1) / 2) - ox, R.ty(z1) - oy
    return cut(a, foot_x, foot_y)


def root_stump(seed):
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


def crystal_cluster(seed, h=46):
    """Cụm tinh thể lớn (b.crystals nguyên nét, cỡ như cụm tiền cảnh của B) khớp collider tròn r 1,2 m."""
    rng.seed(seed)
    a = Art((120, 96))
    cx, cy = 60, 80
    b.crystals(a, cx, cy, h, -1)
    b.crystals(a, cx - 30, cy + 6, 18, -1)
    b.crystals(a, cx + 28, cy + 5, 22, 1)
    return cut(a, cx, cy)


def door_thorns(seed=1535):
    """GHÉP TẠM: gai chặn cửa bắc khi phòng chưa xong: hàng gai tinh thể (mẫu gai chân vách của b.wall) và hai rễ gai
    b.thorn bắt chéo trước cổng b.gate."""
    rng.seed(seed)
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


# GHÉP TẠM: chữ 'm' 5 cột của Codex in đậm (mỗi nét lấn sang phải 1 texel) dính thành khối; bảng tên in đậm dùng 'm' 7
# cột (nét cách 2 texel) cho đậm vẫn đọc được. Chỉ áp cho bảng tên; tên phòng không có 'm' thì hình không đổi.
BOLD_GLYPHS = {'m': (0, 0, 0b1111110, 0b1001001, 0b1001001, 0b1001001, 0b1001001)}


def name_plate(text):
    """Bảng tên vùng theo b.cave_hud (khung, ngọc, chữ của Codex), đổi chữ thành tên phòng."""
    saved = {k: b.GLYPHS[k] for k in BOLD_GLYPHS}
    b.GLYPHS.update(BOLD_GLYPHS)
    try:
        return _name_plate(text)
    finally:
        b.GLYPHS.update(saved)


def _name_plate(text):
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
# Bước 2: Đài Lửa Tinh, ánh lửa, Lõi Gai.
def pedestal(a, x, y, blocks=2):
    """GHÉP TẠM: chân Đài = b.stone_column (nguyên nét từng khối) rút còn `blocks` khối. Trả y mặt trên của nắp cột."""
    a.oval(x, y, 15, 4, N1)
    for j in range(blocks):
        v = y-10-j*10
        a.box(x-9, v, x+9, v+9, N0)
        a.box(x-8, v, x+8, v+8, N3)
        a.box(x-5, v, x+5, v+8, N4)
        a.line(N5, x-5, v+1, x+4, v+1)
        a.line(N5, x+5, v, x+5, v+8)
        a.line(N2, x-2, v+2, x-2, v+8)
        a.line(N3, x+1, v+2, x+1, v+8)
        a.line(Q0, x+8, v, x+8, v+8)
    cap = y-10-(blocks-1)*10-5
    for v, r in [(y-7, 12), (y-3, 14), (cap, 13)]:
        a.box(x-r, v, x+r, v+4, N1)
        a.box(x-r+1, v+1, x+r-1, v+3, N3)
        a.line(N6, x-r+1, v, x+r-1, v)
        a.line(N5, x-r+4, v+1, x+r-4, v+1)
        a.line(Q1, x+r-2, v+1, x+r, v+1)
    return cap


def vfx_strip(name):
    """Dải khung VFX T-149 (bộ C người dùng chọn) thu về 1 texel. Dải lưu ×4 nên mỗi ô 4×4 phải một màu (kiểm)."""
    im = Image.open(VFX / f'c-{name}.png').convert('RGBA')
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            assert px[x, y] == px[x - x % 4, y - y % 4], (name, x, y)
    small = im.resize((im.width // 4, im.height // 4), Image.Resampling.NEAREST)
    n = small.width // 30
    return [small.crop((i*30, 0, i*30 + 30, 30)) for i in range(n)]


# Than tro khi Đài chưa thắp: bậc lửa của khung T-149 đổi về bậc đá N (GHÉP TẠM).
ASH = {'#d92532': N2, '#ff4925': N3, '#ff902a': N3, '#ffdd54': N4, '#fff6be': N5, '#fff3cd': N5}


def recolour(img, table):
    lut = {rgba(k): rgba(val) for k, val in table.items()}
    out = img.copy()
    px = out.load()
    for y in range(out.height):
        for x in range(out.width):
            p = px[x, y]
            if p[3] and p in lut:
                px[x, y] = lut[p]
    return out


def brazier_sheet():
    """GHÉP TẠM: Đài Lửa Tinh = chân Đài (pedestal) + chậu lửa của khung VFX T-149 (dai-lua-kich 14 khung 70 ms,
    dai-lua-chay 12 khung 90 ms lặp; neo chân chậu (15, 27) theo c-khung.json). Khung 0 `tat`: khung đầu của kich với
    than đổi về tro. Mọi khung cùng cỡ, cùng điểm chân (giữa đế cột)."""
    kich, chay = vfx_strip('dai-lua-kich'), vfx_strip('dai-lua-chay')
    assert len(kich) == 14 and len(chay) == 12, (len(kich), len(chay))
    flames = [recolour(kich[0], ASH)] + kich + chay
    arts = []
    fx, fy = 24, 78
    for fl in flames:
        a = Art((48, 84))
        cap = pedestal(a, fx, fy)
        a.im.alpha_composite(fl, (fx - 15, cap + 3 - 27))
        arts.append(a)
    frames, ax, ay = cut_frames(arts, fx, fy)
    sheet, s = sheet_of(frames, ax, ay)
    s['clips'] = {
        'tat': {'frames': [0], 'ms': 1000, 'loop': True},
        'kich': {'frames': list(range(1, 15)), 'ms': 70, 'loop': False},
        'chay': {'frames': list(range(15, 27)), 'ms': 90, 'loop': True},
    }
    return sheet, s


def glow_patch(nen, x, y, r, seed, fire=True):
    """Ánh lửa hắt lên sàn khi Đài đã thắp: b.reflected (bảng lửa) áp lên bản sao ảnh nền quanh chân Đài, giữ lại đúng
    các texel đổi màu. Trả (ảnh, ax, ay) để vẽ ngay trên ảnh nền."""
    rng.seed(seed)
    l, t = max(0, x - r - 2), max(0, y - r // 2 - 2)
    crop = nen.crop((l, t, min(nen.width, x + r + 3), min(nen.height, y + r // 2 + 3)))
    a = Art(crop.size)
    a.im = crop.copy()
    a.d = ImageDraw.Draw(a.im)
    reflected(a, x - l, y - t, r, fire)
    src, dst = crop.load(), a.im.load()
    out = Image.new('RGBA', crop.size)
    px = out.load()
    for v_ in range(crop.height):
        for u in range(crop.width):
            if dst[u, v_] != src[u, v_]:
                px[u, v_] = dst[u, v_]
    bb = out.getbbox()
    return out.crop(bb), x - l - bb[0], y - t - bb[1]


def veins(a, R, x, z, n, reach, pal=None):
    """GHÉP TẠM: gân gai hồng lan trên sàn từ một tâm (Lõi Gai): vết nứt kiểu b.grotto tô bằng bậc tinh thể Q0..Q3
    (hay bảng `pal` bốn bậc, ví dụ FLESH ở Lòng Rễ), sáng dần về phía tâm, có nhánh rẽ."""
    cx, cy = R.tx(x), R.ty(z)
    Q0, Q1, Q2, Q3 = pal or (b.Q0, b.Q1, b.Q2, b.Q3)

    def vein(pts, bright):
        a.line(N0, *[(u, w + 1) for u, w in pts])
        a.line(Q0, *[(u + 1, w) for u, w in pts])
        a.line(Q1, *pts)
        a.line(Q2, *pts[:bright])
        a.line(Q3, *pts[:max(2, bright // 2)])

    for k in range(n):
        ang = k * 2 * math.pi / n + rng.uniform(-.25, .25)
        length = reach * rng.uniform(.55, 1.0)
        pts = [(cx + round(math.cos(ang) * 30), cy + round(math.sin(ang) * 18))]
        px, py = pts[0]
        steps = 9
        for _ in range(steps):
            ang += rng.uniform(-.35, .35)
            px += math.cos(ang) * length / steps * R.PPM_X
            py += math.sin(ang) * length / steps * R.PPM_Z
            pts.append((round(px), round(py)))
        vein(pts, 5)
        for _ in range(2):
            i = rng.randint(2, 7)
            bx, by = pts[i]
            bang = ang + rng.choice((-1, 1)) * rng.uniform(.6, 1.1)
            ln = rng.randint(20, 40)
            mid = (round(bx + math.cos(bang) * ln * .5), round(by + math.sin(bang) * ln * .35))
            end = (round(bx + math.cos(bang + .3) * ln), round(by + math.sin(bang + .3) * ln * .7))
            a.line(Q0, (bx + 1, by), (mid[0] + 1, mid[1]), (end[0] + 1, end[1]))
            a.line(Q1, (bx, by), mid, end)
        a.dot(*pts[-1], Q2)


def thorn_core(seed):
    """GHÉP TẠM: Lõi Gai (vật thể ở điểm gặp, M6 §2): lồng rễ b.thorn vươn từ đế khép lên đỉnh, ôm một cụm b.crystals lớn
    có tim ngọc b.gem phát sáng. Chỉ hiện khi trận Lõi Gai chưa thắng."""
    rng.seed(seed)
    a = Art((180, 170))
    cx, cy = 90, 146
    a.oval(cx, cy + 2, 62, 15, N2)
    a.oval(cx, cy + 3, 50, 11, N1)
    a.oval(cx, cy + 2, 30, 6, Q0)
    top = (cx + 2, cy - 112)

    def strand(x0, y0, bend, r, shine):
        k = [(cx + x0, cy + y0, 3), (cx + x0 * 1.05 + bend, cy + y0 - 34, r), (cx + x0 * .55 + bend, cy - 74, r - 2),
             (top[0] + x0 * .08, top[1] + 8, 4), (top[0], top[1], 1)]
        b.thorn(a, [(round(u), round(w), rr) for u, w, rr in k], [(.2, 1, 9), (.4, -1, 10), (.6, 1, 8), (.8, -1, 6)], shine=shine)

    for x0, y0, bend, r in [(-30, -8, -10, 9), (34, -6, 8, 9), (-6, -12, 0, 8)]:
        strand(x0, y0, bend, r, False)
    b.crystals(a, cx, cy - 8, 64, 1)
    b.crystals(a, cx - 30, cy, 22, -1)
    b.crystals(a, cx + 32, cy + 2, 26, 1)
    for r, h, col in [(13, 20, N0), (11, 18, Q1), (8, 14, Q2), (5, 10, Q3), (2, 5, Q5)]:
        b.gem(a, cx, cy - 62, r, h, col)
    b.sparkle(a, cx, cy - 62, 5, b.W)
    for x0, y0, bend, r in [(-56, 2, -16, 11), (58, 4, 14, 11)]:
        strand(x0, y0, bend, r, True)
    for u, w in [(cx - 40, cy - 90), (cx + 44, cy - 70), (cx - 20, cy - 118), (cx + 30, cy - 104)]:
        b.sparkle(a, u, w, 2, Q4)
    return cut(a, cx, cy)


def thorn_core_broken(seed):
    """GHÉP TẠM: Lõi Gai đã vỡ (sau khi thắng): đế tối, gốc rễ cụt b.thorn (bậc xa, xỉn màu), mảnh b.crystals nhỏ."""
    rng.seed(seed)
    a = Art((150, 80))
    cx, cy = 75, 60
    a.oval(cx, cy + 2, 56, 13, N2)
    a.oval(cx, cy + 3, 44, 9, N1)
    for x0, d in [(-40, 1), (38, -1), (-14, 1), (18, -1)]:
        b.thorn(a, [(cx + x0, cy + 4, 7), (cx + x0 + d * 8, cy - 14, 5), (cx + x0 + d * 16, cy - 22, 2)],
                [(.5, d, 6)], distant=True)
    for x0, y0, h in [(-26, 6, 12), (4, 2, 16), (30, 8, 10), (-46, 12, 8), (48, 12, 8), (14, 14, 7)]:
        b.crystals(a, cx + x0, cy + y0, h, rng.choice((-1, 1)))
    return cut(a, cx, cy)


def root_pillar(seed, flip=False):
    """GHÉP TẠM: trụ rễ hai bên Hành Lang Gai (khớp collider tròn r 1,3 m): ba rễ b.thorn xoắn vươn lên ~4 m, ngọn tỏa
    gai, chân có ụ đất tối và b.crystals. `flip` lật ngang cho trụ phía đông."""
    rng.seed(seed)
    a = Art((130, 176))
    cx, cy = 65, 156
    a.oval(cx, cy + 2, 46, 12, N2)
    a.oval(cx, cy + 3, 36, 9, N1)
    for i, (x0, phase, r) in enumerate([(-20, 0.0, 10), (20, 2.1, 10), (0, 4.2, 11)]):
        knots = []
        for j in range(7):
            t = j / 6
            knots.append((round(cx + x0 * (1 - t * .7) + math.sin(phase + t * 5) * 9), round(cy - 6 - t * 124),
                          max(2, round(r - t * 5))))
        b.thorn(a, knots, [(f / 9, rng.choice((-1, 1)), rng.randint(6, 10)) for f in range(1, 9)], shine=(i == 2))
    for d in (-1, 1):
        b.thorn(a, [(cx, cy - 126, 6), (cx + d * 18, cy - 142, 4), (cx + d * 34, cy - 146, 2), (cx + d * 44, cy - 140, 0)],
                [(.4, d, 7), (.7, -d, 6)], shine=d > 0)
    b.crystals(a, cx - 28, cy + 4, 20, -1)
    b.crystals(a, cx + 26, cy + 6, 15, 1)
    b.sparkle(a, cx + 30, cy - 120, 2, Q4)
    img, ax, ay = cut(a, cx, cy)
    if flip:
        img = img.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
        ax = img.width - 1 - ax
    return img, ax, ay


# ------------------------------------------------------------------------
# Thềm Rễ: phiến đá nghỉ, Gờ Đá phụ (T-128), bậc Ốc dựng, đá vụn, Hạt Mưa.
def flagstones(a, R, pts):
    """GHÉP TẠM: phiến đá phẳng lát quanh chỗ nghỉ (bước qua được): bóng N1, mặt N4, viền sáng N6 như mặt b.boulder."""
    for x, z, r in pts:
        cx, cy = R.tx(x), R.ty(z)
        rx, ry = round(r * R.PPM_X), max(3, round(r * R.PPM_Z * .55))
        pts_ = []
        for k in range(9):
            ang = k * 2 * math.pi / 9 + rng.random() * .3
            pts_.append((round(cx + math.cos(ang) * rx * (.85 + rng.random() * .2)),
                         round(cy + math.sin(ang) * ry * (.85 + rng.random() * .2))))
        a.poly(N1, *[(u + 1, w + 2) for u, w in pts_])
        a.poly(N5, *pts_, edge=N2)
        a.line(N7, *[p_ for p_ in pts_ if p_[1] <= cy][:4])
        a.line(N4, cx - rx // 3, cy + 1, cx + rx // 4, cy + 1)
        if rng.random() < .5:
            a.line(N6, cx - rx // 2, cy - 1, cx - rx // 5, cy - 2)


def stone_ledge(R, box, h, seed):
    """GHÉP TẠM: Gờ Đá phụ (T-128) đúng mặt gờ (x, z, w, d) cao h: mặt trên rock_floor sáng (nét b.rock_floor), mặt nam
    b.floor_face, viền đá b.boulder nhỏ theo các vật cản mép gờ (chừa lối bậc ở giữa mép nam), rễ vắt mặt tây, tinh thể
    góc sau. Điểm chân: giữa mép nam ở mặt sàn."""
    rng.seed(seed)
    x, z, w, d = box
    x0, x1, z0, z1 = x - w/2, x + w/2, z - d/2, z + d/2
    l, r = R.tx(x0), R.tx(x1)
    top, front, foot = R.ty(z0, h), R.ty(z1, h), R.ty(z1)
    pad = 26
    a = Art((r - l + 2*pad, foot - top + 2*pad))
    ox, oy = l - pad, top - pad
    L_, R_, T_, F_, B_ = pad, r - l + pad, top - oy, front - oy, foot - oy
    jag = lambda k=2: rng.randint(-k, k)
    back = [(L_, T_ + 2)] + [(u, T_ + jag(1)) for u in range(L_ + 10, R_ - 6, 14)] + [(R_, T_ + 2)]
    edge = [(L_ + jag(1), F_ - 2)] + [(u, F_ + jag(1)) for u in range(L_ + 8, R_ - 4, 12)] + [(R_ + jag(1), F_ - 2)]
    b.floor_face(a, edge, B_ - F_)
    for u, w_ in edge:   # khép chân mặt gờ xuống đúng mặt sàn
        a.box(u - 6, B_ - 8, u + 6, B_ - 1, N1)
    a.line(N0, edge[0][0], B_, edge[-1][0], B_)
    a.poly(N1, (L_ - 4, B_), (L_, B_ - 4), (L_, B_ + 2))
    rock_floor(a, back, edge, False)
    # Mặt gờ cao hơn sàn nên sáng hơn một bậc (như mặt trên gờ của b.grotto): đổi bậc màu trong vùng mặt trên.
    mask = Image.new('L', a.im.size)
    ImageDraw.Draw(mask).polygon([*back, *reversed(edge)], fill=255)
    lit = recolour(a.im, {N2: N3, N3: N4, N4: N5, N5: N6, N6: N7})
    a.im.paste(lit, (0, 0), mask)
    a.line(N7, *back)
    a.line(N6, back[0], edge[0])
    a.line(N6, back[-1], edge[-1])
    a.line(N7, *edge)
    a.line(N0, (L_ - 1, T_ + 2), (L_ - 1, B_))
    a.line(N0, (R_ + 1, T_ + 2), (R_ + 1, B_))
    # Vài hòn đá ở góc gờ (b.boulder), chừa lối bậc 1,6 m giữa mép nam.
    for u, v, rr in [(L_ + 6, T_ + 4, 4), (R_ - 7, T_ + 5, 5), (L_ + 5, F_ - 6, 4), (R_ - 6, F_ - 5, 3), (L_ + 16, T_ + 3, 3)]:
        b.boulder(a, u, v, rr, lit=True)
    # Rễ gai vắt qua mặt tây xuống sàn; tinh thể ở góc sau.
    b.thorn(a, [(L_ + 14, T_ - 6, 6), (L_ + 4, T_ + 20, 5), (L_ - 4, F_ + 6, 4), (L_ - 10, B_ + 4, 1)],
            [(.3, -1, 7), (.6, 1, 6), (.85, -1, 5)], shine=True)
    b.crystals(a, R_ - 10, T_ + 6, 16, 1)
    b.crystals(a, L_ + 24, T_ + 4, 11, -1)
    b.crystals(a, R_ + 4, B_ + 2, 14, 1)
    foot_x, foot_y = R.tx(x) - ox, R.ty(z1) - oy
    return cut(a, foot_x, foot_y)


def ledge_steps(R, steps, seed):
    """GHÉP TẠM: bậc đá Ốc dựng lên Gờ Đá (kiểu bậc của b.gate / stairs_down): mỗi bậc mặt trên N4 viền N5, mặt nam N3,
    viền mực N0; vết nhớt hồng của Ốc (Q). `steps`: [(x, z, w, d, h)] chép từ dữ liệu gờ của vùng. Điểm chân: giữa mép
    nam của bậc nam nhất, ở mặt sàn."""
    rng.seed(seed)
    l = min(R.tx(sx - sw/2) for sx, sz, sw, sd, sh in steps)
    r = max(R.tx(sx + sw/2) for sx, sz, sw, sd, sh in steps)
    top = min(R.ty(sz - sd/2, sh) for sx, sz, sw, sd, sh in steps)
    last = max(steps, key=lambda t: t[1])
    foot = R.ty(last[1] + last[3]/2)
    pad = 6
    a = Art((r - l + 2*pad, foot - top + 2*pad))
    ox, oy = l - pad, top - pad
    for sx, sz, sw, sd, sh in sorted(steps, key=lambda t: t[1]):
        u0, u1 = R.tx(sx - sw/2) - ox, R.tx(sx + sw/2) - ox
        t0, t1, ft = R.ty(sz - sd/2, sh) - oy, R.ty(sz + sd/2, sh) - oy, R.ty(sz + sd/2) - oy
        a.box(u0 - 1, t0 - 1, u1 + 1, ft, N0)
        a.box(u0, t1, u1, ft - 1, N3)
        a.box(u0, t1, u1, t1 + 1, N2)
        a.line(N1, u0, ft - 1, u1, ft - 1)
        for k in range(u0 + 6, u1 - 3, 13):
            a.line(N2, k, t1 + 3, k, ft - 3)
        a.box(u0, t0, u1, t1 - 1, N4)
        a.line(N5, u0, t0, u1, t0)
        a.line(N6, u0 + 2, t0 + 1, u0 + 9, t0 + 1)
        a.line(N6, u1 - 10, t0 + 1, u1 - 3, t0 + 1)
        for _ in range(3):
            k, m = rng.randint(u0 + 3, u1 - 6), rng.randint(t0 + 3, t1 - 3)
            a.line(N3, k, m, k + rng.randint(2, 4), m)
        # Vết nhớt Ốc để lại khi dựng bậc.
        k = rng.randint(u0 + 8, u1 - 14)
        a.line(Q0, k, t1 - 2, k + 7, t1 - 3)
        a.dot(k + 3, t1 - 3, Q2)
    return cut(a, R.tx(last[0]) - ox, foot - oy)


def rubble(seed):
    """GHÉP TẠM: đống đá vụn dưới mép gờ chỗ sẽ dựng bậc (b.boulder chồng nhau), một tia hồng mời Ốc dựng bậc."""
    rng.seed(seed)
    a = Art((70, 34))
    cx, cy = 35, 26
    a.oval(cx, cy + 2, 26, 6, N1)
    for dx, dy, rr in [(-16, 0, 5), (14, 1, 6), (-4, -6, 7), (8, -9, 4), (-12, -10, 3), (20, -4, 3), (0, 2, 4)]:
        b.boulder(a, cx + dx, cy + dy, rr, lit=dx < 0)
    b.sparkle(a, cx + 2, cy - 18, 2, Q4)
    return cut(a, cx, cy)


def rain_glint(seed):
    """GHÉP TẠM: Hạt Mưa trên mặt gờ (phần thưởng của gờ): giọt b.gem vàng ấm (màu đèn manh mối) và b.sparkle."""
    rng.seed(seed)
    a = Art((26, 30))
    cx, cy = 13, 26
    a.oval(cx, cy, 6, 2, N1)
    for rr, hh, col in [(5, 8, N0), (4, 7, b.G), (3, 5, b.Y), (1, 3, b.I)]:
        b.gem(a, cx, cy - 8, rr, hh, col)
    b.sparkle(a, cx + 6, cy - 18, 3, b.W, b.Y)
    b.sparkle(a, cx - 7, cy - 12, 2, b.S)
    return cut(a, cx, cy)


# ------------------------------------------------------------------------
# Lòng Rễ: vách rễ sau lưng boss, ổ rễ của Mẹ Rễ Ngược (hình boss: chờ T-162), Nhạn bị rễ trói.
T093 = ROOT / 'docs' / 'art' / 'proposals' / 'T-093-hang-re-gai'
FLESH = (b.D, c.WINE, b.RED, b.P)   # thịt rễ: D, RED, P của B và WINE của C (bảng 'do' của GLOW_BANDS)


def flesh_veins(a, pts, seed):
    """GHÉP TẠM: gân thịt rễ đỏ (theo nét gân hồng của `veins`, đổi sang FLESH) nối các điểm."""
    rng.seed(seed)
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        mid = ((x0 + x1) // 2 + rng.randint(-6, 6), (y0 + y1) // 2 + rng.randint(-4, 4))
        a.line(FLESH[0], (x0 + 1, y0), (mid[0] + 1, mid[1]), (x1 + 1, y1))
        a.line(FLESH[1], (x0, y0), mid, (x1, y1))
        a.dot(*mid, FLESH[2])


def root_wall(R, x0, x1, z0, z1, height, seed):
    """GHÉP TẠM: vách rễ sau lưng boss (khớp collider hộp suốt bề ngang phòng): khối tối N0/N1 từ chân z1 lên cao
    `height`, rễ b.thorn lớn mọc từ chân vươn lên vách bắc, rễ ngang đan qua, gân thịt rễ đỏ, b.crystals ở chân."""
    rng.seed(seed)
    l, r = R.tx(x0), R.tx(x1)
    top, foot = R.ty(z0, height), R.ty(z1)
    pad = 30
    a = Art((r - l + 2*pad, foot - top + 2*pad))
    ox, oy = l - pad, top - pad
    L_, R_, T_, B_ = pad, r - l + pad, top - oy, foot - oy
    jag = lambda k=4: rng.randint(-k, k)
    crest = [(L_ - 4, B_)] + [(u, T_ + 10 + jag(8)) for u in range(L_, R_ + 1, 18)] + [(R_ + 4, B_)]
    a.poly(N1, *crest)
    a.poly(N0, *[(u, w + 14) for u, w in crest[1:-1]], (R_ + 4, B_), (L_ - 4, B_))
    # Rễ ngang đan qua (bậc xa, tối) rồi rễ lớn vươn lên (bậc gần, bắt sáng).
    for k in range(3):
        y = T_ + 24 + k * (B_ - T_ - 30) // 3
        knots = [(u, y + jag(6), 7 - k) for u in range(L_ - 10, R_ + 20, 60)]
        b.thorn(a, knots, [(f / 14, rng.choice((-1, 1)), rng.randint(5, 8)) for f in range(1, 14)], distant=True)
    xs = list(range(L_ + 20, R_ - 10, 46))
    for i, u in enumerate(xs):
        lean = rng.choice((-1, 1)) * rng.randint(6, 18)
        knots = [(u + jag(3), B_ + 4, 12), (u + lean // 3, B_ - (B_ - T_) // 3, 10), (u + lean, T_ + 16, 7),
                 (u + lean + jag(10), T_ - 10, 4), (u + lean + jag(14), T_ - 26, 1)]
        b.thorn(a, knots, [(f / 6, rng.choice((-1, 1)), rng.randint(8, 12)) for f in range(1, 6)], shine=(i % 3 == 0))
    for i in range(0, len(xs) - 1, 2):
        flesh_veins(a, [(xs[i] + 6, B_ - 20 + jag(6)), (xs[i + 1] - 6, B_ - 34 + jag(8)), (xs[i + 1] + 10, B_ - 14)],
                    seed + i)
    for u in range(L_ + 30, R_ - 20, 90):
        b.crystals(a, u + jag(10), B_ + 2, rng.randint(14, 24), rng.choice((-1, 1)))
    return cut(a, R.tx((x0 + x1) / 2) - ox, R.ty(z1) - oy)


def nhan_palette():
    """Bảng 'Nhạn' của T-093 B (người dùng chọn): lục thẫm → lục sáng, vàng băng tay, da, tóc bạc kem, xám tóc."""
    import json
    return json.loads((T093 / 'b-bang-mau.json').read_text(encoding='utf-8'))['nhom']['Nhạn']


def nhan_cocoon(seed):
    """GHÉP TẠM: Nhạn bị rễ trói (chỉ khi chưa có cờ nhan-duoc-cuu), cỡ người như Nhà Chinh Phục: kén rễ b.thorn quấn
    chéo, khe giữa các vòng rễ lộ áo choàng lục và băng tay vàng, đầu cúi lộ tóc bạc búi cao (bảng 'Nhạn' của T-093 B;
    hình Nhạn T-093 B nhỏ hơn lưới nhân vật T-161 nên không dán, chờ T-162 vẽ), viền thịt rễ đỏ tách kén khỏi vách."""
    rng.seed(seed)
    n0, n1, n2, n3, gold, skin, hair, grey = nhan_palette()
    a = Art((120, 150))
    cx, cy = 60, 136
    a.oval(cx, cy + 2, 32, 7, N1)
    for d in (-1, 1):   # rễ phía sau kén bám lên vách
        b.thorn(a, [(cx + d * 10, cy - 70, 7), (cx + d * 26, cy - 96, 5), (cx + d * 34, cy - 118, 3), (cx + d * 38, cy - 140, 1)],
                [(.3, d, 7), (.6, -d, 6)], shine=True)
    body = [(cx - 22, cy), (cx - 27, cy - 28), (cx - 23, cy - 54), (cx - 15, cy - 68), (cx + 15, cy - 68), (cx + 23, cy - 54),
            (cx + 27, cy - 28), (cx + 22, cy)]
    a.poly(FLESH[0], *[(u + (2 if u > cx else -2), w - (0 if w == cy else 2)) for u, w in body])
    a.poly(N1, *body, edge=FLESH[1])
    # Người trong kén: áo choàng lục (tối → sáng từ phải qua trái như nguồn sáng của B), băng tay vàng.
    cloak = [(cx - 16, cy - 6), (cx - 19, cy - 34), (cx - 14, cy - 60), (cx + 14, cy - 60), (cx + 19, cy - 34), (cx + 16, cy - 6)]
    a.poly(n1, *cloak, edge=n0)
    a.poly(n2, (cx - 14, cy - 8), (cx - 17, cy - 34), (cx - 12, cy - 58), (cx - 2, cy - 58), (cx - 4, cy - 30), (cx - 6, cy - 8))
    a.line(n3, cx - 13, cy - 56, cx - 16, cy - 34, cx - 13, cy - 12)
    a.box(cx + 10, cy - 40, cx + 15, cy - 38, gold)
    a.line(skin, cx + 11, cy - 41, cx + 14, cy - 41)
    # Đầu cúi: tóc bạc kem búi cao, xám ở mép tối, một vệt da dưới tóc.
    a.oval(cx + 1, cy - 77, 6, 5, N0)
    a.oval(cx, cy - 66, 10, 8, N0)
    a.oval(cx, cy - 66, 9, 7, grey)
    a.oval(cx - 1, cy - 67, 8, 6, hair)
    a.oval(cx + 1, cy - 77, 5, 4, grey)
    a.oval(cx, cy - 78, 4, 3, hair)
    a.line(grey, cx + 3, cy - 64, cx + 7, cy - 66)
    a.line(skin, cx - 4, cy - 60, cx + 3, cy - 60)
    # Rễ quấn chéo quanh kén (chừa khe lộ áo), dưới cằm Nhạn.
    for k, (y0, d) in enumerate([(cy - 2, 1), (cy - 18, -1), (cy - 34, 1), (cy - 49, -1)]):
        b.thorn(a, [(cx - d * 29, y0, 6), (cx - d * 10, y0 - 5, 7), (cx + d * 10, y0 - 9, 6), (cx + d * 28, y0 - 13, 3)],
                [(.3, -1, 7), (.55, 1, 6), (.8, -1, 6)], shine=True)
    flesh_veins(a, [(cx - 16, cy - 8), (cx - 6, cy - 24), (cx + 14, cy - 40)], seed + 1)
    b.crystals(a, cx - 27, cy + 2, 20, -1)
    b.crystals(a, cx + 29, cy + 4, 16, 1)
    b.sparkle(a, cx + 20, cy - 80, 2, b.P)
    return cut(a, cx, cy)


def boss_nest(seed):
    """GHÉP TẠM: ổ rễ của Mẹ Rễ Ngược ở điểm gặp (hình boss chờ T-162): rễ b.thorn tỏa từ tâm bò sát sàn, vòng gai
    vươn lên quanh tim thịt rễ đỏ phát sáng (b.gem bảng FLESH). Chỉ hiện khi chưa thắng boss."""
    rng.seed(seed)
    a = Art((260, 150))
    cx, cy = 130, 112
    a.oval(cx, cy + 2, 96, 24, N1)
    a.oval(cx, cy + 3, 70, 16, N0)
    a.oval(cx, cy, 30, 8, b.D)
    for k in range(10):
        ang = k * 2 * math.pi / 10 + .2
        ex, ey = round(cx + math.cos(ang) * 120), round(cy + math.sin(ang) * 32)
        mx, my = round(cx + math.cos(ang + .25) * 64), round(cy + math.sin(ang + .25) * 18)
        b.thorn(a, [(cx, cy, 9), (mx, my, 7), (ex, ey, 1)], [(.4, rng.choice((-1, 1)), 7), (.7, rng.choice((-1, 1)), 6)],
                shine=(k % 3 == 0))
    for k in range(7):
        ang = k * 2 * math.pi / 7 + .5
        bx, by = round(cx + math.cos(ang) * 40), round(cy + math.sin(ang) * 11)
        tip = (round(cx + math.cos(ang) * 26), cy - 62 - rng.randint(0, 22))
        b.thorn(a, [(bx, by + 2, 8), (round((bx + tip[0]) / 2 + math.cos(ang) * 10), round((by + tip[1]) / 2), 6), (*tip, 1)],
                [(.35, 1, 8), (.6, -1, 7), (.85, 1, 5)], shine=(k % 2 == 1))
    for r_, h_, col in [(14, 18, N0), (12, 16, FLESH[0]), (9, 12, FLESH[1]), (6, 9, FLESH[2]), (3, 5, FLESH[3])]:
        b.gem(a, cx, cy - 22, r_, h_, col)
    b.sparkle(a, cx, cy - 22, 4, b.PEACH)
    for u, w in [(cx - 60, cy - 30), (cx + 64, cy - 24), (cx - 24, cy - 76), (cx + 30, cy - 70)]:
        b.sparkle(a, u, w, 2, b.P)
    return cut(a, cx, cy)


def boss_nest_withered(seed):
    """GHÉP TẠM: ổ rễ đã tàn sau khi thắng boss (rễ rút): rễ cụt b.thorn bậc xa, tim tắt, mảnh tinh thể nhỏ."""
    rng.seed(seed)
    a = Art((240, 100))
    cx, cy = 120, 70
    a.oval(cx, cy + 2, 90, 20, N1)
    a.oval(cx, cy + 3, 60, 13, N0)
    for k in range(8):
        ang = k * 2 * math.pi / 8 + .3
        ex, ey = round(cx + math.cos(ang) * 70), round(cy + math.sin(ang) * 18)
        b.thorn(a, [(cx, cy, 7), (ex, ey, 1)], [(.5, rng.choice((-1, 1)), 5)], distant=True)
    for x0, d in [(-30, 1), (28, -1), (-8, 1)]:
        b.thorn(a, [(cx + x0, cy, 6), (cx + x0 + d * 6, cy - 16, 4), (cx + x0 + d * 12, cy - 24, 1)], [(.5, d, 5)], distant=True)
    b.gem(a, cx, cy - 6, 6, 8, N2)
    b.gem(a, cx, cy - 6, 4, 5, b.D)
    for x0, y0, h in [(-50, 8, 10), (46, 10, 12), (-16, 14, 8), (20, 16, 7)]:
        b.crystals(a, cx + x0, cy + y0, h, rng.choice((-1, 1)))
    return cut(a, cx, cy)
