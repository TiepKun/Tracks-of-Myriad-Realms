from pathlib import Path
import ctypes as ct, json, itertools, subprocess, sys
D=Path(__file__).resolve().parent
a=json.loads((D.parent/'T-102-bang-mau-pixel/palette-a.json').read_text())
colors=[c['hex'] for c in a['colors']]+sum(a['giois'].values(),[])+['#3A2A3F']
C={k:colors[i] for k,i in zip('abcdhtuvrRsqkywpPlgoMmN#', [0,1,2,3,19,17,23,35,24,25,26,27,28,29,32,31,30,20,4,21,40,41,44,-1])}
# Lowercase p is lilac, uppercase P is rain.
human="""....####....
...#hhhh#...
..#hhhhhh#..
..#hhhhhh#..
..#hhhhhh#..
...#hhhh#...
..#hhhhhh#..
.#hhhhhhhh#.
#hh#hhhh#hh#
#h##hhhh##h#
##.#hhhh#.##
...#hhhh#...
...#h##h#...
..#hh##hh#..
..#hh##hh#..
..###..###..""".split()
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
lib=ct.CDLL('/opt/homebrew/lib/libcairo.2.dylib')
I,F,A,S=ct.c_int,ct.c_double,ct.c_void_p,ct.c_char_p
def fn(name,out,*args):
    f=getattr(lib,'cairo_'+name)
    f.restype=out
    f.argtypes=args
    return f
surface=fn('image_surface_create',A,I,I,I)(2,1600,100)
ctx=fn('create',A,A)(surface)
fn('select_font_face',None,A,S,I,I)(ctx,b'Arial',0,1)
def rect(x,y,w,h,key,gray=False):
    col=C[key]
    if gray:
        v=round(sum(i*j for i,j in zip(bytes.fromhex(col[1:]),(.2126,.7152,.0722))))
        col='#'+('%02X'%v)*3
    svg.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{col}"/>')
def runs(x,y,row,z,gray=False):
    for c,group in itertools.groupby(row):
        width=len(list(group))*z
        if c!='.': rect(x,y,width,z,c,gray)
        x+=width
def label(x,y,msg,size,key='#',center=False):
    fn('set_operator',None,A,I)(ctx,0)
    fn('paint',None,A)(ctx)
    fn('set_operator',None,A,I)(ctx,2)
    fn('set_font_size',None,A,F)(ctx,size)
    fn('move_to',None,A,F,F)(ctx,0,74)
    fn('show_text',None,A,S)(ctx,msg.encode())
    fn('surface_flush',None,A)(surface)
    data=ct.string_at(fn('image_surface_get_data',A,A)(surface),160000)
    rows=[''.join(key if b>=128 else '.' for b in data[i:i+1600]).rstrip('.') for i in range(0,len(data),1600)]
    width=max(map(len,rows))
    assert width>0,msg
    if center:x-=width//2
    assert x>=0 and x+width<=1600,msg
    for i,row in enumerate(rows): runs(x,y+i-74,row,1)
def sprite(x,base,rows,z,gray=False):
    for i,row in enumerate(rows):
        assert len(row)==12,row
        runs(x-6*z,base+(i-len(rows))*z,row,z,gray)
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
def begin(n,title,sub,accent):
    svg[:]=['<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1000" viewBox="0 0 1600 1000" shape-rendering="crispEdges">']
    rect(0,0,1600,1000,'w')
    rect(40,36,12,100,accent)
    label(76,58,'DẤU CHÂN VẠN GIỚI     /     T-103     •     DẠNG NON',19,'d')
    label(72,124,title,52)
    label(820,116,sub,24)
    rect(1424,36,136,44,'#')
    label(1492,65,f'B   /   0{n}',21,'w',True)
def save(name):
    path=D/('b-'+name+'.svg')
    path.write_text('\n'.join(svg+['</svg>']))
    subprocess.run(['xmllint','--noout',path],check=True)
    paths.append(str(path))
svg=[]
paths=[]
dirs=['Trước trái','Trước phải','Sau trái','Sau phải']
for n,p in enumerate(pets):
    begin(n+1,p[1]+'  /  '+p[2],p[3],'Rmp'[n])
    for i,direction in enumerate(dirs):
        x=224+384*i
        rows=view(p,i)
        rect(x-184,176,368,52,'#')
        label(x,211,direction,24,'w',True)
        rect(x-184,228,368,288,'k')
        sprite(x-88,468,human,12)
        sprite(x+88,468,rows,12)
        rect(x-168,468,336,4,'g')
        for j in (0,1):
            cx=x-96+192*j
            label(cx,558,['Màu  /  1×','Thang xám  /  1×'][j],19,'d',True)
            grass(cx-88,576,176,124,j)
            sprite(cx-32,668,human,4,j)
            sprite(cx+32,668,rows,4,j)
        label(x,738,'Đạt  ·  '+['Rõ mép tán','Rõ đèn và chân','Rõ tai và cánh'][n],20,'d',True)
    rect(40,776,1520,2,'o')
    label(40,825,'MÀU SPRITE',22)
    label(280,825,p[4],20,'d')
    label(900,825,'Mỗi texel rộng 12 px khi phóng và 4 px ở cỡ thật.',20)
    keys=list(dict.fromkeys(''.join(''.join(view(p,i)) for i in range(4)).replace('.','')))
    for i,c in enumerate(keys):
        x=40+i*(1520//len(keys))
        rect(x,860,1520//len(keys)-12,48,"#")
        rect(x+1,861,1520//len(keys)-14,46,c)
        label(x,944,C[c],18)
    save(p[0])
begin(4,'Ba bạn đồng hành','So dáng trên cỏ  /  Cùng hướng trước trái','m')
for i,name in enumerate(['Nấm Ô','Bọ Đèn','Cú La Bàn','Ốc Bậc Thang']):
    x=224+i*384
    rect(x-184,176,368,60,'#')
    label(x,216,name,26,'w',True)
    grass(x-184,236,368,368)
    grass(x-184,692,368,144)
    if i<3:
        for z,b in [(16,548),(4,796)]:
            sprite(x,b,view(pets[i],0),z)
        label(x,652,['Tán san hô','Đèn đuôi cong','Tai và cánh nhọn'][i],23,'d',True)
    else:label(x,652,'Chừa chỗ',23,'d',True)
rect(40,880,1520,80,'#')
label(76,930,'Hàng trên   /   4×   •   16 px mỗi texel',24,'w')
label(840,930,'Hàng dưới   /   Cỡ thật   •   4 px mỗi texel',24,'w')
save('ca-ba')
(D/'b-ghi-chu.txt').write_text('Tán đỏ, đèn vàng và tai cú tách dáng rõ trên cỏ, nhưng ở cỡ thật vạch cánh Bọ Đèn và kim Cú La Bàn khá nhỏ.\n')
if '--cairo' in sys.argv:
    import re
    rgb=fn('set_source_rgb',None,A,F,F,F)
    box=fn('rectangle',None,A,F,F,F,F)
    fill=fn('fill',None,A)
    for path in paths:
        s=fn('image_surface_create',A,I,I,I)(1,1600,1000)
        cr=fn('create',A,A)(s)
        for line in Path(path).read_text().splitlines()[1:-1]:
            r=dict(re.findall(r'(\w+)="([^"]+)"',line))
            rgb(cr,*(i/255 for i in bytes.fromhex(r.get('fill')[1:])))
            box(cr,*(int(r.get(k)) for k in ('x','y','width','height')))
            fill(cr)
        assert fn('surface_write_to_png',I,A,S)(s,path.replace('.svg','.png').encode())==0
else:
    subprocess.run(['node','-e',"""const {chromium}=require("playwright");(async()=>{const b=await chromium.launch();try{const p=await b.newPage({viewport:{width:1600,height:1000}});for(const file of process.argv.slice(1)){await p.goto(require("url").pathToFileURL(file).href);await p.screenshot({path:file.replace(".svg",".png")})}}finally{await b.close()}})()""",*paths],check=True)
