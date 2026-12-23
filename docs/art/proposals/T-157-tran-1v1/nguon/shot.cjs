const {chromium}=require('playwright');
(async()=>{const [,,s,ts,out,ss='2']=process.argv;const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});const p=await b.newPage({viewport:{width:1280,height:720}});p.on('console',m=>m.type()=='error'&&console.log(m.text().slice(0,900)));p.on('pageerror',e=>console.log(e.message));
await p.goto(`http://localhost:5199/index.html?s=${s}&ss=${ss}`);await p.waitForFunction('window.READY',null,{timeout:60000});await p.evaluate(()=>document.fonts.ready);
let [a,z,d]=ts.includes(':')?ts.split(':').map(Number):[0,0,0];const L=d?Array.from({length:Math.round((z-a)/d)},(_,i)=>a+i*d):ts.split(',').map(Number);
const t0=Date.now();for(const t of L){await p.evaluate(t=>seek(t),t);await p.screenshot({path:`${out}-${String(Math.round(t*1000)).padStart(5,'0')}.png`})}console.log(s,L.length,'khung',Date.now()-t0,'ms');await b.close()})()
