"""T-149 A. Đài Lửa Tinh, neo chân (15, 27)."""
from math import cos, pi, sin, tau

from vfxlib import Frame, OUT, SPEC, check_strip, save_strip


def pedestal(f):
    """Giữ nguyên bệ đá, rãnh sáng và viên tinh thể mặt trước của T-139 A."""
    f.rect(11, 23, 19, 27, 'n4')
    f.poly([(6,21), (12,18), (18,18), (24,21), (18,24), (12,24)], 'n7')
    f.ellipse(15, 21, 7, 2, 't1')
    f.ellipse(15, 21, 5, 1, 't5')
    for s in (-1, 1):
        a, b = 15+9*s, 15+4*s
        f.poly([(a,21), (b,23), (b,27), (a-s,24)], 'n6' if s < 0 else 'n5')
        f.line(a-s, 24, b, 27, 'n5')
        f.line(a, 22, a-s, 24, 'n7')
        f.line(a-2*s, 24, a-2*s, 25, 'n4')
        f.line(b, 24, b, 26, 'n7')
        f.line(a, 21, b, 19, 'm1')
        f.line(a, 22, b, 24, 't3')
        f.line(a, 21, b, 23, 't5')
        f.line(b, 23, 15, 24, 't4')
    f.poly([(15,22), (18,24), (15,27), (12,24)], 't2')
    f.line(13, 24, 15, 26, 't4')
    f.line(17, 24, 15, 26, 't4')
    f.line(14, 24, 16, 24, 't5')
    f.line(15, 23, 15, 25, 't6')


def star(f, x, y, r):
    f.line(x-r, y, x+r, y, 'l4')
    f.line(x, y-r, x, y+r, 'l4')
    f.disc(x, y, r//2, 'l5')


def flame(f, h, lean, left, right):
    """Hai cánh lửa ôm lấy sống tinh thể gấp khúc."""
    w = 4 + (h >= 16)
    for s, height in [(-1, left), (1, right)]:
        tip = 15+s*(w+2), 21-height
        edge = 15+s*(w+2), 21-round(height*.4)
        f.poly([tip, edge, (15+s*3,21), (15,21)], 't3')
        f.line(*tip, 15+s*2, 20, 't5')
        f.line(*edge, 15+s*3, 21, 't4')

    # Chóp lắc xa hơn thân. Giữ phần lẻ ở khuỷu để các mặt đổi dần từng texel.
    tip = 15+round(lean), 21-h
    elbow = 13+lean/4, 21-round(h*.66)
    left_edge, right_edge = (15-w,17), (15+w,17)
    base = (15,21)
    back = elbow[0]+3, elbow[1]
    f.poly([base, left_edge, elbow, tip, back, right_edge], 't4')
    f.line(*left_edge, *elbow, 't3')
    f.line(*right_edge, *base, 't2')
    f.line(*back, *right_edge, 't3')
    f.line(*elbow, *tip, 't5')
    ridge = back[0], 21-round(h*.61)
    f.poly([base, left_edge, ridge, (17,17)], 't5')
    f.line(*left_edge, *base, 't5')
    f.poly([base, (13,18), ridge, (17,17)], 't6')
    f.line(*ridge, 15, 20, 't6')
    f.line(*tip, elbow[0]+1, elbow[1], 't6')


def ember(f, side, t):
    """Tàn lửa chậm dần khi bay lên, tắt trước khi sinh lại ở chân."""
    if not 0 <= t < .83:
        return
    x = 15 + side*round(9 + 1.4*sin(2.4*t))
    y = round(16 - 12*t + 5*t*t)
    if t < .1 or t > .7:
        f.px(x, y, 'l4')
    else:
        star(f, x, y, int(.24 <= t <= .56))


def dai_lua_chay(i, n):
    f = Frame()
    pedestal(f)
    # Lấy mẫu [0, 1) để từ khung cuối về đầu cũng chỉ tiến một bước.
    t = (i % n) / n
    a = tau*t
    flame(f, round(13 + 1.22*sin(a+.28)), 1.5 + 1.5*sin(a+.1),
          round(7 + 1.16*cos(a+.4)), round(7.2 - 1.44*cos(a-.02)))
    ember(f, -1, t)
    ember(f, 1, (t+.5) % 1)
    return f


def ray(f, side, t):
    """Đầu tia đi theo cung ném, đuôi vàng co hết trước khi hạt rơi."""
    if not 0 <= t <= 1:
        return
    x = 15 + side*round(5 + 6.4*(1 - (1-t)**2))
    y = round(17 - 32*t + 20*t*t)
    length = round(5*sin(pi*t/.8)) if t < .8 else 0
    f.line(x, y, x-side*length, y+length, 'l4')
    if t < .85:
        star(f, x, y, int(.08 <= t < .72) + int(.27 <= t < .55))


def dai_lua_kich(i, n):
    if i == n-1:
        # Giữ đài đã sáng hoặc chuyển thẳng sang khung đầu của dải cháy.
        return dai_lua_chay(-1, SPEC['dai-lua-chay'][0])

    f = Frame()
    pedestal(f)
    if i <= 3:
        # Mầm tinh thể co xuống rồi tụ sáng.
        h, w = [(3, 2), (2, 3), (4, 3), (6, 3)][i]
        f.poly([(15,21-h), (15+w,20), (15,22), (15-w,20)], 't4')
        f.line(15, 21-h, 15, 21, 't6')
        if i == 3:
            for s in (-1, 1):
                f.line(15+s*4, 18, 15+s, 21, 't5')
    elif i <= 7:
        # Bung nhanh, đỉnh lửa hất sang phải rồi bật nhẹ về.
        u = 1 - ((7-i)/4)**1.5
        flame(f, round(5+14*u), (0, 1, 1, 3)[i-4], round(1+12*u), round(2+10*u))
    else:
        u = (i-7)/(n-2-7)
        fall = u*u*(3-2*u)
        flame(f, round(19-7*fall), 2-2*fall, round(13-5*fall), round(12-6*fall))

    if i < 10:
        star(f, 15, (19, 19, 17, 16, 14, 13, 12, 11, 10, 9)[i],
             (0, 1, 2, 4, 6, 6, 4, 2, 1, 0)[i])
    ray(f, -1, (i-3)/8)
    ray(f, 1, (i-3.4)/8)
    ember(f, -1, (i-5)/8)
    ember(f, 1, (i-n)/SPEC['dai-lua-chay'][0] + .5)
    return f


if __name__ == '__main__':
    for sid, draw in [('dai-lua-kich', dai_lua_kich), ('dai-lua-chay', dai_lua_chay)]:
        n, _, loop = SPEC[sid]
        frames = [draw(i, n) for i in range(n)]
        for i, f in enumerate(frames):
            f.outline('n0')
            assert all(1 <= x <= 28 and 1 <= y <= 28 for x, y in f.g), (sid, i)
        for i in range(0 if loop else 1, n):
            assert frames[i].g != frames[i-1].g, (sid, i)
        save_strip('a', sid, frames)
        check_strip(OUT / f'a-{sid}.png', n)
