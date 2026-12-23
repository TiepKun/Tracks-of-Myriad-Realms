"""T-149 B · Mẹ Rễ Ngược. Dập Rễ neo mặt đất, đổi giai đoạn neo giữa thân."""
from math import atan2, cos, hypot, sin, tau

from vfxlib import Frame, OUT, SPEC, check_strip, save_strip


GROUND = (15, 22)
BODY = (15, 15)


def ease_out(t):
    return 1 - (1 - min(1, max(0, t))) ** 2


def path(f, points, color):
    for a, b in zip(points, points[1:]):
        f.line(*a, *b, color)


def flash(f, x, y, r):
    x, y = round(x), round(y)
    for d in range(-r, r + 1):
        color = 'l5' if abs(d) < r * .65 else 'l4'
        f.px(x + d, y, color)
        f.px(x, y + d, color)
    if r >= 3:
        f.disc(x, y, r * .44, 'v2')


def crystal(f, x, y, u, v, width):
    """Hai mặt cam, sống sáng và đầu ngọc như giáp B."""
    dx, dy = u - x, v - y
    k = width / hypot(dx, dy)

    def p(t, side=0):
        return x + t * dx - dy * k * side, y + t * dy + dx * k * side

    for s, edge, face in [(-1, 'l3', 'l4'), (1, 'l2', 'l3')]:
        f.poly([p(0), p(.24, s), p(1)], edge)
        f.line(*p(.24, s), u, v, edge)
        f.poly([p(0), p(.31, s * .63), p(.82)], face)
    f.line(x, y, *p(.87), 'l5')
    f.line(*p(.80), u, v, 'c2')
    f.px(u, v, 'c1')


def ember(f, x, y, age):
    """Lóe lần cuối, thu về một điểm rồi nguội dần trên bảng màu đặc."""
    if age < 1:
        flash(f, x, y, 1)
    elif age < 3:
        f.px(x, y, 'l4' if age < 1.5 else 'l3' if age < 2.2 else 'l2')


def floor_mark(f, i):
    """Dấu thoi dưới chân mở khi nâng rễ, co lại ngay trước khi đập."""
    cx, cy = GROUND
    r = (3, 5, 6, 7, 8, 8, 7, 5)[i]
    for dx in range(-r, r + 1):
        h = round((r - abs(dx)) * .43)
        f.px(cx + dx, cy - h, 'l2')
        f.px(cx + dx, cy + h, 'l4' if abs(dx) % 5 < 3 else 'l3')
        if h > 1:
            f.px(cx + dx, cy + h - 1, 'l2')
    f.line(cx - r + 2, cy, cx + r - 2, cy, 'l5')


def hammer(f, i):
    """Đỉnh, nửa rộng, chiều dài mũi, độ vặn. Ghìm hai nhịp rồi ép dẹt."""
    y, w, h, twist = (
        (19, 4, 3, 0), (16, 6, 5, 1), (12, 8, 7, 2), (8, 9, 8, 2),
        (5, 10, 9, 2), (5, 10, 10, 0), (7, 10, 11, -1), (12, 11, 10, 0),
        (15, 10, 7, 0), (17, 8, 5, 0), (19, 6, 3, 0), (21, 3, 1, 0),
    )[i - 1]
    cx, ground = GROUND
    # Hai chân bám đất, phần ngọn giật sang trái một texel sau va chạm.
    kick = int(i == 9)
    spur = min(1, (i - 1) / 2, (10 - i) / 2)
    for s in (-1, 1):
        def p(x, v):
            return (cx + s * round(w * x) - round(kick * (1 - v)),
                    y + round((ground - y) * v + s * twist * (1 - v) * x))

        back = [p(.18, 1), p(.8, .88), p(1, .57), p(.79, .3),
                p(.98, -.05), p(.52, .02), p(0, 0)]
        inner = [p(.18, .94), p(.5, .7), p(.44, .54), p(.22, .34), p(0, .3)]
        f.poly(back + inner[::-1], 'n1')
        path(f, back, 'l2')
        path(f, inner, 'l1')
        path(f, [p(.35, .89), p(.84, .65), p(.58, .34), p(.84, .02)], 'n6')
        path(f, [p(.82, .19), p(.98, -.05), p(.6, .02)], 'l4')
        if spur > 0:
            x, v = p(.8, .6)
            crystal(f, x, v, x + 3 * s * spur, v - 4 * spur, 1.6 * spur)

    cx -= kick
    for s in (-1, 1):
        edge = [(cx, y - 2), (cx + s * (w // 2 + 1), y + s * twist),
                (cx + s * (w // 2), y + h // 2), (cx + s * 2, y + h - 1),
                (cx, y + h)]
        f.poly(edge, 'n1')
        path(f, edge, 'l3')
    if h >= 5:
        path(f, [(cx - w // 2, y + 1 - twist), (cx - 1, y + h // 2),
                 (cx + w // 2 - 1, y + h // 2 + 1)], 'n6')
        path(f, [(cx + w // 2 - 1, y + twist), (cx - 2, y + h // 3),
                 (cx + 1, y + h // 2)], 'l2')
    crystal(f, cx, y + h // 2, cx, y + h, max(1, h * .22))


def root_wave(f, t):
    """Vành sóng lan sát đất, hở dần từ giữa ra hai bên."""
    cx, cy = GROUND
    spread = ease_out(t / 4)
    fade = max(0, (t - 3) / 3)
    rx = 5 + 7 * spread
    ry = 2 + 3 * spread - 3 * fade ** 2
    wave = Frame()
    wave.ellipse(cx, cy, rx, ry, 'l1', True)
    wave.ellipse(cx, cy, rx - 1, ry - 1, 'l4' if t < 5 else 'l3', True)
    for x, y in list(wave.g):
        if abs(x - cx) < 11 * fade:
            wave.px(x, y, None)
        elif y < cy and t >= 3:
            wave.px(x, y, 'l2' if t < 5 else 'l1')
    f.paste(wave)


def root_shards(f, t):
    """Hai mũi ngoài chạy trên vành sóng, bốn mảnh giữa bật lên cao hơn."""
    cx, cy = GROUND
    # Độ văng ngang, độ cao, thời điểm lên đỉnh, độ trễ.
    for dx, height, peak, lag in [
        (-12, 4.5, 3.1, .2), (-10, 11, 3.8, .1), (-4.7, 17, 4.3, -.3),
        (3.6, 18, 4.1, .25), (9.5, 13, 3.9, -.1), (11.3, 6, 3.3, .35),
    ]:
        a = t - lag
        if not 0 < a < 2 * peak:
            continue
        reach = ease_out(a / 4)
        x = cx + dx * (.36 + .64 * reach)
        rise = height * (1 - (1 - a / peak) ** 2)
        y = cy - rise
        decay = a - peak
        if decay < 1.25:
            size = min(.43, rise / height) * (1 - (max(0, decay + 1) / 2.7) ** 2)
            crystal(f, x - .8 * dx * size, y + height * size, x, y, 4.4 * size)
        else:
            ember(f, x, y, decay - 1.25)


def boss_dap_re(i):
    f = Frame()
    t = i - 8
    if t < 0:
        floor_mark(f, i)
    elif t <= 6:
        root_wave(f, t)
    if 6 <= i <= 9:
        # Vệt tốc độ trượt xuống sau lưng khối rễ.
        for s in (-1, 1):
            for d in (3, 7):
                x = GROUND[0] + s * d
                y = d - 1 + (0, 0, 1, 6)[i - 6]
                end = y + (1, 4, 7, 4)[i - 6]
                f.line(x, y, x, end, 'l3')
                f.line(x, y + 1, x, end, 'l5')
    if 1 <= i <= 12:
        hammer(f, i)
    if t < 0:
        flash(f, *GROUND, (1, 1, 2, 2, 3, 3, 2, 1)[i])
    else:
        root_shards(f, t)
        x, y = GROUND
        if t < 2:
            r = 10 + 2 * t
            f.disc(x, y, 4 - t, 'l4')
            f.line(x - r, y, x + r, y, 'l5')
        if t <= 4:
            flash(f, x, y, (5, 4, 2, 1, 0)[t])
    return f


def root_ring(f, i):
    """Ba rễ xoáy từ mặt đất lên thân, siết quanh lõi rồi bật ra."""
    cx, cy = BODY
    u = min(1, i / 5.5)
    lift = u * u * (3 - 2 * u)
    y = GROUND[1] + (cy - GROUND[1]) * lift
    pinch = (0, 2.5, .5, -1)[max(0, i - 6)]
    rx = 3 + 8 * ease_out(u) - pinch
    ry = 1 + 10 * lift - pinch
    turn = .024 * i + .0015 * i ** 2
    for j in range(3):
        start = tau * (j / 3 + turn)

        def curl(d, k):
            a = start + d * tau / 36
            return cx + rx * k * cos(a), y + ry * k * sin(a)

        outer = [curl(d, .72 + .028 * d) for d in range(11)]
        inner = [curl(d, .45 + .033 * d) for d in range(11)]
        f.poly(outer + inner[::-1], 'n1')
        path(f, outer, 'l2')
        path(f, inner, 'l1')
        path(f, [curl(d, .59 + .03 * d) for d in range(2, 9)], 'n6')
        crystal(f, *curl(8, .85), *curl(12, 1.04), min(1.7, rx * .19))
    return round(y)


def armor(f, r):
    """Giáp hai sừng, sống giữa nguyên vẹn. Viền đỏ tách giáp khỏi vành lửa."""
    cx, cy = BODY
    plate = Frame()

    def p(x, y):
        return cx + r * x, cy + r * y

    for s in (-1, 1):
        edge = [p(0, -1), p(s, -.56), p(.73 * s, .43), p(0, 1)]
        plate.poly(edge, 'l3' if s < 0 else 'l2')
        for a, b, color in zip(edge, edge[1:], ('l5', 'v1', 'l4')):
            plate.line(*a, *b, color)
        crystal(plate, *p(s * .45, .18), *p(s * 1.25, -.93), r * .28)
    crystal(plate, *p(0, .65), *p(0, -.71), r * .37)
    plate.outline('l0')
    f.paste(plate)


def pulse(f, t):
    """Xung nóng nở nhanh rồi tách thành tám cung cùng quay với đốm sáng."""
    cx, cy = BODY
    radius = 7 + 5.4 * ease_out(t / 3.5)
    turn = .025 + .017 * t
    if t < 6:
        width = (3, 4, 4.6, 4, 2.5, 1.5)[t]
        gap = (max(0, t - 3) / 2.4) ** 1.1
        for dy in range(-12, 13):
            for dx in range(-12, 13):
                depth = (radius - hypot(dx, dy)) / width
                if not 0 <= depth <= 1:
                    continue
                spoke = (atan2(dy, dx) / tau - turn) * 8
                if abs(spoke - round(spoke)) > (1 - gap) / 2:
                    continue
                color = 'l2' if depth < .22 else 'l4' if depth < .55 else 'l5'
                f.px(cx + dx, cy + dy, color)

    # Tàn lửa giữ đà quay lúc rời vành, rơi nhẹ hơn ở cung dưới.
    for j in range(8):
        a = tau * (j / 8 + turn)
        age = t - 4.25 + .35 * (j % 3 - 1)
        fall = .38 * max(0, age) ** 2 * (1 - .84 * max(0, sin(a)))
        r = radius - 1.3
        x, y = cx + r * cos(a), cy + r * sin(a) + fall
        if t == 1:
            flash(f, x, y, 2)
        else:
            ember(f, x, y, age)


def boss_doi_giai_doan(i):
    f = Frame()
    cx, cy = BODY
    if i <= 9:
        cy = root_ring(f, i)
    if i >= 8:
        pulse(f, i - 8)
    if 4 <= i <= 13:
        # Giáp tụ lại một nhịp ở khung 8, bật quá cỡ rồi thu về giữa thân.
        armor(f, (2, 3.5, 4.8, 3.8, 6.3, 8, 7.5, 6.3, 4.8, 3)[i - 4])
    if i <= 10:
        # Đốm sáng theo tâm xoáy, giật lên một texel khi giáp bật ra.
        flash(f, cx, cy - (i == 9), (1, 2, 3, 4, 2, 1, 1, 2, 4, 6, 2)[i])
    elif i == 14:
        f.disc(cx, cy, 1.5, 'l2')
        flash(f, *BODY, 1)
    return f


if __name__ == '__main__':
    for sid, draw in [('boss-dap-re', boss_dap_re),
                      ('boss-doi-giai-doan', boss_doi_giai_doan)]:
        n, ms, _ = SPEC[sid]
        frames = []
        for i in range(n):
            frame = draw(i)
            frame.outline('n0')
            assert all(1 <= x <= 28 and 1 <= y <= 28 for x, y in frame.g), (sid, i)
            assert all(frame.g != prev.g for prev in frames), (sid, i)
            frames.append(frame)
        save_strip('b', sid, frames)
        check_strip(OUT / f'b-{sid}.png', n)
        print(f'{sid} · {n} khung × {ms} ms · OK')
