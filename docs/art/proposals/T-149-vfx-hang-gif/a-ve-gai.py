"""T-149 A · Ô Gai. Chạy bằng python3 -B a-ve-gai.py."""

from vfxlib import Frame, OUT, SPEC, check_strip, save_strip


X, Y = 15, 22


def ease_out(t):
    return 1 - (1 - t) ** 2


def smooth(t):
    return t * t * (3 - 2 * t)


def arc(t, start, end, lift):
    """Bay ra hai bên chậm dần, rơi theo parabol."""
    x, y = start
    return (round(x + (end[0] - x) * ease_out(t)),
            round(y + (end[1] - y) * t - 4 * lift * t * (1 - t)))


def crystal(f, x, y, dx, dy, w, flash=False):
    """Mặt cắt tinh thể A của T-139, sáng dọc sống và mặt trái."""
    length = (dx * dx + dy * dy) ** .5
    u, v = -dy * w / length, dx * w / length
    tip = x + dx, y + dy
    left = x + .32 * dx - u, y + .32 * dy - v
    right = x + .32 * dx + u, y + .32 * dy + v
    keel = x + .19 * dx, y + .19 * dy
    base = x, y
    f.poly([tip, left, base, right], 't5' if flash else 't4')
    f.line(*right, *base, 't2')
    f.poly([tip, left, base, keel], 't6' if flash else 't5')
    f.line(*tip, *left, 't5')
    f.line(*tip, *keel, 't6')


def star(f, x, y, r, gold=False):
    edge, core = ('l4', 'l5') if gold else ('t5', 't6')
    f.line(x - r, y, x + r, y, edge)
    f.line(x, y - r, x, y + r, edge)
    f.disc(x, y, r // 2, core)


def bed(f, h, kick=0, flash=False):
    """Thu chân khi gai rút. Ở h=11 giữ nguyên cả năm mũi gai của T-139."""
    scale = min(1, (h + 2) / 11)
    f.ellipse(X, Y, 9 * scale, 2 * scale, 't2')
    f.ellipse(X, Y, 7 * scale, scale, 't5')
    for s in (-1, 1):
        crystal(f, X + s * round(5 * scale), Y, s * round(4 * scale),
                -round(h * .68), 2.4 * scale)
    crystal(f, X, Y + 1, 1 + kick, -h, 3.6 * scale, flash)
    for s in (-1, 1):
        crystal(f, X + s * round(3 * scale), Y + round(2 * scale),
                s * round(2 * scale), -max(1, round(h * .42)), 1.8 * scale)


def o_gai_dat(i):
    f = Frame()
    # Dấu thoi loang trên sàn, bốn cạnh tách dần về hai góc.
    if i <= 7:
        r = round(2 + 10 * ease_out(min(1, i / 5)))
        depth = round(r * .42)
        cut = max(0, (i - 4) / 3)
        for s in (-1, 1):
            for d in (-1, 1):
                f.line(X + s * r, Y, X + s * r * cut, Y + d * depth * (1 - cut),
                       't5' if i < 5 else ('t4', 't3', 't2')[i - 5])
    if i >= 2:
        # Vượt độ cao nghỉ, bật lại một nhịp rồi đứng yên.
        if i <= 7:
            h = round(2 + 14 * smooth((i - 2) / 5))
        elif i <= 11:
            h = round(16 - 6 * smooth((i - 7) / 4))
        else:
            h = 11
        bed(f, h, kick=-1 if i == 8 else 0, flash=i == 7)
    if i <= 3:
        star(f, X, Y, (1, 2, 2, 1)[i])
    for s, delay in ((-1, 0), (1, 1)):
        t = (i - 4 - delay) / 7
        if 0 <= t <= 1:
            x, y = arc(t, (X + s * 6, 18 + s), (X + s * 11, 16 + s), 6)
            if t < .75:
                star(f, x, y, 2 if .25 < t < .5 else 1)
            else:
                f.px(x, y, 't5' if t < 1 else 't3')
    return f


def o_gai_dam(i):
    f = Frame()
    # Nén gai dưới chân pet rồi phóng lên. Chỉ mũi chính rung khi va chạm.
    if i <= 2:
        h = (4, 7, 6)[i]
    elif i <= 5:
        h = round(21 - 15 * ((5 - i) / 3) ** 1.5)
    else:
        t = (i - 5) / 6
        h = round(21 * (1 - t * t * (2.5 - 1.5 * t)))
    if h:
        bed(f, h, kick=-1 if i == 6 else 0, flash=i == 5)

    # Tia chéo vàng quanh điểm chạm (15, 13). Đuôi tia đuổi kịp đầu rồi tắt.
    if 2 <= i <= 9:
        r = round(2 + 10 * ease_out(min(1, (i - 2) / 5)))
        k = r - 1 if i < 5 else (8, 7, 5, 2, 0)[i - 5]
        for s in (-1, 1):
            for d in (-1, 1):
                x = X + s * r
                y = 13 + d * round(r * .72) + max(0, i - 7)
                f.line(x, y, x - s * k, y - d * k * .72, 'l3')
                if k:
                    f.line(x, y, x - s * k * .6, y - d * k * .42, 'l5')
    if 1 <= i <= 7:
        star(f, X, 13 + max(0, 3 - i) ** 2, (0, 1, 2, 4, 5, 2, 1)[i - 1], True)
    for s, duration in ((-1, 6), (1, 7)):
        t = (i - 2) / duration
        if 0 <= t <= 1:
            x, y = arc(t, (X + s * 3, 14 + s), (X + s * 11, 18 + s), 3)
            if t < .8:
                star(f, x, y, 2 if .2 < t < .55 else 1, True)
            else:
                f.px(x, y, 'l4' if t < 1 else 'l3')
    if i >= 9:
        for s in (-1, 1):
            f.px(X + s * (17 - i), Y + i - 10, ('t5', 't4', 't3')[i - 9])
        f.px(X, Y, ('t6', 't5', 't4')[i - 9])
    return f


# Khung tách và tắt, độ lệch x đầu/cuối, y đầu/cuối, độ vồng, chiều dài và độ nghiêng.
SHARDS = (
    (3, 11, -6, -11, 20, 23, 7, 4, -2),
    (4, 13, -3,  -7, 22, 26, 5, 4, -1),
    (2, 12, -1,  -5, 18, 22, 11, 6, 1),
    (4, 13,  0,   0, 22, 24, 8, 5, -1),
    (3, 13,  2,   4, 19, 21, 10, 5, 0),
    (4, 12,  4,   7, 21, 25, 6, 4, 1),
    (3, 11,  6,  11, 20, 23, 9, 5, 1),
)


def o_gai_het(i):
    f = Frame()
    if i < 7:
        h = round(7 * (1 - (i / 7) ** 1.45))
        bed(f, h, kick=-1 if i == 2 else 0, flash=i == 2)
        if i in (1, 2):
            star(f, X + 2 - i, Y + 1 - h, i)

    # Bảy mảnh văng lệch pha, thu thành sao rồi chỉ còn bụi hồng.
    for first, last, x0, x1, y0, y1, lift, size, tilt in SHARDS:
        if first <= i <= last:
            t = (i - first) / (last - first)
            x, y = arc(t, (X + x0, y0), (X + x1, y1), lift)
            if t < .7:
                scale = 1 - ((t - .35) / .48) ** 2
                crystal(f, x, y, round(tilt * scale), -round(size * scale), 2 * scale)
            elif t < .89:
                star(f, x, y, 1)
            else:
                f.px(x, y, 't5' if t < 1 else 't3')
    return f


if __name__ == '__main__':
    for draw in (o_gai_dat, o_gai_dam, o_gai_het):
        sid = draw.__name__.replace('_', '-')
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
