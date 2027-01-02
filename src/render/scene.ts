import { Engine } from '@babylonjs/core/Engines/engine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Camera } from '@babylonjs/core/Cameras/camera';
import { RenderTargetTexture } from '@babylonjs/core/Materials/Textures/renderTargetTexture';
import { Vector3, Vector4, Matrix } from '@babylonjs/core/Maths/math.vector';
import { Color4 } from '@babylonjs/core/Maths/math.color';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { Effect } from '@babylonjs/core/Materials/effect';
import { CreateSphereVertexData } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import '@babylonjs/core/Culling/ray'; // sem isto, qualquer clique no campo falha
import { FORESTS, MUD, HALF_X, HALF_Z, height, inForest, inMud, noise, PLAZA, YARDS } from '../sim/terrain';
import { STRIDE, TYPES } from '../sim/sim';
import type { Snapshot } from '../sim/worker';
import * as M from './models';
import * as SH from './shaders';
import { gearTexture, groundTexture, leafTexture, LEAF } from './textures';
import { Constants } from '@babylonjs/core/Engines/constants';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';

const ST = Effect.ShadersStore;
ST.soldierVertexShader = SH.soldierVS; ST.soldierFragmentShader = SH.soldierFS;
ST.leafVertexShader = SH.leafVS; ST.leafFragmentShader = SH.leafFS;
ST.groundVertexShader = SH.groundVS; ST.groundFragmentShader = SH.groundFS;
ST.skydomeVertexShader = SH.skyVS; ST.skydomeFragmentShader = SH.skyFS;
ST.markVertexShader = SH.markVS; ST.markFragmentShader = SH.markFS;
ST.depthFragmentShader = SH.depthFS; ST.dustVertexShader = SH.dustVS; ST.dustFragmentShader = SH.dustFS;

export const TEAM: [number, number, number][] = [[0.7, 0.115, 0.08], [0.4, 0.21, 0.4]];
const SUN = new Vector3(0.6, -0.56, 0.4).normalize();
const FOG = new Vector3(0.40, 0.49, 0.62);
const GRASS_R = 48, SUN_R = 42;
export const roadAt = (x: number) => -46 + 46 * Math.sin(x * 0.007) + 14 * Math.sin(x * 0.021);
// Quanto o pasto está seco, de 0 a 1.
const dryAt = (x: number, z: number) => { const v = noise(x / 55 + 3, z / 55 + 3) * 0.55 + noise(x / 20, z / 20) * 0.35 + noise(x / 5, z / 5) * 0.12, k = Math.max(0, Math.min(1, (v - 0.4) / 0.4)); return k * k * (3 - 2 * k); };
// Distância até a borda da zona mais próxima, positiva do lado de dentro.
const within = (zs: { x: number; z: number; r: number }[], x: number, z: number) => zs.reduce((m, f) => Math.max(m, f.r - Math.hypot(x - f.x, z - f.z)), -1e3);
const hash = (a: number, b: number, c: number) => { let n = Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(c, 974634777); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };

class Batch {
  buf: Float32Array; n = 0;
  constructor(public mesh: Mesh, public cap: number) {
    this.buf = new Float32Array(cap * 16);
    mesh.thinInstanceSetBuffer('matrix', this.buf, 16, false); mesh.thinInstanceCount = 0;
    mesh.alwaysSelectAsActiveMesh = true; mesh.doNotSyncBoundingInfo = true; mesh.isPickable = false;
  }
  add(...v: number[]) { this.put(v); }
  put(v: ArrayLike<number>) { if (this.n < this.cap) { this.buf.set(v, this.n * 16); this.n++; } }
  flush() { this.mesh.thinInstanceCount = this.n; this.mesh.isVisible = this.n > 0; if (this.n) this.mesh.thinInstanceBufferUpdated('matrix'); }
}

export class View {
  engine: Engine; scene: Scene; cam: FreeCamera;
  target = new Vector3(0, 0, -170); yaw = 0; pitch = 0.5; dist = 120;
  private mats: ShaderMaterial[] = []; private time = 0;
  private near = new Map<string, Batch>(); private far = new Map<string, Batch>(); private shade = new Map<string, Batch>(); private shadeNear = new Map<string, Batch>(); private tiny = new Map<string, Batch>();
  private dots = new Map<string, Batch>(); private grass: Batch[] = []; private leafMats: ShaderMaterial[] = []; private grassAt = { x: 1e9, z: 1e9 }; private row = new Float32Array(16); light = false;
  private flags!: Batch; private foeFlags!: Batch[]; private flagShade!: Batch; private darts!: Batch; private arrows!: Batch; private burns: { x: number; z: number; t: number }[] = []; private stones!: Batch; private dust!: Batch; private dustMat!: ShaderMaterial;
  private prev: Snapshot | null = null; private cur: Snapshot | null = null; private at = 0; private span = 50;
  private owner: Uint16Array = new Uint16Array(0); private seed: Float32Array = new Float32Array(0);
  private shots: { x: number; z: number; tx: number; tz: number; dur: number; t: number; stone: boolean; flame?: boolean; bow?: boolean }[] = [];
  private puffs: { x: number; y: number; z: number; t: number; life: number; s: number }[] = [];
  private sunCam!: FreeCamera; private sunMap!: RenderTargetTexture; private lamps: ShaderMaterial[] = [];
  private marks!: Batch; private soilMat!: ShaderMaterial; private hamlet: Batch[] = []; private village = false;
  // Tropa sob o cursor e a cor da sua marca no chão.
  over = -1; overTint: [number, number, number, number] = [1, 1, 1, 0.3];
  selected = new Set<number>(); speed = 1; paused = false; drawn = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.engine = new Engine(canvas, !location.search.includes('semaa'), { powerPreference: 'high-performance', stencil: true, preserveDrawingBuffer: false });
    this.scene = new Scene(this.engine); this.scene.clearColor = new Color4(0.62, 0.7, 0.8, 1);
    this.scene.skipPointerMovePicking = true; this.scene.autoClear = true; this.scene.detachControl();
    this.cam = new FreeCamera('cam', new Vector3(0, 60, -260), this.scene); this.cam.minZ = 0.8; this.cam.maxZ = 3600; this.cam.fov = 0.82;
    this.scene.activeCamera = this.cam; window.addEventListener('resize', () => this.engine.resize());
  }
  // Monta o cenário em etapas, para a tela de abertura mostrar o progresso.
  async load(types: string[], step: (text: string, part: number) => Promise<void>) {
    await step('Pintando escudos e armaduras', 0.05); const gear = await gearTexture(this.scene), man = (this.man = this.material('soldier', false, 'gear', gear)), sh = (this.shd = this.material('soldier', true, 'gear', gear));
    await step('Moldando o terreno', 0.25); this.ground(); this.sky();
    await step('Plantando bosques e olivais', 0.45); this.scenery(man, sh);
    this.flags = new Batch(this.mesh(M.standardModel(), man), 64); // louros só para Roma; palmeira para Cartago e espirais para os lígures
    this.foeFlags = [M.L.aspis, M.L.long].map(k => new Batch(this.mesh(M.standardModel(k), man), 64)); this.flagShade = new Batch(this.mesh(M.standardModel(), sh, 1), 64);
    this.arrows = new Batch(this.mesh(M.arrowModel(), man), 1500);
    this.darts = new Batch(this.mesh(M.dartModel(), man), 1500); this.stones = new Batch(this.mesh(M.stoneModel(), man), 1500);
    const q = new VertexData(); q.positions = [-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]; q.indices = [0, 1, 2, 0, 2, 3];
    this.dustMat = new ShaderMaterial('dust', this.scene, 'dust', { attributes: ['position'], uniforms: ['viewProjection', 'sun', 'cam', 'fogCol', 'time', 'right', 'up'], needAlphaBlending: true });
    this.dustMat.backFaceCulling = false; this.dustMat.disableDepthWrite = true; this.common(this.dustMat);
    this.dust = new Batch(this.mesh(q, this.dustMat, 2), 1600);
    const mk = new ShaderMaterial('mark', this.scene, 'mark', { attributes: ['position'], uniforms: ['viewProjection', 'sun', 'cam', 'fogCol', 'time'], needAlphaBlending: true });
    mk.backFaceCulling = false; mk.disableDepthWrite = true; mk.zOffset = -2; this.common(mk); this.marks = new Batch(this.mesh(q, mk, 1), 4500);
    this.sunSetup();
    await this.need(types, (n, all) => step('Reunindo as tropas', 0.6 + (0.35 * n) / all));
    await step('Tudo pronto', 1);
  }
  private man!: ShaderMaterial; private shd!: ShaderMaterial; private depth!: ShaderMaterial;
  // Cria os modelos que ainda faltam para estas tropas, uma por vez.
  async need(types: string[], step?: (done: number, all: number) => Promise<void>) {
    const list = [...new Set(types)].filter(t => !this.near.has(TYPES[t].model) || !this.near.has(TYPES[t].leader));
    for (let i = 0; i < list.length; i++) { await step?.(i, list.length); const { model, leader } = TYPES[list[i]]; this.raise(model, true); this.raise(leader, false); }
  }
  // Lotes pequenos travam a placa de vídeo: os dos líderes têm o mesmo tamanho dos outros.
  private raise(k: string, troop: boolean) {
    const man = this.man, sh = this.shd;
    if (troop && !this.dots.has(k)) { const mini = M.miniModel(k); this.dots.set(k, new Batch(this.mesh(mini, man), 5000)); this.shade.set(k, new Batch(this.mesh(mini, sh, 1), 5000)); }
    if (this.near.has(k)) return; const tiny = M.soldierModel(k, 2), low = new Batch(this.mesh(tiny, sh, 1), 2000);
    this.near.set(k, new Batch(this.mesh(M.soldierModel(k, 0), man), 1400)); this.tiny.set(k, new Batch(this.mesh(tiny, man), 5000)); this.far.set(k, new Batch(this.mesh(M.soldierModel(k, 1), man), 2500)); this.shadeNear.set(k, low);
    this.sunMap.renderList!.push(low.mesh); this.sunMap.setMaterialForRendering(low.mesh, this.depth);
  }

  // Mapa de sombra pequeno, visto do sol, com os modelos mínimos: um soldado escurece o outro.
  private sunSetup() {
    const c = (this.sunCam = new FreeCamera('sun', Vector3.Zero(), this.scene)); c.mode = Camera.ORTHOGRAPHIC_CAMERA; c.minZ = 1; c.maxZ = 260; c.orthoLeft = c.orthoBottom = -SUN_R; c.orthoRight = c.orthoTop = SUN_R; this.scene.activeCamera = this.cam;
    const t = (this.sunMap = new RenderTargetTexture('sunMap', 1536, this.scene, { generateMipMaps: false, type: Constants.TEXTURETYPE_FLOAT, format: Constants.TEXTUREFORMAT_R, samplingMode: Texture.NEAREST_SAMPLINGMODE, generateDepthBuffer: true }));
    t.clearColor = new Color4(1, 1, 1, 1); t.activeCamera = c; t.wrapU = t.wrapV = Texture.CLAMP_ADDRESSMODE;
    const m = new ShaderMaterial('depth', this.scene, { vertex: 'soldier', fragment: 'depth' }, { attributes: ['position', 'normal', 'color', 'uv', 'uv2', 'tangent'], uniforms: ['viewProjection', 'sun', 'cam', 'fogCol', 'time', 'shadow', 'sunVP'] }); m.setFloat('shadow', 0); m.setMatrix('sunVP', Matrix.Identity()); m.backFaceCulling = false; this.common(m);
    t.renderList = []; this.depth = m;
    for (const l of this.lamps) l.setTexture('sunMap', t);
  }
  private lit = false; private beat = false;
  private aimSun() {
    const c = this.cam.position, F = this.cam.getDirection(Vector3.Forward()), l = Math.hypot(F.x, F.z) || 1, high = c.y - height(c.x, c.z), on = !this.light && high < 28, s = this.sunMap, L = this.scene.customRenderTargets, has = L.includes(s);
    // O mapa é refeito um quadro sim, outro não: a diferença não se vê e o custo cai pela metade.
    const now = on && (!this.lit || (this.beat = !this.beat)); this.lit = on; if (now && !has) L.push(s); else if (!now && has) L.splice(L.indexOf(s), 1);
    if (now) {
      const x = Math.round(c.x + (F.x / l) * SUN_R * 0.8), z = Math.round(c.z + (F.z / l) * SUN_R * 0.8); this.sunCam.position.set(x - SUN.x * 130, height(x, z) - SUN.y * 130, z - SUN.z * 130); this.sunCam.setTarget(new Vector3(x, height(x, z), z));
      const m = this.sunCam.getViewMatrix(true).multiply(this.sunCam.getProjectionMatrix(true)); for (const q of this.lamps) q.setMatrix('sunVP', m);
    }
    for (const q of this.lamps) q.setFloat('sunOn', on ? 1 : 0);
  }
  private common(m: ShaderMaterial) { m.setVector3('sun', SUN); m.setVector3('fogCol', FOG); m.setVector3('cam', Vector3.Zero()); m.setFloat('time', 0); this.mats.push(m); }
  private material(name: string, shadow: boolean, sampler: string, tex: BaseTexture) {
    const m = new ShaderMaterial(name + shadow, this.scene, name, { attributes: ['position', 'normal', 'color', 'uv', 'uv2', 'tangent'], uniforms: ['viewProjection', 'sun', 'cam', 'fogCol', 'time', 'shadow', 'focus', 'sunVP', 'sunOn'], samplers: [sampler, 'sunMap'], needAlphaBlending: shadow }); m.setMatrix('sunVP', Matrix.Identity()); m.setFloat('sunOn', 0); this.lamps.push(m);
    m.setFloat('shadow', shadow ? 1 : 0); m.setTexture(sampler, tex); this.common(m); m.backFaceCulling = !shadow;
    // O estêncil impede que sombras sobrepostas escureçam duas vezes.
    if (shadow) { m.zOffset = -1; m.stencil.enabled = true; m.stencil.func = Constants.NOTEQUAL; m.stencil.funcRef = 1; m.stencil.opStencilDepthPass = Constants.REPLACE; }
    return m;
  }
  private mesh(vd: VertexData, mat: ShaderMaterial, group = 0) { const m = new Mesh('m', this.scene); vd.applyToMesh(m); m.material = mat; m.hasVertexAlpha = false; m.alphaIndex = group; return m; }

  private ground() {
    const m = new ShaderMaterial('ground', this.scene, 'ground', { attributes: ['position', 'normal', 'color'], uniforms: ['viewProjection', 'sun', 'cam', 'fogCol', 'time'], samplers: ['soil', 'splat'] });
    this.soilMat = m; m.setTexture('splat', this.splat());
    m.setTexture('soil', groundTexture(this.scene)); m.backFaceCulling = false; this.common(m); const nv = new Vector3();
    const patch = (X: number, Z: number, s: number, far: boolean) => {
      const p: number[] = [], n: number[] = [], c: number[] = [], idx: number[] = [];
      // Fora do campo, o relevo sobe até serras distantes.
      const H = (x: number, z: number) => { if (!far) return height(x, z); const r = Math.hypot(x, z), k = Math.max(0, Math.min(1, (r - 800) / 1300)); return height(x, z) + k * k * (3 - 2 * k) * (45 + 330 * noise(x / 560 + 9, z / 560 + 4) ** 2 + 70 * noise(x / 150, z / 150)) - (Math.abs(x) < 700 && Math.abs(z) < 600 ? 5 : 0); };
      for (let j = 0; j <= Z; j++) for (let i = 0; i <= X; i++) {
        const x = (i - X / 2) * s, z = (j - Z / 2) * s, e = far ? 20 : 2.5; p.push(x, H(x, z), z);
        nv.set(H(x - e, z) - H(x + e, z), 2 * e, H(x, z - e) - H(x, z + e)).normalize(); n.push(nv.x, nv.y, nv.z);
        let f = 0, w = 0; if (!far) for (const [a, b] of [[0, 0], [5, 0], [-5, 0], [0, 5], [0, -5]]) { if (inForest(x + a, z + b)) f += 0.2; if (inMud(x + a, z + b)) w += 0.2; }
        if (far) { f = noise(x / 83, z / 83) * 0.66 + noise(x / 190 + 5, z / 190) * 0.34; w = dryAt(x, z); } // mata e pasto seco ao longe
        c.push(f, w, far ? 1 : 0, noise(x / 90 + 40, z / 90) * 0.6 + noise(x / 30 + 9, z / 30) * 0.4);
        if (i < X && j < Z && !(far && Math.abs(x + s / 2) < 640 && Math.abs(z + s / 2) < 540)) { const a = j * (X + 1) + i; idx.push(a, a + X + 1, a + 1, a + 1, a + X + 1, a + X + 2); }
      }
      const v = new VertexData(); v.positions = p; v.normals = n; v.colors = c; v.indices = idx; const g = this.mesh(v, m); g.alwaysSelectAsActiveMesh = true; g.isPickable = false;
    };
    patch(280, 240, 5, false); patch(120, 120, 40, true);
  }
  // Mapa do terreno pré-calculado: poupa a placa de vídeo a cada quadro.
  private splat() {
    const n = 1024, a = new Uint8Array(n * n * 4), c = (v: number) => Math.max(0, Math.min(255, v * 255)), soft = (v: number, lo: number, hi: number) => { const k = Math.max(0, Math.min(1, (v - lo) / (hi - lo))); return k * k * (3 - 2 * k); };
    for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k += 4) {
      const x = ((i + 0.5) / n - 0.5) * 1400, z = ((j + 0.5) / n - 0.5) * 1200, f = noise(x / 6 + 90, z / 6), rd = Math.abs(z - roadAt(x)) + (f - 0.5) * 1.4, ox = (f - 0.5) * 14, oz = (noise(x / 6, z / 6 + 70) - 0.5) * 14;
      a[k] = c(dryAt(x, z)); a[k + 1] = c(Math.max(0.95 * (1 - soft(rd, 1.9, 4)), soft(noise(x / 8 + 7, z / 8 + 20) * 0.62 + noise(x / 2.6, z / 2.6) * 0.2 + dryAt(x, z) * 0.16, 0.6, 0.86) * 0.8)); a[k + 2] = c(0.92 * soft(within(FORESTS, x + ox, z + oz), -9, 12)); a[k + 3] = c(soft(within(MUD, x + ox * 1.6, z + oz * 1.6), -12, 22));
    }
    if (this.village) for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k += 4) { // praça e caminhos de terra batida
      const x = ((i + 0.5) / n - 0.5) * 1400, z = ((j + 0.5) / n - 0.5) * 1200; if (Math.abs(x) > 130 || z < -40 || z > 290) continue;
      const f = (noise(x / 5 + 31, z / 5) - 0.5) * 4, path = Math.abs(x - Math.sin((z - 150) * 0.035) * 7) + f, side = Math.abs(z - 142 - Math.sin(x * 0.05) * 6) + f, d = Math.min(Math.hypot(x - PLAZA.x, z - PLAZA.z) - PLAZA.r + 5 + f, z < 158 && z > roadAt(x) ? path - 3.4 : 99, Math.abs(x) < 118 ? side - 2.6 : 99, ...YARDS.map(y => Math.hypot(x - y.x, z - y.z) - y.r * 0.55 + f));
      a[k + 1] = Math.max(a[k + 1], c(0.95 * (1 - soft(d, -1, 4)))); a[k + 3] *= Math.min(1, Math.max(0, d / 6));
    }
    const t = RawTexture.CreateRGBATexture(a, n, n, this.scene, true, false, Texture.TRILINEAR_SAMPLINGMODE); t.wrapU = t.wrapV = Texture.CLAMP_ADDRESSMODE; return t;
  }
  private sky() {
    const m = new ShaderMaterial('sky', this.scene, 'skydome', { attributes: ['position'], uniforms: ['viewProjection', 'sun', 'cam', 'fogCol', 'time'] });
    m.backFaceCulling = false; m.disableDepthWrite = true; this.common(m);
    const s = this.mesh(CreateSphereVertexData({ diameter: 2, segments: 12 }), m); s.alwaysSelectAsActiveMesh = true; s.isPickable = false;
  }
  private scenery(man: ShaderMaterial, sh: ShaderMaterial) {
    let r = 11; const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647);
    const tex = leafTexture(this.scene), leaf = this.material('leaf', false, 'leaf', tex), leafSh = this.material('leaf', true, 'leaf', tex); leaf.backFaceCulling = false; this.leafMats = [leaf, leafSh]; for (const m of this.leafMats) m.setVector4('focus', new Vector4(0, 0, 0, GRASS_R));
    const row = (x: number, z: number, s: number, y = 0, h = rnd() * 6.28) => { const e = 1.5; return [x, height(x, z) + y, z, h, -1, 0, 0, 0.02 + rnd() * 0.97, 1, 1, 1, 0, s, (height(x + e, z) - height(x - e, z)) / (2 * e), (height(x, z + e) - height(x, z - e)) / (2 * e), 0]; };
    const all: Batch[] = [], add = (vd: VertexData, m: ShaderMaterial, cap: number, g = 0) => { const b = new Batch(this.mesh(vd, m, g), cap); all.push(b); return b; };
    // Árvores do campo com mais folhas; as de fora e as sombras usam a versão leve.
    const kinds = [0, 1, 2, 3, 4, 5].map(k => { const a = M.treeModel(k, false), b = M.treeModel(k, true); return { near: [add(a.trunk, man, 500), add(a.leaves, leaf, 500)], far: [add(b.trunk, man, 900), add(b.leaves, leaf, 900)], sh: [add(b.trunk, sh, 1100, 1), add(b.leaves, leafSh, 1100, 1)] }; });
    const tree = (k: number, x: number, z: number, s: number, far = false) => { const q = row(x, z, s), K = kinds[k]; for (const b of far ? K.far : K.near) b.put(q); if (!far || Math.hypot(q[13], q[14]) < 0.16) for (const b of K.sh) b.put(q); };
    for (const f of FORESTS) { for (let i = 0; i < f.r * 1.35; i++) { const a = rnd() * 6.28, d = Math.sqrt(rnd()) * f.r, k = rnd(); tree(k < 0.45 ? 3 : k < 0.75 ? 0 : k < 0.85 ? 1 : 2, f.x + Math.cos(a) * d, f.z + Math.sin(a) * d, 0.85 + rnd() * 0.5); } for (let i = 0; i < f.r * 0.8; i++) { const a = rnd() * 6.28, d = f.r * (0.75 + rnd() * 0.4); tree(4 + ((rnd() * 2) | 0), f.x + Math.cos(a) * d, f.z + Math.sin(a) * d, 0.8 + rnd() * 1.1); } }
    for (let i = 0; i < 26; i++) { const x = (rnd() - 0.5) * 860, z = (rnd() - 0.5) * 660; if (!inMud(x, z) && Math.abs(z - roadAt(x)) > 7) { tree((rnd() * 4) | 0, x, z, 0.8 + rnd() * 0.6); tree(4, x + 2, z + 1.5, 0.8 + rnd() * 0.6); } }
    for (let i = 0; i < 70; i++) tree(4 + (i & 1), (rnd() - 0.5) * 880, (rnd() - 0.5) * 680, 0.6 + rnd() * 0.9);
    for (let i = 0; i < 620; i++) { const x = (rnd() - 0.5) * 1700, z = (rnd() - 0.5) * 1500; if (Math.abs(x) < HALF_X + 15 && Math.abs(z) < HALF_Z + 15) continue; const k = rnd(); tree(k < 0.3 ? 3 : k < 0.55 ? 2 : k < 0.8 ? 0 : 1, x, z, 0.8 + rnd() * 0.7, true); }
    for (let i = 0; i < 11; i++) { let x = (rnd() - 0.5) * 1500, z = (rnd() < 0.5 ? -1 : 1) * (HALF_Z + 40 + rnd() * 330); const a = rnd() < 0.6 ? 0.35 : 1.92, n = 8 + rnd() * 10; for (let j = 0; j < n; j++) { tree(rnd() < 0.6 ? 3 : rnd() < 0.5 ? 1 : 4, x, z, 0.6 + rnd() * 0.5, true); x += Math.cos(a) * (6 + rnd() * 4); z += Math.sin(a) * (6 + rnd() * 4); } }
    // Moitas e capim alto na beira do charco.
    for (const f of MUD) for (let i = 0; i < 26; i++) { const a = rnd() * 6.28, d = f.r * (0.95 + rnd() * 0.3); const x = f.x + Math.cos(a) * d, z = f.z + Math.sin(a) * d; if (!inMud(x, z)) tree(4 + (i & 1), x, z, 0.4 + rnd() * 0.5); }
    for (let c = 0; c < 7; c++) { const x0 = (rnd() < 0.5 ? -1 : 1) * (500 + rnd() * 160), z0 = (rnd() - 0.5) * 800; for (let i = 0; i < 24; i++) tree(2, x0 + (i % 6) * 9, z0 + ((i / 6) | 0) * 9, 0.8 + rnd() * 0.3, true); } // olivais
    const rock = add(M.rockModel(), man, 260); for (let i = 0; i < 110; i++) rock.put(row((rnd() - 0.5) * 900, (rnd() - 0.5) * 700, 0.25 + rnd() * rnd() * 1.6));
    const house = add(M.houseModel(), man, 12), hs = add(M.houseModel(), sh, 12, 1); for (const [x, z, h] of [[-505, 210, 0.4], [520, 60, -1.2], [-70, 420, 0.15], [560, -300, 2], [-560, -240, 1]]) { const q = row(x, z, 1, 0, h); house.put(q); q[13] = q[14] = 0; hs.put(q); for (let i = 0; i < 5; i++) tree(1, x + 24 + i * 5, z - 14 + i * 2, 0.8 + rnd() * 0.3, true); }
    // Cidade murada com templo dórico, ponto focal ao norte; muros de pedra seca junto à estrada.
    { const x = 110, z = 560, q = row(x, z, 1, 0, 0.12), t = add(M.cityModel(), man, 2); q[1] += 1; t.put(q); for (let i = 0; i < 26; i++) { const a = -2.9 + i * 0.105; tree(i % 3 ? 1 : 2, x + Math.cos(a) * 92, z + Math.sin(a) * 62, 0.8 + rnd() * 0.5, true); } }
    { const wall = add(M.wallModel(), man, 90); for (const [x0, n] of [[-380, 13], [-150, 9], [190, 14]] as const) for (let i = 0; i < n; i++) { const x = x0 + i * 5.9, z = roadAt(x) + 7, g = (roadAt(x + 1) - roadAt(x - 1)) / 2; if (rnd() < 0.16) continue; wall.put(row(x, z, 1, 0, -Math.atan(g))); } }
    for (const b of all) { b.flush(); if (!b.n) b.mesh.setEnabled(false); }
    this.hamletParts(man, sh, leaf, leafSh, row);
    this.grass = [LEAF.grass, LEAF.reed].map(l => new Batch(this.mesh(M.grassModel(l), leaf), 20000));
  }
  // Aldeia da batalha de assalto: criada uma vez e ligada só nessa batalha.
  private hamletParts(man: ShaderMaterial, sh: ShaderMaterial, leaf: ShaderMaterial, leafSh: ShaderMaterial, row: (x: number, z: number, s: number, y?: number, h?: number) => number[]) {
    const put = (vd: VertexData, m: ShaderMaterial, g: number, q: number[][]) => { const b = new Batch(this.mesh(vd, m, g), q.length); q.forEach(v => b.put(v)); this.hamlet.push(b); };
    YARDS.forEach((y, i) => { const h0 = height(y.x, y.z), vd = () => M.yardModel(y.r, (x, z) => height(y.x + x, y.z + z) - h0, i + 1, Math.atan2(PLAZA.z - y.z, PLAZA.x - y.x)), q = row(y.x, y.z, 1, 0, 0), f = [...q]; f[13] = f[14] = 0; put(vd(), man, 0, [q]); put(vd(), sh, 1, [f]); });
    const pole = row(PLAZA.x - 6, PLAZA.z + 11, 1, 0, 0); put(M.poleModel(), man, 0, [pole]); put(M.poleModel(), sh, 1, [pole]);
    const spots = YARDS.flatMap((y, i) => [0, 1, 2].map(k => { const a = i * 1.9 + k * 2.1; return row(y.x + Math.cos(a) * y.r * 0.66, y.z + Math.sin(a) * y.r * 0.66, 0.95 + ((i * 3 + k) % 4) * 0.12); })), t = M.treeModel(3, false), l = M.treeModel(3, true);
    put(t.trunk, man, 0, spots); put(t.leaves, leaf, 0, spots); put(l.trunk, sh, 1, spots); put(l.leaves, leafSh, 1, spots);
    for (const b of this.hamlet) { b.flush(); b.mesh.setEnabled(false); }
  }
  setVillage(on: boolean) {
    if (on === this.village) return; this.village = on; TEAM[1] = on ? [0.66, 0.58, 0.42] : [0.4, 0.21, 0.4];
    for (const b of this.hamlet) b.mesh.setEnabled(on); const t = this.splat(); this.soilMat.setTexture('splat', t); this.old?.dispose(); this.old = t; this.grassAt = { x: 1e9, z: 1e9 };
  }
  private old: Texture | null = null;
  // Capim denso só perto da câmera; muda de lugar conforme ela anda.
  private growGrass() {
    const F = this.cam.getDirection(Vector3.Forward()), c = this.cam.position, high = c.y - height(c.x, c.z), on = high < 40; for (const b of this.grass) b.mesh.setEnabled(on); if (!on) return;
    const l = Math.hypot(F.x, F.z) || 1, x0 = c.x + (F.x / l) * 28, z0 = c.z + (F.z / l) * 28; for (const m of this.leafMats) m.setVector4('focus', new Vector4(this.grassAt.x, 0, this.grassAt.z, GRASS_R));
    if (Math.hypot(x0 - this.grassAt.x, z0 - this.grassAt.z) < 7) return; this.grassAt = { x: x0, z: z0 }; for (const m of this.leafMats) m.setVector4('focus', new Vector4(x0, 0, z0, GRASS_R));
    const s = this.light ? 1.7 : 1, R = GRASS_R, q = this.row; for (const b of this.grass) b.n = 0;
    for (let j = Math.floor((z0 - R) / s); j <= (z0 + R) / s; j++) for (let i = Math.floor((x0 - R) / s); i <= (x0 + R) / s; i++) {
      const x = (i + hash(i, j, 1)) * s, z = (j + hash(i, j, 2)) * s, h = hash(i, j, 3); if ((x - x0) ** 2 + (z - z0) ** 2 > R * R || noise(x / 9 + 50, z / 9) < 0.16 + h * 0.2) continue;
      if (inMud(x, z) || Math.abs(z - roadAt(x)) < 3.6 || (h < 0.6 && inForest(x, z))) continue;
      if (this.village && ((x - PLAZA.x) ** 2 + (z - PLAZA.z) ** 2 < PLAZA.r ** 2 || YARDS.some(k => (x - k.x) ** 2 + (z - k.z) ** 2 < k.r * k.r * 0.45))) continue;
      const y = height(x, z); q[0] = x; q[1] = y - 0.03; q[2] = z; q[3] = h * 6.28; q[4] = 1; q[5] = dryAt(x, z); q[6] = 0; q[7] = hash(i, j, 4); q[12] = 0.7 + hash(i, j, 5) * 0.6; q[13] = height(x + 1, z) - y; q[14] = height(x, z + 1) - y; q[15] = 0; this.grass[h > 0.95 ? 1 : 0].put(q);
    }
    for (const b of this.grass) b.flush();
  }

  reset() { this.prev = this.cur = null; this.shots = []; this.puffs = []; this.burns = []; this.owner = new Uint16Array(0); }
  push(s: Snapshot) {
    const now = performance.now();
    this.prev = this.cur && this.cur.men.length === s.men.length ? this.cur : s; this.cur = s;
    this.span = Math.min(120, Math.max(16, now - this.at)); this.at = now;
    const n = s.men.length / STRIDE;
    if (this.owner.length !== n) { this.owner = new Uint16Array(n); this.seed = new Float32Array(n); let k = 0; for (const u of s.units) for (let i = 0; i < u.initial; i++) { this.owner[k] = u.id; this.seed[k] = (Math.sin(k * 91.7) * 43758.5) % 1; if (this.seed[k] < 0) this.seed[k] += 1; k++; } }
    for (const q of s.shots) this.shots.push({ ...q, t: 0 });
  }

  updateCamera() {
    this.target.x = Math.max(-HALF_X, Math.min(HALF_X, this.target.x)); this.target.z = Math.max(-HALF_Z, Math.min(HALF_Z, this.target.z));
    const g = height(this.target.x, this.target.z), h = Math.cos(this.pitch) * this.dist;
    const p = this.cam.position; p.set(this.target.x - Math.sin(this.yaw) * h, g + 1.6 + Math.sin(this.pitch) * this.dist, this.target.z - Math.cos(this.yaw) * h);
    p.y = Math.max(p.y, height(p.x, p.z) + 2.2);
    this.cam.setTarget(new Vector3(this.target.x, g + 1.6, this.target.z));
  }
  // Interseção do cursor com o relevo.
  pick(sx: number, sy: number): { x: number; z: number } | null {
    const ray = this.scene.createPickingRay(sx, sy, Matrix.Identity(), this.cam), o = ray.origin, d = ray.direction; let t = 0;
    for (let i = 0; i < 500; i++) { const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t, gap = y - height(x, z); if (gap < 0.15) return { x, z }; t += Math.max(0.25, gap * 0.45); if (t > 1800) break; }
    return null;
  }
  // Unidade sob o cursor: o soldado mais próximo da câmera que a linha de visão toca.
  unitUnder(sx: number, sy: number, side = -1): number {
    const c = this.cur; if (!c) return -1;
    const ray = this.scene.createPickingRay(sx, sy, Matrix.Identity(), this.cam), o = ray.origin, d = ray.direction, g = this.pick(sx, sy);
    const wall = g ? Math.hypot(g.x - o.x, g.z - o.z) + 4 : 1e9; let best = -1, bs = 1e9;
    for (let i = 0, j = 0; i < this.owner.length; i++, j += STRIDE) {
      const st = c.men[j + 3]; if (st === 4 || st === 7) continue;
      const u = c.units[this.owner[i]]; if (!u.visible || u.gone || (side >= 0 && u.side !== side)) continue;
      const big = TYPES[u.type].mass > 2, x = c.men[j] - o.x, z = c.men[j + 1] - o.z, y = height(c.men[j], c.men[j + 1]) + (big ? 1.3 : 0.95) - o.y;
      const t = x * d.x + y * d.y + z * d.z; if (t < 0 || t > 900 || Math.hypot(x, z) > wall) continue;
      // Tolerância em metros, maior ao longe, para acertar também os vãos da formação.
      const miss = Math.sqrt(Math.max(0, x * x + y * y + z * z - t * t)), r = (big ? 1.9 : 1.35) + t * 0.008;
      if (miss < r) { const s = t + miss * 6; if (s < bs) { bs = s; best = u.id; } }
    }
    return best;
  }
  unitsInBox(x0: number, y0: number, x1: number, y1: number, side: number): Set<number> {
    const out = new Set<number>(), c = this.cur; if (!c) return out;
    for (let i = 0, j = 0; i < this.owner.length; i++, j += STRIDE) {
      const u = c.units[this.owner[i]]; if (u.side !== side || out.has(u.id) || i % 4 || c.men[j + 3] === 4 || c.men[j + 3] === 7) continue;
      const p = this.project(c.men[j], height(c.men[j], c.men[j + 1]) + 1, c.men[j + 1]);
      if (p && p.x > x0 && p.x < x1 && p.y > y0 && p.y < y1) out.add(u.id);
    }
    return out;
  }
  project(x: number, y: number, z: number): { x: number; y: number; d: number } | null {
    const w = this.engine.getRenderWidth(), h = this.engine.getRenderHeight(), k = this.engine.getHardwareScalingLevel();
    const v = Vector3.Project(new Vector3(x, y, z), Matrix.IdentityReadOnly, this.scene.getTransformMatrix(), this.cam.viewport.toGlobal(w, h));
    if (v.z < 0 || v.z > 1) return null; return { x: v.x * k, y: v.y * k, d: Vector3.Distance(this.cam.position, new Vector3(x, y, z)) };
  }

  // Centro de cada tropa como está desenhada neste quadro: x, z e homens de pé. O estandarte e o nome seguem este ponto.
  private mid = new Float32Array(0);
  centre(u: { id: number; x: number; z: number }): { x: number; z: number } { const n = this.mid[u.id * 3 + 2]; return n > 0 ? { x: this.mid[u.id * 3] / n, z: this.mid[u.id * 3 + 1] / n } : u; }

  frame(dtReal: number) {
    const dt = this.paused ? 0 : dtReal * this.speed; this.time += dtReal; this.updateCamera();
    const cp = this.cam.position;
    for (const m of this.mats) { m.setVector3('cam', cp); m.setFloat('time', this.time); }
    this.growGrass();
    const R = this.cam.getDirection(Vector3.Right()), U = this.cam.getDirection(Vector3.Up()), F = this.cam.getDirection(Vector3.Forward());
    this.dustMat.setVector3('right', R); this.dustMat.setVector3('up', U);
    for (const m of [this.near, this.far, this.tiny, this.dots, this.shade, this.shadeNear]) for (const b of m.values()) b.n = 0;
    for (const b of this.foeFlags) b.n = 0;
    this.marks.n = this.flags.n = this.flagShade.n = this.darts.n = this.arrows.n = this.stones.n = this.dust.n = 0; this.drawn = 0;
    const c = this.cur, p = this.prev;
    if (c && p) {
      const k = Math.min(1, (performance.now() - this.at) / this.span), A = p.men, B = c.men, hf = Math.tan(this.cam.fov / 2) * 1.15, asp = this.engine.getAspectRatio(this.cam);
      const M = (this.mid = this.mid.length === c.units.length * 3 ? this.mid.fill(0) : new Float32Array(c.units.length * 3));
      for (let i = 0, j = 0; i < this.owner.length; i++, j += STRIDE) {
        const st = B[j + 3]; if (st === 7) continue;
        const u = c.units[this.owner[i]]; if (!u.visible && st !== 4) continue;
        const x = A[j] + (B[j] - A[j]) * k, z = A[j + 1] + (B[j + 1] - A[j + 1]) * k, y = height(x, z);
        if (st !== 4) { const o = this.owner[i] * 3; M[o] += x; M[o + 1] += z; M[o + 2]++; }
        const dx = x - cp.x, dy = y + 1 - cp.y, dz = z - cp.z, zf = dx * F.x + dy * F.y + dz * F.z;
        if (zf < -4) continue;
        const lx = Math.abs(dx * R.x + dy * R.y + dz * R.z), ly = Math.abs(dx * U.x + dy * U.y + dz * U.z);
        if (lx > zf * hf * asp + 6 || ly > zf * hf + 6) continue;
        let dh = B[j + 2] - A[j + 2]; if (dh > Math.PI) dh -= 6.2832; else if (dh < -Math.PI) dh += 6.2832;
        const ph = A[j + 5] + (B[j + 5] - A[j + 5]) * k, sT = st === A[j + 3] && B[j + 4] >= A[j + 4] ? A[j + 4] + (B[j + 4] - A[j + 4]) * k : B[j + 4];
        const t = TEAM[u.side], sd = 0.02 + this.seed[i] * 0.97, horse = TYPES[u.type].mass > 2, tone = 0.86 + sd * 0.28, e = 0.8, gx = (height(x + e, z) - height(x - e, z)) / 1.6, gz = (height(x, z + e) - height(x, z - e)) / 1.6;
        const kind = TYPES[u.type].model, model = i === u.lead && dx * dx + dz * dz + dy * dy < 240 * 240 ? TYPES[u.type].leader : kind, sel = this.selected.has(u.id) && st !== 4 ? 1 : 0, d2 = dx * dx + dz * dz + dy * dy;
        const n1 = this.light ? 11 : 14, n2 = this.light ? 50 : 72, b = (d2 > 240 * 240 ? this.dots : d2 > n2 * n2 ? this.tiny : d2 < n1 * n1 ? this.near : this.far).get(model); if (!b) continue; // modelo ainda em preparo
        const row = this.row; row[0] = x; row[1] = y; row[2] = z; row[3] = A[j + 2] + dh * k; row[4] = st; row[5] = sT; row[6] = ph; row[7] = horse ? -sd : sd; row[8] = t[0] * tone; row[9] = t[1] * tone; row[10] = t[2] * tone; row[11] = sel; row[12] = 0.95 + sd * 0.1; row[13] = gx; row[14] = gz; row[15] = 0;
        if (st !== 4 && (sel || u.id === this.over)) { // de longe a marca cresce um pouco, para continuar visível
          const o = u.id === this.over && !sel ? this.overTint : null, far = Math.sqrt(d2), s = (horse ? 2.5 : 1.35) + far * 0.004;
          this.marks.add(x, y, z, s, o ? o[0] : 0.26, o ? o[1] : 0.95, o ? o[2] : 0.2, (o ? o[3] : 0.44) * (st === 9 ? 0.4 : 1), gx, gz, 0, 0, 0, 0, 0, 0);
        }
        if (st === 4 && d2 < 170 * 170 && this.marks.n < 2600) this.marks.add(x, y, z, horse ? 4.4 : 2.5, 0.13, 0.055, 0.035, 0.42 * Math.min(1, sT * 0.6), gx, gz, 0, 0, 0, 0, 0, 0); // chão pisado e manchado
        b.put(row); if (d2 < 640 * 640) (d2 < 50 * 50 && !this.light ? this.shadeNear.get(model) : this.shade.get(kind))!.put(row); this.drawn++;
        // Flecha acesa na mão, para reconhecer de longe quem usa fogo.
        if (u.flame && u.ammo > 0 && !u.engaged && !u.routing && st !== 4 && st !== 9 && d2 < 200 * 200 && this.dust.n < 700) {
          const a = row[3], fx = Math.sin(a), fz = Math.cos(a), w = Math.sin(this.time * 15 + sd * 80) * 0.04, Y = st === 5 ? 1.45 : 1.12;
          this.dust.add(x + fx * 0.5 - fz * 0.23, y + Y + w, z + fz * 0.5 + fx * 0.23, 0.34 + w, 0.95, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0); this.dust.add(x + fx * 0.5 - fz * 0.23, y + Y + 0.15 + w * 2, z + fz * 0.5 + fx * 0.23, 0.2 + w, 0.7, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        }
        if (dt > 0 && (st === 2 || (st === 3 && sd < 0.3)) && Math.random() < dt * (st === 2 ? 0.8 : 0.3) * (TYPES[u.type].mass > 2 ? 3 : 1) && this.puffs.length < 480)
          this.puffs.push({ x, y: y + 0.3, z, t: 0, life: 1.6 + Math.random() * 1.8, s: TYPES[u.type].mass > 2 ? 2.4 : 1.4 });
      }
      for (const u of c.units) if (!u.gone && u.visible && !u.routing) {
        // O estandarte do general é maior e dourado.
        const boss = TYPES[u.type].general, { x, z } = this.centre(u), t = boss ? [1.25, 0.86, 0.3] : TEAM[u.side], row = [x, height(x, z), z, u.h, -1, 0, 0, 0.3, t[0], t[1], t[2], this.selected.has(u.id) ? 1 : 0, boss ? 1.6 : 1, 0, 0, 0];
        (u.side ? this.foeFlags[this.village ? 1 : 0] : this.flags).add(...row); this.flagShade.add(...row);
      }
    }
    this.aimSun();
    let k = 0;
    for (const s of this.shots) {
      s.t += dt; if (s.t >= s.dur) { if (s.flame && this.burns.length < 260) this.burns.push({ x: s.tx, z: s.tz, t: 0 }); continue; } this.shots[k++] = s;
      const f = s.t / s.dur, L = Math.hypot(s.tx - s.x, s.tz - s.z), arc = L * 0.16, y0 = height(s.x, s.z) + 1.7, y1 = height(s.tx, s.tz) + 1;
      const x = s.x + (s.tx - s.x) * f, z = s.z + (s.tz - s.z) * f, y = y0 + (y1 - y0) * f + arc * 4 * f * (1 - f), sl = (y1 - y0 + arc * 4 * (1 - 2 * f)) / Math.max(1, L);
      if (s.flame) for (let q = 0; q < 3; q++) this.dust.add(x + (s.tx - s.x) / L * (0.45 - q * 0.4), y + sl * (0.45 - q * 0.4), z + (s.tz - s.z) / L * (0.45 - q * 0.4), 0.62 - q * 0.15, 0.95 - q * 0.25, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      (s.stone ? this.stones : s.bow ? this.arrows : this.darts).add(x, y, z, Math.atan2(s.tx - s.x, s.tz - s.z), -1, 0, 0, 0, 1, 1, 1, 0, 1, 0, 0, -Math.atan(sl));
    }
    this.shots.length = k; k = 0;
    // Flechas incendiárias queimam um pouco no chão.
    for (const s of this.burns) { s.t += dt; if (s.t >= 5) continue; this.burns[k++] = s; const f = 1 - s.t / 5, w = Math.sin(this.time * 13 + s.x * 9) * 0.08; this.dust.add(s.x, height(s.x, s.z) + 0.25 + w, s.z, (0.55 + w) * (0.4 + f * 0.6), 0.9 * Math.min(1, f * 3), 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0); }
    this.burns.length = k; k = 0;
    for (const s of this.puffs) { s.t += dt; if (s.t >= s.life) continue; this.puffs[k++] = s; const f = s.t / s.life; this.dust.add(s.x + s.t * 0.7, s.y + s.t * 0.55, s.z + s.t * 0.3, s.s * (0.7 + f * 1.8), 0.24 * (1 - f) * Math.min(1, f * 6), 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0); }
    this.puffs.length = k;
    for (const m of [this.near, this.far, this.tiny, this.dots, this.shade, this.shadeNear]) for (const b of m.values()) b.flush();
    for (const b of [...this.foeFlags, this.marks, this.flags, this.flagShade, this.darts, this.arrows, this.stones, this.dust]) b.flush();
    this.scene.render();
  }
}
