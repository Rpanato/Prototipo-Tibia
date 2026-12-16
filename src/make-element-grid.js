'use strict';
/* Grade visual das skins por elemento: node make-element-grid.js [saida.png]
 * Linhas: Arcanista/Conjurador (clássico + 7 elementos) x 4 direções,
 * Paladin San x 4, progressão de addons (base/A1/A2/A3/todos) por elemento
 * de frente, e masc/fem. Renderiza via drawPixelChar.rasterize (mesmo
 * desenho do jogo/preview) e grava PNG com zlib próprio (sem dependências). */
const fs = require('fs'), zlib = require('zlib'), path = require('path');
const drawPixelChar = require(path.join(__dirname, 'pixel-char.js'));
const SKINS = drawPixelChar.ELEMENT_SKINS;
const ELS = ['hollow','mort','san','flam','frigo','tera','vis'];
const SCALE = 3, CW = 68*SCALE, CH = 66*SCALE, LABEL = 22, PAD = 6;
const rows = [];
function row(label, cells) { rows.push({ label, cells }); }
for (const p of ['arc','conj']) {
  const who = p === 'arc' ? 'Arcanista' : 'Conjurador';
  row(who + ' classico', [0,1,2,3].map(dir => ({ path:p, dir, element:'classico', t:1.3 })));
  for (const el of ELS)
    row(who + ' ' + SKINS[el].label,
        [0,1,2,3].map(dir => ({ path:p, dir, element:el, t:1.3, colors:SKINS[el].colors })));
}
row('Paladin San', [0,1,2,3].map(dir =>
  ({ path:'paladin', dir, element:'san', t:1.3, colors:SKINS.san.colors })));
row('Paladin classico A3', [0,1,2,3].map(dir =>
  ({ path:'paladin', dir, element:'classico', addon3:true, t:1.3 })));
for (const el of ELS) // progressão de addons (frente): base, A1, A2, A3, todos
  row('Addons ' + SKINS[el].label, [
    { addon1:false, addon2:false, addon3:false },
    { addon1:true }, { addon2:true }, { addon3:true },
    { addon1:true, addon2:true, addon3:true },
  ].map(a => ({ path:'arc', dir:2, element:el, t:1.3, colors:SKINS[el].colors, ...a })));
row('Paladin San addons', [
  {}, { addon1:true }, { addon2:true }, { addon3:true },
  { addon1:true, addon2:true, addon3:true },
].map(a => ({ path:'paladin', dir:2, element:'san', t:1.3, colors:SKINS.san.colors, ...a })));
row('Masc/Fem (hollow+san+flam)', [
  { path:'arc', element:'hollow', sex:'m' }, { path:'arc', element:'hollow', sex:'f' },
  { path:'conj', element:'flam', sex:'m' }, { path:'conj', element:'flam', sex:'f' },
  { path:'paladin', element:'san', sex:'f', addon1:true, addon2:true, addon3:true },
].map(o => ({ dir:2, t:1.3, colors:SKINS[o.element].colors, ...o })));
row('Recolor (hollow rosa / mort azul / vis verde)', [
  { path:'arc', element:'hollow', addon1:true, addon2:true, addon3:true,
    colors:{head:'#3a1030',primary:'#7e2456',secondary:'#c24d8a',detail:'#ffd1e8'} },
  { path:'conj', element:'mort', addon1:true, addon2:true, addon3:true,
    colors:{head:'#101828',primary:'#1d3a6e',secondary:'#3f6fd8',detail:'#7fd4ff'} },
  { path:'arc', element:'vis', addon1:true, addon2:true, addon3:true,
    colors:{head:'#0f2a12',primary:'#1d5c2e',secondary:'#37a852',detail:'#c9f28a'} },
  { path:'arc', element:'san', addon3:true,
    colors:{head:'#201408',primary:'#3a2a4a',secondary:'#5a3a7a',detail:'#d0a2ff'} },
].map(o => ({ dir:2, t:1.3, ...o })));

const cols = Math.max(...rows.map(r => r.cells.length));
const W = PAD + cols*(CW+PAD), H = PAD + rows.length*(CH+LABEL+PAD);
const img = Buffer.alloc(W*H*3);
function px(x, y, r, g, b) {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y*W+x)*3; img[i] = r; img[i+1] = g; img[i+2] = b;
}
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) px(x, y, 38, 34, 44);
const FONT = { // 3x5 mini, só p/ rótulos da grade
  a:'010101111101101',b:'110101110101110',c:'011100100100011',d:'110101101101110',
  e:'111100110100111',f:'111100110100100',g:'011100101101011',h:'101101111101101',
  i:'111010010010111',j:'001001001101010',k:'101101110101101',l:'100100100100111',
  m:'101111111101101',n:'101111111111101',o:'010101101101010',p:'110101110100100',
  q:'010101101110011',r:'110101110101101',s:'011100010001110',t:'111010010010010',
  u:'101101101101111',v:'101101101101010',w:'101101111111101',x:'101101010101101',
  y:'101101010010010',z:'111001010100111',' ':'000000000000000','/':'001001010100100',
  '+':'000010111010000','(':'001010010010001',')':'100010001010100',
  '0':'111101101101111','1':'010110010010111','2':'110001010100111',
  '3':'110001010001110'};
function text(x0, y0, str, s) {
  let x = x0;
  for (const ch of str.toLowerCase()) {
    const glyph = FONT[ch] || FONT[' '];
    for (let gy = 0; gy < 5; gy++) for (let gx = 0; gx < 3; gx++)
      if (glyph[gy*3+gx] === '1')
        for (let dy = 0; dy < s; dy++) for (let dx = 0; dx < s; dx++)
          px(x+gx*s+dx, y0+gy*s+dy, 240, 230, 200);
    x += 4*s;
  }
}
rows.forEach((r, ri) => {
  const y0 = PAD + ri*(CH+LABEL+PAD);
  text(PAD+2, y0+3, r.label, 2);
  r.cells.forEach((opts, ci) => {
    const x0 = PAD + ci*(CW+PAD), cy0 = y0 + LABEL;
    for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++)
      px(x0+x, cy0+y, ((x/ (16*SCALE)|0)+(y/(16*SCALE)|0))%2 ? 96 : 112,
         ((x/(16*SCALE)|0)+(y/(16*SCALE)|0))%2 ? 96 : 112,
         ((x/(16*SCALE)|0)+(y/(16*SCALE)|0))%2 ? 104 : 120);
    const ras = drawPixelChar.rasterize(opts);
    for (const [x, y, col, alpha] of ras.pixels) {
      const m = /rgb\((\d+),(\d+),(\d+)\)/.exec(col); if (!m) continue;
      for (let dy = 0; dy < SCALE; dy++) for (let dx = 0; dx < SCALE; dx++) {
        const X = x0+x*SCALE+dx, Y = cy0+y*SCALE+dy;
        const i = (Y*W+X)*3;
        img[i]   = Math.round(img[i]*(1-alpha)   + (+m[1])*alpha);
        img[i+1] = Math.round(img[i+1]*(1-alpha) + (+m[2])*alpha);
        img[i+2] = Math.round(img[i+2]*(1-alpha) + (+m[3])*alpha);
      }
    }
  });
});
// PNG encoder mínimo
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crcTable = chunk.table || (chunk.table = (() => {
    const t = []; for (let n = 0; n < 256; n++) { let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c>>>1) : c>>>1;
      t[n] = c >>> 0; } return t; })());
  let crc = 0xffffffff;
  for (const b of td) crc = crcTable[(crc ^ b) & 0xff] ^ (crc>>>8);
  const crcBuf = Buffer.alloc(4); crcBuf.writeUInt32BE((crc ^ 0xffffffff) >>> 0);
  return Buffer.concat([len, td, crcBuf]);
}
const raw = Buffer.alloc(H*(1+W*3));
for (let y = 0; y < H; y++) img.copy(raw, y*(1+W*3)+1, y*W*3, (y+1)*W*3);
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4);
ihdr[8] = 8; ihdr[9] = 2;
const png = Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),
  chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 6 })),
  chunk('IEND', Buffer.alloc(0))]);
const out = process.argv[2] || path.join(__dirname, 'element-skins-grid.png');
fs.writeFileSync(out, png);
console.log(out, W + 'x' + H, png.length, 'bytes,', rows.length, 'linhas');
