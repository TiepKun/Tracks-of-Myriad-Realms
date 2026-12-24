"""T-164 · Bộ nét vẽ cảnh dungeon pixel (sàn, tường, rễ, lá, nước, ánh sáng). Không đọc ảnh ngoài.

Mỗi texel của cảnh là một mã: vật liệu × 8 + bậc sáng (0 tối … 7 sáng). Ánh sáng chỉ dời bậc và đổi sắc (ấm, hồng, ngọc),
nên mọi thứ dưới đuốc cùng sáng lên mà vẫn đúng bảng màu, không có mảng tròn mờ đè lên hình.
"""
import importlib.util
import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[4]


def load(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


W, H = 768, 832                 # Cửa Rễ: 20 × 28 m, đúng roomProjection (src/render/pixel/project.ts)
LEFT, TOP = 64, 112
CLEAR = 255                     # mã "trống" của lớp vật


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
SELF_LIT = ('ngoc',)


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

    def __init__(self, seed=0, fill=CLEAR, w=W, h=H):
        self.im = Image.new('L', (w, h), fill)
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


YY, XX = np.mgrid[0:H, 0:W]
_g = np.random.default_rng(77)
JIT = np.kron(_g.random((H//2+1, W//2+1)), np.ones((2, 2)))[:H, :W] - .5     # rìa ánh sáng gãy theo cụm 2 texel


def noise(seed, cell, w=W, h=H):
    """Nhiễu trị 0..1, nội suy trơn giữa các nút cách `cell` texel."""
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


def root(L, pts, m='re', base=3, thorns=0, moss=None, outline=True, glow=False):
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
    if outline:
        sub[(best <= 1+1.3/r) & (best > 1)] = code(m, 0)
    ok = best <= 1
    sub[ok] = (ID[m]*8 + np.clip(np.round(lev), 1, 7).astype(int))[ok]
    if moss:
        n = noise(seed, 7)[y0:y1+1, x0:x1+1]
        g = ok & (lit > .3) & (n > .68)
        sub[g] = (ID[moss]*8 + np.clip(np.round(2+lit*3), 2, 6).astype(int))[g]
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


def leaves(L, x, y, rx, ry, m='la', n=None, size=3, base=3, dark=1):
    """Khóm lá: nền tối, rồi từng cụm lá nhọn sáng dần lên phía trên trái."""
    n = n or int(rx*ry/5)
    L.oval(x, y+1, rx, ry, m, dark)
    P = []
    for _ in range(n):
        a = L.r.random()*6.283
        q = math.sqrt(L.r.random())
        P.append((x+math.cos(a)*rx*q, y+math.sin(a)*ry*q))
    P.sort(key=lambda p: p[1]*.8+p[0]*.3, reverse=True)
    for u, v in P:
        l = base + ((y-v)/max(1, ry)*1.5 + (x-u)/max(1, rx)*.8) + L.r.random()*1.4-.7
        s = size-1+L.ri(0, 1)
        k = 1 if L.r.random() < .5 else -1
        L.poly(m, l-1.4, (u-s, v+1), (u, v-s), (u+s, v+2), (u, v+s))
        L.poly(m, l, (u-s*k, v), (u, v-s), (u+s*k*.4, v))
        L.dot(u, v-s, m, l+1)


def tuft(L, x, y, m='la', h=6, n=5, base=3):
    for i in range(n):
        k = i-(n-1)/2
        hh = h-abs(k)*1.3+L.ri(-1, 1)
        L.line(m, base-1+L.ri(0, 1), (x+k, y), (x+k*1.6, y-hh*.6), (x+k*2.3, y-hh))
        L.dot(x+k*2.3, y-hh, m, base+2)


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
