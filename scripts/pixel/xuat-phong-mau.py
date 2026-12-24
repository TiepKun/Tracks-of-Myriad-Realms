#!/usr/bin/env python3
"""T-153, T-164 · Xuất atlas pixel 2D cho các phòng Hang Rễ Gai (bảng vật của mỗi phòng: ROOMS).

Cảnh vật (sàn, tường, khối ngục, cột, đuốc) vẽ ở scripts/pixel/ham_nguc.py theo kiểu "C · Hầm ngục đuốc lửa" (T-164).
Người, pet, Lõi Gai, ổ boss, Nhạn, Đài Lửa còn là nét Codex T-161 hoặc ghép tạm ở scripts/pixel/phong_ve.py (chờ T-162).

Chạy từ bất kỳ đâu, bằng Python 3 có Pillow (nét Codex dựng bằng Pillow 11.3):
    python3 -B scripts/pixel/xuat-phong-mau.py                 # ghi src/assets/pixel/chung/ và mọi phòng
    python3 -B scripts/pixel/xuat-phong-mau.py loi-gai         # chỉ một phòng (và chung/)
    python3 -B scripts/pixel/xuat-phong-mau.py --xem out       # thêm ảnh xem nhanh out-<phòng>-1x.png (không ghi vào repo)

Ra:
- src/assets/pixel/chung/: Nhà Chinh Phục, Cú La Bàn, bóng (dùng chung mọi phòng) + manifest.json.
- src/assets/pixel/<phòng>/: nen.png (sàn, tường bắc, tường hai bên, cửa), truoc.png (tường nam), lua*.png (đuốc), một tấm cho mỗi
  vật cản và mỗi vật có trạng thái (gai cửa, Đài Lửa, Lõi Gai, gờ đá, kén rễ…) + manifest.json (đọc bằng
  parseRoomManifest của src/render/pixel/room-atlas.ts). T-162 thay hình bằng cách thay PNG và manifest, không sửa code.
"""
import json
import sys

from PIL import Image

import ham_nguc
import phong_ve as v

OUT_ROOT = v.ROOT / 'src' / 'assets' / 'pixel'
NOTE = 'Tự sinh bởi scripts/pixel/xuat-phong-mau.py (T-153, T-164), đừng sửa tay.'


def box(x, z, w, d, **extra):
    return {'kind': 'box', 'x': x, 'z': z, 'w': w, 'd': d, **extra}


def circle(x, z, r, **extra):
    return {'kind': 'circle', 'x': x, 'z': z, 'r': r, **extra}


# ------------------------------------------------------------------------
# Bảng vật của mỗi phòng: chỗ đặt theo dữ liệu vùng (src/core/data/regions/hang-re-gai.ts, mét). Hình cảnh vật vẽ ở
# scripts/pixel/ham_nguc.py, khóa theo cùng `slug` và cùng id vật. `gates.sortZ` 0: gai nằm trong ô cửa vách bắc nên
# người áp sát cửa (z ≥ 0,35) luôn ở trước gai.
CUA_RE = dict(
    slug='cua-re', region='hrg-1-cua-re', name='Cửa Rễ', size=(20, 28), south_x=10, door_x=10,
    props={'vach-re-tay': box(2.5, 15, 3, 10), 'vach-re-dong': box(17.5, 12, 3, 8), 'goc-re': circle(5.5, 6, 1.4),
           'tinh-the': circle(15, 22, 1.2)},
    gates=[dict(gateId='cua-hrg-2', x=10, z=0.4, sortZ=0)],
)
LOI_GAI = dict(
    slug='loi-gai', region='hrg-2-loi-gai', name='Lõi Gai', size=(20, 28), south_x=10, door_x=10,
    props={'vach-re-tay': box(2.5, 10, 3, 8), 'vach-re-dong': box(17.5, 16, 3, 10), 'tinh-the': circle(14.5, 5, 1.3)},
    gates=[dict(gateId='cua-hrg-3', x=10, z=0.4, sortZ=0)],
    braziers=[dict(id='dai-lua-tinh-1', x=5, z=19)],
    encounter_art=[dict(anchorId='gap-hang-loi-gai', x=10, z=11, kind='loi-gai', whenCleared=False, seed=1565),
                   dict(anchorId='gap-hang-loi-gai', x=10, z=11, kind='loi-gai-vo', whenCleared=True, seed=1566)],
    preview=((10, 16), (8.8, 17.3)),
)
HANH_LANG = dict(
    slug='hanh-lang-gai', region='hrg-3-hanh-lang-gai', name='Hành Lang Gai', size=(16, 34), south_x=8, door_x=8,
    props={'tru-re-tay-nam': circle(3, 22, 1.3), 'tru-re-dong-nam': circle(13, 22, 1.3),
           'tru-re-tay-bac': circle(3, 10, 1.3), 'tru-re-dong-bac': circle(13, 10, 1.3)},
    gates=[dict(gateId='cua-hrg-4', x=8, z=0.4, sortZ=0)],
    preview=((8, 18.5), (6.8, 19.6)),
)
THEM_RE = dict(
    slug='them-re', region='hrg-4-them-re', name='Thềm Rễ', size=(24, 26), south_x=12, door_x=12,
    props={'vach-re-tay': box(2, 6, 2, 8), 'goc-re': circle(21, 21, 1.4)},
    braziers=[dict(id='dai-lua-tinh-2', x=4, z=15)],
    ledges=[dict(ledgeId='go-them-re', box=(19, 9, 6, 4), h=0.9)],
    flag_art=[
        dict(id='bac-go-them-re', flag='bac:hrg-them-re', whenSet=True, x=19, z=12.4, sortZ=11.01, ledge='go-them-re'),
        dict(id='da-vun-go-them-re', flag='bac:hrg-them-re', whenSet=False, x=19, z=11.9, sortZ=11.01, ledge='go-them-re'),
        dict(id='hat-them-re', kind='hat-mua', flag='bac:hrg-them-re', whenSet=True, x=19, z=8.8, sortZ=8.8,
             clue='hat-them-re', seed=1607),
    ],
    preview=((12, 16), (10.8, 17.2)),
)
LONG_RE = dict(
    slug='long-re', region='hrg-5-long-re', name='Lòng Rễ', size=(24, 26), south_x=12, door_x=None,
    props={'vach-re-tay': box(2.5, 12, 3, 12), 'vach-re-dong': box(21.5, 12, 3, 12), 'vach-re-sau': box(12, 1, 24, 2)},
    encounter_art=[dict(anchorId='gap-hang-me-re', x=12, z=10, kind='o-me-re', whenCleared=False, seed=1624),
                   dict(anchorId='gap-hang-me-re', x=12, z=10, kind='o-me-re-tan', whenCleared=True, seed=1625)],
    # Kén rễ đứng ở chân vách sau (mép nam z 2): khóa 2,01 để vẽ sau vách, người (z ≥ 2,35) luôn ở trước kén.
    flag_art=[dict(id='ken-nhan', kind='ken-nhan', flag='nhan-duoc-cuu', whenSet=False, x=12, z=2, sortZ=2.01, seed=1626)],
    preview=((12, 5.2), (10.8, 6.2)),
)

ROOMS = {r['slug']: r for r in [CUA_RE, LOI_GAI, HANH_LANG, THEM_RE, LONG_RE]}
ENCOUNTER_ART = {'loi-gai': v.thorn_core, 'loi-gai-vo': v.thorn_core_broken, 'o-me-re': v.boss_nest,
                 'o-me-re-tan': v.boss_nest_withered}
FLAG_ART = {
    'hat-mua': lambda R, d: v.rain_glint(d['seed']),
    'ken-nhan': lambda R, d: v.nhan_cocoon(d['seed']),
}


def colliders_sort_z(col):
    """Khóa sâu tĩnh như colliderSortZ của src/render/pixel/ysort.ts (hộp không xoay: mép nam, tròn: tâm)."""
    return col['z'] + col['d'] / 2 if col['kind'] == 'box' else col['z']


def flame_sheet(*size):
    """Tấm lửa cháy lặp của ham_nguc.flame_frames, điểm chân giữa đáy ngọn."""
    frames = ham_nguc.flame_frames(*size)
    img, s = v.sheet_of(frames, frames[0].width // 2, frames[0].height - 4)
    s['clips'] = {'chay': {'frames': list(range(len(frames))), 'ms': 90, 'loop': True}}
    return img, s


FLAMES = {'lua': (), 'lua-lon': (17, 34)}


def build_actors():
    out = OUT_ROOT / 'chung'
    out.mkdir(parents=True, exist_ok=True)
    sheets, files = {}, {}
    for name, fn, source in (('nguoi', v.hero_sheet, 'codex'), ('cu-la-ban', v.pet_sheet, 'codex'),
                             ('bong', v.shadow_sheet, 'codex')):
        img, s = fn()
        img.save(out / f'{name}.png', optimize=True)
        s = dict(s)
        s.setdefault('clips', {})
        s['file'] = f'{name}.png'
        sheets[name] = s
        files[name] = source
    manifest = {'id': 'chung', 'note': NOTE, 'sheets': sheets, 'sources': files}
    (out / 'manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    print('ghi', out.relative_to(v.ROOT), len(sheets), 'tấm')


def build_room(cfg):
    R = v.Room(cfg['size'], cfg['south_x'], cfg['door_x'])
    out = OUT_ROOT / cfg['slug']
    out.mkdir(parents=True, exist_ok=True)
    for old in out.glob('*.png'):
        old.unlink()
    files, sheets = {}, {}

    def put(name, img, sheet, source):
        img.save(out / f'{name}.png', optimize=True)
        files[name] = source
        sheet = dict(sheet)
        sheet.setdefault('clips', {})
        sheet['file'] = f'{name}.png'
        sheets[name] = sheet

    scene = ham_nguc.ROOMS[cfg['slug']]()
    art = scene.render()
    nen, truoc = art['nen'], art['truoc']
    assert nen.size == truoc.size == (R.W, R.H), (nen.size, (R.W, R.H))
    nen.save(out / 'nen.png', optimize=True)
    truoc.save(out / 'truoc.png', optimize=True)
    files['nen'] = files['truoc'] = 'claude'

    def scenery(name, sheet=None):
        """Đưa hình vật `name` của ham_nguc vào atlas; trả tên tấm."""
        img, ax, ay = art['sprites'][name]
        put(sheet or name, img, v.single(img, ax, ay), 'claude')
        return sheet or name

    props = []
    for name, col in cfg['props'].items():
        fz = colliders_sort_z(col)
        props.append({'id': name, 'sheet': scenery(name), 'x': col['x'], 'z': fz, 'sortZ': fz, 'collider': col})

    # Đuốc cháy: vị trí theo texel của phòng; đuốc gắn trên vật thì mờ cùng vật.
    flames = []
    for i, f in enumerate(art['fires']):
        if f['sheet'] not in sheets:
            put(f['sheet'], *flame_sheet(*FLAMES[f['sheet']]), 'claude')
        flame = {'sheet': f['sheet'], 'x': int(f['x']), 'y': int(f['y']), 'layer': f['layer'], 'phaseMs': i * 210 % 720}
        if f['owner']:
            flame['prop'] = f['owner']
        flames.append(flame)

    gates = []
    for g in cfg.get('gates', []):
        gates.append({'gateId': g['gateId'], 'sheet': scenery('gai-cua'), 'x': g['x'], 'z': g['z'], 'sortZ': g['sortZ'],
                      'whenLocked': True})
    braziers = []
    for i, d in enumerate(cfg.get('braziers', [])):
        if 'dai-lua' not in sheets:
            img, s = v.brazier_sheet()
            put('dai-lua', img, s, 'ghep-tam')
        glow = f'anh-lua-{i + 1}'
        img, ax, ay = scene.glow(d['x'], d['z'])
        put(glow, img, v.single(img, ax, ay), 'claude')
        braziers.append({'id': d['id'], 'sheet': 'dai-lua', 'glow': glow, 'x': d['x'], 'z': d['z'], 'sortZ': d['z']})

    encounters = []
    for d in cfg.get('encounter_art', []):
        name = d['kind']
        if name not in sheets:
            img, ax, ay = ENCOUNTER_ART[name](d['seed'])
            put(name, img, v.single(img, ax, ay), 'ghep-tam')
        encounters.append({'anchorId': d['anchorId'], 'sheet': name, 'x': d['x'], 'z': d['z'], 'sortZ': d['z'],
                           'whenCleared': d['whenCleared']})

    ledges = []
    for d in cfg.get('ledges', []):
        x, z, w, dd = d['box']
        name = f"go-{d['ledgeId']}"
        scenery(name)
        ledges.append({'ledgeId': d['ledgeId'], 'sheet': name, 'x': x, 'z': z + dd / 2, 'sortZ': z + dd / 2,
                       'box': {'x': x, 'z': z, 'w': w, 'd': dd}, 'h': d['h']})

    flag_art = []
    for d in cfg.get('flag_art', []):
        name = d['id']
        if 'kind' in d:
            img, ax, ay = FLAG_ART[d['kind']](R, d)
            put(name, img, v.single(img, ax, ay), 'ghep-tam')
        else:
            scenery(name)
        item = {'id': d['id'], 'sheet': name, 'x': d['x'], 'z': d['z'], 'sortZ': d['sortZ'], 'flag': d['flag'],
               'whenSet': d['whenSet']}
        # ledge: hình gắn vào mặt nam của gờ (so sâu như khối gờ); clue: ẩn khi manh mối đã nhận phần thưởng.
        for k in ('ledge', 'clue'):
            if k in d:
                item[k] = d[k]
        flag_art.append(item)

    plate = v.name_plate(cfg['name'])
    put('bang-ten', plate, v.single(plate, 0, 0), 'codex')

    manifest = {
        'id': cfg['region'],
        'note': NOTE,
        'proj': R.proj(),
        'layers': {'nen': 'nen.png', 'truoc': 'truoc.png'},
        'sheets': sheets,
        'props': props,
        'flames': flames,
        'gates': gates,
        'ledges': ledges,
        'braziers': braziers,
        'encounters': encounters,
        'flagArt': flag_art,
        'hud': {'name': {'sheet': 'bang-ten', 'x': 8, 'y': 8, 'text': cfg['name']}},
        'sources': files,
    }
    (out / 'manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    print('ghi', out.relative_to(v.ROOT), len(sheets), 'tấm + nen/truoc', R.W, 'x', R.H)
    return R, manifest, nen, truoc


def draw_flames(world, room_dir, manifest, layer, prop=None):
    for f in manifest['flames']:
        if f['layer'] == layer and f.get('prop') == prop:
            s = manifest['sheets'][f['sheet']]
            world.alpha_composite(Image.open(room_dir / s['file']).crop((0, 0, s['w'], s['h'])), (f['x'] - s['ax'], f['y'] - s['ay']))


def preview(base, R, manifest, nen, truoc, hero, pet, flags=None):
    """Ghép xem nhanh (không phải ảnh nghiệm thu; ảnh nghiệm thu chụp từ trang phong-mau.html)."""
    chung = json.loads((OUT_ROOT / 'chung' / 'manifest.json').read_text(encoding='utf-8'))
    room_dir = OUT_ROOT / manifest_slug(manifest)
    world = nen.copy()
    draw_flames(world, room_dir, manifest, 'nen')
    items = []
    def on_ledge(x, z):
        """Gờ có mặt gờ chứa chân (x, z) (vật đặt trên gờ: vẽ nâng theo h, sau khối gờ), hoặc None."""
        return next((l for l in manifest['ledges'] if abs(x - l['box']['x']) <= l['box']['w'] / 2
                     and abs(z - l['box']['z']) <= l['box']['d'] / 2), None)
    flags = set(flags or [])
    for p in manifest['props'] + manifest['ledges']:
        items.append((p['sortZ'], room_dir, manifest['sheets'][p['sheet']], p['x'], p['z'], 0, p.get('id')))
    for p in manifest['braziers'] + manifest['encounters'] + manifest['flagArt']:
        if 'flag' in p and p['whenSet'] != (p['flag'] in flags):
            continue
        l = on_ledge(p['x'], p['z'])
        key, y = (l['sortZ'] + .001, l['h']) if l else (p['sortZ'], 0)
        items.append((key, room_dir, manifest['sheets'][p['sheet']], p['x'], p['z'], y, None))
    for (x, z), name in ((hero, 'nguoi'), (pet, 'cu-la-ban')):
        items.append((z, OUT_ROOT / 'chung', chung['sheets'][name], x, z, 0, None))
    sh = Image.open(OUT_ROOT / 'chung' / 'bong.png')
    for who, (x, z) in ((0, hero), (1, pet)):
        world.alpha_composite(sh.crop((who * 36, 0, who * 36 + 36, 12)), (R.tx(x) - 18, R.ty(z) - 6))
    for _, folder, s, x, z, y, prop in sorted(items, key=lambda t: t[0]):
        img = Image.open(folder / s['file'])
        cellimg = img.crop((0, 0, s['w'], s['h']))
        world.alpha_composite(cellimg, (R.tx(x) - s['ax'], R.ty(z, y) - s['ay']))
        if prop:
            draw_flames(world, room_dir, manifest, 'vat', prop)
    world.alpha_composite(truoc)
    draw_flames(world, room_dir, manifest, 'truoc')
    hx, hy = R.tx(hero[0]), R.ty(hero[1])
    cx = min(max(0, hx - 240), R.W - 480)
    cy = min(max(0, hy - 157), R.H - 270)
    view = world.crop((cx, cy, cx + 480, cy + 270))
    view.alpha_composite(Image.open(room_dir / 'bang-ten.png'), (8, 8))
    view.save(f'{base}-1x.png')
    world.save(f'{base}-world.png')


def manifest_slug(manifest):
    return next(s for s, r in ROOMS.items() if r['region'] == manifest['id'])


if __name__ == '__main__':
    args = [a for a in sys.argv[1:]]
    base = None
    if '--xem' in args:
        i = args.index('--xem')
        base = args[i + 1]
        del args[i:i + 2]
    slugs = args or list(ROOMS)
    build_actors()
    for slug in slugs:
        cfg = ROOMS[slug]
        R, m, nen, truoc = build_room(cfg)
        if base:
            sp = cfg.get('preview', ((10, 21), (8.8, 22.3)))
            preview(f'{base}-{slug}', R, m, nen, truoc, *sp)
            if m['flagArt']:
                preview(f'{base}-{slug}-co', R, m, nen, truoc, *sp, flags=[a['flag'] for a in m['flagArt']])
