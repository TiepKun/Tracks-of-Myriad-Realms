const fs=require('fs'), {chromium}=require('playwright')
process.chdir(__dirname)
const pal=require('../T-102-bang-mau-pixel/palette-a.json')
const colors=Object.fromEntries(pal.colors.map(c=>[c.name,c.hex]))
colors.stone=pal.colors.find(c=>c.group==='ban-da'&&c.name==='da-sang').hex
colors.edge='#3A2A3F'
const [R,M,D,K,Y,O,P,V,H,G,L,B,A]=
'tan-sang tan-giua tan-toi kem den ao-cam long-cu gai-tim ma-thuat co-giua co-toi den-tim edge'.split(' ')
const specs=[
['che-mua','Che Mưa',100,15,24,'Chân Nấm Ô','Tán giữ rộng rồi tan thành hạt.'],
['dung-bac','Dựng Bậc',110,15,18,'Giữa ô','Giữ khung cuối khi bậc còn tồn tại.'],
['chi-cong','Chỉ Cổng',90,5,21,'Ngực Cú La Bàn','Vòng khóa tại (25, 11).'],
['danh-thuong-nam-o','Nấm Ô · Húc tán',55,10,22,'Chân Nấm Ô','Cung quét về phía phải.'],
['ky-nang-nam-o','Nấm Ô · Tán Che',85,15,23,'Chân Nấm Ô','Vòm co lại rồi nảy ra.'],
['danh-thuong-bo-den','Bọ Đèn · Chớp sáng',45,5,21,'Đèn trên thân','Chớp ngắn theo trục 2:1.'],
['ky-nang-bo-den','Bọ Đèn · Tia Đèn',75,5,21,'Đèn trên thân','10 sát thương, soi dấu tại điểm trúng.'],
['danh-thuong-cu','Cú La Bàn · Mổ',50,8,18,'Mỏ cú','Hai vệt cánh hội tụ ở mũi chữ V.'],
['ky-nang-cu','Cú La Bàn · Dò dấu',85,6,20,'Ngực Cú La Bàn','Kim xoay rồi phóng tia dò dấu.'],
['thuan-hoa','Thuần hóa thành công',100,15,23,'Chân pet','Tim và lá bay lên từ vòng sáng.'],
['khe-gai','Khe Gai',120,15,16,'Giữa ô','Hạt lệch pha, phát liên tục từ 08 về 01.']
]
const data=specs.map(([id,name,ms,x,y,label,notes],i)=>({id,name,frames:8,msPerFrame:ms,totalMs:8*ms,loop:i===10,frameTexels:[30,30],anchor:{label,x,y},notes}))
function draw(i,t){
 const grid=Array.from({length:30},()=>Array(30))
 function dot(x,y,c,n=1){
  x=Math.round(x);y=Math.round(y)
  for(let a=x;a<x+n;a++)for(let b=y;b<y+n;b++)
   if(a>=0&&a<30&&b>=0&&b<30)grid[b][a]=c
 }
 function line(x,y,u,v,c,n=1){
  let m=Math.max(1,Math.abs(u-x),Math.abs(v-y))
  for(let j=0;j<=m;j++)dot(x+(u-x)*j/m,y+(v-y)*j/m,c,n)
 }
 function arc(x,y,r,h,c,n=1,start=0,end=360){
  for(let j=start;j<=end;j+=2){
   let a=j*Math.PI/180
   dot(x+r*Math.cos(a),y+h*Math.sin(a),c,n)
  }
 }
 function star(x,y,r,c=Y){
  line(x-r,y,x+r,y,c);line(x,y-r,x,y+r,c);dot(x,y,K)
 }
 function burst(x,y,r,c){
  for(let j=0;j<8;j++){
   let a=j*Math.PI/4
   dot(x+r*Math.cos(a),y+r*Math.sin(a),j%2?c:K,j%3?1:2)
  }
 }
 if(i===0||i===3){
  let rain=i===0,r=(rain?[4,7,10,12,13,13,12,11]:[5,6,7,8,8,6,4,2])[t]
  let x=rain?15:[10,8,10,14,18,20,22,24][t],y=(rain?[19,17,15,14,14,14,14,14]:[17,19,16,14,13,13,12,11])[t]
  if(!rain&&t>0&&t<7){
   arc(x-1,y+3,r+3,r+2,D,2,155,280+t*9)
   arc(x-1,y+3,r+4,r+3,R,1,175,280+t*9)
  }
  for(let a=-r;a<=r;a++){
   let h=Math.round(r*.62*Math.sqrt(1-(a/r)**2))
   for(let b=0;b<=h;b++){
    if(t>=6&&(a*a+7*a+b*b+3*b+a*b+500)%5<(t===6?1:4))continue
    dot(x+a,y-b,b===0?'vien-nam':b<2||a>r*.72?D:b>h*.6&&a<1?R:M)
   }
  }
  if(t<7){star(x-Math.floor(r*.38),y-Math.floor(r*.36),r>6?1:0,K);dot(x+r*.35,y-r*.3,K,r>7?2:1)}
  if(rain&&t<7)for(let j=0;j<6;j++){
   let u=3+j*5,b=(t*4+j*7)%14
   if(b<y-r*.58){line(u,b,u,b+2,'giot');dot(u,b,K)}
   else {let s=j<3?-1:1;dot(x+s*r,y-2,'giot',2);dot(x+s*(r-2),y-4,K);dot(x+s*(r+1),y+2,'giot')}
  }
  if(!rain&&t>=4)burst(22,12,t-2,M)
 }
 if(i===1){
  for(let k=2;k>=0;k--){
   let height=Math.min(3+k*3,(t-k*2)*3)
   if(height<=0)continue
   let x=10+k*4,y=21-k*2
   let block=[]
   for(let a=-9;a<=9;a++)for(let b=-5;b<=5;b++){
    if(Math.abs(a+2*b)>11||Math.abs(a-2*b)>5)continue
    for(let z=0;z<=height;z++)block.push([x+a,Math.round(y+b)-z,z===height?'stone':a>=3?'da-toi':'da-giua'])
   }
   for(let [u,v] of block)for(let s of [-1,1]){dot(u+s,v,A);dot(u,v+s,A)}
   for(let p of block)dot(...p)
   for(let p of block)if(p[2]==='stone')dot(...p)
  }
  if(t<7)for(let j=0;j<14;j++){
   let a=j*2.4,r=5+t*1.7+j%3
   dot(14+r*Math.cos(a),20+r*.5*Math.sin(a)-t*(j%3),['dat-nung','dat-nang','cat'][j%3],t<5&&j%2?2:1)
  }
 }
 if([2,5,6,8].includes(i)){
  let owl=i===2||i===8,short=i===5,x=i===8?6:5,y=i===8?20:21
  let len=(short?[0,2,8,12,12,12,12,12]:[0,0,4,12,20,20,20,20])[t]
  if(t<6){
   if(owl){
    let a=i===8&&t<4?t*1.95-2:-.464
    arc(x,y,4,4,V);arc(x,y,4,4,P,1,180,320)
    line(x-3*Math.cos(a),y-3*Math.sin(a),x+4*Math.cos(a),y+4*Math.sin(a),O,2)
    line(x,y,x+5*Math.cos(a),y+5*Math.sin(a),Y)
   }else burst(x,y,t<2?2+t:4,O)
   star(x,y,t===1?3:1)
  }
  for(let j=t<5?0:t===5?6:t===6?14:22;j<len;j++){
   let u=x+j,v=y-Math.floor(j/2)
   dot(u,v+1,owl?V:O,2);dot(u,v-1,i===8?P:Y,2);dot(u,v,K)
   if((j+t)%6===0)dot(u,v-3,owl?P:Y)
  }
  let u=x+len,v=y-len/2
  if(t<6)star(x,y,t===1?3:1)
  if(len&&t<6)star(u,v,t===4?3:1)
  if(t>=4){
   if(i===2){let r=8-t;arc(u,v,r,r,Y);arc(u,v,r,r,K,1,180,270)}
   else if(short)burst(u,v,t-2,Y)
   else{
    arc(u-2,v+2,3,2,i===8?V:O)
    for(let [a,b] of [[-2,-1],[0,-2],[2,-1],[0,1]])dot(u-2+a,v+b,i===8?P:Y,2)
    if(t===6)star(u-1,v,2)
   }
  }
 }
 if(i===4){
  let r=[3,6,10,12,10,13,12,13][t],h=Math.round(r*1.45)
  if(t<7){
   arc(15,22,r,Math.ceil(r/3),D)
   arc(15,22,r,h,M,2,180,360)
   arc(15,22,r-1,h-2,R,1,180,360)
   arc(15,22,r,h,K,1,210,257)
   arc(15,22,r,Math.ceil(r/3),R,1,0,175)
   for(let s of [-1,1])star(15+s*r,22,1,R)
  }
  for(let j=0;j<7;j++)dot(15+r*Math.cos(j*.52),21-h*Math.sin(j*.52)-t%3,R,2)
  if(t>=5)star(15,22-h,2,M)
 }
 if(i===7){
  let x=[8,6,9,14,20,24,26,27][t],y=22-Math.floor(x/2)
  for(let j=0;j<3;j++){
   let u=x-j*4,v=y+j*2,r=[3,4,6,8,9,7,4,2][t]-j
   if(u<3||r<2||t===7)continue
   for(let a=0;a<r;a++)for(let s of [-1,1])
    dot(u-a,v+s*a,u-a===u?K:j?P:V,a<r*.65?2:1)
   line(u-r+1,v-r,u,v-1,P)
  }
  if(t>=5)burst(23,10,t-3,P)
 }
 if(i===9){
  let r=[2,5,8,11,13,13,13,13][t]
  if(t<6){arc(15,22,r,r/2,Y,2);arc(15,22,r,r/2,K);arc(15,23,r,r/2,L,1,10,170)}
  if(t>0&&t<7){
   let y=21-t*3
   ;['0110110','1111111','1111111','0111110','0011100','0001000'].forEach((row,b)=>[...row].forEach((p,a)=>{
    if(p==='1')dot(12+a,y+b,a+b<4?R:H)
   }))
   dot(13,y+1,K)
   for(let s of [-1,1]){
    let u=15+s*(3+t),v=y+6+s*2
    line(u,v,u+3*s,v-3,L,2);line(u,v-1,u+2*s,v-3,G,2)
   }
  }
  for(let j=0;j<t;j++)star(3+j*7%25,23-(t*2+j*5)%21,(j+t)%3===0?2:1,j%2?Y:H)
 }
 if(i===10){
  let p=[0,1,2,3,4,3,2,1][t]
  for(let a=-13;a<=13;a++)for(let b=-6;b<=6;b++)
   if(Math.abs(a)+2*Math.abs(b)<=13)dot(15+a,16+b,Math.abs(a)+2*Math.abs(b)>11?A:B)
  for(let j=0;j<5;j++){
   let x=6+j*4,y=19-j*2+j%2*3
   for(let k=0;k<5;k++)line(x-k,y,x+1,y-7+k,V)
   line(x+1,y-7,x+1,y,B)
   if(p>=j%3)line(x,y-2,x,y-3-p*.65,H)
  }
  for(let j=0;j<22;j++){
   let y=21-Math.floor(j/2)+[0,0,1,1,2,-1][j%6]
   dot(j+4,y,V,2)
   if(j%5<=p)dot(j+4,y,H,p>=3?2:1)
  }
  for(let j=0;j<6;j++){
   let phase=(t+j*3)%8
   if(phase<7)dot(5+j*4,15-j-1.4*phase,phase===6||phase===0?V:H,phase===3?2:1)
  }
 }
 return grid
}
const rect=(x,y,w,h,c,o=1)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+colors[c]+'"'+(o===1?'':' opacity="'+o+'"')+'/>'
function pixels(grid,x,y,s){
 let result=''
 grid.forEach((row,b)=>{
  for(let a=0;a<30;){
   let end=a+1
   while(end<30&&row[end]===row[a])end++
   if(row[a])result+=rect(x+a*s,y+b*s,(end-a)*s,s,row[a])
   a=end
  }
 })
 return result
}
const save=(file,w,h,body)=>fs.writeFileSync(file+'.svg','<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'" shape-rendering="crispEdges">'+body+'</svg>')
const grids=data.map((d,i)=>Array.from({length:8},(_,t)=>draw(i,t)))
data.forEach((d,i)=>save('a-'+d.id,960,120,grids[i].map((g,t)=>pixels(g,t*120,0,4)).join('')))
fs.writeFileSync('a-khung.json',JSON.stringify(data,null,2)+'\n')
const sheets=[]
;[[0,1,2],[3,4,5,6],[7,8,9],[10]].forEach((ids,k)=>{
 let w=1580,h=k===3?1100:164+ids.length*310
 let body=rect(0,0,w,h,'giay')
 function label(x,y,str,size=20,c='muc',weight=400,align='start'){
  body+='<text x="'+x+'" y="'+y+'" font-family="Arial, sans-serif" font-size="'+size+'" font-weight="'+weight+'" fill="'+colors[c]+'" text-anchor="'+align+'">'+str+'</text>'
 }
 label(42,43,'DẤU CHÂN VẠN GIỚI    /    T-107     •     A     HẠT VUÔNG CỔ ĐIỂN',18,'vien-nam',700)
 label(42,98,['Kỹ năng khám phá','Nấm Ô  &amp;  Bọ Đèn','Cú La Bàn  &amp;  Thuần hóa','Khe Gai  &amp;  Bảng thời lượng'][k],42,'muc',700)
 label(1538,45,'0'+(k+1)+'   /   04',22,'vien-nam',700,'end')
 label(1538,94,'30 × 30 texel    •    Xem ở 6 px/texel    •    Trong game 4 px/texel',20,'vien-la',400,'end')
 ids.forEach((i,j)=>{
  let d=data[i],y=132+j*310
  body+=rect(42,y,1496,2,G)
  label(42,y+41,d.name,28,'muc',700)
  label(536,y+40,'8 khung  ×  '+d.msPerFrame+' ms  =  '+d.totalMs+' ms     /     '+(d.loop?'Lặp':'Một lần'),21,'vien-la',700)
  label(1538,y+40,'Gốc tại '+d.anchor.label.charAt(0).toLowerCase()+d.anchor.label.slice(1)+'  ('+d.anchor.x+', '+d.anchor.y+')',21,'vien-da',400,'end')
  grids[i].forEach((g,t)=>{
   let x=42+t*188
   body+=rect(x,y+62,180,180,G,.34)+pixels(g,x,y+62,6)
   label(x+90,y+270,'0'+(t+1),17,'vien-da',700,'middle')
  })
 })
 if(k===3){
  let xs=[60,490,870,1030,1220,1400]
  body+=rect(42,450,1496,48,'muc')
  ;['Hiệu ứng','Mã dải','Khung','ms / khung','Tổng ms','Phát'].forEach((v,j)=>label(xs[j],481,v,19,'giay',700))
  data.forEach((d,i)=>{
   let y=498+i*48
   if(i%2===0)body+=rect(42,y,1496,48,G,.19)
   ;[d.name,d.id,8,d.msPerFrame,d.totalMs,d.loop?'Lặp':'Một lần'].forEach((v,j)=>label(xs[j],y+31,v,20,j===1?'vien-da':'muc',j?400:700))
  })
  label(42,1070,'Tọa độ gốc tính bằng texel từ góc trên trái, x tăng sang phải và y tăng xuống dưới.',19,'vien-la')
 }
 let file='a-to-'+(k+1)
 save(file,w,h,body);sheets.push({file,w,h})
})
async function render(){
 const browser=await chromium.launch()
 try{
 for(const {file,w,h} of [...sheets,...data.map(d=>({file:"a-"+d.id,w:960,h:120}))]){
  let page=await browser.newPage({viewport:{width:w,height:h}})
  await page.goto(require('url').pathToFileURL(__dirname+'/'+file+'.svg').href)
  await page.screenshot({omitBackground:true,path:file+'.png'})
  await page.close()
 }
 }finally{await browser.close()}
}

if(process.argv.includes('--sharp')){
 const sharp=require('sharp')
 for(const file of [...data.map(d=>'a-'+d.id),...sheets.map(s=>s.file)])
  sharp(file+'.svg').png().toFile(file+'.png')
}else render()
