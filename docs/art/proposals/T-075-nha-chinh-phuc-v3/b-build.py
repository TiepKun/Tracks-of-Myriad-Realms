from pathlib import Path
import ctypes as ct, itertools, json, ast
D=Path(__file__).resolve().parent
a=json.loads((D.parent/'T-102-bang-mau-pixel/palette-a.json').read_text())
p=[c['hex'] for c in a['colors']]
C={k:p[i] for k,i in zip('abcdwkhBnmfetgoyrRsqP',[0,1,2,3,32,28,19,15,7,6,16,5,17,20,21,29,24,25,26,27,30])}
C.update({'#':'#3A2A3F','L':'#000000','u':a['giois']['dia'][2]})
# Only read the literal pet grids, without running the original renderer.
tree=ast.parse((D.parent/'T-103-pet-pixel/b-build.py').read_text())
pet=next(ast.literal_eval(t.value)[0][5].split() for t in tree.body if isinstance(t,ast.Assign) and getattr(t.targets[0],'id','')=='pets')
male=['''
.....#####....
....#mmnnB#...
...#ennnBBh#..
..#gg#gg#hh#..
..#kBgmhgnB#..
..#hh#hh#nB##.
..#ftfffhBhge#
..#f#ff#hhegB#
.#g#tfftkk#nB#
#gky#kkkkek#B#
#guB#ekeenh#m#
.#g#nBqgBBh#n#
.#m#BngBnnB#B#
.#eh#hghBBh###
.#n##gg#emh#..
.#B#nBqh#hh#..
.#B.#BqhBBhh#.
.#h.####hhhh#.
.#h.#n##Bn##..
.#h.#B##Bh#...
.##.##.#nBh#..
.......####...
''','''
......#####...
.....#mmnnB#..
....#ennnnBh#.
....#Bhh#gg#g#
...##nghBmggB#
..#gm#B#hhh#h#
..#ek#nhfffff#
..#ng#Bf#ff#f#
.##BB#kk#tfft#
#gkg#kekkkee#.
#guB#BneekBB#.
.#g#nBBnBgqh#.
.#m#BnnBBngB#.
.#eh#BBhhghh#.
.#n#hhem#ggB#.
.#B#h#hh#qBB#.
.#B#hBBBhqBB#.
.#h#hhhh##hh#.
.#h.##nn##Bn#.
.#h..#Bh##hB#.
.##.#nBh#.###.
....####......
''','''
.....#####....
....#mmnnB#...
...#ennnBBh#..
..#gg#BBBBh#..
..#kBgnnnBh#..
..#hh#BBhhh#..
..#fhBhhhhh#..
..#th#kkkkek#.
...##gkkgkkg#.
..#k#enkgenB##
..#e#BhhBhh#g#
..#n#emnnn#ky#
..#B#mnBBn#uB#
..#B#nngBn##g#
..#h#BBhBB##m#
..###ehhhm##n#
..#BBBhBBh##B#
..#hhh#hh#.#B#
...#Bn##n#.#h#
...#hB##B#.#h#
...###.#Bh##h#
.......####...
''','''
....#####.....
...#mmnnB#....
..#ennnnBB#...
..#BBBBB#gg#..
..#mnnnngmB#..
..#hBBBB#hh#..
..#hhhhhBht#..
.#kkkekk#ht#..
.#gkkgkkg##...
.#enkgenB#k##.
.#BhhBhhh#ekg#
.#emnnnmB#nuB#
.#mnBBnnB##g#.
.#nnggBnB#hm#.
.#BBhhBBB#en#.
.#ehhhhmh##B#.
.#hBBhBBBh#B#.
.#hhh##hhh#h#.
..#nn##Bn##h#.
..#Bh##hB##h#.
.#nBh#.######.
.####.........
''']
female=['''
....#####.....
...#goouu##...
..#ygoooouq#..
.#gg#gg#uuq#..
.#kBgmhgnqq#..
.#hh#hh#ogh#..
.#ftfffhuBh#..
.#f#ff#fhhBh#.
#getfft#Bhh#..
#B#gyggg###...
.#oo#kkoou#...
.#kko#uukkq#..
#uookk#kguuq#.
#h#uuq#emn###.
.#B###ngnB#...
..#h#B#.#h#...
..#gB#..#gn#..
.#nBh#..#BBh#.
.####....###..
''','''
.....#####....
...##goouu#...
..#ygoooouu#..
..#gooo#gg#g#.
..#nuugkBggB#.
..#hgo#hh#hh#.
.#hBuhffhtff#.
.#hBhhf#ff#h#.
..#hhB#tfft#..
...###gggyg#..
..#ooukk#ou#..
.#kkouu#okkq#.
#ouugk#kkouu#.
###emn#quu#h#.
..#ngnB###B#..
..#h###B#h#...
..#gn#.#gB#...
.#nBh#..#BBh#.
.####....###..
''','''
....#####.....
...#goouu##...
..#ygoooouq#..
.#gg#oouuuq#..
.#kBgBBBBBq#..
.#hh#uuuuqq#..
.#fhohhhhBh##.
.##hBhhBhh#yg#
.#hBhhhhh#keB#
..###ggg#em#..
..#ookk#mn#...
.#kkuu#mnkk#..
#uook#mn#ouq#.
#h#u#eg#qu#h#.
.##ngB####B#..
..###h##Bh#...
..#gn#.#gB#...
.#nBh#..#BBh#.
.####....###..
''','''
.....#####....
...##goouu#...
..#ygoooouu#..
..#goooou#gg#.
..#BBBBBBgmB#.
..#oouuuq#hh#.
.#hBhhhhhohf#.
.#hhBhhhBhh##.
..#hhhhhB#yg#.
...###gg#keB#.
..#ookk#em#...
.#kkuu#mnkk#..
#uook#mn#ouq#.
#h#u#eg#qu#h#.
.##ngB####B#..
..###B##hh#...
..#gB#..#gn#..
.#nBh#..#BBh#.
.####....###..
''']
groups=[[s.replace(' ','').split() for s in g] for g in (male,female)]
for g in groups:
    for v in g:
        for r in v:
            assert len(r)==14,r
lib=ct.CDLL('/opt/homebrew/lib/libcairo.2.dylib')
I,F,A,S=ct.c_int,ct.c_double,ct.c_void_p,ct.c_char_p
def fn(name,out,*args):
    f=getattr(lib,'cairo_'+name)
    f.restype=out
    f.argtypes=args
    return f
rgb=fn('set_source_rgb',None,A,F,F,F)
box=fn('rectangle',None,A,F,F,F,F)
fill=fn('fill',None,A)
def ink(key,gray=False):
    vals=bytes.fromhex(C[key][1:])
    if gray: vals=[round(sum(i*j for i,j in zip(vals,(.2126,.7152,.0722))))]*3
    rgb(ctx,*(v/255 for v in vals))
def rect(x,y,w,h,key,gray=False):
    ink(key,gray)
    box(ctx,x,y,w,h)
    fill(ctx)
def start(w,h):
    global surface,ctx
    surface=fn('image_surface_create',A,I,I,I)(1,w,h)
    ctx=fn('create',A,A)(surface)
    fn('select_font_face',None,A,S,I,I)(ctx,b'Arial',0,1)
    rect(0,0,w,h,'w')
def save(name):
    assert not fn('surface_write_to_png',I,A,S)(surface,str(D/('b-'+name+'.png')).encode())
    fn('destroy',None,A)(ctx)
    fn('surface_destroy',None,A)(surface)
def label(x,y,msg,size,key='#',center=False):
    ink(key)
    fn('set_font_size',None,A,F)(ctx,size)
    extent=(F*6)()
    fn('text_extents',None,A,S,A)(ctx,msg.encode(),extent)
    if center:x-=round(extent[4]/2)
    fn('move_to',None,A,F,F)(ctx,x,y)
    fn('show_text',None,A,S)(ctx,msg.encode())
def runs(x,y,row,z,gray=False):
    for c,group in itertools.groupby(row):
        width=len(list(group))*z
        if c!='.':rect(x,y,width,z,c,gray)
        x+=width
def sprite(x,base,rows,z,gray=False):
    for i,row in enumerate(rows):
        runs(x-len(row)*z//2,base+(i-len(rows))*z,row,z,gray)
def shadow(x,y,v):
    for j,row in enumerate(v):
        for i,c in enumerate(row):
            if c!='.':
                a,b=round((i-7)*48/len(v)),round(j*48/len(v))
                rect(x+a,y+b,round((i-6)*48/len(v))-a,round((j+1)*48/len(v))-b,'L')
def grass(x,y,w,h,gray=False):
    for j in range(h//4):
        line=''
        for i in range(w//4):
            u=(i+2*j)//24
            v=(i-2*j)//24
            col='abcbbb'[(3*u+5*v)%6]
            if (i+13*(j//8))%29 in ([0,3] if j%8==3 else [1,2] if j%8==4 else []):col='d' if col=='c' else 'a'
            line+=col
        runs(x,y+j*4,line,4,gray)
dirs=['Trước trái','Trước phải','Sau trái','Sau phải']
notes=[
['Mũ len che tai, kính trên trán.','Áo dài nâu, cổ lông kem.','Ba lô khung gỗ buộc chăn.','Tay phải cầm gậy la bàn đồng.'],
['Mũ phi công cam, tóc bob ngắn.','Poncho sọc, ủng cao viền vàng.','Túi dò dấu ở hông trái.','Ống bản đồ vắt qua vai phải.']]
title='B · Khách Trèo Núi'
(D/'b-ghi-chu.txt').write_text('\n'.join(['NAM · '+' '.join(notes[0][:2]),notes[0][2],notes[0][3],'NỮ · '+' '.join(notes[1][:2]),notes[1][2],notes[1][3],'Cỡ thật 4 px mỗi texel. Nam cao 88 px, nữ cao 76 px, Nấm Ô cao 36 px.'])+'\n')
for n,g in enumerate(groups):
    start(1600,1000)
    rect(40,28,12,96,'nu'[n])
    label(72,50,'DẤU CHÂN VẠN GIỚI    /    T-075    •    NHÀ CHINH PHỤC    /    03',19,'d')
    label(70,112,title+'   /   '+['NAM','NỮ'][n],48)
    for i in range(2):label(880,65+i*36,' '.join(notes[n][2*i:2*i+2]),22)
    for i,v in enumerate(g):
        x=224+i*384
        rect(x-184,148,368,48,'#')
        label(x,180,dirs[i],24,'w',True)
        rect(x-184,196,368,320,'k')
        sprite(x,488,v,12)
        rect(x-160,488,320,4,'g')
        for j in range(2):
            cx=x-96+j*192
            label(cx,550,['Màu  /  1×','Thang xám  /  1×'][j],19,'d',True)
            grass(cx-88,568,176,128,j)
            sprite(cx,676,v,4,j)
        shadow(x-66,712,v)
        label(x-26,744,'Dáng 48 px',19)
    rect(40,780,1520,2,'o')
    label(40,818,'BẢNG MÀU',22)
    label(1030,818,'Phóng lớn 12 px mỗi texel   /   Cỡ thật 4 px mỗi texel',20,'d')
    keys=sorted(set(''.join(''.join(v) for v in g))-{'.'},key=lambda k:sum(bytes.fromhex(C[k][1:])))
    for i,c in enumerate(keys):
        x=40+i%8*190
        y=840+i//8*74
        rect(x,y,176,32,'#')
        rect(x+1,y+1,174,30,c)
        label(x,y+56,C[c],18)
    save(['nam','nu'][n])
start(1240,820)
label(32,46,'DẤU CHÂN VẠN GIỚI    /    T-075    •    NHÀ CHINH PHỤC',22,'d')
label(30,110,title,54)
for n,g in enumerate(groups):
    x=24+n*608
    rect(x,140,584,56,'#')
    label(x+292,179,['NAM','NỮ'][n],32,'w',True)
    rect(x,196,584,304,'k')
    grass(x,500,584,128)
    for i,v in enumerate(g):
        cx=x+76+144*i
        sprite(cx,442,v,10)
        label(cx,480,dirs[i],22,'#',True)
        sprite(cx-24,608,v,4)
        sprite(cx+32,608,pet,4)
    for j,t in enumerate(notes[n]):label(x+20,673+j*39,t,29)
label(864,103,'Cỡ thật 1× trên cỏ cùng Nấm Ô',23,'d')
save('preview')
