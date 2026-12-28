// Mede o desempenho em um navegador separado, com perfil temporário.
// Uso: npm run medir  (com o servidor em http://127.0.0.1:5178)
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const out = process.argv[2] ?? '.', port = 9333, dir = mkdtempSync(join(tmpdir(), 'imperator-'));
const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const p = spawn(edge, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, '--window-size=1920,1080', '--no-first-run', '--use-angle=d3d11', 'about:blank'], { stdio: 'ignore' });
const wait = ms => new Promise(r => setTimeout(r, ms));
try {
  let page; for (let i = 0; i < 40 && !page; i++) { await wait(300); try { page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page'); } catch {} }
  const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise(r => (ws.onopen = r));
  let id = 0; const wanted = new Map(), errors = [];
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) wanted.get(m.id)?.(m); else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text); else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(String(m.params.args[0]?.value).slice(0, 200)); };
  const call = (method, params = {}) => new Promise(r => { wanted.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
  const js = async text => { const m = await call('Runtime.evaluate', { expression: `(async()=>{${text}})()`, awaitPromise: true, returnByValue: true }); if (m.result.exceptionDetails) throw new Error(m.result.exceptionDetails.exception?.description); return m.result.result.value; };
  const shot = async name => { const m = await call('Page.captureScreenshot', { format: 'jpeg', quality: 88 }); writeFileSync(join(out, name), Buffer.from(m.result.data, 'base64')); };
  await call('Runtime.enable'); await call('Page.enable');
  await call('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
  for (const men of [120, 165]) {
    await call('Page.navigate', { url: `http://127.0.0.1:5178/?semente=3&homens=${men}` }); await wait(5000);
    await js(`__game.begin(); await new Promise(r=>setTimeout(r,1500)); __game.post({m:'instant',on:true}); __game.post({m:'start'});
      for(const u of __game.snap().units.filter(u=>u.side===0&&u.type!=='velites')) __game.cmd({c:'order',units:[u.id],order:{t:'move',x:u.ax,z:u.az+100,h:0,run:false}}); __game.setSpeed(4); return 1`);
    const sample = label => js(`const a=[];let l=performance.now();await new Promise(r=>{const f=()=>{const n=performance.now();a.push(n-l);l=n;a.length<240?requestAnimationFrame(f):r()};requestAnimationFrame(f)});a.sort((x,y)=>x-y);
      return ${JSON.stringify(label)}+': média '+(1000/(a.reduce((x,y)=>x+y)/a.length)).toFixed(0)+' q/s, 5% piores '+(1000/a[Math.floor(a.length*.95)]).toFixed(0)+' q/s, desenhados '+__game.view.drawn+', simulação '+__perf.sim.toFixed(1)+' ms, tempo '+__game.snap().time.toFixed(0)+'s, '+__game.view.engine.getRenderWidth()+'x'+__game.view.engine.getRenderHeight()+', '+__game.view.engine.getGlInfo().renderer`);
    await wait(19000); await js(`__game.setSpeed(1); return 1`); await wait(1500);
    console.log(men, await sample('visão geral')); await shot(`geral-${men}.jpg`);
    await js(`const f=__game.snap().units.filter(u=>u.engaged&&u.side===0)[0]??__game.snap().units[2]; const v=__game.view; v.target.set(f.x,0,f.z+6); v.dist=26; v.pitch=.3; v.yaw=.7; return 1`); await wait(8000);
    console.log(men, await sample('combate de perto')); await shot(`combate-${men}.jpg`);
    if (men === 120 && process.argv[3] === "completa") {
      await js(`const v=__game.view; v.dist=150; v.pitch=.45; v.yaw=0; __game.setSpeed(4); return 1`);
      for (let i = 0; i < 60; i++) { await wait(4000); if (await js(`for(const u of __game.snap().units) if(u.side===0&&!u.routing&&!u.gone&&!u.engaged&&u.order.t==='hold'){const e=__game.snap().units.filter(q=>q.side===1&&!q.gone&&!q.routing&&q.visible).sort((a,b)=>Math.hypot(a.x-u.x,a.z-u.z)-Math.hypot(b.x-u.x,b.z-u.z))[0]; if(e) __game.cmd({c:'order',units:[u.id],order:{t:'attack',target:e.id,run:false}})} return !!__game.snap().over`)) break; }
      await wait(3000); console.log('tela final:', await js(`return document.querySelector('.sheet h1')?.textContent+' em '+__game.snap().time.toFixed(0)+'s'`)); await shot('resultado.jpg');
    }
  }
  console.log('erros:', errors.length ? errors.slice(0, 5) : 'nenhum'); ws.close();
} finally { p.kill(); }
