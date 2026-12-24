"""T-153 · Người, pet, Đài Lửa, Lõi Gai, ổ boss, Nhạn, bảng tên của atlas phòng Hang Rễ Gai, chờ Codex vẽ lại ở T-162
(scripts/pixel/xuat-phong-mau.py nhập module này; cảnh vật vẽ ở ham_nguc.py).

Nguồn hình (không dùng asset ngoài, không đọc ảnh nào ngoài nét Codex trong repo):
- Hàm vẽ của Codex trong docs/art/proposals/T-161-pixel-net/b-build.py (B, lưới 320×180) và c-build.py (C, 480×270),
  dùng nguyên. Hình B giữ nguyên lưới texel (một texel B = một texel của khung 480×270), không phóng lẻ.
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

from PIL import Image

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
    hops = (0, 2, 4)                             # GHÉP TẠM: khung nảy = nguyên hình dời lên
    fw, fh = owl.width, owl.height + hops[-1]
    frames = []
    for img in (owl, owl.transpose(Image.Transpose.FLIP_LEFT_RIGHT)):
        for up in hops:
            f = Image.new('RGBA', (fw, fh))
            f.paste(img, (0, hops[-1] - up))
            frames.append(f)
    sheet, s = sheet_of(frames, fw // 2, fh - 2)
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
# Bảng tên phòng.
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
# Đài Lửa Tinh, Lõi Gai.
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


# ------------------------------------------------------------------------
# Thềm Rễ: Hạt Mưa.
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
# Lòng Rễ: ổ rễ của Mẹ Rễ Ngược (hình boss: chờ T-162), Nhạn bị rễ trói.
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
