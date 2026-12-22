"""T-139 A. Không lặp. Chỉ o-gai-dat giữ khung cuối khi ô còn gai."""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))

from vfxlib import Frame, PAL, OUT, save_strip, check_strip


def crystal(f, x, y, dx, dy, w):
    """Chân, vectơ đến đỉnh và bán kính mặt cắt."""
    length = (dx*dx + dy*dy)**.5
    u, v = -dy*w/length, dx*w/length
    tip = x+dx, y+dy
    left = x+.32*dx-u, y+.32*dy-v
    right = x+.32*dx+u, y+.32*dy+v
    keel = x+.19*dx, y+.19*dy
    base = x, y
    f.poly([tip, left, base, right], 't4')
    f.line(*right, *base, 't2')
    f.poly([tip, left, base, keel], 't5')
    f.line(*tip, *left, 't5')
    f.line(*tip, *keel, 't6')


def star(f, x, y, r, hot=False):
    edge, core = ('l4', 'l5') if hot else ('t5', 't6')
    f.line(x-r, y, x+r, y, edge)
    f.line(x, y-r, x, y+r, edge)
    f.disc(x, y, r//2, core)


def bed(f, h):
    f.ellipse(15, 22, 9, 2, 't2')
    f.ellipse(15, 22, 7, 1, 't5')
    for s in (-1, 1):
        crystal(f, 15+s*5, 22, s*4, -round(h*.68), 2.4)
    crystal(f, 15, 23, 1, -h, 3.6)
    for s in (-1, 1):
        crystal(f, 15+s*3, 24, s*2, -round(h*.42), 1.8)


def o_gai_dat(t):
    i = round(7*t)
    f = Frame()
    if i < 3:
        r = (6, 9, 12)[i]
        for s in (-1, 1):
            for d in (-1, 1):
                f.line(15+s*r, 22, 15, 22+d*min(5, r//2), 't5')
        star(f, 15, 22, 2)
    if i:
        bed(f, (0, 4, 9, 16, 14, 11, 10, 11)[i])
    if 2 <= i <= 5:
        for s in (-1, 1):
            star(f, 15+s*(i+5), 20-2*i+s, (1, 2, 1, 0)[i-2])
    return f


def o_gai_dam(t):
    i = round(7*t)
    f = Frame()
    bed(f, (11, 7, 17, 21, 20, 16, 13, 11)[i])
    if 1 <= i <= 6:
        r = (3, 7, 11, 12, 12, 12)[i-1]
        for s in (-1, 1):
            for d in (-1, 1):
                x, y = 15+s*r, 13+d*round(r*.72)
                k = (2, 6, 8, 5, 2, 0)[i-1]
                f.line(x, y, x-s*k, y-d*k*.72, 'l3')
                f.line(x, y, x-s*k*.6, y-d*k*.42, 'l5')
            star(f, 15+s*(r-1), 13+s, (1, 2, 2, 1, 1, 0)[i-1], True)
        if i <= 4:
            star(f, 15, 13, (1, 3, 5, 2)[i-1], True)
    return f


def o_gai_het(t):
    i = round(t*7)
    f = Frame()
    if i < 4:
        bed(f, (11, 9, 8, 4)[i])
    if i:
        for j, (dx, dy) in enumerate([(-11, 0), (-8, 4), (-5, -2),
                                       (0, 3), (4, -3), (8, 2), (11, -1)]):
            x = 15+round(dx*min(1, .22+i*.15))
            y = 21+dy-round((7-i)*(i+1)*(.43+.16*(j%3)))
            if i < 6:
                crystal(f, x, y, (j%3-1)*2, (-3, -6, -5, -4, -3)[i-1], (1, 2.3, 2, 1.5, 1.2)[i-1])
            else:
                star(f, x, y, 1+int(i == 6 and j in (1, 4)))
    return f


def shield(f, r, crack):
    def p(a, b):
        return 15+round(a*r), 15+round(b*r)
    top, bottom = p(0, -1), p(0, 1)
    for s in (-1, 1):
        a, b = p(s, -.55), p(.8*s, .4)
        mid = p(0, -.18)
        f.poly([top, a, b, bottom], 't5' if s < 0 else 't4')
        f.poly([top, a, mid], 't6' if s < 0 else 't5')
        f.line(*b, *bottom, 't2')
        f.line(*a, *mid, 't6')
    f.line(*top, *bottom, 't6')
    if crack:
        for path in [[top, (13, 12), (16, 13), (14, 16), (17, 18), bottom],
                     [p(-1, -.55), (11, 16), (14, 16)],
                     [(16, 13), (20, 14), p(1, -.55)]]:
            for a, b in zip(path, path[1:]):
                f.line(*a, *b, 'n0')
                if crack == 2:
                    f.line(a[0]-1, a[1], b[0]-1, b[1], 'l5')


def vo_giap(t):
    i = round(t*7)
    f = Frame()
    if i < 3:
        shield(f, 6+2*i, i)
        return f
    for dx, dy in [(-10,-6), (-3,-11), (6,-9), (11,-2),
                   (9,7), (2,11), (-7,9), (-11,2)]:
        a = (.28, .55, .75, .9, 1)[i-3]
        x, y = 15+round(dx*a), 15+round(dy*a)
        if i < 7:
            b = (.58, .47, .32, .18)[i-3]
            crystal(f, x, y, round(dx*b), round(dy*b), (8-i)*.59)
        else:
            f.px(x, y, 't6')
    r = (11, 8, 5, 3, 2)[i-3]
    if i < 5:
        for s in (-1, 1):
            f.line(15-r*.7, 15-s*r*.7, 15+r*.7, 15+s*r*.7, 'l3')
    star(f, 15, 15, r, True)
    if i >= 4:
        for s in (-1, 1):
            star(f, 15+s*6, 14+s*(i-3), 1+(i == 5), True)
    return f


def mat_giap(t):
    i = round(t*7)
    f = Frame()
    x, y = [(14,18), (13,19), (16,16), (19,12),
            (21,9), (22,8), (23,9), (24,12)][i]
    if i < 7:
        dx, dy = [(2,-7), (1,-8), (4,-9), (6,-6),
                  (6,-2), (5,2), (2,4)][i]
        crystal(f, x, y, dx, dy, (3, 3, 4, 4, 3, 2, 1.5)[i])
    if i < 2:
        star(f, 11-i, 13+i, 2)
    if 1 <= i <= 4:
        star(f, 14, 16, (1, 5, 3, 1)[i-1], True)
    if i >= 3:
        star(f, x-4, y+3, 2 if i < 7 else 1)
        star(f, x-1, y+6, 1)
    if i >= 5:
        star(f, x+1, y-3, 2)
        star(f, x-4, y-1, 1)
    if i == 7:
        star(f, x+2, y+2, 1)
    return f


if __name__ == '__main__':
    bright = {PAL[c] for c in ('t5', 't6', 'l4', 'l5')}
    for draw in (o_gai_dat, o_gai_dam, o_gai_het, vo_giap, mat_giap):
        sid = draw.__name__.replace('_', '-')
        frames = [draw(i/7) for i in range(8)]
        counts = []
        for i, f in enumerate(frames):
            f.outline('n0')
            counts.append(sum(c in bright for c in f.g.values()))
            assert counts[-1] >= 25, (sid, i, counts)
            assert all(1 <= x <= 28 and 1 <= y <= 28 for x, y in f.g), (sid, i)
            assert not i or f.g != frames[i-1].g
        save_strip('a', sid, frames)
        print(sid, check_strip(OUT / f'a-{sid}.png'), counts)
