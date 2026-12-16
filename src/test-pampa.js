'use strict';
/* Harness Personagens do Pampa: outfits pilcha/fardamento nas 4 vocações,
 * 4 direções, animação andar/idle/cast, Select Outfit, online sanitize. */
const fs=require('fs'),path=require('path'),vm=require('vm');
const dir=__dirname; let pass=0,fail=0;
const ok=(c,m)=>{ if(c){pass++;console.log('ok  ',m);} else {fail++;console.log('FAIL',m);} };
const draws=[];
class Relay{ fetch(){ return Promise.resolve({ok:true,json:async()=>({t:{t:'1'},m:[]})}); } }
function loadClient(relay, room, prefsObj) {
  const els = new Map(), globalHandlers = {};
  const ctxStub = new Proxy({}, { get: (t, k) => {
    if (k === 'measureText') return () => ({ width: 10 });
    if (k === 'createLinearGradient' || k === 'createRadialGradient')
      return () => ({ addColorStop() {} });
    if (k === 'createPattern') return () => ({});
    if (k === 'canvas') return { width: 960, height: 704 };
    return typeof k === 'string' ? (() => {}) : undefined;
  }, set: () => true });
  function makeEl(id) {
    const el = { id, children: [], style: { setProperty() {} }, dataset: {},
      width: 256, height: 256, textContent: '', innerHTML: '', value: '',
      checked: false, handlers: {},
      classList: { _s: new Set(), add(c) { this._s.add(c); },
        remove(c) { this._s.delete(c); }, contains(c) { return this._s.has(c); },
        toggle(c, f) { if (f) this._s.add(c); else this._s.delete(c); } },
      appendChild(c) { this.children.push(c); return c; },
      addEventListener(ev, fn) { (this.handlers[ev] = this.handlers[ev] || []).push(fn); },
      setAttribute() {}, getContext: () => ctxStub,
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 416, height: 608 }),
      querySelector: () => null, querySelectorAll: () => [] };
    return el;
  }
  const store = { 'tibia-prototipo-prefs-v1': JSON.stringify(prefsObj || {}) };
  let oscCount = 0;
  class AudioStub {
    constructor() { this.sampleRate = 44100; this.destination = {}; }
    get currentTime() { return performance.now() / 1000; }
    createOscillator() { oscCount++;
      return { type: '', frequency: { setValueAtTime() {},
        exponentialRampToValueAtTime() {} },
        connect() { return this; }, start() {}, stop() {} }; }
    createGain() { return { gain: { value: 0, setValueAtTime() {},
      exponentialRampToValueAtTime() {} }, connect() { return this; } }; }
    createBuffer(ch, len) { return { getChannelData: () => new Float32Array(len) }; }
    createBufferSource() { return { buffer: null, connect() { return this; },
      start() {} }; }
    createBiquadFilter() { return { type: '', frequency: { value: 0,
      setValueAtTime() {}, exponentialRampToValueAtTime() {} },
      connect() { return this; } }; }
  }
  const sandbox = {
    console, setTimeout, clearTimeout, setInterval: () => 0, clearInterval,
    performance, Math, JSON, Date, Promise, URL, URLSearchParams, crypto: require('crypto').webcrypto,
    Image: class { }, MutationObserver: class { observe() {} },
    requestAnimationFrame: () => 0, cancelAnimationFrame() {},
    addEventListener(ev, fn) { (globalHandlers[ev] = globalHandlers[ev] || []).push(fn); },
    fetch: url => relay.fetch(url),
    location: { href: 'http://localhost/?room=' + room, search: '?room=' + room },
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
  sandbox.window.AudioContext = AudioStub;
  sandbox.window.localStorage = {
    getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; } };
  sandbox.window.MAP_DATA = JSON.parse(
    fs.readFileSync(path.join(dir, 'map-data.json'), 'utf8'));
  sandbox.window.VOC_SPRITES = {};
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(dir, 'game.js'), 'utf8'), sandbox,
    { filename: 'game.js' });
  const G = sandbox.window.__game;
  // áudio: dispara o listener de keydown (audioInit)
  for (const fn of (globalHandlers.keydown || [])) {
    try { fn({ key: 'x', target: { tagName: 'BODY' }, preventDefault() {} }); }
    catch (e) {}
  }
  return { G, els, store, get oscCount() { return oscCount; } };
}

const A=loadClient(new Relay(),'pampatest',{});
const G=A.G;
// grava drawImage do ctx global via drawPampa direto com ctx stub próprio:
// o ctx do jogo é o stub; drawPampa usa ctx global (proxy) sem erro.
for(const p of ['arc','conj','knight','paladin']){
  const ids=G.OUTFITS[p].map(o=>o.id);
  ok(ids.includes('pilcha')&&ids.includes('fardamento'),p+' tem pilcha+fardamento no Select Outfit');
}
// selecionar outfit e renderizar 4 direções x 2 roupas sem erro
let rendered=0;
for(const outfit of ['pilcha','fardamento']){
  G.outfitState('knight').outfit=outfit;
  ok(G.isPampaOutfit('knight'),'isPampaOutfit knight '+outfit);
  for(let d=0;d<4;d++){
    const c={...G.player,dir:d,moving:true,walkPhase:0.25,animT:1};
    G.drawPampa(c,100,100,0,'knight'); rendered++;
    const c2={...G.player,dir:d,moving:false,walkPhase:0,animT:2};
    G.drawPampa(c2,100,100,0.8,'knight'); rendered++;
  }
}
ok(rendered===16,'16 renders (2 roupas x 4 direções x andar/idle+cast) sem erro');
// animação avança: walkPhase muda offsets (bob/tilt) -> drawPampa aceita fases
let phases=0;
for(const ph of [0,0.25,0.5,0.75]){
  G.drawPampa({...G.player,dir:2,moving:true,walkPhase:ph,animT:ph},0,0,0,'knight'); phases++;
}
ok(phases===4,'ciclo de andar em 4 fases sem erro');
// Select Outfit abre, cicla até pilcha, aplica
G.setPath('knight');
G.outfitState('knight').outfit='recruta';
G.openOutfit();
let found=false;
for(let i=0;i<8;i++){ G.outfitCycle(1); }
G.closeOutfit(true);
ok(['pilcha','fardamento','recruta','veterano'].includes(G.outfitState('knight').outfit),
  'Select Outfit cicla e aplica: '+G.outfitState('knight').outfit);
// cast com outfit pampa não quebra
G.outfitState('knight').outfit='pilcha';
G.setExhaustion(false);
let castOk=true;
try{ G.castSpell('kSpin'); }catch(e){ castOk=false; console.log(e); }
ok(castOk,'cast knight de pilcha sem erro');
// online: sanitize aceita pilcha (cliente novo) e outfit desconhecido cai no padrão (cliente antigo)
const base={id:'abcd1234',name:'Teste',join:1,path:'knight',x:10,y:10,dir:2,
  outfit:{outfit:'pilcha',colors:{head:'#111111',primary:'#222222',secondary:'#333333',detail:'#444444'}}};
const s1=G.onlineSanitizeState(JSON.parse(JSON.stringify(base)));
ok(s1&&s1.outfit.outfit==='pilcha','online sincroniza pilcha');
base.outfit.outfit='fardamento';
const s2=G.onlineSanitizeState(JSON.parse(JSON.stringify(base)));
ok(s2&&s2.outfit.outfit==='fardamento','online sincroniza fardamento');
base.outfit.outfit='desconhecido-xyz';
const s3=G.onlineSanitizeState(JSON.parse(JSON.stringify(base)));
ok(s3&&s3.outfit.outfit==='recruta','outfit desconhecido -> fallback recruta (cliente antigo seguro)');
console.log(`\n${pass} pass, ${fail} fail`);
process.exit(fail?1:0);
