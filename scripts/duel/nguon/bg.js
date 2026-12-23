// Bối cảnh vẽ tay bằng nét cọ: từng lớp canvas, trời → xa → giữa → sân → gần. Kích thước thiết kế 1400×790 (dư 60 px mỗi bên để dịch lớp).
(function(G){const W=1400,H=790;
G.paintWorld=function(pal,Q){
 let s=77;const R=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296),RR=(a,b)=>a+(b-a)*R();
 const layer=()=>{const c=document.createElement('canvas');c.width=W*Q;c.height=H*Q;const x=c.getContext('2d');x.scale(Q,Q);x.lineCap=x.lineJoin='round';return x};
 const hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));const mix=(a,b,k)=>{const A=hex(a),B=hex(b);return'#'+A.map((v,i)=>Math.round(Math.max(0,Math.min(255,v+(B[i]-v)*k))).toString(16).padStart(2,'0')).join('')};
 const poly=(x,p)=>{x.beginPath();p.forEach((q,i)=>i?x.lineTo(q[0],q[1]):x.moveTo(q[0],q[1]));x.closePath()};
 const lg=(x,x0,y0,x1,y1,st)=>{const g=x.createLinearGradient(x0,y0,x1,y1);st.forEach(([k,c])=>g.addColorStop(k,c));return g};
 const rg=(x,cx,cy,r,st)=>{const g=x.createRadialGradient(cx,cy,0,cx,cy,r);st.forEach(([k,c])=>g.addColorStop(k,c));return g};
 // ---- tán lá: chấm lá xếp từ tối tới sáng theo hướng nắng ----
 const leafDab=(x,px,py,r,a)=>{x.save();x.translate(px,py);x.rotate(a);x.beginPath();x.moveTo(-r,0);x.quadraticCurveTo(-r*.1,-r*.72,r,0);x.quadraticCurveTo(-r*.1,r*.72,-r,0);x.fill();x.restore()};
 const foliage=(x,blobs,cols,o={})=>{const L=o.L||[.55,-.83],sz=o.sz||6,den=o.den||1;const D=[];
  for(const [bx,by,br,sq=.8] of blobs){x.fillStyle=cols[0];x.beginPath();x.ellipse(bx,by,br*.93,br*sq*.93,0,0,7);x.fill();
   const n=br*br*sq/(sz*sz)*3.2*den;for(let i=0;i<n;i++){const a=R()*6.283,d=Math.sqrt(R())*1.08,dx=Math.cos(a)*d,dy=Math.sin(a)*d;const lit=(dx*L[0]+dy*L[1])*.62+(R()-.5)*.42+.42+(o.b||0);D.push([lit,bx+dx*br,by+dy*br*sq,a])}}
  D.sort((p,q)=>p[0]-q[0]);for(const [lit,px,py,a] of D){const k=Math.max(0,Math.min(cols.length-1,Math.floor(lit*cols.length)));x.fillStyle=cols[k];leafDab(x,px,py,sz*RR(.75,1.35),a+RR(-.9,.9))}};
 const cluster=(cx,cy,w,h,n,r)=>Array.from({length:n},()=>{const a=R()*6.28,d=Math.sqrt(R());return[cx+Math.cos(a)*d*w,cy+Math.sin(a)*d*h,r*RR(.65,1.2)]}).sort((a,b)=>b[1]-a[1]);
 // ---- mặt đá/gỗ có nét cọ ----
 const strokes=(x,p,o)=>{x.save();poly(x,p);x.clip();const xs=p.map(q=>q[0]),ys=p.map(q=>q[1]),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
  for(let i=0;i<o.n;i++){const px=RR(x0,x1),py=RR(y0,y1),l=RR(o.len[0],o.len[1]);x.globalAlpha=RR(.08,.34);x.strokeStyle=o.c[(R()*o.c.length)|0];x.lineWidth=RR(o.w[0],o.w[1]);const a=o.a+RR(-.14,.14);x.beginPath();x.moveTo(px,py);x.quadraticCurveTo(px+Math.cos(a)*l*.5+RR(-4,4),py+Math.sin(a)*l*.5+RR(-4,4),px+Math.cos(a)*l,py+Math.sin(a)*l);x.stroke()}x.restore()};
 const rock=(x,p,c,d,l)=>{poly(x,p);x.fillStyle=c;x.fill();strokes(x,p,{n:70,len:[10,60],w:[1.5,7],a:1.35,c:[d,d,l,c]});x.strokeStyle=d;x.globalAlpha=.55;x.lineWidth=1.6;x.stroke();x.globalAlpha=1};
 /** Khối gạch cổ: mặt trước có hàng gạch, mép trên sáng, vết nứt. */
 const wall=(x,X,Y,w,h,c,d,l,bh=26)=>{x.fillStyle=lg(x,X,Y,X,Y+h,[[0,c],[1,d]]);x.fillRect(X,Y,w,h);for(let y=Y,r=0;y<Y+h-2;y+=bh,r++){let q=X-(r%2)*bh*.9;while(q<X+w){const bw=bh*RR(1.5,2.5),a=Math.max(X,q),b=Math.min(X+w,q+bw),hh=Math.min(bh,Y+h-y);if(b-a>4){x.globalAlpha=RR(.0,.34);x.fillStyle=R()<.5?l:d;x.fillRect(a,y,b-a,hh);x.globalAlpha=.55;x.fillStyle=d;x.fillRect(a,y+hh-2.2,b-a,2.2);x.fillRect(b-2,y,2,hh);x.globalAlpha=.6;x.fillStyle=l;x.fillRect(a+1,y,b-a-3,1.6);if(R()<.2){x.globalAlpha=.6;x.strokeStyle=d;x.lineWidth=1.4;x.beginPath();let cx=RR(a,b),cy=y;x.moveTo(cx,cy);for(let i=0;i<4;i++)x.lineTo(cx+=RR(-7,7),cy+=hh/4);x.stroke()}}q+=bw}}
  x.globalAlpha=1;strokes(x,[[X,Y],[X+w,Y],[X+w,Y+h],[X,Y+h]],{n:w*h/500,len:[12,50],w:[2,9],a:1.5,c:[d,l,c]})};
 const vine=(x,X,Y,l,c)=>{x.strokeStyle=c[0];x.lineWidth=2;let px=X,py=Y;x.beginPath();x.moveTo(px,py);const P=[];for(let i=0;i<l/9;i++){px+=RR(-3,3);py+=9;x.lineTo(px,py);P.push([px,py])}x.stroke();P.forEach(q=>{x.fillStyle=c[1+((R()*(c.length-1))|0)];leafDab(x,q[0]+RR(-5,5),q[1],RR(4,7),RR(.4,2.7))})};
 const grass=(x,X,Y,n,w,h,c)=>{for(let i=0;i<n;i++){const px=X+RR(-w,w),py=Y+RR(-3,5),hh=h*RR(.5,1.2),b=RR(-.45,.45)*hh;x.fillStyle=c[(R()*c.length)|0];x.beginPath();x.moveTo(px-2.2,py);x.quadraticCurveTo(px+b*.2,py-hh*.6,px+b,py-hh);x.quadraticCurveTo(px+b*.3+3,py-hh*.5,px+2.4,py);x.fill()}};
 const out={};
 // ===== 1 TRỜI =====
 {const x=layer();x.fillStyle=lg(x,0,0,0,430,pal.sky.map((c,i)=>[i/(pal.sky.length-1),c]));x.fillRect(0,0,W,H);
  x.fillStyle=rg(x,760,250,520,[[0,pal.sun+'ff'],[.18,pal.sun+'cc'],[1,pal.sun+'00']]);x.fillRect(0,0,W,H);
  const cloud=(cx,cy,w,h)=>{const B=[];for(let i=0;i<26;i++){const k=R();B.push([cx+(k-.5)*w,cy-Math.sin(k*3.14)*h*R(),RR(.16,.34)*h+8])}
   for(const [c,dx,dy,m] of [[pal.cloud[0],0,9,1],[pal.cloud[1],2,3,.98],[pal.cloud[2],6,-3,.86],[pal.cloud[3],10,-8,.62]]){x.fillStyle=c;for(const b of B){x.beginPath();x.ellipse(b[0]+dx,b[1]+dy,b[2]*m*1.15,b[2]*m*.86,0,0,7);x.fill()}}
   };
  cloud(300,230,460,170);cloud(1130,210,560,200);cloud(700,120,300,80);
  x.fillStyle=lg(x,0,170,0,330,[[0,pal.haze+'00'],[1,pal.haze+'ee']]);x.fillRect(0,170,W,260);
  // núi xa, rừng xa
  for(const [y,a,c,c2] of [[285,56,pal.far[0],pal.haze],[315,36,pal.far[1],pal.haze]]){x.beginPath();x.moveTo(0,430);let v=y;for(let i=0;i<=W;i+=10){v=y-Math.abs(Math.sin(i*.0071+a)*a)-Math.abs(Math.sin(i*.019+a))*a*.4+RR(-2,2);x.lineTo(i,v)}x.lineTo(W,430);x.fillStyle=lg(x,0,y-a,0,400,[[0,c],[1,c2]]);x.fill()}
  // đảo treo có thác chảy ngược
  const isle=(cx,cy,w)=>{const p=[[cx-w,cy]];for(let i=0;i<=8;i++){const k=i/8;p.push([cx-w+2*w*k,cy+Math.sin(k*3.14)*w*1.25*RR(.75,1.1)])}p.push([cx+w,cy]);rock(x,p,pal.isle[0],pal.isle[1],pal.isle[2]);foliage(x,cluster(cx,cy-w*.06,w*.86,w*.1,9,w*.2),pal.leafFar,{sz:3});foliage(x,cluster(cx-w*.2,cy-w*.42,w*.34,w*.18,7,w*.23),pal.leafFar2,{sz:3})};
  isle(470,96,60);isle(1030,92,64);isle(1290,190,48);
  const fall=(X,Y,w,h)=>{x.fillStyle=lg(x,X,0,X+w,0,[[0,pal.fall[1]],[.4,pal.fall[0]],[1,pal.fall[1]]]);x.fillRect(X,Y,w,h);for(let i=0;i<w*2.2;i++){x.globalAlpha=RR(.2,.7);x.fillStyle=R()<.5?'#ffffff':pal.fall[2];x.fillRect(X+R()*w,Y+R()*h*.8,RR(.8,2.6),RR(16,h*.5))}x.globalAlpha=1};
  fall(458,0,13,92);fall(1020,0,11,92);
  // thác lớn giữa vòm
  out.fallRect=[688,120,96,250];rock(x,[[520,400],[540,250],[600,190],[688,170],[690,400]],pal.isle[0],pal.isle[1],pal.isle[2]);rock(x,[[784,170],[860,200],[930,262],[950,400],[782,400]],pal.isle[0],pal.isle[1],pal.isle[2]);fall(688,60,96,320);
  foliage(x,[...cluster(610,196,76,20,11,26),...cluster(860,214,70,22,11,26)],pal.leafFar,{sz:4});
  x.fillStyle=rg(x,736,380,190,[[0,'#ffffffee'],[.4,pal.haze+'bb'],[1,pal.haze+'00']]);x.fillRect(500,190,480,250);
  x.fillStyle=lg(x,0,220,0,420,[[0,pal.haze+'00'],[1,pal.haze+'99']]);x.fillRect(0,220,W,200);out.sky=x.canvas}
 // ===== 2 GIỮA: phế tích bậc thềm, vòm rễ, cây =====
 {const x=layer(),S=pal.stone,g=G.D;
  // thềm sau
  wall(x,-10,300,540,130,S[1],S[2],S[0],22);wall(x,930,300,480,130,S[1],S[2],S[0],22);wall(x,330,340,300,84,S[0],S[1],S[3],20);wall(x,850,340,260,84,S[0],S[1],S[3],20);
  for(let i=0;i<5;i++){x.fillStyle=i%2?S[3]:S[0];x.fillRect(630-i*6,412-i*11,220+i*12,11);x.fillStyle=S[2];x.globalAlpha=.6;x.fillRect(630-i*6,420-i*11,220+i*12,3);x.globalAlpha=1}
  // cây sau thềm
  const trunk=(X,Y,h,w,b)=>{const p=[[X-w,Y],[X-w*.5,Y-h*.4],[X-w*.45+b,Y-h],[X+w*.35+b,Y-h],[X+w*.5,Y-h*.4],[X+w*1.1,Y]];poly(x,p);x.fillStyle=pal.bark[1];x.fill();strokes(x,p,{n:60,len:[24,80],w:[2,6],a:1.5,c:pal.bark})};
  trunk(180,320,190,20,16);foliage(x,cluster(196,120,140,62,24,52),pal.leafR,{sz:7});trunk(1090,320,170,17,-10);foliage(x,cluster(1080,150,112,52,20,46),pal.leafY,{sz:7});trunk(430,340,120,11,6);foliage(x,cluster(436,220,66,34,14,31),pal.leafG,{sz:6});
  // vòm rễ cổ
  const root=(pts,w0,w1,n=1)=>{const N=60,cr=(i,k)=>{const q=j=>pts[Math.max(0,Math.min(pts.length-1,j))],a=q(i-1),b=q(i),c=q(i+1),d=q(i+2);return[0,1].map(z=>.5*(2*b[z]+(c[z]-a[z])*k+(2*a[z]-5*b[z]+4*c[z]-d[z])*k*k+(3*b[z]-a[z]-3*c[z]+d[z])*k*k*k))};const C=[];for(let i=0;i<=N;i++){const f=i/N*(pts.length-1),j=Math.min(pts.length-2,f|0);C.push(cr(j,f-j))}
   const nor=i=>{const a=C[Math.max(0,i-1)],b=C[Math.min(N,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;return[-(b[1]-a[1])/l,(b[0]-a[0])/l]};const wd=i=>(w0+(w1-w0)*i/N)*(1+.09*Math.sin(i*.9+pts[0][0]));const up=[],dn=[];C.forEach((c,i)=>{const n=nor(i),w=wd(i);up.push([c[0]+n[0]*w,c[1]+n[1]*w]);dn.unshift([c[0]-n[0]*w,c[1]-n[1]*w])});const p=[...up,...dn];poly(x,p);x.fillStyle=pal.bark[1];x.fill();
   x.save();poly(x,p);x.clip();for(let t=0;t<w0*2.2;t++){const o=RR(-1,1),lit=-o;x.globalAlpha=RR(.2,.62);x.strokeStyle=lit>.35?pal.bark[3]:lit>-.2?pal.bark[2]:pal.bark[0];x.lineWidth=RR(1.2,w0*.16);const i0=(R()*N*.8)|0,i1=Math.min(N,i0+8+(R()*24|0));x.beginPath();for(let i=i0;i<=i1;i++){const n=nor(i),w=wd(i)*(o+Math.sin(i*.5+t)*.05)*(C[i][0]<C[0][0]?1:1);const s=n[1]>0?-1:1;const q=[C[i][0]-n[0]*w*s*-1,C[i][1]-n[1]*w*s*-1];i===i0?x.moveTo(...q):x.lineTo(...q)}x.stroke()}x.globalAlpha=1;x.restore();x.strokeStyle=pal.bark[0];x.lineWidth=2;x.globalAlpha=.7;poly(x,p);x.stroke();x.globalAlpha=1};
  root([[470,440],[486,280],[560,130],[690,62],[830,66],[950,140],[1010,290],[1024,440]],40,34);root([[430,440],[452,300],[540,110],[660,30],[800,20],[900,70]],21,9);root([[1062,440],[1044,300],[980,150],[860,40],[720,34],[620,80]],20,8);root([[505,440],[520,320],[590,170],[700,104],[790,96]],13,6);root([[985,440],[976,330],[920,200],[830,120],[760,104]],13,5);
  foliage(x,[...cluster(560,104,48,26,9,27),...cluster(720,66,96,20,16,26),...cluster(900,92,54,26,10,28)],pal.leafG,{sz:6});for(const [a,b,l] of [[560,140,90],[610,110,60],[668,96,100],[840,100,84],[888,130,60],[930,150,110],[520,190,120],[985,220,100]])vine(x,a,b,l,pal.vine);
  for(const [a,b] of [[668,204],[840,192],[560,238]]){x.fillStyle=rg(x,a,b,34,[[0,pal.lamp+'ff'],[.3,pal.lamp+'99'],[1,pal.lamp+'00']]);x.fillRect(a-34,b-34,68,68);x.fillStyle='#fff6cf';x.beginPath();x.ellipse(a,b,7,9,0,0,7);x.fill()}
  // bụi thềm
  foliage(x,[...cluster(110,322,150,16,16,28),...cluster(400,346,70,10,10,20)],pal.leafG,{sz:6});foliage(x,[...cluster(1240,316,150,16,16,29),...cluster(980,348,70,10,10,20)],pal.leafG,{sz:6});foliage(x,cluster(290,318,46,14,9,24),pal.leafY,{sz:6});foliage(x,cluster(1130,322,44,14,9,25),pal.leafR,{sz:6});out.mid=x.canvas}
 // ===== 3 SÂN ĐÁ phối cảnh =====
 {const x=layer(),hz=330,cam=250;const pr=(X,Z)=>[760+X*620/Z,hz+cam*1.62/Z];const S=pal.floor;
  x.fillStyle=lg(x,0,400,0,H,[[0,S[4]],[1,S[3]]]);x.fillRect(0,405,W,H-405);
  const Zs=[];for(let z=.78;z<5.4;z*=1.165)Zs.push(z);for(let j=Zs.length-2;j>=0;j--){const z0=Zs[j],z1=Zs[j+1],cw=.62;for(let i=-9;i<9;i++){const o=(j%2)*.5*cw,sp=R()<.3;const parts=sp?[[0,.5],[.5,1]]:[[0,1]];for(const [u,v] of parts){const g=.012*z0+.004,X0=(i+u)*cw*1.05+o+g,X1=(i+v)*cw*1.05+o-g,j4=()=>RR(-.035,.035);const zz0=z0*(1+.013),zz1=z1*(1-.013);const cut=R()<.35?RR(.06,.16):0;
    const q=[[X0+j4(),zz0+cut*.4],[X0+cut,zz0],[X1+j4(),zz0+j4()*.3],[X1+j4(),zz1],[X0+j4()*.6,zz1+j4()*.3]].map(a=>pr(a[0],Math.max(.6,a[1])));if(q.every(a=>a[0]<-40||a[0]>W+40))continue;
    const dist=Math.min(1,(z0-.7)/3.6);const base=mix(mix(S[(R()*3)|0],S[(R()*3)|0],R()),S[5],dist*.55);x.save();x.translate(0,2.4/z0*1.6);poly(x,q);x.fillStyle=S[3];x.fill();x.restore();poly(x,q);x.fillStyle=base;x.fill();
    strokes(x,q,{n:26/z0+5,len:[20/z0,120/z0],w:[1.5,12/z0],a:RR(-.12,.12),c:[S[3],S[5],S[0],S[2]]});
    x.strokeStyle=S[5];x.globalAlpha=.85;x.lineWidth=2.2/z0+.5;x.beginPath();x.moveTo(...q[4]);x.lineTo(...q[3]);x.stroke();x.globalAlpha=.5;x.beginPath();x.moveTo(...q[3]);x.lineTo(...q[2]);x.stroke();x.globalAlpha=1;
    if(R()<.3){x.strokeStyle=S[3];x.lineWidth=1.8/z0+.4;x.globalAlpha=.75;let k=R();let a=[q[4][0]+(q[3][0]-q[4][0])*k,q[4][1]];x.beginPath();x.moveTo(...a);for(let t=1;t<5;t++){a=[a[0]+RR(-26,26)/z0,q[4][1]+(q[1][1]-q[4][1])*t/5*RR(.8,1.1)];x.lineTo(...a)}x.stroke();x.globalAlpha=1}
    if(R()<.22&&z0>1.05)grass(x,q[1][0],q[1][1],6,16/z0,17/z0,pal.grass)}}}
  // vòng cổ ngữ khảm trên sân
  const ring=(r,w,c,a)=>{x.beginPath();for(let i=0;i<=120;i++){const t=i/120*6.2832,q=pr(.12+Math.cos(t)*r,2.02+Math.sin(t)*r*.92);i?x.lineTo(...q):x.moveTo(...q)}x.strokeStyle=c;x.lineWidth=w;x.globalAlpha=a;x.stroke();x.globalAlpha=1};
  ring(1.16,11,S[3],.55);ring(1.16,6,pal.rune,.75);ring(1.16,2,'#fff6d6',.9);ring(.96,4,S[3],.5);ring(.96,2,pal.rune,.8);for(let i=0;i<16;i++){const t=i/16*6.283,a=pr(.12+Math.cos(t)*1.0,2.02+Math.sin(t)*.92),b=pr(.12+Math.cos(t+.08)*1.12,2.02+Math.sin(t+.08)*1.03);x.strokeStyle=pal.rune;x.lineWidth=3;x.globalAlpha=.8;x.beginPath();x.moveTo(...a);x.lineTo(...b);x.stroke();x.globalAlpha=1}
  // vệt nắng và bóng cây trên sân
  x.save();x.beginPath();x.rect(0,404,W,H);x.clip();x.globalCompositeOperation='soft-light';x.fillStyle=rg(x,760,430,560,[[0,'#fff4cc'],[.5,'#ffd79488'],[1,'#00000000']]);x.fillRect(0,400,W,400);x.globalCompositeOperation='multiply';x.filter=`blur(${7*Q}px)`;for(let i=0;i<46;i++){const px=R()<.5?RR(-60,430):RR(980,W+60),py=RR(430,H);x.globalAlpha=.2;x.fillStyle=pal.shade;x.beginPath();x.ellipse(px,py,RR(40,130),RR(8,26),RR(-.2,.2),0,7);x.fill()}x.filter='none';x.globalAlpha=1;x.fillStyle=lg(x,0,560,0,H,[[0,'#ffffff'],[1,pal.shade2]]);x.fillRect(0,400,W,400);x.restore();
  x.fillStyle=lg(x,0,400,0,470,[[0,pal.haze+'aa'],[1,pal.haze+'00']]);x.fillRect(0,400,W,80);
  // mép sân: bồn cỏ, đá đổ
  foliage(x,[...cluster(60,428,190,12,18,24),...cluster(330,424,90,6,10,14)],pal.leafG,{sz:6});foliage(x,[...cluster(1330,430,170,12,16,25),...cluster(1090,424,80,6,10,14)],pal.leafG,{sz:6});for(let i=0;i<26;i++)grass(x,i<13?RR(0,430):RR(1010,W),RR(424,446),9,20,30,pal.grass);
  for(let i=0;i<64;i++){const px=i%2?RR(0,440):RR(1000,W),py=RR(410,446),c=pal.flower[(R()*pal.flower.length)|0];for(let k=0;k<5;k++){x.fillStyle=c;x.beginPath();x.ellipse(px+Math.cos(k*1.257)*3.4,py+Math.sin(k*1.257)*3,2.7,2.3,0,0,7);x.fill()}x.fillStyle='#fff3b0';x.beginPath();x.arc(px,py,1.8,0,7);x.fill()}out.floor=x.canvas}
 // ===== 4 CỘT CỔ hai bên (tối hơn, đóng khung) =====
 {const x=layer(),S=pal.pillar;const col=(X,w,y1)=>{wall(x,X,-20,w,y1+20,S[0],S[1],S[2],38);x.fillStyle=lg(x,X,0,X+w,0,X<600?[[0,pal.shade+'cc'],[.55,pal.shade+'33'],[1,'#ffe2a055']]:[[0,'#ffe2a066'],[.4,pal.shade+'22'],[1,pal.shade+'cc']]);x.fillRect(X,-20,w,y1+20);wall(x,X-16,y1-34,w+32,40,S[2],S[0],S[3],40);wall(x,X-28,y1+4,w+56,26,S[0],S[1],S[2],30);
   const cx=X+w/2;x.save();x.shadowColor=pal.rune;x.shadowBlur=22*Q;x.strokeStyle=pal.rune;x.lineWidth=7;x.beginPath();x.ellipse(cx,150,w*.2,w*.27,0,0,7);x.stroke();x.beginPath();x.moveTo(cx,150-w*.13);x.lineTo(cx+w*.07,150);x.lineTo(cx,150+w*.13);x.lineTo(cx-w*.07,150);x.closePath();x.stroke();for(const k of [-.34,.34]){x.lineWidth=4;x.beginPath();x.moveTo(cx+k*w,-20);x.lineTo(cx+k*w,y1-70);x.stroke()}x.beginPath();x.moveTo(cx,150+w*.27);x.lineTo(cx,y1-60);x.stroke();x.strokeStyle='#fff8dc';x.shadowBlur=6*Q;x.lineWidth=2;x.beginPath();x.ellipse(cx,150,w*.2,w*.27,0,0,7);x.stroke();x.restore()};
  col(20,150,408);col(1180,136,404);
  for(const [a,b,l] of [[40,-10,200],[150,-10,130],[95,-10,90],[1200,-10,150],[1290,-10,230],[1250,-10,80]])vine(x,a,b,l,pal.vine);
  foliage(x,[...cluster(96,426,130,14,14,30)],pal.leafD,{sz:8});foliage(x,[...cluster(1260,424,120,14,14,30)],pal.leafD,{sz:8});foliage(x,cluster(30,402,60,30,8,34),pal.leafR,{sz:8});foliage(x,cluster(1350,398,50,30,8,34),pal.leafR,{sz:8});
  out.side=x.canvas}
 // ===== 5 GẦN: tán lá góc, mờ =====
 {const x=layer();x.filter=`blur(${2.4*Q}px)`;const t=layer();foliage(t,[...cluster(60,10,190,44,18,56),...cluster(1330,0,170,30,14,50)],pal.leafD,{sz:15});foliage(t,cluster(1390,770,110,60,12,60),pal.leafD,{sz:16});x.setTransform(1,0,0,1,0,0);x.drawImage(t.canvas,0,0);out.near=x.canvas}
 return out};
G.PAL={
 A:{sky:['#5fc3c4','#9bdcc6','#ffe6b4','#ffd29a'],sun:'#fff3c0',cloud:['#eab7a6','#ffd9bd','#fff0d6','#fffdf4'],haze:'#ffe9c0',far:['#a9cfae','#8cc398'],isle:['#c99a78','#96634f','#efcb9b'],leafFar:['#5ba072','#7dbd77','#a8d87d','#d6ee9a'],leafFar2:['#c9606a','#e8837a','#ffab8e','#ffd2a8'],fall:['#f4fff6','#bfe8dc','#d8f6ea'],
  stone:['#d9b08a','#b98a70','#7b5260','#f3d3a4'],bark:['#5a3340','#87513f','#b97a4e','#efbd78'],leafR:['#7a2440','#a93650','#d94f58','#f57b62','#ffab78','#ffd59a'],leafY:['#a2542c','#cd7a2c','#f0a232','#ffc648','#ffe27a','#fff2b0'],leafG:['#24573f','#35804a','#58a849','#8ccb4e','#c2e664','#ecf79a'],leafD:['#17392f','#22543a','#357c43','#5fa647','#9ccf57'],vine:['#2f6b3e','#3f8f48','#6fb94c','#a9da5b'],lamp:'#ffc24a',
  floor:['#d8a981','#c89374','#e6bd8f','#80525a','#a8755f','#ffe0ac'],rune:'#ff9d3c',grass:['#4b9a46','#7fc44c','#b9e362','#e2f58c'],shade:'#6a3560',shade2:'#d8a9b4',flower:['#ff7a6b','#ffb347','#ffffff','#ff9ecb'],pillar:['#a2705f','#5c3550','#cf9a78','#f1c795']},
 B:{sky:['#4b2a72','#a0467f','#f5806a','#ffc27a'],sun:'#ffd98a',cloud:['#7a3a78','#c4577f','#ff9478','#ffd6a0'],haze:'#ffb07c',far:['#8f4f84','#74407a'],isle:['#8d5578','#54305f','#e69a7c'],leafFar:['#4a4a72','#6d5f7c','#a87f7a','#e8b27c'],leafFar2:['#7d2c5c','#b13f66','#ea6a68','#ffab7a'],fall:['#fff0d0','#ffc79a','#ffe2b8'],
  stone:['#a87083','#7d4c70','#4a2a55','#f0a985'],bark:['#331a3c','#5a3050','#93555a','#f0a070'],leafR:['#5a1840','#8e2450','#c93a58','#f55f5c','#ff9468','#ffcb86'],leafY:['#7a3040','#ab4a3c','#dd7a38','#ffa83e','#ffcf62','#ffeaa0'],leafG:['#1f3550','#2c5560','#3f7d66','#74a862','#c0cc68','#ffe58a'],leafD:['#1d1638','#2a2550','#3a4568','#5c7a6c','#a8a868'],vine:['#2b4a50','#3c6e5e','#6f9f60','#c9cc6c'],lamp:'#ffd25a',
  floor:['#a86a7a','#94587a','#bf7f7c','#43264f','#7a4668','#ffb98a'],rune:'#ffc23c',grass:['#3a6a5a','#689a5c','#b2bb62','#ffe08a'],shade:'#3a1a52',shade2:'#a878b4',flower:['#ff6f7f','#ffc05a','#ffe9d0','#ff8fd0'],pillar:['#6e4068','#37204a','#a8647a','#eaa084']},
 hang:{sky:['#2a1238','#4a1d50','#7a2f5e','#c05a68'],sun:'#ff9a8a',cloud:['#381a48','#4e2458','#6e3266','#94466e'],haze:'#b0567a',far:['#4a2250','#351640'],isle:['#5a3050','#32183a','#a05a6c'],leafFar:['#2c1436','#4a2046','#7a3058','#b0486a'],leafFar2:['#5a1848','#8e2460','#d0407c','#ff7ab0'],fall:['#ffd6e4','#ff9cc0','#ffc0d8'],
  stone:['#7e5a72','#5e3f5c','#331c3c','#d08e90'],bark:['#170b1e','#301836','#5e2f4e','#b0647a'],leafR:['#5a1040','#8e1c58','#c93278','#f55a98','#ff94bc','#ffd0e0'],leafY:['#5a1c40','#8e3048','#d05a48','#ff8a4e','#ffb870','#ffe2a8'],leafG:['#24102e','#3a1a40','#5c2850','#8a3c60','#c05a74','#f09a90'],leafD:['#120818','#200e28','#36183a','#58264c','#8a3a5c'],vine:['#36183a','#5c2850','#c93278','#ff7ab0'],lamp:'#ff8ac0',
  floor:['#9a7484','#86607a','#b08a90','#33183c','#6a4664','#ffc4a8'],rune:'#ff5fa2',grass:['#8e1c58','#d0407c','#ff7ab0','#ffc0d8'],shade:'#1c0a28',shade2:'#8a6494',flower:['#ff5fa2','#ffc0d8','#ff8a4e','#ffd9a0'],pillar:['#4c2e4c','#241030','#7e4c68','#c88490']},
};

})(window);
