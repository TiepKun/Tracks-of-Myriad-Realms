"""T-149 · Hang Rễ Gai B. Mất giáp và vỡ giáp kèm choáng, neo (15, 15)."""
from math import cos, hypot, sin, tau

from vfxlib import Frame, OUT, SPEC, check_strip, save_strip


def ease_out(t):
    return 1 - (1 - min(1, max(0, t))) ** 2


def flash(f, x, y, r):
    x, y = round(x), round(y)
    for d in range(-r, r + 1):
        color = 'l5' if abs(d) < r * .65 else 'l4'
        f.px(x + d, y, color)
        f.px(x, y + d, color)
    if r >= 3:
        f.disc(x, y, r * .44, 'v2')


def crystal(f, x, y, u, v, w):
    """Mảnh hai mặt, sống sáng và đầu ngọc như giáp B của T-139."""
    dx, dy = u - x, v - y
    k = w / hypot(dx, dy)

    def p(t, side=0):
        return x + t * dx - dy * k * side, y + t * dy + dx * k * side

    for s, edge, face in [(-1, 'l3', 'l4'), (1, 'l2', 'l3')]:
        f.poly([p(0), p(.24, s), p(1)], edge)
        f.line(*p(.24, s), u, v, edge)
        f.poly([p(0), p(.31, s * .63), p(.82)], face)
    f.line(x, y, *p(.87), 'l5')
    f.line(*p(.80), u, v, 'c2')
    f.px(u, v, 'c1')


def mat_giap(i):
    f = Frame()
    # Tia văng ngược hướng bật, rơi lệch nhịp quanh điểm va chạm.
    for j, (vx, vy) in enumerate([(-1.6, .9), (-1.3, -1.3), (.7, 1.5)]):
        t = i - 2 - .25 * j
        if 0 < t < 5:
            d = 5 * ease_out(t / 5)
            u, v = 13 + vx * d, 16 + vy * d + .12 * t * t
            if t < 3:
                f.line(u, v, u - 1.5 * vx, v - 1.5 * vy, 'l3')
            f.px(u, v, ('l5', 'l4', 'l4', 'l3', 'l2')[int(t)])

    # Lùi lấy đà rồi bật lên theo parabol. Mảnh xoay qua đỉnh ở khung 8.
    if i < 2:
        x, y = [(14, 15), (13.5, 15.5)][i]
    else:
        x = 13 + 8 * ease_out((i - 2) / 9)
        y = 8 + .32 * (i - 7) ** 2
    if i <= 9:
        dx, dy, w = [
            (1, -2, 2), (.5, -3.5, 3), (-.5, -3, 3.3),
            (1.6, -5, 3.6), (3, -5.5, 4), (4.4, -4.5, 4),
            (5.2, -2.7, 3.5), (5, -1, 3), (4, 1, 2.3), (2, 1.5, 1.5),
        ][i]
        crystal(f, x - dx, y - dy, x + dx, y + dy, w)
    if 2 <= i <= 7:
        flash(f, 13 - (i == 3), 16, (1, 5, 4, 3, 2, 1)[i - 2])

    # Năm đốm tách khỏi mảnh giáp, vẫn mang vận tốc rơi của nó.
    if i >= 8:
        for j in range(5):
            t = i - 7 - .3 * (j % 3)
            a = tau * j / 5 + 2.4 + .13 * t
            r = 1 + 4.6 * ease_out(t / 4.5)
            u, v = x + r * cos(a), y + r * sin(a) + .08 * t * t
            if t < 3:
                flash(f, u, v, int(t >= .6))
            else:
                f.px(u, v, 'l3' if j % 2 else 'l2')
    if i <= 10:
        f.outline('l0')
    return f


def shield(f, i):
    # Hai sừng co lại một nhịp khi đường nứt chạy hết sống giữa.
    r = (2.5, 5, 7.2, 6.6, 8.8)[i]

    def p(x, y):
        return 15 + r * x, 15 + r * y + (i == 3)

    for s in (-1, 1):
        edge = [p(0, -1), p(s, -.56), p(.73 * s, .43), p(0, 1)]
        f.poly(edge, 'l3' if s < 0 else 'l2')
        for a, b, c in zip(edge, edge[1:], ('l5', 'v1', 'l4')):
            f.line(*a, *b, c)
        crystal(f, *p(s * .45, .18), *p(s * 1.25, -.93), r * .28)
    crystal(f, *p(0, .65), *p(0, -.71), r * .37)
    if i >= 2:
        crack = [p(0, -1), p(-.24, -.28), p(.21, 0), p(-.14, .26), p(.1, 1)]
        if i == 2:
            crack = crack[:3]
        for a, b in zip(crack, crack[1:]):
            f.line(*a, *b, 'n2')
            f.line(a[0] + 1, a[1], b[0] + 1, b[1], 'v2')
    if i == 4:
        for s in (-1, 1):
            f.line(15, 15, *p(s * .8, -.34), 'l5')
        flash(f, 15, 15, 3)


def fragments(f, i):
    """Tám mảnh bung thành vòng, chậm dần theo bán kính rồi chúi xuống."""
    for j in range(8):
        t = i - 5 + .24 * (j % 3 - 1)
        a = tau * j / 8 + .29 + .052 * t
        dx, dy = cos(a), sin(a)
        r = 8.5 + 3.3 * ease_out(t / 4) - j % 2
        x = 15 + dx * r
        y = 15 + dy * r + t * (.11 * t - .54)
        # Hai mảnh phía trên tàn trước để nhường chỗ cho vòng choáng.
        age = t + (max(0, t - 2) if j in (5, 6) else .6 * (j % 2))
        length = 6.35 - .24 * age * age
        if length >= 2:
            crystal(f, x - dx * length + dy, y - dy * length - dx,
                    x, y, length * .39)
        elif age < 5.3:
            flash(f, x, y, 1)
        elif age < 7:
            f.px(x, y, 'l3' if age < 6 else 'l2')


def stun(f, i):
    """Đốm sáng từ lõi bay lên rồi tách thành ba sao xoay trên đầu."""
    t = i - 8
    if t == 0:
        flash(f, 15, 12, 3)
        return
    spread = ease_out(t / 3.5)
    cy = 6.5 + 5.5 * (1 - ease_out(t / 3))

    def orbit(a):
        return (15 + 8 * spread * cos(a),
                cy + spread * (2.3 * sin(a) - 1.25 * cos(a)))

    # Cung phía sau tối hơn. Vệt ngắn dần khi sao tắt.
    angles = [tau * j / 3 + .46 * (t - 1) + 1.45 for j in range(3)]
    trail = (0, 0, 14, 16, 16, 14, 7, 2)[t]
    for a in angles:
        for k in range(trail, 0, -1):
            angle = a - .1 * k
            c = 'l1' if sin(angle) < 0 or t >= 6 else 'l2'
            f.px(*orbit(angle), c if k > 5 or t >= 6 else 'l3')
    for j, a in enumerate(angles):
        x, y = map(round, orbit(a))
        if t == 7:
            f.px(x, y, 'l3' if j else 'l4')
        else:
            size = 1 + (sin(a) > -.3) + (sin(a) > .65)
            size = max(1, size - (t in (1, 6)))
            if size == 3:
                f.disc(x, y, 1.5, 'l4')
            flash(f, x, y, size)


def vo_giap(i):
    f = Frame()
    if i < 5:
        shield(f, i)
    elif i <= 12:
        fragments(f, i)
    if 5 <= i <= 7:
        # Lõi lóe hai khung, lệch một texel ở nhịp giật.
        x = 15 - (i == 6)
        f.disc(x, 15, (7, 5, 2)[i - 5], 'l4')
        flash(f, x, 15, (10, 11, 6)[i - 5])
    if i <= 9:
        f.outline('l0')
    if i >= 8:
        stun(f, i)
    return f


if __name__ == '__main__':
    for sid, draw in [('mat-giap', mat_giap), ('vo-giap', vo_giap)]:
        n, ms, _ = SPEC[sid]
        frames = []
        for i in range(n):
            frame = draw(i)
            frame.outline('n0')
            assert all(1 <= x <= 28 and 1 <= y <= 28 for x, y in frame.g), (sid, i)
            assert not frames or frame.g != frames[-1].g, (sid, i)
            frames.append(frame)
        save_strip('b', sid, frames)
        check_strip(OUT / f'b-{sid}.png', n)
        print(f'{sid} · {n} khung × {ms} ms · OK')
