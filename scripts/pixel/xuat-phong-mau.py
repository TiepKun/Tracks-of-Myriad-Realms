#!/usr/bin/env python3
"""T-153 · Xuất atlas pixel 2D cho các phòng Hang Rễ Gai từ nét Codex T-161 (bảng cấu hình mỗi phòng: ROOMS).

Chạy từ bất kỳ đâu, bằng Python 3 có Pillow (nét Codex dựng bằng Pillow 11.3):
    python3 -B scripts/pixel/xuat-phong-mau.py                 # ghi src/assets/pixel/chung/ và mọi phòng
    python3 -B scripts/pixel/xuat-phong-mau.py loi-gai         # chỉ một phòng (và chung/)
    python3 -B scripts/pixel/xuat-phong-mau.py --xem out       # thêm ảnh xem nhanh out-<phòng>-1x.png (không ghi vào repo)

Ra:
- src/assets/pixel/chung/: Nhà Chinh Phục, Cú La Bàn, bóng (dùng chung mọi phòng) + manifest.json.
- src/assets/pixel/<phòng>/: nen.png (sàn, vách bắc, vách hai bên, cửa), truoc.png (lối nam ở mép nam), một tấm cho mỗi
  vật cản và mỗi vật có trạng thái (gai cửa, Đài Lửa, Lõi Gai, gờ đá, kén rễ…) + manifest.json (đọc bằng
  parseRoomManifest của src/render/pixel/room-atlas.ts). T-162 thay hình bằng cách thay PNG và manifest, không sửa code.

Nét vẽ dùng chung ở scripts/pixel/phong_ve.py. Phần GHÉP TẠM (chờ Codex vẽ lại khi có credit) ghi trong
docs/art/ingame/T-153/README.md.
"""
import json
import sys

from PIL import Image

import phong_ve as v
from phong_ve import N0, N1, N2, N3, N5, N6, N7, Q1, Q2, Q4, Art, b, rng

OUT_ROOT = v.ROOT / 'src' / 'assets' / 'pixel'
NOTE = 'Tự sinh bởi scripts/pixel/xuat-phong-mau.py (T-153), đừng sửa tay.'


def box(x, z, w, d, **extra):
    return {'kind': 'box', 'x': x, 'z': z, 'w': w, 'd': d, **extra}


def circle(x, z, r, **extra):
    return {'kind': 'circle', 'x': x, 'z': z, 'r': r, **extra}


# ------------------------------------------------------------------------
# Bảng cấu hình mỗi phòng. Tọa độ theo mét của vùng (src/core/data/regions/hang-re-gai.ts); danh sách cần phép chiếu
# hoặc rng thì là hàm của R (gọi đúng chỗ trong `background` để thứ tự rng không đổi).
CUA_RE = dict(
    slug='cua-re', region='hrg-1-cua-re', name='Cửa Rễ', size=(20, 28), south_x=10, door_x=10,
    seeds=dict(nen=1531, truoc=1532),
    wall_drop=36, deep=False,
    # Ánh sáng: tinh thể hồng, ánh ấm từ Khe Gai (ngoài là Lối Rễ), ánh gem trên cửa, vài vũng mờ.
    lights=lambda R: [(R.DOOR_X, R.TOP + 20, 46, None), (R.tx(15), R.ty(22), 56, False), (R.tx(5.5), R.ty(6), 50, False),
                      ((R.GAP[0] + R.GAP[1]) // 2, R.SOUTH + 8, 70, True), ((R.GAP[0] + R.GAP[1]) // 2, R.SOUTH - 30, 44, True),
                      (R.tx(10), R.ty(13), 70, None), (R.tx(3), R.ty(24), 40, None), (R.tx(17), R.ty(20), 46, None),
                      (R.tx(13), R.ty(5), 40, None), (R.tx(7), R.ty(17), 50, None), (R.tx(2.5), R.ty(8), 30, None),
                      (R.tx(17.5), R.ty(4), 34, None)],
    cracks=lambda R: [(R.tx(2) + rng.randint(-6, 6), R.ty(z) + rng.randint(-3, 3), rng.choice((-1, 1)))
                      for z in (3, 7, 12, 18, 23, 26)] +
                     [(R.tx(x), R.ty(z), d) for x, z, d in [(8, 4, 1), (12, 9, -1), (6, 22, 1), (14, 17, 1), (9, 25, -1),
                                                           (18, 25, -1), (12, 2.5, 1), (5, 13, 1), (15, 6, -1)]],
    pebbles=[(7.5, 9), (12.5, 14.5), (4.5, 25), (16, 19), (11, 21.5), (8, 2), (14, 11), (6.5, 15), (18.5, 6), (3, 3.5),
             (13.5, 26), (9.5, 18)],
    boulders=[(1.0, 2.5, 5), (0.6, 22, 6), (19.3, 2, 6), (19.4, 24, 5), (12, 0.6, 4), (7.5, 0.5, 3), (4.5, 9.5, 3),
              (16.5, 17, 4), (3, 27, 4), (17, 27.2, 5)],
    # Gai mảnh mọc sát chân vách (b.crystals cỡ nhỏ, bước qua được).
    edge_crystals=[(0.6, 4, 12, 1), (0.5, 25.5, 10, 1), (19.5, 5, 11, -1), (19.5, 21, 12, -1), (6.5, 0.4, 9, 1),
                   (13.6, 0.4, 10, -1)],
    side_roots=[(1, 3.5, 3.4), (1, 23, 3.0), (-1, 2.2, 3.0), (-1, 19.5, 3.8), (-1, 25.5, 2.6)],
    north_roots=[(1, 2.5, 2.6), (-1, 17.0, 2.8)],
    # Ổ Nấm Ô Nhiễm Gai quanh điểm gặp gap-hang-cua-re; mảnh tinh thể rải rác.
    rings=[(10, 13)],
    floor_crystals=[(7.2, 4.5, 7), (13, 7.5, 6), (5.5, 18.5, 8), (12.5, 24.5, 7), (16.5, 25.5, 6), (8, 10, 6)],
    # Hai cột đá (b.stone_column nguyên nét) và cụm tinh thể ở chân vách bắc hai bên cửa.
    columns=(-84, 84),
    back_crystals=lambda R: [(R.DOOR_X - 132, 26, -1), (R.DOOR_X + 128, 22, 1), (R.tx(2.2), 30, 1), (R.tx(17.8), 28, -1),
                             (R.DOOR_X - 210, 18, 1)],
    carving=True, dots=140,
    props=[
        dict(kind='khoi', id='vach-re-tay', collider=box(2.5, 15, 3, 10), height=2.2, seed=1541),
        dict(kind='khoi', id='vach-re-dong', collider=box(17.5, 12, 3, 8), height=2.0, seed=1542),
        dict(kind='goc', id='goc-re', collider=circle(5.5, 6, 1.4), seed=1543),
        dict(kind='tinh-the', id='tinh-the', collider=circle(15, 22, 1.2), seed=1544),
    ],
    # Gai vẽ ở z 0,4 nhưng nằm trong ô cửa của vách bắc: khóa sâu 0 để người áp sát cửa (z ≥ 0,35) luôn ở trước gai.
    gates=[dict(gateId='cua-hrg-2', x=10, z=0.4, sortZ=0, seed=1535)],
)

# Phòng 2 · Lõi Gai: Đài Lửa Tinh 1 gần cửa vào; Lõi Gai (vật thể) giữa phòng, gân gai hồng lan khắp sàn từ Lõi.
# Màu: hồng tinh thể đậm nhất hang (T-093 B: gai magenta chói), Đài là điểm ấm duy nhất.
LOI_GAI = dict(
    slug='loi-gai', region='hrg-2-loi-gai', name='Lõi Gai', size=(20, 28), south_x=10, door_x=10,
    seeds=dict(nen=1551, truoc=1552),
    wall_drop=36, deep=False,
    floor_art=lambda a, R: v.veins(a, R, 10, 11, 13, 8.5),
    lights=lambda R: [(R.DOOR_X, R.TOP + 20, 46, None), (R.tx(10), R.ty(11), 120, False), (R.tx(10), R.ty(11.5), 70, False),
                      (R.tx(14.5), R.ty(5), 60, False), ((R.GAP[0] + R.GAP[1]) // 2, R.SOUTH - 24, 56, None),
                      (R.tx(3), R.ty(22), 44, None), (R.tx(16.5), R.ty(24), 44, None), (R.tx(5), R.ty(3), 40, None),
                      (R.tx(16), R.ty(9), 36, None), (R.tx(7.5), R.ty(17), 40, None)],
    cracks=lambda R: [(R.tx(18) + rng.randint(-6, 6), R.ty(z) + rng.randint(-3, 3), rng.choice((-1, 1)))
                      for z in (3, 8, 23, 26)] +
                     [(R.tx(x), R.ty(z), d) for x, z, d in [(6, 4, 1), (13, 3, -1), (4, 17, 1), (15, 21, -1), (8, 24, 1),
                                                           (12, 26, -1), (3, 25, 1)]],
    pebbles=[(6.5, 8), (13.5, 16), (4, 21), (16, 25.5), (9, 22.5), (7, 2.5), (15.5, 10), (5.5, 15.5), (18.5, 3.5),
             (12, 19), (3.5, 26)],
    boulders=[(0.8, 3, 5), (0.6, 18, 6), (19.3, 2.5, 6), (19.4, 25, 5), (12.5, 0.6, 4), (7, 0.5, 3), (16, 7.5, 3),
              (5.5, 23, 4), (2.5, 27, 4), (17.5, 27.2, 5)],
    edge_crystals=[(0.6, 16, 13, 1), (0.5, 24, 10, 1), (19.5, 8, 12, -1), (19.5, 23, 11, -1), (7, 0.4, 10, 1),
                   (13.2, 0.4, 9, -1)],
    side_roots=[(1, 3.5, 3.4), (1, 17.5, 4.4), (1, 24, 3.0), (-1, 3.2, 3.2), (-1, 8.5, 4.8), (-1, 24.5, 3.4)],
    north_roots=[(1, 3.2, 3.0), (-1, 16.0, 3.4)],
    rings=[],
    floor_crystals=[(7, 6.5, 8), (13.5, 14, 9), (6, 13.5, 7), (13, 22.5, 7), (8, 25, 6), (12.5, 7.5, 8), (15, 12.5, 6),
                    (10.5, 19.5, 6), (4.5, 4.5, 7)],
    columns=(-84, 84),
    back_crystals=lambda R: [(R.DOOR_X - 132, 30, -1), (R.DOOR_X + 128, 26, 1), (R.tx(2.4), 32, 1), (R.tx(17.6), 30, -1),
                             (R.DOOR_X - 206, 20, 1), (R.DOOR_X + 200, 18, -1)],
    carving=True, dots=200,
    props=[
        dict(kind='khoi', id='vach-re-tay', collider=box(2.5, 10, 3, 8), height=2.4, seed=1561),
        dict(kind='khoi', id='vach-re-dong', collider=box(17.5, 16, 3, 10), height=2.1, seed=1562),
        dict(kind='tinh-the', id='tinh-the', collider=circle(14.5, 5, 1.3), seed=1563, h=54),
    ],
    gates=[dict(gateId='cua-hrg-3', x=10, z=0.4, sortZ=0, seed=1555)],
    braziers=[dict(id='dai-lua-tinh-1', x=5, z=19, seed=1564)],
    encounter_art=[dict(anchorId='gap-hang-loi-gai', x=10, z=11, kind='loi-gai', whenCleared=False, seed=1565),
                   dict(anchorId='gap-hang-loi-gai', x=10, z=11, kind='loi-gai-vo', whenCleared=True, seed=1566)],
    preview=((10, 16), (8.8, 17.3)),
)

# Phòng 3 · Hành Lang Gai: hành lang hẹp 16 × 34 m, bốn trụ rễ hai bên, ba ổ quái giữa hành lang (trận ba địch có diện
# rộng). Màu: sàn đá sâu tối hơn, ánh tím than lạnh (V0..V3 của B) thay cho hồng, gai hồng chỉ ở tinh thể.
HANH_LANG = dict(
    slug='hanh-lang-gai', region='hrg-3-hanh-lang-gai', name='Hành Lang Gai', size=(16, 34), south_x=8, door_x=8,
    seeds=dict(nen=1571, truoc=1572),
    wall_drop=40, deep=True,
    lights=lambda R: [(R.DOOR_X, R.TOP + 20, 50, 'tim'), (R.tx(8), R.ty(16), 120, 'tim'), (R.tx(8), R.ty(16), 56, False),
                      (R.tx(3), R.ty(22), 52, False), (R.tx(13), R.ty(10), 52, False), (R.tx(3), R.ty(10), 44, 'tim'),
                      (R.tx(13), R.ty(22), 44, 'tim'), (R.tx(8), R.ty(5), 70, 'tim'), (R.tx(8), R.ty(27), 80, 'tim'),
                      ((R.GAP[0] + R.GAP[1]) // 2, R.SOUTH - 20, 56, False), (R.tx(5), R.ty(31), 40, None),
                      (R.tx(11), R.ty(3), 40, None)],
    cracks=lambda R: [(R.tx(1) + rng.randint(-6, 6), R.ty(z) + rng.randint(-3, 3), 1) for z in (4, 13, 19, 28, 32)] +
                     [(R.tx(15) + rng.randint(-6, 6), R.ty(z) + rng.randint(-3, 3), -1) for z in (6, 15, 25, 30)] +
                     [(R.tx(x), R.ty(z), d) for x, z, d in [(6, 8, 1), (10, 12, -1), (5, 20, 1), (11, 24, -1), (7, 29, 1),
                                                           (9, 2.5, -1), (8, 33, 1)]],
    pebbles=[(5, 6), (11, 7.5), (6.5, 13), (9.5, 19.5), (4.5, 25), (12, 27.5), (7, 31.5), (10, 3), (3.5, 16), (12.5, 16)],
    boulders=[(0.7, 3, 5), (0.6, 16, 6), (0.7, 28, 5), (15.3, 4, 6), (15.4, 17, 5), (15.3, 31, 6), (5.2, 0.6, 3),
              (10.8, 0.6, 3), (2.5, 33.2, 4), (13.5, 33.2, 4)],
    edge_crystals=[(0.6, 7, 11, 1), (0.5, 19, 13, 1), (0.6, 31, 10, 1), (15.5, 13, 12, -1), (15.4, 26, 11, -1),
                   (5.6, 0.4, 9, 1), (10.4, 0.4, 10, -1)],
    side_roots=[(1, 2.5, 2.6), (1, 7, 3.2), (1, 14, 3.0), (1, 19.5, 3.4), (1, 26.5, 3.0), (1, 31, 2.4),
                (-1, 4, 3.0), (-1, 13.5, 3.2), (-1, 18.5, 2.8), (-1, 25, 3.4), (-1, 30.5, 2.6)],
    north_roots=[(1, 1.8, 2.4), (-1, 14.2, 2.4)],
    # Ba ổ quái ngang hành lang (Bọ Đèn NG, Nấm Ô NG, Bọ Đèn NG) quanh điểm gặp gap-hang-hanh-lang.
    rings=[(5, 16, 5, 1.2, (5, 8)), (8, 16, 5, 1.2, (6, 9)), (11, 16, 5, 1.2, (5, 8))],
    floor_crystals=[(5.5, 4, 7), (10.5, 8, 6), (6, 12, 6), (10, 21, 7), (5.5, 27.5, 6), (10.5, 30.5, 7), (8, 9, 5),
                    (8, 23.5, 5)],
    columns=(-84, 84),
    back_crystals=lambda R: [(R.DOOR_X - 132, 24, -1), (R.DOOR_X + 128, 22, 1), (R.tx(1.6), 28, 1), (R.tx(14.4), 26, -1)],
    carving=True, dots=150,
    props=[
        dict(kind='tru', id='tru-re-tay-nam', sheet='tru-re-tay', collider=circle(3, 22, 1.3), seed=1581),
        dict(kind='tru', id='tru-re-dong-nam', sheet='tru-re-dong', collider=circle(13, 22, 1.3), seed=1582, flip=True),
        dict(kind='tru', id='tru-re-tay-bac', sheet='tru-re-tay', collider=circle(3, 10, 1.3), seed=1581),
        dict(kind='tru', id='tru-re-dong-bac', sheet='tru-re-dong', collider=circle(13, 10, 1.3), seed=1582, flip=True),
    ],
    gates=[dict(gateId='cua-hrg-4', x=8, z=0.4, sortZ=0, seed=1575)],
    preview=((8, 18.5), (6.8, 19.6)),
)

# Phòng 4 · Thềm Rễ: phòng nghỉ không có trận. Đài Lửa Tinh 2 ở tây với phiến đá lát quanh chỗ nghỉ; Gờ Đá phụ ở đông
# (T-128: Ốc dựng bậc mới lên được, trên gờ có Hạt Mưa). Màu: sàn sáng hơn, ánh hổ phách ấm, ít gai nhất hang.
GO_THEM_RE_STEPS = [(19, 11.35, 1.6, 0.7, 0.6), (19, 12.05, 1.6, 0.7, 0.3)]  # chép từ ledges[0].steps của vùng
THEM_RE = dict(
    slug='them-re', region='hrg-4-them-re', name='Thềm Rễ', size=(24, 26), south_x=12, door_x=12,
    seeds=dict(nen=1591, truoc=1592),
    wall_drop=36, deep=False,
    floor_art=lambda a, R: v.flagstones(a, R, [(6.4, 13.2, .8), (7.2, 16.6, .7), (2.8, 17.8, .6), (3.0, 12.4, .55),
                                               (8.4, 14.8, .5), (5.2, 18.6, .5), (9.2, 17.6, .4)]),
    lights=lambda R: [(R.DOOR_X, R.TOP + 20, 46, None), (R.tx(12), R.ty(13.5), 96, 'am'), (R.tx(5.5), R.ty(15.5), 70, 'am'),
                      (R.tx(19), R.ty(14), 60, False), (R.tx(8), R.ty(22), 60, 'am'), (R.tx(17), R.ty(20), 46, None),
                      (R.tx(6.5), R.ty(4.5), 50, False), (R.tx(15), R.ty(4), 40, None), (R.tx(21.5), R.ty(3), 40, False),
                      ((R.GAP[0] + R.GAP[1]) // 2, R.SOUTH - 24, 56, 'am'), (R.tx(3), R.ty(24), 40, None)],
    cracks=lambda R: [(R.tx(23) + rng.randint(-6, 6), R.ty(z) + rng.randint(-3, 3), -1) for z in (15, 19, 24)] +
                     [(R.tx(x), R.ty(z), d) for x, z, d in [(9, 4, 1), (14, 8, -1), (5, 23, 1), (16, 16, 1), (11, 24.5, -1),
                                                           (20, 25, -1), (13.5, 2.5, 1), (7, 9.5, 1), (17.5, 4.5, -1)]],
    pebbles=[(8.5, 9), (14.5, 15), (4.5, 24.5), (16.5, 22), (11, 20.5), (9, 2.5), (15, 11), (19.5, 16.5), (22, 5),
             (13.5, 25.5), (10, 17)],
    boulders=[(0.8, 13, 5), (0.6, 22.5, 6), (23.3, 3, 6), (23.4, 15, 5), (23.3, 24.5, 6), (15, 0.6, 4), (9, 0.5, 3),
              (12.5, 9.5, 3), (3, 25.2, 4), (21, 25.4, 5)],
    edge_crystals=[(0.6, 20, 11, 1), (23.5, 18, 12, -1), (8.4, 0.4, 9, 1), (15.6, 0.4, 10, -1)],
    side_roots=[(1, 12.5, 2.4), (1, 22.5, 3.0), (-1, 17, 2.6), (-1, 23.5, 2.2)],
    north_roots=[(1, 5.5, 2.2), (-1, 22.5, 2.4)],
    rings=[],
    floor_crystals=[(10, 6, 6), (15.5, 13, 7), (13, 21.5, 6), (6, 21, 6), (17.5, 2.5, 7), (21.5, 13.5, 6)],
    columns=(-84, 84),
    back_crystals=lambda R: [(R.DOOR_X - 132, 24, -1), (R.DOOR_X + 128, 22, 1), (R.tx(4.2), 26, 1), (R.tx(21.6), 24, -1)],
    carving=True, dots=110,
    props=[
        dict(kind='khoi', id='vach-re-tay', collider=box(2, 6, 2, 8), height=2.2, seed=1601),
        dict(kind='goc', id='goc-re', collider=circle(21, 21, 1.4), seed=1602),
    ],
    gates=[],
    braziers=[dict(id='dai-lua-tinh-2', x=4, z=15, seed=1603)],
    ledges=[dict(ledgeId='go-them-re', box=(19, 9, 6, 4), h=0.9, seed=1604)],
    flag_art=[
        dict(id='bac-go-them-re', kind='bac', flag='bac:hrg-them-re', whenSet=True, x=19, z=12.4, sortZ=11.01,
             ledge='go-them-re', steps=GO_THEM_RE_STEPS, seed=1605),
        dict(id='da-vun-go-them-re', kind='da-vun', flag='bac:hrg-them-re', whenSet=False, x=19, z=11.9, sortZ=11.01,
             ledge='go-them-re', seed=1606),
        dict(id='hat-them-re', kind='hat-mua', flag='bac:hrg-them-re', whenSet=True, x=19, z=8.8, sortZ=8.8,
             clue='hat-them-re', seed=1607),
    ],
    preview=((12, 16), (10.8, 17.2)),
)

# Phòng 5 · Lòng Rễ: phòng boss, không có cửa đi tiếp. Vách rễ lớn sau lưng boss (suốt bề ngang), Nhạn bị rễ trói trước
# vách (tới khi có cờ nhan-duoc-cuu), ổ rễ của Mẹ Rễ Ngược ở điểm gặp (hình boss: chờ T-162). Màu: ánh đỏ thịt rễ
# (D, WINE, RED, P), sàn sâu tối nhất hang.
LONG_RE = dict(
    slug='long-re', region='hrg-5-long-re', name='Lòng Rễ', size=(24, 26), south_x=12, door_x=None,
    seeds=dict(nen=1611, truoc=1612),
    wall_drop=40, deep=True,
    floor_art=lambda a, R: v.veins(a, R, 12, 10, 9, 8, v.FLESH),
    lights=lambda R: [(R.tx(12), R.ty(10), 150, 'do'), (R.tx(12), R.ty(10), 70, 'do'), (R.tx(12), R.ty(3.2), 80, 'do'),
                      (R.tx(6.5), R.ty(21), 60, 'do'), (R.tx(17.5), R.ty(21), 60, 'do'), (R.tx(7), R.ty(4), 50, 'do'),
                      (R.tx(17), R.ty(4), 50, 'do'), ((R.GAP[0] + R.GAP[1]) // 2, R.SOUTH - 24, 56, None),
                      (R.tx(12), R.ty(18), 56, 'do'), (R.tx(9), R.ty(24), 40, None), (R.tx(15), R.ty(24), 40, None)],
    cracks=lambda R: [(R.tx(x), R.ty(z), d) for x, z, d in [(7, 5, 1), (17, 6, -1), (8, 15, 1), (16, 16, -1), (6, 22, 1),
                                                           (18, 23, -1), (10, 24.5, 1), (14, 21, -1), (12, 4, 1)]],
    pebbles=[(7.5, 8), (16.5, 9), (6.5, 20), (17, 20.5), (10, 18.5), (14.5, 23.5), (9, 3.5), (15.5, 3), (5.5, 24.5),
             (18.5, 24.8)],
    boulders=[(0.7, 3, 5), (0.6, 21, 6), (0.7, 25, 4), (23.3, 3.5, 6), (23.4, 21.5, 5), (23.3, 25.2, 4), (3, 25.4, 4),
              (21, 25.4, 5)],
    edge_crystals=[(0.6, 20, 12, 1), (23.5, 20.5, 11, -1), (5, 22.5, 9, 1), (19, 22, 10, -1)],
    side_roots=[(1, 20.5, 3.2), (1, 24, 2.6), (-1, 20, 3.4), (-1, 24.5, 2.8), (1, 3.5, 2.4), (-1, 4, 2.4)],
    north_roots=[],
    rings=[],
    floor_crystals=[(7, 9, 6), (17, 8, 7), (9, 21, 6), (15, 19, 6), (12, 23.5, 7)],
    columns=(),
    back_crystals=lambda R: [],
    carving=False, dots=160,
    south_sparkle=b.P,
    props=[
        dict(kind='khoi', id='vach-re-tay', collider=box(2.5, 12, 3, 12), height=2.6, seed=1621),
        dict(kind='khoi', id='vach-re-dong', collider=box(21.5, 12, 3, 12), height=2.6, seed=1622),
        dict(kind='vach-re-lon', id='vach-re-sau', collider=box(12, 1, 24, 2), height=2.8, seed=1623),
    ],
    gates=[],
    encounter_art=[dict(anchorId='gap-hang-me-re', x=12, z=10, kind='o-me-re', whenCleared=False, seed=1624),
                   dict(anchorId='gap-hang-me-re', x=12, z=10, kind='o-me-re-tan', whenCleared=True, seed=1625)],
    # Kén rễ đứng ở chân vách rễ sau (mép nam z 2): khóa 2,01 để vẽ sau vách, người (z ≥ 2,35) luôn ở trước kén.
    flag_art=[dict(id='ken-nhan', kind='ken-nhan', flag='nhan-duoc-cuu', whenSet=False, x=12, z=2, sortZ=2.01, seed=1626)],
    preview=((12, 5.2), (10.8, 6.2)),
)

ROOMS = {r['slug']: r for r in [CUA_RE, LOI_GAI, HANH_LANG, THEM_RE, LONG_RE]}
ENCOUNTER_ART = {'loi-gai': v.thorn_core, 'loi-gai-vo': v.thorn_core_broken, 'o-me-re': v.boss_nest,
                 'o-me-re-tan': v.boss_nest_withered}
FLAG_ART = {
    'bac': lambda R, d: v.ledge_steps(R, d['steps'], d['seed']),
    'da-vun': lambda R, d: v.rubble(d['seed']),
    'hat-mua': lambda R, d: v.rain_glint(d['seed']),
    'ken-nhan': lambda R, d: v.nhan_cocoon(d['seed']),
}


# ------------------------------------------------------------------------
def background(R, cfg):
    """Ảnh nền của phòng: vách bắc, sàn, lối nam, ánh sáng, chi tiết sàn, cửa bắc. Thứ tự gọi rng cố định (cấu hình
    Cửa Rễ cho đúng hình bước 1 đã duyệt)."""
    rng.seed(cfg['seeds']['nen'])
    a = Art((R.W, R.H), bg=N0)
    TOP, SOUTH, W, H, GAP = R.TOP, R.SOUTH, R.W, R.H, R.GAP
    # Vách bắc (b.wall, cao thêm cho khung 480×270).
    v.wall(a, W, cfg['wall_drop'])
    # Sàn: mép sau theo chân vách, mép trước là gờ đá rơi xuống vực; lối nam khoét xuống ở giữa.  # GHÉP TẠM
    back = [(-8, TOP - 4)]
    for x in range(24, W + 9, 44):
        back.append((x, TOP - 6 + rng.randint(-3, 3)))
    edge = [(-2, SOUTH + 6)]
    for x in range(30, GAP[0] - 6, 46):
        edge.append((x, SOUTH + 5 + rng.randint(-2, 3)))
    edge += [(GAP[0] - 8, SOUTH + 6), (GAP[0] + 2, H + 4), (GAP[1] - 2, H + 4), (GAP[1] + 8, SOUTH + 6)]
    for x in range(GAP[1] + 40, W - 10, 46):
        edge.append((x, SOUTH + 5 + rng.randint(-2, 3)))
    edge.append((W + 2, SOUTH + 6))
    b.floor_face(a, edge, 40)
    v.rock_floor(a, back, edge, cfg['deep'])
    v.stairs_down(a, R)
    if 'floor_art' in cfg:
        cfg['floor_art'](a, R)
    for x, y, r, warm in cfg['lights'](R):
        v.reflected(a, x, y, r, warm)
    v.cracks(a, cfg['cracks'](R))
    v.pebbles(a, [(R.tx(x), R.ty(z)) for x, z in cfg['pebbles']])
    for x, z, r in cfg['boulders']:
        b.boulder(a, R.tx(x), R.ty(z), r)
    for x, z, h, d in cfg['edge_crystals']:
        b.crystals(a, R.tx(x), R.ty(z), h, d)
    v.floor_roots(a, R, cfg['side_roots'], cfg['north_roots'])
    for ring in cfg['rings']:
        v.floor_ring(a, R, *ring)
    v.floor_crystals(a, R, cfg['floor_crystals'])
    if 'detail_art' in cfg:
        cfg['detail_art'](a, R)
    if R.DOOR_X is not None:
        for dx in cfg['columns']:
            b.stone_column(a, R.DOOR_X + dx, TOP + 4)
    for x, h, d in cfg['back_crystals'](R):
        b.crystals(a, x, TOP + 2, h, d)
    if R.DOOR_X is not None:
        v.north_gate(a, R)
        if cfg['carving']:
            # Dấu khắc của Nhạn dưới chân cầu thang (nguyên mẫu trong b.grotto).
            v.carving(a, R.DOOR_X, TOP)
    for _ in range(cfg['dots']):
        x, y = rng.randint(R.LEFT, W - R.RIGHT), rng.randint(TOP, SOUTH)
        a.dot(x, y, rng.choice([Q1, Q1, Q2, N7]))
    return a.im


def foreground(R, cfg):
    """Trả (vách hai bên, lớp trước). Vách hai bên ghép vào ảnh nền: vách đứng ở x ≤ 0 và x ≥ rộng phòng, góc nhìn 3/4
    thẳng hướng bắc không thấy mặt vách bên nên vách không bao giờ ở trước nhân vật (review T-153). Lớp trước chỉ còn
    lối nam ở mép nam."""
    rng.seed(cfg['seeds']['truoc'])
    walls = Art((R.W, R.H))
    v.side_wall(walls, R, 0, R.LEFT, 1)
    v.side_wall(walls, R, R.W - R.RIGHT, R.W, -1)
    a = Art((R.W, R.H))
    v.south_front(a, R, cfg.get('south_sparkle', Q4))
    if 'front_art' in cfg:
        cfg['front_art'](a, R)
    return walls.im, a.im


def prop_art(R, p):
    """Hình của một vật cản theo loại; trả (ảnh, ax, ay, nguồn)."""
    col = p['collider']
    kind = p['kind']
    if kind == 'khoi':
        x0, x1 = col['x'] - col['w']/2, col['x'] + col['w']/2
        z0, z1 = col['z'] - col['d']/2, col['z'] + col['d']/2
        return (*v.root_block(R, x0, x1, z0, z1, p['height'], p['seed'], p.get('top_deep', True)), 'ghep-tam')
    if kind == 'goc':
        return (*v.root_stump(p['seed']), 'ghep-tam')
    if kind == 'tinh-the':
        return (*v.crystal_cluster(p['seed'], p.get('h', 46)), 'codex')
    if kind == 'tru':
        return (*v.root_pillar(p['seed'], p.get('flip', False)), 'ghep-tam')
    if kind == 'vach-re-lon':
        x0, x1 = col['x'] - col['w']/2, col['x'] + col['w']/2
        z0, z1 = col['z'] - col['d']/2, col['z'] + col['d']/2
        return (*v.root_wall(R, x0, x1, z0, z1, p['height'], p['seed']), 'ghep-tam')
    raise ValueError(f'loại vật lạ: {kind}')


def colliders_sort_z(col):
    """Khóa sâu tĩnh như colliderSortZ của src/render/pixel/ysort.ts (hộp không xoay: mép nam, tròn: tâm)."""
    return col['z'] + col['d'] / 2 if col['kind'] == 'box' else col['z']


def prop_foot(p):
    """Điểm chân (mét) của hình vật cản: khối lấy giữa mép nam, vật tròn lấy tâm."""
    col = p['collider']
    return col['x'], (col['z'] + col['d'] / 2 if p['kind'] in ('khoi', 'vach-re-lon') else col['z'])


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

    nen = background(R, cfg)
    walls, truoc = foreground(R, cfg)
    nen.alpha_composite(walls)
    nen.save(out / 'nen.png', optimize=True)
    truoc.save(out / 'truoc.png', optimize=True)
    files['nen'] = 'ghep-tam'
    files['truoc'] = 'ghep-tam'

    props = []
    for p in cfg['props']:
        sheet = p.get('sheet', p['id'])
        if sheet not in sheets:
            img, ax, ay, source = prop_art(R, p)
            put(sheet, img, v.single(img, ax, ay), p.get('source', source))
        fx, fz = prop_foot(p)
        props.append({'id': p['id'], 'sheet': sheet, 'x': fx, 'z': fz, 'sortZ': colliders_sort_z(p['collider']),
                      'collider': p['collider']})

    gates = []
    for g in cfg['gates']:
        if 'gai-cua' not in sheets:
            img, ax, ay = v.door_thorns(g['seed'])
            put('gai-cua', img, v.single(img, ax, ay), 'ghep-tam')
        gates.append({'gateId': g['gateId'], 'sheet': 'gai-cua', 'x': g['x'], 'z': g['z'], 'sortZ': g['sortZ'],
                      'whenLocked': True})
    braziers = []
    for i, d in enumerate(cfg.get('braziers', [])):
        if 'dai-lua' not in sheets:
            img, s = v.brazier_sheet()
            put('dai-lua', img, s, 'ghep-tam')
        glow = f'anh-lua-{i + 1}'
        img, ax, ay = v.glow_patch(nen, R.tx(d['x']), R.ty(d['z']), d.get('glow_r', 72), d['seed'])
        put(glow, img, v.single(img, ax, ay), 'ghep-tam')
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
        img, ax, ay = v.stone_ledge(R, d['box'], d['h'], d['seed'])
        put(name, img, v.single(img, ax, ay), 'ghep-tam')
        ledges.append({'ledgeId': d['ledgeId'], 'sheet': name, 'x': x, 'z': z + dd / 2, 'sortZ': z + dd / 2,
                       'box': {'x': x, 'z': z, 'w': w, 'd': dd}, 'h': d['h']})

    flag_art = []
    for d in cfg.get('flag_art', []):
        name = d['id']
        img, ax, ay = FLAG_ART[d['kind']](R, d)
        put(name, img, v.single(img, ax, ay), 'ghep-tam')
        art = {'id': d['id'], 'sheet': name, 'x': d['x'], 'z': d['z'], 'sortZ': d['sortZ'], 'flag': d['flag'],
               'whenSet': d['whenSet']}
        # ledge: hình gắn vào mặt nam của gờ (so sâu như khối gờ); clue: ẩn khi manh mối đã nhận phần thưởng.
        for k in ('ledge', 'clue'):
            if k in d:
                art[k] = d[k]
        flag_art.append(art)

    plate = v.name_plate(cfg['name'])
    put('bang-ten', plate, v.single(plate, 0, 0), 'codex')

    manifest = {
        'id': cfg['region'],
        'note': NOTE,
        'proj': R.proj(),
        'layers': {'nen': 'nen.png', 'truoc': 'truoc.png'},
        'sheets': sheets,
        'props': props,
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


def preview(base, R, manifest, nen, truoc, hero, pet, flags=None):
    """Ghép xem nhanh (không phải ảnh nghiệm thu; ảnh nghiệm thu chụp từ trang phong-mau.html)."""
    chung = json.loads((OUT_ROOT / 'chung' / 'manifest.json').read_text(encoding='utf-8'))
    room_dir = OUT_ROOT / manifest_slug(manifest)
    world = nen.copy()
    items = []
    def on_ledge(x, z):
        """Gờ có mặt gờ chứa chân (x, z) (vật đặt trên gờ: vẽ nâng theo h, sau khối gờ), hoặc None."""
        return next((l for l in manifest['ledges'] if abs(x - l['box']['x']) <= l['box']['w'] / 2
                     and abs(z - l['box']['z']) <= l['box']['d'] / 2), None)
    flags = set(flags or [])
    for p in manifest['props'] + manifest['ledges']:
        items.append((p['sortZ'], room_dir, manifest['sheets'][p['sheet']], p['x'], p['z'], 0))
    for p in manifest['braziers'] + manifest['encounters'] + manifest['flagArt']:
        if 'flag' in p and p['whenSet'] != (p['flag'] in flags):
            continue
        l = on_ledge(p['x'], p['z'])
        key, y = (l['sortZ'] + .001, l['h']) if l else (p['sortZ'], 0)
        items.append((key, room_dir, manifest['sheets'][p['sheet']], p['x'], p['z'], y))
    for (x, z), name in ((hero, 'nguoi'), (pet, 'cu-la-ban')):
        items.append((z, OUT_ROOT / 'chung', chung['sheets'][name], x, z, 0))
    sh = Image.open(OUT_ROOT / 'chung' / 'bong.png')
    for who, (x, z) in ((0, hero), (1, pet)):
        world.alpha_composite(sh.crop((who * 36, 0, who * 36 + 36, 12)), (R.tx(x) - 18, R.ty(z) - 6))
    for _, folder, s, x, z, y in sorted(items, key=lambda t: t[0]):
        img = Image.open(folder / s['file'])
        cellimg = img.crop((0, 0, s['w'], s['h']))
        world.alpha_composite(cellimg, (R.tx(x) - s['ax'], R.ty(z, y) - s['ay']))
    world.alpha_composite(truoc)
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
