import numpy as np, sys
from PIL import Image
from numba import njit, prange
a=np.asarray(Image.open('tran.png')).astype(np.int64);H,W,_=a.shape
owl,bo=np.load('owl.npy'),np.load('bo.npy')
yy,xx=np.mgrid[0:H,0:W]
def g(m,n):
    for _ in range(n):
        r=m.copy();r[1:]|=m[:-1];r[:-1]|=m[1:];r[:,1:]|=m[:,:-1];r[:,:-1]|=m[:,1:];m=r
    return m
R=lambda x0,y0,x1,y1:(xx>=x0)&(xx<x1)&(yy>=y0)&(yy<y1)
hole=g(owl,2)|g(bo,2)|R(130,85,175,160)
hole|=((xx-122)/62)**2+((yy-201)/9)**2<1      # bóng cú
hole|=((xx-348)/38)**2+((yy-151)/8)**2<1      # bóng bọ
hole|=R(310,5,472,45)|R(276,42,470,68)
hole|=R(8,213,170,262)|R(173,208,262,264)|R(260,203,472,263)
hole|=R(394,70,406,95)|R(365,70,373,80)|R(160,140,176,180)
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
    wy=14 if py>120 else 34
    by,bx=best(a,known,None,py,px,r,H,W,wy,480,srcok)
    for u in range(-r,r+1):
        for v in range(-r,r+1):
            p,q=py+u,px+v
            if 0<=p<H and 0<=q<W and not known[p,q]:
                a[p,q]=a[by+u,bx+v];known[p,q]=1;conf[p,q]=cf[py,px]
    n+=1
print(n)
Image.fromarray(a.astype(np.uint8)).save('bg0.png');np.save('hole.npy',hole)
Image.fromarray(a.astype(np.uint8)).resize((1440,810),0).save('bg0x3.png')
