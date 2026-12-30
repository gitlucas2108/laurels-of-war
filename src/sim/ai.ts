import type { Level, Order, Sim, Unit } from './sim';
import { walls } from './sim';
import { height, PLAZA } from './terrain';

export type Plan = 'cerco' | 'frontal' | 'altura' | 'praca';

// General adversário: usa as mesmas ordens, atrasos e limites de visão do jogador.
export class Commander {
  plan: Plan;
  phase: 'approach' | 'fight' = 'approach';
  private home = new Map<number, { dx: number; dz: number }>();
  private f: number;
  private ax = 0; private az = 0;
  private hill: { x: number; z: number } | null = null;
  private next = 0; private ready = new Map<number, number>(); // demora para decidir, conforme a dificuldade

  constructor(private sim: Sim, private side: 0 | 1, plan?: Plan, private level: Level = 2) {
    this.f = side ? -1 : 1;
    const r = sim.rnd(); this.plan = plan ?? (sim.village && side ? 'praca' : r < 0.45 ? 'cerco' : r < 0.75 ? 'frontal' : 'altura');
    const mine = this.mine(); this.az = mine.reduce((a, u) => a + u.z, 0) / mine.length;
    for (const u of mine) this.home.set(u.id, { dx: u.x, dz: u.z - this.az });
    if (this.plan === 'altura') {
      let best = -1; // colina mais alta perto da própria linha
      for (let x = -220; x <= 220; x += 20) for (let z = 40; z <= 150; z += 10) { const h = height(x, -this.f * z); if (h > best) { best = h; this.hill = { x, z: -this.f * z }; } }
    }
  }
  private mine() { return this.sim.units.filter(u => u.side === this.side && !u.gone && !u.routing && u.members.length > 0); }
  private foes(u: Unit) { return this.sim.units.filter(v => v.side !== this.side && !v.gone && v.members.length > 0 && this.sim.sees(u, v)); }
  private same(a: Order, b: Order) {
    if (a.t !== b.t) return false;
    if (a.t === 'attack' && b.t === 'attack') return a.target === b.target;
    if (a.t === 'move' && b.t === 'move') return Math.hypot(a.x - b.x, a.z - b.z) < 10;
    return a.t === 'hold';
  }
  private order(u: Unit, o: Order) { if (!u.pending.length && !this.same(u.order, o)) this.sim.give(u, o); }
  private dist(a: Unit, b: Unit) { return Math.hypot(a.cx - b.cx, a.cz - b.cz); }

  think() {
    const s = this.sim, mine = this.mine(); if (!mine.length || s.over || s.time < this.next) return;
    if (this.level < 2) this.next = s.time + (this.level ? 2.5 : 4);
    const enemies = s.units.filter(v => v.side !== this.side && !v.gone && !v.routing && v.members.length > 0); if (!enemies.length) return;
    const line = mine.filter(u => u.def.kind === 'heavy' || u.def.kind === 'spear');
    let gap = 1e9; for (const u of line) for (const v of enemies) gap = Math.min(gap, this.dist(u, v));
    if (gap < 95 || line.some(u => u.engaged > 0) || !line.length) this.phase = 'fight';
    const h = this.side ? Math.PI : 0;
    for (const u of mine) this.stance(u, enemies);
    if (this.plan === 'praca') { this.defend(mine, enemies); return; }

    if (this.phase === 'approach') {
      const ex = enemies.reduce((a, v) => a + v.cx, 0) / enemies.length;
      if (this.hill) { this.ax += Math.max(-9, Math.min(9, this.hill.x - this.ax)); const d = this.hill.z - this.f * -40 - this.az; this.az += Math.max(-7, Math.min(7, d)); }
      else { this.ax += Math.max(-3, Math.min(3, ex - this.ax)); this.az += this.f * 5; }
      for (const u of mine) {
        if (u.def.kind === 'light') { this.harass(u); continue; }
        const p = this.home.get(u.id)!; let z = this.az + p.dz;
        // No cerco duplo, o centro se atrasa e as alas avançam.
        if (this.plan === 'cerco') z += this.f * (s.mounted(u.def) && !u.def.general ? 25 : u.type === 'gauls' ? -4 : 0);
        this.order(u, { t: 'move', x: this.ax + p.dx, z, h, run: false });
      }
      return;
    }

    const taken = new Map<number, number>();
    for (const u of mine) if (u.order.t === 'attack') taken.set(u.order.target, (taken.get(u.order.target) ?? 0) + 1);
    const front = line.filter(u => u.type !== 'libyans' && u.type !== 'triarii' && u.type !== 'hoplites' && u.type !== 'principes');
    const reserve = line.filter(u => !front.includes(u));
    for (const u of mine) {
      if (u.def.general) { this.general(u, mine, enemies); continue; }
      if (u.def.kind === 'light') { if (u.ammo <= 0 && line.length <= 1) this.attackBest(u, taken, false); else this.harass(u); continue; }
      if (u.def.kind === 'horse_archer') { if (u.ammo > 0) this.harass(u); else this.cavalry(u, taken); continue; }
      if (u.def.kind === 'cavalry') { this.cavalry(u, taken); continue; }
      if (u.engaged > 0) {
        if (this.level === 2 && u.morale < 30 && !u.pending.length && u.order.t !== 'back' && u.def.discipline > 0.6) s.relieve(u);
        continue;
      }
      if (!this.foes(u).length) { this.search(u, enemies); continue; }
      const held = reserve.includes(u);
      if (held) {
        // A reserva entra para tapar brechas, atacar flancos expostos ou quando a frente cansa.
        const need = front.length === 0 || front.some(f => f.morale < 34 || f.fatigue > 45) || front.length < reserve.length * 0.75;
        const close = this.foes(u).some(v => !v.routing && this.dist(u, v) < 45);
        if (!need && !close) continue;
      }
      this.attackBest(u, taken, held && this.plan === 'cerco');
    }
  }

  // Defesa da aldeia: espera na praça, revida quem chega perto ou a castiga de longe, e volta.
  private defend(mine: Unit[], enemies: Unit[]) {
    const s = this.sim, far = (u: Unit) => Math.hypot(u.cx - PLAZA.x, u.cz - PLAZA.z), taken = new Map<number, number>();
    const near = enemies.filter(v => far(v) < 78), hurt = mine.some(u => u.shelled > 0.04 || u.engaged > 0);
    for (const u of mine) if (u.order.t === 'attack') taken.set(u.order.target, (taken.get(u.order.target) ?? 0) + 1);
    for (const u of mine) {
      if (u.engaged) continue;
      if (u.def.general) { if (mine.some(v => v !== u && v.morale < 34 && this.dist(u, v) < 85)) s.rally(u); if (near.some(v => this.dist(u, v) < 24) || mine.length === 1) this.attackBest(u, taken, false); else if (far(u) > 32) this.home1(u); continue; }
      const t = near.filter(v => far(v) < (hurt ? 78 : 44)).sort((a, b) => this.dist(u, a) + (taken.get(a.id) ?? 0) * 25 - this.dist(u, b) - (taken.get(b.id) ?? 0) * 25)[0];
      if (t) { taken.set(t.id, (taken.get(t.id) ?? 0) + 1); this.order(u, { t: 'attack', target: t.id, run: this.dist(u, t) < 40 }); } else if (u.order.t === 'attack' || far(u) > 34) this.home1(u);
    }
  }
  private home1(u: Unit) { const p = this.home.get(u.id)!; this.order(u, { t: 'move', x: p.dx, z: this.az + p.dz, h: Math.PI, run: false }); }

  // Escolhe a formação e as habilidades conforme a ameaça mais próxima.
  private stance(u: Unit, enemies: Unit[]) {
    const can = (f: string) => u.def.formations.includes(f), set = (f: Unit['formation']) => { if (u.formation !== f) u.formation = f; };
    let foot = 1e9, horse = 1e9; for (const v of enemies) { if (!this.sim.sees(u, v)) continue; const d = this.dist(u, v); if (this.sim.mounted(v.def)) horse = Math.min(horse, d); else if (v.def.kind !== 'light') foot = Math.min(foot, d); }
    if (can('tartaruga') && !u.engaged) { if (u.shelled > 0.12 && foot > 60 && horse > 70) set('tartaruga'); else if (u.formation === 'tartaruga' && (u.shelled < 0.02 || foot < 45 || horse < 55)) set('linha'); }
    if (u.formation === 'tartaruga' && u.engaged) set('linha');
    if (can('lancas') && !u.engaged) { if (horse < 60 && foot > 40) set('lancas'); else if (u.formation === 'lancas' && horse > 95) set('linha'); }
    // Quem espera o choque ergue os escudos; quem ataca, foge do fogo ou é cercado, não. Na aldeia e no Fácil, ninguém usa.
    if (walls(u.def) && !this.sim.village && this.level > 0) { const want = u.order.t === 'hold' && u.flankHits < 3 && (foot < 30 || horse < 45) && u.formation !== 'tartaruga'; if (want !== u.shields) this.sim.raise(u, want); }
    if (can('circulo') && u.ammo > 0 && !u.engaged) set(foot < 60 && horse > 90 && !u.moving ? 'circulo' : 'aberta');
    // Fogo contra cavalaria, tropa indisciplinada ou já abalada; flecha comum contra o resto.
    if (u.def.flame && u.order.t === 'attack') { const v = this.sim.units[u.order.target]; if (v) u.flame = this.sim.mounted(v.def) || v.def.discipline < 0.6 || v.morale < 42; }
    if (u.def.cry && foot < 48 && u.cryCd <= 0) this.sim.cry(u);
  }

  // Sem inimigo à vista, avança para a última região provável.
  private search(u: Unit, enemies: Unit[]) {
    const e = [...enemies].sort((a, b) => this.dist(u, a) - this.dist(u, b))[0];
    this.order(u, { t: 'move', x: e.cx, z: e.cz, h: u.h, run: false });
  }

  private attackBest(u: Unit, taken: Map<number, number>, flank: boolean) {
    let best: Unit | null = null, bs = 1e9;
    for (const v of this.foes(u)) {
      if (v.routing || (this.sim.mounted(v.def) && !v.engaged)) continue;
      let sc = this.dist(u, v) + (taken.get(v.id) ?? 0) * 35 + (v.def.kind === 'light' ? 45 : 0);
      if (flank && v.engaged) sc -= 30;
      if (u.order.t === 'attack' && u.order.target === v.id) sc -= 30;
      if (sc < bs) { bs = sc; best = v; }
    }
    if (!best) return;
    taken.set(best.id, (taken.get(best.id) ?? 0) + 1);
    this.order(u, { t: 'attack', target: best.id, run: false });
  }

  private harass(u: Unit) {
    if (u.order.t === 'feign' || u.engaged) return;
    const foes = this.foes(u).filter(v => !v.routing); if (!foes.length) return;
    if (u.ammo <= 0) { const g = this.sim.general(this.side); if (g && u.def.kind === 'light') this.order(u, { t: 'move', x: g.cx + (u.id % 2 ? 40 : -40), z: g.cz, h: this.side ? Math.PI : 0, run: false }); return; }
    foes.sort((a, b) => this.dist(u, a) - this.dist(u, b));
    this.order(u, { t: 'attack', target: foes[0].id, run: false });
  }

  private cavalry(u: Unit, taken: Map<number, number>) {
    if (u.engaged > 0) {
      if (this.level < 2) return; // não sabe sair da luta para repetir a carga
      // Presa em combate parado contra infantaria: sai e prepara nova carga.
      const e = this.sim.units[u.lastEnemy];
      if (e && !this.sim.mounted(e.def) && !e.routing && u.chargeT <= 0 && u.fatigue < 75 && !u.pending.length)
        this.sim.give(u, { t: 'feign', x: u.x - Math.sin(u.h) * 60, z: u.z - Math.cos(u.h) * 60, h: u.h });
      return;
    }
    if (u.order.t === 'feign') return;
    const foes = this.foes(u);
    const cav = foes.filter(v => this.sim.mounted(v.def) && !v.routing && !v.def.general).sort((a, b) => this.dist(u, a) - this.dist(u, b))[0];
    if (cav && this.dist(u, cav) < 190) { this.order(u, { t: 'attack', target: cav.id, run: this.dist(u, cav) < 80 }); return; }
    // Alvo: infantaria já presa de frente. Contorna antes de atacar pelas costas.
    let best: Unit | null = null, bs = 1e9;
    for (const v of foes) {
      if (v.routing) continue;
      const sc = this.dist(u, v) - (v.engaged ? 120 : 0) - (v.def.kind === 'light' ? 60 : 0) + (v.formation === 'lancas' ? 60 : 0) + (taken.get(v.id) ?? 0) * 25;
      if (sc < bs) { bs = sc; best = v; }
    }
    if (!best) { const r = foes.find(v => v.routing); if (r) this.order(u, { t: 'attack', target: r.id, run: true }); return; }
    if (!best.engaged && best.def.kind !== 'light') return;
    // Fora do nível difícil, leva um tempo para perceber a brecha; no fácil, nem contorna.
    if (this.level < 2) {
      const at = this.ready.get(u.id) ?? this.ready.set(u.id, this.sim.time + (this.level ? 25 : 45)).get(u.id)!; if (this.sim.time < at) return;
      if (!this.level) { this.order(u, { t: 'attack', target: best.id, run: true }); return; }
    }
    const bx = best.cx - Math.sin(best.h) * 55, bz = best.cz - Math.cos(best.h) * 55;
    const behind = (u.cx - best.cx) * Math.sin(best.h) + (u.cz - best.cz) * Math.cos(best.h) < -8;
    if (behind || best.def.kind === 'light') this.order(u, { t: 'attack', target: best.id, run: true });
    else {
      const side = u.cx > best.cx ? 1 : -1, wide = Math.abs(u.cx - best.cx) < 60 && Math.abs(u.cz - bz) > 40;
      this.order(u, { t: 'move', x: wide ? best.cx + side * 95 : bx + side * 25, z: wide ? best.cz : bz, h: best.h, run: true });
    }
  }

  private general(u: Unit, mine: Unit[], enemies: Unit[]) {
    const others = mine.filter(v => v !== u); if (others.some(v => v.morale < 30 && this.dist(u, v) < 85)) this.sim.rally(u); if (u.engaged) return;
    if (others.length <= 2) { enemies.sort((a, b) => this.dist(u, a) - this.dist(u, b)); this.order(u, { t: 'attack', target: enemies[0].id, run: true }); return; }
    const inf = others.filter(v => !this.sim.mounted(v.def)); const ref = inf.length ? inf : others;
    const weak = [...ref].sort((a, b) => a.morale - b.morale)[0];
    this.order(u, { t: 'move', x: weak.cx, z: weak.cz - this.f * 38, h: this.side ? Math.PI : 0, run: false });
  }
}
