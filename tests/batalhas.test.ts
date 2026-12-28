import { describe, expect, it } from 'vitest';
import { Commander } from '../src/sim/ai';
import { Sim } from '../src/sim/sim';

// Batalhas inteiras entre dois generais automáticos. SEMENTE=3 roda só uma, para dividir o trabalho.
declare const process: { env: Record<string, string | undefined> };
const seeds = process.env.SEMENTE ? [Number(process.env.SEMENTE)] : [1, 2, 3, 4, 5, 6];

describe('batalha completa', () => {
  it.each(seeds)('semente %i: termina, sem posições inválidas', seed => {
    const s = new Sim({ scale: 120, seed, instant: false, player: 0 }), a = new Commander(s, 0), b = new Commander(s, 1);
    s.started = true; let worst = 0, first = 0; const t0 = performance.now();
    while (!s.over && s.time < 1500) {
      const t = performance.now(); s.step(); if (s.tick % 20 === 0) { a.think(); b.think(); }
      worst = Math.max(worst, performance.now() - t);
      if (!first && s.units.some(u => u.engaged > 0)) first = s.time;
    }
    const left = [0, 1].map(k => s.units.filter(u => u.side === k).reduce((q, u) => q + u.members.length, 0));
    console.log(`semente ${seed}: planos ${a.plan}/${b.plan}, contato ${first.toFixed(0)}s, fim ${s.time.toFixed(0)}s, vencedor ${s.over?.winner}, restam ${left}, homens ${s.n}, média ${((performance.now() - t0) / s.tick).toFixed(2)}ms, pior ${worst.toFixed(1)}ms`);
    expect(s.over).not.toBeNull(); expect(s.px.every(Number.isFinite)).toBe(true);
  }, 240000);
});
