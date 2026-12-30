import { expect, it } from 'vitest';
import { Sim, type Level } from '../src/sim/sim';

const army = (level?: Level, scene?: 'aldeia') => new Sim({ scale: 120, seed: 1, instant: true, player: 0, level, scene });
const men = (s: Sim, side: number) => s.units.filter(u => u.side === side).reduce((a, u) => a + u.initial, 0);
it('no Normal o inimigo não passa do seu número, e só o exército dele muda', () => {
  const [easy, normal, hard] = [0, 1, 2].map(l => army(l as Level));
  expect(men(normal, 1)).toBeLessThanOrEqual(men(normal, 0)); expect(men(easy, 1)).toBeLessThan(men(normal, 1)); expect(men(normal, 1)).toBeLessThan(men(hard, 1));
  expect(men(easy, 0)).toBe(men(hard, 0)); expect(easy.units[2].def.morale).toBe(hard.units[2].def.morale);
  const foe = (s: Sim) => s.units.find(u => u.type === 'libyans')!.def.morale; expect(foe(easy)).toBeLessThan(foe(normal)); expect(foe(normal)).toBeLessThan(foe(hard));
});
it('sem nível escolhido, como na aldeia, a força é a original', () => { expect(men(army(undefined, 'aldeia'), 1)).toBe(men(army(2, 'aldeia'), 1)); });
