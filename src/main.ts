import { View } from './render/scene';
import { loaded, step } from './boot';
import { HOLD, Sim, TYPES, walls, type Level, type Command, type Formation, type Order } from './sim/sim';
import { FORESTS, HALF_X, HALF_Z, MUD, PLAZA, YARDS, height } from './sim/terrain';
import type { Campaign } from './campaign/screen';
import type { Battle } from './campaign/field';
import type { Snapshot, ToWorker } from './sim/worker';

type U = Snapshot['units'][number];
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>('view'), over = $<HTMLCanvasElement>('over'), octx = over.getContext('2d')!;
const view = new View(canvas); await view.load(Sim.defaultArmies(70).filter(u => u.side === 0).map(u => u.type), step);
const worker = new Worker(new URL('./sim/worker.ts', import.meta.url), { type: 'module' });
const post = (m: ToWorker) => worker.postMessage(m);
const cmd = (c: Command) => post({ m: 'cmd', cmd: c });

const params = new URLSearchParams(location.search);
let snap: Snapshot | null = null, scale = Number(params.get('homens')) || 120, instant = true, speed = 1, paused = false, playing = false, full = true, confine = true, edgeTurn = true, scenario: 'campo' | 'aldeia' = params.get('cena') === 'aldeia' ? 'aldeia' : 'campo';
let mercs = params.has('mercenarios');
let rigor = (['0', '1', '2'].includes(params.get('nivel') ?? '') ? Number(params.get('nivel')) : 1) as Level; // valor fora da lista vira Normal
// Última linha em que o jogador pode posicionar as tropas antes da batalha.
const LIMIT = -50;
const village = () => !!snap?.village, foeName = () => war?.battle.foe ?? (village() ? 'Lígures' : 'Cartago');
// Batalha vinda da campanha: exércitos próprios e para onde devolver o resultado.
let war: { battle: Battle; level: Level; done: (units: Snapshot['units'], winner: number) => void } | null = null, campaign: Campaign | null = null;
const inYard = (g: { x: number; z: number }) => village() && YARDS.some(y => Math.hypot(g.x - y.x, g.z - y.z) < y.r);
const sel = view.selected, groups = new Map<string, number[]>();
let pings: { x: number; z: number; t: number; hostile: boolean }[] = [], ghosts: { x: number; z: number; h: number; w: number; u: U; files: number }[] = [];

const ICON: Record<string, string> = {
  light: '<path d="M5 25 25 5M25 5l-7 1M25 5l-1 7M9 13l-3-3M20 24l-3-3"/>',
  heavy: '<path d="M8 6h14v9c0 6-3 9-7 11-4-2-7-5-7-11zM15 6v20M8 14h14"/>',
  spear: '<circle cx="13" cy="17" r="8"/><path d="M24 28V4M24 3l-3 6h6z"/>',
  cavalry: '<path d="M7 27c0-8 2-10 1-14l6-7 1 3c5 1 8 5 9 10l-4 2-5-3c0 4 3 5 3 9z"/>',
  horse_archer: '<path d="M7 27c0-8 2-10 1-14l6-7 1 3c5 1 8 5 9 10l-4 2-5-3c0 4 3 5 3 9zM19 10l8-7"/>',
  general: '<path d="M6 22 4 9l7 5 4-9 4 9 7-5-2 13zM6 26h18"/>',
};
const icon = (type: string) => `<svg viewBox="0 0 30 30">${ICON[TYPES[type].general ? 'general' : TYPES[type].kind]}</svg>`;
const glyphs = new Map<string, Path2D>();
function glyph(type: string) { const k = TYPES[type].general ? 'general' : TYPES[type].kind; let p = glyphs.get(k); if (!p) { p = new Path2D(); for (const q of ICON[k].matchAll(/ d="([^"]+)"/g)) p.addPath(new Path2D(q[1])); if (k === 'spear') { p.moveTo(21, 17); p.arc(13, 17, 8, 0, 7); } glyphs.set(k, p); } return p; }
const tone = (v: number) => (v > 0.6 ? '#84b862' : v > 0.35 ? '#e0b04c' : '#d8593f');
const KIND: Record<string, string> = { light: 'infantaria leve', heavy: 'infantaria', spear: 'lanceiros', cavalry: 'cavalaria', horse_archer: 'cavalaria leve' };
const FORM: Record<string, string> = { linha: 'Linha', cerrada: 'Cerrada', aberta: 'Aberta', lancas: 'Falange', cunha: 'Cunha', tartaruga: 'Tartaruga', circulo: 'Círculo' };
const mine = () => (snap ? snap.units.filter(u => u.side === 0 && !u.gone) : []);
const chosen = () => mine().filter(u => sel.has(u.id) && !u.routing);

// ---------- Mensagens da simulação ----------
worker.onmessage = (e: MessageEvent<Snapshot>) => {
  snap = e.data; view.push(snap);
  for (const ev of snap.events) {
    const u = snap.units[ev.unit], n = u ? TYPES[u.type].name : '';
    if (ev.t === 'rout') say(ev.side ? `${n}: o inimigo foge!` : `${n} em fuga!`);
    if (ev.t === 'waver' && !ev.side) say(`${n} vacila! Reveze, recue ou aproxime o general.`);
    if (ev.t === 'rash') say(ev.side ? `${n}: o inimigo avança sem ordem!` : `${n} atacou sem esperar a ordem.`);
    if (ev.t === 'cry') say(ev.side ? `${n}: grito de guerra inimigo!` : `${n} soltou o grito de guerra.`);
    if (ev.t === 'empty' && !ev.side) say(`${n}: acabaram os projéteis. Partindo para o corpo a corpo.`);
    if (ev.t === 'rally') say(ev.side ? `${n}: o inimigo se reagrupou.` : `${n} voltou à formação.`);
    if (ev.t === 'general') say(ev.side ? 'O general inimigo caiu!' : 'Seu general caiu!');
    if (ev.t === 'horn') say(ev.side ? 'O general inimigo reúne as tropas.' : 'O general reuniu as tropas: ânimo renovado para quem está perto.');
    if (ev.t === 'plaza') say('Você domina a praça! Os defensores perderam a confiança.');
    if (ev.t === 'retake') say('Os defensores voltaram à praça.');
    if (ev.t === 'end') { if (ev.side === 0 && !snap.pursue) say('O exército inimigo está em fuga!'); setTimeout(result, 1500); }
  }
};
worker.onerror = e => say('Erro na simulação: ' + e.message);
function say(t: string) { const p = document.createElement('p'); p.textContent = t; $('log').append(p); while ($('log').children.length > 4) $('log').firstChild!.remove(); setTimeout(() => p.remove(), 5000); }

// ---------- Ordens ----------
function setSpeed(v: number) {
  if (v === 0) paused = !paused; else { paused = false; speed = v; post({ m: 'speed', v }); }
  post({ m: 'pause', on: paused }); view.paused = paused; view.speed = speed;
  document.querySelectorAll<HTMLButtonElement>('#time button').forEach(b => b.classList.toggle('on', b.dataset.speed === '0' ? paused : !paused && Number(b.dataset.speed) === speed));
}
document.querySelectorAll<HTMLButtonElement>('#time button').forEach(b => (b.onclick = () => { setSpeed(Number(b.dataset.speed)); b.blur(); }));
const ids = () => chosen().map(u => u.id);
const ACTIONS: { id: string; label: string; key: string; tip: string; show: (us: U[]) => boolean; run: () => void; on?: (us: U[]) => boolean }[] = [
  ...(['linha', 'cerrada', 'aberta', 'lancas', 'cunha', 'tartaruga', 'circulo'] as Formation[]).map((f, i) => ({
    id: f, label: FORM[f], key: 'ZXCVBNM'[i], tip: ['Formação equilibrada', 'Mais defesa, mais lenta', 'Reduz perdas por projéteis', 'Lanças longas à frente: quase não cede de frente, mas é lenta e frágil nos flancos', 'Concentra a carga', 'Teto de escudos contra projéteis: lenta e fraca de perto', 'Cavaleiros giram enquanto lançam e ficam difíceis de acertar'][i],
    show: (us: U[]) => us.some(u => TYPES[u.type].formations.includes(f)), on: (us: U[]) => us.every(u => u.formation === f), run: () => cmd({ c: 'formation', units: ids(), f }),
  })),
  { id: 'relieve', label: 'Revezar linhas', key: 'Y', tip: 'A tropa cansada recua e a descansada logo atrás assume', show: us => us.some(u => ['heavy', 'spear'].includes(TYPES[u.type].kind)), run: () => cmd({ c: 'relieve', units: ids() }) },
  { id: 'give', label: 'Ceder terreno', key: 'G', tip: 'Recua passo a passo, de frente para o inimigo', show: () => true, run: () => cmd({ c: 'giveGround', units: ids() }) },
  { id: 'feign', label: 'Retirada fingida', key: 'T', tip: 'Finge fugir, para adiante e volta a encarar o inimigo', show: () => true, run: () => cmd({ c: 'feign', units: ids() }) },
  { id: 'skirmish', label: 'Fustigar', key: 'K', tip: 'Recua sozinha quando o inimigo se aproxima, para não lutar corpo a corpo', show: us => us.some(u => TYPES[u.type].range > 40), on: us => us.some(u => u.skirmish), run: () => cmd({ c: 'skirmish', units: ids(), on: !chosen().some(u => u.skirmish) }) },
  { id: 'rally', label: 'Reunir tropas', key: 'O', tip: 'O general anima quem está perto e pode deter uma fuga. Precisa de 90 s para repetir', show: us => us.some(u => u.rally === 0), run: () => cmd({ c: 'rally', units: ids() }) },
  { id: 'cry', label: 'Grito de guerra', key: 'U', tip: 'Anima a tropa e abala os inimigos próximos. Precisa de 75 s para repetir', show: us => us.some(u => u.cry === 0), run: () => cmd({ c: 'cry', units: ids() }) },
  { id: 'shields', label: 'Escudo', key: 'P', tip: 'Luta na defesa: resiste mais de frente, sem avançar nem perseguir, mas ataca menos. A infantaria de escudo grande cerra a fileira, anda devagar e não lança. Flancos e costas seguem frágeis', show: () => true, on: us => us.every(u => u.shields), run: () => { const on = !chosen().every(u => u.shields); cmd({ c: 'shields', units: ids(), on }); say(on ? 'Escudos erguidos: a tropa luta na defesa.' : 'Escudos em posição normal.'); } },
  { id: 'fire', label: 'Lançar à vontade', key: 'F', tip: 'Desligue para poupar os projéteis', show: us => us.some(u => TYPES[u.type].range > 0), on: us => us.some(u => u.fire), run: () => cmd({ c: 'fire', units: ids(), on: !chosen().some(u => u.fire) }) },
  { id: 'flame', label: 'Flechas incendiárias', key: 'I', tip: 'Ferem mais e derrubam a moral, mas acertam menos e demoram mais para recarregar', show: us => us.some(u => TYPES[u.type].flame), on: us => us.filter(u => TYPES[u.type].flame).every(u => u.flame), run: () => { const on = !chosen().filter(u => TYPES[u.type].flame).every(u => u.flame); cmd({ c: 'flame', units: ids(), on }); say(on ? 'Flechas incendiárias preparadas.' : 'Flechas comuns preparadas.'); } },
  { id: 'hold', label: 'Parar', key: 'H', tip: 'Mantém a posição', show: () => true, run: () => cmd({ c: 'order', units: ids(), order: { t: 'hold' } }) },
];
const spacing = (u: U) => { if (u.shields && walls(TYPES[u.type])) return 0.92; const cav = TYPES[u.type].mass > 2 ? 1.5 : 1; return ({ linha: 1.25, cerrada: 0.95, aberta: 2.6, lancas: 0.95, cunha: 1.5, tartaruga: 0.82, circulo: 1.9 } as Record<string, number>)[u.formation] * cav; };
// Distância entre as fileiras, para desenhar onde cada soldado vai ficar.
const depthGap = (u: U) => u.shields && walls(TYPES[u.type]) ? 1 : (({ linha: 1.5, cerrada: 1.1, aberta: 2.6, lancas: 1.15, cunha: 1.6, tartaruga: 0.86, circulo: 1.9 } as Record<string, number>)[u.formation] ?? 1.5) * (TYPES[u.type].mass > 2 ? 2 : 1);
// Correr vale na hora para a ordem em curso e continua valendo para as próximas.
function setRun(on: boolean) { runMode = on; cmd({ c: 'run', units: ids(), on }); refresh(); }
// Distribui as unidades: em bloco, mantendo as posições relativas, ou ao longo da linha arrastada.
function plan(a: { x: number; z: number }, b: { x: number; z: number } | null): { u: U; x: number; z: number; h: number; files?: number; w: number }[] {
  const us = chosen(); if (!us.length) return [];
  if (b && Math.hypot(b.x - a.x, b.z - a.z) > 8) {
    const len = Math.hypot(b.x - a.x, b.z - a.z), dx = (b.x - a.x) / len, dz = (b.z - a.z) / len, h = Math.atan2(-dz, dx);
    us.sort((p, q) => p.x * dx + p.z * dz - q.x * dx - q.z * dz);
    const each = len / us.length;
    return us.map((u, i) => { const m = (i + 0.5) * each, w = Math.max(6, each - 3); return { u, x: a.x + dx * m, z: a.z + dz * m, h, w, files: Math.max(4, Math.round(w / spacing(u))) }; });
  }
  const cx = us.reduce((s, u) => s + u.ax, 0) / us.length, cz = us.reduce((s, u) => s + u.az, 0) / us.length;
  const far = Math.hypot(a.x - cx, a.z - cz) > 25, h = far && snap!.started ? Math.atan2(a.x - cx, a.z - cz) : us[0].h;
  const r = h - us[0].h, c = Math.cos(r), s = Math.sin(r);
  return us.map(u => { const ox = u.ax - cx, oz = u.az - cz; return { u, x: a.x + ox * c + oz * s, z: a.z - ox * s + oz * c, h, w: u.files * spacing(u) }; });
}
function issue(a: { x: number; z: number }, b: { x: number; z: number } | null, run: boolean) {
  if (inYard(a) && !b) { say('Não dá para ir até ali: o cercado bloqueia o caminho.'); return; }
  for (const p of plan(a, b)) {
    const z = snap!.started ? p.z : Math.min(LIMIT, p.z);
    cmd({ c: 'order', units: [p.u.id], order: { t: 'move', x: p.x, z, h: p.h, files: p.files, run } as Order }); pings.push({ x: p.x, z, t: 1, hostile: false });
  }
}

// ---------- Mouse e teclado ----------
type Pt = { x: number; z: number };
let down: { x: number; y: number; b: number; g: Pt | null } | null = null, lastRight = 0, attackMode = false, runMode = false, hover: U | null = null;
const keys = new Set<string>(), mouse = { x: 0, y: 0, inside: false, onUi: false };
// Cursores desenhados para este jogo.
const cursor = (svg: string, x: number, y: number, alt: string) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" fill="none" stroke-linecap="round" stroke-linejoin="round">${svg}</svg>`)}") ${x} ${y}, ${alt}`;
const arrow = (d: string) => cursor(`<path d="${d}" stroke="#201508" stroke-width="7"/><path d="${d}" stroke="#f4d58c" stroke-width="3"/>`, 16, 16, 'default');
const bow = (c: string) => { const d = 'M9 4C22 8 22 24 9 28M9 4v24M4 16h24M23 11l5 5-5 5'; return cursor(`<path d="${d}" stroke="#14200c" stroke-width="6"/><path d="${d}" stroke="${c}" stroke-width="2.6"/>`, 28, 16, 'crosshair'); };
const CUR = {
  up: arrow('M16 27V6M8 14l8-8 8 8'), down: arrow('M16 5v21M8 18l8 8 8-8'), left: arrow('M27 16H6M14 8l-8 8 8 8'), right: arrow('M5 16h21M18 8l8 8-8 8'),
  turnR: arrow('M6 24C6 11 14 7 25 11M18 4l8 7-9 6'), turnL: arrow('M26 24C26 11 18 7 7 11M14 4l-8 7 9 6'), base: cursor('<path d="M5 3v21l6-5 4 9 5-2-4-9h8z" fill="#d9d2c2" stroke="#2a1a08" stroke-width="2"/>', 5, 3, 'default'),
  attack: cursor('<g stroke="#2a0d08" stroke-width="6"><path d="M4 4l20 20M28 4 8 24M5 20l7 7M27 20l-7 7"/></g><g stroke="#ff8a66" stroke-width="2.6"><path d="M4 4l20 20M28 4 8 24M5 20l7 7M27 20l-7 7"/></g>', 16, 14, 'crosshair'),
  // Arco verde: o alvo está ao alcance. Arco âmbar: a tropa ainda precisa se aproximar.
  shoot: bow('#7dff5a'), far: bow('#ffc65a'),
  pick: cursor('<path d="M5 3v21l6-5 4 9 5-2-4-9h8z" fill="#f4d58c" stroke="#2a1a08" stroke-width="2"/>', 5, 3, 'pointer'),
  no: cursor('<g stroke="#2a0d08" stroke-width="7"><path d="M8 8l16 16M24 8 8 24"/></g><g stroke="#ff6a4a" stroke-width="3"><path d="M8 8l16 16M24 8 8 24"/></g>', 16, 16, 'not-allowed'),
  move: cursor('<path d="M16 3v20M9 16l7 8 7-8M8 29h16" stroke="#201508" stroke-width="6"/><path d="M16 3v20M9 16l7 8 7-8M8 29h16" stroke="#f4d58c" stroke-width="2.6"/>', 16, 24, 'crosshair'),
};
// O ícone sobre a tropa só aparece quando informa algo: escolhida, sob o cursor, em fuga, general ou com Alt apertado.
let labels = false; const badge = (u: U) => labels || u.routing || !!TYPES[u.type].general || sel.has(u.id) || hover?.id === u.id;
addEventListener('keydown', e => { if (e.key === 'Alt' && playing) { e.preventDefault(); labels = true; } }); addEventListener('keyup', e => { if (e.key === 'Alt') labels = false; }); addEventListener('blur', () => { labels = false; });
function unitAt(x: number, y: number, side = -1): U | null {
  if (!snap) return null;
  for (const u of snap.units) if (!u.gone && u.visible && badge(u) && (side < 0 || u.side === side)) { const c = view.centre(u), p = view.project(c.x, height(c.x, c.z) + 5.6, c.z); if (p && Math.abs(p.x - x) < 17 && y > p.y - 18 && y < p.y + 5) return u; }
  const i = view.unitUnder(x, y, side); return i < 0 ? null : snap.units[i];
}
// No meio da luta as tropas se misturam: com uma tropa sua escolhida, clicar nela mesma
// onde também há inimigo vale para o inimigo.
function aimAt(x: number, y: number): U | null { const u = unitAt(x, y); return u?.side === 0 && sel.has(u.id) ? unitAt(x, y, 1) ?? u : u; }
function attack(e: U, run: boolean) {
  if (!snap!.started) { say('Clique em Iniciar batalha antes de atacar.'); return; }
  const us = chosen(); if (!us.length) { if (sel.size) say('Tropa em fuga não obedece até se recompor.'); return; } attackMode = false;
  // Até seis tropas, todas vão ao alvo clicado. Com mais, as que sobram cobrem os vizinhos.
  if (us.length <= 6) { for (const u of us) cmd({ c: 'order', units: [u.id], order: { t: 'attack', target: e.id, run } }); }
  else {
    // Ataque de muitas unidades: reparte os alvos ao redor do inimigo indicado.
    const near = snap!.units.filter(v => v.side === 1 && !v.gone && !v.routing && v.visible && Math.hypot(v.x - e.x, v.z - e.z) < 110), load = new Map<number, number>();
    if (!near.includes(e)) near.push(e);
    for (const u of us.filter(q => !TYPES[q.type].general).sort((p, q) => Math.hypot(p.x - e.x, p.z - e.z) - Math.hypot(q.x - e.x, q.z - e.z))) {
      const t = near.reduce((p, v) => { const c = (w: U) => Math.hypot(u.x - w.x, u.z - w.z) + (load.get(w.id) ?? 0) * 40 - (w === e ? 15 : 0); return c(v) < c(p) ? v : p; });
      load.set(t.id, (load.get(t.id) ?? 0) + 1); cmd({ c: 'order', units: [u.id], order: { t: 'attack', target: t.id, run } });
    }
    if (us.some(u => TYPES[u.type].general)) say('O general ficou em posição. Para que ele ataque, selecione só ele.');
  }
  pings.push({ x: e.x, z: e.z, t: 1, hostile: true });
}
canvas.addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('contextmenu', e => { if (playing) e.preventDefault(); });
// Com o cursor preso, o navegador só informa o deslocamento: o jogo desenha o próprio
// cursor, que nunca sai da tela, mesmo com um segundo monitor ao lado.
let locked = false, uiDown: Element | null = null, under: Element | null = null, wanted = false;
const ghost = $('cursor');
function track(e: PointerEvent) {
  if (locked) { if (e.type === 'pointermove' && down?.b !== 1) { mouse.x = Math.max(0, Math.min(innerWidth - 1, mouse.x + e.movementX)); mouse.y = Math.max(0, Math.min(innerHeight - 1, mouse.y + e.movementY)); } }
  else { mouse.x = e.clientX; mouse.y = e.clientY; }
  mouse.inside = true; const el = locked ? document.elementFromPoint(mouse.x, mouse.y) : (e.target as Element); mouse.onUi = el !== canvas;
  if (locked) { const b = el?.closest('button') ?? null, old = under?.closest?.('button') ?? null; if (b !== old) { old?.classList.remove('hov'); b?.classList.add('hov'); } under = el; }
}
for (const n of ['pointermove', 'pointerdown', 'pointerup'] as const) window.addEventListener(n, track, true);
const forward = (type: string, el: Element, e: PointerEvent) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, clientX: mouse.x, clientY: mouse.y, button: e.button, pointerId: e.pointerId, shiftKey: e.shiftKey, ctrlKey: e.ctrlKey }));
function grab() { if (!confine || locked || !playing || document.pointerLockElement) return; try { (canvas.requestPointerLock() as unknown as Promise<void> | undefined)?.catch?.(() => {}); } catch { /* o próximo clique tenta de novo */ } }
function release() { wanted = true; if (document.pointerLockElement) document.exitPointerLock(); }
document.addEventListener('pointerlockchange', () => {
  locked = document.pointerLockElement === canvas; ghost.hidden = !locked; under?.closest?.('button')?.classList.remove('hov'); under = null; uiDown = null; cancel();
  if (!locked && playing) { mouse.inside = false; if (!wanted) say('Cursor solto. Clique no campo para prendê-lo de novo ou aperte Esc para abrir o menu.'); } wanted = false;
});
canvas.addEventListener('pointerdown', e => {
  if (!playing) return; e.preventDefault();
  if (locked && under && under !== canvas) { uiDown = under; if (e.button === 0) forward('pointerdown', under, e); return; }
  grab(); try { if (!locked) canvas.setPointerCapture(e.pointerId); } catch { /* sem captura com o cursor preso */ } down = { x: mouse.x, y: mouse.y, b: e.button, g: view.pick(mouse.x, mouse.y) }; });
// Se o navegador não prender o cursor e ele fugir para outro monitor, a borda por onde
// saiu continua valendo por alguns segundos.
let strayed = 0;
document.documentElement.addEventListener('pointerleave', e => {
  if (locked) return; clearTimeout(strayed); if (!confine || !playing || !document.hasFocus()) { mouse.inside = false; return; }
  mouse.x = Math.max(0, Math.min(innerWidth - 1, e.clientX)); mouse.y = Math.max(0, Math.min(innerHeight - 1, e.clientY)); mouse.onUi = false; strayed = window.setTimeout(() => (mouse.inside = false), 8000);
});
document.documentElement.addEventListener('pointerenter', () => clearTimeout(strayed));
window.addEventListener('pointermove', e => { // na janela inteira: o arrasto pode terminar sobre um botão
  if (uiDown) { forward('pointermove', uiDown, e); return; }
  if (!down) return;
  if (down.b === 1) { view.yaw += e.movementX * 0.005; view.pitch = Math.max(0.12, Math.min(1.4, view.pitch + e.movementY * 0.004)); }
  else if (down.b === 0) { const d = $('drag').style, w = Math.abs(mouse.x - down.x), h = Math.abs(mouse.y - down.y); d.display = w + h > 8 ? 'block' : 'none'; d.left = Math.min(mouse.x, down.x) + 'px'; d.top = Math.min(mouse.y, down.y) + 'px'; d.width = w + 'px'; d.height = h + 'px'; }
  else if (down.b === 2 && down.g && Math.hypot(mouse.x - down.x, mouse.y - down.y) > 14) { const g = view.pick(mouse.x, mouse.y); ghosts = g ? plan(down.g, g).map(p => ({ ...p, z: snap!.started ? p.z : Math.min(LIMIT, p.z), files: p.files ?? p.u.files })) : []; }
});
const cancel = () => { down = null; ghosts = []; $('drag').style.display = 'none'; };
canvas.addEventListener('pointercancel', cancel);
window.addEventListener('pointerup', e => {
  if (uiDown) { const el = uiDown; uiDown = null; forward('pointerup', el, e); if (e.button === 0 && under && (under === el || (el.closest('button') && el.closest('button') === under.closest('button')))) el.dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey: e.shiftKey, ctrlKey: e.ctrlKey })); return; }
  if (!down) return; const s = down, far = Math.hypot(mouse.x - s.x, mouse.y - s.y); cancel();
  if (s.b === 0) {
    const add = e.shiftKey || e.ctrlKey;
    if (far > 8) { if (!add) sel.clear(); for (const i of view.unitsInBox(Math.min(s.x, mouse.x), Math.min(s.y, mouse.y), Math.max(s.x, mouse.x), Math.max(s.y, mouse.y), 0)) sel.add(i); }
    else {
      const u = aimAt(mouse.x, mouse.y);
      if (u && u.side === 1 && sel.size) attack(u, runMode);
      else if (attackMode && !u) say('Clique sobre uma unidade inimiga.');
      else { if (!add) sel.clear(); if (u && u.side === 0) sel.add(u.id); }
    }
    refresh();
  } else if (s.b === 2) {
    if (attackMode) { attackMode = false; refresh(); return; }
    if (!chosen().length) { say('Selecione uma unidade primeiro.'); return; }
    const now = performance.now(), run = runMode || now - lastRight < 420; lastRight = now;
    const u = far > 14 ? null : unitAt(mouse.x, mouse.y, 1);
    if (u?.side === 1) attack(u, run); else if (s.g) issue(s.g, far > 14 ? view.pick(mouse.x, mouse.y) : null, run);
  }
});
canvas.addEventListener('dblclick', () => { if (locked && under && under !== canvas) { under.dispatchEvent(new MouseEvent('dblclick', { bubbles: true })); return; } const u = unitAt(mouse.x, mouse.y); if (u && u.side === 0) { for (const v of mine()) if (v.type === u.type) sel.add(v.id); refresh(); } });
canvas.addEventListener('wheel', e => {
  e.preventDefault(); if (!playing) return; const old = view.dist; view.dist = Math.max(7, Math.min(420, old * Math.exp(Math.max(-240, Math.min(240, e.deltaY)) * 0.0013)));
  if (view.dist < old) { const g = view.pick(mouse.x, mouse.y); if (g) { const k = Math.min(1, 1 - view.dist / old); view.target.x += (g.x - view.target.x) * k; view.target.z += (g.z - view.target.z) * k; } } // aproxima para onde o cursor aponta
  view.yaw += e.deltaX * 0.002;
}, { passive: false });
window.addEventListener('keydown', e => {
  if (held && e.key === 'Escape' && !e.repeat) { resume(); return; }
  if (!playing) return; const k = e.key.toUpperCase(); keys.add(k);
  if (k === ' ') { e.preventDefault(); if (snap?.started) setSpeed(0); }
  else if (k === 'ESCAPE') { if (attackMode) attackMode = false; else if (sel.size) sel.clear(); else pauseMenu(); refresh(); }
  else if (k === 'L') goGeneral();
  else if (k === 'R' && !e.ctrlKey && !e.repeat) { if (chosen().length) { setRun(!runMode); say(runMode ? 'Correndo. A tropa se cansa mais.' : 'Em marcha normal.'); } }
  else if (e.ctrlKey && k === 'A') { e.preventDefault(); selectAll(); }
  else if (/^[1-9]$/.test(k)) { if (e.ctrlKey) { e.preventDefault(); groups.set(k, [...sel]); say(`Grupo ${k} definido.`); } else if (groups.has(k)) { sel.clear(); groups.get(k)!.forEach(i => sel.add(i)); refresh(); } }
  else if (!e.ctrlKey && !e.repeat) { const us = chosen(), a = ACTIONS.find(q => q.key === k); if (a && us.length && a.show(us)) a.run(); }
});
window.addEventListener('keyup', e => keys.delete(e.key.toUpperCase())); window.addEventListener('blur', () => { keys.clear(); mouse.inside = false; });
function selectAll() { mine().forEach(u => { if (!u.routing) sel.add(u.id); }); refresh(); }
let spin = 0;
document.querySelectorAll<HTMLButtonElement>('#cam [data-spin]').forEach(b => { b.onpointerdown = () => (spin = Number(b.dataset.spin)); b.onpointerup = b.onpointerleave = () => { spin = 0; b.blur(); }; });
const fullscreen = (on: boolean) => (on ? document.documentElement.requestFullscreen() : document.exitFullscreen()).catch(() => {});
// Em tela cheia, Esc serve ao jogo; segurar a tecla continua saindo.
document.addEventListener('fullscreenchange', () => { const kb = (navigator as any).keyboard; if (document.fullscreenElement) kb?.lock?.(['Escape']).catch(() => {}); else kb?.unlock?.(); });
function goGeneral() { const g = mine().find(u => TYPES[u.type].general); if (!g) { say('Seu general não está mais em campo.'); return; } sel.clear(); if (!g.routing) sel.add(g.id); view.target.set(g.x, 0, g.z); view.dist = Math.min(view.dist, 60); refresh(); }
$('pausemenu').onclick = () => { $('pausemenu').blur(); pauseMenu(); };
$('full').onclick = () => { fullscreen(!document.fullscreenElement); $('full').blur(); };
let px = 0, pz = 0, py = 0, edge = '';
function moveCamera(dt: number) {
  if (!playing) { view.yaw += dt * 0.025; return; }
  const top = 25 + view.dist * 0.75, s = Math.sin(view.yaw), c = Math.cos(view.yaw); let f = 0, r = 0;
  if (keys.has('W') || keys.has('ARROWUP')) f++; if (keys.has('S') || keys.has('ARROWDOWN')) f--; if (keys.has('D') || keys.has('ARROWRIGHT')) r++; if (keys.has('A') || keys.has('ARROWLEFT')) r--;
  // Cursor na borda: em cima e embaixo avança e recua; dos lados gira a câmera em 360º.
  // No terço de baixo das laterais, desliza para o lado.
  let turn = 0; edge = '';
  if (mouse.inside && !down && !uiDown && (locked || document.hasFocus())) {
    const E = 22, side = (d: number) => Math.max(0, Math.min(1, (E - d) / (E * 0.6))), q = side(innerWidth - 1 - mouse.x) - side(mouse.x), slide = !edgeTurn || mouse.y > innerHeight * 0.67;
    const v = side(mouse.y) - side(innerHeight - 1 - mouse.y) * (!mouse.onUi || innerHeight - mouse.y < 10 ? 1 : 0);
    if (slide) r += q; else turn = q; f += v; edge = q ? (slide ? (q > 0 ? 'right' : 'left') : q > 0 ? 'turnR' : 'turnL') : v ? (v > 0 ? 'up' : 'down') : '';
  }
  py += (turn * 1.05 - py) * Math.min(1, dt * 8); if (Math.abs(py) < 0.002) py = 0; view.yaw += py * dt;
  const k = Math.min(1, dt * 9); px += (Math.max(-1, Math.min(1, r)) * top - px) * k; pz += (Math.max(-1, Math.min(1, f)) * top - pz) * k;
  if (Math.abs(px) < 0.05) px = 0; if (Math.abs(pz) < 0.05) pz = 0;
  view.target.x += (s * pz + c * px) * dt; view.target.z += (c * pz - s * px) * dt;
  if (keys.has('Q')) view.yaw -= dt * 1.3; if (keys.has('E')) view.yaw += dt * 1.3; view.yaw += spin * dt * 1.3;
}
let shape = CUR.base, shown = '';
function drawCursor() {
  if (!locked) return; if (shown !== shape) { shown = shape; const q = shape.match(/^url\("(.*)"\) (\d+) (\d+)/)!; ghost.style.backgroundImage = `url("${q[1]}")`; ghost.style.margin = `-${q[3]}px 0 0 -${q[2]}px`; }
  ghost.style.transform = `translate(${mouse.x}px,${mouse.y}px)`;
}
// Cursor e etiqueta mostram o que o clique vai fazer.
// Tropas de longo alcance escolhidas, com projéteis, e quais já alcançam o alvo.
const shooters = () => chosen().filter(u => TYPES[u.type].range > 40 && u.ammo > 0);
const reaches = (u: U, v: U) => Math.hypot(u.x - v.x, u.z - v.z) <= TYPES[u.type].range + 5;
const blocked = () => { const g = view.pick(mouse.x, mouse.y); return !!g && inYard(g); };
// Moral, cansaço e combate em palavras.
const WHY: Record<string, string> = { baixas: 'muitas baixas', flancos: 'flancos expostos', panico: 'companheiros em fuga', projeteis: 'sob projéteis', cansaco: 'exaustão', semgeneral: 'perdeu o general', praca: 'perdeu a praça', defende: 'defende a própria praça', reunida: 'animada pelo chamado do general', grito: 'animada pelo grito de guerra', general: 'confiante com o general por perto', comando: 'o general está com ela' };
function mood(u: U) { const k = u.morale / (TYPES[u.type].morale + 4), w = u.routing ? 'Em fuga' : u.wavering || k < 0.42 ? 'Vacilando' : k < 0.68 ? 'Abalada' : k < 0.93 ? 'Firme' : 'Ansiosa pela batalha'; return w + (WHY[u.why] && !u.routing ? ` (${WHY[u.why]})` : ''); }
const breath = (u: U) => (u.fatigue < 8 ? 'Descansada' : u.fatigue < 24 ? 'Aquecida' : u.fatigue < 42 ? 'Ofegante' : u.fatigue < 62 ? 'Cansada' : u.fatigue < 82 ? 'Muito cansada' : 'Exausta');
function doing(u: U) {
  if (u.routing) return 'Fugindo'; if (u.wait > 0) return `Mensageiro a caminho (${u.wait.toFixed(1)} s)`;
  if (u.engaged) { const v = snap!.units[u.foe], k = v ? (u.men * (20 + u.morale) * TYPES[u.type].attack) / Math.max(1, v.men * (20 + v.morale) * TYPES[v.type].attack) : 1; return 'Lutando, ' + (k > 2 ? 'vitória quase certa' : k > 1.2 ? 'em vantagem' : k > 0.8 ? 'luta equilibrada' : k > 0.5 ? 'em desvantagem' : 'derrota provável'); }
  if (u.order.t === 'attack' && TYPES[u.type].range > 40 && u.ammo > 0 && !u.moving && u.fire) return 'Atirando de longe';
  if (u.order.t === 'move' || u.order.t === 'attack') return (u.running ? 'Correndo' : 'Em marcha') + (u.order.t === 'attack' ? ' para atacar' : '');
  return ({ hold: 'Em posição', back: 'Cedendo terreno', feign: 'Abrindo distância' } as Record<string, string>)[u.order.t];
}
function hovering() {
  const tip = $('tip'); hover = playing && mouse.inside && !mouse.onUi && !down && !edge ? aimAt(mouse.x, mouse.y) : null;
  const n = chosen().length, foe = hover?.side === 1, sh = foe ? shooters() : [], ok = hover ? sh.filter(u => reaches(u, hover!)).length : 0, aim = sh.length > 0 && sh.length === n; shape = !playing ? CUR.base : edge ? CUR[edge as 'up'] : mouse.onUi ? CUR.pick : foe && n ? (ok ? CUR.shoot : aim ? CUR.far : CUR.attack) : attackMode ? CUR.attack : hover ? CUR.pick : n ? (village() && blocked() ? CUR.no : CUR.move) : CUR.base; canvas.style.cursor = shape;
  view.over = hover ? hover.id : -1; view.overTint = !foe ? [1, 1, 1, 0.26] : ok ? [0.45, 1, 0.35, 0.5] : n ? [1, 0.42, 0.28, 0.4] : [0.8, 0.62, 0.95, 0.32];
  const hint = locked && mouse.onUi ? under?.closest('[title]')?.getAttribute('title') : null; tip.hidden = !hover && !hint; if (hint && !hover) { tip.textContent = hint; tip.style.left = Math.min(innerWidth - 300, mouse.x + 18) + 'px'; tip.style.top = Math.max(4, mouse.y - 40) + 'px'; return; } if (!hover) return;
  tip.innerHTML = `<b>${TYPES[hover.type].name}</b> (${KIND[TYPES[hover.type].kind]}), ${hover.men} homens<br><span class="dim">${foe ? foeName() : 'Roma'} · ${doing(hover)}<br>${mood(hover)}<br>${breath(hover)}</span><br>${foe ? (n ? (snap!.started ? (ok ? `<span class="ok">Ao alcance: clique para lançar${sh.some(u => u.flame) ? ' com fogo' : ''}</span>` : aim ? '<span class="far">Fora do alcance: vão se aproximar</span>' : 'Clique para atacar') : 'Inicie a batalha para atacar') : 'Selecione suas tropas para atacar') : 'Clique para selecionar'}`;
  tip.style.left = Math.min(innerWidth - 340, mouse.x + 20) + 'px'; tip.style.top = Math.min(innerHeight - 130, mouse.y + 18) + 'px';
}

// ---------- Painéis ----------
const cards = new Map<number, HTMLButtonElement>();
function buildCards() {
  $('cards').innerHTML = ''; cards.clear();
  for (const u of mine()) {
    const b = document.createElement('button'); b.title = TYPES[u.type].general ? `${TYPES[u.type].name} (tecla L)` : TYPES[u.type].name; b.innerHTML = `${TYPES[u.type].general ? '<em>General</em>' : ''}<i class="go"></i>${icon(u.type)}<span></span><div class="meter"><b></b></div>${TYPES[u.type].range ? '<div class="meter shots"><b></b></div>' : ''}`;
    b.onclick = e => { if (!e.shiftKey && !e.ctrlKey) sel.clear(); sel.has(u.id) ? sel.delete(u.id) : sel.add(u.id); refresh(); b.blur(); };
    b.ondblclick = () => { const v = snap!.units[u.id]; view.target.set(v.x, 0, v.z); };
    $('cards').append(b); cards.set(u.id, b);
  }
}
let orderKey = '';
function refresh() {
  if (!snap) return;
  for (const [id, b] of cards) {
    const u = snap.units[id]; b.className = `card${TYPES[u.type].general ? ' boss' : ''}${sel.has(id) ? ' sel' : ''}${u.engaged ? ' fight' : ''}${u.routing ? ' rout' : ''}${u.gone ? ' gone' : ''}`;
    // Uma seta: em marcha. Duas: correndo. Espadas: em combate.
    const go = b.querySelector<HTMLElement>('.go')!, now = u.engaged ? '⚔' : u.running ? '︽' : u.moving ? '︿' : ''; if (go.textContent !== now) go.textContent = now;
    const shots = b.querySelector<HTMLElement>('.shots b'); if (shots) shots.style.width = (u.ammo / TYPES[u.type].ammo) * 100 + '%';
    b.querySelector('span')!.textContent = String(u.men); const m = b.querySelector<HTMLElement>('.meter b')!; const v = Math.max(0, Math.min(1, u.morale / 75)); m.style.width = v * 100 + '%'; m.style.background = tone(v);
  }
  for (const [s, m, b] of [[0, 'menA', 'barA'], [1, 'menB', 'barB']] as const) {
    const us = snap.units.filter(u => u.side === s), men = us.reduce((a, u) => a + (u.routing ? 0 : u.men), 0), all = us.reduce((a, u) => a + u.initial, 0);
    $(m).textContent = `${men.toLocaleString('pt-BR')} em combate`; $(b).style.width = (men / all) * 100 + '%';
  }
  $('foe').textContent = foeName(); const q = $('plaza'), left = Math.ceil(HOLD - snap.hold); q.hidden = !playing || !village() || !snap.started || !!snap.pursue; if (!q.hidden) { q.className = snap.hold > 0 ? 'mine' : ''; q.textContent = snap.hold > 0 ? `Praça sob seu domínio: vitória em ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : snap.held ? 'Tome a praça ou ponha o inimigo em fuga' : 'Você domina a praça: elimine quem resta nela'; }
  const t = Math.floor(snap.time); $('clock').textContent = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
  const us = chosen(), shown = playing && us.length ? ACTIONS.filter(a => a.show(us)) : [];
  const key = shown.map(a => a.id + (a.on?.(us) ? 1 : 0)).join() + playing + snap.started + attackMode + runMode;
  if (key !== orderKey) {
    orderKey = key; $('orders').innerHTML = '';
    if (playing && !snap.started) { const b = document.createElement('button'); b.textContent = 'Iniciar batalha'; b.className = 'on start'; b.onclick = () => { post({ m: 'start' }); $('speech').hidden = true; say('A batalha começou.'); }; $('orders').append(b); }
    const extra = (t: string, tip: string, on: boolean, run: () => void) => { const b = document.createElement('button'); b.textContent = t; b.title = tip; b.className = on ? 'main on' : 'main'; b.onclick = () => { run(); b.blur(); refresh(); }; $('orders').append(b); };
    if (playing) { extra('Selecionar tudo', 'Seleciona todo o exército', false, selectAll); extra('General (L)', 'Seleciona o general e leva a câmera até ele', false, goGeneral); }
    if (shown.length && snap.started) extra('Atacar', 'Clique aqui e depois no inimigo', attackMode, () => { attackMode = !attackMode; if (attackMode) say('Clique no inimigo que deseja atacar.'); });
    if (shown.length) extra('Correr (R)', 'Vale para a ordem em curso e para as próximas. Correr cansa a tropa', runMode, () => setRun(!runMode));
    for (const a of shown) { const b = document.createElement('button'); b.textContent = `${a.label} (${a.key})`; b.title = a.tip; if (a.on?.(us)) b.classList.add('on'); b.onclick = () => { a.run(); b.blur(); }; $('orders').append(b); }
  }
  const p = $('info'); p.hidden = !playing || us.length === 0;
  if (us.length === 1) {
    const u = us[0], d = TYPES[u.type]; const bar = (v: number) => `<div class="meter"><b style="width:${Math.max(3, v * 100)}%;background:${tone(v)}"></b></div>`;
    p.innerHTML = `<h3>${d.name}</h3><p>${d.note}</p><dl><dt>Homens</dt><dd>${u.men} de ${u.initial}</dd><dt>Moral</dt><dd>${bar(Math.min(1, u.morale / 75))}</dd><dt>Fôlego</dt><dd>${bar(1 - u.fatigue / 100)}</dd><dt>Coesão</dt><dd>${bar(u.cohesion)}</dd>${d.range ? `<dt>Projéteis</dt><dd>${Math.ceil(u.ammo)} por homem${d.flame ? (u.flame ? ', incendiárias' : ', comuns') : ''}</dd>` : ''}<dt>Baixas feitas</dt><dd>${u.kills}</dd><dt>Situação</dt><dd>${doing(u)}</dd></dl><p class="mood">${mood(u)}. ${breath(u)}.</p>`;
  } else if (us.length) p.innerHTML = `<h3>${us.length} unidades</h3><p>${us.reduce((a, u) => a + u.men, 0).toLocaleString('pt-BR')} homens selecionados</p>`;
}
const map = $<HTMLCanvasElement>('map'), mc = map.getContext('2d')!; const mx = (x: number) => ((x + HALF_X) / (2 * HALF_X)) * 200, mz = (z: number) => (1 - (z + HALF_Z) / (2 * HALF_Z)) * 156;
const relief = document.createElement('canvas'); relief.width = 200; relief.height = 156;
{ const r = relief.getContext('2d')!; for (let i = 0; i < 200; i += 2) for (let j = 0; j < 156; j += 2) { const x = (i / 200) * 2 * HALF_X - HALF_X, z = HALF_Z - (j / 156) * 2 * HALF_Z, l = 34 + height(x, z) * 0.9 + (height(x + 6, z) - height(x, z)) * -5; r.fillStyle = `hsl(62 24% ${l}%)`; r.fillRect(i, j, 2, 2); } for (const [zs, c] of [[FORESTS, 'rgba(38,58,28,.8)'], [MUD, 'rgba(70,48,30,.75)']] as const) for (const f of zs) { r.fillStyle = c; r.beginPath(); r.arc(mx(f.x), mz(f.z), (f.r / (2 * HALF_X)) * 200, 0, 7); r.fill(); } }
map.onpointerdown = e => { const go = (q: PointerEvent) => { const b = map.getBoundingClientRect(); view.target.x = ((q.clientX - b.left) / b.width) * 2 * HALF_X - HALF_X; view.target.z = HALF_Z - ((q.clientY - b.top) / b.height) * 2 * HALF_Z; }; go(e); try { map.setPointerCapture(e.pointerId); } catch { /* cursor preso */ } map.onpointermove = go; map.onpointerup = () => (map.onpointermove = null); };
function drawMap() {
  mc.drawImage(relief, 0, 0); if (!snap) return;
  if (village()) { for (const f of YARDS) { mc.fillStyle = 'rgba(120,88,48,.85)'; mc.beginPath(); mc.arc(mx(f.x), mz(f.z), (f.r / (2 * HALF_X)) * 200, 0, 7); mc.fill(); } mc.strokeStyle = snap.hold > 0 ? '#7dff5a' : '#ffe3a0'; mc.lineWidth = 1.5; mc.beginPath(); mc.arc(mx(PLAZA.x), mz(PLAZA.z), (PLAZA.r / (2 * HALF_X)) * 200, 0, 7); mc.stroke(); }
  if (!snap.started && playing) { mc.strokeStyle = '#d8402c'; mc.lineWidth = 1.5; mc.beginPath(); mc.moveTo(0, mz(LIMIT)); mc.lineTo(200, mz(LIMIT)); mc.stroke(); }
  for (const u of snap.units) if (!u.gone && u.visible) { mc.save(); mc.translate(mx(u.x), mz(u.z)); mc.rotate(u.h); mc.globalAlpha = u.routing ? 0.45 : 1; mc.fillStyle = sel.has(u.id) ? '#7dff5a' : u.side ? (village() ? '#e2cd92' : '#b67be0') : '#ef5a4b'; if (TYPES[u.type].general) { mc.fillStyle = '#ffd25e'; mc.strokeStyle = u.side ? '#5b2a80' : '#8d1d14'; mc.lineWidth = 2; mc.rotate(-u.h); mc.beginPath(); for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5 - Math.PI / 2, q = i % 2 ? 3 : 6.5; mc.lineTo(Math.cos(a) * q, Math.sin(a) * q); } mc.closePath(); mc.stroke(); mc.fill(); } else mc.fillRect(-4.5, -2, 9, 4); mc.restore(); }
  mc.save(); mc.translate(mx(view.target.x), mz(view.target.z)); mc.rotate(view.yaw); mc.strokeStyle = '#fff'; mc.beginPath(); mc.moveTo(-9, -12); mc.lineTo(0, 0); mc.lineTo(9, -12); mc.stroke(); mc.restore();
}
function drawOverlay(dt: number) {
  const r = Math.min(devicePixelRatio, 1.5), W = innerWidth, H = innerHeight; if (over.width !== Math.round(W * r) || over.height !== Math.round(H * r)) { over.width = Math.round(W * r); over.height = Math.round(H * r); }
  octx.setTransform(r, 0, 0, r, 0, 0); octx.clearRect(0, 0, W, H); if (!snap || !playing) return;
  const line = (pts: [number, number][], col: string, w: number) => { octx.strokeStyle = col; octx.lineWidth = w; octx.beginPath(); let on = false; for (const [x, z] of pts) { const p = view.project(x, height(x, z) + 0.4, z); if (!p) { on = false; continue; } on ? octx.lineTo(p.x, p.y) : octx.moveTo(p.x, p.y); on = true; } octx.stroke(); };
  // Antes da batalha, a linha vermelha marca até onde dá para posicionar as tropas.
  if (!snap.started) { const edge2 = Array.from({ length: 61 }, (_, i) => [((i / 60) * 2 - 1) * HALF_X, LIMIT + 3] as [number, number]); line(edge2, 'rgba(60,8,4,.45)', 5); line(edge2, 'rgba(216,64,44,.9)', 2.5); }
  if (village()) line(Array.from({ length: 49 }, (_, i) => [PLAZA.x + Math.cos((i / 48) * 6.2832) * PLAZA.r, PLAZA.z + Math.sin((i / 48) * 6.2832) * PLAZA.r] as [number, number]), snap.hold > 0 ? 'rgba(125,255,90,.75)' : 'rgba(255,240,205,.5)', 2);
  // Marcadores do arrasto: uma seta por soldado, já virada para a frente, e a seta vermelha do rumo.
  if (ghosts.length) {
    const all = ghosts.reduce((a, g) => a + g.u.men, 0), skip = all > 1500 ? 3 : all > 700 ? 2 : 1; octx.fillStyle = '#ffe94a'; octx.beginPath();
    for (const g of ghosts) {
      const c = Math.cos(g.h), s = Math.sin(g.h), sx = spacing(g.u), sz = depthGap(g.u), wedge = g.u.formation === 'cunha', k = TYPES[g.u.type].mass > 2 ? 0.95 : 0.55 * Math.sqrt(skip);
      const at = (x: number, z: number) => view.project(x, height(x, z) + 0.15, z);
      for (let i = 0; i < g.u.men; i += skip) {
        const r = wedge ? Math.floor(Math.sqrt(i)) : Math.floor(i / g.files), l = wedge ? (i - r * r - r) * sx * 0.8 : ((i % g.files) - (g.files - 1) / 2) * sx, x = g.x + c * l - s * r * sz, z = g.z - s * l - c * r * sz;
        const p = at(x + s * k, z + c * k), q = at(x - c * k * 0.7 - s * k * 0.6, z + s * k * 0.7 - c * k * 0.6), m = at(x - s * k * 0.2, z - c * k * 0.2), t = at(x + c * k * 0.7 - s * k * 0.6, z - s * k * 0.7 - c * k * 0.6); if (!p || !q || !m || !t) continue;
        octx.moveTo(p.x, p.y); octx.lineTo(q.x, q.y); octx.lineTo(m.x, m.y); octx.lineTo(t.x, t.y); octx.closePath();
      }
    }
    octx.fill(); octx.fillStyle = '#c8281c'; for (const g of ghosts) { const c = Math.cos(g.h), s = Math.sin(g.h), P = [[-1.4, 2.5], [-1.4, 5], [-3, 5], [0, 8.5], [3, 5], [1.4, 5], [1.4, 2.5]].map(([a, b]) => { const x = g.x + c * a + s * b, z = g.z - s * a + c * b; return view.project(x, height(x, z) + 0.2, z); }); if (P.some(p => !p)) continue; octx.beginPath(); P.forEach((p, i) => (i ? octx.lineTo(p!.x, p!.y) : octx.moveTo(p!.x, p!.y))); octx.closePath(); octx.fill(); }
  }
  // Alcance das tropas de tiro escolhidas; o inimigo que pode ser atingido ganha contorno verde.
  const aimers = shooters(); if (aimers.length && aimers.length <= 3) for (const u of aimers) { const R = TYPES[u.type].range + 5; octx.setLineDash([7, 7]); line(Array.from({ length: 25 }, (_, i) => { const a = u.h + (i / 24 - 0.5) * 2.3; return [u.x + Math.sin(a) * R, u.z + Math.cos(a) * R] as [number, number]; }), 'rgba(125,255,90,.5)', 1.5); octx.setLineDash([]); }
  pings = pings.filter(p => (p.t -= dt) > 0); for (const p of pings) { const R = 3 + (1 - p.t) * 5; octx.globalAlpha = p.t; line(Array.from({ length: 17 }, (_, i) => [p.x + Math.cos(i * 0.3927) * R, p.z + Math.sin(i * 0.3927) * R] as [number, number]), p.hostile ? '#ff6a4a' : '#ffe3a0', 2.5); octx.globalAlpha = 1; }
  // Flâmulas: tipo da tropa, homens e moral. A do general é dourada, maior e tem nome.
  const list = snap.units.filter(u => !u.gone && u.visible && badge(u)).map(u => { const c = view.centre(u); return { u, p: view.project(c.x, height(c.x, c.z) + (TYPES[u.type].general ? 7.4 : 4.9), c.z) }; }).filter(q => q.p && q.p.d < 800).sort((a, b) => Number(!!TYPES[a.u.type].general) - Number(!!TYPES[b.u.type].general) || b.p!.d - a.p!.d);
  for (const { u, p } of list) {
    const boss = !!TYPES[u.type].general, s = sel.has(u.id) || hover?.id === u.id, w = boss ? 38 : 25, H1 = boss ? 38 : 27, x = p!.x - w / 2, y = p!.y - H1 - 6, base = u.side ? (village() ? ['#93804f', '#5c4b28'] : ['#6b3f8c', '#43235c']) : ['#a83226', '#6d1710'];
    octx.globalAlpha = u.routing ? 0.75 : s || boss ? 1 : 0.9; const g = octx.createLinearGradient(0, y, 0, y + H1); g.addColorStop(0, u.routing ? '#eee6d6' : boss ? '#ffe08a' : base[0]); g.addColorStop(1, u.routing ? '#c9bfa9' : boss ? '#c98f2c' : base[1]);
    octx.beginPath(); octx.moveTo(x, y); octx.lineTo(x + w, y); octx.lineTo(x + w, y + H1); octx.lineTo(p!.x, y + H1 + 6); octx.lineTo(x, y + H1); octx.closePath(); octx.fillStyle = g; octx.fill(); octx.lineWidth = s ? 2.4 : boss ? 2 : 1; octx.strokeStyle = sel.has(u.id) ? '#7dff5a' : s ? '#fff3c9' : boss ? base[1] : 'rgba(20,10,5,.7)'; octx.stroke();
    const ink = u.routing || boss ? '#35200c' : '#fff4dd', k = boss ? 0.68 : 0.46; octx.save(); octx.translate(p!.x - 15 * k, y + 2); octx.scale(k, k); octx.strokeStyle = ink; octx.lineWidth = 2.6; octx.lineJoin = octx.lineCap = 'round'; octx.stroke(glyph(u.type)); octx.restore();
    octx.fillStyle = ink; octx.textAlign = 'center'; octx.font = `600 ${boss ? 12 : 10}px "Segoe UI",sans-serif`; octx.fillText(u.routing ? 'fuga' : String(u.men), p!.x, y + H1 - (boss ? 3 : 1.5));
    const v = Math.max(0, Math.min(1, u.morale / 75)); octx.fillStyle = 'rgba(0,0,0,.65)'; octx.fillRect(x, y - 5, w, 4); octx.fillStyle = tone(v); octx.fillRect(x, y - 5, w * v, 4);
    if (boss) { octx.font = '700 13px Georgia,serif'; octx.lineWidth = 3.5; octx.strokeStyle = 'rgba(20,10,4,.85)'; const n = u.side ? 'General inimigo' : 'Seu general'; octx.strokeText(n, p!.x, y - 10); octx.fillStyle = '#ffe08a'; octx.fillText(n, p!.x, y - 10); }
    octx.globalAlpha = 1;
  }
}

// ---------- Telas ----------
// Fala do general enquanto as tropas se posicionam. Textos escritos para este jogo.
const SPEECH = {
  guerra: ['“Guardem as fileiras, confiem no homem ao lado e hoje voltaremos com louros.”', '“Roma nos observa. Quem ficar firme hoje terá o que contar amanhã.”'],
  campo: ['“Soldados! Cartago veio de longe para nos ver recuar. Mostrem que fez a viagem à toa.”', '“Guardem as fileiras, confiem no homem ao lado e hoje voltaremos com louros.”'],
  aldeia: ['“São valentes, mas brigam cada um por si. Nós lutamos juntos. Tomem aquela praça!”', '“Vélites à frente, escudos firmes atrás. Quando eles descerem, a cavalaria fecha a porta.”'],
};
// Tropas de cada cenário, para criar só os modelos que ele usa.
const army = () => (war ? war.battle.armies : scenario === 'aldeia' ? Sim.villageArmies(scale) : Sim.defaultArmies(scale, mercs)).map(u => u.type);
async function begin() {
  held = late = false; await view.need(army(), (n, all) => step('Reunindo as tropas', n / all)); loaded();
  sel.clear(); groups.clear(); view.reset(); snap = null; playing = true; $('modal').className = ''; orderKey = 'x'; $('log').innerHTML = '';
  const cottage = war ? war.battle.village : scenario === 'aldeia';
  if (war) post({ m: 'init', armies: war.battle.armies, setup: { scale: 120, seed: (Math.random() * 1e9) | 0, instant, player: 0, scene: cottage ? 'aldeia' : 'campo', level: war.level } }); else post({ m: 'init', setup: { scale: scenario === 'aldeia' ? Math.round(scale * 1.35) : scale, seed: Number(params.get('semente')) || (Math.random() * 1e9) | 0, instant, player: 0, scene: scenario, level: scenario === 'aldeia' ? undefined : rigor, mercs: scenario === 'campo' && mercs } }); setSpeed(1); view.setVillage(cottage);
  document.documentElement.style.setProperty('--pun', !war && cottage ? '#c0a45e' : '#9a62c4'); $('speech').hidden = false; $('speech').textContent = war ? SPEECH.guerra[(Math.random() * SPEECH.guerra.length) | 0] : SPEECH[scenario][(Math.random() * SPEECH[scenario].length) | 0];
  view.target.set(0, 0, -130); view.yaw = 0; view.pitch = 0.42; view.dist = 105; view.pitch = 0.36;
  const wait = setInterval(() => { if (snap) { clearInterval(wait); buildCards(); refresh(); } }, 30);
  attackMode = runMode = false; say('Posicione as tropas com o mouse e clique em Iniciar batalha.');
}
// Menu durante a batalha: tudo para até o jogador voltar. Sair pede confirmação, para não perder a batalha por engano.
let held = false, late = false, wasPaused = false;
function pauseMenu() {
  if (!playing || !snap || (snap.over && !snap.pursue)) return; held = true; wasPaused = paused; if (!paused) setSpeed(0); playing = false; cancel(); keys.clear(); release();
  const m = $('modal'); m.className = 'show';
  m.innerHTML = `<div class="sheet small"><h1>Batalha em pausa</h1><div class="row"><button class="go" id="resume">Continuar a batalha</button></div>
  <h2>Cursor</h2><div class="row" data-opt="confine"><button data-v="1">Preso à tela do jogo</button><button data-v="0">Livre</button></div>
  <h2>Bordas laterais da tela</h2><div class="row" data-opt="edge"><button data-v="1">Girar a câmera</button><button data-v="0">Deslizar o mapa</button></div>
  <h2>Gráficos</h2><div class="row" data-opt="gfx"><button data-v="1">Detalhados</button><button data-v="0">Leves</button></div>
  <h2>Sair desta batalha</h2><div class="row" id="leave"><button data-go="again">Recomeçar a batalha</button><button data-go="menu">${war ? 'Bater em retirada' : 'Voltar ao menu inicial'}</button></div><p id="sure">${war ? 'A retirada conta como derrota, mas salva parte dos homens.' : 'No menu inicial você muda o cenário, a dificuldade, os mercenários e o tamanho.'}</p></div>`;
  options(m); $('resume').onclick = resume; $('resume').focus();
  m.querySelectorAll<HTMLButtonElement>('#leave button').forEach(b => (b.onclick = () => {
    const again = b.dataset.go === 'again'; $('sure').textContent = war && again ? 'A batalha volta ao começo, com as tropas inteiras.' : 'A batalha atual será perdida.';
    $('leave').innerHTML = `<button id="yes">${again ? 'Sim, recomeçar' : war ? 'Sim, bater em retirada' : 'Sim, voltar ao menu'}</button><button id="no">Não, continuar a batalha</button>`;
    $('yes').onclick = () => { held = late = false; if (again) begin().then(grab); else if (war) backToMap(snap!.units, 1); else menu(); }; $('no').onclick = resume; $('no').focus();
  }));
}
function resume() {
  if (!held) return; held = false; playing = true; $('modal').className = ''; if (!wasPaused) setSpeed(0); grab(); if (late) { late = false; result(); }
}
function options(m: HTMLElement) {
  const opts: Record<string, [() => boolean, (v: boolean) => void]> = { confine: [() => confine, v => (confine = v)], edge: [() => edgeTurn, v => (edgeTurn = v)], gfx: [() => !view.light, v => (view.light = !v)] };
  m.querySelectorAll<HTMLElement>('[data-opt]').forEach(row => { const [get, set] = opts[row.dataset.opt!], bs = [...row.querySelectorAll('button')], paint = () => bs.forEach(b => b.classList.toggle('on', (b.dataset.v === '1') === get())); bs.forEach(b => (b.onclick = () => { set(b.dataset.v === '1'); paint(); })); paint(); });
}
const resumable = () => { try { const q = JSON.parse(localStorage.getItem('laurels-campanha') ?? 'null'); return q?.v === 1 && !q.end; } catch { return false; } };
async function openCampaign(anew: boolean) {
  await step('Abrindo a campanha', 0.1); const [{ Campaign, saved, fresh }] = await Promise.all([import('./campaign/screen')]);
  campaign ??= new Campaign({ icon, step, loaded, quit: menu, fight: (battle, lv, done) => { war = { battle, level: lv, done }; void begin().then(grab); } });
  $('modal').className = ''; await campaign.start((anew ? null : saved()) ?? fresh(rigor));
}
function menu() {
  war = null;
  playing = false; release(); const m = $('modal'); m.className = 'show';
  const opt = (v: number, t: string) => `<button data-s="${v}" class="${scale === v ? 'on' : ''}">${t}</button>`;
  m.innerHTML = `<div class="sheet"><h1>LAURELS OF WAR</h1>
  <h2>Campanha</h2><p>Conduza Roma na guerra pela Itália e pela Sicília, a partir de 213 a.C. Vale a dificuldade escolhida abaixo.</p><div class="row" id="camp"><button class="go" data-n="0" ${resumable() ? '' : 'hidden'}>Continuar a campanha</button><button class="go" data-n="1">Nova campanha</button></div><p id="campsure"></p>
  <h1 class="or">Batalha avulsa</h1>
  <h2>Cenário</h2><div class="row" id="scene"><button data-c="aldeia">Assalto à aldeia</button><button data-c="campo">Campo aberto</button></div><p id="about"></p>
  <div id="levels"><h2>Dificuldade</h2><div class="row">${['Fácil', 'Normal', 'Difícil'].map((t, i) => `<button data-l="${i}">${t}</button>`).join('')}</div><p id="levelhint"></p></div>
  <div id="mercbox"><h2>Mercenários</h2><div class="row" id="mercs"><button data-v="0">Só tropas romanas</button><button data-v="1">Contratar hoplitas gregos</button></div><p>Os hoplitas entram no lugar de um batalhão de triários. Só eles formam a falange no seu exército.</p></div>
  <h2>Tamanho da batalha</h2><div class="row" id="size">${opt(70, 'Pequena')}${opt(120, 'Média')}${opt(165, 'Grande')}</div>
  <h2>Comando</h2><div class="row" id="mode"><button data-i="1" class="${instant ? 'on' : ''}">Imediato</button><button data-i="0" class="${instant ? '' : 'on'}">Com mensageiros</button></div><p id="hint"></p>
  <h2>Tela</h2><div class="row" id="screen"><button data-f="1" class="${full ? 'on' : ''}">Tela cheia</button><button data-f="0" class="${full ? '' : 'on'}">Janela</button></div>
  <h2>Cursor</h2><div class="row" data-opt="confine"><button data-v="1">Preso à tela do jogo</button><button data-v="0">Livre</button></div>
  <h2>Bordas laterais da tela</h2><div class="row" data-opt="edge"><button data-v="1">Girar a câmera</button><button data-v="0">Deslizar o mapa</button></div>
  <h2>Gráficos</h2><div class="row" data-opt="gfx"><button data-v="1">Detalhados</button><button data-v="0">Leves</button></div>
  <h2>Controles</h2><div class="keys"><span><kbd>Clique</kbd> selecionar uma unidade</span><span><kbd>Alt</kbd> mostrar tipo, homens e moral de todas</span><span><kbd>Clicar e arrastar</kbd> selecionar várias</span><span><kbd>Clique no inimigo</kbd> atacar, com qualquer botão</span><span><kbd>Direito no chão</kbd> mover; duplo para correr</span><span><kbd>Direito e arrastar</kbd> definir a linha</span><span><kbd>Borda de cima ou de baixo</kbd> avançar e recuar</span><span><kbd>Bordas laterais</kbd> girar em 360º</span><span><kbd>Laterais, no terço de baixo</kbd> deslizar o mapa</span><span><kbd>R</kbd> correr ou marchar</span><span><kbd>K</kbd> fustigar; <kbd>F</kbd> lançar à vontade</span><span><kbd>O</kbd> general reúne as tropas</span><span><kbd>Ctrl e clique</kbd> juntar à seleção</span><span><kbd>L</kbd> ir ao general</span><span><kbd>Esc</kbd> soltar o cursor</span><span><kbd>Roda</kbd> aproximar e afastar</span><span><kbd>Botão do meio</kbd> girar a câmera</span><span><kbd>Clique duplo</kbd> selecionar o mesmo tipo</span><span><kbd>Espaço</kbd> pausar; dá para ordenar parado</span></div>
  <button class="go" id="prep">Preparar o exército</button></div>`;
  const levels = () => { m.querySelectorAll<HTMLElement>('#levels button').forEach(q => q.classList.toggle('on', Number(q.dataset.l) === rigor)); $('levelhint').textContent = ['Inimigo em menor número, com menos moral e defesa. O general dele demora a reagir.', 'Forças parecidas. O inimigo cede mais cedo e demora a perceber seus flancos abertos.', 'Inimigo com força total, em leve vantagem numérica, e um general que explora cada brecha.'][rigor]; }; levels();
  m.querySelectorAll<HTMLButtonElement>('#levels button').forEach(b => (b.onclick = () => { rigor = Number(b.dataset.l) as Level; levels(); }));
  const hire = () => m.querySelectorAll<HTMLButtonElement>('#mercs button').forEach(b => { b.classList.toggle('on', (b.dataset.v === '1') === mercs); b.onclick = () => { mercs = b.dataset.v === '1'; hire(); }; }); hire();
  const about = () => { $('mercbox').hidden = scenario === 'aldeia'; m.querySelectorAll<HTMLElement>('#scene button').forEach(q => q.classList.toggle('on', q.dataset.c === scenario)); const N = scenario === 'aldeia' ? [590, 1000, 1380] : [1700, 2900, 4000]; $('about').textContent = (scenario === 'aldeia' ? 'Ligúria, 238 a.C. Um general, dois batalhões de hastados e um de vélites atacam uma aldeia fictícia. Na praça, os defensores não fogem. Boa para começar.' : 'Um exército consular enfrenta uma força de Cartago em um campo fictício da Apúlia, nas Guerras Púnicas. O general inimigo muda de plano a cada partida.') + ` Homens em campo, conforme o tamanho: cerca de ${N.map(q => q.toLocaleString('pt-BR')).join(', ')}.`; }; about();
  m.querySelectorAll<HTMLButtonElement>('#scene button').forEach(b => (b.onclick = () => { scenario = b.dataset.c as typeof scenario; about(); }));
  m.querySelectorAll<HTMLButtonElement>('#camp button').forEach(b => (b.onclick = () => {
    if (b.dataset.n === '1' && resumable() && !b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Sim, começar outra'; $('campsure').textContent = 'A campanha salva será substituída.'; return; }
    if (full !== !!document.fullscreenElement) void fullscreen(full); void openCampaign(b.dataset.n === '1');
  }));
  options(m);
  const hint = () => ($('hint').textContent = instant ? 'As tropas obedecem na hora, mesmo no meio do combate.' : 'As ordens levam até 5 segundos, conforme a distância do general. Mantenha-o perto da ação.'); hint();
  m.querySelectorAll<HTMLButtonElement>('#size button').forEach(b => (b.onclick = () => { scale = Number(b.dataset.s); m.querySelectorAll('#size button').forEach(q => q.classList.toggle('on', q === b)); }));
  m.querySelectorAll<HTMLButtonElement>('#mode button').forEach(b => (b.onclick = () => { instant = b.dataset.i === '1'; m.querySelectorAll('#mode button').forEach(q => q.classList.toggle('on', q === b)); hint(); }));
  m.querySelectorAll<HTMLButtonElement>('#screen button').forEach(b => (b.onclick = () => { full = b.dataset.f === '1'; m.querySelectorAll('#screen button').forEach(q => q.classList.toggle('on', q === b)); }));
  $('prep').onclick = async () => { const f = full !== !!document.fullscreenElement ? fullscreen(full) : null; await begin(); await f; grab(); };
}
function result() {
  if (held) { late = true; return; } if (!snap?.over || !playing) return; $('speech').hidden = true;
  // Vencida a batalha, dá para encerrar ou caçar quem foge, para que não volte a lutar.
  if (snap.over.winner === 0 && !snap.pursue && snap.units.some(u => u.side === 1 && !u.gone && u.men > 0)) {
    release(); const m = $('modal'), left = snap.units.reduce((a, u) => a + (u.side && !u.gone ? u.men : 0), 0); m.className = 'show';
    m.innerHTML = `<div class="sheet small"><h1>Vitória</h1><p>O campo é seu. Ainda há ${left.toLocaleString('pt-BR')} inimigos em fuga: a cavalaria pode persegui-los.</p><div class="row"><button class="go" id="chase">Perseguir os fugitivos</button><button class="go" id="finish">Encerrar a batalha</button></div></div>`;
    $('chase').onclick = () => { m.className = ''; post({ m: 'pursue' }); say('Persigam! A batalha acaba quando o último inimigo sair do campo.'); grab(); }; $('finish').onclick = report; return;
  }
  report();
}
function backToMap(units: Snapshot['units'], winner: number) { const d = war!.done; war = null; $('modal').className = ''; view.setVillage(false); d(units, winner); }
function report() {
  if (!snap?.over) return; playing = false; release(); const w = snap.over.winner, m = $('modal'); m.className = 'show';
  const plans: Record<string, string> = { cerco: 'cercar suas duas alas', frontal: 'romper o seu centro', altura: 'defender o terreno alto', praca: 'segurar a praça e revidar quem se aproximasse' };
  const slain = snap.units.reduce((a, u) => a + (u.side ? u.initial - u.men - u.fled : 0), 0), ran = snap.units.reduce((a, u) => a + (u.side ? u.fled + (u.routing ? u.men : 0) : 0), 0);
  const rows = snap.units.filter(u => u.side === 0).map(u => `<tr><td>${TYPES[u.type].name}</td><td>${u.initial}</td><td>${u.men}</td><td>${u.fled}</td><td>${u.kills}</td></tr>`).join('');
  m.innerHTML = `<div class="sheet"><h1>${w === 0 ? 'Vitória' : 'Derrota'}</h1><p>O plano do inimigo era ${plans[snap.plan ?? 'frontal']}. O inimigo perdeu ${slain.toLocaleString('pt-BR')} homens e ${ran.toLocaleString('pt-BR')} fugiram.</p><table><tr><th>Unidade</th><th>Início</th><th>Em campo</th><th>Fugiram</th><th>Baixas feitas</th></tr>${rows}</table><button class="go">${war ? 'Voltar ao mapa' : 'Nova batalha'}</button></div>`;
  const units = snap.units; m.querySelector<HTMLButtonElement>('.go')!.onclick = () => (war ? backToMap(units, w) : menu());
}

// ---------- Laço principal ----------
let last = performance.now(), ui = 0, hov = 0, frames = 0, tf = last, level = 1, slow = 0;
view.engine.runRenderLoop(() => {
  if (campaign?.open) { last = performance.now(); return; } // o mapa cobre a tela: a batalha não precisa ser desenhada
  const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now;
  moveCamera(dt); drawCursor(); view.frame(dt); drawOverlay(dt); frames++;
  if (now - hov > 90) { hov = now; hovering(); }
  if (now - ui > 200) { ui = now; refresh(); drawMap(); }
  if (now - tf > 1000) {
    const fps = (frames * 1000) / (now - tf); frames = 0; tf = now;
    // Resolução adaptativa: protege a fluidez em vídeo integrado.
    if (!params.has('fixo') && document.visibilityState === 'visible') { slow = fps < 50 ? slow + 1 : fps > 57 ? slow - 0.34 : slow * 0.6; const top = view.light ? 2 : 1.6; if (slow >= 3 && level < top) { level = Math.min(top, level * 1.15); slow = 0; } else if (slow <= -5 && level > 1) { level = Math.max(1, level / 1.15); slow = 0; } }
    // Acompanha a escala do Windows, para a imagem sair nítida.
    const want = level / Math.min(devicePixelRatio, 1.25); if (Math.abs(view.engine.getHardwareScalingLevel() - want) > 0.001) view.engine.setHardwareScalingLevel(want);
    (window as any).__perf = { fps, sim: snap?.cost ?? 0, drawn: view.drawn, level };
    $('perf').textContent = `${fps.toFixed(0)} quadros/s · simulação ${(snap?.cost ?? 0).toFixed(1)} ms · resolução ${Math.round(100 / level)}%`;
  }
});
(window as any).__game = { campaign: () => campaign, height, view, cmd, post, begin, mouse, locked: () => locked, snap: () => snap, sel, setSpeed };
post({ m: 'init', setup: { scale: 70, seed: 5, instant: true, player: 0 } });
view.dist = 70; view.pitch = 0.2; view.target.set(0, 0, -160); menu(); loaded();
// O resto das tropas é criado aos poucos, com o menu já aberto.
const rest = () => new Promise<void>(r => setTimeout(r, 60)); rest().then(() => view.need(Object.keys(TYPES), rest));
