// Mede a resposta a um novo alvo com a tropa presa em combate. Uso: node tools/foco.mjs
import { createServer } from 'vite';
const srv = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false, ws: false }, logLevel: 'error', optimizeDeps: { noDiscovery: true } });
const { Sim } = await srv.ssrLoadModule('/src/sim/sim.ts');
const only = process.argv.slice(2);
const foes = { velites: 'slingers', equites: 'heavycav', consul: 'heavycav', numidians: 'equites', heavycav: 'equites' };
for (const type of ['hastati', 'principes', 'triarii', 'gauls', 'iberians', 'libyans', 'equites', 'heavycav', 'consul', 'numidians', 'velites', 'archers'].filter(q => !only.length || only.includes(q))) for (const kind of ['atacar', 'marchar', 'perseguir']) {
  // O general fica longe, como numa batalha comum; o novo alvo está a 70 m, para o lado.
  const s = new Sim({ scale: 120, seed: 5, instant: true, player: 0 }, [{ type, side: 0, x: 0, z: -215 }, { type: foes[type] ?? 'libyans', side: 1, x: 0, z: -190 }, { type: 'libyans', side: 1, x: 80, z: -190 }, { type: 'consul', side: 0, x: -170, z: -260 }]), u = s.units[0], t = s.units[2]; s.started = true;
  s.command({ c: 'order', units: [0], order: { t: 'attack', target: 1, run: true } }, 0); s.give(s.units[1], { t: 'attack', target: 0, run: true });
  while (s.time < 60 && !(u.engaged && s.time > 14)) s.step(); const fought = u.engaged > 0; if (kind === 'perseguir') { t.routing = true; t.routs = 3; t.morale = 0; }
  const t0 = s.time, d = () => Math.hypot(u.cx - t.cx, u.cz - t.cz), x0 = u.cx, z0 = u.cz, men = u.members.length; let accepted = 0, moved = 0, hit = 0;
  s.command({ c: 'order', units: [0], order: kind === 'marchar' ? { t: 'move', x: 80, z: -240, h: 0, run: true } : { t: 'attack', target: 2, run: true } }, 0);
  while (s.time - t0 < 40 && u.members.length && !u.routing) { s.step(); const c = [0, 0]; for (const m of u.members) { c[0] += s.px[m]; c[1] += s.pz[m]; } const gone = (c[0] / u.members.length - x0) ; if (!accepted && (u.order.t === (kind === 'marchar' ? 'move' : 'attack') && (kind === 'marchar' || u.order.target === 2))) accepted = s.time - t0; if (!moved && gone > 3) moved = s.time - t0; if (!hit && (kind === 'marchar' ? d() < 58 : u.lastEnemy === 2 && u.engaged)) hit = s.time - t0; }
  console.log(type.padEnd(10), kind.padEnd(9), fought ? 'em luta' : 'SEM LUTA', '| ordem aceita', accepted.toFixed(2), 's | andou 3 m em', moved ? moved.toFixed(1) + ' s' : 'NUNCA', '| chegou em', hit ? hit.toFixed(1) + ' s' : 'NUNCA', '| ordem final', u.order.t, u.routing ? 'fuga' : '', 'homens', men, '→', u.members.length);
}
await srv.close(); process.exit();
