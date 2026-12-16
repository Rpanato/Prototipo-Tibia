'use strict';
/*
 * pixel-char.js — renderer de personagem pixel art detalhado estilo Tibia.
 *
 * Módulo standalone (sem dependências). Desenha numa grade fina de pixels
 * lógicos (68x66, 1 pixel = 1px lógico no scale=1, personagem ~46px de
 * altura ancorado nos pés) e depois blita cada pixel como fillRect, com
 * corridas horizontais agrupadas. Nada de formas geométricas grandes:
 * silhueta irregular, contorno escuro de 1px gerado por passe de borda,
 * 5-7 tons por material derivados das cores do outfit, dither/textura
 * determinística, dobras de tecido, mechas de cabelo/barba, tufos de pele,
 * rebites/facetas na armadura e stamps em pixel-map (leão, cruz, caveira,
 * runa, estrela) definidos como strings.
 *
 * API:
 *   drawPixelChar(ctx, {
 *     path: 'arc'|'conj'|'knight'|'paladin',   // vocação (default 'arc')
 *     dir: 0|1|2|3,        // 0=norte(costas) 1=leste 2=sul(frente) 3=oeste
 *     x, y,                // âncora nos PÉS, centro (ex.: sx+16, sy+30)
 *     scale: 1,            // 1 = tamanho de jogo; inteiro no preview (3,4...)
 *     colors: {head, primary, secondary, detail}, // hex/hsl/rgb (outfit)
 *     addon1, addon2, addon3, // booleanos, significado por vocação/elemento
 *     sex: 'm'|'f',        // todas as vocações (default 'm')
 *     outfit: 'recruta'|'veterano' (knight) | id do elemento (mago/paladin)
 *     element: 'classico'|'hollow'|'mort'|'san'|'flam'|'frigo'|'tera'|'vis'
 *              // skin por elemento do mago (arc/conj) e San do paladin;
 *              // se omitido, deriva de outfit quando ele é um elemento
 *     extras: [],          // ver EXTRAS por vocação abaixo
 *     walkPhase: 0..1, moving: bool,
 *     castK: 0..1,         // progresso/quantidade de conjuração (braços+brilho)
 *     swing: 0..1,         // progresso do golpe (arma varre o arco)
 *     weapon: 'sword'|'axe'|'club'|'bow'|'crossbow',
 *     mastery: 'dual'|'onehand'|'shield'|'twohand',   // knight
 *     iceOn: bool,         // knight: cristais/gelo acesos
 *     emote: null|'happy'|'angry'|'sad'|'love'|'!'|'?'|'sleep',
 *     t: segundos,         // relógio p/ idle, capa, orbes, chamas
 *     shadow: bool         // sombra pixelada dithered sob os pés (default false)
 *   })
 *
 * Addons:  arc    a1=capuz rúnico  a2=runas flutuantes  a3=manto celeste
 *          conj   a1=chapéu alto c/ gemas + anéis na barba  a2=orla de brasas
 *                 a3=manto de brasas + selo no peito
 *          mago c/ elemento: a1=cabeça/ombros a2=costas/órbita a3=forma
 *                 grande atrás (ver ELEMENT_SKINS; labels por elemento)
 *          knight a1=One-Hand: correias cruzadas+coldres+troféus
 *                 a2=Shield: elmo fechado c/ crista (fem cristais)+escudo Leão nas costas
 *                 a3=Two-Hand: elmo c/ cristais+manto de pele+arma 2H nas costas
 *                 veterano=outfit completo (coroa de gelo c/ chifres, capa c/ Leão,
 *                 escudo na frente, arma da variante; implica a1+a2+a3 visual)
 *                 cores knight: primary=armadura secondary=capa/saiote/tecido
 *                 detail=trim/ornamento head=cabelo/crista (pele/gelo fixos)
 *          paladin a1=ombreiras douradas+diadema alado  a2=emblema solar+capa
 *                 radiante  a3=cruz dourada se formando atrás; skin San
 *                 troca os acentos p/ cruz/raios (labels em ELEMENT_SKINS.san)
 * Extras:  knight (ignorados: conflitam com a board da Vanguarda)
 *          arc    'pointyhat'|'orbs'|'starcloak'
 *          conj   'mask'|'skullstaff'|'shoulderflames'
 *          paladin 'halo'|'wings'|'quiver'
 *
 * Debug/teste: drawPixelChar.rasterize(opts) -> {width,height,anchorX,
 * anchorY,pixels:[[x,y,'rgb(...)',alpha],...]} sem precisar de canvas.
 */
(function (global) {

// ---------------------------------------------------------------- constantes
var W = 68, H = 66;          // grade lógica (margem p/ chapéu/armas)
var AX = 34, AY = 62;        // âncora: centro dos pés dentro da grade
var DEFAULTS = {
  arc:     { head:'#2b1d12', primary:'#24407e', secondary:'#3f6fd8', detail:'#7fd4ff' },
  conj:    { head:'#1c1410', primary:'#7e1f16', secondary:'#c0392b', detail:'#ffb35c' },
  knight:  { head:'#5a3a20', primary:'#3f6f9f', secondary:'#1d3f7d', detail:'#d9a441' },
  paladin: { head:'#c9a24d', primary:'#e8e4da', secondary:'#8a6a2f', detail:'#e8c33c' }
};
var FIXED = {
  skin:'#e8b48c', beard:'#e6dfd0', fur:'#eef4fa', steel:'#aebfd0',
  gold:'#d9a441', leather:'#5a3d24', wood:'#6b4a2a', bone:'#ece4d0',
  dark:'#241a12', white:'#f7f4ec', ice:'#aee6ff', ember:'#ff8a3c',
  holy:'#ffe9a3', blood:'#a8231c', void:'#7a4dff', leaf:'#4da33a'
};
// tons por material: índice 0..6, 3 = cor base
var TONE_AMT = [-0.66, -0.44, -0.22, 0, 0.20, 0.42, 0.66];

// ---------------------------------------------------------------- cor
function parseColor(col) {
  if (!col) return [136,136,136];
  col = String(col).trim();
  var m = /^#([0-9a-f]{6})$/i.exec(col) || /^#([0-9a-f]{3})$/i.exec(col);
  if (m) {
    var h = m[1];
    if (h.length === 3) h = h[0]+h[0]+h[1]+h[1]+h[2]+h[2];
    var n = parseInt(h, 16);
    return [(n>>16)&255, (n>>8)&255, n&255];
  }
  m = /^rgba?\((\d+)[,\s]+(\d+)[,\s]+(\d+)/.exec(col);
  if (m) return [+m[1], +m[2], +m[3]];
  m = /^hsl\((\d+(?:\.\d+)?)[,\s]+(\d+(?:\.\d+)?)%[,\s]+(\d+(?:\.\d+)?)%\)/.exec(col);
  if (m) {
    var hDeg = (+m[1] % 360) / 360, s = +m[2]/100, l = +m[3]/100;
    var f = function (p, q, t) {
      if (t < 0) t += 1; if (t > 1) t -= 1;
      if (t < 1/6) return p + (q-p)*6*t;
      if (t < 1/2) return q;
      if (t < 2/3) return p + (q-p)*(2/3-t)*6;
      return p;
    };
    if (s === 0) { var v = Math.round(l*255); return [v,v,v]; }
    var q = l < 0.5 ? l*(1+s) : l+s-l*s, p = 2*l-q;
    return [Math.round(f(p,q,hDeg+1/3)*255), Math.round(f(p,q,hDeg)*255),
            Math.round(f(p,q,hDeg-1/3)*255)];
  }
  return [136,136,136];
}
function shadeRGB(rgb, amt) {
  var f = function (v) {
    return Math.max(0, Math.min(255, Math.round(
      amt < 0 ? v*(1+amt) : v + (255-v)*amt)));
  };
  return [f(rgb[0]), f(rgb[1]), f(rgb[2])];
}
function mixRGB(a, b, k) {
  return [0,1,2].map(function (i) { return Math.round(a[i]*(1-k)+b[i]*k); });
}
function css(rgb) { return 'rgb(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ')'; }

// paleta: material -> [7 tons css] + contorno
function buildPalette(colors) {
  var bases = {
    P: colors.primary, S: colors.secondary, D: colors.detail, H: colors.head,
    K: FIXED.skin, B: FIXED.beard, F: FIXED.fur, M: FIXED.steel,
    G: FIXED.gold, L: FIXED.leather, W: FIXED.wood, O: FIXED.bone,
    X: FIXED.dark, A: FIXED.white, I: FIXED.ice, E: FIXED.ember,
    Y: FIXED.holy, R: FIXED.blood, U: FIXED.void, N: FIXED.leaf
  };
  var pal = {};
  Object.keys(bases).forEach(function (k) {
    var rgb = parseColor(bases[k]);
    pal[k] = TONE_AMT.map(function (amt) { return css(shadeRGB(rgb, amt)); });
  });
  // contorno: primário bem escurecido puxado p/ um marrom-preto quente
  var out = mixRGB(shadeRGB(parseColor(colors.primary), -0.82), [18,12,16], 0.55);
  pal._outline = css(out);
  pal._outlineSoft = css(mixRGB(out, parseColor(colors.primary), 0.25));
  return pal;
}

// ---------------------------------------------------------------- buffer
// célula: [material, tom, alpha] ; camada glow separada (sem contorno)
function makeBuf() { return new Array(W*H).fill(null); }
function hash(x, y, seed) {
  var n = (x*374761393 + y*668265263 + (seed||0)*974711) | 0;
  n = (n ^ (n >> 13)) | 0; n = Math.imul(n, 1274126177);
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

function Painter(buf) { this.buf = buf; }
Painter.prototype.set = function (x, y, mat, tone, alpha) {
  x = Math.round(x); y = Math.round(y);
  if (x < 0 || x >= W || y < 0 || y >= H) return;
  this.buf[y*W+x] = [mat, clamp(Math.round(tone), 0, 6), alpha == null ? 1 : alpha];
};
Painter.prototype.get = function (x, y) {
  if (x < 0 || x >= W || y < 0 || y >= H) return null;
  return this.buf[y*W+x];
};
// tom por luz vinda do canto superior-esquerdo (dx,dy normalizados -1..1)
function lightTone(base, dx, dy) { return base - dx*1.15 - dy*0.85; }

Painter.prototype.rect = function (x0, y0, x1, y1, mat, tone, opts) {
  opts = opts || {};
  for (var y = Math.round(y0); y <= Math.round(y1); y++)
    for (var x = Math.round(x0); x <= Math.round(x1); x++) {
      var t = typeof tone === 'function' ? tone(x, y) : tone;
      if (opts.jag && (x === Math.round(x0) || x === Math.round(x1) ||
          y === Math.round(y0) || y === Math.round(y1)) &&
          hash(x, y, opts.seed || 7) < opts.jag) continue;
      this.set(x, y, mat, t, opts.alpha);
    }
};
// elipse com borda irregular (ruído na fronteira) e sombreamento direcional
Painter.prototype.ellipse = function (cx, cy, rx, ry, mat, tone, opts) {
  opts = opts || {};
  var x0 = Math.floor(cx-rx-1), x1 = Math.ceil(cx+rx+1);
  var y0 = Math.floor(cy-ry-1), y1 = Math.ceil(cy+ry+1);
  for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) {
    var dx = (x-cx)/rx, dy = (y-cy)/ry, d = dx*dx + dy*dy;
    var edge = 1 + (hash(x, y, opts.seed || 3) - 0.5) * (opts.jag == null ? 0.16 : opts.jag);
    if (d > edge) continue;
    if (opts.onlyTop && dy > opts.onlyTop) continue;
    var t = typeof tone === 'function' ? tone(x, y, dx, dy)
          : lightTone(tone, dx, dy);
    this.set(x, y, mat, t, opts.alpha);
  }
};
// polígono preenchido por scanline pixel a pixel
Painter.prototype.poly = function (pts, mat, tone, opts) {
  opts = opts || {};
  var xs = pts.map(function (p) { return p[0]; }), ys = pts.map(function (p) { return p[1]; });
  var x0 = Math.floor(Math.min.apply(null, xs)), x1 = Math.ceil(Math.max.apply(null, xs));
  var y0 = Math.floor(Math.min.apply(null, ys)), y1 = Math.ceil(Math.max.apply(null, ys));
  for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) {
    var inside = false;
    for (var i = 0, j = pts.length-1; i < pts.length; j = i++) {
      var xi = pts[i][0], yi = pts[i][1], xj = pts[j][0], yj = pts[j][1];
      if (((yi > y) !== (yj > y)) &&
          (x < (xj-xi)*(y-yi)/(yj-yi) + xi)) inside = !inside;
    }
    if (!inside) continue;
    var t = typeof tone === 'function' ? tone(x, y) : tone;
    this.set(x, y, mat, t, opts.alpha);
  }
};
// forma afunilada linha a linha (manto, capa, barba, escudo...), borda serrilhada
Painter.prototype.taper = function (cxTop, yTop, halfTop, cxBot, yBot, halfBot, mat, tone, opts) {
  opts = opts || {};
  for (var y = Math.round(yTop); y <= Math.round(yBot); y++) {
    var k = (y - yTop) / Math.max(1, yBot - yTop);
    var cx = cxTop + (cxBot-cxTop)*k, half = halfTop + (halfBot-halfTop)*k;
    if (opts.belly) half += Math.sin(k*Math.PI) * opts.belly;
    var jagL = hash(3, y, opts.seed || 5) < 0.4 ? 1 : 0;
    var jagR = hash(9, y, opts.seed || 5) < 0.4 ? 1 : 0;
    for (var x = Math.round(cx-half)+jagL; x <= Math.round(cx+half)-jagR; x++) {
      var dx = half ? (x-cx)/half : 0;
      var t = typeof tone === 'function' ? tone(x, y, dx, k)
            : lightTone(tone, dx, k*2-1);
      this.set(x, y, mat, t, opts.alpha);
    }
  }
};
// linha grossa pixelada (braços, cajado, arco, lâmina)
Painter.prototype.line = function (x0, y0, x1, y1, mat, tone, width, opts) {
  opts = opts || {};
  var steps = Math.max(2, Math.ceil(Math.hypot(x1-x0, y1-y0) * 2));
  var r = (width || 1) / 2;
  for (var i = 0; i <= steps; i++) {
    var k = i/steps, cx = x0+(x1-x0)*k, cy = y0+(y1-y0)*k;
    for (var y = Math.floor(cy-r); y <= Math.ceil(cy+r); y++)
      for (var x = Math.floor(cx-r); x <= Math.ceil(cx+r); x++) {
        if (Math.hypot(x-cx, y-cy) > r + 0.25) continue;
        var t = typeof tone === 'function' ? tone(x, y, k) : tone;
        this.set(x, y, mat, t, opts.alpha);
      }
  }
};
// stamp de pixel-map (strings); map: char -> [mat, tom]
Painter.prototype.stamp = function (rows, ox, oy, map, flip) {
  for (var y = 0; y < rows.length; y++) {
    var row = rows[y];
    for (var x = 0; x < row.length; x++) {
      var ch = row[flip ? row.length-1-x : x];
      if (ch === '.' || ch === ' ') continue;
      var v = map[ch]; if (!v) continue;
      this.set(ox+x, oy+y, v[0], v[1], v[2]);
    }
  }
};
// dobras verticais onduladas sobre tecido já desenhado
Painter.prototype.folds = function (cx, y0, y1, offsets, mat, sway, seed) {
  var self = this;
  offsets.forEach(function (off, i) {
    for (var y = y0; y <= y1; y++) {
      var x = Math.round(cx + off + Math.sin(y*0.32 + i*1.7 + (sway||0)) * 1.1);
      if (self.get(x, y)) self.set(x, y, mat, 1);
      if (self.get(x+1, y) && hash(x, y, seed||11) > 0.35) self.set(x+1, y, mat, 4);
    }
  });
};
// textura: dither/speckle determinístico nos materiais listados
Painter.prototype.texture = function (mats, amount, seed) {
  for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
    var c = this.buf[y*W+x];
    if (!c || mats.indexOf(c[0]) < 0) continue;
    var h = hash(x, y, seed || 21);
    if (h < amount) c[1] = clamp(c[1] - 1, 0, 6);
    else if (h > 1 - amount*0.7) c[1] = clamp(c[1] + 1, 0, 6);
    // dither xadrez nas zonas de transição (tom ímpar)
    else if (((x+y) & 1) && c[1] % 2 === 1 && h > 0.62) c[1] = clamp(c[1]-1, 0, 6);
  }
};
// tufos de pele branca: triângulos serrilhados com fio central sombreado
Painter.prototype.fur = function (cx, y, halfW, rows, seed) {
  for (var r = 0; r < rows; r++) {
    var yy = y + r*3;
    for (var x = cx-halfW; x <= cx+halfW; x += 3) {
      var len = 4 + Math.floor(hash(x, r, seed || 31) * 3);
      var lean = Math.round((hash(x, r, 37) - 0.5) * 2);
      for (var i = 0; i < len; i++) {
        var wdt = i < 2 ? 1 : 0;
        for (var dx = -wdt; dx <= wdt; dx++)
          this.set(x+dx+Math.round(lean*i/len), yy+i, 'F',
                   dx === 0 ? (r % 2 ? 3 : 4) : 2);
      }
      this.set(x+lean, yy+len, 'F', 2);
    }
  }
};

// ---------------------------------------------------------------- stamps
var STAMP_LION = [ // Leão Branco (brasão), 11x13
  '..W..W..W..',
  '.WW.WWW.WW.',
  '.WWWWgWWWW.',
  'WW.WWWWW.WW',
  'WW.WwgwW.WW',
  '.W.WWWWW.W.',
  '.WW.WWW.WW.',
  '..WWWWWWW..',
  '...WWWWW...',
  '..WW.W.WW..',
  '..W..W..W..',
  '.....W.W...',
  '....WW.....'
];
var STAMP_CROSS = [
  '...G...','...G...','.GGGGG.','.GYYYg.','...G...','...G...','...G...'
];
var STAMP_SKULL = [
  '.OOOOO.','OOOOOOO','OxOOOxO','OOOOOOO','.O.O.O.','..OOO..'
];
var STAMP_STAR = ['..D..','..D..','DDDDD','.DDD.','D...D'];
var STAMP_RUNE = ['D...D','DD..D','D.D.D','D..DD','D...D'];
var STAMP_HEART = ['.RR.RR.','RRRRRRR','RwRRRRR','.RRRRR.','..RRR..','...R...'];
var STAMP_BANG = ['.Y.','.Y.','.Y.','...','.Y.'];
var STAMP_QMARK = ['.YY.','Y..Y','...Y','..Y.','....','..Y.'];
var STAMP_ZZZ = ['ZZZZ','..Z.','.Z..','ZZZZ'];

// ---------------------------------------------------------------- armas
// coordenadas locais: u ao longo da arma (0=cabo, +ponta), v perpendicular
function weaponPainter(p, hx, hy, angle, scaleK) {
  var ca = Math.cos(angle), sa = Math.sin(angle), sk = scaleK || 1;
  return {
    set: function (u, v, mat, tone, alpha) {
      var wx = hx + (u*ca - v*sa)*sk, wy = hy + (u*sa + v*ca)*sk;
      p.set(wx, wy, mat, tone, alpha); p.set(wx+0.6, wy, mat, tone, alpha);
      p.set(wx, wy+0.6, mat, tone, alpha);
    },
    rect: function (u0, u1, v0, v1, mat, toneFn) {
      for (var u = u0; u <= u1; u++) for (var v = v0; v <= v1; v++)
        this.set(u, v, mat, typeof toneFn === 'function' ? toneFn(u, v) : toneFn);
    }
  };
}
function drawWeapon(p, glow, hx, hy, angle, weapon, iceOn, detailMat, scaleK, heavy) {
  var w = weaponPainter(p, hx, hy, angle, scaleK);
  var trim = detailMat || 'G';
  var blade = iceOn ? 'I' : 'M';
  if (weapon === 'axe') {
    w.rect(-4, 15, -1, 0, 'W', function (u, v) { return v < 0 ? 4 : 2; });
    // cabeça do machado: cunha curva
    for (var u = 8; u <= 17; u++) {
      var k = (u-8)/9, vMax = Math.round(2 + Math.sin(k*Math.PI*0.85)*6);
      for (var v = 0; v <= vMax; v++)
        w.set(u, v, blade, v >= vMax-1 ? 6 : (v < 2 ? 2 : 4));
    }
    w.rect(15, 17, -2, 0, blade, 5);
    w.set(-5, 0, trim, 4); w.set(-5, -1, trim, 3);
  } else if (weapon === 'club') {
    w.rect(-4, 11, -1, 0, 'W', function (u, v) { return v < 0 ? 4 : 2; });
    if (heavy) { // martelo/clava de duas maos: cabeca macica c/ bandas e cristal
      for (var hu = 10; hu <= 16; hu++)
        for (var hv = -5; hv <= 5; hv++)
          w.set(hu, hv, blade, hv === -5 ? 6 : (hv > 2 ? 2 : (hu > 14 ? 5 : 3)));
      w.rect(11, 11, -5, 5, trim, 4); w.rect(15, 15, -5, 5, trim, 3);
      w.set(13, 0, 'I', 6); w.set(13, -1, 'I', 5); w.set(17, 0, blade, 6);
      w.set(-5, 0, trim, 5);
    } else {
    for (var u2 = 9; u2 <= 17; u2++) {
      var half = Math.round(1 + Math.sin((u2-9)/8*Math.PI) * 2.6);
      for (var v2 = -half; v2 <= half; v2++)
        w.set(u2, v2, blade, v2 === -half ? 5 : (v2 > 1 ? 2 : 3));
    }
    // cravos
    [[11,-3],[13,3],[15,-3],[16,2],[12,0]].forEach(function (s) {
      w.set(s[0], s[1], 'M', 6);
    });
    w.set(-5, 0, 'L', 2);
    }
  } else { // sword (lamina larga: nao some no passe de contorno)
    for (var u3 = 2; u3 <= 20; u3++) {
      var hw = u3 > 18 ? 0 : (u3 > 15 ? 1 : 2);
      for (var v3 = -hw; v3 <= hw; v3++)
        w.set(u3, v3, blade, v3 === 0 ? 3 : (v3 < 0 ? 6 : 2));
    }
    w.set(21, 0, blade, 6);
    w.rect(1, 1, -4, 4, trim, function (u, v) { return Math.abs(v) === 4 ? 5 : 3; });
    w.rect(0, 0, -2, 2, trim, 4);
    w.rect(-4, -1, -1, 0, 'L', 2);
    w.set(-5, 0, trim, 5); w.set(-5, -1, trim, 4);
  }
  if (iceOn) { // fio de gelo + faíscas ao longo da lâmina
    var g = weaponPainter(glow, hx, hy, angle, scaleK);
    for (var u4 = 3; u4 <= 18; u4 += 2) g.set(u4, -2, 'I', 6, 0.75);
    g.set(10, 2, 'I', 6, 0.6); g.set(15, 3, 'I', 5, 0.5);
  }
}
function drawShield(p, cx, cy, scaleK, primaryMat, lionMat, borderMat) {
  var bord = borderMat || 'G';
  var half = Math.round(8*scaleK), top = cy - Math.round(10*scaleK);
  var bot = cy + Math.round(11*scaleK);
  for (var y = top; y <= bot; y++) {
    var k = (y-top)/(bot-top);
    var hw = k < 0.55 ? half : Math.round(half * (1 - (k-0.55)/0.45*0.92));
    for (var x = cx-hw; x <= cx+hw; x++) {
      var border = (x === cx-hw || x === cx+hw || y === top || k > 0.93);
      var dx = half ? (x-cx)/half : 0;
      p.set(x, y, border ? bord : primaryMat,
            border ? (dx < 0 ? 5 : 3) : lightTone(3, dx, k*2-1));
    }
  }
  // rebites dourados + brasão do Leão Branco
  [[-half+2,top+2],[half-2,top+2],[-half+2,cy+4],[half-2,cy+4]].forEach(function (r) {
    p.set(cx+r[0], r[1], bord, 6);
  });
  // filete interno Detail acompanhando a borda
  for (var fy = top+2; fy <= bot-3; fy++) {
    var fk = (fy-top)/(bot-top);
    var fhw = fk < 0.55 ? half-2 : Math.round(half*(1-(fk-0.55)/0.45*0.92))-2;
    if (fhw > 3) { p.set(cx-fhw, fy, bord, 3); p.set(cx+fhw, fy, bord, 3); }
  }
  p.stamp(STAMP_LION, cx-5, cy-8, {
    W:[lionMat,5], w:[lionMat,3], g:[bord,5]
  });
}
function drawBook(p, glow, cx, cy, t, castK) {
  // grimório aberto segurado à frente
  p.rect(cx-6, cy-6, cx+5, cy+6, 'P', function (x, y) { return x < cx ? 2 : 1; }, {jag:0.25, seed:41});
  p.rect(cx-5, cy-5, cx-1, cy+5, 'O', 5);
  p.rect(cx+1, cy-5, cx+4, cy+5, 'O', 4);
  p.rect(cx, cy-5, cx, cy+5, 'L', 1);
  // linhas de texto + runa brilhante
  for (var y = cy-4; y <= cy+4; y += 3) {
    p.rect(cx-4, y, cx-3, y, 'X', 4); p.rect(cx+3, y, cx+4, y, 'X', 4);
  }
  p.stamp(STAMP_RUNE, cx-2, cy-2, { D:['P', 1] });
  p.set(cx-6, cy-6, 'G', 5); p.set(cx+5, cy-6, 'G', 4);
  p.set(cx-6, cy+6, 'G', 4); p.set(cx+5, cy+6, 'G', 3);
  if (castK > 0.05) {
    var n = Math.round(3 + castK*6);
    for (var i = 0; i < n; i++) {
      var a = t*3 + i*2.4, r = 7 + Math.sin(t*4+i)*2;
      glow.set(cx + Math.cos(a)*r, cy - 4 + Math.sin(a)*r*0.7 - castK*4,
               'D', 6, 0.55 + castK*0.4);
    }
  }
}
function drawStaff(p, glow, hx, hy, topY, opts) {
  // cajado vertical levemente inclinado, da mão ao chão e acima da cabeça
  var lean = opts.lean || 2;
  p.line(hx+lean, topY+4, hx-lean*0.4, AY-1, 'W',
         function (x, y, k) { return 2 + (k < 0.5 ? 1 : 0); }, 2.4);
  // nós da madeira
  for (var i = 0; i < 4; i++) {
    var k = 0.25 + i*0.2;
    p.set(hx+lean + (-lean*1.4)*k + 1, (topY+4) + (AY-1-topY-4)*k, 'W', 1);
  }
  var ox = hx+lean, oy = topY+2;
  if (opts.skull) {
    p.stamp(STAMP_SKULL, Math.round(ox-3), Math.round(oy-4),
            { O:['O',4], x:['X',0] });
    glow.set(ox-1, oy-2, 'E', 6, 0.9); glow.set(ox+1, oy-2, 'E', 6, 0.9);
  } else {
    // garras segurando o orbe
    p.line(ox-3, oy+4, ox-2, oy-1, 'W', 2, 1.6);
    p.line(ox+3, oy+4, ox+2, oy-1, 'W', 2, 1.6);
    p.ellipse(ox, oy, 3.4, 3.4, 'D', 4, {jag:0.1});
    p.set(ox-1, oy-1, 'D', 6); p.set(ox, oy-2, 'A', 6);
  }
  // halo de brilho pulsante
  var pulse = 0.5 + 0.5*Math.sin(opts.t*4.2);
  [[-5,0],[5,0],[0,-5],[0,5],[-4,-4],[4,-4]].forEach(function (d, i) {
    glow.set(ox+d[0], oy+d[1], opts.skull ? 'E' : 'D', 6,
             0.25 + pulse*0.45 - i*0.03);
  });
  if (opts.castK > 0.05)
    for (var j = 0; j < 6; j++) {
      var a = opts.t*5 + j*1.05;
      glow.set(ox + Math.cos(a)*(6+opts.castK*3), oy + Math.sin(a)*5,
               'D', 6, 0.4 + opts.castK*0.5);
    }
}
function drawBow(p, hx, hy, angle, crossbow) {
  var w = weaponPainter(p, hx, hy, angle);
  if (crossbow) {
    w.rect(-6, 12, -1, 0, 'W', function (u, v) { return v < 0 ? 4 : 2; });
    for (var v = -8; v <= 8; v++) { // arco transversal
      var u = 10 - Math.round(Math.abs(v)*0.28);
      w.set(u, v, 'W', v < 0 ? 4 : 2); w.set(u+1, v, 'W', 3);
    }
    w.line ? null : null;
    for (var v2 = -8; v2 <= 8; v2++) // corda
      w.set(4 + Math.round(Math.abs(v2)*0.45), v2, 'O', 3);
    w.rect(2, 13, 0, 0, 'W', 5); // virote
    w.set(14, 0, 'M', 6); w.set(2, -1, 'A', 5); w.set(2, 1, 'A', 4);
    w.rect(-3, -1, 1, 3, 'L', 2);
  } else {
    // arco longo: curva de pixels + corda + flecha encaixada
    for (var i = 0; i <= 24; i++) {
      var k = i/24, vv = -13 + k*26;
      var uu = Math.round(Math.sin(k*Math.PI) * 6);
      w.set(uu, vv, 'W', k < 0.5 ? 5 : 4);
      w.set(uu-1, vv, 'W', 4);
      w.set(uu-2, vv, 'W', 2);
      if (i % 6 === 0) w.set(uu+1, vv, 'G', 4); // reforços dourados
    }
    for (var v3 = -13; v3 <= 13; v3++) w.set(-3, v3, 'A', 5);
    w.rect(-2, 10, 0, 0, 'W', 5);
    w.set(11, 0, 'M', 6); w.set(-2, -1, 'A', 6); w.set(-2, 1, 'A', 5);
  }
}

// ---------------------------------------------------------------- cabeça
function drawFace(p, cx, cy, side, emote, opts) {
  opts = opts || {};
  if (side) { // perfil 3/4: um olho, nariz, boca
    var ex = cx + 3;
    if (emote === 'happy') { p.set(ex, cy, 'X', 1); p.set(ex+1, cy-1, 'X', 1); }
    else { p.rect(ex, cy-1, ex, cy, 'X', 0); p.set(ex, cy-1, 'A', 6); }
    p.set(cx+6, cy+1, 'K', 2);           // nariz (sombra)
    p.set(cx+5, cy+3, 'R', 2);           // boca
    p.set(cx+2, cy+2, 'K', 2);           // bochecha
    return;
  }
  var eyeY = cy - 1;
  [-3, 2].forEach(function (dx) {
    if (emote === 'happy') {
      p.set(cx+dx, eyeY+1, 'X', 1); p.set(cx+dx+1, eyeY, 'X', 1);
    } else if (emote === 'sleep') {
      p.rect(cx+dx, eyeY+1, cx+dx+1, eyeY+1, 'X', 2);
    } else {
      p.rect(cx+dx, eyeY, cx+dx+1, eyeY+1, 'X', 0);
      p.set(cx+dx, eyeY, 'A', 6);        // brilho do olho
      if (emote === 'angry') p.set(cx+dx + (dx < 0 ? 1 : 0), eyeY-1, 'H', 1);
    }
  });
  // sobrancelhas (cabelo), nariz, boca, bochechas
  p.rect(cx-3, eyeY-2, cx-1, eyeY-2, 'H', 2);
  p.rect(cx+1, eyeY-2, cx+3, eyeY-2, 'H', 2);
  p.set(cx, cy+2, 'K', 2); p.set(cx, cy+3, 'K', 3);
  if (emote === 'happy' || emote === 'love') {
    p.set(cx-1, cy+4, 'R', 2); p.set(cx, cy+5, 'R', 2); p.set(cx+1, cy+4, 'R', 2);
  } else if (emote === 'sad' || emote === 'angry') {
    p.set(cx-1, cy+5, 'R', 1); p.set(cx, cy+4, 'R', 1); p.set(cx+1, cy+5, 'R', 1);
  } else {
    p.rect(cx-1, cy+4, cx+1, cy+4, 'R', 2);
  }
  p.set(cx-4, cy+3, 'K', 2); p.set(cx+4, cy+3, 'K', 2);
}
function drawHair(p, cx, cy, rx, long, back) {
  // massa de cabelo com mechas: topo claro, laterais escuras, franja serrilhada
  p.ellipse(cx, cy-2, rx+0.6, 6.4, 'H', 3, {seed:51});
  if (!back) {
    // recorta o rosto: redesenha pele no centro-baixo
    p.ellipse(cx, cy+1.6, rx-1.6, 5.2, 'K', 3, {seed:53});
    // franja em mechas pontudas
    for (var x = cx-rx+1; x <= cx+rx-1; x++) {
      var len = 1 + Math.floor(hash(x, 1, 57) * 2) + (Math.abs(x-cx) < 2 ? 1 : 0);
      for (var i = 0; i < len; i++)
        p.set(x, cy-5+i, 'H', x < cx ? 4 : 2);
    }
  }
  // mechas laterais / comprimento
  var sideLen = long ? 13 : 6;
  [-1, 1].forEach(function (s) {
    for (var i = 0; i < sideLen; i++) {
      var wob = Math.round(Math.sin(i*0.7 + s) * 0.8);
      p.set(cx + s*(rx-0) + wob, cy-2+i, 'H', s < 0 ? 3 : 1);
      p.set(cx + s*(rx-1) + wob, cy-2+i, 'H', s < 0 ? 4 : 2);
      if (i % 3 === 2) p.set(cx + s*rx + wob, cy-2+i, 'H', 0); // fio escuro
    }
  });
  // brilho no topo
  p.rect(cx-rx+2, cy-7, cx-1, cy-7, 'H', 5);
  p.set(cx-rx+1, cy-6, 'H', 4);
}

// ---------------------------------------------------------------- knight
// Board "Vanguarda de Gelo e Ferro": Recruta (base) + addons independentes
// 1 One-Hand / 2 Shield / 3 Two-Hand; Veterano = outfit completo.
// Cores: P=armadura S=capa/saiote/tecido D=trim/ornamento H=cabelo/crista.
// Pele (F) e gelo (I) sao fixos: mantem a identidade ao recolorir.
function kCrystal(p, glow, x, y, h, lean, mat, glowK) {
  for (var i = 0; i < h; i++) {
    var wdt = i < h*0.5 ? 1 : 0;
    var xx = x + Math.round(lean*i/Math.max(1,h-1));
    for (var d = -wdt; d <= wdt; d++)
      p.set(xx+d, y-i, mat, d < 0 ? 6 : (d > 0 ? 3 : 5));
  }
  p.set(x+lean, y-h, mat, 6);
  if (glow && glowK) glow.set(x+lean, y-h+1, 'I', 6, glowK);
}
function kFurMass(p, cx, y, half, rows, seed) {
  // massa de pele branca volumosa: base sombreada + tufos pendentes + fios
  p.ellipse(cx, y+1.6, half, 3.7, 'F', 3, {seed:seed});
  p.ellipse(cx-half*0.45, y, half*0.55, 3.6, 'F', 5, {seed:seed+1});
  p.ellipse(cx+half*0.5, y+1, half*0.5, 3.4, 'F', 2, {seed:seed+2});
  p.fur(cx, y-1, Math.round(half), rows, seed+3);
  for (var x = cx-half+2; x <= cx+half-2; x += 3)
    for (var i = 0; i < 5; i++)
      if (p.get(x+Math.round(Math.sin(i*0.8+x)*0.7), y+i))
        p.set(x+Math.round(Math.sin(i*0.8+x)*0.7), y+i, 'F', i % 2 ? 2 : 5);
}
function kDagger(p, x, y, sgn) {
  // coldre/adaga na coxa: bainha de couro inclinada, cabo e pomo dourados
  p.line(x, y, x+sgn*2.4, y+6, 'L', 2, 3.2);
  p.line(x, y, x+sgn*2.4, y+6, 'L', 4, 1.4);
  p.set(x+sgn*2.4, y+7, 'D', 4);
  p.line(x-sgn*1, y-1, x-sgn*3, y-4, 'M', 5, 1.8);
  p.rect(x-sgn*3-1, y-2, x-sgn*3+1, y-2, 'D', 5);
  p.set(x-sgn*4, y-5, 'D', 6);
}
function drawKnight(p, glow, o) {
  var dir = o.dir, back = dir === 0, side = (dir === 1 || dir === 3);
  var fem = o.sex === 'f', vet = o.outfit === 'veterano';
  var a1 = vet || !!o.addon1, a2 = vet || !!o.addon2, a3 = vet || !!o.addon3;
  var weapon = (o.weapon === 'axe' || o.weapon === 'club') ? o.weapon : 'sword';
  var t = o.t || 0, castK = clamp(o.castK || 0, 0, 1), swing = clamp(o.swing || 0, 0, 1);
  var moving = !!o.moving, walk = o.walkPhase || 0, iceOn = !!o.iceOn;
  var fighting = swing > 0 || castK > 0.03;
  var bob = moving ? Math.round(Math.abs(Math.sin(walk*Math.PI*2))*2)
                   : Math.round(Math.sin(t*2.1)*0.7);
  var breathe = Math.round(Math.sin(t*2.1)*0.6);
  var step = moving ? Math.sin(walk*Math.PI*2) : 0;
  var sway = Math.round(Math.sin(t*2.6)*1.4 + (moving ? step*2.2 : 0));
  var cx = AX, feetY = AY - bob;
  var headCY = 20 - bob + breathe, torsoTop = 29 - bob + breathe;
  var waistY = torsoTop + 15;
  var shHalf = side ? 8 : (fem ? 10 : 11);
  var bigShoulder = vet || a3, reinfShoulder = a2 || vet;
  var furHalf = Math.round((side ? 9 : shHalf + 3) + (a1 ? 1 : 0) + (a3 ? 3 : 0) + (vet ? 1 : 0));
  var castLift = Math.round(castK*8);

  // ---------------------------------------------------------- costas/fundo
  if (vet) { // capa azul (Secondary) longa; de costas domina c/ Leao Branco
    var capeCX = cx - (side ? 5 : 0);
    p.taper(capeCX, torsoTop-2, side ? 8 : 12, capeCX+sway, feetY-2,
            side ? 9 : 13, 'S', 2, {belly:1.8, seed:401});
    p.folds(capeCX, torsoTop+3, feetY-5,
            (side ? [-5,0,4] : [-9,-5,0,5,9]), 'S', sway*0.3, 403);
    // orla Detail na barra e nas laterais
    for (var bx = -12; bx <= 12; bx++)
      if (p.get(capeCX+sway+bx, feetY-3)) p.set(capeCX+sway+bx, feetY-3, 'D', 4);
    for (var cyi = torsoTop+2; cyi < feetY-3; cyi += 2) {
      var chw = 12 + Math.round((cyi-torsoTop)*0.04);
      if (!side) { p.set(cx-chw, cyi, 'D', 3); p.set(cx+chw, cyi, 'D', 3); }
    }
    if (back) { // Leao Branco bordado + juba de cristais de gelo
      p.ellipse(cx, torsoTop+14, 8.5, 9.5, 'S', 1, {seed:405});
      p.stamp(STAMP_LION, cx-5, torsoTop+8, { W:['A',5], w:['A',3], g:['D',6] });
      kCrystal(p, glow, cx-8, torsoTop+8, 5, -2, 'I', 0.35);
      kCrystal(p, glow, cx+8, torsoTop+8, 5, 2, 'I', 0.35);
      p.set(cx, torsoTop+24, 'D', 5); p.set(cx-1, torsoTop+23, 'D', 4);
      p.set(cx+1, torsoTop+23, 'D', 4);
    }
  }
  if (a3 && !vet) { // manto de pele enorme (costas quase so pele)
    if (back) {
      p.taper(cx, torsoTop-4, 14, cx+sway*0.4, torsoTop+25, 12, 'F', 3,
              {belly:2.2, seed:407});
      kFurMass(p, cx, torsoTop-2, 13, 3, 409);
      p.fur(cx, torsoTop+10, 11, 3, 411);
      for (var fx = -11; fx <= 11; fx += 3) // fios longos da pele
        for (var fy = torsoTop+2; fy < torsoTop+24-Math.abs(fx)*0.5; fy++)
          if (p.get(cx+fx+Math.round(Math.sin(fy*0.45+fx)), fy))
            p.set(cx+fx+Math.round(Math.sin(fy*0.45+fx)), fy, 'F',
                  (fy+fx) % 3 ? 4 : 2);
    } else if (side) {
      p.taper(cx-6, torsoTop-3, 7, cx-7+sway*0.4, torsoTop+23, 6, 'F', 3,
              {belly:1.6, seed:413});
      p.fur(cx-6, torsoTop+6, 6, 3, 415);
    } else { // frente: pele transborda pelos ombros/laterais
      [-1,1].forEach(function (s) {
        p.taper(cx+s*(shHalf+2), torsoTop-2, 4.5, cx+s*(shHalf+1), torsoTop+19, 3.4,
                'F', s < 0 ? 4 : 3, {belly:1.2, seed:417+s});
        p.fur(cx+s*(shHalf+2), torsoTop+4, 4, 3, 419+s);
      });
    }
  }
  if (a2 && !vet && side) { // escudo nas costas em perfil: borda atras
    p.taper(cx-10, torsoTop-1, 2.6, cx-11, torsoTop+21, 0.8, 'P', 3, {seed:421});
    p.line(cx-12, torsoTop, cx-12, torsoTop+18, 'D', 4, 1.6);
    p.set(cx-10, torsoTop+8, 'A', 5); p.set(cx-10, torsoTop+11, 'A', 4);
  }
  if (a2 && !vet && !back && !side) // pontas do escudo atras dos ombros
    [-1,1].forEach(function (s) {
      p.taper(cx+s*(shHalf+3), torsoTop+1, 2.2, cx+s*(shHalf+2), torsoTop+13, 0.8,
              'P', s < 0 ? 4 : 2, {seed:423+s});
      p.set(cx+s*(shHalf+4), torsoTop+3, 'D', 5);
    });
  // ---------------------------------------------------------- pernas/botas
  var legTop = feetY - 16;
  var liftL = moving ? Math.max(0, Math.round(step*2.6)) : 0;
  var liftR = moving ? Math.max(0, Math.round(-step*2.6)) : 0;
  var stride = side && moving ? Math.round(step*4.5) : 0;
  function kLeg(lx, lift) {
    p.taper(lx, legTop, 4, lx, feetY-4-lift, 3.2, 'P', 3, {seed:427});
    p.rect(lx-3, legTop+4, lx+3, legTop+5, 'S', 2);      // tecido da coxa
    p.ellipse(lx, legTop+8-lift, 2.7, 2.7, 'P', 4, {seed:429}); // joelheira
    p.set(lx-1, legTop+7-lift, 'D', 6);
    p.rect(lx-3, legTop+11-lift, lx+3, legTop+11-lift, 'D', 3); // orla greva
    p.rect(lx-3, feetY-4-lift, lx+3, feetY-1-lift, 'P',
           function (x, y) { return y === feetY-1-lift ? 1 : 2; }, {jag:0.25, seed:431});
    p.rect(lx-3, feetY-4-lift, lx+3, feetY-4-lift, 'D', 3);     // orla da bota
    p.rect(lx-3, feetY-1-lift, lx+3, feetY-1-lift, 'L', 1);     // sola
  }
  kLeg(cx - Math.round(5*(side?0.8:1)) - stride, liftL);
  kLeg(cx + Math.round(5*(side?0.8:1)) + stride, liftR);

  // ---------------------------------------------------------- torso
  p.taper(cx, torsoTop, shHalf, cx, waistY, shHalf-2.4, 'P', 3,
          {belly:1.3, seed:433});
  if (side) { // peito projetado p/ frente, costas retas
    p.ellipse(cx+5, torsoTop+6, 4.6, 6.4, 'P', 4, {seed:435});
    p.rect(cx+8, torsoTop+3, cx+8, torsoTop+12, 'D', 4);
    p.rect(cx-7, torsoTop+2, cx-7, waistY, 'P', 1);
  } else if (!back) { // peitorais facetados + veio central Detail
    [-1,1].forEach(function (s) {
      var x0 = cx + (s < 0 ? -shHalf+1 : 1), x1 = cx + (s < 0 ? -1 : shHalf-1);
      for (var y = torsoTop+1; y <= torsoTop+8; y++)
        for (var x = x0; x <= x1; x++) {
          var facet = (x-cx)*s + (y-torsoTop)*0.65;
          p.set(x, y, 'P', facet < 3 ? 5 : (facet < 7 ? 4 : 2));
        }
      p.set(cx+s*(shHalf-2), torsoTop+2, 'D', 6);
      p.line(cx+s*3, torsoTop+8.6, cx+s*(shHalf-3), torsoTop+6.4, 'D', 3, 1);
    });
    p.rect(cx, torsoTop+1, cx, waistY, 'D', 4);
    // tabardo de tecido (Secondary) no centro, maior no veterano
    var tabHalf = vet ? 4.6 : 3.2;
    p.taper(cx, torsoTop+7, tabHalf, cx, waistY+7, tabHalf+0.8, 'S', 3,
            {seed:437});
    p.line(cx-tabHalf, torsoTop+7, cx-tabHalf-0.8, waistY+7, 'D', 4, 1.3);
    p.line(cx+tabHalf, torsoTop+7, cx+tabHalf+0.8, waistY+7, 'D', 3, 1.3);
    if (vet) { p.set(cx, torsoTop+11, 'A', 6); p.set(cx-1, torsoTop+12, 'A', 5);
               p.set(cx+1, torsoTop+12, 'A', 5); p.set(cx, torsoTop+13, 'A', 5); }
    // cristal/gema no peito (gelo no a3/vet/iceOn, ornamento Detail nos demais)
    var gemMat = (a3 || iceOn) ? 'I' : 'D';
    [[0,-2],[1,-1],[-1,-1],[0,0],[0,1]].forEach(function (d) {
      p.set(cx+d[0], torsoTop+4+d[1], gemMat, d[0] < 0 ? 6 : 4);
    });
    if (iceOn || vet) glow.set(cx, torsoTop+3, 'I', 6, 0.55);
  } else { // costas da couraca (quando nao cobertas por escudo/pele/capa)
    p.rect(cx, torsoTop+1, cx, waistY, 'P', 1);
    [-1,1].forEach(function (s) {
      p.ellipse(cx+s*5, torsoTop+6, 4.2, 5.4, 'P', s < 0 ? 4 : 2, {seed:439+s});
      p.set(cx+s*(shHalf-2), torsoTop+2, 'D', 5);
    });
    p.rect(cx-shHalf+1, torsoTop+11, cx+shHalf-1, torsoTop+11, 'D', 3);
  }
  // placas abdominais + cinto + fivela
  p.rect(cx-shHalf+2, torsoTop+11, cx+shHalf-2, torsoTop+11, 'P', 1);
  p.rect(cx-shHalf+2, torsoTop+13, cx+shHalf-2, torsoTop+13, 'P', 5);
  p.rect(cx-shHalf+1, waistY, cx+shHalf-1, waistY+2, 'L',
         function (x, y) { return y === waistY ? 4 : 2; });
  if (!back) { p.rect(cx-2, waistY, cx+1, waistY+2, 'D', 5);
               p.set(cx-1, waistY+1, 'I', 6); }
  p.rect(cx-shHalf+1, waistY+1, cx-shHalf+3, waistY+4, 'L', 2); // bolsa
  p.set(cx-shHalf+2, waistY+1, 'D', 5);

  // saiote: tecido (Secondary) + placas (Primary); fem mais longo
  var skirtLen = fem ? 10 : 7;
  p.taper(cx, waistY+2, shHalf-1, cx+sway*0.3, waistY+2+skirtLen, shHalf+0.6,
          'S', 2, {belly:1, seed:443});
  p.folds(cx, waistY+4, waistY+skirtLen,
          (side ? [-4,0,4] : [-7,-3,3,7]), 'S', sway*0.3, 445);
  var plateXs = side ? [-5,0,5] : [-8,-4,0,4,8];
  plateXs.forEach(function (off) {
    var px = cx + Math.round(off*(shHalf/11));
    var plen = skirtLen - 2 - (Math.abs(off) === 8 ? 1 : 0);
    p.taper(px, waistY+3, 2.5, px, waistY+3+plen, 1.1, 'P',
            off < 0 ? 4 : 3, {seed:447+off});
    p.set(px, waistY+2+plen, 'D', 5);
    p.rect(px-2, waistY+3, px+2, waistY+3, 'D', 3);
  });

  // addon1: correias cruzadas, medalhas/trofeus, coldres nas coxas
  if (a1) {
    if (!side) {
      p.line(cx-shHalf+1, torsoTop+1, cx+shHalf-1, waistY-1, 'L', 3, 2.2);
      p.line(cx+shHalf-1, torsoTop+1, cx-shHalf+1, waistY-1, 'L', 2, 2.2);
      for (var si = 1; si < 6; si++) { // rebites das correias
        p.set(cx-shHalf+1+si*3.4, torsoTop+1+si*2.2, 'D', 6);
        p.set(cx+shHalf-1-si*3.4, torsoTop+1+si*2.2, 'D', 5);
      }
      p.ellipse(cx, torsoTop+8, 2.2, 2.2, 'D', 4, {seed:449}); // medalhao
      p.set(cx-1, torsoTop+7, 'D', 6); p.set(cx, torsoTop+8, 'I', 6);
    } else {
      p.line(cx-6, torsoTop+1, cx+7, waistY-1, 'L', 3, 2.8);
      p.ellipse(cx+2, torsoTop+8, 2.4, 2.4, 'D', 4, {seed:451});
    }
    if (!back) for (var mi = 0; mi < 3; mi++) { // medalhas no peito
      var mx = cx - shHalf + 2 + mi*3;
      p.set(mx, torsoTop+2, 'R', 3);
      p.set(mx, torsoTop+3, mi === 1 ? 'I' : 'D', 6);
    }
    for (var fi = 0; fi < 4; fi++) { // trofeus: dentes/garras no cinto
      var fx2 = cx - 6 + fi*4;
      p.set(fx2, waistY+3, 'O', 5); p.set(fx2, waistY+4, 'O', 4);
      p.set(fx2, waistY+5-(fi%2), 'O', 3);
    }
    if (side) kDagger(p, cx+6, waistY+6, 1);
    else { kDagger(p, cx-8, waistY+6, -1); kDagger(p, cx+8, waistY+6, 1); }
  }

  if (vet && !back && !side) { // tabardo do veterano sobre as correias
    p.taper(cx, torsoTop+6, 4.4, cx, waistY+8, 5.2, 'S', 3, {seed:437});
    p.line(cx-4.4, torsoTop+6, cx-5.2, waistY+8, 'D', 4, 1.2);
    p.line(cx+4.4, torsoTop+6, cx+5.2, waistY+8, 'D', 3, 1.2);
    p.set(cx, torsoTop+10, 'A', 6); p.set(cx-1, torsoTop+11, 'A', 5);
    p.set(cx+1, torsoTop+11, 'A', 5); p.set(cx, torsoTop+12, 'A', 5);
    p.ellipse(cx, torsoTop+8, 1.8, 1.8, 'D', 4, {seed:449});
    p.set(cx, torsoTop+8, 'I', 6);
  }

  // ---------------------------------------------------------- bracos
  var armSwing = moving ? Math.round(step*3) : 0;
  var handL = { x: cx-shHalf-5, y: torsoTop+17-castLift+armSwing };
  var handR = { x: cx+shHalf+5, y: torsoTop+17-castLift-armSwing };
  if (side) { handL = { x: cx-8, y: torsoTop+15-castLift+armSwing };
              handR = { x: cx+11, y: torsoTop+16-castLift-armSwing }; }
  if (castK > 0.03) { handR.x = cx+shHalf+3; handR.y = torsoTop-4-castLift;
                      handL.x = cx-shHalf-4; handL.y = torsoTop+6-castLift; }
  var swingAngle = -2.55 + swing*3.7;
  if (swing > 0) {
    handR.x = cx + Math.round(Math.cos(swingAngle)*14);
    handR.y = torsoTop + 7 + Math.round(Math.sin(swingAngle)*10);
    if (a3 && !vet) { handL.x = handR.x-4; handL.y = handR.y+3; } // duas maos
  }
  function kArm(hand, sgn, far) {
    var shX = side ? cx+(far?-4:4) : cx+sgn*(shHalf-1), shY = torsoTop+4;
    var elX = (shX+hand.x)/2 + sgn*2.5, elY = (shY+hand.y)/2 + 3.5;
    p.line(shX, shY, elX, elY, 'P', far ? 2 : (sgn < 0 ? 4 : 3), 5.4);
    p.line(elX, elY, hand.x, hand.y, 'P', far ? 2 : 3, 4.4);
    p.ellipse(elX, elY, 2.6, 2.6, 'P', far ? 3 : 5, {seed:453+sgn}); // cotoveleira
    p.set(elX-1, elY-1, 'D', 6);
    // manopla de aco com dedos
    p.ellipse(hand.x, hand.y, 2.5, 2.7, 'P', far ? 3 : 4, {seed:457+sgn});
    p.rect(hand.x-2, hand.y+1, hand.x+2, hand.y+1, 'D', 4);
    p.set(hand.x-1, hand.y+3, 'P', 2); p.set(hand.x+1, hand.y+3, 'P', 2);
    if (castK > 0.05) for (var gi = 0; gi < 5; gi++) {
      var ga = t*6 + gi*1.26;
      glow.set(hand.x+Math.cos(ga)*4.5, hand.y-2+Math.sin(ga)*3.5, 'I', 6,
               0.35+castK*0.55);
    }
  }
  kArm(handL, -1, side); kArm(handR, 1, false);

  // camada dominante: de costas capa/manto/escudo cobrem o torso;
  // arma 2H do addon3 vai sobre o torso (frente: sobre o ombro direito)
  if (back && vet) {
    p.taper(cx, torsoTop-2, 12.4, cx+sway, feetY-2, 13, 'S', 2,
            {belly:1.8, seed:401});
    p.folds(cx, torsoTop+3, feetY-5, [-9,-5,0,5,9], 'S', sway*0.3, 403);
    for (var bx2 = -12; bx2 <= 12; bx2++)
      if (p.get(cx+sway+bx2, feetY-3)) p.set(cx+sway+bx2, feetY-3, 'D', 4);
    for (var cyi2 = torsoTop+2; cyi2 < feetY-3; cyi2 += 2) {
      p.set(cx-12, cyi2, 'D', 3); p.set(cx+12, cyi2, 'D', 3);
    }
    p.ellipse(cx, torsoTop+14, 8.5, 9.5, 'S', 1, {seed:405});
    p.stamp(STAMP_LION, cx-5, torsoTop+8, { W:['A',5], w:['A',3], g:['D',6] });
    kCrystal(p, glow, cx-8, torsoTop+8, 5, -2, 'I', 0.35);
    kCrystal(p, glow, cx+8, torsoTop+8, 5, 2, 'I', 0.35);
    p.set(cx, torsoTop+24, 'D', 5);
  } else if (back && a3) {
    p.taper(cx, torsoTop-4, 14, cx+sway*0.4, torsoTop+25, 12, 'F', 3,
            {belly:2.2, seed:407});
    p.fur(cx, torsoTop+2, 12, 3, 411);
    p.fur(cx, torsoTop+13, 11, 2, 412);
    for (var fx3 = -11; fx3 <= 11; fx3 += 3)
      for (var fy3 = torsoTop; fy3 < torsoTop+24-Math.abs(fx3)*0.5; fy3++)
        if (p.get(cx+fx3+Math.round(Math.sin(fy3*0.45+fx3)), fy3))
          p.set(cx+fx3+Math.round(Math.sin(fy3*0.45+fx3)), fy3, 'F',
                (fy3+fx3) % 3 ? 4 : 2);
  }
  if (back && a2 && !vet)
    drawShield(p, cx, torsoTop+11, 1.38, 'P', 'A', 'D');
  if (a3 && !vet && !fighting) {
    var bwIce = iceOn || weapon === 'axe';
    if (back)
      drawWeapon(p, glow, cx+9, torsoTop+20, -2.32, weapon, bwIce, 'D', 1.12, true);
    else if (side)
      drawWeapon(p, glow, cx-2, torsoTop+18, -2.2, weapon, bwIce, 'D', 1.12, true);
    else
      drawWeapon(p, glow, cx+9, torsoTop+16, -1.25, weapon, bwIce, 'D', 1.12, true);
  }

  // ombreiras em camadas (a2 reforcadas; a3/vet enormes) + pele por cima
  function kPauldron(px, sgn, far) {
    var r = (bigShoulder ? 7.4 : (reinfShoulder ? 6.4 : 5.2)) * (far ? 0.78 : 1);
    for (var layer = 0; layer < 3; layer++) {
      p.ellipse(px+sgn*layer*1.2, torsoTop+2+layer*3.1, r-layer*0.9, 3.4,
                'P', (far ? 3 : 5)-layer, {seed:461+layer+sgn});
      if (layer === 2)
        p.rect(px+sgn*layer*1.2-r+layer+2, torsoTop+4+layer*3.1,
               px+sgn*layer*1.2+r-layer-2, torsoTop+4+layer*3.1, 'D', 3);
    }
    p.set(px-2, torsoTop-1, 'P', 6);
    p.set(px+sgn*(r-2), torsoTop+1, 'D', 6); // rebite Detail
    if (reinfShoulder) p.line(px-sgn*r*0.6, torsoTop-1, px+sgn*r*0.7, torsoTop+5,
                              'D', 3, 1.4); // reforco diagonal
  }
  if (side) { kPauldron(cx-5, -1, true); kPauldron(cx+5, 1, false); }
  else { kPauldron(cx-(shHalf+1), -1, false); kPauldron(cx+(shHalf+1), 1, false); }

  // gola/manto de pele branca volumosa (assinatura da board)
  kFurMass(p, cx-(side?2:0), torsoTop-1.4, furHalf-1, 1, 467);
  if (!back && (a3 || vet)) // tufos descendo pelas laterais do peito
    [-1,1].forEach(function (s) { p.fur(cx+s*(shHalf+1), torsoTop+5, 3, 2, 471+s); });

  // ---------------------------------------------------------- cabeca
  var headRX = side ? 6.6 : 7.6;
  var helmet = a2 || a3; // vet = coroa/capacete aberto (rosto a mostra)
  // rabo de cavalo feminino atras (base/a1/vet; some sob elmo fechado)
  if (fem && !helmet) {
    if (back) {
      p.taper(cx, headCY-4, 3.4, cx+sway*0.5, torsoTop+13, 1.4, 'H', 3,
              {belly:1.4, seed:473});
      for (var hi = 0; hi < 16; hi++)
        p.set(cx-1+Math.round(Math.sin(hi*0.6)*1.2), headCY+hi, 'H', 5);
    } else if (side) {
      p.taper(cx-6, headCY-5, 3.2, cx-9+sway*0.6, torsoTop+11, 1.2, 'H', 3,
              {belly:1.6, seed:475});
      for (var hi2 = 0; hi2 < 15; hi2++)
        p.set(cx-7+Math.round(Math.sin(hi2*0.55)*1.3), headCY-2+hi2, 'H', 5);
    }
  }
  p.ellipse(cx, headCY, headRX, 7.4, 'K', 3, {seed:477});
  p.taper(cx, headCY+3, headRX-1.6, cx, headCY+8, 2.8, 'K', 3, {seed:479});
  p.rect(cx-2, headCY+7, cx+2, headCY+9, 'K', 2); // pescoco

  function kFace() {
    if (side) {
      var ex = cx+3.4;
      if (o.emote === 'happy') { p.set(ex, headCY, 'X', 1); p.set(ex+1, headCY-1, 'X', 1); }
      else { p.rect(ex, headCY-1, ex+1, headCY+1, 'X', 0); p.set(ex, headCY-1, 'A', 6);
             if (fem) p.set(ex+2, headCY-2, 'X', 0); }
      p.rect(ex-1, headCY-3, ex+2, headCY-3, 'H', 2); // sobrancelha
      p.set(cx+6.4, headCY+1.6, 'K', 2);              // nariz
      p.set(cx+5, headCY+4, 'R', 2);                  // boca
      p.set(cx+2.4, headCY+3, 'K', 2);
      return;
    }
    [-4, 2.6].forEach(function (dx) {
      if (o.emote === 'happy') {
        p.set(cx+dx, headCY, 'X', 1); p.set(cx+dx+1, headCY-1, 'X', 1);
        p.set(cx+dx+2, headCY, 'X', 1);
      } else if (o.emote === 'sleep') {
        p.rect(cx+dx, headCY, cx+dx+2, headCY, 'X', 2);
      } else {
        p.rect(cx+dx, headCY-0.6, cx+dx+1, headCY+0.8, 'X', 0);
        p.set(cx+dx, headCY-0.6, 'A', 6);
        if (fem) p.set(cx+dx+(dx<0?-1:2), headCY-2, 'X', 0); // cilios
        if (o.emote === 'angry') p.set(cx+dx+(dx<0?2:-1), headCY-2, 'H', 1);
      }
      p.rect(cx+dx-0.4, headCY-3, cx+dx+2, headCY-3, 'H', 2);
    });
    p.set(cx, headCY+2.4, 'K', 2); p.set(cx, headCY+3.4, 'K', 3);
    if (o.emote === 'happy' || o.emote === 'love') {
      p.set(cx-1.4, headCY+4.6, 'R', 2); p.set(cx, headCY+5.6, 'R', 2);
      p.set(cx+1.4, headCY+4.6, 'R', 2);
    } else if (o.emote === 'sad' || o.emote === 'angry') {
      p.set(cx-1.4, headCY+5.6, 'R', 1); p.set(cx, headCY+4.6, 'R', 1);
      p.set(cx+1.4, headCY+5.6, 'R', 1);
    } else p.rect(cx-0.8, headCY+4.6, cx+0.8, headCY+4.6, 'R', fem ? 3 : 1);
    p.set(cx-5, headCY+3.4, 'K', 2); p.set(cx+5, headCY+3.4, 'K', 2);
    if (fem) { p.set(cx-5, headCY+4.4, 'R', 4); p.set(cx+5, headCY+4.4, 'R', 4); }
  }
  function kHair() {
    if (back) { // massa de cabelo castanho ate a gola
      p.ellipse(cx, headCY-0.6, headRX+0.4, 7.8, 'H', 3, {seed:481});
      p.taper(cx, headCY+2, headRX-0.6, cx, headCY+9.4, headRX-3, 'H', 2, {seed:483});
      for (var i = -5; i <= 5; i += 2)
        for (var j = 0; j < 12-Math.abs(i); j++)
          if (p.get(cx+i+Math.round(Math.sin(j*0.6+i)*0.7), headCY-4+j))
            p.set(cx+i+Math.round(Math.sin(j*0.6+i)*0.7), headCY-4+j, 'H',
                  i < 0 ? 5 : 1);
      if (fem) p.ellipse(cx, headCY-8.2, 4.6, 3.1, 'H', 4, {seed:485}); // coque
      return;
    }
    // topo + franja em mechas (masc curto varrido; fem coque + mechas laterais)
    p.ellipse(cx, headCY-4.8, headRX+0.5, 4.7, 'H', 3, {seed:487});
    if (fem) {
      p.ellipse(cx-(side?2:0), headCY-8.2, 4.6, 3.1, 'H', 4, {seed:489}); // coque
      p.set(cx-(side?3:1), headCY-10, 'H', 6);
      p.set(cx-(side?2:0), headCY-7, 'D', 5); // presilha Detail
    }
    for (var x = cx-headRX+1; x <= cx+headRX-1; x++) {
      var len = 1 + Math.floor(hash(x, 1, 491)*2) +
                (side ? (x > cx+2 ? 1 : 0) : (Math.abs(x-cx) < 3 ? 1 : 0));
      for (var i2 = 0; i2 < len; i2++)
        p.set(x, headCY-6.2+i2, 'H', x < cx ? 5 : 2);
    }
    p.rect(cx-headRX+2, headCY-8, cx-1, headCY-8, 'H', 5); // brilho
    var sideLen = fem ? 12 : 5;
    [-1,1].forEach(function (s) {
      if (side && s < 0 && !fem) return;
      for (var i3 = 0; i3 < sideLen; i3++) {
        var wob = Math.round(Math.sin(i3*0.65+s)*0.8);
        var hx = cx + s*(headRX-0.4) + wob - (side && s < 0 ? 1 : 0);
        p.set(hx, headCY-3+i3, 'H', s < 0 ? 3 : 1);
        p.set(hx-s, headCY-3+i3, 'H', s < 0 ? 4 : 2);
      }
    });
    if (!side && fem) // ponta do rabo sobre o ombro
      p.taper(cx+headRX+1, headCY+4, 2.2, cx+headRX+2, torsoTop+6, 0.9, 'H', 2,
              {seed:493});
  }
  function kHelmet() {
    // elmo fechado azul-aco (Primary), trim Detail, visor aceso
    p.ellipse(cx, headCY-1.4, headRX+1.6, 8.4, 'P', 3, {seed:497});
    p.taper(cx, headCY+2, headRX+1.2, cx, headCY+8.6, headRX-2.4, 'P', 3, {seed:499});
    for (var pi = -2; pi <= 2; pi++) // placas verticais
      p.rect(cx+pi*3.2, headCY-8, cx+pi*3.2, headCY+7, 'P', pi < 0 ? 5 : 2);
    p.rect(cx-headRX, headCY+7, cx+headRX, headCY+7, 'D', 3);         // orla
    p.rect(cx, headCY-8.6, cx, headCY+6.6, 'D', 3);                   // veio
    if (side) { // focinheira em perfil
      p.poly([[cx+3,headCY-1],[cx+9.4,headCY+2.4],[cx+8,headCY+7],[cx+3,headCY+7]],
             'P', 4);
      p.rect(cx+3.4, headCY-0.6, cx+7.4, headCY+0.6, 'X', 0);
      p.rect(cx+4.4, headCY-0.6, cx+6.4, headCY-0.6, iceOn||a3 ? 'I' : 'D', 6);
      glow.set(cx+5.4, headCY-0.6, iceOn||a3 ? 'I' : 'D', 6, 0.65);
      p.set(cx+7, headCY+4, 'X', 1); p.set(cx+5.6, headCY+4.6, 'X', 1);
    } else if (!back) {
      p.rect(cx-5.4, headCY-0.6, cx+5.4, headCY+0.8, 'X', 0); // fenda do visor
      var eyeMat = (iceOn || a3) ? 'I' : 'D';
      p.rect(cx-4.4, headCY-0.4, cx-2, headCY-0.4, eyeMat, 6);
      p.rect(cx+2, headCY-0.4, cx+4.4, headCY-0.4, eyeMat, 6);
      glow.set(cx-3.2, headCY-0.4, eyeMat, 6, 0.7);
      glow.set(cx+3.2, headCY-0.4, eyeMat, 6, 0.7);
      for (var vi = -3; vi <= 3; vi += 2) p.set(cx+vi, headCY+3.6, 'X', 1);
      p.poly([[cx-2.4,headCY+1.4],[cx+2.4,headCY+1.4],[cx,headCY+6.4]], 'P', 5);
    }
    // crista (masc a2, cor Head) e/ou cristais de gelo (a3; fem a2)
    if (a2 && !fem) {
      if (side) {
        for (var ci = 0; ci <= 10; ci++) {
          var cxx = cx-7+ci*1.4, cyy = headCY-8.6-Math.sin(ci/10*Math.PI)*3.4;
          p.line(cxx, cyy+3.4, cxx-0.8, cyy-1.6, 'H', ci < 5 ? 4 : 2, 2.2);
        }
      } else {
        for (var ci2 = 0; ci2 < 7; ci2++) {
          p.set(cx-1.2, headCY-8.4-ci2, 'H', 4);
          p.set(cx, headCY-9-ci2, 'H', 5);
          p.set(cx+1.2, headCY-8.4-ci2, 'H', 2);
        }
      }
    }
    if (a3 || (a2 && fem)) {
      var ch = a3 ? 10 : 7;
      kCrystal(p, glow, cx, headCY-8.4, ch, 0, 'I', 0.5);
      kCrystal(p, glow, cx-(side?3:5.6), headCY-6.2, ch-2.6, -3, 'I', 0.4);
      kCrystal(p, glow, cx+(side?4:5.6), headCY-6.2, ch-3.2, 3, 'I', 0.4);
      p.set(cx, headCY-8.4, 'D', 6);
    }
  }
  function kCrown() {
    // Veterano: coroa/capacete de cristais de gelo com chifres, rosto a mostra
    if (!back) kFace();
    if (back && fem) { /* rabo sobre a capa ja desenhado */ }
    // faixa de aco + protetores de bochecha
    p.ellipse(cx, headCY-4.6, headRX+1.2, 4.6, 'P', 3, {seed:503, onlyTop:0.25});
    p.rect(cx-headRX-1, headCY-4.6, cx+headRX+1, headCY-4.6, 'D', 4);
    [-1,1].forEach(function (s) {
      if (side && s < 0) return;
      p.taper(cx+s*(headRX+0.2), headCY-4, 1.9, cx+s*(headRX-0.6), headCY+6.4, 0.9,
              'P', s < 0 ? 4 : 2, {seed:505+s});
      p.set(cx+s*(headRX+0.2), headCY+1, 'D', 5);
    });
    if (back) p.ellipse(cx, headCY-0.6, headRX+0.8, 7.6, 'P', 2, {seed:507});
    // chifres de gelo curvados
    [-1,1].forEach(function (s) {
      if (side && s < 0) { /* chifre distante menor */ }
      var shrink = (side && s < 0) ? 0.62 : 1;
      for (var i = 0; i <= 9; i++) {
        var k = i/9;
        var hx = cx + s*(headRX-0.6 + Math.sin(k*Math.PI*0.72)*5.4*shrink);
        var hy = headCY-5.4 - k*10.4*shrink + k*k*2.4;
        var wdt = k < 0.45 ? 1.6 : 0.8;
        p.line(hx, hy, hx+s*wdt, hy+0.6, 'I', s < 0 ? 5 : 4, 2.4-k*1.2);
        if (i % 3 === 0) p.set(hx-s, hy, 'I', 6);
      }
      glow.set(cx+s*(headRX+3.4*shrink), headCY-14.4*shrink, 'I', 6, 0.55);
      kCrystal(p, glow, cx+s*(headRX-2.4), headCY-6.4, 6.4, s*1.8, 'I', 0.4);
    });
    // espinhos centrais da coroa
    kCrystal(p, glow, cx, headCY-7.4, 9.4, 0, 'I', 0.6);
    kCrystal(p, glow, cx-3.4, headCY-7, 6.8, -1.4, 'I', 0.45);
    kCrystal(p, glow, cx+3.4, headCY-7, 6.8, 1.4, 'I', 0.45);
    p.set(cx, headCY-5.4, 'D', 6); // gema de ornamento
  }
  if (vet) {
    if (!back) [-1,1].forEach(function (s) {
      if (side && s < 0) return;
      for (var vi3 = 0; vi3 < (fem ? 10 : 5); vi3++) {
        p.set(cx+s*(headRX-0.4), headCY-2+vi3, 'H', s < 0 ? 3 : 1);
        p.set(cx+s*(headRX-1.4), headCY-2+vi3, 'H', s < 0 ? 4 : 2);
      }
    });
    kCrown();
  }
  else if (helmet) kHelmet();
  else { kHair(); if (!back) kFace(); }

  // ---------------------------------------------------------- equipamento
  var wIce = iceOn || a3 || weapon === 'axe' && (a3 || vet);
  var wScale = (a3 && !vet) ? 1.14 : (vet ? 1.08 : 1);
  var idleAngle = weapon === 'sword' ? 0.98 : 0.78; // veterano: arma p/ baixo-fora
  var wAngle = swing > 0 ? swingAngle
             : castK > 0.03 ? -1.95+castK*0.75
             : idleAngle + Math.sin(t*2.1)*0.04;
  if (vet && !back) { // escudo completo na frente/lado
    if (side) drawShield(p, cx+11, torsoTop+13, 0.98, 'P', 'A', 'D');
    else drawShield(p, cx-shHalf-4, torsoTop+13, 1.14, 'P', 'A', 'D');
  } else if (a2 && fighting && !back) { // shield mastery em combate
    if (side) drawShield(p, cx+10, torsoTop+13, 0.92, 'P', 'A', 'D');
    else drawShield(p, cx-shHalf-3, torsoTop+13, 1.05, 'P', 'A', 'D');
  }
  if (vet || fighting) {
    drawWeapon(p, glow, handR.x, handR.y, wAngle, weapon, wIce, 'D', wScale, a3||vet);
    if ((o.mastery === 'dual' || (a1 && !a3 && !vet)) && fighting && !a2)
      drawWeapon(p, glow, handL.x, handL.y,
                 swing > 0 ? -0.85-swing*1.8 : -2.1, weapon, iceOn, 'D', 0.82);
    if (a3 && !vet && fighting) // segunda mao no cabo
      p.ellipse(handL.x, handL.y, 2.5, 2.7, 'P', 4, {seed:511});
  }
  if (swing > 0) for (var ai = 0; ai < 9; ai++) { // arco do golpe
    var aa = swingAngle - ai*0.17;
    glow.set(handR.x+Math.cos(aa)*19, handR.y+Math.sin(aa)*19,
             wIce ? 'I' : 'M', 6, 0.5-ai*0.05);
  }
  if (iceOn || castK > 0.03) // neve/faíscas de gelo ao redor
    for (var ni = 0; ni < 7; ni++) {
      var na = t*1.9 + ni*0.9;
      glow.set(cx+Math.cos(na)*(15+Math.sin(t*3+ni)*2),
               torsoTop+5+Math.sin(na)*11-castK*5, 'I', 6,
               0.3+castK*0.45+((ni%3)*0.08));
    }
}

// ---------------------------------------------------------------- skins por elemento
// Mago (arc/conj) tem outfit próprio por elemento; paladin tem a skin San.
// A vocação continua mandando na silhueta-base (capuz+grimório / chapéu+
// barba-ou-cabelo+cajado / túnica+arco) e o elemento muda manto, ombros,
// cabeça e aura: identidade fixa nos acentos (U=vazio, N=folha, R=sangue,
// Y/G=holy, E=brasa, I=gelo) mesmo recolorindo Head/Primary/Secondary/
// Detail. Addon 1 = cabeça/ombros, Addon 2 = costas/órbita/serpente,
// Addon 3 = forma grande atrás + acento frontal; combináveis entre si.
var ELEMENT_SKINS = {
  hollow: { label:'Hollow', colors:{head:'#17102b',primary:'#1b1430',secondary:'#3b2566',detail:'#b79cff'},
    addons:['Addon 1 · Coroa de acreção','Addon 2 · Debris orbitando','Addon 3 · Anel de acreção'] },
  mort:   { label:'Mort', colors:{head:'#2a2a2e',primary:'#232428',secondary:'#4a4d52',detail:'#c0161d'},
    addons:['Addon 1 · Chifres de cinza','Addon 2 · Manto rasgado de sangue','Addon 3 · Garras e sigilo'] },
  san:    { label:'San', colors:{head:'#4a2f14',primary:'#e8e0cc',secondary:'#b8860b',detail:'#ffe97a'},
    addons:['Addon 1 · Diadema da cruz','Addon 2 · Raios radiantes','Addon 3 · Cruz se formando'] },
  flam:   { label:'Flam', colors:{head:'#2b1408',primary:'#6e1a0d',secondary:'#a8320f',detail:'#ffb35c'},
    addons:['Addon 1 · Crista de fênix','Addon 2 · Serpente de chama','Addon 3 · Asas de fênix'] },
  frigo:  { label:'Frigo', colors:{head:'#274b63',primary:'#2c5f86',secondary:'#7fc4e8',detail:'#dff6ff'},
    addons:['Addon 1 · Coroa de cristais','Addon 2 · Cristais nas costas','Addon 3 · Placas de gelo'] },
  tera:   { label:'Tera', colors:{head:'#2e2412',primary:'#3d4a22',secondary:'#5d7a35',detail:'#c9e88a'},
    addons:['Addon 1 · Galhos e folhas','Addon 2 · Raízes e cipós','Addon 3 · Pedra e árvore'] },
  vis:    { label:'Vis', colors:{head:'#1d1030',primary:'#2c1a52',secondary:'#5a2ea6',detail:'#d0a2ff'},
    addons:['Addon 1 · Nós na coroa','Addon 2 · Circuito ramificado','Addon 3 · Constelação'] }
};
function elPatch(p, x, y, mat, tone) { // só pinta sobre o corpo já desenhado
  if (p.get(Math.round(x), Math.round(y))) p.set(x, y, mat, tone);
}
function elShard(p, glow, x, y, h, lean, mat, glowMat) { // cristal facetado
  for (var i = 0; i < h; i++) {
    var wdt = i < h*0.45 ? 1 : 0;
    var xx = x + Math.round(lean*i/Math.max(1, h-1));
    for (var d = -wdt; d <= wdt; d++)
      p.set(xx+d, y-i, mat, d < 0 ? 6 : (d > 0 ? 2 : 5));
    if (i % 3 === 2) p.set(xx, y-i, 'A', 6); // faceta clara
  }
  p.set(x+lean, y-h, mat, 6);
  if (glow && glowMat) glow.set(x+lean, y-h+1, glowMat, 6, 0.55);
}
function elLeaf(p, x, y, sgn, big) { // folha pontuda com veio
  var rows = big ? [[0,0],[1,1],[2,2],[3,1],[4,0]] : [[0,0],[1,1],[2,1],[3,0]];
  rows.forEach(function (r) {
    for (var d = -r[1]; d <= r[1]; d++)
      p.set(x + sgn*r[0], y + d, 'N', d < 0 ? 5 : (d > 0 ? 2 : 4));
  });
  p.set(x + sgn*(big?5:4), y, 'N', 5);
  p.set(x, y, 'W', 2); // talo
}
function elNode(p, glow, x, y, mat) { // nó de circuito / orbe pequeno
  p.set(x, y-1, mat, 5); p.set(x-1, y, mat, 4); p.set(x+1, y, mat, 3);
  p.set(x, y+1, mat, 2); p.set(x, y, 'A', 6);
  if (glow) glow.set(x, y, mat, 6, 0.7);
}
function elRibbon(p, glow, x0, y0, len, sgn, t, phase, mat) { // fita ondulada
  for (var i = 0; i < len; i++) {
    var x = x0 + sgn*Math.round(i*0.55 + Math.sin(i*0.55 + t*3 + phase)*1.6);
    var y = y0 + i;
    p.set(x, y, mat, i % 4 === 3 ? 5 : 2);
    p.set(x+sgn, y, mat, 1);
    if (i % 5 === 4 && glow) glow.set(x, y, mat, 6, 0.4);
  }
}
function elCrossForming(p, glow, cx, topY, botY, armY, halfArm, scaleK, t) {
  // cruz dourada SE FORMANDO: segmentos desalinhados com ecos, nunca bloco sólido
  var wdt = Math.max(1, Math.round(1.6*scaleK));
  var seg = 0;
  for (var y = topY; y <= botY; y += 4, seg++) {
    var off = Math.round(Math.sin(seg*1.7 + t*1.3) * 1.1*scaleK);
    var gap = (seg % 3 === 2) ? 1 : 0;
    for (var yy = y; yy < Math.min(y+4-gap, botY+1); yy++)
      for (var d = -wdt; d <= wdt; d++)
        p.set(cx+off+d, yy, d === 0 ? 'Y' : 'G', d < 0 ? 5 : 3);
    if (glow && seg % 2 === 0) glow.set(cx+off, y+1, 'Y', 6, 0.5);
  }
  seg = 0;
  for (var x = cx-halfArm; x <= cx+halfArm; x += 4, seg++) {
    var offY = Math.round(Math.cos(seg*1.9 + t*1.1) * 1.4*scaleK);
    var gapX = (seg % 3 === 1) ? 1 : 0;
    for (var xx = x; xx < Math.min(x+4-gapX, cx+halfArm+1); xx++)
      for (var d2 = -wdt; d2 <= wdt; d2++)
        p.set(xx, armY+offY+d2, d2 === 0 ? 'Y' : 'G', d2 < 0 ? 5 : 3);
  }
  if (glow) { glow.set(cx, armY, 'Y', 6, 0.9);
    glow.set(cx-halfArm, armY, 'Y', 6, 0.5); glow.set(cx+halfArm, armY, 'Y', 6, 0.5); }
}
function elSigil(p, glow, cx, cy, r, t) { // sigilo de sangue: anel quebrado + triângulo + escorridos
  for (var i = 0; i < 40; i++) {
    var a = i/40*Math.PI*2;
    if (i % 9 === 4) continue; // quebra do anel
    var rr = r + (hash(i, 7, 401)-0.5)*1.6;
    p.set(cx+Math.cos(a)*rr, cy+Math.sin(a)*rr*1.08, 'R', i%5===0?5:3);
    if (i % 6 === 0) p.set(cx+Math.cos(a)*(rr-1), cy+Math.sin(a)*(rr-1)*1.08, 'R', 2);
  }
  var pts = [[cx, cy-r+2],[cx-r+3, cy+r-3],[cx+r-3, cy+r-3]];
  for (var e = 0; e < 3; e++) {
    var A = pts[e], B = pts[(e+1)%3];
    p.line(A[0], A[1], B[0], B[1], 'R', 3, 1.3);
  }
  p.set(cx, cy+1, 'R', 5);
  [-0.6, 0.1, 0.7].forEach(function (k, i) { // sangue escorrendo
    var dx = Math.round(k*r), len = 3 + ((i*2 + Math.floor(t*1.5)) % 4);
    for (var j = 0; j < len; j++) p.set(cx+dx, cy+r+1+j, 'R', j===len-1?4:2);
  });
  if (glow) glow.set(cx, cy, 'R', 6, 0.45);
}
function elHollowCore(p, glow, cx, cy, r, t) {
  // núcleo negro IRREGULAR (ruído no raio, deslocado) + borda roxa fina.
  // Nada de círculo perfeito: cada ângulo tem raio próprio.
  var wob = Math.round(Math.sin(t*2.3)*0.7);
  for (var dy = -r-2; dy <= r+2; dy++) for (var dx = -r-2; dx <= r+2; dx++) {
    var a = Math.atan2(dy, dx);
    var rr = r*(0.82 + 0.30*hash(Math.round((a+Math.PI)*7), 3, 409)
                  + 0.10*Math.sin(a*3 + t*1.7));
    var d = Math.hypot(dx - wob*0.4, dy*1.12);
    if (d > rr+1.1) continue;
    if (d > rr-0.2) p.set(cx+dx, cy+dy, 'U', hash(dx, dy, 411) > 0.35 ? 5 : 3);
    else if (d > rr-1.0) p.set(cx+dx, cy+dy, 'U', 1);
    else p.set(cx+dx, cy+dy, 'X', 0);
  }
  p.set(cx-r+1, cy-r+2, 'A', 6); // ponto de luz sugado na borda
  if (glow) { glow.set(cx+r+1, cy-2, 'U', 6, 0.6);
    glow.set(cx-r-1, cy+3, 'U', 5, 0.45); }
}
function elAccretionRing(p, glow, cx, cy, rx, ry, tilt, t, frontOnly) {
  // anel de acreção INCLINADO e irregular, com falhas e espessura variável
  for (var i = 0; i < 72; i++) {
    var a = i/72*Math.PI*2 + t*0.35;
    if (frontOnly && Math.sin(a) < 0.08) continue; // só o arco da frente
    if (hash(i, 11, 419) < 0.14) continue;          // falhas no anel
    var rr = 1 + (hash(i, 13, 421)-0.5)*0.13;
    var x = cx + Math.cos(a)*rx*rr;
    var y = cy + Math.sin(a)*ry*rr + Math.cos(a)*tilt;
    var thick = hash(i, 17, 423) > 0.45 ? 2 : 1;
    for (var d = 0; d < thick; d++)
      p.set(x, y+d, 'U', Math.sin(a) > 0 ? (d?3:5) : 2);
    if (i % 9 === 0 && glow) glow.set(x, y-1, 'U', 6, 0.55);
  }
}
function elDebris(p, glow, cx, cy, t, n, rx, ry) { // fragmentos orbitando (tamanhos variados)
  for (var i = 0; i < n; i++) {
    var a = t*(0.7 + (i%3)*0.23) + i*2.399; // ângulo áureo: nunca simétrico
    var x = cx + Math.cos(a)*(rx + Math.sin(t*1.9+i*2.1)*2.4);
    var y = cy + Math.sin(a)*ry + Math.cos(a)*3.2;
    var big = i % 3 === 0;
    p.set(x, y, i%4===0 ? 'M' : 'U', big ? 5 : 4);
    p.set(x+1, y, 'U', 3); p.set(x, y+1, 'X', 1);
    if (big) { p.set(x-1, y, 'U', 4); p.set(x, y-1, 'U', 5); p.set(x+1, y+1, 'U', 2); }
    if (glow) glow.set(x-1, y, 'U', 6, 0.4);
  }
}
function elCircuit(p, glow, x0, y0, sgn, len, t, seed) {
  // circuito vis: ramifica p/ FORA com cotovelos retos e nós nas pontas
  var x = x0, y = y0;
  var steps = [[sgn*5,0],[0,-4],[sgn*4,0],[0,3],[sgn*4,0]];
  steps.forEach(function (st, i) {
    var nx = x + st[0]*(len/17), ny = y + st[1];
    p.line(x, y, nx, ny, 'U', 3, 1.15);
    x = nx; y = ny;
    if (i === 1 || i === 3) { // ramo secundário p/ cima/baixo
      var by = y + (i === 1 ? -5 : 5);
      p.line(x, y, x, by, 'U', 3, 1.1);
      p.line(x, by, x + sgn*3, by, 'U', 3, 1.1);
      elNode(p, glow, x + sgn*3, by, 'U');
    }
    if (i === 2) elNode(p, glow, x, y, 'D');
  });
  elNode(p, glow, x, y, 'U');
  if (glow) glow.set(x0 + sgn*3, y0, 'D', 6, 0.5 + 0.3*Math.sin(t*5+seed));
}
function elFlameWing(p, glow, cx, cy, sgn, t, big) { // asa de fênix em línguas de fogo
  var rows = big ? 5 : 4;
  for (var row = 0; row < rows; row++) {
    var len = (big?19:15) - row*2;
    for (var i = 0; i < len; i++) {
      var k = i/len;
      var x = cx + sgn*(6+i);
      var y = cy - 6 + row*4 + Math.round(Math.sin(k*Math.PI)*(big?-7:-5)
              + k*row*2.2 + Math.sin(t*9 + i*0.8 + row*1.7)*(k>0.6?1:0));
      var mat = k > 0.78 ? 'Y' : 'E';
      p.set(x, y, mat, k > 0.6 ? 5 : 4);
      p.set(x, y+1, 'E', k > 0.5 ? 4 : 3);
      p.set(x, y+2, 'E', 3);
      if (row < rows-1) { p.set(x, y+3, 'E', 2); p.set(x, y+4, 'E', 1); }
      if (i % 4 === 3 && glow) glow.set(x, y-1, 'Y', 6, 0.5);
    }
  }
  p.ellipse(cx + sgn*7, cy-4, 4, 5, 'E', 3, {seed:431+sgn});
}
function drawElementBack(p, glow, o) {
  var el = o.element, cx = o.cx, t = o.t;
  var headCY = o.headCY, torsoTop = o.torsoTop, feetY = o.feetY;
  if (el === 'classico') {
    if (!o.addon3) return;
    if (o.path === 'paladin') { // Addon 3 paladin: cruz se formando atrás
      elCrossForming(p, glow, cx, headCY-19, feetY-5, torsoTop+4, 26, 1.8, t);
      return; }
    // Addon 3 clássico: manto grande atrás dos ombros (arc estrelas / conj brasas)
    [-1,1].forEach(function (s) {
      p.taper(cx + s*9, torsoTop-4, 4.5, cx + s*14, feetY-4, 6,
              o.path === 'conj' ? 'S' : 'P', 2, {seed:433+s});
      for (var i = 0; i < 5; i++) {
        var x = cx + s*(10 + Math.floor(hash(i, s, 439)*5));
        var y = torsoTop + 2 + i*6;
        if (o.path === 'conj') glow.set(x, y, 'E', 6, 0.7);
        else p.stamp(STAMP_STAR, x-2, y-2, { D:['D',6] });
      }
    });
    return;
  }
  if (el === 'hollow') {
    if (o.addon3) elAccretionRing(p, glow, cx, torsoTop+9, 23, 9, 7, t, false);
    if (o.addon2) { elRibbon(p, glow, cx-11, torsoTop-2, 26, -1, t, 0, 'U');
                    elRibbon(p, glow, cx+11, torsoTop-2, 22, 1, t, 2.2, 'U'); }
  } else if (el === 'mort') {
    if (o.addon2) [-1,1].forEach(function (s) { // tiras rasgadas do manto
      for (var strip = 0; strip < 3; strip++) {
        var x0 = cx + s*(9+strip*3), len = 20 - strip*4 + (strip%2)*3;
        for (var i = 0; i < len; i++)
          p.set(x0 + Math.round(Math.sin(i*0.4+strip)*1.2), torsoTop+i,
                i > len-4 ? 'R' : 'X', i > len-4 ? 2 : 2);
      }
    });
    if (o.addon3) [-1,1].forEach(function (s) { // braços de garra esqueléticos
      var sx = cx + s*10, sy = torsoTop-2;
      p.line(sx, sy, sx + s*9, sy-7, 'O', 3, 3);
      p.line(sx + s*9, sy-7, sx + s*13, sy-1, 'O', 4, 2.4);
      for (var f = 0; f < 3; f++)
        p.line(sx + s*13, sy-1, sx + s*(17+f), sy-6+f*5, 'O', 4-f, 1.9);
      p.set(sx + s*9, sy-7, 'R', 4);
    });
  } else if (el === 'san') {
    if (o.addon2) for (var ri = 0; ri < 7; ri++) { // raios radiantes atrás
      var a = Math.PI*(0.08 + ri/6*0.84);
      var x1 = cx + Math.cos(a)*13, y1 = torsoTop+6 - Math.sin(a)*13;
      var x2 = cx + Math.cos(a)*(19+(ri%2)*4), y2 = torsoTop+6 - Math.sin(a)*(19+(ri%2)*4);
      p.line(x1, y1, x2, y2, 'G', ri%2?4:5, 2.4);
      p.line(x1, y1, x2, y2, 'Y', 5, 1.1);
      glow.set(x2, y2, 'Y', 6, 0.55);
    }
    if (o.addon3) elCrossForming(p, glow, cx, headCY-19, feetY-5,
                                 torsoTop+4, 26, 1.8, t);
  } else if (el === 'flam') {
    if (o.addon3) { elFlameWing(p, glow, cx, torsoTop+2, -1, t, true);
                    elFlameWing(p, glow, cx, torsoTop+2, 1, t, true); }
    if (o.addon2) { // cauda da serpente atrás das pernas
      for (var i2 = 0; i2 < 14; i2++) {
        var x = cx - 12 + i2*1.7, y = feetY-6 + Math.round(Math.sin(i2*0.7+t*4)*2);
        p.set(x, y, 'E', 4); p.set(x, y+1, 'E', 2);
      }
    }
  } else if (el === 'frigo') {
    if (o.addon2) [-1,1].forEach(function (s) {
      elShard(p, glow, cx + s*12, torsoTop+12, 15, s*4, 'I', 'I');
      elShard(p, glow, cx + s*15, torsoTop+16, 10, s*5, 'I', null);
      elShard(p, glow, cx + s*9, torsoTop+8, 9, s*2, 'I', null);
    });
    if (o.addon3) [-1,1].forEach(function (s) {
      elShard(p, glow, cx + s*17, feetY-2, 13, s*3, 'I', 'I');
      elShard(p, glow, cx + s*13, feetY-2, 8, s*2, 'I', null);
    });
  } else if (el === 'tera') {
    if (o.addon3) [-1,1].forEach(function (s) { // galhos da árvore atrás
      var bx = cx + s*8, by = torsoTop+4;
      p.line(bx, by, bx + s*9, by-13, 'W', 2, 2.6);
      p.line(bx + s*5, by-7, bx + s*12, by-16, 'W', 3, 1.8);
      p.line(bx + s*9, by-13, bx + s*15, by-11, 'W', 2, 1.5);
      elLeaf(p, bx + s*12, by-16, s, true);
      elLeaf(p, bx + s*15, by-11, s, false);
      elLeaf(p, bx + s*9, by-14, -s, false);
    });
    if (o.addon2) [-1,1].forEach(function (s) { // raízes descendo pelas laterais
      for (var i3 = 0; i3 < 24; i3++) {
        var x3 = cx + s*(12 - Math.round(i3*0.12)) +
                 Math.round(Math.sin(i3*0.55+s)*1.4);
        p.set(x3, torsoTop+4+i3, 'W', i3%4===3?4:2);
        if (i3 % 7 === 3) elLeaf(p, x3, torsoTop+4+i3, s, false);
      }
    });
  } else if (el === 'vis') {
    if (o.addon3) { // constelação: nós ligados em anel irregular atrás
      var nodes = [];
      for (var ni = 0; ni < 9; ni++) {
        var na = ni/9*Math.PI*2 + 0.35;
        var nr = 19 + (hash(ni, 5, 443)-0.5)*5;
        nodes.push([cx + Math.cos(na)*nr, torsoTop+7 + Math.sin(na)*nr*0.82]);
      }
      for (var nj = 0; nj < nodes.length; nj++) {
        var A = nodes[nj], B = nodes[(nj+1)%nodes.length];
        p.line(A[0], A[1], B[0], B[1], 'U', 3, 1.1);
        if (nj % 3 === 0) p.line(A[0], A[1], cx, torsoTop+7, 'U', 2, 0.9);
      }
      nodes.forEach(function (nd, i) { elNode(p, glow, nd[0], nd[1], i%2?'U':'D'); });
    }
  }
}
function drawElementFront(p, glow, o) {
  var el = o.element, cx = o.cx, t = o.t, back = o.back, side = o.side;
  var headCY = o.headCY, torsoTop = o.torsoTop, feetY = o.feetY, shHalf = o.shHalf;
  var ex = cx + (side ? 3 : 0); // emblema desloca p/ frente no perfil
  var robe = o.path !== 'paladin';
  if (o.sex === 'f' && robe && !back) { // cintura marcada + barra em pontas
    for (var wx = -shHalf+1; wx <= shHalf-1; wx++)
      elPatch(p, cx+wx, torsoTop+12, 'D', Math.abs(wx)%3 ? 3 : 5);
    for (var hx3 = -11; hx3 <= 11; hx3 += 4) {
      p.set(cx+hx3, feetY, 'P', 2); p.set(cx+hx3, feetY+1, 'D', 4);
    }
  }
  // ---- base do elemento (sempre): padrão no manto/túnica + emblema + ombros
  if (el === 'hollow') {
    // manchas de vazio comendo a barra + fitas roxas curtas nos ombros
    for (var hx = -11; hx <= 11; hx += 2) {
      var depth = 2 + Math.floor(hash(hx, 9, 449)*5);
      for (var hy = 0; hy < depth; hy++)
        elPatch(p, cx+hx+(hy%2), feetY-2-hy, hy<2?'X':'U', hy<2?0:1);
    }
    elRibbon(p, glow, cx-shHalf-1, torsoTop+2, 13, -1, t, 1.1, 'U');
    elRibbon(p, glow, cx+shHalf+1, torsoTop+2, 11, 1, t, 3.4, 'U');
    elHollowCore(p, glow, ex, torsoTop+9, o.addon3 ? 6.5 : 5, t);
    if (o.addon3) elAccretionRing(p, glow, cx, torsoTop+9, 23, 9, 7, t, true);
    if (o.addon2) elDebris(p, glow, cx, torsoTop+8, t, 9, 17, 11);
    else elDebris(p, glow, cx, torsoTop+8, t, 4, 15, 9);
    if (o.addon1) { // coroa de acreção: fragmentos inclinados sobre a cabeça
      elAccretionRing(p, glow, cx, headCY-10, 13, 4, 4, t*1.4, false);
      elDebris(p, glow, cx, headCY-10, t*1.3, 6, 14, 5);
    }
  } else if (el === 'mort') {
    // cinza sobre o manto (preto/cinza) + sigilo de sangue no peito/costas
    for (var mx = -11; mx <= 11; mx++) for (var my = 0; my < 24; my++) {
      var h = hash(mx, my, 457);
      if (h > 0.80) elPatch(p, cx+mx, torsoTop+3+my, 'M', h > 0.93 ? 4 : 2);
      else if (h < 0.10) elPatch(p, cx+mx, torsoTop+3+my, 'X', 1);
    }
    elSigil(p, glow, ex, torsoTop+10, back ? 8 : 6, t);
    [-1,1].forEach(function (s) { // ombreira de garra óssea
      for (var ci = 0; ci < 3; ci++)
        p.line(cx + s*(shHalf-2), torsoTop+3+ci*2,
               cx + s*(shHalf+2+ci), torsoTop-1+ci*3, 'O', 3-(ci>1?1:0), 1.6);
      p.set(cx + s*(shHalf-1), torsoTop+1, 'R', 4);
    });
    if (o.addon1) [-1,1].forEach(function (s) { // chifres de cinza curvados
      for (var hi = 0; hi < 9; hi++) {
        var x = cx + s*(5 + Math.round(hi*0.95));
        var y = headCY-7 - Math.round(Math.sin(hi/9*Math.PI)*4) + Math.round(hi*0.35);
        p.set(x, y, 'M', hi > 6 ? 5 : 3); p.set(x, y+1, 'M', 2);
        if (hi < 4) p.set(x, y+2, 'X', 2);
      }
      p.set(cx + s*5, headCY-6, 'R', 4);
    });
    if (o.addon2) { // sangue escorrendo do sigilo até a barra
      [-5,-1,3,6].forEach(function (dx, i) {
        var len = 12 + (i%3)*4;
        for (var j = 0; j < len; j++)
          elPatch(p, cx+dx+Math.round(Math.sin(j*0.5+i)*0.8), torsoTop+15+j,
                  'R', j===len-1?4:2);
      });
      [-1,1].forEach(function (sg) { // tiras rasgadas laterais
        for (var strip = 0; strip < 2; strip++)
          for (var i2 = 0; i2 < 16-strip*4; i2++)
            p.set(cx + sg*(shHalf+2+strip*2) + Math.round(Math.sin(i2*0.45+strip)*1.1),
                  torsoTop+6+i2, i2>11?'R':'X', 2);
      });
    }
    if (o.addon3) { // costelas ósseas sobre o peito + sigilo maior ecoando
      for (var rb = 0; rb < 3; rb++) [-1,1].forEach(function (s) {
        for (var i = 0; i < 7; i++)
          p.set(cx + s*(2+i), torsoTop+16+rb*3+Math.round(Math.sin(i*0.6)*1.2),
                'O', i<2?4:3);
      });
      glow.set(cx, torsoTop+10, 'R', 6, 0.7);
    }
  } else if (el === 'san') {
    // trim branco/dourado + cruz pequena se formando no peito/costas
    for (var sx2 = -shHalf; sx2 <= shHalf; sx2++) {
      elPatch(p, cx+sx2, torsoTop+1, 'A', 5);
      if (robe) elPatch(p, cx+sx2, feetY-3, 'G', Math.abs(sx2)%3?4:5);
    }
    elCrossForming(p, glow, ex, torsoTop+3, torsoTop+17, torsoTop+8,
                   back ? 8 : 6, 0.8, t);
    [-1,1].forEach(function (s) { // ombreira dourada em camadas
      p.ellipse(cx + s*(shHalf), torsoTop+2, 4.6, 3.4, 'G', s<0?5:3, {seed:461+s});
      p.set(cx + s*shHalf, torsoTop, 'Y', 6);
    });
    if (o.addon1) { // diadema: cruz frontal + segmentos de halo
      elCrossForming(p, glow, cx, headCY-13, headCY-4, headCY-10, 4, 0.55, t);
      for (var hai = 0; hai < 20; hai++) {
        if (hai % 5 === 3) continue;
        var ha = hai/20*Math.PI*2;
        glow.set(cx + Math.cos(ha)*9, headCY-11 + Math.sin(ha)*2.6, 'Y', 6, 0.75);
      }
    }
    if (o.addon2 && !back) for (var sri = 0; sri < 8; sri++) {
      var sa = sri*Math.PI/4 + t*0.4;
      glow.set(ex + Math.cos(sa)*10, torsoTop+10 + Math.sin(sa)*10, 'Y', 6, 0.7);
    }
    if (o.addon3) { // ecos da travessa na frente
      [-6, 6].forEach(function (dy) {
        for (var exx = -12; exx <= 12; exx += 3)
          glow.set(cx+exx, torsoTop+4+dy+Math.round(Math.sin(exx*0.4+t)*1),
                   'Y', 6, 0.4);
      });
    }
  } else if (el === 'flam') {
    // barra chamuscada + brasas subindo pelo manto
    for (var fx = -11; fx <= 11; fx++) {
      var fd = 1 + Math.floor(hash(fx, 4, 463)*4);
      for (var fy = 0; fy < fd; fy++)
        elPatch(p, cx+fx, feetY-2-fy, fy===fd-1?'E':'X', fy===fd-1?4:1);
      if (hash(fx, 6, 467) > 0.72)
        glow.set(cx+fx, feetY-6-Math.floor(hash(fx,7,469)*8), 'E', 6, 0.75);
    }
    [-1,1].forEach(function (s) { // ombros de chama
      for (var i = 0; i < 7; i++) {
        var fh = 4 + Math.round(Math.sin(t*11+i*1.4+s)*2) - Math.abs(i-3);
        for (var j = 0; j < fh; j++)
          glow.set(cx + s*(shHalf-1)-3+i, torsoTop+1-j, j>fh-2?'Y':'E', 6, 0.8);
      }
    });
    if (!back) { // língua de chama no peito (base flam)
      for (var fj2 = 0; fj2 < 9; fj2++) {
        var fw = fj2 < 3 ? 2 : (fj2 < 6 ? 1 : 0);
        for (var fd2 = -fw; fd2 <= fw; fd2++)
          p.set(ex+fd2+Math.round(Math.sin(fj2*0.8+t*6)*0.8), torsoTop+13-fj2,
                fj2 > 6 ? 'Y' : 'E', fd2 === 0 ? 5 : 3);
      }
      glow.set(ex, torsoTop+4, 'Y', 6, 0.7);
    }
    if (o.addon2) { // serpente de chama enrolada no torso, cabeça no ombro
      for (var si = 0; si <= 30; si++) {
        var k = si/30, yy = torsoTop+20 - k*19;
        var xx = cx + Math.sin(k*Math.PI*2.6 + t*2.2)*(shHalf+2.5);
        var thick = k > 0.92 ? 1 : 2;
        for (var d = -thick; d <= thick; d++) {
          p.set(xx+d, yy, k>0.85?'Y':'E', d===0?5:3);
          p.set(xx+d, yy+1, 'E', 2);
        }
        if (si % 4 === 0) glow.set(xx, yy-2, 'Y', 6, 0.6);
      }
      var hx2 = cx + shHalf + 2;
      p.line(cx + Math.sin(Math.PI*2.6 + t*2.2)*(shHalf+2.5), torsoTop+1,
             hx2, torsoTop-2, 'E', 4, 3); // pescoço até o ombro
      p.ellipse(hx2+2, torsoTop-3, 3.6, 2.8, 'E', 4, {seed:471}); // cabeça
      p.set(hx2+3, torsoTop-4, 'X', 0);                            // olho
      p.set(hx2+6, torsoTop-2, 'R', 5); p.set(hx2+7, torsoTop-3, 'R', 5); // língua
      p.set(hx2, torsoTop-6, 'Y', 6); p.set(hx2+2, torsoTop-7, 'Y', 5); // crista
      glow.set(hx2+2, torsoTop-5, 'Y', 6, 0.8);
    } else { // brasas orbitando (base)
      for (var bi = 0; bi < 5; bi++) {
        var ba = t*1.8 + bi*1.256;
        glow.set(cx + Math.cos(ba)*15, torsoTop+9 + Math.sin(ba)*9, 'E', 6, 0.7);
      }
    }
    if (o.addon1) { // crista de fênix: penas de fogo p/ trás da cabeça
      for (var pi = -3; pi <= 3; pi++) {
        var plen = 11 - Math.abs(pi)*2;
        for (var pj = 0; pj < plen; pj++) {
          var px = cx + pi*2 + Math.round(pj*0.28*Math.sign(pi||1));
          p.set(px, headCY-7-pj, pj>plen-3?'Y':'E', pj>plen-3?6:4);
          if (pj < plen-3) p.set(px+1, headCY-7-pj, 'E', 2);
        }
      }
    }
    if (o.addon3) glow.set(cx, torsoTop+8, 'Y', 6, 0.85); // coração de brasa
  } else if (el === 'frigo') {
    // geada na barra + cristais nos ombros/mangas
    for (var ix = -11; ix <= 11; ix++) {
      var id2 = 1 + Math.floor(hash(ix, 8, 479)*4);
      for (var iy = 0; iy < id2; iy++)
        elPatch(p, cx+ix, feetY-2-iy, 'I', iy===id2-1?6:4);
    }
    [-1,1].forEach(function (s) {
      elShard(p, glow, cx + s*(shHalf+1), torsoTop+3, 9, s*3, 'I', 'I');
      elShard(p, glow, cx + s*(shHalf-2), torsoTop+2, 6, s*1, 'I', null);
      elShard(p, glow, cx + s*(shHalf+3), torsoTop+14, 5, s*2, 'I', null);
    });
    elShard(p, glow, ex, torsoTop+13, 7, 0, 'I', 'I'); // cristal no peito
    if (o.addon1) { // coroa de cristais facetados
      [[-6,7,-3],[-3,11,-1],[0,13,0],[3,10,2],[6,7,3]].forEach(function (c) {
        elShard(p, glow, cx+c[0], headCY-6, c[1], c[2], 'I', 'I');
      });
    }
    if (o.addon3) { // placas de gelo sobre o torso
      for (var py = 0; py < 4; py++) for (var px2 = -1; px2 <= 1; px2++) {
        var pcx = cx + px2*7, pcy = torsoTop+5+py*5;
        p.poly([[pcx-3,pcy],[pcx,pcy-2],[pcx+3,pcy],[pcx+1,pcy+2],[pcx-2,pcy+2]],
               'I', function (x, y) { return x < pcx ? 4 : 2; });
        p.set(pcx-1, pcy-1, 'A', 6);
      }
    }
  } else if (el === 'tera') {
    // cipó cruzando o torso com folhas + raízes na barra + placa de pedra
    for (var vi = 0; vi <= 22; vi++) {
      var vk = vi/22;
      var vx = cx - shHalf + vk*shHalf*2;
      var vy = torsoTop+3 + vk*15 + Math.sin(vk*Math.PI*2.2)*2;
      p.set(vx, vy, 'N', 4); p.set(vx, vy+1, 'N', 2); p.set(vx, vy+2, 'W', 2);
      if (vi % 4 === 2) elLeaf(p, vx, vy-1, vi%8<4?1:-1, true);
    }
    for (var rx2 = -11; rx2 <= 11; rx2 += 3) { // raízes agarrando a barra
      var rlen = 3 + Math.floor(hash(rx2, 3, 487)*4);
      for (var rj = 0; rj < rlen; rj++)
        p.set(cx+rx2+Math.round(Math.sin(rj*0.9+rx2)*1.2), feetY-1-rj, 'W', 2);
      if (hash(rx2, 5, 491) > 0.5) elLeaf(p, cx+rx2, feetY-3-rlen, rx2<0?-1:1, false);
    }
    [-1,1].forEach(function (s) { // ombreira de pedra com veio verde
      p.poly([[cx+s*(shHalf-3),torsoTop],[cx+s*(shHalf+3),torsoTop-2],
              [cx+s*(shHalf+4),torsoTop+4],[cx+s*(shHalf-1),torsoTop+6]],
             'M', function (x) { return (x-cx)*s < 0 ? 4 : 2; });
      p.line(cx+s*(shHalf-1), torsoTop+1, cx+s*(shHalf+3), torsoTop+4, 'N', 4, 1.1);
      elLeaf(p, cx+s*(shHalf+2), torsoTop-2, s, false);
    });
    if (o.addon1) [-1,1].forEach(function (s) { // galhos com folhas (chifres vivos)
      p.line(cx+s*4, headCY-6, cx+s*10, headCY-13, 'W', 2, 2.2);
      p.line(cx+s*7, headCY-10, cx+s*13, headCY-12, 'W', 3, 1.5);
      p.line(cx+s*10, headCY-13, cx+s*12, headCY-17, 'W', 2, 1.4);
      elLeaf(p, cx+s*13, headCY-12, s, true);
      elLeaf(p, cx+s*12, headCY-17, s, false);
      elLeaf(p, cx+s*7, headCY-11, -s, false);
    });
    if (o.addon2) [-1,1].forEach(function (sg) { // raízes subindo o manto
      for (var i3 = 0; i3 < 26; i3++) {
        var x3 = cx + sg*(11 - Math.round(i3*0.16)) +
                 Math.round(Math.sin(i3*0.6+sg)*1.3);
        p.set(x3, feetY-2-i3, 'W', i3%4===3?4:2);
        p.set(x3+sg, feetY-2-i3, 'N', 2);
        if (i3 % 8 === 4) elLeaf(p, x3, feetY-2-i3, sg, false);
      }
    });
    if (o.addon3) { // placas de pedra no peito + flores
      [[-6,6],[5,9],[-3,14],[6,17]].forEach(function (pl) {
        p.poly([[cx+pl[0]-3,torsoTop+pl[1]],[cx+pl[0],torsoTop+pl[1]-3],
                [cx+pl[0]+4,torsoTop+pl[1]],[cx+pl[0]+1,torsoTop+pl[1]+3],
                [cx+pl[0]-2,torsoTop+pl[1]+3]], 'M',
               function (x) { return x < cx+pl[0] ? 4 : 2; });
        p.set(cx+pl[0], torsoTop+pl[1], 'N', 5);
      });
      [[-9,4],[9,6],[0,20]].forEach(function (fl) { // florzinha
        p.set(cx+fl[0], torsoTop+fl[1], 'Y', 6);
        p.set(cx+fl[0]-1, torsoTop+fl[1], 'A', 5); p.set(cx+fl[0]+1, torsoTop+fl[1], 'A', 5);
        p.set(cx+fl[0], torsoTop+fl[1]-1, 'A', 5); p.set(cx+fl[0], torsoTop+fl[1]+1, 'A', 4);
      });
    }
  } else if (el === 'vis') {
    // circuito no peito ramificando p/ ombros e mangas (p/ FORA)
    elNode(p, glow, ex, torsoTop+9, 'D');
    elCircuit(p, glow, ex, torsoTop+9, -1, o.addon2 ? 26 : 13, t, 1);
    elCircuit(p, glow, ex, torsoTop+9, 1, o.addon2 ? 26 : 13, t, 4);
    elCircuit(p, glow, ex, torsoTop+14, -1, 13, t, 7);
    elCircuit(p, glow, ex, torsoTop+14, 1, 13, t, 9);
    for (var vy2 = torsoTop+3; vy2 < torsoTop+20; vy2 += 2) // linha central
      elPatch(p, cx, vy2, 'U', 4);
    if (o.addon1) { // coroa de nós ligados
      var crown = [[-9,-8],[-5,-12],[0,-14],[5,-12],[9,-8]];
      for (var ci2 = 0; ci2 < crown.length-1; ci2++)
        p.line(cx+crown[ci2][0], headCY+crown[ci2][1],
               cx+crown[ci2+1][0], headCY+crown[ci2+1][1], 'U', 3, 1.2);
      crown.forEach(function (nd, i) {
        elNode(p, glow, cx+nd[0], headCY+nd[1], i===2?'D':'U'); });
    }
    if (o.addon3) { // nós frontais da constelação ligados ao peito
      [[-16,-4],[16,-4],[-18,12],[18,12]].forEach(function (nd) {
        p.line(ex, torsoTop+9, cx+nd[0], torsoTop+nd[1], 'U', 2, 1);
        elNode(p, glow, cx+nd[0], torsoTop+nd[1], 'U');
      });
    }
  } else if (el === 'classico' && o.addon3) {
    // Addon 3 clássico frontal: ombreiras grandes + emblema ampliado
    [-1,1].forEach(function (s) {
      p.ellipse(cx + s*shHalf, torsoTop+2, 5.4, 4, 'P', s<0?5:3, {seed:499+s});
      p.set(cx + s*shHalf, torsoTop, 'D', 6);
      p.set(cx + s*(shHalf+3), torsoTop+3, 'D', 5);
    });
    if (o.path === 'paladin') { glow.set(cx, torsoTop+9, 'Y', 6, 0.8); }
    else if (o.path === 'conj') {
      elSigil(p, glow, ex, torsoTop+10, 5, t); // selo de ignição no peito
    } else {
      p.stamp(STAMP_RUNE, ex-2, torsoTop+6, { D:['D',6] });
      glow.set(ex, torsoTop+8, 'D', 6, 0.7);
    }
  }
}

// ---------------------------------------------------------------- personagem
function robeLike0(pth) { return pth === 'arc' || pth === 'conj'; }
function rasterize(o) {
  o = o || {};
  var path = DEFAULTS[o.path] ? o.path : 'arc';
  var colors = Object.assign({}, DEFAULTS[path], o.colors || {});
  var dir = (o.dir == null ? 2 : o.dir) & 3;
  var t = o.t || 0, castK = clamp(o.castK || 0, 0, 1);
  var swing = clamp(o.swing || 0, 0, 1);
  var moving = !!o.moving, walk = o.walkPhase || 0;
  var extras = o.extras || [];
  var has = function (e) { return extras.indexOf(e) >= 0; };
  var mastery = o.mastery || 'shield';
  var element = ELEMENT_SKINS[o.element] ? o.element
    : (ELEMENT_SKINS[o.outfit] ? o.outfit : 'classico');
  if (path === 'knight') element = 'classico'; // board do Knight intacta
  var sex = o.sex === 'f' ? 'f' : 'm';
  var weapon = o.weapon || (path === 'paladin' ? 'bow' : 'sword');

  var buf = makeBuf(), glowBuf = makeBuf();
  var p = new Painter(buf), glow = new Painter(glowBuf);

  var back = dir === 0, side = (dir === 1 || dir === 3) ? 1 : 0;
  var hw = side ? 0.74 : 1;                    // fator de largura de perfil
  var bob = moving ? Math.round(Math.abs(Math.sin(walk*Math.PI*2)) * 2)
                   : Math.round(Math.sin(t*2.1) * 0.7);
  var breathe = Math.round(Math.sin(t*2.1) * 0.6);
  var step = moving ? Math.sin(walk*Math.PI*2) : 0;
  var sway = Math.round(Math.sin(t*2.6)*1.4 + (moving ? step*2.2 : 0));
  var cx = AX, feetY = AY - bob;
  var headCY = 23 - bob + breathe, torsoTop = 30 - bob + breathe;
  var castLift = Math.round(castK * 7);

  // ---- sombra pixelada (opcional)
  if (o.shadow) {
    for (var sy = AY+1; sy <= AY+2; sy++)
      for (var sx = AX-11; sx <= AX+11; sx++) {
        var d = Math.abs(sx-AX)/11 + Math.abs(sy-AY-1)*0.5;
        if (d < 1 && ((sx+sy) & 1) === 0) glow.set(sx, sy, 'X', 0, 0.34);
      }
  }

  if (path === 'knight') {
    drawKnight(p, glow, {
      dir: dir, sex: o.sex === 'f' ? 'f' : 'm',
      outfit: o.outfit === 'veterano' ? 'veterano' : 'recruta',
      addon1: !!o.addon1, addon2: !!o.addon2, addon3: !!o.addon3,
      weapon: weapon, mastery: mastery, iceOn: !!o.iceOn,
      moving: moving, walkPhase: walk, castK: castK, swing: swing,
      emote: o.emote, t: t
    });
  } else {
  // ================================================================ costas
  // asas do paladin (atrás de tudo)
  if (path === 'paladin' && has('wings')) {
    [-1, 1].forEach(function (s) {
      for (var row = 0; row < 4; row++) {
        var len = 17 - row*2, y0 = torsoTop - 8 + row*4;
        for (var i = 0; i < len; i++) {
          var x = cx + s*(6+i), y = y0 + Math.round(i*0.55) +
                  Math.round(Math.sin(t*2.4 + row)* (row === 3 ? 1 : 0));
          p.set(x, y, 'A', i < 3 ? 5 : (row % 2 ? 4 : 5));
          p.set(x, y+1, 'A', row % 2 ? 3 : 4);
          p.set(x, y+2, 'A', row % 2 ? 2 : 3);
          if (i % 4 === 3) p.set(x, y+3, 'A', 2); // ponta de pena
        }
      }
      p.ellipse(cx + s*7, torsoTop-6, 4, 5, 'A', 4, {seed:61});
    });
  }
  // espada nas costas / aljava (atrás do torso)
  if (has('backsword') || (path === 'paladin' && has('quiver')) || back) {
    if (path === 'knight' && (has('backsword') || back)) {
      drawWeapon(p, glow, cx-7, torsoTop+13, -2.25, 'sword', !!o.iceOn, 'D');
    }
    if (path === 'paladin' && (has('quiver') || back)) {
      p.poly([[cx+4,torsoTop-2],[cx+9,torsoTop],[cx+6,torsoTop+13],[cx+1,torsoTop+11]],
             'L', function (x, y) { return x < cx+5 ? 3 : 2; });
      p.rect(cx+3, torsoTop+2, cx+8, torsoTop+3, 'G', 3);
      for (var qi = 0; qi < 3; qi++) { // flechas saindo da aljava
        var qx = cx+5+qi*2;
        p.line(qx, torsoTop-2, qx+1, torsoTop-9-qi, 'W', 4, 1.4);
        p.set(qx+1, torsoTop-9-qi, 'A', 6); p.set(qx+2, torsoTop-8-qi, 'A', 5);
      }
    }
  }

  // forma grande do elemento/Addon 3 atrás do corpo (asas, cruz, anel...)
  drawElementBack(p, glow, { path:path, element:element, cx:cx, t:t,
    headCY:headCY, torsoTop:torsoTop, feetY:feetY,
    addon1:!!o.addon1, addon2:!!o.addon2, addon3:!!o.addon3 });
  // capa (atrás; de costas cobre o torso inteiro)
  var capeMat = has('torncape') ? 'S'
    : (path === 'knight' || path === 'paladin') ? 'P' : 'S';
  var capeHalfTop = (back ? 11 : 10) * hw,
      capeHalfBot = (back ? 12 : (robeLike0(path) ? 12 : 10)) * hw;
  var capeCX = cx - (side ? 4 : 0);
  var torn = has('torncape');
  p.taper(capeCX, torsoTop-1, capeHalfTop, capeCX+sway, feetY-1, capeHalfBot,
          capeMat, 2, {belly:1.6, seed:67});
  if (torn) { // barra rasgada: recorta triângulos da base
    for (var tx = -12; tx <= 12; tx += 4) {
      var depth = 2 + Math.floor(hash(tx, 3, 71)*5);
      for (var ty = 0; ty < depth; ty++)
        for (var tw = 0; tw <= ty; tw++) {
          var bx = capeCX+sway+tx+tw-((ty/2)|0), by = feetY-1-ty;
          if (bx >= 0 && bx < W && by >= 0 && by < H) buf[by*W+bx] = null;
        }
    }
  }
  p.folds(capeCX, torsoTop+2, feetY-3,
          [-8,-4,0,4,8].map(function (v) { return Math.round(v*hw); }),
          capeMat, sway*0.3, 73);
  if (has('starcloak')) {
    for (var si = 0; si < 9; si++) {
      var stx = capeCX - 9 + Math.floor(hash(si, 1, 79)*19);
      var sty = torsoTop + 3 + Math.floor(hash(si, 2, 83)*26);
      if (p.get(stx, sty)) p.stamp(STAMP_STAR, stx-2, sty-2, { D:['D',6] });
    }
  }
  if (path === 'paladin' && o.addon2) { // orla radiante
    for (var ry = torsoTop+2; ry < feetY-2; ry += 3) {
      p.set(capeCX - capeHalfBot + 1, ry, 'Y', 5);
      p.set(capeCX + capeHalfBot - 1, ry, 'Y', 4);
    }
  }
  if (path === 'conj' && o.addon2) { // orla de brasas
    for (var ey = feetY-8; ey < feetY-1; ey++)
      for (var ex2 = -11; ex2 <= 11; ex2++)
        if (p.get(capeCX+sway+ex2, ey) && hash(ex2, ey, 89) > 0.72)
          glow.set(capeCX+sway+ex2, ey, 'E', 5, 0.8);
  }

  // ================================================================ pernas
  var legTop = feetY - 15;
  function leg(lx, lift, mat, bootMat) {
    p.taper(lx, legTop, 3.4, lx, feetY-3-lift, 2.8, mat, 3, {seed:97});
    p.rect(lx-3, feetY-3-lift, lx+3, feetY-1-lift, bootMat,
           function (x, y) { return y === feetY-1-lift ? 1 : 3; }, {jag:0.3, seed:101});
    p.set(lx-3, feetY-2-lift, bootMat, 5);
  }
  var robeLike = (path === 'arc' || path === 'conj');
  if (!robeLike) {
    var liftL = moving ? Math.max(0, Math.round(step*2.4)) : 0;
    var liftR = moving ? Math.max(0, Math.round(-step*2.4)) : 0;
    var stride = side && moving ? Math.round(step*4) : 0;
    leg(cx - Math.round(5*hw) - stride, liftL, path === 'knight' ? 'P' : 'S', 'L');
    leg(cx + Math.round(5*hw) + stride, liftR, path === 'knight' ? 'P' : 'S', 'L');
    if (path === 'knight') { // joelheiras + grevas
      [-1,1].forEach(function (s) {
        var kx = cx + s*Math.round(5*hw) + (s < 0 ? -stride : stride);
        var ky = legTop + 6 - (s < 0 ? liftL : liftR);
        p.ellipse(kx, ky, 2.6, 2.6, 'G', 4, {seed:103});
        p.set(kx-1, ky-1, 'G', 6);
        p.rect(kx-3, ky+3, kx+3, ky+3, 'D', 3);
      });
    }
  }

  // ================================================================ torso
  var shHalf = Math.round((path === 'knight' ? 11 : 10) * hw);
  if (robeLike) {
    // manto longo até os pés, barra ondulada, abertura central
    var hemY = feetY - 1;
    p.taper(cx, torsoTop, shHalf-1, cx+sway*0.5, hemY, Math.round(12*hw),
            'P', 3, {belly:1.8, seed:107});
    for (var hx2 = -12; hx2 <= 12; hx2++) { // barra irregular
      var drop = Math.floor(hash(hx2, 5, 109)*2);
      if (p.get(cx+hx2, hemY) && drop) p.set(cx+hx2, hemY+1, 'P', 1);
    }
    p.folds(cx, torsoTop+8, hemY-2,
            [-7,-3,3,7].map(function (v) { return Math.round(v*hw); }), 'P', sway*0.4, 113);
    // botas aparecendo sob a barra ao andar
    if (moving) {
      var bx2 = cx + (step > 0 ? -5 : 5);
      p.rect(bx2-3, feetY-2, bx2+3, feetY, 'L', 2, {jag:0.3, seed:127});
    }
    if (!back) {
      // faixa central (Detail) + cinto + fivela
      for (var fy = torsoTop+1; fy < torsoTop+15; fy++) {
        p.set(cx, fy, 'D', 4); p.set(cx-1, fy, 'D', 3);
      }
      p.rect(cx-shHalf+1, torsoTop+13, cx+shHalf-1, torsoTop+15, 'L',
             function (x, y) { return y === torsoTop+13 ? 4 : 2; });
      p.rect(cx-2, torsoTop+13, cx+1, torsoTop+15, 'G', 4);
      p.set(cx-1, torsoTop+14, 'D', 6);
      // faixa diagonal (Secondary)
      for (var di = 0; di < 12; di++)
        p.set(cx-shHalf+2+di, torsoTop+2+Math.round(di*0.8), 'S', 4);
      if (path === 'arc') { // runas bordadas na barra
        for (var ri = -1; ri <= 1; ri++)
          p.stamp(STAMP_RUNE, cx+ri*7-2, hemY-7, { D:['D', 4] });
      }
    } else {
      // costas: emblema grande na capa/manto
      p.stamp(path === 'arc' ? STAMP_RUNE : STAMP_STAR, cx-2, torsoTop+8,
              { D:['D', 5] });
      p.ellipse(cx, torsoTop+10, 6, 7, 'S', 1, {seed:131});
      p.stamp(path === 'arc' ? STAMP_RUNE : STAMP_STAR, cx-2, torsoTop+8,
              { D:['D', 6] });
    }
  } else if (path === 'knight') {
    // armadura: peitoral facetado, placa abdominal, tassets
    p.taper(cx, torsoTop, shHalf, cx, torsoTop+16, shHalf-2, 'P', 3,
            {belly:1.2, seed:137});
    [-1,1].forEach(function (s) { // peitorais com faceta diagonal
      var px0 = cx + (s < 0 ? -shHalf+1 : 1), px1 = cx + (s < 0 ? -1 : shHalf-1);
      for (var y = torsoTop+1; y <= torsoTop+9; y++)
        for (var x = px0; x <= px1; x++) {
          var facet = (x-cx)*s + (y-torsoTop)*0.7;
          p.set(x, y, 'P', facet < 3 ? 5 : (facet < 7 ? 4 : 2));
        }
      p.set(cx + s*(shHalf-2), torsoTop+2, 'G', 6); // rebite
      p.set(cx + s*2, torsoTop+8, 'G', 5);
    });
    p.rect(cx, torsoTop+1, cx, torsoTop+15, 'P', 1);        // veio central
    p.rect(cx-shHalf+1, torsoTop+10, cx+shHalf-1, torsoTop+10, 'P', 1);
    p.rect(cx-shHalf+2, torsoTop+12, cx+shHalf-2, torsoTop+12, 'P', 5);
    // cristal no peito
    var crY = torsoTop + 5;
    [[0,-3],[1,-2],[-1,-2],[0,-1],[2,-1],[-2,-1],[0,0],[1,0],[-1,0],[0,1],[0,2]]
      .forEach(function (d) {
        p.set(cx+d[0], crY+d[1], o.iceOn ? 'I' : 'D',
              d[0] < 0 ? 6 : (d[1] > 0 ? 3 : 5));
      });
    if (o.iceOn) glow.set(cx, crY-1, 'I', 6, 0.65);
    // cinto + tassets (saiote de placas)
    p.rect(cx-shHalf+1, torsoTop+16, cx+shHalf-1, torsoTop+18, 'L',
           function (x, y) { return y === torsoTop+16 ? 4 : 2; });
    p.rect(cx-2, torsoTop+16, cx+1, torsoTop+18, 'G', 5);
    for (var ti = -2; ti <= 2; ti++) {
      var txp = cx + ti*4;
      p.taper(txp, torsoTop+19, 2.4, txp, torsoTop+24, 1.2, 'P',
              ti < 0 ? 4 : 3, {seed:139});
      p.set(txp, torsoTop+23, 'G', 4);
    }
    if (o.addon1 && !back) { // correias cruzadas + troféus + medalhas
      p.line(cx-shHalf+1, torsoTop+1, cx+shHalf-1, torsoTop+15, 'L', 3, 2.6);
      p.line(cx+shHalf-1, torsoTop+1, cx-shHalf+1, torsoTop+15, 'L', 2, 2.6);
      p.ellipse(cx, torsoTop+8, 2.6, 2.6, 'G', 4, {seed:149});
      p.set(cx-1, torsoTop+7, 'G', 6);
      for (var mi = 0; mi < 3; mi++) {
        p.set(cx-shHalf+2+mi*3, torsoTop+2, 'R', 3);
        p.set(cx-shHalf+2+mi*3, torsoTop+3, mi === 1 ? 'M' : 'G', 5);
      }
      for (var fi = 0; fi < 4; fi++) { // dentes no cinto
        var fx = cx-6+fi*4;
        p.set(fx, torsoTop+19, 'O', 5); p.set(fx, torsoTop+20, 'O', 4);
        p.set(fx, torsoTop+21 - (fi % 2), 'O', 3);
      }
    }
    if (back) { // escudo nas costas (guardian) por cima da capa
      if (mastery === 'shield' || o.addon2)
        drawShield(p, cx, torsoTop+8, o.addon2 ? 1.15 : 1, 'P', 'A');
    }
  } else { // paladin: túnica branca, trim dourado, cruz sagrada
    p.taper(cx, torsoTop, shHalf-1, cx, torsoTop+17, shHalf-2, 'P', 3,
            {belly:1.4, seed:151});
    p.folds(cx, torsoTop+6, torsoTop+16, [-6,6].map(function (v) {
      return Math.round(v*hw); }), 'P', 0, 157);
    if (!back) {
      // gola em V dourada
      for (var vi = 0; vi < 6; vi++) {
        p.set(cx-vi, torsoTop+vi, 'G', 5); p.set(cx+vi, torsoTop+vi, 'G', 4);
        p.set(cx-vi, torsoTop+vi+1, 'D', 4); p.set(cx+vi, torsoTop+vi+1, 'D', 3);
      }
      p.stamp(STAMP_CROSS, cx-3, torsoTop+7, { G:['G',4], Y:['Y',6], g:['G',3] });
      if (castK > 0.05) glow.set(cx, torsoTop+9, 'Y', 6, 0.4+castK*0.5);
      if (o.addon2) { // emblema solar
        for (var sri = 0; sri < 8; sri++) {
          var sa = sri*Math.PI/4;
          glow.set(cx+Math.cos(sa)*7, torsoTop+10+Math.sin(sa)*7, 'Y', 6, 0.8);
        }
      }
    }
    p.rect(cx-shHalf+1, torsoTop+15, cx+shHalf-1, torsoTop+17, 'L',
           function (x, y) { return y === torsoTop+15 ? 4 : 2; });
    p.rect(cx-2, torsoTop+15, cx+1, torsoTop+17, 'G', 5);
    for (var ti2 = -2; ti2 <= 2; ti2++) { // saiote de tecido c/ orla dourada
      var txp2 = cx + ti2*4;
      p.taper(txp2, torsoTop+18, 2.4, txp2, torsoTop+23, 1.4, 'P',
              ti2 < 0 ? 4 : 3, {seed:163});
      p.set(txp2, torsoTop+22, 'G', 5);
    }
  }

  // ================================================================ braços
  var armSwing = moving ? Math.round(step*3) : 0;
  var handL = { x: cx - shHalf - 3, y: torsoTop + 13 - castLift + armSwing };
  var handR = { x: cx + shHalf + 3, y: torsoTop + 13 - castLift - armSwing };
  if (side) { handL.x = cx - 4; handR.x = cx + shHalf + 4; }
  if (swing > 0) { // mão da arma varre o arco do golpe
    var swA = -2.4 + swing*3.4;
    handR.x = cx + Math.round(Math.cos(swA)*13);
    handR.y = torsoTop + 6 + Math.round(Math.sin(swA)*10);
  }
  function arm(hand, sgn) {
    var shX = cx + sgn*(shHalf-1), shY = torsoTop + 3;
    var elbowX = (shX+hand.x)/2 + sgn*2, elbowY = (shY+hand.y)/2 + 3;
    var sleeveMat = path === 'knight' ? 'P' : 'P';
    p.line(shX, shY, elbowX, elbowY, sleeveMat,
           function (x, y, k) { return sgn < 0 ? 4 : 3; }, 5.2);
    p.line(elbowX, elbowY, hand.x, hand.y, sleeveMat,
           function (x, y, k) { return k > 0.75 ? 2 : 3; }, 4.2);
    if (path === 'knight') { // bracelete de aço + rebite
      p.line(elbowX, elbowY, hand.x, hand.y, 'M',
             function (x, y, k) { return k > 0.55 ? 4 : 3; }, 3.4);
      p.set(Math.round((elbowX+hand.x)/2), Math.round((elbowY+hand.y)/2)-1, 'G', 6);
    }
    if (robeLike) { // manga larga com orla Detail
      p.ellipse(hand.x - sgn*1, hand.y-2, 3.6, 4.2, 'P', sgn < 0 ? 4 : 2, {seed:167});
      p.rect(hand.x-3, hand.y+1, hand.x+3, hand.y+1, 'D', 4);
    }
    // mão (pele, dedos sugeridos)
    p.ellipse(hand.x, hand.y, 2.2, 2.4, 'K', 3, {seed:173});
    p.set(hand.x-1, hand.y+2, 'K', 2); p.set(hand.x+1, hand.y+2, 'K', 2);
    if (castK > 0.05) {
      for (var gi = 0; gi < 5; gi++) {
        var ga = t*6 + gi*1.26;
        glow.set(hand.x + Math.cos(ga)*4, hand.y - 2 + Math.sin(ga)*3,
                 path === 'conj' ? 'E' : (path === 'paladin' ? 'Y' : 'D'),
                 6, 0.35 + castK*0.55);
      }
    }
  }
  // braço de trás primeiro (perfil: esquerdo atrás do torso já desenhado é ok)
  arm(handL, -1); arm(handR, 1);

  // ombreiras
  if (path === 'knight' || (path === 'paladin' && o.addon1)) {
    [-1,1].forEach(function (s) {
      var px = cx + s*(shHalf+1), py = torsoTop + 2;
      var big = o.addon2 && path === 'knight';
      for (var layer = 0; layer < 3; layer++) {
        p.ellipse(px + s*layer, py + layer*3, (big?6:5)-layer, 3.2,
                  path === 'knight' ? 'P' : 'G', 5-layer, {seed:179+layer});
        p.rect(px + s*layer - (big?5:4) + layer, py + layer*3 + 2,
               px + s*layer + (big?5:4) - layer, py + layer*3 + 2, 'G', 4);
      }
      p.set(px-2, py-2, path === 'knight' ? 'P' : 'G', 6);
      if (path === 'knight') {
        p.fur(px, py-4, big ? 5 : 4, 1, 181+s); // pele branca sobre a ombreira
        if (big || o.iceOn) { // cristais de gelo
          var ch = big ? 7 : 5;
          for (var ci = 0; ci < ch; ci++) {
            var cw = ci < 2 ? 1 : 0;
            for (var cd = -cw; cd <= cw; cd++)
              p.set(px + s*3 + cd + Math.round(s*ci*0.35), py-3-ci,
                    o.iceOn ? 'I' : 'M', cd < 0 ? 6 : 4);
          }
          if (o.iceOn) glow.set(px + s*6, py-3-ch, 'I', 6, 0.7);
        }
      }
    });
  } else if (robeLike) { // ombros de tecido com broche
    [-1,1].forEach(function (s) {
      p.ellipse(cx + s*(shHalf-1), torsoTop+2, 4.4, 3.6, 'P', s < 0 ? 5 : 3, {seed:191});
      p.set(cx + s*(shHalf-1), torsoTop+1, 'D', 6);
    });
  }
  if (path === 'knight' && !back) p.fur(cx, torsoTop-2, Math.round(7*hw), 1, 193); // gola de pele

  // chamas nos ombros (conj extra)
  if (path === 'conj' && has('shoulderflames')) {
    [-1,1].forEach(function (s) {
      var fx = cx + s*(shHalf+1), fy = torsoTop + 1;
      for (var i = 0; i < 9; i++) {
        var fl = 5 + Math.round(Math.sin(t*11 + i*1.3 + s)*2.4) - Math.abs(i-4);
        for (var j = 0; j < fl; j++)
          glow.set(fx-4+i, fy-j, j > fl-3 ? 'Y' : 'E', j > fl-2 ? 6 : 5,
                   0.55 + j/fl*0.4);
      }
    });
  }

  // ================================================================ cabeça
  var headRX = side ? 5.4 : 6.4;
  p.ellipse(cx, headCY, headRX, 6.6, 'K', 3, {seed:197});
  p.taper(cx, headCY+3, headRX-1.4, cx, headCY+7.4, 2.6, 'K', 3, {seed:199}); // queixo
  if (!side && !back) { p.set(cx-headRX-0.4, headCY+1, 'K', 2);
                        p.set(cx+headRX+0.4, headCY+1, 'K', 2); } // orelhas
  p.rect(cx-2, headCY+7, cx+2, headCY+8, 'K', 2); // pescoço sombreado

  var hood = path === 'arc' && !has('pointyhat') && (o.addon1 || true);
  if (path === 'arc' && has('pointyhat')) {
    if (!back) drawFace(p, cx, headCY, side, o.emote);
    // chapéu pontudo torto com estrelas
    p.ellipse(cx, headCY-5, 11*hw+2, 2.8, 'P', 2, {seed:211});
    for (var hy = 0; hy < 15; hy++) {
      var hHalf = Math.max(0.6, 6.4 - hy*0.42);
      var hCx = cx + Math.round(Math.sin(hy*0.32)*2.2) + Math.round(hy*0.34);
      for (var hxx = Math.round(hCx-hHalf); hxx <= Math.round(hCx+hHalf); hxx++)
        p.set(hxx, headCY-6-hy, 'P', hxx < hCx ? 4 : 2);
    }
    p.rect(cx-6, headCY-8, cx+6, headCY-7, 'D', 4);
    p.stamp(STAMP_STAR, cx-4, headCY-15, { D:['D',6] });
    p.stamp(STAMP_STAR, cx+2, headCY-11, { D:['D',5] });
    drawHair(p, cx, headCY+1, headRX, sex === 'f', back);
    if (!back) drawFace(p, cx, headCY, side, o.emote);
  } else if (hood) {
    // capuz rúnico: massa externa, abertura do rosto, orla com runas, ponta atrás
    p.ellipse(cx, headCY-1, headRX+2.6, 8.6, 'P', 3, {seed:223});
    p.poly([[cx-4,headCY-8],[cx+3,headCY-9],[cx+9,headCY+2],[cx+5,headCY+3],
            [cx+2,headCY-3]], 'P', 2); // ponta caída
    if (back) {
      p.folds(cx, headCY-6, headCY+6, [-4,0,4], 'P', 0, 227);
      p.stamp(STAMP_RUNE, cx-2, headCY-3, { D:['D',6] });
    } else {
      p.ellipse(cx, headCY+0.6, headRX-0.6, 6.2, 'K', 3, {seed:229});
      p.taper(cx, headCY+3, headRX-2, cx, headCY+7.2, 2.4, 'K', 3, {seed:233});
      drawHair(p, cx, headCY-1, headRX-1, false, false);
      drawFace(p, cx, headCY, side, o.emote);
      if (sex === 'f') [-1,1].forEach(function (sg) { // mechas longas do capuz
        for (var hi = 0; hi < 13; hi++) {
          var hx = cx + sg*(headRX+1) + Math.round(Math.sin(hi*0.65+sg)*0.9);
          p.set(hx, headCY+2+hi, 'H', sg<0?4:2);
          p.set(hx-sg, headCY+2+hi, 'H', sg<0?3:1);
          if (hi % 4 === 3) p.set(hx, headCY+2+hi, 'D', 5); // conta na mecha
        }
      });
      // orla do capuz (Detail) + runinhas
      for (var ai = 0; ai <= 14; ai++) {
        var ang = Math.PI*(0.95 + ai/14*1.1);
        var ox2 = cx + Math.cos(ang)*(headRX+1.2);
        var oy2 = headCY-1 + Math.sin(ang)*7.6;
        p.set(ox2, oy2, 'D', ai % 3 === 0 ? 6 : 4);
      }
      if (o.addon1) { // gemas do addon 1
        p.set(cx, headCY-8, 'D', 6); p.set(cx-5, headCY-6, 'D', 5);
        p.set(cx+5, headCY-6, 'D', 5);
        glow.set(cx, headCY-8, 'D', 6, 0.6);
      }
    }
    // caimento do capuz sobre os ombros
    p.taper(cx, headCY+6, headRX+2.4, cx, torsoTop+4, shHalf-1, 'P', 2,
            {seed:239});
    if (!back) { // reabre o peito por cima do caimento
      p.taper(cx, torsoTop+1, shHalf-3, cx, torsoTop+12, shHalf-4, 'P', 3,
              {seed:241});
      for (var fy2 = torsoTop+1; fy2 < torsoTop+13; fy2++) {
        p.set(cx, fy2, 'D', 4); p.set(cx-1, fy2, 'D', 3);
      }
    }
  } else if (path === 'conj') {
    // chapéu largo + barba longa
    if (!back && sex === 'f') {
      // conjuradora: sem barba, cabelo longo sob o chapéu sobre o peito
      [-1,1].forEach(function (sg) {
        for (var hi2 = 0; hi2 < 17; hi2++) {
          var hx2 = cx + sg*(headRX) + Math.round(Math.sin(hi2*0.6+sg*2)*1.1);
          p.set(hx2, headCY+1+hi2, 'H', sg<0?4:2);
          p.set(hx2-sg, headCY+1+hi2, 'H', sg<0?3:1);
          if (hi2 % 5 === 4) p.set(hx2, headCY+1+hi2, 'D', 5);
        }
      });
      p.ellipse(cx, headCY, headRX-0.6, 5.6, 'K', 3, {seed:257});
      if (has('mask')) {
        p.ellipse(cx, headCY, headRX-0.4, 6.2, 'O', 4, {seed:263});
        p.rect(cx-4, headCY-1, cx-2, headCY, 'X', 0);
        p.rect(cx+2, headCY-1, cx+4, headCY, 'X', 0);
        glow.set(cx-3, headCY-1, 'E', 6, 0.85);
        glow.set(cx+3, headCY-1, 'E', 6, 0.85);
        p.rect(cx-1, headCY+4, cx+1, headCY+4, 'X', 1);
        p.set(cx, headCY-5, 'R', 4);
      } else drawFace(p, cx, headCY, side, o.emote);
    } else if (!back) {
      // barba primeiro (atrás do rosto, sobre o peito)
      p.taper(cx+(side?2:0), headCY+2, 5.6, cx+sway*0.4+(side?2:0), torsoTop+13, 1.2, 'B', 3,
              {belly:1.6, seed:251});
      for (var bi = -4; bi <= 4; bi += 2) // fios da barba
        for (var by = headCY+4; by < torsoTop+11-Math.abs(bi); by++)
          if (p.get(cx+bi+Math.round(Math.sin(by*0.5+bi)), by))
            p.set(cx+bi+Math.round(Math.sin(by*0.5+bi)), by, 'B', bi < 0 ? 5 : 2);
      if (o.addon1) { // anéis dourados na barba
        p.set(cx-3, torsoTop+7, 'G', 6); p.set(cx+3, torsoTop+9, 'G', 6);
        p.set(cx, torsoTop+11, 'G', 5);
      }
      p.ellipse(cx, headCY, headRX-0.6, 5.6, 'K', 3, {seed:257});
      if (has('mask')) { // máscara branca ritual
        p.ellipse(cx, headCY, headRX-0.4, 6.2, 'O', 4, {seed:263});
        p.rect(cx-4, headCY-1, cx-2, headCY, 'X', 0);
        p.rect(cx+2, headCY-1, cx+4, headCY, 'X', 0);
        glow.set(cx-3, headCY-1, 'E', 6, 0.85);
        glow.set(cx+3, headCY-1, 'E', 6, 0.85);
        p.rect(cx-1, headCY+4, cx+1, headCY+4, 'X', 1);
        p.set(cx, headCY-5, 'R', 4); p.set(cx-4, headCY+3, 'R', 3);
        p.set(cx+4, headCY+3, 'R', 3);
      } else {
        drawFace(p, cx, headCY, side, o.emote);
        // bigode sobre a boca
        p.rect(cx-3, headCY+3, cx+3, headCY+3, 'B', 4);
        p.set(cx-4, headCY+4, 'B', 3); p.set(cx+4, headCY+4, 'B', 3);
      }
    }
    if (back) { // costas: massa de cabelo sob o chapéu
      p.ellipse(cx, headCY+1, headRX+0.4, 7, 'H', 2, {seed:267});
      p.folds(cx, headCY-2, headCY+7, [-4,0,4], 'H', 0, 268);
    }
    // aba larga com underside escuro
    p.ellipse(cx, headCY-5, (side?10:13), 3.2, 'P', 2, {seed:269});
    p.ellipse(cx, headCY-6, (side?10:13), 2.6, 'P', 3, {seed:271});
    for (var bx3 = -12; bx3 <= 12; bx3++) // borda da aba serrilhada
      if (hash(bx3, 2, 277) > 0.55) p.set(cx+bx3, headCY-3, 'P', 1);
    // copa alta torta
    var crownH = o.addon1 ? 16 : 13;
    for (var cy2 = 0; cy2 < crownH; cy2++) {
      var cHalf = Math.max(0.7, 6.2 - cy2*0.36);
      var cCx = cx + Math.round(Math.sin(cy2*0.3)*2.4) + Math.round(cy2*0.42);
      for (var cxx = Math.round(cCx-cHalf); cxx <= Math.round(cCx+cHalf); cxx++)
        p.set(cxx, headCY-7-cy2, 'P', cxx < cCx ? 4 : 2);
      if (cy2 % 4 === 3) p.set(cCx-cHalf, headCY-7-cy2, 'P', 1); // dobra
    }
    p.rect(cx-6, headCY-9, cx+6, headCY-8, 'D', 4); // faixa
    p.set(cx, headCY-9, 'E', 6); p.set(cx-4, headCY-8, 'G', 5);
    p.set(cx+4, headCY-8, 'G', 5);
    if (o.addon1) { p.set(cx-2, headCY-14, 'D', 6); p.set(cx+3, headCY-17, 'D', 6); }
  } else if (path === 'knight') {
    var closed = mastery !== 'dual' && mastery !== 'onehand';
    if (closed) {
      // elmo fechado azul-aço: cúpula, placas, fenda de visor, cristal frontal
      p.ellipse(cx, headCY-1, headRX+1.4, 8, 'P', 3, {seed:281});
      p.rect(cx-headRX-1, headCY+2, cx+headRX+1, headCY+7, 'P',
             function (x, y) { return x < cx ? 4 : 2; }, {jag:0.2, seed:283});
      for (var pi = -2; pi <= 2; pi++) // placas verticais do elmo
        p.rect(cx+pi*3, headCY-7, cx+pi*3, headCY+6, 'P', pi < 0 ? 5 : 2);
      p.rect(cx-headRX-1, headCY+6, cx+headRX+1, headCY+7, 'G', 4); // orla dourada
      if (!back) {
        p.rect(cx-5, headCY, cx+5, headCY+1, 'X', 0); // fenda
        var eyeMat = o.iceOn ? 'I' : 'D';
        p.rect(cx-4, headCY, cx-2, headCY, eyeMat, 6);
        p.rect(cx+2, headCY, cx+4, headCY, eyeMat, 6);
        glow.set(cx-3, headCY, eyeMat, 6, 0.7);
        glow.set(cx+3, headCY, eyeMat, 6, 0.7);
        for (var vi2 = -3; vi2 <= 3; vi2 += 2) // respiros
          p.set(cx+vi2, headCY+4, 'X', 1);
      }
      // cristal frontal + crista de pelo
      for (var ci2 = 0; ci2 < 7; ci2++) {
        var cw2 = ci2 < 2 ? 1 : 0;
        for (var cd2 = -cw2; cd2 <= cw2; cd2++)
          p.set(cx+cd2, headCY-8-ci2, o.iceOn ? 'I' : 'D', cd2 < 0 ? 6 : 4);
      }
      p.poly([[cx-2,headCY-8],[cx-11,headCY-9],[cx-13,headCY-1],[cx-6,headCY-2],
              [cx-3,headCY-5]], 'H', 2); // crista escura atrás
      if (has('horns')) {
        [-1,1].forEach(function (s) {
          for (var hi = 0; hi < 9; hi++) {
            var hx3 = cx + s*(headRX+1+Math.round(hi*0.85));
            var hy3 = headCY-6 - Math.round(Math.sin(hi/9*Math.PI)*3) + Math.round(hi*0.3);
            p.set(hx3, hy3, 'O', hi > 6 ? 6 : 5);
            p.set(hx3, hy3+1, 'O', 4);
            if (hi < 5) p.set(hx3, hy3+2, 'O', 3);
          }
        });
      }
    } else {
      drawHair(p, cx, headCY, headRX, false, back);
      if (!back) {
        drawFace(p, cx, headCY, side, o.emote);
        // barba do norte
        p.taper(cx, headCY+4, 4.6, cx, headCY+9, 1.6, 'H', 2, {seed:293});
        p.rect(cx-2, headCY+4, cx+2, headCY+4, 'K', 3);
      }
      p.rect(cx-headRX, headCY-6, cx+headRX, headCY-5, 'M', 4); // tiara de aço
      p.set(cx, headCY-6, 'D', 6);
      if (has('horns')) {
        [-1,1].forEach(function (s) {
          for (var hi2 = 0; hi2 < 8; hi2++) {
            var hx4 = cx + s*(headRX+Math.round(hi2*0.85));
            var hy4 = headCY-5 - Math.round(Math.sin(hi2/8*Math.PI)*3);
            p.set(hx4, hy4, 'O', 4); p.set(hx4, hy4+1, 'O', 2);
          }
        });
      }
    }
    p.fur(cx, headCY+7, Math.round(9*hw), 1, 307); // pele sob o elmo
  } else { // paladin: cabelo longo, diadema dourado
    drawHair(p, cx, headCY, headRX, true, back);
    if (!back) drawFace(p, cx, headCY, side, o.emote);
    p.rect(cx-headRX, headCY-6, cx+headRX, headCY-5, 'G',
           function (x) { return x < cx ? 5 : 4; });
    p.set(cx, headCY-5, 'Y', 6); p.set(cx, headCY-4, 'D', 6);
    if (sex === 'f') { // trança sobre o ombro + gema no diadema
      for (var bi2 = 0; bi2 < 12; bi2++) {
        var bx4 = cx + headRX + 1 + Math.round(Math.sin(bi2*0.9)*1.3);
        p.set(bx4, headCY+3+bi2, 'H', bi2%2?4:2);
        p.set(bx4+1, headCY+3+bi2, 'H', bi2%2?2:4);
      }
      p.set(cx + headRX + 1, headCY+16, 'G', 6); // presilha
      p.set(cx, headCY-4, 'D', 6); p.set(cx-1, headCY-5, 'D', 5);
      p.set(cx+1, headCY-5, 'D', 5);
    }
    if (o.addon1) { // asinhas do diadema
      [-1,1].forEach(function (s) {
        for (var wi = 0; wi < 5; wi++) {
          p.set(cx + s*(headRX+wi), headCY-6-Math.round(wi*0.6), 'A', 5);
          p.set(cx + s*(headRX+wi), headCY-5-Math.round(wi*0.6), 'A', 3);
        }
      });
    }
    if (has('halo')) {
      var haloY = headCY - 12 + Math.round(Math.sin(t*2.2)*1);
      for (var hai = 0; hai < 44; hai++) {
        var ha = hai/44*Math.PI*2;
        glow.set(cx + Math.cos(ha)*7, haloY + Math.sin(ha)*2.2, 'Y', 6, 0.95);
        glow.set(cx + Math.cos(ha)*7, haloY + Math.sin(ha)*2.2 + 1, 'G', 5, 0.5);
      }
    }
  }

  // overlay frontal do elemento (emblema, padrão do manto, addons 1/2/3)
  drawElementFront(p, glow, { path:path, element:element, cx:cx, t:t,
    back:back, side:side, headCY:headCY, torsoTop:torsoTop, feetY:feetY,
    shHalf:shHalf, sex:sex,
    addon1:!!o.addon1, addon2:!!o.addon2, addon3:!!o.addon3 });
  // ================================================================ equipamento frontal
  var idleAngle = side ? -0.72 : -0.58;         // arma apontando p/ cima-fora
  var swingAngle = -2.5 + swing*3.6;
  var wAngle = swing > 0 ? swingAngle : idleAngle + Math.sin(t*2.1)*0.05;
  if (castK > 0 && path === 'knight') wAngle = -2.2 + castK*1.2;

  if (path === 'arc') {
    if (!back) drawBook(p, glow, handL.x+2, handL.y-1, t, castK);
    // varinha/cajado curto na mão direita ao castar
    if (castK > 0.03 || swing > 0) {
      p.line(handR.x, handR.y+3, handR.x+5, handR.y-11, 'W', 3, 2);
      p.ellipse(handR.x+5, handR.y-12, 2.4, 2.4, 'D', 5, {seed:311});
      glow.set(handR.x+5, handR.y-12, 'D', 6, 0.5+castK*0.5);
    }
    if (has('orbs') || o.addon2) { // orbes/runas orbitando
      var nOrb = has('orbs') ? 3 : 3;
      for (var oi = 0; oi < nOrb; oi++) {
        var oa = t*1.7 + oi*Math.PI*2/nOrb;
        var ox3 = cx + Math.cos(oa)*16, oy3 = torsoTop+4 + Math.sin(oa)*8;
        if (has('orbs')) {
          p.ellipse(ox3, oy3, 3.2, 3.2, 'D', 4, {seed:313+oi});
          p.set(ox3-1, oy3-1, 'A', 6);
        } else {
          p.stamp(STAMP_RUNE, Math.round(ox3-2), Math.round(oy3-2), { D:['D',6] });
        }
        glow.set(ox3, oy3, 'D', 6, 0.35);
        glow.set(cx + Math.cos(oa+0.5)*16, torsoTop+4 + Math.sin(oa+0.5)*8,
                 'D', 5, 0.22); // rastro
      }
    }
  } else if (path === 'conj') {
    drawStaff(p, glow, handR.x, handR.y, headCY-13,
              { skull: has('skullstaff'), castK: castK, t: t, lean: side ? 3 : 2 });
    if (castK > 0.05 && !back) { // chama na mão esquerda
      for (var fi2 = 0; fi2 < 7; fi2++) {
        var fh = 4 + Math.round(Math.sin(t*12+fi2*1.4)*2) - Math.abs(fi2-3);
        for (var fj = 0; fj < fh; fj++)
          glow.set(handL.x-3+fi2, handL.y-3-fj, fj > fh-2 ? 'Y' : 'E', 6,
                   0.5 + castK*0.5);
      }
    }
  } else if (path === 'knight') {
    if (mastery === 'dual' || mastery === 'onehand') {
      drawWeapon(p, glow, handR.x, handR.y, wAngle, weapon, !!o.iceOn, 'D');
      drawWeapon(p, glow, handL.x, handL.y,
                 swing > 0 ? (-0.9 - swing*1.7) : (-1.95 + Math.sin(t*2.1)*0.05),
                 weapon, !!o.iceOn, 'D');
    } else if (mastery === 'twohand') {
      drawWeapon(p, glow, handR.x-2, handR.y-2, wAngle, weapon, !!o.iceOn, 'D');
      p.ellipse(handR.x-5, handR.y+1, 2.2, 2.4, 'K', 3, {seed:317}); // 2ª mão
    } else { // shield
      drawWeapon(p, glow, handR.x, handR.y, wAngle, weapon, !!o.iceOn, 'D');
      if (!back) drawShield(p, handL.x-1, torsoTop+10, o.addon2 ? 1.18 : 1.02,
                            'P', 'A');
    }
    if (swing > 0) { // arco do golpe (pixels fantasma)
      for (var ai2 = 0; ai2 < 9; ai2++) {
        var aa = swingAngle - ai2*0.16;
        glow.set(handR.x + Math.cos(aa)*17, handR.y + Math.sin(aa)*17,
                 o.iceOn ? 'I' : 'M', 6, 0.5 - ai2*0.05);
      }
    }
  } else { // paladin
    var bowAngle = swing > 0 ? -0.4 + swing*0.9 : (side ? -0.15 : -0.35);
    if (castK > 0.03) bowAngle = -0.9 + castK*0.4;
    var bowHand = side ? handR : handL;
    drawBow(p, bowHand.x-1, bowHand.y-4, bowAngle, weapon === 'crossbow');
    if (swing > 0 || castK > 0.03) { // flecha de luz / disparo
      var fa = bowAngle;
      for (var fli = 0; fli < 5; fli++)
        glow.set(bowHand.x + 8 + fli*2, bowHand.y-4 + Math.round(Math.tan(fa)*fli*2),
                 'Y', 6, 0.85 - fli*0.09);
    }
    if (!back && castK > 0.05) { // luz sagrada na mão direita
      for (var hi3 = 0; hi3 < 6; hi3++) {
        var ha2 = t*5 + hi3*1.05;
        glow.set(handR.x + Math.cos(ha2)*4, handR.y-3 + Math.sin(ha2)*3,
                 'Y', 6, 0.4+castK*0.55);
      }
    }
  }

  } // fim das vocacoes nao-knight

  // emote acima da cabeça
  if (o.emote) {
    var eY = headCY - 17 + Math.round(Math.sin(t*3)*1);
    if (o.emote === 'love') p.stamp(STAMP_HEART, cx+6, eY, { R:['R',4], w:['A',6] });
    else if (o.emote === '!') p.stamp(STAMP_BANG, cx+7, eY, { Y:['Y',6] });
    else if (o.emote === '?') p.stamp(STAMP_QMARK, cx+7, eY, { Y:['Y',6] });
    else if (o.emote === 'sleep') p.stamp(STAMP_ZZZ, cx+6, eY, { Z:['D',5] });
  }

  // textura geral (tecido, pele, pelo, couro) — metal fica limpo c/ facetas
  p.texture(path === 'knight' ? ['S','H','L'] : ['P','S','H','B','F','L','K','U','N'],
            path === 'knight' ? 0.05 : 0.075, 331);

  // oeste = espelho do leste (como nos sprites clássicos)
  if (dir === 3) {
    [buf, glowBuf].forEach(function (b) {
      var copy = b.slice();
      for (var y = 0; y < H; y++) for (var x = 0; x < W; x++)
        b[y*W+x] = copy[y*W + (W-1-x)];
    });
  }

  // passe de contorno: pixel de borda vira contorno escuro irregular,
  // preservando brilho (rim light) no canto superior-esquerdo
  var pal = buildPalette(colors);
  var outlined = buf.slice();
  for (var y2 = 0; y2 < H; y2++) for (var x2 = 0; x2 < W; x2++) {
    var c = buf[y2*W+x2]; if (!c) continue;
    var empty = !buf[y2*W+x2-1] && x2 > 0 || x2 === 0 ||
                !buf[y2*W+x2+1] || !buf[(y2-1)*W+x2] || !buf[(y2+1)*W+x2];
    // (checagem simples e segura nas bordas da grade)
    var nL = x2 > 0 ? buf[y2*W+x2-1] : null, nR = x2 < W-1 ? buf[y2*W+x2+1] : null;
    var nU = y2 > 0 ? buf[(y2-1)*W+x2] : null, nD = y2 < H-1 ? buf[(y2+1)*W+x2] : null;
    empty = !nL || !nR || !nU || !nD;
    if (!empty) continue;
    var rim = (!nU || !nL) && c[1] >= 5 && hash(x2, y2, 337) > 0.4;
    if (rim) continue; // mantém o brilho da borda
    outlined[y2*W+x2] = ['_O', c[1], c[2]];
  }

  // resolve para pixels [x,y,css,alpha]
  var pixels = [];
  function emit(b, isGlow) {
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
      var c = b[y*W+x]; if (!c) continue;
      var col = c[0] === '_O'
        ? (c[1] >= 4 ? pal._outlineSoft : pal._outline)
        : pal[c[0]][c[1]];
      pixels.push([x, y, col, c[2], isGlow ? 1 : 0]);
    }
  }
  emit(outlined, false);
  emit(glowBuf, true);
  return { width: W, height: H, anchorX: AX, anchorY: AY, pixels: pixels };
}

// ---------------------------------------------------------------- desenho
function drawPixelChar(ctx, o) {
  o = o || {};
  var scale = o.scale == null ? 1 : o.scale;
  var x = o.x || 0, y = o.y || 0;
  var r = rasterize(o);
  var ox = Math.round(x - r.anchorX*scale);
  var oy = Math.round(y - r.anchorY*scale);
  var prevSmooth = ctx.imageSmoothingEnabled;
  var prevAlpha = ctx.globalAlpha, prevFill = ctx.fillStyle;
  ctx.imageSmoothingEnabled = false;
  // agrupa corridas horizontais da mesma cor/alpha (menos fillRects)
  var byRow = {};
  r.pixels.forEach(function (px) {
    (byRow[px[1]] = byRow[px[1]] || []).push(px);
  });
  var pad = (scale % 1 !== 0) ? 0.6 : 0; // evita frestas em scale fracionário
  Object.keys(byRow).forEach(function (rowY) {
    var row = byRow[rowY].sort(function (a, b) { return a[0]-b[0]; });
    var i = 0;
    while (i < row.length) {
      var j = i;
      while (j+1 < row.length && row[j+1][0] === row[j][0]+1 &&
             row[j+1][2] === row[i][2] && row[j+1][3] === row[i][3] &&
             row[j+1][4] === row[i][4]) j++;
      ctx.globalAlpha = row[i][3];
      ctx.fillStyle = row[i][2];
      ctx.fillRect(ox + row[i][0]*scale, oy + (+rowY)*scale,
                   (row[j][0]-row[i][0]+1)*scale + pad, scale + pad);
      i = j+1;
    }
  });
  ctx.globalAlpha = prevAlpha;
  ctx.fillStyle = prevFill;
  ctx.imageSmoothingEnabled = prevSmooth;
}
drawPixelChar.rasterize = rasterize;
drawPixelChar.DEFAULTS = DEFAULTS;
drawPixelChar.ELEMENT_SKINS = ELEMENT_SKINS;
drawPixelChar.GRID = { width: W, height: H, anchorX: AX, anchorY: AY };

global.drawPixelChar = drawPixelChar;
if (typeof module !== 'undefined' && module.exports) module.exports = drawPixelChar;

})(typeof window !== 'undefined' ? window : globalThis);
