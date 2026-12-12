import json, os, subprocess, itertools
from pathlib import Path
os.chdir(Path(__file__).resolve().parent)
p=json.loads(Path('../T-102-bang-mau-pixel/palette-a.json').read_text())
colors=[v['hex'] for v in p['colors']]+sum(p['giois'].values(),[])
C={k:colors[i] for k,i in dict(h=0,g=1,l=2,f=3,b=8,d=9,t=19,o=21,v=23,
 S=24,R=25,D=26,W=27,K=28,Y=29,B=30,P=31,w=32,m=33,V=35,M=40,G=41,L=44,a=20).items()}
C['x']='#3A2A3F'
def grid(s):
    rows=s.split()
    assert len(set(map(len,rows)))==1,rows
    return rows
hero=grid("""
....xxxx....
...xttttx...
..xttttttx..
..xttttttx..
..xttttttx..
...xttttx...
..xxttttxx..
.xttttttttx.
.xttttttttx.
xtxttttttxtx
xxxttttttxxx
..xttttttx..
..xttxxttx..
..xttxxttx..
.xtttxxtttx.
.xxxxxxxxxx.
""")
pets=[
('nam-o','Nấm Ô','Tán vươn','Tán san hô xòe rộng, giọt mưa treo dưới vành.','SRDKBox',
grid("""
....xxxx...
..xxSSRRx..
.xSSSRKKRx.
xSRKRRRRRDx
xDDDDDDDDxx
.xKKKxRxBx.
xKKxKKxDxx.
.xKKKoDDx..
..xxxxxx...
"""),grid("""
....xxxx...
..xxSSRRx..
.xSKKRRRSx.
xSSRRRRKRDx
xxDDDDDDDDx
.xBxRSRxKx.
.xxSRRDRDx.
..xDDDDDx..
...xxxxx...
""")),
('bo-den','Bọ Đèn','Giọt đèn cong','Hai râu ngắn, ba đôi chân và đuôi cong nâng đèn.','KLMGYax',
grid("""
.x..x...xxx.
..xx...xKYax
.xKKxxxxYYax
xKKKKxLMxGGx
xKxKxKxMMGx.
xKKKKxGGxx..
.xxxxxxxx...
.x..x..x....
"""),grid("""
...xxx.x..x.
..xKYYx.xx..
..xYYaxxxxx.
..xxGxKMLMGx
.xMGxMMMGGGx
.xMGGxGGGxx.
..xxxxxxxx..
..x..x..x...
""")),
('cu-la-ban','Cú La Bàn','Mũi V lanh lợi','Mặt kem ôm mỏ chữ V, kim vàng nổi trên ngực.','PvVKYaox',
grid("""
..xxxxxx...
.xKPPPPvx..
xPPvPvPPvx.
xKKKPKKKvx.
xKxKKKxKvx.
.xKKxKKVx..
.xPvKYaVPx.
xPvxYaKVvPx
xVxaoKKVxVx
xx.xvvVx.xx
..xVxxVx...
..xx..xx...
"""),grid("""
...xxxxxx..
..xKPPPPPx.
.xPPPKPPvvx
.xPPvPvvVvx
.xPvPPvvVVx
..xvvvVVVx.
.xPPvPPvPvx
xPvvxvvxvVx
xVxxvVvVxVx
xx.xVVVx.xx
...xVxVx...
...xx.xx...
"""))]
dirs=['Trước trái','Trước phải','Sau trái','Sau phải']
def pose(i,j):
    r=pets[i][5+j//2]
    if (j%2==0) != (j>=2 and i in (0,1)): return r
    rows=[s[::-1] for s in r]
    for y,row in enumerate(rows):
        # Repaint light bands in screen space.
        if i==0 and y in (1,2,3):
            rows[y]=''.join(('S' if x<5 else 'R' if x<9 else 'D') if k in 'SRD' else k for x,k in enumerate(row))
        if i==2 and y in (1,2,3,4):
            rows[y]=''.join(('K' if x==2 and y==1 else 'P' if x<7 else 'v') if k in 'Pv' or (k=='K' and y==1) else k for x,k in enumerate(row))
        if i==1 and y in (1,2):
            rows[y]=row.replace('aYK','KYa').replace('aYY','YYa')
    return rows
def shade(k,gray):
    c=C[k]
    if gray:
        y=round(sum(float(w)*int(c[j:j+2],16) for w,j in zip((.2126,.7152,.0722),(1,3,5))))
        return '#'+('%02X'%y)*3
    return c
def rect(x,y,w,h,k,gray=False):
    out.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{shade(k,gray)}"/>')
def label(x,y,s,size=20,k='m',bold=False,center=False):
    out.append(f'<text x="{x}" y="{y}" fill="{C[k]}" font-size="{size}" font-weight="{700 if bold else 400}" text-anchor="{"middle" if center else "start"}">{s}</text>')
def draw(rows,c,base,n,gray=False):
    for j,row in enumerate(rows):
        x=c-len(row)*n//2
        for k,run in itertools.groupby(row):
            w=len(list(run))*n
            if k!='.': rect(x,base+(j-len(rows))*n,w,n,k,gray)
            x+=w
def grass(x,y,w,h,gray=False):
    rect(x,y,w,h,'g',gray)
    for u,v,k in [(0,0,'h'),(w,h,'l'),(w//4,h,'l'),(w,0,'h')]:
        for j in range(6):
            a=max(0,u-48+j*8)
            rect(x+a,y+(j*4 if not v else h-4-j*4),min(w,u+48-j*8)-a,4,k,gray)
    for u,v in [(12,h-36),(w-32,28)]:
        rect(x+u,y+v,12,4,'l',gray)
        rect(x+u+4,y+v-4,4,4,'l',gray)
def start(i,title,sub):
    out.clear()
    out.append('<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1000" viewBox="0 0 1600 1000" shape-rendering="crispEdges" font-family="Arial, sans-serif">')
    rect(0,0,1600,1000,'w')
    rect(48,40,60,60,'m')
    label(78,80,f'{i+1:02}',28,'w',True,True)
    label(128,84,title,42,'m',True)
    label(48,144,sub,23)
    label(1300,66,'DẤU CHÂN VẠN GIỚI',21,'f',True)
    label(1300,100,'T-103   /   A   ·   DẠNG NON',17,'m',True)
    rect(48,176,1504,4,'m')
def finish(name):
    path=Path('a-'+name+'.svg')
    path.write_text('\n'.join(out+['</svg>']))
    subprocess.run(['xmllint','--noout',str(path)],check=True)
out=[]
for i,(file,name,tag,sub,keys,front,back) in enumerate(pets):
    start(i,name+'   /   '+tag,sub)
    for j,title in enumerate(dirs):
        x=48+380*j
        r=pose(i,j)
        rect(x,212,364,52,'m')
        label(x+182,246,title,23,'w',True,True)
        rect(x,264,364,248,'b')
        draw(r,x+184,388+len(r)*8,16)
        label(x+182,552,'×4    ·    16 px / texel',18,'m',True,True)
        for t in range(2):
            u=x+184*t
            grass(u,576,180,128,t)
            draw(hero,u+52,672,4,t)
            draw(r,u+124,672,4,t)
            label(u+90,736,['Màu  ×1','Thang xám  ×1'][t],18,'m',True,True)
        label(x+182,778,'Đạt · viền rõ trên cỏ',19,'f',True,True)
    rect(48,812,1504,2,'d')
    ratio=str(round(len(front)/16,2)).replace('.',',')
    label(48,856,f'{len(front[0])} × {len(front)} texel    /    Cao {ratio} lần Nhà Chinh Phục (12 × 16 texel)',22,'m',True)
    label(1256,856,'Cỡ thật   ·   4 px / texel',20,'f',True)
    for j,k in enumerate(keys.replace(' ','')):
        x=48+188*j
        rect(x,892,48,48,k)
        label(x+60,924,C[k],19,'m',True)
    finish(file)
start(3,'Ba bạn đồng hành','So dáng trên cỏ Bản Giới   ·   Góc trước trái   /   Ánh sáng từ trên trái')
for j,name in enumerate([q[1] for q in pets]+['Ốc Bậc Thang']):
    x=48+j*376
    label(x+188,240,name,26,'m',True,True)
    for n,y,h in [(4,268,180),(16,520,352)]:
        grass(x,y,376,h)
        if j<3:
            if n==4: draw(hero,x+164,y+h//2+8*n,n)
            draw(pose(j,0),x+188+(32 if n==4 else 0),y+h//2+(32 if n==4 else 96),n)
        else: label(x+188,y+h//2+8,'Để trống',22,'m',True,True)
    label(x+188,486,'×1   ·   4 px / texel',18,'f',True,True)
    label(x+188,912,'×4   ·   16 px / texel',18,'f',True,True)
label(48,972,'Nấm Ô có tán ngang rộng. Bọ Đèn thấp, đuôi nhô cao. Cú La Bàn đứng thẳng, hai cánh tạo dáng tam giác.',21)
finish('ca-ba')
Path('a-ghi-chu.txt').write_text('Khối lớn và viền tối giúp phân biệt ba dáng trên cỏ, nhưng ở cỡ thật đường tách cánh Bọ Đèn và kim ngực Cú khá nhỏ.\n')
import sys
if '--cairo' in sys.argv:
    import ctypes as ct, xml.etree.ElementTree as ET
    lib=ct.CDLL('/opt/homebrew/lib/libcairo.dylib')
    ptr=ct.c_void_p
    lib.cairo_image_surface_create.restype=lib.cairo_create.restype=ptr
    for name in [q[0] for q in pets]+['ca-ba']:
        file='a-'+name
        surface=ptr(lib.cairo_image_surface_create(1,1600,1000))
        ctx=ptr(lib.cairo_create(surface))
        def call(op,*args):
            getattr(lib,'cairo_'+op)(ctx,*args)
        def nums(*args):
            return [ct.c_double(float(v)) for v in args]
        call('set_antialias',1)
        for el in ET.parse(file+'.svg').getroot():
            a=el.attrib
            call('set_source_rgb',*nums(*(int(a['fill'][j:j+2],16)/255 for j in (1,3,5))))
            if el.tag.endswith('rect'):
                call('rectangle',*nums(*(a[k] for k in ('x','y','width','height'))))
                call('fill')
            else:
                call('select_font_face',b'Arial',0,int(a['font-weight']=='700'))
                call('set_font_size',*nums(a['font-size']))
                ext=(ct.c_double*6)()
                call('text_extents',el.text.encode(),ext)
                call('move_to',*nums(int(a['x'])-(ext[4]/2 if a['text-anchor']=='middle' else 0),a['y']))
                call('show_text',el.text.encode())
        assert lib.cairo_surface_write_to_png(surface,(file+'.png').encode())==0
        call('destroy')
        lib.cairo_surface_destroy(surface)
    sys.exit()
subprocess.run(['node','--input-type=module','-e',"""
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
const b=await chromium.launch()
const p=await b.newPage({viewport:{width:1600,height:1000}})
for(const id of ['nam-o','bo-den','cu-la-ban','ca-ba']){
 const f='a-'+id
 await p.goto(pathToFileURL(f+'.svg').href)
 await p.screenshot({path:f+'.png'})
}
await b.close()
"""],check=True)
