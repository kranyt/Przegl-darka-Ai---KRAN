// Sprawdza, że każdy poziom da się przejść, także z kompletem rosy.
// Uruchom: node gra/test.js   (bez przeglądarki, każdy wariant w osobnym wątku)
const {Worker,isMainThread,workerData,parentPort}=require('worker_threads'),fs=require('fs'),path=require('path');
const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
const src=html.slice(html.indexOf('/* ===== Poziomy'),html.indexOf('const MENU=build'));
const {MAPS,step,fresh}=new Function(src+';return{MAPS,step,fresh}')();
// Przycisk może zmienić stan tylko co N kroków symulacji (N=8: ok. 0,07-0,09 s), więc przejście nie wymaga refleksu co do klatki.
function solve(L,N,all){
  const dews=L.cells.flat().filter(o=>o.t=='dew');let far=0,layer=[{s:fresh(),h:0}];
  while(layer.length){const m=new Map();
    for(const n of layer)for(const h of[0,1]){const s={...n.s};
      for(let i=0;i<N&&!s.dead;i++)step(s,!!h,!!h&&!n.h&&i==0,L);
      if(s.dead)continue;far=Math.max(far,s.b);
      if(all&&dews.some(o=>o.x+1.2<s.b*4&&!s.got.includes(o.x)))continue;
      if(s.b>=L.len-1)return'OK';
      const k=[Math.round(s.y*8),Math.round(s.vy*3),Math.round(s.gl*8),s.on,s.fly,s.buf>0,h,s.got.length].join();if(!m.has(k))m.set(k,{s,h})}
    layer=[...m.values()]}
  return`UTKNĄŁ przy uderzeniu ${far.toFixed(1)}: ${L.map.slice(Math.max(0,far-6|0),far+4|0)}`}
if(!isMainThread){const[i,N,all]=workerData;parentPort.postMessage(solve(MAPS[i],N,all))}
else Promise.all(MAPS.flatMap((L,i)=>[[i,8,false],[i,6,true]]).map(d=>new Promise((ok,no)=>{const w=new Worker(__filename,{workerData:d});w.on('message',r=>{console.log(MAPS[d[0]].name,d[2]?'z rosą':'bez rosy',r);ok(r=='OK')});w.on('error',no)}))).then(r=>process.exit(r.every(Boolean)?0:1));
