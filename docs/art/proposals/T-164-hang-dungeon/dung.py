"""T-164 · Dựng ảnh và GIF phương án: python3 dung.py a_den [b_hang c_ham] [--gif]. Ra /tmp/w/t164 (hoặc OUT)."""
import os
import subprocess
import sys
import importlib

from kit import *

OUT = Path(os.environ.get('OUT', '/tmp/w/t164'))
OUT.mkdir(parents=True, exist_ok=True)
VW, VH = 480, 270
A = ROOT/'src/assets/pixel/chung'
HERO = Image.open(A/'nguoi.png').convert('RGBA')
BONG = Image.open(A/'bong.png').convert('RGBA')
c = load('t161_c', ROOT/'docs/art/proposals/T-161-pixel-net/c-build.py')
_g0 = c.glyph


def glyph(ch, bold):
    """Bộ chữ C chưa có dấu ngã: thêm ở đây."""
    dots, w = _g0(ch, bold)
    if '\u0303' in c.ud.normalize('NFD', ch):
        x, top = (w-1)//2, -3 if '\u0302' in c.ud.normalize('NFD', ch) else 0
        dots = dots+[(x-2, top), (x-1, top-1), (x, top-1), (x+1, top), (x+2, top), (x+3, top-1)]
    return dots, w


c.glyph = glyph
OWL = c.sprite(c.owl_walk, c.INK, (42, 42))      # Cú nguyên nét, không viền trắng
FL = flame_frames()
FB = flame_frames(17, 34)


class Scene:
    def __init__(self, mod):
        s = importlib.import_module(mod).build()
        self.s = s
        li, am = s['lights'], s['ambient']
        self.base = lit(s['base'], li, am)
        self.props = []
        for L, z, kind, box in s['props']+[(s['gate'], .1, 'pt', None)]:
            im = lit(L, li, am)
            bb = im.getbbox()
            self.props.append((im.crop(bb), bb[0], bb[1], z, kind, box))
        self.front = lit(s['front'], li, am)
        g = np.random.default_rng(3)
        self.motes = [(g.random()*VW, g.random()*VH, g.random()*6.28, s['motes'][int(g.integers(len(s['motes'])))], g.random()) for _ in range(26)]

    def world(self, hero=None, pet=None, t=0., gate=True, clip=None):
        """Cả phòng (hoặc khung clip) ở thời điểm t (giây)."""
        x0, y0, x1, y1 = clip or (0, 0, W, H)
        im = self.base.crop((x0, y0, x1, y1))
        if 'anim' in self.s:
            self.s['anim'](im, t, x0, y0)
        put = lambda q, x, y: im.alpha_composite(q, (max(0, x-x0), max(0, y-y0)), (max(0, x0-x), max(0, y0-y))) if x < x1 and y < y1 and x+q.width > x0 and y+q.height > y0 else None
        fr = int(t*10)
        for i, (x, y) in enumerate(self.s['flames']):
            q = FL[(fr+i*3) % 8]
            put(q, x-q.width//2, y-q.height+4)
        items = [(z, 0, p) for p in self.props if gate or p is not self.props[-1] for z in [p[3]]]
        for i, (x, y, z, *big_) in enumerate(self.s.get('prop_flames', ())):
            q = (FB if big_ else FL)[(fr+i*3+2) % 8]
            items.append((z, 0, (q, x-q.width//2, y-q.height+4)))
        if self.s.get('streaks'):                              # thác chạy (sau người ở phòng này)
            items.append((20.005, 3, None))
        for a, kind in ((pet, 1), (hero, 2)):
            if a:
                X, Y = tx(a['x']), ty(a['z'])
                q = BONG.crop((36, 0, 72, 12)) if kind == 1 else BONG.crop((0, 0, 36, 12))
                put(q, X-18, Y-6)
                items.append((a['z'], kind, a))
        for z, kind, p in sorted(items, key=lambda q: (q[0], q[1])):
            if kind == 0:
                put(p[0], p[1], p[2])
            elif kind == 3:
                self.s['streaks'](im, t, x0, y0)
            else:
                X, Y = tx(p['x']), ty(p['z'])
                if kind == 2:
                    f = (2 if p.get('left') else 0)+(int(t*8.3) % 2 if p.get('move') else 0)
                    q = HERO.crop((f*43, 0, f*43+43, 57)); put(q, X-21, Y-55)
                else:
                    q = OWL.transpose(Image.Transpose.FLIP_LEFT_RIGHT) if p.get('left') else OWL
                    put(q, X-19, Y-38-[0, 2, 4, 2][int(t*6.6) % 4]*(1 if p.get('move') else .5).__ceil__())
        put(self.front, 0, 0)
        for i, (x, y) in enumerate(self.s['front_flames']):
            q = FL[(fr+i*3+1) % 8]
            put(q, x-q.width//2, y-q.height+4)
        if self.s.get('over'):
            self.s['over'](im, t, x0, y0)
        return im

    def view(self, hero, pet, t=0., hud=True, gate=True):
        X, Y = tx(hero['x']), ty(hero['z'])
        cx = int(min(max(X-VW//2, 0), W-VW)); cy = int(min(max(Y-round(VH*.58), 0), H-VH))
        im = self.world(hero, pet, t, gate, (cx, cy, cx+VW, cy+VH))
        d = ImageDraw.Draw(im)
        for x, y, p, col, q in self.motes:                   # tàn lửa, phấn lá bay
            u = (x-cx*.9+math.sin(t*1.3+p)*7) % VW; v = (y-cy*.9-t*(7+q*9)) % VH
            if math.sin(t*2+p*3) > -.3:
                d.point((int(u), int(v)), '#'+col)
                if q > .7:
                    d.point((int(u)+1, int(v)), '#'+col)
        if hud:
            self.hud(im)
        return im.convert('RGB')

    def hud(self, im):
        c.im, c.d = im, ImageDraw.Draw(im)
        c.plate(9, 9, 96, 33)
        c.diamond(24, 21, 6, 8, c.WINE); c.diamond(24, 21, 4, 6, c.PINK); c.line(c.MILK, (22, 20), (24, 16))
        c.label(38, 17, 'Cửa Rễ', c.MILK, True)
        c.plate(9, 222, 151, 259); c.portrait(15, 228, 0)
        c.label(48, 229, 'Cú La Bàn', c.MILK, True); c.label(143, 231, 'Cấp 2', c.SUN, align='right')
        c.label(48, 245, 'HP', c.BUD); c.health(64, 245, 108); c.label(143, 245, '42/42', c.MILK, align='right')


def big(im, k=3):
    return im.resize((im.width*k, im.height*k), Image.Resampling.NEAREST)


if __name__ == '__main__':
    for mod in [a for a in sys.argv[1:] if not a.startswith('-')]:
        s = Scene(mod)
        k = mod[0].upper()
        s.world().convert('RGB').save(OUT/f'{k}-ca-phong.png')
        big(s.view(dict(x=9.2, z=3), dict(x=10.8, z=4), .3)).save(OUT/f'{k}-1-cua.png')
        big(s.view(dict(x=9.2, z=17), dict(x=7.8, z=18), .6)).save(OUT/f'{k}-2-giua.png')
        big(s.view(dict(x=11.5, z=24), dict(x=10.2, z=24.8, left=1), .6)).save(OUT/f'{k}-3-vao.png')
        if '--gif' in sys.argv:
            fps, sec = 12, 8.5
            path = [(10, 25), (10, 21), (8.4, 17.5), (8.2, 13), (10, 9), (10, 2.7)]
            seg = [math.hypot(b[0]-a[0], b[1]-a[1]) for a, b in zip(path, path[1:])]
            def at(dist):
                for (a, b), l in zip(zip(path, path[1:]), seg):
                    if dist <= l:
                        return a[0]+(b[0]-a[0])*dist/l, a[1]+(b[1]-a[1])*dist/l
                    dist -= l
                return path[-1]
            tot, n = sum(seg), int(fps*sec)
            ff = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{VW}x{VH}', '-r', str(fps), '-i', '-', '-vf',
                                   'scale=960:540:flags=neighbor,split[a][b];[a]palettegen=max_colors=255:stats_mode=full[p];[b][p]paletteuse=dither=none:diff_mode=rectangle', str(OUT/f'{k}.gif')], stdin=subprocess.PIPE)
            for i in range(n):
                t = i/fps
                dd = min(tot, max(0, t-.4)*3.4)
                hx, hz = at(dd); px_, pz = at(max(0, dd-1.7)-0); mv = .4 < t and dd < tot
                left = at(min(tot, dd+.3))[0] < hx-.02
                ff.stdin.write(s.view(dict(x=hx, z=hz, move=mv, left=left), dict(x=px_-.9 if dd < 1.7 else px_, z=pz+(.4 if dd < 1.7 else 0), move=mv, left=left), t).tobytes())
            ff.stdin.close(); ff.wait()
        print(k, 'xong')
