/* DziobSi – kreator własnych gier (bez API, bez internetu).
   Opis gry -> specyfikacja (rodzaj rozgrywki, postać, co zbierać, czego unikać, życia, czas, tło…)
   -> kompletny kod gry (HTML + JavaScript) do uruchomienia i edycji w zakładce Code. */
(function () {
  'use strict';

  /* ---------- słowa -> emotki ---------- */
  const EMOJI = [
    [/dziobsi/, '🐦'], [/kot|kotek|kota|koty|kotk/, '🐱'], [/\bpies|psa\b|psy\b|ps[oó]w|psami|piesek|psem|piesk/, '🐶'], [/ptak|ptaszek|ptaki|wróbel|wrobel/, '🐦'],
    [/ryb/, '🐟'], [/mysz|myszk/, '🐭'], [/\bser\b|sera\b|serek|sery/, '🧀'], [/jabł|jabl/, '🍎'], [/banan/, '🍌'], [/truskaw/, '🍓'],
    [/gwiazd/, '⭐'], [/monet|pieniąd|pieniad|złot[aeo]|zlot[aeo]/, '🪙'], [/diament|klejnot|kryształ|krysztal/, '💎'], [/serc|życi[ae]|zyci[ae]/, '❤️'],
    [/bomb/, '💣'], [/meteor|asteroid/, '☄️'], [/kamie|kamień|skał|skal/, '🪨'], [/potwor|potwór|potwork/, '👾'], [/kosmit|ufo/, '👽'],
    [/rakiet|statek kosm|statk/, '🚀'], [/duch|duszk/, '👻'], [/zombi/, '🧟'], [/smok/, '🐉'], [/robot/, '🤖'], [/chłop|chlop|ludzik|bohater/, '🧒'],
    [/dziewczyn/, '👧'], [/ninja/, '🥷'], [/rycerz/, '🤺'], [/księżniczk|ksiezniczk|królewn/, '👸'], [/pizz/, '🍕'], [/cukier|cukierk|słodycz|slodycz/, '🍬'],
    [/lody|loda\b/, '🍦'], [/ciast|tort/, '🍰'], [/marchew|marchewk/, '🥕'], [/królik|krolik|zając|zajac/, '🐰'], [/żab|zab[aky]/, '🐸'],
    [/pszcz/, '🐝'], [/motyl/, '🦋'], [/kwiat|kwiatk/, '🌸'], [/grzyb/, '🍄'], [/drzew/, '🌳'], [/kaktus/, '🌵'], [/samoch|\bauto|\baut[ao]/, '🚗'],
    [/piłk|pilk/, '⚽'], [/pająk|pajak|pająk/, '🕷️'], [/wąż|waz\b|węż|wez/, '🐍'], [/rekin/, '🦈'], [/ośmiorn|osmiorn/, '🐙'], [/dinozaur|dino\b/, '🦖'],
    [/słoń|slon/, '🐘'], [/żyraf|zyraf/, '🦒'], [/małp|malp/, '🐵'], [/\blis\b|lisa\b|lisek/, '🦊'], [/niedźw|niedzw|miś|mis\b/, '🐻'], [/pand/, '🐼'],
    [/pingwin/, '🐧'], [/koń|kon\b|konik|konia/, '🐴'], [/krow/, '🐄'], [/świn|swin/, '🐷'], [/kur[aey]\b|kurczak|kogut/, '🐔'], [/jajk|jajo/, '🥚'],
    [/ogień|ogien|ognia|płom|plom/, '🔥'], [/chmur/, '☁️'], [/piorun|błyskaw|blyskaw/, '⚡'], [/prezent/, '🎁'], [/klucz/, '🔑'], [/skarb|kufer|skrzyni/, '💰'],
    [/koron/, '👑'], [/miecz/, '🗡️'], [/tarcz/, '🛡️'], [/samolot/, '✈️'], [/łód|lodk|lodz|statek(?! kosm)/, '⛵'], [/kość|kosc|kostk/, '🦴'],
    [/orzech|żołę|zole/, '🌰'], [/wirus|bakteri/, '🦠'], [/pocisk|kul[aię]/, '⚫'], [/cegł|cegl|mur/, '🧱'], [/balon/, '🎈'], [/sowa|sow[aęy]/, '🦉'],
  ];
  function emojiOf(word) { for (const [re, e] of EMOJI) if (re.test(word)) return e; return null; }

  const THEMES = {
    noc: { bg: ['#0b1030', '#24305e'], deco: '✨', label: 'noc' },
    kosmos: { bg: ['#05010f', '#1b0f3a'], deco: '⭐', label: 'kosmos' },
    morze: { bg: ['#0b3d6e', '#1f8fd1'], deco: '🫧', label: 'morze' },
    las: { bg: ['#1d4d2a', '#5fa864'], deco: '🌲', label: 'las' },
    pustynia: { bg: ['#d9a35b', '#f6d79a'], deco: '🌵', label: 'pustynia' },
    zima: { bg: ['#9fc4e8', '#eef6ff'], deco: '❄️', label: 'zima' },
    miasto: { bg: ['#2b2f3a', '#59607a'], deco: '🏢', label: 'miasto' },
    dzien: { bg: ['#6ec3ff', '#d8f1ff'], deco: '☁️', label: 'dzień' },
  };

  /* ---------- opis -> specyfikacja ---------- */
  function spec(text) {
    const raw = String(text || '').trim();
    const t = (' ' + raw.toLowerCase() + ' ').replace(/statek kosmiczny|statku kosmicznym|statkiem kosmicznym|statki kosmiczne/g, 'rakieta');
    let mech = 'collect';
    if (/quiz|pytani|zagadk|test wiedzy|teleturniej/.test(t)) mech = 'quiz';
    else if (/labiry|lochy|loch\b|wyjści|wyjsci/.test(t)) mech = 'maze';
    else if (/strzel|pocisk|laser|zestrzel|najeźdź|najezdz|kosmici atakuj|atak/.test(t)) mech = 'shooter';
    else if (/skak|skacz|przeskak|podskak|bieg|platform|przeszkod|skok/.test(t)) mech = 'runner';
    else if (/klik|stuk|dotyk|refleks|kret|wyskakuj/.test(t)) mech = 'click';

    // role: postać, dobre (zbierane), złe (unikane/wrogowie)
    const words = [...t.matchAll(/\p{L}+/gu)].map(m => ({ w: m[0], i: m.index }));
    const GOOD = /zbier|łap|lap(ie|ać|ac)|zjada|zjeść|je\b|jeść|jesc|kolekcjon|szuka|chwyt|łowi|lowi|zdobyw|stuk|klik|dotyk|traf/;
    const BAD = /unik|omij|uciek|^przed$|^przez$|^nie$|wróg|wrog|uważ|uwaz|strzel|zestrzel|atakuj|goni|niszcz|pokona|walczy|przeszkod|przeskak/;
    let mode = 'player', player = null; const good = [], bad = [];
    for (const { w } of words) {
      if (GOOD.test(w)) { mode = 'good'; continue; }
      if (BAD.test(w)) { mode = 'bad'; continue; }
      if (/^(i|oraz|a|z|ze|w|na|do|by|żeby|zeby|aby|gdzie|która|ktora|który|ktory|gra|gry|grę|gre)$/.test(w)) { if (/^(gdzie|która|ktora|który|ktory)$/.test(w)) mode = 'player'; continue; }
      const e = emojiOf(w);
      if (!e) continue;
      if (mode === 'player' && !player) { player = e; continue; }
      if (mode === 'good' && !good.includes(e)) good.push(e);
      else if (mode === 'bad' && !bad.includes(e)) bad.push(e);
      else if (mode === 'player' && player && !good.includes(e)) good.push(e);
    }
    const DEF = {
      collect: ['🐦', ['⭐', '🪙'], ['💣']], runner: ['🧒', ['🪙'], ['🪨', '🌵']], shooter: ['🚀', ['❤️'], ['👾', '👽']],
      maze: ['🐭', ['🧀'], ['👻']], click: ['🔨', ['🐹'], ['💣']], quiz: ['🦉', [], []],
    };
    const [dp, dg, db] = DEF[mech];
    player = player || dp;
    const g = good.length ? good : dg, b = bad.length ? bad : db;

    const num = re => { const m = t.match(re); return m ? Math.min(999, parseInt(m[1], 10)) : null; };
    const lives = num(/(\d+)\s*(?:ży[cć]|zy[cć]|serc|szans)/) || (/bez żyć|jedno życie|1 życie/.test(t) ? 1 : 3);
    let time = num(/(\d+)\s*(?:sek|s\b)/); const mins = num(/(\d+)\s*min/); if (mins) time = mins * 60;
    if (time == null && (mech === 'click' || mech === 'collect')) time = 60;
    const goal = num(/(\d+)\s*(?:punkt|pkt)/);
    const speed = /bardzo szybk|ekstrem|hardcore/.test(t) ? 1.7 : /szybk|trudn/.test(t) ? 1.3 : /wolno|łatw|latw|spokojn|dla dzieci/.test(t) ? 0.7 : 1;
    const theme = /kosmos|kosmicz|planet|galakt/.test(t) ? 'kosmos' : /noc|ciemn/.test(t) ? 'noc' : /morz|ocean|pod wod|wod[zyaę]/.test(t) ? 'morze'
      : /las\b|lesie|lasy|dżungl|dzungl/.test(t) ? 'las' : /pustyn/.test(t) ? 'pustynia' : /zim|śnieg|snieg|lód|lod\b/.test(t) ? 'zima'
      : /miast|ulic/.test(t) ? 'miasto' : mech === 'shooter' ? 'kosmos' : 'dzien';
    const qm = raw.match(/[„"«](.+?)[”"»]/) || raw.match(/(?:nazwa|tytuł|tytul|nazywa się|nazywa sie)[:\s]+([^,.;\n]+)/i);
    const NAMES = { collect: 'Łapanie', runner: 'Bieg i skoki', shooter: 'Strzelanie', maze: 'Labirynt', click: 'Szybkie klikanie', quiz: 'Quiz' };
    const title = qm ? qm[1].trim().slice(0, 40) : `${NAMES[mech]} ${player}`;
    // pytania do quizu: „pytanie = odpowiedź” albo „pytanie? odpowiedź”, rozdzielone ; lub nową linią
    const questions = [];
    if (mech === 'quiz') {
      for (const part of raw.replace(/^\s*(?:zrób|zrob|stwórz|stworz)?\s*(?:mi\s+)?quiz\w*\s*[:,-]?\s*/i, '').split(/[;\n]+/)) {
        const m = part.match(/^\s*(?:pytani[ea][:\s]*)?(.+?)\s*(?:=|\?|→|->)\s*(.+?)\s*$/);
        if (m && m[2] && m[1].length > 1 && !/quiz|zrób|zrob|stwórz|stworz/i.test(m[1])) questions.push([m[1].trim() + (part.includes('?') ? '?' : ''), m[2].trim()]);
      }
    }
    return { mech, title, player, good: g.slice(0, 4), bad: b.slice(0, 4), lives: Math.max(1, Math.min(9, lives)), time, goal, speed, theme, questions, text: raw };
  }

  function describe(S) {
    const M = {
      collect: `Steruj ${S.player} palcem (albo strzałkami). Łap ${S.good.join(' ')}${S.bad.length ? `, unikaj ${S.bad.join(' ')}` : ''}.`,
      runner: `${S.player} biegnie sam – stuknij (albo spacja), żeby skoczyć. Przeskakuj ${S.bad.join(' ')}${S.good.length ? `, zbieraj ${S.good.join(' ')}` : ''}.`,
      shooter: `Przesuwaj ${S.player} palcem – strzela sam. Zestrzel ${S.bad.join(' ')}${S.good.length ? `, łap ${S.good.join(' ')}` : ''}.`,
      maze: `Prowadź ${S.player} do wyjścia 🚪 (przesuwaj palcem albo strzałkami). Zbieraj ${S.good.join(' ')}${S.bad.length ? `, uważaj na ${S.bad.join(' ')}` : ''}. Każdy poziom to nowy, większy labirynt.`,
      click: `Stukaj w ${S.good.join(' ')} zanim znikną${S.bad.length ? `, nie stukaj w ${S.bad.join(' ')}` : ''}.`,
      quiz: S.questions.length ? `Twój quiz: ${S.questions.length} ${S.questions.length === 1 ? 'pytanie' : S.questions.length < 5 ? 'pytania' : 'pytań'}.` : 'Quiz z liczenia – pytania losują się same.',
    }[S.mech];
    const extra = [S.lives ? `${S.lives} ${S.lives === 1 ? 'życie' : S.lives < 5 ? 'życia' : 'żyć'}` : '', S.time ? `${S.time} s` : '', S.goal ? `cel: ${S.goal} pkt` : '', `tło: ${THEMES[S.theme].label}`, S.speed > 1 ? 'szybko' : S.speed < 1 ? 'spokojnie' : ''].filter(Boolean).join(' · ');
    return `${M} (${extra})`;
  }

  /* ---------- specyfikacja -> kod gry ---------- */
  function build(S) {
    const th = THEMES[S.theme];
    const cfg = JSON.stringify({ title: S.title, mech: S.mech, player: S.player, good: S.good, bad: S.bad, lives: S.lives, time: S.time, goal: S.goal, speed: S.speed, bg: th.bg, deco: th.deco, questions: S.questions }, null, 2);
    return `<!doctype html>
<html lang="pl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, user-scalable=no">
<title>${S.title.replace(/</g, '')}</title>
<style>
  html, body { margin: 0; height: 100%; overflow: hidden; background: #000; font-family: system-ui, sans-serif; touch-action: none; user-select: none; }
  canvas { display: block; width: 100vw; height: 100vh; }
  #ui { position: fixed; inset: 0; display: grid; place-items: center; pointer-events: none; }
  .card { pointer-events: auto; background: rgba(255,255,255,.92); border-radius: 20px; padding: 22px; max-width: 320px; text-align: center; box-shadow: 0 10px 40px rgba(0,0,0,.3); }
  .card h1 { margin: 0 0 8px; font-size: 24px; } .card p { margin: 6px 0; color: #444; }
  button { font: inherit; font-size: 18px; border: 0; border-radius: 14px; padding: 12px 22px; background: #c96442; color: #fff; margin-top: 10px; }
  .answers { display: grid; gap: 10px; margin-top: 12px; } .answers button { background: #fff; color: #222; border: 2px solid #ddd; margin: 0; }
</style>
</head>
<body>
<canvas id="c"></canvas>
<div id="ui"></div>
<script>
// ===== Ustawienia gry (zmieniaj śmiało!) =====
const CFG = ${cfg};

// ===== Silnik =====
const cv = document.getElementById('c'), ctx = cv.getContext('2d'), ui = document.getElementById('ui');
let W, H, U; // U = jednostka rozmiaru (zależna od ekranu)
function resize() { W = cv.width = innerWidth * devicePixelRatio; H = cv.height = innerHeight * devicePixelRatio; U = Math.min(W, H) / 12; }
addEventListener('resize', resize); resize();
const rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
const LS = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* podgląd bez pamięci */ } } };
const best = () => +(LS.get('best:' + CFG.title) || 0);
let state = 'menu', score = 0, lives = CFG.lives, timeLeft = CFG.time, last = 0, objs = [], tAcc = 0, level = 1;
const P = { x: 0, y: 0, vy: 0, tx: null, ty: null };
const keys = {};
addEventListener('keydown', e => { keys[e.key] = true; if (e.key === ' ' || e.key === 'ArrowUp') action(); });
addEventListener('keyup', e => { keys[e.key] = false; });
let touch = null;
cv.addEventListener('pointerdown', e => { touch = { x: e.clientX * devicePixelRatio, y: e.clientY * devicePixelRatio, sx: e.clientX, sy: e.clientY }; P.tx = touch.x; P.ty = touch.y; action(e); });
cv.addEventListener('pointermove', e => { if (touch) { P.tx = e.clientX * devicePixelRatio; P.ty = e.clientY * devicePixelRatio; } });
cv.addEventListener('pointerup', e => { if (touch && CFG.mech === 'maze') swipe(e.clientX - touch.sx, e.clientY - touch.sy); touch = null; });

function emoji(e, x, y, s) { ctx.font = s + 'px serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(e, x, y); }
function background() {
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, CFG.bg[0]); g.addColorStop(1, CFG.bg[1]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = .35; for (let i = 0; i < 8; i++) emoji(CFG.deco, (i * 197 + 60) % W, (i * 131 + 40) % (H * .6), U * .5); ctx.globalAlpha = 1;
}
function hud() {
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(0, 0, W, U * .9);
  ctx.fillStyle = '#fff'; ctx.font = (U * .45) + 'px system-ui'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('⭐ ' + score + (CFG.goal ? ' / ' + CFG.goal : ''), U * .3, U * .45);
  ctx.textAlign = 'right';
  ctx.fillText((CFG.time ? '⏱ ' + Math.ceil(timeLeft) + '   ' : '') + (CFG.mech !== 'quiz' ? '❤️'.repeat(Math.max(0, Math.min(lives, 9))) : ''), W - U * .3, U * .45);
}
function card(html) { ui.innerHTML = '<div class="card">' + html + '</div>'; }
function menu() {
  state = 'menu';
  card('<h1>' + CFG.title + '</h1><p>' + HOWTO + '</p><p>Rekord: ' + best() + '</p><button id="go">Graj ▶</button>');
  document.getElementById('go').onclick = start;
}
function start() {
  ui.innerHTML = ''; score = 0; lives = CFG.lives; timeLeft = CFG.time; objs = []; tAcc = 0; level = 1;
  P.x = W / 2; P.y = H * .8; P.vy = 0; P.tx = P.ty = null; state = 'play'; init();
}
function hit() { lives--; if (navigator.vibrate) navigator.vibrate(60); if (lives <= 0) end(false); }
function end(win) {
  state = 'over'; const b = Math.max(best(), score); LS.set('best:' + CFG.title, b);
  card('<h1>' + (win ? '🏆 Wygrana!' : 'Koniec gry') + '</h1><p>Wynik: ' + score + ' · rekord: ' + b + '</p><button id="go">Jeszcze raz ↻</button>');
  document.getElementById('go').onclick = start;
}
function point(n) { score += n; if (CFG.goal && score >= CFG.goal) end(true); }
function loop(t) {
  const dt = Math.min(.05, (t - last) / 1000 || 0); last = t;
  background();
  if (state === 'play') {
    if (CFG.time) { timeLeft -= dt; if (timeLeft <= 0) { timeLeft = 0; end(true); } }
    update(dt * CFG.speed);
  }
  draw(); hud();
  requestAnimationFrame(loop);
}
const near = (a, b, r) => Math.hypot(a.x - b.x, a.y - b.y) < r;
function moveToTarget(dt, sp) {
  if (P.tx != null) { P.x += (P.tx - P.x) * Math.min(1, dt * 10); if (CFG.mech === 'collect') P.y += (P.ty - P.y) * Math.min(1, dt * 10); }
  const k = sp * dt * U;
  if (keys.ArrowLeft) P.x -= k; if (keys.ArrowRight) P.x += k;
  if (CFG.mech === 'collect') { if (keys.ArrowUp) P.y -= k; if (keys.ArrowDown) P.y += k; }
  P.x = Math.max(U * .5, Math.min(W - U * .5, P.x)); P.y = Math.max(U * 1.5, Math.min(H - U * .5, P.y));
}

// ===== Zasady: ${S.mech} =====
${MECH[S.mech]}

const HOWTO = ${JSON.stringify(describe(S))};
menu(); requestAnimationFrame(loop);
</script>
</body>
</html>`;
  }

  const MECH = {
    collect: `function init() { }
function action() { }
function update(dt) {
  moveToTarget(dt, 8);
  tAcc += dt; const every = Math.max(.25, .9 - score * .01);
  if (tAcc > every) { tAcc = 0; const bad = CFG.bad.length && Math.random() < .3; objs.push({ x: rnd(U, W - U), y: -U, v: rnd(2, 4) * U * (1 + score * .01), e: bad ? pick(CFG.bad) : pick(CFG.good), bad }); }
  for (const o of objs) { o.y += o.v * dt; if (!o.dead && near(o, P, U * .9)) { o.dead = true; if (o.bad) hit(); else point(1); } }
  objs = objs.filter(o => !o.dead && o.y < H + U);
}
function draw() { for (const o of objs) emoji(o.e, o.x, o.y, U); if (state === 'play') emoji(CFG.player, P.x, P.y, U * 1.3); }`,

    runner: `let ground, scroll = 0;
function init() { ground = H * .78; P.x = W * .2; P.y = ground; }
function action() { if (state === 'play' && P.y >= ground - 1) P.vy = -U * 13; }
function update(dt) {
  P.vy += U * 32 * dt; P.y = Math.min(ground, P.y + P.vy * dt); if (P.y >= ground) P.vy = 0;
  const sp = U * (6 + score * .05); scroll += sp * dt;
  tAcc += dt;
  if (tAcc > rnd(.9, 1.8) / (1 + score * .01)) { tAcc = 0;
    if (Math.random() < .65 || !CFG.good.length) objs.push({ x: W + U, y: ground, e: pick(CFG.bad), bad: true });
    else objs.push({ x: W + U, y: ground - U * rnd(1.5, 3), e: pick(CFG.good), bad: false }); }
  for (const o of objs) { o.x -= sp * dt; if (!o.dead && near(o, P, U * .8)) { o.dead = true; if (o.bad) hit(); else point(5); } if (!o.passed && o.bad && o.x < P.x) { o.passed = true; point(1); } }
  objs = objs.filter(o => !o.dead && o.x > -U);
}
function draw() {
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(0, ground + U * .55, W, H);
  ctx.fillStyle = 'rgba(255,255,255,.25)'; for (let x = -(scroll % (U * 2)); x < W; x += U * 2) ctx.fillRect(x, ground + U * .6, U, U * .1);
  for (const o of objs) emoji(o.e, o.x, o.y, U); if (state === 'play') emoji(CFG.player, P.x, P.y, U * 1.3);
}`,

    shooter: `let shots = [], fireT = 0;
function init() { shots = []; P.y = H * .85; }
function action() { }
function update(dt) {
  moveToTarget(dt, 9); P.y = H * .85;
  fireT += dt; if (fireT > .28) { fireT = 0; shots.push({ x: P.x, y: P.y - U }); }
  for (const s of shots) s.y -= U * 18 * dt; shots = shots.filter(s => s.y > 0 && !s.dead);
  tAcc += dt; if (tAcc > Math.max(.3, 1 - score * .01)) { tAcc = 0;
    const power = CFG.good.length && Math.random() < .1;
    objs.push({ x: rnd(U, W - U), y: -U, v: rnd(1.5, 3) * U * (1 + score * .01), w: rnd(-1, 1), e: power ? pick(CFG.good) : pick(CFG.bad), bad: !power }); }
  for (const o of objs) {
    o.y += o.v * dt; o.x += Math.sin(o.y / U) * o.w * U * dt;
    if (o.bad) for (const s of shots) if (!s.dead && near(o, s, U * .7)) { s.dead = o.dead = true; point(1); }
    if (!o.dead && near(o, P, U * .9)) { o.dead = true; if (o.bad) hit(); else { lives = Math.min(9, lives + 1); point(3); } }
    if (!o.dead && o.bad && o.y > H) { o.dead = true; hit(); }
  }
  objs = objs.filter(o => !o.dead && o.y < H + U);
}
function draw() {
  ctx.fillStyle = '#ffe066'; for (const s of shots) ctx.fillRect(s.x - U * .06, s.y - U * .3, U * .12, U * .4);
  for (const o of objs) emoji(o.e, o.x, o.y, U); if (state === 'play') emoji(CFG.player, P.x, P.y, U * 1.3);
}`,

    maze: `let G, N, cell, ox, oy, pos, exitP, items, enemies, moveT = 0;
function makeMaze(n) { // labirynt losowany metodą „cofania się”
  const g = Array.from({ length: n }, () => Array.from({ length: n }, () => ({ v: false, w: [1, 1, 1, 1] })));
  const st = [[0, 0]]; g[0][0].v = true; const D = [[0, -1, 0, 2], [1, 0, 1, 3], [0, 1, 2, 0], [-1, 0, 3, 1]];
  while (st.length) { const [x, y] = st[st.length - 1]; const nb = D.filter(([dx, dy]) => g[y + dy] && g[y + dy][x + dx] && !g[y + dy][x + dx].v);
    if (!nb.length) { st.pop(); continue; } const [dx, dy, a, b] = pick(nb); g[y][x].w[a] = 0; g[y + dy][x + dx].w[b] = 0; g[y + dy][x + dx].v = true; st.push([x + dx, y + dy]); }
  return g;
}
function init() { N = 5 + level * 2; G = makeMaze(N); cell = Math.min(W, H - U) / (N + 1); ox = (W - cell * N) / 2; oy = U + (H - U - cell * N) / 2;
  pos = { x: 0, y: 0 }; exitP = { x: N - 1, y: N - 1 }; items = []; enemies = [];
  for (let i = 0; i < N; i++) items.push({ x: Math.floor(rnd(1, N)), y: Math.floor(rnd(0, N)), e: pick(CFG.good) });
  for (let i = 0; i < Math.min(level, 4) && CFG.bad.length; i++) enemies.push({ x: Math.floor(rnd(N / 2, N)), y: Math.floor(rnd(0, N)), e: pick(CFG.bad), t: 0 }); }
function canGo(x, y, d) { return !G[y][x].w[d]; }
function step(dx, dy) { const d = dx === 1 ? 1 : dx === -1 ? 3 : dy === 1 ? 2 : 0; if (canGo(pos.x, pos.y, d)) { pos.x += dx; pos.y += dy; } }
function swipe(dx, dy) { if (state !== 'play' || Math.hypot(dx, dy) < 20) return; if (Math.abs(dx) > Math.abs(dy)) step(Math.sign(dx), 0); else step(0, Math.sign(dy)); }
function action() { }
function update(dt) {
  moveT += dt; if (moveT > .15) { if (keys.ArrowLeft) step(-1, 0); else if (keys.ArrowRight) step(1, 0); else if (keys.ArrowUp) step(0, -1); else if (keys.ArrowDown) step(0, 1); moveT = 0; }
  items = items.filter(it => { if (it.x === pos.x && it.y === pos.y) { point(2); return false; } return true; });
  for (const en of enemies) { en.t += dt; if (en.t > 1 / CFG.speed) { en.t = 0; const opts = [[1, 0, 1], [-1, 0, 3], [0, 1, 2], [0, -1, 0]].filter(([dx, dy, d]) => canGo(en.x, en.y, d)); const [dx, dy] = pick(opts); en.x += dx; en.y += dy; }
    if (en.x === pos.x && en.y === pos.y) { hit(); pos = { x: 0, y: 0 }; } }
  if (pos.x === exitP.x && pos.y === exitP.y) { point(10); level++; init(); }
}
function draw() {
  if (!G) return; ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(2, cell * .08); ctx.lineCap = 'round';
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const c = G[y][x], X = ox + x * cell, Y = oy + y * cell; ctx.beginPath();
    if (c.w[0]) { ctx.moveTo(X, Y); ctx.lineTo(X + cell, Y); } if (c.w[1]) { ctx.moveTo(X + cell, Y); ctx.lineTo(X + cell, Y + cell); }
    if (c.w[2]) { ctx.moveTo(X, Y + cell); ctx.lineTo(X + cell, Y + cell); } if (c.w[3]) { ctx.moveTo(X, Y); ctx.lineTo(X, Y + cell); } ctx.stroke(); }
  const at = (p, e, k) => emoji(e, ox + (p.x + .5) * cell, oy + (p.y + .5) * cell, cell * (k || .7));
  at(exitP, '🚪'); for (const it of items) at(it, it.e, .55); for (const en of enemies) at(en, en.e); if (state === 'play') at(pos, CFG.player, .8);
}`,

    click: `function init() { }
function action(e) {
  if (state !== 'play' || !e) return; const x = e.clientX * devicePixelRatio, y = e.clientY * devicePixelRatio;
  for (const o of objs) if (!o.dead && Math.hypot(o.x - x, o.y - y) < U * .9) { o.dead = true; if (o.bad) hit(); else point(1); return; }
}
function update(dt) {
  tAcc += dt; if (tAcc > Math.max(.35, .9 - score * .01)) { tAcc = 0; const bad = CFG.bad.length && Math.random() < .25;
    objs.push({ x: rnd(U, W - U), y: rnd(U * 2, H - U), life: Math.max(.6, 1.6 - score * .02), e: bad ? pick(CFG.bad) : pick(CFG.good), bad }); }
  for (const o of objs) { o.life -= dt; if (o.life <= 0 && !o.dead) { o.dead = true; if (!o.bad) { /* uciekł */ } } }
  objs = objs.filter(o => !o.dead);
}
function draw() { for (const o of objs) emoji(o.e, o.x, o.y, U * (1 + Math.min(.3, o.life * .2))); }`,

    quiz: `let qs = [], qi = 0;
function makeQs() {
  if (CFG.questions.length) return CFG.questions.map(([q, a]) => ({ q, a, opts: shuffle([a, ...shuffle(CFG.questions.map(x => x[1]).filter(x => x !== a)).slice(0, 3)]) }));
  return Array.from({ length: 10 }, () => { const a = Math.floor(rnd(2, 12)), b = Math.floor(rnd(2, 12)), op = pick(['+', '-', '×']);
    const r = op === '+' ? a + b : op === '-' ? a - b : a * b; return { q: a + ' ' + op + ' ' + b + ' = ?', a: String(r), opts: shuffle([r, r + 1, r - 2, r + 3].map(String)) }; });
}
function shuffle(a) { return a.map(v => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map(x => x[1]); }
function init() { qs = makeQs(); qi = 0; show(); }
function show() {
  if (qi >= qs.length) return end(true);
  const Q = qs[qi]; card('<p>Pytanie ' + (qi + 1) + ' z ' + qs.length + '</p><h1>' + Q.q + '</h1><div class="answers">' + Q.opts.map(o => '<button>' + o + '</button>').join('') + '</div>');
  ui.querySelectorAll('.answers button').forEach(b => b.onclick = () => { if (b.textContent === Q.a) point(1); else { b.style.borderColor = '#e33'; } qi++; setTimeout(show, 250); });
}
function action() { }
function update(dt) { }
function draw() { emoji(CFG.player, W / 2, H * .85, U * 1.5); }`,
  };

  window.DziobGames = { spec, build, describe, emojiOf };
})();
