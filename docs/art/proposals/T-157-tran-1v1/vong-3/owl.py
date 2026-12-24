"""Cú La Bàn nhìn từ sau: thân và cánh lấy từ ảnh C, đầu vẽ lại thành gáy, la bàn tách lớp riêng."""
import numpy as np
from PIL import Image
c=lambda s:np.array([int(s[i:i+2],16) for i in(0,2,4)],np.uint8)
INK,V0,V1,V2,V3,V4=map(c,('291f3d','55316c','714194','9360c1','b68aed','edb6ec'))
C0,C1,C2,C3=map(c,('d69861','ebba78','fff0be','fffdf0'));OR,GO,YE=c('f67436'),c('ffb525'),c('ffe454')
X0,Y0=10,80
a=np.asarray(Image.open('tran.png'))[Y0:200,X0:228].copy();m=np.load('owl.npy')[Y0:200,X0:228].copy()
h,w=m.shape;yy,xx=np.mgrid[0:h,0:w]
eq=lambda s:(a==c(s)).all(2)
AX=109                                   # trục giữa thân
# --- thân: xóa mặt, la bàn, đầu cũ
body=m.copy();img=a.copy()
headbox=(yy<64)&(xx>66)&(xx<152)
isbody=(yy>=48)
def mirror(cond):
    for y,x in zip(*np.nonzero(cond)):
        q=2*AX-x
        if 0<=q<w:
            img[y,x]=a[y,q];body[y,x]=m[y,q]
mirror((xx>=133)&(xx<=157)&(yy>=56)&(yy<=96)&(xx-133<(yy-40)*1.2))      # chỗ la bàn và lông cổ bên phải
mirror((xx>128)&(xx<=133)&(yy>=52)&(yy<=70))
for y,x in zip(*np.nonzero((xx>=110)&(xx<=134)&(yy>=84))):
    q=2*AX-x
    if yy[y,x]>=84+max(0,(x-124)*.0):img[y,x]=a[y,q];body[y,x]=m[y,q]
body[(xx>148)&(yy<49)&(xx<164)]=0;body[(xx>=147)&(xx<157)&(yy<57)&~(img==V3).all(2)&(yy<55)]=0
st=(yy>=60)&(yy<96)&(xx>125)&(xx<172)&((img==C3).all(2)|(img==YE).all(2))&~((yy<66)&(xx>150)&(yy-66<-(0)))
img[st&(yy>63)]=V3
# --- đầu
hd=np.zeros((h,w,4),np.uint8)
def put(k,col):hd[k]=np.append(col,255)
cx,cy,rx,ry=110,39.5,36.5,25.5
E=((xx-cx)/rx)**2+((yy-cy)/ry)**2
nx,ny=(xx-cx)/rx,(yy-cy)/ry;nz=np.sqrt(np.clip(1-nx*nx-ny*ny,0,1))
l=nx*.18-ny*.78+nz*.5
R=[V0,V1,V2,V3]
k=E<=1
for i,(lo,hi) in enumerate(((-9,-.28),(-.28,.12),(.12,.78),(.78,9))):put(k&(l>=lo)&(l<hi),R[i])
# lông gáy: ba hàng mũi nhọn
def tuft(x,y,W,H,c1,c2,ln=V0,j0=0):
    for j in range(j0,H):
        t=j/H;hw=W/2*(1-t**1.7)
        if j>=H-1:hw=.5
        for u in range(int(np.floor(x-hw)),int(np.ceil(x+hw))+1):
            v=y+j
            if 0<=v<h and 0<=u<w and hd[v,u,3]:
                e=abs(u-x)>=hw-.6 or j==H-1
                hd[v,u,:3]=ln if e else (c2 if u<x-hw*.1 and j<H*.75 else c1)
for r,(y,n,sp,W,H) in enumerate(((44,6,11.5,12,13),(35,5,11.5,12,13),(26,4,11,11,12))):
    xs=[cx+(i-(n-1)/2)*sp+(r%2)*0 for i in range(n)]
    for i in sorted(range(n),key=lambda i:-abs(i-(n-1)/2)):
        d=abs(i-(n-1)/2)
        tuft(int(xs[i]),y-int(d*1.2),W,H,[V1,V1,V2][r],[V2,V2,V3][r],V0 if r<2 else V1,5 if r==2 else 0)
# vệt sáng đỉnh đầu
put(k&(E>.86)&(ny<-.62),V4);put(k&(E>.93)&(ny<-.8)&(abs(nx)<.42),C3)
# hai tai: lấy tai trái và tai phải cũ, đổi mặt trong cam thành mặt ngoài tím
for y0,y1,x0,x1 in((6,34,66,100),(8,33,124,151)):
    q=m&(yy>=y0)&(yy<y1)&(xx>=x0)&(xx<x1)
    if x0==66:q&=~((xx-66)>(yy-4)*1.55)|(yy>24)&(xx<96);q&=(yy<30)
    else:q&=(yy<32)&((xx-124)>=(20-yy)*.0)&((yy<22)|(xx>=138))
    s=a.copy()
    for o,n in((OR,V2),(YE,V3),(GO,V2),(C2,V3)):s[(a==o).all(2)]=n
    hd[q,:3]=s[q];hd[q,3]=255
# nối lại phần sọ chồng lên chân tai
top=(E<=1)&(yy>=15)&(yy<30)&(xx>97)&(xx<140)
# viền ngoài
A=hd[...,3]>0
def grow(k):
    r=k.copy();r[1:]|=k[:-1];r[:-1]|=k[1:];r[:,1:]|=k[:,:-1];r[:,:-1]|=k[:,1:];return r
o=grow(A)&~A;hd[o]=np.append(INK,255)
# má trái cũ (chùm lông nhọn sau tai) và chùm đối xứng, thêm mỏ nhìn thoáng sau má phải
ch=m&(yy>=40)&(yy<52)&(xx>=64)&(xx<74)
hd[ch,:3]=a[ch];hd[ch,3]=255
for y,x in zip(*np.nonzero(ch)):
    q=2*110-x
    if 0<=q<w:hd[y,q,:3]=a[y,x];hd[y,q,3]=255
B=body&~((yy<52)&(xx>70)&(xx<152))
bd=np.dstack([img,B*255]).astype(np.uint8)
eb=B&((yy<30)|((xx>70)&(xx<150)&(yy<49)));bd[eb,3]=0
# bổ sung viền còn thiếu của thân
A=bd[...,3]>0;edge=grow(A)&~A
light=~((img==INK).all(2)|(img==c('603441')).all(2)|(img==c('432944')).all(2))
need=edge&grow(A&light&grow(~A));bd[need]=np.append(INK,255)
# bỏ chấm rời, thêm sao la bàn vàng giữa lưng
A=bd[...,3]>0;lab=np.zeros((h,w),bool);st=[(80,109)];lab[80,109]=1
while st:
    y,x=st.pop()
    for u in(-1,0,1):
        for v in(-1,0,1):
            p,q=y+u,x+v
            if 0<=p<h and 0<=q<w and A[p,q] and not lab[p,q]:lab[p,q]=1;st.append((p,q))
bd[~lab,3]=0
for y in range(h):
    for x in range(w):
        dx,dy=abs(x-109),abs(y-83)
        d=(dx/9)**.62+(dy/11)**.62
        d2=(dx/11.5)**.62+(dy/13.5)**.62
        if d<=1:bd[y,x,:3]=(C3 if dx+dy<2 else YE if (x<=109)==(y<=83) else GO)
        elif d2<=1:bd[y,x,:3]=INK
np.savez('owl_parts.npz',body=bd,head=hd)
im=Image.new('RGBA',(w,h),(255,220,152,255));im.alpha_composite(Image.fromarray(bd));im.alpha_composite(Image.fromarray(hd))
o=Image.new('RGB',(w*7,h*7));o.paste(im.resize((w*7,h*7),0).convert('RGB'));o.save('t.png')
