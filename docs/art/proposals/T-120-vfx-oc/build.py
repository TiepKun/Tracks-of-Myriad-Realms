"""Rebuild T-120 with Python 3 and Cairo."""
import ast
import ctypes as ct
import json
from ctypes.util import find_library
from math import cos, sin, pi, floor
from pathlib import Path

out = Path(__file__).resolve().parent
palette = json.loads((out.parent/'T-102-bang-mau-pixel/palette-a.json').read_text())
colors = [c['hex'] for c in palette['colors']]
stone = next(c['hex'] for c in palette['colors'] if c['name']=='da-sang' and c['group']=='ban-da')
ink = '#3A2A3F'
grass,leaf,jade,pine,sand,sun,clay,rust = colors[:8]
mid,dark,shade = colors[9:12]
gold,orange = colors[20:22]
light,blue,white = colors[29],colors[30],colors[32]

# Read only the literal sprite table, without executing the other builder.
source = (out.parent/'T-076-oc-bac-thang-v2/build.py').read_text()
rows = next(ast.literal_eval(n.value)[2][0].split() for n in ast.parse(source).body
            if isinstance(n,ast.Assign) and getattr(n.targets[0],'id','')=='art')
keys = dict(zip('#Pwkofiglcte',[ink,blue,white,colors[28],orange,rust,colors[15],sand,gold,jade,colors[17],sun]))
snail = {(x,y):keys[c] for y,row in enumerate(rows) for x,c in enumerate(row) if c!='.'}

def dot(x,y,c,n=1):
    for u in range(n):
        for v in range(n):
            a,b = floor(x+.5)+u,floor(y+.5)+v
            if 0<=a<30 and 0<=b<30:
                grid[a,b]=c

def gem(x,y,h,flash=False):
    if h==1:
        dot(x,y,blue)
        return
    for i in range(h):
        w = 1 if 0<i<h-1 else 0
        for dx in range(-w,w+1):
            dot(x+dx,y-i,white if dx<0 or i==h-1 else blue if dx==0 else shade)
    if flash:
        cross(x,y-h+1)

def cross(x,y):
    for dx,dy in [(1,0),(-1,0),(0,1),(0,-1)]:
        dot(x+dx,y+dy,light)
    dot(x,y,white)

def steps(t,b):
    for k in reversed(range(3)):
        age=t-2*k
        if age<=0:
            continue
        h = min(3+3*k, (2,5,9)[min(age,3)-1] if b else age*3)
        x,y=10+4*k,21-2*k
        face={}
        for a in range(-9,10):
            for d in range(-5,6):
                if abs(a+2*d)>11 or abs(a-2*d)>5:
                    continue
                for z in range(h+1):
                    face[x+a,y+d-z]=stone if z==h else dark if a>=3 else mid
        for u,v in face:
            for dx,dy in [(1,0),(-1,0),(0,1),(0,-1)]:
                dot(u+dx,v+dy,ink)
        grid.update(face)
        u,v=x+5,y-h+2
        if b:
            gem(u-2,v-1,min(3,age))
            gem(u+2,v,min(2,age))
            gem(u,v,min(5,age+2),age in (3,6))
        else:
            gem(u,v,3,age in (2,5))
            dot(u-2,v-1,white)
    if t<7:
        for j in range(14):
            a=j*2.4
            r=5+t*1.7+j%3
            dot(14+r*cos(a),20+r*.5*sin(a)-t*(j%3),
                [clay,sun,sand][j%3],2 if t<5 and j%2 else 1)
        if b:
            for j in range(3):
                gem(6+6*j+t,18-2*t-j,1+(t+j)%3)

def polar(a,r,scale=1):
    return 15+r*cos(a),15+scale*r*sin(a)

def shell(t,b):
    phase=t*1.18-2
    # Three curved tiers close in, then release their stored light.
    if t<6:
        radius=[10,8,6,5,5,8][t]
        for layer in range(3):
            start=phase+layer*2*pi/3
            span=[.68,1.1,1.55,1.91,1.96,1.23][t]
            for j in range(80):
                f=j/79
                a=start+f*span
                r=radius+1.6*f
                for d,c in enumerate([ink,rust,orange,gold,sand,ink]):
                    if j<4 or j>76:
                        c=ink
                    elif d in (2,3) and .64<f<.79:
                        c=jade
                    elif d==4 and sin(a)+cos(a)<0:
                        c=white
                    dot(*polar(a,r+d-2),c)
        for j in range(200):
            f=j/199
            a=phase+f*2*pi
            r=f*(radius-1)
            dot(*polar(a,r),orange,2)
        for j in range(200):
            f=j/199
            dot(*polar(phase+f*2*pi,f*(radius-1)),white if f<.55 else light)
    if t in (5,6):
        for j in range(360):
            a=j*pi/180
            for d,c in [(0,orange),(1,light),(2,white)]:
                if t==5 or j%90<72:
                    dot(*polar(a,(8 if t==5 else 12)+d,.72),c)
    if t<7:
        reach=[12,11,10,10,12,13,14][t]
        for j in range(320):
            f=j/319
            a=phase-(1-f)*(8.4 if b else 1.45)
            r=reach*(.18+.82*f) if b else reach
            if b:
                dot(*polar(a,r-1),jade)
                dot(*polar(a,r+1),light)
            dot(*polar(a,r),white if f>.5 else gold)
        cross(*polar(phase,reach))
    for j in range(12 if b else 7):
        a=phase*.45+j*2*pi/(12 if b else 7)
        r=[12,11,9,8,11,12,13,14][t]-j%3
        x,y=polar(a,r)
        if b and j%2==0 and t<7:
            gem(x,y+1,3+(j+t)%2,j==2)
        else:
            dot(x,y,[gold,blue,white,sand][j%4],1 if t==7 else 1+j%2)

lib=ct.CDLL(find_library('cairo') or '/opt/homebrew/lib/libcairo.2.dylib')
P,I,D,S=ct.c_void_p,ct.c_int,ct.c_double,ct.c_char_p
def bind(name,result,*args):
    func=getattr(lib,'cairo_'+name)
    func.argtypes=args
    func.restype=result
    return func

create=bind('image_surface_create',P,I,I,I)
context=bind('create',P,P)
rgb=bind('set_source_rgb',None,P,D,D,D)
rectangle=bind('rectangle',None,P,D,D,D,D)
fill=bind('fill',None,P)
def canvas(w,h):
    global surface,ctx
    surface=create(0,w,h)
    ctx=context(surface)
    bind('select_font_face',None,P,S,I,I)(ctx,b'Arial',0,1)

def save(name):
    if bind('surface_write_to_png',I,P,S)(surface,str(out/name).encode()):
        raise IOError(name)
    bind('destroy',None,P)(ctx)
    bind('surface_destroy',None,P)(surface)

def color(c):
    rgb(ctx,*(v/255 for v in bytes.fromhex(c[1:])))

def rect(x,y,w,h,c):
    color(c)
    rectangle(ctx,x,y,w,h)
    fill(ctx)

def label(x,y,msg,size,c=ink):
    color(c)
    bind('set_font_size',None,P,D)(ctx,size)
    bind('move_to',None,P,D,D)(ctx,x,y)
    bind('show_text',None,P,S)(ctx,msg.encode())

def draw(pic,x,y,z=4):
    for (u,v),c in pic.items():
        rect(x+u*z,y+v*z,z,z,c)

def preview(key,data,strips):
    canvas(1280,1120)
    rect(0,0,1280,1120,'#FFF8E8')
    rect(32,26,8,68,blue)
    label(56,44,'DẤU CHÂN VẠN GIỚI     /     '+('HẠT VUÔNG CỔ ĐIỂN' if key=='a' else 'XOẮN ỐC TINH THỂ'),18,pine)
    label(54,87,'T-120 · Hiệu ứng Ốc Bậc Thang · Phương án '+key,36)
    draw(snail,1160,32)
    for i,(spec,frames) in enumerate(zip(data,strips)):
        y=120+i*304
        rect(32,y,1216,40,ink)
        label(48,y+28,spec['name'],23,white)
        label(260,y+27,f"{spec['msPerFrame']} ms / khung     ·     {spec['totalMs']} ms     ·     Không lặp",18,sand)
        label(886,y+27,'Neo ở giữa thân Ốc' if not i else 'Giữ khung 8 khi bậc còn tồn tại',18,white)
        for t,frame in enumerate(frames):
            x=32+152*t
            label(x+39,y+65,'Khung '+str(t+1),18,pine)
            rect(x+2,y+76,148,144,colors[12])
            draw(frame,x+16,y+88)
            for u in range(37):
                for v in range(16):
                    a=u+38*t
                    c=[leaf,leaf,grass,leaf,jade,leaf][((a+2*v)//18+3*((a-2*v)//21))%6]
                    rect(x+2+4*u,y+224+4*v,4,4,c)
            draw(snail,x+30,y+244,2)
            draw(frame,x+77,y+226,2)
    for x,frame,title in [(32,strips[0][3],'Vỏ Xoắn   /   Khung 4'),(648,strips[1][7],'Dựng Bậc   /   Khung 8')]:
        rect(x,736,600,360,shade)
        label(x+24,782,title,20,white)
        label(x+24,814,'12 px / texel',17,sand)
        draw(snail,x+30,886,12)
        draw(frame,x+240,736,12)
    save(key+'-preview.png')

for key in 'ab':
    data=[]
    strips=[]
    for id_,name,ms,y,anchor,notes,paint in [
        ('vo-xoan','Vỏ Xoắn',85,15,'Giữa thân Ốc','Ba mảnh vỏ cuộn lại, ánh tinh thể quét quanh rồi bật thành vòng sóng.',shell),
        ('dung-bac-oc','Dựng Bậc',110,18,'Giữa ô','Tinh thể lóe ở mép ba bậc đá. Giữ khung cuối khi bậc còn tồn tại.',steps)]:
        data.append(dict(id=id_,name=name,frames=8,msPerFrame=ms,totalMs=8*ms,loop=False,
                         frameTexels=[30,30],anchor=dict(label=anchor,x=15,y=y),notes=notes))
        canvas(960,120)
        frames=[]
        for t in range(8):
            grid={}
            paint(t,key=='b')
            frames.append(grid)
            draw(grid,t*120,0)
        strips.append(frames)
        save(key+'-'+id_+'.png')
    (out/(key+'-khung.json')).write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
    preview(key,data,strips)
