// Przelacznik Hiperrealizm: wlaczanie w ustawieniach, zabezpieczenie po awarii, wylaczanie
module.exports=async p=>{const say=(n,r)=>console.log(n,JSON.stringify(r));const back=async()=>{await p.waitForFunction('window.ready',{timeout:55000})};
const st=()=>p.evaluate(()=>({hd:!!G.hd,tex:G.q.tex,pv:!!G.gfx.pv,w:localStorage.getItem('mc-hd')}));say('start',await st());
await p.evaluate(()=>{document.getElementById('play').click();sim(3);UI_=G.UI;UI_.panel('set')});await Promise.all([p.waitForNavigation({timeout:55000}),p.click('[data-a="hd"][data-v="1"]')]);await back();
say('wlaczony',await p.evaluate(()=>{const L=[];const o=console.error;console.error=(...a)=>L.push(String(a[0]).slice(0,200));document.getElementById('play').click();sim(6);sim(2);const gl=G.gfx.r.getContext();console.error=o;return{hd:!!G.hd,tex:G.q.tex,info:G.gfx.drawInfo,bledy:L,gl:gl.getError(),proba:localStorage.getItem('mc-hdt')}}));
await p.evaluate(()=>localStorage.setItem('mc-hdt','1'));await p.reload();await back();say('po awarii',await st());};
