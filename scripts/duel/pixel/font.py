"""Chữ pixel của trận: lấy nét từng chữ VT323 16 px (SIL OFL 1.1), cho bề rộng theo chữ, vẽ lại Đ đ, thêm bản đậm. Ra hai file woff2 'DCVG Pixel'."""
import sys,json
import numpy as np
from PIL import Image,ImageDraw,ImageFont
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
OUT=sys.argv[1];D=sys.argv[2]
F=[ImageFont.truetype(f'{D}/vt323-{s}-400-normal.woff2',16) for s in('latin','vietnamese','latin-ext')]
def draw(f,ch):
    im=Image.new('1',(12,24));d=ImageDraw.Draw(im);d.fontmode='1';d.text((2,18),ch,font=f,fill=1,anchor='ls');return np.asarray(im).copy()
miss=[draw(f,'\uffff') for f in F]
def raw(ch):
    for f,m in zip(F,miss):
        g=draw(f,ch)
        if g.any() and not np.array_equal(g,m):return g
VN='àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵ'
chars=[chr(c) for c in range(33,127)]+list(VN+VN.upper()+'Đđ·–—‘’“”…×°')
# chữ số đậm vẽ tay, vì làm đậm tự động bít hết lỗ của 6 và 9
SO={'0': ['.####.', '##..##', '##..##', '##..##', '##..##', '##..##', '##..##', '##..##', '##..##', '.####.'],
    '1': ['..##..', '.###..', '####..', '..##..', '..##..', '..##..', '..##..', '..##..', '..##..', '######'],
    '2': ['.####.', '##..##', '....##', '....##', '...##.', '..##..', '.##...', '##....', '##....', '######'],
    '3': ['.####.', '##..##', '....##', '....##', '..###.', '....##', '....##', '....##', '##..##', '.####.'],
    '4': ['...##.', '..###.', '.####.', '##.##.', '##.##.', '##.##.', '######', '...##.', '...##.', '...##.'],
    '5': ['######', '##....', '##....', '#####.', '....##', '....##', '....##', '....##', '##..##', '.####.'],
    '6': ['.####.', '##..##', '##....', '##....', '#####.', '##..##', '##..##', '##..##', '##..##', '.####.'],
    '7': ['######', '....##', '....##', '...##.', '...##.', '..##..', '..##..', '.##...', '.##...', '.##...'],
    '8': ['.####.', '##..##', '##..##', '##..##', '.####.', '##..##', '##..##', '##..##', '##..##', '.####.'],
    '9': ['.####.', '##..##', '##..##', '##..##', '##..##', '.#####', '....##', '....##', '##..##', '.####.']}
def glyph(ch,bold):
    if bold and ch in SO:
        g=np.zeros((24,6),bool);g[8:18]=np.array([[c=='#' for c in r] for r in SO[ch]]);return g
    g=raw({'Đ':'D','đ':'d','0':'O'}.get(ch,ch))
    if g is None:print('thiếu',ch);return None
    if ch=='c':   # c gốc đọc nhầm thành e: lấy o rồi mở hẳn bên phải
        g=raw('o').copy();r=np.nonzero(g.any(1))[0];k=np.nonzero(g.any(0))[0];g[r[0]+2:r[-1]-1,(k[0]+k[-1])//2+1:]=0
    if ch=='8':   # 8 gốc đọc nhầm thành 9
        g=raw('O').copy();r=np.nonzero(g.any(1))[0];k=np.nonzero(g.any(0))[0];m=(r[0]+r[-1])//2;g[m,k[0]:k[-1]+1]=1;g[m,[k[0],k[-1]]]=0
    g=np.pad(g,((0,0),(3,3)))
    if bold:g[:,1:]|=g[:,:-1].copy()
    if ch=='Đ':
        c=np.nonzero(g.any(0))[0][0];r=np.nonzero(g.any(1))[0];g[(r[0]+r[-1])//2,c-(2 if bold else 1):c+4]=1
    if ch=='đ':
        c=np.nonzero(g.any(0))[0][-1];y=np.nonzero(g.any(1))[0][0]+2;g[y,c-3:c+2]=1
    if bold and ch in 'NMmR':   # bản đậm của bốn chữ này bị bít nét, vẽ lại rộng hơn
        r=np.nonzero(g.any(1))[0];a,b=r[0],r[-1]+1;w=8 if ch=='m' else 7;g=np.zeros((24,w),bool);g[a:b,[0,1,w-2,w-1]]=1
        if ch=='R':
            g[a:b,5:]=0;h=(a+b)//2;g[a,2:5]=1;g[a+1:h-1,4:6]=1;g[h-1,2:5]=1;g[h,3:5]=1;g[h+1:h+3,4:6]=1;g[h+3:b,5:7]=1
        if ch=='N':
            for i in range(6):g[a+1+i:a+3+i,2+i//2]=1
        if ch=='M':
            for x,i in((2,1),(3,3),(4,1)):g[a+i:a+i+3,x]=1
        if ch=='m':g[a:b,3:5]=1;g[a,:7]=1;g[a,7]=0
    k=np.nonzero(g.any(0))[0];return g[:,k[0]:k[-1]+1]
for bold in(0,1):
    order=['.notdef','space'];cmap={32:'space',160:'space'};gl={};adv={'.notdef':(600,0),'space':(400,0)}
    e=TTGlyphPen(None);gl['.notdef']=e.glyph();gl['space']=TTGlyphPen(None).glyph()
    for ch in chars:
        g=glyph(ch,bold)
        if g is None:continue
        n='u%04X'%ord(ch);pen=TTGlyphPen(None)
        for y in range(24):   # gộp mỗi hàng thành các thanh ngang
            x=0
            while x<g.shape[1]:
                if g[y,x]:
                    x1=x
                    while x1<g.shape[1] and g[y,x1]:x1+=1
                    t,b=(18-y)*100,(17-y)*100
                    pen.moveTo((x*100,b));pen.lineTo((x*100,t));pen.lineTo((x1*100,t));pen.lineTo((x1*100,b));pen.closePath();x=x1
                x+=1
        order.append(n);cmap[ord(ch)]=n;gl[n]=pen.glyph();adv[n]=(g.shape[1]*100+100,0)
    fb=FontBuilder(1600,isTTF=True);fb.setupGlyphOrder(order);fb.setupCharacterMap(cmap);fb.setupGlyf(gl)
    for n in order:adv[n]=(adv[n][0],getattr(fb.font['glyf'][n],'xMin',0) or 0)
    fb.setupHorizontalMetrics(adv);fb.setupHorizontalHeader(ascent=1200,descent=-400)
    st='Bold' if bold else 'Regular'
    fb.setupNameTable(dict(familyName='DCVG Pixel',styleName=st,copyright='Based on VT323, Copyright 2011, The VT323 Project Authors (peter.hull@oikoi.com)',licenseDescription='SIL Open Font License, Version 1.1',licenseInfoURL='https://openfontlicense.org'))
    fb.setupOS2(sTypoAscender=1200,sTypoDescender=-400,sTypoLineGap=0,usWinAscent=1600,usWinDescent=400,usWeightClass=700 if bold else 400);fb.setupPost()
    fb.font.flavor='woff2';fb.save(f'{OUT}/dcvg-pixel-{700 if bold else 400}.woff2')
