// Fotografa a batalha em vários ângulos. Uso: node tools/foto.mjs [pasta]
import { spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const out = process.argv[2] ?? 'medidas/visual', port = 9335; mkdirSync(out, { recursive: true });
const p = spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), 'imperator-'))}`, '--window-size=1920,1080', '--no-first-run', '--use-angle=d3d11', 'about:blank'], { stdio: 'ignore' });
const wait = ms => new Promise(r => setTimeout(r, ms));
try {
  let page; for (let i = 0; i < 40 && !page; i++) { await wait(300); try { page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page'); } catch {} }
  const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise(r => (ws.onopen = r)); let id = 0; const wanted = new Map(), log = [];
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) wanted.get(m.id)?.(m); else if (m.method === 'Runtime.exceptionThrown') log.push(m.params.exceptionDetails.exception?.description?.slice(0, 300)); else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') log.push(m.params.args.map(a => a.value ?? a.description).join(' ').slice(0, 700)); };
  const call = (method, params = {}) => new Promise(r => { wanted.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
  const js = async t => { const m = await call('Runtime.evaluate', { expression: `(async()=>{${t}})()`, awaitPromise: true, returnByValue: true }); if (m.result.exceptionDetails) throw new Error(m.result.exceptionDetails.exception?.description + '\n' + log.slice(0, 4).join('\n')); return m.result.result.value; };
  const shot = async n => { const m = await call('Page.captureScreenshot', { format: 'jpeg', quality: 86 }); writeFileSync(join(out, n + '.jpg'), Buffer.from(m.result.data, 'base64')); };
  const look = async (n, x, z, dist, pitch, yaw) => { await js(`const v=__game.view;v.target.set(${x},0,${z});v.dist=${dist};v.pitch=${pitch};v.yaw=${yaw};return 1`); await wait(1800); await shot(n); console.log(n, await js('return __perf.fps.toFixed(0)+" q/s, resolução "+Math.round(100/__perf.level)+"%"')); };
  await call('Runtime.enable'); await call('Page.enable'); await call('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
  await call('Page.navigate', { url: 'http://127.0.0.1:5178/?semente=3&fixo' }); for (let i = 0; i < 60; i++) { await wait(300); try { if (await js('return !!window.__game?.snap()')) break; } catch {} }
  await js('__game.begin();return 1'); await wait(2500); const u = async i => js(`const u=__game.snap().units[${i}];return [u.x,u.z]`);
  await look('1-preparo', 0, -120, 110, 0.36, 0.3); let q = await u(3); await look('2-hastados', q[0], q[1] + 2, 9, 0.16, 2.7); q = await u(12); await look('3-cavalaria', q[0], q[1], 12, 0.2, 2.4); q = await u(14); await look('4-general', q[0], q[1], 30, 0.3, 0.6);
  await js(`__game.post({m:'instant',on:true});__game.post({m:'start'});for(const u of __game.snap().units.filter(u=>u.side===0&&u.type!=='velites'))__game.cmd({c:'order',units:[u.id],order:{t:'move',x:u.ax,z:u.az+75,h:0,run:false}});__game.setSpeed(4);return 1`); await wait(16000); await js('__game.setSpeed(1);return 1');
  q = await js(`const f=__game.snap().units.filter(u=>u.engaged)[0]??__game.snap().units[2];return [f.x,f.z]`); await look('5-combate', q[0], q[1], 20, 0.24, 0.8); await look('6-geral', 0, 0, 130, 0.42, 0);
  // Habilidades: tartaruga, flechas incendiárias, círculo e carga.
  await js('__game.begin();return 1'); await wait(2500); const all = async t => js(`const u=__game.snap().units.find(u=>u.type==='${t}'&&!u.gone);return u&&[u.x,u.z,u.id]`);
  await js(`__game.post({m:'instant',on:true});__game.post({m:'start'});const U=__game.snap().units,h=U.filter(u=>u.type==='hastati'),a=U.find(u=>u.type==='archers');__game.cmd({c:'formation',units:h.map(u=>u.id),f:'tartaruga'});__game.cmd({c:'guard',units:h.map(u=>u.id),on:true});__game.cmd({c:'flame',units:[a.id],on:true});return 1`);
  await wait(9000); q = await all('hastati'); await look('7-tartaruga', q[0], q[1], 13, 0.3, 2.5); q = await all('archers'); await look('8-flechas', q[0], q[1] + 12, 26, 0.24, 0.7);
  await js('const U=__game.snap().units,a=U.find(u=>u.type==="archers"),v=U.find(u=>u.type==="gauls");__game.cmd({c:"order",units:[a.id],order:{t:"attack",target:v.id,run:false}});return 1'); for (let i = 0; i < 60; i++) { await wait(500); if (await js('return __game.snap().units.find(u=>u.type==="archers").ammo<17')) break; } q = await all('archers'); await look('8-flechas', q[0], q[1] + 14, 30, 0.2, 0.5);
  q = await all('numidians'); if (q) await look('9-numidas', q[0], q[1], 34, 0.4, 0.5);
  console.log('erros:', log.length ? log.slice(0, 5).join('\n') : 'nenhum'); ws.close();
} finally { p.kill(); }
