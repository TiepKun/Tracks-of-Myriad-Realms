#!/usr/bin/env python3
"""Dấu Chân Vạn Giới • T-161 B

Chạy từ thư mục dự án bằng Python 3 và Pillow (bản dựng dùng Pillow 11.3).
    python3 -B docs/art/proposals/T-161-pixel-net/b-build.py

Tất cả tọa độ tính theo pixel gốc. Không cần font, ảnh hay tài nguyên ngoài.
Hai cảnh dùng seed cố định. Bốn tệp PNG được ghi cạnh script.
"""
import math
import random
import unicodedata
from pathlib import Path

from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent
SIZE = 320, 180
ZOOM = 5
rng = random.Random()


def colors(s):
    return ['#' + c for c in s.split()]


# Mực, màu gỗ/sa thạch, giấy, kim loại, san hô, tử đinh hương.
K, D, R, M, C, T, S, I, W = colors(
    '251730 422548 733953 a75341 c77d52 eca86b ffd895 fff1c5 fffff1')
Y, G, O, RED, P, PEACH = colors('ffed62 ffb42d ff772e d53749 ff6862 ffa787')
V0, V1, V2, V3, V4 = colors('452263 693495 9652d6 c18aff efccff')
E0, E1, E2, E3, E4, E5, E6 = colors('163636 215745 348446 69b739 a2de45 d8f653 f3ffac')
F0, F1, F2, F3, F4 = colors('116459 0a9873 34d493 86f4b6 ceffdf')
A1, A2, A3, A4 = colors('73cfba a5efd0 e4ffe2 b3db7b')


class Art:
    def __init__(self, size=SIZE, bg=None):
        self.im = Image.new('RGBA', size, bg)
        self.d = ImageDraw.Draw(self.im)

    def dot(self, x, y, c):
        self.d.point((x, y), fill=c)

    def box(self, x, y, u, v, c):
        self.d.rectangle((x, y, u, v), fill=c)

    def oval(self, x, y, rx, ry, c, edge=None):
        self.d.ellipse((x-rx, y-ry, x+rx, y+ry), fill=c, outline=edge)

    def poly(self, c, *p, edge=None):
        self.d.polygon(p, fill=c, outline=edge)

    def line(self, c, *p):
        self.d.line(p, fill=c)

    def paste(self, obj, x, y, edge=None):
        src = obj.im
        if edge:
            mask = src.getchannel('A')
            for a, b in [(1, 0), (0, 1), (0, -1), (-1, 0)]:
                self.im.paste(edge, (x+a, y+b, x+a+src.width, y+b+src.height), mask)
        self.im.alpha_composite(src, (x, y))

    def stamp(self, x, y, rows, palette):
        for j, row in enumerate(rows.split()):
            for i, char in enumerate(row):
                if char != '.':
                    self.dot(x+i, y+j, palette[char])

    def cutout(self, edge=K):
        spr = Art((self.im.width+2, self.im.height+2))
        spr.paste(self, 1, 1, edge)
        spr.im = spr.im.crop(spr.im.getbbox())
        spr.d = ImageDraw.Draw(spr.im)
        return spr


def save(a, name):
    raw = a.im.convert('RGB')
    assert raw.size == SIZE and a.im.getchannel('A').getextrema() == (255, 255)
    count = len(raw.getcolors(256))
    assert count <= 36, count
    print(name, raw.size, count, 'màu')
    # PNG bảng màu không mất dữ liệu. Mỗi pixel gốc thành một ô vuông 5 x 5.
    pic = raw.convert('P', palette=Image.Palette.ADAPTIVE, colors=count)
    assert pic.convert('RGB').tobytes() == raw.tobytes()
    for scale, file in [(1, f'b-{name}-1x.png'), (ZOOM, f'B-{name}.png')]:
        out = pic.resize(tuple(n*scale for n in SIZE), Image.Resampling.NEAREST)
        out.save(OUT / file, optimize=True)
        assert max(out.size) <= 1600 and (OUT/file).stat().st_size < 1_500_000


def sparkle(a, x, y, r, c, inside=None):
    a.line(c, x-r+1, y, x+r-1, y)
    a.line(c, x, y-r, x, y+r)
    if r > 2:
        a.box(x-1, y-1, x+1, y+1, c)
    if inside:
        a.dot(x, y, inside)


def gem(a, x, y, r, h, c):
    a.poly(c, x, y-h, x+r, y, x, y+h, x-r, y)


# Chữ 5 x 7 vẽ tay, rộng theo nét, các hàng mã hoá từ bit cao sang thấp.
# Dấu ghép theo Unicode NFD. y là đỉnh chữ hoa, đuôi và dấu nặng ở y+8.
GLYPHS = {
    'A': (14,17,17,31,17,17,17), 'B': (30,17,17,30,17,17,30),
    'C': (15,16,16,16,16,16,15), 'D': (30,17,17,17,17,17,30),
    'Đ': (30,9,9,29,9,9,30),     'E': (31,16,16,30,16,16,31),
    'G': (15,16,16,23,17,17,15), 'H': (17,17,17,31,17,17,17),
    'L': (16,16,16,16,16,16,31), 'M': (17,27,21,21,17,17,17),
    'P': (30,17,17,30,16,16,16), 'R': (30,17,17,30,20,18,17),
    'S': (15,16,16,14,1,1,30),   'T': (31,4,4,4,4,4,4),
    'a': (0,0,14,1,15,17,15),    'b': (16,16,30,17,17,17,30),
    'c': (0,0,7,8,8,8,7),        'd': (1,1,15,17,17,17,15),
    'đ': (2,15,2,14,18,18,14),   'e': (0,0,14,17,31,16,15),
    'g': (0,0,15,17,17,15,1,14), 'h': (16,16,30,17,17,17,17),
    'i': (1,0,1,1,1,1,1),        'k': (16,16,18,20,24,20,18),
    'l': (2,2,2,2,2,2,1),        'm': (0,0,30,21,21,21,21),
    'n': (0,0,30,17,17,17,17),   'o': (0,0,14,17,17,17,14),
    'p': (0,0,30,17,17,30,16,16),'r': (0,0,11,12,8,8,8),
    's': (0,0,7,8,6,1,14),       't': (0,4,14,4,4,4,3),
    'u': (0,0,17,17,17,17,15),   'v': (0,0,17,17,17,10,4),
    'y': (0,0,17,17,17,15,1,14), '0': (14,17,19,21,25,17,14),
    '1': (2,6,2,2,2,2,7),        '2': (14,17,1,2,4,8,31),
    '3': (30,1,1,14,1,1,30),     '4': (2,6,10,18,31,2,2),
    '5': (31,16,16,30,1,1,30),   '/': (1,1,2,2,4,8,8),
    ',': (0,0,0,0,0,0,1,2),
}


def letter(ch):
    base, *acc = unicodedata.normalize('NFD', ch)
    bits = GLYPHS[base]
    w = max(bits).bit_length()
    points = {(x, y) for y, row in enumerate(bits) for x in range(w)
              if row & (1 << (w-1-x))}
    mid = w//2
    h = 0 if base.islower() else -2
    if '\u031b' in acc:  # ư, ơ
        points.update([(w, 2), (w, 1), (w, 0)])
        w += 1
    if '\u0302' in acc:  # â, ê, ô
        points.update([(mid-1, h), (mid, h-1), (mid+1, h)])
        h -= 2
        mid += 1
    if '\u0306' in acc:  # ă
        points.update([(mid-1, h-1), (mid, h), (mid+1, h-1)])
        h -= 3
    if '\u0301' in acc:
        points.update([(mid, h), (mid+1, h-1)])
    if '\u0300' in acc:
        pos=mid-2 if '\u0302' in acc else mid
        points.update([(pos, h), (pos-1, h-1)])
    if '\u0323' in acc:
        points.add((mid-1 if '\u0302' in acc else mid, 8))
    if '\u0309' in acc:
        points.update([(mid-1,h-2),(mid,h-2),(mid+1,h-1),(mid,h)])
    if '\u0303' in acc:
        points.update([(0,h-1),(1,h-2),(2,h-2),(3,h-1),(4,h-1),(5,h-2)])
    return w, points


def width(s, bold=False):
    return sum(4 if ch == ' ' else letter(ch)[0]+1+bold for ch in s)-1


def write(a, x, y, s, c, bold=False, align='left', shadow=None):
    if align == 'right':
        x -= width(s, bold)-1
    elif align == 'center':
        x -= width(s, bold)//2
    if shadow:
        write(a, x, y+1, s, shadow, bold)
    for ch in s:
        if ch == ' ':
            x += 4
            continue
        w, points = letter(ch)
        for i, j in points:
            a.dot(x+i, y+j, c)
            if bold and j>=-1:
                a.dot(x+i+1, y+j, c)
        x += w+1+bold
    return x


def plume(a, start, tip, r, dark, mid, lit, edge, bar=False):
    """Một lông vũ có trục thẳng hoặc hơi cong, đầu thuôn."""
    x, y = start
    dx, dy = tip[0]-x, tip[1]-y
    length = math.hypot(dx, dy)

    def pt(f, u):
        return (round(x+dx*f-u*r*dy/length), round(y+dy*f+u*r*dx/length))

    def section(c, *coords, outline=None):
        a.poly(c, *(pt(f,u) for f,u in coords), edge=outline)

    section(dark, (0,0), (.1,-.68), (.32,-1), (.53,-.93), (.8,-.55),
            (1,0), (.73,.69), (.43,1), (.17,.84), outline=edge)
    section(mid, (.06,0), (.23,-.66), (.54,-.63), (.85,-.12),
            (.55,.44), (.3,.65), (.23,.38))
    section(lit, (.13,0), (.25,-.53), (.43,-.55), (.63,-.28), (.35,-.21))
    if bar:
        section(O, (.62,-.68), (.73,-.46), (.81,.33), (.69,.59))
        section(G, (.62,-.68), (.73,-.46), (.75,-.12), (.64,-.12))


def compass():
    """Lớp kim nổi tách riêng, tâm tại (14, 14) trên sprite có viền."""
    a=Art((27,27))
    x,y,r=13,13,11
    a.oval(x, y, r, r, G, K)
    a.oval(x, y, r-1, r-1, R, Y)
    a.oval(x, y, r-3, r-3, V0, K)
    for dx, dy in [(r,0),(-r,0),(0,r),(0,-r)]:
        gem(a, x+dx, y+dy, 2, 2, K)
        gem(a, x+dx, y+dy, 1, 1, Y)
    a.poly(K, x-9,y+12, x-5,y-3, x+9,y-12, x+5,y+3)
    a.poly(O, x-8,y+10, x-4,y-2, x+4,y+2)
    a.poly(RED, x-8,y+10, x,y, x+4,y+2)
    a.poly(Y, x+8,y-10, x-4,y-2, x+4,y+2)
    a.poly(W, x+8,y-10, x-4,y-2, x,y)
    a.poly(G, x+8,y-10, x+4,y+2, x,y)
    a.oval(x,y,2,2,K)
    a.oval(x,y,1,1,I)
    a.dot(x,y,O)
    return a.cutout()


def back_owl():
    a = Art((137, 78))
    # Cánh phía xa
    for i, pt in enumerate([(100,68),(112,67),(123,62),(132,54),(136,44),(135,34),(130,24)]):
        plume(a, (81+i*2,47), pt, 8, V0, V1, V2, K, True)
    for i, pt in enumerate([(101,62),(109,57),(115,53),(119,47),(122,41),(120,34)]):
        plume(a, (79+i,45), pt, 6, V1, V2, V3, V0)
    a.line(V4, 88,42, 101,40, 111,37, 117,35)
    # Đuôi quạt nhìn từ lưng
    for tip in [(39,69),(48,75),(57,77),(67,76)]:
        plume(a, (67,52), tip, 7, V0,V1,V2,K)
    for x,y in [(71,73),(86,70)]:
        a.oval(x, y, 4, 2, O, K)
        for t in (0,3,6):
            a.poly(O, x+t-1,y, x+t,y-2, x+t+2,y-1, x+t+3,y+1, x+t+3,y+3, x+t+1,y+1)
            a.line(Y, x+t,y-1, x+t+1,y-1, x+t+2,y+1)
            a.line(K,x+t-1,y+1,x+t-1,y)
    # Thân, hàng lông cánh phía xa và vệt sao bốn cánh trên gáy
    a.oval(71,54,24,18,V0,K)
    a.oval(73,52,22,17,V1)
    a.oval(74,50,21,15,V2)
    a.poly(V3,86,43,92,45,95,50,94,58,91,53)
    for i in range(4):
        x=58+8*i
        plume(a,(x,51),(x+2,71-i%2*2),5,V1,V2,V3,V0)
    for i in range(4):
        x=61+i*8
        plume(a,(x,48),(x+2,63-i%2),5,V1,V2,V3,V0)
    a.poly(V0,72,49,76,56,84,59,76,62,73,70,70,62,62,59,70,56)
    a.poly(G,73,51,75,57,82,59,75,61,73,67,71,61,65,59,71,57)
    a.poly(O,73,59,75,61,73,67,71,61)
    gem(a,73,59,2,2,I)

    # Cánh gần, các lông dài tỏa ra khỏi cổ tay
    for i, pt in enumerate([(48,72),(35,76),(22,72),(10,64),(3,52),(0,38),(0,21)]):
        plume(a, (58-i*3,48-i), pt, 8, V0,V1,V2,K,True)
    for i, pt in enumerate([(51,64),(42,63),(33,60),(26,55),(20,48),(16,39),(16,30)]):
        plume(a, (60-i*3,47-i), pt, 6, V1,V2,V3,V0)
    for i, pt in enumerate([(56,57),(48,56),(40,53),(33,50),(27,46),(23,40)]):
        plume(a, (60-i*2,45-i), pt, 5,V2,V3,V4,V1)
    a.line(V4, 4,24, 8,26)
    a.line(V3, 16,30, 26,36, 37,39, 48,40)
    a.line(V3, 5,39, 8,40)
    a.line(V3, 7,51, 12,51)
    a.line(V3, 121,27, 126,26)
    a.line(V3, 126,36, 132,35)
    a.line(V3, 130,44, 133,44)
    a.line(G, 10,25, 15,25, 13,27)
    a.line(G, 11,26, 14,26)

    # Vòng lông kem hai tầng, bóng màu mật ong
    for x,y,u,v in [(83,37,105,47),(78,39,98,51),(75,39,90,54),
                    (71,40,81,55),(66,40,71,56),(61,39,61,54),
                    (56,37,50,53),(53,35,41,49),(52,34,34,44)]:
        plume(a,(x,y),(u,v),6,T,S,I,D)
    for x,y,u,v in [(84,36,99,43),(79,37,93,46),(75,37,85,48),
                    (71,37,76,50),(64,37,66,50),(58,37,57,49),
                    (54,36,48,47),(51,34,40,42)]:
        plume(a,(x,y),(u,v),5,S,I,W,R)
    # Đầu ngẩng sang phải, chỉ một mắt lộ dưới lông mày
    a.oval(71,26,25,18,V1,K)
    a.oval(73,24,23,17,V2)
    a.oval(74,21,21,13,V3)
    a.poly(V2,52,19,60,16,71,20,80,17,86,20,76,30,61,31,57,25)
    a.poly(V1,47,26,52,32,60,36,63,38,73,41,82,41,77,43,64,43,54,40,47,34)
    a.line(V0, 49,34,56,40,65,43,75,43)
    # Mặt bên và mỏ
    a.poly(I, 85,17,91,17,95,21,96,28,94,34,91,38,85,41,82,42,
           83,36,81,32,83,26,81,23,edge=D)
    a.poly(W,86,21,93,21,95,26,94,32,91,36,85,37,83,31)
    a.line(S,84,39,88,37,91,36)
    a.poly(K,95,26,102,27,106,33,98,32,94,31)
    a.poly(G,96,27,101,28,104,32,96,30)
    a.line(Y,96,27,101,28)
    a.line(O,96,30,102,31)
    a.poly(K,85,23,92,22,95,24,93,24,93,28,91,31,89,31,87,29,87,25)
    a.oval(90,27,2,3,O)
    a.box(90,24,92,28,D)
    a.line(Y,89,29,91,29)
    a.box(89,25,90,26,W)
    a.line(K,85,23,91,23,93,24)
    a.line(PEACH,86,32,88,32)
    # Mào xa, trán
    a.poly(V0,72,13,82,7,95,0,92,11,89,17,edge=K)
    a.poly(V2,77,12,93,2,89,14,86,16)
    a.poly(G,82,12,93,2,87,13)
    a.line(V4,74,12,91,2)
    a.poly(V3,61,12,71,8,81,9,89,13,94,18,95,22,89,19,83,19,76,18)
    a.line(V4,61,11,71,8,81,9,88,13,93,18)
    a.poly(V2,75,15,84,15,91,18,94,21,86,19,83,21,78,18)
    a.line(V0,80,21,87,19,92,20,95,22)
    # Mào gần và chùm lông nhọn phía sau
    a.poly(V1,48,22,40,12,36,1,50,6,61,12,68,20,59,24,edge=K)
    a.poly(V3,38,3,49,7,59,13,65,20,54,19)
    a.poly(V2,39,5,55,17,61,21,51,19)
    a.line(V4,39,3,49,7,59,13,65,20)
    a.poly(V0,40,7,49,15,51,20,46,16)
    a.line(G,44,11,51,17)
    for start, tip, r in [((57,19),(37,25),5),((60,19),(43,30),5),
                          ((64,19),(51,32),5),((66,18),(61,31),5),
                          ((68,17),(71,29),5),((74,16),(80,26),4)]:
        plume(a,start,tip,r,V1,V2,V3,V0)
    a.line(V4,66,13,68,12,72,12)
    a.line(V4,76,12,78,13)
    return a.cutout()


def lantern_bug():
    a = Art((66,46))
    # Sáu chân gập với đầu chân mạ vàng
    for i,(x,y,u,v) in enumerate([(12,34,4,42),(20,35,14,45),(26,34,26,44),
                                   (31,34,37,45),(37,32,47,42),(41,29,54,37)]):
        b = u-2 if i<3 else u+2
        a.line(K,x,y,b,v-6,u,v-2)
        a.line(D,x+1,y,b+1,v-6,u+1,v-2)
        a.line(K,x,y+1,b,v-5,u,v-2)
        a.poly(G,u-1,v-3,u+1,v-3,u+1,v-2,u,v,u-1,v-1)
        a.dot(u,v-3,Y)
    # Bụng ngọc và cuống đèn
    a.oval(31,26,16,12,F0,K)
    a.oval(31,25,15,10,F1)
    a.oval(30,24,14,9,F2)
    a.oval(29,28,11,8,S,D)
    a.oval(28,27,11,7,I)
    a.line(T,36,27,37,31,35,34)
    a.line(F0,38,35,42,33,44,30)
    a.poly(F1,32,17,40,18,45,10,51,12,47,24,44,29,36,28,edge=K)
    a.poly(F2,34,18,40,19,44,15,48,16,44,22)
    # Đèn vàng ở chót đuôi cong
    a.oval(50,10,10,10,F0,K)
    a.oval(50,9,9,9,F2)
    a.oval(49,9,8,8,I,D)
    a.oval(49,9,7,7,O)
    a.oval(49,8,6,6,G)
    a.oval(48,8,5,5,Y)
    a.oval(47,7,3,3,I)
    a.oval(46,6,2,1,W)
    a.dot(52,10,W)
    a.line(F3,55,15,57,13)
    # Hai cặp cánh trong có gân
    a.poly(A2,17,21,4,17,0,12,0,9,5,9,10,11,edge=F0)
    a.line(W,1,10,5,10,9,12)
    a.poly(F3,36,23,49,22,60,25,62,29,56,31,46,30,39,28,edge=F0)
    a.line(F4,43,26,54,28,60,28)
    a.line(F0,46,26,49,29)
    a.poly(F4,33,24,38,17,47,15,57,13,64,14,62,19,56,23,46,26,38,26,edge=E0)
    a.poly(A2,36,24,45,20,56,17,62,16,59,20,55,22,46,25)
    a.line(W,39,18,47,16,56,14,62,14)
    a.line(F1,36,24,45,20,55,17,59,17)
    a.line(F1,45,20,48,24)
    a.line(F1,52,19,55,22)
    a.line(F3,48,17,51,19)
    # Tai lá
    a.poly(F1,6,19,2,11,2,4,8,6,12,10,14,16,edge=K)
    a.poly(F2,4,6,9,10,11,15,7,13)
    a.line(Y,4,7,7,12,8,15)
    a.poly(F1,21,16,24,9,30,5,37,3,36,10,33,15,25,19,edge=K)
    a.poly(F2,23,15,26,10,31,6,36,4,34,10,29,14)
    a.line(F4,26,10,31,6,35,5)
    a.line(F0,25,16,33,9)
    a.line(Y,24,15,30,10)
    # Đầu và mặt trái tim
    a.oval(17,24,16,14,F0,K)
    a.oval(16,23,15,13,F1)
    a.oval(16,22,14,12,F2)
    a.poly(F3,4,19,6,15,11,12,18,11,21,12,13,13,8,16)
    a.poly(Y,11,11,15,10,19,10,15,16)
    a.line(W,7,15,10,13)
    a.poly(S,2,24,5,20,10,19,15,22,20,19,25,20,29,24,29,30,
           25,35,20,37,12,37,7,35,3,31,edge=F0)
    a.poly(I,3,24,6,21,10,20,15,23,20,20,25,21,28,24,28,30,24,34,
           17,36,12,36,7,34,4,31)
    for x in (9,22):
        a.oval(x,27,3,4,K)
        a.line(D,x-4,25,x-2,23,x+1,23,x+3,24)
        a.oval(x,27,2,3,O)
        a.box(x-1,24,x+1,28,D)
        a.line(Y,x-1,29,x,30,x+1,29)
        a.box(x-1,25,x,26,W)
        a.dot(x+1,28,W)
    a.line(P,5,31,8,31)
    a.line(P,23,31,26,31)
    a.dot(15,30,R)
    a.line(D,13,32,14,33,15,32,16,33,18,32)
    # Râu ngắn
    for x, sign in [(12,-1),(18,1)]:
        a.line(K,x,11,x+sign,6,x+sign*4,3)
        a.oval(x+sign*4,3,1,1,G)
    return a.cutout()


def bevel(a, x, y, u, v, c, r=2):
    a.poly(c, x+r,y, u-r,y, u,y+r, u,v-r, u-r,v, x+r,v, x,v-r, x,y+r)


def frame(a, x, y, u, v, border=T, inside=D, glow=S):
    bevel(a,x,y+1,u,v+1,K,3)
    bevel(a,x,y,u,v,K,3)
    bevel(a,x+1,y+1,u-1,v-1,border,2)
    bevel(a,x+2,y+2,u-2,v-2,inside)
    a.line(glow,x+2,y+2,x+3,y+1,u-3,y+1)
    a.line(glow,x+1,y+3,x+1,y+6)
    a.line(glow,u-3,y+1,u-1,y+3)


def health(a, x, y, u, hp):
    write(a,x,y,'HP',Y)
    write(a,u,y,hp,W,align='right')
    l=x+15
    r=u-width(hp)-4
    bevel(a,l,y,r,y+6,K,1)
    a.box(l+1,y+1,r-1,y+5,E2)
    a.box(l+1,y+1,r-1,y+3,E4)
    a.line(E5,l+2,y+1,r-2,y+1)
    a.line(F2,l+1,y+4,r-1,y+4)
    a.line(E6,l+2,y+1,l+7,y+1)


def badge(a,x,y,u,v,name,level,hp):
    frame(a,x,y,u,v)
    bevel(a,x+3,y+15,u-3,y+24,K,1)
    gem(a,x+9,y+8,4,5,G)
    gem(a,x+9,y+8,2,3,O if level==2 else F2)
    a.dot(x+9,y+7,W)
    write(a,x+17,y+6,name,W,True,shadow=K)
    write(a,u-8,y+6,'Cấp '+str(level),Y,align='right')
    health(a,x+7,y+16,u-7,hp)


def portrait(a,x,y,who,active=False):
    bevel(a,x,y,x+20,y+20,K,3)
    bevel(a,x+1,y+1,x+19,y+19,Y if active else R,2)
    bevel(a,x+2,y+2,x+18,y+18,G if active else K,1)
    if active:
        a.line(W,x+2,y+2,x+4,y+1,x+14,y+1)
        a.line(W,x+1,y+4,x+1,y+7)
    if who=='owl':
        a.stamp(x+3,y+3,'''
        v.............v
        vlv.vvvvvvv.vlv
        vlblbbbbbbblblv
        .vlbbbwbbwbblv.
        .vbblllllllbbv.
        vllwwwlllwwwllv
        vlwwkkwwwkkwwlv
        vlwikwiiwkiiwlv
        vlwikkwwwkkiwlv
        vlwwwiioiiwwwlv
        .viiiioooiiiiv.
        .bwiwiwiwiwiwb.
        blbiiillliiiblb
        vbboobgygboobbv
        .vvbbbyyybbbvv.
        ''',dict(k=K,v=V0,l=V3,b=V2,w=W,i=I,o=O,g=G,y=Y))
    elif who=='mushroom':
        a.stamp(x+3,y+3,'''
        .....rrrrr.....
        ...rrpppwwrr...
        ..rpwwppwwwpr..
        .rpwwwpppwpppr.
        .rppwpprrppwwr.
        rpwppprrrrpwwpr
        rrrrrrrrrrrrrrr
        ddddddddddddddd
        .ffwssssssswff.
        .fwwkwwwkwwwff.
        .fwwkwwwkwwwf..
        ..rppwwwppwr...
        ..rrsssssrrr...
        .rrrpprrprprr..
        .ddrrrrrrrrdd..
        ''',dict(r=RED,p=P,w=I,d=R,k=K,s=S,f=F2))
    elif who=='snail':
        a.stamp(x+3,y+3,'''
        .w....w....ww..
        .oo..oo...wyyo.
        ..o..o...wyyyo.
        ..oggo..wyggoo.
        .gwwwwg.wggyyyo
        gwwwwwwgwyygggo
        gwkwwkwgggggooo
        gwkwwkwgooooggo
        gwppwwwwg.gyggo
        .gwwwswwwooggoo
        .tsssswwwttttt.
        ..twwwwwwwwwwt.
        .twwwwwwwwwwwt.
        .fttttttttttttf
        ..ffffffffffff.
        ''',dict(w=I,y=Y,g=G,k=K,p=P,o=O,t=F2,f=F1,s=S))
    else:
        a.stamp(x+3,y+3,'''
        .f........f.yy.
        .ft......tfywwy
        .fttffffttfywyy
        ..ftttyttf..gg.
        .fttttytttf.ftf
        fttwwtttwwtfwtf
        ftwwwwtwwwwtwff
        ftwkkiwikkwtfwf
        fiwggiwiggwifff
        .wippwwwppiwif.
        .fiwwwwwwwifif.
        ..ffiiiiiffif..
        .y.ffftttfff.y.
        ...y..y..y..y..
        ''',dict(w=I,i=S,y=Y,g=O,k=K,p=O,t=F2,f=F1))
    if active:
        sparkle(a,x+18,y+2,2,W)


def command_symbol(a,x,y,what):
    if what=='Ra chiêu':
        a.poly(K,x-6,y+6,x-3,y,x+5,y-6,x+4,y-1,x-2,y+5)
        a.poly(RED,x-2,y+6,x+5,y-1,x+4,y+3)
        a.line(RED,x-6,y,x,y-5)
        sparkle(a,x+4,y-4,3,W)
    elif what=='Tập trung':
        a.oval(x,y,5,5,None,F2)
        a.oval(x,y,2,2,F3)
        a.dot(x,y,W)
        for s in (-1,1):
            a.line(F4,x+s*4,y,x+s*6,y)
            a.line(F4,x,y+s*4,x,y+s*6)
    elif what=='Túi':
        a.stamp(x-6,y-6,'''
        ....sgggs....
        ...sg...gs...
        ..ooooooogg..
        .ogggggggggo.
        .oyyyyyyyyyo.
        ogggggggggggo
        ogggooooogggo
        oggoiiiiogggo
        oogooooooogoo
        ooggggyyyogoo
        oogooggggogoo
        .ooooooooooo.
        ..rrrrrrrrr..
        ''',dict(s=I,g=G,o=O,y=Y,i=W,r=R))
    elif what=='Chạy':
        a.stamp(x-6,y-6,'''
        ......wwwww..
        ...ww.wpppr..
        .wwiipppppr..
        ..iiippppr...
        wwiiippppr...
        .iisspppppr..
        ...spppppppr.
        ....ppprrpppr
        ...wppprrrrpr
        ...wprrrrrrrr
        ...wwwwwwwwww
        ....ssssssss.
        ''',dict(w=W,i=I,s=S,r=RED,p=P))


def command(a,x,y,w,name,hot=False):
    u,v=x+w-1,y+21
    if hot:
        frame(a,x,y,u,v,Y,G,W)
        bevel(a,x+2,y+2,u-2,v-3,Y)
        a.box(x+2,y+11,u-2,v-4,G)
        a.line(O,x+4,v-2,u-4,v-2)
        a.line(W,x+4,y+2,u-5,y+2)
        a.poly(K,x-9,y+4,x-1,y+11,x-9,y+18)
        a.poly(G,x-8,y+6,x-3,y+11,x-8,y+16)
        a.line(Y,x-8,y+6,x-3,y+11)
    else:
        frame(a,x,y,u,v,V2,D,V4)
        a.line(V0,x+4,v-3,u-4,v-3)
    left=x+(w-width(name,True)-16)//2
    command_symbol(a,left+6,y+11,name)
    write(a,left+17,y+8,name,K if hot else W,True,shadow=None if hot else K)


def combat_hud(a):
    badge(a,194,3,315,31,'Bọ Đèn',1,'32/32')
    # Dải cảnh báo
    msg='Sắp dùng Tia Đèn, sát thương 10'
    x=315-width(msg)-23
    frame(a,x,29,315,46,P,R,PEACH)
    a.poly(G,x+5,43,x+10,34,x+15,43)
    a.line(K,x+10,37,x+10,39)
    a.dot(x+10,41,K)
    tx=write(a,x+18,36,'Sắp dùng ',W)
    tx=write(a,tx,36,'Tia Đèn',Y)
    tx=write(a,tx,36,', sát thương ',W)
    write(a,tx,36,'10',Y)
    badge(a,4,127,132,175,'Cú La Bàn',2,'42/42')
    for i,pet in enumerate(['owl','mushroom','snail']):
        portrait(a,9+i*23,153,pet,i==0)
    frame(a,79,153,129,173,T,D,S)
    a.line(S,82,162,89,162,87,160)
    a.line(S,89,166,82,166,84,168)
    write(a,92,161,'Đổi pet',I)
    for i,name in enumerate(['Ra chiêu','Tập trung','Túi','Chạy']):
        command(a,146+86*(i%2),129+24*(i//2),84,name,i==0)


# Rừng Mưa Ngược
SUN = (E2,E3,E4,E5,E6)
LEAF = (E0,E1,E2,E3,E4)
BLOOM = (R,RED,P,PEACH,S)


def frond(a,x,y,d,c):
    a.poly(c, x,y, x-4*d,y-1, x-6*d,y-4, x-2*d,y-3)
    a.poly(c, x,y, x-2*d,y-5, x,y-7, x+d,y-4)
    a.poly(c, x,y, x+2*d,y-4, x+5*d,y-5, x+4*d,y-2)


def bush(a,x,y,r,shades=SUN):
    """Tầng tán lá và các chồi nhô lên."""
    dark,mid,body,lit,high = shades
    n = r//2+2
    a.oval(x,y,r,r*2//3,dark)
    lobes=[]
    for i in range(n):
        dx=rng.randint(-r+2,r-2)
        dy=rng.randint(-r//2,2)
        s=rng.randint(max(2,r//4),max(3,r//2))
        lobes.append((x+dx,y+dy,s))
        a.oval(x+dx,y+dy+2,s+1,s,dark)
    for u,v,s in lobes:
        a.oval(u,v,s,s-1,mid)
    for u,v,s in sorted(lobes,key=lambda t:-t[1]):
        a.oval(u,v-2,s,s-1,body)
        a.oval(u+1,v-s,s-1,max(1,s//2),lit)
        if s>=4:
            frond(a,u,v-s,1,lit)
        if rng.random()<.8:
            a.line(high,u-1,v-s-1,u+1,v-s-2)
            a.dot(u+3,v-s-1,high)
    for _ in range(r//2):
        u=x+rng.randint(-r,r)
        v=y+rng.randint(0,r//2)
        a.line(mid,u,v,u+1,v-2)
        a.line(body,u+2,v-1,u+3,v-2)


def ivy(a,x,y,h,light=True):
    c1,c2,c3=(E2,E4,E5) if light else (E0,E2,E3)
    a.line(c1,x,y,x-1,y+h//2,x+1,y+h*4//5,x,y+h)
    for i in range(2,h,4):
        u=x-1 if i<h//2 else x
        d=(-1 if i%8==2 else 1)
        a.poly(c2,u,y+i, u+3*d,y+i-1,u+2*d,y+i+2,u+d,y+i+3)
        a.line(c3,u+d,y+i,u+2*d,y+i-1)
    a.line(c2,x,y+h,x,y+h+2)


def flowers(a,x,y,n):
    for _ in range(n):
        u=x+rng.randint(-9,9)
        v=y+rng.randint(-3,3)
        a.line(E2,u,v,u-1,v+4)
        c=rng.choice([P,P,Y,I])
        a.box(u-1,v,u+1,v+1,RED if c==P else G)
        a.line(c,u-1,v-1,u+1,v-1)
        a.dot(u-2,v,c)
        a.dot(u+2,v,c)
        a.dot(u,v-2,PEACH if c==P else W)
        a.dot(u,v,Y)


def horizon(a):
    a.box(0,0,319,88,A2)
    a.poly(A3,0,27,96,29,170,9,229,21,319,32,319,80,0,80)
    a.oval(131,33,18,18,I)
    a.oval(131,33,15,15,W)
    for x,y,r in [(73,22,9),(106,32,9),(120,37,7),(147,28,4),
                  (157,25,8),(187,32,13),(215,37,9),(34,40,11)]:
        a.oval(x,y,r,r,I)
        a.oval(x-r,y+r//2,r-1,r//2,I)
        a.oval(x+r,y+r//2,r,r//2,I)
        a.line(W,x-r*2-6,y+r,x+2*r+8,y+r)
    # Mỏm đá xa và thác nước ở ba độ sâu
    for x,y,w in [(40,24,28),(90,45,33),(113,53,28),(118,34,80),
                  (172,46,40),(256,31,50)]:
        a.box(x,y,x+w,77,S)
        for _ in range(8):
            u=x+rng.randint(0,w-3)
            v=y+rng.randint(4,24)
            a.poly(T,u,y,u+3,y,u+1,v,u,v+3)
        for i in range(0,w,4):
            r=rng.randint(3,6)
            a.oval(x+i,y-1,r,r,A4)
            a.oval(x+i-1,y-3,r,r-1,E6)
        for i in range(10):
            u=x+rng.randint(0,w)
            a.line(A4,u,y,u,y+rng.randint(1,5))
    for x,y,w in [(106,42,4),(121,31,24),(152,34,5),(276,26,16)]:
        a.box(x,y,x+w,76,A2)
        a.line(A1,x+1,y+1,x+1,73)
        a.line(A1,x+w,y,x+w,72)
        a.line(A3,x+2,y,x+2,69)
        for i in range(3,w):
            c=rng.choice([A3,A3,W,A2])
            a.line(c,x+i,y+rng.randint(0,4),x+i,66+rng.randint(-5,5))
            a.line(W,x+i,65+rng.randint(-7,4),x+i,76)
        a.line(W,x+2,y,x+w-1,y)
        for i in range(w//3):
            u=x+rng.randint(0,w)
            v=rng.randint(y+1,64)
            a.line(W,u,v,u,v+5)
    a.box(0,71,319,82,I)
    for i in range(50):
        x=rng.randint(0,319)
        y=rng.randint(69,74)
        a.oval(x,y,rng.randint(4,16),rng.randint(2,5),A3 if i<28 else I)
    for i in range(20):
        x=rng.randint(78,201)
        y=rng.randint(60,75)
        a.line(W,x,y,x+rng.randint(5,18),y)
    for x,y,r in [(8,61,20),(43,56,19),(77,65,13),(89,68,10),(119,73,7),
                  (186,69,9),(201,65,15),(224,57,14),(272,57,22),(311,53,23)]:
        bush(a,x,y,r,(E3,A4,E5,E6,I))


def great_root(a):
    # Hai thân cổ thụ bện thành một cổng vòm, gờ gỗ hắt sáng
    arch=[(49,83),(58,80),(60,77),(64,57),(73,39),(86,25),(102,15),(119,9),
          (139,7),(157,10),(175,17),(190,29),(201,46),(206,62),(209,77),(220,82)]
    def arch_line(c,offset):
        a.line(c,*[(x+(offset if x>140 else -offset),y-offset) for x,y in arch])
    for i in range(-1,15):
        arch_line(R,i)
    a.poly(R,42,83,47,53,58,33,72,17,95,4,108,-4,158,-8,187,4,205,18,220,44,
           231,80, *[t for pt in reversed(arch) for t in pt])
    for c,line in [
        (M,[39,79,53,51,67,32,88,14,109,4,139,0,163,4,182,14,198,29,
            215,60,225,75,225,57,213,26,186,3,156,-4,108,-6,72,16,49,43]),
        (C,[43,74,60,41,80,21,98,12,107,5,86,12,69,25,55,45]),
        (C,[101,9,126,5,156,7,177,13,196,29,211,56,204,35,191,17,165,5,132,0]),
        (T,[59,71,67,44,80,31,100,17,74,31,62,48]),
        (C,[60,73,65,51,77,35,97,19,119,10,98,16,78,30,64,48]),
        (M,[67,43,81,32,105,15,89,21,77,31]),
        (T,[88,22,111,11,130,7,119,7,103,11]),
        (C,[157,9,175,16,189,27,199,43,204,58,202,39,186,19,171,12]),
    ]:
        a.poly(c,*line)
    arch_line(C,-1)
    a.line(T,52,62,63,39,76,25,95,13,115,5)
    a.line(T,147,5,165,8,182,16,191,22)
    a.line(S,64,56,73,39,86,25,102,15,119,9,139,7,157,10,175,17)
    a.line(S,186,26,198,41,203,55)
    for x,y,h in [(78,22,22),(90,15,13),(113,5,17),(123,1,14),(170,7,12),(180,9,19)]:
        ivy(a,x,y,h)
    for x,y,r in [(59,28,11),(90,12,8),(104,8,8),(114,4,6),
                  (152,2,7),(163,6,9),(183,9,9),(193,20,12)]:
        bush(a,x,y,r)


def pillars(a):
    for x,y in [(12,17),(293,24)]:
        a.box(x-4,y-4,x+25,78,R)
        a.box(x,y,x+23,75,M)
        a.box(x+4,y,x+20,75,C)
        a.box(x+5,y,x+7,72,T)
        a.box(x+19,y,x+20,75,T)
        a.box(x+9,y,x+16,62,M)
        for u in (x+4,x+20):
            a.line(S,u,y,u,y+41)
        for t in [y,y+5,67,74]:
            a.box(x-4,t,x+26,t+4,R)
            a.box(x-3,t,x+25,t+2,M)
            a.box(x+1,t,x+24,t+2,C)
            a.line(T,x+2,t,x+24,t)
        gem(a,x+12,y+25,9,14,R)
        gem(a,x+12,y+25,8,13,G)
        gem(a,x+12,y+25,6,11,M)
        gem(a,x+12,y+25,3,7,Y)
        gem(a,x+12,y+25,1,4,I)
        a.line(G,x+12,y+38,x+12,66)
    for x in [-6,252]:
        for j in range(2):
            for i in range(5):
                u=x+23*i-j*10
                y=71+j*6
                a.box(u,y,u+22,y+5,M)
                a.box(u+1,y,u+21,y+4,C)
                a.box(u+1,y,u+21,y+1,S)
                a.line(T,u+2,y+2,u+12,y+2)
    for x,y,r in [(0,50,17),(46,55,15),(65,65,11),(212,62,11),
                  (256,57,12),(270,59,13),(315,50,14)]:
        bush(a,x,y,r)
    for x,y,r in [(4,64,11),(36,60,10),(268,63,10),(315,68,13)]:
        bush(a,x,y,r,BLOOM)


def canopy(a):
    for x,y,r in [(0,15,23),(35,13,20),(60,6,19),(74,-2,20),
                  (188,2,13),(228,9,24),(266,4,21),(302,9,28),(316,14,24)]:
        bush(a,x,y,r,LEAF)
    for x,y,h in [(6,19,20),(31,15,17),(44,19,25),(50,18,13),(63,9,19),(72,11,17),
                  (233,10,17),(261,19,19),(310,17,23)]:
        ivy(a,x,y,h,False)
    for x,y,r in [(3,4,17),(20,8,13),(46,3,14),(63,0,13),(82,0,11),
                  (191,-1,13),(215,0,19),(251,-3,22),(288,6,17),(311,4,16)]:
        bush(a,x,y,r)
    for x,y,r in [(3,15,13),(17,12,9),(30,6,9),(46,0,7),(70,5,7),
                  (270,4,14),(297,14,11),(315,21,12)]:
        bush(a,x,y,r,BLOOM)
    for x,y in [(9,4),(38,8),(79,14),(89,1),(155,2),(160,9),(178,12),(267,12)]:
        flowers(a,x,y,4)


def arena(a):
    a.box(0,82,319,179,C)
    # Viền sân rêu bám và bậc hướng về thác
    a.box(0,77,319,82,E4)
    for i in range(175):
        x=rng.randrange(320)
        y=rng.randint(76,82)
        a.line(rng.choice([E3,E5,E6]),x,y,x+rng.randint(2,6),y-1)
    for i in range(3):
        x,y=135-5*i,74+3*i
        a.box(x,y,321-x,y+2,T)
        a.box(x,y,321-x,y+1,I)
        a.line(S,x+4,y+1,x+12,y+1)
        a.line(S,304-x,y+1,316-x,y+1)
    # Các phiến sa thạch, đường ron hội tụ về một điểm
    def project(u, y):
        return 160+round((u-160)*(y-30)/74)
    rows = [83,88,95,104,116,131,151,177,210]
    for j,(y,v) in enumerate(zip(rows,rows[1:])):
        for u in range(-118+j%2*18,435,37):
            x1,x2=project(u,y),project(u+37,y)-1
            x3,x4=project(u+37,v)-2,project(u,v)+1
            if x1>319 or x2<0:
                continue
            base = S if rng.random()<.89 else T
            a.poly(base,x1,y,x2,y,x3,v-2,x4,v-2)
            a.line(I if base==S else S,x1+1,y,x2-1,y)
            a.line(T,x4+2,v-2,x3-1,v-2)
            for _ in range(2):
                left=rng.randint(x1+1,x2-5)
                top=rng.randrange(y+1,v-2)
                a.line(rng.choice([I,T,S]),left,top,min(x2,left+rng.randrange(1,7)),top)
            if rng.random()<.4 and j>=2:
                a.line(T,x1,y+1,x1+4,y+2,x1+5,y+4,x1+10,y+4)
                a.line(I,x1+5,y+5,x1+9,y+5)
            a.dot(x1+1,y,C)
            a.dot(x2,y,C)
    # La bàn khảm trên nền, các cực thu ngắn theo chiều sâu
    for rx,ry,c in [(119,29,C),(118,28,I),(114,26,G),(113,25,I),(51,12,T),(49,11,I)]:
        a.oval(164,115,rx,ry,None,c)
    for sign in (-1,1):
        for x,y in [(88,19),(58,24),(116,0)]:
            for vertical in (-1,1):
                u,v=164+x*sign,115+vertical*y
                gem(a,u,v,6,2,C)
                gem(a,u,v,4,1,Y)
    a.poly(T,164,95,171,113,235,115,171,118,164,136,157,118,95,115,157,113)
    a.poly(I,164,95,164,115,157,113)
    a.poly(I,164,115,171,113,235,115)
    a.poly(I,164,115,171,118,164,136)
    a.poly(G,164,115,169,113,164,102,159,113)
    a.oval(164,115,8,3,I,C)
    a.oval(164,115,4,1,G)

    for x,y,r in [(4,79,12),(26,84,8),(66,81,9),(289,81,9),(301,85,11),
                  (320,81,12),(316,96,15),(2,114,11),(12,123,9)]:
        bush(a,x,y,r,SUN if y<90 else LEAF)
        flowers(a,x,y-3,r//2)
    for x,y in [(271,85),(280,90),(295,94),(303,104),(312,109),(10,97),(18,115),
                (36,124),(117,86),(194,82),(293,128),(226,128),(12,78)]:
        a.line(C,x-3,y+1,x+5,y+1)
        frond(a,x,y,1,E3)
        a.line(E5,x,y-2,x+2,y-4)
        a.line(E4,x-2,y-1,x-4,y-4)


def rain(a):
    # Mưa bay lên, đuôi ngắn kéo phía dưới
    for x,y,n in [(9,35,7),(32,47,4),(52,36,5),(82,37,7),(115,25,10),
                  (120,55,6),(136,56,9),(175,65,4),(186,52,9),(181,88,5),
                  (290,57,7),(306,69,4),(278,67,6),(283,107,5),(13,103,3),(186,111,5),(261,119,4)]:
        a.line(A3,x,y+3,x,y+n)
        a.dot(x,y+n+2,W)
        a.oval(x,y,1,2,A1)
        a.dot(x,y-2,A2)
        a.box(x-1,y-1,x,y,W)
        a.dot(x+1,y+1,A2)
    for x,y in [(151,64),(196,92),(286,91),(52,24),(33,56),(114,32),(185,76),
                (19,115),(196,119),(281,112),(127,64),(298,50)]:
        a.line(E3,x-1,y+1,x+2,y-1)
        a.line(E5,x-2,y+1,x+1,y-1)
    for x,y,r in [(38,47,3),(15,61,2),(92,29,3),(127,45,2),(173,53,2),(166,72,3),
                  (192,63,2),(310,55,3),(274,81,3),(293,98,2),(18,28,2)]:
        sparkle(a,x,y,r,W)


def battle():
    rng.seed(161)
    a=Art(bg=S)
    horizon(a)
    roots=Art()
    great_root(roots)
    a.paste(roots,-10,4)
    a.line(C,189,49,193,63,197,70,200,75)
    a.line(M,191,48,199,63,199,71)
    a.poly(M,100,4,112,-1,136,-1,153,6,133,5,119,5)
    a.line(C,109,4,120,2,134,3,145,5)
    a.line(T,121,4,131,4,138,5)
    a.line(C,108,7,128,6,138,8)
    a.line(S,109,10,126,10,137,11)
    ivy(a,105,1,13)
    frond(a,112,4,-1,E3)
    frond(a,114,4,1,E4)
    pillars(a)
    canopy(a)
    arena(a)
    rain(a)
    for x,y,r,h in [(76,124,44,7),(235,106,28,5)]:
        a.oval(x,y,r,h,C)
        a.oval(x,y,r-6,h-1,M)
        a.oval(x,y,r-13,h-2,R)
    owl,bug=back_owl(),lantern_bug()
    print('Cú La Bàn',owl.im.size,'· Bọ Đèn',bug.im.size)
    a.paste(owl,6,45)
    a.paste(compass(),142,86)
    a.paste(bug,202,51)
    for x,y,r in [(256,51,3),(266,54,2),(154,82,2),(172,94,3),(148,113,2)]:
        sparkle(a,x,y,r,Y,W)
    a.line(Y,146,88,151,85,157,85)
    a.line(W,153,113,160,112,165,109)
    combat_hud(a)
    save(a,'tran')


# Hang Rễ Gai • từ khe sâu đến gờ đá, sáu sắc tinh thể
N0,N1,N2,N3,N4,N5,N6,N7,N8=colors(
    '0d0719 190f2b 27173f 392253 503268 674382 85599e b779c8 e5b8ec')
Q0,Q1,Q2,Q3,Q4,Q5=colors('602058 9c1b68 d61680 ff3da6 ff92d6 ffe0fa')


def traveler():
    a=Art((34,38))
    # Chân sau co lên, mũi giày trước hướng sang phải
    a.poly(R,9,25,17,26,15,32,11,33,10,36,5,34,6,31,8,31,edge=K)
    a.poly(D,8,31,13,32,11,35,8,35,6,34)
    a.line(C,6,32,7,34,9,34)
    a.line(M,9,30,13,31)
    a.poly(D,14,26,23,26,23,30,25,32,25,34,28,35,28,37,
           19,37,18,34,18,31,15,30,edge=K)
    a.box(19,30,22,32,R)
    a.box(19,33,24,35,M)
    a.line(T,19,32,23,32)
    a.line(C,22,34,25,34,26,35)
    a.line(K,18,36,27,36)
    # Tơi cam có tua, vai phải, cánh tay
    a.poly(R,2,27,7,20,12,19,17,24,15,31,11,29,8,31,7,29,1,30,3,27)
    a.poly(RED,2,26,6,22,10,22,9,27,2,29,5,26)
    a.line(O,3,25,7,21,10,21)
    a.poly(R,11,17,22,17,26,21,27,27,29,30,24,29,23,31,18,29,
           15,31,12,30,7,31,8,29,3,29,6,23,edge=K)
    a.poly(M,12,18,22,17,26,22,25,26,22,28,18,26,15,29,12,25,8,28,7,23)
    a.poly(RED,11,18,24,19,27,23,23,22,25,26,18,24,14,26,8,24,6,26,7,22)
    a.poly(O,11,18,23,18,26,22,21,21,23,23,17,22,14,24,8,23)
    a.poly(M,24,23,27,22,29,25,28,28,24,27,edge=K)
    a.box(27,25,28,26,T)
    a.dot(28,25,S)
    a.line(C,16,28,20,29,23,28)
    a.line(O,17,26,18,27,22,27)
    a.line(G,9,22,14,22)
    # Ống bản đồ, dây chéo, túi khoá đồng
    a.poly(C,3,16,7,16,9,24,5,26,3,23,edge=K)
    a.line(S,4,18,6,24)
    a.line(I,5,18,7,18)
    a.line(R,4,21,7,20)
    a.poly(D,21,18,24,19,14,28,10,27)
    a.line(C,22,19,11,27)
    a.line(T,23,19,17,23)
    a.poly(M,5,24,11,22,15,25,14,30,7,31,4,29,edge=K)
    a.poly(C,5,25,11,23,14,25,13,27,7,28)
    a.line(T,6,25,11,23)
    a.line(R,6,28,12,28,14,26)
    a.box(9,27,10,28,G)
    a.dot(9,27,Y)
    a.oval(21,24,3,3,G,K)
    a.oval(21,24,2,2,M)
    gem(a,21,24,1,2,I)
    a.line(Y,19,24,23,24)
    a.dot(21,24,O)
    # Tóc nâu, mặt và khăn
    a.poly(D,7,10,25,9,26,15,25,19,22,20,14,19,12,21,10,20,8,21,8,18,6,18,7,15,edge=K)
    a.poly(T,13,11,25,11,25,17,23,19,17,19,14,17)
    a.poly(S,16,14,24,13,25,17,23,18,18,18)
    a.oval(13,16,2,2,T)
    a.dot(12,16,M)
    a.line(M,8,13,9,17,10,18)
    a.poly(K,9,12,23,11,21,13,18,13,16,15,16,13,14,15,13,13,11,17)
    for x in (18,24):
        a.box(x-1,14,x,16,K)
        a.dot(x-1,14,I)
    a.dot(22,17,C)
    a.line(C,15,17,17,17)
    a.line(RED,14,19,18,21,24,20)
    a.line(O,26,22,27,24)
    a.line(G,13,17,15,19,18,20)
    a.line(O,13,18,17,20,22,20)
    # Chóp mũ mù tạt, dải da, vành rộng bất đối xứng
    a.poly(C,1,10,5,8,8,7,10,2,13,0,21,0,24,2,26,7,32,10,31,12,
           26,13,9,13,3,12,edge=K)
    a.poly(G,9,6,11,2,13,1,21,1,23,2,23,6,16,7)
    a.poly(T,20,1,23,3,24,7,20,6,18,3)
    a.poly(Y,11,4,12,2,16,1,20,1,16,2,14,4)
    a.line(I,13,1,17,1)
    a.poly(R,8,6,15,7,23,6,25,5,25,8,18,9,8,8)
    a.line(M,10,7,16,8,20,7)
    a.box(18,6,20,8,S)
    a.dot(19,7,C)
    a.poly(G,2,10,8,8,14,9,23,9,26,8,30,10,24,11,7,11)
    a.line(Y,3,10,8,8,12,9)
    a.line(S,15,10,24,10,27,9)
    a.line(M,7,12,26,12,30,11)
    a.line(I,3,10,7,9)
    return a.cutout(N0)


def following_bug():
    a=Art((36,26))
    for x,y in [(7,22),(11,24),(16,25),(20,24),(25,25),(29,23)]:
        d=1 if x>20 else -1
        a.line(K,x-2*d,17,x+d,y-2,x,y)
        a.dot(x,y,G)
        a.dot(x+1,y-1,Y)
    a.oval(15,15,9,6,F0)
    a.oval(14,14,8,5,F2)
    a.oval(16,17,6,3,S)
    a.line(I,14,17,17,18)
    a.oval(6,6,6,6,F1,K)
    a.oval(6,5,5,5,Y)
    a.oval(6,5,4,4,G)
    a.oval(7,5,3,3,Y)
    a.oval(7,4,2,2,W)
    a.poly(F3,17,15,11,14,5,16,2,19,9,19,15,17,edge=F0)
    a.poly(F3,17,14,10,9,3,9,0,11,4,14,12,16,16,16,edge=F0)
    a.line(I,1,11,5,10,9,10,14,13)
    a.line(F1,6,11,8,14)
    a.line(F1,10,12,12,15)
    for x,d in [(20,-1),(28,1)]:
        a.poly(F1,x,10,x+d*5,8,x+d*6,2,x+d*2,4,x,7,edge=K)
        a.line(F3,x+d,8,x+d*4,4)
        a.line(Y,x+d,7,x+d*3,5)
    a.oval(24,13,9,8,F1,K)
    a.oval(24,12,8,7,F2)
    a.line(F3,18,9,21,7,26,6)
    a.poly(Y,24,6,28,6,26,9)
    a.poly(I,18,13,20,11,23,11,26,13,28,11,30,11,32,13,
           32,17,28,20,22,20,18,17)
    for x in (22,29):
        a.box(x-1,13,x,16,K)
        a.dot(x-1,13,W)
        a.line(O,x-1,16,x,16)
    a.dot(20,17,O)
    a.dot(31,17,O)
    a.line(R,25,17,26,18,27,17)
    return a.cutout(N0)


def thorn(a, knots, thorns=(), distant=False, shine=False):
    """Rễ vặn theo các điểm (x,y,bán kính). Gai đặt theo chiều dài nhánh."""
    if distant:
        ink,base,lit,rim=N0,N1,N2,N3
    else:
        ink,base,lit,rim=N0,N1,N3,N6
    ctrl=[knots[0],*knots,knots[-1]]
    path=[]
    for j in range(len(knots)-1):
        p,q,r,s=ctrl[j:j+4]
        n=max(2,round(math.dist(q[:2],r[:2])*.7))
        for i in range(n):
            t=i/n
            path.append(tuple(y+.5*t*((z-x)+t*((2*x-5*y+4*z-w)+t*(3*y-x-3*z+w)))
                              for x,y,z,w in zip(p,q,r,s)))
    path.append(knots[-1])

    def at(i,d):
        x,y,r=path[i]
        px,py=path[max(0,i-1)][:2]
        nx,ny=path[min(i+1,len(path)-1)][:2]
        f=r*d/max(1,math.hypot(nx-px,ny-py))
        return round(x-f*(ny-py)),round(y+f*(nx-px))

    def rib(c,l,r,lo=0,hi=1):
        ran=range(round(lo*len(path)),round(hi*len(path)))
        a.poly(c,*[at(i,l) for i in ran],*[at(i,r) for i in reversed(ran)])

    rib(ink,-1,1)
    rib(base,-.78,.46)
    rib(lit,-.83,-.54,.03,.94)
    rib(ink,-.38,-.22,.18,.65)
    if max(x[2] for x in knots)>4:
        rib(rim,-.83,-.78,.14,.47)
        rib(lit,.58,.68,.48,.89)
        if not distant:
            rib(N4,-.77,-.64,.47,.81)
            rib(N5,.69,.77,.62,.78)
            rib(N2,.12,.31,.04,.52)
    for j,(f,side,length) in enumerate(thorns):
        i=round((len(path)-1)*f)
        x,y=at(i,.6*side)
        m=max(2,round(length*.45))
        left=at(max(0,i-m),.65*side)
        right=at(min(len(path)-1,i+m),.71*side)
        px,py=at(max(0,i-1),0)
        nx,ny=at(min(len(path)-1,i+1),0)
        d=length/max(1,math.hypot(nx-px,ny-py))
        u=round(x+d*((nx-px)*.45-side*(ny-py)))
        v=round(y+d*((ny-py)*.45+side*(nx-px)))
        ridge=(round((x+u)/2),round((y+v)/2))
        a.poly(ink,left,(u,v),right,(x,y))
        a.poly(Q1 if shine and j%2 else lit,left,(u,v),ridge,(x,y))
        a.line(Q3 if shine and j%2 else rim,left,(u,v))
        if shine and j%2:
            a.dot(u,v,Q4)
        if not distant:
            a.line(N4,right,(round((right[0]+u)/2),round((right[1]+v)/2)))


def wall(a):
    # Vách đá tách lớp, nhiều khe nhỏ lùi vào tối
    a.box(0,0,319,179,N0)
    for row in [0,1]:
        x=-12
        while x<320:
            w=rng.randrange(11,27)
            y=rng.randrange(20,51) if row else rng.randrange(48,76)
            dx=rng.randrange(-7,7)
            c=N2 if row else N1
            a.poly(c,x,-2,x+w-3,-2,x+w+dx,y-14,x+w-5+dx,y,
                   x+w//3+dx,y-4,x+dx,y-15)
            a.poly(N3 if row else N2,x+1,-1,x+w//3,-1,x+dx+4,y-13,x+dx,y-17)
            a.poly(N1 if row else N0,x+w-6,1,x+w-2,1,x+w+dx,y-14,
                   x+w-6+dx,y-23,x+w-9,y-24)
            a.line(N3,x+5,3,x+dx+3,y-21,x+dx+6,y-12)
            x+=w
    for x in range(-4,339,14):
        h=rng.randint(11,40)
        dx=rng.randrange(-5,7)
        a.poly(N1,x,0,x+11,0,x+3+dx,h)
        a.line(N3,x+9,0,x+4+dx,h-6)
    for _ in range(45):
        x,y=rng.randint(0,319),rng.randint(12,64)
        a.line(N2,x,y,x+1,y+3)
    for offset in [-12,45,88,122,245,310]:
        d=-1 if offset%2 else 1
        thorn(a,[(offset,-4,6),(offset+6*d,16,5),(offset+19*d,33,4),
                 (offset+12*d,46,3),(offset+16*d,69,1)],[(.3,1,7),(.57,-1,6)],True)
    for x,y in [(10,44),(36,40),(70,47),(123,35),(153,48),(238,34),(284,52),(316,36)]:
        for i in [-1,0,1]:
            u=x+i*4
            v=y+abs(i)*5
            a.poly(Q0,u-2,y+18,u,v,u+2,y+18)
            a.line(Q1,u,v,u,y+13)
            a.line(Q2,u,v,u,v+3)


def floor_face(a, pts, drop=29):
    # Gờ đá nhô trên vực, mặt vỡ có chiều dày
    for (x,y),(u,v) in zip(pts,pts[1:]):
        pieces=max(1,abs(u-x)//10)
        for j in range(pieces):
            t=j/pieces
            dt=1/pieces
            l,b=round(x+(u-x)*t),round(y+(v-y)*t)
            r,h=round(x+(u-x)*(t+dt)),round(y+(v-y)*(t+dt))
            if l>=r:
                continue
            z=drop+rng.randint(-10,7)
            a.poly(N1,l,b,r,h,r-2,h+z-5,l+2,b+z)
            a.poly(N2,l,b,r,h,r-2,h+6,l+3,b+z-9,l,b+10)
            a.poly(N3,l,b,l+4,b,l+2,b+z//2,l,b+7)
            a.line(N4,l,b+4,r-1,h+4)
            a.line(N0,r-1,h+5,r-3,h+9,r-3,h+z//2)
            if rng.random()<.55:
                a.line(N5,l,b+3,l,b+6,l+1,b+8)


def rock_floor(a,back,edge,deep=False):
    # Gạch hình thoi 30 x 16, vết nứt và viền bắt sáng
    floor=Art(bg=N3 if deep else N4)
    for row in range(-1,24):
        for col in range(-1,12):
            x,y=col*30+(row%2)*15,row*8+1
            surf=N3 if deep else N4
            lip=N4 if deep else N5
            seam=N2 if deep else N3
            if rng.random()<.16:
                surf=seam
            floor.poly(surf,x-15,y,x,y-8,x+15,y,x,y+8,edge=seam)
            floor.line(lip,x-12,y,x-2,y-6)
            if rng.random()<.55:
                floor.line(lip,x,y-7,x+5,y-4)
            for _ in range(rng.randrange(1,4)):
                u=x+rng.randint(-8,7)
                v=y+rng.randint(-2,2)
                floor.line(rng.choice([lip,seam]),u,v,u+rng.randint(1,4),v)
            if rng.random()<.14:
                floor.line(seam,x+12,y+1,x+6,y+1,x+5,y-1,x+1,y-2,x-2,y-1)
    mask=Image.new('L',SIZE)
    ImageDraw.Draw(mask).polygon([*back,*reversed(edge)],fill=255)
    a.im.paste(floor.im,(0,0),mask)
    a.line(N2,*back)
    a.line(N5 if deep else N6,*edge)
    a.line(N3,*[(x,y+1) for x,y in edge])
    for (x,y),(u,v) in zip(edge,edge[1:]):
        a.line(N6 if deep else N7,x,y,round((x+u)*.5),round((y+v)*.5))


def boulder(a,x,y,r,lit=False):
    a.oval(x,y,r+1,max(1,r//3),N1)
    a.poly(N2,x-r,y-1,x-r+1,y-r//2,x-r//3,y-r,x+r//3,y-r,
           x+r,y-2,x+r-1,y,x,y+1,edge=N0)
    if r>2:
        a.poly(N4,x-r+1,y-2,x-r//3,y-r,x+r//3,y-r,x+r//2,y-3,x,y-2)
        a.line(Q3 if lit else N6,x-r+2,y-r//2,x-r//3,y-r,x+r//3,y-r)
        a.line(N3,x+r//2,y-3,x+r-2,y-1)


def facets(a,x,y,h,dx,r):
    """Tinh thể có chóp, ba mặt màu và phản quang cắt ngang."""
    u,v=x+dx,y-h
    k=x+round(dx*.63)
    l=(k-r,y-round(h*.58))
    t=(k+1,y-round(h*.72))
    right=(k+r,y-round(h*.61))
    a.poly(Q1,(x-r+1,y-1),l,(u,v),right,(x+r-1,y-2),(x,y+1))
    a.poly(Q2,l,(u,v),right,t,(x,y))
    a.poly(Q3,(x-r+1,y-2),l,t,(x,y))
    a.poly(Q4,l,(u,v),t)
    a.poly(Q3,t,(u,v),right)
    a.line(Q5,l,(u,v),t)
    a.line(Q4,t,(x,y-4))
    if r>3:
        a.line(Q4,right,(x+r-1,y-6))
        a.line(Q5,l,(l[0]+1,l[1]+max(1,h//5)))
        a.line(Q2,x-r+2,y-4,x+1,y-8,x+r-1,y-11)
        a.line(Q5,t[0],t[1],t[0],t[1]+2)
    if r>5:
        a.line(Q4,x+3,y-5,x+r-2,y-8)
        a.line(Q3,x-r+3,y-8,x-1,y-11)
        a.line(Q5,u,v,u+1,v+2)


def crystals(a,x,y,h,dir=1):
    r=max(2,h//5)
    a.oval(x,y,r*3+2,r,N2)
    a.oval(x,y,r*3,r-1,Q0)
    a.oval(x,y,r*2,max(1,r-2),Q1)
    facets(a,x-dir*r,y-1,h*3//4,-dir*(r+2),max(2,r-2))
    facets(a,x+dir*r,y-2,h*2//3,dir*(r+2),max(2,r-2))
    facets(a,x,y,h,dir*(r//2),r)
    if h>19:
        facets(a,x-r-1,y+1,h//3,-r//2-2,2)
        facets(a,x+r-1,y+2,h//2,r,3)
        boulder(a,x-r*2-1,y+2,r-2,True)
        boulder(a,x+r,y+3,r-2,True)
        sparkle(a,x-dir*r,y-h*3//4-1,3,Q5)
    for _ in range(7):
        u=x+rng.randint(-r*3,r*3)
        v=y-rng.randint(1,h+4)
        a.dot(u,v,rng.choice([Q2,Q3,Q4]))
    for j in range(3):
        u=x+rng.randint(-r*2,r*2)
        a.line(Q2,u,y+r-1+j,u+rng.randint(1,5),y+r-1+j)


def reflected(a,x,y,r,fire=False):
    # Đổi màu có chọn lọc theo từng bậc sáng, vẫn giữ nguyên các đường ron.
    to_rgb=lambda s: tuple(bytes.fromhex(s[1:]))+(255,)
    if fire is None:
        bands=[(N1,N2,N3,N4,N5),(N2,N3,N4,N5,N5),(N2,N3,N4,N5,N6)]
    elif fire:
        bands=[(N2,N3,N4,N5,N6),(N3,D,R,N5,N6),(D,R,M,C,T)]
    else:
        bands=[(N2,N3,N4,N5,N6),(N2,N3,Q0,N6,N7),(N2,Q0,Q1,Q2,Q3)]
    src=[to_rgb(c) for c in (N1,N2,N3,N4,N5)]
    ramps=[dict(zip(src,[to_rgb(t) for t in band])) for band in bands]
    px=a.im.load()
    for v in range(max(0,y-r//2),min(180,y+r//2+1)):
        drift=rng.randint(-2,2)
        for u in range(max(0,x-r),min(320,x+r+1)):
            f=((u-x+drift)**2+(v-y)**2*4)/(r*r)
            if f<1:
                shade=ramps[2 if f<.22 else 1 if f<.59 else 0]
                px[u,v]=shade.get(px[u,v],px[u,v])


def gate(a,x):
    # Hốc cổng xây bằng từng viên đá vòm và hai chân trụ
    y=33
    a.oval(x,y,31,30,N0)
    a.box(x-31,y,x+31,57,N0)
    a.oval(x,y,23,23,N2)
    a.oval(x,y+3,21,22,N0)
    for i in range(13):
        def polar(k,r):
            ang=math.pi*(1-k/13)
            return (round(x+r*math.cos(ang)),round(y-r*math.sin(ang)))
        ro=30+(1 if i%3==0 else 0)
        a.poly(N3,polar(i,ro),polar(i+1,ro),polar(i+1,20),polar(i,20),edge=N0)
        a.poly(N4,polar(i+.12,ro-1),polar(i+.94,ro-1),
               polar(i+.84,24),polar(i+.15,23))
        a.line(N6,polar(i+.12,ro-1),polar(i+.94,ro-1))
        a.line(N5,polar(i+.08,23),polar(i+.86,23))
        a.line(Q1,polar(i+.12,20),polar(i+.87,20))
    for sign in [-1,1]:
        u=x+sign*25
        for j in range(3):
            v=y+j*7
            a.box(u-5,v,u+5,v+6,N1)
            a.box(u-4,v,u+4,v+5,N3)
            a.box(u-3,v,u+2,v+4,N4)
            a.line(N5,u-4,v,u+4,v)
            a.line(Q1,u-sign*5,v,u-sign*5,v+6)
            a.line(Q2,u-sign*5,v+2,u-sign*5,v+4)
        for v in (31,51):
            a.box(u-7,v,u+7,v+5,N1)
            a.box(u-6,v+1,u+6,v+4,N4)
            a.line(N6,u-6,v+1,u+6,v+1)
            a.line(N3,u-5,v+4,u+6,v+4)
        a.line(N3,x+sign*16,23,x+sign*16,48)
        a.line(N2,x+sign*14,27,x+sign*14,48)
    gem(a,x,10,7,10,N0)
    gem(a,x,10,6,9,N5)
    gem(a,x,10,4,7,N2)
    gem(a,x,10,2,4,Q3)
    a.line(Q5,x,7,x-1,10)
    # Bậc thang trong bóng tối, ấn tinh thể treo ngay ngưỡng
    for i in range(4):
        t=43+i*3
        a.box(x-11-2*i,t,x+11+2*i,t+1,N2)
        a.line(Q0,x-3-2*i,t,x+3+2*i,t)
    gem(a,x,34,10,16,Q0)
    gem(a,x,34,9,14,Q2)
    gem(a,x,34,7,12,N1)
    gem(a,x,34,4,9,Q2)
    a.poly(Q3,x,25,x+4,34,x,39,x-4,34)
    a.poly(Q4,x,25,x,34,x-4,34)
    a.line(Q5,x,25,x-4,34,x,42)
    a.line(Q4,x,25,x+4,34)
    sparkle(a,x,34,4,W)
    for s in [-1,1]:
        gem(a,x+s*12,34,1,2,Q3)
        a.line(Q4,x+s*6,31,x+s*8,34,x+s*6,37)
    for i in range(5):
        y=53+i*5
        r=20+i*2
        a.box(x-r-2,y,x+r+2,y+5,N1)
        a.box(x-r,y,x+r,y+3,N3)
        a.box(x-r,y,x+r,y+1,N5)
        a.line(N6,x-r,y+2,x+r,y+2)
        a.line(N7,x-r+2,y+2,x-r+7,y+2)
        a.line(N7,x+r-8,y+2,x+r-2,y+2)
        for t in [-1,1]:
            u=x+t*(5+3*(i%2))
            a.line(N2,u,y+2,u,y+3)
            a.line(N4,u+1,y+1,u+2,y)
            a.box(x+t*(r+3)-2,y,x+t*(r+3)+2,y+4,N3)
            a.line(N5,x+t*(r+4),y,x+t*(r+4),y+2)
        a.line(Q2 if i<2 else Q0,x-5+i,y+1,x+4-i,y+1)
        if i<3:
            a.line(Q3,x-2+i,y+2,x+3-i,y+2)
    a.line(N2,x-32,78,x+32,78)


def firelight(a,x,y):
    # Vệt hắt màu hổ phách ngắt quãng quanh ngọn lửa và nền bên dưới.
    def rgba(c):
        return (*bytes.fromhex(c[1:]),255)
    dark=(N0,N1,N2,N3,N4,N5,N6,K,N7)
    lut=[{rgba(c):rgba(t) for c,t in zip(dark,band)} for band in
         [(N1,N2,D,D,R,N5,N6,D,N7),(D,D,R,R,R,M,C,R,C),(R,R,M,M,M,C,T,M,S)]]
    px=a.im.load()
    for dy in range(-19,17):
        for dx in range(-18,19):
            f=(dx*dx+dy*dy*.79+abs(dx*dy)*.24)
            f+=18*math.sin(dy*.87)+7*math.cos(dx*1.51)
            if f<310:
                ramp=lut[0 if f>216 else 1 if f>120 else 2]
                p=x+dx,y+dy-20
                px[p]=ramp.get(px[p],px[p])
    for dx,dy,r in [(-13,1,3),(-8,5,3),(8,4,4),(0,6,2),(12,-3,2)]:
        a.line(C,x+dx,y+dy,x+dx+r,y+dy)
        a.dot(x+dx,y+dy,T)


def brazier(a,x,y):
    firelight(a,x,y)
    a.oval(x,y,14,4,N2)
    a.oval(x,y-1,10,3,N0)
    a.poly(N2,x-8,y-1,x-5,y-6,x+5,y-6,x+8,y-1,x,y+1,edge=N0)
    a.line(R,x-7,y-2,x,y,x+7,y-2)
    a.box(x-4,y-9,x+4,y-3,N0)
    a.box(x-3,y-8,x+3,y-3,N3)
    a.line(C,x-3,y-6,x+3,y-6)
    a.line(M,x-3,y-5,x+3,y-5)
    a.poly(N2,x-10,y-13,x+10,y-13,x+8,y-8,x,y-6,x-8,y-8,edge=N0)
    a.line(C,x-8,y-10,x-6,y-9,x+6,y-9,x+8,y-10)
    gem(a,x,y-9,2,3,M)
    gem(a,x,y-9,1,2,G)
    a.line(M,x-9,y-11,x-7,y-8)
    a.line(M,x+9,y-11,x+7,y-8)
    a.oval(x,y-13,10,3,R,N0)
    a.oval(x,y-13,8,2,O)
    a.line(Y,x-5,y-11,x+5,y-11)
    # Ngọn lửa ba chóp
    a.poly(RED,x-6,y-13,x-8,y-19,x-7,y-23,x-4,y-20,x-4,y-27,
           x,y-34,x,y-29,x+5,y-24,x+6,y-20,x+8,y-23,x+8,y-17,x+5,y-13)
    a.poly(O,x-5,y-13,x-7,y-20,x-3,y-18,x-3,y-26,x-1,y-30,
           x,y-26,x+4,y-22,x+5,y-17,x+7,y-19,x+6,y-14,x+3,y-13)
    a.poly(G,x-5,y-13,x-5,y-17,x-2,y-15,x-2,y-23,x,y-26,x+1,y-22,
           x+4,y-19,x+3,y-16,x+5,y-17,x+4,y-13)
    a.poly(Y,x-3,y-12,x-3,y-17,x-1,y-16,x,y-22,x+3,y-16,x+2,y-13)
    a.poly(I,x-2,y-13,x,y-18,x+2,y-13)
    for j in range(10):
        u=x+rng.randrange(-10,11)
        v=y-rng.randrange(21,39)
        a.line(rng.choice([G,O,RED]),u,v,u,v+rng.randrange(0,3))


def stone_column(a,x,y):
    a.oval(x,y,15,4,N1)
    for j in range(6):
        v=y-10-j*10
        a.box(x-9,v,x+9,v+9,N0)
        a.box(x-8,v,x+8,v+8,N3)
        a.box(x-5,v,x+5,v+8,N4)
        a.line(N5,x-5,v+1,x+4,v+1)
        a.line(N5,x+5,v,x+5,v+8)
        a.line(N2,x-2,v+2,x-2,v+8)
        a.line(N3,x+1,v+2,x+1,v+8)
        a.line(Q0,x+8,v,x+8,v+8)
    for v,r in [(y-7,12),(y-3,14),(y-55,13)]:
        a.box(x-r,v,x+r,v+4,N1)
        a.box(x-r+1,v+1,x+r-1,v+3,N3)
        a.line(N6,x-r+1,v,x+r-1,v)
        a.line(N5,x-r+4,v+1,x+r-4,v+1)
        a.line(Q1,x+r-2,v+1,x+r,v+1)


def grotto(a):
    wall(a)
    for x,y,h,d in [(68,58,16,1),(142,54,13,-1),(277,65,22,1),(10,70,23,1)]:
        crystals(a,x,y,h,d)
    # Gờ cao phía trái
    ledge=[(-8,65),(29,64),(41,62),(61,61),(79,53),(86,55),(97,49),(116,51),(133,46)]
    floor_face(a,ledge,27)
    rock_floor(a,[(-8,44),(42,36),(75,43),(111,39),(125,39)],ledge,True)
    stone_column(a,34,56)
    thorn(a,[(12,-9,12),(38,9,9),(23,34,6),(34,48,4),(56,53,2),(66,58,0)],
          [(.33,1,9),(.55,-1,11),(.76,1,7)],shine=True)
    for x,y,h,d in [(6,63,31,-1),(53,54,22,1),(67,50,14,1),(123,45,11,-1)]:
        crystals(a,x,y,h,d)
    thorn(a,[(62,-8,14),(88,14,10),(97,34,8),(115,48,6),(135,47,4),
             (154,63,0)],[(.28,-1,11),(.38,1,10),(.6,-1,10),(.8,1,10),(.9,-1,8)],shine=True)
    thorn(a,[(147,-6,8),(142,14,6),(118,31,4),(116,41,1),(121,45,0)],
          [(.33,1,8),(.7,-1,7)])
    thorn(a,[(305,-9,12),(286,15,9),(261,37,6),(266,48,4),(245,55,1)],
          [(.25,-1,9),(.61,-1,8),(.7,1,9)])
    # Lối đi xuống bên phải và nhánh dẫn lên cổng
    edge=[(-2,112),(20,118),(49,114),(68,121),(79,133),(104,137),
          (129,155),(134,162),(153,168),(158,186),(247,186),(243,159),
          (251,150),(235,133),(255,122),(279,126),(292,116),(323,114)]
    back=[(-2,73),(53,68),(106,63),(136,59),(177,49),(235,48),(288,61),(322,58)]
    floor_face(a,edge)
    rock_floor(a,back,edge)
    for x,y,r,warm in [(69,71,27,False),(116,96,24,None),(166,106,34,None),
                       (26,111,28,False),(100,133,31,False),(226,143,27,False),
                       (280,112,31,False),(298,78,29,False),(212,77,25,False),
                       (169,63,30,True),(255,63,30,True),(53,109,34,True)]:
        reflected(a,x,y,r,warm)
    # Vết gãy lan theo mặt đá, mép sáng về phía đèn
    for x,y,d in [(11,95,1),(80,88,-1),(100,112,1),(142,137,1),(216,96,1),
                  (179,123,1),(259,106,-1),(224,168,-1),(154,156,1)]:
        a.line(N3,x,y,x+6*d,y-1,x+8*d,y-4,x+13*d,y-3,x+17*d,y-5)
        a.line(N2,x,y,x+5*d,y-1,x+7*d,y-4)
        a.line(N5,x+3*d,y,x+6*d,y,x+8*d,y-3)
        a.line(N3,x+6*d,y-1,x+10*d,y+1,x+10*d,y+2)
        a.line(N5,x+13*d,y-2,x+17*d,y-4)
    for x,y in [(91,79),(73,103),(110,121),(188,114),(237,99),(140,129),
                (191,144),(175,167),(248,116),(271,82),(280,104)]:
        a.line(N3,x-4,y+1,x+1,y+1)
        a.line(N6,x-2,y-1,x,y-1)
        a.line(N2,x-2,y,x+1,y)
        a.dot(x+4,y+3,N5)
    gate(a,212)
    # Dấu khắc phía chân cầu thang
    for i in range(3):
        r=6-i
        y=82+i*4
        a.line(N2,211-r,y-1,211,y+2,211+r,y-1)
        a.line([Q3,Q1,N6][i],211-r,y-2,211,y+1,211+r,y-2)
    thorn(a,[(168,-8,8),(188,6,6),(186,21,4),(174,27,2),(172,34,0)],
          [(.29,1,7),(.62,-1,9)])
    thorn(a,[(258,-5,9),(237,9,6),(232,20,4),(243,25,2),(241,35,0)],
          [(.32,-1,10),(.64,1,8),(.74,-1,7)],shine=True)
    for x,y,r in [(8,79,7),(12,83,3),(37,74,5),(45,74,3),(72,73,6),(79,76,3),
                  (136,62,5),(144,64,4),(161,63,6),(182,76,4),(262,67,6),
                  (269,68,4),(280,82,3),(305,75,8),(289,101,4),(315,112,7),
                  (276,115,5),(222,132,3),(242,150,6),(195,155,2),(153,151,5),
                  (132,145,6),(95,128,4),(69,117,6),(63,116,3),(30,114,4)]:
        boulder(a,x,y,r)
    for x,y,h,d in [(67,70,15,1),(148,61,14,-1),(279,67,15,1),(303,77,28,-1)]:
        crystals(a,x,y,h,d)
    for x,y in [(169,63),(255,63),(53,109)]:
        brazier(a,x,y)
    # Rễ chui ra khỏi vách và gai chĩa vào lối đi
    thorn(a,[(327,57,11),(305,72,6),(310,88,5),(292,96,3),(269,92,0)],
          [(.35,-1,10),(.6,1,7),(.8,-1,8)],shine=True)
    thorn(a,[(-8,50,9),(8,65,6),(22,74,5),(29,87,3),(43,89,0)],
          [(.3,-1,8),(.52,1,10),(.7,-1,7)],shine=True)
    thorn(a,[(107,186,14),(94,154,10),(73,143,7),(84,122,4),(88,115,1),(95,112,0)],
          [(.32,-1,12),(.51,1,10),(.75,-1,9)],shine=True)
    thorn(a,[(314,187,14),(273,163,12),(265,137,7),(239,127,5),(225,115,3),(229,108,0)],
          [(.4,-1,12),(.55,1,11),(.72,-1,10),(.86,1,6)],shine=True)
    for x,y,h,d in [(17,112,27,1),(30,116,12,1),(103,134,23,-1),
                    (233,146,19,1),(277,118,30,1),(293,115,16,1)]:
        crystals(a,x,y,h,d)
    for x,y,h,d in [(5,161,36,1),(37,167,26,-1),(126,185,23,1),
                    (294,168,33,1),(314,165,46,-1)]:
        crystals(a,x,y,h,d)
    thorn(a,[(-12,97,16),(12,122,11),(53,130,8),(53,140,4),(67,154,1)],
          [(.3,-1,10),(.48,1,12),(.7,-1,10),(.77,1,7)],shine=True)
    for i in range(85):
        x,y=rng.randint(1,319),rng.randint(1,178)
        if 85<x<219 and 64<y<126:
            continue
        a.dot(x,y,rng.choice([Q1,Q1,Q2,Q3,N7]))
    for x,y in [(39,33),(84,53),(128,28),(147,11),(221,48),(261,77),
                (310,101),(291,88),(120,140),(81,129),(60,106),(251,125)]:
        sparkle(a,x,y,2,Q4)
    # Bóng tiếp xúc và nhân vật
    a.oval(162,108,16,4,N2)
    a.oval(163,109,12,2,N0)
    a.oval(118,98,14,3,N2)
    a.oval(118,98,9,2,N1)
    hero,bug=traveler(),following_bug()
    print('Nhà Chinh Phục',hero.im.size,'· Bọ Đèn theo',bug.im.size)
    a.line(N6,138,106,141,106)
    a.line(N5,141,108,146,108)
    a.dot(144,104,N7)
    a.dot(135,103,N6)
    a.paste(hero,144,71)
    a.paste(bug,101,66)
    sparkle(a,101,71,2,Y)
    sparkle(a,114,64,2,I)


def minimap(a):
    frame(a,263,5,314,47,N6,N1,N8)
    # Cùng hình đường đi và nhánh lên cổng ở phía bắc
    route=[(266,23),(274,21),(282,23),(288,22),(295,19),(295,14),(302,14),
           (302,21),(311,22),(311,29),(301,28),(297,31),(301,36),(300,43),
           (289,43),(289,35),(282,32),(276,30),(266,31)]
    a.poly(N5,*route,edge=N7)
    a.line(N6,268,28,274,26,284,28,289,27,297,24,308,25)
    a.line(N6,292,29,296,35,295,42)
    a.line(N4,281,18,276,16,269,18)
    a.line(N4,280,36,286,38,286,42)
    gem(a,298,14,4,5,N0)
    gem(a,298,14,3,4,Q3)
    gem(a,298,14,1,2,W)
    for x,y in [(272,29),(293,21),(304,21)]:
        a.line(G,x,y,x+1,y)
    a.poly(N0,284,30,295,33,292,21,289,26)
    a.poly(Y,286,29,294,32,292,23,290,27)
    a.poly(G,286,29,294,32,290,27)
    a.line(W,290,27,292,24,293,28)
    sparkle(a,270,12,3,S)


def cave_hud(a):
    frame(a,5,5,94,25,N6,N2,N8)
    gem(a,15,15,5,8,Q1)
    gem(a,15,15,4,6,Q3)
    a.poly(Q4,11,15,15,9,15,18)
    a.line(Q5,11,15,15,9)
    a.line(Q5,15,12,15,17)
    write(a,23,13,'Hang Rễ Gai',W,True,shadow=N0)
    minimap(a)
    frame(a,5,146,123,174,N6,N2,N8)
    portrait(a,9,150,'bug',True)
    write(a,34,152,'Bọ Đèn',W,True)
    write(a,117,152,'Cấp 1',Y,align='right')
    health(a,34,163,117,'32/32')
    for x,k,s in [(219,'B','Túi'),(259,'M','Bản đồ')]:
        frame(a,x,155,x+width(s)+22,174,N6,N2,N8)
        bevel(a,x+4,159,x+14,170,S)
        a.line(T,x+5,170,x+13,170)
        write(a,x+7,161,k,K)
        write(a,x+18,161,s,I)


def explore():
    rng.seed(1612)
    a=Art(bg=N0)
    grotto(a)
    cave_hud(a)
    save(a,'kham-pha')


if __name__ == '__main__':
    battle()
    explore()

