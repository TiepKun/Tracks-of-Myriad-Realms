"""python3 build.py · macOS, Homebrew Cairo. All coordinates are integer texels."""
import json, math, struct, zlib, ctypes as ct
from pathlib import Path

D = Path(__file__).resolve().parent

def source(path, stop):
    p = D.parent/path
    env = {'__file__':str(p)}
    code, sep, _ = p.read_text().partition(stop)
    assert sep
    exec(compile(code,str(p),'exec'),env)
    return env

human = source('T-075-nha-chinh-phuc-v3/c-build.py','def save(')
pet = source('T-076-oc-bac-thang-v2/build.py','rgb=fn(')
C = pet['C'].copy()
C.update({'!':'#FFFFFF','~':'#3A2A3F','bg':'#FFF8E8','card':'#FFF6D7',
          'sub':'#416B59','hot':'#983421','gold':'#FFE09B'})
C.update({'human'+k:v for k,v in human['C'].items()})
human['C'].update(C)
sprites = dict(zip(('nam','nu'),human['sets']))
for p in pet['pets']:
    sprites[p[0]] = [pet['view'](p,i) for i in range(4)]
sprites['oc'] = [pet['snail'](2,i) for i in range(4)]
W,H,X,Y = 48,32,24,27
dirs = ['truoc-trai','truoc-phai','sau-trai','sau-phai']
actions = ['idle','di','danh','bi-danh','guc']
labels = ['Đứng yên','Đi','Đánh','Bị đánh','Gục']
titles = {'a':'Nảy tròn','b':'Chắc gọn'}
# duration, height change, lift, lean, travel, limb phase, fall angle, flash
poses = {
'a':[
[(200,0),(140,-1,0,0,0,-1),(120,-2,0,-1,0,-1),(150,1,0,0,0,1),(140,2,0,1,0,2),(180,1)],
[(100,-1,0,1,0,2),(80,1,1,0,0,1),(90,0,0,-1,0,-1),(100,-1,0,1,0,-2),(80,1,1,0,0,-1),(90,0,0,-1,0,1)],
[(90,-1,0,-1,0,-1),(120,-3,0,-2,-2,-2),(60,2,2,1,2,1),(80,0,1,3,5,2),(90,-2,0,2,3,1),(120,1,0,-1,0,-1)],
[(60,-1,0,-1,-1,0,0,1),(80,1,2,-3,-3,2),(90,0,1,-2,-2,1),(100,-2,0,1,0,-1),(90,1),(100,0)],
[(100,-2),(100,1,1,-1,-1,1,15),(100,0,2,0,0,1,44),(80,-1,0,0,0,-1,86),(110,0,1,0,0,1,70),(450,-2,0,0,0,0,90)]],
'b':[
[(380,0),(180,-1,0,0,0,-1),(240,0),(220,1,0,0,0,1)],
[(150,0,0,1,0,1),(90,-1),(150,0,0,1,0,-1),(90,1)],
[(140,-1,0,-1,-1,-1),(60,0,0,2,3,1),(130,-1,0,1,2,1),(120,0)],
[(60,0,0,-1,-1,0,0,1),(140,0,0,-2,-2,1),(100,-1),(120,0)],
[(140,-1),(90,0,0,-1,0,0,26),(80,-1,0,0,0,0,65),(480,-1,0,0,0,0,90)]]}

def fall(pixels, angle, side):
    # Inverse sample a rigid rotation, then align the lowest occupied row.
    c,s = math.cos(math.radians(angle)),side*math.sin(math.radians(angle))
    result = {}
    for y in range(-26,14):
        for x in range(-26,27):
            k = pixels.get((round(c*x-s*y),round(s*x+c*y)))
            if k: result[x,y] = k
    bottom = max(y for x,y in result)
    shift = round(s*max(-y for x,y in pixels)*.32)
    return {(x+shift,y-bottom):k for (x,y),k in result.items()}

def render(id,d,act,pose,impact):
    ms,stretch,lift,lean,move,phase,angle,flash = (pose+(0,)*8)[:8]
    rows = sprites[id][d]
    h,w = len(rows),len(rows[0])
    side = 1 if d%2 else -1
    depth = -1 if d>=2 else 1
    person = id in ('nam','nu')
    walking = act=='di'
    if not person:
        stretch = max(-2,min(1,stretch))
        lean = max(-2,min(2,lean))
    if id=='oc': lift = 0
    if id=='cu-la-ban' and act in ('idle','di'): lift += max(0,phase)
    # Piecewise row scaling preserves the face and shoe outlines.
    height = h+stretch
    body,under = {},{}
    for j in range(height):
        y = round(j*(h-1)/(height-1))
        row = rows[y]
        spread = int(stretch<=-2 and (not person or y>=10))
        for i in range(w+2*spread):
            x = round(i*(w-1)/(w+2*spread-1))
            k = row[x]
            if k=='.': continue
            if person: k = 'human'+k
            u,v = i-w//2-spread,j-height+1
            left = -1 if x<w//2 else 1
            local = x if side<0 else w-1-x
            dx,dy = 0,0
            if person:
                if y<10: dx = -side*round(phase/3)
                elif y>=17:
                    if walking or act in ('danh','bi-danh'):
                        dy = -min(2,max(0,left*phase))
                        dx = left*int(abs(phase)==2)
                elif x<4 or x>=10:
                    dy = min(1,max(-1,-left*phase))
                    dx = left*int(impact)
            elif id=='nam-o':
                if y<=4:
                    dx = -side*round(phase/2) if not impact else side
                    dy = -int(abs(phase)==2 and left*phase>0)
                elif walking and y>=7: dy = -int(left*phase>0)
            elif id=='bo-den':
                if local>=6 and y<=(4 if d<2 else 6):
                    dy = -round(phase/2) if abs(phase)>1 else -phase
                    dx = side*int(impact)
                elif y>=9: dy = -int((x//2%2*2-1)*phase>0)
                elif y<4: dx = side*round(phase/2)
            elif id=='cu-la-ban':
                if 6<=y<=10 and (local<=2 or local>=7):
                    reach = min(abs(phase),min(x,w-1-x)+1) if phase>0 else 0
                    dx = left*min(1,reach)
                    dy = -phase if min(x,w-1-x)<2 else -round(phase/2)
                    if phase<0: dy = int(min(x,w-1-x)<2)
                elif walking and y==11: dy = -int(left*phase>0)
            else:
                if local>=6 and y<=8: dx = -side*round(phase/2)
                elif y<5: dx = side*round(phase/2)
                elif y>=9: dx = side*phase if walking else 0
            u += side*round(lean*(height-1-j)/(height-1))
            if (dx or dy) and not flash:
                if id=='cu-la-ban' and 6<=y<=10 and 2<=local<=8:
                    under[u,v] = 'v' if local in (2,8) else 'u'
                elif person and 9<=y<=16 and 2<=x<=11:
                    under[u,v] = 'humanH' if k!='human#' else '#'
                elif id in ('oc','bo-den','nam-o') and 2<=x<w-2 and h//2-1<=y<h-2:
                    under[u,v] = k
            body[u+dx,v+dy] = '!' if flash and k not in ('#','human#') else k
    body = under | body
    # Seal one-texel seams at moving joints, retaining open antennae.
    for (x,y),k in list(body.items()):
        if y < -height//2 or id=='oc': continue
        for a,b in ((1,0),(0,1)):
            if (x+a,y+b) not in body and (x+2*a,y+2*b) in body:
                if sum((x+a+i,y+b+j) in body for i,j in ((1,0),(-1,0),(0,1),(0,-1)))>=3 and (phase or lean or stretch):
                    body[x+a,y+b] = '#'
    if angle: body = fall(body,angle,side)
    cx,base = X+side*move,Y+depth*round(move/3)
    rx = w//2+int(stretch<0)-lift//2+round(angle*h/360)
    img = {(cx+x,base+y):'~' for x in range(-rx,rx+1) for y in (-1,0,1)
           if x*x/rx**2+y*y/2<=1}
    img.update({(cx+x,base-1-lift+y):k for (x,y),k in body.items()})
    hit = None
    if impact:
        hx = cx+side*(w//2+5)
        hy = base-lift-1-h//2+depth*2
        hit = [hx,hy]
        for i in range(7):
            img[hx-side*(i+1),hy+depth*(2-i*i//6)] = 'l' if i<4 else 'o'
        for i in range(-2,3):
            img[hx+i,hy] = img[hx,hy+i] = 'y' if abs(i)==2 else 'w'
        img[hx,hy]='!'
    assert all(0<=x<W and 0<=y<H for x,y in img),(id,d,act,pose)
    return img,hit

def chunk(tag,data):
    return struct.pack('>I',len(data))+tag+data+struct.pack('>I',zlib.crc32(tag+data))

def sheet(path,frames,n):
    width,height = W*n,H*20
    buf = bytearray((width*4+1)*height)
    for (a,d,f),img in frames.items():
        for (x,y),k in img.items():
            off = (width*4+1)*((4*a+d)*H+y)+1+4*(f*W+x)
            buf[off:off+4] = bytes.fromhex(C[k][1:])+bytes([70 if k=='~' else 255])
    path.write_bytes(b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>2I5B',width,height,8,6,0,0,0))+
                     chunk(b'IDAT',zlib.compress(buf,9))+chunk(b'IEND',b''))

def gif(path,seq,times,loop):
    # Fixed 6-bit LZW codes, reset before the dictionary grows.
    keys = ['bg']+sorted(set().union(*(set(f.values()) for f in seq)))
    assert len(keys)<=32
    z=8
    word=lambda x:struct.pack('<H',x)
    size=word(W*z)+word(H*z)
    data=bytearray(b'GIF89a'+size+b'\xf4\0\0')
    for k in keys: data.extend(bytes.fromhex('C9BFBD' if k=='~' else C[k][1:]))
    data.extend(bytes(3*(32-len(keys))))
    if loop: data.extend(b'!\xff\x0bNETSCAPE2.0\x03\x01\0\0\0')
    for frame,t in zip(seq,times):
        data.extend(b'!\xf9\x04\x04'+word(t//10)+b'\0\0,'+bytes(4)+size+b'\0\x05')
        pixels = bytes(keys.index(frame.get((x//z,y//z),'bg')) for y in range(H*z) for x in range(W*z))
        raw=bytearray()
        bits=count=0
        for i in range(0,len(pixels),28):
            for code in [32,*pixels[i:i+28]]+([33] if i+28>=len(pixels) else []):
                bits |= code<<count
                count+=6
                while count>=8:
                    raw.append(bits&255)
                    bits>>=8
                    count-=8
        if count: raw.append(bits)
        for i in range(0,len(raw),255):
            block=raw[i:i+255]
            data.append(len(block))
            data.extend(block)
        data.append(0)
    data.append(59)
    path.write_bytes(data)

def preview(v,allframes):
    start,rect,label,fn,A,I,S = [human[k] for k in ('start','rect','label','fn','A','I','S')]
    start(1280,1560)
    rect(0,0,1280,1560,'bg')
    rect(24,20,8,66,'R' if v=='a' else 'm')
    label(50,48,'T-104 · Khung chuyển động · Phương án '+v+': '+titles[v],30)
    label(50,80,'DẤU CHÂN VẠN GIỚI    /    SAU PHẢI     •     Thời gian từng khung tính bằng ms',17,'sub')
    rect(1060,28,196,47,'#')
    label(1158,58,'Khung chạm',20,'gold',True)
    strips=[('nam','Nam',1),('nam','Nam',2),('nu','Nữ',1),('nu','Nữ',2),
            ('nam-o','Nấm Ô',0),('nam-o','Nấm Ô',2),('bo-den','Bọ Đèn',3),
            ('cu-la-ban','Cú La Bàn',0),('cu-la-ban','Cú La Bàn',2),('oc','Ốc Bậc Thang',4)]
    for r,(id,name,a) in enumerate(strips):
        y=106+r*144
        seq=poses[v][a]
        cw=1044//len(seq)
        rect(24,y,182,138,'#')
        label(38,y+40,name,21,'w')
        label(38,y+76,labels[a],23,'gold')
        label(38,y+116,str(sum(p[0] for p in seq))+' ms',16,'w')
        z=4 if id in ("nam","nu") else 5 if a==2 else 6
        for i,p in enumerate(seq):
            x=212+cw*i
            mid=x+cw//2
            hit=a==2 and i==len(seq)//2-(v=='b')
            rect(x,y,cw-5,138,'gold' if hit else 'card')
            rect(x,y+112,cw-5,26,'hot' if hit else 'w')
            img=allframes[id][a,3,i]
            for (u,t),k in img.items():
                px,py=mid-(20 if a==2 and z==5 else 0)+(u-X)*z,y+(108 if z==4 else 98)+(t-Y)*z
                if k=='~' and py+z>y+112: continue
                assert x<=px and px+z<=x+cw-5 and y<=py and py+z<=y+112  ,(id,a,i,px,py,y)
                rect(px,py,z,z,'shadow' if k=='~' else k)
            label(mid,y+131,('Chạm · ' if hit else '')+str(p[0])+' ms',16,'w' if hit else 'sub',True)
    path=D/(v+'-preview.png')
    assert fn('surface_write_to_png',I,A,S)(human['s'],str(path).encode())==0
    fn('destroy',None,A)(human['cr'])
    fn('surface_destroy',None,A)(human['s'])
    assert path.stat().st_size<1500000

human['C']['shadow']='#C9BFBD'
for v,tracks in poses.items():
    n=len(tracks[0])
    contact=3 if v=='a' else 1
    meta=dict(cellTexels=[W,H],anchor=[X,Y],indexBase=0,origin='top-left',axes=['right','down'],
              columns=n,rows=20,columnOrder='frames',rowOrder=[
              dict(row=a*4+d,action=act,direction=direction) for a,act in enumerate(actions) for d,direction in enumerate(dirs)],
              characters={})
    allframes={}
    for id in sprites:
        frames=allframes[id]={}
        obj=meta['characters'][id]=dict(sheet=f'{v}-{id}-sheet.png',actions={})
        for a,act in enumerate(actions):
            seq=tracks[a]
            clip=obj['actions'][act]=dict(loop=a<2,totalMs=sum(p[0] for p in seq),
                frames=[dict(name=f'{act}-{i:02}',ms=p[0]) for i,p in enumerate(seq)])
            if a==2:
                clip.update(hitFrame=contact,hitTexel={},hitMs=sum(p[0] for p in seq[:contact]))
            for d,direction in enumerate(dirs):
                for i,p in enumerate(seq):
                    frames[a,d,i],hit=render(id,d,act,p,a==2 and i==contact)
                    if hit: clip['hitTexel'][direction]=hit
        sheet(D/obj['sheet'],frames,n)
        if id in ('nam','nam-o'):
            a=2 if id=='nam' else 0
            gif(D/f'{v}-{id}-{actions[a]}.gif',[frames[a,3,i] for i in range(n)],[p[0] for p in tracks[a]],True)
    (D/f'{v}-khung.json').write_text(json.dumps(meta,ensure_ascii=False,indent=2)+'\n')
    preview(v,allframes)
    print(v,n*20*6,dict(zip(labels,[sum(p[0] for p in seq) for seq in tracks])), 'hitMs',obj['actions']['danh']['hitMs'])
