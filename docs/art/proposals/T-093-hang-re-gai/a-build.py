"""T-093 A. Run with system Python and Homebrew Cairo."""
from pathlib import Path
import random, math, itertools, json
D=Path(__file__).resolve().parent
# Load just the grid definitions and helpers, never the export loops.
def reference(path,end):
    p=D.parent/path
    ns={'__file__':str(p)}
    exec(compile(p.read_text().split(end)[0],str(p),'exec'),ns)
    return ns
ref=reference('T-103-pet-pixel/b-build.py','lib=ct.')
exec('def view('+ (D.parent/'T-103-pet-pixel/b-build.py').read_text().split('def view(')[1].split('def begin')[0],ref)
kit=reference('T-105-trang-phuc/build.py','def icon(')
kit['D']=D
fn,A,I,S,F,ct=[kit[k] for k in ('fn','A','I','S','F','ct')]
groups={}
def palette(name,keys,seq):
    vals=['#'+c for c in seq.split()]
    assert len(keys)==len(vals)
    groups[name]=vals
    return dict(zip(keys,vals))
P=palette('Đá và bóng','01234567','120E21 1C142F 2B1E4A 37275C 402F69 4A3578 624888 8260A0')
P.update(palette('Rễ','abcd','28182E 47273F 724056 A96876'))
P.update(palette('Tinh thể','efghijkl','651964 A62190 E23AC7 FF7BE9 FFE2FA E5C6FF B792ED 8953BE'))
P.update(palette('Lửa và thịt rễ','orstuv','9E3647 E64E36 FF862E FFC754 FFF4A9 793750'))
P.update(palette('Nhạn','ABCDKLMN','C0E3B5 68A488 376E60 214449 FFF2CB D9B674 F3B688 B56D51'))
P.update(palette('Bản vẽ','#WX','3A2A3F FFF9ED 493554'))
def grid(lines,p=P):
    return {(x,y):p[c] for y,row in enumerate(lines) for x,c in enumerate(row) if c!='.'}
def paste(dst,src,x,y):
    dst.update({(x+i,y+j):c for (i,j),c in src.items()})
def edge(a,c,top=False):
    b={(x+i,y+j):c for x,y in a for i,j in ((0,-1),(-1,0),(1,0),(0,1)) if not top or j!=1}
    return {**b,**a}
def pet(n,d,ill=False):
    rows=ref['view'](ref['pets'][n],d)
    p=ref['C'].copy()
    if ill:
        p.update({c:P[k] for c,k in zip('rRsqkPtg yl wMmdN'.replace(' ',''),'klfejhkhigjklei')})
    a=grid(rows,p)
    if ill:
        def mark(x,y,k):a[11-x if d%2 else x,y]=P[k]
        if n==0:
            for x,y in [(2,1),(6,0),(9,1)]:
                mark(x,y-2,'i');mark(x,y-1,'h');mark(x+1,y,'g')
            if d<2:
                for x,y in [(4,6),(6,5)]:mark(x,y,'g');mark(x,y-1,'h')
        else:
            for x,y in [(5,4),(7,3),(10,0 if d<2 else 2)]:
                mark(x,y-1,'i');mark(x,y,'g')
            if d<2:
                for x in (2,4):mark(x,6,'g')
            else:mark(1,5,'g')
        assert len(a)<=len(grid(rows,ref['C']))*1.2
    return {(x-6,y-len(rows)):c for (x,y),c in a.items()}
def nhan(d):
    rows="""..............
........KKL...
....KKKKLLL...
...KKKLLLLD...
...DDDDDDDD...
...M#MM#MLD...
...MMMNMMND...
....NMMMDD....
..L.KKKKAAB...
..LAAKKABBC...
..LKBALBCCCD..
..LKstLCCKKD..
.MMLCsLCCKKD..
..LBCDDDKKKC..
..LBCABDLLDC..
..LBCABCDLLC..
..LCBABCCCDD..
..LDDDDDDDD...
..L.DDD.DDD...
...DDDD.DDD...
...NNDD..NDD..
..............""".split()
    if d>=2:
        rows[4:17]="""...LLLLLLLD...
...DLLKKLLD...
...BDLLLLDD...
....BBDDDD....
..L.AAAABBC...
..LBAABBBBCD..
..LKBLDDDDCD..
..LKBLLLLLCD..
.MMLCLDDDLCD..
..LCCLDLDLCD..
..LCCLDDDLBD..
..LCCLLLLLBD..
..LCCCCCBCBD..""".split()
    assert all(len(r)==14 for r in rows)
    a=grid(kit['contour'](rows))
    return {((13-x if d%2 else x)-7,y-22):c for (x,y),c in a.items()}
def line(a,x,y,X,Y,k,r=0):
    m=max(abs(X-x),abs(Y-y),1)
    for t in range(m+1):
        u,v=round(x+(X-x)*t/m),round(y+(Y-y)*t/m)
        for j in range(-r,r+1):
            for i in range(-r,r+1):
                if i*i+j*j<=r*r:a[u+i,v+j]=P[k]
def root(a,pts,r):
    for shift,w,k in [(0,r+1,'0'),(0,r,'b'),(-1,max(0,r-1),'c'),(-r,0,'d')]:
        for (x,y),(u,v) in zip(pts,pts[1:]):line(a,x+shift,y,u+shift,v,k,w)
def gem(a,x,y,h,w,dx=0,ramp='ihgfe'):
    for j in range(h):
        R=round(w*min(j/(h*.44),(h-j)/(h*.6)))
        for i in range(-R,R+1):
            k=0 if i==-R and j<h*.6 else 1 if i<=-R*.25 else 2 if i<R*.6 else 3
            a[x+i+round(dx*(1-j/h)),y-h+j]=P[ramp[min(4,k+int(j>h*.72))]]
def boss(d,broken):
    a={}
    back=d>=2
    for s in (-1,1):
        root(a,[(s*7,-39),(s*4,-33),(-s*2,-27),(s*7,-20),(s*10,-14),(s*14,-10),(s*13,-5)],2)
        root(a,[(s*6,-16),(s*7,-10),(s*4,-6),(s*6,-2)],1)
        gem(a,s*12,-11,7,2,s*3,'ijkle')
    root(a,[(-2,-38),(1,-34),(-4,-26),(3,-20),(-1,-10),(0,-6)],3)
    for s in (-1,1):
        root(a,[(s*7,-26),(s*9,-20),(s*5,-13),(0,-10)],2)
        if not broken:
            for x,y,h,w,dx in [(7,-18,14,3,3),(10,-15,12,4,4),(11,-13,7,3,4)]:
                gem(a,s*x,y,h,w,s*dx,'ijkle')
        else:
            gem(a,s*10,-16,6,2,s*3,'ijkle')
            gem(a,s*12,-1,4,2,-s*2,'jkll2')
            line(a,s*8,-5,s*9,-4,'k')
    if not broken:
        for s in (-1,1):
            for j in range(3):gem(a,s*(5-j),-9-j*3,10,4,s*4,'ijkle')
    else:
        gem(a,0,-9,14,6,0,'utsro')
        for j in range(3):line(a,-5,-19+3*j,4,-16+3*j,'v')
    if back:
        for s in (-1,1):root(a,[(s*5,-26),(s*3,-21),(s*5,-17),(0,-11)],1)
        gem(a,1,-20,6,2,1)
    else:
        gem(a,-2,-12,11 if not broken else 7,3,-1)
        line(a,-3,-19,-3,-16,'i')
        for x in (-6,1):
            line(a,x,-24,x+3,-24,'0',1)
            line(a,x,-24,x+2,-24,'h')
            a[x+1,-24]=P['i']
    return edge({(-x if d%2 else x,y):c for (x,y),c in a.items()},P['7'],True)
def diamond(a,x,y,r,k,fill=False):
    for j in range(-r//2,r//2+1):
        w=r-2*abs(j)
        if fill:line(a,x-w,y+j,x+w,y+j,k)
        else:
            for s in (-1,1):line(a,x+s*w,y+j,x+s*(w+1),y+j,k)
def shade(a,x,y,r):
    for j in range(-2,3):
        w=r-abs(j)*2
        line(a,x-w,y+j,x+w,y+j,'1')
def room():
    rng=random.Random(93)
    a={}
    for x in range(216):
        b=30+abs(x-108)//2
        for y in range(144):
            k='0'
            if y<b:k='112232'[(x//5+y//13)%6]
            elif y<=136-abs(x-108)//2:
                u,v=x+2*y,x-2*y
                k='344535'[(u//32*7+v//32*3)%6]
                if u%32<2 or v%32<2:k='2'
                elif u%32<4 or v%32>29:k='5'
                elif rng.random()<.013:k='3'
            elif y<=143-abs(x-108)//2:k='12'[x//4%2]
            a[x,y]=P[k]
    for x in range(0,216,12):
        b=30+abs(x-108)//2
        t=rng.randrange(8,max(15,b//2))
        root(a,[(x,-4),(x+rng.randrange(-12,12),b//4),(x+rng.randrange(-8,9),b//2),(x-2,b-t)],rng.choice([2,3,4]))
        if x%24:
            for j in range(12):
                w=(12-j)//3
                line(a,x-2-w,b-t+j,x-2+w,b-t+j,'b')
                a[x-2-w,b-t+j]=P['d']
            gem(a,x+3,b-t,8,2,3,'kjlfe')
        if x%24==0:
            for j in range(9):
                line(a,x-3+j//3,b-t+j,x+2-j//3,b-t+j,'b')
                a[x-3+j//3,b-t+j]=P['c']
    for s in (-1,1):
        root(a,[(108,24),(108+s*30,40),(108+s*58,52),(108+s*92,74),(108+s*110,79)],3)
    def glow(x,y,r,warm=False):
        for i in range(-r,r):
            for j in range(-r,r):
                q=(i/r)**2+(j*1.5/r)**2
                if q<1 and a.get((x+i,y+j)) in [P[k] for k in '12345bc']:
                    a[x+i,y+j]=P[('vost' if warm else 'Xefg')[int((1-q)*3.5)]]
    for x,y in [(9,79),(55,54),(91,35),(158,54),(205,79),(24,102),(181,110)]:
        glow(x,y,10)
        for i,h in [(-4,7),(3,9),(0,13)]:gem(a,x+i,y,h,2,i)
        for j in range(6):a[x+rng.randrange(-8,9),y-rng.randrange(6,18)]=P['h']
    # Sealed arch
    for j in range(30):
        w=min(14,5+j)
        line(a,128-w,12+j,128+w,12+j,'0')
    for s in (-1,1):
        root(a,[(128,10),(128+s*11,14),(128+s*15,25),(128+s*14,42)],2)
    glow(128,43,15)
    for s in (-1,1):gem(a,128+s*6,44,15,5,s*6)
    gem(a,128,45,27,9,-1)
    for p,q in zip([(127,20),(130,26),(125,30),(129,34)],[(130,26),(125,30),(129,34),(126,42)]):
        line(a,*p,*q,'e',1);line(a,*p,*q,'i')
    line(a,126,30,120,28,'i')
    glow(48,76,16,True)
    for j,k in enumerate('126327'):
        diamond(a,48,79-j,10 if j in (0,1,2,5) else 8,k,True)
    diamond(a,48,74,6,'a',True)
    for i,h in [(3,12),(-3,10),(0,18),(0,10)]:gem(a,48+i,74,h,3,i+2,'utssr' if h>10 else 'uutss')
    for x,y in [(43,58),(51,53),(54,62),(45,54)]:a[x,y]=P['t']
    hero=grid(kit['costume']('ch',0,1),kit['C'])
    shade(a,68,70,9);paste(a,edge(hero,P['j'],True),61,48)
    for enemy in (False,True):
        for i in range(3):
            x,y=(114+26*i,61+13*i) if enemy else (62+26*i,87+13*i)
            trap=not enemy and i==1
            diamond(a,x,y,20,'e' if trap else '3',True)
            diamond(a,x,y,20,'h' if trap else '7')
            if trap:
                diamond(a,x,y,16,'g')
                for u,v in [(-14,1),(14,1),(-9,5),(9,5)]:gem(a,x+u,y+v,8,2,u//5)
            shade(a,x,y,8)
            paste(a,edge(pet(i%2 if enemy else i,0 if enemy else 1,enemy),P['j' if enemy else 'K'],True),x,y)
    for s in (-1,1):
        root(a,[(108+s*109,88),(108+s*83,101),(108+s*60,118),(108+s*35,127),(108+s*26,137)],3)
        for i in (50,73,93):gem(a,108+s*i,148-i//2,12,3,s*5,'76X21')
    return {(x,y):c for (x,y),c in a.items() if 0<=x<216 and 0<=y<144}
scene=room()
def sheet(kind):
    a={}
    for d in range(4):
        if kind=='nhan':paste(a,nhan(d),7+d*14,22)
        for n in range(2):
            if kind=='boss':
                paste(a,boss(d,n),21+d*42,43+n*46)
                paste(a,pet(0,1),177,43+n*46)
            if kind=='nhiem-gai':
                paste(a,pet(n,d,True),9+d*32,15+n*18)
                paste(a,pet(n,d),24+d*32,15+n*18)
    return a
used=set()
def start(w,h):
    kit['start'](w,h)
    fn('set_antialias',None,A,I)(kit['cr'],1)
def rect(x,y,w,h,c):
    used.add(c)
    kit['C']['@']=c
    kit['rect'](x,y,w,h,'@')
def draw(a,x,y,z,gray=False):
    for (i,j),c in a.items():
        if gray:
            v=round(sum(b*t for b,t in zip(bytes.fromhex(c[1:]),(.2126,.7152,.0722))))
            c='#'+('%02X'%v)*3
        rect(x+i*z,y+j*z,z,z,c)
def save(name):
    kit['save']('a-'+name)
for kind,w,h,z in [('phong',216,144,4),('boss',186,92,8),('nhiem-gai',128,36,12),('nhan',56,22,12)]:
    data=scene if kind=='phong' else sheet(kind)
    assert all(0<=x<w and 0<=y<h for x,y in data), (kind,[(x,y) for x,y in data if not(0<=x<w and 0<=y<h)][:8])
    for scale in (1,z):
        start(w*scale,h*scale)
        draw(data,0,0,scale)
        save(kind+('-1x' if scale==1 else ''))
start(1344,1560)
def block(x,y,w,h,k):rect(x,y,w,h,P[k])
def title(x,y,t,n=20,k='W',center=False):
    kit['C']['@']=P[k]
    used.add(P[k])
    kit['label'](x,y,t,n,'@',center)
block(0,0,1344,1560,'0')
block(32,28,8,54,'h')
title(58,67,'Hang Rễ Gai / Mood Tím Than Dịu',42)
title(992,62,'DẤU CHÂN VẠN GIỚI    /    T-093 A',18,'j')
draw(scene,32,104,4)
block(912,104,400,576,'1')
title(936,146,'01   /   Phòng chiến đấu',26,'j')
for i,(k,t,sub) in enumerate([
    ('t','Đài Lửa Tinh','Hồi phục và lưu tại bệ đá phía tây.'),
    ('h','Ô Gai','Viền kép cảnh báo dưới chân Bọ Đèn.'),
    ('g','Lõi Gai','Phá khối nứt ở cửa bắc để mở lối.')]):
    y=198+i*81
    block(936,y-15,14,14,k)
    title(964,y,t,22)
    title(936,y+29,sub,18,'j')
title(936,455,'THANG XÁM    /    1×',16,'j')
draw(scene,936,478,1,True)
title(1170,520,'216 × 144',18)
title(1170,549,'texel',17,'j')
title(936,652,'Bản màu bên trái phóng 4×.',17,'j')
for x,w,t in [(32,776,'02   /   Nhiễm Gai'),(824,488,'03   /   Nhạn')]:
    block(x,704,w,332,'2')
    title(x+22,744,t,26)
dirs=['Trước trái','Trước phải','Sau trái','Sau phải']
for d,t in enumerate(dirs):
    x=220+155*d
    title(x+17,782,t,16,'j',True)
    for n in range(2):
        y=890+n*116
        if not d:title(52,y-25,['Nấm Ô','Bọ Đèn'][n],21)
        draw(edge(pet(n,d,True),P['7'],True),x,y,8)
        draw(pet(n,d),x+79,y,4)
    x=892+117*d
    title(x,782,t,16,'j',True)
    draw(nhan(d),x,976,8)
title(463,743,'Dạng hang 8×   /   Gốc giới sáng 4×',18,'j')
title(848,1015,'Nữ khảo sát viên  •  Băng tay và cọc đo',19,'A')
block(32,1052,1280,378,'1')
title(54,1095,'04   /   Mẹ Rễ Ngược',27)
title(54,1146,'Chúa Gai đầu tiên',20,'j')
title(54,1180,'Rễ cuộn từ trần hang.',18)
title(54,1210,'Phá giáp để lộ phần',18)
title(54,1237,'rễ nóng đỏ dưới lõi.',18)
draw(pet(0,1),102,1336,4)
title(54,1382,'Nấm Ô  /  12 texel',17,'j')
for i in range(2):
    for d in (0,3):
        x=412+i*512+(d//3)*250
        draw(boss(d,i),x,1336,4)
        title(x,1382,dirs[d],16,'j',True)
    title(534+i*512,1096,['Giáp Gai','Vỡ giáp'][i],23,'t' if i else 'j',True)
for i,k in enumerate('0235cghjst'):
    x=32+128*i
    block(x,1456,120,40,k)
    title(x,1526,P[k],18)
save('preview')
groups['Thang xám']=sorted(c for c in used if c[1:3]==c[3:5]==c[5:])
groups={name:[c for c in vals if c in used] for name,vals in groups.items()}
groups['Giới sáng và Trùm Rễ Đêm']=sorted(set(ref['C'].values()).union(kit['C'].values()).intersection(used)-set(sum(groups.values(),[])))
notes={'Tên':'A · Tím Than Dịu','Nhạn':'Nữ khảo sát viên lớn tuổi, tóc bạc búi cao, băng cánh tay, mang cọc đo và đèn để giữ đường sơ tán.','Hướng':dirs,'Nhiễm Gai':'Mỗi cặp 32 × 18, dạng hang bên trái và gốc bên phải. Hàng trên Nấm Ô, dưới Bọ Đèn.','Mẹ Rễ Ngược':'Ô 42 × 46. Hàng trên còn giáp, dưới vỡ giáp. Nấm Ô ở cuối hàng cùng tỉ lệ.','Màu':groups}
(D/'a-bang-mau.json').write_text(json.dumps(notes,ensure_ascii=False,indent=2)+'\n')
for path in sorted(D.glob('a-*.png')):
    surf=fn('image_surface_create_from_png',A,S)(bytes(path))
    w,h,stride=[fn('image_surface_get_'+k,I,A)(surf) for k in ('width','height','stride')]
    assert w*h and path.stat().st_size<1500000
    pixels=ct.string_at(fn('image_surface_get_data',A,A)(surf),stride*h)
    assert len(set(pixels[::4]))>4
    print(path.name,w,h,path.stat().st_size)
    fn('surface_destroy',None,A)(surf)
