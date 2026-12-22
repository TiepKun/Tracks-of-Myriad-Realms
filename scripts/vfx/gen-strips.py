#!/usr/bin/env python3
"""T-112/T-124. Thu dải VFX về cỡ texel gốc: mỗi dải 8 khung 30x30 texel, PNG nguồn vẽ x4 (960x120) nên lấy một mẫu mỗi 4 px.
Nguồn: T-107 A (chiêu pet đầu tiên) và T-120 B (Vỏ Xoắn, Dựng Bậc của Ốc).
Ra src/assets/vfx/<id>.png (240x30). Chạy: python3 -I scripts/vfx/gen-strips.py (Python 3, không cần PIL)."""
import struct, zlib, json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'src/assets/vfx'
T107 = ROOT / 'docs/art/proposals/T-107-vfx-pixel'
T120 = ROOT / 'docs/art/proposals/T-120-vfx-oc'
# (id đầu ra, tệp nguồn)
STRIPS = [(i, T107 / f'a-{i}.png') for i in ['che-mua', 'chi-cong', 'thuan-hoa',
          'danh-thuong-nam-o', 'ky-nang-nam-o', 'danh-thuong-bo-den', 'ky-nang-bo-den', 'danh-thuong-cu', 'ky-nang-cu']]
STRIPS += [('vo-xoan', T120 / 'b-vo-xoan.png'), ('dung-bac-oc', T120 / 'b-dung-bac-oc.png')]
K = 4
HANG = json.loads((ROOT / 'scripts/vfx/hang-strips.json').read_text(encoding='utf8'))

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
sizes = {}
STRIPS += [(m['id'], ROOT / m['src']) for m in HANG]
for i, src in STRIPS:
    w, h, rows = read_png(src)
    assert h == 120 and w % 120 == 0, f'{i}: cỡ {w}x{h} không phải dải x4 khung 30x30'
    small = []
    for y in range(0, h, K):
        line = bytearray()
        for x in range(0, w, K):
            block = {tuple(rows[y + dy][(x + dx) * 4:(x + dx) * 4 + 4]) for dy in range(K) for dx in range(K)}
            assert len(block) == 1, f'{i}: khối {K}x{K} tại ({x},{y}) không đồng nhất'
            line += bytes(next(iter(block)))
        small.append(line)
    write_png(OUT / f'{i}.png', small)
    print('ghi', i, w // 120, 'khung')
    sizes[i] = w // 120

# T-138: định nghĩa dải hang sinh từ hang-strips.json (số khung, ms, loop lấy từ khung.json; anchor ghi đè nếu có).
lines = ['// tự sinh bởi scripts/vfx/gen-strips.py từ scripts/vfx/hang-strips.json, đừng sửa tay.',
         "import type { VfxDef } from './vfx-defs';", '',
         'export const VFX_HANG: Readonly<Record<string, VfxDef>> = {']
for m in HANG:
    spec = {x['id']: x for x in json.loads((ROOT / m['khung']).read_text(encoding='utf8'))}[m['khungId']]
    assert spec['frames'] == sizes[m['id']], f"{m['id']}: PNG {sizes[m['id']]} khung, json {spec['frames']}"
    a = m.get('anchor') or spec['anchor']
    lines.append(f"  '{m['id']}': {{ id: '{m['id']}', frames: {spec['frames']}, msPerFrame: {spec['msPerFrame']}, loop: {'true' if spec['loop'] else 'false'}, "
                 f"anchor: {{ x: {a['x']}, y: {a['y']} }}, lift: {m['lift']}, group: 'hang' }},")
lines += ['};', '']
(ROOT / 'src/render/vfx-hang.gen.ts').write_text('\n'.join(lines), encoding='utf8')
