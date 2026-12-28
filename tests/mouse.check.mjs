// Joga com eventos reais de mouse no Chrome (janela oculta, perfil temporário).
// Uso: node tests/mouse.check.mjs [pasta das imagens] [endereço]
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const out = process.argv[2] ?? 'medidas', base = process.argv[3] ?? 'http://127.0.0.1:5178/', port = 9334;
const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const p = spawn(chrome, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), 'imperator-'))}`, '--window-size=1536,730', '--no-first-run', 'about:blank'], { stdio: 'ignore' });
const wait = ms => new Promise(r => setTimeout(r, ms));
let bad = 0; const check = (name, ok, info = '') => { console.log(`${ok ? 'OK   ' : 'FALHA'} ${name} ${info}`); if (!ok) bad++; };
try {
  let page; for (let i = 0; i < 40 && !page; i++) { await wait(300); try { page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page'); } catch {} }
  const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise(r => (ws.onopen = r));
  let id = 0; const wanted = new Map(), errors = [];
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { wanted.get(m.id)?.(m); wanted.delete(m.id); } else if (m.method === 'Runtime.exceptionThrown') errors.push((m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text).split('\n')[0]); };
  const call = (method, params = {}) => new Promise(r => { wanted.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
  const js = async t => { const m = await call('Runtime.evaluate', { expression: `(async()=>{${t}})()`, awaitPromise: true, returnByValue: true }); if (m.result.exceptionDetails) throw new Error(m.result.exceptionDetails.exception?.description); return m.result.result.value; };
  const shot = async n => { const m = await call('Page.captureScreenshot', { format: 'jpeg', quality: 88 }); writeFileSync(join(out, n), Buffer.from(m.result.data, 'base64')); };
  const B = { left: 1, right: 2, middle: 4 };
  const ev = (type, x, y, button = 'none', buttons = 0, clickCount = 0) => call('Input.dispatchMouseEvent', { type, x, y, button, buttons, clickCount });
  const click = async (x, y, b = 'left', n = 1) => { await ev('mouseMoved', x, y); await wait(60); for (let i = 1; i <= n; i++) { await ev('mousePressed', x, y, b, B[b], i); await wait(40); await ev('mouseReleased', x, y, b, 0, i); await wait(70); } await wait(250); };
  const drag = async (x0, y0, x1, y1, b = 'left') => { await ev('mouseMoved', x0, y0); await ev('mousePressed', x0, y0, b, B[b], 1); for (let i = 1; i <= 8; i++) { await ev('mouseMoved', x0 + ((x1 - x0) * i) / 8, y0 + ((y1 - y0) * i) / 8, b, B[b]); await wait(30); } await ev('mouseReleased', x1, y1, b, 0, 1); await wait(300); };
  const button = async text => { const r = await js(`const b=[...document.querySelectorAll('button')].find(b=>b.textContent.includes(${JSON.stringify(text)})&&b.offsetParent); if(!b) return null; b.scrollIntoView({block:'nearest'}); const q=b.getBoundingClientRect(); return [q.x+q.width/2,q.y+q.height/2]`); if (!r) return false; await click(...r); return true; };
  // Onde a unidade aparece na tela: soldado mais próximo do centro dela.
  const at = i => js(`const g=__game,u=g.snap().units[${i}]; const h=g.height(u.x,u.z); const q=g.view.project(u.x,h+1,u.z); return q&&[q.x,q.y]`);
  const sel = () => js('return [...__game.sel]'), cam = () => js('const v=__game.view;return [v.target.x,v.target.z,v.yaw,v.dist]'), unit = i => js(`return __game.snap().units[${i}]`);

  await call('Runtime.enable'); await call('Page.enable');
  await call('Emulation.setDeviceMetricsOverride', { width: 1536, height: 730, deviceScaleFactor: 1.25, mobile: false });
  await call('Page.navigate', { url: `${base}?semente=3` }); await wait(5000);
  for (let i = 0; i < 40 && !(await js('return !!window.__game?.snap()')); i++) await wait(300); await button('Janela');
  // A janela oculta não aceita prender o cursor de verdade; aqui o navegador é imitado e
  // os deslocamentos do mouse são reais. Use --solto para testar sem a prisão do cursor.
  const free = process.argv.includes('--solto'); if (!free) await js(`const c=document.getElementById('view');let on=false;Object.defineProperty(document,'pointerLockElement',{get:()=>on?c:null});c.requestPointerLock=async()=>{on=true;document.dispatchEvent(new Event('pointerlockchange'))};document.exitPointerLock=()=>{on=false;document.dispatchEvent(new Event('pointerlockchange'))};return 1`);
  await button('Preparar'); for (let i = 0; i < 40 && !(await js('return !!__game.snap()')); i++) await wait(200); await wait(800);
  const vm = () => js('return [__game.mouse.x,__game.mouse.y,__game.locked()]'); if (!(await vm())[2]) await click(768, 250);
  if (!free) check('cursor preso à tela', (await vm())[2]); await ev('mouseMoved', 700, 300); let w = await vm(); check('cursor do jogo acompanha o mouse', Math.hypot(w[0] - 700, w[1] - 300) < 3, JSON.stringify(w));
  let q = await at(3); await click(...q); check('clique seleciona a unidade', (await sel()).includes(3), JSON.stringify(await sel()));
  await click(60, 330); await drag(300, 200, 1250, 560); check('caixa seleciona várias', (await sel()).length >= 4, JSON.stringify(await sel()));
  if (process.argv.includes('--so-reproduzir')) { console.log('erros:', errors); }
  else {
    let c0 = await cam(); await ev('mouseMoved', 1533, 300); await wait(900); let c1 = await cam(); check('borda direita gira a câmera no posicionamento', c1[2] > c0[2] + 0.4 && !(await js('return __game.snap().started')), (c1[2] - c0[2]).toFixed(2) + ' rad');
    // Segundo monitor: o mouse segue para fora da janela e o cursor do jogo fica na borda.
    await ev('mouseMoved', 1533 + 400, 300); w = await vm(); await wait(5600); let c2 = await cam(); check('mouse além da borda: cursor fica na tela', w[0] <= 1535 && w[0] > 1500 && w[2] === !free, JSON.stringify(w)); check('volta completa de 360º', c2[2] - c0[2] > 6.283, ((c2[2] - c0[2]) * 57.3).toFixed(0) + 'º'); await shot('mouse-360.jpg');
    await js('__game.mouse.x=768;__game.mouse.y=330;__game.view.yaw=0;return 1'); await ev('mouseMoved', 768, 330); await js('__game.mouse.x=768;__game.mouse.y=330;return 1'); await js('__game.mouse.x=1533;__game.mouse.y=620;return 1'); await wait(800); c0 = await cam(); await wait(700); c1 = await cam(); check('lateral no terço de baixo desliza', Math.hypot(c1[0] - c0[0], c1[1] - c0[1]) > 8 && Math.abs(c1[2] - c0[2]) < 0.05); await js('__game.view.yaw=0;return 1');
    await ev('mouseMoved', 768, 330); await js('__game.mouse.x=768;__game.mouse.y=330;__game.view.yaw=0;return 1'); await wait(500); c2 = await cam(); let c3, c4;
    await ev('mouseMoved', 768, 2); await wait(900); c3 = await cam(); check('borda superior avança', c3[1] > c2[1] + 8);
    await ev('mouseMoved', 768, 728); await wait(900); c4 = await cam(); check('borda inferior recua', c4[1] < c3[1] - 8);
    await ev('mouseMoved', 768, 330); await wait(400); c0 = await cam(); await wait(500); c1 = await cam(); check('cursor no centro não move', Math.abs(c1[0] - c0[0]) + Math.abs(c1[1] - c0[1]) < 0.5);
    await drag(768, 330, 900, 330, 'middle'); c2 = await cam(); check('botão do meio gira', Math.abs(c2[2] - c1[2]) > 0.3); await drag(900, 330, 768, 330, 'middle');
    await call('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 768, y: 330, deltaX: 0, deltaY: -300 }); await wait(700); c3 = await cam(); check('roda aproxima', c3[3] < c2[3]);
    await call('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 768, y: 330, deltaX: 0, deltaY: 300 }); await wait(700);
    await js('__game.view.target.set(0,0,-115);__game.view.yaw=0;return 1'); await wait(300);
    q = await at(3); await click(...q); let u0 = await unit(3); await drag(q[0] - 60, q[1] + 45, q[0] + 60, q[1] + 45, 'right'); let u1 = await unit(3); check('direito e arrastar redefine a linha', Math.hypot(u1.ax - u0.ax, u1.az - u0.az) > 2 || u1.files !== u0.files, `${u0.files} → ${u1.files} colunas`);
    await shot('mouse-preparo.jpg');
    check('botão iniciar existe', await button('Iniciar batalha')); await wait(800); check('batalha começou', await js('return __game.snap().started'));
    q = await at(4); await click(...q); check('seleção durante a batalha', (await sel()).includes(4)); u0 = await unit(4);
    await click(q[0], q[1] - 60, 'right'); await wait(5500); u1 = await unit(4); check('clique direito no chão move', Math.hypot(u1.x - u0.x, u1.z - u0.z) > 2, u1.order.t);
    await js('__game.view.target.set(0,0,60);return 1'); await wait(500);
    const foe = await js('return __game.snap().units.filter(u=>u.side===1&&u.visible&&!u.gone).map(u=>{const q=__game.view.project(u.x,__game.height(u.x,u.z)+1,u.z);return q&&[u.id,q.x,q.y]}).find(q=>q&&q[1]>300&&q[1]<1200&&q[2]>150&&q[2]<480)');
    await ev('mouseMoved', foe[1], foe[2]); await wait(300); check('cursor muda sobre o inimigo', (await js('return document.getElementById("cursor").style.backgroundImage+document.getElementById("view").style.cursor')).includes('ff8a66'), await js('return document.getElementById("tip").textContent')); await shot('mouse-ataque.jpg');
    await click(foe[1], foe[2], 'right'); await wait(5500); u1 = await unit(4); check('clique direito no inimigo ataca', u1.order.t === 'attack' || u1.engaged, JSON.stringify(u1.order));
    // Arqueiros: sinal âmbar longe, verde ao alcance, e tiro sem ir ao corpo a corpo.
    const arch = await js('const a=__game.snap().units.find(u=>u.type==="archers");__game.setSpeed(1);return a.id'); await js(`const a=__game.snap().units[${arch}];__game.view.dist=70;__game.view.pitch=.5;__game.view.yaw=0;__game.view.target.set(a.x,0,a.z);return 1`); await wait(500); q = await at(arch); await click(...q); check('clique seleciona os arqueiros', (await sel()).join() === String(arch), JSON.stringify(await sel())); check('botão Flechas incendiárias', await button('Flechas incendiárias'));
    const aimAt = async () => { const p = await js(`const a=__game.snap().units[${arch}],v=__game.snap().units.filter(u=>u.side===1&&u.visible&&!u.gone&&!u.routing).sort((p,q)=>Math.hypot(p.x-a.x,p.z-a.z)-Math.hypot(q.x-a.x,q.z-a.z))[0];__game.view.dist=90;__game.view.target.set(v.x,0,v.z-10);await new Promise(r=>setTimeout(r,500));const w=__game.snap().units[v.id],s=__game.view.project(w.x,__game.height(w.x,w.z)+1,w.z);return [s.x,s.y,v.id,Math.hypot(w.x-a.x,w.z-a.z)]`); await ev('mouseMoved', p[0], p[1]); await wait(250); return p; };
    let tg = await aimAt(); for (let i = 0; i < 20 && tg[3] > 118; i++) { await wait(1500); tg = await aimAt(); }
    const look = await js('return document.getElementById("cursor").style.backgroundImage+document.getElementById("view").style.cursor+document.getElementById("tip").textContent'); check('sinal verde ao alcance', look.includes('7dff5a') && look.includes('Ao alcance'), tg[3].toFixed(0) + ' m, ' + look.slice(-60)); await shot('mouse-arqueiros.jpg');
    const ammo0 = (await unit(arch)).ammo; await click(tg[0], tg[1]); await wait(6000); const ar = await unit(arch); check('arqueiros atiram de longe', ar.ammo < ammo0 && !ar.engaged, ammo0.toFixed(1) + ' → ' + ar.ammo.toFixed(1));
    await js(`const a=__game.snap().units[${arch}];__game.view.dist=16;__game.view.pitch=.2;__game.view.yaw=.6;__game.view.target.set(a.x,0,a.z+3);return 1`); await wait(900); await shot('mouse-fogo.jpg'); await js('__game.view.dist=105;__game.view.pitch=.36;__game.view.yaw=0;return 1');
    check('botão General', await button('General (L)') && (await sel()).join() === '16', JSON.stringify(await sel())); await shot('mouse-general.jpg');
    await js('__game.view.dist=105;__game.view.target.set(0,0,-150);return 1'); await wait(300); check('botão Selecionar tudo', await button('Selecionar tudo')); const all = (await sel()).length; check('todo o exército', all === 16, String(all));
    check('botão Atacar', await button('Atacar'));
    await js('__game.view.target.set(0,0,20);return 1'); await wait(500);
    const foe2 = await js('return __game.snap().units.filter(u=>u.side===1&&u.visible&&!u.gone).map(u=>{const q=__game.view.project(u.x,__game.height(u.x,u.z)+1,u.z);return q&&[u.id,q.x,q.y]}).find(q=>q&&q[1]>300&&q[1]<1200&&q[2]>120&&q[2]<480)');
    await click(foe2[1], foe2[2]); await wait(5500); const n = await js('return __game.snap().units.filter(u=>u.side===0&&(u.order.t==="attack"||u.engaged||u.order.t==="feign")).length'); check('modo Atacar com botão esquerdo', n >= 10, `${n} unidades`);
    await button("4×"); await wait(16000); const k = await js('return __game.snap().units.reduce((a,u)=>a+(u.side===0?u.kills:0),0)'); check('o ataque causa baixas', k > 0, String(k)); await shot('mouse-combate.jpg');
  }
  check('sem erros no navegador', errors.length === 0, errors.slice(0, 3).join(' | ')); ws.close();
} finally { p.kill(); }
process.exit(bad ? 1 : 0);
