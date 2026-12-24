"""Gom mọi mảnh pet thành một tấm + pets.json. Chạy sau rast.cjs. Nguồn: v/index.json, owl_parts.npz, bo.npy, tran.png."""
import json,sys
import numpy as np
from PIL import Image
import pixelize as P
OUT=sys.argv[1]
SRC=np.asarray(Image.open('tran.png').convert('RGB'))
J=json.load(open('v/index.json'));pets={}
def add(key,n,a,X,Y,o):   # X,Y,o tính từ điểm chân
    m=a[...,3]>0
    if not m.any():return
    ys,xs=np.nonzero(m);y0,x0=ys.min(),xs.min();a=a[y0:ys.max()+1,x0:xs.max()+1]
    pets.setdefault(key,[]).append(dict(n=n,a=a,x=int(X+x0),y=int(Y+y0),o=[round(float(v)) for v in o]))
faces={}
for k,ps in J['pets'].items():
    sc=J['sc'][k];gx,gy=500*sc,915*sc
    for p in ps:
        a=P.hook(k.split('#')[0],p['n'],P.part(p['f']))
        if '#' in k:p['a']=a;continue
        add(k,p['n'],a,p['X']-round(gx),p['Y']-round(gy),(p['o'][0]-gx,p['o'][1]-gy))
    if '#' in k:
        h_=[p for p in ps if p['n']=='head'][0];faces[k]=(P.compose(ps),h_['X']-min(p['X'] for p in ps),h_['Y']-min(p['Y'] for p in ps),h_['a'].shape)
# Cú La Bàn nhìn sau, tách từ ảnh C: gốc (10,80), chân (122,201)
z=np.load('owl_parts.npz');B,Hd=z['body'],z['head'];h,w=B.shape[:2];xx=np.arange(w)[None].repeat(h,0)
for n,q,o in(('wl',xx<75,(75,60)),('wr',xx>143,(143,60)),('body',(xx>=75)&(xx<=143),(109,100))):
    a=B.copy();a[~q]=0;add('cu-la-ban/sau',n,a,10-122,80-201,(o[0]+10-122,o[1]+80-201))
add('cu-la-ban/sau','head',Hd,10-122,80-201,(110+10-122,62+80-201))
# Bọ Đèn nhìn trước, tách từ ảnh C: chân (348,151)
bm=np.load('bo.npy');A=np.dstack([SRC,bm*255]).astype(np.uint8);yy,xx=np.mgrid[0:270,0:480]
lamp=(xx>364)&(yy<=92)&((xx-381)**2+(yy-83)**2<215);wing=(xx>364)&(yy>84)&(yy<122)&~lamp;legs=yy>=123;ear=(xx<360)&(yy<91)&~lamp
pets.pop('bo-den/truoc',None)
for n,q,o in(('legs',legs,(345,123)),('main',~(lamp|wing|legs|ear),(345,123)),('ear',ear,(334,91)),('wing',wing,(364,112)),('lamp',lamp,(376,94))):
    a=A.copy();a[~q]=0;add('bo-den/truoc',n,a,-348,-151,(o[0]-348,o[1]-151))
W=512;x=y=hh=0
items=[p for v in pets.values() for p in v]
for p in sorted(items,key=lambda p:-p['a'].shape[0]):
    h_,w_=p['a'].shape[:2]
    if x+w_>W:x=0;y+=hh+1;hh=0
    p['ax'],p['ay']=x,y;x+=w_+1;hh=max(hh,h_)
sheet=Image.new('RGBA',(W,y+hh))
for p in items:sheet.paste(Image.fromarray(p['a']),(p['ax'],p['ay']))
sheet.save(OUT+'/pets.png',optimize=True)
json.dump({k:[dict(n=p['n'],a=[p['ax'],p['ay'],p['a'].shape[1],p['a'].shape[0]],p=[p['x'],p['y']],o=p['o']) for p in v] for k,v in pets.items()},open(OUT+'/pets.json','w'),separators=(',',':'))
for k,n in(('cu-la-ban',0),('nam-o',1),('oc-bac-thang',2)):
    Image.fromarray(SRC[212:234,178+29*n:200+29*n]).save(f'{OUT}/mat-{k}.png')
f,fx,fy,fs=faces['bo-den/truoc#mat'];im=Image.new('RGBA',(22,22),(85,49,108,255));print('mat',f.size)
print(fx,fy,fs);x0=fx+(fs[1]-22)//2;y0=fy+fs[0]-21;im.alpha_composite(f.crop((x0,y0,x0+22,y0+22)));im.convert('RGB').save(OUT+'/mat-bo-den.png')
pal=sorted({tuple(map(int,c)) for p in items for c in p['a'][p['a'][...,3]>0][:,:3]})
print('màu',len(pal),'tấm',sheet.size)
t=Image.new('RGB',(4*22*8,22*8))
for i,k in enumerate(('cu-la-ban','nam-o','oc-bac-thang','bo-den')):t.paste(Image.open(f'{OUT}/mat-{k}.png').resize((176,176),0),(176*i,0))
o=Image.new('RGB',(1536,176+sheet.height*3),(90,150,70));o.paste(t,(0,0));s=sheet.resize((1536,sheet.height*3),0);o.paste(s,(0,176),s);o.save('t.png')
