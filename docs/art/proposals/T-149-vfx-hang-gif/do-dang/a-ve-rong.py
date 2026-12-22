"""T-149 A · Sóng tinh thể và hai đòn Mẹ Rễ Ngược. Chạy bằng python3 -B a-ve-rong.py."""
from math import hypot

from vfxlib import Frame, OUT, PAL, SPEC, check_strip, save_strip


def span(t, start, end):
    return max(0, min(1, (t - start) / (end - start)))


def out(t):
    return 1 - (1 - t)**2


def mix(a, b, t):
    return a + (b - a)*t


def between(a, b, t):
    return tuple(mix(x, y, t) for x, y in zip(a, b))


def flight(a, b, lift, t):
    """Hãm dần theo ngang, rơi theo parabol."""
    return round(mix(a[0], b[0], out(t))), round(mix(a[1], b[1], t) - 4*lift*t*(1-t))


# Giữ mặt cắt, sống sáng và thớ vỏ của T-139 A.
def crystal(f, x, y, dx, dy, w):
    length = hypot(dx, dy)
    u, v = -dy*w/length, dx*w/length
    tip, base = (x+dx, y+dy), (x, y)
    left = x+.32*dx-u, y+.32*dy-v
    right = x+.32*dx+u, y+.32*dy+v
    keel = x+.19*dx, y+.19*dy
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


def diamond(f, y, rx, ry, gap=0):
    """Sóng trên mặt ô. Khi tan, nét đứt từ giữa, chạy dần ra hai mép."""
    for s in (-1, 1):
        x = 15+s*rx
        for d, c in ((-1, 't3'), (1, 't5')):
            end = between((15, y+d*ry), (x, y), gap)
            f.line(x, y, *end, c)
        f.px(x, y, 't6')


def root(f, outer, inner):
    ridge = [between(a, b, .3) for a, b in zip(outer, inner)]
    f.poly(outer+inner[::-1], 'n1')
    f.poly(outer+ridge[::-1], 'n5')
    for path, c in [(inner, 't2'), (ridge, 'n6'), (outer, 't4')]:
        for a, b in zip(path, path[1:]):
            f.line(*a, *b, c)


DIM = {PAL['t6']: PAL['t5'], PAL['l5']: PAL['l4'], PAL['t4']: PAL['t3']}


def wave(i, n, small):
    """Neo (15, 18), tâm sáng cao hơn mặt ô 3 texel. Cả hai ô trúng ở khung 6."""
    f = Frame()
    k = .72 if small else 1
    # Dùng chung nhịp lấy đà. Ô phụ chỉ có 6 khung dư âm thay vì 10.
    t = i if i <= 5 else 5 + 10*span(i, 5, n-1)
    spread = out(span(t, 2, 6))
    split = span(t, 5, 11)
    radius = (3, 5, 3)[i] if i < 3 else 3 + 9*spread
    if t <= 9:
        diamond(f, 15, round(k*radius), round(k*(1+4*spread)) if i != 1 else 2,
                span(t, 6, 9.5)**2)

    for s in (-1, 1):
        def p(x, y):
            return 15+s*round(k*x), 15+round(k*y)

        if i < 3:
            star(f, *p(5-i, -s*(3-i)), int(i == 1))
        if 2 <= t <= 11:
            # Chân các lưỡi tinh thể chỉ tách ra sau va chạm.
            base = .7*spread + 9.1*split**1.5
            w = k*(1.1 + 1.6*spread - 1.6*split**2)
            reach = k*(radius-base)
            crystal(f, *p(base, 0), s*reach, -k*(1-spread+2*split**2), w)
            if t >= 3:
                h = 1+7*spread - 2*split**3
                crystal(f, *p(base, -1-2*split**2), s*reach*.72,
                        -k*(h-1-2*split**2), w*.77)
            if not small and 4 <= t < 10:
                crystal(f, *p(base, 1), s*reach*.8, 4-2*split, w*.58)

        # Hạt vàng ở chân cánh đi trước, hai mũi tinh thể vỡ muộn hơn.
        sparks = [(5, (3, 5), (11, 8), 1.6, True),
                  (10, (10, -6), (9, -2), 2.7, True),
                  (11, (11, -1), (11, 3), 1.8, False)]
        if not small:
            sparks.append((9, (8, 4), (7, 8), 2, False))
        for j, (start, a, b, lift, hot) in enumerate(sparks):
            end = (13.3, 15.5, 15.4, 14)[j] + .35*s*(-1)**j
            if start <= t <= end:
                u = span(t, start, end)
                x, y = p(*flight(a, b, lift, u))
                if u < .76:
                    star(f, x, y, 1, hot)
                else:
                    f.px(x, y, 'l4' if hot else 't4')

    if 4 <= t < 9:
        w = round(k*(radius-1))
        f.line(15-w, 15, 15+w, 15, 't6' if t < 6 else 'l4')
    if not small and 5 <= t < 10:
        w = round(4*(1-span(t, 7, 10)**2))
        for s in (-1, 1):
            f.line(15-w, 15-s*w, 15+w, 15+s*w, 'l4')
    if t < 13:
        r = (1, 2, 1, 2, 2)[i] if i < 5 else round(5*(1-span(t, 5, 12))**1.3)
        star(f, 15, 15-int(i == 6), round(k*r), i >= 5)
    if small:
        f.g = {p: DIM.get(c, c) for p, c in f.g.items()}
    return f


# Chân rễ ghim ở (7,22)..(13,22). Các tư thế có cùng số đốt để uốn cả
# sống lẫn bụng rễ. Sau hai đường biên là chân và mũi búa, độ rộng, gai lưng.
POSES = {
    1: ([(7,22),(7,21),(8,20),(9,20),(10,20),(11,20)],
        [(13,22),(12,22),(11,22),(11,22),(11,21),(11,21)], (10,21,12,19,1.2,0)),
    2: ([(7,22),(6,19),(8,16),(10,16),(12,17),(12,18)],
        [(13,22),(11,21),(10,20),(11,20),(12,20),(12,20)], (10,19,15,15,2,3)),
    3: ([(7,22),(4,16),(6,10),(11,7),(14,8),(15,9)],
        [(13,22),(10,17),(11,15),(12,14),(13,13),(13,13)], (13,10,18,13,2.8,5)),
    5: ([(7,22),(3,15),(5,7),(11,3),(18,4),(20,7)],
        [(13,22),(9,15),(11,11),(13,10),(14,9),(14,9)], (17,6,16,11,3.4,5)),
    6: ([(7,22),(3,14),(5,6),(12,3),(19,5),(20,9)],
        [(13,22),(9,15),(11,11),(13,10),(14,11),(14,11)], (17,8,15,13,3.4,5)),
    8: ([(7,22),(3,16),(5,10),(12,8),(19,12),(19,18)],
        [(13,22),(9,17),(10,16),(12,16),(13,19),(13,19)], (16,16,15,22,3.4,5)),
    9: ([(7,22),(4,18),(6,13),(13,12),(18,15),(19,20)],
        [(13,22),(10,19),(11,18),(12,18),(13,20),(13,20)], (16,18,15,22,3.4,5)),
    11: ([(7,22),(5,19),(7,14),(11,13),(15,15),(17,18)],
         [(13,22),(10,20),(11,18),(12,18),(13,20),(13,20)], (15,17,15,21,2.6,4)),
    13: ([(7,22),(7,21),(8,20),(10,20),(12,21),(13,22)],
         [(13,22),(12,22),(11,22),(11,22),(12,22),(13,22)], (12,21,14,21,1,2)),
}


def hammer(f, i):
    lo = max(k for k in POSES if k <= i)
    hi = min(k for k in POSES if k >= i)
    u = span(i, lo, hi) if hi != lo else 0
    if lo == 6:
        u = u**1.5  # tăng tốc khi bổ xuống
    back, belly, head = POSES[lo]
    back2, belly2, head2 = POSES[hi]
    back = [between(a, b, u) for a, b in zip(back, back2)]
    belly = [between(a, b, u) for a, b in zip(belly, belly2)]
    root(f, back, belly)
    x, y, tx, ty, w, thorn = between(head, head2, u)
    bx, by = back[2]
    if thorn:
        crystal(f, bx+2, by+2, -thorn, -thorn, thorn*.4)
    crystal(f, x, y, tx-x, ty-y, w)
    if i < 8:
        star(f, round(tx), round(ty), int(i > 1))


def slam_wave(f, i):
    # Điểm rơi, độ vồng và độ trễ riêng cho từng mảnh, kể cả hai mảnh sát đất.
    for dx, dy, lift, delay in [(-12,-2,5,.1), (-7,-7,9,.4), (1,-11,12,0),
                                 (8,-9,9,.2), (12,-1,4.5,.45), (-10,4,.6,.6), (9,5,.8,.3)]:
        t = span(i, 7+delay, 15+delay)
        x, y = flight((15, 21), (15+dx, 21+dy), lift, t)
        if t < .77:
            length = .72*(1-t*t)
            vx, vy = (x-15)*length, (y-21)*length
            crystal(f, x-vx, y-vy, vx, vy, 2.4-1.9*t*t)
        elif t < .91:
            star(f, x, y, int(abs(dx) < 12), dx % 2)
        elif dy < 0:
            f.px(x, y, 'l4' if dx % 2 else 't4')
    if i <= 10:
        for s in (-1, 1):
            for dx, dy, c in ((11, -7, 'l4'), (9, 0, 'l5')):
                a, b = (0, .78) if i == 8 else (.32*(i-8), 1)
                f.line(15+s*dx*a, 21+dy*a, 15+s*dx*b, 21+dy*b, c)
    if i < 14:
        star(f, 15, 21-int(i == 9), (6, 5, 3, 2, 1, 1)[i-8], True)


def boss_dap_re(i):
    """Neo (15, 20). Vệt ngắm co trước cú đập, lan xa rồi đứt thành sóng."""
    f = Frame()
    if i < 14:
        r = (3, 5, 7, 8, 8, 7, 6, 5, 9, 12, 12, 12, 12, 12)[i]
        diamond(f, 21, r, round(.4*r), span(i, 10, 14)**2)
    if 1 <= i <= 13:
        hammer(f, i)
    if i < 8:
        star(f, 15, 21, (1, 1, 2, 2, 1, 1, 2, 3)[i], True)
    if 6 <= i <= 8:
        for x in (14, 18, 21):
            y = 3+x%3
            f.line(x, y+(i-6)**2, x-1, y+1+(i-6)*5, 't5')
    if i >= 8:
        slam_wave(f, i)
    return f


def shield(f, radius, gap):
    """Hai nửa giáp kết tinh từ ngoài vào, chung một sống sáng khi ghép kín."""
    top, bottom = (15, 15-radius), (15, 15+radius)
    mid = 15, 15-round(.18*radius)
    plate = Frame()
    for s in (-1, 1):
        a = 15+s*radius, 15-round(.55*radius)
        b = 15+s*round(.8*radius), 15+round(.4*radius)
        plate.poly([top, a, b, bottom], 't5' if s < 0 else 't4')
        plate.poly([top, a, mid], 't6' if s < 0 else 't5')
        plate.line(*b, *bottom, 't2')
        plate.line(*a, *mid, 't6')
    plate.line(*top, *bottom, 't6')
    for (x, y), c in plate.g.items():
        f.g[x+(-gap if x < 15 else gap), y] = c


def crown(f, i):
    # Mỗi ngọn đi dọc nửa vòng rễ. Nội suy cả đốt đang mọc lẫn mũi tinh thể.
    outer = [(0,25), (9,22), (11,15), (9,8), (5,5), (0,3)]
    inner = [(0,22), (6,20), (8,15), (6,11), (3,8), (0,5)]
    tips = [(0,23), (10,18), (11,10), (6,4), (0,2), (0,2)]
    growth = (0, .46, 1, 1.65, 2.4, 3.15, 4, 4.65, 5, 5, 5)[i]
    j = min(4, int(growth))
    t = growth-j
    fade = span(i, 8, 10)
    for s in (-1, 1):
        def point(p):
            return 15+s*p[0], p[1]

        def branch(path):
            end = between(path[j], path[j+1], t)
            return [point(p) for p in path[:j+1]+[end]]

        back, belly = branch(outer), branch(inner)
        belly = [between(a, b, fade**2) for a, b in zip(belly, back)]
        root(f, back, belly)
        if i < 10:
            x, y = back[-1]
            tx, ty = point(between(tips[j], tips[j+1], t))
            crystal(f, x-s, y+2, tx-x+s, ty-y-2, 2-fade)
            if i >= 4:
                k = out(span(i, 3, 6))*(1-fade)
                crystal(f, 15+s*9, 16, s*3*k, -6*k, 2*k)


def nova(f, i):
    """Sóng hình thoi hai màu. Bốn tia lửa rời vòng sáng lệch nhịp."""
    r = round(7+5*out(span(i, 8, 12)))
    gap = .5*span(i, 11, 14)**2
    for s in (-1, 1):
        for d in (-1, 1):
            if i < 14:
                for radius, c in ((r, 'l5'), (r-2, 't3')):
                    a = 15+s*radius, 15
                    b = 15, 15+d*radius
                    f.line(*between(a, b, gap), *between(b, a, gap), c)
            t = span(i, 8, 15+.35*s*d)
            x, y = flight((15+s*4, 15+d*4), (15+s*10, 17+d*9), 2.6, t)
            if i <= 13:
                star(f, x, y, 1+int(i in (10, 11)), True)
            elif i == 14 or s == d:
                f.px(x, y, 'l4')


def boss_doi_giai_doan(i):
    """Neo giữa thân boss (15, 15). Vòng rễ khép kín khi hai nửa giáp chạm nhau."""
    f = Frame()
    if i <= 9:
        diamond(f, 22, round(2+7*out(span(i, 0, 3))), min(3, i+1))
    if 1 <= i <= 10:
        crown(f, i)
    if i >= 8:
        nova(f, i)
    if 2 <= i < 15:
        r = (1, 3, 4, 5, 6, 6, 7, 8, 8, 7, 6, 4, 2)[i-2]
        gap = (5, 4, 3, 2, 1, 1)[i-2] if i < 8 else 0
        shield(f, r, gap)
    r = (1, 2, 2, 1, 1, 2, 3, 2, 6, 5, 3, 2, 1, 1, 1, 0)[i]
    star(f, 15, 15-int(i == 9), r, i < 14)
    return f


if __name__ == '__main__':
    for sid, draw in [('dien-rong', lambda i: wave(i, n, False)),
                      ('dien-rong-phu', lambda i: wave(i, n, True)),
                      ('boss-dap-re', boss_dap_re),
                      ('boss-doi-giai-doan', boss_doi_giai_doan)]:
        n = SPEC[sid][0]
        frames = []
        for i in range(n):
            f = draw(i)
            f.outline('n0')
            assert all(1 <= x <= 28 and 1 <= y <= 28 for x, y in f.g), (sid, i)
            assert not frames or f.g != frames[-1].g, (sid, i)
            frames.append(f)
        save_strip('a', sid, frames)
        check_strip(OUT / f'a-{sid}.png', n)
