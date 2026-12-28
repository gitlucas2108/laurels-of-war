// Simula batalhas entre dois generais automáticos e conta as vitórias.
// Uso: node tools/equilibrio.mjs [primeira semente] [quantidade]
import { createServer } from 'vite';
const from = Number(process.argv[2] ?? 1), count = Number(process.argv[3] ?? 10);
const s = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false, ws: false }, logLevel: 'error', optimizeDeps: { noDiscovery: true } });
const { Sim } = await s.ssrLoadModule('/src/sim/sim.ts'), { Commander } = await s.ssrLoadModule('/src/sim/ai.ts');
const wins = [0, 0, 0], time = [], kills = {};
for (let seed = from; seed < from + count; seed++) {
  const q = new Sim({ scale: 120, seed, instant: true, player: 0 }), a = new Commander(q, 0), b = new Commander(q, 1); q.started = true;
  while (!q.over && q.time < 1500) { q.step(); if (q.tick % 20 === 0) { a.think(); b.think(); } }
  wins[q.over?.winner ?? 2]++; time.push(q.time | 0);
  for (const u of q.units) { const k = (kills[u.type] ??= [0, 0, 0]); k[0] += u.kills; k[1] += u.initial - u.members.length - u.fled; k[2] += u.initial; }
}
console.log(JSON.stringify({ wins, time, kills })); await s.close(); process.exit();
