"""T-139 A. Đài Lửa Tinh, neo chân (15, 27). dai-lua-kich chạy một lần, dai-lua-chay loop."""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))

from vfxlib import Frame, PAL, OUT, save_strip, check_strip


def pedestal(f):
    """Bệ đá vát cạnh, rãnh sáng chạy xuống viên tinh thể mặt trước."""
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

    tip = 15+lean, 21-h
    elbow = 13+lean//2, 21-round(h*.66)
    left_edge, right_edge = (15-w,17), (15+w,17)
    base = (15,21)
    back = elbow[0]+3, elbow[1]
    f.poly([base, left_edge, elbow, tip, back, right_edge], 't4')
    f.line(*left_edge, *elbow, 't3')
    f.line(*right_edge, *base, 't2')
    f.line(*back, *right_edge, 't3')
    f.line(*elbow, *tip, 't5')
    ridge = 16+lean//2, 21-round(h*.61)
    f.poly([base, left_edge, ridge, (17,17)], 't5')
    f.line(*left_edge, *base, 't5')
    f.poly([base, (13,18), ridge, (17,17)], 't6')
    f.line(*ridge, 15, 20, 't6')
    f.line(*tip, elbow[0]+1, elbow[1], 't6')


def dai_lua_chay(t):
    i = round(t*7)
    f = Frame()
    pedestal(f)
    flame(f, (13,14,14,13,12,12,12,13)[i], (2,3,3,2,1,0,0,1)[i],
          (8,7,7,6,6,7,8,8)[i], (6,6,7,8,9,8,7,6)[i])
    for s, j in [(-1, i), (1, (i+4)%8)]:
        if j < 7:
            star(f, 15+s*(9+j//4), 16-j, int(2 <= j <= 4))
    return f


def dai_lua_kich(t):
    i = round(t*7)
    if i == 7:
        return dai_lua_chay(1)
    f = Frame()
    pedestal(f)
    if i < 2:
        f.poly([(15,17-i), (18,20), (15,22), (12,20)], 't4')
        f.line(15, 17-i, 15, 21, 't6')
    else:
        flame(f, (10,17,19,16,12)[i-2], (0,1,3,2,0)[i-2],
              (5,10,13,11,8)[i-2], (5,11,12,9,6)[i-2])
    if i < 5:
        star(f, 15, (18,16,14,12,10)[i], (2,5,6,4,1)[i])
    if 1 <= i <= 5:
        for s in (-1, 1):
            x, y = 15+s*(6,8,10,11,11)[i-1], (16,12,9,6,4)[i-1]
            k = (1,4,5,3,0)[i-1]
            f.line(x, y, x-s*k, y+k, 'l4')
            star(f, x, y, (0,1,2,1,0)[i-1])
    if 3 <= i <= 6:
        for s in (-1, 1):
            star(f, 15+s*(12-i//2), 19-i, int(i >= 4 and (s > 0 or i < 6)))
    return f


if __name__ == '__main__':
    bright = {PAL[c] for c in ('t5', 't6', 'l4', 'l5')}
    for draw in (dai_lua_kich, dai_lua_chay):
        sid = draw.__name__.replace('_', '-')
        frames = [draw(i/7) for i in range(8)]
        counts = []
        for i, f in enumerate(frames):
            f.outline('n0')
            counts.append(sum(c in bright for c in f.g.values()))
            assert counts[-1] >= 25, (sid, i, counts)
            assert all(1 <= x <= 28 and 1 <= y <= 28 for x, y in f.g), (sid, i)
            assert not i or f.g != frames[i-1].g
        if draw is dai_lua_chay:
            assert frames[-1].g != frames[0].g
        save_strip('a', sid, frames)
        print(sid, check_strip(OUT / f'a-{sid}.png'), counts)
