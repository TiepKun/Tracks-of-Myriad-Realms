"""T-139 B. Lưỡi gai và rễ than đỏ, chấm ngọc ở đầu tinh thể. Không lặp."""
import sys
from importlib import import_module
from math import cos, sin, tau
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))

from vfxlib import Frame, OUT, PAL, save_strip, check_strip

b = import_module('b-ve-1')


def sweep(i, small):
    """Gai nghiêng theo chiều quét. Sống lưỡi cong lướt qua giữa ô."""
    f = Frame()
    k = .72 if small else 1
    if i < 7:
        left = (-5, -9, -12, -12, -11, -6, 2)[i]
        right = (2, 3, 6, 10, 12, 12, 12)[i]
        lo, hi = round(left*k), round(right*k)

        def arc(x):
            return 15+round(3*k-x*x/(18*k))

        # Các gai trượt sang phải trên cùng một cung.
        if i < 6:
            for j in range(2 if small else 3):
                x = hi-round((4+6*j)*k)
                if x < lo:
                    break
                h = (5, 6, 7, 9, 8, 6)[i]-j
                b.crystal(f, 15+x, arc(x), 15+x+round(k*4), arc(x)-round(k*h), k*2.3)
        for x in range(lo, hi+1):
            y = arc(x)
            w = min(hi-x, x-lo, round(k*(2, 2, 3, 3, 3, 2, 1)[i]))
            f.rect(15+x, y-w, 15+x, y+w, 'l1')
            if w >= 2:
                f.rect(15+x, y-w+1, 15+x, y+w-1, 'l3')
            f.px(15+x, y, 'l5')
            if w:
                f.px(15+x, y-1, 'l4')
            if not small and 2 <= i <= 4 and -10 <= x <= 3:
                f.px(15+x, y+5, 'l2')
        b.flash(f, 15, 15, round(k*(3, 2, 1, 3, 5, 3, 1)[i]))
    if i == 0:
        b.flash(f, 15+round(k*6), 16, 1)
        b.flash(f, 15-round(k*5), 12, 1)
    if i >= 4:
        for j, (dx, dy) in enumerate([(-11,-4), (-5,-9), (5,-8), (10,-3), (8,6), (-6,7)]):
            reach = (.45, .78, .97, 1)[i-4]*k
            x, y = 15+round(dx*reach), 15+round(dy*reach)
            if i <= 5:
                f.line(x, y, x-dx*.28*k, y-dy*.28*k, 'l3')
                f.px(x, y, 'l5')
            else:
                b.flash(f, x, y+(i-6), 1 if small or i == 7 else 1+j%2)
                if not small:
                    f.px(x-1, y+3, 'l2')
    if small:
        dim = {PAL['l1']: PAL['l0'], PAL['l3']: PAL['l2'], PAL['l5']: PAL['l4']}
        f.g = {p: dim.get(c, c) for p, c in f.g.items()}
    return f


def dien_rong(t):
    i = round(t*7)
    return sweep(i, False)


def dien_rong_phu(t):
    i = round(t*7)
    return sweep(i, True)


def path(f, pts, c):
    for p, q in zip(pts, pts[1:]):
        f.line(*p, *q, c)


def hammer(f, i):
    """Hai nhánh chống nâng khối rễ nhọn. Lõi rễ lao thẳng dọc trục giữa."""
    y = (17, 11, 5, 6, 12, 16, 19)[i]
    w = (5, 8, 10, 10, 11, 10, 6)[i]
    h = (4, 7, 9, 11, 10, 6, 3)[i]
    # Hai nhánh siết lệch nhau khi lấy đà, cùng ép xuống ở khung chạm đất.
    twist = (0, 2, 2, -1, 0, 0, 0)[i]
    for s in (-1, 1):
        def p(x, v):
            return 15+s*round(w*x), y+round((22-y)*v+s*twist*(1-v)*x)

        back = [p(.18,1), p(.8,.88), p(1,.57), p(.79,.3),
                p(.98,-.05), p(.52,.02), p(0,0)]
        inner = [p(.18,.94), p(.5,.7), p(.44,.54), p(.22,.34), p(0,.3)]
        f.poly(back+inner[::-1], 'n1')
        path(f, back, 'l2')
        path(f, inner, 'l1')
        path(f, [p(.35,.89), p(.84,.65), p(.58,.34), p(.84,.02)], 'n6')
        path(f, [p(.82,.19), p(.98,-.05), p(.6,.02)], 'l4')
        if 1 <= i <= 4:
            x, v = p(.8,.6)
            b.crystal(f, x, v, x+3*s, v-4, 1.6)
    for s in (-1, 1):
        edge = [(15,y-2), (15+s*(w//2+1),y+s*twist), (15+s*(w//2),y+h//2),
                (15+s*2,y+h-1), (15,y+h)]
        f.poly(edge, 'n1')
        path(f, edge, 'l3')
    if 1 <= i <= 4:
        path(f, [(10,y+1-twist), (14,y+h//2), (19,y+h//2+1)], 'n6')
        path(f, [(19,y+twist), (13,y+h//3), (16,y+h//2)], 'l2')
    b.crystal(f, 15, y+h//2, 15, y+h, max(1, h*.22))


def boss_dap_re(t):
    i = round(t*7)
    f = Frame()
    if i < 4:
        b.floor(f, (6, 8, 7, 6)[i])
    else:
        r = (9, 12, 12, 9)[i-4]
        h = (4, 5, 3, 2)[i-4]
        f.ellipse(15, 21, r, h, 'l1', True)
        f.ellipse(15, 21, r-1, h-1, 'l4', True)
    if i < 7:
        hammer(f, i)
    if i < 4:
        b.flash(f, 15, 22, (2, 2, 3, 2)[i])
    if 3 <= i <= 4:
        for s in (-1, 1):
            for x in (3, 7):
                f.line(15+s*x, x-1, 15+s*x, x+1+(i-3)*4, 'l3')
                f.line(15+s*x, x, 15+s*x, x+1+(i-3)*3, 'l5')
    if i >= 4:
        j = i-4
        for dx, dy in [(-12,-3), (-10,-11), (-5,-17), (3,-18), (9,-13), (12,-5)]:
            x = 15+round(dx*(.7, 1, 1, .92)[j])
            y = 22+round(dy*(.35, .95, 1, .8)[j])
            if i < 7:
                k = (.34, .46, .19)[j]
                b.crystal(f, x-k*dx, y-k*dy, x, y, (2.5, 2.2, 1.4)[j])
            else:
                b.flash(f, x, y, 1)
        if i <= 5:
            f.disc(15, 21, 8-i, 'l4')
            f.line(4, 21, 26, 21, 'l5')
        b.flash(f, 15, 21, (6, 4, 2, 1)[j])
    return f


def root_ring(f, i):
    """Ba rễ cuộn cùng chiều. Vòng ở chân boss dựng dần lên quanh thân."""
    y = (22, 19, 16, 15, 15)[i]
    rx, ry = (9, 10, 11, 11, 12)[i], (3, 6, 9, 11, 12)[i]
    for j in range(3):
        start = tau*(j/3+i*.065)

        def curl(d, k):
            a = start+d*tau/36
            return 15+rx*k*cos(a), y+ry*k*sin(a)

        outer = [curl(d, .72+.028*d) for d in range(11)]
        inner = [curl(d, .45+.033*d) for d in range(11)]
        f.poly(outer+inner[::-1], 'n1')
        path(f, outer, 'l2')
        path(f, inner, 'l1')
        path(f, [curl(d,.59+.03*d) for d in range(2,9)], 'n6')
        b.crystal(f, *curl(8,.85), *curl(12,1.04), 1.7)


def armor(f, r):
    """Giáp hai sừng như đầu dải vỡ giáp B, liền sống giữa."""
    def p(x, y):
        return 15+x*r, 15+y*r
    for s in (-1, 1):
        edge = [p(0,-1), p(s,-.56), p(.73*s,.43), p(0,1)]
        f.poly(edge, 'l3' if s < 0 else 'l2')
        f.line(*edge[0], *edge[1], 'l5')
        f.line(*edge[1], *edge[2], 'v1')
        f.line(*edge[2], *edge[3], 'l4')
        b.crystal(f, *p(s*.45,.18), *p(s*1.25,-.93), r*.28)
    b.crystal(f, *p(0,.65), *p(0,-.71), r*.37)


def boss_doi_giai_doan(t):
    i = round(t*7)
    f = Frame()
    if i < 5:
        root_ring(f, i)
    if i >= 4:
        # Xung lửa tròn lan ra từ giáp rồi tách thành các tàn lửa.
        r = (7, 10, 12.5, 12.5)[i-4]
        if i < 7:
            f.ellipse(14.5, 14.5, r, r, 'l2', True)
            f.ellipse(14.5, 14.5, r-1, r-1, 'l4', True)
            f.ellipse(14.5, 14.5, r-2, r-2, 'l5', True)
        for j in range(8):
            a = tau*(j/8+i*.025)
            x, y = 14.5+(r-1)*cos(a), 14.5+(r-1)*sin(a)
            b.flash(f, round(x), round(y), 1+(i == 5))
    if i >= 2:
        armor(f, (2, 4, 6, 8, 6, 4)[i-2])
    if i <= 5:
        b.flash(f, 15, (22, 19, 16, 15, 15, 15)[i], (3, 4, 2, 1, 3, 6)[i])
    return f


if __name__ == '__main__':
    for draw in (dien_rong, dien_rong_phu, boss_dap_re, boss_doi_giai_doan):
        sid = draw.__name__.replace('_', '-')
        frames = []
        counts = []
        for i in range(8):
            f = draw(i/7)
            counts.append(sum(max(c[:3]) >= 200 for c in f.g.values()))
            f.outline('n0')
            assert all(1 <= min(p) and max(p) <= 28 for p in f.g), (sid, i)
            assert not frames or frames[-1].g != f.g
            frames.append(f)
        print(sid, counts)
        assert min(counts) >= 25
        save_strip('b', sid, frames)
        print('check_strip', check_strip(OUT / f'b-{sid}.png'))
