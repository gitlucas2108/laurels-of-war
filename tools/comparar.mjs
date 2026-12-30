// Compara a fluidez de duas versões em medições curtas e alternadas, com a mesma câmera.
// Uso: node tools/comparar.mjs <endereço A> <endereço B> [rodadas]
import { spawn } from 'node:child_process'; import { mkdtempSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
const [A, B, n = '4'] = process.argv.slice(2), port = 9351, wait = ms => new Promise(r => setTimeout(r, ms));
const p = spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), 'imperator-'))}`, '--no-first-run', '--use-angle=d3d11', '--disable-frame-rate-limit', '--disable-gpu-vsync', 'about:blank'], { stdio: 'ignore' });
try {
  let page; for (let i = 0; i < 40 && !page; i++) { await wait(300); try { page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page'); } catch {} }
  const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise(r => (ws.onopen = r)); let id = 0; const m = new Map(); ws.onmessage = e => { const q = JSON.parse(e.data); m.get(q.id)?.(q); };
  const call = (method, params = {}) => new Promise(r => { m.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
  const js = async t => (await call('Runtime.evaluate', { expression: `(async()=>{${t}})()`, awaitPromise: true, returnByValue: true })).result.result?.value;
  await call('Page.enable'); await call('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
  const cams = { geral: [0, -60, 150, 0.5, 0], medio: [0, -120, 60, 0.24, -0.35], perto: [10, -100, 26, 0.2, 0.5] }, R = { A: {}, B: {} };
  for (let k = 0; k < +n; k++) for (const v of k % 2 ? ['B', 'A'] : ['A', 'B']) {
    await call('Page.navigate', { url: (v === 'A' ? A : B) + '?semente=3&fixo' }); for (let i = 0; i < 80; i++) { await wait(300); if (await js('return !!window.__game?.snap()')) break; }
    await js(`__game.begin();return 1`); await wait(1500); await js(`__game.post({m:'start'});return 1`); await wait(600); await js('__game.setSpeed(0);return 1');
    for (const [c, [x, z, d, pi, y]] of Object.entries(cams)) { await js(`const w=__game.view;w.dist=${d};w.pitch=${pi};w.yaw=${y};w.target.set(${x},0,${z});return 1`); await wait(900);
      const ms = await js(`return await new Promise(r=>{let n=0;const t=performance.now(),f=()=>{n++;performance.now()-t>3500?r((performance.now()-t)/n):requestAnimationFrame(f)};requestAnimationFrame(f)})`); (R[v][c] ??= []).push(ms); }
  }
  const med = a => a.sort((x, y) => x - y)[a.length >> 1]; for (const c in cams) { const a = med(R.A[c]), b = med(R.B[c]); console.log(`${c}: A ${a.toFixed(1)} ms (${(1000 / a).toFixed(0)} q/s), B ${b.toFixed(1)} ms (${(1000 / b).toFixed(0)} q/s), diferença ${((b / a - 1) * 100).toFixed(0)}% | A ${R.A[c].map(x => x.toFixed(0))} B ${R.B[c].map(x => x.toFixed(0))}`); } ws.close();
} finally { p.kill(); }
