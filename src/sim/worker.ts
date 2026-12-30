import { Commander } from './ai';
import { DT, Sim, type Command, type Setup } from './sim';

export type ToWorker =
  | { m: 'init'; setup: Setup; armies?: ConstructorParameters<typeof Sim>[1] }
  | { m: 'start' } | { m: 'pursue' } | { m: 'pause'; on: boolean } | { m: 'speed'; v: number }
  | { m: 'instant'; on: boolean } | { m: 'cmd'; cmd: Command };

let sim: Sim | null = null, ai: Commander | null = null;
let paused = false, speed = 1, acc = 0, last = 0, cost = 0;

function send() {
  if (!sim) return;
  const men = sim.snapshot();
  const units = sim.units.map(u => ({
    id: u.id, side: u.side, type: u.type, men: u.members.length, initial: u.initial, lead: u.lead, x: u.cx, z: u.cz, ax: u.x, az: u.z, h: u.h, files: u.files,
    morale: u.morale, fatigue: u.fatigue, cohesion: u.cohesion, ammo: u.ammo, formation: u.formation, skirmish: u.skirmish, guard: u.guard, shields: u.shields, fire: u.fire, flame: u.flame, cry: u.def.cry ? u.cryCd : -1, wavering: u.wavering,
    running: u.moving && u.running, rally: u.def.general ? u.rallyCd : -1, why: u.why, foe: u.engaged > 0 ? u.lastEnemy : -1,
    engaged: u.engaged > 0, routing: u.routing, gone: u.gone || !u.members.length, moving: u.moving, kills: u.kills, fled: u.fled,
    visible: u.side === sim!.setup.player || !u.hidden || sim!.units.some(w => w.side !== u.side && !w.gone && Math.hypot(w.cx - u.cx, w.cz - u.cz) < 60),
    order: u.order, wait: u.pending.length ? Math.max(0, u.pending[0].at - sim!.time) : 0,
  }));
  postMessage({ men, units, shots: sim.newShots, events: sim.events, time: sim.time, started: sim.started, over: sim.over, village: sim.village, hold: sim.hold, held: sim.held, pursue: sim.pursue, cost, plan: sim.over ? ai?.plan : undefined }, { transfer: [men.buffer] });
  sim.newShots = []; sim.events = [];
}
export type Snapshot = {
  men: Float32Array; time: number; started: boolean; over: null | { winner: number }; cost: number; plan?: string; village: boolean; hold: number; held: boolean; pursue: boolean;
  shots: { x: number; z: number; tx: number; tz: number; dur: number; stone: boolean; flame?: boolean; bow?: boolean }[];
  events: { t: string; side: number; unit: number }[];
  units: {
    id: number; side: 0 | 1; type: string; men: number; initial: number; lead: number; x: number; z: number; ax: number; az: number; h: number; files: number;
    morale: number; fatigue: number; cohesion: number; ammo: number; formation: string; skirmish: boolean; guard: boolean; shields: boolean; fire: boolean; flame: boolean; cry: number; wavering: boolean; engaged: boolean; routing: boolean;
    gone: boolean; moving: boolean; running: boolean; rally: number; why: string; foe: number; kills: number; fled: number; visible: boolean; order: any; wait: number;
  }[];
};

onmessage = (e: MessageEvent<ToWorker>) => {
  const d = e.data;
  if (d.m === 'init') { sim = new Sim(d.setup, d.armies); ai = new Commander(sim, d.setup.player ? 0 : 1, undefined, d.setup.level); paused = false; speed = 1; acc = 0; send(); }
  else if (!sim) return;
  else if (d.m === 'start') { sim.started = true; last = performance.now(); }
  else if (d.m === 'pursue') { if (sim.over) { sim.over = null; sim.pursue = true; last = performance.now(); } }
  else if (d.m === 'pause') paused = d.on;
  else if (d.m === 'speed') speed = d.v;
  else if (d.m === 'instant') sim.setup.instant = d.on;
  else if (d.m === 'cmd') { sim.command(d.cmd, sim.setup.player); if (!sim.started || paused) { sim.stats(); send(); } }
};

setInterval(() => {
  const now = performance.now(), dt = Math.min(0.25, (now - last) / 1000); last = now;
  if (!sim || !sim.started || paused || sim.over) return;
  acc += dt * speed; let k = 0;
  while (acc >= DT && k < 8) {
    const t = performance.now(); sim.step(); if (sim.tick % 20 === 0) ai!.think();
    cost += (performance.now() - t - cost) * 0.05; acc -= DT; k++;
  }
  if (k === 8) acc = 0;
  if (k) send();
}, 12);
