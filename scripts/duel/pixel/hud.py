"""Khung bảng 9 mảnh và biểu tượng pixel của màn trận 1v1. Chạy: python3 hud.py <thư mục ra> (cùng thư mục có tran.png = ảnh C)."""
import math,sys
import numpy as np
from PIL import Image,ImageDraw
OUT=sys.argv[1];SRC=np.asarray(Image.open('tran.png').convert('RGB'))
P=dict(ink='291f3d',plum='432944',v0='55316c',v1='714194',crm='fff0be',wht='fffdf0',yel='ffe454',gold='ffb525',org='f67436',red='d0493c',wine='9f3750',cor='ff7179',pch='ffb6a1',g2='2b7950',g3='50963d',g5='acd941',t0='118579',t1='2cc498',t2='80e9bc',t3='c7ffe1',br0='603441',br1='885047',br2='ad6950',lite='ffdc98')
h=lambda n:tuple(int(P[n][i:i+2],16) for i in(0,2,4))+(255,)
def panel(name,line,fill='ink',inner='plum',N=17):
    a=np.zeros((N,N,4),np.uint8);yy,xx=np.mgrid[0:N,0:N]
    for o,c,col in((0,5,'ink'),(1,5,line),(2,5,'ink'),(3,4,inner),(4,4,fill)):
        u,v=xx-o,yy-o;w=N-2*o;m=(u>=0)&(v>=0)&(u<w)&(v<w)&(u+v>=c)&(w-1-u+v>=c)&(u+w-1-v>=c)&(2*w-2-u-v>=c);a[m]=h(col)
    Image.fromarray(a).save(f'{OUT}/khung-{name}.png')
panel('vang','gold');panel('do','cor');panel('kem','crm');panel('ngoc','t1');panel('tim','v1','ink','ink')
panel('bao','pch','wine','red');panel('lang','lite','br0','br1');panel('chon','crm','yel','gold');panel('tat','pch','br0','br1')
def grab(name,x,y,w,hh,bg):
    s=SRC[y:y+hh,x:x+w];m=~(s==np.array(h(bg)[:3])).all(2);Image.fromarray(np.dstack([s,m*255]).astype(np.uint8)).save(f'{OUT}/bt-{name}.png')
grab('chieu',274,208,20,17,'yel');grab('doi',183,242,17,15,'ink')
def draw(name,layers,N=20):
    im=Image.new('RGBA',(N,N));mask=Image.new('1',(N,N));d=ImageDraw.Draw(im);dm=ImageDraw.Draw(mask)
    for pts,c in layers:d.polygon(pts,fill=h(c));dm.polygon(pts,fill=1)
    m=np.asarray(mask);g=m.copy();g[1:]|=m[:-1];g[:-1]|=m[1:];g[:,1:]|=m[:,:-1];g[:,:-1]|=m[:,1:]
    a=np.asarray(im).copy();a[g&~m]=h('ink');Image.fromarray(a).save(f'{OUT}/bt-{name}.png')
S=lambda x,y,r,q,n,a=0:[(round(x+math.cos(a+i*math.pi/n)*(r if i%2==0 else q)),round(y+math.sin(a+i*math.pi/n)*(r if i%2==0 else q))) for i in range(2*n)]
draw('danh',[([(2,17),(10,13),(15,7),(17,1),(18,8),(14,14),(7,18)],'wht'),([(2,17),(9,15),(15,10),(18,3),(18,8),(14,14),(7,18)],'pch')])
draw('ky-nang',[(S(9,9,8,3,4),'org'),(S(9,9,6,2,4),'yel'),(S(9,9,3,2,4),'wht')])
draw('thu',[([(10,1),(17,4),(17,10),(10,18),(3,10),(3,4)],'t1'),([(10,1),(10,18),(3,10),(3,4)],'t3'),([(10,5),(14,7),(14,10),(10,14)],'t0')])
draw('bao',[([(9,1),(17,16),(1,16)],'yel'),([(8,6),(10,6),(10,11),(8,11)],'wine'),([(8,13),(10,13),(10,14),(8,14)],'wine')],19)
