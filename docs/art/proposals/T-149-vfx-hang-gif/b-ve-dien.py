"""T-149 · Hang Rễ Gai B. Hai đòn diện rộng quét sang phải, neo ở đáy cung (15, 22)."""
from math import hypot

from vfxlib import Frame, OUT, PAL, SPEC, check_strip, save_strip


X, Y = 15, 22
DIM = {PAL[a]: PAL[b] for a, b in (
    ('l1', 'l0'), ('l3', 'l2'), ('l4', 'l3'), ('l5', 'l4'), ('v2', 'l4')
)}


def phase(t, start, end):
    return max(0, min(1, (t - start) / (end - start)))


def ease_out(t):
    return 1 - (1 - t) ** 2


def flash(f, x, y, r):
    for d in range(-r, r + 1):
        c = 'l5' if abs(d) < .65 * r else 'l4'
        f.px(x + d, y, c)
        f.px(x, y + d, c)
    if r >= 3:
        f.disc(x, y, r * .44, 'v2')


def crystal(f, x, y, dx, h, width):
    """Gai nghiêng hai mặt, có sống sáng và chóp ngọc như T-139 B."""
    k = width / hypot(dx, h)

    def point(t, side=0):
        return x + dx * t + h * k * side, y - h * t + dx * k * side

    for s, edge, face in [(-1, 'l3', 'l4'), (1, 'l2', 'l3')]:
        shoulder = point(.24, s)
        f.poly([point(0), shoulder, point(1)], edge)
        f.line(*shoulder, *point(1), edge)
        f.poly([point(0), point(.31, .63 * s), point(.82)], face)
    f.line(x, y, *point(.87), 'l5')
    f.line(*point(.80), *point(1), 'c2')
    f.px(*point(1), 'c1')


def sweep(f, i, n, hit, k, small):
    """Đuôi mở về trái rồi đuổi theo mũi lưỡi. Các gai trượt trên cùng một cung."""
    spread = ease_out(phase(i, 2, hit - 1))
    t = phase(i, 2, hit + 1)
    swing = t * t * (3 - 2 * t)
    release = phase(i, hit - 1, .92 * (n - 1)) ** 1.75
    lo = round(k * (-3 - 10 * spread + 25 * release))
    hi = round(k * (1 + 11 * swing))
    if lo >= hi:
        return

    def arc(x):
        return Y - int(x * x / (18 * k) + .5)

    for j in range(2 if small else 3):
        x = hi - round((4 + 6 * j) * k)
        growth = ease_out(phase(x - lo, 0, 4 * k)) * max(0, 1 - (1.8 + .25 * j) * release)
        h = k * (4 + 6 * swing - j) * growth
        if h >= 1:
            crystal(f, X + x, arc(x), min(4 * k, h * .7), h, min(2.3 * k, h * .45))

    width = round(k * (1 + 2 * spread) * (1 - release) ** 1.35)
    core = 'l5' if release < .56 else 'l4' if width else 'l3'
    for x in range(lo, hi + 1):
        y = arc(x)
        w = min(x - lo, hi - x, width)
        f.rect(X + x, y - w, X + x, y + w, 'l1')
        if w >= 2:
            f.rect(X + x, y - w + 1, X + x, y + w - 1, 'l3')
        if w:
            f.px(X + x, y - 1, 'l4')
        f.px(X + x, y, core)
        if not small and lo + 2 <= x <= hi - 6:
            f.px(X + x, y + 5, 'l2' if w == 3 else 'l1')


def sparks(f, t, k):
    """Sáu tia từ chỗ chạm. Hãm ngang, rơi theo parabol rồi tắt lệch nhau."""
    # Độ dạt ngang, độ rơi cuối, độ vồng, độ trễ theo phần thời gian sau va chạm.
    paths = [(-11, -2, 5, .04), (-5, -7, 10.5, -.08),
             (5, -6, 9, .08), (11, -1, 4, -.03),
             (8, 7, .6, .01), (-6, 8, .4, -.05)]
    for j, (dx, dy, lift, delay) in enumerate(paths):
        age = t - delay
        if not 0 <= age <= 1:
            continue

        def pos(u):
            return (X + round(k * dx * ease_out(u)),
                    Y + round(k * (-3 + dy * u - 4 * lift * u * (1 - u))))

        x, y = pos(age)
        if age < .48:
            f.line(*pos(max(0, age - .14)), x, y, 'l3')
            f.px(x, y, 'l5')
        elif age < .78:
            flash(f, x, y, 1 + (k == 1 and .55 < age < .69 and j % 2))
        else:
            f.px(x, y, 'l3' if age < .9 else 'l2')


def draw(i, n, ms, small):
    f = Frame()
    k = .72 if small else 1
    # Hai ô cùng nhắm nhịp chạm 370 ms dù thời lượng mỗi khung khác nhau.
    hit = round(370 / ms)
    if i < 2:
        for s in (-1, 1):
            f.px(X + s * k * (6 - 3 * i), Y + k * (s - 2 + i), 'l3' if i == 0 else 'l5')
        flash(f, X, Y - 1, 1 + i)
    else:
        if i >= hit:
            sparks(f, (i - hit) / (n - 1 - hit), k)
        sweep(f, i, n, hit, k, small)
        if i == 2:
            f.disc(X, Y - 1, 1, 'v2')
        if hit - 1 <= i <= hit + 2:
            r = (2, 5, 4, 1)[i - hit + 1]
            flash(f, X + (i == hit + 1), Y - round(3 * k), round(k * r))
    if small:
        f.g = {p: DIM.get(c, c) for p, c in f.g.items()}
    f.outline('n0')
    return f


if __name__ == '__main__':
    for sid, small in [('dien-rong', False), ('dien-rong-phu', True)]:
        n, ms, _ = SPEC[sid]
        frames = []
        for i in range(n):
            f = draw(i, n, ms, small)
            assert all(1 <= x <= 28 and 1 <= y <= 28 for x, y in f.g), (sid, i)
            assert all(f.g != prev.g for prev in frames), (sid, i)
            frames.append(f)
        save_strip('b', sid, frames)
        check_strip(OUT / f'b-{sid}.png', n)
        print(f'{sid} · {n} khung × {ms} ms · OK')
