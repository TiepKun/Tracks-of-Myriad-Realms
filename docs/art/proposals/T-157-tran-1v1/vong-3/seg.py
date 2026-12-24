import numpy as np
from PIL import Image
from collections import deque
a=np.asarray(Image.open('tran.png')).astype(int);H,W,_=a.shape
h=lambda s:np.array([int(s[i:i+2],16) for i in(0,2,4)])
is_=lambda s:(a==h(s)).all(2)
INK=is_('291f3d');DG=is_('153e40')
def seg(box,wall,seeds):
    x0,y0,x1,y1=box
    out=np.zeros((H,W),bool);q=deque()
    for x in range(x0,x1):
        for y in(y0,y1-1):q.append((y,x))
    for y in range(y0,y1):
        for x in(x0,x1-1):q.append((y,x))
    q=deque([p for p in q if not wall[p]])
    for p in q:out[p]=1
    while q:
        y,x=q.popleft()
        for u,v in((y+1,x),(y-1,x),(y,x+1),(y,x-1)):
            if y0<=u<y1 and x0<=v<x1 and not out[u,v] and not wall[u,v]:out[u,v]=1;q.append((u,v))
    m=np.zeros((H,W),bool);m[y0:y1,x0:x1]=~out[y0:y1,x0:x1]
    k=np.zeros_like(m);q=deque(seeds)
    for s in seeds:k[s]=1
    while q:
        y,x=q.popleft()
        for u in(-1,0,1):
            for v in(-1,0,1):
                p=(y+u,x+v)
                if 0<=p[0]<H and 0<=p[1]<W and m[p] and not k[p]:k[p]=1;q.append(p)
    return k
if __name__=='__main__':
    yy,xx=np.mgrid[0:H,0:W]
    pur=INK|is_('55316c')|is_('714194')|is_('9360c1')|is_('b68aed')|is_('ffb525')&(xx>70)&(yy>120)|is_('603441')&(yy>125)
    # khe hở quanh ria vàng ở đuôi và cổ
    owl=seg((11,82,228,200),pur,[(125,110)])
    bo=seg((300,68,402,140),INK|DG|is_('603441')&((yy>120)|(xx>366)),[(108,330)])
    np.save('owl.npy',owl);np.save('bo.npy',bo)
    for n,m,b in(('owl',owl,(10,80,228,200)),('bo',bo,(300,68,402,142))):
        o=np.dstack([a,np.full((H,W),255)]).astype(np.uint8);o[~m]=(255,0,255,255)
        Image.fromarray(o).crop(b).resize(((b[2]-b[0])*7,(b[3]-b[1])*7),0).convert('RGB').save(n+'_m.png')
