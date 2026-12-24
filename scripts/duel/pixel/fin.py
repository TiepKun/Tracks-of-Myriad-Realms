import numpy as np, sys
from PIL import Image
from numba import njit, prange
src0=np.asarray(Image.open('bg.png').convert('RGB')).astype(np.int64)
PX,PY=104,57;H,W=270+2*PY,480+2*PX
a=np.zeros((H,W,3),np.int64);a[PY:PY+270,PX:PX+480]=src0
yy,xx=np.mgrid[0:H,0:W];hole=np.ones((H,W),bool);hole[PY:PY+270,PX:PX+480]=0
def g(m,n):
    for _ in range(n):
        r=m.copy();r[1:]|=m[:-1];r[:-1]|=m[1:];r[:,1:]|=m[:,:-1];r[:,:-1]|=m[:,1:];m=r
    return m
# nền gạch phía dưới tự vẽ, không vá
rng=np.random.default_rng(5);c=lambda t:tuple(int(t[i:i+2],16) for i in(0,2,4))
L,M,D,HI=map(c,('ffdc98','ebba78','d69861','fff0be'))
rows=[212+PY-4+0,216+PY,248+PY,290+PY,340+PY];VX,VY=236+PX,60+PY
f=np.zeros_like(a);f[:]=L
for r in range(4):
    y0,y1=rows[r],rows[r+1];n=9
    js=[(-n+i*1.95+(r%2)*.9)/2*1.0 for i in range(n+2)]
    X=lambda j,y:VX+j*.62*(y-VY)
    for i in range(len(js)-1):
        m=(yy>=y0)&(yy<y1)&(xx>=X(js[i],yy))&(xx<X(js[i+1],yy))
        if rng.random()<.3:f[m]=M
    for j in js:
        for y in range(y0,min(y1,H)):
            x=int(X(j,y))
            if 0<=x<W-1:f[y,x]=D;f[y,x+1]=HI if (y//3)%3 else L
    f[y0]=D;f[y0+1]=HI

b=np.asarray(Image.open('big0.png').convert('RGB')).astype(np.int64).copy()
b[0]=b[2];b[1]=b[2];blk=(b.sum(2)==0);b[blk]=np.roll(b,-3,0)[blk]
q=yy>=216+PY;b[q]=f[q]
for _ in range(70):
    y=int(rng.integers(220+PY,H-3));x=int(rng.integers(4,W-20));w=int(rng.integers(4,12));b[y,x:x+w]=M if tuple(b[y,x])==L else b[y,x]
out=b.astype(np.uint8);Image.fromarray(out).save('nen-ngoai.png')
MAP=dict(zip('153e40 205942 2b7950 50963d 80b533 acd941 d7ed5b f6f89f'.split(),'291f3d 432944 55316c 714194 9360c1 b68aed edb6ec ffb6a1'.split()))
MAP.update(dict(zip('83c38c b3db91 e1f3bb fffdf0 ffefca'.split(),'603441 9f3750 ff7179 ffb6a1 ff7179'.split())))
MAP.update(dict(zip('80e9bc c7ffe1 2cc498 118579 a8cde0'.split(),'ff7179 ffb6a1 9f3750 55316c edb6ec'.split())))
MAP.update(dict(zip('ffdc98 ebba78 d69861 fff0be'.split(),'885047 714194 432944 ad6950'.split())))
MAP.update(dict(zip('885047 ad6950 603441 432944'.split(),'432944 603441 291f3d 291f3d'.split())))
h=lambda t:np.array([int(t[i:i+2],16) for i in(0,2,4)],np.uint8)
def cave(x):
    o=x.copy()
    for a_,c_ in MAP.items():o[(x==h(a_)).all(2)]=h(c_)
    fl=yy>=118+PY
    F=dict(zip('ffdc98 ebba78 d69861 fff0be ad6950 885047'.split(),'885047 603441 432944 ad6950 432944 291f3d'.split()))
    for a_,c_ in F.items():o[fl&(x==h(a_)).all(2)]=h(c_)
    return o
k=cave(out)
# lam nổi vòng la bàn dưới sàn bằng nét hồng sáng
Image.fromarray(k).save('nen-hang.png');Image.fromarray(k).resize((W*2,H*2),0).save('t.png')
