'use strict';
/* Harness parte 2: node test-pacote2.js
 * Relay falso em memória com o mesmo protocolo do PubNub demo
 * (publish/subscribe por canal), 3 clientes vm na mesma sala.
 * Cobre: spells no PK (área/alvo/knight/paladin/sem PK/cura), lock em
 * jogador (clique/ciclar/exori persegue), mobs sincronizados (snapshot,
 * dano/morte/respawn, summon/clear, join tardio, troca de host sem
 * duplicar, não-host sem IA), toggle spells dos outros, épicas com som
 * agendado e spam reduzido, morte/respawn PK. */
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

function loadClient(relay, room, prefsObj, area='', cinema=false) {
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
    Image: class {set src(v){this.complete=cinema;this.naturalWidth=cinema?1568:0;}}, MutationObserver: class { observe() {} },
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
  if(area){
    const html=fs.readFileSync(path.join(dir,'../index.html'),'utf8');
    sandbox.AREA_MAPS=JSON.parse(html.match(/window[.]AREA_MAPS = (.*);/)[1]);
    sandbox.location.href+='&map='+area;
  }
  sandbox.window.VOC_SPRITES = {};
  vm.createContext(sandbox);
  if(cinema){
    vm.runInContext(fs.readFileSync(path.join(dir,'procedural-vfx.js'),'utf8'),sandbox);
    vm.runInContext(fs.readFileSync(path.join(dir,'forest.js'),'utf8'),sandbox);
    vm.runInContext(fs.readFileSync(path.join(dir,'cinematic-vfx.js'),'utf8'),sandbox);
  }
  vm.runInContext(fs.readFileSync(path.join(dir, 'game.js'), 'utf8'), sandbox,
    { filename: 'game.js' });
  const G = sandbox.window.__game;
  // áudio: dispara o listener de keydown (audioInit)
  for (const fn of (globalHandlers.keydown || [])) {
    try { fn({ key: 'x', target: { tagName: 'BODY' }, preventDefault() {} }); }
    catch (e) {}
  }
  return { map:sandbox.MAP_DATA, G, els, store, get oscCount() { return oscCount; } };
}

function step(c, dt) {
  const G = c.G;
  G.advanceTime(dt);
  G.cooldowns.attack = Math.max(0, G.cooldowns.attack - dt);
  G.cooldowns.healing = Math.max(0, G.cooldowns.healing - dt);
  G.cooldowns.support = Math.max(0, G.cooldowns.support - dt);
  G.knightTick(dt);
  G.updateAutoAttack(dt);
  G.player.update(dt);
  for (const r of G.rotworms) { G.updateRotworm(r, dt); r.update(dt);
    if (r.flashT > 0) r.flashT -= dt; }
  G.updateVisuals(dt);
  G.onlineTick(dt);
}
async function sim(clients, seconds) {
  const dt = 0.05, steps = Math.round(seconds / dt);
  for (let i = 0; i < steps; i++) {
    for (const c of clients) step(c, dt);
    if (i % 4 === 3) await sleep(3);
  }
  await sleep(30);
}
function setPlayer(c, x, y, dir) {
  const G = c.G;
  G.player.x = x; G.player.y = y; G.player.px = x; G.player.py = y;
  G.player.fromX = x; G.player.fromY = y; G.player.path = [];
  if (dir !== undefined) G.player.dir = dir;
  G.onlineBroadcastState();
}
const mobByUid = (c, uid) => c.G.rotworms.find(r => c.G.mobUid(r) === uid);

(async () => {
  const relay = new Relay();
  const A = loadClient(relay, 'pacote2test', {});
  A.G.ONLINE.joinTs = 1000; A.G.ONLINE.name = 'Alice';
  const B = loadClient(relay, 'pacote2test', {});
  B.G.ONLINE.joinTs = 2000; B.G.ONLINE.name = 'Beto';
  for (const c of [A, B]) { c.G.setExhaustion(false); c.G.onlineBroadcastState(); }
  await sim([A, B], 1.0);
  ok(A.G.ONLINE.connected && B.G.ONLINE.connected, 'dois clientes conectados no relay');
  ok(A.G.isMobHost() && !B.G.isMobHost(), 'host = menor join (Alice)');
  ok(B.G.EXT2.gotFull, 'não-host recebeu snapshot completo (mobfull)');
  ok(A.G.rotworms.length === B.G.rotworms.length &&
     A.G.rotworms.every(r => mobByUid(B, A.G.mobUid(r))),
     `mesmos mobs nos dois clientes (${A.G.rotworms.length})`);

  // --- mobs sincronizados: posição/HP/direção pelo snapshot do host
  const mob0 = A.G.rotworms[0], uid0 = A.G.mobUid(mob0);
  mob0.x = 24; mob0.y = 16; mob0.px = 24; mob0.py = 16; mob0.dir = 1;
  mob0.hp = 33; mob0.path = []; mob0.moveT = 0;
  await sim([A, B], 0.6);
  const mob0B = mobByUid(B, uid0);
  ok(mob0B && Math.abs(mob0B.px - 24) < 0.9 && Math.abs(mob0B.py - 16) < 0.9 &&
     mob0B.hp === 33,
     `snapshot: mesmo mob pos/HP no cliente B (px=${mob0B.px.toFixed(2)} hp=${mob0B.hp} dir=${mob0B.dir})`);
  // não-host não simula IA: sem snapshot novo, mob não persegue o Beto
  setPlayer(B, 24, 18, 0);
  for (let i = 0; i < 10; i++) step(B, 0.05); // assenta a interpolação
  const beforePx = mob0B.px, beforePy = mob0B.py;
  for (let i = 0; i < 20; i++) step(B, 0.05);
  ok(Math.hypot(mob0B.px - beforePx, mob0B.py - beforePy) < 0.12,
     'não-host não simula IA do mob (fica no snapshot)');
  await sim([A, B], 0.4);

  // --- PK: área (mas flam épico) acerta jogador PK
  setPlayer(A, 21, 14, 1); setPlayer(B, 23, 14, 3);
  A.G.setPath('conj'); B.G.setPath('conj');
  A.G.setPk(true); B.G.setPk(true);
  await sim([A, B], 0.6);
  const hpB0 = B.G.player.hp;
  A.G.castSpell('masFlam');
  await sim([A, B], 0.95);
  ok(B.G.player.hp < hpB0 && hpB0 - B.G.player.hp >= 25 &&
     hpB0 - B.G.player.hp <= 190,
     `PK área: mas flam deu ${Math.round(hpB0 - B.G.player.hp)} de dano no Beto (HP ${Math.round(B.G.player.hp)})`);
  ok(A.G.EXT2.pkHits >= 1 && B.G.EXT2.pkReceived >= 1,
     'dano PK sincronizado por pkhit (hits/recebidos)');
  ok(A.G.EXT2.epicLog.some(e => e.spell === 'masFlam') &&
     B.G.EXT2.epicLog.some(e => e.spell === 'masFlam'),
     'épica mas flam disparou nos dois (carga+impacto)');
  ok(A.G.EXT2.soundLog.some(e => e.kind === 'fire' && e.phase === 'charge') &&
     A.G.EXT2.soundLog.some(e => e.kind === 'fire' && e.phase === 'impact') &&
     A.oscCount > 0,
     `som épico agendado (charge+impact, osciladores=${A.oscCount})`);
  ok(B.G.EXT2.remoteCasts >= 1, 'spell do outro renderizada (toggle ON default)');

  // spam: recast imediato não repete a épica completa
  const epicCount = A.G.EXT2.epicLog.filter(e => e.spell === 'masFlam').length;
  A.G.castSpell('masFlam');
  await sim([A, B], 0.8);
  ok(A.G.EXT2.epicLog.filter(e => e.spell === 'masFlam').length === epicCount,
     'spam: continuação reduzida, épica completa só na abertura');

  // --- sem PK: não causa nem recebe (mobs mortos p/ isolar melee)
  for (const r of A.G.rotworms) r.hp = 0;
  await sim([A, B], 1.2);
  B.G.setPk(false); await sim([A, B], 0.5);
  B.G.player.hp = 600;
  const hpB1 = B.G.player.hp;
  A.G.advanceTime(1.2); A.G.castSpell('flamHur'); // Alice PK, Beto sem PK
  await sim([A, B], 1.0);
  ok(B.G.player.hp === hpB1, 'sem PK no alvo: spell não causa dano');
  A.G.setPk(false); B.G.setPk(true); await sim([A, B], 0.5);
  const hpA1 = A.G.player.hp;
  B.G.advanceTime(1.2); B.G.castSpell('flamHur'); // Beto PK, Alice sem PK
  await sim([A, B], 1.0);
  ok(A.G.player.hp === hpA1, 'sem PK no caster/alvo: não recebe dano de spell');
  A.G.setPk(true);
  for (const r of A.G.rotworms) r.hp = r.maxHp;
  await sim([A, B], 1.2);

  // --- cura/buff não machuca
  B.G.player.hp = 500; A.G.player.hp = 400;
  A.G.castSpell('exura'); A.G.castSpell('utamo');
  await sim([A, B], 0.6);
  ok(B.G.player.hp === 500 && A.G.player.hp > 400,
     'cura/buff não machuca o jogador PK ao lado');

  // --- lock em jogador: ciclar, clicar, exori persegue
  for (const r of A.G.rotworms) r.hp = 0; // só o Beto como alvo (local Alice)
  A.G.clearLock(); A.G.cycleTarget();
  ok(A.G.locked && A.G.locked.isPlayerRemote,
     'ciclar alvo trava no jogador PK');
  for (const r of A.G.rotworms) if (r.hp <= 0) r.hp = r.maxHp;
  A.G.clearLock();
  { // clique no Beto trava
    const rB = A.G.ONLINE.remotes.get(B.G.ONLINE.id);
    const camX = A.G.player.px - (A.G.VIEW_W - 1) / 2;
    const camY = A.G.player.py - (A.G.VIEW_H - 1) / 2;
    const ev = { clientX: (rB.px - camX + 0.5) / A.G.VIEW_W * 416,
      clientY: (rB.py - camY + 0.5) / A.G.VIEW_H * 608 };
    const canvas = A.els.get('game');
    for (const fn of (canvas.handlers.pointerdown || [])) fn(ev);
    ok(A.G.locked && A.G.locked.isPlayerRemote,
       'clicar no jogador PK trava o lock nele');
  }
  B.G.player.hp = 600;
  setPlayer(B, 25, 15, 3); // Beto anda; exori tem que perseguir o lock
  await sim([A, B], 0.5);
  A.G.advanceTime(1.2);
  A.G.castSpell('flam'); // exori flam no jogador travado
  await sim([A, B], 1.8);
  ok(B.G.player.hp < 600,
     `exori perseguiu o jogador travado e acertou (HP ${Math.round(B.G.player.hp)})`);

  // auto-attack persegue/bate no jogador travado (sem cast manual)
  B.G.player.hp = 600;
  await sim([A, B], 2.6);
  ok(B.G.player.hp < 600,
     `auto-attack no jogador travado acertou (HP ${Math.round(B.G.player.hp)})`);

  // --- knight e paladin no PK
  setPlayer(A, 22, 14, 1); setPlayer(B, 23, 14, 3);
  await sim([A, B], 0.5);
  A.G.setPath('knight'); B.G.player.hp = 600;
  A.G.castSpell('kExori');
  await sim([A, B], 0.6);
  ok(B.G.player.hp < 600, `knight kExori acertou PK (HP ${Math.round(B.G.player.hp)})`);
  const hpBeforeUlt = B.G.player.hp;
  A.G.advanceTime(1.2); A.G.castSpell('kUlt');
  await sim([A, B], 3.8);
  ok(B.G.player.hp < hpBeforeUlt &&
     A.G.EXT2.epicLog.some(e => e.spell === 'kUlt'),
     `Última Muralha épica explodiu no PK (HP ${Math.round(B.G.player.hp)})`);
  A.G.setPath('paladin'); B.G.player.hp = 600;
  const rB2 = A.G.ONLINE.remotes.get(B.G.ONLINE.id);
  A.G.setLock(A.G.playerProxy(rB2));
  A.G.advanceTime(1.2); A.G.castSpell('pSan');
  await sim([A, B], 0.8);
  ok(B.G.player.hp < 600, `paladin exori san acertou PK (HP ${Math.round(B.G.player.hp)})`);
  const hpBeforePMas = B.G.player.hp;
  A.G.advanceTime(1.2); A.G.castSpell('pMas');
  await sim([A, B], 1.4);
  ok(B.G.player.hp < hpBeforePMas &&
     A.G.EXT2.epicLog.some(e => e.spell === 'pMas'),
     `mas san épico acertou PK (HP ${Math.round(B.G.player.hp)})`);

  // --- toggle spells dos outros: OFF sem animação, dano continua
  A.G.setPath('conj'); setPlayer(A, 21, 14, 1); setPlayer(B, 23, 14, 3);
  await sim([A, B], 0.5);
  ok(B.G.EXT.otherSpells === true, 'toggle default ON');
  const hudBtns = B.els.get('ext-hud').children
    .filter(b => b.id === 'ext-other-spells');
  ok(hudBtns.length && hudBtns[hudBtns.length - 1].textContent ===
     'Spells dos outros: ON', 'botão visível "Spells dos outros: ON"');
  B.G.setOtherSpells(false);
  ok(JSON.parse(B.store['tibia-prototipo-prefs-v1']).otherSpells === false,
     'toggle persiste em prefs');
  B.G.tileFx.length = 0; B.G.particles.length = 0; B.G.manifests.length = 0;
  B.G.player.hp = 600;
  const skipped0 = B.G.EXT2.remoteCastsSkipped;
  A.G.advanceTime(1.2); A.G.castSpell('flamHur');
  await sim([A, B], 0.35);
  const fxOff = B.G.tileFx.length + B.G.manifests.length;
  await sim([A, B], 0.8);
  ok(B.G.EXT2.remoteCastsSkipped > skipped0 && fxOff === 0,
     `toggle OFF: nenhuma animação da spell do outro (fx=${fxOff})`);
  ok(B.G.player.hp < 600,
     `toggle OFF: dano PK continua sincronizado (HP ${Math.round(B.G.player.hp)})`);
  B.G.setOtherSpells(true);
  B.G.tileFx.length = 0; B.G.manifests.length = 0;
  const casts0 = B.G.EXT2.remoteCasts;
  A.G.advanceTime(1.2); A.G.castSpell('flamHur');
  await sim([A, B], 0.7);
  ok(B.G.EXT2.remoteCasts > casts0 &&
     (B.G.tileFx.length + B.G.manifests.length) > 0,
     'toggle ON: animação completa da spell do outro volta');

  // animação remota não causa dano duplicado em mob
  const mobHpBefore = mobByUid(B, uid0).hp;
  B.G.castSpell('masFlam', { origin: 'other' });
  await sim([B], 1.2);
  ok(mobByUid(B, uid0).hp === mobHpBefore,
     'cast origin other é só visual (sem dano em mob)');

  // --- morte/respawn PK
  B.G.player.hp = 12; setPlayer(B, 23, 14, 3); setPlayer(A, 21, 14, 1);
  await sim([A, B], 0.5);
  A.G.advanceTime(1.2); A.G.castSpell('masFlam');
  await sim([A, B], 1.4);
  ok(B.G.EXT.deadT > 0, 'spell PK matou: morte com contagem privada de 3s');
  await sim([A, B], 3.4);
  ok(B.G.EXT.deadT <= 0 && B.G.player.hp >= B.G.player.maxHp - 60 &&
     B.G.player.x === 21 && B.G.player.y === 14,
     `respawn após 3s HP cheio no início (deadT=${B.G.EXT.deadT.toFixed(2)} hp=${Math.round(B.G.player.hp)}/${B.G.player.maxHp} pos=${B.G.player.x},${B.G.player.y})`);

  // --- mobs: dano/morte/respawn sincronizados + summon/clear + join tardio
  const mob1 = A.G.rotworms[1], uid1 = A.G.mobUid(mob1);
  mob1.hp = mob1.maxHp;
  await sim([A, B], 1.3);
  B.G.damageRotworm(mobByUid(B, uid1), 9999, '#fff', 'fire', 4);
  await sim([A, B], 0.6);
  ok(mobByUid(A, uid1).hp <= 0 && mobByUid(B, uid1).hp <= 0,
     'morte de mob sincronizada (mobdead)');
  mobByUid(A, uid1).respawnT = 0.05; mobByUid(A, uid1).deathT = 0;
  await sim([A, B], 0.9);
  ok(mobByUid(A, uid1).hp > 0 && mobByUid(B, uid1).hp > 0 &&
     Math.abs(mobByUid(B, uid1).px - mobByUid(A, uid1).px) < 1.2,
     'respawn do host sincronizado nos clientes');
  const demon = B.G.summonMob('demon', 25, 12);
  await sim([A, B], 1.2);
  ok(demon && mobByUid(A, demon.uid) && mobByUid(B, demon.uid) &&
     A.G.rotworms.filter(r => r.uid === demon.uid).length === 1,
     'summon /debug sincronizado sem duplicar');
  const C = loadClient(relay, 'pacote2test', {});
  C.G.ONLINE.joinTs = 3000; C.G.ONLINE.name = 'Cris';
  C.G.setExhaustion(false); C.G.onlineBroadcastState();
  await sim([A, B, C], 1.6);
  ok(C.G.EXT2.gotFull && C.G.rotworms.length === A.G.rotworms.length &&
     !!mobByUid(C, demon.uid),
     `join tardio recebe estado completo (${C.G.rotworms.length} mobs c/ summon)`);
  const posMatch = A.G.rotworms.every(r => {
    const o = mobByUid(C, A.G.mobUid(r));
    return o && Math.abs(o.hp - r.hp) <= 1 &&
      Math.hypot(o.px - r.px, o.py - r.py) < 1.6;
  });
  ok(posMatch, 'join tardio: posição/HP dos mobs batem com o host');
  A.G.clearSummons();
  await sim([A, B, C], 1.2);
  ok(!mobByUid(A, demon.uid) && !mobByUid(B, demon.uid) &&
     !mobByUid(C, demon.uid), 'clearsummons sincronizado em todos');

  // --- troca de host sem duplicar/resetar
  const countBefore = B.G.rotworms.length;
  const uidSetBefore = new Set(B.G.rotworms.map(r => B.G.mobUid(r)));
  A.G.onlineSend({ v: 1, k: 'bye', id: A.G.ONLINE.id });
  await sleep(40);
  await sim([B, C], 1.6);
  ok(B.G.isMobHost() && !C.G.isMobHost(),
     'host saiu: próximo menor join assume');
  ok(B.G.rotworms.length === countBefore &&
     B.G.rotworms.every(r => uidSetBefore.has(B.G.mobUid(r))) &&
     C.G.rotworms.length === countBefore,
     'troca de host sem duplicar/resetar mobs');
  const mob2 = B.G.rotworms[2], uid2 = B.G.mobUid(mob2);
  mob2.x = 18; mob2.y = 18; mob2.px = 18; mob2.py = 18; mob2.hp = 21;
  mob2.path = []; mob2.moveT = 0;
  await sim([B, C], 0.8);
  const mob2C = mobByUid(C, uid2);
  ok(mob2C && Math.hypot(mob2C.px - mob2.px, mob2C.py - mob2.py) < 1.0 &&
     mob2C.hp === 21,
     `novo host sincroniza snapshot (C px=${mob2C&&mob2C.px.toFixed(2)},${mob2C&&mob2C.py.toFixed(2)} hp=${mob2C&&mob2C.hp} vs B ${mob2.px.toFixed(2)},${mob2.py.toFixed(2)} hp=${mob2.hp})`);

  // --- épicas restantes (solo): carga+silêncio+impacto com som por elemento
  const D = loadClient(relay, 'pacote2solo', {});
  D.G.setExhaustion(false);
  const epicCases = [['arc','masTera','earth'],['conj','masHollow','hollow'],
    ['conj','masMort','mort'],['arc','vis','energy'],['arc','masFrigo','ice'],
    ['paladin','pMas','holy']];
  for (const [p, spell, kind] of epicCases) {
    D.G.setPath(p); D.G.player.hp = D.G.player.maxHp;
    D.G.advanceTime(1.2);
    const snd0 = D.G.EXT2.soundLog.length;
    D.G.castSpell(spell);
    await sim([D], 1.5);
    const logs = D.G.EXT2.soundLog.slice(snd0);
    ok(D.G.EXT2.epicLog.some(e => e.spell === spell) &&
       logs.some(e => e.kind === kind && e.phase === 'charge') &&
       logs.some(e => e.kind === kind && e.phase === 'silence') &&
       logs.some(e => e.kind === kind && e.phase === 'impact'),
       `épica ${spell} (${kind}): carga+silêncio+impacto com som`);
  }

  for(const area of ['clusterA_z8','clusterA_z9','clusterB_z8']){
    const c=loadClient(new Relay(),'area',{},area);
    ok(c.els.get('area-map').value===area &&
       c.map.tiles.flat().every(cell=>cell && cell.every(([key])=>c.map.sprites[key])) &&
       [c.G.player,...c.G.rotworms].every(m=>!c.G.blocked(m.x,m.y)),area+' sprites e spawns');
  }
  for(const [id,s] of Object.entries(D.G.SPELLS)){
    if(!s.words.includes(' mas ')) continue;
    const c=loadClient(new Relay(),'shake',{}), g=c.G;
    const tick=n=>{ for(let i=0;i<n;i++){ g.advanceTime(0.05); g.updateVisuals(0.05); } }; // sem ataques de monstros
    g.setPath(s.path); g.setExhaustion(false); g.setShake(true);
    g.castSpell(id); tick(19);
    const first=g.shakeStats.triggers;
    g.castSpell(id); tick(8);
    ok(first===1 && g.shakeStats.triggers===2,id+' treme na abertura e repetição');
    g.setShake(false); g.castSpell(id); tick(20);
    ok(g.shakeStats.triggers===2,id+' respeita Shake OFF');
  }

  // Procedural path: all real casts and preview timelines.
  const V=loadClient(new Relay(),'cinema',{},'forest_z7',true), vg=V.G;
  ok(vg.DAYLIGHT && vg.TORCHES.length===0 && !vg.blocked(21,14) &&
     vg.CIN.ready() && Object.keys(vg.CIN.profiles).length===42 &&
     Object.keys(vg.SPELLS).every(id=>vg.CIN.profiles[id]),'Floresta z7 e 42 perfis de VFX ativos');
  for(const [id,s] of Object.entries(vg.SPELLS)){
    vg.setExhaustion(false); if(s.path!=='both')vg.setPath(s.path);
    vg.player.hp=vg.player.maxHp; vg.EXT.deadT=0; vg.KNIGHT.ultT=0; vg.EXT2.charging=null;
    const target=vg.rotworms.find(r=>r.hp>0&&Math.hypot(r.x-vg.player.x,r.y-vg.player.y)<7);
    if(target) vg.setLock(target);
    const n=vg.CIN.stats.casts[id]||0;
    vg.castSpell(id);
    for(let i=0;i<100;i++){vg.advanceTime(.05);vg.knightTick(.05);vg.updateVisuals(.05);if(i%15===0)vg.render();}
    ok(vg.CIN.stats.casts[id]===n+1,'VFX real '+id+' (render 2 camadas, 5s)');
    ok(vg.previewCinematic(id),'galeria '+id);
    for(let i=0;i<92;i++){vg.advanceTime(.05);vg.updateVisuals(.05);if(i%15===0)vg.render();}
  }
  vg.previewCinematic('masTera');
  const rootCast=vg.CIN.events[vg.CIN.events.length-1];
  for(let i=0;i<14;i++){vg.advanceTime(.05);vg.updateVisuals(.05);}
  ok(rootCast.roots.length>0 && rootCast.roots.every(([sx,sy,x,y])=>
    !vg.blocked(sx,sy)&&!vg.blocked(x,y)&&
    (!(x!==sx&&y!==sy)||(!vg.blocked(x,sy)&&!vg.blocked(sx,y)))),
    'raízes de MAS Tera seguem SQMs livres sem cortar quinas');
  vg.setPath('conj'); vg.setExhaustion(false);
  const n=vg.CIN.stats.casts.masHollow||0;
  vg.castSpell('masHollow');
  for(let i=0;i<17;i++){vg.advanceTime(.05);vg.updateVisuals(.05);}
  vg.castSpell('masHollow');
  for(let i=0;i<40;i++){vg.advanceTime(.05);vg.updateVisuals(.05);vg.render();}
  ok(vg.CIN.stats.casts.masHollow===n+2,'repetição MAS Hollow registra dois timelines');
  ok(vg.CIN.stats.draws>0 || vg.CIN.stats.impacts.masHollow>=2,'MAS Hollow chega aos impactos');

  const R=loadClient(new Relay(),'cinema-remote',{},'forest_z7',true), rg=R.G;
  const remote={px:21,py:14,dir:1,path:'conj',ice:false,weapon:'sword',mastery:'onehand'};
  rg.renderRemoteCast({spell:'masFlam',path:'conj',x:21,y:14,dir:1,epic:0,opening:1},remote);
  for(let i=0;i<70;i++){rg.advanceTime(.05);rg.updateVisuals(.05);if(i%15===0)rg.render();}
  ok(rg.CIN.stats.impacts.masFlam===1,'MAS remoto chega ao impacto visual sem dano duplicado');
  console.log(`\n${pass} ok, ${fail} falhas`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
