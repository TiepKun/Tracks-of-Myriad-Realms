"""Phương án A · Đền cổ bị rễ nuốt."""
from kit import *


def bricks(L, x0, y0, x1, y1, m='gach', base=3, bw=22, bh=11, var=1.0, gap=.0):
    """Tường gạch khối: mỗi viên có mép trên sáng, mép dưới tối, sứt góc."""
    L.box(x0, y0, x1, y1, m, base-2)
    row, y = 0, y0
    while y <= y1:
        x = x0-(row % 2)*bw//2-L.ri(0, 3)
        while x <= x1:
            w = bw+L.ri(-4, 5)
            l = base+(L.r.random()-.5)*2*var
            u, v = max(x0, x+1), min(x1, x+w-1)
            b = min(y1, y+bh-2)
            if v > u and L.r.random() >= gap:
                L.box(u, y, v, b, m, l)
                L.line(m, l+1, (u, y), (v-1, y))
                L.line(m, l+.6, (u, y), (u, b-1))
                L.line(m, l-1, (u+1, b), (v, b))
                L.line(m, l-1, (v, y+1), (v, b))
                if L.r.random() < .4:
                    q = L.ri(u, v)
                    L.line(m, l-1, (q, y+3), (min(v, q+L.ri(2, 5)), y+3+L.ri(0, 2)))
                if L.r.random() < .25:
                    L.dot(L.ri(u, v), L.ri(y+1, b), m, l+1)
                if L.r.random() < .12:
                    L.poly(m, base-2, (v-3, y), (v, y), (v, y+3))
            x += w
        y += bh
        row += 1


def slabs(L, x0, y0, x1, y1, m='phien', base=4, bw=36, bh=18, crack=.16, big=.0):
    """Sàn lát phiến nhiều cỡ (1×1, 2×1, 1×2, 2×2 ô): mỗi phiến vát cạnh mảnh, đổi bậc nhẹ, nứt và sứt."""
    L.box(x0, y0, x1, y1, m, base-2)
    nx, ny = (x1-x0)//bw+1, (y1-y0)//bh+1
    used = np.zeros((ny+2, nx+2), bool)
    for j in range(ny):
        for i in range(nx):
            if used[j, i]:
                continue
            q = L.r.random()
            sx, sy = (2, 2) if q < .16 else (2, 1) if q < .38 else (1, 2) if q < .58 else (1, 1)
            if used[j, i:i+sx].any():
                sx = 1
            used[j:j+sy, i:i+sx] = True
            l = base+[-1, 0, 0, 0, 0, 0, 0, -1, 1][L.ri(0, 8)]
            u, y = x0+i*bw, y0+j*bh
            v, b = min(x1, u+sx*bw-2), min(y1, y+sy*bh-2)
            if v <= u or b <= y:
                continue
            L.box(u, y, v, b, m, l)
            L.line(m, l+1, (u+1, y), (v-1, y))
            L.line(m, l+1, (u, y+1), (u, b-3))
            L.line(m, l-1, (u+2, b), (v, b))
            L.line(m, l-1, (v, y+3), (v, b))
            for c in ((u, y), (v, y), (u, b), (v, b)):
                L.dot(*c, m, base-2)
            if L.r.random() < .3:
                cx, cy, sg, sh = [(u, y, 1, 1), (v, y, -1, 1), (u, b, 1, -1), (v, b, -1, -1)][L.ri(0, 3)]
                k = L.ri(3, 6)
                L.poly(m, base-2, (cx, cy), (cx+sg*k, cy), (cx, cy+sh*k*.7))
            if L.r.random() < crack:
                q, s = L.ri(u+4, max(u+4, v-4)), L.ri(-3, 3)
                p = [(q, y), (q+s, y+(b-y)*.3), (q+s+L.ri(-5, 5), y+(b-y)*.6), (q+2*s, b)]
                L.line(m, l-2, *p)
                L.line(m, l+1, *[(e+1, c) for e, c in p[1:3]])
            for _ in range(L.ri(0, 2)*sx*sy):
                q, w = L.ri(u+3, max(u+3, v-7)), L.ri(y+4, max(y+4, b-4))
                L.line(m, l+(-1 if L.r.random() < .7 else 1), (q, w), (q+L.ri(1, 4), w))


def pilaster(L, x, y0, y1, r=12, m='gach', base=4):
    """Cột tường có đế và đầu cột viền đồng."""
    L.box(x-r-1, y0, x+r+1, y1, m, 1)
    for i, l in enumerate([base+1, base+2, base+1, base, base, base-1, base, base-1, base-2]):
        a = x-r+i*2*r/9
        L.box(a, y0+10, a+2*r/9, y1-9, m, l)
    for k in (-.45, .05, .5):
        L.line(m, base-2, (x+r*k, y0+12), (x+r*k, y1-10))
    for v, e in ((y0, 5), (y0+5, 3), (y1-9, 2), (y1-5, 5)):
        L.box(x-r-e, v, x+r+e, v+4, m, base)
        L.line(m, base+2, (x-r-e, v), (x+r+e, v))
        L.line(m, base-2, (x-r-e, v+4), (x+r+e, v+4))
        L.box(x+r+e-3, v+1, x+r+e, v+3, m, base-1)
    L.box(x-r+1, y0+11, x+r-1, y0+13, 'vang', 4)
    L.line('vang', 6, (x-r+1, y0+11), (x, y0+11))


def niche(L, x, y0, y1, r=15):
    """Hốc vòm trong tường."""
    L.oval(x, y0+r, r+4, r+4, 'gach', 5)
    L.box(x-r-4, y0+r, x+r+4, y1, 'gach', 4)
    L.line('gach', 6, (x-r-4, y0+r), (x-r-4, y1))
    for i in range(7):
        a = math.pi*(1+i/6)
        L.line('gach', 2, (x+math.cos(a)*r, y0+r+math.sin(a)*r), (x+math.cos(a)*(r+4), y0+r+math.sin(a)*(r+4)))
    L.oval(x, y0+r, r, r, 'tim', 0)
    L.box(x-r, y0+r, x+r, y1, 'tim', 0)
    L.oval(x+3, y0+r+4, r-4, r-3, 'tim', 1)
    L.box(x-r+6, y0+r+4, x+r, y1, 'tim', 1)
    L.box(x-r-6, y1-3, x+r+6, y1+1, 'gach', 5)
    L.line('gach', 7, (x-r-6, y1-3), (x+r+5, y1-3))
    L.line('gach', 1, (x-r-6, y1+2), (x+r+6, y1+2))


def owl_statue(L, x, y):
    """Tượng cú đá, thần giữ dấu của đền."""
    m = 'xuong'
    L.box(x-9, y-5, x+9, y, m, 3); L.line(m, 5, (x-9, y-5), (x+8, y-5))
    L.oval(x, y-15, 9, 11, m, 0)
    L.oval(x, y-15, 8, 10, m, 3)
    L.oval(x-1, y-16, 6, 8, m, 4)
    L.poly(m, 4, (x-8, y-28), (x-8, y-19), (x, y-22)); L.poly(m, 3, (x+8, y-28), (x+8, y-19), (x, y-22))
    L.line(m, 6, (x-8, y-28), (x-7, y-21))
    for s in (-1, 1):
        L.oval(x+s*4, y-19, 3, 3, m, 5)
        L.box(x+s*4-1, y-20, x+s*4, y-18, 'ngoc', 4)
        L.dot(x+s*4-1, y-20, 'ngoc', 7)
        L.poly(m, 2, (x+s*8, y-14), (x+s*9, y-6), (x+s*4, y-6))
    L.poly('vang', 5, (x-1, y-17), (x+1, y-17), (x, y-14))
    for k in range(3):
        L.line(m, 2, (x-3+k, y-11+k*2), (x+3-k, y-11+k*2))


def banner(L, x, y0, y1, w=11, seed=0):
    """Cờ đỏ thêu dấu chân vàng, mép rách."""
    L.box(x-w-3, y0-3, x+w+3, y0-1, 'vang', 4); L.line('vang', 6, (x-w-3, y0-3), (x+w, y0-3))
    b = [(x-w, y1-3), (x-w//2, y1+5), (x-1, y1-1), (x+w//2, y1+7), (x+w, y1-2)]
    L.poly('vai', 0, (x-w-1, y0), *[(u, v+1) for u, v in b], (x+w+1, y0))
    L.poly('vai', 3, (x-w, y0), *b, (x+w, y0))
    for k, l in ((-w+1, 5), (-w+2, 4), (-3, 4), (3, 2), (w-2, 2), (w-1, 1)):
        L.line('vai', l, (x+k, y0), (x+k, y1-4))
    L.line('vang', 4, (x-w+3, y0+2), (x-w+3, y1-5)); L.line('vang', 3, (x+w-3, y0+2), (x+w-3, y1-5))
    c = (y0+y1)//2-2
    L.oval(x, c+3, 4, 4, 'vang', 5); L.oval(x-1, c+2, 2, 2, 'vang', 6)
    for u, v in ((-5, -4), (-2, -7), (2, -7), (5, -4)):
        L.box(x+u-1, c+v-1, x+u, c+v+1, 'vang', 5)


def door(L, x, y1, m='gach', cloth='vang', inside='tim', r=30, h=84):
    """Cổng bắc: vòm đá lớn, đỉnh khảm tinh thể, bậc thềm xuống sàn."""
    y0 = y1-h
    L.box(x-r-15, y0+20, x+r+15, y1, m, 1)
    L.oval(x, y0+r, r+14, r+13, m, 1)
    L.oval(x, y0+r, r+12, r+11, m, 4)
    L.box(x-r-12, y0+r, x+r+12, y1, m, 4)
    n = 11
    for i in range(n+1):
        a = math.pi*(1+i/n)
        L.line(m, 2, (x+math.cos(a)*(r+1), y0+r+math.sin(a)*(r+1)), (x+math.cos(a)*(r+11), y0+r+math.sin(a)*(r+10)))
        a += .09
        L.line(m, 6, (x+math.cos(a)*(r+10), y0+r+math.sin(a)*(r+9)), (x+math.cos(a+.16)*(r+10), y0+r+math.sin(a+.16)*(r+9)))
    for s in (-1, 1):
        for k in range((h-r)//13+1):
            v = y0+r+k*13
            L.box(x+s*(r+6)-6, v, x+s*(r+6)+5, min(y1, v+11), m, 4+(k+(s > 0)) % 2)
            L.line(m, 6, (x+s*(r+6)-6, v), (x+s*(r+6)+4, v))
            L.line(m, 2, (x+s*(r+6)+5, v), (x+s*(r+6)+5, v+11))
    L.oval(x, y0+r, r+1, r+1, cloth, 4)
    L.oval(x, y0+r, r-1, r-1, inside, 0)
    L.box(x-r-1, y0+r, x+r+1, y1, cloth, 4)
    L.box(x-r+1, y0+r, x+r-1, y1, inside, 0)
    for k, l in ((r-6, 1), (r-14, 2)):       # lòng cửa sâu dần
        L.oval(x, y0+r+6, k, k, inside, l)
        L.box(x-k, y0+r+6, x+k, y1, inside, l)
    L.oval(x, y0+r+10, r-20, r-20, inside, 0); L.box(x-r+20, y0+r+10, x+r-20, y1, inside, 0)
    gx, gy = x, y0-7
    L.poly(m, 1, (gx-13, gy+4), (gx, gy-13), (gx+13, gy+4), (gx, gy+18))
    L.poly(cloth, 4, (gx-11, gy+4), (gx, gy-11), (gx+11, gy+4), (gx, gy+16))
    L.poly('ngoc', 3, (gx-7, gy+3), (gx, gy-7), (gx+7, gy+3), (gx, gy+12))
    L.poly('ngoc', 5, (gx-7, gy+3), (gx, gy-7), (gx, gy+3)); L.poly('ngoc', 6, (gx-3, gy+1), (gx, gy-4), (gx, gy+1))
    for i in range(4):
        v = y1-2+i*6
        w = r+8+i*5
        L.box(x-w-1, v, x+w+1, v+6, m, 0)
        L.box(x-w, v, x+w, v+2, m, 5); L.box(x-w, v+3, x+w, v+5, m, 3)
        L.line(m, 7 if i else 6, (x-w, v), (x+w-3, v))
        for q in range(-w+9+i*4, w, 21):
            L.line(m, 1, (x+q, v+1), (x+q, v+5))


def door_thorns(seed, x, y1):
    """Rễ gai chặn cổng (chỉ hiện khi phòng chưa xong)."""
    L = Layer(seed)
    root(L, [(x-36, y1+2, 5), (x-20, y1-22, 5), (x+4, y1-36, 6), (x+22, y1-52, 4), (x+34, y1-70, 2)], thorns=6, base=3)
    root(L, [(x+38, y1+3, 5), (x+20, y1-14, 6), (x-4, y1-30, 5), (x-24, y1-50, 4), (x-32, y1-68, 2)], thorns=6, base=4)
    root(L, [(x-10, y1+4, 4), (x-4, y1-20, 4), (x+10, y1-44, 3), (x+4, y1-74, 1)], thorns=4, base=3)
    crystal(L, x-15, y1+5, 24, 4); crystal(L, x+15, y1+6, 30, 5)
    return L


def shadow_band(L, x0, x1, y0, n=3, step=5):
    for k in range(n):
        m = (XX >= x0) & (XX <= x1) & (YY >= y0) & (YY < y0+step*(n-k)+JIT*3)
        L.shade(m, -1)


def torch(L, x, y):
    """Đui đuốc đồng gắn tường (lửa là lớp động)."""
    L.box(x-1, y, x+1, y+13, 're', 3); L.line('re', 5, (x-1, y), (x-1, y+11))
    L.poly('vang', 2, (x-5, y-1), (x+5, y-1), (x+3, y+5), (x-3, y+5))
    L.line('vang', 5, (x-5, y-1), (x+5, y-1)); L.line('vang', 4, (x-4, y), (x-3, y+4)); L.box(x-3, y+9, x+3, y+10, 'vang', 3)


def carpet(L, x0, x1, y0, y1):
    """Thảm đỏ viền vàng chạy dọc trục phòng, sờn và rách."""
    n = noise(31, 9)+(JIT*.12)
    a = L.arr()
    c = Layer(5)
    c.box(x0, y0, x1, y1, 'vai', 3)
    for y in range(y0, y1, 4):
        for x in range(x0+8, x1-7, 4):
            if L.r.random() < .3:
                c.line('vai', 2 if L.r.random() < .6 else 4, (x, y), (x+2, y))
    for x, l in ((x0, 1), (x0+1, 4), (x0+2, 3), (x1-2, 3), (x1-1, 3), (x1, 1)):
        c.line('vai', l, (x, y0), (x, y1))
    for s in (x0+4, x1-5):
        c.box(s, y0, s+1, y1, 'vang', 4)
        for y in range(y0, y1, 8):
            c.box(s, y, s+1, y+1, 'vang', 6)
    m = (x0+x1)//2
    for y in range(y0+22, y1, 44):
        for k, (mm, l) in enumerate((('vang', 3), ('vang', 5), ('vai', 1), ('vai', 4))):
            q = 13-k*3
            c.poly(mm, l, (m-q, y), (m, y-q*.72), (m+q, y), (m, y+q*.72))
        c.poly('vang', 6, (m-2, y), (m, y-2), (m+2, y), (m, y+2))
    ca = c.arr()
    hole = (n > .9) | ((n > .66) & ((XX < x0+7) | (XX > x1-7)))
    edge = np.roll(hole, -1, 0) & ~hole
    ca[edge & (ca != CLEAR)] = code('vai', 1)
    ca[hole] = CLEAR
    ok = ca != CLEAR
    sh = np.roll(np.roll(ok, 1, 0), 1, 1) & ~ok
    a[ok] = ca[ok]
    L.put(a)
    L.shade(sh, -1)


def medallion(L, x, y, r=74, k=.75):
    """Vòng la bàn khảm giữa phòng (điểm gặp quái)."""
    for q, m, l in ((r, 'gach', 1), (r-1, 'gach', 5), (r-4, 'vang', 3), (r-5, 'vang', 5), (r-7, 'tim', 2), (r-8, 'tim', 3), (r-20, 'vang', 4), (r-21, 'vang', 5), (r-23, 'gach', 2), (r-24, 'gach', 5)):
        L.oval(x, y, q, q*k, m, l)
    for i in range(32):
        a = i/32*6.283
        for q, l in ((r-9, 4), (r-19, 1)):
            L.line('tim', l, (x+math.cos(a)*(r-9), y+math.sin(a)*(r-9)*k), (x+math.cos(a)*(r-19), y+math.sin(a)*(r-19)*k)) if l == 1 else None
        if i % 2 == 0:
            a += .1
            u, v = x+math.cos(a)*(r-14), y+math.sin(a)*(r-14)*k
            L.poly('vang', 5, (u-2, v), (u, v-2), (u+2, v), (u, v+2))
    R = r-26
    for ang, s, (la, lb) in [(i*45+45, .62, (2, 3)) for i in range(0, 8, 2)]+[(i*90, 1, (4, 6)) for i in range(4)]:
        a = math.radians(ang)
        m = 'vai' if s < 1 else 'vang'
        tip = (x+math.cos(a)*R*s, y+math.sin(a)*R*s*k)
        for sg, l in ((-1, la), (1, lb)):
            b = a+sg*.785
            L.poly(m, l, (x, y), (x+math.cos(b)*R*.2, y+math.sin(b)*R*.2*k), tip)
    a = L.arr()                                             # mặt đá khảm có vân, không phẳng
    q = (np.hypot(XX-x, (YY-y)/k) < R) & (a == code('gach', 5))
    a[q & (noise(71, 7) < .36)] = code('gach', 4); a[q & (noise(72, 5) > .76)] = code('gach', 6)
    L.put(a)
    for t0 in range(0, 360, 45):
        t1 = math.radians(t0+22.5)
        L.line('gach', 3, (x+math.cos(t1)*14, y+math.sin(t1)*14*k), (x+math.cos(t1)*R, y+math.sin(t1)*R*k))
    L.oval(x, y, 7, 5, 'vang', 2); L.oval(x, y, 5, 4, 'ngoc', 3); L.oval(x-1, y-1, 2, 1, 'ngoc', 6)


def overgrow(L, region, seed, th=.5, plant='la'):
    """Đất và cỏ lá trào qua sàn: rìa gãy, mép sáng, cỏ mọc dọc mép. `region`: trường 0..1 (1 = sát tường)."""
    n = noise(seed, 24)*.66+noise(seed+1, 8)*.24+region
    s = n > th+.45
    a = L.arr()
    up = s & ~np.roll(s, 1, 0)
    dn = ~s & np.roll(s, 1, 0)
    q = noise(seed+2, 5)
    a[s] = code('dat', 3)
    a[s & (q > .62)] = code('dat', 4)
    a[s & (q < .3)] = code('dat', 2)
    a[up] = code('dat', 1)
    L.put(a)
    L.shade(dn & (a != CLEAR), -1)
    ys, xs = np.nonzero((up | dn) & (XX % 2 == 0))
    for i in L.r.permutation(len(ys))[:len(ys)//5]:
        tuft(L, xs[i], ys[i]+2, plant, L.ri(4, 8), L.ri(3, 5), 3+L.ri(-1, 1))
    ys, xs = np.nonzero(s & (n > th+.62))
    if len(ys):
        for i in L.r.permutation(len(ys))[:len(ys)//230]:
            m = plant if L.r.random() < .8 else 'san'
            leaves(L, xs[i], ys[i], L.ri(6, 12), L.ri(4, 7), m, size=3)


def wall_dist():
    """0 giữa phòng … 1 sát tường, vách rễ hai bên."""
    d = np.minimum.reduce([XX-64, 704-XX, (YY-112)*1.2, (784-YY)*1.2]).astype(float)
    for x0, x1, z0, z1 in ((-9, 4, 8, 20), (16, 29, 6, 16)):
        q = np.hypot(np.maximum(0, np.maximum(tx(x0)-XX, XX-tx(x1))), np.maximum(0, np.maximum(ty(z0)-YY, YY-ty(z1)))*1.2)
        d = np.minimum(d, q)
    return np.clip(1-d/62, 0, 1)


def side_caps(L, cap):
    """Mặt trên tường hai bên + nam: mép trong lởm chởm, viền sáng."""
    g = noise(9, 10)*8-4
    west, east = XX < 58+g*.5, XX > 709+g*.5
    s = west | east
    a = L.arr()
    ca = cap.arr()
    a[s] = ca[s]
    L.put(a)
    e1 = (west & ~np.roll(west, -1, 1)) | (east & ~np.roll(east, 1, 1))
    e2 = (west & ~np.roll(west, -4, 1)) | (east & ~np.roll(east, 4, 1))
    L.shade(e2, 2)
    L.shade(e1, 1)
    for k in range(3):
        sh = np.roll(west, 4*(k+1), 1) & ~west & (XX < 120)
        L.shade(sh, -1)
    return s


def buttress(L, x, y, w=30, h=44, m='gach', base=3, t=True):
    """Trụ tường nhô vào phòng: thấy mặt nam và mặt trên, có đuốc."""
    L.box(x-w/2-1, y-h-13, x+w/2+1, y, m, 0)
    L.box(x-w/2, y-h-12, x+w/2, y-h, m, base+1)
    L.line(m, base+3, (x-w/2, y-h-12), (x+w/2, y-h-12)); L.line(m, base+3, (x-w/2, y-h), (x+w/2, y-h))
    bricks(L, int(x-w/2), int(y-h+1), int(x+w/2), int(y-1), m, base+.5, 15, 9)
    L.box(x-w/2-2, y-6, x+w/2+2, y, m, base); L.line(m, base+2, (x-w/2-2, y-6), (x+w/2+2, y-6))
    if t:
        torch(L, x, y-h+16)


def block(seed, x0, x1, z0, z1, hm, face, top):
    """Khối vách trong phòng (khớp vật cản hộp): mặt trên + mặt nam. face/top là hàm vẽ."""
    L = Layer(seed)
    l, r, t, f, b = tx(x0), tx(x1), ty(z0, hm), ty(z1, hm), ty(z1)
    top(L, l, t, r, f)
    face(L, l, f, r, b)
    return L


def build():
    L = Layer(1)
    L.box(0, 0, W, H, 'tim', 0)
    slabs(L, 64, 112, 704, 790, bw=26, bh=20)
    # lối giữa: gạch sáng hơn
    for y in range(112, 790, 24):
        for x in range(304, 464, 32):
            l = 5 if ((x-304)//32+y//24) % 2 else 4
            L.box(x, y, x+31, y+23, 'gach', l); L.line('gach', l+1, (x, y), (x+31, y)); L.line('gach', l+1, (x, y), (x, y+22))
            L.line('gach', l-2, (x, y+23), (x+31, y+23)); L.line('gach', l-2, (x+31, y), (x+31, y+23))
            if L.r.random() < .3:
                q = L.ri(4, 24); L.line('gach', l-2, (x+q, y), (x+q+3, y+9), (x+q-2, y+15))
    for x in (300, 465):
        L.box(x, 112, x+3, 790, 'vang', 3); L.line('vang', 5, (x, 112), (x, 790))
    carpet(L, 352, 416, 130, 790)
    medallion(L, tx(10), ty(13))
    # nứt lớn do rễ
    n = noise(55, 26)*.55+noise(56, 9)*.45
    overgrow(L, wall_dist()*.62, 11, .42)
    # tường bắc
    bricks(L, 0, 14, W, 111, 'gach', 3, 26, 12)
    L.box(0, 0, W, 10, 'gach', 1)
    bricks(L, 0, 0, W, 6, 'gach', 2, 30, 7)
    L.box(0, 8, W, 13, 'gach', 5); L.line('gach', 7, (0, 8), (W, 8)); L.line('gach', 1, (0, 14), (W, 14)); L.line('gach', 1, (0, 15), (W, 15))
    L.box(0, 18, W, 20, 'vang', 3); L.line('vang', 5, (0, 18), (W, 18))
    L.box(0, 102, W, 111, 'gach', 4); L.line('gach', 6, (0, 102), (W, 102)); L.line('gach', 1, (0, 111), (W, 111))
    for x in (92, 188, 284, 484, 580, 676):
        pilaster(L, x, 16, 113)
    for i, x in enumerate((140, 236, 532, 628)):
        if i in (0, 3):
            niche(L, x, 38, 92); owl_statue(L, x, 88)
        else:
            banner(L, x, 32, 88)
    for u in (0, 1):
        L.shade((YY > 14) & (YY < 26-u*6+JIT*3), -1)
    door(L, 384, 108)
    shadow_band(L, 0, 332, 112); shadow_band(L, 436, W, 112)
    # rễ trườn qua tường bắc
    root(L, [(40, -6, 13), (70, 30, 12), (58, 74, 10), (84, 112, 8), (130, 138, 5), (182, 146, 1)], thorns=5, moss='la')
    root(L, [(230, -8, 8), (206, 24, 8), (214, 70, 6), (196, 108, 5), (214, 128, 1)], thorns=3)
    root(L, [(560, -8, 8), (552, 30, 7), (566, 72, 6), (548, 112, 5), (520, 132, 1)], thorns=4, moss='la')
    root(L, [(742, -6, 14), (704, 34, 13), (716, 78, 11), (680, 118, 8), (628, 140, 5), (590, 142, 1)], thorns=5, moss='la')
    root(L, [(330, -8, 7), (318, 10, 6), (322, 40, 4), (310, 66, 1)], thorns=2)
    root(L, [(440, -8, 6), (452, 12, 6), (446, 44, 4), (456, 60, 1)], thorns=2)
    for x in range(-10, W, 15):
        if abs(x-384) > 40 or x % 2:
            leaves(L, x+L.ri(-5, 5), L.ri(-4, 6), L.ri(12, 20), L.ri(5, 11), 'la' if L.r.random() < .78 else 'san')
        if L.r.random() < .5 and abs(x-384) > 46:          # dây lá rủ
            h, yy = L.ri(16, 50), 8
            while yy < h:
                u = x+math.sin(yy*.2)*2
                L.poly('la', 2+L.ri(0, 2), (u-3, yy), (u, yy-2), (u+2, yy+1), (u, yy+3)); L.dot(u-1, yy-1, 'la', 5); yy += 4
    # tường hai bên
    cap = Layer(3)
    cap.box(0, 0, W, H, 'gach', 1)
    slabs(cap, 0, 0, 80, H, 'gach', 2, 30, 20); slabs(cap, 690, 0, W, H, 'gach', 2, 30, 20)
    s = side_caps(L, cap)
    for y in (212, 636, 744):
        buttress(L, 64, y, t=y != 744)
    for y in (212, 604, 728):
        buttress(L, 704, y, t=y != 728)
    for side in (0, 1):
        f = (lambda x: x) if side == 0 else (lambda x: W-1-x)
        root(L, [(f(20), -10, 10), (f(34), 90, 12), (f(18), 200, 11), (f(38), 300, 13), (f(20), 420, 12), (f(36), 540, 12), (f(16), 660, 13), (f(34), 840, 12)], thorns=9, moss='la')
        for y in (140, 158, 262, 280, 390, 412, 500, 560, 580, 676, 770, 790):
            leaves(L, f(L.ri(2, 24)), y+L.ri(-4, 4), L.ri(14, 24), L.ri(10, 15), 'la' if L.r.random() < .78 else 'san')
        for y in (168, 300 if side else 330, 690):
            crystal(L, f(66), y, L.ri(20, 32), 5)
    # rễ bò trên sàn sát vách
    root(L, [(60, 690, 9), (100, 680, 7), (150, 700, 5), (190, 690, 1)], thorns=4)
    root(L, [(708, 470, 9), (660, 484, 7), (610, 476, 4), (580, 488, 1)], thorns=4)
    root(L, [(708, 250, 6), (670, 262, 5), (640, 254, 1)], thorns=2)
    for x, y in ((236, 238), (522, 180), (560, 420), (250, 620), (470, 690)):
        for _ in range(5):                                  # đá vụn
            u, v, q = x+L.ri(-12, 12), y+L.ri(-7, 7), L.ri(2, 4)
            L.oval(u, v+1, q+1, q*.7+1, 'gach', 1); L.oval(u, v, q, q*.7, 'gach', 4); L.line('gach', 6, (u-q+1, v-1), (u, v-q*.6))

    def face(K, l, f, r, b):
        bricks(K, l, f, r, b, 'gach', 3, 24, 11)
        K.box(l, f, r, f+4, 'gach', 5); K.line('gach', 7, (l, f), (r, f)); K.line('gach', 1, (l, f+5), (r, f+5))
        K.box(l, b-7, r, b, 'gach', 4); K.line('gach', 6, (l, b-7), (r, b-7)); K.line('gach', 0, (l, b), (r, b))
        m = (l+r)//2
        niche(K, m, f+12, b-9, 11)
        crystal(K, m, b-13, 20, 4)

    def top(K, l, t, r, f):
        slabs(K, l, t, r, f, 'gach', 3, 30, 18)
        for x in (l, r):
            K.line('gach', 6, (x, t), (x, f))
        K.box(l, t, r, t+2, 'gach', 6)
        for x in (l+3, r-3):
            K.line('gach', 1, (x, t+3), (x, f))

    W_ = block(21, 0, 4, 10, 20, 2, face, top)
    E_ = block(22, 16, 20, 8, 16, 2, face, top)
    for K, l, r, t, f, b in ((W_, 64, tx(4), ty(10, 2), ty(20, 2), ty(20)), (E_, tx(16), 704, ty(8, 2), ty(16, 2), ty(16))):
        s = 1 if l == 64 else -1
        a0 = l if s > 0 else r
        for q in range(9):
            leaves(K, K.ri(l+14, r-14), K.ri(t+14, f-14), K.ri(12, 22), K.ri(8, 14), 'la' if q % 3 else 'san')
        root(K, [(a0, t+30, 13), (a0+s*40, t+70, 13), (a0+s*60, t+130, 12), (a0+s*96, f-24, 11), (a0+s*110, f+16, 9), (a0+s*104, b-10, 7), (a0+s*122, b+8, 1)], thorns=9, moss='la')
        root(K, [(a0, f-50, 9), (a0+s*30, f-20, 9), (a0+s*26, f+20, 7), (a0+s*36, b-6, 5), (a0+s*20, b+7, 1)], thorns=5)
        crystal(K, a0+s*72, f-6, 28, 5)
        leaves(K, a0+s*14, f+4, 16, 9, 'la'); leaves(K, a0+s*84, f+3, 13, 7, 'la'); leaves(K, a0+s*62, b, 12, 5, 'san')
    for l, r, b in ((64, tx(4), ty(20)), (tx(16), 704, ty(16))):      # bóng khối vách đổ xuống sàn
        for q in (16, 9):
            L.shade((XX >= l) & (XX < r+(q if l == 64 else 0)) & (XX > l-(0 if l == 64 else q)) & (YY < b+q*.8) & (YY > b-190), -1)
    # gốc rễ (5.5, 6) và cụm tinh thể (15, 22)
    G = Layer(31)
    gx, gy = tx(5.5), ty(6)
    G.oval(gx, gy+4, 50, 21, 'dat', 1); G.oval(gx, gy+3, 46, 18, 'dat', 3)
    for ang, ln, rr in ((200, 62, 9), (235, 48, 8), (150, 58, 9), (20, 62, 9), (-20, 56, 8), (60, 40, 9), (110, 44, 10)):
        a = math.radians(ang)
        root(G, [(gx+math.cos(a)*ln*.8, gy+4+math.sin(a)*ln*.33, 1), (gx+math.cos(a)*ln*.55, gy+math.sin(a)*ln*.25, rr*.7), (gx+math.cos(a)*20, gy-14, rr+1), (gx+math.cos(a)*9, gy-44, rr+2), (gx+math.cos(a)*14, gy-66, rr)], thorns=2, moss='la' if ang > 0 else None)
    for dx, dy, q in ((-24, -76, 'la'), (22, -78, 'la'), (0, -90, 'la'), (-6, -70, 'san'), (34, -64, 'la'), (-36, -62, 'san')):
        leaves(G, gx+dx, gy+dy, 24, 14, q, size=4)
    crystal(G, gx-6, gy+6, 24, 5); crystal(G, gx+30, gy+10, 16, 4)
    C = Layer(32)
    cx, cy = tx(15), ty(22)
    C.oval(cx, cy+3, 42, 15, 'gach', 1)
    for dx, dy, w, h in ((-22, 6, 18, 12), (16, 8, 22, 11), (-2, -6, 26, 18)):   # trụ gãy
        C.box(cx+dx-w/2-1, cy+dy-h-1, cx+dx+w/2+1, cy+dy, 'gach', 0); C.box(cx+dx-w/2, cy+dy-h, cx+dx+w/2, cy+dy-1, 'gach', 3)
        C.box(cx+dx-w/2, cy+dy-h, cx+dx+w/2, cy+dy-h+3, 'gach', 5); C.line('gach', 7, (cx+dx-w/2, cy+dy-h), (cx+dx+w/2, cy+dy-h))
    crystal(C, cx, cy-8, 56, 7); crystal(C, cx-28, cy+8, 24, 5); crystal(C, cx+28, cy+9, 28, 5)
    leaves(C, cx-38, cy+10, 12, 6); leaves(C, cx+42, cy+10, 11, 5, 'san')
    # lối nam (lớp trước)
    F = Layer(41)
    yb = 784
    for i in range(5):
        v = yb+i*10
        L.box(336, v, 432, v+9, 'gach', 5-i); L.line('gach', 7-i, (336, v), (432, v)); L.box(336, v+6, 432, v+9, 'gach', max(0, 3-i))
    for a, b_ in ((0, 334), (434, W)):
        bricks(F, a, yb-8, b_, H, 'gach', 2, 28, 14)
        F.box(a, yb-10, b_, yb-6, 'gach', 5); F.line('gach', 7, (a, yb-10), (b_, yb-10)); F.line('gach', 1, (a, yb-5), (b_, yb-5))
    for x in (326, 442):
        pilaster(F, x, yb-52, H, 11)
        torch(F, x, yb-34)
    for x in list(range(-6, 300, 17))+list(range(470, W, 17)):
        leaves(F, x+F.ri(-4, 4), yb+F.ri(-9, 22), F.ri(11, 19), F.ri(7, 12), 'la' if F.r.random() < .75 else 'san')
    root(F, [(20, H, 12), (90, yb+20, 12), (170, yb+4, 10), (250, yb+16, 8), (312, yb+4, 3)], thorns=7, moss='la')
    root(F, [(748, H, 12), (690, yb+16, 12), (600, yb+6, 10), (520, yb+18, 7), (458, yb+4, 3)], thorns=7, moss='la')
    crystal(F, 280, yb+18, 34, 5); crystal(F, 492, yb+20, 40, 6)
    T = door_thorns(51, 384, 118)
    flames = [(x, 48, 0) for x in (284, 484)]+[(64, 212-28, 0), (64, 636-28, 0), (704, 212-28, 0), (704, 604-28, 0)]
    front_flames = [(326, yb-35), (442, yb-35)]
    for x in (284, 484):
        torch(L, x, 50)
    lights = [(x, y+16, 150, 1, 2.0) for x, y, _ in flames]+[(x, y, 150, 1, 1.7) for x, y in front_flames]
    lights += [(384, 90, 90, 2, 1.2), (tx(10), ty(13), 130, 1, 1.0), (cx, cy-6, 90, 2, 1.5), (gx, gy, 80, 2, 1.1), (tx(3), ty(20), 70, 2, 1.1), (tx(17.5), ty(16), 70, 2, 1.1)]
    return dict(base=L, props=[(W_, 20, 'box', (0, 4, 10, 20)), (E_, 16, 'box', (16, 20, 8, 16)), (G, 6, 'pt', None), (C, 22, 'pt', None)], gate=T, front=F,
                lights=lights, ambient=-.75, flames=[(x, y) for x, y, _ in flames], front_flames=front_flames, motes=('ffd75c', 'da8adf'))
