'use strict';
/* Smoke test isolado para os switches gráficos; baseado no mock de relay do projeto.
   Gera o HTML por build_graphics_01.py antes de executar. Sem renderização real. */
const fs = require('fs'), path = require('path'), vm = require('vm');
const dir = __dirname;
let pass = 0, fail = 0;
function ok(cond, msg) {
  if (cond) { pass++; console.log('ok  ', msg); }
  else { fail++; console.log('FAIL', msg); }
}
const sleep = ms => new Promise(r => setTimeout(r, ms));

class Relay {
  constructor() { this.clients = new Map(); this.sent = []; this.tt = 0; }
  fetch(url) {
    const u = new URL(url);
    const parts = u.pathname.split('/').map(decodeURIComponent);
    if (parts[1] === 'publish') {
      const channel = parts[5], msg = JSON.parse(parts[7]);
      const from = u.searchParams.get('uuid');
      this.sent.push({ channel, from, msg });
      for (const [uuid, c] of this.clients) {
        if (uuid === from || c.channel !== channel) continue;
        c.queue.push(msg);
        if (c.waiter) { const w = c.waiter; c.waiter = null; w(); }
      }
      return Promise.resolve({ ok: true, json: async () => [1, 'sent'] });
    }
    // subscribe
    const channel = parts[4], uuid = u.searchParams.get('uuid');
    let c = this.clients.get(uuid);
    if (!c) { c = { channel, queue: [], waiter: null }; this.clients.set(uuid, c); }
    c.channel = channel;
    const respond = () => {
      const msgs = c.queue.splice(0).map(d => ({ d }));
      return { ok: true, json: async () => ({ t: { t: String(++this.tt) }, m: msgs }) };
    };
    if (c.queue.length) return Promise.resolve(respond());
    return new Promise(res => {
      const timer = setTimeout(() => { c.waiter = null; res(respond()); }, 25);
      c.waiter = () => { clearTimeout(timer); res(respond()); };
    });
  }
}

function loadClient(relay, room, prefsObj) {
  const els = new Map(), globalHandlers = {};
  const ctxStub = new Proxy({}, { get: (t, k) => {
    if (k === 'createImageData') return (w,h)=>({data:new Uint8ClampedArray(w*h*4)});
    if (k === 'getTransform') return ()=>({a:1,b:0,c:0,d:1,e:0,f:0});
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
      setAttribute() {}, getContext: (kind) => kind==='webgl2'?null:ctxStub,
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 416, height: 608 }),
      querySelector: (sel) => sel==='#graphics01-status'?{textContent:''}:null, querySelectorAll: () => [] };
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
      documentElement: makeEl('html'), body: makeEl('body'), head:makeEl('head'),
    },
  };
  sandbox.window = sandbox; sandbox.globalThis = sandbox;
  sandbox.window.innerWidth = 400; sandbox.window.innerHeight = 800;
  sandbox.window.AudioContext = AudioStub;
  sandbox.window.localStorage = {
    getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; } };
  vm.createContext(sandbox);
  const html=fs.readFileSync(path.join(dir,'RPG_Overhaul_Grafico_01.html'),'utf8');
  for(const script of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) vm.runInContext(script[1],sandbox);
  const G = sandbox.window.__game;
  // áudio: dispara o listener de keydown (audioInit)
  for (const fn of (globalHandlers.keydown || [])) {
    try { fn({ key: 'x', target: { tagName: 'BODY' }, preventDefault() {} }); }
    catch (e) {}
  }
  return { G, els, store, sandbox, get oscCount() { return oscCount; } };
}


const A=loadClient(new Relay(),'gfxOffline',{});const g=A.sandbox.__graphics01;
const before=JSON.stringify([A.G.player.x,A.G.player.y,A.G.player.hp,A.G.path,A.G.rotworms.length]);
for(const m of ['original','enhanced','cinematic','original']){
  if(!g.setMode(m)||g.mode!==m)throw Error('mode');
  vm.runInContext('render()',A.sandbox);
  const after=JSON.stringify([A.G.player.x,A.G.player.y,A.G.player.hp,A.G.path,A.G.rotworms.length]);
  if(before!==after) throw Error('Mudou o estado');
  console.log('PASS',m,g.backend);
}
process.exit(0);
