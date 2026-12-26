const {chromium}=require('playwright-core');const fs=require('fs');
(async()=>{fs.mkdirSync('out',{recursive:true});
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome'});
const mem=new Map();
const force=async(p,dir,ws)=>p.route('**/api.open-meteo.com/**',async r=>{const u=r.request().url();let s=mem.get(u);if(!s){try{const x=await r.fetch();if(x.status()!==200){console.log('open-meteo',x.status());return r.fulfill({response:x}).catch(()=>{});}s=await x.text();mem.set(u,s);}catch(e){return}}
 const j=JSON.parse(s);const l=Array.isArray(j)?j:[j];if(dir!=null)for(const o of l){for(const k in o.hourly){if(/^wind_direction/.test(k))o.hourly[k]=o.hourly[k].map(()=>dir);if(/^wind_speed/.test(k))o.hourly[k]=o.hourly[k].map(()=>ws);}}r.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(j)}).catch(()=>{});});
const run=async(name,dir,ws,vp,zooms)=>{const p=await b.newPage({viewport:vp,deviceScaleFactor:1.5});let dem=0,demB=0,bad=[];
 p.on('response',async r=>{if(r.url().includes('elevation-tiles')){dem++;if(r.status()!==200)bad.push(r.status());try{demB+=(await r.body()).length}catch(e){}}});
 p.on('pageerror',e=>console.log(name,'PAGEERROR',e.message));p.on('console',m=>{if(m.type()==='error')console.log(name,'CONSOLE',m.text())});
 await force(p,dir,ws);await p.goto('http://localhost:8000/flugcheck.html');await p.waitForTimeout(12000);
 await p.evaluate(()=>{const d=document.querySelector('details.lyr');if(d)d.open=false});
 await p.screenshot({path:`out/${name}-z9.png`});
 console.log(name,'DEM-Kacheln',dem,(demB/1e6).toFixed(1)+' MB',bad.length?'Fehler '+bad:'','| Menü:',await p.evaluate(()=>document.querySelector('em[data-cnt=lee]').textContent));
 let k=9;for(const [x,y,n] of zooms){for(let i=0;i<n;i++){await p.mouse.move(x,y);await p.mouse.wheel(0,-120);await p.waitForTimeout(900);k++;}await p.waitForTimeout(6000);await p.screenshot({path:`out/${name}-z${k}.png`});}
 console.log(name,'gesamt DEM',dem,(demB/1e6).toFixed(1)+' MB');
 return p;};
let p=await run('real',null,0,{width:412,height:800},[]);await p.close();
p=await run('sw25',225,25,{width:900,height:800},[[640,460,2],[640,460,1],[640,460,1]]);
await p.mouse.click(660,330);await p.waitForTimeout(2500);await p.screenshot({path:'out/sw25-klick.png'});await p.close();
p=await run('nw12',315,12,{width:900,height:800},[[640,460,2],[640,460,1]]);await p.close();
p=await run('w5',270,5,{width:412,height:800},[]);await p.close();
/* Zwischenspeicher: 3× öffnen + 2× Aktualisieren → nur 1 Abruf (4 Pakete) */
const c=await b.newContext({viewport:{width:412,height:800}});p=await c.newPage();let n=0;p.on('request',r=>{if(r.url().includes('open-meteo'))n++});await force(p,null,0);
await p.goto('http://localhost:8000/flugcheck.html');await p.waitForTimeout(9000);const n1=n;for(let i=0;i<2;i++){await p.goto('http://localhost:8000/index.html');await p.goto('http://localhost:8000/flugcheck.html');await p.waitForTimeout(3000);}
await p.click('#reload');await p.waitForTimeout(1500);console.log('Abrufe beim 1. Öffnen',n1,'· nach 3× Öffnen + Aktualisieren',n,'|',await p.textContent('#status'),'| Startplätze',await p.locator('.site').count());
await p.goto('http://localhost:8000/index.html');await p.waitForTimeout(1000);await p.screenshot({path:'out/menue.png'});
await b.close();process.exit(0)})().catch(e=>{console.log(e);process.exit(1)});
