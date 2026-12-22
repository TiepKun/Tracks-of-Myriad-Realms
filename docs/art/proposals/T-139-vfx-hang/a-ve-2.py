"""T-139 A. Sóng tinh thể hồng và hai đòn Mẹ Rễ Ngược. Gỡ sau khung 8."""
import sys
from importlib import import_module
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))

from vfxlib import Frame, PAL, OUT, save_strip, check_strip

a = import_module('a-ve-1')  # Giữ đúng mặt cắt tinh thể, tia và giáp của bộ A.


def diamond(f, y, rx, ry):
    for s in (-1, 1):
        x = 15+s*rx
        f.line(x, y, 15, y-ry, 't3')
        f.line(x, y, 15, y+ry, 't5')
        f.px(x, y, 't6')


def wave(i, small):
    """Hai cánh gai tách ngang khỏi tâm ô. Đầu cánh đi trước, gai sau vỡ thành bụi."""
    f = Frame()
    k = .72 if small else 1
    r = (5, 7, 10, 12, 12, 12, 12, 12)[i]
    if i < 5:
        diamond(f, 15, round(k*r), round(k*(2, 3, 4, 5, 5)[i]))
    for s in (-1, 1):
        def p(x, y):
            return 15+s*round(k*x), 15+round(k*y)
        if i <= 5:
            x = (0, 1, 1, 2, 5, 8)[i]
            h = (0, -1, -1, 0, -1, -2)[i]
            a.crystal(f, *p(x, 0), s*k*(r-x), k*h, k*(1.7, 2.3, 2.6, 2.7, 2, 1.4)[i])
            if i:
                h = (4, 6, 8, 8, 7)[i-1]
                a.crystal(f, *p(x, -1), s*k*(r-x)*.72, -k*(h-1), k*(2 if i < 5 else 1.2))
            if 2 <= i <= 4 and not small:
                a.crystal(f, *p(x, 1), s*(r-x-2), 4, 1.5)
        if i == 0:
            a.star(f, *p(5, -3*s), 1)
        if 3 <= i <= 5:
            x, y = p((5, 8, 10)[i-3], 6)
            a.star(f, x, y, 1, True)
        if i >= 6:
            a.star(f, *p(r-1, i-9), 1)
            a.star(f, *p(8, i-13), 1, True)
            a.star(f, *p(6, 5), 1)
            if not small:
                a.star(f, *p(11, 4), 1 if i == 6 else 0, True)
    if 3 <= i <= 5 and not small:
        for s in (-1, 1):
            f.line(11, 15-4*s, 19, 15+4*s, 'l4')
    if 2 <= i <= 4:
        w = round(k*(5, 9, 11)[i-2])
        f.line(15-w, 15, 15+w, 15, 't6' if i < 4 else 'l4')
    a.star(f, 15, 15, round(k*(3, 2, 1, 2, 4, 3, 2, 0)[i]), 3 <= i <= 6)
    if small:
        dim = {PAL['t6']: PAL['t5'], PAL['l5']: PAL['l4'], PAL['t4']: PAL['t3']}
        f.g = {p: dim.get(c, c) for p, c in f.g.items()}
    return f


def dien_rong(t):
    i = round(t*7)
    return wave(i, False)


def dien_rong_phu(t):
    i = round(t*7)
    return wave(i, True)


def root(f, outer, inner):
    """Mép hứng sáng, thớ vỏ tím và bụng rễ đen."""
    ridge = [(.7*x+.3*u, .7*y+.3*v) for (x, y), (u, v) in zip(outer, inner)]
    f.poly(outer+inner[::-1], 'n1')
    f.poly(outer+ridge[::-1], 'n5')
    for path, c in [(inner, 't2'), (ridge, 'n6'), (outer, 't4')]:
        for p, q in zip(path, path[1:]):
            f.line(*p, *q, c)


def boss_dap_re(t):
    i = round(t*7)
    f = Frame()
    diamond(f, 21, (7, 8, 6, 5, 12, 12, 10, 6)[i], (3, 3, 2, 2, 5, 5, 3, 2)[i])
    # Chân ghim bên trái. Lưng rễ cuộn lên, mũi búa bổ đúng tâm dấu ngắm.
    if i <= 6:
        j = i%6
        back, belly, head = [
            ([(7,22),(6,19),(9,17),(12,18)], [(13,22),(11,20),(11,20),(12,20)], (10,19,4,-4)),
            ([(7,22),(4,16),(6,10),(11,7),(15,9)], [(13,22),(10,17),(11,15),(12,14),(13,13)], (13,10,4,3)),
            ([(7,22),(3,15),(5,7),(11,3),(18,4),(20,8)], [(13,22),(9,15),(11,11),(13,10),(14,10),(14,10)], (17,7,-2,6)),
            ([(7,22),(3,14),(6,6),(13,4),(19,7),(20,12)], [(13,22),(9,15),(11,11),(13,11),(14,13),(14,13)], (17,11,-2,6)),
            ([(7,22),(3,16),(5,10),(12,8),(19,12),(19,18)], [(13,22),(9,17),(10,16),(12,16),(13,19),(13,19)], (16,16,-1,6)),
            ([(7,22),(4,18),(6,13),(13,12),(18,15),(19,20)], [(13,22),(10,19),(11,18),(12,18),(13,20),(13,20)], (16,18,-1,4)),
        ][j]
        root(f, back, belly)
        x, y = back[2]
        a.crystal(f, x+2, y+2, -5, -5, 2)
        a.crystal(f, *head, 3.4 if j else 2)
    if i <= 3:
        a.star(f, 15, 21, (2, 2, 1, 3)[i], True)
        a.star(f, head[0]+head[2], head[1]+head[3], 1)
    if 3 <= i <= 4:
        for x in (14, 18, 21):
            f.line(x, 3+x%3, x-1, 7+(i-3)*6, 't5')
    if i >= 4:
        j = i-4
        for dx, dy in [(-12,-6), (-7,-13), (1,-18), (8,-14), (12,-5), (-10,4), (9,5)]:
            x = 15+round(dx*(.71, .95, 1, .95)[j])
            y = 21+round(dy*(.56, .91, 1, .8)[j])
            if i < 7:
                k = (.53, .42, .22)[j]
                a.crystal(f, x-dx*k, y-dy*k, dx*k, dy*k, (2.1, 2.3, 1.4)[j])
            else:
                a.star(f, x, y, 1, dx%2)
        if i <= 5:
            for s in (-1, 1):
                f.line(15, 21, 15+s*11, 14, 'l4')
                f.line(15, 21, 15+s*9, 21, 'l5')
        a.star(f, 15, 21, (6, 4, 2, 1)[j], True)
    return f


def boss_doi_giai_doan(t):
    i = round(t*7)
    f = Frame()
    if i < 5:
        diamond(f, 22, 9, 3)
        # Vòng rễ mọc từ dưới, hai ngọn khép trên đỉnh.
        for s in (-1, 1):
            n = i+2
            outer = [(15,25),(15+s*9,22),(15+s*11,15),(15+s*9,8),(15+s*5,5),(15,3)][:n]
            inner = [(15,22),(15+s*6,20),(15+s*8,15),(15+s*6,11),(15+s*3,8),(15,5)][:n]
            root(f, outer, inner)
            x, y = outer[-1]
            a.crystal(f, x-s, y+2, (2,1,-2,-4,0)[i]*s, (-6,-7,-6,-5,-3)[i], 2)
            if i >= 2:
                a.crystal(f, 15+s*9, 16, s*3, -6, 2)
    if i >= 4:
        r = (7, 10, 12, 12)[i-4]
        for s in (-1, 1):
            for d in (-1, 1):
                x, y = 15+s*(r+(s < 0)), 15+d*(r+(d < 0))
                if i < 7:
                    f.line(x, 15, 15, y, 'l5')
                    f.line(x-2*s, 15, 15, y-2*d, 't3')
                a.star(f, 15+s*(r-3), 15+d*(r-3), 2 if i == 5 else 1, True)
    if i:
        # Hai nửa giáp ghép lại trước khi sóng bung ra.
        plate = Frame()
        a.shield(plate, (3, 4, 6, 7, 8, 6, 4)[i-1], 0)
        gap = (4, 3, 1, 0, 0, 0, 0)[i-1]
        for (x, y), c in plate.g.items():
            f.g[x+(-gap if x < 15 else gap), y] = c
    a.star(f, 15, 15, (2, 1, 1, 2, 6, 3, 1, 1)[i], True)
    return f


if __name__ == '__main__':
    bright = {PAL[c] for c in ('t5', 't6', 'l4', 'l5')}
    for draw in (dien_rong, dien_rong_phu, boss_dap_re, boss_doi_giai_doan):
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
