import { describe, expect, it } from 'vitest';
import { Commander } from '../src/sim/ai';
import { Sim } from '../src/sim/sim';
import { PLAZA, YARDS } from '../src/sim/terrain';

const make = (seed = 3) => { const s = new Sim({ scale: 100, seed, instant: true, player: 0, scene: 'aldeia' }); s.started = true; return s; };
const run = (s: Sim, sec: number, each?: () => void) => { for (let i = 0; i < sec * 20 && !s.over; i++) { s.step(); if (i % 20 === 0) each?.(); } };
// Plano do tutorial: vélites provocam, hastados seguram a frente e o general ataca por trás.
function assault(seed = 3) {
  const s = make(seed), foe = new Commander(s, 1), [v, a, b, g] = s.units; const seen: string[] = []; let max = 0;
  s.command({ c: 'order', units: [v.id], order: { t: 'move', x: 0, z: 80, h: 0, run: true } }, 0); s.command({ c: 'order', units: [a.id], order: { t: 'move', x: -13, z: 55, h: 0, run: false } }, 0); s.command({ c: 'order', units: [b.id], order: { t: 'move', x: 13, z: 55, h: 0, run: false } }, 0); s.command({ c: 'order', units: [g.id], order: { t: 'move', x: 130, z: 190, h: -1.6, run: true } }, 0);
  run(s, 700, () => { foe.think(); for (const e of s.events) seen.push(e.t + e.side); s.events = []; max = Math.max(max, s.hold);
    const t = s.units.filter(u => u.side === 1 && !u.gone && !u.routing);
    if (s.time > 100 && t.length) for (const u of [a, b]) if (!u.engaged && !u.routing) { const q = [...t].sort((p, r) => Math.hypot(p.cx - u.cx, p.cz - u.cz) - Math.hypot(r.cx - u.cx, r.cz - u.cz))[0]; if (u.order.t !== 'attack') s.command({ c: 'order', units: [u.id], order: { t: 'attack', target: q.id, run: false } }, 0); }
    if (t.some(u => u.engaged) && s.time > 60 && !g.engaged && g.order.t !== 'attack') s.command({ c: 'order', units: [g.id], order: { t: 'attack', target: t.find(u => u.engaged)!.id, run: true } }, 0);
  });
  return { s, seen };
}
describe('assalto à aldeia', () => {
  it('ninguém atravessa os cercados', () => {
    const s = make(); s.command({ c: 'order', units: [1], order: { t: 'move', x: -46, z: 190, h: 0, run: true } }, 0); let bad = 0;
    run(s, 120, () => { for (const id of s.units[1].members) if (YARDS.some(y => Math.hypot(s.px[id] - y.x, s.pz[id] - y.z) < y.r - 0.6)) bad++; });
    expect(bad).toBe(0); expect(s.units[1].cz).toBeGreaterThan(165);
  }, 60000);
  it('dentro da praça o defensor não foge; tomá-la por tempo suficiente vence', () => {
    const s = make(), u = s.units[4]; run(s, 5, () => { u.morale = 0; }); expect(u.routing).toBe(false);
    for (const q of s.units.filter(q => q.side === 1)) { q.members.forEach(id => { s.px[id] += 330; }); q.x += 330; }
    const a = s.units[1]; a.x = PLAZA.x; a.z = PLAZA.z + 8; a.members.forEach((id, i) => { const o = [0, 0]; s.slot(a, i, o); s.px[id] = o[0]; s.pz[id] = o[1]; });
    run(s, 190); expect(s.over?.winner).toBe(0);
  }, 60000);
  it('o plano do tutorial vence', () => { const r = [3, 4, 5].map(k => assault(k)); for (const q of r) console.log(q.s.over, Math.round(q.s.time), q.s.units.map(u => `${u.type} ${u.members.length}/${u.initial}`).join(', '), [...new Set(q.seen)].join(' ')); expect(r.every(q => q.s.over?.winner === 0)).toBe(true); }, 90000);
  it('o general reúne a tropa em fuga', () => { const s = make(), a = s.units[1]; run(s, 1); a.routing = true; a.routs = 1; a.morale = 5; s.command({ c: 'rally', units: [3] }, 0); expect(a.routing).toBe(false); expect(s.rally(s.units[3])).toBe(false); });
  it('perseguir mantém a batalha até o último derrotado sair', () => { const { s } = assault(3); s.over = null; s.pursue = true; run(s, 200); expect(s.over).not.toBeNull(); expect(s.units.some(u => u.side === 1 && !u.gone && u.members.length > 0)).toBe(false); }, 90000);
});
