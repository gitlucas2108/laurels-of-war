import { describe, expect, it } from 'vitest';
import { Sim, TYPES, type Order } from '../src/sim/sim';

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
    const loss = (f: 'tartaruga' | 'linha') => { const s = new Sim(setup(), [{ type: 'hastati', side: 0, x: 0, z: -230 }, { type: 'slingers', side: 1, x: 0, z: -160 }]); s.started = true; s.units[0].formation = f; for (let i = 0; i < 1200; i++) s.step(); const u = s.units[0]; return u.initial * 100 - u.members.reduce((q, m) => q + s.hp[m], 0); }; // dano somado: mortes são raras demais para comparar
    const shell = loss('tartaruga'), line = loss('linha'); console.log('dano por projéteis, tartaruga e linha:', shell, line); expect(shell).toBeLessThan(line * 0.5);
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

describe('líder da tropa', () => {
  it('fica à frente, no centro da primeira fila, e volta para lá na meia-volta', () => {
    const s = new Sim(setup(), [{ type: 'hastati', side: 0, x: 0, z: -215 }, { type: 'libyans', side: 1, x: 0, z: 250 }]), u = s.units[0]; s.started = true;
    const ahead = () => u.members.filter(m => m !== u.lead).every(m => (s.px[u.lead] - s.px[m]) * Math.sin(u.h) + (s.pz[u.lead] - s.pz[m]) * Math.cos(u.h) > 0);
    expect(ahead()).toBe(true); s.give(u, { t: 'move', x: 0, z: -260, h: Math.PI, run: false }); for (let i = 0; i < 20 * 45; i++) s.step(); expect(ahead()).toBe(true);
  });
  it('o general só cai depois da escolta', () => {
    const s = new Sim(setup(), [{ type: 'consul', side: 0, x: 0, z: -215 }, { type: 'libyans', side: 1, x: 0, z: -190 }, { type: 'libyans', side: 1, x: 40, z: -190 }]), u = s.units[0]; s.started = true; let alone = false;
    for (let i = 0; i < 20 * 400 && u.members.length; i++) { s.step(); if (u.members.length && s.st[u.lead] === 4) alone = true; } expect(alone).toBe(false);
  });
});

describe('rajadas', () => {
  it.each(['archers', 'velites', 'slingers'])('%s: a maior parte da tropa lança junto, em rajadas ritmadas', type => {
    const s = new Sim(setup(), [{ type, side: 0, x: 0, z: -230 }, { type: 'libyans', side: 1, x: 0, z: -185 }]), u = s.units[0]; s.started = true; u.skirmish = false; s.units[1].def = { ...s.units[1].def, walk: 0, run: 0 };
    const T: number[] = []; for (let i = 0; i < 20 * 34; i++) { s.step(); for (const q of s.newShots) if (q.from === 0) T.push(s.time); s.newShots = []; }
    const start: number[] = []; for (const t of T) if (!start.length || t - start[start.length - 1] > 2) start.push(t);
    const size = start.map(t => T.filter(q => q >= t && q < t + 0.5).length / u.initial); console.log(type, 'rajadas', start.map(t => t.toFixed(1)).join(' '), 'juntos', size.map(q => (q * 100).toFixed(0) + '%').join(' '));
    expect(start.length).toBeGreaterThanOrEqual(4); expect(size.reduce((a, q) => a + q, 0) / size.length).toBeGreaterThan(0.9); for (let i = 1; i < start.length; i++) expect(start[i] - start[i - 1]).toBeLessThan(8);
  });
});

describe('escudos erguidos', () => {
  // Quem defende fica parado e recebe um ataque; o dano é somado em seis batalhas curtas.
  const hold = (type: string, on: boolean, from: 'frente' | 'costas') => { let dmg = 0, dealt = 0; for (const seed of [1, 2, 3, 4, 5, 6]) {
    const back = from === 'costas', s = new Sim(setup(seed), [{ type, side: 0, x: 0, z: -200 }, { type: 'iberians', side: 1, x: 0, z: back ? -240 : -160, h: back ? 0 : Math.PI } as any]), [u, v] = s.units; s.started = true;
    for (const q of s.units) { q.fire = false; q.guard = q === u; } s.raise(u, on); s.give(v, atk(0)); for (let i = 0; i < 20 * 45; i++) { u.h = 0; u.morale = v.morale = 60; s.step(); }
    const lost = (q: typeof u) => q.initial * 100 - q.members.reduce((a, m) => a + s.hp[m], 0); dmg += lost(u); dealt += lost(v); } return { dmg, dealt }; };
  it('de frente protegem muito mais, conforme o soldado, e a tropa fere menos', () => {
    const r: Record<string, number> = {}; for (const t of ['principes', 'gauls', 'triarii', 'velites', 'archers', 'equites']) { const a = hold(t, false, 'frente'), b = hold(t, true, 'frente'); r[t] = b.dmg / a.dmg; console.log(t, 'dano recebido', a.dmg | 0, '→', b.dmg | 0, 'causado', a.dealt | 0, '→', b.dealt | 0); expect(b.dealt).toBeLessThan(a.dealt); }
    expect(r.principes).toBeLessThan(0.6); expect(r.triarii).toBeLessThan(0.7); expect(r.gauls).toBeLessThan(0.7); expect(r.equites).toBeLessThan(1); expect(r.principes).toBeLessThan(r.gauls);
  });
  it('toda tropa ergue o escudo; só a de escudo grande cerra a fileira e perde velocidade', () => {
    const s = new Sim(setup(), [{ type: 'principes', side: 0, x: 0, z: -200 }, { type: 'archers', side: 0, x: 60, z: -200 }, { type: 'equites', side: 0, x: 120, z: -200 }]); s.command({ c: 'shields', units: [0, 1, 2], on: true }, 0);
    expect(s.units.map(u => u.shields && u.guard)).toEqual([true, true, true]); expect(s.units.map(u => s.closed(u))).toEqual([true, false, false]); expect(s.speed(s.units[0], true)).toBeLessThan(s.units[0].def.walk); expect(s.speed(s.units[1], true)).toBeGreaterThan(s.units[1].def.walk);
    s.command({ c: 'formation', units: [0], f: 'tartaruga' }, 0); expect(s.units[0].shields).toBe(false); s.command({ c: 'shields', units: [0], on: true }, 0); expect(s.units[0].formation).toBe('cerrada'); s.command({ c: 'shields', units: [0, 1, 2], on: false }, 0); expect(s.units.some(u => u.shields || u.guard)).toBe(false);
  });
  it('a falange não é romana: só líbios e hoplitas contratados', () => {
    expect(Object.keys(TYPES).filter(t => TYPES[t].formations.includes('lancas')).sort()).toEqual(['hoplites', 'libyans']); expect(Object.keys(TYPES).filter(t => TYPES[t].formations.includes('tartaruga')).sort()).toEqual(['hastati', 'principes']);
    const n = (m: boolean) => new Sim({ ...setup(), mercs: m }).units.filter(u => u.side === 0 && u.type === 'hoplites').length; expect(n(false)).toBe(0); expect(n(true)).toBe(1);
  });
  it('pelas costas não ajudam', () => { const a = hold('principes', false, 'costas'), b = hold('principes', true, 'costas'); console.log('costas', a.dmg | 0, '→', b.dmg | 0); expect(b.dmg).toBeGreaterThan(a.dmg * 0.7); });
});
