// Dựng từng mảnh véc-tơ thành ảnh lớn SSx texel, không khử răng cưa, nét viền dày theo texel.
const {chromium}=require('playwright');const fs=require('fs');const SS=8;
const SC=JSON.parse(process.argv[2]);const D=JSON.parse(fs.readFileSync(require('path').join(__dirname,'../nguon/pets.json')));
const RC={'bo-den':[['#5fd9ae','#2cc498'],['#279c86','#118579'],['#b4f5d3','#80e9bc'],['url(#mem)','#80e9bc'],['#143b3c','#153e40'],['#fffbe0','#c7ffe1']]};
(async()=>{const b=await chromium.launch(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{});const p=await b.newPage();const out={};
for(const [k,sc] of Object.entries(SC)){const pet=D[k.split('#')[0]];out[k]=[];
 for(const q of pet.parts){if(q.n==='glow')continue;
  const [x,y,w,h]=q.b;const X=Math.floor(x*sc)-2,Y=Math.floor(y*sc)-2,W=Math.ceil((x+w)*sc)+2-X,H=Math.ceil((y+h)*sc)+2-Y;
  let z=q.s;
  const rc=RC[k.split('/')[0]];if(rc)for(const [a,c] of rc)z=z.split(a).join(c);
  const s=z.replace(/stroke-width="([\d.]+)"/g,(m,v)=>{v=+v;const t=v*sc;return `stroke-width="${(v<=5?Math.max(t,Math.min(1.0,.28+v*.2)):Math.max(t,.9))/sc}"`});
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges" viewBox="${X/sc} ${Y/sc} ${W/sc} ${H/sc}" width="${W*SS}" height="${H*SS}"><defs>${pet.defs}</defs>${s}</svg>`;
  await p.setViewportSize({width:W*SS,height:H*SS});await p.setContent(`<body style="margin:0;background:transparent">${svg.replace('<svg','<svg style="display:block"')}`);
  const f=`v/${k.replace(/[/#]/g,'_')}_${q.n}.png`;await p.screenshot({path:f,omitBackground:true});
  out[k].push({n:q.n,f,X,Y,o:q.o.map(v=>v*sc)});}}
fs.writeFileSync('v/index.json',JSON.stringify({sc:SC,pets:out}));await b.close()})()
