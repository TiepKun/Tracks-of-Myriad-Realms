"""T-149 B · Ô Gai. Chạy bằng python3 -B b-ve-gai.py, chỉ giữ khung cuối dải đặt."""
from math import cos, hypot, sin

from vfxlib import Frame, OUT, PAL, SPEC, check_strip, save_strip


X, Y = 15, 22


def ease(i, start, end):
    t = max(0, min(1, (i - start) / (end - start)))
    return t * t * (3 - 2 * t)


def arc(t, x, y, dx, lift, drop):
    """Quỹ đạo từ (x, y) đến (x + dx, y + drop), chậm dần theo chiều ngang."""
    return x + dx * t * (1.5 - .5 * t), y + drop * t - 4 * lift * t * (1 - t)


def flash(f, x, y, r):
    for d in range(-r, r + 1):
        c = 'l5' if abs(d) < r * .65 else 'l4'
        f.px(x + d, y, c)
        f.px(x, y + d, c)
    if r >= 3:
        f.disc(x, y, r * .44, 'v2')


def red_glow(f):
    """Hắt đỏ hai bên và dưới mặt nóng, chừa chỗ cho viền n0."""
    for (x, y), color in list(f.g.items()):
        if color in (PAL['l0'], PAL['l1']):
            continue
        for u, v in ((x - 1, y), (x + 1, y), (x, y + 1)):
            if 2 <= u <= 27 and 2 <= v <= 27:
                f.g.setdefault((u, v), PAL['l0'])


def crystal(f, x, y, u, v, w):
    """Hai mặt cam đỏ, sống vàng và chóp ngọc của gai B trong T-139."""
    dx, dy = u - x, v - y
    scale = w / hypot(dx, dy)

    def point(t, side=0):
        return x + t * dx - side * dy * scale, y + t * dy + side * dx * scale

    base, tip = (x, y), (u, v)
    for s, edge, face in [(-1, 'l3', 'l4'), (1, 'l2', 'l3')]:
        shoulder = point(.24, s)
        f.poly([base, shoulder, tip], edge)
        f.line(*shoulder, *tip, edge)
        f.poly([base, point(.31, s * .63), point(.82)], face)
    f.line(*base, *point(.24, 1), 'l1')
    f.line(*base, *point(.87), 'l5')
    f.line(*point(.80), *tip, 'c2')
    f.px(*tip, 'c1')


def floor(f, r):
    """Hình thoi neo tại chân ô. Mép sau tối hơn mép trước."""
    for j in range(-r, r + 1):
        h = round((r - abs(j)) * .43)
        x = X + j
        f.px(x, Y - h, 'l2')
        f.px(x, Y + h, 'l4' if abs(j) % 5 < 3 else 'l3')
        if h > 1:
            f.px(x, Y - h + 1, 'l0')
            f.px(x, Y + h - 1, 'l2')
    f.line(X - r + 2, Y, X + r - 2, Y, 'l5')


def thorns(f, h, lean=0):
    # Hai gai bên mở theo chiều cao, hai gai nhỏ phía trước mọc sau.
    if h >= 2:
        k = min(1, h / 5)
        for s, ratio in [(-1, .61), (1, .72)]:
            crystal(f, X + s * round(5 * k), Y, X + s * round((6 + h * .27) * k),
                    Y - round(h * ratio), 2 * k)
    crystal(f, X, Y + 2, X + 1 + lean, Y - h, min(3.5, 1 + h * .21))
    if h > 4:
        k = min(1, (h - 4) / 3)
        for s in (-1, 1):
            crystal(f, X + s * 2, Y + 2, X + s * (2 + 4 * k),
                    Y + 1 - round(h * .32), 1.35 * k)


def o_gai_dat(i):
    f = Frame()
    # Tụ ở chân, vươn quá tầm rồi hạ về đúng dáng ô còn gai (r=10, h=9).
    settle = ease(i, 8, 12)
    r = (2, 4, 5, 4)[i] if i <= 3 else round(4 + 8 * ease(i, 2, 7) - 2 * settle)
    floor(f, r)
    if i >= 2:
        h = round(1 + 13 * ease(i, 3, 8) - 5 * settle)
        thorns(f, h, lean=int(i == 8))
    if 1 <= i <= 3:
        flash(f, X, Y - 1, i - 1)

    # Hai đốm sáng bật khỏi mép ô, lệch nhau một khung.
    for s, start in [(-1, 4), (1, 5)]:
        t = (i - start) / 7
        if 0 <= t <= 1:
            x, y = arc(t, X + 6 * s, Y - 2, 5 * s, 8 - s, -6)
            if t < .8:
                flash(f, x, y, round(2 * sin(t * 3.6)))
            else:
                f.px(x, y, 'l3' if t < 1 else 'l2')
    return f


def o_gai_dam(i):
    f = Frame()
    # Nén trong một nhịp. Gai giữa đi trước chớp va chạm, chân ô đứng yên.
    up, down = ease(i, 1, 5), ease(i, 5, 11)
    r = round(3 + 9 * ease(i, 1, 4) - 12 * ease(i, 6, 12))
    h = round(1 + 19 * up - 20 * down)
    if i == 0:
        r, h = 4, 2
    if r >= 2:
        floor(f, r)
    if h:
        thorns(f, h, lean=-int(i == 6))
    if i in (1, 2):
        flash(f, X, Y - 2, i)
    if 3 <= i <= 7:
        flash(f, X, Y - 8, (2, 6, 10, 7, 3)[i - 3])

    # Vệt ở hai bên ngắn dần khi gần đỉnh, sau đó rơi thành tàn lửa.
    for s in (-1, 1):
        for j in (0, 1):
            t = (i - 3 - .5 * j - .25 * s) / 6
            if 0 <= t <= 1:
                x, y = arc(t, X + s * (3 + 5 * j), 13 + 2 * j, 4 * s, 11.5, 3)
                if t < .5:
                    f.line(x, y, x - s, y + 4 * (1 - t), 'l4')
                f.px(x, y, 'v2' if t < .55 else 'l4' if t < .8 else 'l2')
    if i >= 10:
        for s in (-1, 0, 1):
            f.px(X + s * (i - 6), Y + i - 11 + s * s, 'l3' if i == 10 else 'l1')
    return f


def o_gai_het(i):
    f = Frame()
    # Bắt sáng từ chóp xuống sống của bộ gai đang đứng, rồi rút về chân.
    r = round(10 + 2 * ease(i, 2, 5) - 12 * ease(i, 6, 11.5))
    if r >= 2:
        floor(f, r)
    h = round(9 + ease(i, 2, 3) - 10 * ease(i, 3, 7))
    if h:
        thorns(f, h)
    if i == 0:
        f.g = {p: PAL['l4'] for p, c in f.g.items() if c in (PAL['c1'], PAL['c2'])}
    elif i == 1:
        lit = {PAL['c1'], PAL['c2'], PAL['l5'], PAL['l4']}
        f.g = {p: c for p, c in f.g.items() if c in lit}
    if 3 <= i <= 5:
        flash(f, X, Y - 3, (2, 4, 1)[i - 3])

    # Bảy mảnh văng khỏi các mặt gai. Mỗi mảnh có lúc tách, độ cao và độ xoay riêng.
    # Khung tách, x tương đối, y, x rơi tương đối, độ vồng, khung chạm đất.
    for start, dx, y0, end, lift, land in [
        (4, -8, 18, -12, 7, 12), (3.5, -5, 17, -8, 11, 13),
        (5, -3, 21, -4, 7, 12.5), (3, 1, 15, 0, 12.5, 13),
        (4, 3, 20, 4, 9, 13), (5, 6, 20, 8, 5, 11.5),
        (3.5, 8, 17, 12, 10.5, 13),
    ]:
        t = (i - start) / (land - start)
        if not 0 <= t <= 1:
            continue
        x, y = arc(t, X + dx, y0, end - dx, lift, Y + dx % 3 - y0)
        if t < .75:
            a = end * (.02 + .06 * t) - .2 * t
            d = 1 + 1.8 * sin(4 * t)
            u, v = d * sin(a), d * cos(a)
            crystal(f, x - u, y + v, x + u, y - v, d * .49)
        elif t < .88:
            flash(f, x, y, 1)
        else:
            f.px(x, y, 'l3' if t < 1 else 'l1')
    return f


if __name__ == '__main__':
    for draw in (o_gai_dat, o_gai_dam, o_gai_het):
        sid = draw.__name__.replace('_', '-')
        n = SPEC[sid][0]
        frames = []
        for i in range(n):
            f = draw(i)
            red_glow(f)
            f.outline('n0')
            assert all(1 <= x <= 28 and 1 <= y <= 28 for x, y in f.g), (sid, i)
            assert not frames or f.g != frames[-1].g, (sid, i)
            frames.append(f)
        save_strip('b', sid, frames)
        check_strip(OUT / f'b-{sid}.png', n)
