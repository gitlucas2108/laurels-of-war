// Tela da campanha: mapa, câmera, seleção, painéis e o encadeamento do turno.
import './campaign.css';
import { TYPES, type Level } from '../sim/sim';
import { CITIES, CITY_AT, COST, H, REGION, W, cx, cy, pathTo, type Reach, type Side } from './land';
import { PX, TINT, chart, landPath, make, townArt } from './chart';
import { outcome, stage, type Battle } from './field';
import * as R from './world';

export interface Host { icon: (type: string) => string; fight: (b: Battle, level: Level, done: (units: { side: number; type: string; men: number; fled: number }[], winner: number) => void) => void; quit: () => void; step: (text: string, part: number) => Promise<void>; loaded: () => void }
const SAVE = 'laurels-campanha';
export const saved = () => { try { const w = JSON.parse(localStorage.getItem(SAVE) ?? 'null') as R.World | null; return w?.v === 1 && !w.end ? w : null; } catch { return null; } };
const num = (v: number) => Math.round(v).toLocaleString('pt-BR'), at = (c: number): [number, number] => [cx(c) + 0.5, cy(c) + 0.5];

export class Campaign {
  open = false; w!: R.World;
  private el = document.createElement('div'); private cv = document.createElement('canvas'); private g = this.cv.getContext('2d', { alpha: false })!; private map!: HTMLCanvasElement; private land!: Path2D; private art = new Map<string, HTMLCanvasElement>(); private tint = make(W, H); private range = make(W, H);
  // Mapa já com territórios e alcance, em dois tamanhos: mover a câmera só copia uma imagem pronta.
  private base = make(W * PX, H * PX); private small = make((W * PX) / 2, (H * PX) / 2);
  private cam = { x: 60, y: 60, z: 14 }; private army = -1; private town = -1; private reach: Reach | null = null; private hover = -1; private mouse = { x: 0, y: 0, on: false }; private drag: { x: number; y: number; cx: number; cy: number; moved: boolean; b: number } | null = null; private keys = new Set<string>();
  private walk: { id: number; path: number[]; t: number; end: () => void } | null = null; private dirty = true; private last = 0; private acting = false; private bar!: HTMLElement; private side!: HTMLElement; private news!: HTMLElement; private tag!: HTMLElement; private turn!: HTMLButtonElement;

  constructor(private host: Host) {
    this.el.id = 'campaign'; this.el.hidden = true; this.el.append(this.cv);
    this.el.insertAdjacentHTML('beforeend', '<div class="bar"></div><div class="side"></div><div class="panel news" hidden></div><div class="tag" hidden></div><div class="turn"><button data-do="menu">☰ Menu</button><button data-do="next" title="Próximo exército que ainda pode marchar (N)">Próximo exército</button><button class="go" data-do="end" title="Enter">Encerrar turno</button></div>');
    const q = (s: string) => this.el.querySelector<HTMLElement>(s)!; this.bar = q('.bar'); this.side = q('.side'); this.news = q('.news'); this.tag = q('.tag'); this.turn = q('.go') as HTMLButtonElement; document.body.append(this.el);
    this.el.addEventListener('click', e => { const b = (e.target as Element).closest<HTMLElement>('[data-do]'); if (b && !b.closest('.ask')) { b.blur(); this.act(b.dataset.do!, b.dataset); } });
    this.input(); new ResizeObserver(() => this.fit()).observe(this.el);
  }
  async start(w: R.World) {
    this.w = w; await this.host.step('Desenhando o mapa', 0.3); if (!this.map) { this.land = landPath(); this.map = chart(this.land); for (const k of ['aldeia', 'cidade', 'grande'] as const) for (const g of [0, 1]) this.art.set(k + g, townArt(k, !!g)); }
    this.army = this.town = -1; this.reach = null; this.walk = null; this.acting = false; this.show(); this.host.loaded(); const m = w.armies.find(a => a.owner === 'roma'); if (m) this.look(m.cell); this.save();
    if (w.turn === 0 && !w.busy && !w.clash) this.intro(); else void this.play();
  }
  private show() { this.open = true; this.el.hidden = false; this.el.querySelector('.ask')?.remove(); this.keys.clear(); this.fit(); this.paint(); this.panels(); this.last = performance.now(); requestAnimationFrame(this.frame); }
  hide() { this.open = false; this.el.hidden = true; this.keys.clear(); }
  private save() { try { localStorage.setItem(SAVE, JSON.stringify(this.w)); } catch { /* sem armazenamento, a campanha vale só nesta sessão */ } }

  // ---------- Câmera e desenho ----------
  private fit() { const d = Math.min(2, devicePixelRatio || 1), r = this.el.getBoundingClientRect(); if (!r.width) return; this.cv.width = r.width * d; this.cv.height = r.height * d; this.clamp(); }
  private clamp() { const c = this.cam, w = innerWidth, h = innerHeight; c.z = Math.max(Math.max(w / W, h / H), Math.min(34, c.z)); c.x = Math.max(w / 2 / c.z, Math.min(W - w / 2 / c.z, c.x)); c.y = Math.max(h / 2 / c.z, Math.min(H - h / 2 / c.z, c.y)); this.dirty = true; }
  look(cell: number) { [this.cam.x, this.cam.y] = at(cell); this.clamp(); }
  private toMap(x: number, y: number) { return [(x - innerWidth / 2) / this.cam.z + this.cam.x, (y - innerHeight / 2) / this.cam.z + this.cam.y]; }
  // Exércitos têm prioridade; a cidade aceita clique em toda a sua figura.
  private pick(x: number, y: number) {
    const [X, Y] = this.toMap(x, y), k = Math.max(1, 15 / this.cam.z), c = Math.floor(Y) * W + Math.floor(X); let army: R.Army | undefined, best = 1.7 * k;
    for (const a of this.w.armies) { if (a.owner !== 'roma' && !R.seen(this.w, a.cell)) continue; const [ax, ay] = this.stand(a.cell), d = Math.hypot(ax - X, (ay - 1.1 * k - Y) * 0.8); if (d < best) { best = d; army = a; } }
    let town = -1, bt = 2.6; CITY_AT.forEach((q, i) => { const [tx, ty] = at(q), d = Math.hypot(tx - X, (ty - Y) * 1.2); if (d < bt) { bt = d; town = i; } });
    return { cell: X >= 0 && Y >= 0 && X < W && Y < H ? c : -1, army, town };
  }
  // Um exército dentro da cidade aparece ao lado dela.
  private stand(cell: number): [number, number] { const [x, y] = at(cell); return R.cityAt(cell) >= 0 ? [x + 3.4, y + 0.7] : [x, y]; }
  private paint() {
    // Território: a cor de cada lado, suave, só sobre a terra.
    const im = this.tint.createImageData(W, H), hex = (s: string) => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16));
    for (let c = 0; c < W * H; c++) { let r = REGION[c]; if (r < 0) for (const d of [1, -1, W, -W, W + 1, W - 1, -W - 1, -W + 1]) if (REGION[c + d] >= 0) { r = REGION[c + d]; break; } if (r < 0) continue; const o = this.w.towns[r].owner, edge = [1, -1, W, -W].some(d => REGION[c + d] >= 0 && this.w.towns[REGION[c + d]].owner !== o), k = hex(TINT[o]); im.data.set([k[0], k[1], k[2], edge ? 120 : 40], c * 4); }
    this.tint.putImageData(im, 0, 0);
    const a = this.army >= 0 ? R.byId(this.w, this.army) : undefined; this.reach = a && a.owner === 'roma' ? R.reach(this.w, a, Infinity) : null; const m = this.range.createImageData(W, H);
    if (a && this.reach && a.mp > 0) for (let c = 0; c < W * H; c++) if (this.reach.cost[c] <= a.mp) m.data.set([120, 235, 110, 78], c * 4); this.range.putImageData(m, 0, 0);
    const b = this.base; b.drawImage(this.map, 0, 0); b.save(); b.clip(this.land); b.scale(PX, PX); b.imageSmoothingQuality = 'high'; b.drawImage(this.tint.canvas, 0, 0); b.drawImage(this.range.canvas, 0, 0); b.restore(); this.small.drawImage(b.canvas, 0, 0, this.small.canvas.width, this.small.canvas.height); this.dirty = true;
  }
  private frame = (now: number) => {
    if (!this.open) return; requestAnimationFrame(this.frame); const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now; this.pan(dt);
    if (this.walk) { this.walk.t += dt * 34; this.dirty = true; if (this.walk.t >= this.walk.path.length - 1) { const f = this.walk.end; this.walk = null; f(); } }
    if (this.dirty) { this.dirty = false; this.draw(); }
  };
  private pan(dt: number) {
    let x = 0, y = 0; const k = this.keys, m = this.mouse; if (k.has('ARROWLEFT') || k.has('A')) x--; if (k.has('ARROWRIGHT') || k.has('D')) x++; if (k.has('ARROWUP') || k.has('W')) y--; if (k.has('ARROWDOWN') || k.has('S')) y++;
    if (m.on && !this.drag && document.hasFocus() && !this.el.querySelector('.ask')) { if (m.x < 4) x--; if (m.x > innerWidth - 5) x++; if (m.y < 4) y--; if (m.y > innerHeight - 5) y++; }
    if (x || y) { const s = (900 / this.cam.z) * dt; this.cam.x += x * s; this.cam.y += y * s; this.clamp(); }
  }
  private draw() {
    const g = this.g, d = this.cv.width / innerWidth, { x, y, z } = this.cam, w = this.w; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#173f52'; g.fillRect(0, 0, this.cv.width, this.cv.height);
    const base = () => g.setTransform(z * d, 0, 0, z * d, (innerWidth / 2 - x * z) * d, (innerHeight / 2 - y * z) * d); base(); g.drawImage((z * d < PX * 0.6 ? this.small : this.base).canvas, 0, 0, W, H);
    const a = this.army >= 0 ? R.byId(w, this.army) : undefined; if (a?.owner === 'roma' && !this.walk) this.route(g, a);
    const s = Math.max(1, 13 / z), big = s * 1.4, order = [...CITIES.keys()].sort((p, q) => cy(CITY_AT[p]) - cy(CITY_AT[q]));
    for (const i of order) this.city(g, i, s);
    for (const b of [...w.armies].sort((p, q) => p.cell - q.cell)) { if (b.owner !== 'roma' && !R.seen(w, b.cell) && this.walk?.id !== b.id) continue; this.stack(g, b, big); }
    for (const i of order) { const [X, Y] = at(CITY_AT[i]), c = CITIES[i]; this.label(g, c.name, X, Y + (c.big ? 2.6 : 2.15) * s, (c.big ? 1.08 : 0.88) * s, this.town === i ? '#c8ff9a' : undefined); }
  }
  private route(g: CanvasRenderingContext2D, a: R.Army) {
    const to = this.hover >= 0 && !this.acting ? this.hover : a.goal; if (to < 0 || !this.reach || to === a.cell) return; const p = pathTo(this.reach, to); if (p.length < 2) return; const foe = R.foeAt(this.w, 'roma', to);
    for (let i = 1; i < p.length; i++) { const [X, Y] = at(p[i]), ok = this.reach.cost[p[i]] <= a.mp; g.fillStyle = foe ? '#ff7a5c' : ok ? '#eaffd8' : 'rgba(255,240,205,.55)'; g.strokeStyle = 'rgba(20,14,8,.7)'; g.lineWidth = 0.08; g.beginPath(); g.arc(X, Y, i === p.length - 1 ? 0.5 : 0.2, 0, 7); g.fill(); g.stroke(); }
  }
  private label(g: CanvasRenderingContext2D, t: string, x: number, y: number, size: number, col = '#fff6e0') { g.font = `600 ${size}px Georgia, serif`; g.textAlign = 'center'; g.lineJoin = 'round'; g.strokeStyle = 'rgba(24,16,8,.85)'; g.lineWidth = size * 0.26; g.strokeText(t, x, y); g.fillStyle = col; g.fillText(t, x, y); }
  private city(g: CanvasRenderingContext2D, i: number, s: number) {
    const c = CITIES[i], t = this.w.towns[i], [x, y] = at(CITY_AT[i]), k = (c.big ? 7 : 5.8) * s, art = this.art.get((c.village ? 'aldeia' : c.big ? 'grande' : 'cidade') + (c.greek ? 1 : 0))!;
    if (this.town === i) { g.strokeStyle = '#7dff6a'; g.lineWidth = 0.16 * s; g.beginPath(); g.ellipse(x, y, k * 0.44, k * 0.25, 0, 0, 7); g.stroke(); } g.drawImage(art, x - k / 2, y - k * 0.6, k, k);
    g.fillStyle = '#3a2917'; g.fillRect(x - 0.05 * s, y - k * 0.52, 0.1 * s, k * 0.32); g.fillStyle = TINT[t.owner]; g.beginPath(); g.moveTo(x, y - k * 0.52); g.lineTo(x + 1.25 * s, y - k * 0.52 + 0.3 * s); g.lineTo(x, y - k * 0.52 + 0.75 * s); g.fill();
    if (t.queue.length && t.owner === 'roma') this.label(g, '+' + t.queue.length, x - k * 0.42, y - k * 0.2, 0.8 * s, '#c8ff9a');
  }
  private stack(g: CanvasRenderingContext2D, a: R.Army, s: number) {
    let [x, y] = this.stand(a.cell); const m = this.walk; if (m && m.id === a.id) { const i = Math.min(m.path.length - 2, m.t | 0), f = Math.min(1, m.t - i), [x0, y0] = at(m.path[i]), [x1, y1] = at(m.path[i + 1]); x = x0 + (x1 - x0) * f; y = y0 + (y1 - y0) * f; }
    const sel = this.army === a.id, col = TINT[a.owner], sick = R.count(a.troops) / a.troops.reduce((v, u) => v + R.full(u.t), 0);
    g.fillStyle = 'rgba(14,9,5,.45)'; g.beginPath(); g.ellipse(x + 0.2 * s, y + 0.12 * s, 1.3 * s, 0.55 * s, 0, 0, 7); g.fill(); g.fillStyle = sel ? '#7dff6a' : '#2a1d12'; g.beginPath(); g.ellipse(x, y, 1.18 * s, 0.52 * s, 0, 0, 7); g.fill(); g.fillStyle = col; g.beginPath(); g.ellipse(x, y - 0.06 * s, 1 * s, 0.42 * s, 0, 0, 7); g.fill();
    // Soldados de escudo em torno do estandarte.
    for (const [dx, dy] of [[-0.62, -0.12], [0.62, -0.12], [0, 0.12]]) { const X = x + dx * s, Y = y + dy * s; g.fillStyle = '#d6a27c'; g.beginPath(); g.arc(X, Y - 1.02 * s, 0.17 * s, 0, 7); g.fill(); g.fillStyle = '#c69a4c'; g.beginPath(); g.arc(X, Y - 1.08 * s, 0.19 * s, Math.PI, 0); g.fill(); g.fillStyle = '#8d8f92'; g.fillRect(X - 0.17 * s, Y - 0.86 * s, 0.34 * s, 0.6 * s); g.fillStyle = col; g.strokeStyle = '#f0d58c'; g.lineWidth = 0.05 * s; g.beginPath(); if (a.owner === 'roma') g.roundRect(X - 0.23 * s, Y - 0.8 * s, 0.46 * s, 0.7 * s, 0.12 * s); else g.arc(X, Y - 0.48 * s, 0.29 * s, 0, 7); g.fill(); g.stroke(); }
    const top = y - 3.15 * s; g.fillStyle = '#4a321c'; g.fillRect(x - 0.05 * s, top, 0.1 * s, 2.6 * s); g.fillRect(x - 0.62 * s, top + 0.16 * s, 1.24 * s, 0.09 * s); g.fillStyle = col; g.strokeStyle = '#f0d58c'; g.lineWidth = 0.06 * s; g.beginPath(); g.moveTo(x - 0.52 * s, top + 0.24 * s); g.lineTo(x + 0.52 * s, top + 0.24 * s); g.lineTo(x + 0.52 * s, top + 1.2 * s); g.lineTo(x, top + 1.46 * s); g.lineTo(x - 0.52 * s, top + 1.2 * s); g.closePath(); g.fill(); g.stroke();
    this.label(g, String(a.troops.length), x, top + 1.02 * s, 0.72 * s); g.fillStyle = '#e8c06a'; g.beginPath(); g.arc(x, top, 0.15 * s, 0, 7); g.fill();
    g.fillStyle = 'rgba(16,10,6,.8)'; g.fillRect(x - 0.8 * s, y + 0.6 * s, 1.6 * s, 0.2 * s); g.fillStyle = sick > 0.6 ? '#84b862' : sick > 0.35 ? '#e0b04c' : '#d8593f'; g.fillRect(x - 0.8 * s, y + 0.6 * s, 1.6 * s * sick, 0.2 * s);
    if (a.owner === 'roma' && a.mp > 6 && !sel && !this.acting) { g.fillStyle = '#7dff6a'; g.beginPath(); g.arc(x + 0.98 * s, y + 0.7 * s, 0.16 * s, 0, 7); g.fill(); }
  }

  // ---------- Entrada ----------
  private input() {
    const cv = this.cv; cv.addEventListener('contextmenu', e => e.preventDefault()); this.el.addEventListener('contextmenu', e => e.preventDefault());
    window.addEventListener('pointermove', e => {
      if (!this.open) return; this.mouse = { x: e.clientX, y: e.clientY, on: true }; const d = this.drag;
      if (d) { if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 5) d.moved = true; if (d.moved && d.b !== 2) { this.cam.x = d.cx - (e.clientX - d.x) / this.cam.z; this.cam.y = d.cy - (e.clientY - d.y) / this.cam.z; this.clamp(); } }
      if (e.target === cv && !d?.moved) this.over(e.clientX, e.clientY); else { this.tag.hidden = true; if (this.hover >= 0) { this.hover = -1; this.dirty = true; } }
    });
    document.documentElement.addEventListener('pointerleave', () => (this.mouse.on = false));
    cv.addEventListener('pointerdown', e => { e.preventDefault(); (document.activeElement as HTMLElement | null)?.blur?.(); this.drag = { x: e.clientX, y: e.clientY, cx: this.cam.x, cy: this.cam.y, moved: false, b: e.button }; try { cv.setPointerCapture(e.pointerId); } catch { /* sem captura */ } });
    cv.addEventListener('pointercancel', () => (this.drag = null));
    cv.addEventListener('pointerup', e => {
      const d = this.drag; this.drag = null; if (!d || d.moved || this.acting) return; const p = this.pick(e.clientX, e.clientY), a = this.army >= 0 ? R.byId(this.w, this.army) : undefined, mine = a?.owner === 'roma';
      const foe = p.army && p.army.owner !== 'roma' ? p.army.cell : p.town >= 0 && this.w.towns[p.town].owner !== 'roma' ? CITY_AT[p.town] : -1;
      if (e.button === 2) { if (mine) this.command(a!, foe >= 0 ? foe : p.army && p.army.id !== a!.id ? p.army.cell : p.town >= 0 ? CITY_AT[p.town] : p.cell); return; }
      if (e.button) return; if (mine && foe >= 0 && this.reach!.cost[foe] <= a!.mp) { this.command(a!, foe); return; }
      if (p.army && !(this.army === p.army.id && p.town >= 0)) { this.army = p.army.id; this.town = R.cityAt(p.army.cell); if (this.town >= 0 && this.w.towns[this.town].owner !== p.army.owner) this.town = -1; } else { this.army = -1; this.town = p.town; const b = p.town >= 0 ? R.armyAt(this.w, CITY_AT[p.town]) : undefined; if (b?.owner === 'roma' && !p.army) this.army = b.id; }
      this.paint(); this.panels();
    });
    cv.addEventListener('wheel', e => { e.preventDefault(); const [X, Y] = this.toMap(e.clientX, e.clientY); this.cam.z *= Math.exp(-Math.max(-240, Math.min(240, e.deltaY)) * 0.0012); this.clamp(); const [x, y] = this.toMap(e.clientX, e.clientY); this.cam.x += X - x; this.cam.y += Y - y; this.clamp(); }, { passive: false });
    window.addEventListener('keydown', e => {
      if (!this.open) return; const k = e.key.toUpperCase(); if (this.el.querySelector('.ask')) { if (k === 'ESCAPE') this.el.querySelector<HTMLElement>('.ask [data-esc]')?.click(); return; } this.keys.add(k); if (k.startsWith('ARROW')) e.preventDefault(); if (e.repeat || e.ctrlKey) return;
      if (k === 'ENTER' && !(document.activeElement instanceof HTMLButtonElement)) this.act('end', {}); else if (k === 'N') this.act('next', {}); else if (k === 'ESCAPE') { if (this.army >= 0 || this.town >= 0) { this.army = this.town = -1; this.paint(); this.panels(); } else this.act('menu', {}); }
    });
    window.addEventListener('keyup', e => this.keys.delete(e.key.toUpperCase())); window.addEventListener('blur', () => { this.keys.clear(); this.mouse.on = false; });
  }
  private over(x: number, y: number) {
    const p = this.pick(x, y), w = this.w, a = this.army >= 0 ? R.byId(w, this.army) : undefined, mine = a?.owner === 'roma' ? a : undefined; let cell = p.cell, h = '';
    const say = (l: R.Troop[]) => `${l.length} tropas, ${num(R.count(l))} homens`;
    if (p.army) { cell = p.army.cell; h = `<b>${p.army.leader}</b><br><span class="dim">${R.NAME[p.army.owner]} · ${say(p.army.troops)}</span>`; }
    else if (p.town >= 0) { const t = w.towns[p.town]; cell = CITY_AT[p.town]; h = `<b>${CITIES[p.town].name}</b><br><span class="dim">${R.NAME[t.owner]} · ${t.owner === 'roma' || R.seen(w, cell) ? 'guarnição de ' + say(t.garrison) : 'guarnição desconhecida'}</span>`; }
    if (mine && cell >= 0 && COST[cell] && cell !== mine.cell) { const d = this.reach!.cost[cell], foe = R.foeAt(w, 'roma', cell); if (d === Infinity) h += `${h ? '<br>' : ''}Sem caminho por terra.`; else { const n = d <= mine.mp ? 0 : Math.ceil((d - mine.mp) / R.MARCH); h += `${h ? '<br>' : ''}${foe ? `${n ? `A ${n} ${n > 1 ? 'turnos' : 'turno'} de marcha` : 'Clique para atacar'}. ${this.edge(R.odds(w, { ...foe, army: mine.id }))}` : n ? `Chega em ${n + 1} turnos.` : p.army ? 'Botão direito: juntar os exércitos.' : p.town >= 0 ? 'Botão direito: entrar na cidade.' : ''}`; } }
    const v = mine && cell >= 0 && COST[cell] ? cell : -1; if (v !== this.hover) { this.hover = v; this.dirty = true; }
    this.tag.hidden = !h; if (h) { this.tag.innerHTML = h; this.tag.style.left = Math.min(innerWidth - 310, x + 18) + 'px'; this.tag.style.top = Math.min(innerHeight - 110, y + 16) + 'px'; } this.cv.style.cursor = p.army || p.town >= 0 ? 'pointer' : 'default';
  }
  private edge(r: number) { return r > 1.6 ? 'Grande vantagem sua.' : r > 1.15 ? 'Vantagem sua.' : r > 0.87 ? 'Forças equilibradas.' : r > 0.62 ? 'Vantagem do inimigo.' : 'Grande vantagem do inimigo.'; }
  private async command(a: R.Army, to: number) {
    if (this.acting || to < 0) return; const m = R.order(this.w, a, to); if (!m) return; this.hover = -1; this.tag.hidden = true; if (!R.byId(this.w, a.id)) this.army = R.armyAt(this.w, to)?.id ?? -1; await this.march(m); this.town = R.homeOf(this.w, R.byId(this.w, this.army) ?? a); this.paint(); this.panels(); this.save(); if (this.w.clash) await this.clash(); else this.finish();
  }
  private march(m: R.Move) { return new Promise<void>(r => { if (m.path.length < 2 || !R.byId(this.w, m.army)) return r(); this.acting = true; this.walk = { id: m.army, path: m.path, t: 0, end: () => { this.acting = false; r(); } }; this.dirty = true; }); }

  // ---------- Painéis ----------
  private card(u: R.Troop, data = '') { const d = TYPES[u.t], k = u.men / R.full(u.t); return `<button class="troop${d.general ? ' boss' : ''}" ${data || 'tabindex="-1"'} title="${d.name}: ${u.men} de ${R.full(u.t)} homens. ${d.note}">${this.host.icon(u.t)}<small>${d.general ? 'General' : d.name.split(' ')[0]}</small><span>${u.men}</span><i><u style="width:${Math.round(k * 100)}%;background:${k > 0.6 ? '#84b862' : k > 0.35 ? '#e0b04c' : '#d8593f'}"></u></i></button>`; }
  private panels() {
    const w = this.w, inc = R.income(w, 'roma'), pay = R.wages(w, 'roma'), n = w.towns.filter(t => t.owner === 'roma').length;
    this.bar.innerHTML = `<b>${R.season(w)}</b><span>${num(w.money.roma)} moedas <small>(${inc - pay >= 0 ? '+' : ''}${num(inc - pay)} por turno)</small></span><span>${n} de ${CITIES.length} cidades</span>`; this.turn.disabled = this.acting; this.turn.textContent = this.acting ? 'Turno dos adversários' : 'Encerrar turno';
    const a = this.army >= 0 ? R.byId(w, this.army) : undefined, i = this.town, old = this.side.querySelector('.panel')?.scrollTop ?? 0; let h = '';
    if (a) { const mine = a.owner === 'roma', home = mine && R.homeOf(w, a) >= 0; h += `<div class="panel"><h2>${a.leader}</h2><p>${R.NAME[a.owner]} · ${num(R.count(a.troops))} homens${mine ? ` · marcha ${Math.max(0, Math.round((a.mp / R.MARCH) * 100))}%` : ''}</p><div class="troops">${a.troops.map((u, k) => this.card(u, home && k ? `data-do="leave" data-k="${k}"` : '')).join('')}</div>${mine ? `<p>${home ? 'Clique em uma tropa para deixá-la na cidade.' : 'Botão direito no mapa: marchar ou atacar.'} Soldo: ${num(a.troops.reduce((v, u) => v + R.upkeep(u.t), 0))} por turno.</p>` : ''}</div>`; }
    if (i >= 0) {
      const t = w.towns[i], c = CITIES[i], mine = t.owner === 'roma', known = mine || R.seen(w, CITY_AT[i]), here = a && R.homeOf(w, a) === i;
      h += `<div class="panel"><h2>${c.name}</h2><p>${R.NAME[t.owner]} · ${c.village ? 'aldeia' : c.big ? 'cidade grande' : 'cidade'} · renda ${num(c.rent * (t.unrest ? 0.4 : 1))}${t.unrest ? ` (abalada por mais ${t.unrest} ${t.unrest > 1 ? 'turnos' : 'turno'})` : ''}</p>${i === 0 ? '<p>Se Roma cair, a campanha termina.</p>' : ''}<h3>Guarnição</h3>${known ? `<div class="troops">${t.garrison.map((u, k) => this.card(u, here ? `data-do="join" data-k="${k}"` : '')).join('')}</div>${t.garrison.length ? '' : '<p>Sem defensores.</p>'}` : '<p>Desconhecida. Aproxime um exército.</p>'}`;
      if (mine) {
        h += `${here && t.garrison.length ? '<p>Clique em uma tropa para levá-la com o exército.</p>' : ''}${a && here ? '' : `<button data-do="muster" ${w.money.roma < R.PRICE.consul ? 'disabled' : ''}>Formar um exército aqui (${R.PRICE.consul})</button>`}<h3>Em treino, prontas no próximo turno (${t.queue.length} de ${R.slots(i)})</h3>${t.queue.length ? `<div class="troops">${t.queue.map((q, k) => this.card({ t: q, men: R.full(q) }, `data-do="cancel" data-k="${k}"`)).join('')}</div>` : ''}<h3>Recrutar</h3>${R.offers(w, i).map(q => `<button class="hire" data-do="hire" data-t="${q}" title="${TYPES[q].note}" ${w.money.roma < R.PRICE[q] || t.queue.length >= R.slots(i) ? 'disabled' : ''}><span>${TYPES[q].name}</span><em>${R.PRICE[q]}</em></button>`).join('')}`;
      }
      h += '</div>';
    }
    this.side.innerHTML = h; const p = this.side.querySelector('.panel'); if (p) p.scrollTop = old;
    const list = w.news.slice(-7); this.news.hidden = !list.length; this.news.innerHTML = `<h2>Notícias</h2>${list.map((e, k) => `<button data-do="see" data-k="${e.cell}">${e.text}</button>`).join('')}`; this.dirty = true;
  }
  private act(what: string, d: DOMStringMap) {
    const w = this.w, a = this.army >= 0 ? R.byId(w, this.army) : undefined, k = Number(d.k); if (what === 'see') { if (k >= 0) this.look(k); return; } if (this.acting) return;
    if (what === 'end') { void this.endTurn(); return; } if (what === 'menu') { this.menu(); return; }
    if (what === 'next') { const l = w.armies.filter(q => q.owner === 'roma' && q.mp > 6 && q.goal < 0); if (!l.length) return; const q = l[(l.findIndex(v => v.id === this.army) + 1) % l.length]; this.army = q.id; this.town = R.homeOf(w, q); this.look(q.cell); }
    else if (what === 'leave' && a) R.toGarrison(w, a, k); else if (what === 'join' && a) R.toArmy(w, a, k); else if (what === 'hire') R.recruit(w, this.town, d.t!); else if (what === 'cancel') R.cancel(w, this.town, k); else if (what === 'muster') { const m = R.muster(w, this.town); if (m) this.army = m.id; }
    this.paint(); this.panels(); this.save();
  }
  private ask(html: string, buttons: [string, string, string?][]) {
    return new Promise<string>(r => { this.el.querySelector('.ask')?.remove(); this.tag.hidden = true; const m = document.createElement('div'); m.className = 'ask'; m.innerHTML = `<div class="sheet small" role="dialog" aria-modal="true">${html}<div class="row">${buttons.map(([k, t, x]) => `<button data-a="${k}" class="${x === 'go' ? 'go' : ''}" ${x === 'esc' ? 'data-esc' : ''}>${t}</button>`).join('')}</div></div>`; this.el.append(m); m.querySelectorAll<HTMLButtonElement>('[data-a]').forEach(b => (b.onclick = () => { m.remove(); r(b.dataset.a!); })); m.querySelector<HTMLButtonElement>('button')!.focus(); });
  }
  private intro() { void this.ask('<h1>Itália em chamas</h1><p>Primavera de 213 a.C. Aníbal percorre o sul da Itália, Cápua mudou de lado e Agrigento caiu nas mãos de Cartago. Siracusa rompeu com Roma.</p><p><b>Seu objetivo:</b> tomar todas as cidades do mapa até o fim de 201 a.C., sem perder Roma.</p><p>Clique em um exército para selecioná-lo e use o <b>botão direito</b> para marchar ou atacar. Clique em uma cidade para recrutar. A área verde mostra até onde a tropa chega neste turno.</p>', [['ok', 'Começar', 'go']]); }
  private async menu() { const k = await this.ask('<h1>Campanha</h1><p>A campanha é salva sozinha neste navegador, a cada ordem.</p>', [['back', 'Continuar', 'esc'], ['quit', 'Salvar e voltar ao menu inicial']]); if (k === 'quit') { this.save(); this.hide(); this.host.quit(); } }

  // ---------- Turno e batalhas ----------
  private async endTurn() { if (this.acting || this.w.clash || this.w.end) return; this.army = this.town = -1; R.endTurn(this.w); this.paint(); await this.play(); }
  // Retoma de onde a campanha parou: batalha pendente, turno dos adversários ou vez do jogador.
  private async play() {
    const w = this.w; if (w.clash) { await this.clash(); return; }
    if (w.busy) {
      const n = w.turn; this.acting = true; this.panels();
      while (w.busy && !w.clash && !w.end) { const m = R.advance(w); if (m && (m.path.some(c => R.seen(w, c)) || w.clash)) { this.follow(m); await this.march(m); this.acting = true; this.paint(); this.panels(); } if (!this.open) return; }
      this.acting = false; this.save(); this.paint(); if (w.clash) { this.panels(); await this.clash(); return; }
      if (w.turn > n && !w.end) for (const m of R.resume(w)) await this.march(m);
    }
    this.paint(); this.panels(); this.save(); this.finish();
  }
  private follow(m: R.Move) { const [x, y] = at(m.path[m.path.length - 1]), dx = Math.abs(x - this.cam.x) * this.cam.z, dy = Math.abs(y - this.cam.y) * this.cam.z; if (dx > innerWidth * 0.42 || dy > innerHeight * 0.42) this.look(m.path[m.path.length - 1]); }
  private async clash() {
    const w = this.w, c = w.clash!, a = R.byId(w, c.army)!, mine = a.owner === 'roma', d = c.other >= 0 ? R.byId(w, c.other) : undefined, def = R.troopsOf(R.defenders(w, c)), place = c.city >= 0 ? CITIES[c.city].name : '', r = R.odds(w, c), us = mine ? r : 1 / r, foe: Side = mine ? c.foe : a.owner; this.look(c.cell); this.panels();
    const box = (name: string, l: R.Troop[]) => `<div><b>${name}</b>${num(R.count(l))} homens<div class="troops" style="margin-top:8px">${l.map(u => this.card(u)).join('')}</div></div>`, them = mine ? def : a.troops, ours = mine ? a.troops : def, dn = d ? d.leader : `Guarnição de ${place}`;
    const k = await this.ask(`<h1>${mine ? (place ? `Ataque a ${place}` : 'Encontro em campo') : place ? `${place} sob ataque` : `${a.leader} ataca`}</h1><p>${mine ? a.leader : a.leader + ', de ' + R.NAME[a.owner]} contra ${dn}${place && d ? `, em ${place}` : ''}. ${this.edge(us)}</p><div class="scale"><u style="width:${Math.round((100 * us) / (1 + us))}%"></u></div><div class="versus">${box('Roma', ours)}${box(R.NAME[foe], them)}</div>`, [['fight', 'Comandar a batalha', 'go'], ['auto', 'Resolver automaticamente'], ...(mine ? [['stop', 'Desistir do ataque'] as [string, string]] : R.canFlee(w, c) ? [['flee', 'Recuar'] as [string, string]] : [])]);
    if (k === 'stop') w.clash = null;
    else if (k === 'flee') R.withdraw(w);
    else if (k === 'auto') { await this.report(R.auto(w, c)); }
    else { this.save(); this.hide(); this.host.fight(stage(w, c), w.level, (units, winner) => { const res = outcome(w, c, units, winner); this.show(); void this.report(res).then(() => this.after()); }); return; }
    await this.after();
  }
  private async after() { this.save(); if (!R.byId(this.w, this.army)) this.army = -1; this.town = -1; this.paint(); this.panels(); if (this.w.end) this.finish(); else if (this.w.busy) await this.play(); }
  private async report(res: R.Outcome) {
    const w = this.w, mine = R.byId(w, w.clash!.army)!.owner === 'roma', won = mine === res.win, n = w.news.length; R.settle(w, res); this.save(); this.paint(); this.panels();
    await this.ask(`<h1>${won ? 'Vitória' : 'Derrota'}</h1>${w.news.slice(n).map(e => `<p>${e.text}</p>`).join('')}`, [['ok', 'Voltar ao mapa', 'go']]);
  }
  private finish() {
    const e = this.w.end; if (!e) return; const t = { vitoria: ['Triunfo', 'A Itália e a Sicília são de Roma. O Senado concede a você os louros do triunfo.'], derrota: ['Roma caiu', 'Com a cidade tomada, a guerra está perdida.'], paz: ['Uma paz amarga', 'Terminou 201 a.C. e a guerra se encerra sem que todas as cidades estejam nas mãos de Roma.'] }[e];
    void this.ask(`<h1>${t[0]}</h1><p>${t[1]}</p><p>${this.w.towns.filter(q => q.owner === 'roma').length} de ${CITIES.length} cidades, em ${R.season(this.w).toLowerCase()}.</p>`, [['ok', 'Voltar ao menu inicial', 'go']]).then(() => { localStorage.removeItem(SAVE); this.hide(); this.host.quit(); });
  }
}
export const fresh = (level: Level) => R.create(level);
