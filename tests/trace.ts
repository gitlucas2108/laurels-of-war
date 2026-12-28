import { Sim } from '../src/sim/sim';
// Ferramenta de ajuste: acompanha um duelo segundo a segundo.
export function trace(a: string, b: string, gap: number, rear: boolean, secs = 60, every = 4) {
  const s = new Sim({ scale: 100, seed: 3, instant: true, player: 0 }, [{ type: a, side: 0, x: 0, z: -230 }, { type: b, side: 1, x: 0, z: -230 + gap }]);
  s.started = true; if (rear) { s.units[1].h = 0; s.units[1].members.forEach(i => (s.hd[i] = 0)); }
  s.give(s.units[0], { t: 'attack', target: 1, run: true });
  console.log(`--- ${a} x ${b} ${rear ? '(costas)' : ''}`);
  for (let i = 1; i <= secs * 20; i++) {
    s.step();
    if (i % (every * 20) === 0) console.log(`${i / 20}s ` + s.units.map(u => `${u.type}: ${u.members.length} moral ${u.morale.toFixed(0)} cansaço ${u.fatigue.toFixed(0)} coesão ${u.cohesion.toFixed(2)} z ${u.cz.toFixed(0)} ${u.order.t}${u.engaged > 0 ? ' LUTA' : ''}${u.routing ? ' FUGA' : ''}`).join(' | '));
  }
}
