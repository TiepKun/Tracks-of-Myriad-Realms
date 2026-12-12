from pathlib import Path
import os,json,math,subprocess
from math import sin,cos,pi,hypot
os.chdir(Path(__file__).resolve().parent)
pal=json.load(open('../T-102-bang-mau-pixel/palette-a.json'))
C={v['name']:v['hex'] for v in reversed(pal['colors'])}
C['vien']='#3A2A3F'
data=[]
def add(id,name,ms,x,y,a,note):
    data.append(dict(id=id,name=name,frames=8,msPerFrame=ms,totalMs=8*ms,loop=id=='khe-gai',frameTexels=[32,32],anchor=dict(x=x,y=y,label=a),notes=note))
foot='Chân pet'
add('che-mua','Che Mưa',95,16,26,foot,'Tán bung rộng, hất giọt ở hai mép rồi tan.')
add('dung-bac','Dựng Bậc',105,16,21,'Giữa ô','Ba tầng nâng nối tiếp về phía trên phải. Giữ khung cuối nếu cần.')
add('chi-cong','Chỉ Cổng',85,5,21,'Ngực Cú','Tia đi lên phải theo trục 2:1. Vòng khóa dần vào cổng.')
add('danh-thuong-nam-o','Nấm Ô · Đánh thường',55,12,24,foot,'Húc sang phải, kéo đuôi cung phía trên.')
add('ky-nang-nam-o','Nấm Ô · Tán Che',80,16,25,foot,'Vòm khép quanh pet, co lại rồi bật ra.')
add('danh-thuong-bo-den','Bọ Đèn · Đánh thường',45,6,16,'Đèn','Chớp ngắn sang phải, tàn sáng bay tiếp.')
add('ky-nang-bo-den','Bọ Đèn · Tia Đèn',75,3,16,'Đèn','Tia thẳng gây 10 sát thương, soi dấu chân.')
add('danh-thuong-cu','Cú La Bàn · Đánh thường',50,7,16,'Mỏ Cú','Hai vệt cánh chụm mũi chữ V.')
add('ky-nang-cu','Cú La Bàn · Dò dấu',75,7,20,'Ngực Cú','Kim quay một vòng rồi chiếu tia quét dấu.')
add('thuan-hoa','Thuần hóa thành công',100,16,24,foot,'Vòng chân nở, tim và lá bay lên rồi vỡ thành sao.')
add('khe-gai','Khe Gai',130,16,16,'Giữa ô','Nhịp sáng tuần hoàn. Hạt nổi lệch pha.')
def write(file,s):
    Path('b-'+file).write_text(s+'\n',encoding='utf8')
write('khung.json',json.dumps(data,ensure_ascii=False,indent=2))
r,m,d,w,k,g,b,v,p,h='tan-sang tan-giua tan-toi vien-nam kem den khan long-cu gai-tim ma-thuat'.split()
def dot(x,y,c):
    x,y=round(x),round(y)
    if 0<=x<32 and 0<=y<32:P[x,y]=c
def star(x,y,c=k,n=1):
    for j in range(-n,n+1):
        dot(x,y+j,c)
        dot(x+j,y,c)
    dot(x,y,k)
def stroke(path,width,colors,taper=True):
    # Rasterize by distance to sampled centerline, then shade across the stroke.
    pts=[path(i/100) for i in range(101)]
    R=math.ceil(width)
    field={}
    for i,(X,Y) in enumerate(pts):
        a=width*(.12+.88*sin(pi*i/100)**.75 if taper else 1)
        for x in range(round(X)-R,round(X)+R+1):
            for y in range(round(Y)-R,round(Y)+R+1):
                dist=hypot(x-X,y-Y)/a
                if dist<=1 and dist<field.get((x,y),(2,))[0]:field[x,y]=dist,X,Y
    for (x,y),(dist,X,Y) in field.items():
        shade=dist+.11*(x-X+y-Y)/width+(.14 if (3*x+5*y)%11==0 else 0)
        dot(x,y,colors[min(len(colors)-1,int(max(0,shade)*len(colors)))])
def line(x,y,X,Y,a,*cs,t=True):
    stroke(lambda u:(x+(X-x)*u,y+(Y-y)*u),a,cs,t)
def arc(x,y,A,B,start,end,a,*cs,t=True):
    stroke(lambda u:(x+A*cos(start+(end-start)*u),y+B*sin(start+(end-start)*u)),a,cs,t)
def cap(x,y,R,H):
    for i in range(-R,R+1):
        top=round(-H*(1-(i/R)**2)**.68)
        low=round(1-(i/R)**2)
        for j in range(top,low+1):
            q=(j-top)/max(1,low-top)+i/R*.26+(.13 if (i+3*j)%9==0 else 0)
            c=w if j==low or abs(i)==R else d if j>=low-2 else r if q<.36 else m if q<.94 else d
            dot(x+i,y+j,c)
    if R>=5:
        star(x-R//3,y-H//2,k,1)
        dot(x+R//3,y-H//2-1,k)
def tracks(x,y):
    for i,j in [(-1,0),(0,0),(1,0),(-1,1),(0,1),(1,1),(-2,-2),(0,-3),(2,-2)]:
        dot(x+i,y+j,'ao-cam')
        dot(x+i,y+j-1,g)
def draw(z,f):
    if z==0:
        R=[3,6,10,13,14,14,14,14][f]
        cap(16,17,R,min(10,R))
        if f>=6:
            for x,y in list(P):
                if (x+3*y)%5<2+2*(f-6):del P[x,y]
                else:dot(x,y,r)
        for j,x in enumerate([3,7,13,20,25,29]):
            y=(f*4+j*7)%17
            if f<6 and (y<17-R or abs(x-16)>R or y<7):
                for i in range(3):dot(x,y-i,'giot')
                dot(x,y-2,k)
        if 3<=f<=6:
            for x,s in [(2,-1),(29,1)]:
                star(x,15-f%2,'giot')
                dot(x+s*2,12+f%3,'giot')
    elif z==1:
        for j in range(16):
            x=16+(-1)**j*(2+(j*7)%10+f*.6)
            y=24-(j*3)%7-round((3+j%5)*sin(pi*f/8))
            if f<7:
                dot(x,y,'dat-nung')
                if j%3 and f<5:
                    dot(x,y-1,'cat')
                    dot(x+1,y,'dat-nang')
        for j in reversed(range(3)):
            H=min(4+j*4,max(0,(f-j*2)*4))
            if not H:continue
            for i in range(-8,9):
                a=4-abs(i)//2
                for l in range(-a,H+a+1):
                    c='vien' if l in (-a,H+a) or abs(i)==8 else 'da-sang' if l<=a else 'da-giua' if i<0 else 'da-toi'
                    dot(11+j*5+i,24-j*3-H+l,c)
    elif z in (2,8):
        x,y=(5,21) if z==2 else (7,20)
        angle=-math.atan(.5)+(min(f,4)*pi/2 if z==8 else 0)
        if f<6:
            arc(x,y,4,4,0,2*pi,.85,v,p,t=False)
            for s,c in [(1,g),(-1,v)]:line(x,y,x+s*5*cos(angle),y+s*5*sin(angle),1.8,c,b if s>0 else p)
            star(x,y,g)
        j=f-(2 if z==2 else 4)
        if j>=0:
            X=min(25,x+8*(j+1));Y=y-(X-x)/2
            if f<7:line(x+max(0,f-5)*9,y-max(0,f-5)*4.5,X,Y,2 if f<=5 else 1,k,g,b if z==2 else v)
            if z==2 and j>=2:
                R=7-j
                arc(X,Y,R,R,0,2*pi,.85,g,v,t=False)
            if z==8:
                arc(X,Y,3+j,1.5+j/2,pi*.1,pi*1.85,1,v,p)
                if j>=1:tracks(24,16)
            if f<7:star(X,Y,g,2)
            else:dot(28,8,g)
    elif z==3:
        a=-3+f*.51
        arc(14,17,13,11,a-min(f,4)*.52,a+.85,[1,2,3,3,3,2,1,.65][f],k,r,m,d)
        if f<6:cap([9,8,12,18,22,17][f],18,6,5)
        if f>=4:star(28,14+f%3,r, max(0,6-f))
    elif z==4:
        R=[4,8,11,10,13,14,13,13][f]
        arc(16,24,R,R*.33,0,2*pi,.9,r,d,t=False)
        arc(16,24,R,R*1.38,pi,2*pi,[1,2,2,3,2,1.4,.9,.6][f],r,m,d,t=f>=5)
        arc(16,24,R-2,R*1.38-2,3.28,4.84,1,k,r)
        if f in (2,3,4,5):star(16,round(24-R*1.38),g,2)
        if f>=6:
            for x,y in list(P):
                if (x+y*2)%5<1+3*(f-6):del P[x,y]
    elif z in (5,6):
        X=[7,9,14,19,20,21,22,23][f] if z==5 else [4,6,17,28,28,28,28,28][f]
        x=(6 if z==5 else 3)+max(0,f-4)*(5 if z==5 else 7)
        if f<7:
            line(x,16,X,16,[1,2,2,3,2,1.4,.8,1][f],k,g,b)
            star(X,16,g,[1,2,3,4,2,2,1,0][f])
            if f<5:star(x,16,b,2)
        if z==6 and f>=4:tracks(26,16)
        for i in range(f):dot(X-2-i*2,16+(-1)**i*(2+i%3),g)
    elif z==7:
        X=[9,12,17,22,26,28,29,30][f]
        for s in [-1,1]:
            stroke(lambda u:(X-(1-u)*(X-4-max(0,f-4)*6),16+s*(1-u**2)*(6+min(4,f))),[1,2,2,3,3,2,1,.6][f],[k,v,'ao-tim',p])
            if 1<f<6:line(X-12,16+s*4,X,16,1,v,p)
        star(X,16,v,2 if f in (3,4) else 0)
    elif z==9:
        if f<6:arc(16,24,3+2*f,1.5+f,0,2*pi,1.4-.12*f,k,g,b,t=False)
        y=21-3*f
        if 1<=f<=5:
            for j,row in enumerate(['.rr.rr.','rkrrrrr','rrrrrrh','.rrrrh.','..hrh..','...h...']):
                for i,c in enumerate(row):
                    if c!='.':dot(13+i,y+j,dict(r=r,k=k,h=h)[c])
            for s in [-1,1]:line(16+s*(3+f),y+7,16+s*(8+f),y+3,2,'co-giua','co-toi')
        for i in range(f+1):star(4+i*7%25,22-(i*11+f*2)%20,g if i%2 else h,(i+f)%3 if f<7 else i%2)
    else:
        q=[0,1,2,3,4,3,2,1][f]
        for i in range(-14,15):
            for j in range(-7,8):
                if abs(i)+2*abs(j)<=14 and (i+3*j)%7<2:dot(16+i,16+j,p)
        pts=[(2,23),(10,17),(14,18),(17,14),(21,15),(30,9)]
        for a,cs in [(2.1,['den-tim',p]),(1.25,['den-tim']),(.32+q*.19,[h if q else p])]:
            for A,B in zip(pts,pts[1:]):line(*A,*B,a,*cs,t=False)
        for x,y,s in [(9,19,-1),(14,18,1),(20,14,-1),(23,13,1)]:
            line(x,y,x+s*4,y+s*5,1.8,'den-tim',p)
            if q>=2:dot(x,y,h)
        for i in range(5):
            j=(f+3*i)%8
            if j<7:star(6+i*5,18-i*2-j,h,int(j in (2,3)))
def rect(x,y,a,b,c,extra=''):
    S.append(f'<rect x="{x}" y="{y}" width="{a}" height="{b}" fill="{C[c]}" {extra}/>')
def label(x,y,msg,size=20,c='muc',weight=500,align='start'):
    S.append(f'<text x="{x}" y="{y}" text-anchor="{align}" font-family="Arial, sans-serif" font-weight="{weight}" font-size="{size}" fill="{C[c]}">{msg}</text>')
for page,ids in enumerate([[0,1,2],[3,4,5,6],[7,8,9],[10]],1):
    H=[0,1100,1420,1100,1140][page]
    S=[f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 {H}" width="1600" height="{H}">']
    rect(0,0,1600,H,'giay')
    label(32,39,'DẤU CHÂN VẠN GIỚI    /    T-107     •     B    NÉT CỌ PIXEL MỀM',19,w,700)
    label(32,88,['','Hỗ trợ khám phá','Nấm Ô và Bọ Đèn','Cú La Bàn và thuần hóa','Khe Gai và thời lượng'][page],38,'muc',700)
    label(1568,42,f'0{page}   /   04',22,w,700,'end')
    label(1568,86,'32 × 32 texel     •     Xem trước 6 px / texel     •     Trong game 4 px / texel',19,'vien-la',600,'end')
    for n,z in enumerate(ids):
        Y=180+320*n
        D=data[z];a=D['anchor']
        rect(32,Y-66,1536,2,'co-giua')
        label(32,Y-22,f'{z+1:02}    '+D['name'],27,'muc',700)
        label(1568,Y-23,f"""8 khung   ×   {D['msPerFrame']} ms   =   {D['totalMs']} ms      /      {"Lặp" if D['loop'] else "Một lần"}      /      {a['label']} ({a['x']}, {a['y']})""",21,'vien-la',600,'end')
        for f in range(8):
            X=32+192*f
            rect(X,Y,192,192,'co-giua',f'opacity="{.38 if f%2 else .48}"')
            label(X+96,Y+220,f'0{f+1}',17,'vien-da',600,'middle')
        S.append(f"""<g id="{D['id']}" transform="translate(32 {Y}) scale(6)" shape-rendering="crispEdges">""")
        for f in range(8):
            P={}
            draw(z,f)
            assert P
            for y in range(32):
                x=0
                while x<32:
                    c=P.get((x,y));i=x+1
                    while i<32 and P.get((i,y))==c:i+=1
                    if c:rect(x+32*f,y,i-x,1,c)
                    x=i
        S.append('</g>')
    if page==4:
        cols=[50,485,890,1040,1230,1400]
        for j,row in enumerate([['Hiệu ứng','ID','Khung','ms / khung','Tổng ms','Phát']]+[[u['name'],u['id'],8,u['msPerFrame'],u['totalMs'],'Lặp' if u['loop'] else 'Một lần'] for u in data]):
            y=445+52*j
            if not j:rect(32,y,1536,52,'muc')
            elif j%2:rect(32,y,1536,52,'co-giua','opacity=".2"')
            for i,s in enumerate(row):label(cols[i],y+34,s,20,'giay' if not j else 'muc' if i!=1 else 'vien-la',700 if not i or not j else 500)
        label(32,1110,'Tọa độ gốc tính bằng texel từ góc trên trái mỗi khung. Trục x hướng sang phải, trục y hướng xuống.',19,'vien-da')
    write(f'{page}.svg','\n'.join(S+['</svg>']))
    subprocess.run(['xmllint','--noout',f'b-{page}.svg'],check=True)
if '--mac' in os.sys.argv:
    subprocess.run(['/usr/bin/python3','b-render.py'],check=True)
    raise SystemExit
subprocess.run(['node','-e',"""
(async()=>{
const browser=await require('playwright').chromium.launch()
try {
const page=await browser.newPage()
for(let i=1;i<=4;i++){
const file='b-'+i
await page.goto('file://'+process.cwd()+'/'+file+'.svg')
const size=await page.evaluate(()=>{const {width,height}=document.documentElement.viewBox.baseVal;return {width,height}})
await page.setViewportSize(size)
const png=await page.screenshot({path:file+'.png'})
if(png.length>=1500000)throw Error(file)
console.log(file,size,png.length)
}
}finally{await browser.close()}
})()
"""],check=True)
