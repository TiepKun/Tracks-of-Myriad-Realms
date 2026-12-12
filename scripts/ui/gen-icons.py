#!/usr/bin/env python3
"""T-124. Cắt ba icon HUD 16x16 (La bàn, Đèn, Sổ dò dấu) từ docs/art/proposals/T-105-trang-phuc/c-icon.png (T-105 C).
Tờ nguồn 576x312 có ba hàng cỡ phóng 1x, 4x, 12x; hàng 1x có tâm các icon ở x = 96, 288, 480 và đáy ở y = 24 (build.py của đề xuất).
Ra src/assets/ui/icon-<id>.png (16x16, nền trong suốt). Hiển thị nearest ở HUD. Chạy: python3 -I scripts/ui/gen-icons.py (không cần PIL)."""
import struct, zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'docs/art/proposals/T-105-trang-phuc/c-icon.png'
OUT = ROOT / 'src/assets/ui'
ICONS = [('la-ban', 88), ('den', 280), ('so', 472)]
TOP, SIZE = 8, 16

def read_png(path):
    d = path.read_bytes()
    assert d[:8] == b'\x89PNG\r\n\x1a\n'
    pos, idat, w, h = 8, b'', 0, 0
    while pos < len(d):
        n, t = struct.unpack('>I4s', d[pos:pos + 8])
        body = d[pos + 8:pos + 8 + n]
        if t == b'IHDR':
            w, h, depth, ctype, _, _, il = struct.unpack('>IIBBBBB', body)
            assert (depth, ctype, il) == (8, 6, 0), 'cần RGBA 8 bit không xen kẽ'
        elif t == b'IDAT':
            idat += body
        pos += 12 + n
    raw, bpp, stride = zlib.decompress(idat), 4, w * 4
    rows, prev = [], bytearray(stride)
    for y in range(h):
        f = raw[y * (stride + 1)]
        cur = bytearray(raw[y * (stride + 1) + 1:(y + 1) * (stride + 1)])
        for i in range(stride):
            a = cur[i - bpp] if i >= bpp else 0
            b = prev[i]
            c = prev[i - bpp] if i >= bpp else 0
            if f == 1: cur[i] = (cur[i] + a) & 255
            elif f == 2: cur[i] = (cur[i] + b) & 255
            elif f == 3: cur[i] = (cur[i] + ((a + b) >> 1)) & 255
            elif f == 4:
                p = a + b - c
                pa, pb, pc = abs(p - a), abs(p - b), abs(p - c)
                pr = a if pa <= pb and pa <= pc else (b if pb <= pc else c)
                cur[i] = (cur[i] + pr) & 255
        rows.append(cur)
        prev = cur
    return w, h, rows

def write_png(path, rows):
    h, w = len(rows), len(rows[0]) // 4
    raw = b''.join(b'\x00' + bytes(r) for r in rows)
    def chunk(t, d):
        c = struct.pack('>I', len(d)) + t + d
        return c + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    path.write_bytes(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 6, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b''))


OUT.mkdir(parents=True, exist_ok=True)
w, h, rows = read_png(SRC)
assert (w, h) == (576, 312)
for name, x0 in ICONS:
    cell = [bytearray(rows[y][x0 * 4:(x0 + SIZE) * 4]) for y in range(TOP, TOP + SIZE)]
    # Không được có điểm ảnh ngay sát ngoài ô (đảm bảo cắt đủ icon).
    for y in range(TOP - 1, TOP + SIZE + 1):
        for x in (x0 - 1, x0 + SIZE):
            assert rows[y][x * 4 + 3] == 0, f'{name}: điểm ảnh ngoài ô tại ({x},{y})'
    assert any(p[3] for r in cell for p in [r[i:i + 4] for i in range(0, len(r), 4)]), f'{name}: ô rỗng'
    write_png(OUT / f'icon-{name}.png', cell)
    print('ghi', name)
