// Do início da batalha, com as opções padrão: clique direito no chão, atrás da linha inimiga.
// Uso: node tests/arqueiros.check.mjs [endereço]
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const url = process.argv[2] ?? 'http://127.0.0.1:5178/', port = 9341, wait = ms => new Promise(r => setTimeout(r, ms));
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
  const U = () => js('const u=__game.snap().units.find(u=>u.type==="archers");return {ammo:u.ammo,z:u.z,engaged:u.engaged,order:u.order.t,men:u.men,near:Math.min(...__game.snap().units.filter(v=>v.side===1&&!v.gone&&!v.routing).map(v=>Math.hypot(v.x-u.x,v.z-u.z)))}');
  const shot = async n => writeFileSync(join('medidas', n), Buffer.from((await call('Page.captureScreenshot', { format: 'jpeg', quality: 86 })).result.data, 'base64'));
  await call('Page.enable'); await call('Emulation.setDeviceMetricsOverride', { width: 1536, height: 730, deviceScaleFactor: 1.25, mobile: false }); await call('Page.navigate', { url: url + '?semente=3' }); for (let i = 0; i < 60; i++) { await wait(300); try { if (await js('return !!window.__game?.snap()')) break; } catch {} }
  await wait(800); await button('Janela'); await button('Preparar'); await wait(2000); check('batalha iniciada', await button('Iniciar batalha')); await wait(500);
  const look = z => js(`const a=__game.snap().units.find(u=>u.type==="archers"),v=__game.view;v.dist=80;v.pitch=.5;v.yaw=0;v.target.set(a.x,0,${z ?? 'a.z'});return 1`);
  await look(); await wait(500); const q = await js('const a=__game.snap().units.find(u=>u.type==="archers"),s=__game.view.project(a.x,__game.height(a.x,a.z)+1,a.z);return [s.x,s.y]'); await click(...q);
  check('arqueiros selecionados', (await js('return document.getElementById("info").textContent')).includes('Arqueiros'));
  // Um ponto livre do chão, além da linha inimiga: antes, isso levava a tropa ao corpo a corpo.
  await look(125); await wait(500); let g = null; for (const x of [0, 25, -25, 50, -50, 75]) { const s = await js(`const s=__game.view.project(${x},__game.height(${x},128),128);return [s.x,s.y]`); await ev('mouseMoved', ...s); await wait(200); if (!(await js('return document.getElementById("tip").textContent&&!document.getElementById("tip").hidden'))) { g = s; break; } }
  check('ponto livre no chão', !!g); const seen = js('const r=[];for(let i=0;i<900;i++){const o=__game.snap().units.find(u=>u.type==="archers").order.t;if(r.at(-1)!==o)r.push(o);if(o==="attack")break;await new Promise(q=>setTimeout(q,50))}return r'); await click(...g, 'right'); const steps = await seen; check('a marcha vira tiro ao entrar no alcance', steps.join() === 'hold,move,attack', steps.join(' → '));
  let u, low = 1e9; for (let i = 0; i < 70; i++) { await wait(500); u = await U(); if (u.order !== 'move') break; } check('param ao alcance', u.order === 'attack' && u.near > 90, u.near.toFixed(0) + ' m'); const a0 = u.ammo; await wait(9000); u = await U(); check('atiram com as opções padrão', u.ammo < a0 && !u.engaged, a0.toFixed(1) + ' → ' + u.ammo.toFixed(1));
  // Acelera até o inimigo chegar: o mesmo batalhão luta na frente e atira atrás.
  await js('__game.setSpeed(2);return 1'); let both = false; for (let i = 0; i < 900 && !both; i++) { await wait(100); both = await js('const s=__game.snap(),u=s.units.find(u=>u.type==="archers");let o=0;for(const v of s.units){if(v===u)break;o+=v.initial}let f=0,t=0;for(let i=o;i<o+u.initial;i++){const k=s.men[i*6+3];if(k===3)f++;if(k===5)t++}return f>2&&t>2'); }
  check('na mesma tropa, uns lutam e outros atiram', both); await js('__game.setSpeed(0);const u=__game.snap().units.find(u=>u.type==="archers"),v=__game.view;v.dist=24;v.pitch=.35;v.yaw=1.2;v.target.set(u.x,0,u.z);return 1'); await wait(900); await shot('arqueiros-luta.jpg'); ws.close();
} finally { p.kill(); }
process.exitCode = bad ? 1 : 0;
