import json,sys
import numpy as np
from PIL import Image
SS=8
hx=lambda s:[int(s[i:i+2],16) for i in(0,2,4)]
SRC=np.asarray(Image.open('tran.png').convert('RGB'));pal=np.unique(np.vstack([SRC.reshape(-1,3),[hx('f0555a')]]),axis=0).astype(float)
INK=np.array(hx('291f3d'))
def lab(c):
    c=c/255.;c=np.where(c>.04045,((c+.055)/1.055)**2.4,c/12.92)
    m=np.array([[.4122,.5363,.0514],[.2119,.6807,.1074],[.0883,.2817,.63]]);l=np.cbrt(c@m.T)
    n=np.array([[.2105,.7936,-.0041],[1.978,-2.4286,.4506],[.0259,.7828,-.8087]]);return (l@n.T)*[1,2.,2.]
PL=lab(pal);ID={tuple(map(int,p)):i for i,p in enumerate(pal)}
dark=np.array([ID[tuple(hx(h))] for h in('291f3d','153e40','432944')])
def cells(f):
    a=np.asarray(Image.open(f).convert('RGBA'));H,W=a.shape[0]//SS,a.shape[1]//SS
    rgb=a[...,:3].reshape(-1,3);u,inv=np.unique(rgb,axis=0,return_inverse=True)
    L=lab(u.astype(float));ix=np.concatenate([((L[i:i+4096,None]-PL[None])**2).sum(2).argmin(1) for i in range(0,len(L),4096)])
    q=ix[inv.ravel()].reshape(a.shape[:2]);al=a[...,3]>110
    cnt=np.zeros((H,W,len(pal)));B=lambda m:m.reshape(H,SS,W,SS).sum((1,3))
    for i in np.unique(q[al]):cnt[...,i]=B(al&(q==i))
    cov=B(al);wt=np.ones(len(pal));wt[dark]=1.35
    return (cnt*wt).argmax(2),cov>=SS*SS*.5
def clean(ix,m):
    H,W=ix.shape;o=ix.copy()
    for y in range(H):
        for x in range(W):
            if not m[y,x]:continue
            n=[ix[v,u] for v in range(max(0,y-1),min(H,y+2)) for u in range(max(0,x-1),min(W,x+2)) if m[v,u] and (v,u)!=(y,x)]
            if n and ix[y,x] not in n:o[y,x]=max(set(n),key=n.count)
    return o
def grow(m):
    r=m.copy();r[1:]|=m[:-1];r[:-1]|=m[1:];r[:,1:]|=m[:,:-1];r[:,:-1]|=m[:,1:];return r
def part(f):
    ix,m=cells(f);ix=clean(ix,m)
    # viền ngoài: texel ở mép mà chưa tối thì chuyển thành mực
    e=m&grow(~m);isd=np.isin(ix,dark);out=grow(m)&~m
    ix2=ix.copy();need=out&grow(e&~isd);m2=m|need;ix2[need]=ID[tuple(hx('291f3d'))]
    return np.dstack([pal[ix2].astype(np.uint8),m2.astype(np.uint8)*255])
def compose(parts):
    x0=min(p['X'] for p in parts);y0=min(p['Y'] for p in parts);x1=max(p['X']+p['a'].shape[1] for p in parts);y1=max(p['Y']+p['a'].shape[0] for p in parts)
    c=Image.new('RGBA',(x1-x0,y1-y0))
    for p in parts:c.alpha_composite(Image.fromarray(p['a']),(p['X']-x0,p['Y']-y0))
    return c
def hook(k,n,a):
    H,W=a.shape[:2];yy,xx=np.mgrid[0:H,0:W];eq=lambda h:(a[...,:3]==hx(h)).all(2)&(a[...,3]>0)
    if k=='nam-o/sau' and n=='face':a[...,3]=0
    if k=='bo-den/sau' and n=='head':
        g=eq('2cc498')|eq('118579')|eq('80e9bc')|eq('153e40')|eq('ffe454')&((yy<H*.5)&(xx>W*.72)|(xx<W*.63)&(yy<H*.6))|eq('c7ffe1')
        q=(xx>W*.5)&(yy>H*.33)&(a[...,3]>0)&~g
        inner=(a[...,3]>0)&(xx>W*.55)&(yy>H*.5)&eq('153e40')&~grow(grow(~(a[...,3]>0)));q|=inner
        a[q,:3]=hx('2cc498');sh=(xx-W*.62+(yy-H*.5)*.45>W*.17)&(yy>H*.42)&((a[...,:3]==hx('2cc498')).all(2));a[sh,:3]=hx('118579')
        e=(a[...,3]>0)&grow(~(a[...,3]>0))&(yy>H*.36)&(xx>W*.5);a[e,:3]=hx('153e40')
    if k=='oc-bac-thang/sau' and n=='head':
        q=(a[...,3]>0)&(xx>W*.55)&(yy>H*.1)&(yy<H*.99)&~grow(grow(~(a[...,3]>0)));a[q,:3]=np.where((xx+0*yy>W*.72)[...,None],hx('ffdc98'),hx('ffb6a1'))[q]
    if k=='loi-gai/truoc' and n=='back':
        d=eq('ff7179');cy_,cx_=[int(v.mean()) for v in np.nonzero(d)];r2=((yy-cy_)**2+(xx-cx_)**2);rad=np.sqrt(((r2<26**2)&d).sum()/np.pi)
        a[(r2<=(rad+1.5)**2)&(d|eq('291f3d'))&(r2<(rad+1.5)**2),3]=0
        a[(yy>cy_+4)&(np.abs(xx-cx_)<rad+1)&(r2<(rad+5)**2),3]=0
    return a
if __name__=='__main__':
    J=json.load(open('v/index.json'));ims=[]
    for k,ps in J['pets'].items():
        for p in ps:p['a']=hook(k,p['n'],part(p['f']));np.save(p['f'][:-3]+'npy',p['a'])
        im=compose(ps);bg=Image.new('RGBA',im.size,(255,220,152,255));bg.alpha_composite(im);ims.append(bg)
    z=5;W=1900;x=y=h=0;o=Image.new('RGB',(W,3000),(90,150,70))
    for im in ims:
        im=im.resize((im.width*z,im.height*z),0)
        if x+im.width>W:x=0;y+=h+8;h=0
        o.paste(im.convert('RGB'),(x,y));x+=im.width+8;h=max(h,im.height)
    o.crop((0,0,W,y+h)).save('t.png')
