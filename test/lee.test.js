/* Prüft die Lee-Berechnung aus www/flugcheck.html an künstlichen Bergen gegen Handrechnung: node test/lee.test.js */
const fs=require('fs');const h=fs.readFileSync(__dirname+'/../www/flugcheck.html','utf8');
eval(h.slice(h.indexOf('/* ===== LEE-START'),h.indexOf('/* ===== LEE-ENDE')).replace(/const /g,'var '));
const res=25, W=900, H=60;
function ridge(slopeW,slopeL,top,cx=300){const a=new Int16Array(W*H);for(let y=0;y<H;y++)for(let x=0;x<W;x++){const d=(x-cx)*res;const z=d<0?top+d*slopeW:top-d*slopeL;a[y*W+x]=Math.round(Math.max(0,z)*8);}return{a,w:W,h:H};}
// Wind aus W (270°): gegen den Wind = -x. Einzelstrahl (ohne Fächer) gegen Handrechnung
const steps=leeSteps(res); let ok=true;
const chk=(n,c,x)=>{ok=ok&&c;console.log(c?'OK  ':'FAIL',n,x??'');};
let dem=ridge(.5,.5,500);
const zone=(dem,v)=>{const o={a:null,k:null};for(let x=302;x<W-1;x++){const r=leeRay(dem,x+.5,30.5,-1,0,steps,res);if(r*leeK(v)>=1)o.a=(x-300)*res;if(r>=LEE_CORE)o.k=(x-300)*res;}return o;};
// Kamm 500 m, Hang 1:2, Talboden 0 m. Pagen 9,654 km/h = 6 mph → 6*500 = 3000 m; 3h → 1500 m; 16,09 km/h = 10 mph → 5000 m (Deckel)
let z=zone(dem,9.654);chk('Auslauf 6 mph × 500 m = 3000 m',Math.abs(z.a-3000)<=100,z.a);chk('Kern 3 × 500 m = 1500 m',Math.abs(z.k-1500)<=100,z.k);
z=zone(dem,16.09);chk('Auslauf 10 mph → 5000 m',Math.abs(z.a-5000)<=350,z.a);
// DHV-Beispiel: Berg 300 m, 15 km/h → ca. 3 km (genau 2797 m)
z=zone(ridge(.5,.5,300),15);chk('DHV-Beispiel 300 m, 15 km/h → 2797 m',Math.abs(z.a-2797)<=100,z.a);
// Luvseite frei
let luv=0;for(let x=20;x<300;x++)luv=Math.max(luv,leeRay(dem,x+.5,30.5,-1,0,steps,res));chk('Luvhang ohne Lee',luv===0,luv);
// sanfter Rücken 1:5 → kein Lee
z=zone(ridge(.2,.2,300),30);chk('sanfter Rücken ohne Lee',z.a===null&&z.k===null,JSON.stringify(z));
// steiles Luv, sanftes Lee → kein Lee
z=zone(ridge(.8,.2,300),30);chk('sanfte Leeseite ohne Lee',z.a===null,JSON.stringify(z));
// Windrichtung umgedreht: Lee auf der anderen Seite
chk('Wind aus Ost: Lee im Westen',leeRay(dem,250.5,30.5,1,0,steps,res)>.33 && leeRay(dem,350.5,30.5,1,0,steps,res)===0);
// Raster: gleiche Grenzen, Wind 5 km/h → leer
const big=(()=>{const a=new Int16Array(900*900);for(let y=0;y<900;y++)for(let x=0;x<900;x++)a[y*900+x]=Math.round(Math.max(0,500-Math.abs(x-300)*res*.5)*8);return{a,w:900,h:900};})();
let t0=Date.now();let R=leeRaster(big,250,300,2,128,res,()=>[-1,0,9.654,1]);const ms=Date.now()-t0;
const row=64;let last=0,lastK=0,first=-1;for(let i=0;i<128;i++){const v=R[(row*128+i)*2],k=R[(row*128+i)*2+1];if(v>.22){last=i;if(first<0)first=i;}if(k>.5)lastK=i;}
const m=i=>((250+(i+.5)*2)-300)*res;chk('Raster Auslauf ~3000 m (Fächer ±15° kürzt)',m(last)>2700&&m(last)<=3100,m(last));chk('Raster Kern ~1500 m',m(lastK)>1250&&m(lastK)<=1600,m(lastK));chk('Raster beginnt hinter dem Kamm',m(first)>0,m(first));
R=leeRaster(big,250,300,2,128,res,()=>[-1,0,5,1]);chk('5 km/h: keine Fläche',Math.max(...R)===0);
R=leeRaster(big,250,300,2,128,res,()=>[-1,0,30,1]);console.log('Rechenzeit je Kachel',ms,'ms');console.log(ok?'ALLE OK':'FEHLER');
process.exit(ok?0:1);
