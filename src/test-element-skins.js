'use strict';
/* Harness das skins por elemento: node test-element-skins.js
 * - renderer: elementos x direções x addons x sexo distintos, hollow
 *   irregular/inclinado, identidade sob recolorização, knight e clássicos
 *   idênticos ao backup pré-skins (/tmp/pixel-char.js.bak-skins, se houver)
 * - game.js (vm + stubs DOM): migração de saves antigos, Select Outfit
 *   (chips/ciclo/addons/sexo), online local/sanitize e caminho remoto. */
const fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto');
const dir = __dirname;
const draw = require(path.join(dir, 'pixel-char.js'));
const SKINS = draw.ELEMENT_SKINS, ELS = Object.keys(SKINS);
let pass = 0, fail = 0;
function ok(cond, msg) { if (cond) { pass++; } else { fail++; console.log('FAIL', msg); } }
function hash(r) { return crypto.createHash('md5')
  .update(JSON.stringify(r.pixels)).digest('hex'); }
function ras(o) { return draw.rasterize({ t: 1.3, ...o }); }

// ---------- renderer ----------
for (const p of ['arc', 'conj']) {
  const seen = new Set();
  for (const el of ['classico', ...ELS]) for (const d of [0, 1, 2, 3]) {
    const r = ras({ path: p, dir: d, element: el,
      colors: SKINS[el] && SKINS[el].colors });
    ok(r.pixels.length > 700, `${p}/${el}/dir${d} pixels=${r.pixels.length}`);
    const h = hash(r);
    ok(!seen.has(h), `${p}/${el}/dir${d} distinto`);
    seen.add(h);
  }
  for (const el of ELS) { // cada addon muda a silhueta; combinados também
    const base = hash(ras({ path: p, dir: 2, element: el, colors: SKINS[el].colors }));
    const hs = [base];
    for (const a of [{ addon1: 1 }, { addon2: 1 }, { addon3: 1 },
                     { addon1: 1, addon2: 1, addon3: 1 }]) {
      const h = hash(ras({ path: p, dir: 2, element: el,
        colors: SKINS[el].colors, ...a }));
      ok(!hs.includes(h), `${p}/${el} addon ${JSON.stringify(a)} muda desenho`);
      hs.push(h);
    }
    const fem = hash(ras({ path: p, dir: 2, element: el, sex: 'f',
      colors: SKINS[el].colors }));
    ok(fem !== base, `${p}/${el} fem != masc`);
  }
}
// paladin San + addon3 clássico + fem
{
  const base = hash(ras({ path: 'paladin', dir: 2, element: 'san', colors: SKINS.san.colors }));
  for (const a of [{ addon1: 1 }, { addon2: 1 }, { addon3: 1 },
                   { addon1: 1, addon2: 1, addon3: 1 }, { sex: 'f' }])
    ok(hash(ras({ path: 'paladin', dir: 2, element: 'san',
      colors: SKINS.san.colors, ...a })) !== base, `paladin san ${JSON.stringify(a)}`);
  ok(hash(ras({ path: 'paladin', dir: 2, addon3: 1 })) !==
     hash(ras({ path: 'paladin', dir: 2 })), 'paladin classico addon3 (cruz)');
  for (const d of [0, 1, 2, 3])
    ok(ras({ path: 'paladin', dir: d, element: 'san',
      colors: SKINS.san.colors }).pixels.length > 700, `paladin san dir${d}`);
}
// hollow: núcleo negro irregular (não simétrico) + anel inclinado
{
  const r = ras({ path: 'arc', dir: 2, element: 'hollow', addon3: 1,
    colors: SKINS.hollow.colors });
  const black = r.pixels.filter(p => { const m = /rgb\((\d+),(\d+),(\d+)\)/.exec(p[2]);
    return m && +m[1] < 40 && +m[2] < 34 && +m[3] < 40 &&
      Math.abs(p[0] - 34) < 9 && p[1] > 32 && p[1] < 50; });
  ok(black.length > 25, `hollow nucleo negro pixels=${black.length}`);
  const set = new Set(black.map(p => p[0] + ',' + p[1]));
  const cx = black.reduce((a, p) => a + p[0], 0) / black.length;
  let asym = 0;
  for (const p of black) if (!set.has(Math.round(2 * cx - p[0]) + ',' + p[1])) asym++;
  ok(asym > 3, `hollow nucleo irregular (assimetria=${asym})`);
  // anel: pixels roxos longe do centro, mais altos à esquerda que à direita (inclinado)
  const ring = r.pixels.filter(p => Math.abs(p[0] - 34) > 14 &&
    /rgb\((1[0-9][0-9]|2[0-9][0-9]),[0-9]+,(1[0-9][0-9]|2[0-9][0-9])\)/.test(p[2]));
  const L = ring.filter(p => p[0] < 34), R = ring.filter(p => p[0] > 34);
  ok(L.length > 3 && R.length > 3, `hollow anel lados L=${L.length} R=${R.length}`);
  const avg = a => a.reduce((s, p) => s + p[1], 0) / Math.max(1, a.length);
  ok(Math.abs(avg(L) - avg(R)) > 2, `hollow anel inclinado dy=${(avg(L) - avg(R)).toFixed(1)}`);
}
// identidade sob recolorização (acentos fixos)
function countColor(r, pred) { return r.pixels.filter(p => {
  const m = /rgb\((\d+),(\d+),(\d+)\)/.exec(p[2]);
  return m && pred(+m[1], +m[2], +m[3]); }).length; }
{
  const hollowPink = ras({ path: 'arc', dir: 2, element: 'hollow',
    addon1: 1, addon2: 1, addon3: 1,
    colors: { head: '#3a1030', primary: '#7e2456', secondary: '#c24d8a', detail: '#ffd1e8' } });
  ok(countColor(hollowPink, (r, g, b) => r < 45 && g < 40 && b < 55) > 25,
     'hollow rosa mantem nucleo negro');
  ok(countColor(hollowPink, (r, g, b) => b > 140 && r > 60 && r < 190 && g < 130) > 20,
     'hollow rosa mantem acento roxo');
  const mortBlue = ras({ path: 'conj', dir: 2, element: 'mort',
    addon1: 1, addon2: 1, addon3: 1,
    colors: { head: '#101828', primary: '#1d3a6e', secondary: '#3f6fd8', detail: '#7fd4ff' } });
  ok(countColor(mortBlue, (r, g, b) => r > 110 && g < 70 && b < 70) > 25,
     'mort azul mantem sigilo/sangue vermelho');
  const visGreen = ras({ path: 'arc', dir: 2, element: 'vis',
    addon1: 1, addon2: 1, addon3: 1,
    colors: { head: '#0f2a12', primary: '#1d5c2e', secondary: '#37a852', detail: '#c9f28a' } });
  ok(countColor(visGreen, (r, g, b) => b > 150 && r > 70 && g < 140) > 20,
     'vis verde mantem circuito violeta');
  const sanDark = ras({ path: 'arc', dir: 2, element: 'san', addon3: 1,
    colors: { head: '#201408', primary: '#3a2a4a', secondary: '#5a3a7a', detail: '#d0a2ff' } });
  ok(countColor(sanDark, (r, g, b) => r > 170 && g > 120 && b < 110) > 25,
     'san escuro mantem cruz dourada');
}
// knight + clássicos masc sem addon3 idênticos ao pré-skins (se backup existe)
const bak = '/tmp/pixel-char.js.bak-skins';
if (fs.existsSync(bak)) {
  fs.copyFileSync(bak, '/tmp/pixel-char-old.js');
  const old = require('/tmp/pixel-char-old.js');
  for (const outfit of ['recruta', 'veterano']) for (const sex of ['m', 'f'])
    for (const d of [0, 1, 2, 3]) for (const a of [{}, { addon1: 1, addon2: 1, addon3: 1 }]) {
      const o = { path: 'knight', dir: d, outfit, sex, t: 1.3, ...a };
      ok(hash(draw.rasterize(o)) === hash(old.rasterize(o)),
         `knight intacto ${outfit}/${sex}/dir${d}/${JSON.stringify(a)}`);
    }
  for (const p of ['arc', 'conj', 'paladin']) for (const d of [0, 2]) {
    const o = { path: p, dir: d, t: 1.3 };
    ok(hash(draw.rasterize(o)) === hash(old.rasterize(o)), `${p} classico intacto dir${d}`);
  }
} else console.log('(sem backup pre-skins: regressao knight nao comparada)');

// ---------- game.js em vm ----------
function loadGame(prefsObj) {
  const els = new Map();
  const ctxStub = new Proxy({}, { get: (t, k) => {
    if (k === 'measureText') return () => ({ width: 10 });
    if (k === 'createLinearGradient' || k === 'createRadialGradient')
      return () => ({ addColorStop() {} });
    if (k === 'canvas') return { width: 960, height: 704 };
    return typeof k === 'string' ? (() => {}) : undefined;
  }, set: () => true });
  function makeEl(id) {
    const el = { id, children: [], style: { setProperty() {} }, dataset: {}, width: 256, height: 256,
      textContent: '', innerHTML: '', value: '', checked: false,
      classList: { _s: new Set(), add(c) { this._s.add(c); },
        remove(c) { this._s.delete(c); }, contains(c) { return this._s.has(c); },
        toggle(c, force) { if (force) this._s.add(c); else this._s.delete(c); } },
      appendChild(c) { this.children.push(c); return c; },
      addEventListener() {}, setAttribute() {}, getContext: () => ctxStub,
      querySelector: () => null, querySelectorAll: () => [] };
    return el;
  }
  const store = { 'tibia-prototipo-prefs-v1': JSON.stringify(prefsObj || {}) };
  const sandbox = {
    console, setTimeout, clearTimeout, setInterval, clearInterval,
    performance, Math, JSON, Date, Promise, URL, Image: class { },
    MutationObserver: class { observe() {} },
    requestAnimationFrame: () => 0, cancelAnimationFrame() {},
    addEventListener() {}, fetch: () => Promise.reject(new Error('offline')),
    location: { href: 'http://localhost/?room=test', search: '?room=test' },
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
  return { G: sandbox.window.__game, sandbox, els, store };
}
{
  const { G, els } = loadGame({});
  ok(G.OUTFITS.arc.filter(o => o.element).length === 7, 'arc tem 7 skins de elemento');
  ok(G.OUTFITS.conj.filter(o => o.element).length === 7, 'conj tem 7 skins de elemento');
  ok(G.OUTFITS.paladin.some(o => o.id === 'san' && o.element === 'san'), 'paladin San');
  ok(G.OUTFITS.knight.length === 2, 'knight outfits intactos');
  // metadata game == renderer
  for (const el of ELS) {
    ok(JSON.stringify(G.ELEMENT_OUTFITS[el].colors) ===
       JSON.stringify(SKINS[el].colors), `paleta ${el} game==renderer`);
    ok(JSON.stringify(G.ELEMENT_OUTFITS[el].addons) ===
       JSON.stringify(SKINS[el].addons), `labels ${el} game==renderer`);
  }
  // Select Outfit: chips criados, selecionar hollow aplica paleta+element
  const chips = els.get('outfit-elements').children
    .filter(c => c.dataset && c.dataset.element);
  ok(chips.length === 8, `chips de elemento=${chips.length} (classico+7)`);
  G.openOutfit();
  G.outfitSelectElement('hollow');
  ok(G.outfitUI.draft.outfit === 'hollow' &&
     G.outfitUI.draft.element === 'hollow', 'chip hollow seleciona skin');
  ok(G.outfitUI.draft.colors.primary === SKINS.hollow.colors.primary,
     'chip hollow aplica paleta');
  G.outfitUI.draft.addon1 = true; G.outfitUI.draft.addon3 = true;
  G.outfitUI.draft.sex = 'f';
  G.closeOutfit(true);
  const st = G.outfitState('arc');
  ok(st.element === 'hollow' && st.addon1 && st.addon3 && st.sex === 'f',
     'estado salvo: element/addon3/sexo');
  // ciclo de outfit nao apaga cor customizada
  G.openOutfit();
  G.outfitUI.draft.colors.primary = '#123456';
  G.outfitCycle(1);
  ok(G.outfitUI.draft.colors.primary === '#123456',
     'ciclo preserva cor customizada');
  ok(G.outfitUI.draft.element === G.outfitElementOf('arc', G.outfitUI.draft.outfit),
     'ciclo sincroniza element');
  G.closeOutfit(false);
  // online local carrega element/addon3/sexo
  G.ONLINE.id = 'local-1';
  const local = G.onlineLocalState();
  ok(local.outfit.element === 'hollow' && local.outfit.addon3 === true &&
     local.outfit.sex === 'f', 'onlineLocalState element/addon3/sexo');
  // sanitize: remoto novo, antigo sem element, element sem outfit, lixo
  const base = { v: 1, k: 'state', id: 'remote-1', name: 'Remoto', join: 1,
    path: 'conj', x: 5, y: 5, dir: 2, moving: false };
  let s = G.onlineSanitizeState({ ...base, outfit: { outfit: 'vis',
    element: 'vis', sex: 'f', addon1: true, addon2: false, addon3: true,
    colors: SKINS.vis.colors } });
  ok(s && s.outfit.outfit === 'vis' && s.outfit.element === 'vis' &&
     s.outfit.addon3 && s.outfit.sex === 'f', 'sanitize remoto vis completo');
  s = G.onlineSanitizeState({ ...base, outfit: { outfit: 'bruxo',
    addon1: true, colors: {} } }); // cliente antigo, sem element/addon3/sexo
  ok(s && s.outfit.outfit === 'bruxo' && s.outfit.element === 'classico' &&
     s.outfit.addon3 === false && s.outfit.sex === 'm',
     'sanitize cliente antigo sem element');
  s = G.onlineSanitizeState({ ...base, path: 'arc',
    outfit: { outfit: 'desconhecido', element: 'frigo', colors: {} } });
  ok(s && s.outfit.outfit === 'frigo' && s.outfit.element === 'frigo',
     'sanitize element valido sem outfit conhecido');
  s = G.onlineSanitizeState({ ...base, path: 'paladin',
    outfit: { outfit: 'san', element: 'hollow', sex: 'f', addon3: true,
      colors: SKINS.san.colors } });
  ok(s && s.outfit.element === 'san', 'sanitize paladin element deriva do outfit');
  s = G.onlineSanitizeState({ ...base, path: 'knight',
    outfit: { outfit: 'guardian', element: 'hollow', colors: {} } });
  ok(s && s.outfit.outfit === 'recruta' && s.outfit.addon2 &&
     s.outfit.element === 'classico', 'sanitize knight legacy intacto');
  // caminho remoto: estado sanitizado alimenta o mesmo renderer
  const remote = G.onlineSanitizeState({ ...base, outfit: { outfit: 'mort',
    element: 'mort', sex: 'f', addon1: true, addon2: true, addon3: true,
    colors: SKINS.mort.colors } });
  const rr = draw.rasterize({ path: remote.path, dir: remote.dir,
    outfit: remote.outfit.outfit, element: remote.outfit.element,
    sex: remote.outfit.sex, addon1: remote.outfit.addon1,
    addon2: remote.outfit.addon2, addon3: remote.outfit.addon3,
    colors: remote.outfit.colors, t: 1.3 });
  ok(rr.pixels.length > 700, 'remoto renderiza com a skin dele');
  // pixelOpts local/preview usa element do estado ativo
  const opts = G.pixelOpts(G.player, 0, 0, 0, 'arc');
  ok(opts.element === 'hollow' && opts.addon3 === true && opts.sex === 'f',
     'pixelOpts carrega element/addon3/sexo');
}
// migração de saves antigos
{
  const { G } = loadGame({ outfits: {
    arc: { outfit: 'runico', addon1: true, addon2: true,
      colors: { primary: '#111111' } },              // sem sex/element/addon3
    conj: { outfit: 'bruxo', addon2: true, colors: {} },
    knight: { outfit: 'executioner', addon1: true, colors: {} },
    paladin: { outfit: 'cruzado', addon1: true, colors: {} },
  } });
  let st = G.outfitState('arc');
  ok(st.outfit === 'runico' && st.element === 'classico' && st.sex === 'm' &&
     st.addon3 === false && st.colors.primary === '#111111',
     'migracao arc antigo preserva outfit/cor');
  st = G.outfitState('conj');
  ok(st.outfit === 'bruxo' && st.element === 'classico', 'migracao conj bruxo');
  st = G.outfitState('knight');
  ok(st.outfit === 'recruta' && st.addon3 === true && st.addon1 === true,
     'migracao knight legacy intacta');
  st = G.outfitState('paladin');
  ok(st.outfit === 'cruzado' && st.element === 'classico' && st.addon3 === false,
     'migracao paladin antigo');
}
{
  const { G } = loadGame({ outfits: {
    arc: { outfit: 'hollow', sex: 'f', addon3: true }, // sem cores salvas
    conj: { element: 'tera', sex: 'f', addon2: true, colors: {} }, // sem outfit
  } });
  let st = G.outfitState('arc');
  ok(st.element === 'hollow' &&
     st.colors.primary === SKINS.hollow.colors.primary,
     'save hollow sem cores usa paleta do elemento');
  st = G.outfitState('conj');
  ok(st.outfit === 'tera' && st.element === 'tera',
     'save so com element cai na skin do elemento');
}
console.log(`\n${pass} ok, ${fail} falhas`);
process.exit(fail ? 1 : 0);
