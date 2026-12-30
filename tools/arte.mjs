// Fotografa a arte: cada tropa de frente, e a paisagem de perto, média e longe.
// Uso: node tools/arte.mjs [endereço] [pasta] [filtro]
import { spawn } from 'node:child_process'; import { mkdtempSync, writeFileSync, mkdirSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
const url = process.argv[2] ?? 'http://127.0.0.1:5178/', out = process.argv[3] ?? 'medidas/visual', only = process.argv[4] ?? '', port = 9347, wait = ms => new Promise(r => setTimeout(r, ms)); mkdirSync(out, { recursive: true });
const p = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), 'imperator-'))}`, '--no-first-run', '--use-angle=d3d11', 'about:blank'], { stdio: 'ignore' });
try {
  let page; for (let i = 0; i < 40 && !page; i++) { await wait(300); try { page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page'); } catch {} }
  const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise(r => (ws.onopen = r)); let id = 0; const m = new Map(), log = []; ws.onmessage = e => { const q = JSON.parse(e.data); m.get(q.id)?.(q); if (q.method === 'Runtime.exceptionThrown' || (q.method === 'Runtime.consoleAPICalled' && q.params.type === 'error')) log.push(JSON.stringify(q.params).slice(0, 700)); };
  const call = (method, params = {}) => new Promise(r => { m.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
  const js = async t => { const r = await call('Runtime.evaluate', { expression: `(async()=>{${t}})()`, awaitPromise: true, returnByValue: true }); if (r.result.exceptionDetails) throw Error(r.result.exceptionDetails.exception?.description); return r.result.result.value; };
  await call('Runtime.enable'); await call('Page.enable'); await call('Emulation.setDeviceMetricsOverride', { width: 1600, height: 900, deviceScaleFactor: 1, mobile: false });
  await call('Page.navigate', { url: url + (url.includes('?') ? '&' : '?') + 'semente=3&fixo' }); for (let i = 0; i < 80; i++) { await wait(300); try { if (await js('return !!window.__game?.snap()')) break; } catch {} }
  await js(`__game.begin();return 1`); await wait(2500); await js(`const s=document.createElement('style');s.textContent='body>*:not(#view){visibility:hidden!important}';document.head.append(s);__game.post({m:'start'});return 1`); await wait(700); await js('__game.setSpeed(0);return 1');
  const cam = (x, z, d, pi, y) => js(`const v=__game.view;v.dist=${d};v.pitch=${pi};v.yaw=${y};v.target.set(${x},0,${z});return 1`);
  const shot = async n => { await wait(700); writeFileSync(join(out, n + '.jpg'), Buffer.from((await call('Page.captureScreenshot', { format: 'jpeg', quality: 88 })).result.data, 'base64')); };
  const U = await js('const s=__game.snap();return s.units.map(u=>({t:u.type,x:u.ax??u.x,z:u.az??u.z,h:u.h,lx:s.men[u.lead*6],lz:s.men[u.lead*6+1]}))'), seen = new Set();
  for (const u of U) { if (seen.has(u.t) || !('t-' + u.t).includes(only.startsWith('t-') ? only : 't-') || (only && !only.startsWith('t-'))) continue; seen.add(u.t); await cam(u.x, u.z, 8.5, 0.13, u.h + Math.PI + 0.35); await shot('t-' + u.t); if (process.argv[5]) { await cam(u.x, u.z, 4.2, 0.1, u.h + Math.PI + 0.8); await shot('z-' + u.t); await cam(u.x, u.z, 5, 0.25, u.h + 0.6); await shot('y-' + u.t); await cam(u.lx, u.lz, 4.4, 0.1, u.h + Math.PI + 0.55); await shot('l-' + u.t); } }
  if (!only || only === 'cena') { const h = U.find(u => u.t === 'hastati'); await cam(h.x + 10, h.z, 26, 0.2, 0.5); await shot('c-perto'); await cam(0, -120, 60, 0.24, -0.35); await shot('c-medio'); await cam(0, -60, 150, 0.5, 0); await shot('c-longe'); await cam(-60, -80, 45, 0.12, 2.6); await shot('c-horizonte'); await cam(120, 40, 70, 0.3, 1.3); await shot('c-lama'); }
  console.log('erros:', log.length ? log.slice(0, 3).join('\n') : 'nenhum'); ws.close();
} finally { p.kill(); }
