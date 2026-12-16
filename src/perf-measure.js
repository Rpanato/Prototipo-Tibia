'use strict';
/* Mede custo por cast de mas flam / mas tera (e outras mas) em headless:
 * pico e soma (entidade-frames) de partículas/tileFx/manifests/resíduos/
 * luzes/flows/links/plantas + draw calls de canvas por frame (ctx contador).
 * Uso: node perf-measure.js [spellId...]   (default masFlam masTera)
 * Determinístico: Math.random semeado por cast. */
const fs = require('fs'), path = require('path'), vm = require('vm');
const dir = __dirname;

function loadGame(seed) {
  const els = new Map();
  const drawCalls = { total: 0, byMethod: {} };
  const ctxStub = new Proxy({}, { get: (t, k) => {
    if (k === 'measureText') return () => ({ width: 10 });
    if (k === 'createLinearGradient' || k === 'createRadialGradient')
      return () => ({ addColorStop() {} });
    if (k === 'createPattern') return () => ({});
    if (k === 'canvas') return { width: 960, height: 704 };
    if (typeof k !== 'string') return undefined;
    return () => { drawCalls.total++;
      drawCalls.byMethod[k] = (drawCalls.byMethod[k] || 0) + 1; };
  }, set: () => true });
  function makeEl(id) {
    return { id, children: [], style: { setProperty() {} }, dataset: {},
      width: 256, height: 256, textContent: '', innerHTML: '', value: '',
      checked: false,
      classList: { _s: new Set(), add(c) { this._s.add(c); },
        remove(c) { this._s.delete(c); }, contains(c) { return this._s.has(c); },
        toggle(c, f) { if (f) this._s.add(c); else this._s.delete(c); } },
      appendChild(c) { this.children.push(c); return c; },
      addEventListener() {}, setAttribute() {}, getContext: () => ctxStub,
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 416, height: 608 }),
      querySelector: () => null, querySelectorAll: () => [] };
  }
  let s = seed >>> 0;
  const rng = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const mathStub = Object.create(Math); mathStub.random = rng;
  const store = {};
  const sandbox = {
    console, setTimeout, clearTimeout, setInterval: () => 0, clearInterval,
    performance, Math: mathStub, JSON, Date, Promise, URL,
    Image: class { }, MutationObserver: class { observe() {} },
    requestAnimationFrame: () => 0, cancelAnimationFrame() {},
    addEventListener() {}, fetch: () => Promise.reject(new Error('offline')),
    location: { href: 'http://localhost/?room=perf', search: '?room=perf' },
    navigator: {},
    document: {
      getElementById: id => { if (!els.has(id)) els.set(id, makeEl(id));
        return els.get(id); },
      createElement: tag => makeEl(tag),
      documentElement: makeEl('html'), body: makeEl('body'),
    },
  };
  sandbox.window = sandbox; sandbox.globalThis = sandbox;
  sandbox.window.innerWidth = 400; sandbox.window.innerHeight = 800;
  sandbox.window.localStorage = {
    getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; } };
  sandbox.window.MAP_DATA = JSON.parse(
    fs.readFileSync(path.join(dir, 'map-data.json'), 'utf8'));
  sandbox.window.VOC_SPRITES = {};
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(dir, 'game.js'), 'utf8'), sandbox,
    { filename: 'game.js' });
  return { G: sandbox.window.__game, drawCalls };
}

const PATH_OF = { none:'conj', masFlam: 'conj', masHollow: 'conj', masMort: 'conj',
  masTera: 'arc', masFrigo: 'arc', vis: 'arc', pMas: 'paladin' };

function measure(spell, seed) {
  const { G, drawCalls } = loadGame(seed);
  G.setPath(PATH_OF[spell] || 'conj');
  G.setExhaustion(false);
  // posição aberta conhecida (spawn), mobs vivos no campo p/ bursts de hit
  G.player.x = 21; G.player.y = 14; G.player.px = 21; G.player.py = 14;
  const counts = () => ({
    particles: G.particles.length, tileFx: G.tileFx.length,
    manifests: G.manifests.length, residues: G.residues.length,
    lights: G.lights.length, dynLights: G.dynLights.length,
    flows: G.flows.length, links: G.links.length, plants: G.plants.length,
    hands: G.hands.length, sigils: G.sigils.length, rifts: G.rifts.length,
    orbs: G.orbs.length, auras: G.auras.length, floats: G.floats.length,
  });
  const peak = {}, sum = {};
  let drawPeak = 0, drawSum = 0, frames = 0;
  const t0 = process.hrtime.bigint();
  if(spell!=='none') G.castSpell(spell);
  const dt = 1 / 60;
  for (let f = 0; f < 150; f++) { // 2,5s: carga+impacto+resíduo inicial
    G.advanceTime(dt);
    G.updateVisuals(dt);
    for (const r of G.rotworms) { G.updateRotworm(r, dt); r.update(dt); }
    G.knightTick(dt);
    drawCalls.total = 0;
    try { G.render(); } catch (e) { /* render headless parcial */ }
    const c = counts();
    let tot = 0;
    for (const k of Object.keys(c)) {
      peak[k] = Math.max(peak[k] || 0, c[k]);
      sum[k] = (sum[k] || 0) + c[k]; tot += c[k];
    }
    peak.total = Math.max(peak.total || 0, tot);
    sum.total = (sum.total || 0) + tot;
    // sub-sprites: partes dentro de cada tileFx
    const parts = G.tileFx.reduce((a, t) => a + (t.parts ? t.parts.length : 0), 0);
    peak.tileParts = Math.max(peak.tileParts || 0, parts);
    sum.tileParts = (sum.tileParts || 0) + parts;
    drawPeak = Math.max(drawPeak, drawCalls.total);
    drawSum += drawCalls.total; frames++;
  }
  const ms = Number(process.hrtime.bigint() - t0) / 1e6;
  return { spell, peak, sum, drawPeak, drawAvg: Math.round(drawSum / frames),
    harnessMs: Math.round(ms) };
}

const spells = process.argv.slice(2).length ? process.argv.slice(2)
  : ['masFlam', 'masTera'];
for (const spell of spells) {
  const runs = [measure(spell, 12345), measure(spell, 98765), measure(spell, 555)];
  const med = k => runs.map(r => k(r)).sort((a, b) => a - b)[1];
  console.log(JSON.stringify({
    spell,
    peakParticles: med(r => r.peak.particles),
    peakTileFx: med(r => r.peak.tileFx),
    peakTileParts: med(r => r.peak.tileParts),
    peakManifests: med(r => r.peak.manifests),
    peakResidues: med(r => r.peak.residues),
    peakDynLights: med(r => r.peak.dynLights),
    peakTotalEntities: med(r => r.peak.total),
    entityFrames: med(r => r.sum.total),
    tilePartFrames: med(r => r.sum.tileParts),
    drawCallsPeakFrame: med(r => r.drawPeak),
    drawCallsAvgFrame: med(r => r.drawAvg),
    harnessMs150frames: med(r => r.harnessMs),
  }));
}
