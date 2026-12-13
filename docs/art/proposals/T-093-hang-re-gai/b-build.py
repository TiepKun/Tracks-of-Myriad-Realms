"""T-093 B. Reuse only the definitions above the reference export loops."""
from pathlib import Path
import math,random
D=Path(__file__).resolve().parent
def ref(path,end):
    file=D.parent/path
    ns={'__file__':str(file)}
    exec(file.read_text().split(end)[0],ns)
    return ns
pet=ref('T-103-pet-pixel/b-build.py','lib=ct.')
exec('def view'+(D.parent/'T-103-pet-pixel/b-build.py').read_text().split('def view')[1].split('def begin')[0],pet)
art=ref('T-105-trang-phuc/build.py','def icon')
globals().update({k:art[k] for k in ('ct','fn','A','I','S','json','start','save','rect','label','C')})
art['D']=D
groups={
'Đá và rễ':'0B0813 14101F 1B142C 241A38 302246 43305C 62417C 8955A3',
'Tinh thể':'4E154B 821662 BC1688 F821B6 FF63D8 FFB3F2 FFF1FB',
'Lửa và thịt rễ':'851734 D92532 FF4925 FF902A FFDD54 FFF6BE',
'Nhạn':'163737 266052 479476 99D6A0 D4AA57 F6D888 FFF3CD 9A8D86',
'Chữ và viền':'3A2A3F BDA9CD F9EFF9'}
# 0..7 stone, a..g quartz, h..m fire, n o q r s t u v surveyor
P=dict(zip('01234567abcdefghijklmnoqrstuvXYZ',sum([['#'+h for h in g.split()] for g in groups.values()],[])))
costume_colors=C.copy()
C.update(P)
used=set()
def put(pic,x,y,c):
    pic[round(x),round(y)]=P.get(c,c)
def grid(rows,pal):
    return {(x-len(row)//2,y-len(rows)+1):pal[c] for y,row in enumerate(rows) for x,c in enumerate(row) if c!='.'}
def paste(pic,obj,x,y,flip=False):
    for (i,j),c in obj.items():put(pic,x+(-i-1 if flip else i),y+j,c)
def rim(obj,c='f'):
    for x,y in list(obj):
        if (x,y-1) not in obj or (x-1,y) not in obj:put(obj,x,y,c)
    return obj
def line(p,x,y,u,v,c):
    n=max(1,abs(u-x),abs(v-y))
    for i in range(n+1):put(p,x+(u-x)*i/n,y+(v-y)*i/n,c)
def oval(p,x,y,w,h,c):
    for j in range(-h,h+1):
        r=round(w*math.sqrt(1-(j/h)**2))
        line(p,x-r,y+j,x+r,y+j,c)
def shard(p,x,y,w,h,lean=0,dim=False):
    for i in range(h):
        r=round(w*min(i/(.72*h),(h-i)/(.34*h)))
        for j in range(-r,r+1):
            col='f' if j==-r else 'e' if j<0 else 'd' if j==0 else 'c' if j<r else 'b'
            put(p,x+j+lean*(1-i/h),y+i-h+1,dict(zip('fedcb','76543'))[col] if dim else col)
def animal(n,d,bad=False):
    rows=pet['view'](pet['pets'][n],d)
    if not bad:
        base=grid(rows,pet['C'])
        for x,y in base:
            if (x,y-1) not in base and base[x,y]==P['X']:put(base,x,y,'m')
        return base
    pal={k:P[v] for k,v in zip('#rRksqPtylgwMmdN','1754baebed6f7567')}
    obj=rim(grid(rows,pal))
    def dot(x,y,c):put(obj,(5-x if d%2 else x-6),y-len(rows)+1,c)
    if n==0:
        for x,y in [(2,1),(6,-1),(9,1)]:
            dot(x,y-1,'f');dot(x,y,'e');dot(x,y+1,'c')
        if d<2:
            for x in [2,4]:
                dot(x,6,'g');dot(x,5,'d')
    else:
        for x,y in ([(5,4),(8,5),(10,1)] if d<2 else [(4,3),(6,3),(9,2)]):
            dot(x,y-2,'f');dot(x,y-1,'e');dot(x,y,'c')
        for x in ([2,4] if d<2 else [2]):dot(x,6 if d<2 else 5,'g')
        dot(9,2 if d<2 else 4,'g')
    return obj
hero=rim(grid(art['costume']('ch',0,1),costume_colors))
def nhan(d):
    rows=""".......uuuv...
....uuuvvuv...
...uuvvvvXv...
..ussssssvX...
..vtttttsXX...
..uXttXtvX....
.s.ttttsv.....
.u..ustuuq....
.s.rruuuqoo...
.uqqortqooon..
.suurosoqoon..
.tuunsooouun..
.s.nslsootts..
.u.oqsonnoon..
.s.oqnnqqoon..
.soqrrnqqooon.
.uoqronoqooon.
.srtsnnosttsn.
.s.nnX..nnX...
.s.XX...nXX...
.n.....nnnn...""".split()
    if d>=2:
        rows[3:14]=['..ussssssvX...','..vvvvvvvXX...','..vvvXXXvX....','.s.vXXXXv.....','.u..uuuuro....','.s.rrrqqqoo...','.uqqstttsnon..','.suutnnsston..','.tuutsostuun..','.s.nstttsots..','.u.oqsnonoon..']
    data=grid(rows,P)
    result={}
    paste(result,data,0,0,d%2)
    for x,y in list(result):
        for i,j in ((1,0),(-1,0),(0,1),(0,-1)):
            result.setdefault((x+i,y+j),P['X'])
    return result
def root(p,points,w,bright=False):
    path={}
    for (x,y),(u,v) in zip(points,points[1:]):line(path,x,y,u,v,1)
    for i,(x,y) in enumerate(path):
        r=round(w*(1-i/len(path)))
        for j in range(-r,r+1):
            c='0' if j>=0 else '3'
            if j==-r:c='7' if bright else '5'
            if j==-1 and r>=2:c='d' if bright else '6'
            put(p,x+j,y,c)
def boss(d,broken):
    b={}
    back=d>=2
    for a in (-1,1):
        root(b,[(a*8,-39),(a*4,-35),(-a*2,-30),(a*5,-17)],4,True)
        root(b,[(a*6,-21),(a*14,-15),(a*16,-9),(a*12,-5),(a*13,-2)],3,True)
        root(b,[(a*3,-14),(a*8,-9),(a*5,-4),(a*7,0)],4,True)
        root(b,[(a*4,-15),(a*2,-8),(-a,-3)],2,True)
        for i in range(3):shard(b,a*(5+i*3),-19+i,2,13-i*2,a*(2+i),broken and i>0)
    oval(b,0,-19,10,10,'0')
    for i in range(-6,8,3):root(b,[(i,-26),(i+2,-20),(i-1,-11)],2,True)
    x=2 if back else -2
    if not broken:
        for a in [-1,1]:
            for i in range(3):
                u=x+a*(10-i*3)
                for j in range(10):
                    w=min(3,j+1,(11-j)//2)
                    for k in range(-w,w+1):
                        put(b,u+k-a*(j//3),-23+i*2+j,'f' if k==-w or j==0 else 'e' if k<0 else 'c' if k<w else 'a')
    else:
        for a in [-1,1]:
            shard(b,a*11,-17,2,5,a*2)
            shard(b,a*12,-1,2,4,-a*2)
            for j in range(3):put(b,a*(10+j),-11+j*3,'e')
    for j in range(-6,7):
        w=round((6-abs(j))*.78)
        for i in range(-w,w+1):
            ramp='0befg' if not broken else '0hijl'
            put(b,x+i,-16+j,ramp[min(4,w-abs(i))])
    if back:
        for i in (-5,0,5):root(b,[(i,-29),(i+3,-23),(i,-17),(i+2,-12)],2,True)
    else:
        paste(b,grid("""..7....7..
.76000067.
.60055006.
.0fg00gf0.
..0e00e0..
...7007...
....67....""".split(),P),x,-20)
    out={}
    paste(out,b,0,0,d%2)
    return out
W,H=224,144
R=random.Random(93)
room={(x,y):P['1'] for x in range(W) for y in range(H)}
def tile(x,y,c,fill=None,r=14):
    for j in range(-r//2,r//2+1):
        w=r-2*abs(j)
        if fill:line(room,x-w,y+j,x+w,y+j,fill)
        for a in (-1,1):line(room,x+a*w,y+j,x+a*max(0,w-1),y+j,c)
def pos(i,j):return 112+14*(i-j),83+7*(i+j-6)
for x in range(-2,W,4):
    y=34+abs(x-112)//2
    for j in range(y):
        line(room,x,j,x+3,j,R.choice('12233') if j%9==0 else '223413'[x//4%6])
for i in range(46):
    x=R.randrange(W); y=27+abs(x-112)//2
    root(room,[(x,0),(x+R.randrange(-14,15),y//3),(x-5,y*2//3),(x+2,y-R.randrange(9))],R.randrange(2,8))
for x in (10,36,61,126,148,203,220):
    y=30+abs(x-112)//2
    for i in (-1,1,0):shard(room,x+4*i,y,2,13 if not i else 8,i*4)
    for i in range(6):put(room,x+R.randint(-6,6),y-R.randint(10,22),'c')
for y in range(9,0,-1):tile(112,83+y,'0' if y>6 else '3','1',98)
for i in range(7):
    for j in range(7):
        x,y=pos(i,j)
        tile(x,y,'5',R.choice('22333'))
        for k in range(6):
            u=x+R.randint(-6,6);v=y+R.randint(-2,2)
            line(room,u,v,u+R.randint(1,3),v,R.choice('124'))
        line(room,x-8,y-3,x-5,y-5,'6')
for i in range(3):
    for bad in [False,True]:
        x,y=pos(3+i,1+i) if bad else pos(1+i,3+i)
        danger=not bad and i==1
        tile(x,y,'e' if danger else 'b' if bad else '7','a' if danger else '3')
        if danger:
            tile(x,y,'d',None,10)
            for a in (-1,1):shard(room,x+a*10,y+2,1,7,a*2)
        oval(room,x+1,y,7,2,'0')
        paste(room,animal([0,1,0][i] if bad else i,0 if bad else 1,bad),x,y)
x,y=pos(0,1)
for h,c in enumerate('0456s'):
    oval(room,x,y-h,8-h//2,3,c)
for j,r in enumerate(['....k....','...kj....','...kk.j..','.j.lk.k..','.k.llkkj.','jklmmlkj.','jklmmllkj','.klmmmlj.','..jkkkj..']):
    for i,c in enumerate(r):
        if c!='.':put(room,x+i-4,y-13+j,c)
for i,j in [(-4,-14),(3,-17),(1,-19)]:put(room,x+i,y+j,'l')
x,y=pos(1,1)
oval(room,x,y,8,2,'0');paste(room,hero,x,y)
x,y=pos(5,0)
for i in range(3):
    oval(room,x,y-18,16-i*2,16-i*2,'650'[i])
    for j in range(19):line(room,x-16+i*2,y-j,x+16-i*2,y-j,'650'[i])
oval(room,x,y,15,4,'0')
for i in (-1,1):shard(room,x+i*8,y,3,15,i*5)
shard(room,x,y,9,26)
for j in range(20):
    u=x+[0,-1,-2,-3,-2,-1,0,1,0,-1,-2,-3,-2,0,1,2,1,0,-1,-2][j]
    line(room,u,y-21+j,u+1,y-21+j,'0');put(room,u-1,y-21+j,'g')
for a in [-1,1]:
    root(room,[(112+a*111,75),(112+a*97,94),(112+a*69,110),(112+a*43,131),(112+a*23,139)],6)
    for i in range(12):
        u=R.randrange(42,109)
        shard(room,112+a*u,143-u//2,3,R.randrange(5,15),a*4,i%5!=0)
room={(x,y):c for (x,y),c in room.items() if 0<=x<W and 0<=y<H}
def paint(p,x,y,z,gray=False):
    for (i,j),c in p.items():
        if gray:
            v=round(sum(a*b for a,b in zip(bytes.fromhex(c[1:]),(.2126,.7152,.0722))))
            c='#'+('%02X'%v)*3
        C[c]=c
        used.add(c)
        rect(x+i*z,y+j*z,z,z,c)
def finish(name,w,h):
    save('b-'+name)
    path=D/('b-'+name+'.png')
    s=fn('image_surface_create_from_png',A,S)(str(path).encode())
    assert [fn('image_surface_get_'+k,I,A)(s) for k in ('width','height')]==[w,h]
    buf=ct.string_at(fn('image_surface_get_data',A,A)(s),w*h*4)
    assert len(set(buf[::4]))>5 and path.stat().st_size<1500000
    fn('surface_destroy',None,A)(s)
    print(path.name,w,h,path.stat().st_size)
def canvas(w,h):
    start(w,h);rect(0,0,w,h,'1')
for name,w,h,z in [('phong',224,144,4),('nhiem-gai',132,36,12),('boss',208,88,4),('nhan',80,26,12)]:
    for scale in (1,z):
        canvas(w*scale,h*scale)
        def show(pic,x,y):paint(pic,x*scale,y*scale,scale)
        if name=='phong':show(room,0,0)
        for d in range(4):
            if name=='nhan':show(nhan(d),10+20*d,23)
            if name=='nhiem-gai':
                for n in range(2):
                    for b in (0,1):show(animal(n,d,b),8+33*d+16*b,14+18*n)
            if name=='boss':
                for b in (0,1):
                    show(boss(d,b),19+52*d,41+44*b)
                    show(animal(0,0),44+52*d,41+44*b)
        finish(name+('-1x' if scale==1 else ''),w*scale,h*scale)
canvas(1320,1576)
def txt(x,y,t,size=18,c='Z',mid=False):label(x,y,t,size,c,mid)
txt(32,36,'DẤU CHÂN VẠN GIỚI     /     T-093     •     PHƯƠNG ÁN B',17,'e')
txt(32,85,'Hang Rễ Gai / Mood Rễ Đen Tương Phản Cao',40)
paint(room,32,108,4)
rect(948,108,340,576,'2')
txt(968,148,'01   /   Phòng chiến đấu',23)
for i,(c,t) in enumerate([('l','Đài Lửa Tinh  ·  Hồi và lưu'),('f','Lõi Gai  ·  Phá để mở lối'),('d','Ô Gai  ·  Dưới chân Bọ Đèn')]):
    rect(970,177+i*32,10,10,c);txt(995,188+i*32,t,17,'Z')
for i,t in enumerate(['CỠ THẬT    /    1×','THANG XÁM    /    1×']):
    txt(1006,296+i*192,t,15,'Y')
    paint(room,1006,310+i*192,1,i)
dirs=['Trước trái','Trước phải','Sau trái','Sau phải']
txt(32,732,'02   /   Nhiễm Gai',26,'f')
txt(312,731,'Nấm Ô   •   Bọ Đèn      /      Gốc 4×    →    Nhiễm 8×',17,'Y')
txt(918,732,'04   /   Nhạn',26,'t')
for d,t in enumerate(dirs):
    x=32+d*217
    rect(x,752,209,279,'2')
    txt(x+104,783,t,17,'Y',True)
    for n in range(2):
        paint(animal(n,d),x+42,887+n*120,4)
        paint(animal(n,d,True),x+137,883+n*120,8)
    x=1000+198*(d%2);y=854+133*(d//2)
    paint(nhan(d),x,y,4)
    txt(x,y+28,t,15,'Y',True)
txt(914,1052,'Nữ khảo sát viên  •  Cọc đo, băng tay',18,'t')
txt(32,1090,'03   /   Mẹ Rễ Ngược',26,'f')
for d in range(4):
    x=32+d*316
    rect(x,1110,308,348,'2')
    txt(x+154,1143,('Giáp Gai' if d<2 else 'Vỡ giáp')+'   /   '+dirs[0 if d%2==0 else 3],19,'f' if d<2 else 'k',True)
    model=boss(0 if d%2==0 else 3,d>=2)
    paint({k:v for k,v in model.items() if k[1]>=-34},x+154,1436,8)
    paint(animal(0,0),x+272,1204,4)
for i,c in enumerate('0136bdefjltq'):
    x=32+i*105
    rect(x,1480,100,36,c)
    txt(x,1545,P[c],16,'Y')
finish('preview',1320,1576)
palette={k:['#'+h for h in g.split()] for k,g in groups.items()}
extra=used-set(P.values())
for gray,key in enumerate(['T-103 B và T-105 C','Thang xám']):
    palette[key]=sorted(c for c in extra if (len(set(bytes.fromhex(c[1:])))==1)==gray)
(D/'b-bang-mau.json').write_text(json.dumps(dict(ten='Rễ Đen Tương Phản Cao',nhom=palette,ghi_chu='Nhạn là nữ khảo sát viên lớn tuổi, tóc bạc búi cao, áo choàng lục thông, cọc đo và băng tay. Bốn hướng theo thứ tự trước trái, trước phải, sau trái, sau phải.'),ensure_ascii=False,indent=2)+'\n')
