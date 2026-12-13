from pathlib import Path
import ctypes as ct, json
D=Path(__file__).resolve().parent
a=json.loads((D.parent/'T-102-bang-mau-pixel/palette-a.json').read_text())
colors=[c['hex'] for c in a['colors']]+sum(a['giois'].values(),[])+['#3A2A3F']
C=dict(zip("abcdpvuizjywk",[colors[i] for i in (0,1,2,3,31,35,23,33,34,36,29,32,28)]))
C.update({"#":"#3A2A3F","W":"#FFF8E8","P":colors[30]})
import ast
source=ast.parse((D.parent/"T-075-nha-chinh-phuc-v3/c-build.py").read_text())
raw={n.targets[0].id:n.value.value for n in source.body if isinstance(n,ast.Assign) and isinstance(n.targets[0],ast.Name) and n.targets[0].id in ("male","female")}
male,female=raw["male"],raw["female"]
lib=ct.CDLL('/opt/homebrew/lib/libcairo.2.dylib')
I,F,A,S=ct.c_int,ct.c_double,ct.c_void_p,ct.c_char_p
def fn(name,out,*args):
    f=getattr(lib,'cairo_'+name)
    f.restype=out
    f.argtypes=args
    return f
C.update(dict(zip('KYMLERUSFTBHNVGI',"""
#FFF1CF #FFC342 #C18A2D #815029
#FF792E #D74720 #983421 #612732
#FFD19A #DA8854 #884932 #482B2A
#D6C8AC #95816D #62534B #312128
""".split())))
C['0']='#000000'
C['w']='#FFF9ED'
# Grids include a reserved margin for the one-texel contour.
def outline(grid):
    rows=grid.split()
    if rows[0].strip('.'):
        rows.insert(0,'.'*14)
        del rows[18]
    rows.append('.'*14)
    assert len(rows)==22 and all(len(r)==14 and r[0]==r[-1]=='.' for r in rows)
    def ink(x,y):
        return 0<=x<14 and 0<=y<22 and rows[y][x]!='.'
    return [''.join(c if c!='.' else '#' if any(ink(x+i,y+j) for i,j in
            ((1,0),(-1,0),(0,1),(0,-1))) else '.' for x,c in enumerate(r)) for y,r in enumerate(rows)]
sets=[[outline(v) for v in t.split('/')] for t in (male,female)]
rgb=fn('set_source_rgb',None,A,F,F,F)
box=fn('rectangle',None,A,F,F,F,F)
fill=fn('fill',None,A)
def color(k,g=False):
    values=[b/255 for b in bytes.fromhex(C[k][1:])]
    if g: values=[sum(x*y for x,y in zip(values,(.2126,.7152,.0722)))]*3
    rgb(cr,*values)
def rect(x,y,w,h,k,g=False):
    color(k,g)
    box(cr,x,y,w,h)
    fill(cr)
def runs(x,y,row,z,g):
    for k in row:
        if k!='.':rect(x,y,z,z,k,g)
        x+=z
def draw(x,b,rows,z,g=False):
    for i,r in enumerate(rows):runs(x-len(r)*z//2,b+(i-len(rows))*z,r,z,g)
def label(x,y,t,n,k='#',center=False):
    color(k)
    fn('set_font_size',None,A,F)(cr,n)
    ext=(F*6)()
    fn('text_extents',None,A,S,A)(cr,t.encode(),ext)
    if center:x-=round(ext[2]/2+ext[0])
    assert x>=0 and x+ext[2]<=width,t
    fn('move_to',None,A,F,F)(cr,x,y)
    fn('show_text',None,A,S)(cr,t.encode())
def start(w,h):
    global cr,s,width
    width=w
    s=fn('image_surface_create',A,I,I,I)(0,w,h)
    cr=fn('create',A,A)(s)
    fn('select_font_face',None,A,S,I,I)(cr,b'Arial',0,1)
def save(name):
    assert fn('surface_write_to_png',I,A,S)(s,str(D/(name+'.png')).encode())==0
    fn('destroy',None,A)(cr)
    fn('surface_destroy',None,A)(s)
# Rows start at y=1. A dot cuts fabric away, a space preserves the base.
hats={
'ar':["      ab","     abbc","    YYYbcdd","   YYMMMMML","  aabbbccddd"," cccdddLLLLL"],
'ah':["   p     p","   uvYYYvu","   vYMMMLv","   iMMLLLi","  upHHHHLLpu","  vviiyuiivv"],
'br':["       a","    aabc","   aabbbcd","  abbccbbcd"," abcdaabccdd"," cdabccddcdd"],
'bh':["    u   p","    vp upv","   uivpvii","   puiiivu","  uuvvyyvvi","  viiiivvii"],
'cr':["      y","     ayb","    aaybc","   aabybcc"," aabbcybccdd"," yyyMMMMMLLL"],
'ch':["       ppv","     puuv","    puuvvi","   puuvvvii","  puvviivvii","  uviHHHHivi"]}
coats={
'ar':["   ab  abc","  abc  bccd"," abcd  cccdd"," cd    d  dd","          cd","           d"],
'ah':["  p      p","  up   puvu"," puv   uvvip"," vv    ii iv","          vu","          i"],
'br':["   ab  abc","  aabcabbcd"," abcdaabccdd"," cdabccdbccd","  bcdabccdd","  cdabcdbcd","  dabccddcd","   cd dd  d"],
'bh':["   pu  uvv","  puvvpuvvi"," uviupviiuvi"," vi ivvui iv","  uviiyivvi","  viiuyuiii","  iuvvivvii","  viiviivi","  i  i  i"],
'cr':["  aab  abbc"," abbcdybcccd"," bccbbabbccd"," ddcbbbbbccd","   dccbccd","    dcbdcd","     dcd","      d"],
'ch':[" p pu  uv p"," upuvyyvupu"," vuuiyyiuuv"," ii ivvi ii","   ivuuvvi","  uviuivvvi","  viiuiivvi"," uviiuiivvii"," viiiv  ivvi"," i        ii"]}
backs={
'ar':["   aabbccd","  abbccbcdd"," abbcbbccddd"," cdccdcdd dd","    d d   cd","           d"],
'ah':["  p      p","  upuuuvpvu"," puvviuvvvip"," vv iyyii iv","     iv   vu","          i"],
'br':["   aabbccd","  abbacbbcd"," abcdabccbdd"," cdaabcdccdd","  bccabdccd","  cdabcdbcd","  dabccddcd","   cd dd  d"],
'bh':["   puuuvvi","  puvvpuvvi"," uviupviiuvi"," viuvvvvuiiv","  uviyiyvvi","  viiuyuiii","  iuvvivvii","  viiviivi","  i  i  i"],
'cr':["  aabbbcccd"," abbcbbcbccd"," bccbyyybccd"," ddcbbybbccd","   dccbccd","    dcbdcd","     dcd","      d"],
'ch':[" p puuuvv p"," upuvvvvupu"," vuuivviuuv"," ii iyyi ii","   iyuuyvi","  uviuyiivi","  viiuyuivi"," uviiuiivvii"," viiiv  ivvi"," i        ii"]}
def costume(style,g,d):
    rows=(male,female)[g].split('/')[d].split()
    if not g:
        rows.insert(0,'.'*14)
        del rows[18]
    grid=[list(r) for r in rows]+[list('.'*14)]
    def patch(y,x,line):
        for i,k in enumerate(line,x):
            if k!=' ':grid[y][13-i if d%2 else i]=k
    for y,line in enumerate(hats[style],1):
        grid[y]=list('.'*14)
        patch(y,0,line)
    if g:
        patch(5,10,'ER')
        patch(6,9,'RUR')
    if style=='ch':
        for y in (7,8,9):
            patch(y,2,'u')
            patch(y,10,'vi')
        if d>=2:
            patch(7,3,'uvvvvii')
            patch(8,3,'vuvvii')
            patch(9,4,'viivi')
    for y,line in enumerate((backs if d>=2 else coats)[style],10):
        if style[0]!='a':
            for x in range(1,13):
                if y<16 or x in (1,2,11,12):grid[y][x]='.'
        patch(y,0,line)
    if style[0]!='a':
        patch(13,1,'FT' if g else 'NV')
        patch(13,10,'TB' if g else 'VG')
        if d<2:
            patch(10,4,'KK' if g else 'ER')
            patch(11,4,'YR' if g else 'RY')
            patch(12,5,'Y')
        if style=='cr':
            patch(14,2,'HL')
            patch(14,9,'MH')
            patch(15,3,'H')
            patch(15,9,'H')
    if g:
        patch(9,9,'HB')
        patch(10,9,'BH')
        patch(11,9,'RY')
        patch(12,9,'H')
    # Keep highlights on world left even when the silhouette flips.
    if d%2:
        for y in range(1,18):
            if y in (7,8,9):continue
            for x in range(1,7):
                for ramp in ('abcd','puvi','KYML'):
                    l,r=grid[y][x],grid[y][13-x]
                    if l in ramp and r in ramp and ramp.index(l)>ramp.index(r):
                        grid[y][x],grid[y][13-x]=r,l
    return contour(grid)

def contour(grid):
    h,w=len(grid),len(grid[0])
    return [''.join(k if k!='.' else '#' if any(0<=a<w and 0<=b<h and grid[b][a]!='.'
            for a,b in ((x-1,y),(x+1,y),(x,y-1),(x,y+1))) else '.'
            for x,k in enumerate(row)) for y,row in enumerate(grid)]

hero=costume("ch",0,1); HC=C.copy()
C={k:colors[i] for k,i in zip('abcdhtuvrRsqkywpPlgoMmN#', [0,1,2,3,19,17,23,35,24,25,26,27,28,29,32,31,30,20,4,21,40,41,44,-1])}
pets=[
('nam-o','Nấm Ô','Tán vươn','Đốm kem, gai nhím và giọt mưa','Tán rộng vẫn rõ trong ô xám.','''....####....
..##rrRR##..
.#rrkkRRkR#.
#rRRRRRRRRs#
#ssqssqsssq#
.#P#kk#R#P#.
..#k#kkRs##.
.#qkkktssq#.
..########..''','''....####....
..##rkkR##..
.#rkrRRRRR#.
#rRRRRRkkRs#
#ssqssqsssq#
.#P#kt#R#P#.
..#kRRsRR##.
..#RsrRssq#.
..########..'''),
('bo-den','Bọ Đèn','Giọt đèn cong','Râu cong, cánh tách đôi và ba đôi chân','Đèn nổi rõ, vạch cánh mảnh.','''........ggg.
.......g###g
.#..#.g#kyy#
..##...#yyl#
.#######g##g
#kkkk#wM#m#.
#k#k#kMdmM#.
#kkkg#dMmm#.
.####mmm##..
..#.####.#..
.#..#..#....''','''............
.#..#.......
..##...gggg.
.#.######.#.
#k#wMM#kyyy#
#k#MMd#yylg#
.#NMdmM####.
.#mdMMmm#m#.
..#mmmmmm#..
.#.######.#.
..#..#..#...'''),
('cu-la-ban','Cú La Bàn','Mũi V lanh lợi','Tai lông, cánh xẻ ngón và kim nổi','Mặt sáng và cánh nhọn tách nền.','''.#......#...
#p######p#..
#wpppppppu#.
#kkpkkkpuu#.
#k#kk#kpuu#.
.#kkokkuv#..
.#v###vpp#..
#p#kyk#upu#.
#u#yog#vup#.
##v#o#uv#uv#
..#uvuuv###.
..##g##g#...''','''..#......#..
.#p######p#.
.#pppppppu#.
#pppppppuu#.
#upppppuuv#.
.#uupuuvv#..
.#pvvvppp#..
#pupupuupu#.
#uuvupuvuu#.
##v#uvuv#uv#
..#uvvuv###.
..##g##g#...''')]
def view(p,i):
    rows=p[5+i//2].split()
    if i%2:
        rows=[r[::-1] for r in rows]
        for j,r in enumerate(rows):
            r=r.replace('w','M' if p==pets[1] else 'p')
            if p==pets[0] and 1<=j<=3:
                r=''.join(('r' if x<5 else 'R' if x<9 else 's') if c in 'rRs' else c for x,c in enumerate(r))
            if p==pets[2] and j in (2,3,4):
                r=r.replace('u','p',1)
                pos=r.rfind('p')
                if pos>7:r=r[:pos]+'u'+r[pos+1:]
            if j==(2 if p==pets[2] else 5 if i==1 else 4):
                r=r.replace('p' if p==pets[2] else 'M','w',1)
            rows[j]=r
    return rows
import random, math, itertools
random.seed(93)
original=C.copy()
groups={}
def palette(name,keys,values):
    groups[name]=dict(zip(keys,['#'+v for v in values.split()],strict=True))
    C.update(groups[name])
palette('Đá và rễ','0123456789','201329 311A43 47205B 5B2A86 733E96 8553AA 9562B9 A773C5 712353 A53673')
palette('Tinh thể','ABCDEFX','8A3FB5 C74BD9 FF6AD5 FFA7EB FFFEFA E81A98 DBC4FF')
palette('Lửa','GHIJK','A12441 F0442B FF8626 FFC342 FFF28B')
palette('Nhạn','LNOQRSTUV','164442 247063 68B69A FFF1CF CBB894 E4A072 814439 FFD19A 96DCC0')
for k,v in original.items():C[chr(126)+k]=v
for k,v in HC.items():C['@'+k]=v
def grid(rows,table={}):
    return {(x-len(r)//2,y-len(rows)):table.get(k,k) for y,r in enumerate(rows) for x,k in enumerate(r) if k!='.'}
def stamp(t,p,x,y):
    t.update({(x+i,y+j):k for (i,j),k in p.items()})
def edge(p,k,top=False):
    return {q:k for x,y in p for q in [(x-1,y),(x,y-1)]+([] if top else [(x+1,y),(x,y+1)]) if q not in p}|p
def pet(n,d,bad=False):
    rows=view(pets[n],d)
    if not bad:return grid(rows,{k:chr(126)+k for k in original})
    p=grid(rows,dict(zip('rRsqkPtgy lMmdwN'.replace(' ',''),'BA38XCDCF9BA3EX')))
    def dot(x,y,k):
        p[5-x if d%2 else x-6,y-len(rows)]=k
    if d<2:
        for x in ([4] if not n else [2,4]):dot(x,6,'F')
    for x,y in ([(2,1),(7,0),(9,2)] if not n else [(6,4),(9,5),(10,1)] if d<2 else [(3,3),(6,3),(9,2)]):
        dot(x,y-2,'E');dot(x,y-1,'C');dot(x-1,y,'F');dot(x,y,'B')
    return p
def line(t,k,*pts,w=1):
    for (a,b),(u,v) in zip(pts,pts[1:]):
        n=max(abs(u-a),abs(v-b),1)
        for i in range(n+1):
            x,y=round(a+(u-a)*i/n),round(b+(v-b)*i/n)
            for j in range(w):
                for l in range(w):t[x+j-w//2,y+l-w//2]=k
def gem(t,x,y,r,h,lean=0,ramp='EDCBA'):
    for j in range(h):
        f=j/h
        c=x+round(lean*(1-f))
        b=round(r*min(f*1.7,(1-f)*3))
        for i in range(-b,b+1):
            t[c+i,y-h+j]=ramp[0 if i==-b and f<.55 else 1 if i<0 and f<.58 else 2 if i<=0 else 3 if f<.65 else 4]
def shadow(t,x,y,r):
    for j in range(-2,3):
        for i in range(-r+abs(j)*2,r-abs(j)*2+1):t[x+i+2,y+j]='1'
def actor(t,p,x,y,col='X'):
    shadow(t,x,y,7);stamp(t,edge(p,col,True),x,y)
def nhan(d):
    rows=""".......QQR....
......QQQRR...
....QQQQQRR...
...QQQQRRRRR..
..QQRRRRRLLR..
..RRUUUURRLR..
..U#UU#USRLL..
..UUSUUUSR....
...UUUUSL.....
..QJJQQQRRN...
.JROONNRROOL..
.RLONJNNLQQL..
.SLNKINNLQRL..
.TLNNNTTTUSL..
.JLTTTLLNNLL..
.TONNLNLONLL..
.TNNOLNLNNLL..
.TLLLQLLLLQL..
.T.TTL..TTL...
.T.LLL..LTTL..
..LLLL..LLLL..""".split()
    if d>=2:rows[4:17]="""..QQRRRRRRLL.. ..RRRRRLLLLL.. ..RRRLLLLLLL.. ..RRLLLLLLL... ...LLLLLLL.... ..QJJQQQQRN... .JROORRRROOL.. .RLNTJJJTQQL.. .SLTJRRTJQRL.. .TLTJTTTJUSL.. .JLNTJJJTNLL.. .TONNNTNNNLL.. .TNNOLTLNNLL..""".split()
    return grid([r[::-1] if d%2 else r for r in outline(' '.join(rows))])
def mother(d,broken):
    t={}
    for s in (-1,1):
        for k,w in [('1',5),('8',3),('9',1)]:
            line(t,k,(s*4,-32),(-s*2,-26),(s*4,-21),(s*12,-18),(s*15,-22),w=w)
        for a in (0,5):
            line(t,'1',(s*4,-17),(s*(14-a),-11),(s*(15-a),-5-a//2),(s*(12-a),-2-a//2),w=3)
            line(t,'9',(s*4,-18),(s*(14-a),-12),(s*(15-a),-6-a//2),(s*(12-a),-2-a//2))
        for i in range(3):
            x=s*(12-i*3)
            gem(t,x,-12-i,3,10+i,s*(3-i),'DCB98')
    for x in [-5,0,5]:gem(t,x,-3,4,17,-x,'99821')
    for s in [-1,1]:
        line(t,'8',(s*5,-12),(s*3,-5),(s*6,-1),w=3)
        line(t,'C',(s*6,-12),(s*4,-6),(s*6,-2))
    u=-2 if d<2 else 2
    if broken:
        gem(t,u,-5,5,14,0,'JIHGG');gem(t,u,-7,3,10,0,'EKJIH')
        for s in [-1,1]:
            gem(t,s*9,-12,3,6,s*2)
            line(t,'1',(s*10,-16),(s*8,-15),(s*9,-13))
            for x,y in [(12,-7),(9,-2),(15,0)]:gem(t,s*x,y,1,4,s*2)
    else:
        for i in range(3):
            for s in [-1,1]:
                gem(t,s*(10-i*3),-11+i*3,4,12-i,s*(5-i))
        for s in [-1,1]:
            for i in range(2):
                a=s*(11-3*i)
                b=-14+4*i
                line(t,'2',(a-s*4,b-3),(a,b+2),(a+s*4,b-2))
                line(t,'D',(a-s*3,b-3),(a,b),(a+s*3,b-3))
        gem(t,u,-7,4,12,0,'ECF98')
        gem(t,u,-10,1,6,0,'EEDCF')
    if d>=2:
        for s in (-1,1):line(t,'8',(s*6,-24),(s*2,-20),(s*6,-15),(s*4,-9),w=2)
    else:
        for s in [-1,1]:
            line(t,'1',(u+s*5,-21),(u+s,-19),w=2)
            line(t,'K',(u+s*4,-21),(u+s*2,-20))
    return edge({(-x if d%2 else x,y):k for (x,y),k in t.items()},'#')
def diamond(t,x,y,r,k):
    line(t,k,(x-r,y),(x,y-r//2),(x+r,y),(x,y+r//2),(x-r,y))
def room():
    t={}
    for x in range(224):
        a=abs(x-112)
        for y in range(140):
            u,v=x+2*y-12,x-2*y-12
            k='4556554'[(u//24+3*(v//24))%7]
            if u%24==0 or v%24==0:k='3'
            elif u%24==1 or v%24==23:k='7'
            elif random.random()<.016:k='67'[x%2]
            if y<18+a//2:k='121323'[(x//6+y//12)%6]
            if y>157-a//2:k='1021'[x//4%4]
            if k in '456' and (x-45)**2+4*(y-62)**2<380:k='9' if (x-45)**2+4*(y-62)**2<150 else '8'
            if k in '456' and (x-146)**2+4*(y-39)**2<420:k='A'
            t[x,y]=k
    for x in range(0,230,12):
        h=18+abs(x-112)//2+random.randint(-4,3)
        s=1 if x<112 else -1
        pts=[(x-s*9,-4),(x+s*3,h//3),(x-s*3,h*2//3),(x,h-4),(x+s*12,h)]
        for w,k,b in [(11,'0',0),(8,'8',0),(4,'9',-2),(1,'B',-3)]:
            line(t,k,*[(i+b,j) for i,j in pts],w=w)
        gem(t,x+4,h-8,2,10,s*5,'DCB93')
        line(t,'8',(x,h//2),(x+6,h-6),(x+16,h+1),(x+22,h-1),w=2)
    for x,h in [(12,32),(34,22),(77,24),(98,14),(182,23),(210,36),(9,18),(40,12),(186,14),(219,21)]:
        y=(158-abs(x-112)//2) if (x,h) in [(9,18),(40,12),(186,14),(219,21)] else 23+abs(x-112)//2
        shadow(t,x,y,12)
        for i in (-1,0,1):gem(t,x+i*6,y,h//6+1,h if not i else h*2//3,i*6,'DCBA3')
        for i in range(8):t[x+random.randint(-10,10),y-random.randint(2,h+4)]='D'
    # Gate and fractured keystone
    for w,k in [(9,'2'),(6,'4'),(2,'7')]:
        line(t,k,(133,33),(133,12),(145,5),(160,12),(160,43),w=w)
    for x in range(135,159):
        for y in range(10+abs(x-146)//2,35+(x-146)//2):t[x,y]='0'
    shadow(t,146,39,16)
    for s in [-1,1]:gem(t,146+s*8,39,4,17,s*5,'DCF98')
    gem(t,146,40,9,29,0,'EDCF9')
    for k,b in [('1',0),('E',1)]:
        line(t,k,(148+b,16),(143+b,23),(149+b,25),(143+b,32),(144+b,36))
        line(t,k,(147+b,26),(153+b,24))
    for x,y in [(45,66),(63,61)]:shadow(t,x,y,10)
    for j in range(7):
        line(t,'1' if j<2 else '4' if j<5 else '7',(36+j//2,65-j),(54-j//2,65-j))
    line(t,'J',(39,59),(51,59))
    for i in [-1,1]:gem(t,45+i*3,59,3,10,i*3,'KIHHG')
    gem(t,45,59,4,16,2,'KJIHG');gem(t,45,59,2,9,-1,'EEKKJ')
    for x,y in [(40,45),(51,48),(42,40),(49,42)]:t[x,y]='J'
    actor(t,grid(hero,{k:'@'+k for k in HC}),64,61)
    for bad in [True,False]:
        for i in range(3):
            x=60+24*i+48*bad;y=78+12*i-24*bad
            danger=not bad and i==1
            diamond(t,x,y,12,'F' if danger else 'D' if bad else 'p')
            if danger:
                diamond(t,x,y,14,'D')
                for s in [-1,1]:
                    gem(t,x+10*s,y+2,2,9,s*2,'EDCF9')
                    gem(t,x+6*s,y+5,1,4,s,'ECFF9')
            actor(t,pet(i%2 if bad else i,int(not bad),bad),x,y,'D' if bad else 'k')
    return t
def sheet(kind):
    t={}
    for i in range(4):
        if kind=='nhan':stamp(t,nhan(i),12+i*24,25)
        else:
            for j in range(2):
                if kind=='boss':
                    stamp(t,mother(i,j),21+i*56,34+j*40)
                    stamp(t,pet(0,0),48+i*56,35+j*40)
                else:
                    stamp(t,pet(j,i),9+i*36,16+j*19)
                    stamp(t,pet(j,i,True),26+i*36,16+j*19)
    return t
def render(t,x,y,w,h,z,gray=False):
    for j in range(h):
        i=0
        for k,gp in itertools.groupby(t.get((i,j)) for i in range(w)):
            n=len(list(gp))
            if k:rect(x+i*z,y+j*z,n*z,z,k,gray)
            i+=n
roommap=room()
for name,t,w,h,z in [('phong',roommap,224,140,4),('boss',sheet('boss'),224,80,4),('nhan',sheet('nhan'),96,28,12),('nhiem-gai',sheet('nhiem-gai'),144,38,8)]:
    for scale in (1,z):
        start(w*scale,h*scale)
        render(t,0,0,w,h,scale)
        save('c-'+name+('-1x' if scale==1 else ''))
start(1320,1560)
rect(0,0,1320,1560,'0')
def title(x,y,t,n=22,k='w',center=False):
    label(x,y,t,n,k,center)
title(32,36,'DẤU CHÂN VẠN GIỚI     /     T-093     •     HANG RỄ GAI',18,'D')
title(30,91,'Hang Rễ Gai  /  Mood Hang Tinh Thể Rực',43)
title(1198,85,'C  /  03',25,'C')
render(roommap,32,116,224,140,4)
rect(948,116,340,560,'1')
title(973,158,'01   Phòng chiến đấu',25)
for i,(k,name,desc) in enumerate([('J','Đài Lửa Tinh','Hồi sức và lưu tiến trình'),('C','Ô Gai','Gai mọc quanh Bọ Đèn'),('D','Lõi Gai','Phá lõi nứt để mở cửa')]):
    y=202+i*62
    rect(975,y-15,12,12,k);title(1000,y,name,20,k);title(1000,y+24,desc,17,'X')
title(1118,400,'THANG XÁM   /   1×',16,'X',True)
render(roommap,1006,418,224,140,1,True)
title(1118,598,'224 × 140 texel',21,'w',True)
title(1118,635,'Góc nhìn ¾    •    Ô thoi 2:1',17,'D',True)
dirs=['Trước trái','Trước phải','Sau trái','Sau phải']
title(32,723,'02   Nhiễm Gai',26,'D')
title(302,722,'Nấm Ô và Bọ Đèn    /    Bản gốc bên trái',18,'X')
title(834,723,'04   Nhạn',26,'D')
rect(32,744,776,248,'4');rect(832,744,456,248,'1')
def put(p,x,y,z):
    for (i,j),k in p.items():rect(x+i*z,y+j*z,z,z,k)
for i,d in enumerate(dirs):
    x=129+194*i
    title(x,774,d,17,'X',True)
    for j in range(2):
        put(pet(j,i),x-47,873+j*103,4)
        put(pet(j,i,True),x+28,873+j*103,8)
    x=889+114*i
    title(x,774,d,16,'X',True)
    put(nhan(i),x,961,8)
title(32,1037,'03   Mẹ Rễ Ngược',26,'D')
title(832,1024,'Nữ khảo sát viên tóc bạc, tay quấn băng.',18)
title(832,1050,'Nhạn giữ lối sơ tán bằng cọc đo và đèn.',18,'X')
rect(32,1070,1256,368,'1')
for i,d in enumerate(dirs):
    x=360+260*i
    title(x,1101,d,18,'X',True)
    for j in range(2):
        put(mother(i,j),x-22,1244+j*163,4)
        put(pet(0,0),x+82,1244+j*163,4)
for i,(k,name,desc) in enumerate([('D','Còn Giáp Gai','Vảy tinh thể'),('J','Vỡ Giáp Gai','Lộ lõi nóng')]):
    title(58,1176+163*i,name,22,k);title(58,1204+163*i,desc,17,'X')
for i,k in enumerate(['#','3','A','B','C','D','F','I','J','N']):
    x=32+126*i
    rect(x,1462,119,38,k);title(x,1530,C[k],18)
save('c-preview')
groups['Giới sáng']={k:v for k,v in original.items() if k in '#rRsqktPgyldwMNmopu v'}
groups['Trùm Rễ Đêm']={k:HC[k] for k in sorted(set(''.join(hero))-set('.'))}
(D/'c-bang-mau.json').write_text(json.dumps(dict(ten='Hang Tinh Thể Rực',nhan='Nữ khảo sát viên lớn tuổi, tóc bạc búi cao, áo lục thông, băng tay, cọc đo và đèn ngực.',huong=dirs,mau=groups),ensure_ascii=False,indent=2)+'\n')
for path in sorted(D.glob('c-*.png')):
    im=fn('image_surface_create_from_png',A,S)(str(path).encode())
    w,h=[fn('image_surface_get_'+key,I,A)(im) for key in ('width','height')]
    buf=ct.string_at(fn('image_surface_get_data',A,A)(im),w*h*4)
    assert w*h and len(set(buf[::4]))>3 and path.stat().st_size<1500000
    print(path.name,w,h,path.stat().st_size)
    fn('surface_destroy',None,A)(im)
