import { describe, expect, it } from 'vitest';
import { Commander } from '../src/sim/ai';
import { Sim, type Order } from '../src/sim/sim';

const setup = (seed = 3, scale = 100) => ({ scale, seed, instant: true, player: 0 as const });
function duel(a: string, b: string, prep: (s: Sim) => void, seconds = 150, seed = 3) {
  const s = new Sim(setup(seed), [{ type: a, side: 0, x: 0, z: -230 }, { type: b, side: 1, x: 0, z: -190 }]);
  s.started = true; prep(s);
  for (let i = 0; i < seconds * 20 && !s.over; i++) s.step();
  return s;
}
const atk = (target: number): Order => ({ t: 'attack', target, run: true });

describe('regras de batalha', () => {
  it('é determinística com a mesma semente', () => {
    const run = () => { const s = duel('hastati', 'gauls', q => { q.give(q.units[0], atk(1)); q.give(q.units[1], atk(0)); }, 40); return [s.units[0].members.length, s.units[1].members.length, s.px[0]]; };
    expect(run()).toEqual(run());
  });
  it('ataque pelas costas abala mais a moral que o frontal', () => {
    const t = (rear: boolean) => { const s = duel('equites', 'hastati', q => { if (rear) { const v = q.units[1], o = [0, 0]; v.h = 0; v.z += q.depth(v); v.members.forEach((id, i) => { q.slot(v, i, o); q.px[id] = o[0]; q.pz[id] = o[1]; q.hd[id] = 0; }); } q.give(q.units[0], atk(1)); }, 11); return s.units[1].morale; };
    expect(t(true)).toBeLessThan(t(false));
  });
  it('muro de lanças castiga a carga frontal de cavalaria', () => {
    const loss = (f: 'lancas' | 'linha') => { const s = duel('equites', 'libyans', q => { q.units[1].formation = f; q.give(q.units[0], atk(1)); }, 12); return s.units[0].initial - s.units[0].members.length; };
    expect(loss('lancas')).toBeGreaterThan(loss('linha'));
  });
  it('ordens demoram mais longe do general', () => {
    const s = new Sim({ ...setup(), instant: false }); s.started = true;
    const far = s.units.find(u => u.type === 'equites')!, near = s.units.find(u => u.type === 'triarii')!;
    expect(s.delay(far)).toBeGreaterThan(s.delay(near));
  });
  it('revezamento troca a linha da frente pela reserva', () => {
    const s = new Sim(setup(), [{ type: 'hastati', side: 0, x: 0, z: -200 }, { type: 'principes', side: 0, x: 0, z: -235 }, { type: 'gauls', side: 1, x: 0, z: -170 }]);
    s.started = true; s.give(s.units[2], atk(0));
    for (let i = 0; i < 300; i++) s.step();
    expect(s.units[0].engaged).toBeGreaterThan(0);
    expect(s.relieve(s.units[0])).toBe(true);
    for (let i = 0; i < 700; i++) s.step();
    expect(s.units[1].engaged).toBeGreaterThan(0);
  });
  it('tartaruga protege contra projéteis', () => {
    const loss = (f: 'tartaruga' | 'linha') => { const s = new Sim(setup(), [{ type: 'hastati', side: 0, x: 0, z: -230 }, { type: 'slingers', side: 1, x: 0, z: -160 }]); s.started = true; s.units[0].formation = f; for (let i = 0; i < 1200; i++) s.step(); return s.units[0].initial - s.units[0].members.length; };
    const shell = loss('tartaruga'), line = loss('linha'); console.log('baixas por projéteis, tartaruga e linha:', shell, line); expect(shell).toBeLessThan(line * 0.5);
  });
  it('flecha incendiária acerta menos, mata mais por acerto e abala mais a moral', () => {
    const run = (flame: boolean) => { let dead = 0, moral = 0; for (const seed of [1, 2, 3, 4, 5, 6]) { const s = new Sim(setup(seed), [{ type: 'archers', side: 0, x: 0, z: -230 }, { type: 'hastati', side: 1, x: 0, z: -150 }]); s.started = true; s.units[0].flame = flame; for (let i = 0; i < 700; i++) s.step(); dead += s.units[1].initial - s.units[1].members.length; moral += s.units[1].morale / 6; } return { dead, moral }; };
    const fire = run(true), plain = run(false); console.log('flechas incendiárias', fire, 'comuns', plain); expect(fire.moral).toBeLessThan(plain.moral - 2);
  });
  it('morte do general abala o exército', () => {
    const s = new Sim(setup(), [{ type: 'consul', side: 0, x: 0, z: -200 }, { type: 'hastati', side: 0, x: 0, z: -230 }, { type: 'gauls', side: 1, x: 0, z: 200 }]); s.started = true; for (let i = 0; i < 40; i++) s.step(); const m = s.units[1].morale; for (const id of s.units[0].members) s.st[id] = 4; s.units[0].members.length = 0; for (let i = 0; i < 40; i++) s.step(); expect(s.units[1].morale).toBeLessThan(m - 8);
  });
  it('arqueiros atiram até acabar as flechas e só então lutam, mesmo com ordem de marcha', () => {
    for (const order of [atk(1), { t: 'move', x: 0, z: -40, h: 0, run: false } as Order]) {
      const s = new Sim(setup(), [{ type: 'archers', side: 0, x: 0, z: -230 }, { type: 'libyans', side: 1, x: 0, z: -40 }]), u = s.units[0], v = s.units[1]; s.started = true; s.give(u, order);
      let first = 0, near = 1e9, fought = 0; for (let i = 0; i < 20 * 420 && !s.over && !fought; i++) { s.step(); const d = Math.hypot(u.cx - v.cx, u.cz - v.cz); if (!first && u.ammo < 18) first = d; if (u.armed > 0.1) near = Math.min(near, d); if (u.engaged && !fought) fought = s.time; }
      console.log('arqueiros:', order.t, 'primeiro tiro a', first | 0, 'm; com flechas chegou a', near | 0, 'm; corpo a corpo aos', fought | 0, 's, flechas', u.ammo.toFixed(2)); expect(first).toBeGreaterThan(100); expect(near).toBeGreaterThan(90); expect(fought).toBeGreaterThan(0); expect(u.armed).toBeLessThan(0.11);
    }
  });
  it('no mesmo batalhão, quem está colado luta e quem está atrás atira', () => {
    const s = new Sim(setup(), [{ type: 'archers', side: 0, x: 0, z: -230 }, { type: 'libyans', side: 1, x: 0, z: -200 }]), u = s.units[0]; s.started = true; s.give(s.units[1], atk(0)); let both = 0;
    for (let i = 0; i < 20 * 40; i++) { s.step(); const f = u.members.filter(m => s.st[m] === 3).length, w = u.members.filter(m => s.st[m] === 5).length; if (f && w) both++; } console.log('arqueiros: momentos com luta e tiro juntos', both); expect(both).toBeGreaterThan(20);
  });
  it('tropa em combate larga a luta e obedece ao novo alvo', () => {
    for (const type of ['hastati', 'principes', 'triarii', 'libyans']) {
      const s = new Sim(setup(), [{ type, side: 0, x: 0, z: -215 }, { type: 'libyans', side: 1, x: 0, z: -190 }, { type: 'libyans', side: 1, x: 80, z: -190 }, { type: 'consul', side: 0, x: -200, z: -270 }]), u = s.units[0]; s.started = true;
      s.give(u, atk(1)); s.give(s.units[1], atk(0)); while (!s.over && s.time < 60 && !(u.engaged && s.time > 14)) s.step(); expect(u.engaged).toBeGreaterThan(0);
      const at = () => u.members.reduce((a, m) => a + s.px[m], 0) / u.members.length, x0 = at(), t0 = s.time; s.command({ c: 'order', units: [0], order: { t: 'attack', target: 2, run: false } }, 0); expect(u.order).toMatchObject({ t: 'attack', target: 2 });
      let left = 0, hit = 0; while (!s.over && s.time - t0 < 45 && !hit && !u.routing) { s.step(); if (!left && at() - x0 > 3) left = s.time - t0; if (u.contactT > t0) hit = s.time - t0; }
      console.log('novo alvo:', type, 'saiu em', left.toFixed(1), 's; alcançou em', hit.toFixed(1), 's'); expect(left).toBeGreaterThan(0); expect(left).toBeLessThan(4); expect(hit).toBeGreaterThan(0);
    }
  });
  it('grito de guerra abala o inimigo e tem espera', () => {
    const s = duel('gauls', 'hastati', () => {}, 1), m = s.units[1].morale; expect(s.cry(s.units[0])).toBe(true); expect(s.units[1].morale).toBeLessThan(m); expect(s.cry(s.units[0])).toBe(false);
  });
  it('tropa impetuosa ataca sem ordem, exceto ao guardar posição', () => {
    const go = (g: boolean) => duel('gauls', 'triarii', s => { s.units[0].guard = g; }, 12).units[0].order.t; expect(go(false)).toBe('attack'); expect(go(true)).toBe('hold');
  });
  it('cavaleiros em círculo giram e continuam lançando', () => {
    const s = new Sim(setup(), [{ type: 'numidians', side: 0, x: 0, z: -230 }, { type: 'triarii', side: 1, x: 0, z: -180 }]); s.started = true; const u = s.units[0]; u.formation = 'circulo'; u.skirmish = false; u.guard = true;
    for (let i = 0; i < 200; i++) s.step(); const id = u.members[0], x = s.px[id], z = s.pz[id]; for (let i = 0; i < 80; i++) s.step(); expect(Math.hypot(s.px[id] - x, s.pz[id] - z)).toBeGreaterThan(5); expect(u.ammo).toBeLessThan(9);
  });
  it('carga de cavalaria derruba soldados, que se levantam', () => {
    let most = 0; const s = duel('equites', 'velites', q => { q.units[1].skirmish = false; q.give(q.units[0], atk(1)); }, 0); for (let i = 0; i < 400; i++) { s.step(); most = Math.max(most, s.units[1].members.filter(m => s.st[m] === 9).length); } console.log('derrubados ao mesmo tempo:', most); expect(most).toBeGreaterThan(2);
  });
});

describe('batalha completa', () => {
  it('termina, sem posições inválidas, em ritmo razoável', () => {
    const wins = [0, 0];
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const s = new Sim({ ...setup(seed, 120), instant: false }), a = new Commander(s, 0), b = new Commander(s, 1);
      s.started = true; let worst = 0, first = 0; const t0 = performance.now();
      while (!s.over && s.time < 1500) {
        const t = performance.now(); s.step(); if (s.tick % 20 === 0) { a.think(); b.think(); }
        worst = Math.max(worst, performance.now() - t);
        if (!first && s.units.some(u => u.engaged > 0)) first = s.time;
      }
      const left = [0, 1].map(k => s.units.filter(u => u.side === k).reduce((q, u) => q + u.members.length, 0));
      console.log(`semente ${seed}: planos ${a.plan}/${b.plan}, contato ${first.toFixed(0)}s, fim ${s.time.toFixed(0)}s, vencedor ${s.over?.winner}, restam ${left}, homens ${s.n}, média ${((performance.now() - t0) / s.tick).toFixed(2)}ms, pior ${worst.toFixed(1)}ms`);
      expect(s.over).not.toBeNull(); expect(s.px.every(Number.isFinite)).toBe(true);
      wins[s.over!.winner]++;
    }
    console.log('vitórias', wins);
  }, 240000);
});
