"""T-149. Dựng GIF từng hiệu ứng, GIF tổng, preview và khung.json từ các dải PNG. Cần Pillow (venv ngoài repo).
Chạy: python build_gif.py   (C = B, riêng o-gai-* lấy từ A)"""
import json, shutil
from pathlib import Path
from PIL import Image
from vfxlib import SPEC, PAL

OUT = Path(__file__).resolve().parent
IDS = list(SPEC)
SPEC0 = dict(SPEC)
N, S = 30, 8          # texel; mỗi texel trong PNG dải = 4 px (K), GIF phóng ×8 -> khung 240 px
BG1, BG2, BGL = PAL['n1'][:3], PAL['n2'][:3], PAL['n4'][:3]
NAMES = {'o-gai-dat':'Ô Gai đặt','o-gai-dam':'Ô Gai đâm','o-gai-het':'Ô Gai hết hạn','mat-giap':'Mất 1 mảnh giáp','vo-giap':'Vỡ giáp (kèm choáng)',
 'dien-rong':'Diện rộng','dien-rong-phu':'Diện rộng phụ','boss-dap-re':'Boss đập rễ','boss-doi-giai-doan':'Boss đổi giai đoạn','dai-lua-kich':'Đài Lửa kích','dai-lua-chay':'Đài Lửa cháy'}

# Neo thực (texel trong khung 30x30) theo docstring script vẽ; khác neo (15,22) cũ trong khung.json. mat/vo-giap và boss-doi-giai-doan (15,15), dai-lua (15,27).
ANCHOR = {'mat-giap': (15, 15), 'vo-giap': (15, 15), 'boss-doi-giai-doan': (15, 15), 'dai-lua-kich': (15, 27), 'dai-lua-chay': (15, 27)}

def cave(size):
    bg = Image.new('RGB', (size, size), BG1)
    px = bg.load(); c = size // 15
    for y in range(size):
        for x in range(size):
            if (x // c + y // c) % 2: px[x, y] = BG2
    return bg

def frames_of(path, n, scale):
    im = Image.open(path).convert('RGBA'); assert im.size == (120 * n, 120), (path, im.size)
    out = []
    for i in range(n):
        f = im.crop((i * 120, 0, i * 120 + 120, 120)).resize((N * scale, N * scale), Image.NEAREST)
        bg = cave(N * scale); bg.paste(f, (0, 0), f); out.append(bg)
    return out

def save_gif(path, fr, ms, loop=True):
    p = [f.quantize(256, dither=Image.Dither.NONE) for f in fr]
    p[0].save(path, save_all=True, append_images=p[1:], duration=ms, loop=0, disposal=1, optimize=False)

def build(v, ids=None, spec=None):
    global SPEC
    if spec: SPEC = spec
    IDS = ids or globals()['IDS']
    meta = []
    for sid in IDS:
        n, ms, loop = SPEC[sid]
        src = OUT / f'{v}-{sid}.png'
        fr = frames_of(src, n, S)
        # hiệu ứng không lặp: dừng ở khung cuối thêm 500 ms để dễ nhìn, rồi lặp lại cả GIF
        save_gif(OUT / f'{v}-{sid}.gif', fr, [ms] * (n - 1) + [ms if loop else ms + 500])
        meta.append({'id': sid, 'name': NAMES[sid], 'frames': n, 'msPerFrame': ms, 'totalMs': n * ms, 'loop': loop,
                     'frameTexels': [30, 30], 'anchor': dict(zip('xy', ANCHOR.get(sid, (15, 22)))),
                     'gifNote': '' if loop else 'GIF giữ khung cuối thêm 500 ms trước khi lặp; trong game không lặp'})
    json.dump(meta, open(OUT / f'{v}-khung.json', 'w'), ensure_ascii=False, indent=1)
    # GIF tổng: lưới 4x3 (11 ô + 1 trống), mỗi ô 120 px (x4), chạy theo thời gian thực, chu kỳ 2400 ms, bước 60 ms
    T, step, cell, cols, rows = 2400, 60, 120, 4, 3
    small = {sid: frames_of(OUT / f'{v}-{sid}.png', SPEC[sid][0], 4) for sid in IDS}
    tong = []
    for k in range(T // step):
        t = k * step; sheet = Image.new('RGB', (cell * cols, cell * rows), BGL)
        for j, sid in enumerate(IDS):
            n, ms, loop = SPEC[sid]
            # mỗi hiệu ứng chạy lệch pha ngắn cho lưới sinh động, dừng khung cuối đến hết chu kỳ
            idx = (t // ms) % n if loop else min(n - 1, t // ms)
            sheet.paste(small[sid][idx], ((j % cols) * cell, (j // cols) * cell))
        tong.append(sheet)
    save_gif(OUT / f'{v}-tong.gif', tong, step)
    # preview tĩnh: mỗi hàng một hiệu ứng, n khung ×2 (60 px), canh trái; 16 cột tối đa
    pw = 16 * 60 + 8; prev = Image.new('RGB', (pw, 60 * len(IDS)), BGL)
    for r, sid in enumerate(IDS):
        for i, f in enumerate(frames_of(OUT / f'{v}-{sid}.png', SPEC[sid][0], 2)):
            prev.paste(f, (i * 60, r * 60))
    prev.save(OUT / f'{v}-preview.png', optimize=True)
    print(v, 'xong', (OUT / f'{v}-tong.gif').stat().st_size // 1024, 'KB tong')

def have(v, sid, d): return (d / f'{v}-{sid}.png').exists()

if __name__ == '__main__':
    import sys
    T139 = OUT.parent / 'T-139-vfx-hang'
    # Bản tạm 8 khung từ T-139 (ms/khung theo khung.json T-139)
    tam = OUT / 'tam-8-khung'; tam.mkdir(exist_ok=True)
    k139 = {d['id']: d for d in json.load(open(T139 / 'khung.json'))}
    spec8 = {sid: (8, k139[sid]['msPerFrame'], k139[sid]['loop']) for sid in IDS}
    for sid in IDS:
        for v in 'ab': shutil.copyfile(T139 / f'{v}-{sid}.png', tam / f'{v}-{sid}.png')
        shutil.copyfile(tam / (f'a-{sid}.png' if sid.startswith('o-gai') else f'b-{sid}.png'), tam / f'c-{sid}.png')
    import build_gif as me
    me.OUT = tam
    for v in 'abc': me.build(v, IDS, spec8)
    # Bộ chính 12-16 khung: chỉ các hiệu ứng Codex đã dựng đủ (C = B, riêng Ô Gai lấy A)
    me.OUT = OUT
    full = dict(SPEC0)
    for sid in IDS:
        src = OUT / (f'a-{sid}.png' if sid.startswith('o-gai') else f'b-{sid}.png')
        if src.exists(): shutil.copyfile(src, OUT / f'c-{sid}.png')
    for v in 'abc':
        ids = [s_ for s_ in IDS if have(v, s_, OUT)]
        me.build(v, ids, full)
