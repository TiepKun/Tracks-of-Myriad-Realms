"""T-149 A · Mất giáp và Vỡ giáp kèm choáng, cùng neo (15, 15)."""
from math import cos, pi, radians, sin

from vfxlib import Frame, OUT, SPEC, check_strip, save_strip


def ease_out(t):
    return 1 - (1 - t) ** 2


def crystal(f, x, y, dx, dy, w):
    """Mặt cắt tinh thể của T-139 A, từ chân (x, y) đến mũi (x+dx, y+dy)."""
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


def mat_giap(i, n):
    f = Frame()
    if i < 3:
        # Mảnh giáp tụ sáng, lùi xuống trái trước khi bật lên phải.
        crystal(f, *[(14, 17, 1, -4, 1.5), (14, 18, 2, -7, 3),
                     (13, 19, 1, -7, 2.7)][i])
        star(f, 12-i, 13+i, i)
    else:
        t = (i-3)/(n-4)
        x = 14.5 + 9.5*(.7*ease_out(t) + .3*t)
        y = 17 - 30*t + 26*t*t
        # Mũi xoay qua phương ngang ở đỉnh quỹ đạo rồi chúi xuống.
        if i < n-1:
            angle = radians(-73 + 95*t + 88*t*t)
            length = 9.5 - 5.4*t - 3.4*t*t
            crystal(f, x, y, length*cos(angle), length*sin(angle), 4-.5*t-3.6*t*t)
        else:
            f.px(x, y, 't4')

    if 2 <= i <= 7:
        star(f, 14, 16, (1, 5, 4, 2, 1, 0)[i-2], True)

    # Hai đốm rời chỗ va chạm trước, hai đốm rời mảnh giáp trên cao sau.
    for start, end, x, y, dx, dy, rise, r in [
        (4, n-1, 15, 14, 5, 1, 4, 2), (4, n-2, 17, 16, 5, 2, 3, 1),
        (6, n-1, 22, 7, 3, 1, 4, 2), (7, n-2, 21, 8, -2, 1, 2, 1),
    ]:
        if start <= i <= end:
            u = (i-start)/(end-start)
            sx = round(x + dx*u)
            sy = round(y + dy*u - 4*rise*u*(1-u))
            if i == end:
                f.px(sx, sy, 't4')
            else:
                star(f, sx, sy, round(r*sin(pi*u)))
    return f


def shield(f, i):
    """Vết nứt chạy dọc sống giáp, rẽ ra hai bên rồi hắt sáng từ lõi."""
    r = (2, 5, 7, 8, 7, 10)[i]

    def p(a, b):
        return 15 + round(a*r), 15 + round(b*r)

    top, bottom, mid = p(0, -1), p(0, 1), p(0, -.18)
    for s in (-1, 1):
        a, b = p(s, -.55), p(.8*s, .4)
        f.poly([top, a, b, bottom], 't5' if s < 0 else 't4')
        f.poly([top, a, mid], 't6' if s < 0 else 't5')
        f.line(*b, *bottom, 't2')
        f.line(*a, *mid, 't6')
    f.line(*top, *bottom, 't6')
    if i < 2:
        return
    trunk = [top, p(-.2, -.3), p(.1, -.2), p(-.1, .1), p(.2, .3), bottom]
    paths = [trunk[:3] if i == 2 else trunk]
    if i >= 3:
        paths += [[p(-1, -.55), p(-.4, .1), trunk[3]],
                  [trunk[2], p(.5, -.1), p(1, -.55)]]
    for path in paths:
        for a, b in zip(path, path[1:]):
            f.line(*a, *b, 'n0')
            if i == 5:
                f.line(a[0]-1, a[1], b[0]-1, b[1], 'l5')
    if i >= 4:
        star(f, 15, 15, i-3, True)


def fragments(f, age):
    # Tám hướng của vòng mảnh T-139. Độ trễ tính bằng phần lẻ của một khung.
    for dx, dy, lag in [(-10, -6, .2), (-3, -11, -.3), (6, -9, .4), (11, -2, 0),
                        (9, 7, -.2), (2, 11, .3), (-7, 9, -.4), (-11, 2, .1)]:
        t = max(0, (age-lag)/6)
        if t > 1.04:
            continue
        radius = .49 + .54*ease_out(t)
        x = 15 + dx*radius
        y = 15 + dy*radius + (3 - .25*max(dy, 0))*t*t
        if t > .88:
            f.px(x, y, 't5' if t < 1 else 't4')
            continue
        # Xoay mảnh quanh trung điểm để mũi không giật lùi khi co nhỏ.
        angle = (1 if lag > 0 else -1)*.6*t*t
        k = .31*(1 - t**1.35)
        u = k*(dx*cos(angle) - dy*sin(angle))
        v = k*(dx*sin(angle) + dy*cos(angle))
        crystal(f, x-u, y-v, 2*u, 2*v, 3*(1-t)**.7)


def stun(f, age, remaining):
    """Ba sao vàng bay từ tâm nổ lên quỹ đạo elip phía trên đầu."""
    lift = ease_out(min(1, age/4))
    cy = 13 - 6.5*lift
    fade = 1 - max(0, 1 - remaining/3)**2

    def orbit(a):
        return round(15 + (6.5+1.5*lift)*cos(a)), round(cy + (2+.65*lift)*sin(a))

    for j in range(3):
        a = pi/2 + j*2*pi/3 + age*.45
        # Các cung ngắn bám đuôi sao, thu lại khi vòng choáng tan.
        for k in range(round(12*lift*fade), 0, -1):
            f.px(*orbit(a-.1*k), 'l3' if k > 8 else 'l4')
        r = 2 if sin(a) > .3 and age >= 2 else 1
        if remaining:
            star(f, *orbit(a), round(r*fade), True)
        else:
            f.px(*orbit(a), 'l4')


def vo_giap(i, n):
    f = Frame()
    if i < 6:
        shield(f, i)
        return f

    age = i-6
    fragments(f, age)
    if i >= 7:
        stun(f, i-7, n-1-i)
    if age < 6:
        r = (11, 9, 6, 4, 2, 1)[age]
        x = 14 if age == 1 else 15
        if age < 2:
            d = round(.7*r)
            for s in (-1, 1):
                f.line(x-d, 15-s*d, x+d, 15+s*d, 'l3')
        star(f, x, 15, r, True)
    return f


if __name__ == '__main__':
    for sid, draw in [('mat-giap', mat_giap), ('vo-giap', vo_giap)]:
        n = SPEC[sid][0]
        frames = []
        for i in range(n):
            f = draw(i, n)
            f.outline('n0')
            assert all(1 <= x <= 28 and 1 <= y <= 28 for x, y in f.g), (sid, i)
            assert not frames or frames[-1].g != f.g, (sid, i)
            frames.append(f)
        save_strip('a', sid, frames)
        check_strip(OUT / f'a-{sid}.png', n)
