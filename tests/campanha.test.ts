import { describe, expect, it } from 'vitest';
import * as C from '../src/campaign/world';
import { CITIES, CITY_AT, COST, spread } from '../src/campaign/land';
import { deploy, outcome, stage } from '../src/campaign/field';

const world = () => C.create(1, 4242), roman = (w: C.World) => w.armies.find(a => a.leader === 'Fábio Máximo')!;
const pass = (w: C.World) => { C.endTurn(w); let k = 0; while (w.busy && !w.end && k++ < 400) { C.advance(w); if (w.clash) C.settle(w, C.auto(w, w.clash)); } };

describe('campanha', () => {
  it('toda cidade tem acesso por terra ou pela balsa, e só a balsa liga a Sicília', () => {
    const all = spread([CITY_AT[0]]), dry = spread([CITY_AT[0]], Infinity, undefined, () => false); for (const c of CITY_AT) expect(all.cost[c]).toBeLessThan(Infinity);
    expect(dry.cost[CITY_AT[CITIES.findIndex(c => c.name === 'Messana')]]).toBe(Infinity);
  });
  it('a marcha respeita o alcance e continua no turno seguinte', () => {
    const w = world(), a = roman(w), to = CITY_AT[0], d = C.reach(w, a, Infinity).cost[to]; expect(d).toBeGreaterThan(C.MARCH); const m = C.order(w, a, to)!;
    expect(m.path.length).toBeGreaterThan(5); expect(a.mp).toBeGreaterThanOrEqual(-1e-6); expect(a.cell).not.toBe(to); expect(COST[a.cell]).toBeGreaterThan(0); a.mp = C.MARCH; w.armies = w.armies.filter(q => q.owner === 'roma'); C.resume(w); expect(a.cell === to || a.goal === to).toBe(true);
  });
  it('atacar abre a batalha; vencer toma a cidade e recolhe o saque', () => {
    const w = world(), a = roman(w), i = CITIES.findIndex(c => c.name === 'Compsa'); a.mp = 999; C.order(w, a, CITY_AT[i]); expect(w.clash?.city).toBe(i); const n = C.defenders(w, w.clash!).length, gold = w.money.roma;
    C.settle(w, { win: true, att: a.troops.map(u => u.men - 1), def: Array(n).fill(0) }); expect(w.towns[i].owner).toBe('roma'); expect(a.cell).toBe(CITY_AT[i]); expect(w.money.roma).toBeGreaterThan(gold);
  });
  it('o resultado da batalha volta para as tropas certas', () => {
    const w = world(), a = roman(w), b = w.armies.find(q => q.leader === 'Aníbal')!; a.troops[3].men = 51; w.clash = { army: a.id, cell: b.cell, foe: 'cartago', city: -1, other: b.id };
    const s = stage(w, w.clash); expect(s.armies.length).toBe(a.troops.length + b.troops.length); const out = outcome(w, w.clash, s.armies.map(u => ({ side: u.side, type: u.type, men: u.men === 51 ? 7 : u.men, fled: 0 })), 0);
    expect(out.win).toBe(true); expect(out.att[3]).toBe(7); expect(out.att[4]).toBe(a.troops[4].men); expect(out.def.every(v => v > 0)).toBe(true);
  });
  it('nenhuma tropa entra em campo sobre outra', () => { const w = world(); for (const a of w.armies) { const p = deploy(a.troops, 0); p.forEach((u, i) => p.slice(i + 1).forEach(v => expect(Math.hypot(u.x - v.x, u.z - v.z)).toBeGreaterThan(15))); } });
  it('Roma só contrata hoplitas em cidade grega', () => { const w = world(); CITIES.forEach((c, i) => { if (w.towns[i].owner === 'roma') expect(C.offers(w, i).includes('hoplites')).toBe(!!c.greek && !c.village); }); });
  it('recrutar cobra na hora e a tropa chega no turno seguinte', () => { const w = world(); w.armies = w.armies.filter(a => a.owner === 'roma'); const n = w.towns[0].garrison.length, gold = w.money.roma; expect(C.recruit(w, 0, 'triarii')).toBe(true); expect(w.money.roma).toBe(gold - C.PRICE.triarii); pass(w); expect(w.towns[0].garrison.length).toBe(n + 1); });
  it('campanhas inteiras terminam sem travar e com o estado íntegro', () => {
    for (const seed of [11, 23, 37]) {
      const w = C.create(1, seed); let k = 0;
      while (!w.end && k++ < 60) { C.spend(w, 'roma'); for (const a of w.armies.filter(q => q.owner === 'roma')) if (C.byId(w, a.id)) { C.think(w, a); if (w.clash) C.settle(w, C.auto(w, w.clash)); } pass(w); const at = w.armies.map(a => a.cell); expect(new Set(at).size).toBe(at.length); for (const a of w.armies) { expect(COST[a.cell]).toBeGreaterThan(0); expect(a.troops.length).toBeLessThanOrEqual(C.CAP); expect(a.troops.every(u => u.men > 0 && u.men <= C.full(u.t))).toBe(true); } }
      expect(w.end).not.toBe('');
    }
  });
  it('salvar e reabrir não muda nada', () => { const w = world(), copy = JSON.parse(JSON.stringify(w)); pass(w); pass(copy); expect(copy).toEqual(w); });
});
