#!/usr/bin/env python3
"""T-125. Cắt ô "trước trái" (ô đầu, 14x22 texel) của hai bộ đổi dáng T-105 C cho Tủ đồ:
  docs/art/proposals/T-105-trang-phuc/c-{nam,nu}-{rung-mua,hang-gai}-1x.png  (tờ 4 hướng, 56x22)
  -> src/assets/heroes/{nam,nu}-{non-tan-rung,trum-re-dem}.png
Bộ khởi đầu dùng nam.png / nu.png do gen-sprites.py tạo. Chạy: python3 -I scripts/heroes/gen-outfits.py
Python 3 thuần (zlib), không cần PIL. Chỉ đọc docs/art/proposals/, không sửa gì ở đó."""
import struct, zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'docs/art/proposals/T-105-trang-phuc'
DST = ROOT / 'src/assets/heroes'
CELL_W = 14
MAP = {'rung-mua': 'non-tan-rung', 'hang-gai': 'trum-re-dem'}

def read_png(path):
    d = path.read_bytes()
    assert d[:8] == b'\x89PNG\r\n\x1a\n'
    i, idat = 8, b''
    while i < len(d):
        n, = struct.unpack('>I', d[i:i + 4])
        t = d[i + 4:i + 8]
        if t == b'IHDR':
            w, h, bd, ct = struct.unpack('>IIBB', d[i + 8:i + 18])
            assert bd == 8 and ct == 6, 'cần RGBA 8-bit'
        elif t == b'IDAT':
            idat += d[i + 8:i + 8 + n]
        i += 12 + n
    raw, bpp, st, pos = zlib.decompress(idat), 4, w * 4, 0
    rows, prev = [], bytearray(st)
    for _ in range(h):
        f = raw[pos]
        line = bytearray(raw[pos + 1:pos + 1 + st])
        pos += 1 + st
        for x in range(st):
            a = line[x - bpp] if x >= bpp else 0
            b = prev[x]
            c = prev[x - bpp] if x >= bpp else 0
            if f == 1: line[x] = (line[x] + a) & 255
            elif f == 2: line[x] = (line[x] + b) & 255
            elif f == 3: line[x] = (line[x] + ((a + b) >> 1)) & 255
            elif f == 4:
                pa, pb, pc = abs(b - c), abs(a - c), abs(a + b - 2 * c)
                line[x] = (line[x] + (a if pa <= pb and pa <= pc else (b if pb <= pc else c))) & 255
        rows.append(line)
        prev = line
    return w, h, rows

def write_png(path, w, h, rows):
    raw = b''.join(b'\x00' + bytes(r) for r in rows)
    def chunk(t, d):
        x = struct.pack('>I', len(d)) + t + d
        return x + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    path.write_bytes(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 6, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b''))

DST.mkdir(parents=True, exist_ok=True)
for body in ('nam', 'nu'):
    for region, outfit in MAP.items():
        w, h, rows = read_png(SRC / f'c-{body}-{region}-1x.png')
        assert w == CELL_W * 4, w
        write_png(DST / f'{body}-{outfit}.png', CELL_W, h, [r[:CELL_W * 4] for r in rows])
        print(f'ghi {body}-{outfit}.png ({CELL_W}x{h})')
