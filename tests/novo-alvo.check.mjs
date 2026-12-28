// Novo alvo no meio da luta, com cliques de mouse e opções padrão.
// Uso: node tests/novo-alvo.check.mjs [endereço]
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const url = process.argv[2] ?? 'http://127.0.0.1:5178/', port = 9342, wait = ms => new Promise(r => setTimeout(r, ms));
const p = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), 'imperator-'))}`, '--window-size=1536,860', '--no-first-run', '--use-angle=d3d11', 'about:blank'], { stdio: 'ignore' });
let bad = 0; const check = (n, ok, x = '') => { console.log(ok ? 'OK   ' : 'FALHA', n, x); if (!ok) bad++; };
try {
  let page; for (let i = 0; i < 40 && !page; i++) { await wait(300); try { page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page'); } catch {} }
  const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise(r => (ws.onopen = r)); let id = 0; const wanted = new Map(); ws.onmessage = e => { const m = JSON.parse(e.data); wanted.get(m.id)?.(m); };
  const call = (method, params = {}) => new Promise(r => { wanted.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
  const js = async t => { const m = await call('Runtime.evaluate', { expression: `(async()=>{${t}})()`, awaitPromise: true, returnByValue: true }); if (m.result.exceptionDetails) throw new Error(m.result.exceptionDetails.exception?.description); return m.result.result.value; };
  const ev = (type, x, y, button = 'none') => call('Input.dispatchMouseEvent', { type, x, y, button, buttons: type === 'mousePressed' ? (button === 'right' ? 2 : 1) : 0, clickCount: button === 'none' ? 0 : 1 });
  const click = async (x, y, b = 'left') => { await ev('mouseMoved', x, y); await wait(120); await ev('mousePressed', x, y, b); await wait(60); await ev('mouseReleased', x, y, b); await wait(250); };
  const button = async t => { const q = await js(`const b=[...document.querySelectorAll('button')].find(b=>b.textContent.includes(${JSON.stringify(t)})&&b.offsetParent);if(!b)return null;b.scrollIntoView({block:'nearest'});const r=b.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]`); if (q) await click(...q); return !!q; };
  const shot = async n => writeFileSync(join('medidas', n), Buffer.from((await call('Page.captureScreenshot', { format: 'jpeg', quality: 86 })).result.data, 'base64'));
  await call('Page.enable'); await call('Emulation.setDeviceMetricsOverride', { width: 1536, height: 730, deviceScaleFactor: 1.25, mobile: false }); await call('Page.navigate', { url: url + '?semente=3' }); for (let i = 0; i < 60; i++) { await wait(300); try { if (await js('return !!window.__game?.snap()')) break; } catch {} }
  await wait(800); await button('Janela'); await button('Preparar'); await wait(2000); check('batalha iniciada', await button('Iniciar batalha')); await wait(500);
  const G = e => js('const S=__game.snap().units;' + e);
  const view = (x, z, d = 70) => js(`const v=__game.view;v.dist=${d};v.pitch=.75;v.yaw=0;v.target.set(${x},0,${z});return 1`);
  // Clica sobre um soldado de verdade da tropa pedida.
  const spot = id => js(`const s=__game.snap(),V=__game.view;let o=0;for(const v of s.units){if(v.id===${id})break;o+=v.initial}const u=s.units[${id}];let b=null,bd=1e9;for(let i=o;i<o+u.initial;i++){const k=i*6;if(s.men[k+3]===4||s.men[k+3]===7)continue;const d=Math.hypot(s.men[k]-u.x,s.men[k+1]-u.z);if(d<bd){bd=d;b=k}}const p=V.project(s.men[b],__game.height(s.men[b],s.men[b+1])+1,s.men[b+1]);return [p.x,p.y]`);
  // Fecha a distância: todos os hastati atacam a tropa a pé mais próxima.
  await js('const S=__game.snap().units;for(const u of S.filter(u=>u.side===0&&u.type==="hastati")){const v=S.filter(v=>v.side===1&&["gauls","iberians","libyans"].includes(v.type)).sort((a,b)=>Math.hypot(a.x-u.x,a.z-u.z)-Math.hypot(b.x-u.x,b.z-u.z))[0];__game.cmd({c:"order",units:[u.id],order:{t:"attack",target:v.id,run:true}})}__game.setSpeed(2);return 1');
  let uid = -1; for (let k = 0; k < 300 && uid < 0; k++) { await wait(200); uid = await G('const u=S.find(u=>u.side===0&&u.type==="hastati"&&u.engaged&&!u.routing);return u?u.id:-1'); }
  await wait(1500); await js('__game.setSpeed(1);return 1'); check('hastati em combate', uid >= 0);
  const P = () => G(`const u=S[${uid}];return {x:u.x,z:u.z,t:u.order.t,target:u.order.target,routing:u.routing,wait:u.wait}`);
  let u = await P(); await view(u.x, u.z); await wait(400); await js(`__game.view.selected.clear();return 1`); await click(...await js(`const b=[...document.querySelectorAll('#cards button')][${await G(`return S.filter(u=>u.side===0).findIndex(u=>u.id===${uid})`)}].getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]`));
  check('tropa escolhida pela carta', (await js('return [...__game.view.selected]')).join() === String(uid)); await shot('marca-luta.jpg');
  let slow = 0, miss = 0, n = 0; const times = [];
  for (let k = 0; k < 6; k++) {
    u = await P(); if (u.routing) break;
    const e = await G(`const u=S[${uid}];const f=S.filter(v=>v.side===1&&v.visible&&!v.gone&&!v.routing&&v.id!==u.order.target&&Math.hypot(v.x-u.x,v.z-u.z)<130).sort((a,b)=>Math.hypot(a.x-u.x,a.z-u.z)-Math.hypot(b.x-u.x,b.z-u.z))[0];return f?{id:f.id,x:f.x,z:f.z}:null`); if (!e) break;
    await view((u.x + e.x) / 2, (u.z + e.z) / 2 - 8, 95); await wait(350); const p = await spot(e.id); await ev('mouseMoved', ...p); await wait(150);
    const seen = js(`const t=performance.now();for(;;){const u=__game.snap().units[${uid}];if(u.order.target===${e.id})return performance.now()-t;if(performance.now()-t>3000)return -1;await new Promise(r=>setTimeout(r,5))}`);
    await ev('mousePressed', ...p, k % 2 ? 'right' : 'left'); await ev('mouseReleased', ...p, k % 2 ? 'right' : 'left'); const ms = await seen; n++; if (ms < 0) miss++; else { times.push(Math.round(ms)); if (ms > 400) slow++; }
    const d0 = Math.hypot(u.x - e.x, u.z - e.z); await wait(3500); const w = await P(), v = await G(`const v=S[${e.id}];return {x:v.x,z:v.z}`); console.log('  troca', k + 1, ms.toFixed(0), 'ms; distância ao novo alvo', d0.toFixed(0), '→', Math.hypot(w.x - v.x, w.z - v.z).toFixed(0), 'm');
  }
  check('todas as trocas de alvo aceitas', n > 2 && !miss, n + ' trocas, ' + times.join(', ') + ' ms'); check('resposta em menos de 0,4 s', !slow); ws.close();
} finally { p.kill(); }
process.exitCode = bad ? 1 : 0;
