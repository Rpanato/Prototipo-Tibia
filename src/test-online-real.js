'use strict';
/* Teste online REAL: 2 clientes vm no relay PubNub demo (rede de verdade).
 * Uso: node test-online-real.js  (sala aleatória, ~20s) */
const fs = require('fs'), path = require('path'), vm = require('vm');
const dir = __dirname;
let pass = 0, fail = 0;
function ok(c, m) { if (c) { pass++; console.log('ok  ', m); }
  else { fail++; console.log('FAIL', m); } }
const sleep = ms => new Promise(r => setTimeout(r, ms));

function loadClient(room) {
  const els = new Map();
  const ctxStub = new Proxy({}, { get: (t, k) => {
    if (k === 'measureText') return () => ({ width: 10 });
    if (k === 'createLinearGradient' || k === 'createRadialGradient')
      return () => ({ addColorStop() {} });
    if (k === 'canvas') return { width: 960, height: 704 };
    return typeof k === 'string' ? (() => {}) : undefined;
  }, set: () => true });
  function makeEl(id) {
    return { id, children: [], style: { setProperty() {} }, dataset: {},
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
  }
  const store = {};
  const sandbox = {
    console, setTimeout, clearTimeout, setInterval: () => 0, clearInterval,
    performance, Math, JSON, Date, Promise, URL, URLSearchParams,
    crypto: require('crypto').webcrypto, fetch,
    Image: class { }, MutationObserver: class { observe() {} },
    requestAnimationFrame: () => 0, cancelAnimationFrame() {},
    addEventListener() {},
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
  sandbox.window.localStorage = {
    getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; } };
  sandbox.window.MAP_DATA = JSON.parse(
    fs.readFileSync(path.join(dir, 'map-data.json'), 'utf8'));
  sandbox.window.VOC_SPRITES = {};
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(dir, 'game.js'), 'utf8'), sandbox,
    { filename: 'game.js' });
  return { G: sandbox.window.__game, els, store };
}
function step(c, dt) {
  const G = c.G;
  G.advanceTime(dt);
  G.cooldowns.attack = Math.max(0, G.cooldowns.attack - dt);
  G.cooldowns.healing = Math.max(0, G.cooldowns.healing - dt);
  G.cooldowns.support = Math.max(0, G.cooldowns.support - dt);
  G.knightTick(dt); G.updateAutoAttack(dt); G.player.update(dt);
  for (const r of G.rotworms) { G.updateRotworm(r, dt); r.update(dt);
    if (r.flashT > 0) r.flashT -= dt; }
  G.updateVisuals(dt); G.onlineTick(dt);
}
async function run(clients, seconds) {
  const end = Date.now() + seconds * 1000;
  while (Date.now() < end) {
    for (const c of clients) step(c, 0.05);
    await sleep(50);
  }
}
function setPlayer(c, x, y, dir) {
  const G = c.G;
  G.player.x = x; G.player.y = y; G.player.px = x; G.player.py = y;
  G.player.fromX = x; G.player.fromY = y; G.player.path = [];
  if (dir !== undefined) G.player.dir = dir;
  G.onlineBroadcastState();
}

(async () => {
  const room = 'pkt2' + Math.random().toString(36).slice(2, 8);
  console.log('sala real:', room, '(relay PubNub demo)');
  const A = loadClient(room); A.G.ONLINE.joinTs = 1000; A.G.ONLINE.name = 'AliceReal';
  const B = loadClient(room); B.G.ONLINE.joinTs = 2000; B.G.ONLINE.name = 'BetoReal';
  for (const c of [A, B]) { c.G.setExhaustion(false); c.G.onlineBroadcastState(); }
  await run([A, B], 4);
  ok(A.G.ONLINE.connected && B.G.ONLINE.connected, 'conectados no relay real');
  ok(A.G.ONLINE.remotes.has(B.G.ONLINE.id) && B.G.ONLINE.remotes.has(A.G.ONLINE.id),
     'presença mútua na sala');
  ok(A.G.isMobHost() && B.G.EXT2.gotFull,
     'host eleito + mobfull recebido no relay real');
  const mob0 = A.G.rotworms[0], uid0 = A.G.mobUid(mob0);
  mob0.x = 24; mob0.y = 16; mob0.px = 24; mob0.py = 16; mob0.hp = 41;
  mob0.path = []; mob0.moveT = 0;
  await run([A, B], 2);
  const mob0B = B.G.rotworms.find(r => B.G.mobUid(r) === uid0);
  ok(mob0B && mob0B.hp === 41 && Math.hypot(mob0B.px - mob0.px, mob0B.py - mob0.py) < 1.2,
     `mesmo mob no relay real (B px=${mob0B && mob0B.px.toFixed(2)} hp=${mob0B && mob0B.hp})`);
  setPlayer(A, 21, 14, 1); setPlayer(B, 23, 14, 3);
  A.G.setPath('conj'); A.G.setPk(true); B.G.setPk(true);
  await run([A, B], 1.5);
  B.G.player.hp = 600;
  A.G.castSpell('masFlam');
  await run([A, B], 2.5);
  ok(B.G.player.hp < 600 && B.G.EXT2.pkReceived >= 1,
     `spell PK no relay real: Beto HP ${Math.round(B.G.player.hp)}`);
  ok(B.G.EXT2.remoteCasts >= 1, 'animação da spell do outro no relay real');
  B.G.setOtherSpells(false); B.G.player.hp = 600;
  const skipped = B.G.EXT2.remoteCastsSkipped;
  A.G.advanceTime(1.2); A.G.castSpell('flamHur');
  await run([A, B], 2);
  ok(B.G.EXT2.remoteCastsSkipped > skipped && B.G.player.hp < 600,
     `toggle OFF no relay real: sem animação, dano continua (HP ${Math.round(B.G.player.hp)})`);
  A.G.onlineSend({ v: 1, k: 'bye', id: A.G.ONLINE.id });
  B.G.onlineSend({ v: 1, k: 'bye', id: B.G.ONLINE.id });
  await sleep(300);
  console.log(`\n${pass} ok, ${fail} falhas`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
