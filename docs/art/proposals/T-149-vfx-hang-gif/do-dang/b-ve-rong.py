"""T-149 B · Lưỡi gai cam đỏ, Dập Rễ và đổi giai đoạn. Chạy một lần mỗi dải."""
from math import atan2, cos, hypot, sin, tau

from vfxlib import Frame, OUT, PAL, SPEC, check_strip, save_strip


def phase(t, start, end):
    return max(0, min(1, (t - start) / (end - start)))


def ease_out(u):
    return u * (2 - u)


def smooth(u):
    return u * u * (3 - 2 * u)


def path(f, points, color):
    for a, b in zip(points, points[1:]):
        f.line(*a, *b, color)


# Tia chớp và hai mặt tinh thể của T-139 B, đầu lưỡi chấm ngọc.
def flash(f, x, y, r):
    for d in range(-r, r + 1):
        c = 'l5' if abs(d) < r * .65 else 'l4'
        f.px(x + d, y, c)
        f.px(x, y + d, c)
    if r >= 3:
        f.disc(x, y, r * .44, 'v2')


def crystal(f, x, y, u, v, width):
    dx, dy = u - x, v - y
    length = hypot(dx, dy)
    if length < 1:
        f.px(u, v, 'l4')
        return
    a, b = -dy * width / length, dx * width / length

    def point(t, side=0):
        return x + t * dx + a * side, y + t * dy + b * side

    for s, edge, face in [(-1, 'l3', 'l4'), (1, 'l2', 'l3')]:
        shoulder = point(.24, s)
        f.poly([(x, y), shoulder, (u, v)], edge)
        f.line(*shoulder, u, v, edge)
        f.poly([(x, y), point(.31, s * .63), point(.82)], face)
    f.line(x, y, *point(.87), 'l5')
    f.line(*point(.80), u, v, 'c2')
    f.px(u, v, 'c1')


def ember(f, x, y, age):
    """Mảnh lóe lần cuối rồi nguội dần theo các bậc màu đặc."""
    if age < .72:
        flash(f, x, y, 1)
    elif age <= 1:
        f.px(x, y, 'l4' if age < .82 else 'l3' if age < .93 else 'l2')


DIM = {PAL[a]: PAL[b] for a, b in (
    ('l1', 'l0'), ('l3', 'l2'), ('l4', 'l3'), ('l5', 'l4'), ('v2', 'l4')
)}


def dien_rong(t, small=False):
    """Neo (15, 18). Ghì lưỡi, quét sang phải rồi cuốn đuôi theo cung."""
    f = Frame()
    k = .72 if small else 1
    pinch = phase(t, 0, .14)
    spread = ease_out(phase(t, .13, .4))
    cut = smooth(phase(t, .15, .61))
    release = phase(t, .48, .83) ** 2
    lo = round(k * (-4 + 2 * pinch - 10 * spread + 24 * release))
    hi = round(k * (2 - pinch + 11 * cut))

    def arc(x):
        return 18 - round(x * x / (18 * k))

    if t < .16:
        for s in (-1, 1):
            flash(f, 15 + s * round(k * (6 - 4 * pinch)),
                  16 + round(k * (2 * s - 1) * (1 - pinch)), 1)

    if lo < hi:
        # Gai mọc từ sống lưỡi, từng gai khuất dần khi đuôi bắt kịp.
        for j in range(2 if small else 3):
            x = hi - round((4 + 6 * j) * k)
            growth = phase(x - lo, 0, 4 * k) * (1 - release)
            h = k * (4 + 5 * cut - j) * growth
            if h >= 1:
                crystal(f, 15 + x, arc(x), 15 + x + 4 * k * growth,
                        arc(x) - h, min(2.3 * k, h * .5))
        width = round(k * (1 + 2 * spread) * (1 - .7 * release))
        for x in range(lo, hi + 1):
            y = arc(x)
            w = min(hi - x, x - lo, width)
            f.rect(15 + x, y - w, 15 + x, y + w, 'l1')
            if w >= 2:
                f.rect(15 + x, y - w + 1, 15 + x, y + w - 1, 'l3')
            if w:
                f.px(15 + x, y - 1, 'l4')
            f.px(15 + x, y, 'l5')
            if not small and w == 3 and x <= 3:
                f.px(15 + x, y + 5, 'l2')
    if t < .64:
        hit = 1 - phase(abs(t - .5), .03, .14)
        r = round(k * (1 + 2 * (1 - spread) * pinch + 4 * hit))
        flash(f, 15 + (1 if .5 < t < .56 else 0), 16, r)

    # Tia bắn ra từ điểm chạm, hãm ngang và rơi theo parabol.
    for j, (dx, dy) in enumerate([(-11, -4), (-5, -10), (5, -9),
                                  (10, -3), (8, 5), (-6, 6)]):
        age = (t - .46 - .023 * (j % 3)) / .52
        if not 0 <= age <= 1:
            continue
        reach = .18 + .82 * ease_out(age)
        x = 15 + k * dx * reach
        y = 15 + k * (dy * reach + 4 * age ** 2)
        if age < .47:
            tail = k * (.32 - .36 * age)
            f.line(x - dx * tail, y - dy * tail, x, y, 'l3')
            f.px(x, y, 'l5')
        else:
            ember(f, x, y, age)
    if small:
        f.g = {p: DIM.get(c, c) for p, c in f.g.items()}
    return f


def dien_rong_phu(t):
    return dien_rong(t, small=True)


def floor_mark(f, r):
    for s in (-1, 1):
        for j in range(r + 1):
            h = round((r - j) * .43)
            x = 15 + s * j
            f.px(x, 22 - h, 'l2')
            f.px(x, 22 + h, 'l4' if j % 5 < 3 else 'l3')
            if h > 1:
                f.px(x, 21 + h, 'l2')
    f.line(17 - r, 22, 13 + r, 22, 'l5')


def hammer(f, t):
    """Hai nhánh giữ chân ở y=22, vặn ngược chiều trước khi giáng xuống."""
    lift = smooth(phase(t, 0, .35))
    drop = phase(t, .39, .53) ** 2
    sink = phase(t, .53, .87)
    cx = 14 if .53 <= t < .59 else 15
    y = round(20 - 15 * lift + 7 * drop + 9 * ease_out(sink))
    w = round((2 + 8 * ease_out(phase(t, 0, .35)) + drop) * (1 - sink ** 2))
    h = min(22 - y, round(2 + 7 * lift + 2 * smooth(phase(t, .33, .46))))
    twist = round(2 * sin(tau * phase(t, .06, .65)) * (1 - drop))
    spur = smooth(phase(t, .05, .23)) * (1 - smooth(phase(t, .49, .74)))
    for s in (-1, 1):
        def p(x, v):
            return (cx + s * round(w * x),
                    y + round((22 - y) * v + s * twist * (1 - v) * x))

        back = [p(.18, 1), p(.8, .88), p(1, .57), p(.79, .3),
                p(.98, -.05), p(.52, .02), p(0, 0)]
        inner = [p(.18, .94), p(.5, .7), p(.44, .54), p(.22, .34), p(0, .3)]
        f.poly(back + inner[::-1], 'n1')
        path(f, back, 'l2')
        path(f, inner, 'l1')
        path(f, [p(.35, .89), p(.84, .65), p(.58, .34), p(.84, .02)], 'n6')
        path(f, [p(.82, .19), p(.98, -.05), p(.6, .02)], 'l4')
        if spur > .1:
            x, v = p(.8, .6)
            crystal(f, x, v, x + 3 * s * spur, v - 4 * spur, 1.6 * spur)
    for s in (-1, 1):
        edge = [(cx, y - 2), (cx + s * (w // 2 + 1), y + s * twist),
                (cx + s * (w // 2), y + h // 2), (cx + s * 2, y + h - 1),
                (cx, y + h)]
        f.poly(edge, 'n1')
        path(f, edge, 'l3')
    if h >= 5:
        path(f, [(cx - 5, y + 1 - twist), (cx - 1, y + h // 2),
                 (cx + 4, y + h // 2 + 1)], 'n6')
        path(f, [(cx + 4, y + twist), (cx - 2, y + h // 3),
                 (cx + 1, y + h // 2)], 'l2')
    crystal(f, cx, y + h // 2, cx, y + h, max(1, h * .22))


def root_wave(f, t):
    """Sóng chạm đất ở (15, 20), hai đầu rễ trồi lên theo vành sóng."""
    spread = ease_out(phase(t, .5, .73))
    fade = phase(t, .7, .96)
    rx, ry = 5 + 7 * spread, 2 + 3 * spread - 3 * fade
    f.ellipse(15, 21, rx, ry, 'l1', True)
    f.ellipse(15, 21, rx - 1, ry - 1, 'l4' if fade < .4 else 'l3', True)
    for s in (-1, 1):
        x = 15 + s * rx
        h = 3 * spread * (1 - fade)
        crystal(f, x - 3 * s, 22, x, 21 - h, 1.5 * (1 - fade))
    if fade:
        # Các vết nứt lan từ giữa sang hai mép.
        for x, y in list(f.g):
            if abs(x - 15) + (x + y) % 3 < fade * 16:
                f.px(x, y, None)


def root_shards(f, t):
    """Sáu mảnh bật lên lệch pha, mảnh ngoài tách khỏi hai đầu sóng."""
    for j, (dx, dy) in enumerate([(-12, -5), (-10, -11), (-5, -17),
                                  (3, -18), (9, -13), (11, -6)]):
        age = (t - .48 - .02 * (j % 3)) / .51
        if not 0 <= age <= 1:
            continue
        reach = .25 + .75 * ease_out(min(1, age * 1.95))
        rise = 1 - ((age - .58) / .58) ** 2
        x, y = 15 + dx * reach, 22 + dy * rise
        if age < .67:
            # Khi mới trồi lên, chân mảnh vẫn nằm trên mặt đất.
            size = min(.37, rise) * (1 - smooth(phase(age, .34, .72)))
            crystal(f, x - dx * size, y - dy * size, x, y, 5 * size)
        else:
            ember(f, x, y, age)


def boss_dap_re(t):
    f = Frame()
    if t < .5:
        floor_mark(f, round(3 + 5 * ease_out(phase(t, 0, .26)) - 3 * phase(t, .3, .5)))
    elif t < .96:
        root_wave(f, t)
    if .43 < t < .59:
        fall = phase(t, .44, .54) ** 2
        for s in (-1, 1):
            for d in (3, 7):
                x, y = 15 + s * d, d - 1
                f.line(x, y, x, y + 2 + 7 * fall, 'l3')
                f.line(x, y + 1, x, y + 2 + 5 * fall, 'l5')
    if t < .86:
        hammer(f, t)
    if t < .5:
        flash(f, 15, 22, round(1 + 2 * sin(tau * t)))
    else:
        root_shards(f, t)
        impact = 1 - phase(t, .53, .79)
        if t < .65:
            f.disc(15, 21, 4 * impact, 'l4')
            f.line(4, 21, 26, 21, 'l5')
        if impact:
            flash(f, 15, 21, round(6 * impact))
    return f


def root_ring(f, t):
    """Ba rễ cùng cuộn từ chân lên giữa thân, siết lại trước lúc bung."""
    lift = smooth(phase(t, 0, .4))
    pinch = smooth(phase(t, .36, .47)) - smooth(phase(t, .47, .6))
    y = 22 - 7 * lift
    rx = 4 + 7 * ease_out(phase(t, 0, .4)) - 2.5 * pinch
    ry = 1.5 + 9.5 * lift - 2.5 * pinch
    for j in range(3):
        start = tau * (j / 3 + t * .43)

        def curl(d, k):
            a = start + d * tau / 36
            return 15 + rx * k * cos(a), y + ry * k * sin(a)

        outer = [curl(d, .72 + .028 * d) for d in range(11)]
        inner = [curl(d, .45 + .033 * d) for d in range(11)]
        f.poly(outer + inner[::-1], 'n1')
        path(f, outer, 'l2')
        path(f, inner, 'l1')
        path(f, [curl(d, .59 + .03 * d) for d in range(2, 9)], 'n6')
        crystal(f, *curl(8, .85), *curl(12, 1.04), min(1.7, rx * .2))
    if t < .27:
        flash(f, 15, round(y), round(1 + 3 * sin(tau * t / .54)))


def armor(f, r):
    """Giáp hai sừng, sống giữa cố định ở (15, 15)."""
    def p(x, y):
        return 15 + x * r, 15 + y * r

    for s in (-1, 1):
        edge = [p(0, -1), p(s, -.56), p(.73 * s, .43), p(0, 1)]
        f.poly(edge, 'l3' if s < 0 else 'l2')
        for a, b, c in zip(edge, edge[1:], ('l5', 'v1', 'l4')):
            f.line(*a, *b, c)
        crystal(f, *p(s * .45, .18), *p(s * 1.25, -.93), r * .28)
    crystal(f, *p(0, .65), *p(0, -.71), r * .37)


def pulse(f, t):
    """Vành xung lửa tách thành tám cung, mỗi cung để lại một tàn lửa."""
    r = 2.5 + 10 * ease_out(phase(t, .46, .78))
    turn = .015 + .15 * t
    fade = phase(t, .7, .92)
    width = min(.53 * r, 5) * (1 - phase(t, .67, .94))
    if fade < 1:
        for y in range(2, 28):
            for x in range(2, 28):
                dx, dy = x - 14.5, y - 14.5
                depth = r - hypot(dx, dy)
                if not 0 <= depth <= width:
                    continue
                spoke = (atan2(dy, dx) / tau - turn) * 8
                if abs(spoke - round(spoke)) <= (1 - fade) * .5:
                    c = 'l2' if depth < width * .22 else 'l4' if depth < width * .6 else 'l5'
                    f.px(x, y, c)
    for j in range(8):
        a = tau * (j / 8 + turn)
        age = (t - .51 - .016 * (j % 3)) / .48
        fall = 3.1 * phase(t, .78, 1) ** 2 * (1 - .7 * max(0, sin(a)))
        x = 14.5 + (r - 1.15) * cos(a)
        y = 14.5 + (r - 1.15) * sin(a) + fall
        if .58 <= t < .65:
            flash(f, x, y, 2)
        else:
            ember(f, x, y, age)


def boss_doi_giai_doan(t):
    f = Frame()
    if t < .61:
        root_ring(f, t)
    if t >= .5:
        pulse(f, t)
    if .2 <= t < 1:
        r = (1 + 4 * smooth(phase(t, .2, .4)) - smooth(phase(t, .4, .46))
             + 4 * ease_out(phase(t, .46, .6)))
        armor(f, r * (1 - phase(t, .6, 1) ** 1.55))
    if .3 <= t < .68:
        hit = 1 - phase(abs(t - .58), .02, .12)
        flash(f, 15, 15, round(1 + hit * 5))
    return f


if __name__ == '__main__':
    for draw in (dien_rong, dien_rong_phu, boss_dap_re, boss_doi_giai_doan):
        sid = draw.__name__.replace('_', '-')
        n = SPEC[sid][0]
        frames = []
        for i in range(n):
            frame = draw(i / (n - 1))
            frame.outline('n0')
            assert all(1 <= min(p) and max(p) <= 28 for p in frame.g), (sid, i)
            assert not frames or frame.g != frames[-1].g, (sid, i)
            frames.append(frame)
        save_strip('b', sid, frames)
        check_strip(OUT / f'b-{sid}.png', n)
