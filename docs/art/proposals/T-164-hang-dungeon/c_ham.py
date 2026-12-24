"""Phương án C · Hầm ngục đuốc tối: gạch đá sẫm, song sắt, xích, mương nhựa gai phát sáng."""
from kit import *
from a_den import bricks, door, door_thorns, torch, shadow_band, side_caps


def cobble(L, x0, y0, x1, y1, seed=5, m='da', base=3, cw=20, ch=14):
    """Sàn đá cuội: ô Voronoi, mỗi viên tròn cạnh có mép sáng trên trái."""
    g = np.random.default_rng(seed)
    nx, ny = (x1-x0)//cw+4, (y1-y0)//ch+4
    px = (np.arange(nx)-1)[None, :]*cw+g.random((ny, nx))*cw*.8+(np.arange(ny)[:, None] % 2)*cw*.5
    py = (np.arange(ny)-1)[:, None]*ch+g.random((ny, nx))*ch*.7
    lv = base+np.array([-1, 0, 0, 0, 0, 1])[g.integers(0, 6, (ny, nx))]
    yy, xx = np.mgrid[0:y1-y0, 0:x1-x0]
    i, j = yy//ch+1, xx//cw+1
    d1 = np.full(yy.shape, 1e9); d2 = d1.copy(); who = np.zeros(yy.shape, int)
    for di in (-1, 0, 1):
        for dj in (-2, -1, 0, 1):
            a, b = np.clip(i+di, 0, ny-1), np.clip(j+dj, 0, nx-1)
            d = np.hypot(xx-px[a, b], (yy-py[a, b])*1.35)
            near = d < d1
            d2 = np.where(near, d1, np.minimum(d2, d)); d1 = np.where(near, d, d1); who = np.where(near, a*nx+b, who)
    e = d2-d1
    ox, oy = xx-px.ravel()[who], (yy-py.ravel()[who])*1.35
    lit_ = (-ox*.5-oy*.85)
    v = lv.ravel()[who].astype(int)
    v = np.where((e < 5) & (lit_ > 2), v+1, np.where((e < 5) & (lit_ < -2), v-1, v))
    v = np.where(e < 1.7, base-2, v)
    s = noise(seed+3, 3, x1-x0, y1-y0)
    v = np.where((s > .9) & (e > 4), v-1, v)
    arr = L.arr(); arr[y0:y1, x0:x1] = ID[m]*8+np.clip(v, 0, 7); L.put(arr)


def bars(L, x, y0, y1, w=22):
    """Ô ngục song sắt, có mắt nhìn ra."""
    L.box(x-w-4, y0-4, x+w+4, y1+2, 'da', 5); L.line('da', 7, (x-w-4, y0-4), (x+w+4, y0-4)); L.box(x-w, y0, x+w, y1, 'da', 0)
    for k in range(-w+5, w, 8):
        L.box(x+k-1, y0, x+k+1, y1, 'da', 3); L.line('da', 6, (x+k-1, y0), (x+k-1, y1))
    for v in (y0+10, y1-10):
        L.box(x-w, v, x+w, v+2, 'da', 3); L.line('da', 6, (x-w, v), (x+w, v))


def chain(L, x, y0, y1):
    for i, y in enumerate(range(y0, y1, 5)):
        if i % 2:
            L.line('da', 6, (x, y), (x, y+4))
        else:
            L.d.ellipse((x-2, y, x+2, y+5), None, code('da', 5)); L.dot(x-1, y, 'da', 7)
    L.d.ellipse((x-5, y1, x+5, y1+9), None, code('da', 6), 2)


def skull(L, x, y):
    L.oval(x, y, 5, 4, 'xuong', 1); L.oval(x, y-1, 4, 4, 'xuong', 5); L.box(x-2, y+2, x+2, y+4, 'xuong', 4)
    L.box(x-3, y-1, x-2, y, 'da', 0); L.box(x+1, y-1, x+2, y, 'da', 0); L.line('xuong', 7, (x-2, y-4), (x+1, y-4))


def bone(L, x, y, k=1):
    L.line('xuong', 1, (x-6, y+k*2+1), (x+6, y-k*2+1)); L.line('xuong', 5, (x-6, y+k*2), (x+6, y-k*2))
    for s in (-1, 1):
        L.box(x+s*6-1, y-s*k*2-1, x+s*6+1, y-s*k*2+1, 'xuong', 6)


def barrel(L, x, y, h=30, w=12):
    L.oval(x, y, w+2, 5, 'da', 0)
    for i in range(-w, w+1):
        q = i/w
        t = y+4*math.sqrt(1-q*q)
        l = 4.6-abs(q+.35)*2.6-(1 if i % 5 == 0 else 0)
        L.line('re', l, (x+i, t-h), (x+i, t))
    for v in (6, h-8):
        L.d.arc((x-w, y-v-4, x+w, y-v+4), 0, 180, code('vang', 3), 3); L.d.arc((x-w, y-v-4, x+w, y-v+4), 90, 170, code('vang', 5), 1)
    L.oval(x, y-h, w, 4, 're', 1); L.oval(x, y-h, w-1, 3, 're', 5); L.line('re', 3, (x-8, y-h), (x+8, y-h))


def crate(L, x, y, w=26, h=22):
    L.box(x-w/2-1, y-h-9, x+w/2+1, y+1, 're', 0); L.box(x-w/2, y-h-8, x+w/2, y-h, 're', 5); L.line('re', 7, (x-w/2, y-h-8), (x+w/2, y-h-8)); L.line('re', 3, (x-w/2, y-h-4), (x+w/2, y-h-4))
    L.box(x-w/2, y-h, x+w/2, y, 're', 3); L.line('re', 5, (x-w/2+3, y-3), (x+w/2-3, y-h+3), w=3); L.line('re', 6, (x-w/2+2, y-4), (x+w/2-4, y-h+3))
    L.d.rectangle((x-w//2, y-h, x+w//2, y), None, code('re', 4), 3); L.line('re', 6, (x-w/2, y-h), (x+w/2, y-h))


def chest(L, x, y):
    L.oval(x, y, 18, 5, 'da', 0)
    L.box(x-15, y-21, x+15, y, 're', 0); L.box(x-14, y-11, x+14, y-1, 're', 3); L.line('re', 5, (x-14, y-11), (x+14, y-11))
    L.poly('re', 5, (x-14, y-12), (x-12, y-20), (x+12, y-20), (x+14, y-12)); L.line('re', 7, (x-12, y-20), (x+12, y-20)); L.line('re', 3, (x-13, y-15), (x+13, y-15))
    for s in (-10, 9):
        L.box(x+s-1, y-20, x+s+1, y-1, 'vang', 4); L.line('vang', 6, (x+s-1, y-20), (x+s-1, y-2))
    L.box(x-14, y-13, x+14, y-12, 'vang', 5); L.box(x-3, y-14, x+3, y-7, 'vang', 5); L.box(x-1, y-12, x, y-9, 'da', 0); L.dot(x-3, y-14, 'vang', 7)


def sludge(L, x0, x1, y0, y1):
    """Mương nhựa gai phát sáng, có vỉa đá và nắp lưới sắt bắc qua."""
    L.box(x0-6, y0, x1+6, y1, 'da', 5)
    for y in range(y0, y1, 18):
        L.line('da', 2, (x0-6, y), (x0-1, y)); L.line('da', 2, (x1+1, y+9), (x1+6, y+9)); L.line('da', 6, (x0-6, y+1), (x0-1, y+1)); L.line('da', 6, (x1+1, y+10), (x1+6, y+10))
    L.box(x0-1, y0, x1+1, y1, 'da', 0)
    a = L.arr(); n = noise(61, 9)*.6+noise(62, 4)*.4
    s = (XX >= x0+1) & (XX <= x1-1) & (YY >= y0+3) & (YY <= y1)
    a[s] = code('ngoc', 2); a[s & (n > .45)] = code('ngoc', 3); a[s & (n > .6)] = code('ngoc', 4); a[s & (n > .72)] = code('ngoc', 6)
    L.put(a)


def grate(L, x0, x1, y0, y1):
    L.box(x0-6, y0, x1+6, y1, 'da', 1); L.box(x0-6, y0-1, x1+6, y0+1, 'da', 6); L.box(x0-6, y1-1, x1+6, y1+1, 'da', 4)
    for y in range(y0+4, y1-2, 5):
        L.box(x0-6, y, x1+6, y+1, 'da', 4); L.line('da', 6, (x0-6, y), (x1+6, y))
        L.line('ngoc', 3, (x0, y+3), (x1, y+3))


def web(L, x, y, s):
    for a in (0, .4, .8, 1.2, 1.57):
        L.line('xuong', 3, (x, y), (x+s*math.cos(a)*26, y+math.sin(a)*24))
    for r in (9, 16, 22):
        L.line('xuong', 3, *[(x+s*math.cos(a)*r, y+math.sin(a)*r*.92) for a in (0, .4, .8, 1.2, 1.57)])


def pit(L, x, y, r):
    """Tấm lưới tròn giữa phòng (điểm gặp quái), ánh hồng hắt lên."""
    for q, m, l in ((r+9, 'da', 1), (r+8, 'da', 5), (r+3, 'da', 3), (r, 'da', 0)):
        L.oval(x, y, q, q*.75, m, l)
    for i in range(20):
        a = i/20*6.283; L.line('da', 1, (x+math.cos(a)*(r+2), y+math.sin(a)*(r+2)*.75), (x+math.cos(a)*(r+8), y+math.sin(a)*(r+8)*.75))
    s = np.hypot(XX-x, (YY-y)/.75) < r-2
    a = L.arr(); n = noise(63, 10); a[s] = code('ngoc', 1); a[s & (n > .4)] = code('ngoc', 2); a[s & (n > .62)] = code('ngoc', 3)
    for k, on in ((0, XX), (1, YY)):
        b = s & ((on+4) % 12 < 4); a[b] = code('da', 3); a[s & ((on+4) % 12 == 0)] = code('da', 6)
    L.put(a); L.d.ellipse((x-r, y-r*.75, x+r, y+r*.75), None, code('vang', 3), 2)


def build():
    L = Layer(3)
    L.box(0, 0, W, H, 'da', 0)
    cobble(L, 58, 112, 712, 790)
    # đường lát phiến giữa, sứt mẻ
    for y in range(112, 790, 26):
        for i, (x, w) in enumerate((((322, 44), (368, 34), (404, 42)), ((322, 30), (354, 48), (404, 42)), ((322, 52), (376, 38), (416, 30)))[y//26 % 3]):
            if L.r.random() < .9:
                l = 4+(L.r.random() < .3)
                L.box(x-1, y-1, x+w, y+24, 'da', 0); L.box(x, y, x+w-1, y+22, 'da', l); L.line('da', l+2, (x, y), (x+w-2, y)); L.line('da', l+1, (x, y), (x, y+21)); L.line('da', l-1, (x+1, y+22), (x+w-1, y+22)); L.line('da', l-1, (x+w-1, y+1), (x+w-1, y+22))
                if L.r.random() < .35:
                    q = L.ri(6, w-8); L.line('da', l-2, (x+q, y), (x+q+4, y+8), (x+q-1, y+15), (x+q+3, y+22))
    for x0, x1 in ((282, 300), (468, 486)):
        sludge(L, x0, x1, 114, 790)
        for y in (190, 500, 660):
            grate(L, x0, x1, y, y+44)
    pit(L, tx(10), ty(13), 58)
    # tường bắc
    bricks(L, 0, 12, W, 111, 'da', 3.3, 24, 12)
    L.box(0, 0, W, 7, 'da', 0); L.box(0, 7, W, 12, 'da', 5); L.line('da', 7, (0, 7), (W, 7)); L.line('da', 0, (0, 13), (W, 13))
    L.box(0, 101, W, 111, 'da', 4); L.line('da', 6, (0, 101), (W, 101)); L.line('da', 0, (0, 111), (W, 111))
    L.shade((YY > 13) & (YY < 24+JIT*4), -1)
    for x in (128, 230, 540, 642):
        bars(L, x, 40, 92, 24)
    for x, y in ((120, 64), (650, 60)):
        for s in (0, 9):
            L.box(x+s, y, x+s+2, y+1, 'vang', 6)
    for x in (80, 182, 284, 484, 588, 692):
        L.box(x-9, 7, x+9, 112, 'da', 1); bricks(L, x-8, 14, x+8, 110, 'da', 4.3, 17, 13); L.box(x-12, 6, x+12, 13, 'da', 5); L.line('da', 7, (x-12, 6), (x+12, 6)); L.box(x-12, 104, x+12, 113, 'da', 4); L.line('da', 6, (x-12, 104), (x+12, 104))
    for x in (100, 206, 562, 668):
        chain(L, x, 14, 14+L.ri(30, 56))
    door(L, 384, 108, 'da', 'vang')
    shadow_band(L, 0, 332, 112, 3, 6); shadow_band(L, 436, W, 112, 3, 6)
    web(L, 72, 14, 1); web(L, 698, 14, -1)
    root(L, [(330, -8, 9), (318, 24, 8), (328, 66, 6), (312, 110, 5), (326, 134, 1)], thorns=4, base=2)
    root(L, [(440, -8, 8), (452, 30, 7), (440, 74, 6), (456, 112, 4), (444, 132, 1)], thorns=4, base=2)
    cap = Layer(4); cap.box(0, 0, W, H, 'da', 0)
    bricks(cap, 34, 0, 70, H, 'da', 1.4, 18, 14); bricks(cap, 698, 0, 734, H, 'da', 1.4, 18, 14)
    side_caps(L, cap)
    from a_den import buttress
    for x, ys in ((64, (206, 640, 748)), (704, (206, 604, 730))):
        for i, y in enumerate(ys):
            buttress(L, x, y, 32, 46, 'da', 4, t=i < 2)
    for x, y in ((120, 700), (548, 690), (214, 268), (610, 560), (250, 720), (520, 250)):
        skull(L, x, y); bone(L, x+13, y+4, 1); bone(L, x-10, y+7, -1)
    for x, y in ((240, 330), (530, 330), (250, 560), (640, 660), (140, 160), (560, 610), (520, 460)):
        for _ in range(5):
            u, v, q = x+L.ri(-13, 13), y+L.ri(-7, 7), L.ri(2, 4)
            L.oval(u, v+1, q+1, q*.7+1, 'da', 0); L.oval(u, v, q, q*.7, 'da', 5); L.line('da', 7, (u-q+1, v-1), (u, v-q*.6))
    for x, y in ((92, 130), (118, 126), (672, 128)):
        barrel(L, x, y+4, 30)
    chest(L, 640, 142)
    crate(L, 676, 700); crate(L, 90, 728)

    def block(seed, l, r, t, f, b):
        K = Layer(seed)
        K.box(l, t, r, b, 'da', 0)
        bricks(K, l, t, r, f, 'da', 1.5, 26, 16)
        K.box(l, t, r, t+4, 'da', 5); K.line('da', 7, (l, t), (r, t))
        for x in ((r-4, r) if l == 64 else (l, l+4),):
            K.box(x[0], t, x[1], f, 'da', 4); K.line('da', 6, (x[0], t), (x[0], f)); K.line('da', 1, (x[1], t+3), (x[1], f))
        bricks(K, l, f, r, b, 'da', 3.4, 24, 12)
        K.box(l, f-1, r, f+4, 'da', 5); K.line('da', 7, (l, f-1), (r, f-1)); K.line('da', 0, (l, f+5), (r, f+5))
        K.box(l, b-7, r, b, 'da', 4); K.line('da', 6, (l, b-7), (r, b-7))
        m = (l+r)//2
        bars(K, m-16, f+14, b-10, 18); chain(K, m+22, f+5, f+34)
        torch(K, m+44 if l == 64 else m+44, f+20)
        return K

    WB = block(22, 64, tx(4), ty(10, 2), ty(20, 2), ty(20)); EB = block(23, tx(16), 704, ty(8, 2), ty(16, 2), ty(16))
    root(WB, [(64, 330, 12), (98, 380, 12), (106, 460, 10), (80, 534, 8), (84, 578, 5), (72, 598, 1)], thorns=8, base=2)
    root(EB, [(704, 280, 12), (650, 320, 11), (604, 390, 10), (596, 450, 7), (584, 502, 1)], thorns=7, base=2)
    for l, r, b in ((64, tx(4), ty(20)), (tx(16), 704, ty(16))):
        for q in (18, 9):
            L.shade((XX >= l) & (XX < r+(q if l == 64 else 0)) & (XX > l-(0 if l == 64 else q)) & (YY < b+q*.8) & (YY > b-190), -1)
    G = Layer(31)                                              # giếng cổ có tượng lửa (5.5, 6)
    gx, gy = tx(5.5), ty(6)
    G.oval(gx, gy+4, 46, 19, 'da', 0)
    for q, dy, l in ((44, 0, 3), (44, -7, 5), (34, -9, 3)):
        G.oval(gx, gy+dy, q, q*.4, 'da', l)
        G.d.arc((gx-q, gy+dy-q*.4, gx+q, gy+dy+q*.4), 180, 360, code('da', 7))
    for i in range(9):
        a = math.pi*i/8; G.line('da', 1, (gx+math.cos(a)*44, gy-7+math.sin(a)*17), (gx+math.cos(a)*44, gy+math.sin(a)*17))
    G.oval(gx, gy-9, 32, 12, 'ngoc', 1); G.oval(gx, gy-8, 28, 9, 'ngoc', 2); G.oval(gx-4, gy-8, 18, 5, 'ngoc', 3)
    G.box(gx-9, gy-44, gx+9, gy-8, 'da', 1); bricks(G, gx-8, gy-43, gx+8, gy-8, 'da', 4, 17, 11)
    G.poly('vang', 1, (gx-19, gy-57), (gx+19, gy-57), (gx+10, gy-43), (gx-10, gy-43)); G.poly('vang', 4, (gx-17, gy-56), (gx+12, gy-56), (gx+6, gy-45), (gx-9, gy-45)); G.line('vang', 6, (gx-18, gy-57), (gx+18, gy-57))
    C = Layer(32)
    cx, cy = tx(15), ty(22)
    C.oval(cx, cy+4, 44, 14, 'da', 0)
    crate(C, cx-20, cy, 30, 26); barrel(C, cx+22, cy, 34, 13); crate(C, cx-14, cy-30, 24, 18); barrel(C, cx+2, cy+9, 30, 12); skull(C, cx+34, cy+10); crystal(C, cx-34, cy+10, 20, 4)
    F = Layer(41)
    yb = 784
    for i in range(5):
        v = yb+i*10
        L.box(336, v, 432, v+9, 'da', 5-i); L.line('da', 7-i, (336, v), (432, v)); L.box(336, v+6, 432, v+9, 'da', max(0, 3-i))
    for a, b_ in ((0, 334), (434, W)):
        F.box(a, yb-8, b_, H, 'da', 0); bricks(F, a, yb-8, b_, yb+16, 'da', 1.5, 26, 12)
        F.box(a, yb-10, b_, yb-6, 'da', 5); F.line('da', 7, (a, yb-10), (b_, yb-10))
    for x in (324, 444):
        F.box(x-13, yb-58, x+13, H, 'da', 0); bricks(F, x-12, yb-56, x+12, H, 'da', 4, 18, 12); F.box(x-15, yb-62, x+15, yb-55, 'da', 5); F.line('da', 7, (x-15, yb-62), (x+15, yb-62)); torch(F, x, yb-38)
    flames = [(284, 44), (484, 44), (64, 206-30), (704, 206-30), (64, 640-30), (704, 604-30)]
    for x in (284, 484):
        torch(L, x, 46)
    prop_flames = [(128+44, ty(20, 2)+18, 20.01), (640+44, ty(16, 2)+18, 16.01), (gx, gy-56, 6.01, 1)]
    ff = [(324, yb-39), (444, yb-39)]
    lights = [(x, y+18, 165, 1, 3.0) for x, y in flames]+[(x, y+20, 150, 1, 2.8) for x, y, *_ in prop_flames[:2]]+[(gx, gy-30, 185, 1, 3.1)]+[(x, y+10, 160, 1, 2.6) for x, y in ff]
    lights += [(tx(10), ty(13), 120, 2, 2.4), (384, 92, 80, 2, 1.6), (cx, cy-6, 90, 1, 1.5)]+[(x, y, 52, 2, 1.7) for x in (291, 477) for y in range(140, 790, 44)]
    return dict(base=L, props=[(WB, 20, 'box', (0, 4, 10, 20)), (EB, 16, 'box', (16, 20, 8, 16)), (G, 6, 'pt', None), (C, 22, 'pt', None)], gate=door_thorns(51, 384, 118), front=F,
                lights=lights, ambient=-1.25, flames=flames, prop_flames=prop_flames, front_flames=ff, motes=('ffb838', 'ff7a2a'))
