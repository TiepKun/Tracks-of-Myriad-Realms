import numpy as np
from PIL import Image
rng=np.random.default_rng(5)
b=np.asarray(Image.open('bg0.png')).copy();o=np.asarray(Image.open('tran.png'));hole=np.load('hole.npy');H,W=270,480
c=lambda s:tuple(int(s[i:i+2],16) for i in(0,2,4))
L,M,D,HI,GR=map(c,('ffdc98','ebba78','d69861','fff0be','885047'))
yy,xx=np.mgrid[0:H,0:W]
f=np.zeros((H,W,3),np.uint8);f[:]=L
rows=[190,216,248,290];VX,VY=236,60
for r in range(3):
    y0,y1=rows[r],rows[r+1]
    js=[-3.4,-2.45,-1.55,-.62,.36,1.3,2.2,3.2] if r%2 else [-3.9,-2.9,-2,-1.1,-.12,.8,1.75,2.7,3.6]
    X=lambda j,y:VX+j*.62*(y-VY)
    for i in range(len(js)-1):
        m=(yy>=y0)&(yy<y1)&(xx>=X(js[i],yy))&(xx<X(js[i+1],yy))
        if rng.random()<.3:f[m]=M
        for _ in range(3):
            y=int(rng.integers(y0+4,y1-2));x=int(X(rng.uniform(js[i]+.15,js[i+1]-.3),y));w=int(rng.integers(4,12))
            if 0<=y<H:f[y,max(0,x):x+w]=M if f[y,min(max(x,0),W-1)][2]==L[2] else D
    for j in js:
        for y in range(y0,min(y1,H)):
            x=int(X(j,y))
            if 0<=x<W-1:f[y,x]=D;f[y,x+1]=HI if (y//3)%3 else L
    if y0<H:f[y0]=D;f[y0+1]=HI
m=(hole&(yy>=200))|(yy>=212)
# mép dưới: nửa trên lấy bản vá, từ y 203 trở xuống lấy gạch tự vẽ
b[m]=f[m]
# bụi cỏ hai góc
G=[c(t) for t in('205942','2b7950','50963d','80b533','acd941','d7ed5b','153e40')]
src=np.asarray(Image.open('bg0.png'))
def bush(x0,y0,w,h,X,Y,cx,rx):
    p=src[y0:y0+h,x0:x0+w];k=np.zeros((h,w),bool)
    for g in G:k|=(p==g).all(2)
    u=np.arange(w)[None]+x0;v=np.arange(h)[:,None]
    k&=(((u-cx)/rx)**2+((v-h)/h)**2<1.02)
    b[Y:Y+h,X:X+w][k[:H-Y]]=p[:H-Y][k[:H-Y]]
bush(0,76,54,38,0,234,20,34);bush(424,74,56,40,424,238,460,34)
Image.fromarray(b).save('bg.png');Image.fromarray(b).resize((1440,810),0).crop((0,450,1440,810)).save('t.png')
