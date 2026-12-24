"""T-161 · Cảnh trận mẫu pixel 480x270 theo ảnh C. Chạy: python3 scene.py [thư mục khung]. Mọi thứ nằm trên lưới texel, bảng 40 màu của ảnh C."""
import math, sys, os
import numpy as np
from PIL import Image, ImageDraw, ImageFont
W,H=480,270
hx=lambda s:np.array([int(s[i:i+2],16) for i in(0,2,4)],np.uint8)
P={k:hx(v) for k,v in dict(ink='291f3d',plum='432944',v0='55316c',v1='714194',v2='9360c1',v3='b68aed',pinkv='edb6ec',br0='603441',br1='885047',br2='ad6950',br3='d69861',sand='ebba78',lite='ffdc98',crm='fff0be',wht='fffdf0',yel='ffe454',gold='ffb525',org='f67436',red='d0493c',wine='9f3750',cor='ff7179',pch='ffb6a1',g0='153e40',g1='205942',g2='2b7950',g3='50963d',g4='80b533',g5='acd941',g6='d7ed5b',t0='118579',t1='2cc498',t2='80e9bc',t3='c7ffe1',sky='a8cde0').items()}
BG=np.asarray(Image.open('bg.png').convert('RGB'));SRC=np.asarray(Image.open('tran.png').convert('RGB'))
pal=np.unique(SRC.reshape(-1,3),axis=0).astype(int)
def lut(f,ban=()):
    t=f(pal.astype(float));d=((t[:,None]-pal[None])**2*[1,1.4,.9]).sum(2)
    for b in ban:d[:,(pal==P[b]).all(1)]+=1e6
    return pal[d.argmin(1)].astype(np.uint8)
key=lambda a:a[...,0].astype(int)*65536+a[...,1].astype(int)*256+a[...,2]
pk=key(pal);so=np.argsort(pk)
def remap(img,L,m=None):
    i=so[np.clip(np.searchsorted(pk[so],key(img)),0,len(pk)-1)]
    o=L[i]
    if m is None:img[:]=o
    else:img[m]=o[m]
DARK=lut(lambda c:c*[.66,.6,.74]+[8,0,16],('v1','v2','v3','pinkv','sky','v0'));LIT=lut(lambda c:c*.62+np.array([255,238,170])*.38)
z=np.load('owl_parts.npz');OB,OH=z['body'],z['head']
bm=np.load('bo.npy');FB=np.dstack([SRC,bm*255]).astype(np.uint8)[60:150,296:406].copy()   # gốc (296,60)
yy,xx=np.mgrid[0:H,0:W]
ease=lambda a,b,t:(lambda k:k*k*(3-2*k))(min(1,max(0,(t-a)/(b-a))))
hold=lambda a,b,c,d,t:ease(a,b,t)*(1-ease(c,d,t))
R=lambda i:(math.sin(i*127.1+3.3)*43758.5453)%1
def blit(f,s,x,y,flash=0):
    h,w=s.shape[:2];x0,y0,x1,y1=max(0,x),max(0,y),min(W,x+w),min(H,y+h)
    if x1<=x0 or y1<=y0:return
    q=s[y0-y:y1-y,x0-x:x1-x];m=q[...,3]>0
    f[y0:y1,x0:x1][m]=P['wht'] if flash else q[...,:3][m]
def poly(f,pts,col):
    im=Image.new('1',(W,H));ImageDraw.Draw(im).polygon([tuple(p) for p in pts],fill=1);f[np.asarray(im)]=col
def disc(f,x,y,r,col,ry=None):f[((xx-x)/max(r,.1))**2+((yy-y)/max(ry or r,.1))**2<=1]=col
def star(f,x,y,r,r2,n,a,col):poly(f,[(x+math.cos(a+i*math.pi/n)*(r if i%2==0 else r2),y+math.sin(a+i*math.pi/n)*(r if i%2==0 else r2)) for i in range(2*n)],col)
def spark(f,x,y,s,col='wht'):
    x,y=int(x),int(y)
    for i in range(-s,s+1):
        for p,q in((x+i,y),(x,y+i)):
            if 0<=p<W and 0<=q<H:f[q,p]=P[col] if abs(i)<s else P['yel']
# ---------- chữ
FT=[ImageFont.truetype(f'/tmp/pf/vt323/package/files/vt323-{s}-400-normal.woff2',16) for s in('latin','vietnamese','latin-ext')]
from functools import lru_cache
@lru_cache(None)
def gl(ch):
    best=None
    miss=[np.asarray(_g(F,'\uffff')) for F in FT]
    for F,m in zip(FT,miss):
        g=np.asarray(_g(F,ch))
        if ch==' ' or (g.any() and not np.array_equal(g,m)):return g
    raise SystemExit('thiếu chữ '+ch)
def _g(F,ch):
    im=Image.new('1',(8,20));d=ImageDraw.Draw(im);d.fontmode='1';d.text((0,3),ch,font=F,fill=1);return im
@lru_cache(None)
def glyph(ch,bold):
    """Chữ cách theo bề rộng thật; Đ, đ tự ghép vì bản đậm bị bít nét."""
    if ch==' ':return np.zeros((20,3),bool)
    g=gl({'Đ':'D','đ':'d','0':'O'}.get(ch,ch)).copy();g=np.pad(g,((0,0),(2,2)))
    if bold:g[:,1:]|=g[:,:-1].copy()
    if ch=='Đ':
        c=np.nonzero(g.any(0))[0][0];r=np.nonzero(g.any(1))[0];y=(r[0]+r[-1])//2;g[y,c-2 if bold else c-1:c+4]=1
    if ch=='đ':
        c=np.nonzero(g.any(0))[0][-1];y=np.nonzero(g.any(1))[0][0]+2;g[y,c-3:c+2]=1
    k=np.nonzero(g.any(0))[0];return g[:,k[0]:k[-1]+1]
def width(s,bold=False):return sum(glyph(c,bold).shape[1]+1 for c in s)
def text(f,x,y,s,col='wht',bold=False):
    for ch in s:
        g=glyph(ch,bold);h,w=g.shape;y0,y1=max(0,-y),max(0,min(h,H-y))
        if y1>y0 and x+w<=W:f[y+y0:y+y1,x:x+w][g[y0:y1]]=P[col]
        x+=w+1
    return x
def rtext(f,x,y,s,col='wht',bold=False):text(f,x-width(s,bold),y,s,col,bold)
# ---------- bảng
def panel(f,x,y,w,h,line='gold',fill='ink',inner='plum'):
    def oct_(o,c,col):
        u,v=xx-x-o,yy-y-o;ww,hh=w-2*o,h-2*o
        m=(u>=0)&(v>=0)&(u<ww)&(v<hh)&(u+v>=c)&(ww-1-u+v>=c)&(u+hh-1-v>=c)&(ww-1-u+hh-1-v>=c);f[m]=P[col]
    oct_(0,5,'ink');oct_(1,5,line);oct_(2,5,'ink');oct_(3,4,inner);oct_(4,4,fill)
def bar(f,x,y,w,k,g):
    f[y:y+7,x:x+w]=P['g0'];f[y+1:y+6,x+1:x+w-1]=P['plum']
    n=round((w-2)*k);n2=round((w-2)*g);c=('g6','g5','g4','g4','g3') if k>.5 else ('crm','yel','gold','gold','org') if k>.22 else ('pch','cor','red','red','wine')
    if n2>n:f[y+1:y+6,x+1+n:x+1+n2]=P['wht']
    for i in range(5):f[y+1+i,x+1:x+1+n]=P[c[i]]
tiles=[SRC[209:237,175+29*i:203+29*i] for i in range(3)]
claw=SRC[207:228,274:294].copy();swp=SRC[242:257,183:200].copy()
def icon(f,s,x,y,bg):
    s=s[:max(0,H-y)]
    if not len(s):return
    m=~(s==P[bg]).all(2);f[y:y+s.shape[0],x:x+s.shape[1]][m]=s[m]
def hud(f,o,menu,msg,intent):
    dx=0
    panel(f,312,7,160,37,'cor');text(f,322,7,'Bọ Đèn','wht',True);rtext(f,463,7,'Cấp 1','yel')
    text(f,322,21,'HP','crm');bar(f,339,29,86,o['fh']/32,o['fg']/32);rtext(f,463,21,f"{round(o['fh'])}/32")
    if intent:
        q=round(24*(1-intent));ww=width('Sắp dùng ')+width(o['next'])+width(', '+o['dmg'])+44;px=472-ww;panel(f,px,43-q//3,ww,24,'pch','wine','red')
        y=43-q//3;star(f,px+15,y+11.5,8,8,2,0,P['yel']);f[y+7:y+13,px+14:px+16]=P['wine'];f[y+14:y+16,px+14:px+16]=P['wine']
        e=text(f,px+29,y,'Sắp dùng ');e=text(f,e,y,o['next'],'yel');text(f,e,y,', '+o['dmg'])
    panel(f,9,212,166,50,'gold');star(f,23,224.5,7,2.5,4,0,P['gold']);spark(f,23,224,2,'crm')
    text(f,34,212,'Cú La Bàn','wht',True);rtext(f,166,212,'Cấp 2','yel')
    text(f,18,227,'HP','crm');bar(f,35,235,92,o['oh']/42,o['og']/42);rtext(f,166,227,f"{round(o['oh'])}/42")
    text(f,18,241,'Tập trung','crm')
    for i in range(2):star(f,88+i*14,252,5.5,5.5,2,0,P['t0']);star(f,88+i*14,252,4,4,2,0,P['t1'] if i<o['foc'] else P['plum']);
    for i in range(o['foc']):f[250:252,87+i*14:89+i*14]=P['t3']
    s=round((1-menu)*62)
    if s<60:
        for i,t in enumerate(tiles):blit(f,np.dstack([t,np.full(t.shape[:2],255,np.uint8)]),182+i*29,233+s)
        y=232+s
        on=o['press'];panel(f,276,y,96,30,'crm','gold' if on else 'yel','gold');icon(f,claw,284,y+4,'yel');text(f,309,y+3,'Ra chiêu','ink',True)
        panel(f,377,y,95,30,'gold');icon(f,swp,386,y+7,'ink');text(f,410,y+3,'Đổi pet','wht',True)
        p=round(abs(math.sin(o['t']*5))*2);poly(f,[(268-p,y+9),(274-p,y+15),(268-p,y+21)],P['ink']);poly(f,[(269-p,y+11),(272-p,y+15),(269-p,y+19)],P['wht'])
    if msg:
        w=sum(width(a) for a,_ in msg)+26;x0=472-w;panel(f,x0,232,w,30,'crm');e=x0+13
        for a,c in msg:e=text(f,e,235,a,c)
# ---------- pet
def owl(t,a,hurt):
    """a: vươn cánh (-1..1)."""
    fl=math.sin(t*5.6);out=np.zeros((190,260,4),np.uint8);oy,ox=46,20
    amp=fl*6-a*30+hurt*10
    h,w=OB.shape[:2]
    for x in range(w):
        d=max(0,abs(x-109)-34)/74
        dy=round(amp*d**1.25)
        nx=109+math.copysign(max(0,abs(x-109)-abs(a)*d*d*9),x-109)
        c=OB[:,x];m=c[:,3]>0
        ys=np.nonzero(m)[0]+oy+dy;out[ys,int(round(nx))+ox]=c[m]
    b=round(-fl*1.6-a*3)
    hy=round(math.sin(t*5.6-.9)*1.4)-round(a*4)+round(hurt*4);hd=round(a*2-hurt*3)
    c=OH;m=c[...,3]>0;ys,xs=np.nonzero(m);out[ys+oy+hy,xs+ox+hd]=c[m]
    return out,(-ox,-oy+b)
def bug(t,a,hurt,blink):
    s=FB.copy();out=np.zeros((110,130,4),np.uint8)
    if blink or hurt>.35:
        for x0 in(319,335):
            s[105-60:115-60,x0-296:x0+11-296,:3]=P['wht'];s[111-60,x0+1-296:x0+10-296,:3]=P['ink'];s[110-60,[x0+1-296,x0+9-296],:3]=P['ink']
    fl=math.sin(t*38);h,w=s.shape[:2]
    for y in range(h):
        Y=y+60;sway=round(math.sin(t*4+1)*1.2*(Y-122)/12) if Y>123 else 0
        for x in range(w):
            if s[y,x,3]==0:continue
            X=x+296;dy=0
            if X>364 and 92<Y<122:dy=round(fl*2.6*(X-364)/34)
            if X>364 and Y<=92 and ((X-381)**2+(Y-83)**2<190):dy=round(math.sin(t*4)*1.5)
            if X<360 and Y<92:dy=round(math.sin(t*4+2)*.8*(92-Y)/14)
            out[y+8+dy,x+8+sway]=s[y,x]
    # vá khe do cánh rung
    A=out[...,3]>0
    for k in(1,-1):
        g=~A&np.roll(A,k,0)&np.roll(A,-k,0);out[g]=np.roll(out,k,0)[g];A|=g
    return out,(-8,-8)
def ring(f,x,y,r,k,col,sq=1.):
    d=np.sqrt((xx-x)**2+((yy-y)/sq)**2);f[(d<=r)&(d>r-k)]=P[col]
def needle(f,x,y,s,a):
    c,sn=math.cos(a),math.sin(a);Q=lambda u,v:(x+u*c-v*sn,y+u*sn+v*c)
    L,B=22*s,5.5*s
    poly(f,[Q(L+2.5,0),Q(0,B+2.2),Q(-L-2.5,0),Q(0,-B-2.2)],P['ink'])
    poly(f,[Q(L,0),Q(0,B),Q(0,-B)],P['gold']);poly(f,[Q(L,0),Q(0,-B),Q(0,0)],P['crm'])
    poly(f,[Q(-L,0),Q(0,B),Q(0,-B)],P['red']);poly(f,[Q(-L,0),Q(0,-B),Q(0,0)],P['org']);disc(f,x,y,1.6*s+.6,P['wht'])
def burst(f,x,y,q,big,cols):
    if q<0 or q>.42:return
    k=q/.42
    if q<.2:
        r=big*(.55+1.1*(1-(1-q/.2)**2));n=int(q*25)
        for i,(m,c) in enumerate(((1.12,'ink'),(1,cols[0]),(.74,cols[1]),(.46,'wht'))):star(f,x,y,r*m,r*m*.46,7,n*.4,P[c])
    ring(f,x,y,big*(1+2.1*k),max(1,4*(1-k)),cols[1])
    for i in range(16):
        a=i*.393+R(i);d=big*(.6+k*(1.6+R(i+9)*1.6));s=max(1,round(4*(1-k)))
        X,Y=int(x+math.cos(a)*d),int(y+math.sin(a)*d+k*k*18)
        if 0<=X<W-4 and 0<=Y<H-4:f[Y:Y+s,X:X+s]=P[cols[i%2]]
DG={}
def number(f,x,y,s,age,col='wht'):
    if not 0<=age<1:return
    y=round(y-14*ease(0,.35,age)+(6*ease(.35,.5,age)*(1-ease(.5,.6,age))));k=3 if age<.07 else 2
    m=np.zeros((H,W),bool);X=x-len(s)*4*k
    for ch in s:
        g=glyph(ch,True);g=np.pad(g,((0,0),(0,1)));g=np.kron(g,np.ones((k,k),bool));h,w=g.shape
        a,b=max(0,y),max(0,X);m[a:y+h,b:X+w]|=g[a-y:,b-X:];X+=w
    o=m.copy()
    for _ in range(2):
        r=o.copy();r[1:]|=o[:-1];r[:-1]|=o[1:];r[:,1:]|=o[:,:-1];r[:,:-1]|=o[:,1:];o=r
    if age>.85 and int(age*40)%2:return
    f[o]=P['ink'];f[m]=P[col];lo=m&(yy>y+12*k);f[lo]=P['yel' if col=='wht' else col]
# ---------- diễn
T0,HIT1,T1,HIT2,END=1.5,3.25,4.35,5.75,7.6
def frame(t):
    f=BG.copy()
    # thác chảy ngược lên
    r=f[46:98,237:263];k=int(t*42)%52;f[46:98,237:263]=np.roll(r,-k,0)
    for i,(x,y) in enumerate(((181,62),(266,59))):
        d=(xx-x)**2+(yy-y)**2;q=11+2.2*math.sin(t*3+i*2);remap(f,LIT,(d<q*q)&((d<(q-3)**2)|((xx+yy)%2==0)))
    for i in range(12):
        x=int(R(i)*W+math.sin(t+i)*3);y=int(214-((R(i+40)*190+t*(16+R(i+7)*18))%200))
        if 3<x<W-3 and 1<y<H-7:f[y+3:y+6,x]=P['t3'];f[y:y+3,x-1:x+2]=P['wht'];f[y+1:y+3,x+1]=P['sky'];f[y+2,x]=P['t2']
    dim=max(hold(T0+.3,T0+.45,HIT1-.02,HIT1+.02,t),hold(T1+.15,T1+.3,HIT2-.02,HIT2+.02,t))
    if dim>.5:remap(f,DARK)
    a=ease(T0+.25,T0+.7,t)*(1-ease(HIT1-.38,HIT1-.2,t))-hold(HIT1-.36,HIT1-.2,HIT1,HIT1+.35,t)*.7
    fa=hold(T1+.15,T1+.6,HIT2-.25,HIT2+.3,t)
    hO=0 if t<HIT2 else 1-ease(HIT2+.1,HIT2+.55,t);hF=0 if t<HIT1 else 1-ease(HIT1+.12,HIT1+.6,t)
    fy=round(math.sin(t*3.1)*2.4)-round(fa*4)-round(hF*7);fx=round(hF*13)+(round(math.sin(t*75)*2) if hF>.5 else 0)
    ox=-round(hO*11)+round(hold(HIT1-.36,HIT1-.2,HIT1,HIT1+.4,t)*12)+(round(math.sin(t*75)*2) if hO>.5 else 0)
    for x,y,rx,c in((122+ox,201,56,'br2'),(122+ox,201,38,'br1'),(348+fx,151,34,'br2'),(348+fx,151,22,'br1')):
        w_=rx*(1-(.06*math.sin(t*(5.6 if x<250 else 3.1))));f[((xx-x)/w_)**2+((yy-y)/(rx*.1))**2<=1]=P[c]
    s,(dx,dy)=bug(t,fa,hF,(t%2.9)<.12);blit(f,s,296+dx+fx,60+dy+fy,flash=HIT1<=t<HIT1+.08)
    lx,ly=381+fx,83+fy
    # Bọ Đèn: tụ sáng rồi bắn tia
    ch=hold(T1+.2,T1+.7,HIT2-.05,HIT2+.25,t)
    d=(xx-lx)**2+(yy-ly)**2;q=17+2*math.sin(t*4)+ch*12;remap(f,LIT,(d<q*q)&(d>140)&((xx+yy)%2==0))
    if ch>.05:
        for i in range(18):
            u=((t*1.9+R(i))%1);an=R(i+5)*6.28+t;D=(1-u)*62;x,y=int(lx+math.cos(an)*D),int(ly+math.sin(an)*D);n=1+(u<.5)
            if 0<=x<W-2 and 0<=y<H-2 and t<HIT2:f[y:y+n,x:x+n]=P['yel' if i%2 else 'wht']
        n=int(t*18)
        star(f,lx,ly,27*ch,6*ch,4,n*.5,P['org']);star(f,lx,ly,20*ch,6*ch,4,n*.5+.4,P['yel']);disc(f,lx,ly,8*ch+(n%2),P['wht'])
    s,(dx,dy)=owl(t,a,hO);blit(f,s,10+dx+ox,80+dy,flash=HIT2<=t<HIT2+.05)
    # tia đèn (trước Cú vì nhắm vào lưng ta)
    if HIT2-.14<=t<HIT2+.3:
        k=ease(HIT2-.14,HIT2-.01,t);e=ease(HIT2+.12,HIT2+.3,t);tx,ty=150,142
        x1,y1=lx+(tx-lx)*k,ly+(ty-ly)*k;x0,y0=lx+(tx-lx)*e*.9,ly+(ty-ly)*e*.9;L=math.hypot(x1-x0,y1-y0)
        if L>2:
            ux,uy=(x1-x0)/L,(y1-y0)/L;u=(xx-x0)*ux+(yy-y0)*uy;v=np.abs(-(xx-x0)*uy+(yy-y0)*ux)
            wb=(8.5+1.6*np.sin(u*.32-t*60))*(1-e*.75);on=(u>=0)&(u<=L)
            for m,c in((1.22,'ink'),(1,'org'),(.72,'gold'),(.5,'yel'),(.3,'wht')):f[on&(v<=wb*m)]=P[c]
            disc(f,lx,ly,11*(1-e),P['yel']);disc(f,lx,ly,8*(1-e),P['wht'])
    # Kim Xoáy
    if T0+.3<=t<HIT1:
        sx,sy=214,108;g=ease(T0+.3,T0+.85,t);fl=min(1,max(0,(t-(HIT1-.3))/.3))**1.6;tx,ty=345,104
        X=lambda q:sx+(tx-sx)*q;Y=lambda q:sy+(ty-sy)*q-math.sin(q*3.14)*9
        x,y=X(fl),Y(fl);an=t*7+g*g*(t-T0)*9
        if fl==0:
            for i in range(16):
                u=((t*1.7+R(i+20))%1);b=R(i+3)*6.28-t*2;D=(1-u)*48;p,q=int(x+math.cos(b)*D),int(y+math.sin(b)*D);n=1+(u<.6)
                if 0<=p<W-2 and 0<=q<H-2:f[q:q+n,p:p+n]=P[('yel','wht','org')[i%3]]
        else:
            for i in range(7,0,-1):
                q=max(0,fl-i*.06);star(f,X(q),Y(q),15-i*1.6,5,3,an-i*.5,P['org' if i%2 else 'gold'])
        rr=25*g
        ring(f,x,y,rr+1.5,5.5*g+1,'ink');ring(f,x,y,rr,3.4*g,'gold');m=((xx-x)**2+(yy-y)**2<=rr*rr)&((xx-x)**2+(yy-y)**2>(rr-1.6)**2)&(xx-x+yy-y<0);f[m]=P['crm']
        for i in range(4):b=i*math.pi/2;star(f,x+math.cos(b)*rr,y+math.sin(b)*rr,4.5*g,2*g,2,b,P['yel'])
        needle(f,x,y,g*.95,an)
    burst(f,345+fx,106+fy,t-HIT1,21,('org','yel'));burst(f,146+ox,140,t-HIT2,24,('org','yel'))
    if t>HIT1:number(f,296,84,'-15',t-HIT1)
    if t>HIT2:number(f,150,66,'-10',t-HIT2,'pch')
    for i in range(9):
        x=int((R(i+60)*W+t*(9+R(i)*13)+math.sin(t*1.6+i)*7)%W);y=int((R(i+70)*230+t*(11+R(i+4)*13))%230);c=('cor','pch','org','yel','g5')[i%5]
        if x<W-4 and y<H-3:
            if int(t*4+i)%2:f[y,x:x+3]=P[c];f[y+1,x+1:x+4]=P[c]
            else:f[y,x+1:x+3]=P[c];f[y+1,x:x+2]=P[c]
    for hh in(HIT1,HIT2):
        if hh<=t<hh+.3:
            k=1-(t-hh)/.3;f=np.roll(f,(round(math.sin(t*90)*3*k),round(math.cos(t*77)*4*k)),(0,1))
    o=dict(t=t,press=T0-.12<=t<T0+.05,foc=1 if t<T0+.3 else 0)
    o['fh']=32-15*ease(HIT1,HIT1+.45,t);o['fg']=32-15*ease(HIT1+.35,HIT1+.8,t)
    o['oh']=42-10*ease(HIT2,HIT2+.4,t);o['og']=42-10*ease(HIT2+.35,HIT2+.8,t)
    o['next'],o['dmg']=('Tia Đèn','sát thương 10') if t<HIT2+.6 else ('Tia Đèn','sát thương 10')
    menu=max(1-ease(T0,T0+.22,t),ease(END-.95,END-.7,t))
    msg=[('Cú La Bàn dùng ','wht'),('Kim Xoáy','yel')] if T0+.25<t<T1-.05 else [('Bọ Đèn dùng ','wht'),('Tia Đèn','yel')] if T1+.05<t<END-1 else None
    hud(f,o,menu,msg,1-hold(T1+.05,T1+.2,END-1,END-.8,t))
    return f
if __name__=='__main__':
    if sys.argv[1]=='s':
        ts=[float(x) for x in sys.argv[2:]];o=Image.new('RGB',(960*2,540*((len(ts)+1)//2)))
        for i,t in enumerate(ts):o.paste(Image.fromarray(frame(t)).resize((960,540),0),(i%2*960,i//2*540))
        o.save('t.png')
    else:
        i0,n,out=int(sys.argv[2]),int(sys.argv[3]),sys.argv[1];N=int(END*25);os.makedirs(out,exist_ok=True)
        for i in range(i0,N,n):Image.fromarray(frame(i/25)).save(f'{out}/{i:04d}.png')
