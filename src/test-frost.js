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

const A=loadClient(new Relay(),'frosttest',{});
const G=A.G;
ok(G.MOUNT_IDS.join(',')==='none,frost,frost-prata,frost-dourado','3 montarias + sem montaria');
// render 3 montarias x 4 direcoes x andar/idle+cast
let rendered=0;
for(const mount of ['frost','frost-prata','frost-dourado']){
  G.outfitState('knight').mount=mount;
  ok(G.activeMount('knight')===mount,'activeMount '+mount);
  for(let d=0;d<4;d++){
    G.drawMount({...G.player,dir:d,moving:true,walkPhase:0.25,animT:1},100,100,0,'knight'); rendered++;
    G.drawMount({...G.player,dir:d,moving:false,walkPhase:0,animT:2},100,100,0.8,'knight'); rendered++;
  }
}
ok(rendered===24,'24 renders (3 montarias x 4 direcoes x andar/idle+cast) sem erro');
// selecionar/trocar/desmontar pelo Select Outfit
G.setPath('knight'); G.outfitState('knight').mount='none';
G.openOutfit(); G.mountCycle(1);
ok(G.outfitUI.draft.mount==='frost','mountCycle -> frost');
G.mountCycle(1); G.mountCycle(1);
ok(G.outfitUI.draft.mount==='frost-dourado','mountCycle -> dourado');
G.closeOutfit(true);
ok(G.outfitState('knight').mount==='frost-dourado','aplica montaria dourada');
ok(G.player.speed>4.6,'velocidade maior montado: '+G.player.speed);
ok(G.outfitState('arc').mount==='frost-dourado','montaria propaga pras vocacoes');
G.openOutfit(); G.mountCycle(1); G.closeOutfit(true);
ok(G.outfitState('knight').mount==='none'&&G.player.speed===4.6,'desmonta e velocidade volta');
// andar animado fases + cast montado
G.outfitState('knight').mount='frost-prata'; G.updateMountSpeed();
let phases=0;
for(const ph of [0,0.25,0.5,0.75]){ G.drawMount({...G.player,dir:1,moving:true,walkPhase:ph,animT:ph},0,0,0,'knight'); phases++; }
ok(phases===4,'ciclo de andar montado em 4 fases');
G.setExhaustion(false);
let castOk=true; try{ G.castSpell('kSpin'); }catch(e){ castOk=false; console.log(e); }
ok(castOk,'cast knight montado sem erro');
// online sanitize + fallback cliente antigo
const base={id:'abcd1234',name:'Teste',join:1,path:'knight',x:10,y:10,dir:2,
  outfit:{outfit:'recruta',mount:'frost-dourado',colors:{head:'#111111',primary:'#222222',secondary:'#333333',detail:'#444444'}}};
const s1=G.onlineSanitizeState(JSON.parse(JSON.stringify(base)));
ok(s1&&s1.outfit.mount==='frost-dourado','online sincroniza montaria dourada');
delete base.outfit.mount;
const s2=G.onlineSanitizeState(JSON.parse(JSON.stringify(base)));
ok(s2&&s2.outfit.mount==='none','cliente antigo sem mount -> none');
base.outfit.mount='dragao-inventado';
const s3=G.onlineSanitizeState(JSON.parse(JSON.stringify(base)));
ok(s3&&s3.outfit.mount==='none','mount desconhecida -> none');
// local state carrega mount
G.outfitState('knight').mount='frost';
const ls=G.onlineLocalState();
ok(ls.outfit.mount==='frost','onlineLocalState envia mount');
// clip anti-parede: montaria encostada em parede N/S/L/O gera retângulo
// de corte exatamente no sqm da parede; chão livre não corta nada
{
  const dirs={norte:[0,-1],sul:[0,1],leste:[1,0],oeste:[-1,0]};
  for(const [nome,[dx,dy]] of Object.entries(dirs)){
    let spot=null;
    for(let y=2;y<80&&!spot;y++)for(let x=2;x<80;x++)
      if(!G.blocked(x,y)&&G.blocked(x+dx,y+dy)){ spot={x,y}; break; }
    ok(!!spot,'achou parede '+nome+' pra teste');
    if(spot){ const rects=G.mountWallRects({px:spot.x,py:spot.y},100,100);
      ok(rects.some(r=>r.tx===spot.x+dx&&r.ty===spot.y+dy&&
        r.x===100+dx*32&&r.y===100+dy*32&&r.w===32&&r.h===32),
        'clip corta parede '+nome+' na borda do sqm'); }
  }
  let open=null;
  for(let y=3;y<80&&!open;y++)for(let x=3;x<80;x++){
    let free=true;
    for(let dy=-2;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)
      if(G.blocked(x+dx,y+dy)) free=false;
    if(free) open={x,y}; }
  ok(!!open&&G.mountWallRects({px:open.x,py:open.y},100,100).length===0,
    'chao livre: nenhum corte, montaria inteira');
  // desenha montado encostado em parede sem erro (clip evenodd no stub)
  G.outfitState('knight').mount='frost';
  let clipOk=true;
  try{ G.drawMount({...G.player,px:2,py:2,dir:2,moving:false,walkPhase:0,animT:1},100,100,0,'knight'); }
  catch(e){ clipOk=false; console.log(e); }
  ok(clipOk,'drawMount com clip anti-parede sem erro');
}
console.log(`\n${pass} pass, ${fail} fail`);
process.exit(fail?1:0);
