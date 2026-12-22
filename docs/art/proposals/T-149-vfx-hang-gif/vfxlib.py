"""T-149 (dựa T-139). Thư viện nhỏ dựng dải VFX 8 khung 30x30 texel, PNG 960x120 (vẽ x4), thuần Python 3, không cần PIL.
Dùng: from vfxlib import *; frames = [Frame() for _ in range(8)]; ...; save_strip('a', 'o-gai-dat', frames)."""
import struct, zlib, sys
from pathlib import Path
from math import floor, sqrt

OUT = Path(__file__).resolve().parent
N = 30
K = 4
# Bảng màu T-093 B (Rễ Đen Tương Phản Cao).
P = {
 'n0':'#0B0813','n1':'#14101F','n2':'#1B142C','n3':'#241A38','n4':'#302246','n5':'#43305C','n6':'#62417C','n7':'#8955A3',
 't0':'#4E154B','t1':'#821662','t2':'#BC1688','t3':'#F821B6','t4':'#FF63D8','t5':'#FFB3F2','t6':'#FFF1FB',
 'l0':'#851734','l1':'#D92532','l2':'#FF4925','l3':'#FF902A','l4':'#FFDD54','l5':'#FFF6BE',
 'g0':'#163737','g1':'#266052','g2':'#479476','g3':'#99D6A0','v0':'#D4AA57','v1':'#F6D888','v2':'#FFF3CD',
 'm0':'#3A2A3F','m1':'#BDA9CD','m2':'#F9EFF9',
 'c0':'#51C599','c1':'#83CDED','c2':'#A8E6CF','c3':'#B6EAC3','c4':'#B79AEA','c5':'#886AA5','c6':'#764397',
}
def rgb(h): return (int(h[1:3],16), int(h[3:5],16), int(h[5:7],16), 255)
PAL = {k: rgb(v) for k, v in P.items()}
ALLOWED = set(PAL.values())

class Frame:
    """Khung 30x30 texel, trong suốt lúc đầu. Màu là khóa trong P (vd 'l4') hoặc None để xóa."""
    def __init__(self): self.g = {}
    def px(self, x, y, c):
        x, y = int(floor(x + .5)), int(floor(y + .5))
        if 0 <= x < N and 0 <= y < N:
            if c is None: self.g.pop((x, y), None)
            else: self.g[(x, y)] = PAL[c]
    def get(self, x, y): return self.g.get((int(x), int(y)))
    def rect(self, x0, y0, x1, y1, c):
        for y in range(int(y0), int(y1) + 1):
            for x in range(int(x0), int(x1) + 1): self.px(x, y, c)
    def line(self, x0, y0, x1, y1, c):
        n = int(max(abs(x1 - x0), abs(y1 - y0))) or 1
        for i in range(n + 1): self.px(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, c)
    def disc(self, cx, cy, r, c):
        for y in range(N):
            for x in range(N):
                if (x - cx) ** 2 + (y - cy) ** 2 <= r * r + .25: self.px(x, y, c)
    def ellipse(self, cx, cy, rx, ry, c, ring=False):
        for y in range(N):
            for x in range(N):
                d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2
                if (ring and .55 <= d <= 1.05) or (not ring and d <= 1.02): self.px(x, y, c)
    def poly(self, pts, c):
        ys = [p[1] for p in pts]
        for y in range(int(min(ys)), int(max(ys)) + 1):
            xs = []
            for i in range(len(pts)):
                (xa, ya), (xb, yb) = pts[i], pts[(i + 1) % len(pts)]
                if (ya <= y + .01 < yb) or (yb <= y + .01 < ya): xs.append(xa + (y + .01 - ya) * (xb - xa) / (yb - ya))
            xs.sort()
            for i in range(0, len(xs) - 1, 2):
                for x in range(int(floor(xs[i] + .5)), int(floor(xs[i + 1] + .5)) + 1): self.px(x, y, c)
    def outline(self, c='n0', diag=False):
        """Viền 1 texel quanh mọi điểm đã vẽ (chỉ lên ô trống). Dùng để hiệu ứng đọc rõ trên nền tối."""
        add = []
        for (x, y) in list(self.g):
            for dx, dy in ((1,0),(-1,0),(0,1),(0,-1)) + (((1,1),(1,-1),(-1,1),(-1,-1)) if diag else ()):
                q = (x + dx, y + dy)
                if 0 <= q[0] < N and 0 <= q[1] < N and q not in self.g: add.append(q)
        for q in add: self.g[q] = PAL[c]
    def paste(self, other, dx=0, dy=0):
        for (x, y), v in other.g.items():
            if 0 <= x + dx < N and 0 <= y + dy < N: self.g[(x + dx, y + dy)] = v

def _chunk(t, d):
    c = struct.pack('>I', len(d)) + t + d
    return c + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)

def write_png(path, w, h, pix):
    """pix(x,y) -> (r,g,b,a)."""
    raw = bytearray()
    for y in range(h):
        raw.append(0)
        for x in range(w): raw += bytes(pix(x, y))
    Path(path).write_bytes(b'\x89PNG\r\n\x1a\n' + _chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 6, 0, 0, 0)) + _chunk(b'IDAT', zlib.compress(bytes(raw), 9)) + _chunk(b'IEND', b''))

SPEC = {  # id: (số khung, ms/khung, lặp)
 'o-gai-dat': (14, 60, False), 'o-gai-dam': (12, 55, False), 'o-gai-het': (14, 60, False),
 'mat-giap': (12, 55, False), 'vo-giap': (16, 60, False), 'dien-rong': (16, 55, False),
 'dien-rong-phu': (12, 60, False), 'boss-dap-re': (16, 60, False), 'boss-doi-giai-doan': (16, 70, False),
 'dai-lua-kich': (14, 70, False), 'dai-lua-chay': (12, 90, True),
}

def save_strip(variant, sid, frames):
    n = SPEC[sid][0]
    assert len(frames) == n, f'{sid} cần đúng {n} khung'
    for f in frames:
        bad = {v for v in f.g.values() if v not in ALLOWED}
        assert not bad, f'{sid}: màu ngoài bảng {bad}'
    def pix(x, y):
        return frames[x // (N * K)].g.get(((x % (N * K)) // K, y // K), (0, 0, 0, 0))
    p = OUT / f'{variant}-{sid}.png'
    write_png(p, N * K * n, N * K, pix)
    print('ghi', p.name)

def read_png(path):
    d = Path(path).read_bytes(); pos, idat = 8, b''
    while pos < len(d):
        n, t = struct.unpack('>I4s', d[pos:pos + 8]); body = d[pos + 8:pos + 8 + n]
        if t == b'IHDR': w, h, depth, ctype, _, _, il = struct.unpack('>IIBBBBB', body); assert (depth, il) == (8, 0)
        elif t == b'IDAT': idat += body
        pos += 12 + n
    bpp = {6: 4, 2: 3}[ctype]; raw = zlib.decompress(idat); stride = w * bpp
    rows, prev = [], bytearray(stride)
    for y in range(h):
        f = raw[y * (stride + 1)]; cur = bytearray(raw[y * (stride + 1) + 1:(y + 1) * (stride + 1)])
        for i in range(stride):
            a = cur[i - bpp] if i >= bpp else 0; b = prev[i]; c = prev[i - bpp] if i >= bpp else 0
            if f == 1: cur[i] = (cur[i] + a) & 255
            elif f == 2: cur[i] = (cur[i] + b) & 255
            elif f == 3: cur[i] = (cur[i] + ((a + b) >> 1)) & 255
            elif f == 4:
                p = a + b - c; pa, pb, pc = abs(p - a), abs(p - b), abs(p - c)
                cur[i] = (cur[i] + (a if pa <= pb and pa <= pc else (b if pb <= pc else c))) & 255
        rows.append(cur); prev = cur
    def get(x, y):
        o = x * bpp; r = rows[y]
        return (r[o], r[o+1], r[o+2], r[o+3] if bpp == 4 else 255)
    return w, h, get

def check_strip(path, n=8):
    """Kiểm định dạng: 960x120, mỗi khối 4x4 đồng nhất, màu nằm trong bảng, ít nhất 15 điểm mỗi khung."""
    w, h, get = read_png(path); assert (w, h) == (120 * n, 120), (path, w, h)
    for fi in range(n):
        n = 0
        for ty in range(N):
            for tx in range(N):
                X, Y = (fi * N + tx) * K, ty * K
                b = {get(X + i, Y + j) for i in range(K) for j in range(K)}
                assert len(b) == 1, f'{path} khối không đồng nhất ({X},{Y})'
                v = next(iter(b))
                if v[3]:
                    n += 1; assert v in ALLOWED, f'{path} màu ngoài bảng {v}'
        assert n >= 15, f'{path} khung {fi} gần như trống ({n} điểm)'
    return True
