import { expect, it } from 'vitest';
import { Sim } from '../src/sim/sim';

const make = () => { const s = new Sim({ scale: 120, seed: 3, instant: true, player: 0 }, [{ type: 'hastati', side: 0, x: 0, z: -100 }, { type: 'gauls', side: 1, x: 300, z: 250 }, { type: 'triarii', side: 0, x: -300, z: -100 }]); s.started = true; return s; };
const run = (s: Sim, sec: number) => { for (let i = 0; i < sec * 20; i++) s.step(); };
const spread = (s: Sim) => { const u = s.units[0], o = [0, 0], d = u.members.map((id, i) => { s.slot(u, i, o); return (s.px[id] - o[0]) * Math.sin(u.h) + (s.pz[id] - o[1]) * Math.cos(u.h); }), m = d.reduce((a, b) => a + b, 0) / d.length; return Math.sqrt(d.reduce((a, b) => a + (b - m) ** 2, 0) / d.length); };
const move = (s: Sim, x: number, z: number, h: number) => s.command({ c: 'order', units: [0], order: { t: 'move', x, z, h, run: true } }, 0);

it('a ordem vale na hora, mas os homens não se movem em sincronia', () => {
  const s = make(), u = s.units[0]; run(s, 1); move(s, 0, 60, 0); run(s, 0.25);
  const going = () => u.members.filter(id => s.sp[id] > 0.3).length / u.members.length;
  expect(going()).toBeGreaterThan(0.1); run(s, 0.75); expect(going()).toBeGreaterThan(0.95);
  run(s, 8); expect(spread(s)).toBeGreaterThan(0.4); expect(u.cohesion).toBeGreaterThan(0.8);
});
it('na conversão, cada um busca seu lugar e a tropa chega inteira ao destino', () => {
  const s = make(), u = s.units[0]; run(s, 1); move(s, 90, -100, Math.PI / 2); run(s, 1); expect(Math.abs(u.h - Math.PI / 2)).toBeLessThan(0.2);
  run(s, 45); expect(u.members.length).toBe(120); expect(new Set(u.members).size).toBe(120); expect(u.cohesion).toBeGreaterThan(0.9); expect(Math.hypot(u.cx - 90, u.cz + 100)).toBeLessThan(12);
});
it('na fuga, a tropa se espalha', () => {
  const s = make(), u = s.units[0]; run(s, 1); const wide = () => { const m = u.members.reduce((a, id) => a + s.pz[id], 0) / u.members.length; return Math.sqrt(u.members.reduce((a, id) => a + (s.pz[id] - m) ** 2, 0) / u.members.length); };
  const before = wide(); u.routing = true; u.routs = 3; u.morale = 0; run(s, 7); expect(wide()).toBeGreaterThan(before * 1.25); expect(u.cz).toBeLessThan(-115);
});
