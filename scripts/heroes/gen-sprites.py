#!/usr/bin/env python3
"""T-118. Cắt sprite trước-trái cho DOM từ dữ liệu sheet đã chốt:
  - Nhà Chinh Phục nam/nữ (T-075 C, lưới 14x22)  -> src/assets/heroes/{nam,nu}.png
  - Ốc Bậc Thang (T-076 C, lưới 14x12)           -> src/assets/pets/oc-bac-thang.png
Chạy: python3 -I scripts/heroes/gen-sprites.py (Python 3, không cần PIL/cairo). Phóng trong game bằng CSS pixelated, bội số nguyên."""
import struct, zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
P = ROOT / 'docs/art/proposals'

def load(path, start, end, ns):
    src = path.read_text()
    a = src.index(start) if isinstance(start, str) else 0
    b = src.index(end, a)
    exec(src[a:b], ns)

# Bảng màu chữ -> hex lấy từ đầu b-build.py (T-103) trước khi nạp cairo.
d3 = (P / 'T-103-pet-pixel/b-build.py').read_text().split('lib=ct.CDLL')[0].split('# Lowercase p')[0]
ns = {'__file__': str(P / 'T-103-pet-pixel/b-build.py')}
exec(d3, ns)
C = ns['C']
C.update({k: ns['colors'][i] for k, i in zip('efijx', [5, 7, 15, 36, 22])})

# Nhà Chinh Phục T-075 C: C.update vật liệu + male/female + outline().
c = (P / 'T-075-nha-chinh-phuc-v3/c-build.py').read_text()
hns = {'C': dict(C)}
exec(c[c.index('# Four values'):c.index('sets=')], hns)
sets = [[hns['outline'](v) for v in t.split('/')] for t in (hns['male'], hns['female'])]
HC = hns['C']

# Ốc Bậc Thang T-076 C: art + right + snail().
o = (P / 'T-076-oc-bac-thang-v2/build.py').read_text()
sns = {}
exec(o[o.index('art = ['):o.index('rgb=fn(')], sns)
snail_rows = sns['snail'](2, 0)

def png(rows, pal):
    h, w = len(rows), len(rows[0])
    raw = b''
    for r in rows:
        raw += b'\x00'
        for ch in r:
            if ch == '.':
                raw += b'\0\0\0\0'
            else:
                hx = pal[ch]
                raw += bytes((int(hx[1:3], 16), int(hx[3:5], 16), int(hx[5:7], 16), 255))
    def chunk(t, d):
        x = struct.pack('>I', len(d)) + t + d
        return x + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    return b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 6, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b'')

(ROOT / 'src/assets/heroes').mkdir(parents=True, exist_ok=True)
(ROOT / 'src/assets/heroes/nam.png').write_bytes(png(sets[0][0], HC))
(ROOT / 'src/assets/heroes/nu.png').write_bytes(png(sets[1][0], HC))
(ROOT / 'src/assets/pets/oc-bac-thang.png').write_bytes(png(snail_rows, C))
print('ghi nam.png (14x22), nu.png (14x22), oc-bac-thang.png (14x12)')
