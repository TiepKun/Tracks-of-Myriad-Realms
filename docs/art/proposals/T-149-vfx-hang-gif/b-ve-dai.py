"""T-149 B · Đài Lửa Tinh, neo chân (15, 27). Giữ khung kích cuối hoặc nối sang cháy."""
from math import cos, sin, tau

from vfxlib import Frame, OUT, SPEC, check_strip, save_strip


def pedestal():
    """Chân đá, vành hắt lửa và viên ngọc giữ nguyên vị trí của T-139 B."""
    f = Frame()
    f.ellipse(15, 25, 8, 2.4, 'n5')
    f.ellipse(15, 24, 8, 2.4, 'n7')
    f.ellipse(15, 23, 7, 3, 'n3')
    f.ellipse(15, 22, 10, 3, 'n5')
    f.ellipse(15, 21, 10, 3, 'v0')
    f.ellipse(15, 21, 9, 2.5, 'l1')
    f.ellipse(15, 21, 7, 1.5, 'l3')
    for s in (-1, 1):
        x = 15 + 8*s
        f.line(x, 20, x+s, 20, 'v1')
        f.line(x+s, 22, x-2*s, 23, 'l3')
        f.line(x-2*s, 23, 15+3*s, 23, 'l4')
        f.px(x-3*s, 24, 'n7')
    f.line(10, 22, 20, 22, 'l5')
    f.disc(15, 24, 2, 'n3')
    f.line(14, 24, 16, 24, 'c1')
    f.px(15, 25, 'c1')
    f.line(15, 23, 15, 24, 'c2')
    return f


def flame(f, h, lean, curl, angle):
    """Bầu tròn, ngọn nghiêng trái, đuôi cuộn bên phải và lõi sáng lệch pha."""
    fire = Frame()
    w = 5 + min(1, max(0, (h-14.25)/2))
    tip = 15 + round(lean), 21 - round(h)
    x = 15.75 + lean*.5 + .45*cos(angle)
    y = 21 - round(h*.69 + .3*sin(2*angle))
    fire.ellipse(15, 17, w, 4, 'l3')
    fire.poly([(15-w, 17), (x, y), tip, (tip[0]+4, tip[1]+2),
               (x+3, y), (18, 17)], 'l3')
    u, v = 15+round(w), 21-round(curl)
    fire.poly([(17, 17), (u, v+3), (u, v), (u+1, v+2),
               (u+1, 16), (u-1, 19), (16, 20)], 'l3')
    fire.line(u, v+3, 18, 18, 'l4')
    fire.ellipse(15, 17, w-1, 3, 'l4')
    fire.poly([(11, 17), (x+1, y), (tip[0]+2, tip[1]+2),
               (x+2, y), (17, 17)], 'l4')
    peak = round(15.75 + .5*sin(angle+.9)), 21 - round(h*.57 + .4*sin(2*angle-.6))
    fire.poly([(15, 21), (12, 17), peak, (18, 17)], 'l5')
    fire.line(15, 20, *peak, 'v2')
    fire.outline('l2')
    fire.px(15, 22, None)
    f.paste(fire)


def ember(f, x, y, size, age):
    if size > 1:
        f.line(x, y+1, x, y+size-1, 'l3')
    f.px(x, y, 'l5' if size > 1 else ('l3' if age > .85 else 'l4'))


def drifting_embers(f, phase, loop):
    """Hai tàn lửa bay chậm dần, tắt trước khi sinh lại ở miệng đài."""
    for s, start in ((-1, .60), (1, .875)):
        age = phase - start
        if loop:
            age %= 1
        if 0 <= age < .83:
            t = age / .83
            x = 15 + s*(9.5 + sin(tau*t/2) - 2*t)
            y = 14 + (s < 0) - 11*t + 4*t*t
            ember(f, x, y, 1 + (.1 < t < .55), t)


def burst(f, i):
    """Hai cặp tàn bắn lệch nhịp. Cặp ngoài rơi xuống, cặp trong vụt lên cao."""
    for s in (-1, 1):
        t = (i - 4 - (s > 0)) / 7
        if 0 <= t <= 1:
            x = 15 + s*(6 + 12*t - 7*t*t)
            y = 17 + s - 24*t + 17*t*t
            ember(f, x, y, 1 + (t < .8) + (.1 < t < .55), t)
        t = (i - 5 - (s < 0)) / 5
        if 0 <= t <= 1:
            x = 15 + s*(6.5 + 5*t - 2*t*t)
            y = 12.5 + s*.5 - 16*t + 6*t*t
            ember(f, x, y, 1 + round(3*(1-t)**2), t)


def ignition(f, i):
    """Đốm mồi co về giữa, lóe chữ thập rồi thu tia vào ngọn lửa."""
    if i < 5:
        r = (2, 3, 2, 4, 5)[i]
        f.ellipse(15, 20-(i >= 3), r, 1+(i >= 3), 'l2')
        f.ellipse(15, 20, r-1, 1, 'l4')
    if i < 3:
        for s in (-1, 1):
            f.px(15+s*(6-2*i), 18-(i == 1), ('l3', 'l4', 'l5')[i])
    if i < 7:
        y = (19, 18, 19, 17, 16, 15, 13)[i]
        r = (1, 2, 1, 4, 7, 9, 4)[i]
        f.disc(15, y, r*.55, 'l4')
        f.line(15-r, y, 15+r, y, 'l5')
        f.line(15, y-r+1, 15, y+r//2, 'l5')
        f.disc(15, y, 1 if i == 2 else r//3, 'v2')


def sway(a):
    """Một chu kỳ 2π cho cả chiều cao, độ nghiêng và nhánh lửa phụ."""
    h = 13 - 1.15*sin(a-.2) + .15*sin(2*a)
    lean = -3.5 + 1.65*sin(a+.3)
    curl = 8.5 + 1.3*cos(a+.55) - .16*sin(2*a)
    return h, lean, curl


def dai_lua_chay(i, n):
    f = pedestal()
    phase = i/n
    a = tau*phase
    flame(f, *sway(a), a)
    drifting_embers(f, phase, loop=True)
    return f


def dai_lua_kich(i, n):
    f = pedestal()
    if i >= 5:
        # Tính lùi theo ms để khung cuối trùng tư thế ngay trước pha 0 của vòng cháy.
        count, ms, _ = SPEC['dai-lua-chay']
        remaining = (n-1-i) * SPEC['dai-lua-kich'][1]
        phase = (count-1 - remaining/ms) / count
        a = tau*phase
        if i < 8:
            # Bung nhanh rồi chậm lại khi chạm đỉnh.
            u = ((8-i)/3)**2
            h, lean, curl = 18-9*u, -5+3*u, 14-8*u
        else:
            # Ngọn dội nhẹ rồi hòa dần vào dao động của vòng cháy.
            t = (i-8) / (n-1-8)
            k = t*t*(3-2*t)
            h, lean, curl = sway(a)
            h = 18 + (h-18)*k
            lean = -5 + (lean+5)*k + 1.5*sin(tau*t)*(1-t)
            curl = 14 + (curl-14)*k
        flame(f, h, lean, curl, a)
        drifting_embers(f, phase, loop=False)
    burst(f, i)
    ignition(f, i)
    return f


if __name__ == '__main__':
    for draw in (dai_lua_kich, dai_lua_chay):
        sid = draw.__name__.replace('_', '-')
        n = SPEC[sid][0]
        frames = [draw(i, n) for i in range(n)]
        for i, f in enumerate(frames):
            f.outline('n0')
            assert all(1 <= x <= 28 and 1 <= y <= 28 for x, y in f.g), (sid, i)
            assert all(f.g != prev.g for prev in frames[:i]), (sid, i)
        save_strip('b', sid, frames)
        check_strip(OUT / f'b-{sid}.png', n)
