"""T-139 B. Đài Lửa Tinh, neo chân (15, 27). dai-lua-kich chạy một lần, dai-lua-chay loop."""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))

from vfxlib import Frame, OUT, save_strip, check_strip


def pedestal(f):
    """Chân đá tròn hai tầng, miệng đài hắt lửa và ngọc nhỏ giữa vành."""
    f.ellipse(15, 25, 8, 2.4, 'n5')
    f.ellipse(15, 24, 8, 2.4, 'n7')
    f.ellipse(15, 23, 7, 3, 'n3')
    f.ellipse(15, 22, 10, 3, 'n5')
    f.ellipse(15, 21, 10, 3, 'v0')
    f.ellipse(15, 21, 9, 2.5, 'l1')
    f.ellipse(15, 21, 7, 1.5, 'l3')
    for s in (-1, 1):
        x = 15+8*s
        f.line(x, 20, x+s, 20, 'v1')
        f.line(x+s, 22, x-2*s, 23, 'l3')
        f.line(x-2*s, 23, 15+3*s, 23, 'l4')
        f.px(x-3*s, 24, 'n7')
    f.line(10, 22, 20, 22, 'l5')
    f.disc(15, 24, 2, 'n3')
    f.line(14, 24, 16, 24, 'c1')
    f.px(15, 25, 'c1')
    f.line(15, 23, 15, 24, 'c2')


def flame(f, h, lean, curl):
    """Bầu lửa tròn, ngọn chính lượn sang trái và đuôi cuộn ngược từ bên phải."""
    fire = Frame()
    w = 5 + (h >= 15)
    tip = 15+lean, 21-h
    x, y = 16+lean//2, 21-round(h*.69)
    fire.ellipse(15, 17, w, 4, 'l3')
    fire.poly([(15-w,17), (x,y), tip, (tip[0]+4,tip[1]+2),
               (x+3,y), (18,17)], 'l3')
    u, v = 15+w, 21-curl
    fire.poly([(17,17), (u,v+3), (u,v), (u+1,v+2),
               (u+1,16), (u-1,19), (16,20)], 'l3')
    fire.line(u, v+3, 18, 18, 'l4')
    fire.ellipse(15, 17, w-1, 3, 'l4')
    fire.poly([(11,17), (x+1,y), (tip[0]+2,tip[1]+2),
               (x+2,y), (17,17)], 'l4')
    peak = 16, 21-round(h*.57)
    fire.poly([(15,21), (12,17), peak, (18,17)], 'l5')
    fire.line(15, 20, *peak, 'v2')
    fire.outline('l2')
    fire.px(15, 22, None)
    f.paste(fire)


def ember(f, x, y, size):
    if size > 1:
        f.line(x, y+1, x, y+size-1, 'l3')
    f.px(x, y, 'l5' if size > 1 else 'l4')


def dai_lua_chay(t):
    i = round(t*7)
    f = Frame()
    pedestal(f)
    flame(f, (13,13,12,12,12,13,14,14)[i], (-3,-2,-2,-3,-4,-5,-5,-4)[i],
          (9,9,8,7,7,8,9,10)[i])
    for s, j in [(-1, (i+3)%8), (1, i)]:
        if j < 7:
            ember(f, 15+s*(10-j//3), 14-j+(s < 0), 1+int(1 <= j <= 3))
    return f


def dai_lua_kich(t):
    i = round(t*7)
    if i == 7:
        return dai_lua_chay(1)
    f = Frame()
    pedestal(f)
    if i < 2:
        f.ellipse(15, 20-i, 3+i, 1+i, 'l2')
        f.ellipse(15, 20, 2+i, 1, 'l4')
    else:
        flame(f, (9,15,18,16,13)[i-2], (-2,-4,-5,-3,-4)[i-2],
              (7,11,14,12,9)[i-2])
    if i < 4:
        y = (18,16,15,13)[i]
        r = (2,6,9,4)[i]
        f.disc(15, y, (1,3,5,2)[i], 'l4')
        f.line(15-r, y, 15+r, y, 'l5')
        f.line(15, y-r+1, 15, y+r//2, 'l5')
        f.disc(15, y, r//3, 'v2')
    if 2 <= i <= 6:
        j = i-2
        for s in (-1, 1):
            x = 15+s*(7,10,11,11,10)[j]
            y = (17,13,10,9,10)[j]+s
            ember(f, x, y, (2,3,3,2,1)[j])
            if j < 4:
                ember(f, 15+s*(6+j), 11-3*j, 4-j)
    return f


if __name__ == '__main__':
    for draw in (dai_lua_kich, dai_lua_chay):
        sid = draw.__name__.replace('_', '-')
        frames = []
        counts = []
        for i in range(8):
            f = draw(i/7)
            counts.append(sum(max(c[:3]) >= 200 for c in f.g.values()))
            f.outline('n0')
            assert all(1 <= min(p) and max(p) <= 28 for p in f.g), (sid, i)
            assert not frames or frames[-1].g != f.g
            frames.append(f)
        if draw is dai_lua_chay:
            assert frames[-1].g != frames[0].g
        print(sid, counts)
        assert min(counts) >= 25
        save_strip('b', sid, frames)
        print('check_strip', check_strip(OUT / f'b-{sid}.png'))
