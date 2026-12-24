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
m=(yy>=216+PY)&hole;
bot=(yy>=290+PY-20);m2=(yy>=270+PY)
a[m2]=f[m2];hole&=~m2
fl=(yy>=216+PY)&hole&(np.abs(xx-W/2)<240+44);a[fl]=f[fl];hole&=~fl
@njit(parallel=True,cache=True)
def best(a,known,src,py,px,r,H,W,wy,wx,srcok):
    y0,y1=max(r,py-wy),min(H-r,py+wy+1);x0,x1=max(r,px-wx),min(W-r,px+wx+1)
    n=y1-y0;bs=np.full(n,1<<60);bx=np.zeros(n,np.int64)
    for i in prange(n):
        y=y0+i
        for x in range(x0,x1):
            if not srcok[y,x]:continue
            s=abs(y-py)*90+abs(x-px)*4
            for u in range(-r,r+1):
                for v in range(-r,r+1):
                    p,q=py+u,px+v
                    if 0<=p<H and 0<=q<W and known[p,q]:
                        for c in range(3):
                            d=a[p,q,c]-a[y+u,x+v,c];s+=d*d
                if s>=bs[i]:break
            if s<bs[i]:bs[i]=s;bx[i]=x
    j=np.argmin(bs);return y0+j,bx[j]
r=4
known=~hole
bad=np.zeros((H,W),bool)
c=np.cumsum(np.cumsum(np.pad(hole.astype(int),((1,0),(1,0))),0),1)
srcok=np.zeros((H,W),bool)
srcok[r:H-r,r:W-r]=(c[2*r+1:,2*r+1:]-c[:-2*r-1,2*r+1:]-c[2*r+1:,:-2*r-1]+c[:-2*r-1,:-2*r-1])==0
conf=known.astype(float)
n=0
while not known.all():
    k=known;fr=~k&g(k,1)
    P=np.pad(conf,r);C=np.cumsum(np.cumsum(np.pad(P,((1,0),(1,0))),0),1)
    cf=(C[2*r+1:,2*r+1:]-C[:-2*r-1,2*r+1:]-C[2*r+1:,:-2*r-1]+C[:-2*r-1,:-2*r-1])/81
    L=(a.sum(2))*k;gx=np.zeros((H,W));gy=gx.copy()
    gx[:,1:-1]=np.abs(L[:,2:]-L[:,:-2])*(k[:,2:]&k[:,:-2]);gy[1:-1]=np.abs(L[2:]-L[:-2])*(k[2:]&k[:-2])
    e=gx+gy;e=np.maximum.reduce([np.roll(e,s,(0,1)) for s in((0,1),(0,-1),(1,0),(-1,0),(0,2),(0,-2))])
    pr=np.where(fr,cf*(e+40),-1);py,px=np.unravel_index(pr.argmax(),pr.shape)
    wy=16 if py>PY+110 else 60
    by,bx=best(a,known,None,py,px,r,H,W,wy,260,srcok)
    for u in range(-r,r+1):
        for v in range(-r,r+1):
            p,q=py+u,px+v
            if 0<=p<H and 0<=q<W and not known[p,q]:
                a[p,q]=a[by+u,bx+v];known[p,q]=1;conf[p,q]=cf[py,px]
    n+=1
print(n)
Image.fromarray(a.astype(np.uint8)).save('big0.png');None
Image.fromarray(a.astype(np.uint8)).resize((W*2,H*2),0).save('big0x3.png')
