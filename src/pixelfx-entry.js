// Pixel VFX (patch-gg/pixelfx, MIT) integrado ao protótipo Tibia.
// window.PixelFX.spawnFx(name, tileX, tileY, {scale,delay,palette,angle,stopAfter,preroll,anchorDy,anchorDx})
// name = chave de FX abaixo. x,y em sqm (float ok), dir 0=N 1=E 2=S 3=W p/ angle.
import { createFrame, clearFrame, createFx, composite } from "./pixelfx/src/core/fx.js";
import * as flamePillar from "./pixelfx/src/fx/fire/flame-pillar.js";
import * as fireBreath from "./pixelfx/src/fx/fire/fire-breath.js";
import * as fireRing from "./pixelfx/src/fx/fire/fire-ring.js";
import * as fireTornado from "./pixelfx/src/fx/fire/fire-tornado.js";
import * as meteor from "./pixelfx/src/fx/fire/meteor.js";
import * as thunderclap from "./pixelfx/src/fx/lightning/thunderclap.js";
import * as zapHit from "./pixelfx/src/fx/lightning/zap-hit.js";
import * as lightningStrike from "./pixelfx/src/fx/lightning/lightning-strike.js";
import * as chainLightning from "./pixelfx/src/fx/lightning/chain-lightning.js";
import * as frostNova from "./pixelfx/src/fx/ice/frost-nova.js";
import * as iceSpikes from "./pixelfx/src/fx/ice/ice-spikes.js";
import * as iceLance from "./pixelfx/src/fx/ice/ice-lance.js";
import * as frostBreath from "./pixelfx/src/fx/ice/frost-breath.js";
import * as smite from "./pixelfx/src/fx/holy/smite.js";
import * as holyPillar from "./pixelfx/src/fx/holy/holy-pillar.js";
import * as earthSpike from "./pixelfx/src/fx/nature/earth-spike.js";
import * as poisonCloud from "./pixelfx/src/fx/nature/poison-cloud.js";
import * as shadowFlames from "./pixelfx/src/fx/shadow/shadow-flames.js";
import * as curse from "./pixelfx/src/fx/shadow/curse.js";
import * as darkExplosion from "./pixelfx/src/fx/shadow/dark-explosion.js";
import * as hexSigil from "./pixelfx/src/fx/shadow/hex-sigil.js";
import * as necroSkulls from "./pixelfx/src/fx/shadow/necro-skulls.js";
import * as graspingHands from "./pixelfx/src/fx/shadow/grasping-hands.js";
import * as blackHole from "./pixelfx/src/fx/shadow/black-hole.js";
import * as runeCircle from "./pixelfx/src/fx/arcane/rune-circle.js";
import * as magicCircle from "./pixelfx/src/fx/arcane/magic-circle-cast.js";
import * as spellCharge from "./pixelfx/src/fx/arcane/spell-charge.js";
import * as arcaneMissiles from "./pixelfx/src/fx/arcane/arcane-missiles.js";
import * as arcaneBeam from "./pixelfx/src/fx/arcane/arcane-beam.js";
import * as starFall from "./pixelfx/src/fx/arcane/star-fall.js";
import * as heal from "./pixelfx/src/fx/holy/heal.js";
import * as bigExplosion from "./pixelfx/src/fx/explosions/big-explosion.js";

const FX = {
  flamePillar, fireBreath, fireRing, fireTornado, meteor,
  thunderclap, zapHit, lightningStrike, chainLightning,
  frostNova, iceSpikes, iceLance, frostBreath,
  smite, holyPillar, earthSpike, poisonCloud,
  shadowFlames, curse, darkExplosion, hexSigil, necroSkulls,
  graspingHands, blackHole, runeCircle, magicCircle, spellCharge,
  arcaneMissiles, arcaneBeam, starFall, heal, bigExplosion,
};

const PALETTES = {
  blackfire: ["#050308","#150826","#2c0f4a","#4a1478","#6d1fa8","#9d3ce0","#d18cff","#ffffff"],
  mort:      ["#0b0c0e","#17191d","#23262b","#3a3e45","#5a6068","#8b93a1","#cfd3d8","#f2f4f6"],
  mortVoid:  ["#06040b","#120e1c","#1d1830","#2c2444","#454b54","#7d8590","#c9ced6","#ffffff"],
  energy:    ["#0a1440","#16307a","#2456c8","#3f8fe8","#7fd4ff","#ffe97a","#fff6c9","#ffffff"], // azul/branco/amarelo
  ice:       ["#0b1e3d","#173a6e","#2563a8","#3f9fd8","#7fd4ff","#bdeaff","#e8fbff","#ffffff"],
  holy:      ["#3d2c05","#7a5a10","#c89a24","#f2c94c","#ffe97a","#fff3b0","#fffbe0","#ffffff"],
  earth:     ["#14260c","#2a4d16","#4a7a24","#6fae35","#9ed65a","#c9f28a","#eaffc9","#ffffff"],
  fire:      ["#3d0d02","#7a1e05","#c2430d","#f2561d","#ff8a2a","#ffc23d","#ffe98a","#ffffff"],
};

const TILE = 32;
const DIR_ANGLE = [-Math.PI / 2, 0, Math.PI / 2, Math.PI];
const MAX_INSTANCES = 56; // teto p/ celular: campo enorme não trava
const instances = [];

function makeInstance(mod, tileX, tileY, opts = {}) {
  if (instances.length >= MAX_INSTANCES) return;
  const [w, h] = mod.meta.size;
  const [ox, oy] = mod.meta.origin;
  const palette = typeof opts.palette === "string" ? PALETTES[opts.palette] : opts.palette;
  const fx = createFx(mod, { x: ox, y: oy, seed: (Math.random() * 1e9) | 0, light: opts.light ?? 1,
    ...(palette ? { palette } : {}) });
  const mkCanvas = () => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
  if (opts.preroll) {
    const steps = Math.ceil(opts.preroll * 60);
    for (let i = 0; i < steps; i++) fx.update(opts.preroll / steps);
  }
  instances.push({
    fx, mod, tileX, tileY,
    scale: opts.scale ?? 0.5,
    angle: opts.angle ?? (opts.dir != null ? DIR_ANGLE[opts.dir] : 0),
    anchorDy: opts.anchorDy ?? 14,
    anchorDx: opts.anchorDx ?? 0,
    delay: opts.delay ?? 0,
    stopAfter: opts.stopAfter ?? Infinity,
    age: opts.preroll ?? 0, stopped: false,
    frame: createFrame(w, h), img: null,
    canvasBack: mkCanvas(), canvasFront: mkCanvas(),
  });
}

function spawnFx(name, x, y, opts = {}) {
  const mod = FX[name];
  if (mod) makeInstance(mod, x, y, opts);
}

// compat: API antiga por kind de spell
function spawn(kind, x, y, dir) {
  const map = { flam: ["flamePillar", { scale: 0.38, preroll: 0.5, stopAfter: 1.35 }],
    exura: ["heal", { scale: 1.0, stopAfter: 1.25 }] };
  const m = map[kind];
  if (m) spawnFx(m[0], x, y, { ...m[1], dir });
}

function update(dt) {
  for (let i = instances.length - 1; i >= 0; i--) {
    const inst = instances[i];
    if (inst.delay > 0) { inst.delay -= dt; continue; }
    inst.age += dt;
    if (!inst.stopped && inst.age >= inst.stopAfter) { inst.fx.stop(); inst.stopped = true; }
    inst.fx.update(dt);
    if (inst.fx.done()) instances.splice(i, 1);
  }
}

function drawLayer(ctx, camX, camY, layer) {
  for (const inst of instances) {
    if (inst.delay > 0) continue;
    const [w, h] = inst.mod.meta.size;
    const [ox, oy] = inst.mod.meta.origin;
    clearFrame(inst.frame);
    inst.fx.draw(inst.frame, layer);
    if (!inst.img) inst.img = new ImageData(w, h);
    composite(inst.frame, inst.img.data, null);
    const off = layer === "back" ? inst.canvasBack : inst.canvasFront;
    off.getContext("2d").putImageData(inst.img, 0, 0);
    const ax = (inst.tileX - camX) * TILE + TILE / 2 + inst.anchorDx;
    const ay = (inst.tileY - camY) * TILE + TILE / 2 + inst.anchorDy;
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.translate(ax, ay);
    if (inst.angle) ctx.rotate(inst.angle);
    ctx.drawImage(off, -ox * inst.scale, -oy * inst.scale, w * inst.scale, h * inst.scale);
    ctx.restore();
  }
}

window.PixelFX = {
  spawn, spawnFx, update,
  drawBack: (ctx, camX, camY) => drawLayer(ctx, camX, camY, "back"),
  drawFront: (ctx, camX, camY) => drawLayer(ctx, camX, camY, "front"),
  _active: () => instances.length,
  _names: Object.keys(FX),
};
