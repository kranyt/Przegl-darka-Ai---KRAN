module.exports=async(p,shot)=>{await p.evaluate(()=>{document.getElementById('play').click();G.gfx.render=()=>{};G.god=1;});
const run=async id=>{const r=await p.evaluate(async id=>{const G_=G.G,d=G_.MIS[id-1],log=[];G.pl.car&&G.pl.exit(1);G.pl.place(d.at[0],d.at[1],0);G_.setStars(0);sim(3);const act=G.act&&G.act.t;const m0=G_.S.money;let done=0;const pr=G_.play(d).then(()=>done=1);let last='',n=0;while(!done&&n++<9000){const P=G.pl,M=G.mis;if(!M){await 0;await new Promise(r=>setTimeout(r,0));break}const t=document.getElementById('task').textContent;if(t!==last){log.push(t);last=t}
 // bot: teleportuje sie do celu, zabija wrogow
 if(G.foes)for(const f of G.foes)f.damage(999,P);const g=G.goal;if(G.stars&&/Zgub/.test(t)){G_.setStars(0)}
 const own=G.cars.list.find(c=>c.keep&&c.mode!=='player'&&c.mode!=='race'&&/Wsi|Ukrad|Wejd|Wskak/.test(t)&&Math.hypot(c.x-(g?.x??0),c.z-(g?.z??0))<2);if(own&&!P.car){P.enter(own)}
 else if(g){if(P.car){const c=P.car,w=/Wysi|Zabierz|Bierz|Jedź do Vale/.test(t);if(w){P.exit(1);P.place(g.x,g.z,0)}else{c.x=g.x;c.z=g.z;c.vx=c.vz=0;}}else P.place(g.x,g.z,0)}
 sim(3);await 0;if(n%20===0)await new Promise(r=>setTimeout(r,0));}
 await new Promise(r=>setTimeout(r,30));return{id,act,done,n,kasa:G_.S.money-m0,zaliczona:G_.S.done.includes(id),big:document.getElementById('big').textContent,log}},id);console.log(JSON.stringify(r))};
for(const i of JSON.parse(process.env.IDS||'[1,2,3,4,5,6]'))await run(i).catch(e=>console.log(i,'BLAD',e.message.slice(0,600)));};
