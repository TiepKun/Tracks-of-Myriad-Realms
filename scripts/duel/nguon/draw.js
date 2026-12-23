// Bộ vẽ véc-tơ kiểu anime: đường cong qua điểm, bóng cel bằng hình dời, viền sáng, viền mảnh cùng tông.
(function(G){
let uid=0;const f1=n=>Math.round(n*10)/10;
const tr=(p,o)=>p.map(q=>[q[0]+o[0],q[1]+o[1],q[2]]);
/** Catmull-Rom kín; điểm có phần tử thứ ba = 1 là góc nhọn. */
function S(p,open){const n=p.length,g=i=>open?p[Math.max(0,Math.min(n-1,i))]:p[(i+n)%n];let d=`M${f1(p[0][0])},${f1(p[0][1])}`;const m=open?n-1:n;
 for(let i=0;i<m;i++){const a=g(i-1),b=g(i),c=g(i+1),e=g(i+2),k=.17;const l=Math.hypot(c[0]-b[0],c[1]-b[1]);
  const T=(u,v,w)=>{const x=w[0]-u[0],y=w[1]-u[1],h=Math.hypot(x,y)||1;return[x/h*l*k*2,y/h*l*k*2]};
  const t1=b[2]?[(c[0]-b[0])*k,(c[1]-b[1])*k]:T(a,b,c),t2=c[2]?[(c[0]-b[0])*k,(c[1]-b[1])*k]:T(b,c,e);
  d+=`C${f1(b[0]+t1[0])},${f1(b[1]+t1[1])} ${f1(c[0]-t2[0])},${f1(c[1]-t2[1])} ${f1(c[0])},${f1(c[1])}`}
 return d+(open?'':'Z')}
/** Mảng màu. o: c màu, sh [dx,dy,màu] bóng, rim [dx,dy,màu] viền sáng, in: chi tiết bị cắt trong hình, l màu viền, w độ dày. */
function P(p,o){const id='k'+(++uid),d=typeof p==='string'?p:S(p);const cr=(v)=>`<path fill-rule="evenodd" fill="${v[2]}" d="${d}${S(tr(p,v))}"/>`;
 let s=`<clipPath id="${id}"><path d="${d}"/></clipPath><path d="${d}" fill="${o.c}"/><g clip-path="url(#${id})">`;
 if(o.sh)for(const v of(Array.isArray(o.sh[0])?o.sh:[o.sh]))s+=cr(v);if(o.in)s+=o.in;if(o.rim)s+=cr(o.rim);s+='</g>';
 if(o.w!==0)s+=`<path d="${d}" fill="none" stroke="${o.l||'#2c1836'}" stroke-width="${o.w||3.2}" stroke-linejoin="round"/>`;return s}
const L=(p,c,w,o=1)=>`<path d="${S(p,true)}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" opacity="${o}"/>`;
const F=(p,c,o=1)=>`<path d="${S(p)}" fill="${c}" opacity="${o}"/>`;
/** Lông vũ nhọn dài theo +x rồi xoay. */
function Fe(x,y,a,len,w,o){const p=[[0,0,1],[len*.22,-w*.62],[len*.62,-w*.8],[len,w*.12,1],[len*.7,w*.72],[len*.25,w*.62]];const lo=[[0,0,1],[len*.5,w*.02],[len,w*.12,1],[len*.7,w*.8],[len*.25,w*.7]];
 let i=F(lo,o.d);if(o.t)i+=`<path d="M${len*.66},${-w} L${len*.74},${w*.02} L${len*.68},${w} L${len*1.1},${w} L${len*1.1},${-w}Z" fill="${o.t}"/><path d="M${len*.74},${w*.02} L${len*.68},${w} L${len*1.1},${w} L${len},${w*.12}Z" fill="${o.t2||o.t}"/>`;
 if(o.m)i+=`<path d="M${len*.44},${-w} L${len*.5},0 L${len*.46},${w} L${len*.53},${w} L${len*.58},0 L${len*.52},${-w}Z" fill="${o.m}"/>`;
 return `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(a)})">${P(p,{c:o.c,in:i,l:o.l,w:o.w||2.4,rim:o.r?[0,5,o.r]:null})}</g>`}
const lerp=(a,b,k)=>a+(b-a)*k;
/** Quạt lông từ điểm a tới b, góc a0→a1, dài l0→l1. */
function Fan(n,a,b,a0,a1,l0,l1,w0,w1,o,rev){let s='';for(let j=0;j<n;j++){const i=rev?n-1-j:j,k=n<2?0:i/(n-1);s+=Fe(lerp(a[0],b[0],k),lerp(a[1],b[1],k),lerp(a0,a1,k),lerp(l0,l1,k)*(1+(i%2?-.03:.03)),lerp(w0,w1,k),typeof o==='function'?o(i,k):o)}return s}
/** Mắt anime; góc nghiêng mí trên theo a. */
function Eye(x,y,r,o){const id='e'+(++uid),sx=o.sx||.78,m=o.flip?-1:1;const wh=[[-r*sx,-r*.55,1],[0,-r*.92],[r*sx*1.05,-r*.35,1],[r*sx*.8,r*.55],[0,r*.95],[-r*sx*.85,r*.5]];const d=S(wh);
 return `<g transform="translate(${x} ${y}) scale(${m} 1) rotate(${o.a||0})"><clipPath id="${id}"><path d="${d}"/></clipPath><path d="${d}" fill="#fffaf0"/><g clip-path="url(#${id})"><rect x="${-r*2}" y="${-r*1.2}" width="${r*4}" height="${r*.75}" fill="#d9c7dc"/>
 <ellipse cx="${o.lx||-r*.06}" cy="${r*.05}" rx="${r*.6}" ry="${r*.86}" fill="${o.i2}"/><ellipse cx="${o.lx||-r*.06}" cy="${r*.32}" rx="${r*.46}" ry="${r*.5}" fill="${o.i}"/><ellipse cx="${o.lx||-r*.06}" cy="${r*.02}" rx="${r*.24}" ry="${r*.46}" fill="#2a1230"/><ellipse cx="${(o.lx||-r*.06)}" cy="${-r*.5}" rx="${r*.62}" ry="${r*.34}" fill="#2a1230" opacity=".45"/>
 <circle cx="${(o.lx||0)-r*.26}" cy="${-r*.28}" r="${r*.2}" fill="#fff"/><circle cx="${(o.lx||0)+r*.2}" cy="${r*.44}" r="${r*.1}" fill="#fff"/></g>
 <path d="M${-r*sx*1.18},${-r*.42} Q${-r*.3},${-r*1.22} ${r*sx*1.3},${-r*.5} L${r*sx*1.02},${-r*.2} Q${r*.1},${-r*.86} ${-r*sx*1.0},${-r*.4}Z" fill="#2a1230"/><path d="M${-r*.5},${r*.88} Q0,${r*1.12} ${r*.5},${r*.72}" stroke="#2a1230" stroke-width="${r*.07}" fill="none"/></g>`}
G.D={S,P,L,F,Fe,Fan,Eye,lerp};
})(typeof window==='undefined'?globalThis:window);
