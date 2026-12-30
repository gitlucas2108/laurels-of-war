// Mede a dificuldade do campo aberto com um jogador simulado, simples: avança em duas linhas,
// ataca o inimigo mais próximo e só revê as ordens a cada 8 segundos, sem flanquear nem revezar.
// Uso: node tools/dificuldade.mjs [nível 0 a 2] [primeira semente] [quantidade] [homens]
import { createServer } from 'vite';
const [level, from, count, scale] = [2, 1, 6, 120].map((d, i) => Number(process.argv[i + 2] ?? d));
const s = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false, ws: false }, logLevel: 'error', optimizeDeps: { noDiscovery: true } });
const { Sim } = await s.ssrLoadModule('/src/sim/sim.ts'), { Commander } = await s.ssrLoadModule('/src/sim/ai.ts');
let wins = 0; const rows = [];
for (let seed = from; seed < from + count; seed++) {
  const q = new Sim({ scale, seed, instant: true, player: 0, level }), foe = new Commander(q, 1, undefined, level); q.started = true;
  const d = (a, b) => Math.hypot(a.cx - b.cx, a.cz - b.cz), give = (u, order) => q.command({ c: 'order', units: [u.id], order }, 0);
  while (!q.over && q.time < 1500) {
    q.step(); if (q.tick % 20 === 0) foe.think(); if (q.tick % 160 !== 1) continue;
    const mine = q.units.filter(u => !u.side && !u.gone && !u.routing), foes = q.units.filter(u => u.side && !u.gone && !u.routing), front = mine.filter(u => u.type === 'hastati');
    for (const u of mine) {
      if (u.engaged || u.order.t === 'attack' || !foes.length || u.def.general) continue;
      const t = [...foes].sort((a, b) => d(u, a) - d(u, b))[0], back = u.type === 'principes' || u.type === 'triarii';
      if (back && front.length > (u.type === 'triarii' ? 1 : 2) && d(u, t) > 45 && !front.some(f => f.morale < 35)) continue;
      if (d(u, t) > 110 && u.def.kind === 'heavy') give(u, { t: 'move', x: u.cx, z: u.cz + 25, h: 0, run: false }); else give(u, { t: 'attack', target: t.id, run: false });
    }
  }
  const left = k => q.units.filter(u => u.side === k).reduce((a, u) => a + u.members.length, 0); if (q.over?.winner === 0) wins++;
  rows.push(`${seed}:${q.over?.winner === 0 ? 'V' : 'D'} ${foe.plan} ${q.time | 0}s ${left(0)}x${left(1)}`);
}
console.log(`nível ${level}: ${wins}/${count} | ${rows.join(' | ')}`); await s.close(); process.exit();
