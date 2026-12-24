"""Phương án B · Hang đá tự nhiên: thác nước ngọc, nấm sáng, rêu."""
from kit import *
from a_den import door, door_thorns, tuft


def rock(L, x, y, w, h, m='tim', base=3, moss=0.):
    """Tảng đá: mặt trên sáng, sườn trái vừa, sườn phải tối, cạnh gãy."""
    j = lambda k: (L.r.random()-.5)*2*k
    l, r, t = x-w/2, x+w/2, y-h
    a, b_, c_, d_ = (l+w*.16+j(2), t+h*.10+j(2)), (x-w*.05+j(3), t+j(1.5)), (r-w*.2+j(2), t+h*.12+j(2)), (r-j(1), t+h*.42)
    k1, k2, k3 = (l+w*.10, t+min(h*.42, w*.5)), (x-w*.02+j(3), t+min(h*.5, w*.62)), (r-w*.24, t+min(h*.4, w*.5))
    out = [(l-1, y), (l-1, t+h*.45), (a[0]-1, a[1]-1), (b_[0], b_[1]-1), (c_[0]+1, c_[1]-1), (d_[0]+1, d_[1]), (r+1, y)]
    L.poly(m, 0, *out)
    L.poly(m, base, (l, y), (l, t+h*.45), a, b_, c_, d_, (r, y))
    L.poly(m, base+2, (l, t+h*.45), a, b_, c_, k3, k2, k1)
    L.poly(m, base-1, d_, c_, k3, (r-w*.3+j(2), y), (r, y))
    L.poly(m, base+1, k1, k2, (x-w*.1+j(3), y), (l+w*.06, y))
    L.line(m, base+3, (l+1, t+h*.45), a, b_, c_)
    L.line(m, base+3, k1, k2)
    L.line(m, base-2, k2, (x+j(4), y-h*.12))
    if h > 24:
        for _ in range(int(h/14)):
            u, v = x+j(w*.32), y-L.r.random()*h*.45
            L.line(m, base-1 if L.r.random() < .6 else base+2, (u, v), (u+j(4), v+5))
    if L.r.random() < moss:
        for _ in range(int(w/3)):
            u = l+w*.12+L.r.random()*w*.7
            v = t+h*.12+L.r.random()*min(8, h*.3)
            L.oval(u, v, L.ri(2, 4), 2, 'reu', 3+L.ri(0, 1))
            L.line('reu', 5, (u-2, v-2), (u+1, v-2))
            if L.r.random() < .5:
                L.line('reu', 3, (u, v+2), (u, v+L.ri(4, 9)))


def cliff(L, x0, x1, foot, tall, rows=3, m='tim', base=3, moss=.4):
    """Vách đá xếp lớp từ xa (tối) tới gần (sáng)."""
    for k in range(rows):
        x = x0-10+k*7
        while x < x1+10:
            w = L.ri(24, 44)
            f = foot(x+w/2)
            h = tall*(1-k/rows*.82)+L.ri(-7, 7)
            rock(L, x+w/2, f-(rows-1-k)*3, w, max(12, h), m, base-(rows-1-k)*.99+.3, moss if k else moss*.6)
            x += w*.74


def mushroom(L, x, y, s, m='nam'):
    """Nấm sáng: tán tròn đốm trắng, cổ kem, bụng tán phát sáng."""
    r = s
    L.oval(x, y+1, r*.6, r*.22+1, 'tim', 0)
    L.poly('xuong', 2, (x-r*.28, y), (x-r*.2, y-r*1.2), (x+r*.22, y-r*1.2), (x+r*.3, y))
    L.poly('xuong', 5, (x-r*.28, y), (x-r*.2, y-r*1.2), (x+r*.02, y-r*1.2), (x, y))
    cy = y-r*1.25
    L.oval(x, cy+r*.12, r+1, r*.42+1, m, 0)
    L.oval(x, cy+r*.14, r, r*.36, m, 6)
    if r > 6:
        for k in range(-3, 4):
            L.line(m, 4, (x+k*r*.12, cy+r*.1), (x+k*r*.28, cy+r*.42))
    box = (x-r, cy-r*.85, x+r, cy+r*.62)
    L.d.pieslice([round(v) for v in (box[0]-1, box[1]-1, box[2]+1, box[3]+1)], 180, 360, code(m, 0))
    L.d.pieslice([round(v) for v in box], 180, 360, code(m, 3))
    L.d.pieslice([round(v) for v in (x-r, cy-r*.83, x+r*.62, cy+r*.5)], 180, 360, code(m, 4))
    if r > 4:
        L.oval(x-r*.3, cy-r*.5, r*.4, r*.18, m, 5)
        for u, v, q in ((-.55, -.25, .13), (-.05, -.42, .17), (.45, -.3, .13), (.72, -.1, .08), (-.25, -.66, .09), (.25, -.62, .09)):
            L.oval(x+u*r, cy+v*r, max(1, q*r), max(1, q*r*.7), 'xuong', 5)
    L.line(m, 6, (x-r+1, cy), (x+r-1, cy))


def shrooms(L, x, y, n=4, s=7):
    P = sorted([(x+L.ri(-14, 14), y+L.ri(-6, 6), L.ri(max(3, s-4), s+2)) for _ in range(n)], key=lambda p: p[1])
    for u, v, q in P:
        mushroom(L, u, v, q)


def pool_mask(cx, cy, rx, ry, seed):
    a = np.arctan2((YY-cy)/ry, (XX-cx)/rx)
    q = np.hypot((XX-cx)/rx, (YY-cy)/ry)
    w = 1+.10*np.sin(a*3+seed)+.06*np.sin(a*5+seed*2)
    return q < w


def paint_pool(L, s):
    a = L.arr()
    er = lambda m, k: m & np.roll(m, k, 0) & np.roll(m, -k, 0) & np.roll(m, k, 1) & np.roll(m, -k, 1)
    grow = s | np.roll(s, 3, 0) | np.roll(s, -3, 0) | np.roll(s, 4, 1) | np.roll(s, -4, 1)
    a[grow] = code('tim', 5)
    a[grow & ~np.roll(grow, 1, 0)] = code('tim', 7)
    a[s] = code('tim', 1)                                      # bờ dốc
    s2 = s & np.roll(s, 5, 0)
    a[s2] = code('nuoc', 3)
    n = noise(91, 13)
    in1, in2 = er(s2, 6), er(er(s2, 9), 7)
    a[in1 & (n > .3)] = code('nuoc', 4)
    a[in2 & (n > .36)] = code('nuoc', 3); a[in2 & (n > .55)] = code('nuoc', 2)
    a[s2 & ~np.roll(s2, 1, 0)] = code('nuoc', 7)
    a[s2 & ~np.roll(s2, 2, 0) & np.roll(s2, 1, 0)] = code('nuoc', 5)
    L.put(a)
    return s2


def fall(L, x, y0, y1, w):
    """Thác: dải nước đứng, mép tối, chân tung bọt (sọc chạy là lớp động)."""
    L.box(x-w-2, y0, x+w+2, y1, 'nuoc', 1)
    for k in range(-w, w+1):
        l = 4+int(1.6*math.sin(k*1.9)+.9*math.sin(k*.7+1))
        L.line('nuoc', l, (x+k, y0), (x+k, y1))
    L.box(x-w, y0, x+w, y0+2, 'nuoc', 7)
    for _ in range(w*3):
        L.oval(x+L.ri(-w-3, w+3), y1+L.ri(-3, 3), L.ri(2, 4), 2, 'nuoc', 6 if L.r.random() < .5 else 7)


def build():
    L = Layer(2)
    # nền đá tự nhiên
    n = noise(41, 34)*.6+noise(42, 11)*.4
    f = noise(43, 5)
    a = np.full((H, W), code('tim', 3))
    a[n > .56] = code('tim', 4); a[n < .36] = code('tim', 2)
    a[(f > .83)] = code('tim', 4); a[(f < .13)] = code('tim', 2)
    # đường mòn cát
    way = curve([(tx(10), 880, 50), (tx(9.8), ty(26), 46), (tx(7.6), ty(20.5), 44), (tx(9.8), ty(13), 62), (tx(11), ty(7.5), 42), (tx(10), ty(0), 44)], 8)
    dist = np.full((H, W), 9.)
    for x, y, r in way:
        dist = np.minimum(dist, np.hypot(XX-x, (YY-y)*1.15)/r)
    e = dist+(noise(44, 12)-.5)*.5+(noise(45, 5)-.5)*.14
    P_ = e < 1
    a[P_] = code('dat', 4); a[P_ & (n > .5)] = code('dat', 5); a[P_ & (e < .72) & (f > .6)] = code('dat', 5); a[P_ & (f > .85)] = code('dat', 6)
    a[P_ & (e > .9)] = code('dat', 3)
    a[~P_ & (e < 1.06)] = code('tim', 1)
    # rêu
    g = wall_near()*.55+noise(46, 22)*.62+noise(47, 7)*.2
    M = (g > .80) & (e > 1.12)
    a[M] = code('reu', 3); a[M & (f > .52)] = code('reu', 4); a[M & (f < .22)] = code('reu', 2); a[M & ~np.roll(M, 1, 0)] = code('reu', 5)
    a[~M & np.roll(M, 1, 0)] = code('tim', 1); a[~M & np.roll(M, 2, 0) & ~np.roll(M, 1, 0)] = code('tim', 2)
    L.put(a)
    # đá lát tự nhiên hai bên đường và trên đường
    for _ in range(330):
        x, y = L.ri(66, 700), L.ri(118, 780)
        q = e[y, x]
        if q > 1.1 and not M[y, x]:
            w, h = L.ri(5, 15), L.ri(3, 7)
            L.oval(x, y+1, w+1, h+1, 'tim', 1); L.oval(x, y, w, h, 'tim', 4); L.oval(x-1, y-1, w*.8, h*.65, 'tim', 5); L.line('tim', 6, (x-w*.6, y-h*.6), (x+w*.2, y-h*.8))
        elif q < .9 and L.r.random() < .8:
            w = L.ri(5, 13)
            L.oval(x, y+1, w+1, w*.45+1, 'dat', 2); L.oval(x, y, w, w*.45, 'dat', 5); L.oval(x-1, y-1, w*.75, w*.28, 'dat', 6)
    ys, xs = np.nonzero((e > .97) & (e < 1.12) & (XX > 70) & (XX < 700) & (YY > 120))
    for i in L.r.permutation(len(ys))[:150]:
        x, y = xs[i], ys[i]
        if L.r.random() < .5:
            tuft(L, x, y+2, 'reu', L.ri(5, 9), L.ri(4, 6), 4)
        else:
            q = L.ri(2, 5); L.oval(x, y+1, q+1, q*.7+1, 'tim', 0); L.oval(x, y, q, q*.7, 'tim', 4); L.line('tim', 6, (x-q+1, y-q*.4), (x, y-q*.7))
    ys, xs = np.nonzero(M)
    for i in L.r.permutation(len(ys))[:260]:
        tuft(L, xs[i], ys[i]+2, 'reu', L.ri(4, 8), L.ri(3, 5), 4)
        if L.r.random() < .22:
            for k in range(4):
                u, v = xs[i]+L.ri(-6, 6), ys[i]+L.ri(-4, 3); L.box(u, v, u+1, v+1, ('ngoc', 'nam', 'xuong')[L.ri(0, 2)], 5); L.dot(u, v, 'xuong', 7)
    # hồ nước nông
    S = pool_mask(tx(15.3), ty(3.1), 92, 44, 1.) | pool_mask(tx(4.2), ty(22.6), 104, 42, 3.) | pool_mask(tx(1.6), ty(20.5), 46, 26, 2.)
    water = paint_pool(L, S)
    for x, y in ((tx(13.5), ty(4.1)), (tx(16.8), ty(3.9)), (tx(3), ty(23.4)), (tx(5.8), ty(22.2)), (tx(6.2), ty(23.3))):
        L.oval(x, y+1, 8, 4, 'nuoc', 1); L.oval(x, y, 8, 4, 'reu', 4); L.oval(x-1, y-1, 5, 2, 'reu', 5); L.poly('nuoc', 3, (x, y), (x+9, y-3), (x+9, y+1))
        if L.r.random() < .7:
            for k in (-3, 0, 3):
                L.poly('ngoc', 5, (x-2+k-2, y-2), (x-2+k*1.3, y-7), (x-2+k+2, y-2))
            L.dot(x-2, y-4, 'vang', 6)
    # vách bắc
    L.box(0, 0, W, 96, 'tim', 0)
    wob = noise(48, 60)
    cliff(L, -10, W+10, lambda x: 113+int(wob[60, int(min(max(x, 0), W-1))]*10)-5 if abs(x-384) > 66 else 106, 112, 4, base=3.4)
    for x in range(-4, W, 13):                                 # thạch nhũ
        h = L.ri(8, 34)
        if abs(x-384) > 34:
            L.poly('tim', 0, (x-6, -2), (x+6, -2), (x, h+1)); L.poly('tim', 2, (x-5, -2), (x+4, -2), (x, h)); L.line('tim', 4, (x-4, 0), (x-1, h-4))
    door(L, 384, 108, 'tim', 'ngoc')
    fx = tx(15.3)
    fall(L, fx, 8, ty(1.8), 15)
    for s in (-1, 1):
        for k in range(4):
            rock(L, fx+s*(25+k % 2*8), 40+k*30, 26, 34, 'tim', 3.4, 1)
    root(L, [(150, -8, 12), (176, 26, 12), (160, 66, 10), (190, 104, 8), (238, 124, 5), (286, 128, 1)], thorns=6, moss='reu')
    root(L, [(300, -8, 8), (290, 24, 7), (306, 60, 6), (296, 104, 4), (276, 122, 1)], thorns=3, moss='reu')
    root(L, [(470, -8, 9), (482, 26, 8), (468, 64, 6), (480, 108, 4), (502, 124, 1)], thorns=4, moss='reu')
    root(L, [(30, -8, 13), (60, 30, 12), (44, 80, 10), (76, 118, 7), (120, 140, 4), (150, 144, 1)], thorns=5, moss='reu')
    for x in range(8, W, 23):
        if abs(x-384) > 50 and abs(x-fx) > 26:
            h, y = L.ri(14, 52), 0
            while y < h:
                u = x+math.sin(y*.17+x)*2; L.oval(u, y, 2, 1, 'reu', 3+L.ri(0, 2)); L.dot(u-1, y-1, 'reu', 6); y += 3
    # vách hai bên
    def edge(side):
        for k, inset in enumerate((-34, -14, 2)):
            y = 96
            while y < H+40:
                h = L.ri(34, 58)
                x = 30+inset+L.ri(-4, 6)
                rock(L, x if side == 0 else W-x, y+h*.4, L.ri(40, 58), h, 'tim', 1.6+k*.9, .55)
                y += L.ri(22, 34)
    edge(0); edge(1)
    for side in (0, 1):
        q = (lambda x: x) if side == 0 else (lambda x: W-x)
        root(L, [(q(4), 60, 10), (q(30), 160, 12), (q(12), 280, 11), (q(34), 400, 12), (q(10), 520, 11), (q(32), 660, 12), (q(12), 840, 11)], thorns=9, moss='reu')
    for x, y, k, s in ((86, 250, 5, 9), (690, 330-50, 4, 8), (690, 560, 6, 10), (84, 690, 5, 9), (690, 740, 4, 8), (208, 140, 4, 7), (474, 138, 4, 7), (560, 700, 3, 6), (250, 440, 3, 6)):
        shrooms(L, x, y, k, s)
    for x, y, h in ((92, 150, 30), (676, 200, 26), (694, 640, 34), (70, 640, 22), (640, 172, 20)):
        crystal(L, x, y, h, 5)

    def block(seed, l, r, t, f, b, wf=None):
        K = Layer(seed)
        K.box(l, t+6, r, b-4, 'tim', 2)
        for y in range(t+12, f, 15):
            for x in range(l+12, r-2, 27):
                rock(K, x+K.ri(-4, 4)+(y//15 % 2)*8, y+K.ri(-2, 3)+6, K.ri(28, 38), K.ri(18, 24), 'tim', 2.6, .9)
        s = K.arr() != CLEAR
        g_ = noise(seed, 20)*.6+noise(seed+1, 7)*.4
        ka = K.arr(); mm = s & (g_ > .54) & (YY < f-4) & (XX > l+4) & (XX < r-4)
        ka[mm] = code('reu', 3); ka[mm & (f_ > .5)] = code('reu', 4); ka[mm & ~np.roll(mm, 1, 0)] = code('reu', 6); ka[s & ~mm & np.roll(mm, 1, 0)] = code('tim', 1)
        K.put(ka)
        for _ in range(26):
            x, y = K.ri(l+8, r-8), K.ri(t+12, f-8)
            if mm[y, x]:
                tuft(K, x, y, 'reu', K.ri(5, 9), 5, 4)
        cliff(K, l+8, r-8, lambda x: b, b-f+8, 3, base=3.4, moss=.8)
        return K

    f_ = f
    WB = block(22, 56, tx(4), ty(10, 2), ty(20, 2), ty(20))
    EB = block(23, tx(16), 712, ty(8, 2), ty(16, 2), ty(16))
    wx = tx(2.1)
    st = Layer(24)                                             # suối trên khối vách tây rồi đổ thành thác
    cc = curve([(66, 330, 7), (110, 370, 9), (90, 430, 10), (wx, 480, 12), (wx, 534, 13)])
    dd = np.full((H, W), 9.)
    for x, y, r in cc:
        dd = np.minimum(dd, np.hypot(XX-x, YY-y)/r)
    ka = WB.arr(); ka[(dd < 1.35) & (YY < 536)] = code('tim', 1); ka[(dd < 1) & (YY < 536)] = code('nuoc', 4); ka[(dd < .5) & (YY < 536)] = code('nuoc', 5); WB.put(ka)
    fall(WB, wx, 530, ty(20.3), 13)
    root(WB, [(60, 300, 10), (112, 330, 11), (150, 400, 11), (164, 500, 10), (178, 560, 7), (196, 598, 1)], thorns=7, moss='reu')
    shrooms(WB, 160, 588, 4, 8); shrooms(WB, 150, 460, 3, 9); crystal(WB, 74, 590, 24, 5)
    root(EB, [(710, 262, 11), (660, 290, 11), (612, 350, 11), (620, 430, 10), (600, 480, 7), (584, 502, 1)], thorns=7, moss='reu')
    shrooms(EB, 660, 492, 5, 9); crystal(EB, 672, 400, 34, 6); shrooms(EB, 596, 360, 3, 8)
    G = Layer(31)                                              # nấm khổng lồ (5.5, 6)
    gx, gy = tx(5.5), ty(6)
    G.oval(gx, gy+4, 46, 17, 'tim', 0); G.oval(gx, gy+2, 44, 15, 'reu', 3); G.oval(gx-3, gy, 36, 10, 'reu', 4)
    for x in range(-40, 41, 8):
        tuft(G, gx+x, gy+12-abs(x)*.15, 'reu', 8, 5, 4)
    mushroom(G, gx-28, gy+6, 17); mushroom(G, gx+30, gy+8, 14); mushroom(G, gx, gy+6, 47); mushroom(G, gx+14, gy+15, 8); mushroom(G, gx-14, gy+15, 7)
    C = Layer(32)
    cx, cy = tx(15), ty(22)
    C.oval(cx, cy+4, 44, 15, 'tim', 0)
    for dx, dy, w, h in ((-24, 2, 30, 24), (22, 2, 32, 26), (0, -2, 36, 34), (-8, 12, 26, 15), (18, 12, 24, 14)):
        rock(C, cx+dx, cy+dy, w, h, 'tim', 3.6, .8)
    crystal(C, cx+2, cy-14, 54, 7); crystal(C, cx-28, cy+10, 26, 5); crystal(C, cx+32, cy+10, 24, 5); shrooms(C, cx+4, cy+14, 3, 6)
    F = Layer(41)
    yb = 784
    for i in range(5):
        v = yb+i*10
        L.box(336, v, 432, v+9, 'dat', 5-i); L.line('dat', 7-i, (338, v), (430, v)); L.box(336, v+6, 432, v+9, 'dat', max(0, 3-i))
    for a0, a1 in ((-10, 330), (438, W+10)):
        cliff(F, a0, a1, lambda x: H+6, 58, 2, base=2.8, moss=1)
    rock(F, 318, H+4, 44, 84, 'tim', 3.4, 1); rock(F, 450, H+4, 44, 80, 'tim', 3.4, 1)
    root(F, [(40, H+4, 12), (120, 800, 12), (220, 812, 10), (290, 780, 7), (322, 744, 2)], thorns=6, moss='reu')
    root(F, [(730, H+4, 12), (650, 804, 12), (550, 812, 10), (478, 782, 7), (446, 746, 2)], thorns=6, moss='reu')
    shrooms(F, 280, 822, 5, 11); shrooms(F, 498, 824, 5, 11); crystal(F, 230, 826, 34, 6); crystal(F, 560, 828, 38, 6)
    glow = [(86, 244), (690, 275), (690, 552), (84, 684), (690, 734), (208, 134), (474, 132), (160, 580), (660, 486), (280, 800), (498, 800), (560, 696), (250, 436)]
    lights = [(x, y, 92, 1, 1.5) for x, y in glow]+[(gx, gy-20, 150, 1, 2.0), (384, 90, 110, 2, 1.4), (cx, cy-14, 100, 2, 1.7), (fx, ty(2.6), 120, 3, .8), (tx(3.4), ty(22), 130, 3, .8), (tx(10), ty(12), 150, 1, 1.0), (tx(10), ty(26), 130, 1, 1.1)]
    fl1, fl2 = (fx, 11, ty(1.8)-2, 13), (wx, 533, ty(20.3)-2, 11)
    ys, xs = np.nonzero(water & np.roll(water, 9, 0) & np.roll(water, 9, 1) & np.roll(water, -9, 1))
    rp = np.random.default_rng(8)
    pick = [(int(xs[i]), int(ys[i]), int(rp.integers(5, 12)), rp.random()*6.28) for i in rp.permutation(len(ys))[:46]]
    hexs = RAMPS['nuoc'].split()

    def ripple(im, t, x0, y0):
        d = ImageDraw.Draw(im)
        for x, y, w, p in pick:
            s = math.sin(t*1.6+p)
            if s > -.2:
                k = int(w*(.5+.5*s)); u = x-x0+int(2*math.sin(t+p))
                d.line((u-k, y-y0, u+k, y-y0), '#'+hexs[6]); d.line((u-k//2, y-y0+1, u+k//2, y-y0+1), '#'+hexs[5])

    def streaks(im, t, x0, y0):
        d = ImageDraw.Draw(im)
        for x, a_, b_, w in (fl1, fl2):
            for k in range(-w+1, w, 2):
                sp, ln = 46+(k*7 % 5)*9, 9+(k*5 % 7)
                y = a_+(t*sp+k*17) % (b_-a_+ln)-ln
                p, q = max(a_, y), min(b_, y+ln)
                if q > p:
                    d.line((x+k-x0, p-y0, x+k-x0, q-y0), '#'+hexs[7 if k % 3 else 6])
            for k in range(9):
                u = x+math.sin(k*2.4+t*3)*(w+5); v = b_+2-abs(math.sin(t*4+k*1.7))*6
                d.ellipse((u-2-x0, v-1-y0, u+1-x0, v+1-y0), '#'+hexs[7 if k % 2 else 6])

    return dict(base=L, props=[(WB, 20, 'box', (0, 4, 10, 20)), (EB, 16, 'box', (16, 20, 8, 16)), (G, 6, 'pt', None), (C, 22, 'pt', None)], gate=door_thorns(51, 384, 118), front=F,
                lights=lights, ambient=-.55, flames=[], front_flames=[], motes=('ffd75c', 'd8e86e'), anim=ripple, over=None, streaks=streaks)


def wall_near():
    from a_den import wall_dist
    return wall_dist()
