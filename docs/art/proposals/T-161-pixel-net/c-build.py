#!/usr/bin/env python3
"""Dấu Chân Vạn Giới • T-161 C.  Rebuild with Python 3 + Pillow, from any cwd.

All paths, pixel clusters, lettering and sprite details are authored here in
native pixels. No source images, system fonts or external assets are read.
"""
from pathlib import Path
from math import cos, sin, pi, hypot
from random import Random
import unicodedata as ud

from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent
W, H, ZOOM = 480, 270, 3

# Shared swatches. The same warm lights are used by foliage, stone, brass and type.
(INK, PLUM, GRAPE, VIOLET, IRIS, LILAC, MAUVE, SILVER,
 BARK, WOOD, CLAY, HONEY, SAND, WHEAT, BUTTER, MILK,
 WINE, RUST, FLAME, PEACH, PINK, BLUSH, AMBER, SUN,
 FIR, PINE, TEAL, LEAF, MOSS, GRASS, LIME, BUD,
 JADE, GEM, MINT, ICE, MIST, SAGE, FOG, SKY) = (
    '#291f3d', '#432944', '#55316c', '#714194', '#9360c1', '#b68aed', '#edb6ec', '#a8cde0',
    '#603441', '#885047', '#ad6950', '#d69861', '#ebba78', '#ffdc98', '#fff0be', '#fffdf0',
    '#9f3750', '#d0493c', '#f67436', '#ffab6c', '#ff7179', '#ffb6a1', '#ffb525', '#ffe454',
    '#153e40', '#205942', '#2b7950', '#50963d', '#80b533', '#acd941', '#d7ed5b', '#f6f89f',
    '#118579', '#2cc498', '#80e9bc', '#c7ffe1', '#83c38c', '#b3db91', '#e1f3bb', '#ffefca')

rng = Random(161)


def canvas(w=W, h=H, color=None):
    global im, d
    im = Image.new('RGBA', (w, h), color or (0, 0, 0, 0))
    d = ImageDraw.Draw(im)


def px(x, y, c):
    d.point((round(x), round(y)), c)


def box(x0, y0, x1, y1, c):
    d.rectangle((round(x0), round(y0), round(x1), round(y1)), c)


def oval(x0, y0, x1, y1, c):
    d.ellipse((round(x0), round(y0), round(x1), round(y1)), c)


def poly(c, *points):
    d.polygon([(round(x), round(y)) for x, y in points], c)


def line(c, *points, w=1):
    d.line([(round(x), round(y)) for x, y in points], fill=c, width=w)


def shift(x, y, points, f=1):
    return [(x + a*f, y + b) for a, b in points]


def diamond(x, y, a, b, c):
    poly(c, (x, y-b), (x+a, y), (x, y+b), (x-a, y))


def spark(x, y, c=MILK, r=3):
    line(c, (x-r+1, y), (x+r-1, y))
    line(c, (x, y-r), (x, y+r))
    if r >= 3:
        diamond(x, y, r//2+1, r//2+1, c)


def bez(a, b, c, e, n=40):
    # Integer rasterization of a hand-positioned cubic.
    pts = []
    for i in range(n+1):
        t = i/n
        s = 1-t
        p = tuple(round(s**3*u + 3*s*s*t*v + 3*s*t*t*w + t**3*z)
                  for u, v, w, z in zip(a, b, c, e))
        if not pts or pts[-1] != p:
            pts.append(p)
    return pts


def stamp(sprite, x, y):
    im.paste(sprite, (round(x), round(y)), sprite)


def rgba(c):
    return tuple(bytes.fromhex(c[1:])) + (255,)


def sprite(fn, outline, size):
    """The final 1px contour only surrounds the opaque silhouette, including gaps."""
    global im, d
    canvas(*size)
    fn()
    mask = im.getchannel('A')
    left, top, right, bottom = mask.getbbox()
    assert left and top and right < im.width and bottom < im.height
    out = im.copy()
    # A cool edge on the carapace, chestnut against sunlit brass and plum
    # at the feather tips. Only the empty pixel just outside the fill changes.
    rims = {JADE: FIR, GEM: FIR, MINT: FIR, ICE: FIR, MIST: FIR, FIR: FIR,
            AMBER: BARK, SUN: BARK, FLAME: BARK, WHEAT: BARK, BUTTER: BARK,
            PEACH: BARK, PINK: WINE, BLUSH: WINE}
    colors = {rgba(c): rgba(edge) for c, edge in rims.items()}
    src, dst = im.load(), out.load()
    default = rgba(outline)
    for y in range(top, bottom):
        for x in range(left, right):
            if not src[x, y][3]:
                continue
            border = colors.get(src[x, y], default)
            for u, v in ((x-1, y), (x+1, y), (x, y-1), (x, y+1)):
                if not src[u, v][3]:
                    dst[u, v] = border
    return out.crop(out.getbbox())


def finish(name):
    assert im.getchannel('A').getextrema() == (255, 255)
    rgb = im.convert('RGB')
    colors = sorted(set(rgb.getdata()))
    assert len(colors) <= 40
    # Exact indexing. No median-cut quantization, antialiasing or dithering.
    indices = {v: k for k, v in enumerate(colors)}
    indexed = Image.new('P', rgb.size)
    indexed.putpalette([v for c in colors for v in c])
    indexed.putdata([indices[c] for c in rgb.getdata()])
    for zoom in (1, ZOOM):
        filename = f'c-{name}-1x.png' if zoom == 1 else f'C-{name}.png'
        out = indexed.resize((W*zoom, H*zoom), Image.Resampling.NEAREST)
        path = OUT / filename
        out.save(path, optimize=True)
        assert path.stat().st_size < 1500000
        with Image.open(path) as check:
            assert check.convert('RGB').tobytes() == rgb.resize(out.size, Image.Resampling.NEAREST).tobytes()
        print(filename, out.size, len(colors), 'colors,', path.stat().st_size, 'bytes')


# ------------------------------------------------------------------------
# Cú La Bàn, rear 3/4. Each row of flight feathers has its own bend and band.
def plume(base, end, width, colors, stripe=False, tip=False):
    dx, dy = end[0]-base[0], end[1]-base[1]
    length = hypot(dx, dy)
    nx, ny = -dy/length*width, dx/length*width

    def p(t, a):
        return (base[0]+dx*t+nx*a, base[1]+dy*t+ny*a)

    dark, low, mid, high = colors
    poly(dark, p(0, -.35), p(.22, -.93), p(.54, -1), p(.80, -.62),
         end, p(.7, .81), p(.41, 1), p(.12, .76))
    poly(low, p(.02, -.24), p(.26, -.78), p(.54, -.82), p(.8, -.48),
         p(.93, 0), p(.60, .73), p(.29, .75), p(.09, .5))
    poly(mid, p(.07, -.20), p(.32, -.7), p(.65, -.63), p(.92, -.04),
         p(.57, .17), p(.27, .05))
    line(high, p(.35, -.63), p(.54, -.7), p(.68, -.55))
    if stripe:
        poly(FLAME, p(.43, -.84), p(.56, -.84), p(.68, -.12),
             p(.57, .73), p(.44, .82), p(.54, -.04))
        line(AMBER, p(.52, -.77), p(.60, -.16), p(.55, .20))
    if tip:
        poly(AMBER, p(.68, -.53), p(.78, -.58), p(.96, 0),
             p(.78, .34), p(.73, .34), p(.8, -.03))
        line(SUN, p(.77, -.52), p(.89, -.16))


def battle_wing(side):
    # Coordinates are from shoulder outward, then mirrored for the near wing.
    left = side < 0
    x = 93 if left else 119
    y = 65 if left else 63

    def p(a, b):
        return x+side*a, y+b-(a//7 if left else a//22)

    poly(GRAPE, p(-6, 1), p(13, 4), p(34, -5), p(55, -13),
         p(68, -12), p(82, -4), p(65, 15), p(34, 25), p(5, 26))
    # Primaries, secondaries and two overlapping rows of coverts.
    for i, (a, b, u, v) in enumerate([
        (4, 8, 12, 35), (9, 9, 24, 34), (16, 10, 35, 33),
        (20, 8, 47, 31), (27, 6, 60, 28), (35, 5, 73, 23),
        (38, 2, 82, 16), (41, -1, 89, 7), (43, -5, 92, -4),
        (43, -7, 88, -15)
    ]):
        plume(p(a, b), p(u, v), 7 if i >= 3 else 6, (INK, GRAPE, VIOLET, IRIS),
              stripe=True, tip=i > 4)
    for a, b, t, e in [(2, 1, 10, 24), (8, 0, 21, 23), (14, -2, 32, 20),
                        (20, -5, 44, 16), (30, -8, 56, 12), (40, -10, 68, 6),
                        (47, -12, 78, -4)]:
        plume(p(a, b), p(t, e), 6, (GRAPE, VIOLET, IRIS, LILAC))
    for a, b, u, v in [(-2, -1, 9, 15), (6, -2, 19, 14), (13, -5, 29, 11),
                        (22, -7, 40, 7), (31, -10, 50, 2), (40, -12, 61, -4),
                        (47, -13, 68, -10)]:
        plume(p(a, b), p(u, v), 5, (GRAPE, IRIS, LILAC, MAUVE))
    poly(VIOLET, p(0, -2), p(18, -1), p(39, -11), p(52, -15), p(70, -14),
         p(56, -12), p(44, -8), p(41, -5), p(35, -5), p(32, -1), p(28, -1),
         p(24, 3), p(19, 3), p(15, 6), p(9, 6))
    line(LILAC, p(3, 0), p(16, 1), p(25, -2), p(43, -10), p(53, -13), p(66, -14))
    line(MILK, p(24, -3), p(43, -12), p(53, -15), p(63, -15))


def compass(x, y, r):
    oval(x-r, y-r, x+r, y+r, BARK)
    oval(x-r+1, y-r+1, x+r-1, y+r-1, AMBER)
    oval(x-r+2, y-r+2, x+r-2, y+r-2, GRAPE)
    line(BUTTER, (x-r+2, y-2), (x-2, y-r+2))
    for a, b in [(-r, 0), (r, 0), (0, r), (0, -r)]:
        diamond(x+a, y+b, 1, 1, SUN)
    poly(BARK, (x-r+2, y+r+3), (x-2, y-2), (x+r-2, y-r-3), (x+2, y+2))
    poly(FLAME, (x-r+3, y+r+1), (x-2, y-1), (x+2, y+1))
    poly(SUN, (x-2, y-1), (x+r-3, y-r-1), (x+2, y+1))
    line(MILK, (x-2, y-1), (x+r-3, y-r-1))
    line(AMBER, (x+1, y+1), (x+r-3, y-r-1))
    diamond(x, y, 2, 2, RUST)
    diamond(x, y, 1, 1, SUN)
    px(x, y-1, MILK)


def owl_back():
    for a, b in ((122, 92), (111, 101), (98, 107), (84, 108), (71, 104), (63, 98)):
        plume((105, 74), (a, b), 8, (INK, GRAPE, VIOLET, IRIS), tip=True)
    # Far wing, gripping talons, back.
    battle_wing(1)
    for x, y in ((124, 93), (116, 96)):
        oval(x-4, y-7, x+3, y, BARK)
        for j in (0, 4):
            poly(AMBER, (x-3+j, y-4), (x+j, y-5), (x+2+j, y-3),
                 (x+1+j, y+2), (x+j, y), (x-3+j, y-1))
            line(SUN, (x-2+j, y-4), (x+j, y-4), (x+1+j, y-2))
    oval(77, 47, 137, 94, GRAPE)
    oval(79, 55, 134, 91, VIOLET)
    for i in range(5):
        x = 84+i*10
        plume((x+5, 69), (x, 96-abs(i-2)*3), 7, (GRAPE, VIOLET, IRIS, LILAC))
    for i in range(5):
        x = 87+i*10
        plume((x+3, 58), (x, 83-abs(i-2)*2), 6, (GRAPE, IRIS, LILAC, MAUVE))
    battle_wing(-1)
    # Raised collar. The needle floats past the visible edge of the breast.
    for i in range(9):
        a = (i-4)/4
        x, y = 108+round(a*26), 52-round(5*a*a)
        plume((x, y-5), (x+round(a*12)-3, y+21-round(6*a*a)),
              6, (GRAPE, HONEY, WHEAT, BUTTER))
    for i in range(8):
        a = (i-3.5)/3.5
        x, y = 108+round(a*26), 52-round(6*a*a)
        plume((x, y-5), (x+round(a*10), y+14-round(5*a*a)),
              6, (BARK, SAND, BUTTER, MILK))
    compass(142, 71, 10)
    # Far ear with a fold of warm down, swooping nape and side of face.
    poly(GRAPE, (109, 21), (127, 10), (146, 4), (142, 22), (134, 32))
    poly(IRIS, (117, 19), (130, 11), (145, 5), (139, 19), (131, 26))
    poly(FLAME, (123, 18), (143, 7), (136, 22), (131, 25))
    line(SUN, (125, 17), (142, 7), (139, 13))
    poly(GRAPE, (89, 41), (65, 36), (71, 44), (90, 51))
    poly(IRIS, (84, 40), (67, 37), (75, 43), (84, 45))
    oval(78, 12, 144, 58, GRAPE)
    oval(79, 13, 143, 56, VIOLET)
    oval(82, 13, 142, 53, IRIS)
    poly(VIOLET, (80, 27), (105, 30), (115, 32), (110, 43),
         (106, 40), (98, 46), (90, 41), (84, 42), (80, 38))
    poly(IRIS, (88, 29), (109, 27), (115, 39), (111, 45),
         (105, 41), (101, 43), (94, 40), (88, 42))
    poly(LILAC, (88, 25), (98, 16), (106, 13), (119, 13), (131, 17), (140, 24),
         (142, 29), (134, 27), (120, 27), (115, 33), (111, 30),
         (107, 33), (102, 29), (96, 30))
    line(MAUVE, (98, 16), (106, 13), (119, 13), (129, 16), (135, 20), w=2)
    line(MILK, (105, 13), (119, 13), (126, 15))
    poly(MAUVE, (115, 16), (122, 16), (127, 19), (121, 18))
    line(MILK, (122, 18), (125, 19))
    poly(GRAPE, (132, 53), (120, 47), (123, 42), (121, 40),
         (124, 35), (123, 30), (128, 25), (141, 26), (144, 38), (141, 46))
    poly(WHEAT, (132, 52), (122, 47), (125, 42), (123, 39), (126, 35),
         (125, 28), (132, 23), (140, 26), (143, 32), (143, 41), (140, 46))
    poly(BUTTER, (129, 48), (127, 44), (128, 40), (126, 38), (128, 30),
         (140, 27), (143, 34), (142, 42), (137, 48), (133, 50))
    poly(MILK, (134, 47), (134, 41), (128, 36), (130, 30), (140, 28),
         (142, 37), (140, 43))
    # Amber iris, raised brow, reflected sun and hooked beak.
    oval(132, 27, 141, 40, PLUM)
    oval(134, 29, 141, 39, FLAME)
    oval(135, 29, 141, 36, BARK)
    oval(137, 29, 141, 36, INK)
    line(SUN, (135, 36), (136, 38), (139, 38))
    box(136, 30, 138, 32, MILK)
    px(140, 35, MILK)
    poly(INK, (128, 27), (132, 27), (142, 25), (143, 28), (132, 30))
    poly(IRIS, (116, 24), (130, 20), (141, 25), (135, 25),
         (128, 27), (122, 32), (122, 28), (115, 32))
    line(LILAC, (121, 26), (126, 23), (132, 22), (139, 24))
    poly(BARK, (143, 35), (150, 36), (154, 40), (154, 45), (151, 43), (142, 42))
    poly(FLAME, (144, 36), (150, 37), (153, 40), (153, 43), (151, 42), (143, 41))
    poly(AMBER, (144, 36), (150, 37), (153, 40), (144, 39))
    line(SUN, (144, 36), (149, 37), (151, 38))
    # Near ear and the shorter featherlets below it.
    poly(GRAPE, (81, 33), (74, 23), (68, 1), (78, 6), (101, 21), (102, 30))
    poly(VIOLET, (82, 31), (75, 22), (69, 2), (79, 9), (94, 28))
    poly(IRIS, (87, 30), (76, 14), (70, 3), (88, 14), (99, 24), (97, 30))
    poly(LILAC, (73, 6), (88, 15), (99, 23), (92, 22))
    line(BUTTER, (69, 2), (83, 10), (94, 17), (100, 23))
    line(FLAME, (72, 10), (78, 23), (83, 28))
    for base, end in [((98, 22), (110, 35)), ((94, 22), (98, 38)),
                      ((89, 23), (85, 38)), ((85, 23), (74, 33))]:
        plume(base, end, 5, (GRAPE, VIOLET, IRIS, LILAC))
    line(LILAC, (92, 45), (96, 47), (99, 46))
    line(LILAC, (103, 48), (106, 49), (109, 48))
    line(MAUVE, (116, 41), (117, 40))


# Bọ Đèn. The orange ball is a lamp on a recurved tail, separate from the head.
def firefly():
    # Three pairs of jointed legs and gold tarsi, back row first.
    for i, (x, y, u, v, a, b) in enumerate([
        (30, 43, 17, 50, 11, 56), (43, 44, 36, 50, 38, 56), (58, 44, 66, 50, 65, 55),
        (39, 45, 27, 54, 23, 59), (49, 45, 48, 55, 53, 59), (65, 43, 75, 50, 79, 56)
    ]):
        line(INK, (x, y), (u, v), (a, b), w=3)
        line(GRAPE if i < 3 else PLUM, (x, y), (u, v), (a, b))
        oval(u-1, v-1, u+1, v+1, INK)
        px(u, v-1, WOOD)
        s = -1 if i in (0, 2, 3) else 1
        poly(AMBER, (a, b-2), (a+2*s, b), (a+2*s, b+3), (a-s, b+1), (a-s, b-1))
        line(SUN, (a, b-1), (a+s, b+1))
        px(a, b-1, MILK)
    # Rear wing, shell, abdominal rings and tail.
    poly(MIST, (39, 34), (25, 17), (11, 13), (2, 14), (6, 24), (19, 35))
    line(ICE, (3, 15), (11, 14), (21, 18), (27, 22))
    line(MINT, (5, 18), (14, 24))
    oval(28, 22, 72, 51, FIR)
    oval(30, 23, 71, 49, JADE)
    oval(35, 23, 68, 44, GEM)
    poly(JADE, (56, 30), (64, 24), (68, 20), (69, 12), (81, 13),
         (81, 23), (77, 32), (69, 38))
    poly(GEM, (60, 29), (71, 20), (71, 14), (78, 17), (77, 24), (72, 28))
    line(FIR, (66, 21), (71, 24), (78, 25), w=2)
    line(SUN, (68, 20), (73, 22), (78, 23))
    for a in (42, 47, 52):
        line(FIR, (a, 49), (a+4, 45), (a+6, 38))
        line(MINT, (a+1, 49), (a+5, 45), (a+7, 38))
    # Lamp nest and hot glass.
    oval(65, 1, 86, 21, BARK)
    oval(66, 2, 85, 20, FLAME)
    oval(67, 2, 84, 18, AMBER)
    oval(68, 3, 82, 17, SUN)
    oval(69, 4, 80, 15, BUTTER)
    oval(70, 5, 77, 11, MILK)
    line(MILK, (81, 5), (83, 7), (84, 10))
    poly(FIR, (63, 10), (68, 17), (76, 20), (84, 16), (88, 11), (85, 20),
         (80, 23), (72, 23), (65, 19))
    poly(GEM, (65, 14), (70, 19), (74, 21), (69, 20))
    poly(MINT, (77, 21), (84, 18), (86, 15), (83, 20))
    # Two near wings. Light cells alternate with mint veins.
    poly(FIR, (54, 35), (70, 32), (83, 38), (89, 44), (78, 47), (63, 44))
    poly(MINT, (56, 36), (69, 33), (80, 38), (87, 44), (78, 46), (64, 43))
    poly(ICE, (66, 36), (78, 38), (86, 43), (78, 43))
    line(JADE, (64, 40), (78, 42), (81, 44))
    line(MILK, (77, 45), (82, 45), (85, 44))
    poly(FIR, (51, 40), (55, 31), (62, 25), (75, 23), (91, 20), (88, 29),
         (84, 34), (75, 39), (64, 41))
    poly(GEM, (54, 38), (56, 32), (63, 26), (79, 24), (90, 21), (86, 29),
         (81, 35), (70, 39), (61, 40))
    poly(MINT, (57, 36), (59, 31), (65, 27), (79, 25), (89, 22), (85, 29),
         (79, 34), (70, 37))
    poly(ICE, (61, 32), (65, 28), (75, 26), (87, 24), (80, 30), (70, 32))
    line(MILK, (60, 30), (64, 27), (78, 25), (88, 22))
    line(JADE, (55, 38), (64, 34), (78, 31), (86, 25))
    line(GEM, (74, 31), (73, 26))
    line(JADE, (68, 34), (72, 37))
    line(MILK, (84, 30), (81, 33), (77, 35))
    oval(51, 35, 61, 45, FIR)
    oval(52, 36, 60, 43, JADE)
    oval(52, 36, 58, 41, GEM)
    oval(53, 36, 56, 38, ICE)
    # Leaf-shaped ears.
    for x, y, s in ((20, 27, -1), (34, 24, 1)):
        def shape(c, *p):
            poly(c, *shift(x, y, p, s))
        shape(FIR, (-3, 1), (-2, -11), (4, -17), (16, -22), (15, -11),
              (11, -4), (4, 1))
        shape(GEM, (-2, 0), (-1, -10), (4, -16), (15, -21),
              (13, -10), (8, -4), (4, -1))
        shape(MINT, (1, -5), (1, -11), (6, -16), (14, -20), (8, -14))
        shape(SUN, (2, -4), (4, -10), (13, -18), (8, -8))
        line(AMBER, *shift(x, y, [(3, -4), (7, -8), (11, -15)], s))
        line(ICE, *shift(x, y, [(0, -11), (5, -16), (14, -20)], s))
    # Rounded teal hood, cream heart-shaped face.
    oval(9, 15, 50, 51, FIR)
    oval(10, 16, 49, 50, JADE)
    oval(11, 16, 46, 47, GEM)
    oval(14, 17, 43, 32, MINT)
    oval(17, 21, 45, 40, GEM)
    poly(SUN, (20, 18), (26, 16), (33, 16), (26, 28))
    poly(AMBER, (26, 24), (28, 17), (32, 17), (26, 28))
    line(ICE, (16, 21), (22, 18), (29, 17))
    box(18, 21, 20, 22, MILK)
    line(MINT, (43, 23), (46, 27), (47, 32))
    for a, b, u, v in ((10, 28, 28, 47), (25, 27, 46, 48), (14, 33, 43, 50)):
        oval(a, b, u, v, FIR)
    oval(11, 29, 27, 46, BUTTER)
    oval(26, 28, 45, 47, BUTTER)
    oval(14, 34, 43, 49, WHEAT)
    oval(13, 33, 42, 47, BUTTER)
    oval(13, 30, 25, 42, MILK)
    oval(27, 29, 43, 44, MILK)
    for x in (19, 35):
        oval(x-3, 33, x+3, 41, PLUM)
        oval(x-2, 35, x+2, 41, FLAME)
        oval(x-1, 34, x+2, 39, WINE)
        oval(x-1, 34, x+1, 38, INK)
        line(SUN, (x-2, 39), (x-1, 40), (x+1, 40))
        line(INK, (x-3, 35), (x-1, 33), (x+2, 33), (x+3, 34), w=2)
        box(x-2, 34, x-1, 36, MILK)
        px(x+2, 38, MILK)
    line(PLUM, (24, 43), (25, 44), (27, 43), (28, 44), (30, 43))
    line(PINK, (14, 42), (17, 42))
    line(PINK, (38, 42), (41, 42))
    px(40, 41, BLUSH)


# Smaller, independently drawn walking companion. Three-quarter front.
def owl_walk():
    for x in (12, 24):
        oval(x-3, 33, x+3, 37, BARK)
        for i in (-2, 1):
            box(x+i, 35, x+i+1, 38 if x == 12 else 37, AMBER)
            px(x+i, 35, SUN)
    poly(GRAPE, (4, 26), (14, 26), (8, 36), (2, 35))
    oval(6, 15, 32, 35, GRAPE)
    oval(8, 17, 31, 34, VIOLET)
    oval(11, 19, 31, 32, IRIS)
    for x, f in [(29, 1), (11, -1)]:
        for i in range(3):
            plume((x, 20), (x+f*(9-i*3), 29+i*2), 3.6,
                  (GRAPE, VIOLET, IRIS, LILAC), stripe=True)
    for i in range(5):
        plume((11+4*i, 17), (9+6*i, 24+(2-abs(i-2))), 3,
              (GRAPE, SAND, BUTTER, MILK))
    compass(23, 29, 6)
    # Short cheek tufts, pointed ears and forehead crescent.
    poly(VIOLET, (8, 13), (5, 1), (16, 7), (25, 7), (35, 2), (32, 15))
    poly(LILAC, (6, 2), (18, 8), (12, 11))
    poly(AMBER, (7, 4), (13, 9), (9, 10))
    poly(PEACH, (28, 8), (34, 3), (31, 11))
    oval(7, 5, 34, 22, GRAPE)
    oval(8, 5, 33, 21, IRIS)
    oval(11, 5, 32, 18, LILAC)
    line(MAUVE, (12, 7), (18, 5), (25, 5), (31, 8))
    poly(IRIS, (11, 11), (7, 9), (4, 15), (9, 14), (6, 18), (13, 16))
    poly(LILAC, (9, 10), (12, 10), (8, 14))
    for x in (18, 29):
        oval(x-5, 10, x+5, 21, BUTTER)
        oval(x-4, 11, x+4, 18, MILK)
        oval(x-2, 12, x+3, 18, PLUM)
        oval(x-1, 13, x+3, 18, FLAME)
        oval(x, 12, x+3, 16, INK)
        line(AMBER, (x, 17), (x+2, 17))
        box(x, 13, x+1, 14, MILK)
    poly(IRIS, (19, 9), (28, 9), (24, 14))
    line(GRAPE, (15, 12), (17, 11), (21, 12))
    line(GRAPE, (27, 12), (30, 11), (32, 12))
    diamond(24, 18, 3, 3, BARK)
    poly(AMBER, (22, 18), (24, 16), (26, 18), (24, 20))
    line(SUN, (23, 17), (25, 17))
    line(BLUSH, (13, 18), (15, 18))
    line(BLUSH, (32, 18), (33, 18))


# Nhà Chinh Phục, stepping down the trail to screen right.
def walker():
    # Pack and rolled rain cloth.
    oval(5, 23, 19, 42, BARK)
    box(6, 26, 15, 38, WOOD)
    line(HONEY, (7, 29), (7, 37), (11, 39))
    box(4, 24, 13, 30, BARK)
    box(5, 24, 12, 28, CLAY)
    box(5, 24, 11, 26, SAND)
    box(7, 24, 8, 29, WOOD)
    # Boots and long stride. Visible rear sole.
    poly(PLUM, (13, 38), (30, 38), (32, 46), (29, 50),
         (23, 48), (21, 45), (17, 49), (10, 45))
    poly(GRAPE, (17, 41), (23, 41), (21, 45), (15, 46))
    poly(WOOD, (24, 41), (29, 41), (30, 45), (27, 46))
    poly(BARK, (11, 43), (18, 47), (15, 50), (17, 52), (16, 53), (8, 53), (5, 49))
    poly(WOOD, (10, 45), (15, 47), (12, 51), (7, 49))
    line(CLAY, (10, 45), (14, 47))
    line(INK, (6, 50), (9, 53), (16, 53))
    box(12, 50, 14, 51, CLAY)
    poly(BARK, (24, 46), (32, 45), (32, 49), (37, 51), (37, 54), (26, 54))
    line(INK, (26, 54), (37, 54))
    line(HONEY, (25, 47), (31, 46))
    poly(WOOD, (27, 48), (31, 47), (31, 50), (36, 51), (36, 52), (29, 52))
    line(CLAY, (31, 50), (34, 50), (36, 51))
    # Poncho and a lifted hem.
    poly(WINE, (17, 23), (30, 23), (36, 32), (37, 40), (32, 39),
         (32, 42), (25, 41), (22, 43), (17, 41), (11, 44), (11, 41), (4, 42))
    poly(RUST, (16, 24), (31, 25), (35, 32), (32, 38), (30, 40), (23, 40),
         (19, 38), (9, 41), (12, 35))
    poly(FLAME, (13, 27), (28, 27), (33, 35), (25, 39), (18, 34), (9, 38))
    line(PEACH, (17, 37), (24, 39), (30, 37))
    poly(BARK, (32, 30), (37, 32), (39, 38), (36, 40), (33, 38))
    box(35, 35, 38, 38, WOOD)
    box(36, 35, 38, 36, HONEY)
    poly(RUST, (29, 24), (34, 26), (38, 33), (34, 35), (31, 31))
    line(PEACH, (32, 26), (36, 30), (37, 32))
    # Leather cross strap, bound satchel and near hand.
    line(BARK, (32, 27), (19, 38), (12, 40), w=4)
    line(HONEY, (32, 26), (20, 36), (15, 38))
    box(15, 37, 23, 44, BARK)
    box(16, 38, 22, 43, CLAY)
    box(16, 38, 22, 40, HONEY)
    line(BARK, (16, 39), (19, 41), (22, 40))
    box(19, 40, 20, 41, SUN)
    poly(WINE, (13, 25), (20, 29), (15, 38), (7, 35))
    poly(RUST, (13, 26), (18, 28), (14, 36), (8, 34))
    poly(FLAME, (14, 26), (16, 28), (12, 34), (9, 33))
    line(PEACH, (10, 32), (14, 27))
    line(WHEAT, (9, 34), (14, 36))
    oval(8, 36, 15, 42, PLUM)
    oval(9, 37, 14, 41, WOOD)
    line(HONEY, (10, 37), (12, 37), (14, 38))
    box(13, 38, 14, 39, CLAY)
    # Brass compass and high cowl.
    oval(23, 28, 31, 36, BARK)
    oval(24, 29, 30, 35, AMBER)
    oval(25, 30, 29, 34, WOOD)
    line(BUTTER, (25, 34), (29, 30))
    px(27, 32, SUN)
    line(SUN, (25, 30), (27, 29), (29, 30))
    poly(WINE, (14, 21), (32, 22), (34, 26), (28, 31), (17, 28), (12, 24))
    poly(RUST, (14, 23), (31, 23), (32, 26), (28, 29), (20, 27))
    line(FLAME, (16, 24), (22, 26), (29, 27), (32, 25), w=2)
    line(PEACH, (19, 24), (24, 26), (28, 26))
    # Face, near ear, windswept locks.
    oval(11, 10, 34, 25, PLUM)
    poly(CLAY, (18, 14), (33, 13), (34, 21), (30, 25), (24, 25), (18, 21))
    poly(PEACH, (22, 16), (33, 15), (34, 21), (30, 25), (25, 25), (21, 21))
    poly(WHEAT, (25, 17), (33, 16), (34, 21), (30, 24), (26, 24), (24, 21))
    for x in (24, 31):
        box(x, 18, x+2, 21, MILK)
        box(x+1, 18, x+2, 21, INK)
        px(x+1, 21, WOOD)
        px(x+1, 18, MILK)
        line(PLUM, (x, 17), (x+2, 17))
    line(WOOD, (28, 23), (30, 23))
    line(PEACH, (23, 22), (25, 22))
    poly(PLUM, (10, 14), (33, 13), (31, 16), (28, 16), (27, 19),
         (26, 16), (23, 17), (21, 21), (18, 19), (19, 24),
         (15, 22), (12, 24), (12, 21), (9, 22))
    line(BARK, (14, 17), (13, 20), (16, 19), (17, 21))
    oval(16, 18, 20, 22, CLAY)
    oval(17, 19, 19, 21, PEACH)
    px(19, 21, BUTTER)
    # Mustard travel hat, deep russet ribbon and enamel pin.
    oval(1, 9, 41, 16, BARK)
    oval(2, 8, 40, 14, HONEY)
    poly(AMBER, (2, 12), (9, 8), (12, 8), (14, 3), (18, 1), (28, 1),
         (32, 4), (33, 9), (38, 11), (32, 13), (12, 14))
    poly(HONEY, (24, 10), (29, 3), (31, 4), (33, 10), (29, 12))
    poly(SUN, (4, 12), (10, 9), (14, 10), (19, 12))
    poly(SUN, (13, 8), (15, 3), (19, 2), (28, 2), (23, 4), (21, 8))
    line(BUTTER, (15, 4), (18, 2), (24, 2))
    poly(BARK, (11, 7), (21, 9), (32, 7), (33, 10), (22, 12), (10, 10))
    line(WOOD, (13, 8), (21, 10), (31, 8))
    line(BUTTER, (3, 13), (12, 14), (27, 14))
    line(SUN, (29, 13), (36, 12))
    diamond(14, 9, 3, 3, WOOD)
    diamond(14, 9, 2, 2, AMBER)
    diamond(14, 9, 1, 1, GEM)
    px(13, 8, MILK)


def cast():
    global owl, bug, partner, man
    owl = sprite(owl_back, INK, (224, 114))
    bug = sprite(firefly, INK, (95, 68))
    partner = sprite(owl_walk, INK, (42, 42))
    man = sprite(walker, INK, (44, 57))
    print('Cú La Bàn, Bọ Đèn, Nhà Chinh Phục, bạn đồng hành')
    print(owl.size, bug.size, man.size, partner.size)
    assert [a.height for a in (owl, bug, man, partner)] == [110, 64, 56, 40]


# ------------------------------------------------------------------------
# Forest vocabulary. Clusters are layered from dark shapes to sunlit tips.
# Leaves inherit a local light ramp, so a single tree has a shadow side.
DEEP = (FIR, PINE, TEAL, LEAF, MOSS)
SHADE = (FIR, PINE, TEAL, MOSS, GRASS)
GREEN = (PINE, TEAL, LEAF, MOSS, GRASS)
LIGHT = (TEAL, LEAF, MOSS, GRASS, LIME)
GLOW = (LEAF, MOSS, GRASS, LIME, BUD)
CORAL = (BARK, WINE, RUST, PINK, BLUSH)
BLOOM = (WINE, RUST, PINK, BLUSH, WHEAT)
GOLD = (WOOD, CLAY, FLAME, AMBER, SUN)
FAR = (MIST, SAGE, SAGE, FOG, FOG)
MID = (TEAL, LEAF, MIST, SAGE, LIME)


def leaf(x, y, a, b, width, dark, light=None):
    dist = hypot(a, b) or 1
    u, v = -b*width/dist, a*width/dist
    poly(dark, (x, y), (x+a*.48+u, y+b*.48+v), (x+a, y+b),
         (x+a*.45-u, y+b*.45-v))
    if light:
        poly(light, (x, y), (x+a*.45-u, y+b*.45-v), (x+a, y+b))


def bush(x, y, r, ramp, flat=.65, flecks=True):
    """A loose asymmetric crown of boughs and short pixel leaf sprays."""
    dark, low, mid, high, gleam = ramp
    h = max(3, int(r*flat))
    oval(x-r, y-h, x+r, y+h, dark)
    for i in range(10):
        a = i*.628 + rng.uniform(-.23, .23)
        u = x + round(cos(a)*r*.79)
        v = y + round(sin(a)*h*.74)
        k = max(2, round(r*rng.uniform(.26, .44)))
        j = max(2, round(k*flat))
        oval(u-k, v-j, u+k, v+j, dark)
        for _ in range(2):
            z = rng.randint(3, 6)
            leaf(u, v, cos(a)*(k+z), sin(a)*(j+z*.5), z*.5, dark)
    oval(x-r, y-h-1, x+r-1, y+h//2, low)
    for i in range(int(r*1.15)):
        a = rng.uniform(-1, 1)
        u = x + round(r*a)
        v = y + round((1-a*a)*h*rng.uniform(.06, .63))
        leaf(u, v-2, rng.choice((-1, 1))*rng.randint(2, 7), rng.randint(3, 6),
             rng.randint(1, 3), low)
    for i in range(6):
        a = rng.uniform(-.82, .58)
        u, v = x+round(a*r), y-round(h*rng.uniform(.25, .75))
        k = max(2, round(r*rng.uniform(.24, .49)))
        j = max(2, round(k*flat))
        oval(u-k, v-j, u+k, v+j, mid)
        for s in (-1, 1):
            leaf(u, v, s*(k+3), -j, 2, mid)
            leaf(u, v, s*(k+2), j+1, 2, mid)
        for _ in range(3):
            w = rng.randint(-k, k//2)
            leaf(u+w, v+1, rng.randint(-6, 4), -rng.randint(2, 5),
                 rng.uniform(1.2, 2.4), high)
    if flecks:
        for i in range(max(2, r//3)):
            a = rng.uniform(-.86, .7)
            u = x+round(a*r)
            v = y-round(h*(1-abs(a)*.5))+rng.randint(-1, 3)
            leaf(u, v, -4, -2, 1.5, high, gleam)
            leaf(u, v, 1, -4, 1.4, high)
            px(u+3, v-2, gleam)
            line(mid, (u+2, v+4), (u+4, v+3))


def canopy(x, y, radius, coral=False, dim=False):
    ramps = (CORAL, CORAL, BLOOM, GOLD) if coral else (DEEP, SHADE, GREEN, LIGHT)
    if dim:
        ramps = (DEEP, DEEP, SHADE, GREEN)
    # Downward sprays form pockets of shadow below each bough.
    for dx, dy, k, light in [
        (-.12, .06, .83, 0), (.57, .08, .43, 0), (-.57, .12, .49, 0),
        (.29, .34, .36, 0), (-.25, .30, .41, 1), (.55, -.08, .57, 1),
        (.05, -.04, .47, 2), (-.72, -.02, .36, 2), (-.45, -.22, .47, 3),
        (.34, -.36, .40, 2), (-.03, -.49, .43, 3)
    ]:
        bush(x+round(radius*dx), y+round(radius*dy), round(radius*k), ramps[light])


def fern(x, y, r=10, ramp=GREEN):
    for i, a in enumerate((-1.35, 1.1, -.34, .53, -.96, 1.5, .08)):
        k = r*rng.uniform(.55, 1.2)
        u = round(k*sin(a))
        v = -round(k*cos(a)+2)
        low, high = (0, 2) if i < 3 else (1, 3)
        leaf(x, y, u, v, k*.23, ramp[low], ramp[high])
        if k > 7:
            line(ramp[high+1], (x+round(u*.6), y+round(v*.6)), (x+u, y+v))


def tuft(x, y, c=LEAF, h=4):
    line(c, (x-3, y-h+1), (x-1, y), (x+1, y-h), (x+1, y))
    line(c, (x+2, y), (x+4, y-h+1))


def flowers(x, y, n=7, r=10, tone=0):
    for i in range(n):
        a, b = rng.randint(x-r, x+r), rng.randint(y-r//3, y+r//3)
        h = rng.randint(2, 6)
        s = rng.choice((-1, 1))
        line(TEAL, (a, b), (a+s, b-h))
        leaf(a, b, -4*s, -3, 1, MOSS, GRASS)
        a, b = a+s, b-h
        c, l = ((RUST, PINK), (AMBER, SUN), (HONEY, MILK), (WINE, BLUSH))[tone]
        diamond(a, b, 2, 2, c)
        for dx, dy in ((-1, -1), (1, -1), (-1, 1), (1, 1)):
            px(a+dx, b+dy, l)
        line(l, (a-1, b-1), (a+1, b-1))
        px(a, b, SUN if not tone else BUTTER)


def rock(x, y, w, h, moss=False, dark=False):
    colors = (PLUM, BARK, WOOD, CLAY, HONEY) if dark else (WOOD, CLAY, HONEY, SAND, WHEAT)
    k, b, c, l, hi = colors

    def shape(col, *points):
        poly(col, *((x+u*w, y-v*h) for u, v in points))
    shape(k, (-.51, .14), (-.47, .59), (-.23, .96), (.15, 1), (.42, .77),
          (.5, .52), (.51, .12), (.32, 0), (-.25, 0))
    shape(b, (-.4, .25), (-.42, .6), (-.19, .9), (.29, .81), (.44, .5),
          (.44, .19), (.17, .11), (-.11, .09))
    shape(c, (-.46, .28), (-.42, .66), (-.24, .91), (.22, .82),
          (.11, .17), (-.23, .12))
    shape(l, (-.44, .6), (-.22, .92), (.14, .96), (.37, .74), (.14, .6), (-.24, .52))
    shape(hi, (-.42, .58), (-.23, .89), (.04, .91), (-.21, .8))
    if w > 14:
        line(b, (x-w*.12, y-h*.13), (x-w*.09, y-h*.4), (x-w*.17, y-h*.48))
        line(l, (x-w*.07, y-h*.16), (x-w*.05, y-h*.31))
    if moss:
        u, v = x-w//7, y-h+2
        oval(u-w//3, v-1, u+w//3, v+2, LEAF)
        line(GRASS, (u-w//3, v+1), (u-2, v-1), (u+w//4, v-1))
        tuft(u, v, GRASS, 4)
        line(TEAL, (u+2, v+3), (u+2, v+h//3))


def wood(path, width, colors=(PLUM, BARK, WOOD, CLAY, HONEY), light=-1, bend=0):
    """Layered tapers along a branch. Each end can have a different radius."""
    if isinstance(width, (int, float)):
        width = (width, width)
    rows = []
    for i, (x, y) in enumerate(path):
        t = i/(len(path)-1)
        a, b = path[max(i-2, 0)], path[min(i+2, len(path)-1)]
        angle = hypot(b[0]-a[0], b[1]-a[1]) or 1
        scale = (width[0]*(1-t)+width[1]*t+sin(t*pi)*bend)*light/angle
        rows.append((x, y, (b[1]-a[1])*scale, (a[0]-b[0])*scale))

    def edge(f, wave=0):
        return [(round(x+u*(f+sin(i*.28)*wave)), round(y+v*(f+sin(i*.28)*wave)))
                for i, (x, y, u, v) in enumerate(rows)]

    for a, b, c in ((-1, 1, colors[0]), (-.78, .88, colors[1]), (-.34, .85, colors[2]),
                    (.14, .71, colors[3]), (.49, .67, colors[4])):
        poly(c, *edge(a, .06), *edge(b, .05)[::-1])
    for i, (a, c) in enumerate([(-.55, colors[2]), (-.14, colors[1]), (.25, colors[2]), (.86, colors[3])]):
        pts = edge(a, .11)
        line(c, *pts[i*2:len(pts)-i*2 or None])


def branch(p, a, b, light=-1, colors=None):
    if colors:
        wood(bez(*p), (a, b), colors=colors, light=light)
    else:
        wood(bez(*p), (a, b), light=light)


def vine(x, y, n, pale=False, flower=False):
    dark, mid, high = (TEAL, MOSS, LIME) if pale else (PINE, LEAF, GRASS)
    for j in range(n):
        u = x+round(sin(j*.26)*1.3)
        px(u, y+j, dark)
        if j % 5 == 3:
            f = (-1)**(j//5)
            leaf(u, y+j, f*4, 4, 1.7, mid, high)
    if flower:
        diamond(u, y+n, 2, 4, PINK)
        line(BLUSH, (u-1, y+n), (u-1, y+n-2))
        px(u, y+n+4, SUN)


def lantern(x, y, length=13):
    line(BARK, (x, y-length), (x, y-6))
    line(AMBER, (x+1, y-length+2), (x+1, y-7))
    line(RUST, (x, y+5), (x, y+12))
    box(x-1, y+9, x+1, y+11, FLAME)
    diamond(x, y, 6, 8, BARK)
    diamond(x, y, 5, 7, RUST)
    diamond(x, y, 4, 6, AMBER)
    diamond(x, y, 3, 5, SUN)
    diamond(x-1, y-1, 2, 3, MILK)
    box(x-3, y-6, x+3, y-5, BARK)
    line(HONEY, (x-2, y-6), (x+2, y-6))
    line(BARK, (x-2, y+5), (x+2, y+5))
    px(x, y+7, SUN)


def rain(x, y, big=True):
    # A round leading edge above the point, broken silver trail underneath.
    k = 3 if big else 2
    line(MILK, (x, y+k*2+1), (x, y+k*3+1))
    px(x, y+k*4, MILK)
    px(x, y+k*5, SILVER)
    if big:
        poly(SILVER, (x-3, y), (x-1, y-3), (x+2, y-2), (x+3, y), (x, y+6))
    oval(x-k, y-k, x+k-1, y+k-1, MILK)
    poly(ICE, (x-k+1, y+1), (x+k-1, y-1), (x, y+k*2))
    line(SILVER, (x+k-1, y-1), (x+k-1, y), (x, y+k*2-1))
    px(x-1, y+1, MILK)
    if big:
        line(SILVER, (x-1, y-2), (x, y-2), (x+1, y-1))
        px(x-1, y, MILK)
        line(MILK, (x-1, y+1), (x, y+4))
        px(x+1, y, SILVER)
        px(x+3, y-3, MILK)


def falling_leaves(coords):
    for i, (x, y) in enumerate(coords):
        a = 1 if i%2 else -1
        c, h = [(PINK, BLUSH), (AMBER, SUN), (MOSS, LIME), (FLAME, PEACH)][i%4]
        leaf(x, y, 6*a, -3, 2, c, h)
        px(x-a, y+1, c)


def waterfall(x, y, w, h, bright=False):
    dark, mid, high = (MIST, SAGE, FOG) if bright else (JADE, GEM, MINT)
    poly(dark, (x, y), (x+w, y), (x+w+3, y+h), (x-4, y+h))
    for i in range(w):
        m = rng.choice([mid, mid, high, high, ICE])
        a = -3 if i == 0 else (2 if i == w-1 else 0)
        line(m, (x+i, y), (x+i+a, y+h), w=2)
    for i in range(w*2):
        u, v = x+rng.randrange(w), y+rng.randrange(h-4)
        line(rng.choice([ICE, high, MILK]), (u, v), (u, min(y+h, v+rng.randint(2, h//3))))
    for i in range(7):
        a, b = rng.randint(x, x+w), y+rng.randrange(h)
        line(MILK, (a, b), (a, min(y+h, b+rng.randint(6, h//2))))
    for v, c in [(0, ICE), (3, MILK), (6, high)]:
        for u in range(x-6, x+w+9, 4):
            k = rng.randint(3, 8)
            oval(u-k, y+h+v-k, u+k, y+h+v+2, c)
        line(MILK, (x-15, y+h+v), (x+w+13, y+h+v))
    for _ in range(36):
        u = x+rng.randrange(-12, w+13)
        v = y+h-rng.randrange(2, 21)
        px(u, v, MILK)
        if rng.random() < .25:
            line(ICE, (u+1, v+2), (u+1, v+3))


# ------------------------------------------------------------------------
# Battle backdrop. The far valley, spring, arch and apron are separate passes.
def valley():
    box(0, 0, W-1, 150, SKY)
    oval(168, 8, 298, 127, BUTTER)
    oval(189, 24, 275, 106, MILK)
    for x, y, r in [(123, 28, 40), (173, 54, 15), (303, 46, 27),
                    (383, 21, 46), (217, 78, 20), (78, 49, 29)]:
        poly(FOG, (x-r, y+4), (x+r, y+4), (x+r+5, 114), (x-r-5, 114))
        for i in range(5):
            bush(x+rng.randint(-r, r), y+rng.randint(-10, 6), rng.randint(8, 17), FAR)
        for i in range(4):
            u = x+rng.randint(-r+2, r-2)
            line(SAGE, (u, y+6), (u, y+rng.randint(10, 27)), w=rng.randint(1, 4))
    # A sun-struck ledge between two tiers of distant trees.
    poly(SAND, (195, 84), (217, 67), (230, 66), (235, 44),
         (268, 43), (289, 63), (300, 103), (196, 110))
    for i in range(18):
        x = rng.randint(221, 275)
        k = rng.randint(3, 10)
        y = 46+max(0, abs(x-250)-11)
        poly(rng.choice((WHEAT, SAND, SKY)), (x, y), (x+k, y),
             (x+k-1, 93), (x, 101))
    for x, y, r in [(216, 67, 12), (194, 80, 22), (232, 46, 10), (267, 46, 13),
                    (282, 64, 16), (280, 86, 14), (178, 92, 21)]:
        bush(x, y, r, (MIST, SAGE, SAGE, LIME, BUD))
    # Warm floating mist drifting horizontally.
    for _ in range(19):
        u = rng.randrange(84, 400)
        v = rng.randrange(67, 108)
        oval(u-25, v, u+28, v+rng.randrange(1, 5), rng.choice((SKY, MILK, FOG)))
    for i in range(32):
        x = rng.randrange(W)
        if 177 < x < 291:
            continue
        y = rng.randint(-10, 52)
        w = rng.randrange(2, 10)
        poly(MIST, (x-w, y), (x+w, y), (x+4, 90), (x+14, 112), (x-9, 110))
        line(SAGE, (x, y), (x-2, 56), (x-11, 49), w=2)
        bush(x, y, rng.randint(10, 26), MID)
    for x in range(0, 490, 11):
        if abs(x-236) < 32:
            continue
        y = rng.randint(80, 95)
        if abs(x-236) < 53:
            y += 7
        bush(x, y, rng.randint(11, 20), MID)
    box(0, 106, W-1, 134, MINT)
    for i in range(144):
        u, v = rng.randint(0, 479), rng.randint(107, 131)
        line(rng.choice([GEM, ICE, MILK, MINT]), (u, v), (u+rng.randint(3, 27), v))
    waterfall(237, 43, 23, 65, True)
    waterfall(273, 78, 6, 30, True)
    line(MILK, (234, 43), (263, 43), w=2)
    for i in range(7):
        u, v = rng.randint(207, 270), rng.randint(112, 120)
        line(MILK, (u, v), (u+rng.randint(3, 21), v))
    for x in (0, 450):
        for i in range(7):
            bush(x+rng.randint(-20, 80), rng.randint(30, 89), rng.randint(19, 31), GREEN)


def root_gate():
    # Paired, braided roots and the slighter branch dipping under the crown.
    wood(bez((109, 116), (108, 48), (180, -10), (251, 16), 90), (25, 11), light=1)
    wood(bez((355, 123), (354, 36), (292, 3), (222, 12), 94), (23, 14), light=-1)
    wood(bez((125, 113), (140, 32), (210, 17), (256, 21), 92), (10, 5), light=-1)
    wood(bez((326, 108), (331, 50), (281, 18), (233, 21), 76), (11, 5), light=1)
    branch(((69, 118), (114, 104), (81, 75), (142, 44)), 10, 4, 1)
    branch(((89, 108), (142, 101), (121, 47), (182, 24)), 8, 2, 1)
    branch(((396, 117), (340, 91), (389, 52), (303, 34)), 10, 3)
    branch(((354, 119), (324, 94), (318, 53), (295, 43)), 10, 2)
    branch(((303, 27), (265, 18), (213, 41), (181, 34)), 4, 1, 1)
    for x, y, n in [(136, 28, 24), (164, 33, 29), (182, 21, 21),
                    (202, 18, 37), (211, 19, 20), (252, 15, 19),
                    (275, 14, 28), (291, 27, 18), (307, 36, 27)]:
        vine(x, y, n, True, x in (202, 275, 307))
    for x, y in [(142, 27), (166, 11), (198, 4), (210, 1), (262, -1),
                 (282, 6), (304, 15), (323, 28), (117, 44), (347, 40)]:
        bush(x, y, rng.randint(18, 25), GREEN)
        bush(x-3, y-4, rng.randint(9, 17), GLOW)
        if x in (142, 198, 304):
            flowers(x, y+2, 9, 12)
    # Trail motif repeated in the field and on the commands.
    diamond(234, 14, 13, 16, PLUM)
    diamond(234, 14, 11, 14, HONEY)
    diamond(234, 14, 9, 12, BARK)
    diamond(234, 14, 6, 9, AMBER)
    diamond(234, 14, 4, 6, WOOD)
    diamond(234, 14, 2, 3, SUN)
    line(BUTTER, (223, 14), (233, 1), (244, 14))
    lantern(181, 62, 33)
    lantern(266, 59, 33)
    for x, y in [(82, 100), (143, 107), (166, 114), (307, 109),
                 (380, 104), (419, 94), (64, 89), (405, 98)]:
        bush(x, y, rng.randrange(14, 23), LIGHT)
        bush(x-15, y+6, 12, GREEN)
        flowers(x+6, y+5, 7, 11, rng.randrange(3))
    for x, f in [(32, 1), (451, -1)]:
        branch(((x, -15), (x+f*21, 45), (x-f*29, 107), (x+f*14, 135)), 32, 22, -f)
        branch(((x, 53), (x+f*8, 36), (x+f*11, 39), (x+f*70, 22)), 18, 6, -f)
        branch(((x-7*f, 82), (x+f*21, 119), (x+f*74, 87), (x+f*91, 136)), 16, 3, -f)
        for a in (0, 14, 23, 41):
            vine(x+f*a, 27, rng.randrange(21, 62), flower=a == 14)
        canopy(x+56*f, 10, 47, True)
        canopy(x-9*f, 0, 55, dim=True)
        for j in range(5):
            bush(x+f*rng.randint(-34, 64), rng.randint(87, 122), rng.randint(17, 35),
                 rng.choice((GREEN, LIGHT, SHADE)))
        fern(x+52*f, 120, 16, GLOW)
    for x, y in [(16, 137), (52, 130), (155, 129), (405, 130), (441, 122)]:
        rock(x, y, 39, 17, True)
        fern(x+17, y, 15)
        flowers(x+6, y+2, 5, 8)


def paving():
    box(0, 124, 479, 269, CLAY)
    # Moss-edged low parapets, with the break for the stream.
    for left, right, y in [(0, 204, 121), (269, 479, 122)]:
        for x in range(left, right-19, 25):
            box(x, y, x+23, y+8, HONEY)
            box(x, y, x+23, y+2, WHEAT)
            box(x, y+3, x+21, y+3, SAND)
            box(x+2, y-3, x+24, y-1, SAND)
            if rng.random() < .38:
                tuft(x+9, y, MOSS, 5)
    for i in range(3):
        u, v = 207-i*6, 267+i*6
        y = 119+i*4
        box(u, y, v, y+3, HONEY)
        box(u, y, v, y+1, WHEAT)
        line(BUTTER, (u+2, y), (v-2, y))
    # Radiating flagstone joints, shallow bevels, chipped corners.
    levels = [130, 136, 144, 155, 170, 190, 215, 249, 289]
    for i, (y, bottom) in enumerate(zip(levels, levels[1:])):
        s = i % 2 * .5
        for j in range(-10, 10):
            x = round(237+(j+s)*(29+i*8))
            if x > 500 or x < -150:
                continue
            u = x+28+i*8
            v = round(237+(j+s)*(37+i*8))
            a = v+36+i*8
            h = bottom-1
            c = rng.choice((WHEAT, WHEAT, WHEAT, SAND))
            poly(HONEY, (x, y), (u, y), (a, h), (v, h))
            poly(c, (x+1, y), (u-1, y), (a-1, h-2), (a-5, h-1),
                 (v+4, h-1), (v+1, h-2))
            line(BUTTER, (x+2, y), (u-2, y))
            if (i+j)%3 == 0:
                line(SAND, (x+6, y+2), (x+13+i, y+2))
                line(HONEY, (u-7, y), (u-9, y+2), (u-14, y+2))
            for _ in range(i//2):
                k = rng.randint(2, h-y-2)
                z = rng.randrange(x+5, u-7)
                line(SAND, (z, y+k), (z+rng.randint(1, 7), y+k))
    # Slanted pools of shadow from the canopy.
    for x, y, r in [(38, 141, 58), (10, 156, 52), (436, 141, 53),
                    (472, 155, 39), (462, 183, 23), (446, 193, 26),
                    (415, 200, 19), (18, 193, 20), (9, 202, 35), (47, 212, 34)]:
        for _ in range(r//2):
            u, v = rng.randint(x-r, x+r), rng.randint(y-6, y+6)
            a, b = rng.randint(5, 17), rng.randint(1, 4)
            oval(u-a, v-b, u+a, v+b, HONEY if r > 26 else SAND)
    # Inlaid meridian and a four-point bearing in perspective.
    x, y = 235, 182
    for a, b, col in [(181, 49, HONEY), (179, 48, BUTTER), (175, 46, HONEY),
                      (164, 42, SAND), (163, 41, HONEY), (161, 40, BUTTER),
                      (43, 11, SAND), (41, 10, HONEY), (39, 9, BUTTER)]:
        d.ellipse((x-a, y-b, x+a, y+b), outline=col)
    for n in range(32):
        rad = n*pi/16
        u, v = x+169*cos(rad), y+44*sin(rad)
        if n%4 == 0:
            diamond(u, v, 10, 4, HONEY)
            diamond(u, v, 7, 3, BUTTER)
            diamond(u, v, 4, 1, AMBER)
        elif n%2:
            line(HONEY, (u-3*cos(rad), v-sin(rad)), (u+3*cos(rad), v+sin(rad)))
    for i in range(8):
        def bearing(rad, length):
            return (x+length*cos(rad)*3.7, y+length*sin(rad))
        a = i*pi/4
        p = bearing(a, 28 if i%2 == 0 else 16)
        poly(SAND, (x, y), bearing(a-.68, 5), p, bearing(a+.68, 5))
        poly(HONEY, (x, y), bearing(a-.68, 5), p)
        line(BUTTER, bearing(a+.68, 5), p)
    diamond(x, y, 14, 5, WHEAT)
    diamond(x, y, 8, 3, HONEY)
    diamond(x, y, 4, 1, BUTTER)
    for x, y in [(37, 141), (436, 146), (8, 158), (455, 175), (405, 191),
                 (33, 200), (192, 212), (459, 200)]:
        tuft(x, y, MOSS)
        tuft(x-6, y+1, LEAF, 3)


def battle():
    rng.seed(331)
    canvas()
    valley()
    root_gate()
    # Sun-warmed leaves separate the mint wing cells from the cooler canopy.
    saved = rng.getstate()
    for x, y, r, ramp in [(393, 92, 22, GOLD), (364, 106, 20, BLOOM),
                            (386, 109, 21, (WOOD, CLAY, FLAME, PEACH, SUN)),
                            (404, 116, 13, LIGHT), (352, 105, 17, GOLD)]:
        bush(x, y, r, ramp)
    rng.setstate(saved)
    paving()
    for x, y, r in [(2, 141, 36), (57, 130, 19), (154, 124, 12), (469, 135, 33),
                     (424, 137, 14), (406, 128, 10), (16, 225, 36), (479, 232, 46)]:
        bush(x, y, r, GREEN)
        fern(x+r//2, y+r//2, r//2+3, LIGHT)
        flowers(x, y+r//2, 5, r//2)
    for _ in range(40):
        x, y = rng.randint(0, 479), rng.randint(12, 140)
        if x < 143 or x > 287:
            px(x, y, BUTTER)
            if _%5 == 1:
                spark(x, y, BUD, 2)
    for i, (x, y) in enumerate([(56, 69), (143, 72), (220, 106), (119, 31),
                                (266, 91), (420, 83), (451, 61), (35, 108), (290, 114)]):
        rain(x, y, i%3 == 0)
    falling_leaves([(76, 63), (155, 44), (33, 88), (191, 92), (215, 61), (232, 112),
                    (401, 82), (448, 110), (264, 157), (439, 160), (94, 77),
                    (212, 196), (53, 181), (251, 131), (391, 177)])
    # Ground contact and hovering height.
    oval(55, 195, 181, 208, HONEY)
    oval(69, 197, 169, 206, CLAY)
    oval(87, 198, 150, 204, WOOD)
    oval(310, 147, 391, 156, HONEY)
    oval(318, 148, 381, 154, CLAY)
    oval(330, 149, 370, 153, WOOD)
    stamp(owl, 12, 86)
    stamp(bug, 306, 73)
    for x, y, r in [(367, 75, 3), (398, 86, 4), (389, 70, 2),
                    (167, 149, 3), (143, 167, 2)]:
        spark(x, y, SUN, r+1)
        spark(x, y, MILK, r)


# ------------------------------------------------------------------------
# Bitmap lettering. Rows are bit masks. Lowercase bases are kept low to leave
# space for both a vowel modifier and a tone. NFD also handles horn + tone.
FONT = {
    'A': (14,17,17,31,17,17,17), 'B': (30,17,17,30,17,17,30),
    'C': (15,16,16,16,16,16,15), 'D': (30,17,17,17,17,17,30),
    'Đ': (30,17,17,57,17,17,30), 'E': (31,16,16,30,16,16,31),
    'H': (17,17,17,31,17,17,17), 'L': (16,16,16,16,16,16,31),
    'M': (17,27,21,21,17,17,17), 'N': (17,25,25,21,19,19,17),
    'P': (30,17,17,30,16,16,16), 'R': (30,17,17,30,20,18,17),
    'S': (15,16,16,14,1,1,30), 'T': (31,4,4,4,4,4,4),
    'X': (17,17,10,4,10,17,17),
    'a': (0,0,14,1,15,17,15), 'b': (16,16,30,17,17,17,30),
    'c': (0,0,7,8,8,8,7), 'd': (1,1,15,17,17,17,15),
    'đ': (2,7,30,34,34,34,30), 'e': (0,0,14,17,31,16,15),
    'g': (0,0,15,17,17,17,15,1,14), 'h': (16,16,30,17,17,17,17),
    'i': (1,0,1,1,1,1,1), 'l': (2,2,2,2,2,2,1),
    'm': (0,0,54,41,41,41,41), 'n': (0,0,30,17,17,17,17),
    'o': (0,0,14,17,17,17,14), 'p': (0,0,30,17,17,17,30,16,16),
    'r': (0,0,11,12,8,8,8), 's': (0,0,15,16,14,1,30),
    't': (4,4,15,4,4,4,3), 'u': (0,0,17,17,17,17,15),
    'v': (0,0,17,17,17,10,4), 'y': (0,0,17,17,17,17,15,1,14),
    '0': (14,17,19,21,25,17,14), '1': (2,6,2,2,2,2,7),
    '2': (14,17,1,2,4,8,31), '3': (30,1,1,14,1,1,30),
    '4': (2,6,10,18,31,2,2), '5': (31,16,16,30,1,1,30),
    '6': (14,16,16,30,17,17,14), '7': (31,1,2,4,8,8,8),
    '8': (14,17,17,14,17,17,14), '9': (14,17,17,15,1,1,14),
    '/': (1,1,2,2,4,4,8), ',': (0,0,0,0,0,1,1,2), '!': (1,1,1,1,1,0,1),
}
# Extra cut for names and commands with strong two-pixel stems.
DISPLAY = {
    'B': (62,51,51,51,62,51,51,51,62), 'C': (30,51,48,48,48,48,48,51,30),
    'Đ': (62,51,51,51,123,51,51,51,62), 'L': (48,48,48,48,48,48,48,48,63),
    'M': (99,119,127,107,107,99,99,99,99), 'N': (99,115,115,123,107,111,103,103,99),
    'R': (62,51,51,51,62,54,51,51,51), 'T': (63,63,12,12,12,12,12,12,12),
    'a': (0,0,30,3,3,31,51,51,31), 'c': (0,0,15,24,24,24,24,24,15),
    'e': (0,0,30,51,51,63,48,48,31), 'g': (0,0,31,51,51,51,51,51,31,3,30),
    'h': (48,48,62,51,51,51,51,51,51), 'i': (3,0,3,3,3,3,3,3,3),
    'n': (0,0,62,51,51,51,51,51,51), 'o': (0,0,30,51,51,51,51,51,30),
    'p': (0,0,62,51,51,51,51,51,62,48,48), 'r': (0,0,27,28,24,24,24,24,24),
    't': (12,12,31,12,12,12,12,12,7), 'u': (0,0,51,51,51,51,51,51,31),
    'y': (0,0,51,51,51,51,51,51,31,3,30),
}


def glyph(ch, bold):
    if ch == ' ':
        return [], 3 if bold else 2
    c, *mods = ud.normalize('NFD', ch)
    rows = (DISPLAY if bold else FONT)[c]
    w = max(rows).bit_length()
    units = [(w-i-1, j) for j, row in enumerate(rows)
             for i in range(w) if (row >> i) & 1]
    x = (w-1)//2
    b = 1 if bold else 0
    top = 0
    if '\u031b' in mods:  # horn
        units.extend([(w-1, 2), (w-1, 1), (w, 1), (w, 0)])
        w += 1
    if '\u0323' in mods:
        units.extend([(x+i, 8+2*b) for i in range(b+1)])
    if '\u0302' in mods:  # circumflex
        units.extend([(x-1, 0), (x, -1), (x+b, -1), (x+1+b, 0)])
        top = -3
    if '\u0306' in mods:  # breve
        units.extend([(x-2, -1), (x+2+b, -1)])
        units.extend([(x+i, 0) for i in range(-1, 2+b)])
        top = -3
    if '\u0301' in mods or '\u0300' in mods:
        s = 1 if '\u0301' in mods else -1
        a = x+(b if s == -1 else 0)
        units.extend([(a+i, top) for i in range(b+1)])
        units.extend([(a+s+i, top-1) for i in range(1+b)])
        units.append((a+2*s, top-1))
    if '\u0309' in mods:
        if top < 0:
            top -= 1
        units.extend([(x-1, top-2), (x, top-2), (x+1, top-2),
                      (x+1, top-1), (x, top)])
    return units, w


def measure(s, bold=False):
    return sum(glyph(ch, bold)[1]+1 for ch in s)-1


def label(x, y, s, color=MILK, bold=False, align='left', shadow=None):
    if shadow:
        label(x, y+1, s, shadow, bold, align)
    if align == 'center':
        x -= measure(s, bold)//2
    if align == 'right':
        x -= measure(s, bold)-1
    for ch in s:
        dots, w = glyph(ch, bold)
        if dots:
            d.point(shift(x, y, dots), fill=color)
        x += w+1


def panel(x, y, x1, y1, cut, c):
    poly(c, (x, y+cut), (x+cut, y), (x1-cut, y), (x1, y+cut),
         (x1, y1-cut), (x1-cut, y1), (x+cut, y1), (x, y1-cut))


def plate(x, y, x1, y1, rim=HONEY, top=WHEAT, color=INK, corners=5, bevel=PLUM):
    panel(x, y+2, x1, y1+2, corners, INK)
    panel(x, y, x1, y1, corners, INK)
    panel(x+1, y+1, x1-1, y1-1, corners, rim)
    panel(x+2, y+2, x1-2, y1-2, corners-1, color)
    line(top, (x+2, y+corners), (x+corners+1, y+1), (x1-corners-1, y+1))
    line(bevel, (x+3, y+corners), (x+corners, y+3), (x1-corners-1, y+3))
    line(bevel, (x+corners, y1-3), (x1-corners, y1-3), (x1-3, y1-corners))


def health(x, y, end):
    panel(x-2, y-2, end+2, y+7, 3, PLUM)
    panel(x-1, y-1, end+1, y+6, 2, FIR)
    panel(x, y, end, y+5, 1, LEAF)
    panel(x, y, end, y+3, 1, GRASS)
    box(x+1, y, end-1, y, BUD)
    box(x+2, y+1, end-1, y+1, LIME)
    poly(MOSS, (x+1, y+3), (x+10, y+3), (x+8, y+5), (x+1, y+5))
    poly(LIME, (end-11, y+1), (end, y+1), (end-1, y+4), (end-14, y+4))
    for v in range(1, 4):
        a = x+v*(end-x)//4
        line(LEAF, (a, y+4), (a, y+5))
        px(a, y, GRASS)


def status(x, y, foe):
    w, h = 159, 38 if foe else 45
    plate(x, y, x+w, y+h, PINK if foe else AMBER, BLUSH if foe else BUTTER)
    a, b = x+15, y+(12 if foe else 13)
    if foe:
        leaf(a-4, b+4, 0, -9, 3, JADE, GEM)
        leaf(a-3, b+5, 9, -9, 3.3, GEM, MINT)
        line(ICE, (a-4, b+5), (a+2, b-1))
    else:
        diamond(a, b, 7, 7, WOOD)
        diamond(a, b, 5, 5, INK)
        diamond(a, b, 7, 2, AMBER)
        diamond(a, b, 2, 7, SUN)
        px(a, b, MILK)
    label(x+27, b-4, 'Bọ Đèn' if foe else 'Cú La Bàn', MILK, True)
    label(x+w-11, b-2, 'Cấp 1' if foe else 'Cấp 2', SUN, align='right')
    t = y+h-14 if foe else y+h-15
    line(PLUM, (x+10, t-5), (x+w-10, t-5))
    label(x+10, t, 'HP', BUD)
    health(x+28, t, x+w-49)
    label(x+w-10, t, '32/32' if foe else '42/42', MILK, align='right')


def intent():
    x, y = 278, 43
    plate(x, y, 468, y+21, BLUSH, WHEAT, WINE, 4, RUST)
    diamond(x+12, y+10, 6, 7, SUN)
    box(x+11, y+6, x+12, y+10, WINE)
    box(x+11, y+12, x+12, y+13, WINE)
    a = x+22
    for s, color in [('Sắp dùng ', MILK), ('Tia Đèn', BUD), (', sát thương ', MILK), ('10', BUD)]:
        label(a, y+8, s, color)
        a += measure(s)+1


def portrait(x, y, who):
    # Tiny head drawings for Cú La Bàn, Nấm Ô and Ốc Bậc Thang.
    selected = who == 0
    plate(x, y, x+26, y+25, SUN if selected else CLAY,
          MILK if selected else SAND, GRAPE if selected else PLUM, 4, VIOLET if selected else BARK)
    a, b = x+13, y+13
    if selected:
        panel(x+2, y+2, x+24, y+23, 3, AMBER)
        panel(x+3, y+3, x+23, y+22, 2, GRAPE)
        for s in (-1, 1):
            poly(LILAC, (a+s*8, b-8), (a+s*8, b+1), (a, b-3))
            poly(PEACH, (a+s*7, b-6), (a+s*7, b-3), (a+s*4, b-3))
        oval(a-8, b-5, a+8, b+7, VIOLET)
        oval(a-8, b-5, a+8, b+4, LILAC)
        line(MAUVE, (a-4, b-4), (a+3, b-4))
        for u in (a-4, a+4):
            oval(u-3, b-1, u+3, b+5, BUTTER)
            box(u-1, b, u+1, b+3, INK)
            box(u-1, b+3, u+1, b+3, FLAME)
            px(u-1, b, MILK)
        diamond(a, b+4, 2, 2, AMBER)
        line(SUN, (x+4, y+2), (x+22, y+2))
    elif who == 1:
        oval(a-7, b-1, a+7, b+7, HONEY)
        oval(a-6, b, a+5, b+6, BUTTER)
        for u in (a-4, a+2):
            box(u, b+2, u+1, b+4, INK)
        oval(a-9, b-7, a+9, b+1, RUST)
        oval(a-8, b-8, a+7, b-1, PINK)
        box(a-9, b-1, a+9, b, WINE)
        for u, v, r in [(-4, -4, 2), (2, -6, 1), (6, -3, 1)]:
            oval(a+u-r, b+v-r, a+u+r, b+v+r, BUTTER)
    else:
        for i in range(3):
            u = a+1+i*2
            box(u-4, b-i*4, a+8, b-i*4+6, CLAY)
            box(u-4, b-i*4, a+7, b-i*4+2, AMBER)
            box(u-4, b-i*4, a+7, b-i*4, WHEAT)
        line(BLUSH, (a-5, b+1), (a-8, b-5))
        diamond(a-8, b-5, 1, 1, PINK)
        oval(a-9, b, a+2, b+7, BUTTER)
        for u in (a-7, a-2):
            box(u, b+2, u+1, b+4, INK)
        line(PEACH, (a-6, b+7), (a+7, b+7))


def icon(x, y, k):
    def shape(c, *pts):
        poly(c, *shift(x, y, pts))
    if k == 0:  # burst
        shape(WINE, (-8, 4), (-2, -2), (-2, -6), (1, -4), (8, -8),
              (5, -2), (8, 0), (2, 2), (-1, 8), (-3, 4), (-8, 7))
        shape(INK, (-7, 4), (1, -6), (1, -2), (7, -5), (-2, 7), (-1, 2))
        spark(x-5, y-4, MILK, 3)
    elif k == 1:  # focus
        diamond(x, y, 8, 8, GEM)
        diamond(x, y, 6, 6, INK)
        diamond(x, y, 3, 4, MINT)
        diamond(x, y, 1, 2, MILK)
        box(x-9, y-1, x-7, y+1, MINT)
        box(x+7, y-1, x+9, y+1, MINT)
    elif k == 2:  # satchel
        panel(x-4, y-7, x+4, y, 2, WHEAT)
        box(x-2, y-5, x+2, y-2, INK)
        panel(x-7, y-4, x+7, y+7, 2, RUST)
        panel(x-6, y-3, x+6, y+6, 2, FLAME)
        box(x-6, y, x+6, y+1, BARK)
        panel(x-7, y-4, x+7, y, 1, PEACH)
        line(BUTTER, (x-6, y-4), (x+5, y-4))
        box(x-1, y-1, x+1, y+3, BARK)
        box(x-1, y, x+1, y+1, SUN)
    elif k == 3:  # winged shoe
        shape(IRIS, (-4, 3), (0, -6), (6, -6), (4, 1), (8, 4), (8, 6), (-6, 6))
        shape(LILAC, (-3, 3), (1, -5), (5, -5), (3, 1), (7, 4), (-3, 4))
        shape(MILK, (-9, -6), (-1, -3), (-2, 1), (-7, 0), (-4, -1), (-8, -3))
        line(MAUVE, (x-5, y+5), (x+7, y+5))
        line(MILK, (x-9, y+3), (x-6, y+3))
    else:  # swap
        for s, c in ((1, SUN), (-1, SUN)):
            line(c, (x-6*s, y-3*s), (x+5*s, y-3*s))
            line(c, (x-6*s, y-2*s), (x+5*s, y-2*s), w=1)
            shape(c, (4*s, -5*s), (7*s, -2*s), (4*s, s))


def battle_hud():
    status(9, 214, False)
    status(311, 6, True)
    intent()
    for i in range(3):
        portrait(175+i*29, 210, i)
    plate(175, 237, 259, 260)
    icon(190, 248, 4)
    label(205, 246, 'Đổi pet', MILK, True)
    for i, name in enumerate(['Ra chiêu', 'Tập trung', 'Túi', 'Chạy']):
        x, y = 267+(i%2)*104, 204+(i//2)*29
        if not i:
            plate(x, y, x+99, y+26, SUN, MILK, AMBER, 5, PEACH)
            panel(x+3, y+3, x+96, y+21, 3, SUN)
            line(BUTTER, (x+5, y+4), (x+94, y+4))
            diamond(x, y+13, 6, 6, INK)
            diamond(x, y+13, 4, 4, MILK)
            diamond(x, y+13, 2, 2, FLAME)
        else:
            plate(x, y, x+99, y+26)
        icon(x+16, y+13, i)
        label(x+29, y+9, name, INK if not i else MILK, True)


# ------------------------------------------------------------------------
# Rừng Mưa Ngược. Elevated bank, switchback trail and foot of the spring.
def grassland():
    box(0, 0, W-1, H-1, GRASS)
    # Open patches of sunshine separated by shadow from the canopy.
    for x, y, r, h, c in [
        (10, 16, 70, 52, LEAF), (190, 19, 75, 28, MOSS),
        (4, 125, 193, 58, MOSS), (230, 95, 65, 25, MOSS),
        (275, 123, 73, 13, LIME), (405, 91, 70, 54, MOSS),
        (445, 127, 99, 49, LEAF), (420, 161, 66, 42, MOSS),
        (402, 180, 60, 27, GRASS), (427, 176, 31, 13, LIME),
        (14, 201, 63, 39, LEAF), (41, 229, 83, 27, MOSS),
        (146, 190, 29, 15, LIME), (260, 208, 62, 31, LIME),
        (162, 247, 35, 24, MOSS), (382, 253, 120, 43, LEAF)]:
        oval(x-r, y-h, x+r, y+h, c)
        for i in range(r):
            a = rng.random()*pi*2
            u = x+round(r*cos(a))+rng.randint(-8, 8)
            v = y+round(h*sin(a))+rng.randint(-4, 4)
            k = rng.randint(3, 11)
            oval(u-k, v-2, u+k, v+2, c)
    for _ in range(1550):
        x, y = rng.randrange(W), rng.randrange(H)
        c = rng.choice((MOSS, GRASS, LIME, LIME))
        px(x, y, c)
        line(c, (x+2, y-1), (x+rng.randint(3, 6), y-1))
        if rng.random() < .23:
            tuft(x, y, c, rng.randint(2, 4))
        if rng.random() < .1:
            px(x, y-2, BUD)


def patch(x, y, w, h, c, rough=2):
    for i in range(-h, h+1):
        r = round(w*(1-(i/h)**2)**.5)
        a, b = rng.randrange(rough+1), rng.randrange(rough+1)
        line(c, (x-r-a, y+i), (x+r+b, y+i))


def trail():
    # Width and centreline at each turn. Run the same path down the minimap.
    nodes = [(-1, 393, 28), (22, 361, 31), (57, 339, 30), (91, 313, 34),
             (115, 296, 39), (131, 274, 54), (144, 239, 74), (165, 224, 66),
             (178, 206, 63), (199, 174, 48), (215, 160, 40), (239, 154, 45),
             (274, 130, 51)]
    spans = []
    for (y, x, r), (v, u, k) in zip(nodes, nodes[1:]):
        for i in range(max(0, y), min(H, v)):
            t = (i-y)/(v-y)
            a = round(x+(u-x)*t)
            b = round(r+(k-r)*t)
            spans.append((a-b, a+b))
    for n, (a, b) in enumerate(spans):
        w, u = a+rng.randint(-3, 3), b+rng.randint(-3, 3)
        line(MOSS, (w-5, n), (u+5, n))
        line(HONEY, (w-2, n), (u+2, n))
        line(SAND, (w, n), (u, n))
        line(WHEAT, (w+rng.randint(4, 12), n), (u-rng.randint(3, 11), n))
    for i in range(390):
        y = rng.randrange(H)
        left, right = spans[y]
        sign = rng.choice((-1, 1))
        x = (left if sign < 0 else right)+sign*rng.randint(-10, 8)
        if i%3:
            patch(x, y, rng.randint(2, 9), rng.randint(1, 4),
                  rng.choice((SAND, WHEAT, SAND)), 1)
        else:
            patch(x+6*sign, y, rng.randint(3, 10), rng.randint(1, 4),
                  rng.choice((MOSS, GRASS, LIME)), 1)
    for i in range(375):
        y = rng.randrange(H)
        a, b = spans[y]
        x = rng.randrange(a+3, b-3)
        c = rng.choice((SAND, SAND, BUTTER, HONEY))
        line(c, (x, y), (x+rng.randint(1, 4), y))
        if i%4 == 0:
            line(BUTTER, (x-1, y-1), (x+2, y-1))
            px(x+5, y-1, SAND)
    for i in range(115):
        y = rng.randrange(H)
        a, b = spans[y]
        x = rng.choice((a-6, b+5))+rng.randint(-5, 5)
        tuft(x, y, rng.choice((LEAF, MOSS, GRASS)), rng.randint(2, 5))
    # Worn stone pavers, embedded in the sandy trail.
    for x, y, w, h in [
        (372, 9, 20, 6), (389, 16, 23, 5), (351, 17, 14, 4), (362, 24, 29, 6),
        (344, 35, 23, 6), (319, 104, 34, 8), (282, 106, 20, 6),
        (289, 114, 23, 6), (309, 118, 12, 4), (277, 127, 15, 5),
        (262, 131, 10, 4), (192, 181, 24, 7), (177, 188, 20, 7),
        (214, 180, 12, 5), (207, 189, 27, 7), (183, 198, 26, 8),
        (162, 209, 17, 5), (184, 214, 13, 4), (140, 242, 30, 9),
        (157, 253, 27, 7), (126, 256, 17, 7)]:
        a, b = x-w//2, x+w//2
        shape = [(a-2, y-2), (a+4, y-h), (b-3, y-h), (b, y-h+2),
                 (b-4, y), (a, y)]
        poly(HONEY, *shift(0, 2, shape))
        poly(SAND, *shape)
        poly(WHEAT, (a-1, y-2), (a+4, y-h), (b-3, y-h), (b-1, y-h+2), (b-6, y-1))
        line(BUTTER, (a, y-3), (a+4, y-h), (b-4, y-h))
        if w > 20:
            line(HONEY, (x, y+1), (x+2, y-1), (x+2, y-3))
            line(BUTTER, (x+3, y-1), (x+3, y-2))


def cliff(points):
    # Each set of three coordinates is (x, lip, foot). Staggered split columns
    # give the ledge its thickness, including the turn back towards the stairs.
    for (x, y, base), (u, v, end) in zip(points, points[1:]):
        w = u-x
        a = rng.randint(-3, 3)
        b = rng.randint(-4, 3)
        poly(LEAF, (x-9, base+4), (x-7, base-7), (u, end-10), (u+6, end+2),
             (u-2, end+8), (x+4, base+8))
        poly(BARK, (x-1, y-1), (u+1, v-1), (u+1, end), (x, base))
        poly(WOOD, (x, y+1), (u, v+1), (u, end-8), (u-4, end-4),
             (x+4, base-2), (x-1, base-9))
        m, n = (x+u)//2+a, (y+base)//2+b
        poly(CLAY, (x+1, y+6), (u-3, v+7), (u-3, end-18), (u-6, end-15),
             (m+2, end-8), (x+5, base-8), (x+4, n))
        poly(HONEY, (x+1, y+7), (m+4, v+5), (m+2, n), (x+6, n+3), (x+2, n+1))
        poly(WOOD, (m, n+5), (u-1, n+1), (u, end-7), (m+3, end-6))
        line(SAND, (x+1, y+9), (x+2, n), (x+6, n+2))
        line(WOOD, (x, n+1), (x+5, n+4), (m+3, n+3), (m+6, n+6))
        line(CLAY, (x+3, base-7), (x+5, n+6), (m, n+5))
        line(BARK, (u-3, end-5), (u-2, n+1), (u-6, n-4))
        line(HONEY, (u-4, n-3), (u-5, v+10))
        for i in range(10):
            p, q = rng.randint(x, u-1), rng.randint(max(y,v)+5, min(base,end)-3)
            line(rng.choice((WOOD, CLAY, HONEY)), (p, q), (p+1, q))
        poly(PINE, (x-4, y), (u+2, v-1), (u, v+8), (m, y+12), (x, y+10))
        poly(LEAF, (x-4, y-1), (u+2, v-4), (u, v+5), (m, y+9), (x-2, y+7))
        poly(MOSS, (x-4, y-2), (u+3, v-4), (u, v+2), (m, y+6), (x-3, y+3))
        line(GRASS, (x-3, y), (m, y+3), (u, v), w=2)
        for j in range(7):
            t = rng.random()
            p, q = round(x+w*t), round(y+(v-y)*t)
            tuft(p, q+1, rng.choice((GRASS, LIME, MOSS)))
            if j < 2:
                vine(p, q+4, rng.randint(8, 25), j == 0, j == 1 and w > 29)
        if w >= 23:
            bush(x+4, base-2, rng.randint(7, 11), GREEN)
        fern(m, base+4, 9, LIGHT)


def steps():
    # Stair treads and their risers, shifted one by one to follow the bank.
    for i in range(10):
        x, y = 316-3*i, 32+7*i
        w = 57+i
        poly(WOOD, (x, y), (x+w, y), (x+w-2, y+8), (x-4, y+8))
        poly(CLAY, (x-1, y+3), (x+w-3, y+3), (x+w-2, y+7), (x-4, y+7))
        poly(HONEY, (x-1, y+4), (x+w-12, y+4), (x+w-18, y+6), (x+3, y+6))
        poly(SAND, (x, y), (x+w, y), (x+w-3, y+4), (x-3, y+4))
        poly(WHEAT, (x+6, y), (x+w-6, y), (x+w-12, y+3), (x+2, y+3))
        line(BUTTER, (x, y+3), (x+w-9, y+3))
        for dx in ((12, 39) if i%2 == 1 else (27, 51)):
            line(CLAY, (x+dx+2, y), (x+dx, y+3), (x+dx, y+6))
            line(WHEAT, (x+dx+3, y), (x+dx+1, y+3))
        for side in (-1, 1):
            a = x-2 if side < 0 else x+w
            rock(a, y+8, 12, 10, i%3 == 0)
            if rng.random() < .55:
                tuft(a+side*4, y+3, LEAF, 6)
    for x, y in ((308, 45), (379, 45), (282, 105), (358, 105)):
        oval(x-12, y-3, x+10, y+3, LEAF)
        panel(x-9, y-7, x+9, y, 2, BARK)
        box(x-8, y-5, x+8, y-2, CLAY)
        box(x-6, y-24, x+6, y-6, WOOD)
        box(x-5, y-24, x+3, y-6, HONEY)
        box(x-5, y-24, x-4, y-7, SAND)
        diamond(x-1, y-13, 4, 6, WOOD)
        diamond(x-1, y-13, 2, 3, AMBER)
        panel(x-9, y-25, x+9, y-20, 2, BARK)
        box(x-8, y-24, x+8, y-22, CLAY)
        diamond(x, y-25, 9, 3, SAND)
        line(WHEAT, (x-9, y-25), (x, y-28), (x+8, y-25))
        if y > 55:
            # Small gate lights protected by copper eaves.
            box(x-5, y-34, x+5, y-25, BARK)
            box(x-4, y-33, x+4, y-26, AMBER)
            box(x-2, y-32, x+2, y-27, SUN)
            diamond(x-1, y-30, 2, 3, MILK)
            poly(BARK, (x-8, y-33), (x, y-41), (x+8, y-33))
            poly(RUST, (x-6, y-34), (x, y-40), (x+6, y-34))
            line(PEACH, (x-5, y-35), (x, y-40))
            box(x-1, y-42, x+1, y-40, AMBER)
        else:
            fern(x, y-25, 9, LIGHT)
        fern(x-7, y+2, 7, LIGHT)


def pool():
    # Spring above the bank.
    for dx, c in ((6, LEAF), (3, JADE), (0, GEM)):
        poly(c, (113-dx, 55), (95-dx, 30), (125-dx, -2), (168+dx, -2),
             (142+dx, 28), (147+dx, 55))
    for i in range(40):
        y = rng.randint(1, 43)
        x = (140-y if y <= 25 else 115)+rng.randrange(-10, 20)
        line(MINT if i%2 else ICE, (x, y), (x+rng.randint(2, 9), y))
    # Rippling pool with a broken rock lip.
    edge = [(-18, 106), (42, 98), (63, 94), (104, 92), (135, 96),
            (145, 111), (165, 119), (167, 130), (148, 139), (139, 157),
            (114, 170), (83, 174), (77, 182), (41, 186), (17, 173), (-8, 177)]
    for dx, dy, col in [(7, 9, LEAF), (5, 6, WOOD), (4, 4, HONEY), (2, 2, WHEAT),
                        (0, 0, JADE), (-4, -3, MINT), (-9, -7, GEM)]:
        poly(col, *[(min(166, x+dx), y+dy if y > 115 else y) for x, y in edge])
    for i in range(70):
        u, v = rng.randrange(0, 148), rng.randrange(106, 165)
        if u < 91 or v < 150:
            line(rng.choice((MINT, JADE, MINT)), (u-4, v), (u+rng.randint(2, 11), v))
    for x, y in [(40, 133), (69, 135), (137, 135), (96, 150), (100, 125), (21, 154),
                 (56, 163), (77, 168), (129, 156), (37, 113), (145, 122), (121, 137)]:
        oval(x-12, y-2, x+12, y+2, ICE)
        oval(x-9, y-2, x+9, y+1, GEM)
        line(MILK, (x-5, y+2), (x+2, y+2))
        px(x+13, y, MILK)
    for x, y, w, h in [(65, 109, 29, 16), (84, 108, 26, 26), (158, 116, 22, 13),
                      (135, 157, 18, 9), (39, 176, 34, 15), (58, 178, 18, 12),
                      (95, 131, 16, 7), (75, 136, 13, 5), (114, 170, 21, 10)]:
        oval(x-w//2-4, y-1, x+w//2+3, y+2, JADE)
        rock(x, y, w, h, w >= 17)
        line(ICE, (x-w//2-3, y), (x-1, y))
    for x, y, k in [(33, 146, 9), (51, 142, 6), (84, 155, 8), (98, 160, 4),
                     (112, 144, 6), (124, 139, 4), (59, 155, 4)]:
        oval(x-k, y-2, x+k, y+4, JADE)
        oval(x-k, y-3, x+k, y+2, MOSS)
        oval(x-k+1, y-3, x+k-1, y, GRASS)
        poly(GEM, (x, y), (x+k, y+1), (x+k-2, y+3))
        line(LIME, (x-k+2, y-2), (x+1, y-3))
        if k >= 8:
            diamond(x, y-5, 5, 3, PINK)
            leaf(x, y-3, 1, -7, 2, BLUSH, MILK)
            leaf(x, y-3, -4, -5, 2, BLUSH, PEACH)
            leaf(x, y-3, 5, -5, 2, PINK, BLUSH)
            px(x, y-4, SUN)
    waterfall(101, 44, 31, 67)
    waterfall(137, 45, 6, 66)
    line(ICE, (102, 43), (132, 43), w=2)
    line(MILK, (107, 44), (121, 44))
    rock(135, 47, 9, 6, True)
    for i in range(15):
        u, v = rng.randint(62, 140), rng.randint(114, 140)
        line(ICE, (u, v), (u+rng.randint(3, 12), v))
        if i%4 == 0:
            spark(u, v, MILK, 2)


def terrain():
    rng.seed(238)
    canvas()
    grassland()
    trail()
    cliff([(-10, 46, 94), (19, 49, 92), (47, 42, 90), (69, 39, 87), (88, 47, 98),
           (109, 48, 99), (128, 44, 96), (154, 43, 95), (174, 39, 84),
           (199, 42, 87), (228, 46, 99), (247, 51, 98), (273, 48, 95),
           (297, 44, 88), (311, 39, 89)])
    cliff([(358, 37, 93), (386, 42, 97), (415, 48, 99),
           (437, 43, 91), (468, 48, 88), (492, 40, 86)])
    steps()
    pool()
    cliff([(224, 246, 286), (251, 240, 282), (269, 232, 278), (294, 219, 269),
           (316, 214, 265), (342, 219, 271), (371, 226, 279), (407, 229, 281),
           (436, 211, 260), (460, 206, 250), (488, 197, 242)])


def party():
    oval(212, 159, 262, 169, SAND)
    oval(215, 159, 259, 167, HONEY)
    oval(221, 160, 254, 165, CLAY)
    oval(171, 153, 215, 162, SAND)
    oval(174, 153, 212, 160, HONEY)
    oval(180, 154, 206, 158, CLAY)
    stamp(partner, 173, 112)
    stamp(man, 216, 109)


# Forest furniture and the near plane.
def mushroom(x, y, size):
    r = size
    oval(x-r//2-1, y-1, x+r//2+1, y+1, PINE)
    box(x-r//3-1, y-r, x+r//3, y, CLAY)
    box(x-r//3, y-r, x+r//3-1, y-1, WHEAT)
    line(MILK, (x-r//4, y-r+1), (x-r//4, y-2))
    oval(x-r, y-r*2, x+r, y-r+2, WINE)
    oval(x-r, y-r*2, x+r, y-r, RUST)
    oval(x-r+1, y-r*2, x+r-2, y-r-1, PINK)
    line(BLUSH, (x-r+1, y-r), (x+r-2, y-r))
    if r > 4:
        oval(x-r//2-1, y-2*r+2, x-r//2+1, y-2*r+4, BUTTER)
        box(x+1, y-2*r+1, x+2, y-2*r+2, MILK)
        px(x+r-3, y-r-2, WHEAT)
    else:
        line(BUTTER, (x-1, y-2*r+1), (x-2, y-2*r+2))


def tree(x, y, k, side=1, hanging=False):
    """Twisted trunk with buttress roots. (x,y) is the contact point."""
    def p(a, b):
        return x+round(a*k)*side, y+round(b*k)

    def root(points, r, s, light=-1):
        branch(tuple(p(a, b) for a, b in points), r*k, s*k, light*side)
    patch(x, y, round(63*k), round(13*k), TEAL)
    patch(x, y-1, round(44*k), round(11*k), PINE)
    root([(-3,-14), (-25,-1), (-44,-24), (-68,1)], 19, 2)
    root([(8,-16), (34,4), (58,-24), (71,-2)], 20, 3, 1)
    root([(2,-55), (-31,-95), (-43,-68), (-72,-113)], 15, 4)
    root([(-29,-77), (-52,-93), (-31,-115), (-54,-131)], 8, 2)
    root([(8,-62), (32,-86), (44,-51), (68,-114)], 18, 4, 1)
    root([(3,-118), (-25,-60), (29,-45), (-3,0)], 26, 34)
    root([(16,-108), (-11,-85), (23,-69), (24,-29)], 10, 10, 1)
    root([(-12,-94), (39,-64), (-39,-35), (-28,4)], 12, 8)
    root([(6,-60), (12,-28), (49,-38), (38,6)], 6, 10)
    root([(22,-48), (39,20), (62,-4), (79,25)], 11, 1)
    root([(-9,-38), (-36,4), (-42,-15), (-60,16)], 12, 3)
    root([(-16,-42), (-35,-4), (-18,9), (-46,26)], 9, 2)
    root([(8,-33), (-15,-4), (22,2), (-12,31)], 14, 2)
    root([(13,-42), (38,-1), (29,17), (53,15)], 8, 2, 1)
    # Bark curl and variegated blankets of moss.
    for a, b, r in [(-3,-44,6), (20,-21,4), (-29,-9,4)]:
        u, v = p(a, b)
        r = max(round(r*k), 2)
        oval(u-r, v-r-2, u+r, v+r+1, BARK)
        oval(u-r+1, v-r, u+r-1, v+r, CLAY)
        oval(u-r+2, v-r+2, u+r-1, v+r, BARK)
        line(HONEY, (u-r+1, v-1), (u-r+1, v+1), (u, v+4))
    for a, b, s in [(-22,-52,8), (32,-43,5), (-37,-8,10), (39,3,9),
                    (7,3,6), (-19,4,8), (10,-68,6), (-56,7,6)]:
        u, v = p(a, b)
        w = max(round(s*k), 4)
        patch(u, v, w, max(2, w//3), PINE)
        patch(u-1, v-2, w-2, 2, LEAF)
        tuft(u-2, v-2, MOSS, 3)
        line(GRASS, (u-w+1, v-2), (u-3, v-3))
    for a, b, s in [(-50,4,14), (-9,11,13), (23,10,16), (58,11,13), (-40,-9,8)]:
        fern(*p(a,b), round(s*k), GREEN)
    for a, n in [(-70, 29), (-54, 37), (-25, 33), (-13, 40), (4, 19),
                 (26, 30), (62, 36)]:
        vine(*p(a, -89), round(n*k), a%2 == 0, a in (-25, 26))
    if hanging:
        lantern(*p(-50, -47), round(39*k))


def signpost(x, y):
    patch(x+4, y, 19, 4, LEAF)
    rock(x-3, y, 15, 7, False, True)
    rock(x+5, y+1, 11, 6)
    box(x-3, y-39, x+3, y-3, PLUM)
    box(x-2, y-38, x+2, y-5, WOOD)
    box(x-2, y-38, x-1, y-6, HONEY)
    # Two field blazes, pointing towards the stairs and back to the pool.
    for f, v, n in ((-1, y-15, 16), (1, y-26, 21)):
        shape = [(-10,-5), (n-6,-5), (n,0), (n-6,5), (-10,5)]
        poly(BARK, *shift(x, v+1, shape, f))
        poly(BARK, *shift(x, v-1, shape, f))
        poly(CLAY, *shift(x, v, [(-9,-4), (n-6,-4), (n-2,0), (n-6,4), (-9,4)], f))
        line(HONEY, *shift(x, v, [(-9,-4), (n-6,-4), (n-2,0)], f))
        line(WOOD, *shift(x, v, [(-8,3), (n-6,3)], f))
        line(WOOD, *shift(x, v, [(-8,-2), (-2,-2)], f))
        line(BARK, *shift(x, v, [(-10,0), (-7,0)], f))
        c = BUTTER if f > 0 else WHEAT
        line(c, *shift(x, v, [(0,0), (n-7,0)], f), w=2)
        poly(c, *shift(x, v, [(n-9,-3), (n-5,0), (n-9,3)], f))
        px(x-4*f, v, BARK)
        px(x-4*f, v-1, SAND)
    poly(WINE, (x-2, y-36), (x-15, y-37), (x-22, y-34),
         (x-17, y-32), (x-18, y-29), (x-6, y-33), (x, y-32))
    poly(RUST, (x-3, y-35), (x-14, y-36), (x-20, y-34),
         (x-15, y-33), (x-15, y-31))
    line(PINK, (x-6, y-35), (x-14, y-36), (x-19, y-34))
    diamond(x, y-38, 6, 7, BARK)
    diamond(x, y-38, 4, 5, AMBER)
    diamond(x, y-38, 2, 3, WINE)
    px(x-2, y-40, MILK)
    tuft(x-9, y+1, GRASS, 6)
    tuft(x+8, y+1, MOSS, 4)


def forest():
    # Distant trees above the spring and the two sides of the upper trail.
    canopy(0, 3, 63, dim=True)
    for x, y, r in [(75, 4, 25), (90, 22, 20), (174, 5, 22), (185, 27, 17),
                    (261, 5, 28), (280, 17, 18), (307, 3, 14), (324, -1, 13),
                    (401, 29, 12), (421, 20, 25)]:
        bush(x, y, r, LIGHT if x%2 else GREEN)
    rock(169, 39, 23, 16, True)
    rock(85, 42, 30, 17, True)
    flowers(164, 45, 6, 9, 0)
    flowers(280, 36, 8, 11, 2)
    for x, y in [(165, 80), (157, 93), (253, 88), (382, 93), (50, 85)]:
        rock(x, y+7, 27, 16, True)
        bush(x-6, y+4, 12, GREEN)
        fern(x+9, y+7, 8, LIGHT)
    # One winding root descending the wall is visible between the steps and falls.
    branch(((218, 26), (196, 69), (239, 78), (211, 97)), 10, 2)
    branch(((218, 38), (245, 58), (205, 62), (263, 95)), 9, 2)
    branch(((208, 27), (176, 33), (206, 63), (166, 73)), 7, 1)
    tree(221, 25, .72)
    canopy(216, -18, 67)
    fern(195, 45, 11, LIGHT)
    flowers(205, 42, 5, 10, 1)
    bush(190, 92, 16, GREEN)
    fern(199, 101, 14, LIGHT)
    flowers(188, 100, 9, 13, 0)
    bush(243, 90, 12, LIGHT)
    flowers(251, 96, 6, 10, 2)
    mushroom(265, 100, 6)
    mushroom(258, 102, 4)
    # Deep trees by the bank. The splash remains visible through the branches.
    tree(12, 105, .87, -1)
    bush(23, 106, 20, SHADE)
    bush(34, 110, 13, LIGHT)
    fern(47, 114, 14, GREEN)
    flowers(31, 119, 7, 12, 2)
    rock(46, 123, 22, 11, True)
    fern(51, 124, 8, GLOW)
    canopy(29, 22, 59, True)
    vine(59, 40, 32, True, True)
    vine(72, 36, 22, False)
    bush(3, 5, 28, DEEP)
    bush(82, 15, 19, BLOOM)
    # The largest tree. Roots and leaves sandwich the hanging trail lamp.
    for x, y, r in [(370, 93, 11), (383, 114, 12), (479, 127, 24), (355, 124, 10)]:
        bush(x, y, r, SHADE)
        fern(x-5, y+5, 9, LIGHT)
    tree(451, 152, 1.12, 1, True)
    canopy(464, 6, 87)
    bush(400, 29, 22, GREEN)
    bush(414, 45, 23, LIGHT)
    bush(461, 51, 29, SHADE)
    vine(407, 41, 49, False, True)
    vine(397, 49, 25, True)
    vine(450, 43, 47)
    flowers(417, 164, 8, 12, 0)
    mushroom(411, 175, 7)
    mushroom(420, 178, 4)
    mushroom(402, 174, 4)
    fern(435, 181, 12, LIGHT)
    bush(467, 170, 20, GREEN)
    # Small sunlit clearings and broken rocks.
    for x, y, w, h in [(80, 211, 35, 22), (100, 209, 21, 14), (70, 220, 20, 13),
                       (340, 174, 34, 23), (357, 175, 17, 12), (303, 203, 21, 12),
                       (39, 173, 13, 9), (233, 232, 33, 19), (248, 237, 22, 14)]:
        rock(x, y, w, h, w > 20)
        fern(x-6, y+2, 8, LIGHT)
    for x, y, r, ramp in [(6, 185, 19, DEEP), (65, 197, 17, GREEN),
                           (53, 201, 14, LIGHT), (99, 187, 10, LIGHT),
                           (28, 231, 29, SHADE), (334, 147, 14, GREEN),
                           (367, 149, 15, LIGHT), (328, 159, 12, GLOW),
                           (267, 218, 15, GREEN), (260, 214, 10, GLOW),
                           (394, 210, 25, GREEN), (367, 215, 18, LIGHT),
                           (455, 211, 28, SHADE)]:
        bush(x, y, r, ramp)
        fern(x-r//2, y+r//2, r//2+3, LIGHT)
    for x, y, n, r, tone in [
        (98, 189, 7, 13, 0), (111, 215, 7, 9, 2), (127, 181, 4, 8, 1),
        (92, 229, 8, 11, 1), (69, 225, 5, 14, 0), (141, 166, 5, 8, 2),
        (307, 176, 7, 12, 2), (334, 157, 6, 10, 0), (360, 130, 9, 15, 1),
        (370, 157, 6, 9, 2), (277, 214, 9, 14, 1), (265, 200, 4, 8, 0),
        (378, 208, 7, 11, 0), (339, 203, 6, 9, 2), (222, 223, 6, 8, 2),
        (449, 205, 10, 17, 2), (304, 218, 5, 13, 0), (199, 247, 5, 7, 0)
    ]:
        flowers(x, y, n, r, tone)
    signpost(308, 154)
    fern(320, 159, 11, LIGHT)
    mushroom(323, 164, 5)
    mushroom(330, 165, 3)
    # Near canopy overlaps the lower shelf without masking the path.
    branch(((-10, 170), (36, 188), (32, 245), (95, 251)), 22, 4)
    branch(((11, 195), (31, 208), (92, 258), (119, 227)), 14, 1)
    canopy(8, 204, 59)
    canopy(28, 268, 76, dim=True)
    canopy(326, 277, 63, True)
    canopy(461, 267, 88, dim=True)
    bush(212, 265, 22, SHADE)
    fern(226, 272, 20, GREEN)
    bush(258, 273, 25, GREEN)
    bush(408, 246, 26, LIGHT)


# Light on the path is drawn with hard-edged pixel masks. Each shadow takes
# a surface one step down its own ramp, keeping the exact same forty swatches.
def relight(mask, changes):
    table = dict(zip(changes[0], changes[1]))
    colors = {rgba(a): rgba(b) for a, b in table.items()}
    layer = im.copy()
    layer.putdata([colors.get(c, c) for c in im.getdata()])
    im.paste(layer, mask=mask)


def forest_light():
    rng.seed(1614)
    dark = Image.new('1', im.size)
    shade = ImageDraw.Draw(dark)
    for x, y, u, v in [
        (104, 229, 39, 9), (137, 261, 57, 13), (163, 268, 53, 17),
        (170, 240, 13, 5), (378, 184, 41, 7), (421, 189, 37, 8),
        (342, 173, 28, 5), (234, 226, 27, 7), (53, 131, 35, 5),
        (4, 157, 23, 9), (143, 156, 25, 4), (351, 12, 42, 7),
        (310, 32, 23, 6), (376, 67, 28, 9), (284, 110, 24, 4)]:
        for _ in range(u*2):
            t = rng.uniform(-1, 1)
            a = round(x+u*t)
            b = round(y+rng.uniform(-v, v)-t*u*.2)
            w, h = rng.randint(3, 12), rng.randint(1, 4)
            shade.ellipse((a-w, b-h, a+w, b+h), 1)
    relight(dark, ((BUTTER, WHEAT, SAND, HONEY, LIME, GRASS, MOSS, LEAF, MINT, GEM),
                   (WHEAT, SAND, HONEY, CLAY, GRASS, MOSS, LEAF, TEAL, GEM, JADE)))
    light = Image.new('1', im.size)
    lit = ImageDraw.Draw(light)
    # Bands of sun on the water and a few scattered pools on the verge.
    for x, y, w in [(162, 0, 16), (185, 0, 5), (329, 0, 27), (368, 0, 7)]:
        lit.polygon([(x, y), (x+w, y), (x-88+w, 132), (x-90, 132)], 1)
    for x, y in [(71, 139), (327, 194), (256, 183), (278, 187), (168, 166),
                 (129, 219), (195, 116), (344, 91), (389, 168), (193, 209)]:
        for _ in range(14):
            a, b = x+rng.randint(-12, 12), y+rng.randint(-6, 6)
            lit.ellipse((a-5, b-1, a+4, b+1), 1)
    relight(light, ((WHEAT, SAND, HONEY, CLAY, WOOD, LEAF, MOSS, GRASS, JADE, GEM, MINT, ICE),
                    (BUTTER, WHEAT, SAND, HONEY, CLAY, MOSS, GRASS, LIME, GEM, MINT, ICE, MILK)))


def weather():
    rng.seed(185)
    for x, y, w, h in [(19, 131, 24, 13), (42, 127, 22, 11), (6, 133, 18, 7)]:
        rock(x, y, w, h, True)
        line(ICE, (x-w//2, y+1), (x+w//2, y+1))
    fern(27, 125, 11, GREEN)
    for x, y, w in [(97, 104, 17), (127, 99, 10), (122, 110, 29), (74, 115, 16)]:
        line(MILK, (x-w, y), (x+w, y))
        oval(x-w//2, y-1, x+w//2, y+1, MILK)
        line(ICE, (x+4, y+1), (x+w+9, y+1))
    for i, (x, y) in enumerate([(45, 92), (74, 68), (91, 95), (59, 135),
                                (153, 73), (26, 155), (138, 121), (43, 49),
                                (232, 61), (271, 39), (362, 144), (423, 105),
                                (470, 151), (208, 191), (87, 199), (334, 212),
                                (401, 191), (69, 117)]):
        rain(x, y, i in (0, 1, 3, 4, 6, 8, 10, 11, 14))
    for x, y in [(91, 131), (107, 151), (134, 79), (30, 111), (68, 157), (142, 57),
                 (377, 80), (455, 111), (253, 72), (174, 89), (56, 189), (332, 131),
                 (212, 225), (118, 20), (353, 52), (412, 158), (383, 225)]:
        spark(x, y, MILK, 3 if x < 150 else 2)
    falling_leaves([(84, 78), (82, 129), (140, 94), (165, 60), (218, 78),
                    (267, 114), (282, 143), (355, 111), (115, 195), (137, 184),
                    (196, 197), (162, 231), (310, 98), (401, 133), (69, 215),
                    (321, 54), (389, 190), (277, 235)])
    for i in range(55):
        x, y = rng.randrange(W), rng.randrange(H)
        if y < 113 or x < 135 or x > 287:
            px(x, y, BUTTER)
            if i%3 == 0:
                px(x, y-1, SUN)


def minimap():
    x, y = 391, 9
    plate(x, y, x+79, y+62, AMBER, BUTTER, INK, 10)
    panel(x+4, y+4, x+75, y+58, 7, PINE)
    panel(x+7, y+7, x+72, y+55, 6, TEAL)
    # The spring and the two escarpments form landmarks for reading the trail.
    poly(MOSS, *shift(x, y, [(10, 25), (28, 21), (44, 24), (50, 17), (54, 7),
                              (64, 7), (55, 27), (68, 38), (50, 45), (41, 43),
                              (27, 55), (16, 54), (22, 44), (9, 37)]))
    for pts in [[(7, 17), (32, 19), (44, 17)], [(42, 49), (53, 44), (70, 47)]]:
        line(WOOD, *shift(x, y, pts), w=4)
        line(HONEY, *shift(x, y-1, pts), w=2)
    oval(x+8, y+24, x+28, y+36, JADE)
    oval(x+9, y+24, x+27, y+34, GEM)
    line(GEM, (x+20,y+25), (x+20,y+13), (x+23,y+6), w=4)
    line(ICE, (x+20,y+25), (x+20,y+17), w=2)
    line(MINT, (x+11, y+30), (x+19, y+30))
    for dx, dy in [(14, 11), (28, 10), (41, 11), (64, 18), (68, 27), (13, 44),
                   (32, 19), (55, 39), (58, 51), (66, 50), (60, 33), (10, 21)]:
        oval(x+dx-3, y+dy-2, x+dx+3, y+dy+4, PINE)
        oval(x+dx-3, y+dy-3, x+dx+2, y+dy+2, LEAF)
        line(GRASS, (x+dx-2, y+dy-2), (x+dx+1, y+dy-2))
    path = [(24, 56), (29, 43), (40, 34), (48, 31), (54, 16), (62, 6)]
    line(SAND, *shift(x, y, path), w=5)
    line(BUTTER, *shift(x, y, path), w=2)
    for i in range(3):
        a, b = x+49+i, y+24-i*3
        line(BARK, (a, b), (a+5, b))
    a, b = x+40, y+34
    # Facing down the path, to the right like the walker.
    pointer = (
        '##             ',
        '#w##           ',
        '#www##         ',
        ' #wffw##       ',
        ' #wfffww##     ',
        ' #wffrrrww##   ',
        '  #wfrrrrrww## ',
        ' #wrrrrrrrrrww#',
        ' #wrrrrwwwwwww#',
        '#wrwwww########',
        '#ww####        ',
        '###            ',
    )
    for j, row in enumerate(pointer):
        for i, c in enumerate(row):
            if c != ' ':
                px(a+i-6, b+j-6, {'#': INK, 'w': MILK, 'f': FLAME, 'r': RUST}[c])
    diamond(x+55, y+14, 4, 5, BARK)
    diamond(x+55, y+14, 3, 4, SUN)
    diamond(x+55, y+14, 1, 2, MILK)
    for a, b in ((40, 2), (40, 60), (2, 31), (77, 31)):
        diamond(x+a, y+b, 3, 3, INK)
        diamond(x+a, y+b, 2, 2, AMBER)
        px(x+a, y+b-1, MILK)


def field_hud():
    plate(9, 9, 142, 33)
    # The region seal is a rising drop among two leaves.
    leaf(24, 28, -9, -9, 3, JADE, GEM)
    leaf(26, 28, 9, -9, 3, LEAF, GRASS)
    oval(22, 14, 28, 20, MINT)
    poly(ICE, (22, 17), (28, 17), (25, 25))
    line(MILK, (23, 17), (24, 15), (26, 15))
    px(25, 27, MILK)
    label(41, 17, 'Rừng Mưa Ngược', MILK, True)
    minimap()
    plate(9, 222, 151, 259)
    portrait(15, 228, 0)
    label(48, 229, 'Cú La Bàn', MILK, True)
    label(143, 231, 'Cấp 2', SUN, align='right')
    label(48, 245, 'HP', BUD)
    health(64, 245, 108)
    label(143, 245, '42/42', MILK, align='right')
    plate(308, 235, 470, 259)
    for x, key, text in [(315, 'E', 'Đọc biển'), (399, 'M', 'Bản đồ')]:
        panel(x, 240, x+15, 254, 3, HONEY)
        panel(x, 240, x+15, 252, 3, BUTTER)
        label(x+8, 243, key, INK, align='center')
        label(x+21, 246, text, MILK)
    line(WOOD, (391, 242), (391, 252))


def field():
    terrain()
    forest()
    forest_light()
    weather()
    party()
    field_hud()


if __name__ == '__main__':
    cast()
    battle()
    battle_hud()
    finish('tran')
    field()
    finish('kham-pha')

