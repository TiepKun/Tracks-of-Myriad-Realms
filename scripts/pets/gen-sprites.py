#!/usr/bin/env python3
"""T-111. Cắt sprite 12x12 texel (trước-trái) từ dữ liệu sheet T-103 B thành PNG trong suốt cho DOM.
Chạy: python3 -I scripts/pets/gen-sprites.py (cần Python 3, không cần PIL). Phóng to trong game bằng CSS pixelated, bội số nguyên."""
import struct, zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
D = ROOT / 'docs/art/proposals/T-103-pet-pixel'
src = (D / 'b-build.py').read_text()
head = src.split('lib=ct.CDLL')[0].replace('Path(__file__).resolve().parent', 'D')
view_fn = src[src.index('def view'):src.index('def begin')]
ns = {'D': D}
exec(head + view_fn, ns)  # nạp C (bảng màu), pets, view()

def png(rows):
    h, w = len(rows), len(rows[0])
    raw = b''.join(b'\x00' + b''.join(bytes(px) for px in r) for r in rows)
    def chunk(t, d):
        c = struct.pack('>I', len(d)) + t + d
        return c + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    return b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 6, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b'')

out = ROOT / 'src/assets/pets'
out.mkdir(parents=True, exist_ok=True)
for p in ns['pets']:
    rows = ns['view'](p, 0)
    rows = ['.' * 12] * (12 - len(rows)) + list(rows)  # canh đáy, đủ 12 hàng
    pix = []
    for r in rows:
        line = []
        for ch in r:
            if ch == '.':
                line.append((0, 0, 0, 0))
            else:
                hx = ns['C'][ch]
                line.append((int(hx[1:3], 16), int(hx[3:5], 16), int(hx[5:7], 16), 255))
        pix.append(line)
    (out / f'{p[0]}.png').write_bytes(png(pix))
    print('ghi', p[0])
