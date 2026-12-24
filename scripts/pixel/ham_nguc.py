"""T-164 · Cảnh hang kiểu C · Hầm ngục đuốc lửa (người dùng chọn 2026-12-24): bộ nét vẽ và năm phòng của Hang Rễ Gai.

scripts/pixel/xuat-phong-mau.py gọi `ROOMS[<phòng>]()` để lấy các lớp ảnh. Không đọc ảnh ngoài. Mỗi texel là một mã:
vật liệu × 8 + bậc sáng (0 tối … 7 sáng). Đèn chỉ dời bậc và đổi sắc (ấm, hồng, ngọc) nên mọi thứ dưới đuốc cùng sáng
lên mà vẫn đúng bảng màu. Tọa độ theo `roomProjection` (src/render/pixel/project.ts): 32 texel/m ngang, 24 sâu, 32 cao.
"""
import math

import numpy as np
from PIL import Image, ImageDraw

LEFT, TOP = 64, 112
CLEAR = 255                     # mã "trống" của lớp vật
W = H = 0                       # cỡ ảnh phòng đang vẽ (setup)
YY = XX = JIT = None


def setup(w_m, d_m):
    """Đặt cỡ phòng (mét) cho mọi hàm vẽ."""
    global W, H, YY, XX, JIT
    W, H = 64 + w_m*32 + 64, 112 + d_m*24 + 48
    YY, XX = np.mgrid[0:H, 0:W]
    g = np.random.default_rng(77)
    JIT = np.kron(g.random((H//2+1, W//2+1)), np.ones((2, 2)))[:H, :W] - .5     # rìa ánh sáng gãy theo cụm 2 texel


def tx(x):
    return LEFT + round(x * 32)


def ty(z, y=0.0):
    return TOP + round(z * 24) - round(y * 32)


RAMPS = {
    'gach': '1c1230 35203f 56304a 7f4752 a8665a cf8f62 eebb7c ffe6ac',     # gạch sa thạch ấm
    'phien': '241637 40284f 614060 87586a ad7770 d09b7c ecc494 ffe8bc',    # phiến lát hồng đất
    'tim': '140c25 291a3f 43295e 60407c 805a98 a57db6 cda8d6 f0d8f0',      # đá tím
    'da': '0d0918 1b1230 302146 4a345c 684d74 8c6c8e b897ae e6cfd6',       # đá hầm sẫm
    're': '150b1e 2b172f 49273f 6c3b47 91564e b87c5b dda873 f8d79b',       # rễ, gỗ
    'dat': '1e122b 392237 583641 7c4e48 a16e52 c79464 e5bb80 fce4ac',      # đất
    'la': '241140 42205f 682f88 9044ab b862c8 da8adf f2b8ee ffe4fa',       # lá tím
    'san': '33112f 5e1a3d 902a49 c44550 ee6a58 ff9a6c ffc88c fff0c0',      # lá san hô
    'reu': '12202a 1c3934 2d583a 4b7e3c 79a73f a9cb4e d8e86e f8f8b2',      # rêu
    'nuoc': '0f2636 13474c 17705f 209b76 3cc48e 78e4ae baf7cf f4fff0',     # nước ngọc
    'vang': '2b1526 562829 8b4b29 c27b2b eaae3a ffd75c fff0a0 fffce0',     # đồng vàng
    'vai': '280d26 4f1431 7c1d39 ad2c40 d74b4b f27b60 ffb18a ffe2c2',      # vải đỏ
    'ngoc': '380a36 6c1250 a61b6a dc2f88 ff5aa5 ff92c4 ffc8e0 fff4fb',     # tinh thể hồng
    'nam': '2f1233 5c2045 97324c d2503f f7803e ffad4e ffd873 fff6c4',      # nấm cam
    'xuong': '2a1c38 4a3650 74586a a08182 c8aa9a e6d0b4 f8ecd0 fffdf0',    # xương, sứ
}
NAMES = list(RAMPS)
ID = {n: i for i, n in enumerate(NAMES)}
BASE = np.array([[[int(h[i:i+2], 16) for i in (0, 2, 4)] for h in RAMPS[n].split()] for n in NAMES], float)


def tinted(k):
    """Bảng màu dưới ánh ấm / hồng / ngọc: kéo bậc giữa về màu đèn, giữ bậc tối."""
    mul, add = {'am': ((1.10, .93, .70), (26, 8, -6)), 'hong': ((1.08, .80, 1.02), (22, 0, 18)), 'ngoc': ((.80, 1.06, .95), (0, 16, 8))}[k]
    f = np.array([.25, .5, .8, 1, 1, .9, .6, .3])[None, :, None]
    t = BASE * np.array(mul) + np.array(add)
    return np.clip(BASE * (1-f) + t * f, 0, 255)


_T = [tinted(k) for k in ('am', 'hong', 'ngoc')]
LUT = np.stack([BASE, *_T, *[BASE*.5+t*.5 for t in _T]]).round().astype(np.uint8)   # [sắc, vật liệu, bậc]


def code(m, l):
    return ID[m] * 8 + int(max(0, min(7, l)))


class Layer:
    """Một lớp vẽ theo mã. `d` là ImageDraw trên ảnh mã."""

    def __init__(self, seed=0, fill=CLEAR):
        self.im = Image.new('L', (W, H), fill)
        self.d = ImageDraw.Draw(self.im)
        self.r = np.random.default_rng(seed)

    def ri(self, a, b):
        return int(self.r.integers(a, max(a, b) + 1))

    def box(self, x, y, u, v, m, l):
        if u >= x and v >= y:
            self.d.rectangle((round(x), round(y), round(u), round(v)), code(m, l))

    def poly(self, m, l, *p):
        self.d.polygon([(round(x), round(y)) for x, y in p], code(m, l))

    def line(self, m, l, *p, w=1):
        self.d.line([(round(x), round(y)) for x, y in p], code(m, l), w)

    def oval(self, x, y, rx, ry, m, l):
        self.d.ellipse((round(x-rx), round(y-ry), round(x+rx), round(y+ry)), code(m, l))

    def ring(self, x, y, rx, ry, m, l, w=1):
        self.d.ellipse((round(x-rx), round(y-ry), round(x+rx), round(y+ry)), None, code(m, l), w)

    def dot(self, x, y, m, l):
        self.d.point((round(x), round(y)), code(m, l))

    def arr(self):
        return np.array(self.im)

    def put(self, a):
        self.im = Image.fromarray(a.astype(np.uint8))
        self.d = ImageDraw.Draw(self.im)

    def shade(self, mask, k):
        """Dời bậc sáng của các texel trong mặt nạ (bóng đổ, viền sáng)."""
        a = self.arr().astype(int)
        ok = mask & (a != CLEAR)
        l = np.clip(a % 8 + k, 0, 7)
        a[ok] = (a // 8 * 8 + l)[ok]
        self.put(a)

    def over(self, other):
        a, o = self.arr(), other.arr()
        a[o != CLEAR] = o[o != CLEAR]
        self.put(a)


def noise(seed, cell, w=0, h=0):
    """Nhiễu trị 0..1, nội suy trơn giữa các nút cách `cell` texel."""
    w, h = w or W, h or H
    g = np.random.default_rng(seed).random((h//cell+3, w//cell+3))
    y, x = np.mgrid[0:h, 0:w] / cell
    i, j = y.astype(int), x.astype(int)
    fy, fx = y-i, x-j
    fy, fx = fy*fy*(3-2*fy), fx*fx*(3-2*fx)
    return (g[i, j]*(1-fx)+g[i, j+1]*fx)*(1-fy)+(g[i+1, j]*(1-fx)+g[i+1, j+1]*fx)*fy


def curve(pts, n=26):
    """Catmull-Rom qua các nút (x, y, bán kính)."""
    p = [pts[0], *pts, pts[-1]]
    out = []
    for i in range(1, len(p)-2):
        a, b, c, d = (np.array(q, float) for q in p[i-1:i+3])
        for t in np.linspace(0, 1, n, endpoint=False):
            out.append(.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    out.append(np.array(pts[-1], float))
    return np.array(out)


def root(L, pts, m='re', base=3, thorns=0):
    """Rễ tròn khối: sáng mép trên trái, thớ vỏ chạy dọc, mắt gỗ, gai tinh thể."""
    c = curve(pts)
    rmax = c[:, 2].max()
    x0, x1 = int(max(0, c[:, 0].min()-rmax-3)), int(min(W-1, c[:, 0].max()+rmax+3))
    y0, y1 = int(max(0, c[:, 1].min()-rmax-3)), int(min(H-1, c[:, 1].max()+rmax+3))
    if x1 <= x0 or y1 <= y0:
        return
    tan = np.gradient(c[:, :2], axis=0)
    tan /= np.maximum(1e-6, np.hypot(tan[:, 0], tan[:, 1]))[:, None]
    yy, xx = np.mgrid[y0:y1+1, x0:x1+1]
    best = np.full(xx.shape, 9.)
    idx = np.zeros(xx.shape, int)
    for k, (cx, cy, r) in enumerate(c):
        q = np.hypot(xx-cx, yy-cy) / max(r, .6)
        s = q < best
        best[s], idx[s] = q[s], k
    r = np.maximum(c[idx, 2], .6)
    dx, dy = xx-c[idx, 0], yy-c[idx, 1]
    side = (dx*-tan[idx, 1] + dy*tan[idx, 0]) / r            # −1..1 ngang thân
    lit = side * (tan[idx, 1]*.55 - tan[idx, 0]*.83) + np.sqrt(np.clip(1-side**2, 0, 1))*.35-.1
    along = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(c[:, :2], axis=0).T))])[idx]
    seed = L.ri(0, 9999)
    ph = np.sin(along*.09+seed)*.35
    grain = np.sin((side*2.6+ph)*math.pi*(1+r/9))
    lev = base + lit*2.3 + np.where(grain > .72, -1.2, np.where(grain < -.86, .7, 0)) * (r > 3)
    a = L.arr()
    sub = a[y0:y1+1, x0:x1+1]
    sub[(best <= 1+1.3/r) & (best > 1)] = code(m, 0)
    ok = best <= 1
    sub[ok] = (ID[m]*8 + np.clip(np.round(lev), 1, 7).astype(int))[ok]
    L.put(a)
    for k in range(thorns):
        i = int((k+.6)/thorns*(len(c)-2))
        s = 1 if (k+seed) % 2 else -1
        cx, cy, rr = c[i]
        n = np.array([-tan[i, 1], tan[i, 0]])*s
        t = tan[i]
        ln = 4+rr*.8
        p = np.array([cx, cy])+n*rr*.7
        tip = p+n*ln+t*2
        L.poly('ngoc', 1, p-t*3-n, p+t*3-n, tip)
        L.line('ngoc', 4, p-t*1, tip)
        L.dot(*tip, 'ngoc', 6)


def crystal(L, x, y, h, n=5, spread=1.0, m='ngoc'):
    """Cụm tinh thể: lăng trụ ba mặt, đỉnh vát, chân đá sẫm."""
    w = max(2, h/6)
    L.oval(x, y+1, w*3.2, w*1.1, 'tim', 1)
    ks = sorted(range(n), key=lambda i: -abs(i-(n-1)/2))
    for i in ks:
        k = (i-(n-1)/2)/max(1, (n-1)/2)
        hh = h*(1-abs(k)*.55)*(1-.12*L.r.random())
        r = max(1.5, w*(1-abs(k)*.35))
        bx = x+k*w*2.2*spread
        by = y+abs(k)*w*.3
        lean = k*h*.38*spread
        tx_, ty_ = bx+lean, by-hh
        s = .74
        ax, ay = bx+lean*s, by-hh*s
        L.poly(m, 0, (bx-r-1, by+1), (ax-r-1, ay), (tx_, ty_-1), (ax+r+1, ay), (bx+r+1, by+1))
        L.poly(m, 5, (bx-r, by), (ax-r, ay), (tx_, ty_), (ax-r*.2, ay+2), (bx-r*.2, by))
        L.poly(m, 3, (bx-r*.2, by), (ax-r*.2, ay+2), (tx_, ty_), (ax+r*.5, ay+1), (bx+r*.5, by))
        L.poly(m, 2, (bx+r*.5, by), (ax+r*.5, ay+1), (tx_, ty_), (ax+r, ay), (bx+r, by))
        L.line(m, 7, (ax-r, ay), (tx_, ty_))
        if r > 2:
            L.line(m, 6, (bx-r*.2, by-hh*.15), (ax-r*.2, ay+2))
        L.line(m, 1, (bx-r, by), (bx+r, by))


def lit(L, lights, ambient=0., rim=None):
    """Mã → ảnh RGBA dưới các đèn. lights: (x, y, bán kính, sắc 1 ấm/2 hồng/3 ngọc, cường độ)."""
    a = L.arr().astype(int)
    P = np.full((H, W), float(ambient))
    tint = np.zeros((H, W), int)
    best = np.full((H, W), .22)
    for x, y, r, k, s in lights:
        x0, x1, y0, y1 = max(0, int(x-r)), min(W, int(x+r)+1), max(0, int(y-r*.8)), min(H, int(y+r*.8)+1)
        if x1 <= x0 or y1 <= y0:
            continue
        g = np.clip(1-np.hypot(XX[y0:y1, x0:x1]-x, (YY[y0:y1, x0:x1]-y)*1.28)/r, 0, 1)**.85 * s
        P[y0:y1, x0:x1] += g
        q = g+JIT[y0:y1, x0:x1]*.09
        sel = q > best[y0:y1, x0:x1]
        best[y0:y1, x0:x1][sel] = q[sel]
        tint[y0:y1, x0:x1][sel] = k
    m, l = np.minimum(a//8, len(NAMES)-1), a % 8
    tint[(tint > 0) & (best < .75)] += 3                      # rìa đèn: nửa sắc, để vùng sáng không thành mảng
    add = np.floor(P+JIT*.16+.5)
    add = np.minimum(add, 2)
    own = (m == ID['ngoc']) | (m == ID['nam'])
    add[own], tint[own] = 0, 0
    out = LUT[tint, m, np.clip(l+add, 0, 7).astype(int)]
    al = np.where(a == CLEAR, 0, 255).astype(np.uint8)
    return Image.fromarray(np.dstack([out, al]))


# Lửa đuốc: 8 khung, ba lưỡi lửa đổi cao thấp, lõi vàng trắng.
FLAME = ['#8f1f3c', '#d9402f', '#ff7a2a', '#ffb838', '#ffe873', '#fffbe0']


def flame_frames(w=11, h=20, n=8):
    out = []
    for f in range(n):
        im = Image.new('RGBA', (w*2+6, h+12))
        d = ImageDraw.Draw(im)
        cx, by = w+3, h+9
        ph = f/n*6.283
        for lv, (k, col) in enumerate(zip((1, .86, .68, .5, .34, .18), FLAME)):
            for y in range(h+1):
                t = y/h
                top = k*(1+.10*math.sin(ph*2+lv*.4))
                if t > top:
                    continue
                q = t/top
                half = w*k*.62*math.sin(math.pi*min(1, (q*.86+.14))**.72)*(1-.25*q)
                sway = math.sin(ph+q*4.2)*2.6*q+math.sin(ph*2+q*7)*1.1*q
                if half >= .5:
                    d.line((round(cx+sway-half), by-y, round(cx+sway+half), by-y), col)
        for s in range(3):
            t = ((f+s*n/3) % n)/n
            sx, sy = cx+math.sin(ph+s*2.1)*5, by-h*(.75+t*.6)
            if sy > 0 and t < .8:
                im.putpixel((round(sx), round(max(0, sy))), tuple(int('ffb838' if s else 'ff7a2a', 16) >> i & 255 for i in (16, 8, 0))+(255,))
        out.append(im)
    return out


def bricks(L, x0, y0, x1, y1, m='gach', base=3, bw=22, bh=11, var=1.0, gap=.0):
    """Tường gạch khối: mỗi viên có mép trên sáng, mép dưới tối, sứt góc."""
    L.box(x0, y0, x1, y1, m, base-2)
    row, y = 0, y0
    while y <= y1:
        x = x0-(row % 2)*bw//2-L.ri(0, 3)
        while x <= x1:
            w = bw+L.ri(-4, 5)
            l = base+(L.r.random()-.5)*2*var
            u, v = max(x0, x+1), min(x1, x+w-1)
            b = min(y1, y+bh-2)
            if v > u and L.r.random() >= gap:
                L.box(u, y, v, b, m, l)
                L.line(m, l+1, (u, y), (v-1, y))
                L.line(m, l+.6, (u, y), (u, b-1))
                L.line(m, l-1, (u+1, b), (v, b))
                L.line(m, l-1, (v, y+1), (v, b))
                if L.r.random() < .4:
                    q = L.ri(u, v)
                    L.line(m, l-1, (q, y+3), (min(v, q+L.ri(2, 5)), y+3+L.ri(0, 2)))
                if L.r.random() < .25:
                    L.dot(L.ri(u, v), L.ri(y+1, b), m, l+1)
                if L.r.random() < .12:
                    L.poly(m, base-2, (v-3, y), (v, y), (v, y+3))
            x += w
        y += bh
        row += 1


def door(L, x, y1, m='gach', cloth='vang', inside='tim', r=30, h=84):
    """Cổng bắc: vòm đá lớn, đỉnh khảm tinh thể, bậc thềm xuống sàn."""
    y0 = y1-h
    L.box(x-r-15, y0+20, x+r+15, y1, m, 1)
    L.oval(x, y0+r, r+14, r+13, m, 1)
    L.oval(x, y0+r, r+12, r+11, m, 4)
    L.box(x-r-12, y0+r, x+r+12, y1, m, 4)
    n = 11
    for i in range(n+1):
        a = math.pi*(1+i/n)
        L.line(m, 2, (x+math.cos(a)*(r+1), y0+r+math.sin(a)*(r+1)), (x+math.cos(a)*(r+11), y0+r+math.sin(a)*(r+10)))
        a += .09
        L.line(m, 6, (x+math.cos(a)*(r+10), y0+r+math.sin(a)*(r+9)), (x+math.cos(a+.16)*(r+10), y0+r+math.sin(a+.16)*(r+9)))
    for s in (-1, 1):
        for k in range((h-r)//13+1):
            v = y0+r+k*13
            L.box(x+s*(r+6)-6, v, x+s*(r+6)+5, min(y1, v+11), m, 4+(k+(s > 0)) % 2)
            L.line(m, 6, (x+s*(r+6)-6, v), (x+s*(r+6)+4, v))
            L.line(m, 2, (x+s*(r+6)+5, v), (x+s*(r+6)+5, v+11))
    L.oval(x, y0+r, r+1, r+1, cloth, 4)
    L.oval(x, y0+r, r-1, r-1, inside, 0)
    L.box(x-r-1, y0+r, x+r+1, y1, cloth, 4)
    L.box(x-r+1, y0+r, x+r-1, y1, inside, 0)
    for k, l in ((r-6, 1), (r-14, 2)):       # lòng cửa sâu dần
        L.oval(x, y0+r+6, k, k, inside, l)
        L.box(x-k, y0+r+6, x+k, y1, inside, l)
    L.oval(x, y0+r+10, r-20, r-20, inside, 0); L.box(x-r+20, y0+r+10, x+r-20, y1, inside, 0)
    gx, gy = x, y0-7
    L.poly(m, 1, (gx-13, gy+4), (gx, gy-13), (gx+13, gy+4), (gx, gy+18))
    L.poly(cloth, 4, (gx-11, gy+4), (gx, gy-11), (gx+11, gy+4), (gx, gy+16))
    L.poly('ngoc', 3, (gx-7, gy+3), (gx, gy-7), (gx+7, gy+3), (gx, gy+12))
    L.poly('ngoc', 5, (gx-7, gy+3), (gx, gy-7), (gx, gy+3)); L.poly('ngoc', 6, (gx-3, gy+1), (gx, gy-4), (gx, gy+1))
    for i in range(4):
        v = y1-2+i*6
        w = r+8+i*5
        L.box(x-w-1, v, x+w+1, v+6, m, 0)
        L.box(x-w, v, x+w, v+2, m, 5); L.box(x-w, v+3, x+w, v+5, m, 3)
        L.line(m, 7 if i else 6, (x-w, v), (x+w-3, v))
        for q in range(-w+9+i*4, w, 21):
            L.line(m, 1, (x+q, v+1), (x+q, v+5))


def door_thorns(seed, x, y1):
    """Rễ gai chặn cổng (chỉ hiện khi phòng chưa xong)."""
    L = Layer(seed)
    root(L, [(x-36, y1+2, 5), (x-20, y1-22, 5), (x+4, y1-36, 6), (x+22, y1-52, 4), (x+34, y1-70, 2)], thorns=6, base=3)
    root(L, [(x+38, y1+3, 5), (x+20, y1-14, 6), (x-4, y1-30, 5), (x-24, y1-50, 4), (x-32, y1-68, 2)], thorns=6, base=4)
    root(L, [(x-10, y1+4, 4), (x-4, y1-20, 4), (x+10, y1-44, 3), (x+4, y1-74, 1)], thorns=4, base=3)
    crystal(L, x-15, y1+5, 24, 4); crystal(L, x+15, y1+6, 30, 5)
    return L


def shadow_band(L, x0, x1, y0, n=3, step=5):
    for k in range(n):
        m = (XX >= x0) & (XX <= x1) & (YY >= y0) & (YY < y0+step*(n-k)+JIT*3)
        L.shade(m, -1)


def torch(L, x, y):
    """Đui đuốc đồng gắn tường (lửa là lớp động)."""
    L.box(x-1, y, x+1, y+13, 're', 3); L.line('re', 5, (x-1, y), (x-1, y+11))
    L.poly('vang', 2, (x-5, y-1), (x+5, y-1), (x+3, y+5), (x-3, y+5))
    L.line('vang', 5, (x-5, y-1), (x+5, y-1)); L.line('vang', 4, (x-4, y), (x-3, y+4)); L.box(x-3, y+9, x+3, y+10, 'vang', 3)


def buttress(L, x, y, w=30, h=44, m='gach', base=3, t=True):
    """Trụ tường nhô vào phòng: thấy mặt nam và mặt trên, có đuốc."""
    L.box(x-w/2-1, y-h-13, x+w/2+1, y, m, 0)
    L.box(x-w/2, y-h-12, x+w/2, y-h, m, base+1)
    L.line(m, base+3, (x-w/2, y-h-12), (x+w/2, y-h-12)); L.line(m, base+3, (x-w/2, y-h), (x+w/2, y-h))
    bricks(L, int(x-w/2), int(y-h+1), int(x+w/2), int(y-1), m, base+.5, 15, 9)
    L.box(x-w/2-2, y-6, x+w/2+2, y, m, base); L.line(m, base+2, (x-w/2-2, y-6), (x+w/2+2, y-6))
    if t:
        torch(L, x, y-h+16)


def cobble(L, x0, y0, x1, y1, seed=5, m='da', base=3, cw=20, ch=14):
    """Sàn đá cuội: ô Voronoi, mỗi viên tròn cạnh có mép sáng trên trái."""
    g = np.random.default_rng(seed)
    nx, ny = (x1-x0)//cw+4, (y1-y0)//ch+4
    px = (np.arange(nx)-1)[None, :]*cw+g.random((ny, nx))*cw*.8+(np.arange(ny)[:, None] % 2)*cw*.5
    py = (np.arange(ny)-1)[:, None]*ch+g.random((ny, nx))*ch*.7
    lv = base+np.array([-1, 0, 0, 0, 0, 1])[g.integers(0, 6, (ny, nx))]
    yy, xx = np.mgrid[0:y1-y0, 0:x1-x0]
    i, j = yy//ch+1, xx//cw+1
    d1 = np.full(yy.shape, 1e9); d2 = d1.copy(); who = np.zeros(yy.shape, int)
    for di in (-1, 0, 1):
        for dj in (-2, -1, 0, 1):
            a, b = np.clip(i+di, 0, ny-1), np.clip(j+dj, 0, nx-1)
            d = np.hypot(xx-px[a, b], (yy-py[a, b])*1.35)
            near = d < d1
            d2 = np.where(near, d1, np.minimum(d2, d)); d1 = np.where(near, d, d1); who = np.where(near, a*nx+b, who)
    e = d2-d1
    ox, oy = xx-px.ravel()[who], (yy-py.ravel()[who])*1.35
    lit_ = (-ox*.5-oy*.85)
    v = lv.ravel()[who].astype(int)
    v = np.where((e < 5) & (lit_ > 2), v+1, np.where((e < 5) & (lit_ < -2), v-1, v))
    v = np.where(e < 1.7, base-2, v)
    s = noise(seed+3, 3, x1-x0, y1-y0)
    v = np.where((s > .9) & (e > 4), v-1, v)
    arr = L.arr(); arr[y0:y1, x0:x1] = ID[m]*8+np.clip(v, 0, 7); L.put(arr)


def bars(L, x, y0, y1, w=22):
    """Ô ngục song sắt, có mắt nhìn ra."""
    L.box(x-w-4, y0-4, x+w+4, y1+2, 'da', 5); L.line('da', 7, (x-w-4, y0-4), (x+w+4, y0-4)); L.box(x-w, y0, x+w, y1, 'da', 0)
    for k in range(-w+5, w, 8):
        L.box(x+k-1, y0, x+k+1, y1, 'da', 3); L.line('da', 6, (x+k-1, y0), (x+k-1, y1))
    for v in (y0+10, y1-10):
        L.box(x-w, v, x+w, v+2, 'da', 3); L.line('da', 6, (x-w, v), (x+w, v))


def chain(L, x, y0, y1):
    for i, y in enumerate(range(y0, y1, 5)):
        if i % 2:
            L.line('da', 6, (x, y), (x, y+4))
        else:
            L.d.ellipse((x-2, y, x+2, y+5), None, code('da', 5)); L.dot(x-1, y, 'da', 7)
    L.d.ellipse((x-5, y1, x+5, y1+9), None, code('da', 6), 2)


def skull(L, x, y):
    L.oval(x, y, 5, 4, 'xuong', 1); L.oval(x, y-1, 4, 4, 'xuong', 5); L.box(x-2, y+2, x+2, y+4, 'xuong', 4)
    L.box(x-3, y-1, x-2, y, 'da', 0); L.box(x+1, y-1, x+2, y, 'da', 0); L.line('xuong', 7, (x-2, y-4), (x+1, y-4))


def bone(L, x, y, k=1):
    L.line('xuong', 1, (x-6, y+k*2+1), (x+6, y-k*2+1)); L.line('xuong', 5, (x-6, y+k*2), (x+6, y-k*2))
    for s in (-1, 1):
        L.box(x+s*6-1, y-s*k*2-1, x+s*6+1, y-s*k*2+1, 'xuong', 6)


def barrel(L, x, y, h=30, w=12):
    L.oval(x, y, w+2, 5, 'da', 0)
    for i in range(-w, w+1):
        q = i/w
        t = y+4*math.sqrt(1-q*q)
        l = 4.6-abs(q+.35)*2.6-(1 if i % 5 == 0 else 0)
        L.line('re', l, (x+i, t-h), (x+i, t))
    for v in (6, h-8):
        L.d.arc((x-w, y-v-4, x+w, y-v+4), 0, 180, code('vang', 3), 3); L.d.arc((x-w, y-v-4, x+w, y-v+4), 90, 170, code('vang', 5), 1)
    L.oval(x, y-h, w, 4, 're', 1); L.oval(x, y-h, w-1, 3, 're', 5); L.line('re', 3, (x-8, y-h), (x+8, y-h))


def crate(L, x, y, w=26, h=22):
    L.box(x-w/2-1, y-h-9, x+w/2+1, y+1, 're', 0); L.box(x-w/2, y-h-8, x+w/2, y-h, 're', 5); L.line('re', 7, (x-w/2, y-h-8), (x+w/2, y-h-8)); L.line('re', 3, (x-w/2, y-h-4), (x+w/2, y-h-4))
    L.box(x-w/2, y-h, x+w/2, y, 're', 3); L.line('re', 5, (x-w/2+3, y-3), (x+w/2-3, y-h+3), w=3); L.line('re', 6, (x-w/2+2, y-4), (x+w/2-4, y-h+3))
    L.d.rectangle((x-w//2, y-h, x+w//2, y), None, code('re', 4), 3); L.line('re', 6, (x-w/2, y-h), (x+w/2, y-h))


def chest(L, x, y):
    L.oval(x, y, 18, 5, 'da', 0)
    L.box(x-15, y-21, x+15, y, 're', 0); L.box(x-14, y-11, x+14, y-1, 're', 3); L.line('re', 5, (x-14, y-11), (x+14, y-11))
    L.poly('re', 5, (x-14, y-12), (x-12, y-20), (x+12, y-20), (x+14, y-12)); L.line('re', 7, (x-12, y-20), (x+12, y-20)); L.line('re', 3, (x-13, y-15), (x+13, y-15))
    for s in (-10, 9):
        L.box(x+s-1, y-20, x+s+1, y-1, 'vang', 4); L.line('vang', 6, (x+s-1, y-20), (x+s-1, y-2))
    L.box(x-14, y-13, x+14, y-12, 'vang', 5); L.box(x-3, y-14, x+3, y-7, 'vang', 5); L.box(x-1, y-12, x, y-9, 'da', 0); L.dot(x-3, y-14, 'vang', 7)


def sludge(L, x0, x1, y0, y1):
    """Mương nhựa gai phát sáng, có vỉa đá và nắp lưới sắt bắc qua."""
    L.box(x0-6, y0, x1+6, y1, 'da', 5)
    for y in range(y0, y1, 18):
        L.line('da', 2, (x0-6, y), (x0-1, y)); L.line('da', 2, (x1+1, y+9), (x1+6, y+9)); L.line('da', 6, (x0-6, y+1), (x0-1, y+1)); L.line('da', 6, (x1+1, y+10), (x1+6, y+10))
    L.box(x0-1, y0, x1+1, y1, 'da', 0)
    a = L.arr(); n = noise(61, 9)*.6+noise(62, 4)*.4
    s = (XX >= x0+1) & (XX <= x1-1) & (YY >= y0+3) & (YY <= y1)
    a[s] = code('ngoc', 2); a[s & (n > .45)] = code('ngoc', 3); a[s & (n > .6)] = code('ngoc', 4); a[s & (n > .72)] = code('ngoc', 6)
    L.put(a)


def grate(L, x0, x1, y0, y1):
    L.box(x0-6, y0, x1+6, y1, 'da', 1); L.box(x0-6, y0-1, x1+6, y0+1, 'da', 6); L.box(x0-6, y1-1, x1+6, y1+1, 'da', 4)
    for y in range(y0+4, y1-2, 5):
        L.box(x0-6, y, x1+6, y+1, 'da', 4); L.line('da', 6, (x0-6, y), (x1+6, y))
        L.line('ngoc', 3, (x0, y+3), (x1, y+3))


def web(L, x, y, s):
    for a in (0, .4, .8, 1.2, 1.57):
        L.line('xuong', 3, (x, y), (x+s*math.cos(a)*26, y+math.sin(a)*24))
    for r in (9, 16, 22):
        L.line('xuong', 3, *[(x+s*math.cos(a)*r, y+math.sin(a)*r*.92) for a in (0, .4, .8, 1.2, 1.57)])


def pit(L, x, y, r):
    """Tấm lưới tròn giữa phòng (điểm gặp quái), ánh hồng hắt lên."""
    for q, m, l in ((r+9, 'da', 1), (r+8, 'da', 5), (r+3, 'da', 3), (r, 'da', 0)):
        L.oval(x, y, q, q*.75, m, l)
    for i in range(20):
        a = i/20*6.283; L.line('da', 1, (x+math.cos(a)*(r+2), y+math.sin(a)*(r+2)*.75), (x+math.cos(a)*(r+8), y+math.sin(a)*(r+8)*.75))
    s = np.hypot(XX-x, (YY-y)/.75) < r-2
    a = L.arr(); n = noise(63, 10); a[s] = code('ngoc', 1); a[s & (n > .4)] = code('ngoc', 2); a[s & (n > .62)] = code('ngoc', 3)
    for k, on in ((0, XX), (1, YY)):
        b = s & ((on+4) % 12 < 4); a[b] = code('da', 3); a[s & ((on+4) % 12 == 0)] = code('da', 6)
    L.put(a); L.d.ellipse((x-r, y-r*.75, x+r, y+r*.75), None, code('vang', 3), 2)


# ------------------------------------------------------------------------
# Khối dựng chung của năm phòng.
def aisle(L, x, w, y0, y1):
    """Đường lát phiến chạy dọc phòng, mỗi hàng ghép khác nhau, sứt mẻ."""
    cuts = ((.35, .63), (.24, .63), (.42, .74))
    for k, y in enumerate(range(y0, y1, 26)):
        e = [0, *[round(w*c) for c in cuts[k % 3]], w]
        for a, b in zip(e, e[1:]):
            if L.r.random() > .92:
                continue
            u, v, l = x-w//2+a, x-w//2+b-2, 4+(L.r.random() < .3)
            L.box(u-1, y-1, v+1, y+24, 'da', 0)
            L.box(u, y, v, y+22, 'da', l)
            L.line('da', l+2, (u, y), (v-1, y))
            L.line('da', l+1, (u, y), (u, y+21))
            L.line('da', l-1, (u+1, y+22), (v, y+22))
            L.line('da', l-1, (v, y+1), (v, y+22))
            if L.r.random() < .35:
                q = L.ri(6, max(6, v-u-8))
                L.line('da', l-2, (u+q, y), (u+q+4, y+8), (u+q-1, y+15), (u+q+3, y+22))


def rubble(L, pts):
    for x, y in pts:
        for _ in range(5):
            u, v, q = x+L.ri(-13, 13), y+L.ri(-7, 7), L.ri(2, 4)
            L.oval(u, v+1, q+1, q*.7+1, 'da', 0)
            L.oval(u, v, q, q*.7, 'da', 5)
            L.line('da', 7, (u-q+1, v-1), (u, v-q*.6))


def bones(L, pts):
    for x, y in pts:
        skull(L, x, y)
        bone(L, x+13, y+4, 1)
        bone(L, x-10, y+7, -1)


def pillar(L, x, y0, y1, r=8):
    """Trụ gạch ốp tường bắc."""
    L.box(x-r-1, y0, x+r+1, y1, 'da', 1)
    bricks(L, x-r, y0+7, x+r, y1-2, 'da', 4.3, 17, 13)
    for a, b in ((y0-1, y0+6), (y1-8, y1+1)):
        L.box(x-r-4, a, x+r+4, b, 'da', 5 if a < y0 else 4)
        L.line('da', 7 if a < y0 else 6, (x-r-4, a), (x+r+4, a))


def masonry(L, y0, y1):
    """Tường gạch suốt bề ngang từ gờ trên y0 tới chân y1."""
    bricks(L, 0, y0+5, W, y1, 'da', 3.3, 24, 12)
    L.box(0, y0, W, y0+5, 'da', 5)
    L.line('da', 7, (0, y0), (W, y0))
    L.line('da', 0, (0, y0+6), (W, y0+6))
    L.box(0, y1-10, W, y1, 'da', 4)
    L.line('da', 6, (0, y1-10), (W, y1-10))
    L.line('da', 0, (0, y1), (W, y1))
    L.shade((YY > y0+6) & (YY < y0+17+JIT*4), -1)


def eyes(L, x, y):
    for s in (0, 9):
        L.box(x+s, y, x+s+2, y+1, 'vang', 6)


def north(L, door_x, cells, pillars, torches, chains=(), look=()):
    """Tường bắc: ô ngục, trụ, đuốc, xích, cửa."""
    L.box(0, 0, W, 7, 'da', 0)
    masonry(L, 7, 111)
    for x in cells:
        bars(L, x, 40, 92, 24)
    for x in look:
        eyes(L, x-6, 62)
    for x in pillars:
        pillar(L, x, 7, 112)
    for x in chains:
        chain(L, x, 14, 14+L.ri(30, 56))
    for s, x in ((1, 72), (-1, W-70)):
        web(L, x, 14, s)
    if door_x is not None:
        door(L, door_x, 108, 'da', 'vang')
        shadow_band(L, 0, door_x-52, 112, 3, 6)
        shadow_band(L, door_x+52, W, 112, 3, 6)
        root(L, [(door_x-54, -8, 9), (door_x-66, 24, 8), (door_x-56, 66, 6), (door_x-72, 106, 5), (door_x-60, 126, 1)], thorns=4, base=2)
        root(L, [(door_x+56, -8, 8), (door_x+68, 30, 7), (door_x+56, 74, 6), (door_x+72, 108, 4), (door_x+62, 126, 1)], thorns=4, base=2)
    for x in torches:
        torch(L, x, 46)


def sides(L, west, east):
    """Mặt trên tường hai bên (mép trong lởm chởm, viền sáng) và trụ tường. west/east: [(y chân trụ, có đuốc)]."""
    cap = Layer(4)
    cap.box(0, 0, W, H, 'da', 0)
    bricks(cap, 34, 0, 70, H, 'da', 1.4, 18, 14)
    bricks(cap, W-70, 0, W-34, H, 'da', 1.4, 18, 14)
    g = noise(9, 10)*4-2
    lw, le = XX < 58+g, XX > W-59+g
    a, ca = L.arr(), cap.arr()
    a[lw | le] = ca[lw | le]
    L.put(a)
    for k, d in ((4, 2), (1, 1)):
        L.shade((lw & ~np.roll(lw, -k, 1)) | (le & ~np.roll(le, k, 1)), d)
    for k in range(3):
        L.shade(np.roll(lw, 4*(k+1), 1) & ~lw & (XX < 120), -1)
    for x, ys in ((56, west), (W-56, east)):
        for y, lit_ in ys:
            buttress(L, x, y, 32, 46, 'da', 4, t=lit_)


def south(L, F, x):
    """Lối nam: bậc xuống (nền), tường nam và hai trụ đuốc thấp (lớp trước)."""
    yb = H-48
    for i in range(5):
        v = yb+i*10
        L.box(x-48, v, x+48, v+9, 'da', 5-i)
        L.line('da', 7-i, (x-48, v), (x+48, v))
        L.box(x-48, v+6, x+48, v+9, 'da', max(0, 3-i))
    for a, b in ((0, x-50), (x+50, W)):
        F.box(a, yb-4, b, H, 'da', 0)
        bricks(F, a, yb, b, yb+20, 'da', 1.5, 26, 12)
        F.box(a, yb-5, b, yb-1, 'da', 5)
        F.line('da', 7, (a, yb-5), (b, yb-5))
    for u in (x-62, x+62):
        F.box(u-13, yb-24, u+13, H, 'da', 0)
        bricks(F, u-12, yb-22, u+12, H, 'da', 4, 18, 12)
        F.box(u-15, yb-28, u+15, yb-21, 'da', 5)
        F.line('da', 7, (u-15, yb-28), (u+15, yb-28))
        torch(F, u, yb-6)
    return [(u, yb-7) for u in (x-62, x+62)]


def cell_block(seed, x0, x1, z0, z1, hm, side, roots=True):
    """Khối ngục đứng riêng (khớp vật cản hộp): mặt trên gạch tối, mặt nam có song sắt, xích, đuốc. Trả (lớp, đuốc)."""
    L = Layer(seed)
    l, r, t, f, b = tx(x0), tx(x1), ty(z0, hm), ty(z1, hm), ty(z1)
    L.box(l-1, t-1, r+1, b, 'da', 0)
    bricks(L, l, t, r, f, 'da', 1.7, 26, 16)
    L.box(l, t, r, t+4, 'da', 5)
    L.line('da', 7, (l, t), (r, t))
    for a, c in ((l, l+4), (r-4, r)):
        L.box(a, t, c, f, 'da', 4)
        L.line('da', 6, (a, t), (a, f))
        L.line('da', 1, (c, t+3), (c, f))
    bricks(L, l, f, r, b, 'da', 3.4, 24, 12)
    L.box(l, f-1, r, f+4, 'da', 5)
    L.line('da', 7, (l, f-1), (r, f-1))
    L.line('da', 0, (l, f+5), (r, f+5))
    L.box(l, b-7, r, b, 'da', 4)
    L.line('da', 6, (l, b-7), (r, b-7))
    w = r-l
    if w > 80:                                                  # khối phía đông lật ngược để rễ không che đuốc
        at = lambda q: l+round(w*q) if side > 0 else r-round(w*q)
        bars(L, at(.36), f+14, b-10, 17)
        chain(L, at(.66), f+5, f+34)
        fx = at(.84)
    else:
        fx = l+w//2
    torch(L, fx, f+20)
    if roots:
        q = l if side > 0 else r
        s = side
        root(L, [(q+s*4, t+26, 10), (q+s*30, t+70, 11), (q+s*w*.36, (t+f)//2, 9), (q+s*w*.16, f-12, 7), (q+s*w*.13, f+34, 5), (q+s*4, b+2, 1)], thorns=7, base=2)
    return L, (fx, f+19)


def cast_shadow(L, x0, x1, z0, z1):
    """Bóng khối đổ xuống sàn quanh chân."""
    l, r, t, b = tx(x0), tx(x1), ty(z0), ty(z1)
    for q in (16, 8):
        L.shade((XX > l-q) & (XX < r+q) & (YY > t-4) & (YY < b+q*.8), -1)


def column(seed, x, y, h=112, r=20):
    """Cột đá tròn lớn có đai đồng, xích quấn, rễ bám (khớp vật cản tròn r 1,3 m). Trả lớp."""
    L = Layer(seed)
    L.oval(x, y+3, 44, 17, 'da', 0)
    for q, dy, l in ((41, 0, 3), (41, -7, 5), (33, -9, 3), (33, -15, 5)):
        L.oval(x, y+dy, q, q*.36, 'da', l)
        L.d.arc((x-q, y+dy-q*.36, x+q, y+dy+q*.36), 180, 360, code('da', 7))
    for i in range(-r-1, r+2):
        q = i/(r+1)
        dy = 6*math.sqrt(max(0, 1-q*q))
        l = 0 if abs(i) > r else 5.6-abs(q+.38)*3.1
        L.line('da', l, (x+i, y-h), (x+i, y-15+dy))
    for k in range(1, h//17):
        v = y-15-k*17
        L.d.arc((x-r, v-6, x+r, v+6), 0, 180, code('da', 1))
        L.d.arc((x-r, v-5, x+r, v+7), 60, 170, code('da', 6))
        for j in range(3):
            u = x-r+6+(k % 2)*7+j*14
            if u < x+r-3:
                L.line('da', 1, (u, v+5), (u, v+17))
    for v in (y-h+16, y-34):
        for k in range(6):
            L.d.arc((x-r-2, v-6+k, x+r+2, v+6+k), 0, 180, code('vang', (5, 4, 4, 3, 3, 1)[k]))
        for i in (-14, -4, 7):
            L.dot(x+i, v+8, 'vang', 7)
    for q, dy, l in ((27, 6, 3), (27, 0, 5), (29, -5, 3), (29, -10, 5)):
        L.oval(x, y-h+dy, q, q*.34, 'da', l)
        L.d.arc((x-q, y-h+dy-q*.34, x+q, y-h+dy+q*.34), 0, 180, code('da', 1))
    L.oval(x, y-h-11, 22, 6, 'da', 2)
    root(L, [(x-38, y+6, 1), (x-28, y-8, 5), (x-4, y-30, 6), (x+18, y-46, 5), (x+20, y-82, 4), (x-4, y-h+8, 4), (x-20, y-h-2, 3), (x-14, y-h-16, 1)], thorns=6, base=2)
    crystal(L, x+27, y+5, 20, 4)
    return L


def well(seed, x, y):
    """Bể đá tròn có chậu lửa (khớp vật cản tròn r 1,4 m). Trả (lớp, chỗ đặt lửa lớn)."""
    L = Layer(seed)
    L.oval(x, y+4, 46, 19, 'da', 0)
    for q, dy, l in ((44, 0, 3), (44, -7, 5), (34, -9, 3)):
        L.oval(x, y+dy, q, q*.4, 'da', l)
        L.d.arc((x-q, y+dy-q*.4, x+q, y+dy+q*.4), 180, 360, code('da', 7))
    for i in range(9):
        a = math.pi*i/8
        L.line('da', 1, (x+math.cos(a)*44, y-7+math.sin(a)*17), (x+math.cos(a)*44, y+math.sin(a)*17))
    L.oval(x, y-9, 32, 12, 'ngoc', 1)
    L.oval(x, y-8, 28, 9, 'ngoc', 2)
    L.oval(x-4, y-8, 18, 5, 'ngoc', 3)
    L.box(x-9, y-44, x+9, y-8, 'da', 1)
    bricks(L, x-8, y-43, x+8, y-8, 'da', 4, 17, 11)
    L.poly('vang', 1, (x-19, y-57), (x+19, y-57), (x+10, y-43), (x-10, y-43))
    L.poly('vang', 4, (x-17, y-56), (x+12, y-56), (x+6, y-45), (x-9, y-45))
    L.line('vang', 6, (x-18, y-57), (x+18, y-57))
    return L, (x, y-56)


def stores(seed, x, y):
    """Đống thùng gỗ (khớp vật cản tròn r 1,2–1,4 m)."""
    L = Layer(seed)
    L.oval(x, y+4, 44, 14, 'da', 0)
    crate(L, x-20, y, 30, 26)
    barrel(L, x+22, y, 34, 13)
    crate(L, x-14, y-30, 24, 18)
    barrel(L, x+2, y+9, 30, 12)
    skull(L, x+34, y+10)
    crystal(L, x-34, y+10, 20, 4)
    return L


def shards(seed, x, y):
    """Cụm tinh thể trồi khỏi sàn vỡ (khớp vật cản tròn r 1,3 m)."""
    L = Layer(seed)
    L.oval(x, y+4, 45, 16, 'da', 0)
    for i in range(11):
        a = i/11*6.283
        u, v = x+math.cos(a)*36, y+2+math.sin(a)*12
        L.poly('da', 5 if i % 2 else 4, (u-9, v+3), (u-6, v-6), (u+5, v-7), (u+10, v+2))
        L.line('da', 7, (u-6, v-6), (u+5, v-7))
    crystal(L, x, y-2, 62, 7)
    crystal(L, x-26, y+7, 28, 5)
    crystal(L, x+27, y+8, 32, 5)
    return L


def ring_canal(L, x, y, r, w=13):
    """Mương tròn quanh điểm gặp quái, vỉa đá hai bên."""
    q = np.hypot(XX-x, (YY-y)/.75)
    a = L.arr()
    n = noise(61, 9)*.6+noise(62, 4)*.4
    ang = (np.arctan2((YY-y)/.75, XX-x)*24/6.2832) % 1 < .08
    for lo, hi, l in ((r-6, r, 5), (r+w, r+w+6, 5)):
        s = (q >= lo) & (q < hi)
        a[s] = code('da', l)
        a[s & ang] = code('da', 2)
        a[s & (q < lo+1)] = code('da', 7)
    s = (q >= r) & (q < r+w)
    a[s] = code('ngoc', 2)
    for th, l in ((.45, 3), (.6, 4), (.72, 6)):
        a[s & (n > th)] = code('ngoc', l)
    a[s & ((q < r+1) | (q > r+w-1))] = code('da', 0)
    L.put(a)


def rug(L, x0, y0, x1, y1):
    """Thảm đỏ viền vàng trải chỗ nghỉ."""
    L.box(x0-1, y0-1, x1+1, y1+2, 'da', 0)
    L.box(x0, y0, x1, y1, 'vai', 3)
    for k, m, l in ((2, 'vang', 4), (3, 'vang', 5), (7, 'vai', 1)):
        L.d.rectangle((x0+k, y0+k, x1-k, y1-k), None, code(m, l))
    for y in range(y0+12, y1-8, 4):
        for x in range(x0+10, x1-10, 5):
            if L.r.random() < .3:
                L.line('vai', 2 if L.r.random() < .5 else 4, (x, y), (x+2, y))
    cx, cy = (x0+x1)//2, (y0+y1)//2
    for q, m, l in ((17, 'vang', 3), (14, 'vai', 1), (11, 'vang', 5), (7, 'vai', 4)):
        L.poly(m, l, (cx-q, cy), (cx, cy-q*.7), (cx+q, cy), (cx, cy+q*.7))
    for x in range(x0, x1+1, 3):
        for y, d in ((y0-1, -3), (y1+1, 3)):
            L.line('vang', 4, (x, y), (x, y+d))


def bedroll(L, x, y):
    L.box(x-22, y-9, x+22, y+9, 'da', 0)
    L.box(x-21, y-8, x+21, y+7, 'xuong', 3)
    L.box(x-8, y-8, x+21, y+7, 'vai', 4)
    L.line('vai', 6, (x-8, y-8), (x+21, y-8))
    L.line('vai', 2, (x-8, y+7), (x+21, y+7))
    L.box(x-6, y-8, x-4, y+7, 'vang', 5)
    L.box(x-20, y-6, x-11, y+5, 'xuong', 6)
    L.line('xuong', 7, (x-20, y-6), (x-11, y-6))


def platform(seed, x0, x1, z0, z1, h):
    """Gờ Đá phụ: bệ đá cao h, mặt lát phiến sáng, mặt nam xây gạch, chừa giữa cho bậc."""
    L = Layer(seed)
    l, r, t, f, b = tx(x0), tx(x1), ty(z0, h), ty(z1, h), ty(z1)
    L.box(l-1, t-1, r+1, b, 'da', 0)
    for y in range(t, f, 24):
        for x in range(l, r, 32):
            k = 5+(((x-l)//32+(y-t)//24) % 2)*.99-(L.r.random() < .15)
            L.box(x, y, x+30, min(f, y+22), 'da', k)
            L.line('da', k+1, (x, y), (x+30, y))
            L.line('da', k+1, (x, y), (x, min(f, y+22)))
            L.line('da', k-2, (x+31, y), (x+31, min(f, y+23)))
            L.line('da', k-2, (x, min(f, y+23)), (x+31, min(f, y+23)))
    bricks(L, l, f, r, b, 'da', 3.4, 22, 10)
    L.box(l, f-1, r, f+3, 'da', 6)
    L.line('da', 7, (l, f-1), (r, f-1))
    L.line('da', 0, (l, f+4), (r, f+4))
    for x in (l, r-3):
        L.box(x, t, x+3, f, 'da', 5)
        L.line('da', 7, (x, t), (x, f))
    L.box(l, t, r, t+3, 'da', 5)
    L.line('da', 7, (l, t), (r, t))
    for x in (l+24, r-24):
        chain(L, x, f+2, b-14)
    crystal(L, l+16, t+12, 18, 4)
    crystal(L, r-14, t+14, 24, 5)
    return L


def steps(seed, spec):
    """Bậc đá Ốc dựng lên bệ. spec: [(x, z, rộng, sâu, cao)] của dữ liệu gờ."""
    L = Layer(seed)
    for x, z, w, d, h in sorted(spec, key=lambda s: s[1]):
        l, r, t, f, b = tx(x-w/2), tx(x+w/2), ty(z-d/2, h), ty(z+d/2, h), ty(z+d/2)
        L.box(l-1, t-1, r+1, b, 'da', 0)
        L.box(l, t, r, f-1, 'da', 5)
        L.line('da', 7, (l, t), (r, t))
        L.box(l, f, r, b-1, 'da', 3)
        L.line('da', 6, (l, f), (r, f))
        for q in range(l+8, r-3, 15):
            L.line('da', 1, (q, f+2), (q, b-1))
        L.line('ngoc', 3, (l+12, f-3), (l+22, f-4))
        L.dot(l+16, f-4, 'ngoc', 6)
    return L


def loose_stones(seed, x, y):
    L = Layer(seed)
    L.oval(x, y+1, 26, 6, 'da', 0)
    for dx, dy, q in ((8, -8, 4), (-12, -8, 4), (-3, -5, 7), (19, -3, 4), (-16, 0, 6), (13, 0, 7), (0, 2, 5)):
        L.oval(x+dx, y+dy+1, q+1, q*.8+1, 'da', 0)
        L.oval(x+dx, y+dy, q, q*.8, 'da', 4)
        L.oval(x+dx-1, y+dy-1, q*.7, q*.45, 'da', 6)
    return L


def back_wall(seed, z1, hm):
    """Vách sau lưng boss suốt bề ngang: ô ngục lớn, cột, rễ trùm, đuốc. Trả (lớp, đuốc)."""
    L = Layer(seed)
    f, b = ty(z1, hm), ty(z1)
    lo, hi = 64, W-64
    K = Layer(seed+1)
    K.box(0, 0, W, b, 'da', 0)
    bricks(K, lo, 8, hi, f, 'da', 1.6, 26, 14)
    masonry(K, f, b)
    m = W//2
    for x in (m-290, m-196, m+196, m+290):
        bars(K, x, f+24, b-14, 24)
    eyes(K, m-296, f+42)
    for x in (m-336, m-243, m-138, m-62, m+62, m+138, m+243, m+336):
        pillar(K, x, f, b, 7)
    for x in (m-100, m+100):
        chain(K, x, f+6, f+52)
    a = K.arr()
    a[(XX < lo) | (XX > hi) | (YY > b)] = CLEAR
    L.put(a)
    for s in (-1, 1):
        root(L, [(m+s*250, 12, 13), (m+s*190, 30, 14), (m+s*130, f+10, 11), (m+s*78, f+50, 8), (m+s*46, b-6, 4), (m+s*34, b+4, 1)], thorns=9, base=2)
        root(L, [(m+s*310, 16, 9), (m+s*262, f-4, 9), (m+s*226, f+50, 6), (m+s*240, b+2, 1)], thorns=6, base=2)
        crystal(L, m+s*160, b+2, 34, 6)
        crystal(L, m+s*306, b+2, 26, 5)
    fl = [(x, f+30) for x in (m-138, m-62, m+62, m+138)]
    for x, y in fl:
        torch(L, x, y+1)
    return L, fl


def sprite(L, lights, ambient, foot):
    """Cắt sát hình một lớp vật, trả (ảnh, ax, ay) với điểm chân `foot` (texel phòng)."""
    im = lit(L, lights, ambient)
    l, t, r, b = im.getbbox()
    l, t, r, b = min(l, foot[0]), min(t, foot[1]), max(r, foot[0]+1), max(b, foot[1]+1)
    return im.crop((l, t, r, b)), foot[0]-l, foot[1]-t


AMBIENT = -1.2


def fire_lights(pts, r=160, s=2.8):
    return [(x, y+18, r, 1, s) for x, y in pts]


def glows(xs, y0, y1):
    return [(x, y, 52, 2, 1.6) for x in xs for y in range(y0, y1, 44)]


class Scene:
    """Gom kết quả một phòng: nền, lớp trước, hình vật (id → lớp, chân), đuốc."""

    def __init__(self, base, front):
        self.base, self.front = base, front
        self.lights, self.items, self.fires = [], {}, []

    def add(self, name, layer, x_m, z_m):
        self.items[name] = (layer, (tx(x_m), ty(z_m)))

    def fire(self, pts, layer, owner=None, sheet='lua', r=160, s=2.8):
        """layer: nen (gắn tường, dưới mọi vật), vat (theo vật `owner`), truoc (lớp nam)."""
        self.fires += [{'x': x, 'y': y, 'layer': layer, 'owner': owner, 'sheet': sheet} for x, y in pts]
        self.lights += fire_lights(pts, r, s)

    def render(self):
        k = (self.lights, AMBIENT)
        return {'nen': lit(self.base, *k), 'truoc': lit(self.front, *k), 'fires': self.fires,
                'sprites': {n: sprite(L, *k, foot) for n, (L, foot) in self.items.items()}}

    def glow(self, x_m, z_m, r=150):
        """Phần sàn sáng thêm khi Đài Lửa ở (x, z) cháy: (ảnh, ax, ay) vẽ đè lên nền."""
        x, y = tx(x_m), ty(z_m)
        a = np.array(lit(self.base, self.lights, AMBIENT))
        b = np.array(lit(self.base, [*self.lights, (x, y, r, 1, 2.6)], AMBIENT))
        b[(a == b).all(2)] = 0
        im = Image.fromarray(b)
        l, t, r_, b_ = im.getbbox()
        return im.crop((l, t, r_, b_)), x-l, y-t


def wall_fires(ys_w, ys_e):
    return [(56, y-30) for y, on in ys_w if on]+[(W-56, y-30) for y, on in ys_e if on]


def cua_re():
    setup(20, 28)
    L, F, m = Layer(3), Layer(41), 384
    L.box(0, 0, W, H, 'da', 0)
    cobble(L, 58, 112, 712, 790)
    aisle(L, m, 126, 112, 790)
    for x0, x1 in ((282, 300), (468, 486)):
        sludge(L, x0, x1, 114, 790)
        for y in (190, 500, 660):
            grate(L, x0, x1, y, y+44)
    pit(L, tx(10), ty(13), 58)
    north(L, m, (128, 230, 540, 642), (80, 182, 284, 484, 588, 692), (284, 484), (100, 206, 562, 668), (128, 652))
    w, e = ((206, 1), (640, 1), (748, 0)), ((206, 1), (604, 1), (730, 0))
    sides(L, w, e)
    bones(L, ((120, 700), (548, 690), (214, 268), (610, 560), (250, 720), (520, 250)))
    rubble(L, ((240, 330), (530, 330), (250, 560), (640, 660), (140, 160), (560, 610), (520, 460)))
    barrel(L, 96, 118)
    barrel(L, 122, 117, 26, 11)
    barrel(L, 678, 118)
    chest(L, 642, 118)
    cast_shadow(L, 1, 4, 10, 20)
    cast_shadow(L, 16, 19, 8, 16)
    ff = south(L, F, m)
    S = Scene(L, F)
    WB, f1 = cell_block(22, 1, 4, 10, 20, 2, 1)
    EB, f2 = cell_block(23, 16, 19, 8, 16, 2, -1)
    G, f3 = well(31, tx(5.5), ty(6))
    S.add('vach-re-tay', WB, 2.5, 20)
    S.add('vach-re-dong', EB, 17.5, 16)
    S.add('goc-re', G, 5.5, 6)
    S.add('tinh-the', stores(32, tx(15), ty(22)), 15, 22)
    S.add('gai-cua', door_thorns(51, m, 118), 10, .4)
    S.fire([(284, 45), (484, 45), *wall_fires(w, e)], 'nen', r=165, s=3)
    S.fire([f1], 'vat', 'vach-re-tay')
    S.fire([f2], 'vat', 'vach-re-dong')
    S.fire([f3], 'vat', 'goc-re', 'lua-lon', 185, 3.1)
    S.fire(ff, 'truoc')
    S.lights += [(tx(10), ty(13), 120, 2, 2.4), (m, 92, 80, 2, 1.6), (tx(15), ty(22)-6, 90, 1, 1.5), *glows((291, 477), 140, 790)]
    return S


def loi_gai():
    """Lõi Gai: mương nhựa từ bốn phía đổ về vòng quanh Lõi, xích khóa Lõi."""
    setup(20, 28)
    L, F, m = Layer(5), Layer(42), 384
    cx, cy = tx(10), ty(11)
    L.box(0, 0, W, H, 'da', 0)
    cobble(L, 58, 112, 712, 790, 15)
    aisle(L, m, 100, 112, 790)
    s0, s1 = cy-9, cy+9                                        # mương ngang
    a = L.arr()
    n = noise(64, 9)*.6+noise(65, 4)*.4
    band = (YY >= s0-6) & (YY <= s1+6) & (XX > 60) & (XX < W-60)
    a[band] = code('da', 5)
    a[band & (((XX+(YY > cy)*9) % 18) == 0)] = code('da', 2)
    ch = (YY >= s0) & (YY <= s1) & (XX > 60) & (XX < W-60)
    a[ch] = code('da', 0)
    ch = (YY > s0) & (YY < s1) & (XX > 60) & (XX < W-60)
    a[ch] = code('ngoc', 2)
    for th, l in ((.45, 3), (.6, 4), (.72, 6)):
        a[ch & (n > th)] = code('ngoc', l)
    L.put(a)
    for x in (tx(5.2), tx(14.8)):                               # cầu lưới qua mương ngang
        L.box(x-20, s0-6, x+20, s1+6, 'da', 1)
        for u in range(x-19, x+20, 5):
            L.box(u, s0-6, u+1, s1+6, 'da', 4)
            L.line('da', 6, (u, s0-6), (u, s1+6))
    q = np.hypot(XX-cx, (YY-cy)/.75)
    a = L.arr()
    disc = q < 112
    a[disc] = code('da', 4)
    ang = np.arctan2((YY-cy)/.75, XX-cx)*16/6.2832
    a[disc & (((ang+(q > 84)*.5) % 1) < .04)] = code('da', 1)
    a[disc & ((abs(q-84) < 1) | (abs(q-56) < 1))] = code('da', 1)
    a[disc & ((abs(q-82) < 1) | (abs(q-54) < 1))] = code('da', 6)
    L.put(a)
    ring_canal(L, cx, cy, 100)
    for k in range(4):                                          # xích từ vòng mương kéo vào Lõi
        t = math.radians(45+90*k)
        p = [(cx+math.cos(t)*r, cy+math.sin(t)*r*.75) for r in range(60, 100, 6)]
        for i, (u, v) in enumerate(p):
            L.d.ellipse((round(u)-3, round(v)-2, round(u)+3, round(v)+2), None, code('da', 7 if i % 2 else 5))
        L.oval(*p[-1], 6, 4, 'vang', 2)
        L.oval(p[-1][0], p[-1][1]-1, 5, 3, 'vang', 5)
    north(L, m, (128, 640), (80, 182, 284, 484, 588, 692), (182, 284, 484, 588), (232, 246, 522, 538), (640,))
    w, e = ((212, 1), (560, 1), (736, 1)), ((200, 1), (700, 1))
    sides(L, w, e)
    bones(L, ((600, 640), (230, 250), (140, 700), (540, 200)))
    rubble(L, ((220, 470), (560, 480), (250, 640), (520, 700), (610, 170)))
    for x, y, h in ((92, 160, 26), (676, 420, 30), (90, 470, 22), (672, 560, 24), (300, 122, 18), (470, 122, 18)):
        crystal(L, x, y, h, 5)
    root(L, [(60, 640, 8), (100, 632, 6), (150, 646, 4), (186, 636, 1)], thorns=4, base=2)
    root(L, [(W-60, 630, 8), (W-110, 640, 6), (W-150, 628, 1)], thorns=3, base=2)
    cast_shadow(L, 1, 4, 6, 14)
    cast_shadow(L, 16, 19, 11, 21)
    ff = south(L, F, m)
    S = Scene(L, F)
    WB, f1 = cell_block(24, 1, 4, 6, 14, 2.2, 1)
    EB, f2 = cell_block(25, 16, 19, 11, 21, 2, -1)
    S.add('vach-re-tay', WB, 2.5, 14)
    S.add('vach-re-dong', EB, 17.5, 21)
    S.add('tinh-the', shards(33, tx(14.5), ty(5)), 14.5, 5)
    S.add('gai-cua', door_thorns(52, m, 118), 10, .4)
    S.fire([(x, 45) for x in (182, 284, 484, 588)]+wall_fires(w, e), 'nen', s=2.6)
    S.fire([f1], 'vat', 'vach-re-tay')
    S.fire([f2], 'vat', 'vach-re-dong')
    S.fire(ff, 'truoc')
    S.lights += [(cx, cy, 215, 2, 3.0), (m, 92, 80, 2, 1.6), (tx(14.5), ty(5), 100, 2, 2.0), *[(x, cy, 60, 2, 1.7) for x in range(90, W-80, 48)]]
    return S


def hanh_lang_gai():
    """Hành Lang Gai: hành lang ngục dài, bốn cột lớn, ba hố lưới ngang điểm gặp quái."""
    setup(16, 34)
    L, F, m = Layer(7), Layer(43), 320
    L.box(0, 0, W, H, 'da', 0)
    cobble(L, 58, 112, W-56, H-42, 25)
    aisle(L, m, 126, 112, H-42)
    for x0, x1 in ((112, 126), (W-126, W-112)):
        sludge(L, x0, x1, 114, H-42)
        for y in (150, 250, 440, 560, 720, 830):
            grate(L, x0, x1, y, y+40)
    for x in (5, 8, 11):
        pit(L, tx(x), ty(16), 36)
    north(L, m, (128, 200, 440, 512), (88, 164, 236, 404, 476, 552), (236, 404), (150, 214, 428, 488), (128, 440))
    w = ((250, 1), (430, 1), (590, 0), (770, 1), (884, 0))
    sides(L, w, w)
    bones(L, ((230, 230), (420, 300), (210, 560), (440, 600), (250, 800), (400, 860)))
    rubble(L, ((190, 300), (460, 220), (400, 420), (220, 660), (430, 760), (180, 860)))
    for x, y in ((74, 118), (W-74, 118)):
        barrel(L, x+(18 if x < m else -18), y)
    root(L, [(60, 330, 8), (96, 340, 6), (150, 326, 4), (184, 336, 1)], thorns=4, base=2)
    root(L, [(W-60, 520, 8), (W-100, 510, 6), (W-150, 524, 4), (W-176, 516, 1)], thorns=4, base=2)
    ff = south(L, F, m)
    S = Scene(L, F)
    for i, (n, x, z) in enumerate((('tru-re-tay-nam', 3, 22), ('tru-re-dong-nam', 13, 22), ('tru-re-tay-bac', 3, 10), ('tru-re-dong-bac', 13, 10))):
        cast_shadow(L, x-1.2, x+1.2, z-.8, z+.9)
        S.add(n, column(60+i, tx(x), ty(z)), x, z)
        # Đuốc gắn thân cột: một chậu đồng nhỏ mặt nam.
        torch(S.items[n][0], tx(x), ty(z)-66)
        S.fire([(tx(x), ty(z)-67)], 'vat', n, r=165, s=2.8)
    S.add('gai-cua', door_thorns(53, m, 118), 8, .4)
    S.fire([(236, 45), (404, 45), *wall_fires(w, w)], 'nen', r=145, s=2.4)
    S.fire(ff, 'truoc')
    S.lights += [(m, 92, 80, 2, 1.6), *[(tx(x), ty(16), 84, 2, 2.2) for x in (5, 8, 11)], *glows((119, W-119), 140, H-50)]
    return S


def them_re():
    """Thềm Rễ: phòng canh ngục bỏ hoang, nay là chỗ nghỉ: thảm, chỗ nằm, thùng, bệ đá phía đông. Ấm và sáng nhất hang."""
    setup(24, 26)
    L, F, m = Layer(9), Layer(44), 448
    L.box(0, 0, W, H, 'da', 0)
    cobble(L, 58, 112, W-56, H-42, 35)
    aisle(L, m, 126, 112, H-42)
    for x in range(tx(2.2), tx(9.4), 32):                       # nền lát chỗ nghỉ
        for y in range(ty(12), ty(19), 24):
            if L.r.random() < .88:
                k = 4+((x//32+y//24) % 2)
                L.box(x, y, x+30, y+22, 'da', k)
                L.line('da', k+1, (x, y), (x+30, y))
                L.line('da', 1, (x, y+23), (x+31, y+23))
                L.line('da', 1, (x+31, y), (x+31, y+23))
    rug(L, tx(5.3), ty(13.6), tx(8.9), ty(17.2))
    bedroll(L, tx(3.2), ty(18.6))
    bedroll(L, tx(4), ty(11.6))
    north(L, m, (250, 330, 566, 646), (96, 210, 290, 374, 522, 606, 690, 800), (210, 374, 522, 690), (330, 580), (646,))
    w, e = ((330, 1), (640, 1)), ((190, 1), (440, 1), (690, 1))
    sides(L, w, e)
    rubble(L, ((400, 300), (520, 520), (300, 640), (600, 660), (360, 190)))
    bones(L, ((560, 600),))
    for x, f in ((742, barrel), (768, barrel), (720, crate), (250, chest)):
        f(L, x, 118)
    cast_shadow(L, 1, 3, 2, 10)
    cast_shadow(L, 16, 22, 7, 11)
    ff = south(L, F, m)
    S = Scene(L, F)
    WB, f1 = cell_block(26, 1, 3, 2, 10, 2, 1)
    S.add('vach-re-tay', WB, 2, 10)
    S.add('goc-re', stores(34, tx(21), ty(21)), 21, 21)
    S.add('go-go-them-re', platform(35, 16, 22, 7, 11, .9), 19, 11)
    S.add('bac-go-them-re', steps(36, ((19, 11.35, 1.6, .7, .6), (19, 12.05, 1.6, .7, .3))), 19, 12.4)
    S.add('da-vun-go-them-re', loose_stones(37, tx(19), ty(11.9)), 19, 11.9)
    S.fire([(x, 45) for x in (210, 374, 522, 690)]+wall_fires(w, e), 'nen', r=185, s=3.1)
    S.fire([f1], 'vat', 'vach-re-tay')
    S.fire(ff, 'truoc')
    S.lights += [(tx(12), ty(12), 210, 1, 2.2), (tx(19), ty(10), 150, 1, 1.9), (tx(20), ty(20), 130, 1, 1.7), (tx(6.5), ty(15.5), 170, 1, 2.2), (tx(16), ty(19), 130, 1, 1.6)]
    return S


def long_re():
    """Lòng Rễ: sân tế của boss, vòng mương quanh ổ rễ, vách ngục lớn sau lưng. Tối và hồng đỏ nhất hang."""
    setup(24, 26)
    L, F, m = Layer(11), Layer(45), 448
    cx, cy = tx(12), ty(10)
    L.box(0, 0, W, H, 'da', 0)
    cobble(L, 58, 112, W-56, H-42, 45)
    aisle(L, m, 126, 460, H-42)
    q = np.hypot(XX-cx, (YY-cy)/.75)
    a = L.arr()
    disc = q < 182
    ang = np.arctan2((YY-cy)/.75, XX-cx)*20/6.2832
    a[disc] = code('da', 3)
    a[disc & (np.floor(ang+(q > 130)*.5) % 2 == 0)] = code('da', 4)
    a[disc & (((ang+(q > 130)*.5) % 1) < .03)] = code('da', 1)
    for r in (90, 130):
        a[disc & (abs(q-r) < 1)] = code('da', 1)
        a[disc & (abs(q-r+2) < 1)] = code('da', 6)
    L.put(a)
    ring_canal(L, cx, cy, 168, 14)
    for k in range(10):                                         # gân hồng từ ổ rễ lan ra vòng mương
        t = k/10*6.283+.3
        p = [(cx+math.cos(t+math.sin(r*.05+k)*.10)*r, cy+math.sin(t+math.sin(r*.05+k)*.10)*r*.75) for r in range(70, 170, 9)]
        L.line('da', 0, *[(u, v+1) for u, v in p], w=2)
        L.line('ngoc', 2, *p)
        L.line('ngoc', 4, *p[:5])
    L.box(0, 0, W, 112, 'da', 0)
    w, e = ((560, 1), (680, 1)), ((560, 1), (680, 1))
    sides(L, w, e)
    bones(L, ((250, 600), (640, 590), (300, 680), (590, 690), (270, 240), (620, 250), (210, 560)))
    rubble(L, ((260, 520), (640, 520), (360, 640), (540, 640), (220, 700), (680, 700)))
    for x, y, h in ((92, 520, 28), (W-92, 520, 28), (100, 718, 24), (W-100, 718, 24)):
        crystal(L, x, y, h, 5)
    cast_shadow(L, 1, 4, 6, 18)
    cast_shadow(L, 20, 23, 6, 18)
    shadow_band(L, 0, W, ty(2), 3, 6)
    ff = south(L, F, m)
    S = Scene(L, F)
    WB, f1 = cell_block(27, 1, 4, 6, 18, 2.2, 1)
    EB, f2 = cell_block(28, 20, 23, 6, 18, 2.2, -1)
    BW, fb = back_wall(29, 2, 2.8)
    S.add('vach-re-tay', WB, 2.5, 18)
    S.add('vach-re-dong', EB, 21.5, 18)
    S.add('vach-re-sau', BW, 12, 2)
    S.fire(wall_fires(w, e), 'nen', s=2.5)
    S.fire([f1], 'vat', 'vach-re-tay')
    S.fire([f2], 'vat', 'vach-re-dong')
    S.fire(fb, 'vat', 'vach-re-sau', s=2.6)
    S.fire(ff, 'truoc')
    S.lights += [(cx, cy, 250, 2, 3.0), *[(cx+math.cos(k/14*6.283)*174, cy+math.sin(k/14*6.283)*130, 62, 2, 1.5) for k in range(14)]]
    return S


ROOMS = {'cua-re': cua_re, 'loi-gai': loi_gai, 'hanh-lang-gai': hanh_lang_gai, 'them-re': them_re, 'long-re': long_re}
