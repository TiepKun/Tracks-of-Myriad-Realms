"""Hang Rễ Gai B. Chỉ o-gai-dat giữ khung 8. Các dải khác gỡ sau khung 8."""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))

from math import cos, sin, tau
from vfxlib import Frame, OUT, PAL, save_strip, check_strip


def flash(f, x, y, r):
    for d in range(-r, r+1):
        c = 'l5' if abs(d) < r*.65 else 'l4'
        f.px(x+d, y, c)
        f.px(x, y+d, c)
    if r >= 3:
        f.disc(x, y, r*.44, 'v2')


def crystal(f, x, y, u, v, w):
    """Gốc (x,y), đỉnh (u,v), hai mặt và đường sáng dọc sống."""
    dx, dy = u-x, v-y
    length = (dx*dx + dy*dy)**.5
    a, b = -dy*w/length, dx*w/length
    def point(t, side=0):
        return x+t*dx+a*side, y+t*dy+b*side
    tip = (u, v)
    base = (x, y)
    for s, edge, face in [(-1,'l3','l4'), (1,'l2','l3')]:
        shoulder = point(.24, s)
        f.poly([base, shoulder, tip], edge)
        f.line(*shoulder, *tip, edge)
        f.poly([base, point(.31, s*.63), point(.82)], face)
    f.line(*base, *point(.87), 'l5')
    f.line(*point(.80), *tip, 'c2')
    f.px(*tip, 'c1')


def floor(f, r):
    for s in (-1, 1):
        for j in range(r+1):
            h = round((r-j)*.43)
            x = 15+s*j
            f.px(x, 22-h, 'l2')
            f.px(x, 22+h, 'l4' if j%5 < 3 else 'l3')
            if h > 1:
                f.px(x, 21+h, 'l2')
    f.line(15-r+2, 22, 15+r-2, 22, 'l5')


def thorns(f, h):
    for s in (-1, 1):
        crystal(f, 15+5*s, 22, 15+s*(6+round(h*.27)),
                22-round(h*(.61 if s < 0 else .72)), 2)
    crystal(f, 15, 24, 16, 22-h, min(3.5, 1+h*.21))
    if h >= 7:
        for s in (-1, 1):
            crystal(f, 15+s*2, 24, 15+s*6, 23-round(h*.32), 1.35)


def o_gai_dat(t):
    i = round(t*7)
    f = Frame()
    floor(f, [6,9,11,12,12,11,10,10][i])
    thorns(f, [1,3,7,12,14,12,10,9][i])
    if 1 <= i <= 6:
        for s in (-1, 1):
            flash(f, 15+s*(8+i%3), 21-2*i+s, [0,1,1,2,2,1,0][i])
    return f


def o_gai_dam(t):
    i = round(t*7)
    f = Frame()
    floor(f, [10,9,12,12,12,11,10,10][i])
    thorns(f, [9,6,15,20,18,14,11,9][i])
    if 2 <= i <= 6:
        for s in (-1, 1):
            for j in range(2):
                x = 15+s*(4+j*6)
                y = 3+j*5+abs(i-4)*2+s
                f.line(x, y, x-s, y+6-i, 'l4')
                f.px(x, y, 'v2')
        flash(f, 15, 14, [0,0,4,10,7,3,1][i])
    return f


def o_gai_het(t):
    i = round(t*7)
    f = Frame()
    if i < 6:
        floor(f, [10,11,12,12,10,7][i])
    if i < 3:
        thorns(f, [9,10,6][i])
    if i:
        for j in range(-3, 4):
            x = 15+j*(2+i*.21)
            y = 22-(1-j*j*.05)*[0,4,9,14,15,12,7,2][i]+(j%2)*2 + (j%4)*min(i, 7-i)
            if i < 6:
                crystal(f, x, y+2, x+j*.55, y-[0,1,3,4,2,1][i], 1.4)
            else:
                flash(f, round(x), round(y), 1 if i == 6 or j%2 else 0)
                f.px(x+1, y+2, 'v0')
    return f


def vo_giap(t):
    i = round(t*7)
    f = Frame()
    if i < 3:
        r = 5+i*2
        def p(x, y):
            return 15+x*r, 15+y*r
        for s in (-1, 1):
            f.poly([p(0,-1), p(s,-.56), p(.73*s,.43), p(0,1)],
                   'l3' if s < 0 else 'l2')
            f.line(*p(0,-1), *p(s,-.56), 'l5')
            f.line(*p(s,-.56), *p(.73*s,.43), 'v1')
            f.line(*p(.73*s,.43), *p(0,1), 'l4')
            crystal(f, *p(s*.45,.18), *p(s*1.25,-.93), r*.28)
        crystal(f, *p(0,.65), *p(0,-.71), r*.37)
        if i:
            crack = [(15,15-r),(13,13),(17,15),(14,17),(16,15+r)]
            for a,b in zip(crack, crack[1:]):
                f.line(*a,*b,'n2')
                f.line(a[0]+1,a[1],b[0]+1,b[1],'v2')
            if i == 2:
                for s in (-1,1):
                    f.line(16,15,15+s*7,12,'l5')
    else:
        for j in range(8):
            angle = tau*j/8+.29+.055*(i-3)
            a,b = cos(angle), sin(angle)
            r = [9,12,12,12,11][i-3] - j%2
            x,y = 15+r*a, 15+r*b
            if i < 7:
                d = [6,6,4,2][i-3]
                crystal(f, x-d*a+b, y-d*b-a, x,y,d*.39)
            else:
                flash(f, round(x), round(y), 1 if j%2 else 0)
        if i <= 5:
            f.disc(15,15, [7,5,2][i-3], 'l4')
            flash(f,15,15,[10,12,6][i-3])
        else:
            flash(f, 16, 12-i, 9-i)
    return f


def mat_giap(t):
    i = round(t*7)
    f = Frame()
    x = [14,13,15,17,19,20,21,21][i]
    y = [15,16,13,10,8,8,10,13][i]
    if i < 6:
        dx,dy = [(1,-3),(0,-4),(2,-5),(4,-5),(5,-2),(4,1)][i]
        crystal(f,x-dx,y-dy,x+dx,y+dy,[3,3,4,4,3,2][i])
    if 2 <= i <= 5:
        flash(f,13,16,[0,0,5,4,2,1][i])
        f.line(10,18,8,20,'l3')
        f.px(9,13,'l4')
    if i >= 5:
        for j in range(5):
            a = tau*j/5+i*.32
            r = 2+(i-5)*1.4
            flash(f, round(x+r*cos(a)), round(y+r*sin(a)), 1)
        if i == 6:
            flash(f,x,y,2)
    return f


if __name__ == '__main__':
    for draw in (o_gai_dat, o_gai_dam, o_gai_het, vo_giap, mat_giap):
        sid = draw.__name__.replace('_','-')
        frames = []
        counts = []
        for i in range(8):
            f = draw(i/7)
            counts.append(sum(max(c[:3]) >= 200 for c in f.g.values()))
            f.outline('l0')
            assert all(1 <= min(p) and max(p) <= 28 for p in f.g), (sid,i)
            assert not frames or frames[-1].g != f.g
            frames.append(f)
        print(sid, counts)
        assert min(counts) >= 25
        save_strip('b', sid, frames)
        print('check_strip', check_strip(OUT / f'b-{sid}.png'))
