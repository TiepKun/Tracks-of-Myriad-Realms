from pathlib import Path
import ctypes as ct, json
D=Path(__file__).resolve().parent
# H B L U: leather, V R X Y: warm cloth and brass
male=['''
....#..##.....
...#H##HH#....
..#BLBHHHH#...
.#HBHHHBHH#...
..#TFHTTHH#...
..#F#F#THF##..
..#FTFTTB#LB#.
.##BTBB#RVHB#.
#UL#XRRRV#BB#.
#LB#VRVV#ULB#.
#BHLY#LB#LBH#.
.#HBLKHB#BH#..
#LB#BK#Y#LU#..
#HH#HY#YKHY#..
.###HH#LYB##..
..#BBH##HHB#..
..#HH#.#BBH#..
.#ULL#.#HHH#..
.#BBH#.#ULL#..
#LBHH#.#BBH#..
#####.#LBHH#..
......######..
''','''
.....##..#....
....#HH##H#...
...#BLBBHHH#..
...#BHHHHBH##.
...#HHHFTHT#..
..##HFH#F#F#..
.#UL#BTTTFF#..
.#LBH#RTBTB##.
.#BB#XRRRX#LB#
.#H#UL#VRV#BH#
.#B#LB#BL#LBH#
..##BH#HFKBH#.
..#UL#Y#BK#LB#
..#BH#H#HY#HH#
..###LB#HH#Y#.
..#LBHH##BB#..
..#BHH#.#HH#..
..#ULB#.#LLB#.
..#BHH#.#HBB#.
..#HHB#.#HHBL#
..#HBBL#.#####
..######......
''','''
....##.#......
...#HB#H##....
..#BLBBHHH#...
..#BHHHBHH#...
..#HHHBHHH#...
..#FHHHHH#....
..#TBHHH#R##..
.##XRRRRRVLB#.
#UL#UUULLL#BH#
#LB#LLBBBB#LH#
#BH#BBYYHH#BH#
.#H#HHYKBB#H#.
.#Y#LBHHBB#L#.
#YKY#LBBBH#H#.
.#YB#HHHHH##..
..#BH#####B#..
..#HHH#.#BH#..
..#ULB#.#LL#..
..#BBH#.#HBH#.
.#LBHH#.#HHH#.
.######.####..
..............
''','''
......#.##....
....##H#HB#...
...#BLBBHHH#..
...#BHHHBHH#..
...#HHBHHHH#..
....#HHHHHF#..
..##XRHHHBT#..
.#ULBRRRRVV##.
#UL#UULLLL#LB#
#LB#LLBBBB#BH#
#BH#BBYYHH#LH#
.#H#HHYKBB#H#.
.#L#LBHHBB#L#.
.#H#LLBBBH#H#.
.###BHHHHH##..
..#YB#####H#..
..#HB#.#BBH#..
..#LL#.#ULB#..
.#LBH#.#BBH#..
.#HHH#.#HHBL#.
..###..######.
..............
''']
female=['''
.......###....
....###YRX##..
...#LLB#Y#BB#.
..#LBVBBH##BH#
..#KYYXXX#.#V#
..#BFTBTH#.#B#
..#F#K#FT#.#H#
..#FKKFT#.#H#.
...#TT#X##.#..
..#UYXYY#F#...
..#FY#YK#T#...
..#T#Y#Y#H#...
.#H#HBLYB#F#..
.#F#BB#UL###..
..#FT#HLB#....
..#TT#.#FT#...
..#YV#.#TT#...
..#BH#.#YV#...
.#LB#..#BH#...
#LBH#..#LB#...
####..#BBH#...
......#####...
''','''
....###.......
..##BXRY###...
.#LB#Y#LLBB#..
#LB##HBVBBBH#.
#B#.#KYYXXX#..
#V#.#HBTFBH#..
#H#.#FT#K#F#..
.#H#.#TFKKF#..
..#.#X##TT#...
...#UYKYXY#...
...#FYKYY#F#..
...#T#YY#HT#..
..#YKY#LBB#H#.
..#HY#BBBH#F#.
...#F#FT#FUL#.
....##TT#TYB#.
.....#YV##YV#.
....#LBH##BH#.
....#BB#.#LB#.
...#LBH#.#HBL#
...#HHBL#.####
...######.....
''','''
......###.....
...###YXVB##..
..#LLB#Y#LLB#.
..#LBVBH##BBH#
..#XYBBBH#.#B#
..#BVVHHH#.#V#
..#FHHHH#..#H#
...#BHH#..#H#.
...#XXRU##.#..
..#F#YUKY#....
..#T#UK#YF#...
..#H#YY#YT#...
..#H#LBB#H#...
..#FUL#BH#F#..
..#YLB#FT###..
..####.#TT#...
..#YV#.#YV#...
..#BH#.#BH#...
.#LB#..#LB#...
.#HH#..#BB#...
.###..#LHH#...
......#####...
''','''
....###.......
..##BXRY###...
.#LL#Y#LLBB#..
#LB##HBVBBBH#.
#B#.#BBBHXY#..
#V#.#BVVHHH#..
#H#..#HHHHF#..
.#H#..#HHB#...
..#..#UURXX#..
....#YUKY#F#..
...#FYK#YYT#..
...#T#YY#YK#..
..#H#LBBH#Y#..
..#FUL#BB###..
..##YB#FT#....
...###TT#T#...
....#YV##YV#..
....#BH##BH#..
...#LB#.#LB#..
...#HH#.#HBL#.
...###..####..
..............
''']
a=json.loads((D.parent/'T-102-bang-mau-pixel/palette-a.json').read_text())
colors=[c['hex'] for c in a['colors']]+sum(a['giois'].values(),[])+['#3A2A3F']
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
]
lib=ct.CDLL('/opt/homebrew/lib/libcairo.2.dylib')
I,F,A,S=ct.c_int,ct.c_double,ct.c_void_p,ct.c_char_p
def fn(name,out,*args):
    f=getattr(lib,'cairo_'+name)
    f.restype=out
    f.argtypes=args
    return f
C.update(zip('HBLUVRXYFTK','#502F2A #85472E #BB703D #F3B966 #862F26 #C24123 #FF6226 #FFB921 #FFD392 #D88250 #FFF6D7'.split()))
C['z']='#000000'
rgb=fn('set_source_rgb',None,A,F,F,F)
box=fn('rectangle',None,A,F,F,F,F)
fill=fn('fill',None,A)
def color(k,gray=False):
    v=[b/255 for b in bytes.fromhex(C[k][1:])]
    if gray:v=[sum(a*b for a,b in zip(v,(.2126,.7152,.0722)))]*3
    rgb(cr,*v)
def rect(x,y,w,h,k,gray=False):
    color(k,gray)
    box(cr,x,y,w,h)
    fill(cr)
def runs(x,y,row,z,gray=False):
    for i,c in enumerate(row):
        if c!='.':rect(x+i*z,y,z,z,c,gray)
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
def begin(width,h):
    global cr,s
    s=fn('image_surface_create',A,I,I,I)(1,width,h)
    cr=fn('create',A,A)(s)
    fn('select_font_face',None,A,S,I,I)(cr,b'Arial',0,1)
    rect(0,0,width,h,'w')
def save(name):
    assert fn('surface_write_to_png',I,A,S)(s,str(D/('a-'+name+'.png')).encode())==0
    fn('destroy',None,A)(cr)
    fn('surface_destroy',None,A)(s)
def title(x,y,msg,size,k='#',limit=1550):
    color(k)
    fn('set_font_size',None,A,F)(cr,size)
    e=(F*6)()
    fn('text_extents',None,A,S,A)(cr,msg.encode(),e)
    assert e[2]<=limit,(msg,e[2])
    fn('move_to',None,A,F,F)(cr,round(x-e[0]-e[2]/2),y)
    fn('show_text',None,A,S)(cr,msg.encode())
def draw(x,y,grid,z,gray=False):
    rows=grid.split()
    if len(rows)!=9:
        assert len(rows)==22 and all(len(r)==14 for r in rows)
    for i,r in enumerate(rows):
        runs(x-len(r)*z//2,y+(i-len(rows))*z,r,z,gray)
def shadow(x,y,z):
    for j in range(3):
        w=(10 if j==1 else 6)*z
        rect(x-w//2,y+(j-2)*z,w,z,'g')
def silhouette(x,y,grid):
    rows=grid.rstrip().split()
    while not rows[-1].strip('.'):rows.pop()
    for j in range(48):
        for i in range(32):
            u=7+int((i-16)*len(rows)//48)
            if 0<=u<14 and rows[j*len(rows)//48][u]!='.':rect(x+i-16,y+j,1,1,'z')
dirs=['Trước trái','Trước phải','Sau trái','Sau phải']
notes=[['Vai rộng, khăn rằn đỏ gạch','Áo choàng da, ủng đế dày','Túi lưng lớn, khóa đồng','La bàn đeo hông trái'],
       ['Tóc buộc cao, băng đô cam','Gile vàng nghệ, ghệt cao','Túi hông trái, thừng vắt vai','La bàn ở cổ tay phải']]
names=['NAM','NỮ']
for n,grids in enumerate([male,female]):
    begin(1600,1000)
    rect(40,30,12,96,'RX'[n])
    title(304,55,'DẤU CHÂN VẠN GIỚI     /     T-075     •     VÒNG 3',20,'d')
    title(316,116,'A   /   Thợ Săn Dấu',54)
    title(1050,99,notes[n][0]+'   •   '+notes[n][3],24)
    rect(1400,44,160,62,'#')
    title(1480,86,names[n],30,'w')
    for i,grid in enumerate(grids):
        x=224+i*384
        rect(x-184,152,368,52,'#')
        title(x,187,dirs[i],24,'w')
        rect(x-184,204,368,352,'k')
        shadow(x,536,14)
        draw(x,536,grid,14)
        for j in range(2):
            cx=x-96+192*j
            title(cx,591,['Màu  /  1×','Thang xám  /  1×'][j],19,'d')
            grass(cx-88,608,176,124,j)
            draw(cx,716,grid,4,j)
        silhouette(x-126,750,grid)
        title(x+16,781,'Bóng 48 px',20,'d')
    rect(40,814,1520,2,'o')
    title(183,857,'14 × 22   /   4 px mỗi texel',22)
    title(813,857,notes[n][1]+'   •   '+notes[n][2],23,'d')
    title(1400,857,'Góc 45°   /   Hạ 30°',22)
    for i,k in enumerate('#HBLUVRXYTFK'):
        x=40+i*127
        rect(x,883,118,46,'#')
        rect(x+1,884,116,44,k)
        title(x+59,962,C[k],19)
    save(['nam','nu'][n])
begin(1200,1000)
title(600,49,'DẤU CHÂN VẠN GIỚI     /     NHÀ CHINH PHỤC     /     T-075',23,'d')
title(600,123,'A   /   Thợ Săn Dấu',64)
for n,grids in enumerate([male,female]):
    x=24+n*584
    rect(x,162,568,66,'#')
    rect(x,162,12,66,'RX'[n])
    title(x+284,208,names[n],36,'w')
    rect(x,228,568,320,'k')
    for i,grid in enumerate(grids):
        cx=x+71+i*142
        shadow(cx,484,9)
        draw(cx,484,grid,9)
        title(cx,530,dirs[i],22)
    grass(x,568,568,136)
    for i,grid in enumerate(grids):
        draw(x+68+i*108,680,grid,4)
    draw(x+500,680,pets[0][5],4)
    title(x+284,748,'Cỡ thật  1×    •    Đi cùng Nấm Ô',25,'d')
    for i,msg in enumerate(notes[n]):title(x+284,814+48*i,msg,32,'#',560)
save('preview')
(D/'a-ghi-chu.txt').write_text('A · Thợ Săn Dấu — Nhà Chinh Phục, vòng 3\n' +
    ''.join(names[i]+' · '+', '.join(pair)+'.\n' for i in range(2) for pair in (notes[i][:2],notes[i][2:]))+
    'Viền #3A2A3F giữ dáng trên cỏ sáng. Ánh sáng từ trên trái, da thuộc chia bốn bậc.\nMỗi hướng vẽ riêng trên lưới 14 × 22. Một texel ứng với 4 px trong game.\n',encoding='utf8')
