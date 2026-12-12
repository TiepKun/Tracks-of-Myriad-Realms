import ctypes as ct,struct,zlib,xml.etree.ElementTree as ET
from pathlib import Path
import os
os.chdir(Path(__file__).resolve().parent)
V,D,I,L=ct.c_void_p,ct.c_double,ct.c_int,ct.c_long
libs=[ct.CDLL('/System/Library/Frameworks/'+n+'.framework/'+n) for n in ['CoreGraphics','CoreText','CoreFoundation']]
def fn(n,res,*args):
    f=next(getattr(lib,n) for lib in libs if hasattr(lib,n))
    f.argtypes=args
    f.restype=res
    return f
def string(s):return fn('CFStringCreateWithCString',V,V,ct.c_char_p,I)(None,s.encode(),0x08000100)
def call(n,types,*args):
    fn('CGContext'+n,None,V,*types)(ctx,*args)
def chunk(t,b):return struct.pack('>I',len(b))+t+b+struct.pack('>I',zlib.crc32(t+b))
def paint(el,dx=0,dy=0,m=1):
    a=el.attrib
    if el.tag.endswith('g'):
        import re
        u,v,s=map(int,re.findall(r'\d+',a['transform']))
        for child in el:paint(child,u,v,s)
        return
    x,y=dx+m*int(a['x']),H-dy-m*int(a['y'])
    call('SetRGBFillColor',[D]*4,*[i/255 for i in bytes.fromhex(a['fill'][1:])],float(a.get('opacity',1)))
    if el.tag.endswith('rect'):
        h=m*int(a['height'])
        call('FillRect',[D]*4,x,y-h,m*int(a['width']),h)
        return
    font=fn('CTFontCreateWithName',V,V,D,V,V)(string('Arial-BoldMT' if int(a['font-weight'])>=600 else 'ArialMT'),int(a['font-size']),None,None)
    attrs=fn('CFDictionaryCreateMutable',V,V,L,V,V)(None,0,None,None)
    for key,value in [('kCTFontAttributeName',font),('kCTForegroundColorFromContextAttributeName',V.in_dll(libs[2],'kCFBooleanTrue'))]:
        fn('CFDictionarySetValue',None,V,V,V)(attrs,V.in_dll(libs[1],key),value)
    st=fn('CFAttributedStringCreate',V,V,V,V)(None,string(el.text),attrs)
    line=fn('CTLineCreateWithAttributedString',V,V)(st)
    width=fn('CTLineGetTypographicBounds',D,V,V,V,V)(line,None,None,None)
    call('SetTextPosition',[D,D],x-width*dict(start=0,end=1,middle=.5)[a['text-anchor']],y)
    fn('CTLineDraw',None,V,V)(line,ctx)
for i in range(1,5):
    root=ET.parse(f'b-{i}.svg').getroot()
    W,H=map(int,root.attrib['viewBox'].split()[2:])
    buf=ct.create_string_buffer(W*H*4)
    rgb=fn('CGColorSpaceCreateDeviceRGB',V)()
    ctx=fn('CGBitmapContextCreate',V,V,L,L,L,L,V,I)(buf,W,H,8,W*4,rgb,1)
    for el in root:paint(el)
    raw=buf.raw
    data=b''.join(b'\0'+raw[y:y+4*W] for y in range(0,len(raw),W*4))
    png=b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',W,H,8,6,0,0,0))+chunk(b'IDAT',zlib.compress(data))+chunk(b'IEND',b'')
    assert len(png)<1500000
    print(i,W,H,len(png))
    Path(f'b-{i}.png').write_bytes(png)
# Assemble unscaled transparent rows directly from the SVG sprite groups.
W,H=256,352
pixels=bytearray(W*H*4)
row=0
for i in range(1,5):
    for group in ET.parse(f'b-{i}.svg').getroot().findall('{*}g'):
        for rect in group:
            a=rect.attrib
            start=4*((row*32+int(a['y']))*W+int(a['x']))
            span=int(a['width'])
            pixels[start:start+4*span]=(bytes.fromhex(a['fill'][1:])+b'\xff')*span
        row+=1
assert row==11
data=b''.join(b'\0'+pixels[y:y+4*W] for y in range(0,len(pixels),W*4))
Path('b-atlas.png').write_bytes(b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',W,H,8,6,0,0,0))+chunk(b'IDAT',zlib.compress(data))+chunk(b'IEND',b''))
