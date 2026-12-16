'use strict';
/* Protótipo Tibia HTML5 — cave de rotworm recortada do mapa Baiak/Styller (z8),
   sprites originais extraídos de Tibia.dat/.spr, spells com área/dano dos scripts Lua. */
const MAP = window.MAP_DATA;
let areaId='';
if(window.AREA_MAPS){
  const url=new URL(location.href), key=url.searchParams.get('map');
  const select=document.getElementById('area-map');
  if(Object.prototype.hasOwnProperty.call(window.AREA_MAPS,key)){
    areaId=key;
    const area=window.AREA_MAPS[key];
    const floors=[],walls=[];
    MAP.tiles.forEach((row,y)=>row.forEach((cell,x)=>{
      if(cell.length===1 && MAP.blocking[y][x]==='.') floors.push(cell);
      if(cell.length===2 && /^56[34]/.test(cell[1][0]) && MAP.blocking[y][x]==='#') walls.push(cell);
    }));
    Object.assign(MAP,area);
    if(!area.daylight) MAP.tiles=area.blocking.map((row,y)=>Array.from(row,(ch,x)=>{
      const pool=ch==='#'?walls:floors;
      return pool[(x*37+y*53+x*y*7+area.crop[0])%pool.length];
    }));
  }
  select.value=areaId;
  select.onchange=()=>{
    if(select.value) url.searchParams.set('map',select.value);
    else url.searchParams.delete('map');
    location.assign(url.href);
  };
}
const DAYLIGHT=!!MAP.daylight;
const TILE = 32;
// Câmera adaptativa: retrato de celular vê 13x19 sqm (tela de jogo alta, estilo
// ARPG mobile); desktop/paisagem mantém o clássico 15x11. Só muda quantos sqm
// a câmera mostra — gameplay, áreas e propagação são os mesmos.
const PORTRAIT_VIEW = (typeof window!=='undefined' && window.innerWidth>0 &&
  window.innerWidth<=600 && window.innerHeight>window.innerWidth);
const VIEW_W = PORTRAIT_VIEW?13:15, VIEW_H = PORTRAIT_VIEW?19:11;
const VIEW_PX_W=VIEW_W*TILE, VIEW_PX_H=VIEW_H*TILE;
const RENDER_SCALE=2; // textura/render em 2x: sprites e efeitos nítidos em tela retina
const canvas = document.getElementById('game');
canvas.width=VIEW_PX_W*RENDER_SCALE; canvas.height=VIEW_PX_H*RENDER_SCALE;
{ const bc=document.getElementById('bloom');
  if(bc){ bc.width=VIEW_PX_W; bc.height=VIEW_PX_H; }
  if(document.documentElement&&document.documentElement.style){
    document.documentElement.style.setProperty('--view-w',String(VIEW_W));
    document.documentElement.style.setProperty('--view-h',String(VIEW_H)); }
  if(document.body&&document.body.classList)
    document.body.classList.toggle('portrait-view',PORTRAIT_VIEW); }
const mainCtx = canvas.getContext('2d');
let ctx = mainCtx; // trocado temporariamente pras camadas de magia (drawMagic)
mainCtx.setTransform(RENDER_SCALE,0,0,RENDER_SCALE,0,0);
ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality='high';
// ---- camadas de MAGIA (única fonte do bloom/shader) ----
// Mundo, sprites, HP, indicador de alvo, dano e UI desenham no canvas principal
// e NUNCA passam pelo shader. Só efeitos de magia vão pras camadas fx* abaixo,
// que são compostas no canvas principal e alimentam o bloom.
function makeFxLayer(){
  const c=document.createElement('canvas');
  c.width=canvas.width; c.height=canvas.height;
  const g=c.getContext('2d'); g.setTransform(RENDER_SCALE,0,0,RENDER_SCALE,0,0);
  g.imageSmoothingEnabled=true; g.imageSmoothingQuality='high';
  return {canvas:c,ctx:g};
}
const fxGround=makeFxLayer(); // magias de chão (resíduo, tileFx, sigilo, luz) sob as criaturas
const fxTop=makeFxLayer();    // magias sobre as criaturas (feixe, mão, partícula, orbe, aura, nuvem, raio, flash, escudo)
const fxAll=makeFxLayer();    // ground+top compostos = textura do bloom (só magia)
const BLOOM_SOURCE='magic-layer-only';
function drawMagic(layer,fn){
  const prev=ctx; ctx=layer.ctx;
  try{ fn(); } finally{ ctx=prev; }
}
function clearFxLayers(){
  fxGround.ctx.clearRect(0,0,VIEW_PX_W,VIEW_PX_H);
  fxTop.ctx.clearRect(0,0,VIEW_PX_W,VIEW_PX_H);
}
function composeMagicForBloom(){
  const g=fxAll.ctx;
  g.clearRect(0,0,VIEW_PX_W,VIEW_PX_H);
  g.drawImage(fxGround.canvas,0,0,VIEW_PX_W,VIEW_PX_H);
  g.drawImage(fxTop.canvas,0,0,VIEW_PX_W,VIEW_PX_H);
  return fxAll.canvas;
}
const sheet = new Image();
sheet.src = window.SHEET_DATA_URI;
const vocSheet = new Image();
vocSheet.src = window.VOC_SHEET_DATA_URI;
const VOC = window.VOC_SPRITES || {};
// Sorcerer remake: Arcanista x Conjurador (fogo/hollow/mort)
const PATHS = {
  arc:  {name:'Arcanista', title:'Mage-Grimório', mastery:'Grimoire Mastery 150', tier:'Grimório Tier 5 · Ignaroth', family:'rune'},
  conj: {name:'Conjurador', title:'Wizard-Cajado', mastery:'Staff Mastery 150', tier:'Cajado Tier 5 · Azurak', family:'wave'},
  paladin:{name:'Paladin', title:'Arqueiro Sagrado', mastery:'Distance 150', tier:'Holy + distância', family:'holy'},
  knight:{name:'Knight', title:'Vanguarda STEAL · Krimhorn', mastery:'Combat Mastery 150', tier:'STEAL permanente · gelo é ativa', family:'steel'},
};
let path = 'arc';
// ---- preferências salvas (localStorage; fallback em memória se indisponível) ----
const PREF_KEY='tibia-prototipo-prefs-v1';
const PREF_DEFAULTS={exhaustion:true,shake:true,quality:'alto',path:'arc',light:true,otherSpells:true};
let prefsMemory=null; // fallback quando localStorage lança (iframe/file:// restrito)
function loadPrefs(){
  try{
    const raw=window.localStorage&&window.localStorage.getItem(PREF_KEY);
    if(raw){ const p=JSON.parse(raw); delete p.flash; return {...PREF_DEFAULTS,...p}; } // flash antigo (normal/off) é ignorado: reduzido é fixo
  }catch(e){ if(prefsMemory) return {...PREF_DEFAULTS,...prefsMemory}; }
  return {...PREF_DEFAULTS};
}
const prefs=loadPrefs();
function savePrefs(){
  delete prefs.flash; // migração: preferência antiga de flash não volta a ser salva
  prefsMemory={...prefs};
  try{ if(window.localStorage) window.localStorage.setItem(PREF_KEY,JSON.stringify(prefs)); }
  catch(e){ /* fallback em memória já guardado */ }
}
// ---- origem dos efeitos: próprio player completo, outros players simplificados ----
// API: castSpell(id,{origin:'other'}) ou withEffectOrigin('other',fn). Em guerra lotada,
// a magia dos outros nasce com menos partículas/glow e prioridade menor no orçamento.
const CIN=window.SpellCinema||null;
function cinematicReplacing(){return !!(CIN&&CIN.current&&CIN.ready());}
function cinematicStart(id,opts={}){
  if(!CIN||!CIN.profiles[id])return null;
  const [dx,dy]=dirVec();
  const target=opts.target===undefined?locked:opts.target;
  return CIN.start(id,{time:gameTime,x:player.px,y:player.py,dx,dy,target,
    tx:target?.x,ty:target?.y,origin:effectOrigin,ice:KNIGHT.iceOn,weapon:KNIGHT.weapon,
    follow:SPELLS[id]?.group!=='attack',...opts});
}
function cinematicScope(record,fn){return CIN&&record?CIN.scope(record,fn):fn();}
function cinematicImpact(data={}){
  if(!CIN||!CIN.current)return;
  const e=CIN.current;
  CIN.impact(e,gameTime,data);
  if(CIN.ready()&&['hollowBoom','mortRain'].includes(e.id)&&e.impactCount===1&&e.origin!=='other'&&lastCast.streak>1)addShake(e.id==='kChains'?1.8:3.6,.28);
}
let effectOrigin='self'; // 'self' | 'other'
let otherFxCounter=0;
function isOtherFx(){ return effectOrigin==='other'; }
function fxScale(){ return isOtherFx()?0.35:1; } // partículas/glow dos outros
function fxPrio(prio){ return isOtherFx()?Math.min(prio??1,1):(prio??1); }
function withEffectOrigin(origin,fn){
  const prev=effectOrigin; effectOrigin=origin==='other'?'other':'self';
  try{ return fn(); } finally{ effectOrigin=prev; }
}
function schedulePending(t,fn){ // impacto atrasado preserva origem, vocação e hierarquia
  const origin=effectOrigin, castPath=path, sup=supportScale;
  pending.push({t,fn:()=>{ const prev=path, prevSup=supportScale; path=castPath; supportScale=sup;
    try{ return withEffectOrigin(origin,fn); } finally{ path=prev; supportScale=prevSup; } }});
}
let castPoseT = 0, shield = 0, shieldT = 0;
// AUTO-ATTACK básico (Tibia): só funciona com alvo SELECIONADO/travado.
// Sem alvo = zero ataques. Com alvo: persegue até o alcance (Knight adjacente,
// mago 4 sqm com linha de visão) e bate sozinho no ritmo da arma/estilo.
// Regras: destrava = para; alvo morre = relock no mais próximo em 7 sqm
// (validateLock) ou para; spell manual pausa o ciclo e retoma; andar manual
// (tap/teclado) cancela a perseguição enquanto dura, sem destravar.
const AUTO={t:0,animT:0,animDur:0.42,manualT:0,repathT:0,ownPath:false,
  attacks:0,shots:0,pursuits:0,lastTarget:null};
function attackSwing(){ // antecipação -> arco -> impacto -> retorno à guarda
  if(AUTO.animT<=0) return 0;
  const p=1-AUTO.animT/AUTO.animDur;
  if(p<0.28) return -0.38*(p/0.28);                    // arma recua
  if(p<0.55) return -0.38+1.38*((p-0.28)/0.27);        // arco rápido
  if(p<0.72) return 1;                                  // impacto segura
  return 1-(p-0.72)/0.28;                               // retorno
}
let worldPaused=false; // Select Outfit aberto = modal: simulação pausada (preview anima à parte)
let lastCastKind='fire'; // ponta do cajado = matéria do último elemento
let supportScale=1; // protagonista cheio; suporte <=50% (spam ainda mais limpo)
let camLookX=0, camLookY=0; // câmera viva: lookahead suave + deadzone
let ambientSilenceT=0; // silêncio ambiental pós-mas
let castBlast=null; // sopro do cast que deita tocha e empurra poeira
let dragonIntroT=0, dragonIntroDone=false, roomDarken=0;
const polishStats={hpShown:0,motes:0,drips:0,torchLeans:0,deaths:0,respawns:0,sniffs:0,reactions:0};
// seed por conjuração: nenhum cast repete forma/timing do anterior
let castSeedCounter=(Math.random()*1e9)|0, currentCastSeed=castSeedCounter;
function nextCastSeed(){ castSeedCounter=(castSeedCounter+0x9E3779B9)>>>0;
  currentCastSeed=(castSeedCounter^((Math.random()*1e9)|0))>>>0; return currentCastSeed; }
function hash2(x,y,seed){ let h=Math.imul(x|0,374761393)^Math.imul(y|0,668265263)^Math.imul(seed|0,2246822519);
  h=Math.imul(h^(h>>>13),1274126177); return ((h^(h>>>16))>>>0)/4294967295; }
function valueNoise(x,y,seed){ const xi=Math.floor(x),yi=Math.floor(y),xf=x-xi,yf=y-yi;
  const u=xf*xf*(3-2*xf),v=yf*yf*(3-2*yf);
  const a=hash2(xi,yi,seed),b=hash2(xi+1,yi,seed),c=hash2(xi,yi+1,seed),d=hash2(xi+1,yi+1,seed);
  return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v; }
function fbm(x,y,seed){ return valueNoise(x,y,seed)*0.58+valueNoise(x*2.13+7,y*2.13+3,seed^0x51ab)*0.28
  +valueNoise(x*4.31+13,y*4.31+9,seed^0x9e37)*0.14; }
// campo de fluxo turbulento animado: partículas/skills seguem a corrente, não grade
function flowAngle(x,y,t,seed){ return (fbm(x*0.55+t*0.22,y*0.55-t*0.17,seed)-0.5)*4.4
  +Math.sin(x*1.7-t*2.1+seed%17)*0.35; }
const animStats={fluidFrames:0,flowCasts:0,lastCastSeed:0};
function setPath(p){
  path = p; prefs.path=p; savePrefs();
  document.getElementById('path-info').textContent =
    PATHS[p].name+' · '+PATHS[p].title+' · '+PATHS[p].tier;
  for(const id of ['btn-arc','btn-conj','btn-knight','btn-paladin']){
    const el=document.getElementById(id);
    if(el) el.classList.toggle('active', id==='btn-'+p); }
  { const mage=document.getElementById('char-mage');
    if(mage) mage.classList.toggle('active',p==='arc'||p==='conj'); }
  if(document.body&&document.body.classList) document.body.classList.toggle('knight',p==='knight');
  if(typeof updateKnightUI==='function') updateKnightUI();
  document.getElementById('msg').textContent=''; // silêncio visual: a cena fala
  if(typeof buildButtons==='function') buildButtons();
}

const DIRS = { north: [0,-1,0], east: [1,0,1], south: [0,1,2], west: [-1,0,3] };
const DIR_BY_DELTA = {'0,-1':0,'1,0':1,'0,1':2,'-1,0':3,'1,-1':1,'1,1':1,'-1,1':3,'-1,-1':3};
const LEVEL = 25, ML = 15;

// cache de walkable: grade plana reconstruída só quando o mapa muda
let WALKABLE=null;
function rebuildWalkable(){
  WALKABLE=new Uint8Array(MAP.w*MAP.h);
  for(let y=0;y<MAP.h;y++)for(let x=0;x<MAP.w;x++)
    WALKABLE[y*MAP.w+x]=MAP.blocking[y][x]==='#'?0:1;
  return WALKABLE;
}
rebuildWalkable();
function blocked(x, y) {
  if (x < 0 || y < 0 || x >= MAP.w || y >= MAP.h) return true;
  return !WALKABLE[y*MAP.w+x];
}
function bfsPath(sx, sy, tx, ty, occupied) {
  if (sx === tx && sy === ty) return [];
  const key = (x,y) => y*MAP.w+x;
  const prev = new Map(); const q = [[sx,sy]]; prev.set(key(sx,sy), null);
  const steps = [[0,-1],[1,0],[0,1],[-1,0],[1,-1],[1,1],[-1,1],[-1,-1]];
  while (q.length) {
    const [x,y] = q.shift();
    for (const [dx,dy] of steps) {
      const nx=x+dx, ny=y+dy;
      if (prev.has(key(nx,ny)) || blocked(nx,ny)) continue;
      if (dx && dy && (blocked(x+dx,y) || blocked(x,y+dy))) continue;
      if (occupied && occupied.has(key(nx,ny)) && !(nx===tx && ny===ty)) continue;
      prev.set(key(nx,ny), [x,y]);
      if (nx===tx && ny===ty) {
        const path=[]; let cur=[nx,ny];
        while (cur && !(cur[0]===sx && cur[1]===sy)) { path.unshift(cur); cur=prev.get(key(cur[0],cur[1])); }
        return path;
      }
      q.push([nx,ny]);
    }
  }
  return null;
}
function lineBlocked(x0,y0,x1,y1){
  const steps=Math.max(Math.abs(x1-x0),Math.abs(y1-y0))*2;
  for(let i=1;i<steps;i++){const x=Math.round(x0+(x1-x0)*i/steps),y=Math.round(y0+(y1-y0)*i/steps);
    if(blocked(x,y)) return true;}
  return false;
}

class Creature {
  constructor(x,y,opts){ Object.assign(this,{x,y,px:x,py:y,dir:2,path:[],moveT:0,fromX:x,fromY:y,
    hp:100,maxHp:100,speed:4,attackCd:0,walkPhase:0,animT:Math.random()*10,animSeed:(Math.random()*1e9)|0,
    faceAngle:Math.PI/2,lean:0,squash:0,hitT:0,attackAnimT:0,prevPx:x,prevPy:y,velX:0,velY:0,
    lastHitAt:-99,deathT:0,emergeT:0,sniffT:0,reactT:0,reactX:x,reactY:y,trailAcc:0,stepMark:0},opts); }
  get moving(){ return this.moveT>0; }
  stepTo(nx,ny){
    this.dir = DIR_BY_DELTA[`${Math.sign(nx-this.x)},${Math.sign(ny-this.y)}`] ?? this.dir;
    this.fromX=this.x; this.fromY=this.y; this.x=nx; this.y=ny;
    const dist=Math.hypot(nx-this.fromX,ny-this.fromY);
    const slowMul=(this.slowT>0)?(this.slowMul??0.55):1; // lentidão real (knight)
    this.moveT=dist/(this.speed*slowMul); this.moveDur=this.moveT;
  }
  update(dt){
    this.animT+=dt; this.hitT=Math.max(0,(this.hitT||0)-dt);
    this.attackAnimT=Math.max(0,(this.attackAnimT||0)-dt);
    const targetAngle=[-Math.PI/2,0,Math.PI/2,Math.PI][this.dir]??Math.PI/2;
    let da=targetAngle-this.faceAngle;
    while(da>Math.PI)da-=Math.PI*2; while(da<-Math.PI)da+=Math.PI*2;
    this.faceAngle+=da*(1-Math.pow(0.000001,dt)); // virar suave, sem snap
    if(this.moveT>0){
      this.moveT-=dt;
      const raw=Math.max(0,1-this.moveT/this.moveDur);
      const t=raw*raw*raw*(raw*(raw*6-15)+10); // smootherstep: acelera/desacelera
      this.px=this.fromX+(this.x-this.fromX)*t;
      this.py=this.fromY+(this.y-this.fromY)*t;
      this.walkPhase+=dt*this.speed*1.9; // fase contínua entre tiles
      if(this.moveT<=0){this.px=this.x;this.py=this.y;}
    } else if(this.path.length){
      const [nx,ny]=this.path.shift();
      if(!blocked(nx,ny)) this.stepTo(nx,ny); else this.path=[];
    }
    this.attackCd=Math.max(0,this.attackCd-dt);
    if(dt>0){ const vx=(this.px-this.prevPx)/dt, vy=(this.py-this.prevPy)/dt;
      const k=1-Math.pow(0.0001,dt);
      this.velX+=(vx-this.velX)*k; this.velY+=(vy-this.velY)*k; }
    this.prevPx=this.px; this.prevPy=this.py;
    const speedNow=Math.hypot(this.velX,this.velY);
    this.lean+=((Math.max(-1,Math.min(1,this.velX*0.16)))-this.lean)*(1-Math.pow(0.001,dt));
    const squashTarget=this.moving?Math.sin(this.walkPhase*Math.PI*2)*0.045
      :Math.sin(this.animT*2.1+this.animSeed%9)*0.018-(this.hitT>0?0.10:0);
    this.squash+=(squashTarget-this.squash)*(1-Math.pow(0.00001,dt));
    this.speedNow=speedNow;
  }
}

const player = new Creature(21,14,{hp:600,maxHp:600,speed:4.6,name:'Você'});
let mana=800; const maxMana=800; // mana infinita: nunca consome, barra sempre cheia
let locked=null; // auto-lock: mob travado para magias de alvo
function cheb(a,b){return Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y));}
function aliveMobs(){return rotworms.filter(r=>r.hp>0&&!(r.emergeT>0.25));}
function nearestMob(range,needLos){
  let target=null,best=1e9;
  for(const r of aliveMobs()){const d=cheb(r,player);
    if(d<=range&&d<best&&(!needLos||!lineBlocked(player.x,player.y,r.x,r.y))){best=d;target=r;}}
  return target;
}
function setLock(r,announce=true){
  locked=r||null;
  updateTargetInfo();
  if(announce) document.getElementById('msg').textContent='';
}
function clearLock(){ setLock(null); }
function cycleTarget(){
  const alive=aliveMobs().sort((a,b)=>cheb(a,player)-cheb(b,player));
  if(!alive.length){ setLock(null); return; }
  const i=alive.indexOf(locked);
  setLock(alive[(i+1)%alive.length]);
}
function validateLock(){
  if(locked&&locked.hp<=0){
    const next=nearestMob(7,false);
    locked=next; updateTargetInfo();
  }
}
// alvo para magia de alvo único: usa o travado se válido/no alcance, senão trava no mais próximo
function acquireTarget(range,needLos=true){
  validateLock();
  if(locked&&cheb(locked,player)<=range&&(!needLos||!lineBlocked(player.x,player.y,locked.x,locked.y)))
    return locked;
  const near=nearestMob(range,needLos);
  if(near){ if(near!==locked) setLock(near,false); return near; }
  return null;
}
function faceLocked(){
  validateLock();
  if(locked) player.dir=DIR_BY_DELTA[`${Math.sign(locked.x-player.x)},${Math.sign(locked.y-player.y)}`]??player.dir;
}
function updateTargetInfo(){
  const el=document.getElementById('target-info'); if(!el) return;
  const txt=locked&&locked.hp>0
    ? locked.name+' · HP '+Math.max(0,Math.ceil(locked.hp))+'/'+locked.maxHp+' · '+cheb(locked,player)+' sqm'
    : 'Sem alvo travado';
  if(el.textContent!==txt) el.textContent=txt;
}
const rotworms=[];
function spawnRotworms(){
  rotworms.length=0;
  const picks=[0,3,5,6,8,10,11,13];
  for(const i of picks){
    const [x,y]=MAP.spawns[i%MAP.spawns.length];
    rotworms.push(new Creature(x,y,{hp:65,maxHp:65,speed:2.1,name:'Rotworm',kind:'rot',size:1,home:[x,y],wanderT:Math.random()*3,respawnT:0}));
  }
  // DRAGON: alvo grande da caverna (look type 34 do cliente, HP 1000 do xml).
  // Fica na sala aberta a leste; objeto-assinatura escala nele, área não.
  rotworms.push(new Creature(27,13,{hp:1000,maxHp:1000,speed:1.35,name:'Dragon',kind:'dragon',
    size:2,home:[27,13],wanderT:3,respawnT:0,aggroRange:8,meleeMax:42}));
}
spawnRotworms();

const floats=[]; // damage numbers {x,y,text,color,t}
const tileFx=[];  // efeito orgânico por sqm {x,y,kind,t,dur,delay,seed,parts,edge} — NUNCA desenha o quadrado do sqm
const particles=[]; // {x,y,vx,vy,t,dur,color,size,mode,grav,drag,tx,ty}
const sigils=[];  // círculos rúnicos {x,y,radius,t,dur,color,vol,seed,follow,contract}
const hands=[];   // mãos de esqueleto {x,y,t,dur,color,seed}
const pending=[]; // impactos atrasados {t,fn}
const orbs=[];    // exori hover: orbe que cresce, paira ao lado do mago e dispara no alvo
const auras=[];   // efeitos grudados no personagem {kind,t,dur,color} — seguem o player andando
const residues=[];// resíduo no chão pós-impacto {x,y,kind,t,dur,seed}
const lights=[];  // glow/luz ambiente {x,y,radius,color,t,dur}
const clouds=[];  // nuvens de tempestade/fumaça sobre a área {x,y,t,dur,seed,scale,kind,drift}
const bolts=[];   // raios grossos ramificados caindo das nuvens {x,y,t,dur,seed,height}
const beams=[];   // feixe de energia com núcleo+halo+arcos {x0,y0,x1,y1,t,dur}
const storms=[];  // campo de tempestade que dispara raios em ondas {tiles,t,dur,next,opening}
const flashes=[]; // clarão ambiente breve {color,t,dur,alpha}
const trails=[];  // ribbon trails contínuos (estilo mods Terraria) {pts,color,width,t,dur}
const flows=[];   // corrente fluida da skill {tiles:Set,kind,seed,t,dur,ox,oy,dx,dy,mode}
const plants=[];  
// ===== FLAM/TERA redesenhados do zero (boards Fire / Nature-Earth) =====
// FLAM: fita de chama torcida, núcleo branco-amarelo, borda laranja/vermelho
// escuro, ponta de língua. Nunca bola, nunca sprite de chama repetido.
function drawFlameRibbon(x,y,len,wid,angle,alpha,seed,twist=1){
  if(len<3||alpha<=0.01) return;
  const rng=mulberry(seed>>>0), dx=Math.cos(angle), dy=Math.sin(angle), px=-dy, py=dx;
  const ph=rng()*9, bend=(rng()-0.5)*0.5;
  const layers=[[1,'rgba(150,40,4,'],[0.58,'rgba(255,140,26,'],[0.26,'rgba(255,244,205,']]; // 3 camadas largas (perf)
  ctx.save(); ctx.globalCompositeOperation='lighter'; ctx.lineJoin='round';
  for(const [lf,col] of layers){
    ctx.fillStyle=col+(alpha*(lf===1?0.88:0.95))+')'; ctx.beginPath();
    const N=7;
    for(let i=0;i<=N;i++){ const u=i/N;
      const w=wid*lf*Math.sin(Math.min(1,u*1.15)*Math.PI)*(1-u*0.55)+0.4;
      const sway=Math.sin(u*5.2*twist+ph+gameTime*9)*wid*0.55*u+bend*len*u*u*0.35;
      const cx=x+dx*len*u+px*sway, cy=y+dy*len*u+py*sway;
      i?ctx.lineTo(cx-px*w,cy-py*w):ctx.moveTo(cx-px*w,cy-py*w); }
    for(let i=N;i>=0;i--){ const u=i/N;
      const w=wid*lf*Math.sin(Math.min(1,u*1.15)*Math.PI)*(1-u*0.55)+0.4;
      const sway=Math.sin(u*5.2*twist+ph+gameTime*9)*wid*0.55*u+bend*len*u*u*0.35;
      const cx=x+dx*len*u+px*sway, cy=y+dy*len*u+py*sway;
      ctx.lineTo(cx+px*w,cy+py*w); }
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}
function drawFlameTongueUp(x,baseY,h,wid,lean,alpha,seed){
  drawFlameRibbon(x,baseY,h,wid*1.18,-Math.PI/2+lean,alpha,seed,1.25);
  drawFlameRibbon(x-wid*0.75,baseY,h*0.6,wid*0.66,-Math.PI/2+lean-0.36,alpha*0.9,seed^0x51,1.5);
}
function drawIgniteSeal(cx,cy,r,alpha,seed,t,form=1){
  ctx.save(); ctx.globalCompositeOperation='lighter'; ctx.lineCap='round';
  const rx=r*0.52*form, ry=r*form;
  for(const [k,col,lw] of [[1,'rgba(255,122,26,',2.4],[0.8,'rgba(255,205,80,',1.7],[0.6,'rgba(255,250,224,',1.2]]){
    ctx.strokeStyle=col+(alpha*0.95)+')'; ctx.lineWidth=lw;
    ctx.beginPath(); ctx.ellipse(cx,cy,rx*k,ry*k,0,0,7); ctx.stroke(); }
  // losango de chama no centro do selo (Ignite)
  ctx.fillStyle='rgba(255,220,120,'+alpha+')'; ctx.beginPath();
  ctx.moveTo(cx,cy-ry*0.62); ctx.quadraticCurveTo(cx+rx*0.5,cy,cx,cy+ry*0.62);
  ctx.quadraticCurveTo(cx-rx*0.5,cy,cx,cy-ry*0.62); ctx.fill();
  for(let i=0;i<6;i++){ const a=t*2.2+i*Math.PI/3+seed%7;
    drawFlameRibbon(cx+Math.cos(a)*rx,cy+Math.sin(a)*ry,9,2.6,a-Math.PI/2,alpha*0.9,(seed+i*131)>>>0,1.6); }
  ctx.restore();
}
function drawLeaf(x,y,len,angle,alpha,seed,bright=1){
  const dx=Math.cos(angle),dy=Math.sin(angle),px=-dy,py=dx,w=len*0.34;
  ctx.save(); ctx.globalCompositeOperation='lighter';
  const g=ctx.createLinearGradient(x,y,x+dx*len,y+dy*len);
  g.addColorStop(0,'rgba(46,140,32,'+(alpha*0.9)+')');
  g.addColorStop(0.6,'rgba(120,230,70,'+(alpha*bright)+')');
  g.addColorStop(1,'rgba(220,255,170,'+(alpha*bright)+')');
  ctx.fillStyle=g; ctx.beginPath();
  ctx.moveTo(x,y);
  ctx.quadraticCurveTo(x+dx*len*0.45+px*w,y+dy*len*0.45+py*w,x+dx*len,y+dy*len);
  ctx.quadraticCurveTo(x+dx*len*0.45-px*w,y+dy*len*0.45-py*w,x,y);
  ctx.fill();
  ctx.strokeStyle='rgba(235,255,200,'+(alpha*0.9)+')'; ctx.lineWidth=1;
  ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x+dx*len*0.92,y+dy*len*0.92); ctx.stroke();
  ctx.restore();
}
function drawLeafSeal(cx,cy,r,alpha,seed,t,form=1){
  ctx.save(); ctx.globalCompositeOperation='lighter'; ctx.lineCap='round';
  const rx=r*0.52*form, ry=r*form;
  for(const [k,col,lw] of [[1,'rgba(90,220,70,',2.4],[0.8,'rgba(170,255,120,',1.7],[0.6,'rgba(235,255,200,',1.2]]){
    ctx.strokeStyle=col+(alpha*0.95)+')'; ctx.lineWidth=lw;
    ctx.beginPath(); ctx.ellipse(cx,cy,rx*k,ry*k,0,0,7); ctx.stroke(); }
  drawLeaf(cx,cy+ry*0.55,ry*1.1,-Math.PI/2,alpha,seed); // folha-emblema vertical
  drawLeaf(cx-rx*0.2,cy+ry*0.15,ry*0.55,-Math.PI/2-0.8,alpha*0.95,seed^7);
  drawLeaf(cx+rx*0.2,cy+ry*0.15,ry*0.55,-Math.PI/2+0.8,alpha*0.95,seed^13);
  for(let i=0;i<6;i++){ const a=t*1.8+i*Math.PI/3+seed%7;
    drawLeaf(cx+Math.cos(a)*rx,cy+Math.sin(a)*ry,9,a-0.7,alpha*0.9,(seed+i*131)>>>0); }
  ctx.restore();
}
function drawVine(x,y,len,angle,alpha,seed,leaves=5,width=3){
  const dx=Math.cos(angle),dy=Math.sin(angle),px=-dy,py=dx,rng=mulberry(seed>>>0),ph=rng()*9;
  ctx.save(); ctx.lineCap='round';
  for(const [lw,col] of [[width+1.8,'rgba(44,110,30,'],[1.5,'rgba(205,255,160,']]){
    ctx.strokeStyle=col+(alpha*0.96)+')'; ctx.lineWidth=lw; ctx.beginPath();
    for(let i=0;i<=8;i++){ const u=i/8;
      const sway=Math.sin(u*6.4+ph+gameTime*5)*len*0.10*u;
      const cx=x+dx*len*u+px*sway, cy=y+dy*len*u+py*sway;
      i?ctx.lineTo(cx,cy):ctx.moveTo(cx,cy); }
    ctx.stroke(); }
  for(let i=0;i<leaves;i++){ const u=0.18+0.78*(i/Math.max(1,leaves-1||1));
    const sway=Math.sin(u*6.4+ph+gameTime*5)*len*0.10*u;
    drawLeaf(x+dx*len*u+px*sway,y+dy*len*u+py*sway,11+((seed>>i)%5),
      angle+(i%2?0.95:-0.95),alpha,(seed+i*977)>>>0); }
  ctx.restore();
}
function drawStonePlate(cx,baseY,w,h,alpha,seed,lean=0){
  const rng=mulberry(seed>>>0), tip=(rng()-0.5)*w*0.5+lean*w;
  ctx.save(); ctx.globalAlpha=alpha; ctx.lineJoin='round';
  const poly=(pts,fill)=>{ctx.beginPath();pts.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
    ctx.closePath();ctx.fillStyle=fill;ctx.fill();};
  poly([[cx-w/2,baseY],[cx-w*0.28,baseY-h*0.72],[cx+tip,baseY-h],[cx+w*0.34,baseY-h*0.66],[cx+w/2,baseY]],'#6e5a42');
  poly([[cx-w*0.28,baseY-h*0.72],[cx+tip,baseY-h],[cx+w*0.05,baseY]],'#97805f');
  poly([[cx+tip,baseY-h],[cx+w*0.34,baseY-h*0.66],[cx+w/2,baseY],[cx+w*0.05,baseY]],'#4c3a28');
  ctx.strokeStyle='rgba(24,16,8,0.9)'; ctx.lineWidth=1.2;
  ctx.beginPath(); ctx.moveTo(cx-w/2,baseY); ctx.lineTo(cx-w*0.28,baseY-h*0.72);
  ctx.lineTo(cx+tip,baseY-h); ctx.lineTo(cx+w*0.34,baseY-h*0.66); ctx.lineTo(cx+w/2,baseY); ctx.stroke();
  ctx.strokeStyle='rgba(150,255,110,'+(alpha*0.95)+')'; ctx.lineWidth=1.7; ctx.lineCap='round';
  ctx.beginPath(); ctx.moveTo(cx-w*0.32,baseY-2);
  ctx.quadraticCurveTo(cx-w*0.05,baseY-h*0.45,cx+tip*0.8,baseY-h*0.9); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx+w*0.34,baseY-2);
  ctx.quadraticCurveTo(cx+w*0.12,baseY-h*0.3,cx+tip*0.4,baseY-h*0.55); ctx.stroke();
  ctx.restore();
}
function drawPhoenix(cx,cy,scale,alpha,seed,t,form){
  // fênix como forma principal: corpo de chama, asas em camadas de penas-fita
  const S=scale*form; if(S<=0.02) return;
  ctx.save(); ctx.globalCompositeOperation='lighter'; ctx.lineCap='round';
  for(const sgn of [-1,1]){
    for(let row=0;row<2;row++) for(let fth=0;fth<4;fth++){
      const a=-Math.PI/2+sgn*(0.28+fth*0.38+row*0.18)+Math.sin(t*3+fth)*0.05;
      const len=(94-fth*11-row*18)*S;
      const ox=cx+sgn*(8+row*8)*S, oy=cy-(6+row*11)*S;
      drawFlameRibbon(ox,oy,len,(11-row*2.5)*S,a,alpha*(0.98-row*0.16),
        (seed^Math.imul(row*17+fth*31+(sgn>0?7:3),2654435761))>>>0,1.15);
    }
    // Ráquis e farpas recortadas em contraluz, acompanhando o batimento.
    ctx.save(); ctx.translate(cx,cy); ctx.scale(sgn*S,S);
    ctx.rotate(Math.sin(t*7)*0.085);
    for(let i=0;i<6;i++){
      const x=25+11*i,y=-92+8*i+0.8*i*i;
      ctx.beginPath(); ctx.moveTo(5,-7);
      ctx.bezierCurveTo(12,-38,x-12,y+25,x,y);
      ctx.quadraticCurveTo(x-3,y+30,5,-7);
      ctx.fillStyle='rgba(255,88,9,'+alpha*0.32+')'; ctx.fill();
      ctx.strokeStyle='rgba(255,225,130,'+alpha*0.8+')'; ctx.lineWidth=0.9; ctx.stroke();
      for(let j=1;j<=3;j++){
        ctx.beginPath(); ctx.moveTo(x-j*3,y+j*7);
        ctx.lineTo(x-j*3+6,y+j*7-5); ctx.stroke();
      }
    }
    ctx.restore();
    // cauda: fitas longas descendo e curvando
    for(let i=0;i<2;i++)
      drawFlameRibbon(cx+sgn*5*S,cy+16*S,(62-i*12)*S,7*S,Math.PI/2+sgn*(0.38+i*0.34),
        alpha*0.9,(seed^Math.imul(i+61,40503))>>>0,1.7);
  }
  drawFlameRibbon(cx,cy+22*S,74*S,13*S,-Math.PI/2,alpha,seed^0xF31,1.1); // corpo
  ctx.fillStyle='rgba(255,250,224,'+alpha+')'; // cabeça/crista
  ctx.beginPath(); ctx.ellipse(cx,cy-46*S,6*S,9*S,0,0,7); ctx.fill();
  drawFlameRibbon(cx,cy-50*S,24*S,4.5*S,-Math.PI/2+0.5,alpha,seed^0xC7,1.8);
  drawFlameRibbon(cx,cy-50*S,20*S,4*S,-Math.PI/2-0.55,alpha,seed^0xC9,1.8);
  ctx.restore();
}
function drawWorldTree(cx,baseY,scale,alpha,seed,t,form){
  const S=scale*form; if(S<=0.02) return;
  ctx.save(); ctx.lineCap='round';
  // tronco de luz com galhos (World Bloom)
  for(const [lw,col] of [[13,'rgba(120,80,30,'],[8,'rgba(214,170,80,'],[3.5,'rgba(255,246,190,']]){
    ctx.strokeStyle=col+(alpha*0.96)+')'; ctx.lineWidth=lw*S; ctx.beginPath();
    ctx.moveTo(cx,baseY); ctx.quadraticCurveTo(cx-6*S,baseY-46*S,cx,baseY-88*S); ctx.stroke();
    for(const sgn of [-1,1]) for(let b=0;b<3;b++){
      ctx.beginPath(); ctx.moveTo(cx,baseY-(44+b*17)*S);
      ctx.quadraticCurveTo(cx+sgn*(30+b*12)*S,baseY-(66+b*15)*S,
        cx+sgn*(58+b*16)*S,baseY-(58+b*20)*S); ctx.stroke(); }
  }
  // Raízes com filete de seiva correndo para fora do tronco.
  ctx.save(); ctx.translate(cx,baseY); ctx.scale(S,S);
  for(let i=0;i<9;i++){
    const a=i*2.4, x=Math.cos(a)*70, y=Math.sin(a)*19;
    ctx.beginPath(); ctx.moveTo(0,-26);
    ctx.bezierCurveTo(x*0.12,14,x*0.54,y-14,x,y);
    ctx.strokeStyle='rgba(68,39,20,'+alpha+')'; ctx.lineWidth=4; ctx.stroke();
    ctx.strokeStyle='rgba(196,255,98,'+alpha+')'; ctx.lineWidth=1.5;
    ctx.setLineDash([14,28]); ctx.lineDashOffset=-t*65-i*5; ctx.stroke(); ctx.setLineDash([]);
  }
  ctx.restore();
  // copa: massa de folhas luminosas em camadas, nunca círculo chapado
  const rng=mulberry(seed>>>0);
  for(let i=0;i<24;i++){
    const a=rng()*Math.PI*2, rr=Math.sqrt(rng());
    const lx=cx+Math.cos(a)*86*S*rr, ly=baseY-104*S+Math.sin(a)*30*S*rr;
    drawLeaf(lx,ly,(18+rng()*15)*S,a+Math.sin(t*2+i)*0.3,alpha*(0.8+rng()*0.2),
      (seed^Math.imul(i+3,2654435761))>>>0,0.9+rng()*0.35);
  }
  ctx.globalCompositeOperation='lighter';
  const g=ctx.createRadialGradient(cx,baseY-96*S,4,cx,baseY-96*S,96*S);
  g.addColorStop(0,'rgba(220,255,170,'+(alpha*0.34)+')');
  g.addColorStop(1,'rgba(120,230,70,0)');
  ctx.fillStyle=g; ctx.beginPath(); ctx.ellipse(cx,baseY-96*S,96*S,44*S,0,0,7); ctx.fill();
  ctx.restore();
}

// plantas carnívoras do gran mas tera (legado, não usado pelo mas tera novo) {x,y,t,dur,delay,seed,scale}
// ===== BÍBLIA VISUAL: elemento = material + comportamento + silhueta + movimento =====
// Reconhecível em screenshot/vídeo 0,5s/preto-e-branco, sem cor/bloom/glow.
// Sistemas de identidade (um objeto-assinatura por elemento, resto suporte):
const links=[];    // VIS conectar: nós + arcos propagando entre pontos/mobs
const hexes=[];    // SAN convergir: hexágonos/anéis limpos fechando num ponto
const rifts=[];    // HOLLOW distorcer: UMA fenda viva assimétrica sugando (nunca PNG repetido)
const serpents=[]; // FLAM expandir: serpente/língua de fogo como criatura
const IDENTITY={
  fire:  {verb:'expandir',   silhouette:'fitas de chama torcidas / fênix', movement:'cresce consumindo e se espalha', impact:'envolve o alvo', residue:'chão chamuscado/brasa'},
  ice:   {verb:'cristalizar',silhouette:'estalagmites facetadas',    movement:'cresce com flicker e rompe',     impact:'ruptura em estilhaços', residue:'derretimento'},
  earth: {verb:'brotar',     silhouette:'cipó com folhas / árvore / placa de pedra',   movement:'nasce do solo e morde',          impact:'mordida/raiz apertando', residue:'poça de veneno'},
  energy:{verb:'conectar',   silhouette:'nós, arcos, constelação',    movement:'propaga em cadeia legível',      impact:'circuito fecha entre pontos', residue:'marcas finas nos nós'},
  holy:  {verb:'convergir',  silhouette:'cruz-herói que se forma + ecos',     movement:'alinhada, forma e sela',       impact:'selo sobre o corpo', residue:'brilho quente apagando'},
  mort:  {verb:'corromper',  silhouette:'família corrupção (marca/garra/ferida/sigilo só no mas)',   movement:'invade devagar, sangue escorre', impact:'marca gravada/ferida', residue:'sangue/sigilo/cinza'},
  hollow:{verb:'distorcer',  silhouette:'família distorção (ruptura/rasgo/implosão/falha)',     movement:'instável, suga o entorno',       impact:'implosão para dentro', residue:'distorção breve'},
};
const identityStats={links:0,hexes:0,rifts:0,serpents:0,sucked:0,cloudsCut:0,sigilsCut:0,handsCut:0};
// BÍBLIA DE CLASSES: vocação antes do elemento. Arcanista desenha antes
// (preparação longa, impacto limpo, sem resíduo, shake quase zero);
// Conjurador materializa/invade (chega direto, alarga, resíduo longo, shake dele).
const CLASS_GRAMMAR={
  arc:{drawsFirst:true,anticipation:1.45,residue:false,shake:0.05,symmetric:true,
    always:['desenha antes','conecta pontos','trajetória legível','impacto pontual limpo'],
    never:['invoca criatura','ocupa com massa','deixa resíduo invasivo','sigilo satânico']},
  conj:{drawsFirst:false,anticipation:0.62,residue:true,shake:1,symmetric:false,
    always:['materializa','invade e alarga','deixa consequência','massa com comportamento'],
    never:['geometria perfeita','trajetória fina precisa','desenha diagrama','termina limpo']},
  knight:{drawsFirst:false,anticipation:0.8,residue:true,shake:0.55,symmetric:false,
    always:['segura a linha','STEAL em cada golpe; gelo só na ativa','controle e lentidão','sacrifício e resistência'],
    never:['magia arcana','orbe/projétil genérico','recuar sem custo','frigo do sorcerer']},
};
const ELEMENT_TIMING={ // preparação/ação/consequência (%): identidade, não balanceamento
  fire:[10,40,50],ice:[30,20,50],earth:[15,55,30],energy:[40,40,20],
  holy:[50,30,20],mort:[20,30,50],hollow:[35,25,40]};
const SIGNATURE={ // compat: main = família; assinatura real é por magia (MANIFESTATION_BY_SPELL)
  fire:{main:'família fogo vivo',secondary:'brasa/serpente/incêndio por arquétipo',forbidden:'orbe vermelha / serpente em tudo'},
  ice:{main:'família cristalização',secondary:'cristal/cadeia/placa/tempestade',forbidden:'nuvem azul'},
  energy:{main:'família conectar',secondary:'nó/circuito/constelação/rede/órbita',forbidden:'orbe azul'},
  holy:{main:'família convergir',secondary:'cruz-herói/anel harmônico',forbidden:'sol dourado'},
  earth:{main:'família natureza agressiva',secondary:'raízes/jardim (mandíbula é uma espécie)',forbidden:'projétil verde / mandíbula em tudo'},
  mort:{main:'família corrupção',secondary:'marca/garras/ferida; sigilo só no mas',forbidden:'fumaça verde / sigilo em tudo'},
  hollow:{main:'família distorção',secondary:'ruptura/rasgo/implosão/falha/órbita',forbidden:'círculo preto perfeito / fenda em 4 escalas'}};
// FAMÍLIAS/MANIFESTAÇÕES: elemento é família (identidade+material+verbo);
// objeto-assinatura é da MAGIA. Cada arquétipo, uma fantasia diferente.
const FAMILIES={
  fire:{identity:'fogo vivo',material:'chama/brasa/carvão vivo',verb:'expandir',
    manifestations:['selo Ignite oval','serpente de chama perseguindo','parede de línguas','convergência de chamas','nova em anel','fênix de asas de fogo','orbes de brasa orbitando','chão chamuscado']},
  ice:{identity:'cristalização sólida',material:'gelo translúcido/vidro congelado',verb:'cristalizar',
    manifestations:['cristal no alvo','estalagmites em cadeia','placa aprisionando','tempestade de cristalização','camada translúcida','flores de geada','lâmina fina de gelo','chuva de estilhaços']},
  energy:{identity:'inteligência arcana',material:'nós/arcos/circuitos',verb:'conectar',
    manifestations:['nó arcano','circuito avançando','constelação fechando','rede de campo','órbita de nós','linha de circuito','cadeia mob a mob','grade de pontos']},
  holy:{identity:'ordem sagrada',material:'luz dourada organizada/cruz/lente anelar',verb:'convergir',
    manifestations:['cruz-herói se formando','ecos de travessa','selo sagrado','feixes verticais de cruzes','anel harmônico','lente anelar','cúpula de proteção','pontos equidistantes']},
  earth:{identity:'natureza agressiva',material:'raiz/espinho/madeira/cipó/casca/broto',verb:'brotar',
    manifestations:['selo folha oval','cipó serpenteando com folhas','raízes agarrando pernas','placas de pedra com veios verdes','pedras caindo','árvore World Bloom','flores de lótus orbitando','selo vivo de cipós']},
  mort:{identity:'corrupção espiritual',material:'sangue/cinza/garra/marca/sigilo',verb:'corromper',
    manifestations:['marca amaldiçoada','garras e sangue','ferida espiritual','sigilo gigante sangrando','sombras parasitas','mão esquelética','chuva pesada de sangue','poça pulsante']},
  hollow:{identity:'falha na realidade',material:'vácuo/ferro líquido negro/ruptura',verb:'distorcer',
    manifestations:['ruptura dimensional pequena','rasgo avançando','implosão localizada','falha consumindo a área','espaço deformado orbitando','dobra deslocando imagem','costura do espaço','sucção de luz e poeira']},
  steel:{identity:'STEAL permanente da Vanguarda; gelo só como ativa liga/desliga',material:'aço/ferro/peles do norte; cristal só com a ativa de gelo ligada',verb:'resistir e controlar',
    manifestations:['redemoinho de arma e fragmentos metálicos','arma arremessada que perfura e retorna','onda de choque steel (congelante com a ativa)','impacto frontal que rompe o solo','placas steel sobre o corpo (gelo com a ativa)','correntes prendendo os alvos','rastro da marcha','estátua da Última Muralha']},
};
const MANIFESTATION_BY_SPELL={ // magia -> manifestação protagonista (registrável/testável)
  visStrike:'nó arcano',visHur:'circuito avançando',visLux:'constelação fechando',
  vis:'rede conectando o campo',utamoVis:'órbita de nós',
  frigo:'cristal crescendo no alvo',frigoHur:'estalagmites em cadeia',
  granFrigo:'placa de gelo aprisionando',masFrigo:'tempestade de cristalização',
  tera:'cipó serpenteando e raízes agarrando o alvo',masTera:'World Bloom: árvore de luz e raízes tomando a área',
  san:'cruz-herói que se forma e sela',exura:'anel harmônico',
  flam:'serpente de chama do selo Ignite perseguindo',flamHur:'parede de línguas de fogo avançando',
  masFlam:'fênix de chamas sobre nova de fogo',
  mort:'marca amaldiçoada',mortHur:'garras e sangue avançando',
  mortRain:'ferida espiritual abrindo',masMort:'sigilo gigante sangrando',
  hollow:'pequena ruptura dimensional',hollowHur:'rasgo avançando pelo espaço',
  hollowBoom:'implosão localizada',masHollow:'falha consumindo a área',
  utamo:'espaço deformado orbitando',utevoLux:'luz utilitária (sem família)',
  kExori:'redemoinho de arma e fragmentos metálicos',kGran:'giro avançado (Executioner amplia a área)',
  kThrow:'arma arremessada que perfura e retorna',kWave:'onda steel ao redor do Knight (congelante com a ativa)',
  kImpact:'impacto frontal que rompe o solo',kChains:'correntes prendendo os alvos',
  kUlt:'estátua da Última Muralha',kEnchant:'ativa de gelo liga/desliga sobre o STEAL',
  kArmor:'placas steel sobre o corpo (gelo com a ativa)',
  kMarch:'rastro da marcha'};
const manifestationStats={spawned:{},bySpell:{}};
const manifests=[]; // objetos de manifestação distintos por arquétipo
const ARC_KINDS=new Set(['energy','holy','ice','earth']);
const classStats={casts:{arc:0,conj:0,knight:0,paladin:0},residues:{arc:0,conj:0,knight:0,paladin:0},shakeAmp:{arc:0,conj:0,knight:0,paladin:0},
  anticipation:{arc:0,conj:0,knight:0}};
function kindClass(kind){ return ARC_KINDS.has(kind)?'arc':'conj'; }
function anticipationFor(base){ // Arcanista investe em preparação; Conjurador chega
  const v=base*CLASS_GRAMMAR[path].anticipation;
  classStats.anticipation[path]+=v; return v; }
const fluidStats={casts:{},plantsSpawned:0,iceShatters:0,hollowDistortions:0,hollowAberration:0,fireTongues:0};
// propriedades físicas por fluido: cor/brilho próprios, nunca parecer água
const FLUID={
  earth:{speed:0.82,turb:1.25,visc:0.72,emit:1.05,size:1.18,shape:'droplet'}, // veneno viscoso borbulhante
  mort:{speed:0.58,turb:0.55,visc:1.55,emit:0.78,size:1.22,shape:'blood'},    // sangue lento e pesado
  fire:{speed:1.28,turb:1.55,visc:0.28,emit:1.18,size:1.0,shape:'ember'},     // chama ascendente
  ice:{speed:0.9,turb:0.42,visc:0.9,emit:0.82,size:0.95,shape:'shard'},       // gelo translúcido
  hollow:{speed:1.08,turb:1.8,visc:0.48,emit:1.0,size:1.05,shape:'voidmote'}, // ferro fluido sugando
  energy:{speed:1.45,turb:1.9,visc:0.2,emit:1.05,size:0.9,shape:'spark'},
  holy:{speed:0.95,turb:0.7,visc:0.55,emit:0.9,size:1.0,shape:'mote'},
};
const easeOutCubic=t=>1-Math.pow(1-Math.min(1,Math.max(0,t)),3);
const easeInOut=t=>{t=Math.min(1,Math.max(0,t));return t<0.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;};
const easeOutBack=t=>{const c=1.70158;t=Math.min(1,Math.max(0,t));return 1+(c+1)*Math.pow(t-1,3)+c*Math.pow(t-1,2);};
// hit-stop mínimo: congela o tempo por ~40ms no impacto de magia forte (peso sem partícula)
let hitStopT=0; const hitStopStats={triggers:0};
function addHitStop(dur=0.04){ if(isOtherFx())return; hitStopT=Math.max(hitStopT,dur); hitStopStats.triggers++; }

// ===== FLUXO FLUIDO DAS SKILLS (corrente, não tiles discretos) =====
// A área continua respeitando colisão/propagação, mas o desenho é uma corrente
// contínua com turbulência: partículas nascem na origem, seguem o campo de
// fluxo (ruído animado por tempo+seed do cast) e morrem ao sair dos tiles
// alcançáveis. Poison/tera = jato líquido verde com bolhas; fogo = corrente
// de chamas; gelo = cadeia crescendo; vis = arcos; mort = fumaça fluindo;
// hollow = vórtice sugando pro centro.
const FLOW_SHAPE={fire:'ember',hollow:'voidmote',mort:'blood',energy:'spark',
  ice:'shard',holy:'mote',earth:'droplet'};
function spawnFlow(tiles,kind,opts={}){
  if(cinematicReplacing()) return null;
  if(!tiles||!tiles.length) return null;
  if(flows.length>=12) flows.shift();
  const seed=(opts.seed??currentCastSeed)>>>0;
  const set=new Set(tiles.map(([x,y])=>x+','+y));
  const flow={tiles:tiles.map(t=>t.slice()),set,kind,seed,t:-(opts.delay??0),
    dur:opts.dur??1.05,ox:opts.ox??player.px,oy:opts.oy??player.py,
    dx:opts.dx??0,dy:opts.dy??0,mode:opts.mode||'wave',origin:effectOrigin,
    emitAcc:0,opening:opts.opening!==false};
  // hollow nem sempre circular: fenda/rasgo alongado ou vórtice, varia por cast
  const rr=mulberry(seed^0x51f15e);
  flow.rift={aspect:0.42+rr()*0.85,angle:rr()*Math.PI,elong:1.15+rr()*1.15,tear:rr()<0.55};
  flows.push(flow); animStats.flowCasts++;
  fluidStats.casts[kind]=(fluidStats.casts[kind]||0)+1;
  return flow;
}
function flowVelocity(flow,x,y){
  const t=flow.t, seed=flow.seed, fp=FLUID[flow.kind]||FLUID.energy;
  const ang=flowAngle(x,y,t*(2-fp.visc*0.55),seed);
  let vx,vy;
  if(flow.mode==='vortex'){ // hollow: espiral sugando pro centro
    const dx=flow.ox-x, dy=flow.oy-y, d=Math.max(0.35,Math.hypot(dx,dy));
    vx=(dx/d*2.6-dy/d*3.4)*fp.speed; vy=(dy/d*2.6+dx/d*3.4)*fp.speed;
  } else if(flow.mode==='radial'){ // mas: onda expandindo do caster
    const dx=x-flow.ox, dy=y-flow.oy, d=Math.max(0.4,Math.hypot(dx,dy));
    vx=(dx/d*3.1+Math.cos(ang)*0.9*fp.turb)*fp.speed; vy=(dy/d*3.1+Math.sin(ang)*0.9*fp.turb)*fp.speed;
  } else { // wave: corrente na direção do hur com turbulência lateral
    const turb=(fbm(x*0.8+t*0.5,y*0.8-t*0.4,seed)-0.5)*2.6*fp.turb;
    vx=(flow.dx*4.6+(-flow.dy)*turb+Math.cos(ang)*0.55)*fp.speed;
    vy=(flow.dy*4.6+(flow.dx)*turb+Math.sin(ang)*0.55)*fp.speed;
    if(flow.kind==='fire') vy-=1.15; // chama sobe
    if(flow.kind==='mort') vy+=0.35; // sangue pesa e escorre
  }
  return [vx,vy];
}
function updateFlows(dt){
  for(let i=flows.length-1;i>=0;i--){
    const f=flows[i]; f.t+=dt;
    if(f.t>f.dur){ flows.splice(i,1); continue; }
    if(f.t<0) continue;
    const el=ELEMENTS[f.kind]||ELEMENTS.energy;
    const fp=FLUID[f.kind]||FLUID.energy;
    const rate=(quality==='alto'?38:quality==='medio'?28:18)*(f.origin==='other'?0.4:1)*fp.emit*(f.opening?1:0.55); // corrente é suporte
    f.emitAcc+=rate*dt*Math.sin(Math.min(1,f.t/f.dur)*Math.PI);
    let n=Math.floor(f.emitAcc); f.emitAcc-=n;
    const rng=mulberry((f.seed^Math.floor(f.t*60)*2654435761)>>>0);
    while(n-->0){
      // nasce perto da origem (wave) ou espalhado no campo (radial/vortex)
      let x,y;
      if(f.mode==='wave'){ const back=rng()*1.6;
        x=f.ox+f.dx*back+(-f.dy)*(rng()-0.5)*(0.4+back*0.9);
        y=f.oy+f.dy*back+(f.dx)*(rng()-0.5)*(0.4+back*0.9);
      } else { const tile=f.tiles[(rng()*f.tiles.length)|0];
        x=tile[0]+(rng()-0.5)*0.8; y=tile[1]+(rng()-0.5)*0.8; }
      if(!f.set.has(Math.round(x)+','+Math.round(y))) continue;
      const [vx,vy]=flowVelocity(f,x,y);
      spawnParticle({mode:'flow',flow:f,x,y,vx,vy,t:0,
        dur:0.45+rng()*0.65,shape:FLOW_SHAPE[f.kind]||el.dust,
        color:el.parts[(rng()*el.parts.length)|0],
        size:((f.kind==='earth'?1.9:1.5)+rng()*1.7)*fp.size,prio:1,
        seed:(f.seed+rng()*1e6)>>>0});
    }
    // sangue: gotas pesadas escorrem/respingam do campo (não flutua como água)
    if(f.kind==='mort'&&Math.random()<0.4){
      const tile=f.tiles[(Math.random()*f.tiles.length)|0];
      spawnParticle({mode:'free',x:tile[0]+(Math.random()-0.5)*0.8,y:tile[1]-0.25,
        vx:(Math.random()-0.5)*1.5,vy:-0.4-Math.random()*0.5,grav:3.4,drag:0.35,
        dur:0.55+Math.random()*0.4,shape:'blood',color:['#8f0f14','#c0161d','#5e060a'][(Math.random()*3)|0],
        size:1.7+Math.random()*1.8,prio:1});
    }
    // bolhas do líquido verde / brasas sobem do campo já atingido
    if(f.kind==='earth'&&Math.random()<0.4){
      const tile=f.tiles[(Math.random()*f.tiles.length)|0];
      spawnParticle({mode:'rise',x:tile[0]+(Math.random()-0.5)*0.7,
        y:tile[1]+(Math.random()-0.5)*0.5,vx:(Math.random()-0.5)*0.3,vy:-0.9-Math.random()*0.7,
        dur:0.7+Math.random()*0.5,shape:'droplet',color:'#7CFC00',
        size:1.6+Math.random()*1.6,prio:1});
    }
  }
}
function drawFlows(camX,camY){
  // corrente contínua: blobs texturizados ao longo de linhas de fluxo animadas,
  // com deformação procedural (escala não-uniforme/skew) por seed do cast
  for(const f of flows){
    if(f.t<0) continue;
    const el=ELEMENTS[f.kind]||ELEMENTS.energy;
    const p=Math.min(1,f.t/f.dur), env=Math.sin(p*Math.PI);
    if(env<=0.02) continue;
    // identidade: corrente visível só FLAM (línguas), TERA/MORT (líquido pesado).
    // VIS=arcos, FRIGO=matéria sólida, SAN=geometria, HOLLOW=sucção: sem massa fluida.
    if(!['fire','earth','mort'].includes(f.kind)) continue;
    const rng=mulberry(f.seed);
    const lines=f.mode==='wave'?4:5;
    // base metaball/limiar do fluido (meia resolução visual: blobs grandes fundidos)
    if(f.kind==='earth'||f.kind==='mort'){
      ctx.save(); ctx.globalCompositeOperation=f.kind==='hollow'?'source-over':'lighter';
      const blobs=quality==='alto'?6:quality==='medio'?5:4; // líquido suporte, planta/sangue protagonizam
      for(let bi=0;bi<blobs;bi++){
        const tile=f.tiles[(rng()*f.tiles.length)|0]; if(!tile)continue;
        const bx=(tile[0]+(rng()-0.5)*0.75-camX)*TILE+16;
        const by=(tile[1]+(rng()-0.5)*0.55-camY)*TILE+20;
        const spr=f.kind==='earth'?SPR.pool[sprVar(f.seed+bi,3)]
          :f.kind==='mort'?SPR.bloodPool[sprVar(f.seed+bi,3)]
          :SPR.rift[sprVar(f.seed+bi,4)];
        const bw=(f.kind==='hollow'?44:52)*(0.65+rng()*0.7);
        drawSpr(spr,bx,by,bw,bw*(f.kind==='hollow'?0.62:0.46),env*0.5,rng()*0.7-0.35,bi%2===0,
          {sx:0.85+rng()*0.5,sy:0.8+rng()*0.4,skew:(rng()-0.5)*0.3});
      }
      ctx.restore();
    }
    ctx.save(); ctx.globalCompositeOperation='lighter';
    for(let li=0;li<lines;li++){
      const phase=rng()*10, lat=(rng()-0.5)*2;
      const steps=f.mode==='wave'?12:9;
      for(let si=0;si<steps;si++){
        const u=si/(steps-1);
        let x,y;
        if(f.mode==='wave'){
          const depth=0.3+u*4.1*Math.min(1,p*1.7);
          const wob=Math.sin(depth*2.2-f.t*9+phase)*0.22*(0.4+u);
          x=f.ox+f.dx*depth+(-f.dy)*(lat*u*1.5+wob);
          y=f.oy+f.dy*depth+(f.dx)*(lat*u*1.5+wob);
        } else if(f.mode==='vortex'){
          const a=phase+f.t*3.4+u*4.6, r=2.8*(1-u*0.82);
          x=f.ox+Math.cos(a)*r; y=f.oy+Math.sin(a)*r*0.82;
        } else {
          const a=phase+u*0.7, r=0.4+u*4.6*Math.min(1,p*1.5);
          x=f.ox+Math.cos(a)*r;
          y=f.oy+Math.sin(a)*r*0.86;
          x+= (valueNoise(a*3,f.t*1.4,f.seed)-0.5)*0.7;
          y+= (valueNoise(f.t*1.4,a*3,f.seed^77)-0.5)*0.7;
        }
        if(!f.set.has(Math.round(x)+','+Math.round(y))) continue;
        if((f.kind==='fire'||f.kind==='hollow')&&si%2===1) continue;
        const sx=(x-camX)*TILE+16, sy=(y-camY)*TILE+13;
        if(sx<-40||sx>520||sy<-40||sy>392) continue;
        const deform=0.75+valueNoise(li*3.1,si*0.7+f.t*2,f.seed)*0.7;
        const size=(f.kind==='earth'?30:24)*(0.55+u*0.75)*deform*((f.kind==='fire'||f.kind==='hollow')?1.35:1);
        if(f.kind==='fire'){ // língua procedural única por cast/linha/frame: nunca repete sprite
          drawProceduralFlame(sx,sy+size*0.32,size*0.62,size*1.25,
            (f.seed^Math.imul(li+1,2654435761)^Math.imul(si+1,40503)^Math.floor(f.t*11)*97)>>>0,
            env*(1-u*0.3)); fluidStats.fireTongues++;
          continue;
        }
        const spr=f.kind==='earth'?SPR.pool[sprVar(f.seed+li,3)]
          :f.kind==='mort'?SPR.bloodPool[sprVar(f.seed+li,3)]
          :f.kind==='hollow'?SPR.rift[sprVar(f.seed+li,4)]
          :f.kind==='holy'?SPR.holyBeam[sprVar(f.seed+li,4)]
          :SPR.groundSpark[sprVar(f.seed+li,4)];
        const hollowAspect=f.kind==='hollow'?(f.rift?f.rift.aspect:0.7):1;
        if(f.kind==='hollow'){ // aberração cromática nas bordas do ferro fluido
          fluidStats.hollowAberration++;
          drawSpr(spr,sx-2.2,sy,size*1.55,size*0.82*hollowAspect,env*0.30*(1-u*0.35),
            (f.rift?f.rift.angle:0)+f.t*1.4+phase*0.12,false,{sx:1.25,sy:hollowAspect,skew:0.18});
          drawSpr(spr,sx+2.2,sy,size*1.55,size*0.82*hollowAspect,env*0.30*(1-u*0.35),
            (f.rift?f.rift.angle:0)+f.t*1.4+phase*0.12,true,{sx:1.25,sy:hollowAspect,skew:-0.18});
        }
        drawSpr(spr,sx,sy,size*(f.kind==='hollow'?1.5:1),size*(f.kind==='earth'||f.kind==='mort'?0.5:0.82)*hollowAspect,
          env*(f.kind==='earth'?0.62:f.kind==='mort'?0.72:0.5)*(1-u*0.35),
          Math.atan2(f.dy,f.dx)+Math.sin(phase+f.t*3)*0.25+(f.kind==='hollow'&&f.rift?f.rift.angle:0),
          sprVar(f.seed+li*7+si,2)===0,
          {sx:0.8+deform*0.45,sy:1.15-deform*0.3,skew:(valueNoise(si,li,f.seed)-0.5)*0.35});
      }
    }
    ctx.restore();
  }
  ctx.globalAlpha=1;
}

function drawProceduralFlame(cx,baseY,w,h,seed,alpha){
  const rng=mulberry(seed);
  const layers=[['rgba(150,40,4,',1],['rgba(255,140,26,',0.55],['rgba(255,244,205,',0.24]];
  ctx.save(); ctx.globalCompositeOperation='lighter';
  for(const [col,lf] of layers){
    const ww=w*lf, hh=h*(0.45+0.55*lf), lean=(rng()-0.5)*0.55;
    ctx.fillStyle=col+(alpha*0.82)+')'; ctx.beginPath();
    ctx.moveTo(cx-ww,baseY);
    const steps=6;
    for(let i=1;i<=steps;i++){const t=i/steps;
      const n=fbm(seed%97+i*0.8,lf*7,seed)-0.5;
      ctx.lineTo(cx-ww*(1-t)+lean*hh*t+n*ww*0.75*(1-t)-(i%2?ww*0.18:0),baseY-hh*t);}
    for(let i=steps;i>=0;i--){const t=i/steps;
      const n=fbm(lf*11,seed%89+i*0.8,seed^77)-0.5;
      ctx.lineTo(cx+ww*(1-t)+lean*hh*t+n*ww*0.7*(1-t)+(i%2?ww*0.18:0),baseY-hh*t);}
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}
// plantas carnívoras do gran mas tera: nascem do campo alcançável e mordem
function spawnCarnivorousPlants(tiles,opening=true){
  if(cinematicReplacing()) return null;
  const cap=quality==='alto'?5:quality==='medio'?4:3; // jardim: mandíbula é UMA espécie, não o campo todo
  const sorted=tiles.slice().sort((a,b)=>(a[2]??0)-(b[2]??0));
  const step=Math.max(1,Math.floor(sorted.length/Math.max(1,cap)));
  let made=0;
  for(let i=0;i<sorted.length&&made<cap;i+=step){
    const [x,y,d]=sorted[i];
    if(x===player.x&&y===player.y) continue;
    if(plants.length>=22) plants.shift();
    plants.push({x,y,t:0,dur:1.75,delay:(d??0)*0.045,seed:(currentCastSeed^Math.imul(x+31,374761393)^Math.imul(y+17,668265263))>>>0,
      scale:(1.05+mulberry(currentCastSeed+x*7+y*13)()*0.5)*(isOtherFx()?0.8:1),origin:effectOrigin});
    made++; fluidStats.plantsSpawned++;
  }
  return made;
}
function drawPlants(camX,camY){
  for(const pl of plants){
    if(pl.delay>0) continue;
    const p=Math.min(1,pl.t/pl.dur);
    const rise=easeOutBack(Math.min(1,p*2.4));
    const sink=p>0.82?1-(p-0.82)/0.18:1;
    const bite=Math.max(0,Math.sin((p-0.28)*Math.PI*3.2)); // morde 2-3x
    const frame=bite>0.72?2:bite>0.32?1:0;
    const cx=(pl.x-camX)*TILE+16, by=(pl.y-camY)*TILE+30;
    if(cx<-50||cx>530||by<-70||by>420) continue;
    const h=68*pl.scale*Math.max(0.05,rise*sink), w=52*pl.scale; // mandíbula protagonista
    drawSpr(SPR.pool[sprVar(pl.seed,3)],cx,by+1,w*1.05,w*0.5,0.9*sink,0,pl.seed%2===0);
    drawSpr(SPR.carnivore[sprVar(pl.seed,4)][frame],cx+Math.sin(pl.t*5+pl.seed%9)*2.2,
      by-h/2,w,h,Math.min(1,sink+0.15),Math.sin(pl.t*3.4+pl.seed%7)*0.10,pl.seed%3===0,
      {sx:1+bite*0.08,sy:1-bite*0.05,skew:Math.sin(pl.t*4+pl.seed%5)*0.06});
  }
  ctx.globalAlpha=1;
}
// hollow distorce a luz/fundo ao redor: fatias anulares do frame deslocadas
// tangencialmente + franjas RGB. HP/alvo/dano desenham depois, intactos.
let distortCanvas=null;
try{ distortCanvas=document.createElement('canvas');
  distortCanvas.width=canvas.width; distortCanvas.height=canvas.height; }catch(e){ distortCanvas=null; }
function drawHollowDistortion(camX,camY){
  const centers=[];
  for(const r of rifts) if(r.t>=0) centers.push([r.follow?player.px:r.x,r.follow?player.py-0.25:r.y,
    {aspect:r.live.aspect||0.7,angle:r.live.angle||0}]);
  for(const o of orbs) if(o.kind==='hollow') centers.push([o.x,o.y,null]);
  if(shield>0&&shieldKind==='conj') centers.push([player.px,player.py-0.25,null]);
  if(!centers.length||!distortCanvas) return;
  const dg=distortCanvas.getContext('2d'); if(!dg) return;
  dg.setTransform(1,0,0,1,0,0); dg.clearRect(0,0,distortCanvas.width,distortCanvas.height);
  dg.drawImage(canvas,0,0);
  const g=mainCtx; g.save();
  for(const [wx,wy,rift] of centers.slice(0,quality==='baixo'?1:2)){
    const cx=(wx-camX)*TILE+16, cy=(wy-camY)*TILE+14;
    const aspect=rift?rift.aspect:0.72, ang=rift?rift.angle:0;
    for(let ring=0;ring<2;ring++){
      const r=20+ring*14, slices=quality==='baixo'?8:10;
      for(let si=0;si<slices;si++){
        const a=si/slices*Math.PI*2+performance.now()/900*(ring+1);
        const sx=cx+Math.cos(a)*r, sy=cy+Math.sin(a)*r*aspect;
        const tx=-Math.sin(a)*(2.6-ring*0.55), ty=Math.cos(a)*(2.6-ring*0.55)*aspect;
        g.save(); g.beginPath(); g.arc(sx,sy,10-ring*1.6,0,7); g.clip();
        g.globalAlpha=0.72-ring*0.16;
        g.drawImage(distortCanvas,
          (sx-14)*RENDER_SCALE,(sy-14)*RENDER_SCALE,28*RENDER_SCALE,28*RENDER_SCALE,
          sx-14+tx,sy-14+ty,28,28);
        g.restore();
      }
    }
    // franjas de aberração cromática ao redor da fenda irregular
    g.globalCompositeOperation='lighter'; g.lineWidth=2;
    for(const [off,col] of [[-2.4,'rgba(255,40,90,0.5)'],[2.4,'rgba(60,220,255,0.5)']]){
      g.strokeStyle=col; g.beginPath();
      for(let i=0;i<=28;i++){const a=i/28*Math.PI*2;
        const rr=27+Math.sin(a*3+ang*4)*6+Math.cos(a*5-ang)*3;
        const x=cx+off+Math.cos(a+ang)*rr, y=cy+Math.sin(a+ang)*rr*aspect;
        i?g.lineTo(x,y):g.moveTo(x,y);}
      g.closePath(); g.stroke();
    }
    g.globalCompositeOperation='source-over';
    fluidStats.hollowDistortions++; fluidStats.hollowAberration++;
  }
  g.restore(); g.globalAlpha=1;
}

// ===== OBJETOS-ASSINATURA POR ELEMENTO (silhueta antes de cor/bloom) =====
function spawnLink(pts,opts={}){
  if(cinematicReplacing()) return null; // VIS: caminho de nós ligados por arcos
  if(!pts||pts.length<2) return null;
  if(links.length>=16) links.shift();
  const l={pts:pts.map(p=>[p[0],p[1]]),t:-(opts.delay??0),dur:opts.dur??0.9,
    seed:(opts.seed??currentCastSeed)>>>0,origin:effectOrigin};
  links.push(l); identityStats.links++; return l;
}
function chainLinks(tiles,ox,oy,opts={}){ // circuito na ordem da propagação SQM
  const sorted=tiles.slice().sort((a,b)=>(a[2]??0)-(b[2]??0));
  const step=Math.max(1,Math.floor(sorted.length/9));
  const pts=[[ox,oy]];
  for(let i=0;i<sorted.length;i+=step) pts.push([sorted[i][0],sorted[i][1]]);
  // mobs no campo viram nós do circuito (conexão mob->mob)
  const set=new Set(tiles.map(([x,y])=>x+','+y));
  for(const r of aliveMobs()) if(set.has(r.x+','+r.y)) pts.push([r.px,r.py-0.3]);
  return spawnLink(pts,opts);
}
function drawLinks(camX,camY){
  for(const l of links){
    if(l.t<0) continue;
    const p=Math.min(1,l.t/l.dur), reveal=easeOutCubic(Math.min(1,p*1.6));
    const alpha=Math.sin(Math.min(1,p)*Math.PI)*0.95+0.05;
    const total=l.pts.length-1, shown=Math.max(1,Math.floor(total*reveal));
    ctx.save(); ctx.lineCap='round'; ctx.lineJoin='round';
    ctx.globalCompositeOperation='lighter';
    for(let i=1;i<=shown;i++){
      const [ax,ay]=l.pts[i-1],[bx,by]=l.pts[i];
      const x0=(ax-camX)*TILE+16,y0=(ay-camY)*TILE+14;
      const x1=(bx-camX)*TILE+16,y1=(by-camY)*TILE+14;
      if(i%3===1){
        const u=(l.t*2.8+i*0.13)%1, x=x0+(x1-x0)*u, y=y0+(y1-y0)*u;
        ctx.strokeStyle='rgba(119,223,255,'+alpha+')'; ctx.lineWidth=1;
        ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x+6,y-7);
        ctx.lineTo(x+4,y-10); ctx.lineTo(x+12,y-15); ctx.stroke();
        ctx.fillStyle=ctx.strokeStyle; ctx.beginPath(); ctx.arc(x,y,2.5,0,7); ctx.fill();
      }
      // arco quebrado animado entre nós (não raio do céu, não barra)
      for(const [w,col,a] of [[3.6,'rgba(150,70,240,',0.4],[1.5,'rgba(230,248,255,',1]]){
        ctx.strokeStyle=col+(alpha*a)+')'; ctx.lineWidth=w; ctx.beginPath();
        const segs=5;
        for(let si=0;si<=segs;si++){ const f=si/segs;
          const off=(si===0||si===segs)?0:Math.sin(l.seed+i*7+si*2.4+l.t*34)*(3.5+((l.seed>>si)%3));
          const dx=x1-x0,dy=y1-y0,len=Math.hypot(dx,dy)||1;
          const x=x0+dx*f-dy/len*off, y=y0+dy*f+dx/len*off;
          si?ctx.lineTo(x,y):ctx.moveTo(x,y); }
        ctx.stroke();
      }
    }
    // nós: losangos limpos acendendo em sequência
    for(let i=0;i<=shown;i++){
      const [nx,ny]=l.pts[i];
      const cx=(nx-camX)*TILE+16, cy=(ny-camY)*TILE+14;
      const r=(i===0?5:4)*(1+0.25*Math.sin(l.t*16+i*2));
      ctx.fillStyle='rgba(255,255,255,'+alpha+')';
      ctx.beginPath(); ctx.moveTo(cx,cy-r); ctx.lineTo(cx+r*0.7,cy);
      ctx.lineTo(cx,cy+r); ctx.lineTo(cx-r*0.7,cy); ctx.closePath(); ctx.fill();
      ctx.strokeStyle='rgba(196,130,255,'+(alpha*0.9)+')'; ctx.lineWidth=1.4;
      ctx.beginPath(); ctx.arc(cx,cy,r*1.7,0,7); ctx.stroke();
    }
    ctx.restore();
  }
  ctx.globalAlpha=1;
}
function spawnHex(x,y,opts={}){
  if(cinematicReplacing()) return null; // SAN: geometria limpa convergindo
  if(hexes.length>=10) hexes.shift();
  const h={x,y,t:-(opts.delay??0),dur:opts.dur??0.9,r:opts.r??1.1,
    contract:opts.contract!==false,seed:(opts.seed??currentCastSeed)>>>0,origin:effectOrigin};
  hexes.push(h); identityStats.hexes++; return h;
}
function hexPath(cx,cy,r,rot){
  ctx.beginPath();
  for(let i=0;i<6;i++){ const a=rot+i*Math.PI/3;
    const x=cx+Math.cos(a)*r, y=cy+Math.sin(a)*r*0.82;
    i?ctx.lineTo(x,y):ctx.moveTo(x,y); }
  ctx.closePath();
}
function drawHexes(camX,camY){ // SAN: cruz-herói se formando + ecos (board Holy)
  for(const h of hexes){
    if(h.t<0) continue;
    const p=Math.min(1,h.t/h.dur);
    const cx=(h.x-camX)*TILE+16, cy=(h.y-camY)*TILE+12;
    const alpha=Math.sin(Math.min(1,p)*Math.PI);
    const form=easeOutCubic(Math.min(1,p*1.9));
    drawHolyCross(cx,cy,h.r*TILE*0.62,alpha,h.seed,h.t,form,{echoes:p>0.45});
  }
  ctx.globalAlpha=1;
}
function suckParticles(x,y,n,colors,shape='voidmote',radius=2.6){
  n=Math.max(2,Math.round(n*0.6));
  for(let i=0;i<n;i++){
    const a=Math.random()*Math.PI*2, d=radius*(0.55+Math.random()*0.65);
    spawnParticle({mode:'converge',x:x+Math.cos(a)*d,y:y+Math.sin(a)*d*0.8,
      sx:x+Math.cos(a)*d,sy:y+Math.sin(a)*d*0.8,
      mx:x+Math.cos(a+1.2)*d*0.55,my:y+Math.sin(a+1.2)*d*0.45,
      tx:x,ty:y,t:-Math.random()*0.08,dur:0.42+Math.random()*0.3,
      color:colors[i%colors.length],shape,size:1.7+Math.random()*1.7,prio:2});
    identityStats.sucked++;
  }
}
function spawnRift(x,y,opts={}){ // HOLLOW: uma fenda viva, forma muda a cada frame
  if(rifts.length>=6) rifts.shift();
  const r={x,y,t:-(opts.delay??0),dur:opts.dur??1.15,scale:opts.scale??1,
    elong:opts.elong??1.25,angle:opts.angle??(mulberry(currentCastSeed)()*Math.PI),
    mode:opts.mode||'rupture',vx:opts.vx??0,vy:opts.vy??0,
    follow:!!opts.follow,seed:(opts.seed??currentCastSeed)>>>0,origin:effectOrigin,
    live:{aspect:0.7,angle:0,skew:0,radius:0,phase:0}};
  r.cinematic=cinematicReplacing();
  rifts.push(r); identityStats.rifts++; return r;
}
function riftShapeAt(r,time){ // parâmetros vivos: nunca dois frames iguais
  const p=Math.min(1,Math.max(0,r.t/r.dur));
  const open=easeOutBack(Math.min(1,p*2.6));
  const collapse=p>0.78?Math.max(0.04,1-(p-0.78)/0.22):1; // implosão, não fade de PNG
  const wob=fbm(time*1.7,r.seed%61,r.seed);
  const aspectBase=r.mode==='rupture'?0.20:r.mode==='tear'?0.26:r.mode==='field'?0.72:0.52;
  return {p,open,collapse,
    aspect:aspectBase+0.20*fbm(time*1.3+9,r.seed%47,r.seed^77),
    angle:r.angle+Math.sin(time*1.9+r.seed%13)*0.34+(wob-0.5)*0.5,
    skew:(fbm(time*2.2,r.seed%31,r.seed^131)-0.5)*0.85,
    radius:26*r.scale*r.elong*Math.max(0.03,open*collapse)*(0.9+0.22*wob)};
}
function drawRiftShape(cx,cy,shape,seed,time,alpha=1){
  // massa preta irregular desenhada por ruído a cada frame (não sprite estático)
  const pts=[];
  for(let i=0;i<26;i++){
    const a=i/26*Math.PI*2;
    const n=fbm(Math.cos(a)*1.6+time*1.15,Math.sin(a)*1.6-time*0.9,seed);
    const rr=shape.radius*(0.62+0.62*n);
    pts.push([Math.cos(a)*rr,Math.sin(a)*rr*shape.aspect]);
  }
  const trace=(ox,oy)=>{
    ctx.beginPath();
    pts.forEach(([x,y],i)=>{
      const rx=x*Math.cos(shape.angle)-y*Math.sin(shape.angle)+y*shape.skew;
      const ry=x*Math.sin(shape.angle)+y*Math.cos(shape.angle);
      i?ctx.lineTo(cx+ox+rx,cy+oy+ry):ctx.moveTo(cx+ox+rx,cy+oy+ry);
    });
    ctx.closePath();
  };
  ctx.save(); ctx.globalAlpha=alpha;
  // aberração cromática ANIMADA nas bordas (deslocamento oscila com o tempo)
  const ab=1.6+1.5*Math.sin(time*7+seed%9);
  ctx.globalCompositeOperation='lighter'; ctx.lineWidth=2;
  ctx.strokeStyle='rgba(255,40,90,0.55)'; trace(-ab,0); ctx.stroke();
  ctx.strokeStyle='rgba(60,220,255,0.55)'; trace(ab,0); ctx.stroke();
  ctx.globalCompositeOperation='source-over';
  trace(0,0);
  const g=ctx.createRadialGradient(cx,cy,1,cx,cy,shape.radius*1.15);
  g.addColorStop(0,'#000000'); g.addColorStop(0.55,'#07030f');
  g.addColorStop(0.85,'#1c0f38'); g.addColorStop(1,'rgba(20,8,44,0.25)');
  ctx.fillStyle=g; ctx.fill();
  ctx.clip();
  // ferro líquido: reflexos especulares roxos/brancos escorrendo dentro da massa
  ctx.globalCompositeOperation='lighter';
  for(let i=0;i<5;i++){
    const yy=cy-shape.radius*0.7+((time*34+i*shape.radius*0.42+seed%23)%(shape.radius*1.5));
    ctx.strokeStyle=i%2?'rgba(230,220,255,0.75)':'rgba(150,110,255,0.8)';
    ctx.lineWidth=i%2?1.4:2.6; ctx.beginPath();
    for(let si=0;si<=8;si++){ const f=si/8;
      const x=cx-shape.radius+shape.radius*2*f;
      const y=yy+Math.sin(f*7+time*5+i*2.1)*shape.radius*0.13;
      si?ctx.lineTo(x,y):ctx.moveTo(x,y); }
    ctx.stroke();
  }
  // vórtice interno girando para dentro
  ctx.strokeStyle='rgba(183,156,255,0.65)'; ctx.lineWidth=1.8;
  for(let arm=0;arm<3;arm++){
    ctx.beginPath();
    for(let si=0;si<=14;si++){ const f=si/14;
      const a=arm*2.1-time*6.5+f*4.4, rr=shape.radius*0.85*(1-f*0.85);
      const x=cx+Math.cos(a)*rr, y=cy+Math.sin(a)*rr*shape.aspect;
      si?ctx.lineTo(x,y):ctx.moveTo(x,y); }
    ctx.stroke();
  }
  ctx.restore();
  ctx.globalAlpha=1;
}
// Reflexo anamórfico horizontal, limitado à camada de magia.
function hollowLens(x,y,r,a){
  if(r<4||a<=0.01) return;
  ctx.save(); ctx.translate(x,y); ctx.globalCompositeOperation='lighter';
  ctx.globalAlpha=Math.min(1,a);
  const w=Math.min(188,r*5);
  const band=ctx.createLinearGradient(-w,0,w,0);
  for(const [u,c] of [[0,'#485aff00'],[0.32,'#676aff77'],[0.48,'#efbaff'],
      [0.5,'#ffffff'],[0.54,'#cecfff'],[0.77,'#944bff66'],[1,'#ed41fe00']])
    band.addColorStop(u,c);
  ctx.fillStyle=band;
  for(const [h,k] of [[5,0.13],[1.6,0.45],[0.65,1]]){
    ctx.globalAlpha=Math.min(1,a*k); ctx.beginPath();
    ctx.ellipse(0,0,w,h,0,0,Math.PI*2); ctx.fill();
  }
  ctx.globalAlpha=Math.min(1,a*0.38);
  ctx.fillStyle='#9281ff';
  for(const f of [-0.68,0.43,0.76]){
    ctx.beginPath(); ctx.ellipse(w*f,0,1.6,3.4,0,0,7); ctx.fill();
  }
  ctx.restore();
}
function drawRifts(camX,camY){
  for(const r of rifts){
    if(r.t<0) continue;
    const wx=r.follow?player.px:r.x, wy=r.follow?player.py-0.25:r.y;
    const cx=(wx-camX)*TILE+16, cy=(wy-camY)*TILE+14;
    const shape=riftShapeAt(r,gameTime+r.seed%17);
    r.live={aspect:shape.aspect,angle:shape.angle,skew:shape.skew,
      radius:shape.radius,phase:shape.p};
    if(r.cinematic) continue; // the refraction still uses the evolving silhouette
    drawRiftShape(cx,cy,shape,r.seed,gameTime+r.seed%17,0.97);
    hollowLens(cx,cy-shape.radius*0.22,shape.radius,Math.sin(Math.PI*shape.p));
  }
}
function spawnSerpent(pts,opts={}){
  if(cinematicReplacing()) return null; // FLAM: corpo de línguas seguindo um caminho vivo
  if(!pts||pts.length<2) return null;
  if(serpents.length>=10) serpents.shift();
  const sp={pts:pts.map(p=>[p[0],p[1]]),t:-(opts.delay??0),dur:opts.dur??1.05,
    size:opts.size??1,seed:(opts.seed??currentCastSeed)>>>0,origin:effectOrigin};
  serpents.push(sp); identityStats.serpents++; return sp;
}
function drawSerpents(camX,camY){
  for(const sp of serpents){
    if(sp.t<0) continue;
    const p=Math.min(1,sp.t/sp.dur);
    const reveal=easeOutCubic(Math.min(1,p*1.7));
    const alpha=Math.sin(Math.min(1,p)*Math.PI);
    const n=sp.pts.length;
    for(let i=0;i<n;i++){
      const f=i/(n-1); if(f>reveal) break;
      const [wx,wy]=sp.pts[i];
      const wig=Math.sin(gameTime*13+i*1.35+sp.seed%11)*0.09*(0.3+f);
      const cx=(wx+wig-camX)*TILE+16, cy=(wy-camY)*TILE+24;
      const head=i===Math.floor((n-1)*reveal);
      const h=(head?52:30+26*f)*sp.size*(0.75+0.45*alpha);
      drawProceduralFlame(cx,cy,(head?17:11+7*f)*sp.size,h,
        (sp.seed^Math.imul(i+3,2654435761)^Math.floor(gameTime*11)*97)>>>0,alpha*0.95);
      fluidStats.fireTongues++;
      if(head){ // olho da criatura: cabeça legível em silhueta
        ctx.save(); ctx.fillStyle='#fff7d6';
        ctx.beginPath(); ctx.arc(cx+3*sp.size,cy-h*0.72,2.2*sp.size,0,7); ctx.fill();
        ctx.fillStyle='#2a0d02';
        ctx.beginPath(); ctx.arc(cx+3.6*sp.size,cy-h*0.72,1.1*sp.size,0,7); ctx.fill();
        ctx.restore(); }
    }
  }
}

// ===== MANIFESTAÇÕES DISTINTAS POR ARQUÉTIPO (família != objeto único) =====
function spawnManifest(type,x,y,opts={}){
  if(manifests.length>=28) manifests.shift();
  const m={type,x,y,t:-(opts.delay??0),dur:opts.dur??1.15,scale:opts.scale??1,
    dx:opts.dx??0,dy:opts.dy??0,variant:opts.variant??0,
    style:opts.style??(typeof KNIGHT!=='undefined'?KNIGHT.mastery:null),
    weapon:opts.weapon??(typeof KNIGHT!=='undefined'?KNIGHT.weapon:null),
    enchant:opts.enchant??(typeof KNIGHT!=='undefined'&&KNIGHT.iceOn),
    gran:!!opts.gran,targets:opts.targets??null,absorbed:opts.absorbed??0,
    seed:(opts.seed??currentCastSeed)>>>0,origin:effectOrigin};
  if(!cinematicReplacing()) manifests.push(m);
  manifestationStats.spawned[type]=(manifestationStats.spawned[type]||0)+1;
  return m;
}
// ===== PIPELINE DE GELO DO KNIGHT (referência: erupção de cristais) =====
// Material único do gelo da Vanguarda, aplicado onde couber: lâminas/shards
// facetados (face escura/média/clara), gradiente interno translúcido
// azul-gelo -> branco no núcleo, rim luminoso na silhueta, ponta afiada,
// fragmentos + névoa fria + faíscas na base. Variação por seed: vizinhos
// nunca idênticos, nenhum sqm desenhado. Desenha na camada fx (bloom só
// magia); o shader WebGL do bloom ganha passe de refração/brilho interno
// só nos pixels azul-gelo, com fallback Canvas2D equivalente.
// Performance: contagem por qualidade/origem ('other' simplifica), modo
// fast (facetas chapadas, sem gradiente) p/ tileFx e shards pequenos.
const ICE_STATS={shards:0,eruptions:0,rings:0,mist:0,sparks:0,peakShards:0,frameShards:0,skipped:0};
function iceFrameBudget(){ const q=(typeof quality!=='undefined')?quality:'alto';
  return q==='alto'?260:q==='medio'?180:110; }
function iceCountScale(origin){
  const q=(typeof quality!=='undefined')?quality:'alto';
  let s=q==='alto'?1:q==='medio'?0.72:0.48;
  if(origin==='other') s*=0.5;
  return s;
}
// crescimento: sobe rápido com overshoot leve, assenta, racha/derrete no fim
function iceGrow(p,lag=0,hold=false){
  const lp=Math.max(0,Math.min(1,(p-lag)/Math.max(0.05,1-lag)));
  if(lp<=0) return 0;
  let g=easeOutBack(Math.min(1,lp*2.6)); // erupção: quase tudo nos primeiros 40%
  if(!hold&&lp>0.74) g*=1-(lp-0.74)/0.26*0.42; // derrete/encolhe sumindo
  return Math.max(0,g);
}
function iceRng(seed){ return mulberry((seed>>>0)||1); }
// UMA lâmina de cristal: base (x,y), comprimento len na direção angle
// (-PI/2 = pra cima), meia-largura wid. Facetas com gradiente interno.
function drawIceShard(x,y,len,wid,angle,alpha,seed,opts={}){
  if(len<2||alpha<=0.01) return;
  // orçamento de shards/frame: decoração (fast) corta primeiro; lâmina
  // herói (erupção/impacto/ultimate) sempre desenha
  if(opts.fast&&ICE_STATS.frameShards>=iceFrameBudget()){ ICE_STATS.skipped++; return; }
  alpha=Math.min(1,alpha);
  const rng=iceRng(seed);
  const dx=Math.cos(angle), dy=Math.sin(angle), px=-dy, py=dx;
  const tipOff=(rng()-0.5)*wid*0.55, asym=0.82+rng()*0.36;
  const B=[x,y];
  const tip=[x+dx*len+px*tipOff, y+dy*len+py*tipOff];
  const iTip=[x+dx*len*0.80+px*tipOff*0.6, y+dy*len*0.80+py*tipOff*0.6];
  const BL=[x-px*wid, y-py*wid], BR=[x+px*wid*asym, y+py*wid*asym];
  const ML=[x+dx*len*0.40-px*wid*0.60, y+dy*len*0.40-py*wid*0.60];
  const MR=[x+dx*len*0.40+px*wid*0.60*asym, y+dy*len*0.40+py*wid*0.60*asym];
  const CL=[x+dx*len*0.15-px*wid*0.30, y+dy*len*0.15-py*wid*0.30];
  const CR=[x+dx*len*0.15+px*wid*0.30*asym, y+dy*len*0.15+py*wid*0.30*asym];
  const CB=[x+dx*len*0.04, y+dy*len*0.04];
  const poly=(pts,fill)=>{ ctx.beginPath(); pts.forEach(([qx,qy],i)=>i?ctx.lineTo(qx,qy):ctx.moveTo(qx,qy));
    ctx.closePath(); ctx.fillStyle=fill; ctx.fill(); };
  ctx.save();
  ctx.lineJoin='round';
  if(opts.fast){ // facetas chapadas translúcidas (tileFx/shard pequeno)
    poly([BL,ML,iTip,CL],'rgba(46,110,175,'+(alpha*0.82)+')');
    poly([BR,CR,iTip,MR],'rgba(110,185,235,'+(alpha*0.80)+')');
    poly([CL,iTip,CR,CB],'rgba(205,242,255,'+(alpha*0.88)+')');
    poly([ML,tip,iTip],'rgba(160,220,250,'+(alpha*0.85)+')');
    poly([MR,iTip,tip],'rgba(235,250,255,'+(alpha*0.90)+')');
  } else {
    const grad=(stops)=>{ const g=ctx.createLinearGradient(B[0],B[1],tip[0],tip[1]);
      for(const [o,c] of stops) g.addColorStop(o,c.replace('A',String(alpha))); return g; };
    // face escura (sombra interna), média, núcleo branco translúcido, pontas
    poly([BL,ML,iTip,CL],grad([[0,'rgba(24,72,128,A)'],[0.55,'rgba(52,125,190,A)'],[1,'rgba(140,210,248,A)']]));
    poly([BR,CR,iTip,MR],grad([[0,'rgba(70,150,215,A)'],[0.55,'rgba(130,205,250,A)'],[1,'rgba(225,248,255,A)']]));
    poly([CL,iTip,CR,CB],grad([[0,'rgba(190,238,255,A)'],[0.45,'rgba(240,253,255,A)'],[1,'rgba(255,255,255,A)']]));
    poly([ML,tip,iTip],grad([[0,'rgba(120,200,245,A)'],[1,'rgba(240,253,255,A)']]));
    poly([MR,iTip,tip],grad([[0,'rgba(200,240,255,A)'],[1,'rgba(255,255,255,A)']]));
    // brilho interno (núcleo luminoso da referência), contido
    if(opts.glow!==false&&len>26){
      ctx.globalCompositeOperation='lighter';
      const gx=x+dx*len*0.34, gy=y+dy*len*0.34, gr=Math.max(8,wid*2.1);
      const rg=ctx.createRadialGradient(gx,gy,1,gx,gy,gr);
      rg.addColorStop(0,'rgba(220,248,255,'+(alpha*0.34)+')');
      rg.addColorStop(1,'rgba(120,205,255,0)');
      ctx.fillStyle=rg; ctx.beginPath(); ctx.arc(gx,gy,gr,0,7); ctx.fill();
      ctx.globalCompositeOperation='source-over';
    }
    // veios internos: linhas de fratura subindo pela lâmina
    ctx.strokeStyle='rgba(255,255,255,'+(alpha*0.5)+')'; ctx.lineWidth=Math.max(0.7,wid*0.10);
    const veins=2+((rng()*2)|0);
    for(let i=0;i<veins;i++){
      const off=(rng()-0.5)*wid*0.9, sway=(rng()-0.5)*wid*0.7;
      ctx.beginPath();
      ctx.moveTo(x+px*off+dx*len*0.08, y+py*off+dy*len*0.08);
      ctx.quadraticCurveTo(x+px*(off+sway)+dx*len*0.45, y+py*(off+sway)+dy*len*0.45,
        x+px*tipOff*0.7+dx*len*(0.68+rng()*0.2), y+py*tipOff*0.7+dy*len*(0.68+rng()*0.2));
      ctx.stroke();
    }
  }
  // rim luminoso: silhueta + aresta interna (leitura mesmo sem bloom)
  ctx.strokeStyle='rgba(255,255,255,'+(alpha*0.95)+')';
  ctx.lineWidth=Math.max(0.9,Math.min(2.2,wid*0.20));
  ctx.beginPath(); ctx.moveTo(BL[0],BL[1]); ctx.lineTo(ML[0],ML[1]);
  ctx.lineTo(tip[0],tip[1]); ctx.lineTo(MR[0],MR[1]); ctx.lineTo(BR[0],BR[1]); ctx.stroke();
  ctx.strokeStyle='rgba(230,250,255,'+(alpha*0.65)+')'; ctx.lineWidth=Math.max(0.7,wid*0.12);
  ctx.beginPath(); ctx.moveTo(ML[0],ML[1]); ctx.lineTo(iTip[0],iTip[1]); ctx.lineTo(MR[0],MR[1]); ctx.stroke();
  if(!opts.fast&&len>24){
    ctx.save(); ctx.translate(x,y); ctx.rotate(angle);
    ctx.strokeStyle='rgba(228,255,255,'+alpha*0.85+')'; ctx.lineWidth=0.8;
    ctx.beginPath();
    for(let i=0;i<3;i++){
      const u=len*(0.28+i*0.15);
      ctx.moveTo(u,-wid*0.18); ctx.lineTo(u+len*0.09,wid*0.08);
      ctx.lineTo(u+len*0.15,wid*0.04);
    }
    ctx.stroke(); ctx.restore();
  }
  if(opts.crack>0){ // rachadura antes de romper/derreter
    ctx.strokeStyle='rgba(255,255,255,'+(alpha*Math.min(1,opts.crack)*0.95)+')';
    ctx.lineWidth=1.3;
    for(let i=0;i<3;i++){ const f=0.25+i*0.22, bx=x+dx*len*f, by=y+dy*len*f;
      ctx.beginPath(); ctx.moveTo(bx-px*wid*0.5,by-py*wid*0.5);
      ctx.lineTo(bx+px*(rng()-0.5)*wid,by+py*(rng()-0.5)*wid);
      ctx.lineTo(bx+px*wid*0.5,by+py*wid*0.5); ctx.stroke(); }
  }
  ctx.restore();
  ICE_STATS.shards++; ICE_STATS.frameShards++;
  if(ICE_STATS.frameShards>ICE_STATS.peakShards) ICE_STATS.peakShards=ICE_STATS.frameShards;
}
function drawIceMist(x,y,rx,alpha,seed,t=0){
  if(alpha<=0.01) return;
  const rng=iceRng(seed^0x51ab);
  ctx.save(); ctx.globalCompositeOperation='lighter';
  for(let i=0;i<3;i++){
    const ox=(rng()-0.5)*rx*1.1+Math.sin(t*1.3+i*2.1+seed%7)*rx*0.10;
    const oy=(rng()-0.5)*rx*0.22, r=rx*(0.55+rng()*0.5);
    const g=ctx.createRadialGradient(x+ox,y+oy,1,x+ox,y+oy,r);
    g.addColorStop(0,'rgba(205,240,255,'+(alpha*0.20)+')');
    g.addColorStop(0.6,'rgba(150,215,250,'+(alpha*0.10)+')');
    g.addColorStop(1,'rgba(120,200,255,0)');
    ctx.fillStyle=g; ctx.beginPath(); ctx.ellipse(x+ox,y+oy,r,r*0.36,0,0,7); ctx.fill();
  }
  ctx.restore(); ICE_STATS.mist++;
}
function drawIceSparks(cx,cy,radius,alpha,seed,t,n=10){
  if(alpha<=0.01) return;
  const rng=iceRng(seed^0x9e37);
  ctx.save(); ctx.globalCompositeOperation='lighter'; ctx.fillStyle='#ffffff';
  for(let i=0;i<n;i++){
    const a=rng()*Math.PI*2, rr=radius*(0.25+rng()*0.85);
    const ph=(t*(0.35+rng()*0.5)+rng())%1; // faísca sobe e apaga, determinística
    const x=cx+Math.cos(a)*rr+Math.sin(t*2+i)*2, y=cy+Math.sin(a)*rr*0.42-ph*radius*0.85;
    const s=(1-ph)*(1.1+rng()*1.7);
    ctx.globalAlpha=alpha*(1-ph)*0.95;
    ctx.beginPath(); ctx.moveTo(x,y-s*2.1); ctx.lineTo(x+s,y); ctx.lineTo(x,y+s*2.1);
    ctx.lineTo(x-s,y); ctx.closePath(); ctx.fill();
  }
  ctx.restore(); ctx.globalAlpha=1; ICE_STATS.sparks+=n;
}
function drawIceFragments(x,y,spread,alpha,seed,n,scale=1){
  const rng=iceRng(seed^0x27d4);
  for(let i=0;i<n;i++){
    const fx=x+(rng()-0.5)*spread*2, fy=y+(rng()-0.5)*spread*0.42;
    const len=(5+rng()*8)*scale;
    drawIceShard(fx,fy,len,len*0.34,-Math.PI/2+(rng()-0.5)*1.7,alpha*(0.75+rng()*0.25),
      (seed^Math.imul(i+11,2654435761))>>>0,{fast:true,glow:false});
  }
}
// ERUPÇÃO (referência): leque de lâminas saindo do chão, heróis diagonais
// longos, núcleo branco, fragmentos/névoa/faíscas na base. p = progresso.
function drawIceEruption(cx,cy,scale,alpha,seed,p,opts={}){
  const cs=iceCountScale(opts.origin);
  const n=Math.max(5,Math.round((opts.n??13)*cs));
  const rng=iceRng(seed);
  const shards=[];
  for(let i=0;i<n;i++){
    const f=n===1?0:(i/(n-1))*2-1; // -1..1 no leque
    const spread=f*(opts.spread??1.12)+(rng()-0.5)*0.16;
    const hero=Math.abs(Math.abs(f)-0.55)<0.18?1.28:1; // diagonais longas da referência
    const len=(opts.len??62)*scale*hero*(1-Math.abs(f)*0.34)*(0.72+rng()*0.5);
    shards.push({bx:cx+f*(opts.baseSpread??30)*scale+(rng()-0.5)*10*scale,
      by:cy+Math.abs(f)*4*scale+(rng()-0.5)*5*scale,
      len,wid:len*(0.15+rng()*0.07),angle:-Math.PI/2+spread,
      lag:Math.abs(f)*0.14+rng()*0.07,seed:(seed^Math.imul(i+3,2246822519))>>>0});
  }
  shards.sort((a,b)=>a.by-b.by); // trás -> frente
  drawIceMist(cx,cy+3*scale,52*scale,alpha,seed,opts.t??p*2);
  let drawn=0;
  for(const s of shards){
    const g=iceGrow(p,s.lag,opts.hold);
    if(g<=0.02) continue;
    drawIceShard(s.bx,s.by,s.len*g,s.wid*Math.min(1,g+0.25),s.angle,alpha,s.seed,
      {crack:opts.crack??(p>0.78?(p-0.78)/0.22:0),fast:!!opts.fast});
    drawn++;
  }
  // núcleo branco brilhante na base (coração da erupção)
  ctx.save(); ctx.globalCompositeOperation='lighter';
  const coreA=alpha*Math.min(1,iceGrow(p,0,opts.hold)+0.15);
  const cg=ctx.createRadialGradient(cx,cy-6*scale,1,cx,cy-6*scale,34*scale);
  cg.addColorStop(0,'rgba(255,255,255,'+(coreA*0.55)+')');
  cg.addColorStop(0.45,'rgba(190,238,255,'+(coreA*0.28)+')');
  cg.addColorStop(1,'rgba(120,205,255,0)');
  ctx.fillStyle=cg; ctx.beginPath(); ctx.ellipse(cx,cy-4*scale,38*scale,22*scale,0,0,7); ctx.fill();
  ctx.restore();
  drawIceFragments(cx,cy+4*scale,40*scale,alpha,seed,Math.round(9*cs),scale);
  drawIceSparks(cx,cy-14*scale,44*scale,alpha,seed,opts.t??p*2,Math.round(11*cs));
  ICE_STATS.eruptions++;
  return drawn;
}
// ANEL de dentes de gelo subindo ao redor (Onda/Presença): onda viaja pelo anel
function drawIceRing(cx,cy,R,alpha,seed,p,opts={}){
  const cs=iceCountScale(opts.origin);
  const n=Math.max(7,Math.round((opts.n??18)*cs));
  const rng=iceRng(seed^0x1656);
  const teeth=[];
  for(let i=0;i<n;i++){
    const a=i/n*Math.PI*2+(opts.rot??0);
    teeth.push({a,bx:cx+Math.cos(a)*R,by:cy+Math.sin(a)*R*0.8,
      front:Math.sin(a)*0.5+0.5,seed:(seed^Math.imul(i+7,3266489917))>>>0,r:rng()});
  }
  teeth.sort((u,v)=>u.by-v.by);
  drawIceMist(cx,cy+R*0.72,R*0.9,alpha*0.8,seed,opts.t??p*2);
  let drawn=0;
  for(const th of teeth){
    const lag=((th.a%(Math.PI*2))/(Math.PI*2))*0.22; // cristalização viajando
    const g=iceGrow(p,lag,opts.hold);
    if(g<=0.02) continue;
    const len=(opts.len??30)*(0.62+th.front*0.55)*(0.75+th.r*0.5)*g;
    drawIceShard(th.bx,th.by,len,len*0.20,-Math.PI/2+Math.cos(th.a)*0.52,
      alpha*(0.72+th.front*0.28),th.seed,{fast:!!opts.fast,
        crack:p>0.8?(p-0.8)/0.2:0});
    drawn++;
  }
  drawIceSparks(cx,cy,R*0.9,alpha*0.8,seed,opts.t??p*2,Math.round(8*cs));
  ICE_STATS.rings++;
  return drawn;
}
// LEQUE frontal de lâminas (Impacto): bases escalonadas na direção do golpe
function drawIceFan(cx,cy,ang,alpha,seed,p,scale=1,opts={}){
  const cs=iceCountScale(opts.origin);
  const n=Math.max(5,Math.round((opts.n??9)*cs));
  const rng=iceRng(seed^0x85eb);
  const dx=Math.cos(ang), dy=Math.sin(ang);
  drawIceMist(cx+dx*22*scale,cy+dy*14*scale,40*scale,alpha,seed,opts.t??p*2);
  let drawn=0;
  const items=[];
  for(let i=0;i<n;i++){
    const f=n===1?0:(i/(n-1))*2-1;
    items.push({f,bx:cx+dx*(6+Math.abs(f)*10)*scale-dy*f*16*scale+(rng()-0.5)*6,
      by:cy+dy*(6+Math.abs(f)*8)*scale+dx*f*11*scale+8*scale,
      len:(opts.len??58)*scale*(1-Math.abs(f)*0.30)*(0.75+rng()*0.45),
      angle:ang+f*0.52+(rng()-0.5)*0.12,lag:Math.abs(f)*0.10+rng()*0.06,
      seed:(seed^Math.imul(i+5,668265263))>>>0});
  }
  items.sort((a,b)=>a.by-b.by);
  for(const s of items){
    const g=iceGrow(p,s.lag,opts.hold);
    if(g<=0.02) continue;
    drawIceShard(s.bx,s.by,s.len*g,s.len*0.17*g,s.angle,alpha,s.seed,
      {crack:p>0.78?(p-0.78)/0.22:0});
    drawn++;
  }
  drawIceFragments(cx+dx*30*scale,cy+dy*18*scale+8*scale,34*scale,alpha,seed,Math.round(8*cs),scale);
  drawIceSparks(cx+dx*26*scale,cy+dy*14*scale,36*scale,alpha,seed,opts.t??p*2,Math.round(9*cs));
  return drawn;
}
// ELO de corrente cristalina (Correntes): anel facetado com espinhos
function drawIceChainLink(x,y,angle,size,alpha,seed){
  const rng=iceRng(seed);
  ctx.save(); ctx.translate(x,y); ctx.rotate(angle);
  const g=ctx.createLinearGradient(-size,0,size,0);
  g.addColorStop(0,'rgba(52,125,190,'+alpha+')');
  g.addColorStop(0.5,'rgba(225,248,255,'+alpha+')');
  g.addColorStop(1,'rgba(90,170,230,'+alpha+')');
  ctx.strokeStyle=g; ctx.lineWidth=Math.max(2.2,size*0.34); ctx.lineJoin='round';
  ctx.beginPath(); ctx.ellipse(0,0,size,size*0.62,0,0,7); ctx.stroke();
  ctx.strokeStyle='rgba(255,255,255,'+(alpha*0.9)+')'; ctx.lineWidth=1.1;
  ctx.beginPath(); ctx.ellipse(0,-size*0.10,size*0.92,size*0.54,0,Math.PI*1.05,Math.PI*1.95); ctx.stroke();
  ctx.restore();
  // espinhos de cristal nas junções do elo
  drawIceShard(x-size*0.9,y+size*0.3,size*0.85,size*0.20,-Math.PI/2-0.5,alpha,seed^0x1111,{fast:true,glow:false});
  drawIceShard(x+size*0.9,y+size*0.3,size*(0.7+rng()*0.3),size*0.18,-Math.PI/2+0.5,alpha,seed^0x2222,{fast:true,glow:false});
}

// ===== LINGUAGEM DOS BOARDS (mago + knight, 2026-12-15) =====
// SAN: cruz-herói que SE FORMA (vertical cresce, depois horizontal abre),
// lente anelar na origem, ecos menores inclinados. Nunca "+" chapado repetido.
function drawHolyCross(cx,cy,size,alpha,seed,t,formP=1,opts={}){
  const v=Math.max(0,Math.min(1,formP*1.6));           // braço vertical primeiro
  const h=Math.max(0,Math.min(1,(formP-0.32)/0.55));  // horizontal abre depois
  const breathe=1+0.05*Math.sin(t*5.2+seed%7);
  const H=size*1.55*breathe, W=size*1.05*breathe, th=Math.max(2.2,size*0.20);
  ctx.save(); ctx.globalCompositeOperation='lighter'; ctx.lineCap='round';
  if(opts.lens!==false){ // lente anelar em pé atrás da cruz
    ctx.strokeStyle='rgba(255,220,110,'+(alpha*0.75)+')'; ctx.lineWidth=1.8;
    ctx.beginPath(); ctx.ellipse(cx,cy,size*0.52*breathe,size*0.86*breathe,0,0,7); ctx.stroke();
    ctx.strokeStyle='rgba(255,255,255,'+(alpha*0.5)+')'; ctx.lineWidth=1.1;
    ctx.beginPath(); ctx.ellipse(cx,cy,size*0.40*breathe,size*0.70*breathe,0,0,7); ctx.stroke();
  }
  const arm=(x0,y0,x1,y1,w)=>{
    for(const [ww,col] of [[w*2.1,'rgba(255,190,60,'],[w*1.25,'rgba(255,220,110,'],[w*0.55,'rgba(255,255,255,']]){
      ctx.strokeStyle=col+(alpha*(ww===w*2.1?0.35:0.96))+')'; ctx.lineWidth=ww;
      ctx.beginPath(); ctx.moveTo(x0,y0); ctx.lineTo(x1,y1); ctx.stroke(); } };
  if(v>0) arm(cx,cy-H*0.5*v,cx,cy+H*0.5*v,th);
  if(h>0) arm(cx-W*0.5*h,cy-H*0.14,cx+W*0.5*h,cy-H*0.14,th*0.92);
  if(opts.echoes){ // ecos menores transparentes, levemente inclinados
    for(let i=0;i<3;i++){ const a=t*0.9+i*2.09+seed%5;
      const ex=cx+Math.cos(a)*size*1.05, ey=cy+Math.sin(a)*size*0.8;
      ctx.save(); ctx.translate(ex,ey); ctx.rotate(Math.sin(a)*0.35);
      ctx.strokeStyle='rgba(255,230,150,'+(alpha*0.5)+')'; ctx.lineWidth=2;
      ctx.beginPath(); ctx.moveTo(0,-size*0.34); ctx.lineTo(0,size*0.34);
      ctx.moveTo(-size*0.22,-size*0.08); ctx.lineTo(size*0.22,-size*0.08); ctx.stroke();
      ctx.restore(); } }
  ctx.restore();
}
// HOLLOW: núcleo irregular + anel de acreção inclinado mudando de ângulo +
// fitas torcidas + detritos orbitando e CAINDO pra dentro + sombra que aperta.
// Partícula sempre sugada pra dentro; nunca círculo perfeito nem explosão.
function drawHollowCore(cx,cy,R,alpha,seed,t,opts={}){
  if(R>12) hollowLens(cx,cy-R*0.42,R,alpha*(0.75+0.25*Math.sin(t*12)));
  const collapse=opts.collapse??0; // 0 aberto -> 1 colapsado
  const rr=R*(1-collapse*0.82)*(1+0.05*Math.sin(t*6.3+seed%9));
  ctx.save();
  // sombra oval irregular apertando no chão (chão reagindo)
  ctx.fillStyle='rgba(2,0,8,'+(alpha*0.55)+')';
  ctx.beginPath(); ctx.ellipse(cx,cy+rr*1.15,rr*1.5*(1-collapse*0.4),rr*0.42,0.12*Math.sin(t*2.1),0,7); ctx.fill();
  // fitas torcidas saindo do anel e puxadas de volta
  ctx.globalCompositeOperation='lighter'; ctx.lineCap='round';
  for(let i=0;i<3;i++){
    const a0=t*(1.4+i*0.35)*(i%2?-1:1)+i*2.1+seed%7;
    ctx.strokeStyle=i?'rgba(150,110,255,'+(alpha*0.75)+')':'rgba(230,220,255,'+(alpha*0.85)+')';
    ctx.lineWidth=2.2-i*0.4; ctx.beginPath();
    for(let si=0;si<=12;si++){ const f=si/12;
      const a=a0+f*2.6, rad=rr*(1.15+Math.sin(f*Math.PI)*0.95-collapse*0.5);
      const x=cx+Math.cos(a)*rad, y=cy+Math.sin(a)*rad*0.55;
      si?ctx.lineTo(x,y):ctx.moveTo(x,y); }
    ctx.stroke(); }
  // detritos orbitando em elipses e caindo pra dentro (determinístico)
  const rng=mulberry((seed^0x51ab)>>>0);
  for(let i=0;i<9;i++){
    const sp=0.55+rng()*0.8, ph=rng(), tilt=(rng()-0.5)*0.9, sz=2+rng()*3.4;
    const fall=((t*sp+ph)%1);                    // 0 longe -> 1 dentro
    const rad=rr*(2.1-fall*1.55)*(1-collapse*0.35);
    const a=ph*6.28+t*(1.1+sp)*(i%2?-1:1);
    const x=cx+Math.cos(a)*rad, y=cy+Math.sin(a)*rad*(0.42+tilt*0.2);
    ctx.save(); ctx.translate(x,y); ctx.rotate(a*2+t*3);
    ctx.fillStyle='rgba(10,6,24,'+(alpha*(0.55+fall*0.45))+')';
    ctx.beginPath(); ctx.moveTo(-sz,sz*0.6); ctx.lineTo(sz*0.3,-sz); ctx.lineTo(sz,sz*0.5);
    ctx.lineTo(-sz*0.2,sz*0.9); ctx.closePath(); ctx.fill();
    ctx.strokeStyle='rgba(183,156,255,'+(alpha*0.9)+')'; ctx.lineWidth=1; ctx.stroke();
    ctx.restore(); }
  // anel de acreção inclinado, ângulo vivo, mais brilhante de um lado
  const tiltA=0.32+0.30*Math.sin(t*1.7+seed%11);
  for(const [mul,w,col] of [[1.55,3.2,'rgba(120,80,240,'],[1.38,2.0,'rgba(183,156,255,'],[1.24,1.2,'rgba(255,255,255,']]){
    ctx.strokeStyle=col+(alpha*0.92)+')'; ctx.lineWidth=w; ctx.beginPath();
    for(let si=0;si<=36;si++){ const a=si/36*Math.PI*2;
      const bright=0.45+0.55*Math.max(0,Math.cos(a-t*2.2)); // lado quente gira
      const rad=rr*mul*(1+0.05*Math.sin(a*3+t*4));
      const x=cx+Math.cos(a)*rad, y=cy+Math.sin(a)*rad*Math.sin(tiltA);
      si?ctx.lineTo(x,y):ctx.moveTo(x,y);
      if(si%9===0&&mul===1.24){ ctx.strokeStyle='rgba(255,255,255,'+(alpha*bright)+')'; } }
    ctx.stroke(); }
  ctx.globalCompositeOperation='source-over';
  // núcleo negro irregular (ruído vivo, nunca círculo perfeito)
  ctx.beginPath();
  for(let i=0;i<24;i++){ const a=i/24*Math.PI*2;
    const n=fbm(Math.cos(a)*1.7+t*1.2,Math.sin(a)*1.7-t*0.9,seed);
    const rad=rr*(0.72+0.5*n);
    const x=cx+Math.cos(a)*rad, y=cy+Math.sin(a)*rad*0.86;
    i?ctx.lineTo(x,y):ctx.moveTo(x,y); }
  ctx.closePath();
  const g=ctx.createRadialGradient(cx,cy,1,cx,cy,rr*1.25);
  g.addColorStop(0,'rgba(0,0,0,'+alpha+')'); g.addColorStop(0.7,'rgba(7,3,15,'+alpha+')');
  g.addColorStop(1,'rgba(28,15,56,'+(alpha*0.55)+')');
  ctx.fillStyle=g; ctx.fill();
  ctx.strokeStyle='rgba(183,156,255,'+(alpha*0.9)+')'; ctx.lineWidth=1.6; ctx.stroke();
  ctx.restore();
}
// KNIGHT: arco de aço (meia-lua branca) — o corte vem primeiro; eco azul só
// com Encantamento/Gran. Assinatura por arma: sword fio, axe largo, club impacto.
function drawSteelArc(cx,cy,R,a0,a1,alpha,opts={}){
  ctx.save(); ctx.globalCompositeOperation='lighter'; ctx.lineCap='round';
  const w=opts.width??3.4;
  if(opts.echo){ ctx.strokeStyle='rgba(120,200,255,'+(alpha*0.75)+')'; ctx.lineWidth=w*0.9;
    ctx.beginPath(); ctx.arc(cx,cy,R*1.10,a0-0.16,a1-0.16); ctx.stroke(); }
  ctx.strokeStyle='rgba(235,246,255,'+(alpha*0.96)+')'; ctx.lineWidth=w;
  ctx.beginPath(); ctx.arc(cx,cy,R,a0,a1); ctx.stroke();
  ctx.strokeStyle='rgba(255,255,255,'+alpha+')'; ctx.lineWidth=Math.max(1,w*0.38);
  ctx.beginPath(); ctx.arc(cx,cy,R*0.97,a0+0.08,a1-0.05); ctx.stroke();
  if(opts.weapon==='sword'){ // fio branco interno do crítico/precisão
    ctx.strokeStyle='rgba(255,255,255,'+alpha+')'; ctx.lineWidth=1.1;
    ctx.beginPath(); ctx.arc(cx,cy,R*0.90,a0+0.15,a1-0.12); ctx.stroke(); }
  if(opts.weapon==='club'){ // impacto: leque de poeira/cascalho, sem fio de corte
    ctx.fillStyle='rgba(190,165,130,'+(alpha*0.8)+')';
    const rng=mulberry((opts.seed??7)>>>0);
    for(let i=0;i<8;i++){ const a=a0+(a1-a0)*rng(), rad=R*(0.8+rng()*0.45);
      ctx.beginPath(); ctx.arc(cx+Math.cos(a)*rad,cy+Math.sin(a)*rad*0.85,1.4+rng()*2.2,0,7); ctx.fill(); } }
  ctx.restore();
}
function recordManifestation(spellId){

  const name=MANIFESTATION_BY_SPELL[spellId]; if(!name) return;
  manifestationStats.bySpell[spellId]=name;
}
function drawManifests(camX,camY){
  for(const m of manifests){
    if(m.t<0) continue;
    const p=Math.min(1,m.t/m.dur), env=Math.sin(Math.min(1,p)*Math.PI);
    const cx=(m.x-camX)*TILE+16, cy=(m.y-camY)*TILE+16, S=m.scale;
    if(cx<-190||cx>670||cy<-190||cy>540) continue;
    ctx.save();
    if(m.type==='flameImpact'){ // FLAM exori: leque de línguas + brasas subindo
      const fan=easeOutBack(Math.min(1,p*2.6))*(p>0.75?1-(p-0.75)*2.4:1);
      for(let i=0;i<7;i++){ const a=-Math.PI/2+(i-3)*0.34;
        drawFlameRibbon(cx,cy+14*S,(46-Math.abs(i-3)*6)*S*Math.max(0.05,fan),7*S,a,env,
          (m.seed^Math.imul(i+3,2654435761))>>>0,1.35); }
      ctx.save(); ctx.globalCompositeOperation='lighter';
      for(let i=0;i<10;i++){ const u=((m.t*0.9+i*0.37)%1);
        ctx.fillStyle='rgba(255,'+(170+((i*37)%70))+',70,'+(env*(1-u))+')';
        ctx.beginPath(); ctx.arc(cx+Math.sin(m.seed+i*2.4)*20*S,cy+10*S-u*52*S,2.2-u*1.1,0,7); ctx.fill(); }
      ctx.restore();
      ctx.fillStyle='rgba(20,10,4,'+(env*0.75)+')'; // chão chamuscado
      ctx.beginPath(); ctx.ellipse(cx,cy+15*S,20*S,6*S,0.15,0,7); ctx.fill();
    } else if(m.type==='flameWaveFront'){ // FLAM hur: parede de línguas avançando
      const ang=Math.atan2(m.dy,m.dx), prog=easeOutCubic(Math.min(1,p*1.45));
      for(let lane=-3;lane<=3;lane++){
        const lat=lane*15*S, back=Math.abs(lane)*7*S;
        const bx=cx+m.dx*(prog*118*S-back)-m.dy*lat, by=cy+12+m.dy*(prog*118*S-back)+m.dx*lat;
        const h=(64-Math.abs(lane)*7)*S*Math.sin(Math.min(1,p*1.25)*Math.PI*0.62+0.2);
        drawFlameTongueUp(bx,by,h,8*S,m.dx*0.32+Math.sin(m.t*8+lane)*0.12,env,
          (m.seed^Math.imul(lane+9,2654435761))>>>0);
      }
    } else if(m.type==='phoenixMas'){ // FLAM mas: nova em anel + fênix forma principal
      const form=easeOutBack(Math.min(1,Math.max(0,(p-0.14)/0.4)))*(p>0.8?1-(p-0.8)*2.6:1);
      for(let ring=0;ring<2;ring++){
        const rr=(0.5+easeOutCubic(Math.min(1,p*1.25))-ring*0.32)*3.4*TILE; if(rr<10)continue;
        const n=quality==='alto'?14:quality==='medio'?11:8;
        for(let i=0;i<n;i++){ const a=i/n*Math.PI*2+ring*0.31+m.t*0.55;
          const fx=cx+Math.cos(a)*rr, fy=cy+14+Math.sin(a)*rr*0.8;
          drawFlameTongueUp(fx,fy,(46-ring*10)*S*Math.sin(Math.min(1,p*1.3)*Math.PI*0.6+0.25),
            8*S,Math.cos(a)*0.42,env*(0.95-ring*0.18),
            (m.seed^Math.imul(i+ring*41+3,2654435761))>>>0); }
      }
      drawPhoenix(cx,cy-6,1.28*S,Math.min(1,env+0.25),m.seed,m.t,Math.max(0.02,form));
      ctx.save(); ctx.globalCompositeOperation='lighter'; // brasas em espiral subindo
      for(let i=0;i<10;i++){ const u=((m.t*0.55+i*0.19)%1), a=i*2.4+m.t*2.6;
        ctx.fillStyle='rgba(255,190,80,'+(env*(1-u))+')';
        ctx.beginPath(); ctx.arc(cx+Math.cos(a)*(16+u*58)*S,cy+12-u*104*S,2.4-u*1.3,0,7); ctx.fill(); }
      ctx.restore();
    } else if(m.type==='vineBind'){ // TERA exori: raízes agarrando pernas + folhas
      const grip=easeOutBack(Math.min(1,p*2.4))*(p>0.82?1-(p-0.82)*2.6:1);
      for(let i=0;i<6;i++){ const a=i/6*Math.PI*2+m.seed%7;
        const bx=cx+Math.cos(a)*25*S, by=cy+16*S+Math.sin(a)*5*S;
        drawVine(bx,by,40*S*Math.max(0.05,grip),Math.atan2((cy-14*S*grip)-by,(cx+Math.cos(a+1.2)*9*S)-bx),
          env,(m.seed^Math.imul(i+3,40503))>>>0,3,3.2*S); }
      drawStonePlate(cx-20*S,cy+17*S,17*S,24*S*grip,env,m.seed^0x51,-0.2);
      drawStonePlate(cx+21*S,cy+17*S,15*S,19*S*grip,env,m.seed^0x97,0.25);
      for(let i=0;i<7;i++){ const a=m.t*2.4+i*0.9;
        drawLeaf(cx+Math.cos(a)*24*S,cy-6*S+Math.sin(a)*13*S-p*12*S,12*S,a+1.2,env,
          (m.seed+i*977)>>>0); }
    } else if(m.type==='worldBloom'){ // TERA mas: árvore World Bloom + raízes + placas na borda
      const form=easeOutBack(Math.min(1,Math.max(0,(p-0.08)/0.42)))*(p>0.84?1-(p-0.84)*2.8:1);
      for(let i=0;i<6;i++){ const a=i/6*Math.PI*2+0.2; // raízes se espalhando sqm a sqm
        const len=(2.6+easeOutCubic(Math.min(1,p*1.3))*2.2)*TILE;
        drawVine(cx,cy+15,len,a,env*0.95,(m.seed^Math.imul(i+7,2654435761))>>>0,4,4.2*S); }
      for(let i=0;i<5;i++){ const a=i/5*Math.PI*2+0.5, rr=3.15*TILE;
        drawStonePlate(cx+Math.cos(a)*rr,cy+16+Math.sin(a)*rr*0.8,26*S,(38+(i%3)*9)*S*form,
          env,(m.seed^Math.imul(i+19,668265263))>>>0,Math.cos(a)*0.3); }
      drawWorldTree(cx,cy+16,1.22*S,Math.min(1,env+0.25),m.seed,m.t,Math.max(0.02,form));
      for(let i=0;i<7;i++){ const u=((m.t*0.4+i*0.23)%1), a=i*2.1+m.t*1.7;
        drawLeaf(cx+Math.cos(a)*(24+u*72)*S,cy-16-u*76*S,11*S,a+1.4,env*(1-u*0.5),
          (m.seed+i*131)>>>0); }
    } else if(m.type==='clawWave'){ // MORT hur: garras rasgam rente ao chão, sangue atrás
      ctx.lineCap='round';
      for(let lane=-1;lane<=1;lane++){
        for(let ci=0;ci<3;ci++){
          const off=(ci-1)*7, prog=easeOutCubic(Math.min(1,p*1.5));
          const sx=cx+m.dx*prog*44+(-m.dy)*(lane*22+off), sy=cy+m.dy*prog*44+(m.dx)*(lane*22+off)+10;
          ctx.strokeStyle='rgba(225,218,200,'+(env*0.96)+')'; ctx.lineWidth=3.4-ci*0.6;
          ctx.beginPath(); ctx.moveTo(sx-m.dx*26,sy-m.dy*26-8);
          ctx.quadraticCurveTo(sx-m.dx*8,sy-m.dy*8+7,sx,sy+11); ctx.stroke();
          ctx.strokeStyle='rgba(160,10,18,'+(env*0.9)+')'; ctx.lineWidth=2.2;
          ctx.beginPath(); ctx.moveTo(sx-m.dx*30,sy-m.dy*30+12);
          ctx.lineTo(sx,sy+12); ctx.stroke();
        }
      }
    } else if(m.type==='spiritWound'){ // MORT gran: ferida espiritual aberta sangrando p/ baixo
      const open=easeOutBack(Math.min(1,p*2.0))*(p>0.78?1-(p-0.78)*2.0:1);
      const w=34*S*open, h=58*S*open;
      ctx.beginPath(); // rasgo vertical irregular, não sigilo
      for(let i=0;i<=12;i++){ const f=i/12, yy=cy-h/2+h*f;
        const xx=cx-Math.sin(f*Math.PI)*w*(0.72+0.28*Math.sin(f*19+m.seed%11));
        i?ctx.lineTo(xx,yy):ctx.moveTo(xx,yy); }
      for(let i=12;i>=0;i--){ const f=i/12, yy=cy-h/2+h*f;
        ctx.lineTo(cx+Math.sin(f*Math.PI)*w*(0.66+0.3*Math.cos(f*17+m.seed%7)),yy); }
      ctx.closePath();
      const g=ctx.createRadialGradient(cx,cy,2,cx,cy,h*0.62);
      g.addColorStop(0,'rgba(5,0,3,0.97)'); g.addColorStop(0.62,'rgba(70,2,8,0.95)');
      g.addColorStop(1,'rgba(160,10,18,0.25)');
      ctx.fillStyle=g; ctx.globalAlpha=env; ctx.fill(); ctx.globalAlpha=1;
      ctx.strokeStyle='rgba(255,70,70,'+(env*0.9)+')'; ctx.lineWidth=2; ctx.stroke();
      for(let i=0;i<5;i++){ const dx=(i-2)*9*S, fall=((m.t*1.7+i*0.23)%1);
        drawSpr(SPR.dust.blood[i%3],cx+dx,cy+h*0.32+fall*34*S,9*S,13*S,env*(1-fall*0.5),0,false); }
    } else if(m.type==='cursedMark'){ // MORT exori: marca gravada reabrindo (sem sigilo)
      const pulse=0.82+0.3*Math.sin(m.t*11+m.seed%9);
      ctx.lineCap='round'; ctx.globalCompositeOperation='lighter';
      ctx.strokeStyle='rgba(255,46,46,'+(env*0.96)+')'; ctx.lineWidth=3.4*S*pulse;
      ctx.beginPath(); ctx.moveTo(cx,cy-22*S); ctx.lineTo(cx-3*S,cy+20*S); ctx.stroke(); // ferida central
      for(let i=0;i<3;i++){ const yy=cy-12*S+i*12*S; // três cortes que a cruzam
        ctx.lineWidth=2.4*S; ctx.beginPath();
        ctx.moveTo(cx-14*S,yy-5*S); ctx.lineTo(cx+14*S,yy+5*S); ctx.stroke(); }
      ctx.fillStyle='rgba(20,0,4,'+(env*0.9)+')';
      ctx.beginPath(); ctx.ellipse(cx,cy,4.5*S*pulse,15*S,0.08,0,7); ctx.fill();
    } else if(m.type==='implosion'){ // HOLLOW gran: horizonte de eventos + colapso p/ dentro
      const collapse=p>0.72?easeInOut((p-0.72)/0.28):0;
      drawHollowCore(cx,cy,(30+10*Math.sin(Math.min(1,p*1.4)*Math.PI))*S,env,m.seed,m.t,{collapse});
    } else if(m.type==='fieldFailure'){ // HOLLOW mas: núcleos locais + detritos p/ dentro
      drawHollowCore(cx,cy-26*S,34*S*(0.7+0.5*Math.sin(Math.min(1,p*1.25)*Math.PI)),
        env,m.seed,m.t,{collapse:p>0.78?easeInOut((p-0.78)/0.22):0});
      for(let i=0;i<6;i++){ const a=i/6*Math.PI*2+m.seed%7;
        const rr=(2.6-Math.sin(p*Math.PI)*0.7)*TILE;
        drawHollowCore(cx+Math.cos(a)*rr,cy+Math.sin(a)*rr*0.8,11*S,env*0.85,
          (m.seed^Math.imul(i+3,2654435761))>>>0,m.t+i,{collapse:p>0.8?(p-0.8)/0.2:0}); }
    } else if(m.type==='constellation'){ // VIS gran/lux: pontos ao redor fecham geometria
      const close=1-easeInOut(Math.min(1,p*1.35))*0.58, pts=[];
      ctx.globalCompositeOperation='lighter'; ctx.lineCap='round';
      for(let i=0;i<7;i++){ const a=i/7*Math.PI*2+m.seed%7+m.t*0.55;
        pts.push([cx+Math.cos(a)*44*S*close,cy+Math.sin(a)*34*S*close]); }
      ctx.strokeStyle='rgba(216,180,255,'+(env*0.95)+')'; ctx.lineWidth=1.8;
      ctx.beginPath(); pts.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
      ctx.closePath(); ctx.stroke();
      for(const [x,y] of pts){ ctx.beginPath(); ctx.moveTo(cx,cy); ctx.lineTo(x,y);
        ctx.strokeStyle='rgba(216,180,255,'+(env*0.42)+')'; ctx.stroke(); }
      ctx.fillStyle='rgba(255,255,255,'+env+')';
      for(const [x,y] of [...pts,[cx,cy]]){ ctx.beginPath();
        ctx.moveTo(x,y-5); ctx.lineTo(x+3.6,y); ctx.lineTo(x,y+5); ctx.lineTo(x-3.6,y);
        ctx.closePath(); ctx.fill(); }
    } else if(m.type==='icePlate'){ // FRIGO gran: UMA placa facetada aprisionando e quebrando
      const grow=easeOutBack(Math.min(1,p*2.1)), crack=p>0.66?(p-0.66)/0.34:0;
      const w=92*S*grow, h=54*S*grow;
      ctx.beginPath(); // laje única inclinada, silhueta diferente de estalagmites
      ctx.moveTo(cx-w/2,cy+h*0.34); ctx.lineTo(cx-w*0.28,cy-h/2);
      ctx.lineTo(cx+w*0.34,cy-h*0.42); ctx.lineTo(cx+w/2,cy+h*0.30);
      ctx.lineTo(cx+w*0.18,cy+h/2); ctx.lineTo(cx-w*0.30,cy+h*0.46); ctx.closePath();
      { const pg=ctx.createLinearGradient(cx,cy+h/2,cx,cy-h/2);
        pg.addColorStop(0,'rgba(46,110,175,'+(env*0.72)+')');
        pg.addColorStop(0.55,'rgba(140,215,250,'+(env*0.62)+')');
        pg.addColorStop(1,'rgba(245,253,255,'+(env*0.80)+')');
        ctx.fillStyle=pg; ctx.fill(); }
      ctx.strokeStyle='rgba(255,255,255,'+(env*0.97)+')'; ctx.lineWidth=2.4; ctx.stroke();
      ctx.strokeStyle='rgba(90,170,230,'+(env*0.85)+')'; ctx.lineWidth=1.5;
      for(let i=0;i<4;i++){ ctx.beginPath(); // facetas internas
        ctx.moveTo(cx-w/2+i*w/4,cy+h*0.34); ctx.lineTo(cx-w*0.1+i*w/7,cy-h*0.42); ctx.stroke(); }
      // material de cristal da referência na base da placa (frigo herda o material)
      drawIceEruption(cx,cy+h*0.42,0.62*S,env*0.9,m.seed,Math.min(1,p*1.5),
        {n:9,len:44,baseSpread:44,origin:m.origin,t:m.t});
      if(crack>0){ ctx.strokeStyle='rgba(255,255,255,'+(env*crack)+')'; ctx.lineWidth=2;
        for(let i=0;i<5;i++){ const a=i/5*Math.PI*2+m.seed%7;
          ctx.beginPath(); ctx.moveTo(cx,cy);
          ctx.lineTo(cx+Math.cos(a)*w*0.48*crack,cy+Math.sin(a)*h*0.52*crack); ctx.stroke(); } }
    } else if(m.type==='iceStorm'){ // FRIGO mas: clima sólido em anéis, não hur maior
      drawIceRing(cx,cy+8,(0.7+easeOutCubic(p)*3.4)*TILE,env*0.75,m.seed,p,
        {n:22,len:34,origin:m.origin,t:m.t,fast:true});
      ctx.globalCompositeOperation='lighter';
      for(let ring=0;ring<3;ring++){
        const f=((p*1.25+ring*0.33)%1), rr=(0.5+f*5.2)*TILE;
        ctx.strokeStyle='rgba(190,235,255,'+(env*(1-f)*0.8)+')'; ctx.lineWidth=2.2;
        ctx.setLineDash([7,13]); ctx.lineDashOffset=gameTime*38;
        ctx.beginPath(); ctx.ellipse(cx,cy+8,rr,rr*0.8,0,0,7); ctx.stroke(); ctx.setLineDash([]);
        for(let i=0;i<10;i++){ const a=i/10*Math.PI*2+ring+gameTime*0.8;
          drawSpr(SPR.dust.shard[i%3],cx+Math.cos(a)*rr,cy+8+Math.sin(a)*rr*0.8,
            13,13,env*(1-f),a+1.2,false); }
      }
    } else if(m.type==='whirl'){ // KNIGHT: aço corta primeiro, gelo é consequência
      const dual=m.style==='onehand', guard=m.style==='shield', exec=m.style==='twohand';
      const turns=dual?2.6:exec?1.15:1.6;
      const rot=p*Math.PI*2*turns+m.seed%7;
      const R=(exec?58:guard?38:46)*S*Math.sin(Math.min(1,p*1.2)*Math.PI*0.5+0.15);
      const echo=m.enchant; // eco azul SÓ com gelo ativo
      const rings=(dual||m.gran)?2:1;
      for(let k=0;k<rings;k++){
        const a=rot+k*Math.PI, yOff=m.gran?(k?-13:9)*S:dual?(k?-7:7)*S:guard?8*S:0;
        drawSteelArc(cx,cy+yOff,R-k*6,a,a+(exec?2.5:1.9),env,
          {echo,width:exec?5:guard?4.2:3.2,weapon:m.weapon,seed:m.seed});
        drawKnightWeapon(cx+Math.cos(a+(exec?2.5:1.9))*R,cy+yOff+Math.sin(a+(exec?2.5:1.9))*R*0.82,
          a+3.4,exec?30*S:21*S,m.weapon,m.enchant,exec?1.1:0.9);
        if(m.gran&&m.enchant) drawSteelArc(cx,cy+yOff,R*0.86,a-0.55,a+1.35,env*0.8,
          {echo:true,width:2.6,weapon:m.weapon,seed:m.seed^9}); // eco azul atrasado do Gran
      }
      if(guard){ // escudo raspando o chão: faísca + geada
        drawIceSparks(cx,cy+16*S,34*S,env*0.8,m.seed,m.t,7);
        drawKrimhornShield(cx+Math.cos(rot)*R*0.72,cy+8*S+Math.sin(rot)*R*0.5,0.9*S); }
      // fragmentos metálicos tangentes (ferro), sempre
      ctx.fillStyle='rgba(220,232,242,'+env+')';
      for(let i=0;i<9;i++){ const a=rot*1.2+i*2.4, rr=R*(0.6+0.38*Math.sin(i*7+m.seed));
        ctx.save(); ctx.translate(cx+Math.cos(a)*rr,cy+Math.sin(a)*rr*0.82); ctx.rotate(a*2);
        ctx.fillRect(-3,-1,6,2); ctx.restore(); }
      if(m.gran){ // coroa de dentes: silhueta vertical maior, só no Gran
        for(let i=0;i<8;i++){ const a=i/8*Math.PI*2;
          const lag=((a-rot)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)/(Math.PI*2);
          const g=iceGrow(p,lag*0.45); if(g<=0.03) continue;
          const tx2=cx+Math.cos(a)*TILE, ty2=cy+12+Math.sin(a)*TILE*0.82;
          if(m.enchant){
            drawIceShard(tx2,ty2,(exec?38:30)*S*g,5*S,-Math.PI/2+Math.cos(a)*0.4,env*0.95,
              (m.seed^Math.imul(i+13,2654435761))>>>0,{fast:true,glow:false});
            drawIceShard(tx2-9,ty2+2,(exec?24:18)*S*g,3.4*S,-Math.PI/2-0.45,env*0.85,
              (m.seed^Math.imul(i+29,668265263))>>>0,{fast:true,glow:false});
          } else { // Gran STEAL: coroa de fragmentos metálicos/cascalho
            ctx.save(); ctx.fillStyle='rgba(205,218,230,'+env+')';
            for(let j=0;j<3;j++){ const fx=tx2+(j-1)*8, fh=(exec?30:23)*S*g*(1-j*0.18);
              ctx.beginPath(); ctx.moveTo(fx-3.4,ty2); ctx.lineTo(fx,ty2-fh); ctx.lineTo(fx+3.4,ty2);
              ctx.closePath(); ctx.fill(); }
            ctx.fillStyle='rgba(170,140,105,'+(env*0.8)+')';
            ctx.beginPath(); ctx.ellipse(tx2,ty2+2,11,3.6,0,0,7); ctx.fill(); ctx.restore();
          } }
      } else { // Redemoinho: só lasquinhas tangentes, sem dentes
        for(let i=0;i<8;i++){ const a=rot+i*0.79;
          drawIceShard(cx+Math.cos(a)*R,cy+Math.sin(a)*R*0.82,10*S,2.4*S,a+Math.PI/2,env*0.85,
            (m.seed^Math.imul(i+31,668265263))>>>0,{fast:true,glow:false}); }
      }
      if(m.enchant) drawIceMist(cx,cy+15*S,44*S,env*0.7,m.seed,m.t);
    } else if(m.type==='basicShot'){ // auto-attack do mago: projétil simples da branch
      const tgt=m.targets&&m.targets[0];
      const tx2=tgt?(tgt.px-camX)*TILE+16:cx+40, ty2=tgt?(tgt.py-0.3-camY)*TILE+16:cy;
      const f=easeInOut(Math.min(1,p*1.15));
      const bx=cx+(tx2-cx)*f, by=cy+(ty2-cy)*f-Math.sin(f*Math.PI)*7;
      const arc=m.branch!=='conj';
      ctx.save(); ctx.globalCompositeOperation='lighter'; ctx.lineCap='round';
      for(let i=1;i<=5;i++){ const bf=Math.max(0,f-i*0.07);
        const px2=cx+(tx2-cx)*bf, py2=cy+(ty2-cy)*bf-Math.sin(bf*Math.PI)*7;
        ctx.fillStyle=arc?'rgba(140,200,255,'+(env*(1-i/6)*0.8)+')':'rgba(255,150,60,'+(env*(1-i/6)*0.8)+')';
        ctx.beginPath(); ctx.arc(px2,py2,3.4-i*0.45,0,7); ctx.fill(); }
      const g=ctx.createRadialGradient(bx,by,0.5,bx,by,8*S);
      g.addColorStop(0,'rgba(255,255,255,'+env+')');
      g.addColorStop(0.45,arc?'rgba(150,210,255,'+(env*0.95)+')':'rgba(255,170,70,'+(env*0.95)+')');
      g.addColorStop(1,arc?'rgba(70,120,255,0)':'rgba(220,70,10,0)');
      ctx.fillStyle=g; ctx.beginPath(); ctx.arc(bx,by,8*S,0,7); ctx.fill();
      ctx.restore();
    } else if(m.type==='slashArc'){ // autoataque/2º golpe: aço puro sem Encantamento
      const dual=m.style==='onehand', guard=m.style==='shield', exec=m.style==='twohand';
      const R=(exec?34:guard?19:23)*S;
      const a=(exec?-1.5:guard?-0.35:-0.7)+p*(exec?3.0:guard?1.5:2.2);
      drawSteelArc(cx,cy,R,a,a+(exec?2.4:guard?1.25:1.5),env,
        {echo:m.enchant,width:exec?4.6:guard?3.6:2.9,weapon:m.weapon,seed:m.seed});
      if(dual&&!m.second) drawSteelArc(cx,cy,R*0.92,a+2.6-p*2.0,a+4.1-p*2.0,env*0.9,
        {echo:m.enchant,width:2.6,weapon:m.weapon,seed:m.seed^5}); // X do Dual Wield
      if(m.weapon==='axe'){ // cortes que vazam: fio escuro pingando
        ctx.save(); ctx.strokeStyle='rgba(150,18,24,'+(env*0.95)+')'; ctx.lineWidth=2.2;
        ctx.lineCap='round';
        for(let i=0;i<3;i++){ ctx.beginPath();
          ctx.moveTo(cx-9*S+i*8*S,cy-8*S); ctx.lineTo(cx-6*S+i*8*S,cy+8*S+p*7*S); ctx.stroke(); }
        ctx.restore(); }
      if(m.weapon==='club'){ // rachadura branca de fratura no alvo
        ctx.save(); ctx.strokeStyle='rgba(255,255,255,'+(env*0.9)+')'; ctx.lineWidth=1.6;
        ctx.beginPath(); ctx.moveTo(cx,cy-14*S); ctx.lineTo(cx-5*S,cy-2*S);
        ctx.lineTo(cx+3*S,cy+6*S); ctx.lineTo(cx-2*S,cy+15*S); ctx.stroke(); ctx.restore(); }
      if(m.enchant) for(let i=0;i<3;i++){ const aa=a+0.3+i*0.45;
        drawIceShard(cx+Math.cos(aa)*R,cy+Math.sin(aa)*R,13*S,2.8*S,aa+Math.PI/2,
          env,(m.seed^Math.imul(i+31,668265263))>>>0,{fast:true,glow:false}); }
    } else if(m.type==='stealThread'){ // fio de retorno: vida volta SÓ pelo gelo
      const tx2=(player.px-camX)*TILE+16, ty2=(player.py-0.45-camY)*TILE+16;
      const f=easeInOut(p);
      ctx.save(); ctx.globalCompositeOperation='lighter'; ctx.lineCap='round';
      ctx.strokeStyle='rgba(170,235,255,'+(env*0.95)+')'; ctx.lineWidth=2;
      ctx.beginPath(); ctx.moveTo(cx,cy);
      ctx.quadraticCurveTo((cx+tx2)/2,(cy+ty2)/2-26,cx+(tx2-cx)*f,cy+(ty2-cy)*f-26*Math.sin(f*Math.PI));
      ctx.stroke();
      ctx.fillStyle='rgba(255,255,255,'+env+')';
      ctx.beginPath(); ctx.arc(cx+(tx2-cx)*f,cy+(ty2-cy)*f-26*Math.sin(f*Math.PI),2.6,0,7); ctx.fill();
      ctx.restore();
    } else if(m.type==='thrown'){ // arma de verdade: ricocheteia até 3 alvos e volta à mão
      const pts=[[cx,cy]];
      if(m.targets&&m.targets.length) for(const t of m.targets)
        pts.push([(t.px-camX)*TILE+16,(t.py-0.3-camY)*TILE+16]);
      else pts.push([cx+m.dx*S*TILE,cy+m.dy*S*TILE]);
      pts.push([cx,cy]); // retorno à mão
      const segs=pts.length-1, fp=Math.min(0.999,p)*segs, si=Math.floor(fp), sf=fp-si;
      const ease=sf<0.5?2*sf*sf:1-Math.pow(-2*sf+2,2)/2;
      const wx=pts[si][0]+(pts[si+1][0]-pts[si][0])*ease;
      const wy=pts[si][1]+(pts[si+1][1]-pts[si][1])*ease-Math.sin(sf*Math.PI)*6;
      // rastro espiralado de chama fria + lascas
      ctx.save(); ctx.globalCompositeOperation='lighter'; ctx.lineCap='round';
      for(let i=1;i<=6;i++){ const bp=Math.max(0,p-i*0.035), bf=Math.min(0.999,bp)*segs;
        const bi=Math.floor(bf), bs=bf-bi;
        const bx=pts[bi][0]+(pts[bi+1][0]-pts[bi][0])*bs;
        const by=pts[bi][1]+(pts[bi+1][1]-pts[bi][1])*bs-Math.sin(bs*Math.PI)*6;
        if(m.enchant) drawIceShard(bx,by,15-i*1.6,3.1,p*9+i,env*(1-i/8),
          (m.seed^Math.imul(i+41,2246822519))>>>0,{fast:true,glow:false});
        else { ctx.fillStyle='rgba(255,214,140,'+(env*(1-i/8))+')'; // faísca steel
          ctx.beginPath(); ctx.arc(bx,by,2.4-i*0.24,0,7); ctx.fill(); } }
      ctx.restore();
      if(m.enchant) drawIceSparks(wx,wy,18,env*0.9,m.seed,m.t,6);
      drawKnightWeapon(wx,wy,p*Math.PI*10,m.style==='twohand'?34:25,m.weapon,m.enchant,
        m.style==='twohand'?1.15:1.02);
    } else if(m.type==='frostWave'){ // gelo: anéis de dentes baixos · steel: onda de choque/poeira
      const R=(0.45+easeOutCubic(p)*2.15)*TILE;
      if(m.enchant){
        ctx.save(); ctx.globalCompositeOperation='lighter';
        ctx.strokeStyle='rgba(190,235,255,'+(env*0.55)+')'; ctx.lineWidth=2.4;
        ctx.beginPath(); ctx.ellipse(cx,cy+9,R,R*0.8,0,0,7); ctx.stroke(); ctx.restore();
        drawIceRing(cx,cy+9,R,env,m.seed,p,{n:20,len:24,origin:m.origin,t:m.t});
        drawIceRing(cx,cy+9,R*0.58,env*0.85,m.seed^0x777,p,
          {n:13,len:17,rot:0.24,origin:m.origin,t:m.t,fast:true});
        drawIceMist(cx,cy+12,R*0.85,env,m.seed,m.t);
      } else {
        ctx.save();
        for(let ring=0;ring<2;ring++){ const rr=R*(1-ring*0.34);
          ctx.strokeStyle='rgba(196,168,128,'+(env*(0.85-ring*0.3))+')';
          ctx.lineWidth=5-ring*2; ctx.beginPath(); ctx.ellipse(cx,cy+11,rr,rr*0.8,0,0,7); ctx.stroke(); }
        const rng=mulberry(m.seed>>>0); ctx.fillStyle='rgba(180,150,110,'+(env*0.8)+')';
        for(let i=0;i<22;i++){ const a=rng()*Math.PI*2, rr=R*(0.75+rng()*0.3);
          ctx.beginPath(); ctx.arc(cx+Math.cos(a)*rr,cy+11+Math.sin(a)*rr*0.8-p*8,1.6+rng()*2.8,0,7); ctx.fill(); }
        ctx.restore();
      }
    } else if(m.type==='frostImpact'){ // leque frontal + rachadura escura com gelo dentro
      const ang=Math.atan2(m.dy,m.dx);
      ctx.save(); ctx.lineCap='round';
      ctx.strokeStyle='rgba(24,16,10,'+(env*0.95)+')'; ctx.lineWidth=4.5;
      ctx.beginPath(); ctx.moveTo(cx-Math.cos(ang)*16,cy+13-Math.sin(ang)*10);
      ctx.lineTo(cx+Math.cos(ang)*TILE*1.7,cy+13+Math.sin(ang)*TILE*1.35); ctx.stroke();
      ctx.strokeStyle='rgba(220,245,255,'+(env*0.9)+')'; ctx.lineWidth=1.8;
      ctx.beginPath(); ctx.moveTo(cx-Math.cos(ang)*16,cy+13-Math.sin(ang)*10);
      ctx.lineTo(cx+Math.cos(ang)*TILE*1.7,cy+13+Math.sin(ang)*TILE*1.35); ctx.stroke();
      ctx.fillStyle='rgba(190,165,130,'+(env*0.75)+')'; // poeira/cascalho
      { const rng=mulberry(m.seed>>>0);
        for(let i=0;i<10;i++){ const d=rng()*TILE*1.6, off=(rng()-0.5)*26;
          ctx.beginPath(); ctx.arc(cx+Math.cos(ang)*d-Math.sin(ang)*off,
            cy+10+Math.sin(ang)*d+Math.cos(ang)*off-p*9,1.6+rng()*2.6,0,7); ctx.fill(); } }
      ctx.restore();
      if(m.enchant) drawIceFan(cx-Math.cos(ang)*14*S,cy+10*S-Math.sin(ang)*10*S,ang,env,m.seed,p,S,
        {n:11,len:82,origin:m.origin,t:m.t});
      else for(let i=0;i<7;i++){ const off=(i-3)*13*S, d=(0.5+Math.abs(i-3)*0.28)*TILE;
        drawStonePlate(cx+Math.cos(ang)*d-Math.sin(ang)*off,cy+13+Math.sin(ang)*d+Math.cos(ang)*off,
          24*S,(62-Math.abs(i-3)*8)*S*easeOutBack(Math.min(1,p*2.2)),env,
          (m.seed^Math.imul(i+7,40503))>>>0,Math.cos(ang)*0.4); }
    } else if(m.type==='iceChains'){ // elos em espiral até a cintura, segue o mob
      const mx=m.mob?(m.mob.px-camX)*TILE+16:cx, my=m.mob?(m.mob.py-camY)*TILE+16:cy;
      const appear=easeOutBack(Math.min(1,p*3.0));
      const crackFade=p>0.8?1-(p-0.8)/0.2:1;
      // rachadura de geada ligando Knight -> alvo no início
      if(p<0.4){ const px2=(player.px-camX)*TILE+16, py2=(player.py-camY)*TILE+28;
        ctx.save(); ctx.strokeStyle='rgba(190,235,255,'+(env*0.8)+')'; ctx.lineWidth=2;
        ctx.beginPath(); ctx.moveTo(px2,py2);
        ctx.lineTo((px2+mx)/2+Math.sin(m.seed)*9,(py2+my+14)/2); ctx.lineTo(mx,my+14);
        ctx.stroke(); ctx.restore(); }
      const nLinks=Math.round(11*iceCountScale(m.origin))+4;
      for(let i=0;i<nLinks;i++){
        const f=i/(nLinks-1); if(f>appear) continue;
        const a=f*Math.PI*4.2+m.t*0.7+m.seed%7;      // espiral subindo
        const lx=mx+Math.cos(a)*19*S, ly=my+15*S-f*27*S+Math.sin(a)*3.5*S;
        if(m.enchant) drawIceChainLink(lx,ly,Math.cos(a)*0.7,6.2*S,Math.min(1,0.3+env)*crackFade,
          (m.seed^Math.imul(i+3,3266489917))>>>0);
        else { ctx.save(); ctx.strokeStyle='rgba(190,205,220,'+(Math.min(1,0.3+env)*crackFade)+')';
          ctx.lineWidth=2.6*S; ctx.beginPath();
          ctx.ellipse(lx,ly,6.4*S,4.4*S,a,0,7); ctx.stroke();
          ctx.strokeStyle='rgba(90,105,120,'+(env*crackFade)+')'; ctx.lineWidth=1.2*S;
          ctx.beginPath(); ctx.ellipse(lx,ly,4.4*S,2.8*S,a,0,7); ctx.stroke(); ctx.restore(); } }
      if(m.enchant){
        drawIceShard(mx-23*S,my+14*S,24*S*appear,5.2*S,-Math.PI/2-0.42,env*crackFade,m.seed^0x3333,{});
        drawIceShard(mx+23*S,my+14*S,24*S*appear,5.2*S,-Math.PI/2+0.42,env*crackFade,m.seed^0x4444,{});
        drawIceMist(mx,my+15*S,28*S,env*0.85,m.seed,m.t);
      }
    } else if(m.type==='frostTrail'){ // Marcha: pegadas congeladas lineares
      ctx.save();
      for(const sgn of [-1,1]){
        ctx.fillStyle=m.enchant?'rgba(220,245,255,'+(env*0.85)+')':'rgba(180,150,110,'+(env*0.8)+')';
        ctx.beginPath(); ctx.ellipse(cx+sgn*6*S,cy+13*S+(sgn>0?3:-3)*S,5.5*S,8.5*S,sgn*0.18,0,7); ctx.fill();
        ctx.fillStyle=m.enchant?'rgba(150,215,250,'+(env*0.9)+')':'rgba(140,112,80,'+(env*0.85)+')';
        ctx.beginPath(); ctx.ellipse(cx+sgn*6*S,cy+8*S+(sgn>0?3:-3)*S,3.6*S,4.5*S,sgn*0.18,0,7); ctx.fill();
      }
      ctx.restore();
      if(m.enchant) drawIceMist(cx,cy+13*S,17*S,env*0.7,m.seed,m.t);
    } else if(m.type==='presenceRing'){ // Presença: só geada fina nos pés
      ctx.save(); ctx.fillStyle=m.enchant?'rgba(220,245,255,'+(env*0.22)+')':'rgba(180,155,120,'+(env*0.16)+')';
      ctx.beginPath(); ctx.ellipse(cx,cy+15,26*S,8.5*S,0.1,0,7); ctx.fill(); ctx.restore();
    } else if(m.type==='shieldBlock'){ // placa facetada no escudo racha em estrela
      drawKrimhornShield(cx+13*S,cy,0.98*S);
      ctx.save(); ctx.globalCompositeOperation='lighter'; ctx.lineCap='round';
      ctx.strokeStyle='rgba(255,255,255,'+(env*0.95)+')'; ctx.lineWidth=1.8;
      for(let i=0;i<6;i++){ const a=i/6*Math.PI*2+0.4;
        ctx.beginPath(); ctx.moveTo(cx+15*S,cy-2*S);
        ctx.lineTo(cx+15*S+Math.cos(a)*13*S*p,cy-2*S+Math.sin(a)*13*S*p); ctx.stroke(); }
      ctx.restore();
      if(m.enchant){ for(let i=0;i<4;i++){ const aa=-1.0+i*0.62;
        drawIceShard(cx+15*S+Math.cos(aa)*13*S,cy+Math.sin(aa)*13*S,15*S,3.4*S,aa,
          env,(m.seed^Math.imul(i+51,668265263))>>>0,{fast:true,glow:false}); }
        drawIceSparks(cx+16*S,cy,20*S,env,m.seed,m.t,6);
      } else { ctx.save(); ctx.globalCompositeOperation='lighter';
        ctx.strokeStyle='rgba(255,214,140,'+env+')'; ctx.lineWidth=1.8; ctx.lineCap='round';
        for(let i=0;i<6;i++){ const aa=-1.2+i*0.48;
          ctx.beginPath(); ctx.moveTo(cx+15*S,cy-2*S);
          ctx.lineTo(cx+15*S+Math.cos(aa)*17*S*p,cy-2*S+Math.sin(aa)*17*S*p); ctx.stroke(); }
        ctx.restore(); }
    } else if(m.type==='lastWall'){ // selo espalhando + coroa (gelo) / estacas de ferro (steel)
      ctx.save(); ctx.globalCompositeOperation='lighter';
      ctx.strokeStyle=m.enchant?'rgba(190,235,255,'+(env*0.65)+')':'rgba(215,225,235,'+(env*0.5)+')';
      ctx.lineWidth=2;
      const sr=(0.5+easeOutCubic(p)*1.7)*TILE;
      ctx.beginPath(); ctx.ellipse(cx,cy+16,sr,sr*0.42,0,0,7); ctx.stroke();
      for(let i=0;i<6;i++){ const a=i/6*Math.PI*2;
        ctx.beginPath(); ctx.moveTo(cx,cy+16);
        ctx.lineTo(cx+Math.cos(a)*sr*0.55,cy+16+Math.sin(a)*sr*0.24); ctx.stroke(); }
      ctx.restore();
      if(m.enchant) drawIceEruption(cx,cy+17*S,1.02*S,Math.min(1,env+0.35),m.seed,Math.min(1,p*2.4),
        {n:15,len:74,baseSpread:38,hold:true,origin:m.origin,t:m.t,
         crack:p>0.76?(p-0.76)/0.24:0});
      else for(let i=0;i<9;i++){ const a=i/9*Math.PI*2, rr=34*S;
        drawStonePlate(cx+Math.cos(a)*rr,cy+17*S+Math.sin(a)*rr*0.42,15*S,44*S*easeOutBack(Math.min(1,p*2.2)),
          env,(m.seed^Math.imul(i+7,40503))>>>0,Math.cos(a)*0.35); }
    } else if(m.type==='wallBlast'){ // ultimate: erupção glacial OU fragmentos de ferro
      if(m.enchant){
        drawIceEruption(cx,cy+16,1.35+Math.min(0.65,(m.absorbed||0)*0.09),env,m.seed,p,
          {n:17,len:96,baseSpread:52,spread:1.22,origin:m.origin,t:m.t});
        drawIceRing(cx,cy+10,easeOutCubic(p)*2.9*TILE,env*0.9,m.seed^0x999,p,
          {n:20,len:40,origin:m.origin,t:m.t,fast:true});
      } else {
        ctx.save();
        for(let i=0;i<26;i++){ const a=i/26*Math.PI*2+m.seed%7;
          const rr=easeOutCubic(p)*(58+(i%5)*13)*S;
          const fx=cx+Math.cos(a)*rr, fy=cy+10+Math.sin(a)*rr*0.8-p*26;
          ctx.fillStyle=i%3?'rgba(205,218,230,'+env+')':'rgba(170,140,105,'+env+')';
          ctx.save(); ctx.translate(fx,fy); ctx.rotate(a*2+p*7);
          ctx.fillRect(-6,-2,12,4); ctx.restore(); }
        ctx.strokeStyle='rgba(196,168,128,'+(env*0.8)+')'; ctx.lineWidth=5;
        ctx.beginPath(); ctx.ellipse(cx,cy+12,easeOutCubic(p)*3.0*TILE,easeOutCubic(p)*2.4*TILE,0,0,7);
        ctx.stroke(); ctx.restore();
        for(let i=0;i<7;i++){ const a=i/7*Math.PI*2+0.3, rr=2.4*TILE;
          drawStonePlate(cx+Math.cos(a)*rr,cy+16+Math.sin(a)*rr*0.8,24*S,52*S*easeOutBack(Math.min(1,p*2.2)),
            env,(m.seed^Math.imul(i+13,40503))>>>0,Math.cos(a)*0.3); }
      }
      ctx.save(); ctx.globalCompositeOperation='lighter'; ctx.lineCap='round';
      ctx.strokeStyle=m.enchant?'rgba(210,245,255,'+(env*0.65)+')':'rgba(230,235,240,'+(env*0.5)+')';
      ctx.lineWidth=3.4;
      ctx.beginPath(); ctx.ellipse(cx,cy+10,easeOutCubic(p)*3.1*TILE,easeOutCubic(p)*2.48*TILE,0,0,7);
      ctx.stroke(); ctx.restore();
    } else if(m.type==='stormCore'){ // VIS mas: núcleo de tempestade CHEIO de raios (nunca negro)
      if(p>0.3&&p<0.9){ const fp=Math.sin((p-0.3)/0.6*Math.PI);
        ctx.save(); ctx.globalCompositeOperation='lighter'; ctx.lineCap='round';
        for(let i=0;i<9;i++){ const a=i/9*Math.PI*2+m.t*2.4;
          const r0=14*S*fp, r1=(44+14*Math.sin(m.t*9+i*2.7))*S*fp;
          ctx.strokeStyle=i%2?'rgba(216,180,255,'+(fp*0.95)+')':'rgba(255,255,255,'+fp+')';
          ctx.lineWidth=i%2?2:2.8; ctx.beginPath();
          const mx=cx+Math.cos(a+0.35)*(r0+r1)/2, my=cy+Math.sin(a+0.35)*(r0+r1)/2*0.8;
          ctx.moveTo(cx+Math.cos(a)*r0,cy+Math.sin(a)*r0*0.8); ctx.lineTo(mx,my);
          ctx.lineTo(cx+Math.cos(a)*r1,cy+Math.sin(a)*r1*0.8); ctx.stroke(); }
        ctx.fillStyle='rgba(255,255,255,'+fp+')';
        ctx.beginPath(); ctx.arc(cx,cy,5*S*fp,0,7); ctx.fill(); ctx.restore(); }
    } else if(m.type==='harmonicRing'){ // SAN suporte: anel limpo pulsante (não hexágono)
      ctx.globalCompositeOperation='lighter';
      for(let ring=0;ring<2;ring++){
        const rr=(24+ring*11+Math.sin(m.t*5.2-ring)*3)*S;
        ctx.strokeStyle=ring?'rgba(255,255,255,'+(env*0.95)+')'
          :'rgba(255,220,110,'+(env*0.92)+')';
        ctx.lineWidth=ring?1.7:2.6;
        ctx.beginPath(); ctx.ellipse(cx,cy-4,rr,rr*0.78,0,0,7); ctx.stroke();
      }
      ctx.fillStyle='rgba(255,246,200,'+env+')';
      for(let i=0;i<8;i++){ const a=i/8*Math.PI*2+m.t*1.5; // pontos equidistantes em sincronia
        ctx.beginPath(); ctx.arc(cx+Math.cos(a)*30*S,cy-4+Math.sin(a)*23*S,2.2*S,0,7); ctx.fill(); }
    }
    ctx.restore();
  }
  ctx.globalAlpha=1;
}
function drawOrbitShards(cx,cy,alpha,time,seed){ // HOLLOW suporte: fragmentos orbitando
  ctx.save();
  for(let i=0;i<5;i++){
    const a=time*2.1+i*Math.PI*2/5+seed%7;
    const x=cx+Math.cos(a)*29, y=cy-4+Math.sin(a)*22;
    const wob=1+0.18*Math.sin(time*7+i*2.3);
    ctx.fillStyle='rgba(4,2,12,'+(alpha*0.94)+')';
    ctx.beginPath(); ctx.moveTo(x-8*wob,y+6); ctx.lineTo(x+2,y-11*wob);
    ctx.lineTo(x+10*wob,y+4); ctx.lineTo(x-1,y+9); ctx.closePath(); ctx.fill();
    ctx.strokeStyle='rgba(183,156,255,'+(alpha*0.9)+')'; ctx.lineWidth=1.4; ctx.stroke();
    ctx.strokeStyle='rgba(255,40,90,'+(alpha*0.55)+')';
    ctx.beginPath(); ctx.moveTo(x-10*wob,y+6); ctx.lineTo(x,y-11*wob); ctx.stroke();
    ctx.strokeStyle='rgba(60,220,255,'+(alpha*0.55)+')';
    ctx.beginPath(); ctx.moveTo(x+12*wob,y+4); ctx.lineTo(x+4,y-11*wob); ctx.stroke();
  }
  ctx.restore();
}

function spawnTrailPoint(x,y,color,width){
  let tr=trails[trails.length-1];
  if(!tr||tr.color!==color||tr.done){ if(trails.length>=28)trails.shift();
    tr={pts:[],color,width:width||5,t:0,dur:0.34,done:false}; trails.push(tr); }
  tr.pts.push({x,y}); if(tr.pts.length>26)tr.pts.shift(); tr.t=0;
}
function drawTrails(camX,camY){
  ctx.save(); ctx.globalCompositeOperation='lighter'; ctx.lineCap='round'; ctx.lineJoin='round';
  for(const tr of trails){
    const fade=1-tr.t/tr.dur; if(fade<=0||tr.pts.length<2)continue;
    // fita contínua afinando: segmentos com largura/alpha decrescentes, curva suave
    for(let pass=0;pass<2;pass++){
      for(let i=1;i<tr.pts.length;i++){
        const f=i/tr.pts.length;
        const a=tr.pts[i-1],b=tr.pts[i];
        ctx.strokeStyle=pass? '#ffffff':tr.color;
        ctx.globalAlpha=fade*f*(pass?0.55:0.34);
        ctx.lineWidth=Math.max(0.6,tr.width*f*(pass?0.42:1));
        ctx.beginPath();
        ctx.moveTo((a.x-camX)*TILE+16,(a.y-camY)*TILE+16);
        ctx.lineTo((b.x-camX)*TILE+16,(b.y-camY)*TILE+16);
        ctx.stroke();
      }
    }
  }
  ctx.restore(); ctx.globalAlpha=1;
}
// flash/clarão fixo no reduzido ideal: piscar curto e vivo, sobe rápido e apaga rápido,
// sem lavar a tela. Sem opção normal/off e sem botão — comportamento permanente.
const flashMode='reduzido';
function flashAlphaCap(){ return 0.055; }
function flashEnv(f){ // envelope reduzido: ataque em 25% do tempo, queda rápida depois
  const p=Math.min(1,Math.max(0,f.t/f.dur));
  return p<0.25?p/0.25:Math.pow((1-p)/0.75,2.2);
}
// shake sutil de tela: só magia forte na abertura, decai rápido, nunca no spam/exori
let shakeOn=true, shakeT=0, shakeDur=0.22, shakeAmp=0, shakeSeed=0;
const shakeStats={triggers:0,lastAmp:0};
function addShake(amp,dur=0.22){
  if(!shakeOn||amp<=0||isOtherFx()) return; // magia alheia não treme a tua tela
  shakeAmp=Math.max(shakeAmp*(shakeT>0?shakeT/shakeDur:0),Math.min(amp,5.5));
  shakeDur=dur; shakeT=dur; shakeSeed=Math.random()*1000;
  shakeStats.triggers++; shakeStats.lastAmp=shakeAmp; classStats.shakeAmp[path]+=Math.min(amp,5.5);
}
function shakeOffset(){
  if(shakeT<=0) return [0,0];
  const k=shakeT/shakeDur, decay=k*k;
  const t=performance.now()/16.7;
  return [Math.sin(t*2.9+shakeSeed)*shakeAmp*decay,
          Math.cos(t*3.7+shakeSeed*1.3)*shakeAmp*0.72*decay];
}
function setShake(on){
  shakeOn=!!on; prefs.shake=shakeOn; savePrefs(); if(!shakeOn) shakeT=0;
  const b=document.getElementById('btn-shake');
  if(b){ b.textContent=shakeOn?'Shake: ON':'Shake: OFF';
    b.classList.toggle('active',!shakeOn); }
}
const CAPS={tileFx:130,particles:170,sigils:6,hands:6,orbs:16,auras:6,residues:36,lights:10,
  clouds:32,bolts:20,beams:6,storms:4,flashes:4};
// Orçamento global de efeitos (multidão de players): prioridade
// 2 = impacto/dano/player (nunca corta), 1 = normal, 0 = decoração/resíduo (corta primeiro).
// Qualidade efetiva pode degradar sozinha se o FPS cair e recuperar depois.
let userQuality='alto', quality='alto'; // alto | medio | baixo
const QUALITY_BUDGET={alto:{particles:170,tileFx:130,clouds:32,bolts:20,residues:36,bloom:0.44,bloomScale:0.5,lightSources:18},
  medio:{particles:120,tileFx:95,clouds:22,bolts:14,residues:24,bloom:0.32,bloomScale:0.4,lightSources:14},
  baixo:{particles:75,tileFx:65,clouds:14,bolts:10,residues:14,bloom:0.16,bloomScale:0.33,lightSources:10}};
function budget(){ return QUALITY_BUDGET[quality]; }
function evictLowest(arr,prioOf,incomingPrio){
  // remove o item mais antigo de menor prioridade se ele for menos importante que o novo
  let worst=-1,worstPrio=99;
  for(let i=0;i<arr.length;i++){ const p=prioOf(arr[i]); if(p<worstPrio){worstPrio=p;worst=i;} }
  if(worst>=0&&worstPrio<incomingPrio){ arr.splice(worst,1); return true; }
  if(worst>=0&&worstPrio===0&&incomingPrio===0){ arr.splice(worst,1); return true; }
  return false;
}
function effectCounts(){ return {particles:particles.length,tileFx:tileFx.length,clouds:clouds.length,
  bolts:bolts.length,residues:residues.length,hands:hands.length,orbs:orbs.length,sigils:sigils.length,
  lights:lights.length,storms:storms.length,beams:beams.length,flows:flows.length,quality,budget:budget()}; }
let shieldKind='arc'; // identidade do escudo ativo (segue o personagem)
function addFloat(x,y,text,color,opts={}){
  const n=parseFloat(text);
  const big=opts.big||(Number.isFinite(n)&&Math.abs(n)>=85);
  const mid=opts.mid||(Number.isFinite(n)&&Math.abs(n)>=52);
  floats.push({x:x+(Math.random()-0.5)*0.24,y,text:String(text),color,t:0,
    size:big?16:mid?13.5:11.5,pop:big?1:mid?0.55:0.25,dur:big?1.25:1.0});
}
// cada sqm ganha sub-elementos próprios (posição/altura/atraso) — vizinhos nunca idênticos
function spawnTileFx(x,y,kind,opts={}){
  if(cinematicReplacing()) return null;
  const cap=budget().tileFx;
  const prio=fxPrio(opts.prio??1);
  if(tileFx.length>=cap && !evictLowest(tileFx,f=>f.prio??1,prio)) return;
  // mort: poucas nuvens GRANDES e suaves em vez de enxame de partículas pequenas
  // outros players: metade dos sub-elementos por sqm
  const baseN = opts.parts??(kind==='mort'?1 : kind==='ice'?2 : kind==='earth'?2 : kind==='fire'?2 : 1);
  const n = opts.parts?baseN:(isOtherFx()?Math.max(1,Math.ceil(baseN/2)):baseN);
  const parts=[];
  for(let i=0;i<n;i++) parts.push({
    ox:opts.single?0:(Math.random()-0.5)*0.62, oy:opts.single?0:(Math.random()-0.5)*0.4,
    h:opts.single?1.35:0.75+Math.random()*0.85, w:opts.single?1.25:0.95+Math.random()*0.7,
    ph:Math.random()*Math.PI*2, lag:Math.random()*0.16, lean:(Math.random()-0.5)*0.5,
    dsx:0.78+Math.random()*0.55, dsy:0.82+Math.random()*0.45, skew:(Math.random()-0.5)*0.4});
  tileFx.push({x,y,kind,t:0,dur:opts.dur??0.95,delay:opts.delay??0,
    seed:((currentCastSeed^(x*374761393)^(y*668265263))>>>0)%100000,parts,edge:opts.edge??0,prio,origin:effectOrigin});
  // resíduo é assinatura de vocação: Arcanista não suja (exceto TERA, que é vida)
  if(opts.residue!==false && (kindClass(kind)==='conj'||kind==='earth')
      && Math.random()<(kind==='mort'?0.3:0.25)*fxScale())
    spawnResidue(x,y,kind,(opts.delay??0)+0.35);
}
function spawnResidue(x,y,kind,delay=0){
  if(kindClass(kind)==='arc'&&kind!=='earth') return; // Arcanista termina limpo
  if(residues.length>=budget().residues) residues.shift(); // consequência nova despeja a velha
  classStats.residues[kindClass(kind)]++;
  // consequência longa do Conjurador (3,5–5s): o chão lembra que ele passou
  residues.push({x,y,kind,t:-delay,dur:(kind==='mort'?4.4:kind==='fire'?3.8:kind==='hollow'?3.4:kind==='earth'?2.2:1.5)+Math.random()*0.7,seed:Math.random()*1000,
    ox:(Math.random()-0.5)*0.5,oy:(Math.random()-0.5)*0.4,r:0.28+Math.random()*0.3});
}
function spawnLight(x,y,color,radius=2.2,dur=0.7){
  if(lights.length>=CAPS.lights) lights.shift();
  lights.push({x,y,color,radius:Math.min(radius,2.4)*(isOtherFx()?0.65:1),t:0,dur,
    alphaScale:isOtherFx()?0.55:1,origin:effectOrigin});
  // o mesmo pulso vira fonte da iluminação dinâmica (cor da magia clareando o local)
  addDynLight(x,y,parseLightColor(color),Math.max(2.4,radius*1.9),
    isOtherFx()?0.45:0.85,dur,fxPrio(2));
}
function spawnSigil(x,y,opts={}){
  if(cinematicReplacing()) return null;
  // BÍBLIA: sigilo é assinatura de MORT. Arcanista usa geometria própria
  // (nós VIS / hexágonos SAN); Conjurador ocupa com matéria, sem sigilo de abertura.
  if(opts.style!=='satanic'||opts.manifest!=='sigilo-gigante'){ identityStats.sigilsCut++; return null; } // sigilo SÓ no mas mort
  if(sigils.length>=CAPS.sigils) sigils.shift();
  sigils.push({x,y,radius:Math.min(opts.radius??1.2,3.4)*(isOtherFx()?0.85:1),t:0,dur:opts.dur??1.0,
    color:opts.color||'rgba(196,130,255,0.66)',vol:!!opts.vol&&!isOtherFx(),seed:Math.random()*1000,
    follow:!!opts.follow,contract:opts.contract??0,style:opts.style||'rune',origin:effectOrigin});
}
function spawnHand(x,y,color,kind='mort'){
  if(cinematicReplacing()) return null;
  if(kind!=='mort'){ identityStats.handsCut++; return; } // mão esquelética = MORT, nunca hollow
  // mãos de outros players: metade nasce (custo alto por unidade)
  if(isOtherFx()&&(++otherFxCounter%2===0)) return;
  if(hands.length>=CAPS.hands) hands.shift();
  hands.push({x,y,t:0,dur:1.5,color:color||'#8f959d',seed:Math.random()*1000,origin:effectOrigin});
}
function spawnParticle(p){
  const prio=fxPrio(p.prio??1);
  if(isOtherFx()){
    otherFxCounter++;
    const keep=(p.prio??1)>=2 ? otherFxCounter%3!==0 : otherFxCounter%3===0;
    if(!keep) return; // outros: ~35% das partículas, impacto preservado
  }
  if(particles.length>=budget().particles && !evictLowest(particles,pt=>pt.prio??1,prio)) return;
  particles.push(Object.assign({x:0,y:0,vx:0,vy:0,t:0,dur:0.8,color:'#fff',size:2.5,
    mode:'free',grav:0,drag:0,prio:1,seed:Math.random()*1000,
    shape:p.shape||'mote',rot:Math.random()*Math.PI*2,vr:(Math.random()-0.5)*9},p,{prio,origin:effectOrigin}));
}
// canalização: partículas nascem do CENTRO do personagem e espiralam pra fora / pro orbe
function channelParticles(tx,ty,colors,count=20,shape='mote'){
  count=Math.max(2,Math.round(count*0.7*fxScale()));
  for(let i=0;i<count;i++){
    const a=(i/count)*Math.PI*2+Math.random()*0.5;
    spawnParticle({mode:'converge',
      x:player.px, y:player.py-0.35, sx:player.px, sy:player.py-0.35,
      mx:player.px+Math.cos(a)*0.85, my:player.py-0.35+Math.sin(a)*0.6,
      tx,ty,t:-Math.random()*0.06,dur:0.38,color:colors[i%colors.length],shape,
      size:1.4+Math.random()*1.4,prio:2});
  }
}
// brasas/faíscas/cinzas subindo dos sqm do campo, com velocidade própria por elemento
function fieldParticles(tiles,colors,mode='rise',shape='mote',kind=null){
  if(cinematicReplacing()) return null;
  if(!colors) return;
  if(kind&&kindClass(kind)==='arc'&&kind!=='earth') return; // dust nasce do objeto, não preenche área
  // fim do 'rise' universal: brasa sobe (fire), veneno borbulha (earth), sangue cai (mort)
  if(kind&&!['fire','earth','mort'].includes(kind)) return;
  const shuffled=tiles.slice().sort(()=>Math.random()-0.5);
  for(const [x,y] of shuffled.slice(0,Math.round((quality==='alto'?9:6)*fxScale()*supportScale))){ // suporte, não protagonista
    spawnParticle({mode,x:x+(Math.random()-0.5)*0.7,y:y+(Math.random()-0.5)*0.7,
      vx:(Math.random()-0.5)*0.5,vy:-(0.7+Math.random()*0.9),
      t:-Math.random()*0.45,dur:0.9+Math.random()*0.6,
      color:colors[(Math.random()*colors.length)|0],size:1.7+Math.random()*1.7,prio:0,shape});
  }
}
function burstParticles(x,y,colors,count=12,speed=2.2,shape='mote'){
  if(cinematicReplacing())count=Math.min(count,5);
  count=Math.max(2,Math.round(count*0.65*(isOtherFx()?0.45:1)));
  for(let i=0;i<count;i++){
    const a=Math.random()*Math.PI*2, v=speed*(0.4+Math.random()*0.9);
    spawnParticle({x,y:y-0.3,vx:Math.cos(a)*v,vy:Math.sin(a)*v*0.7-0.8,grav:2.4,drag:1.2,
      dur:0.45+Math.random()*0.4,color:colors[i%colors.length],size:1.7+Math.random()*1.7,prio:2,shape});
  }
}
// identidade por elemento = material, forma e movimento (nunca só recolor)
const ELEMENTS={
  fire:     {core:'#ffe98a',mid:'#ff8a2a',dark:'#c2430d',glow:'rgba(255,122,26,',parts:['#ffc23d','#ff8a2a','#ffe98a'],dust:'ember'},
  hollow:   {core:'#ffffff',mid:'#b79cff',dark:'#0a0618',glow:'rgba(140,110,255,',parts:['#e6dcff','#b79cff','#5a3fa8'],dust:'voidmote'}, // buraco negro/caveira
  mortRed:  {core:'#ffd9d9',mid:'#ff2e2e',dark:'#6b0606',glow:'rgba(255,40,40,',parts:['#ff5a4d','#ff2e2e','#ffb3a6'],dust:'ash'},
  mort:     {core:'#ffd9d9',mid:'#c0161d',dark:'#2a0507',glow:'rgba(255,40,40,',parts:['#ff5a4d','#c0161d','#8f0f14','#5e060a'],dust:'blood'}, // sangue + sigilo vermelho
  energy:   {core:'#ffffff',mid:'#b45cff',dark:'#4a148c',glow:'rgba(160,80,255,',parts:['#c77dff','#ffffff','#8a2be2'],dust:'spark'}, // VIS roxo ramificado p/ fora (hollow suga p/ dentro)
  ice:      {core:'#ffffff',mid:'rgba(189,234,255,0.62)',dark:'rgba(37,99,168,0.76)',glow:'rgba(130,210,255,',parts:['#bdeaff','#e8fbff','#c77dff'],dust:'shard'},
  holy:     {core:'#fffbe0',mid:'#ffe97a',dark:'#c89a24',glow:'rgba(255,220,110,',parts:['#ffe97a','#fffbe0','#ffffff'],dust:'mote'},
  earth:    {core:'#eaffc9',mid:'#57e51e',dark:'#173d0a',glow:'rgba(110,255,60,',parts:['#7CFC00','#57e51e','#c9f28a','#2f7a12'],dust:'droplet'}, // veneno tóxico
};

// ===== ILUMINAÇÃO DINÂMICA estilo Diablo =====
// Cave em penumbra marrom-azulada; fontes pontuais com falloff suave e cor
// clareiam o local (magia na cor do elemento, tocha quente, utevo lux).
// Luz PROPAGA por sqm caminhável (BFS, sem cortar canto): parede recebe luz
// na face mas bloqueia a passagem; pela porta/abertura a luz vaza e espalha.
// Render barato: grade de tiles (19x15) suavizada ao escalar, composta em
// 'multiply' (escurece/tinge) + passe aditivo leve (brilho colorido) + vinheta.
// HP/alvo/dano/UI são desenhados DEPOIS, sem escurecer e sem bloom.
const ELEMENT_LIGHT={
  fire:[255,122,26],hollow:[150,110,255],mort:[255,46,46],mortRed:[255,46,46],
  energy:[170,95,255],ice:[140,215,255],holy:[255,220,110],earth:[130,225,90]};
let lightOn=true, utevoT=0; const UTEVO_DUR=25;
const dynLights=[]; // pulsos temporários {x,y,rgb,radius,intensity,t,dur,prio,origin}
const lightStats={sources:0,gridCells:0,torches:0};
// tochas decorativas em sqm caminhável encostado na parede (dx,dy = rumo da parede)
const TORCHES=DAYLIGHT?[]:[
  {x:19,y:13,dx:-1,dy:0},{x:31,y:13,dx:1,dy:0},{x:19,y:15,dx:-1,dy:0},
  {x:29,y:5,dx:-1,dy:0},{x:9,y:13,dx:1,dy:0},{x:14,y:8,dx:-1,dy:0},
  {x:24,y:25,dx:-1,dy:0},{x:21,y:3,dx:1,dy:0}];
function parseLightColor(c){
  if(Array.isArray(c)) return c;
  if(typeof c==='string'){
    let m=c.match(/rgba?\((\d+),(\d+),(\d+)/);
    if(m) return [+m[1],+m[2],+m[3]];
    m=c.match(/^#([0-9a-f]{6})$/i);
    if(m){const n=parseInt(m[1],16);return [n>>16&255,n>>8&255,n&255];}
  }
  return [255,230,190];
}
function addDynLight(x,y,rgb,radius=3,intensity=0.8,dur=0.7,prio=1){
  const cap=budget().lightSources||20;
  const item={x,y,rgb:parseLightColor(rgb),radius,intensity,t:0,dur,
    prio:fxPrio(prio),origin:effectOrigin};
  if(dynLights.length>=cap && !evictLowest(dynLights,l=>l.prio,item.prio)) return null;
  dynLights.push(item); return item;
}
// luzes amostradas pelo campo da magia: a área inteira clareia na cor do elemento
function fieldLights(tiles,kind,intensity=0.75,dur=0.95){
  const rgb=ELEMENT_LIGHT[kind]||[255,230,190];
  const sorted=tiles.slice().sort((a,b)=>(a[2]??0)-(b[2]??0));
  const step=Math.max(1,Math.floor(sorted.length/5));
  for(let i=0;i<sorted.length;i+=step){
    const L=addDynLight(sorted[i][0],sorted[i][1],rgb,2.5,intensity*0.85,dur,1);
    if(L) L.t=-(sorted[i][2]??0)*0.05; // onda de luz seguindo a propagação SQM
  }
}
function setLight(on){
  lightOn=!!on; prefs.light=lightOn; savePrefs();
  const b=document.getElementById('btn-light');
  if(b){ b.textContent=lightOn?'Luz: ON':'Luz: OFF';
    b.classList.toggle('active',!lightOn); }
}
function collectLightSources(){
  const src=[];
  // personagem: luz fraca própria (sempre enxerga o entorno imediato)
  src.push({x:player.px,y:player.py,rgb:[255,196,130],radius:3.4,intensity:0.55+(player.moving?0:Math.sin(player.animT*2.1)*0.035),prio:3,kind:'player'});
  if(utevoT>0){ // utevo lux: halo grande quente ao redor do mago
    const fade=Math.min(1,utevoT/2);
    src.push({x:player.px,y:player.py-0.3,rgb:[255,242,205],radius:6.8,
      intensity:1.15*fade*(0.97+0.05*valueNoise(performance.now()/900,3.7,5150)),prio:3,kind:'utevo'});
  }
  for(const t of TORCHES){
    if(Math.abs(t.x-player.x)>10||Math.abs(t.y-player.y)>8) continue;
    const flick=0.82+0.34*valueNoise(t.x*2.7+performance.now()/620,t.y*3.1,9182)
      +(t.heat||0)*0.18; // ruído dessincronizado, não metrônomo senoidal
    src.push({x:t.x+t.dx*0.32,y:t.y+t.dy*0.32-0.25,rgb:[255,150,55],
      radius:4.3,intensity:0.9*flick,prio:0,kind:'torch',torch:t});
  }
  for(const L of dynLights){
    if(L.t<0) continue; const p=L.t/L.dur; if(p>=1) continue;
    const env=Math.sin(Math.min(1,p)*Math.PI);
    src.push({x:L.x,y:L.y,rgb:L.rgb,radius:L.radius,intensity:L.intensity*env,prio:L.prio,kind:'spell'});
  }
  for(const o of orbs) // hover clareia o caminho; hollow faz o contrário: apaga
    src.push({x:o.x,y:o.y,rgb:ELEMENT_LIGHT[o.kind]||[255,230,190],radius:2.3,
      intensity:o.kind==='hollow'?-0.85:(o.origin==='other'?0.4:0.8),prio:2,kind:'orb'});
  for(const r of rifts) // fenda suga a luz do entorno (massa, não glow roxo)
    src.push({x:r.follow?player.px:r.x,y:r.follow?player.py:r.y,rgb:[190,170,255],
      radius:2.2+2.4*r.scale,intensity:-1.15,prio:3,kind:'rift'});
  for(const sg of sigils)
    src.push({x:sg.follow?player.px:sg.x,y:sg.follow?player.py:sg.y,
      rgb:parseLightColor(sg.color),radius:sg.radius+1.4,intensity:0.5,prio:1,kind:'sigil'});
  const cap=budget().lightSources||20;
  src.sort((a,b)=>(b.prio-a.prio)||(Math.abs(b.intensity)-Math.abs(a.intensity)));
  return src.slice(0,cap);
}
const LIGHT_BW=VIEW_W+4, LIGHT_BH=VIEW_H+4; // BFS por SQM
const LIGHT_GW=LIGHT_BW*2, LIGHT_GH=LIGHT_BH*2; // amostragem meia-tile 38x30
let lightGridCanvas=null,lightTintCanvas=null;
try{
  lightGridCanvas=document.createElement('canvas');
  lightGridCanvas.width=LIGHT_GW; lightGridCanvas.height=LIGHT_GH;
  lightTintCanvas=document.createElement('canvas');
  lightTintCanvas.width=LIGHT_GW; lightTintCanvas.height=LIGHT_GH;
}catch(e){ lightGridCanvas=null; lightTintCanvas=null; }
const _lightR=new Float32Array(LIGHT_BW*LIGHT_BH);
const _lightG=new Float32Array(LIGHT_BW*LIGHT_BH);
const _lightB=new Float32Array(LIGHT_BW*LIGHT_BH);
let _vignetteGrad=null;
function computeLightGrid(camX,camY){
  const gx0=Math.floor(camX)-2, gy0=Math.floor(camY)-2;
  const r=_lightR,g=_lightG,b=_lightB; r.fill(0);g.fill(0);b.fill(0);
  const sources=collectLightSources();
  lightStats.sources=sources.length; lightStats.gridCells=LIGHT_GW*LIGHT_GH;
  lightStats.torches=sources.filter(s=>s.kind==='torch').length;
  for(const src of sources){
    const ox=Math.round(src.x), oy=Math.round(src.y);
    const maxD=Math.ceil(src.radius);
    const dist=new Map(); const q=[[ox,oy,0]]; dist.set(ox+','+oy,0);
    const add=(x,y,d,wall)=>{
      const ix=x-gx0, iy=y-gy0;
      if(ix<0||iy<0||ix>=LIGHT_BW||iy>=LIGHT_BH) return;
      const t=Math.max(0,1-d/(src.radius+0.6));
      const k=src.intensity*Math.pow(t,1.65)*(wall?0.8:1); // falloff com joelho suave
      if(Math.abs(k)<=0.004) return;
      const i=iy*LIGHT_BW+ix;
      r[i]+=src.rgb[0]/255*k; g[i]+=src.rgb[1]/255*k; b[i]+=src.rgb[2]/255*k;
    };
    add(ox,oy,0,blocked(ox,oy));
    for(let head=0;head<q.length;head++){
      const [x,y,d]=q[head];
      if(d>=maxD) continue;
      for(const [dx,dy] of PROP_STEPS){
        const nx=x+dx, ny=y+dy, k=nx+','+ny;
        if(dist.has(k)) continue;
        if(dx&&dy&&(blocked(x+dx,y)||blocked(x,y+dy))) continue;
        dist.set(k,d+1);
        if(blocked(nx,ny)){ add(nx,ny,d+1,true); continue; }
        add(nx,ny,d+1,false); q.push([nx,ny,d+1]);
      }
    }
  }
  return {gw:LIGHT_GW,gh:LIGHT_GH,bw:LIGHT_BW,bh:LIGHT_BH,gx0,gy0,r,g,b,sources};
}
function _sampleLight(grid,arr,fx,fy){
  const x0=Math.max(0,Math.min(grid.bw-1,Math.floor(fx))), y0=Math.max(0,Math.min(grid.bh-1,Math.floor(fy)));
  const x1=Math.min(grid.bw-1,x0+1), y1=Math.min(grid.bh-1,y0+1);
  const tx=Math.max(0,Math.min(1,fx-x0)), ty=Math.max(0,Math.min(1,fy-y0));
  const a=arr[y0*grid.bw+x0],bb=arr[y0*grid.bw+x1],c=arr[y1*grid.bw+x0],d=arr[y1*grid.bw+x1];
  return a+(bb-a)*tx+(c-a)*ty+(a-bb-c+d)*tx*ty;
}
function drawLighting(camX,camY){
  if(!lightOn||!lightGridCanvas) return;
  const grid=computeLightGrid(camX,camY);
  const lg=lightGridCanvas.getContext('2d'), tg=lightTintCanvas.getContext('2d');
  if(!lg||!tg) return;
  for(let iy=0;iy<LIGHT_GH;iy++)for(let ix=0;ix<LIGHT_GW;ix++){
    const fx=ix/2-0.25, fy=iy/2-0.25;
    const wx=grid.gx0+fx, wy=grid.gy0+fy;
    const pd=Math.hypot(wx-player.px,wy-player.py);
    const room=0.92+hash2(Math.floor(wx/6),Math.floor(wy/6),7331)*0.16; // variação por sala
    const ambK=Math.max(0.55,1.06-pd*0.045)*room*(1-roomDarken*0.45);
    const amb=DAYLIGHT?[0.94,0.96,0.85]:[0.34*ambK,0.315*ambK,0.40*ambK]; // penumbra escurece longe do jogador
    const lr=_sampleLight(grid,grid.r,fx,fy), lgv=_sampleLight(grid,grid.g,fx,fy), lb=_sampleLight(grid,grid.b,fx,fy);
    const mr=Math.max(0.03,Math.min(1,amb[0]+lr*0.82));
    const mg=Math.max(0.03,Math.min(1,amb[1]+lgv*0.82));
    const mb=Math.max(0.04,Math.min(1,amb[2]+lb*0.82));
    lg.fillStyle=`rgb(${(mr*255)|0},${(mg*255)|0},${(mb*255)|0})`;
    lg.fillRect(ix,iy,1,1);
    tg.fillStyle=`rgb(${Math.max(0,Math.min(255,lr*68))|0},${Math.max(0,Math.min(255,lgv*68))|0},${Math.max(0,Math.min(255,lb*68))|0})`;
    tg.fillRect(ix,iy,1,1);
  }
  const dx=(grid.gx0-camX)*TILE, dy=(grid.gy0-camY)*TILE;
  const dw=LIGHT_BW*TILE, dh=LIGHT_BH*TILE;
  ctx.save();
  ctx.imageSmoothingEnabled=true;
  ctx.globalCompositeOperation='multiply';
  ctx.drawImage(lightGridCanvas,dx,dy,dw,dh);
  ctx.globalCompositeOperation='lighter';
  ctx.globalAlpha=0.20; // tint reduzido: multiply manda, sprite original preservado
  ctx.drawImage(lightTintCanvas,dx,dy,dw,dh);
  ctx.globalAlpha=1;
  ctx.globalCompositeOperation='source-over';
  if(!DAYLIGHT&&!_vignetteGrad){
    _vignetteGrad=ctx.createRadialGradient(VIEW_PX_W/2,VIEW_PX_H/2,VIEW_PX_H*0.34,
      VIEW_PX_W/2,VIEW_PX_H/2,VIEW_PX_H*0.86);
    _vignetteGrad.addColorStop(0,'rgba(4,2,10,0)');
    _vignetteGrad.addColorStop(1,'rgba(4,2,10,0.44)');
  }
  if(!DAYLIGHT){ctx.fillStyle=_vignetteGrad; ctx.fillRect(0,0,VIEW_PX_W,VIEW_PX_H);}
  ctx.restore();
  ctx.imageSmoothingEnabled=true;
  // suporte da tocha por cima da escuridão; a chama vive na camada fx (bloom contido)
  for(const src of grid.sources){
    if(src.kind!=='torch') continue;
    const t=src.torch;
    const sx=(t.x+t.dx*0.34-camX)*TILE+16, sy=(t.y+t.dy*0.34-camY)*TILE+8;
    if(sx<-24||sx>504||sy<-24||sy>376) continue;
    ctx.fillStyle='#2c1a0c'; ctx.fillRect(sx-1.5,sy+4,3,9);
    ctx.fillStyle='#5a3d1e'; ctx.fillRect(sx-3,sy+3,6,3);
  }
}


// ===== VIDA AMBIENTAL: cadeia de reação, não enfeite =====
// Poeira só dentro da luz, um vento só (capa/chama/motes), tocha que deita,
// hollow sugando o ar, goteira com endereço, silêncio pós-mas, terra com memória.
const ambMotes=[], ambPuffs=[], groundMarks=[];
const DRIP_POINTS=(DAYLIGHT?[]:[[20,12],[26,18],[30,6],[14,9],[24,25],[9,13]])
  .filter(([x,y])=>!blocked(x,y)).map(([x,y],i)=>({x,y,t:1.2+i*1.7,period:3.4+i*0.9,drop:null,ring:0}));
function windAt(x,y){
  const t=performance.now()/1000;
  const gust=0.55+0.75*fbm(x*0.16+t*0.05,y*0.16-t*0.035,60606);
  const a=(fbm(x*0.22+t*0.045,y*0.22,70707)-0.5)*2.4+0.5;
  return [Math.cos(a)*0.16*gust,Math.sin(a)*0.07*gust,gust];
}
function lightApprox(x,y){
  let v=DAYLIGHT?0.86:0.10;
  const pd=Math.hypot(x-player.px,y-player.py);
  v+=Math.max(0,1-pd/(utevoT>0?6.8:3.4))*(utevoT>0?1.05:0.55);
  for(const t of TORCHES){ const d=Math.hypot(x-t.x,y-t.y); v+=Math.max(0,1-d/4.3)*0.85; }
  for(const L of dynLights){ if(L.t<0)continue; const d=Math.hypot(x-L.x,y-L.y);
    v+=Math.max(0,1-d/L.radius)*Math.abs(L.intensity)*0.7; }
  for(const r of rifts){ const wx=r.follow?player.px:r.x, wy=r.follow?player.py:r.y;
    const d=Math.hypot(x-wx,y-wy); v-=Math.max(0,1-d/(2.2+2.4*r.scale))*0.9; }
  return Math.max(0,Math.min(1.25,v));
}
function addGroundMark(x,y,kind='dirt',dur=24,scale=1){
  if(groundMarks.length>=90) groundMarks.shift();
  groundMarks.push({x,y,kind,t:0,dur,scale,seed:Math.random()*1000,
    ox:(Math.random()-0.5)*0.4,oy:(Math.random()-0.5)*0.3});
}
function spawnAmbPuff(x,y,opts={}){
  if(ambPuffs.length>70) ambPuffs.shift();
  ambPuffs.push({x,y,vx:opts.vx??(Math.random()-0.5)*0.35,vy:opts.vy??(-0.12-Math.random()*0.2),
    t:0,dur:opts.dur??0.75,size:opts.size??5,alpha:opts.alpha??0.20,grav:opts.grav??-0.08,
    color:opts.color||'196,168,128'});
}
function disturbAmbient(x,y,kind,power=1,isMas=false){
  castBlast={x,y,kind,t:0,power};
  if(isMas) ambientSilenceT=Math.max(ambientSilenceT,1.5); // silêncio depois do mas
  for(const m of ambMotes){
    const dx=m.x-x,dy=m.y-y,d=Math.max(0.4,Math.hypot(dx,dy));
    if(d<6){ const k=(1-d/6)*power*(kind==='hollow'?-1.5:1.15);
      m.vx+=dx/d*k; m.vy+=dy/d*k*0.55; }
  }
}
function _seedMote(m){
  const anchors=[...TORCHES,[player]];
  const a=anchors[(Math.random()*anchors.length)|0];
  const ax=a.px??a.x, ay=a.py??a.y;
  for(let i=0;i<8;i++){
    const x=ax+(Math.random()-0.5)*5.5, y=ay+(Math.random()-0.5)*4.2;
    if(!blocked(Math.round(x),Math.round(y))){ m.x=x;m.y=y;break; }
  }
  m.vx=(Math.random()-0.5)*0.08; m.vy=(Math.random()-0.5)*0.05;
  m.seed=Math.random()*1000; m.size=0.8+Math.random()*1.5;
}
for(let i=0;i<20;i++){ const m={x:player.px,y:player.py,vx:0,vy:0,seed:0,size:1}; _seedMote(m); ambMotes.push(m); }
let _lastStepPhase=0,_dragonStepPhase=0;
function updateAmbient(dt){
  ambientSilenceT=Math.max(0,ambientSilenceT-dt);
  if(castBlast){ castBlast.t+=dt; if(castBlast.t>1.4) castBlast=null; }
  dragonIntroT=Math.max(0,dragonIntroT-dt);
  const dragon=rotworms.find(r=>r.kind==='dragon');
  const dragonNear=dragon&&dragon.hp>0&&cheb(dragon,player)<=8;
  const darkTarget=(dragonIntroT>0?0.75:dragonNear?0.22:0);
  roomDarken+=(darkTarget-roomDarken)*(1-Math.pow(0.01,dt));
  const silenceK=ambientSilenceT>0?0.12:1;
  // motes: vento único + sucção hollow + sopro do cast + respiração do dragon
  const moteCap=quality==='alto'?20:quality==='medio'?14:8;
  polishStats.motes=Math.min(moteCap,ambMotes.length);
  for(let i=0;i<ambMotes.length;i++){
    const m=ambMotes[i]; if(i>=moteCap) continue;
    const [wx,wy]=windAt(m.x,m.y);
    m.vx+=(wx-m.vx)*(1-Math.pow(0.05,dt))*silenceK;
    m.vy+=(wy+Math.sin(performance.now()/900+m.seed)*0.018-m.vy)*(1-Math.pow(0.05,dt))*silenceK;
    for(const r of rifts){ const tx=r.follow?player.px:r.x,ty=(r.follow?player.py:r.y)-0.25;
      const dx=tx-m.x,dy=ty-m.y,d=Math.max(0.3,Math.hypot(dx,dy));
      if(d<4.2){ const k=(1-d/4.2)*2.6*dt; m.vx+=dx/d*k; m.vy+=dy/d*k; } }
    for(const o of orbs) if(o.kind==='hollow'){
      const dx=o.x-m.x,dy=o.y-m.y,d=Math.max(0.3,Math.hypot(dx,dy));
      if(d<2.6){ const k=(1-d/2.6)*2.0*dt; m.vx+=dx/d*k; m.vy+=dy/d*k; } }
    if(dragon&&dragon.hp>0){ const dx=m.x-dragon.px,dy=m.y-(dragon.py-0.6);
      const d=Math.max(0.5,Math.hypot(dx,dy));
      if(d<3.2){ const breath=Math.max(0,Math.sin(dragon.animT*2.3))*0.55*dt;
        m.vx+=dx/d*breath; m.vy+=dy/d*breath*0.6; } }
    m.x+=m.vx*dt*silenceK; m.y+=m.vy*dt*silenceK;
    if(Math.hypot(m.x-player.px,m.y-player.py)>11||blocked(Math.round(m.x),Math.round(m.y))) _seedMote(m);
  }
  // tochas reagem: passagem, sopro de cast, passo do dragon, hollow apaga um instante
  for(const t of TORCHES){
    let lean=windAt(t.x,t.y)[0]*1.15, heat=0;
    const pd=Math.hypot(player.px-t.x,player.py-t.y);
    if(pd<2.1&&player.moving){ lean+=Math.sign(t.x-player.px||1)*(2.1-pd)*0.20; heat+=0.25; }
    if(castBlast){ const d=Math.hypot(t.x-castBlast.x,t.y-castBlast.y);
      if(d<7){ const k=(1-d/7)*castBlast.power*Math.max(0,1-castBlast.t/1.1);
        lean+=Math.sign(t.x-castBlast.x||1)*k*(castBlast.kind==='hollow'?-0.55:0.75);
        heat+=castBlast.kind==='hollow'?-0.75*k:0.35*k; } }
    if(dragon&&dragon.hp>0&&dragon.moving){
      const d=Math.hypot(t.x-dragon.px,t.y-dragon.py);
      if(d<7) lean+=Math.sin(dragon.walkPhase*Math.PI*4+t.x)*(1-d/7)*0.13;
    }
    t.lean=(t.lean||0)+(Math.max(-0.75,Math.min(0.75,lean))-(t.lean||0))*(1-Math.pow(0.0005,dt));
    t.heat=(t.heat||0)+(Math.max(-0.85,Math.min(0.6,heat))-(t.heat||0))*(1-Math.pow(0.001,dt));
    if(Math.abs(t.lean)>0.28) polishStats.torchLeans++;
  }
  // goteira fixa: cai, anel no chão, brilho pega a luz próxima
  for(const d of DRIP_POINTS){
    if(Math.hypot(d.x-player.px,d.y-player.py)>10) continue;
    d.t-=dt; d.ring=Math.max(0,d.ring-dt);
    if(!d.drop&&d.t<=0){ d.drop={y:d.y-1.55,vy:0}; d.t=d.period*(0.8+Math.random()*0.5); }
    if(d.drop){ d.drop.vy+=7.5*dt; d.drop.y+=d.drop.vy*dt;
      if(d.drop.y>=d.y+0.28){ d.drop=null; d.ring=0.85; polishStats.drips++;
        spawnAmbPuff(d.x,d.y+0.25,{vy:-0.25,dur:0.4,size:3,alpha:0.16,color:'190,220,235'}); } }
  }
  // poeira de passo do jogador e peso do dragon
  if(player.moving&&Math.floor(player.walkPhase*2)!==Math.floor(_lastStepPhase*2)){
    spawnAmbPuff(player.px-Math.cos(player.faceAngle)*0.28,player.py+0.34,
      {vx:-player.velX*0.12,vy:-0.10,dur:0.65,size:4.5,alpha:0.17});
  }
  _lastStepPhase=player.walkPhase;
  if(dragon&&dragon.moving&&Math.floor(dragon.walkPhase*2)!==Math.floor(_dragonStepPhase*2)){
    for(let i=0;i<4;i++) spawnAmbPuff(dragon.px+(Math.random()-0.5)*1.8,dragon.py-1.7,
      {vy:0.75+Math.random()*0.5,grav:0.9,dur:1.05,size:5.5,alpha:0.15});
    spawnAmbPuff(dragon.px,dragon.py+0.65,{vy:-0.08,dur:0.9,size:10,alpha:0.14});
  }
  _dragonStepPhase=dragon?dragon.walkPhase:0;
  for(let i=ambPuffs.length-1;i>=0;i--){ const p=ambPuffs[i]; p.t+=dt;
    p.vy+=(p.grav||0)*dt; p.x+=p.vx*dt; p.y+=p.vy*dt;
    if(p.t>p.dur) ambPuffs.splice(i,1); }
  for(let i=groundMarks.length-1;i>=0;i--){ groundMarks[i].t+=dt;
    if(groundMarks[i].t>groundMarks[i].dur) groundMarks.splice(i,1); }
}
function drawAmbientGround(camX,camY){
  for(const m of groundMarks){
    const p=m.t/m.dur, alpha=(1-p)*(m.kind==='blood'?0.34:0.26);
    const cx=(m.x+m.ox-camX)*TILE+16, cy=(m.y+m.oy-camY)*TILE+25;
    if(cx<-40||cx>520||cy<-40||cy>392) continue;
    ctx.save(); ctx.globalAlpha=alpha;
    ctx.fillStyle=m.kind==='blood'?'#3d0709':m.kind==='scorch'?'#17100b':'#2b1d11';
    ctx.beginPath(); ctx.ellipse(cx,cy,15*m.scale,6.5*m.scale,Math.sin(m.seed)*0.5,0,7); ctx.fill();
    ctx.globalAlpha=alpha*0.7; ctx.fillStyle=m.kind==='blood'?'#5e0a0e':'#4a3520';
    for(let i=0;i<4;i++){ const a=m.seed+i*1.7;
      ctx.beginPath(); ctx.ellipse(cx+Math.cos(a)*8*m.scale,cy+Math.sin(a)*3*m.scale,3.2,1.5,a,0,7); ctx.fill(); }
    ctx.restore();
  }
  for(const d of DRIP_POINTS){
    if(d.ring<=0) continue;
    const p=1-d.ring/0.85, cx=(d.x-camX)*TILE+16, cy=(d.y-camY)*TILE+25;
    const li=lightApprox(d.x,d.y);
    ctx.save(); ctx.globalCompositeOperation='lighter';
    ctx.strokeStyle=`rgba(190,225,245,${(1-p)*0.42*Math.min(1,li+0.15)})`; ctx.lineWidth=1.3;
    ctx.beginPath(); ctx.ellipse(cx,cy,3+p*13,(3+p*13)*0.36,0,0,7); ctx.stroke();
    ctx.restore();
  }
}
function drawAmbientAir(camX,camY){
  const moteCap=quality==='alto'?20:quality==='medio'?14:8;
  ctx.save();
  for(let i=0;i<Math.min(moteCap,ambMotes.length);i++){
    const m=ambMotes[i], li=lightApprox(m.x,m.y);
    if(li<0.16) continue; // poeira só existe dentro da luz
    const sx=(m.x-camX)*TILE+16, sy=(m.y-camY)*TILE+10;
    if(sx<-10||sx>490||sy<-10||sy>362) continue;
    ctx.globalCompositeOperation='lighter';
    ctx.fillStyle=`rgba(255,238,205,${Math.min(0.5,(li-0.12)*0.52)})`;
    ctx.beginPath(); ctx.arc(sx,sy,m.size,0,7); ctx.fill();
  }
  ctx.globalCompositeOperation='source-over';
  for(const p of ambPuffs){
    const k=p.t/p.dur, sx=(p.x-camX)*TILE+16, sy=(p.y-camY)*TILE+16;
    if(sx<-30||sx>510||sy<-30||sy>382) continue;
    ctx.fillStyle=`rgba(${p.color},${p.alpha*(1-k)})`;
    ctx.beginPath(); ctx.ellipse(sx,sy,p.size*(0.7+k*0.9),p.size*0.42*(0.7+k*0.7),0,0,7); ctx.fill();
  }
  for(const d of DRIP_POINTS){
    if(!d.drop) continue;
    const sx=(d.x-camX)*TILE+16, sy=(d.drop.y-camY)*TILE+16;
    const li=lightApprox(d.x,d.drop.y);
    ctx.globalCompositeOperation='lighter';
    ctx.fillStyle=`rgba(200,232,250,${0.25+Math.min(0.6,li*0.55)})`;
    ctx.beginPath(); ctx.ellipse(sx,sy,1.5,3.4,0,0,7); ctx.fill();
    ctx.globalCompositeOperation='source-over';
  }
  ctx.restore(); ctx.globalAlpha=1;
}
function drawTorchFlamesFx(camX,camY){
  // chama na camada de magia: bloom contido, inclina com vento/reação
  for(const t of TORCHES){
    if(Math.abs(t.x-player.x)>10||Math.abs(t.y-player.y)>8) continue;
    const sx=(t.x+t.dx*0.34-camX)*TILE+16, sy=(t.y+t.dy*0.34-camY)*TILE+8;
    if(sx<-24||sx>504||sy<-24||sy>376) continue;
    const frame=Math.floor(performance.now()/115+t.x*3+t.y)%3;
    const flick=0.90+0.22*valueNoise(t.x*4+performance.now()/540,t.y,4242)+(t.heat||0)*0.12;
    const lean=(t.lean||0)+windAt(t.x,t.y)[0]*0.55;
    drawSpr((SPR.flame[(t.x+t.y)%SPR.flame.length]||[])[frame],sx+lean*7,sy-4,16*flick,22*flick,
      Math.max(0.25,0.94+(t.heat||0)*0.25),lean*0.55);
    if(hash2(t.x,Math.floor(performance.now()/1400),991)<0.012)
      spawnAmbPuff(t.x+t.dx*0.34,t.y-0.55,{vy:-0.55,dur:0.8,size:2.4,alpha:0.22,color:'255,170,80'});
  }
}

// ===== ATLAS DE SPRITES DE MAGIA (pré-renderizado 1x no carregamento) =====
// Sprites texturizados com ruído, erosão de borda, sombreamento e highlights,
// gerados proceduralmente em offscreen. Efeitos usam drawImage desses sprites
// (barato) em vez de primitivas cruas (elipse/triângulo/gradiente liso).
function mulberry(seed){let a=seed>>>0;return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
function makeSpr(w,h,fn){const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');if(!g)throw new Error('canvas 2d indisponível');g.imageSmoothingEnabled=true;fn(g,w,h);return c;}
function sprSpeckle(g,rng,colors,n,x0,y0,x1,y1,s0=1,s1=3){
  for(let i=0;i<n;i++){g.globalAlpha=0.25+rng()*0.65;g.fillStyle=colors[(rng()*colors.length)|0];
    const s=s0+rng()*(s1-s0);g.fillRect(x0+rng()*(x1-x0),y0+rng()*(y1-y0),s,s*(0.5+rng()));}
  g.globalAlpha=1;
}
function sprErode(g,rng,n,x0,y0,x1,y1){
  g.save();g.globalCompositeOperation='destination-out';
  for(let i=0;i<n;i++){g.globalAlpha=0.35+rng()*0.65;const s=1+rng()*4;
    g.beginPath();g.arc(x0+rng()*(x1-x0),y0+rng()*(y1-y0),s,0,7);g.fill();}
  g.restore();g.globalAlpha=1;
}
function blobPath(g,rng,cx,cy,rx,ry,wob=0.22){
  g.beginPath();const n=14;
  for(let i=0;i<=n;i++){const a=i/n*Math.PI*2;const rr=1+(rng()-0.5)*2*wob;
    const x=cx+Math.cos(a)*rx*rr,y=cy+Math.sin(a)*ry*rr;
    i?g.lineTo(x,y):g.moveTo(x,y);}
  g.closePath();
}
function flameTongue(g,rng,cx,baseY,w,h,lean,colors){
  // língua recortada: silhueta dentada com pontas se separando, camadas internas
  const layers=[[1,colors[0]],[0.78,colors[1]],[0.56,colors[2]],[0.36,colors[3]],[0.18,colors[4]]];
  for(const [f,col] of layers){
    g.fillStyle=col;g.beginPath();
    const ww=w*f,hh=h*(0.55+0.45*f),tipX=cx+lean*hh;
    g.moveTo(cx-ww,baseY);
    const steps=7;
    for(let i=1;i<=steps;i++){const t=i/steps;
      const x=cx-ww*(1-t)+tipX*t+Math.sin(t*9+rng()*2)*ww*0.16*(1-t);
      const y=baseY-hh*t;
      g.lineTo(x-(i%2?ww*0.14:0),y);}
    for(let i=steps;i>=0;i--){const t=i/steps;
      const x=cx+ww*(1-t)+tipX*t+Math.sin(t*8+rng()*2)*ww*0.14*(1-t);
      const y=baseY-hh*t;
      g.lineTo(x+(i%2?ww*0.14:0),y);}
    g.closePath();g.fill();
  }
}
function makeFlame(seed,frame){
  return makeSpr(96,128,(g)=>{
    const rng=mulberry(seed*97+frame*131);
    // fumaça texturizada no topo
    for(let i=0;i<9;i++){const x=48+(rng()-0.5)*44+frame*5,y=16+rng()*30,r=7+rng()*13;
      const gr=g.createRadialGradient(x,y,1,x,y,r);
      gr.addColorStop(0,'rgba(70,58,50,0.42)');gr.addColorStop(1,'rgba(40,32,28,0)');
      g.fillStyle=gr;g.beginPath();g.arc(x,y,r,0,7);g.fill();}
    const cols=['#8f2404','#c2430d','#f06414','#ff9a2a','#ffd76b'];
    flameTongue(g,rng,48,124,34,104+frame*6,(rng()-0.5)*0.22+frame*0.05,cols);
    flameTongue(g,rng,30,124,20,72+frame*8,-0.24-rng()*0.12,cols);
    flameTongue(g,rng,67,124,19,78-frame*5,0.26+rng()*0.12,cols);
    flameTongue(g,rng,48,124,15,52,0.05,['#c2430d','#f06414','#ff9a2a','#ffd76b','#fff3c4']);
    // veios internos de luz e brasas
    g.globalCompositeOperation='lighter';
    for(let i=0;i<16;i++){g.globalAlpha=0.35+rng()*0.5;g.fillStyle=i%3?'#ffd76b':'#fff8dd';
      const x=48+(rng()-0.5)*36,y=124-rng()*82;g.fillRect(x,y,2,4+rng()*10);}
    g.globalCompositeOperation='source-over';g.globalAlpha=1;
    sprSpeckle(g,rng,['#5e1602','#ffcf6b','#fff3c4'],130,16,28,80,124,1,2.6);
    sprErode(g,rng,90,12,8,84,126);
  });
}
function makeSmoke(seed,pal){
  return makeSpr(128,96,(g)=>{
    const rng=mulberry(seed*57+11);
    for(let i=0;i<42;i++){
      const a=rng()*Math.PI*2,rr=Math.pow(rng(),0.6);
      const x=64+Math.cos(a)*rr*44,y=50+Math.sin(a)*rr*25,r=10+rng()*22;
      const gr=g.createRadialGradient(x-r*0.3,y-r*0.35,1,x,y,r);
      gr.addColorStop(0,pal[2]);gr.addColorStop(0.55,pal[1]);gr.addColorStop(1,pal[0]);
      g.globalAlpha=0.5+rng()*0.4;g.fillStyle=gr;
      blobPath(g,rng,x,y,r,r*0.72,0.3);g.fill();
    }
    g.globalAlpha=1;
    // topo iluminado, base escura: sombreamento interno
    for(let i=0;i<18;i++){const x=24+rng()*80,y=24+rng()*22;
      g.globalAlpha=0.16+rng()*0.25;g.fillStyle=pal[3];
      blobPath(g,rng,x,y,7+rng()*13,4+rng()*6,0.35);g.fill();}
    for(let i=0;i<14;i++){const x=22+rng()*84,y=58+rng()*24;
      g.globalAlpha=0.2+rng()*0.3;g.fillStyle=pal[4];
      blobPath(g,rng,x,y,8+rng()*14,4+rng()*7,0.35);g.fill();}
    g.globalAlpha=1;
    sprSpeckle(g,rng,[pal[3],pal[4]],180,10,12,118,86,1,2.4);
    sprErode(g,rng,150,4,4,124,92);
  });
}
function makeCrystal(seed){
  return makeSpr(96,128,(g)=>{
    const rng=mulberry(seed*73+5);
    const cx=48,base=124,tipX=cx+(rng()-0.5)*16,tipY=4+rng()*10;
    const facets=[
      [tipX,tipY,cx+30,base-28,cx+8,base,'rgba(29,78,134,0.78)'],
      [tipX,tipY,cx+8,base,cx-14,base,'rgba(77,159,216,0.72)'],
      [tipX,tipY,cx-14,base,cx-32,base-34,'#2563a8'],
      [tipX,tipY,cx-8,base-46,cx+10,base-58,'#bdeaff'],
      [tipX,tipY,cx+10,base-58,cx+22,base-30,'#c77dff'],
    ];
    for(const [x1,y1,x2,y2,x3,y3,col] of facets){
      g.fillStyle=col;g.beginPath();g.moveTo(x1,y1);g.lineTo(x2,y2);g.lineTo(x3,y3);g.closePath();g.fill();}
    // lâminas laterais em leque (referência: erupção, não cristal único)
    for(const [bx2,tx2,ty2,col] of [[cx-42,cx-34,base-64-rng()*16,'rgba(52,125,190,0.80)'],
        [cx-30,cx-22,base-84-rng()*14,'rgba(110,190,240,0.78)'],
        [cx+18,cx+34,base-72-rng()*14,'rgba(150,220,252,0.80)'],
        [cx+30,cx+44,base-50-rng()*12,'rgba(80,165,225,0.76)']]){
      g.fillStyle=col;g.beginPath();
      g.moveTo(bx2,base);g.lineTo(tx2,ty2);g.lineTo(bx2+16,base);g.closePath();g.fill();
      g.strokeStyle='rgba(255,255,255,0.9)';g.lineWidth=1.6;
      g.beginPath();g.moveTo(bx2,base);g.lineTo(tx2,ty2);g.lineTo(bx2+16,base);g.stroke();
    }
    // fragmentos na base
    for(let i=0;i<7;i++){ const fx=cx-38+rng()*76, fh=6+rng()*12;
      g.fillStyle='rgba(205,242,255,0.92)';g.beginPath();
      g.moveTo(fx,base);g.lineTo(fx+3,base-fh);g.lineTo(fx+7,base);g.closePath();g.fill(); }
    // brilho interno e arestas
    g.globalCompositeOperation='lighter';
    const gr=g.createRadialGradient(cx,base-52,2,cx,base-52,44);
    gr.addColorStop(0,'rgba(220,248,255,0.75)');gr.addColorStop(1,'rgba(120,200,255,0)');
    g.fillStyle=gr;g.beginPath();g.arc(cx,base-52,44,0,7);g.fill();
    g.globalCompositeOperation='source-over';
    g.strokeStyle='rgba(255,255,255,0.95)';g.lineWidth=2;
    g.beginPath();g.moveTo(tipX,tipY);g.lineTo(cx-8,base-46);g.stroke();
    g.strokeStyle='rgba(220,248,255,0.65)';g.lineWidth=1.2;
    for(let i=0;i<7;i++){ // rachaduras
      let x=cx+(rng()-0.5)*36,y=base-20-rng()*70;g.beginPath();g.moveTo(x,y);
      for(let s=0;s<4;s++){x+=(rng()-0.5)*14;y+=8+rng()*12;g.lineTo(x,y);}g.stroke();}
    sprSpeckle(g,rng,['#ffffff','#dff6ff','#2563a8'],150,14,10,82,124,1,2.2);
    sprErode(g,rng,45,10,4,86,126);
  });
}
function makeRoot(seed){
  return makeSpr(128,128,(g)=>{
    const rng=mulberry(seed*89+3);
    const lean=(rng()-0.5)*36;
    const joints=[[64,126],[64+lean*0.25,92],[64+lean*0.62,56],[64+lean,18]];
    // galhos laterais
    const branches=[[[64+lean*0.4,76],[38+rng()*8,52],[24,30]],[[64+lean*0.62,56],[92-rng()*8,38],[106,18]],[[64+lean*0.25,92],[42,78],[30,62]]];
    function limb(pts,w0){
      for(let s=0;s<pts.length-1;s++){
        const w=w0*(1-s*0.28);
        g.lineCap='round';
        g.strokeStyle='#38200e';g.lineWidth=w+3;
        g.beginPath();g.moveTo(pts[s][0],pts[s][1]);g.lineTo(pts[s+1][0],pts[s+1][1]);g.stroke();
        g.strokeStyle='#6f4420';g.lineWidth=w;
        g.beginPath();g.moveTo(pts[s][0],pts[s][1]);g.lineTo(pts[s+1][0],pts[s+1][1]);g.stroke();
        g.strokeStyle='#96602f';g.lineWidth=Math.max(1.4,w*0.42);
        g.beginPath();g.moveTo(pts[s][0]-w*0.2,pts[s][1]);g.lineTo(pts[s+1][0]-w*0.16,pts[s+1][1]);g.stroke();
      }
    }
    branches.forEach(b=>limb(b,7));
    limb(joints,15);
    // casca: veios, nós e rachaduras
    for(let i=0;i<46;i++){const t=rng();const x=64+lean*t+(rng()-0.5)*13,y=126-t*104;
      g.globalAlpha=0.5+rng()*0.5;g.strokeStyle=rng()<0.6?'#2e1a09':'#b57e42';g.lineWidth=1+rng()*1.6;
      g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+(rng()-0.5)*7,y-8-rng()*14,x+(rng()-0.5)*10,y-16-rng()*18);g.stroke();}
    g.globalAlpha=1;
    for(let i=0;i<6;i++){const x=64+lean*rng()+(rng()-0.5)*10,y=40+rng()*76;
      g.fillStyle='#4a2c14';g.beginPath();g.ellipse(x,y,4.5,6,0.3,0,7);g.fill();
      g.strokeStyle='#96602f';g.lineWidth=1.4;g.beginPath();g.ellipse(x,y,6.5,8.5,0.3,0,7);g.stroke();}
    // folhas desenhadas nas pontas
    const tips=[joints[3],branches[0][2],branches[1][2],branches[2][2]];
    for(const [tx,ty] of tips) for(let i=0;i<7;i++){
      const a=rng()*Math.PI*2,x=tx+Math.cos(a)*(4+rng()*13),y=ty+Math.sin(a)*(3+rng()*9);
      g.save();g.translate(x,y);g.rotate(a);
      g.fillStyle=['#2f7a12','#57c91e','#9ed65a','#3c9420'][(rng()*4)|0];
      g.beginPath();g.moveTo(-9,0);g.quadraticCurveTo(0,-5.5,10,0);g.quadraticCurveTo(0,5.5,-9,0);g.fill();
      g.strokeStyle='#1e5210';g.lineWidth=1;g.beginPath();g.moveTo(-9,0);g.lineTo(10,0);g.stroke();
      g.restore();
    }
    sprSpeckle(g,rng,['#2e1a09','#b57e42','#57c91e'],120,18,8,112,126,1,2.2);
    sprErode(g,rng,35,10,4,118,128);
  });
}
function makePool(seed){
  return makeSpr(128,64,(g)=>{
    const rng=mulberry(seed*61+7);
    blobPath(g,rng,64,34,56,20,0.16);g.fillStyle='#1e5210';g.fill();
    blobPath(g,rng,64,32,50,17,0.18);g.fillStyle='#2f7a12';g.fill();
    blobPath(g,rng,58,30,40,13,0.2);g.fillStyle='#43a816';g.fill();
    blobPath(g,rng,50,27,26,8,0.22);g.fillStyle='#57c91e';g.fill();
    // brilho glossy e bolhas
    g.globalCompositeOperation='lighter';
    for(let i=0;i<9;i++){const x=26+rng()*72,y=22+rng()*18;
      g.globalAlpha=0.25+rng()*0.45;g.fillStyle='#c9f28a';
      g.beginPath();g.ellipse(x,y,5+rng()*13,2+rng()*3,-0.15,0,7);g.fill();}
    g.globalCompositeOperation='source-over';g.globalAlpha=1;
    for(let i=0;i<22;i++){const x=20+rng()*88,y=20+rng()*26,r=1.6+rng()*4.6;
      g.strokeStyle='rgba(201,242,138,0.9)';g.lineWidth=1.3;
      g.beginPath();g.arc(x,y,r,0,7);g.stroke();
      g.fillStyle='rgba(234,255,201,0.85)';g.beginPath();g.arc(x-r*0.3,y-r*0.3,r*0.32,0,7);g.fill();}
    sprSpeckle(g,rng,['#173d0a','#9ed65a','#eaffc9'],130,12,12,116,54,1,2.4);
    sprErode(g,rng,70,4,8,124,58);
  });
}
function drawSkullShape(g,rng,cx,cy,R,bone,shade,eye){
  // crânio detalhado: caixa craniana sombreada, órbitas, nariz, dentes, rachaduras
  const gr=g.createRadialGradient(cx-R*0.35,cy-R*0.45,R*0.1,cx,cy,R*1.15);
  gr.addColorStop(0,bone);gr.addColorStop(0.62,shade);gr.addColorStop(1,'#6d6250');
  g.fillStyle=gr;
  g.beginPath();g.ellipse(cx,cy-R*0.12,R*0.86,R*0.95,0,0,7);g.fill();
  g.fillRect(cx-R*0.48,cy+R*0.48,R*0.96,R*0.44); // mandíbula
  g.beginPath();g.ellipse(cx,cy+R*0.88,R*0.48,R*0.16,0,0,7);g.fill();
  // maçãs do rosto sombreadas
  g.globalAlpha=0.5;g.fillStyle=shade;
  g.beginPath();g.ellipse(cx-R*0.62,cy+R*0.34,R*0.24,R*0.34,0.3,0,7);g.fill();
  g.beginPath();g.ellipse(cx+R*0.62,cy+R*0.34,R*0.24,R*0.34,-0.3,0,7);g.fill();
  g.globalAlpha=1;
  // órbitas profundas + olhos
  for(const s of [-1,1]){
    g.fillStyle='#0b0906';
    g.beginPath();g.ellipse(cx+s*R*0.36,cy-R*0.05,R*0.23,R*0.3,s*0.12,0,7);g.fill();
    g.globalCompositeOperation='lighter';g.fillStyle=eye;
    g.beginPath();g.arc(cx+s*R*0.36,cy-R*0.03,R*0.1,0,7);g.fill();
    g.globalAlpha=0.45;g.beginPath();g.arc(cx+s*R*0.36,cy-R*0.03,R*0.2,0,7);g.fill();
    g.globalAlpha=1;g.globalCompositeOperation='source-over';
  }
  g.fillStyle='#0b0906';
  g.beginPath();g.moveTo(cx,cy+R*0.18);g.lineTo(cx-R*0.16,cy+R*0.52);g.lineTo(cx+R*0.16,cy+R*0.52);g.closePath();g.fill();
  // dentes com separações
  g.fillStyle=bone;g.fillRect(cx-R*0.42,cy+R*0.58,R*0.84,R*0.3);
  g.strokeStyle='rgba(70,58,42,0.9)';g.lineWidth=1.4;
  for(let i=-3;i<=3;i++){g.beginPath();g.moveTo(cx+i*R*0.13,cy+R*0.58);g.lineTo(cx+i*R*0.13,cy+R*0.9);g.stroke();}
  g.beginPath();g.moveTo(cx-R*0.42,cy+R*0.74);g.lineTo(cx+R*0.42,cy+R*0.74);g.stroke();
  // rachaduras e manchas
  g.strokeStyle='rgba(80,66,48,0.85)';g.lineWidth=1.3;
  for(let i=0;i<5;i++){let x=cx+(rng()-0.5)*R*1.1,y=cy-R*0.85+rng()*R*0.5;
    g.beginPath();g.moveTo(x,y);
    for(let s=0;s<4;s++){x+=(rng()-0.5)*R*0.3;y+=R*0.16;g.lineTo(x,y);}g.stroke();}
  sprSpeckle(g,rng,[shade,'#fff6df'],90,cx-R,cy-R,cx+R,cy+R,1,2.2);
}
function makeSkull(seed,eye,bone='#efe4c8',shade='#b8a888'){
  return makeSpr(96,96,(g)=>{const rng=mulberry(seed*43+9);
    drawSkullShape(g,rng,48,44,36,bone,shade,eye);sprErode(g,rng,28,8,4,88,92);});
}
function makeHand(seed,grip){
  return makeSpr(128,160,(g)=>{
    const rng=mulberry(seed*37+(grip?5:1));
    const bone='#ece2c8',shade='#b3a180',dark='#7d6f55';
    function boneSeg(x1,y1,x2,y2,w){
      g.lineCap='round';
      g.strokeStyle=dark;g.lineWidth=w+3;g.beginPath();g.moveTo(x1,y1);g.lineTo(x2,y2);g.stroke();
      g.strokeStyle=bone;g.lineWidth=w;g.beginPath();g.moveTo(x1,y1);g.lineTo(x2,y2);g.stroke();
      g.strokeStyle=shade;g.lineWidth=Math.max(1.2,w*0.34);
      g.beginPath();g.moveTo(x1+w*0.18,y1);g.lineTo(x2+w*0.18,y2);g.stroke();
      for(const [x,y] of [[x1,y1],[x2,y2]]){
        g.fillStyle=bone;g.beginPath();g.arc(x-w*0.28,y,w*0.42,0,7);g.fill();
        g.beginPath();g.arc(x+w*0.28,y,w*0.42,0,7);g.fill();
        g.fillStyle=shade;g.beginPath();g.arc(x+w*0.2,y+w*0.16,w*0.24,0,7);g.fill();
      }
    }
    // antebraço: rádio e ulna
    boneSeg(52,158,56,96,10);boneSeg(76,158,72,96,9);
    // palma: metacarpos
    const palm=[[40,92],[54,88],[68,88],[82,92],[34,104]];
    for(const [x,y] of palm) boneSeg(64,104,x,y,7);
    g.fillStyle=shade;g.globalAlpha=0.55;
    g.beginPath();g.ellipse(64,96,24,15,0,0,7);g.fill();g.globalAlpha=1;
    // dedos: 3 falanges + unha garra
    const fingers=[[-26,-34,0.82],[-9,-46,1.05],[8,-48,1],[24,-40,0.88],[-36,-8,0.68]];
    fingers.forEach(([ox,oy,len],fi)=>{
      let x=64+ox*0.72,y=90+oy*0.22;
      let ang=-Math.PI/2+ox*0.014;
      for(let seg=0;seg<3;seg++){
        const L=(22-seg*4.5)*len;
        const nx=x+Math.cos(ang)*L,ny=y+Math.sin(ang)*L;
        boneSeg(x,y,nx,ny,7.5-seg*1.7);
        x=nx;y=ny;
        ang+=grip*(0.5+seg*0.34)*(ox<0?1:-1)*0.62+0.1;
      }
      // garra
      g.fillStyle='#d8cba8';g.beginPath();
      g.moveTo(x,y);g.lineTo(x+Math.cos(ang)*11,y+Math.sin(ang)*11);
      g.lineTo(x+Math.cos(ang+1.2)*5,y+Math.sin(ang+1.2)*5);g.closePath();g.fill();
    });
    sprSpeckle(g,rng,[shade,'#fff6df',dark],140,18,6,112,158,1,2.2);
    sprErode(g,rng,30,12,2,116,160);
  });
}
function runeGlyph(g,rng,x,y,s,col){
  g.save();g.translate(x,y);g.strokeStyle=col;g.lineWidth=2;g.lineCap='round';
  const kind=(rng()*5)|0;
  g.beginPath();g.moveTo(0,-s);g.lineTo(0,s);g.stroke();
  if(kind===0){g.beginPath();g.moveTo(0,-s);g.lineTo(s*0.8,-s*0.2);g.lineTo(0,s*0.45);g.stroke();}
  else if(kind===1){g.beginPath();g.moveTo(0,-s*0.6);g.lineTo(s*0.85,0);g.lineTo(0,s*0.6);g.stroke();}
  else if(kind===2){g.beginPath();g.moveTo(-s*0.7,-s*0.5);g.lineTo(s*0.7,s*0.5);
    g.moveTo(s*0.7,-s*0.5);g.lineTo(-s*0.7,s*0.5);g.stroke();}
  else if(kind===3){g.beginPath();g.arc(0,0,s*0.62,0,7);g.stroke();}
  else{g.beginPath();g.moveTo(0,-s);g.lineTo(s*0.75,s*0.7);g.lineTo(-s*0.75,s*0.7);g.closePath();g.stroke();}
  g.restore();
}
function makeSigil(seed,style){
  return makeSpr(256,256,(g)=>{
    const rng=mulberry(seed*29+13);const cx=128,cy=128;
    const pal=style==='satanic'?['#ff2e2e','#ffd9d9','#6b0606']
      :style==='void'?['#b79cff','#e6dcff','#24104d']
      :style==='fire'?['#ff8a2a','#ffd76b','#7a2c05']
      :['#c77dff','#ffffff','#1d4e86'];
    g.globalCompositeOperation='lighter';
    const halo=g.createRadialGradient(cx,cy,30,cx,cy,126);
    halo.addColorStop(0,'rgba(0,0,0,0)');halo.addColorStop(0.82,pal[0]+'22');halo.addColorStop(1,'rgba(0,0,0,0)');
    g.fillStyle=halo;g.beginPath();g.arc(cx,cy,126,0,7);g.fill();
    g.globalCompositeOperation='source-over';
    function ring(r,w,col,alpha=1,dash){
      g.globalAlpha=alpha;g.strokeStyle=col;g.lineWidth=w;
      if(dash)g.setLineDash(dash);
      g.beginPath();g.arc(cx,cy,r,0,7);g.stroke();g.setLineDash([]);g.globalAlpha=1;
    }
    ring(118,7,pal[0],0.28);ring(118,3,pal[0]);ring(112,1.4,pal[1],0.9);
    ring(88,2.4,pal[0]);ring(84,1.1,pal[1],0.75);
    ring(62,2,pal[0],0.9);ring(100,1.6,pal[0],0.65,[7,6]);
    // runas entre anéis
    for(let i=0;i<24;i++){const a=i/24*Math.PI*2;
      runeGlyph(g,rng,cx+Math.cos(a)*100,cy+Math.sin(a)*100,6.5,pal[0]);}
    for(let i=0;i<12;i++){const a=i/12*Math.PI*2+0.26;
      runeGlyph(g,rng,cx+Math.cos(a)*74,cy+Math.sin(a)*74,5,pal[1]);}
    // marcas radiais
    g.strokeStyle=pal[0];g.lineWidth=2;
    for(let i=0;i<36;i++){const a=i/36*Math.PI*2;const r1=i%3?108:104;
      g.beginPath();g.moveTo(cx+Math.cos(a)*r1,cy+Math.sin(a)*r1);
      g.lineTo(cx+Math.cos(a)*118,cy+Math.sin(a)*118);g.stroke();}
    if(style==='satanic'){
      for(const [w,col,al] of [[9,'rgba(255,46,46,0.30)',1],[4,'#ff2e2e',1],[1.6,'#ffd9d9',0.9]]){
        g.globalAlpha=al;g.strokeStyle=col;g.lineWidth=w;g.beginPath();
        for(let i=0;i<=5;i++){const a=-Math.PI/2+((i*2)%5)*Math.PI*2/5;
          const x=cx+Math.cos(a)*82,y=cy+Math.sin(a)*82;i?g.lineTo(x,y):g.moveTo(x,y);}
        g.stroke();}
      g.globalAlpha=1;
      drawSkullShape(g,rng,cx,cy-2,25,'#e8dcc0','#a08b68','#ff2e2e');
    }else if(style==='void'){
      g.strokeStyle=pal[0];g.lineWidth=3.4;g.beginPath();
      for(let i=0;i<=90;i++){const f=i/90,a=f*Math.PI*5.2,r=80-f*62;
        const x=cx+Math.cos(a)*r,y=cy+Math.sin(a)*r;i?g.lineTo(x,y):g.moveTo(x,y);}
      g.stroke();
      g.strokeStyle=pal[1];g.lineWidth=1.3;g.beginPath();
      for(let i=0;i<=90;i++){const f=i/90,a=f*Math.PI*5.2+0.5,r=74-f*56;
        const x=cx+Math.cos(a)*r,y=cy+Math.sin(a)*r;i?g.lineTo(x,y):g.moveTo(x,y);}
      g.stroke();
      g.fillStyle='#030208';g.beginPath();g.arc(cx,cy,17,0,7);g.fill();
      g.strokeStyle=pal[1];g.lineWidth=2;g.beginPath();g.arc(cx,cy,19,0,7);g.stroke();
      drawSkullShape(g,rng,cx,cy,13,'#cfc4e8','#7a6aa8','#e6dcff');
    }else{
      // geometria sagrada: hexagrama + triângulos
      for(const rot of [0,Math.PI]){
        g.strokeStyle=pal[0];g.lineWidth=2.6;g.beginPath();
        for(let i=0;i<=3;i++){const a=-Math.PI/2+rot+i*Math.PI*2/3;
          const x=cx+Math.cos(a)*80,y=cy+Math.sin(a)*80;i?g.lineTo(x,y):g.moveTo(x,y);}
        g.stroke();}
      g.strokeStyle=pal[1];g.lineWidth=1.2;g.beginPath();
      for(let i=0;i<=6;i++){const a=i*Math.PI/3;
        const x=cx+Math.cos(a)*46,y=cy+Math.sin(a)*46;i?g.lineTo(x,y):g.moveTo(x,y);}
      g.stroke();
      const gr=g.createRadialGradient(cx,cy,1,cx,cy,34);
      gr.addColorStop(0,pal[1]);gr.addColorStop(0.35,pal[0]);gr.addColorStop(1,'rgba(0,0,0,0)');
      g.globalCompositeOperation='lighter';g.fillStyle=gr;
      g.beginPath();g.arc(cx,cy,34,0,7);g.fill();g.globalCompositeOperation='source-over';
    }
    sprSpeckle(g,rng,[pal[0],pal[1]],260,8,8,248,248,1,2.4);
    sprErode(g,rng,120,2,2,254,254);
  });
}
function makeVortex(seed){
  return makeSpr(128,128,(g)=>{
    const rng=mulberry(seed*31+17);const cx=64,cy=64;
    g.globalCompositeOperation='lighter';
    const halo=g.createRadialGradient(cx,cy,4,cx,cy,62);
    halo.addColorStop(0,'rgba(183,156,255,0.20)');halo.addColorStop(1,'rgba(40,16,90,0)');
    g.fillStyle=halo;g.beginPath();g.arc(cx,cy,62,0,7);g.fill();
    for(let arm=0;arm<4;arm++){
      for(let pass=0;pass<3;pass++){
        g.strokeStyle=pass===2?'rgba(255,255,255,0.95)':pass?'rgba(183,156,255,0.9)':'rgba(90,63,168,0.55)';
        g.lineWidth=pass===2?1.6:pass?3.4:7;g.lineCap='round';g.beginPath();
        for(let i=0;i<=42;i++){const f=i/42,a=arm*Math.PI/2+f*Math.PI*2.9;
          const r=60-f*46,x=cx+Math.cos(a)*r,y=cy+Math.sin(a)*r*0.86;
          i?g.lineTo(x,y):g.moveTo(x,y);}
        g.stroke();}
    }
    // anel de acreção texturizado
    for(let i=0;i<70;i++){const a=rng()*Math.PI*2,r=42+rng()*18;
      g.globalAlpha=0.35+rng()*0.6;g.fillStyle=['#e6dcff','#b79cff','#8a6fe8'][(rng()*3)|0];
      g.fillRect(cx+Math.cos(a)*r,cy+Math.sin(a)*r*0.42,1.6+rng()*2.6,1.4);}
    g.globalCompositeOperation='source-over';g.globalAlpha=1;
    g.fillStyle='#010107';g.beginPath();g.arc(cx,cy,21,0,7);g.fill();
    g.strokeStyle='#e6dcff';g.lineWidth=2;g.beginPath();g.arc(cx,cy,22.5,0,7);g.stroke();
    drawSkullShape(g,rng,cx,cy,14,'#d9d2ea','#7a6aa8','#ffffff');
    sprSpeckle(g,rng,['#e6dcff','#b79cff'],150,6,6,122,122,1,2.2);
    sprErode(g,rng,55,2,2,126,126);
  });
}
function makeBloodPool(seed){
  return makeSpr(128,64,(g)=>{
    const rng=mulberry(seed*59+3);
    blobPath(g,rng,64,36,57,20,0.22);g.fillStyle='#2a0507';g.fill();
    blobPath(g,rng,62,34,50,17,0.24);g.fillStyle='#5e060a';g.fill();
    blobPath(g,rng,56,31,39,13,0.26);g.fillStyle='#8f0f14';g.fill();
    blobPath(g,rng,48,28,24,8,0.3);g.fillStyle='#c0161d';g.fill();
    // respingos e fios escorrendo
    for(let i=0;i<26;i++){const a=rng()*Math.PI*2,x=64+Math.cos(a)*(34+rng()*28),y=34+Math.sin(a)*(10+rng()*15);
      g.fillStyle=i%3?'#8f0f14':'#e02a30';g.beginPath();g.arc(x,y,1+rng()*3.4,0,7);g.fill();}
    g.globalCompositeOperation='lighter';
    for(let i=0;i<8;i++){g.globalAlpha=0.22+rng()*0.4;g.fillStyle='#ff8a7a';
      g.beginPath();g.ellipse(28+rng()*66,23+rng()*16,5+rng()*12,1.6+rng()*2.4,-0.2,0,7);g.fill();}
    g.globalCompositeOperation='source-over';g.globalAlpha=1;
    sprSpeckle(g,rng,['#1a0203','#ff5a4d','#ffd9d9'],150,8,10,120,56,1,2.4);
    sprErode(g,rng,80,2,6,126,60);
  });
}
function makeCarnivore(seed,frame){ // frame 0 aberta, 1 fechando, 2 mordida
  return makeSpr(128,160,(g)=>{
    const rng=mulberry(seed*83+frame*17);
    const close=frame===0?0:frame===1?0.48:0.92;
    // cipós/raízes na base
    for(let i=0;i<7;i++){let x=64+(rng()-0.5)*22,y=158;
      g.strokeStyle=i%2?'#2e1a09':'#3c6b1e';g.lineWidth=3.4-i*0.25;g.lineCap='round';
      g.beginPath();g.moveTo(x,y);
      for(let s2=0;s2<3;s2++){x+=(rng()-0.5)*34;y-=10+rng()*12;g.lineTo(x,y);}g.stroke();}
    // caule retorcido com casca e espinhos
    g.lineCap='round';
    for(const [w,col] of [[17,'#2e1a09'],[13,'#3c6b1e'],[7,'#57a816'],[3,'#9ed65a']]){
      g.strokeStyle=col;g.lineWidth=w;g.beginPath();g.moveTo(64,158);
      g.quadraticCurveTo(50+seed%13,116,64,82);g.stroke();}
    for(let i=0;i<12;i++){const y=92+rng()*58,x=58+rng()*14;
      g.fillStyle='#c9f28a';g.beginPath();g.moveTo(x,y);g.lineTo(x+(rng()<0.5?-11:11),y-5);g.lineTo(x,y-9);g.fill();}
    // folhas grandes na base
    for(const sgn of [-1,1]){g.save();g.translate(64+sgn*24,140);g.rotate(sgn*0.55);
      g.fillStyle='#2f7a12';g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(sgn*30,-16,sgn*46,4);
      g.quadraticCurveTo(sgn*22,14,0,8);g.fill();
      g.strokeStyle='#173d0a';g.lineWidth=2;g.beginPath();g.moveTo(0,2);g.lineTo(sgn*44,3);g.stroke();g.restore();}
    // cabeça: duas mandíbulas com dentes, interior vermelho/verde tóxico
    const jawA=0.72-close*0.62;
    for(const sgn of [-1,1]){
      g.save();g.translate(64,76);g.rotate(sgn*jawA);
      const gr=g.createLinearGradient(0,0,sgn*48,-34);
      gr.addColorStop(0,'#2f7a12');gr.addColorStop(0.6,'#57c91e');gr.addColorStop(1,'#9ed65a');
      g.fillStyle=gr;g.beginPath();g.moveTo(0,8);
      g.quadraticCurveTo(sgn*42,-8,sgn*52,-38);
      g.quadraticCurveTo(sgn*26,-30,sgn*6,-16);g.closePath();g.fill();
      g.fillStyle='#7a0d18';g.beginPath();g.moveTo(sgn*4,2);
      g.quadraticCurveTo(sgn*34,-10,sgn*46,-34);
      g.quadraticCurveTo(sgn*22,-24,sgn*8,-10);g.closePath();g.fill();
      // dentes brancos ao longo da borda
      g.fillStyle='#fffbe8';
      for(let i=0;i<7;i++){const t=i/6,x=sgn*(8+t*38),y=-6-t*27;
        g.beginPath();g.moveTo(x,y);g.lineTo(x+sgn*4,y+11-close*4);g.lineTo(x+sgn*8,y-2);g.closePath();g.fill();}
      // manchas tóxicas
      for(let i=0;i<10;i++){g.globalAlpha=0.5;g.fillStyle=i%2?'#173d0a':'#c9f28a';
        g.beginPath();g.arc(sgn*(8+rng()*36),-8-rng()*24,2+rng()*4,0,7);g.fill();}
      g.globalAlpha=1;g.restore();
    }
    // língua/líquido verde escorrendo
    g.strokeStyle='#7CFC00';g.lineWidth=4;g.lineCap='round';
    g.beginPath();g.moveTo(64,72);g.quadraticCurveTo(58,92,64,104+frame*5);g.stroke();
    g.fillStyle='#c9f28a';g.beginPath();g.arc(64,108+frame*5,4.5,0,7);g.fill();
    sprSpeckle(g,rng,['#173d0a','#c9f28a','#7CFC00'],170,12,8,116,158,1,2.4);
    sprErode(g,rng,45,6,2,122,160);
  });
}
function makeRift(seed){
  return makeSpr(160,128,(g)=>{
    const rng=mulberry(seed*97+41);
    // ferro fluido preto refletivo: massa irregular com brilhos roxos/brancos
    g.globalCompositeOperation='lighter';
    const halo=g.createRadialGradient(80,64,4,80,64,76);
    halo.addColorStop(0,'rgba(183,156,255,0.30)');halo.addColorStop(1,'rgba(40,16,90,0)');
    g.fillStyle=halo;g.beginPath();g.arc(80,64,76,0,7);g.fill();
    g.globalCompositeOperation='source-over';
    // aberração cromática embutida: franjas vermelha/ciano deslocadas
    for(const [off,col] of [[-4,'rgba(255,40,90,0.55)'],[4,'rgba(60,220,255,0.55)']]){
      blobPath(g,rng,80+off,64,58,34,0.34);g.fillStyle=col;g.fill();}
    blobPath(g,rng,80,64,58,34,0.34);g.fillStyle='#05030d';g.fill();
    blobPath(g,rng,74,58,42,23,0.38);g.fillStyle='#120a2a';g.fill();
    // reflexos de ferro fluido: faixas especulares onduladas
    g.globalCompositeOperation='lighter';g.lineCap='round';
    for(let i=0;i<15;i++){
      const y=34+rng()*58,x=34+rng()*70,len=16+rng()*44;
      g.strokeStyle=i%4===0?'rgba(255,255,255,0.95)':i%2?'rgba(183,156,255,0.85)':'rgba(120,80,220,0.7)';
      g.lineWidth=1.4+rng()*3.2;g.beginPath();g.moveTo(x,y);
      g.quadraticCurveTo(x+len*0.5,y+(rng()-0.5)*13,x+len,y+(rng()-0.5)*8);g.stroke();}
    // vórtice interno + caveira
    for(let arm=0;arm<3;arm++){g.strokeStyle='rgba(230,220,255,0.8)';g.lineWidth=2;g.beginPath();
      for(let i=0;i<=30;i++){const f=i/30,a=arm*2.1+f*5.4,r=42-f*30;
        const x=80+Math.cos(a)*r,y=64+Math.sin(a)*r*0.58;i?g.lineTo(x,y):g.moveTo(x,y);}g.stroke();}
    g.globalCompositeOperation='source-over';
    g.fillStyle='#010107';g.beginPath();g.ellipse(80,64,20,15,0.2,0,7);g.fill();
    drawSkullShape(g,rng,80,62,15,'#d9d2ea','#7a6aa8','#ffffff');
    sprSpeckle(g,rng,['#ffffff','#b79cff','#ff5a8a','#5ae0ff'],220,8,8,152,120,1,2.4);
    sprErode(g,rng,80,2,2,158,126);
  });
}
function makeDust(shape,seed){
  return makeSpr(32,32,(g)=>{
    const rng=mulberry(seed*53+shape.length*13);
    if(shape==='ember'){
      g.drawImage(makeFlame(seed,0),5,-2,22,30);
      sprSpeckle(g,rng,['#fff3c4','#ff8a2a'],40,6,6,26,30,1,2);
    }else if(shape==='shard'){
      g.drawImage(makeCrystal(seed),7,-4,18,34);
    }else if(shape==='droplet'){
      const gr=g.createRadialGradient(12,11,1,16,17,13);
      gr.addColorStop(0,'#eaffc9');gr.addColorStop(0.4,'#57c91e');gr.addColorStop(1,'#1e5210');
      g.fillStyle=gr;g.beginPath();g.moveTo(16,2);
      g.quadraticCurveTo(27,16,16,29);g.quadraticCurveTo(5,16,16,2);g.fill();
      g.fillStyle='rgba(255,255,255,0.9)';g.beginPath();g.arc(12,15,3,0,7);g.fill();
      sprSpeckle(g,rng,['#c9f28a','#173d0a'],45,7,5,25,29,1,1.8);
    }else if(shape==='leaf'){
      g.save();g.translate(16,16);g.rotate(-0.5);
      g.fillStyle='#2f7a12';g.beginPath();g.moveTo(-14,0);
      g.quadraticCurveTo(0,-10,15,0);g.quadraticCurveTo(0,10,-14,0);g.fill();
      g.fillStyle='#57c91e';g.beginPath();g.moveTo(-12,0);
      g.quadraticCurveTo(0,-7,13,0);g.quadraticCurveTo(0,3,-12,0);g.fill();
      g.strokeStyle='#173d0a';g.lineWidth=1.6;
      g.beginPath();g.moveTo(-14,0);g.lineTo(15,0);g.stroke();
      for(let i=-2;i<=2;i++){g.beginPath();g.moveTo(i*5,0);g.lineTo(i*5+4,-5);g.stroke();}
      g.restore();sprSpeckle(g,rng,['#9ed65a','#173d0a'],55,3,5,29,27,1,1.8);
    }else if(shape==='blood'){
      const gr=g.createRadialGradient(12,11,1,16,17,13);
      gr.addColorStop(0,'#ff8a7a');gr.addColorStop(0.35,'#c0161d');gr.addColorStop(1,'#3d0306');
      g.fillStyle=gr;g.beginPath();g.moveTo(16,1);
      g.quadraticCurveTo(28,16,16,30);g.quadraticCurveTo(4,16,16,1);g.fill();
      g.fillStyle='rgba(255,220,210,0.95)';g.beginPath();g.arc(12,14,2.8,0,7);g.fill();
      sprSpeckle(g,rng,['#5e060a','#ff5a4d'],55,6,4,26,30,1,1.8);
    }else if(shape==='ash'){
      blobPath(g,rng,16,16,12,10,0.32);g.fillStyle='#4a4f57';g.fill();
      blobPath(g,rng,14,13,9,7,0.3);g.fillStyle='#8f959d';g.fill();
      blobPath(g,rng,12,11,5,4,0.3);g.fillStyle='#cfd3d8';g.fill();
      sprSpeckle(g,rng,['#14161a','#ffffff','#ff5a4d'],80,4,4,28,28,1,2);
    }else if(shape==='spark'){
      g.globalCompositeOperation='lighter';g.lineCap='round';
      for(const [w,col] of [[6,'rgba(47,111,224,0.55)'],[3,'#c77dff'],[1.4,'#ffffff']]){
        g.strokeStyle=col;g.lineWidth=w;
        g.beginPath();g.moveTo(3,19);g.lineTo(12,13);g.lineTo(17,18);g.lineTo(29,8);g.stroke();
        g.beginPath();g.moveTo(16,29);g.lineTo(15,18);g.lineTo(21,12);g.stroke();}
      sprSpeckle(g,rng,['#ffffff','#ffe97a'],45,3,3,29,29,1,1.8);
    }else if(shape==='voidmote'){
      g.drawImage(makeVortex(seed),0,0,32,32);
    }else{
      const gr=g.createRadialGradient(13,12,1,16,16,14);
      gr.addColorStop(0,'#ffffff');gr.addColorStop(0.45,'#ffe9b8');gr.addColorStop(1,'rgba(200,154,36,0)');
      g.fillStyle=gr;blobPath(g,rng,16,16,13,13,0.18);g.fill();
      sprSpeckle(g,rng,['#ffffff','#ffe97a'],55,5,5,27,27,1,1.8);
    }
    sprErode(g,rng,22,1,1,31,31);
  });
}
function makeBlotch(seed,pal){
  return makeSpr(96,64,(g)=>{
    const rng=mulberry(seed*67+19);
    for(let i=0;i<16;i++){const x=18+rng()*60,y=18+rng()*30;
      blobPath(g,rng,x,y,9+rng()*20,5+rng()*10,0.34);
      g.globalAlpha=0.35+rng()*0.5;g.fillStyle=pal[(rng()*pal.length)|0];g.fill();}
    g.globalAlpha=1;
    sprSpeckle(g,rng,pal.concat(['#ffffff']),220,6,6,90,58,1,2.6);
    sprErode(g,rng,130,2,2,94,62);
  });
}
function makeHolyBeam(seed){
  return makeSpr(64,128,(g)=>{
    const rng=mulberry(seed*71+23);
    const gr=g.createLinearGradient(0,0,0,128);
    gr.addColorStop(0,'rgba(255,233,122,0)');gr.addColorStop(0.5,'rgba(255,220,110,0.55)');
    gr.addColorStop(1,'rgba(255,251,224,0.98)');
    g.fillStyle=gr;g.beginPath();
    g.moveTo(24,0);g.lineTo(40,0);g.lineTo(56,128);g.lineTo(8,128);g.closePath();g.fill();
    g.globalCompositeOperation='lighter';
    for(let i=0;i<22;i++){const x=14+rng()*36;
      g.globalAlpha=0.3+rng()*0.6;g.strokeStyle=i%3?'#ffe97a':'#ffffff';g.lineWidth=1+rng()*2.4;
      g.beginPath();g.moveTo(x+(rng()-0.5)*8,rng()*30);g.lineTo(x,90+rng()*38);g.stroke();}
    g.globalCompositeOperation='source-over';g.globalAlpha=1;
    sprSpeckle(g,rng,['#ffffff','#ffe97a','#c89a24'],170,6,4,58,126,1,2.4);
    sprErode(g,rng,90,2,0,62,128);
  });
}
function makeGroundSpark(seed){
  return makeSpr(96,48,(g)=>{
    const rng=mulberry(seed*79+29);
    g.globalCompositeOperation='lighter';g.lineCap='round';
    for(let arc=0;arc<5;arc++){
      let x=4,y=14+rng()*22;const pts=[[x,y]];
      for(let i=0;i<7;i++){x+=12+rng()*5;y=14+rng()*22;pts.push([x,y]);}
      for(const [w,col] of [[6,'rgba(47,111,224,0.5)'],[3,'#c77dff'],[1.4,'#ffffff']]){
        g.strokeStyle=col;g.lineWidth=w;g.beginPath();
        pts.forEach(([px,py],i)=>i?g.lineTo(px,py):g.moveTo(px,py));g.stroke();}
    }
    sprSpeckle(g,rng,['#ffffff','#bdeaff','#ffe97a'],130,2,2,94,46,1,2.2);
  });
}
function makeShieldDome(seed,colA,colB){
  return makeSpr(128,128,(g)=>{
    const rng=mulberry(seed*83+31);
    const gr=g.createRadialGradient(48,42,4,64,66,60);
    gr.addColorStop(0,colA+'66');gr.addColorStop(0.72,colB+'26');gr.addColorStop(1,colB+'00');
    g.fillStyle=gr;g.beginPath();g.arc(64,66,59,0,7);g.fill();
    g.strokeStyle=colA;g.globalAlpha=0.95;g.lineWidth=3;
    g.beginPath();g.arc(64,66,56,0,7);g.stroke();
    g.globalAlpha=0.55;g.lineWidth=1.6;
    for(let ring=0;ring<3;ring++){g.beginPath();
      for(let i=0;i<=6;i++){const a=i*Math.PI/3+ring*0.35,r=44-ring*12;
        const x=64+Math.cos(a)*r,y=66+Math.sin(a)*r*1.08;i?g.lineTo(x,y):g.moveTo(x,y);}
      g.stroke();}
    for(let i=0;i<14;i++){const a=i/14*Math.PI*2;
      runeGlyph(g,rng,64+Math.cos(a)*50,66+Math.sin(a)*54,6,colA);}
    g.globalAlpha=1;
    sprSpeckle(g,rng,[colA,'#ffffff'],220,8,8,120,122,1,2.2);
    sprErode(g,rng,70,2,2,126,126);
  });
}
function makeHealCross(seed){
  return makeSpr(96,128,(g)=>{
    const rng=mulberry(seed*97+37);
    g.globalCompositeOperation='lighter';
    const gr=g.createRadialGradient(48,52,2,48,58,52);
    gr.addColorStop(0,'rgba(200,255,196,0.85)');gr.addColorStop(1,'rgba(80,220,110,0)');
    g.fillStyle=gr;g.beginPath();g.arc(48,58,52,0,7);g.fill();
    g.globalCompositeOperation='source-over';
    g.fillStyle='#57c95e';g.fillRect(38,14,20,78);g.fillRect(18,38,60,20);
    g.fillStyle='#a8ffa8';g.fillRect(41,14,14,78);g.fillRect(18,41,60,14);
    g.fillStyle='#ffffff';g.fillRect(45,14,6,78);g.fillRect(18,45,60,6);
    for(let i=0;i<10;i++){const a=i/10*Math.PI*2;
      runeGlyph(g,rng,48+Math.cos(a)*38,104+Math.sin(a)*10,5,'#8dff9a');}
    sprSpeckle(g,rng,['#ffffff','#8dff9a','#2f7a12'],220,8,6,88,122,1,2.4);
    sprErode(g,rng,55,4,2,92,126);
  });
}
function emptyAtlas(){ // mesma forma do atlas, folhas nulas: drawSpr ignora e o jogo renderiza sem arte de magia
  const arr=(n,v)=>Array.from({length:n},()=>v);
  const S={flame:arr(8,null).map(()=>[null,null,null]),smoke:{},cloud:{},crystal:arr(4,null),root:arr(4,null),
    pool:arr(3,null),skull:{mort:[null,null],hollow:[null,null]},hand:arr(4,null),sigil:{},
    vortex:arr(4,null),rift:arr(4,null),bloodPool:arr(3,null),carnivore:arr(4,null).map(()=>[null,null,null]),orb:{},dust:{},blotch:{},holyBeam:arr(4,null),groundSpark:arr(4,null),shield:{},heal:[null,null]};
  for(const k of ['dark','storm','frost','ember','void']){S.smoke[k]=arr(3,null);S.cloud[k]=arr(3,null);}
  for(const st of ['rune','satanic','void','fire'])S.sigil[st]=[null,null];
  for(const k of ['fire','hollow','mort','energy','ice','holy','earth'])S.orb[k]=[null,null];
  for(const sh of ['ember','shard','droplet','leaf','ash','spark','voidmote','mote','blood'])S.dust[sh]=arr(3,null);
  for(const k of ['fire','ice','earth','mort','hollow','energy','holy'])S.blotch[k]=[null,null];
  S.shield.arc=[null,null];S.shield.conj=[null,null];
  return S;
}
function buildAtlas(){
  const S={flame:[],smoke:{},cloud:{},crystal:[],root:[],pool:[],skull:{},hand:[],sigil:{},
    vortex:[],rift:[],bloodPool:[],carnivore:[],orb:{},dust:{},blotch:{},holyBeam:[],groundSpark:[],shield:{},heal:[]};
  for(let v=0;v<8;v++)S.flame.push([makeFlame(v+1,0),makeFlame(v+1,1),makeFlame(v+1,2)]);
  for(let v=0;v<4;v++){S.crystal.push(makeCrystal(v+1));S.root.push(makeRoot(v+1));S.vortex.push(makeVortex(v+1));
    S.rift.push(makeRift(v+1));
    S.carnivore.push([makeCarnivore(v+1,0),makeCarnivore(v+1,1),makeCarnivore(v+1,2)]);
    S.holyBeam.push(makeHolyBeam(v+1));S.groundSpark.push(makeGroundSpark(v+1));}
  for(let v=0;v<3;v++){S.pool.push(makePool(v+1));S.bloodPool.push(makeBloodPool(v+1));}
  const smokePals={
    dark:['rgba(8,9,12,0)','rgba(52,56,64,0.85)','rgba(120,128,138,0.9)','#c8ccd2','#14161a'],
    storm:['rgba(10,14,28,0)','rgba(40,48,74,0.92)','rgba(92,108,150,0.95)','#bcd8ff','#141a2e'],
    frost:['rgba(50,90,130,0)','rgba(130,185,225,0.9)','rgba(205,240,255,0.95)','#ffffff','#3d6f9e'],
    ember:['rgba(30,14,8,0)','rgba(84,44,26,0.9)','rgba(150,84,44,0.92)','#ffb37a','#241008'],
    void:['rgba(16,6,36,0)','rgba(64,36,110,0.9)','rgba(122,84,190,0.92)','#d9c8ff','#120626'],
  };
  for(const k in smokePals){S.smoke[k]=[];S.cloud[k]=[];
    for(let v=0;v<3;v++){const sp=makeSmoke(v+1,smokePals[k]);S.smoke[k].push(sp);S.cloud[k].push(null);}}
  S.skull.mort=[makeSkull(1,'#ff2e2e'),makeSkull(2,'#ff2e2e')];
  S.skull.hollow=[makeSkull(3,'#ffffff','#d9d2ea','#7a6aa8'),makeSkull(4,'#e6dcff','#d9d2ea','#7a6aa8')];
  S.hand=[makeHand(1,0),makeHand(1,1),makeHand(2,0),makeHand(2,1)];
  for(const st of ['rune','satanic','void','fire'])S.sigil[st]=[makeSigil(1,st),makeSigil(2,st)];
  for(const k of ['fire','hollow','mort','energy','ice','holy','earth'])
    S.orb[k]=[null,null]; // orbe esférico aposentado pela bíblia
  for(const sh of ['ember','shard','droplet','leaf','ash','spark','voidmote','mote','blood'])
    S.dust[sh]=[makeDust(sh,1),makeDust(sh,2),makeDust(sh,3)];
  const blotchPals={fire:['#2b1a10','#4a2410','#17100b'],ice:['#9fd8f2','#dff6ff','#5a9ec9'],
    earth:['#1e5210','#2f7a12','#57c91e'],mort:['#17181c','#2a0d0d','#4a1010'],
    hollow:['#120a2a','#24104d','#05030d'],energy:['#1d3558','#2f6fe0','#c77dff'],
    holy:['#6b5516','#c89a24','#ffe97a']};
  for(const k in blotchPals)S.blotch[k]=[makeBlotch(1,blotchPals[k]),makeBlotch(2,blotchPals[k])];
  S.shield.arc=[null,null]; S.shield.conj=[null,null]; S.heal=[null,null];
  return S;
}
let SPR,ATLAS_OK=true;
try{ SPR=buildAtlas(); }
catch(e){ ATLAS_OK=false; SPR=emptyAtlas();
  if(window.console)console.warn('Atlas de magias falhou; jogo segue sem arte de magia.',e); }
const ATLAS_INFO={sprites:0,ok:ATLAS_OK};
(function countAtlas(o,seen){
  if(!o||typeof o!=='object')return;
  if(o.width&&o.height&&typeof o.getContext==='function'){ATLAS_INFO.sprites++;return;} // folha canvas: não recursar
  seen=seen||new Set(); if(seen.has(o))return; seen.add(o);
  for(const k of Object.keys(o))countAtlas(o[k],seen);
})(SPR);
function sprVar(seed,n){return Math.abs(Math.floor(seed*7.13))%n;}
function drawSpr(spr,cx,cy,w,h,alpha=1,rot=0,flip=false,deform=null){
  if(!spr||alpha<=0.01)return;
  ctx.save();ctx.globalAlpha=Math.min(1,alpha);
  ctx.translate(cx,cy);if(rot)ctx.rotate(rot);
  if(deform)ctx.transform(deform.sx??1,0,deform.skew??0,deform.sy??1,0,0);
  if(flip)ctx.scale(-1,1);
  ctx.drawImage(spr,-w/2,-h/2,w,h);ctx.restore();
}

function teardrop(cx,baseY,w,h,lean){
  ctx.beginPath();
  ctx.moveTo(cx+lean*h,baseY-h);
  ctx.quadraticCurveTo(cx+w,baseY-h*0.45,cx+w*0.72,baseY);
  ctx.quadraticCurveTo(cx,baseY+h*0.08,cx-w*0.72,baseY);
  ctx.quadraticCurveTo(cx-w,baseY-h*0.45,cx+lean*h,baseY-h);
  ctx.closePath(); ctx.fill();
}
// ---------- helpers de volume/glow (sem shadowBlur caro, sem molde de sqm) ----------
function radialGlow(cx,cy,r,color,alpha){
  alpha*=0.55; r=Math.min(r,42); // régua de escala: glow nunca vira borrão
  if(alpha<=0.01||r<=0) return;
  ctx.save(); ctx.globalCompositeOperation='lighter';
  const g=ctx.createRadialGradient(cx,cy,0,cx,cy,r);
  g.addColorStop(0,color+alpha+')'); g.addColorStop(0.4,color+(alpha*0.26)+')');
  g.addColorStop(1,color+'0)');
  ctx.fillStyle=g; ctx.beginPath(); ctx.arc(cx,cy,r,0,7); ctx.fill();
  ctx.restore();
}
function spawnCloud(x,y,opts={}){
  identityStats.cloudsCut++; return null; // nuvem = blob genérico aposentado
}
function spawnBolt(x,y,opts={}){ return null; } // raio do céu aposentado: VIS conecta
function spawnBeam(x0,y0,x1,y1){
  if(cinematicReplacing()) return null;
  if(beams.length>=CAPS.beams) beams.shift();
  beams.push({x0,y0,x1,y1,t:0,dur:0.55,seed:Math.random()*1000});
}
function spawnFlash(color,alpha=0.22,dur=0.28){
  const cap=flashAlphaCap();
  // teto por clarão; magia de outro player clarão pela metade
  alpha=Math.min(alpha*0.35*(isOtherFx()?0.5:1),cap); // flash só pontua; identidade zero
  if(alpha<=0.005) return;
  // piscar curto (no máx. ~0,14s) mesmo se a magia pedir clarão longo
  dur=Math.min(dur*0.45,0.14);
  if(flashes.length>=CAPS.flashes) flashes.shift();
  flashes.push({color,t:0,dur,alpha,origin:effectOrigin});
}
function spawnStorm(tiles,opts={}){
  return chainLinks(tiles,player.px,player.py-0.4,{dur:opts.dur??1.2});
}
function updateStorms(dt){ /* tempestade aposentada; storms sempre vazio */ }
function drawBeams(camX,camY){
  for(const bm of beams){
    const p=bm.t/bm.dur, alpha=Math.sin(Math.min(1,p)*Math.PI);
    const x0=(bm.x0-camX)*TILE+16,y0=(bm.y0-camY)*TILE+8;
    const x1=(bm.x1-camX)*TILE+16,y1=(bm.y1-camY)*TILE+14;
    const dx=x1-x0,dy=y1-y0,len=Math.hypot(dx,dy)||1,px=-dy/len,py=dx/len;
    ctx.save(); ctx.lineCap='round'; ctx.globalCompositeOperation='lighter';
    const layers=bm.holy?[[5,'rgba(255,220,110,',0.35],[2.2,'rgba(255,240,190,',0.9],[1,'rgba(255,255,255,',1]]
      :[[6,'rgba(47,111,224,',0.22],[3,'rgba(196,130,255,',0.5],[1.6,'rgba(220,245,255,',0.9],[0.9,'rgba(255,255,255,',1]];
    for(const [w,col,a] of layers){
      ctx.strokeStyle=col+(alpha*a)+')'; ctx.lineWidth=w*(0.8+0.2*Math.sin(bm.t*40+bm.seed));
      ctx.beginPath(); ctx.moveTo(x0,y0); ctx.lineTo(x1,y1); ctx.stroke();
    }
    if(bm.holy){ ctx.restore(); continue; } // SAN: linha limpa, zero arco/caos
    // arcos laterais + nós ao longo do circuito VIS
    ctx.strokeStyle='rgba(190,230,255,'+(alpha*0.95)+')'; ctx.lineWidth=1.5;
    for(let arc=0;arc<3;arc++){
      ctx.beginPath();
      const segs=9;
      for(let i=0;i<=segs;i++){
        const f=i/segs, off=Math.sin(bm.seed+arc*7+i*2.3+bm.t*46)*(3+f*7);
        const x=x0+dx*f+px*off, y=y0+dy*f+py*off;
        i?ctx.lineTo(x,y):ctx.moveTo(x,y);
      }
      ctx.stroke();
    }
    ctx.restore();
for(let si=0;si<5;si++){const f=si/4,nx=x0+dx*f,ny=y0+dy*f;
      ctx.save();ctx.globalCompositeOperation='lighter';ctx.fillStyle='rgba(255,255,255,'+alpha+')';
      ctx.beginPath();ctx.moveTo(nx,ny-5);ctx.lineTo(nx+3.5,ny);ctx.lineTo(nx,ny+5);
      ctx.lineTo(nx-3.5,ny);ctx.closePath();ctx.fill();ctx.restore();}

  }
}
function drawFlashes(){
  // teto do clarão SOMADO: vários flashes juntos nunca passam do limite
  const cap=flashAlphaCap();
  let total=0;
  for(const f of flashes) total+=f.alpha*flashEnv(f);
  const scale=total>cap?cap/total:1;
  for(const f of flashes){
    ctx.save(); ctx.globalCompositeOperation='lighter';
    ctx.globalAlpha=f.alpha*scale*flashEnv(f);
    ctx.fillStyle=f.color+'1)'; ctx.fillRect(0,0,VIEW_PX_W,VIEW_PX_H);
    ctx.restore();
  }
}
function drawTileFx(camX,camY){
  for(const f of tileFx){
    if(f.delay>0) continue;
    const el=ELEMENTS[f.kind]||ELEMENTS.energy;
    const p=Math.min(1,f.t/f.dur);
    const env=Math.sin(p*Math.PI);
    const alpha=env*(1-f.edge*0.5);
    if(alpha<=0.01) continue;
    const cx=(f.x-camX)*TILE+16, cy=(f.y-camY)*TILE+16;
    if(cx<-48||cx>528||cy<-64||cy>416) continue;
    // sem glow radial por tile: silhueta carrega a leitura (auditoria)
    for(let pi=0;pi<f.parts.length;pi++){
      const pt=f.parts[pi];
      const lp=Math.max(0,Math.min(1,(p-pt.lag)/(1-pt.lag||1)));
      if(lp<=0) continue;
      const bx=cx+pt.ox*TILE, by=cy+11+pt.oy*TILE*0.5;
      const flick=0.88+0.12*Math.sin(f.seed+pt.ph+f.t*24);
      const v=sprVar(f.seed+pi*17+pt.ph*10,8);
      const flip=sprVar(f.seed+pi*31,2)===0;
      if(f.kind==='fire'){ // língua de fita própria por sqm, altura/ângulo variados
        const grow=easeOutCubic(Math.min(1,lp*1.5))*(lp>0.78?1-(lp-0.78)*1.9:1);
        const h=(40+46*pt.h)*Math.max(0.05,grow)*flick;
        ctx.fillStyle='rgba(18,9,3,'+(alpha*0.72)+')'; // base chamuscada
        ctx.beginPath(); ctx.ellipse(bx,by+3,13*pt.w,4.2,pt.lean*0.4,0,7); ctx.fill();
        drawFlameTongueUp(bx,by+2,h,7.5*pt.w,pt.lean*0.55+Math.sin(f.t*8+pt.ph)*0.14,alpha,
          (f.seed^Math.imul(pi+3,2654435761))>>>0);
        if(pi===0){ ctx.save(); ctx.globalCompositeOperation='lighter';
          for(let i=0;i<2;i++){ const u=((f.t*1.1+pt.ph+i*0.37)%1);
            ctx.fillStyle='rgba(255,190,80,'+(alpha*(1-u))+')';
            ctx.beginPath(); ctx.arc(bx+Math.sin(pt.ph+i*2.2)*9,by-u*h*0.95,2-u,0,7); ctx.fill(); }
          ctx.restore(); }
      } else if(f.kind==='hollow'){
        // impacto pontual: fenda viva desenhada por ruído, forma muda por frame.
        // Campo/hur/mas NÃO repetem isto por SQM: usam UMA fenda (spawnRift).
        if(pi===0){
          const shape=riftShapeAt({t:f.t,dur:f.dur,scale:0.85,elong:1.2,angle:pt.ph,seed:f.seed},
            gameTime+f.seed%17);
          drawRiftShape(bx,by-12,shape,f.seed,gameTime+f.seed%17,alpha);
        }
      } else if(f.kind==='ice'){
        let grow;
        if(lp<0.45) grow=lp/0.45*0.72;
        else if(lp<0.62) grow=0.72+((Math.sin(f.t*70+pt.ph)>0)?0.10:-0.06);
        else if(lp<0.72) grow=0.82+(lp-0.62)/0.10*0.18;
        else grow=1-(lp-0.72)/0.28*0.5;
        const h=(46+52*pt.h)*Math.max(0.05,grow); // cristal maior: matéria sólida facetada
        const jx=(lp>=0.45&&lp<0.62)?Math.sin(f.t*80+pt.ph)*1.4:0;
        const aIce=Math.min(0.95,alpha+0.2), seedIce=(f.seed^Math.imul(pi+3,2654435761))>>>0;
        // lâmina principal + laterais menores (fast: muitos sqm no mas)
        drawIceShard(bx+jx,by+4,h,Math.max(3.4,h*0.17),-Math.PI/2+pt.lean*0.35,aIce,seedIce,
          {fast:true,crack:lp>0.72?(lp-0.72)/0.28:0});
        // laterais/névoa só no cluster principal e fora de campo gigante (mas):
        // teto de shards/frame no celular mesmo com 84 sqm de gelo
        if(pi===0&&quality==='alto'&&f.origin!=='other'&&tileFx.length<70){
          drawIceShard(bx-8*pt.w+jx,by+5,h*0.55,h*0.10,-Math.PI/2-0.48,aIce*0.9,seedIce^0x5555,{fast:true,glow:false});
          drawIceShard(bx+8*pt.w+jx,by+5,h*0.46,h*0.09,-Math.PI/2+0.52,aIce*0.85,seedIce^0x6666,{fast:true,glow:false});
          drawIceMist(bx,by+5,20,aIce*0.8,seedIce,f.t);
        }
      } else if(f.kind==='mort'){
        // sangue pesado + marcas de garra. Sigilo é UM só (origem/campo), nunca textura por SQM.
        drawSpr(SPR.bloodPool[v%3],bx,by+2,46*pt.w,23,alpha*0.97,pt.lean*0.2,flip,{sx:pt.dsx,sy:1,skew:pt.skew*0.4});
        if(pi===0){
          ctx.save(); ctx.strokeStyle='rgba(160,10,18,'+(alpha*0.95)+')';
          ctx.lineCap='round';
          for(let ci=0;ci<3;ci++){
            ctx.lineWidth=2.6-ci*0.5; ctx.beginPath();
            const gx=bx-9+ci*8, gy=by-14+lp*10;
            ctx.moveTo(gx,gy); ctx.quadraticCurveTo(gx+3,gy+9,gx+1,gy+18*lp+4);
            ctx.stroke();
          }
          ctx.restore();
        }
      } else if(f.kind==='energy'){
        // nó do circuito: losango limpo + anel, acende e apaga rápido (sem spark genérico)
        if(pi===0){
          const flick=Math.sin(f.t*42+pt.ph*7)>-0.55?1:0.35;
          ctx.save(); ctx.globalCompositeOperation='lighter';
          ctx.fillStyle='rgba(255,255,255,'+(alpha*flick)+')';
          ctx.beginPath(); ctx.moveTo(bx,by-13); ctx.lineTo(bx+5,by-6);
          ctx.lineTo(bx,by+1); ctx.lineTo(bx-5,by-6); ctx.closePath(); ctx.fill();
          ctx.strokeStyle='rgba(196,130,255,'+(alpha*0.85*flick)+')'; ctx.lineWidth=1.5;
          ctx.beginPath(); ctx.arc(bx,by-6,9+3*Math.sin(f.t*18+pt.ph),0,7); ctx.stroke();
          ctx.restore();
        }
      } else if(f.kind==='holy'){
        if(pi===0) drawHolyCross(bx,by-10,13*(0.7+lp*0.4),alpha,f.seed,f.t,
          easeOutCubic(Math.min(1,lp*1.8)),{lens:false});
      } else if(f.kind==='earth'){ // placa de pedra + cipó agarrando + folhas (sem poça)
        const grow=easeOutBack(Math.min(1,lp*2.0))*(lp>0.84?1-(lp-0.84)*2.2:1);
        const h=(34+40*pt.h)*Math.max(0.05,grow);
        const variant=sprVar(f.seed+pi*23,3);
        if(variant!==1) drawStonePlate(bx,by+4,(22+10*pt.w),h,alpha,
          (f.seed^Math.imul(pi+5,40503))>>>0,pt.lean*0.5);
        drawVine(bx-13*pt.w,by+4,34*pt.w*grow,-0.5+pt.lean,alpha,
          (f.seed^Math.imul(pi+11,668265263))>>>0,3,2.8);
        drawVine(bx+13*pt.w,by+4,30*pt.w*grow,-2.5-pt.lean,alpha*0.95,
          (f.seed^Math.imul(pi+17,2246822519))>>>0,3,2.6);
        if(pi===0) for(let i=0;i<2;i++)
          drawLeaf(bx+Math.cos(pt.ph+i*2.1)*13,by-8-Math.abs(Math.sin(f.t*3+i+pt.ph))*12,
            11,pt.ph+i*2.1+f.t,alpha,(f.seed+i*977)>>>0);
      }
    }
  }
  ctx.globalAlpha=1;
}
function drawResidues(camX,camY){
  for(const r of residues){
    if(r.t<0) continue;
    const p=Math.min(1,r.t/r.dur);
    // consequência evolui: sangue seca e encolhe, brasa esfria em pontos,
    // veneno assenta e reflete, hollow é distorção que fecha.
    const alpha=(r.kind==='mort'?0.72*(1-p*0.55):r.kind==='fire'?0.62*(1-p):
      r.kind==='earth'?0.58*(1-p*0.7):0.5*(1-p));
    const shrink=r.kind==='mort'?1-p*0.22:r.kind==='earth'?1-p*0.30:1-p*0.12;
    const cx=(r.x+r.ox-camX)*TILE+16, cy=(r.y+r.oy-camY)*TILE+25;
    const spr=(SPR.blotch[r.kind]||SPR.blotch.energy)[sprVar(r.seed,2)];
    drawSpr(spr,cx,cy,44*r.r*2*shrink,29*r.r*2*shrink,alpha,Math.sin(r.seed)*0.35,sprVar(r.seed+5,2)===0);
    if(r.kind==='fire'){ // brasas esfriam: pontos quentes morrem um a um
      for(let i=0;i<2;i++){
        const life=1-p*(1.15+i*0.28); if(life<=0) continue;
        drawSpr(SPR.dust.ember[sprVar(r.seed+i*7,3)],cx+Math.cos(r.seed+i*1.9)*9,cy-2+Math.sin(r.seed+i)*3,
          8,8,alpha*life*(0.55+0.45*Math.sin(r.t*9+r.seed+i*2)),r.t*2+i);
      }
    }
    if(r.kind==='earth'){ // resíduo vivo: cipó rente ao chão + folhas caídas
      drawVine(cx-16*shrink,cy+4,32*shrink,0.12,alpha,(r.seed*1000)|0,3,2.4);
      drawLeaf(cx+6,cy-2,11,r.seed,alpha,(r.seed*977)|0);
    }
    if(r.kind==='mort'){ // sangue seca: escurece, sigilo apaga antes da mancha
      drawSpr(SPR.bloodPool[sprVar(r.seed,3)],cx,cy,42*shrink,21*shrink,alpha, r.seed*0.1,false);
    }
    if(r.kind==='hollow'&&p<0.75){
      const shape=riftShapeAt({t:0.55+p*0.4,dur:1.2,scale:0.42*(1-p*0.5),elong:1.5,
        angle:r.seed%3,seed:(r.seed*1000)|0},performance.now()/1000+r.seed%9);
      drawRiftShape(cx,cy-5,shape,(r.seed*1000)|0,performance.now()/1000+r.seed%9,alpha*0.55);
    }
  }
  ctx.globalAlpha=1;
}
function drawLights(camX,camY){
  ctx.save(); ctx.globalCompositeOperation='lighter';
  for(const L of lights){
    const p=L.t/L.dur, alpha=Math.sin(Math.min(1,p)*Math.PI)*0.16*(L.alphaScale??1);
    const cx=(L.x-camX)*TILE+16, cy=(L.y-camY)*TILE+16, R=L.radius*TILE;
    const g=ctx.createRadialGradient(cx,cy,2,cx,cy,R);
    g.addColorStop(0,L.color+alpha+')'); g.addColorStop(1,L.color+'0)');
    ctx.fillStyle=g; ctx.beginPath(); ctx.arc(cx,cy,R,0,7); ctx.fill();
  }
  ctx.restore();
}
function drawSigils(camX,camY){
  for(const s of sigils){
    const p=s.t/s.dur, alpha=Math.sin(Math.min(1,p)*Math.PI);
    const wx=s.follow?player.px:s.x, wy=s.follow?player.py:s.y;
    const cx=(wx-camX)*TILE+16, cy=(wy-camY)*TILE+20;
    let scale=0.7+0.3*easeOutCubic(Math.min(1,p*2.2));
    if(s.contract>0 && s.t<s.contract) scale*=1.18-0.38*(s.t/s.contract);
    else if(s.contract>0 && s.t<s.contract+0.14) scale*=0.8+((s.t-s.contract)/0.14)*0.35;
    const R=s.radius*TILE*scale;
    // sprite rúnico detalhado do atlas: anéis duplos, 36 glifos, geometria por estilo
    let style=s.style;
    if(style!=='satanic'&&style!=='void'){
      style=(s.color==='#ff8a2a'||s.color==='#ff2e2e')?'fire':'rune';
      if(s.color==='#ff2e2e')style='satanic';
    }
    const spr=SPR.sigil[style][sprVar(s.seed,2)];
    const rot=s.seed+s.t*(s.vol?0.55:0.85);
    ctx.save();ctx.translate(cx,cy);ctx.scale(1,0.55);ctx.translate(-cx,-cy);
    if(style==='satanic'){
      ctx.save(); ctx.translate(cx,cy); ctx.rotate(-s.t*0.38);
      for(let i=0;i<16;i++){
        ctx.rotate(Math.PI/8);
        const h=R*(0.12+0.12*Math.sin(i*4+s.t*7));
        ctx.beginPath(); ctx.moveTo(R,-3); ctx.quadraticCurveTo(R+h,0,R+h,8);
        ctx.quadraticCurveTo(R+h*0.4,1,R,3);
        ctx.fillStyle='rgba(156,0,32,'+alpha+')'; ctx.fill();
        ctx.strokeStyle='rgba(255,90,77,'+alpha+')'; ctx.lineWidth=1; ctx.stroke();
      }
      ctx.restore();
    }
    // camada externa girando ao contrário, menor e translúcida = profundidade
    drawSpr(spr,cx,cy,R*2.24,R*2.24,alpha*0.38,-rot*0.62,true);
    drawSpr(spr,cx,cy,R*2,R*2,alpha*0.97,rot,false);
    ctx.restore();
    radialGlow(cx,cy,Math.min(42,R*0.8),
      style==='satanic'?'rgba(255,46,46,':style==='void'?'rgba(140,110,255,':
      style==='fire'?'rgba(255,122,26,':'rgba(150,70,240,',alpha*0.20);
  }
  ctx.globalAlpha=1;
}
function drawHand(h,camX,camY){
  const p=h.t/h.dur;
  const rise=p<0.25? (1-Math.pow(1-p/0.25,3)) : p>0.8? Math.max(0,1-(p-0.8)/0.2) : 1;
  const grip=p<0.35? p/0.35 : 1;
  const cx=(h.x-camX)*TILE+16, baseY=(h.y-camY)*TILE+30;
  const sway=Math.sin(h.seed+h.t*7)*2;
  // poço de fumaça/chama texturizado na base
  const isRed=h.color&&h.color.includes('255,46');
  drawSpr(SPR.smoke.dark[sprVar(h.seed,3)],cx,baseY-4,46,27,0.72*rise+0.05,0,sprVar(h.seed+2,2)===0);
  drawSpr(SPR.flame[sprVar(h.seed,4)][Math.floor(h.t*8)%3],cx,baseY-8,25,34,0.55*rise,sway*0.02,false);
  if(rise<=0.02) return;
  // mão esquelética detalhada do atlas: frames aberta -> agarrando, crossfade
  const v=sprVar(h.seed,2)*2;
  const hh=54*rise, ww=43;
  const cy=baseY-hh/2+4;
  drawSpr(SPR.hand[v],cx+sway,cy,ww,hh,(1-grip)*0.98,sway*0.012,sprVar(h.seed+7,2)===0);
  drawSpr(SPR.hand[v+1],cx+sway,cy,ww,hh,grip*0.98,sway*0.012,sprVar(h.seed+7,2)===0);
}
// --- orbe hover do exori: nasce do centro, cresce, paira, dispara no alvo ---
function spawnOrb(cfg){
  if(orbs.length>=CAPS.orbs) orbs.shift();
  const small=!!cfg.small;
  const orb={kind:cfg.kind,target:cfg.target||null,tx:cfg.tx,ty:cfg.ty,origin:effectOrigin,
    x:player.px,y:player.py-0.4,phase:'grow',t:0,
    growDur:small?0.07:(ARC_KINDS.has(cfg.kind)?0.36:0.17),hoverDur:small?0.06:(ARC_KINDS.has(cfg.kind)?0.34:0.15),small,
    size:1,seed:Math.random()*1000,onHit:cfg.onHit,
    side:Math.random()<0.5?-1:1};
  orbs.push(orb);
  return orb;
}
function orbHoverPos(orb){
  const [dx,dy]=dirVec();
  return [player.px+dx*0.55-dy*0.5*orb.side, player.py-0.75+dy*0.4+dx*0.5*orb.side];
}
function updateOrbs(dt){
  for(let i=orbs.length-1;i>=0;i--){
    const o=orbs[i]; effectOrigin=o.origin||'self'; o.t+=dt;
    const el=ELEMENTS[o.kind]||ELEMENTS.energy;
    if(o.phase==='grow'||o.phase==='hover'){
      const [hx,hy]=orbHoverPos(o); // paira ao lado do mago, acompanhando ele
      const k=1-Math.pow(0.0001,dt); // suavização exponencial: sem salto entre frames
      o.x+=(hx-o.x)*k; o.y+=(hy+Math.sin(o.t*5.2+o.seed)*0.07-o.y)*k;
      if(o.phase==='hover'&&(o.kind==='fire'||o.kind==='energy')) spawnTrailPoint(o.x,o.y,el.mid,o.small?3.5:5);
      if(o.kind==='hollow'&&Math.random()<0.8) suckParticles(o.x,o.y,2,['#d9ccff','#8f7fd8','#ffffff'],'voidmote',1.5);
      else if(Math.random()<0.5) spawnParticle({x:o.x+(Math.random()-0.5)*0.5,y:o.y+(Math.random()-0.5)*0.5,
        vx:(o.x-(o.x+(Math.random()-0.5)*0.5))*2,vy:-0.25,dur:0.32,shape:el.dust,
        color:el.parts[(Math.random()*el.parts.length)|0],size:1.2+Math.random()*1.2});
      if(o.phase==='grow'&&o.t>=o.growDur){o.phase='hover';o.t=0;}
      else if(o.phase==='hover'&&o.t>=o.hoverDur){o.phase='fly';o.t=0;}
    } else { // fly: persegue o alvo travado (corrige rota se trocar/mover)
      const tx=o.target&&o.target.hp>0?o.target.px:o.tx;
      const ty=o.target&&o.target.hp>0?o.target.py-0.3:o.ty;
      const dx=tx-o.x, dy=ty-o.y, dist=Math.hypot(dx,dy);
      const speed=(o.small?13:10.5)*(0.35+0.85*easeOutCubic(Math.min(1,o.t/0.32))); // acelera suave
      if(o.kind==='fire'||o.kind==='energy') spawnTrailPoint(o.x,o.y,el.mid,o.small?4:6); // serpente/linha, não fita universal
      spawnParticle({x:o.x,y:o.y,vx:-dx*0.6,vy:-dy*0.6+0.3,dur:0.3,shape:el.dust,
        color:el.parts[(Math.random()*el.parts.length)|0],size:1.3+Math.random()*1.2});
      if(dist<0.32||o.t>1.6){
        orbs.splice(i,1);
        if(o.onHit) withEffectOrigin(o.origin||'self',()=>o.onHit(tx,ty));
        continue;
      }
      o.x+=dx/dist*speed*dt; o.y+=dy/dist*speed*dt;
    }
  }
  effectOrigin='self';
}
function drawOrbs(camX,camY){
  // HOVER com objeto-assinatura: nó VIS, hexágono SAN, broto TERA, cristal FRIGO,
  // serpente FLAM, fenda HOLLOW, marca MORT. Esfera genérica proibida.
  for(const o of orbs){
    if(o.cinematic&&CIN?.ready())continue;
    const el=ELEMENTS[o.kind]||ELEMENTS.energy;
    const grow=o.phase==='grow'?0.25+0.75*easeOutBack(o.t/o.growDur):1;
    const cx=(o.x-camX)*TILE+16, cy=(o.y-camY)*TILE+16;
    const base=(o.small?0.72:1)*grow;
    if(o.kind==='energy'){
      const px=(player.px-camX)*TILE+16, py=(player.py-0.4-camY)*TILE+16;
      ctx.save(); ctx.globalCompositeOperation='lighter'; ctx.lineCap='round';
      for(let i=0;i<3;i++){ // arcos ligando mago -> nó e nós orbitais
        const a=o.t*4.2+i*2.09+o.seed%7;
        const nx=cx+Math.cos(a)*15*base, ny=cy+Math.sin(a)*11*base;
        ctx.strokeStyle='rgba(216,180,255,0.9)'; ctx.lineWidth=1.6;
        ctx.beginPath(); ctx.moveTo(cx,cy);
        ctx.lineTo((cx+nx)/2+Math.sin(o.t*30+i*3)*3,(cy+ny)/2+Math.cos(o.t*26+i)*3);
        ctx.lineTo(nx,ny); ctx.stroke();
        ctx.fillStyle='#fff'; ctx.beginPath();
        ctx.moveTo(nx,ny-4); ctx.lineTo(nx+3,ny); ctx.lineTo(nx,ny+4); ctx.lineTo(nx-3,ny);
        ctx.closePath(); ctx.fill();
      }
      ctx.strokeStyle='rgba(196,130,255,0.55)'; ctx.lineWidth=1.4;
      ctx.beginPath(); ctx.moveTo(px,py);
      ctx.lineTo((px+cx)/2+Math.sin(o.t*24)*4,(py+cy)/2); ctx.lineTo(cx,cy); ctx.stroke();
      ctx.fillStyle='#fff'; ctx.beginPath();
      ctx.moveTo(cx,cy-7*base); ctx.lineTo(cx+5*base,cy); ctx.lineTo(cx,cy+7*base);
      ctx.lineTo(cx-5*base,cy); ctx.closePath(); ctx.fill();
      ctx.restore();
    } else if(o.kind==='holy'){ // cruz-herói formada no hover, lente anelar atrás
      drawHolyCross(cx,cy,17*base,0.97,(o.seed*1000)|0,o.t,
        o.phase==='grow'?easeOutCubic(o.t/o.growDur):1,{echoes:o.phase!=='grow'});
    } else if(o.kind==='earth'){ // selo folha + cipó serpenteando com folhas
      const tx=o.target&&o.target.hp>0?o.target.px:o.tx, ty=o.target&&o.target.hp>0?o.target.py-0.3:o.ty;
      const ang=o.phase==='fly'?Math.atan2((ty-o.y)*TILE,(tx-o.x)*TILE)
        :Math.atan2((ty-player.py),(tx-player.px));
      if(o.phase!=='fly') drawLeafSeal(cx-Math.cos(ang)*16*base,cy-Math.sin(ang)*10*base,
        19*base,0.95,(o.seed*1000)|0,o.t,grow);
      drawVine(cx-Math.cos(ang)*30*base,cy-Math.sin(ang)*30*base,44*base,ang,0.98,
        (o.seed*1000)|0,6,3.4*base);
      drawLeaf(cx+Math.cos(ang)*13*base,cy+Math.sin(ang)*13*base,17*base,ang,1,(o.seed*977)|0);
    } else if(o.kind==='ice'){
      const tilt=Math.sin(o.t*3.1+o.seed%7)*0.22;
      drawIceShard(cx,cy+17*base,42*base,7.5*base,-Math.PI/2+tilt,0.97,o.seed>>>0,{});
      drawIceShard(cx-8*base,cy+16*base,24*base,4.4*base,-Math.PI/2-0.5+tilt,0.9,(o.seed^0x7777)>>>0,{fast:true,glow:false});
      drawIceShard(cx+8*base,cy+16*base,20*base,4*base,-Math.PI/2+0.55+tilt,0.85,(o.seed^0x8888)>>>0,{fast:true,glow:false});
      drawIceSparks(cx,cy,20*base,0.85,o.seed>>>0,o.t,7);
    } else if(o.kind==='fire'){ // selo Ignite + serpente de chama perseguindo
      const tx=o.target&&o.target.hp>0?o.target.px:o.tx, ty=o.target&&o.target.hp>0?o.target.py-0.3:o.ty;
      const ang=o.phase==='fly'?Math.atan2((ty-o.y)*TILE,(tx-o.x)*TILE)
        :Math.atan2((ty-player.py),(tx-player.px));
      if(o.phase!=='fly') drawIgniteSeal(cx-Math.cos(ang)*17*base,cy-Math.sin(ang)*11*base,
        20*base,0.97,(o.seed*1000)|0,o.t,grow);
      // corpo: fitas torcidas em S atrás da cabeça branca
      for(let i=0;i<3;i++)
        drawFlameRibbon(cx-Math.cos(ang)*(34-i*7)*base,cy-Math.sin(ang)*(34-i*7)*base,
          (40-i*6)*base,(8-i*1.8)*base,ang+(i-1)*0.22,0.97-i*0.1,
          ((o.seed*1000)|0)^Math.imul(i+3,2654435761),1.7);
      ctx.save(); ctx.globalCompositeOperation='lighter';
      ctx.fillStyle='rgba(255,250,224,0.98)';
      ctx.beginPath(); ctx.ellipse(cx+Math.cos(ang)*7*base,cy+Math.sin(ang)*7*base,
        7*base,4.6*base,ang,0,7); ctx.fill(); ctx.restore();
    } else if(o.kind==='hollow'){ // núcleo irregular + anel inclinado + detritos caindo pra dentro
      drawHollowCore(cx,cy,13*base,0.97,(o.seed*1000)|0,gameTime+o.seed%17,{});
    } else if(o.kind==='mort'){
      // marca amaldiçoada se gravando: ferida central + três cortes (sigilo só no mas)
      ctx.save(); ctx.lineCap='round'; ctx.globalCompositeOperation='lighter';
      ctx.strokeStyle='rgba(255,46,46,0.97)'; ctx.lineWidth=3.2*base;
      ctx.beginPath(); ctx.moveTo(cx,cy-19*base); ctx.lineTo(cx-3*base,cy+17*base); ctx.stroke();
      for(let i=0;i<3;i++){ const yy=cy-10*base+i*10*base; ctx.lineWidth=2.3*base;
        ctx.beginPath(); ctx.moveTo(cx-12*base,yy-4*base); ctx.lineTo(cx+12*base,yy+4*base); ctx.stroke(); }
      ctx.restore();
      drawSpr(SPR.dust.blood[sprVar(o.seed,3)],cx,cy+16*base+Math.sin(o.t*7)*2,10*base,13*base,0.95,0,false);
    }
  }
  ctx.globalAlpha=1;
}
// aura grudada no personagem: posição sempre derivada do player (segue andando)
function spawnAura(kind,color,dur=1.3){
  if(cinematicReplacing()) return null;
  if(auras.length>=CAPS.auras) auras.shift();
  auras.push({kind,color,t:0,dur,seed:Math.random()*1000,
    get x(){return player.px;}, get y(){return player.py;}});
}
function drawManifestsAtHarmonic(cx,cy,alpha,time,seed){
  drawHolyCross(cx,cy-16,15,alpha*0.55,seed,time,1,{lens:false,echoes:false});
  ctx.save(); ctx.globalCompositeOperation='lighter';
  for(let ring=0;ring<2;ring++){
    const rr=24+ring*11+Math.sin(time*5.2-ring)*3;
    ctx.strokeStyle=ring?'rgba(255,255,255,'+(alpha*0.95)+')':'rgba(255,220,110,'+(alpha*0.92)+')';
    ctx.lineWidth=ring?1.7:2.6;
    ctx.beginPath(); ctx.ellipse(cx,cy-4,rr,rr*0.78,0,0,7); ctx.stroke();
  }
  ctx.fillStyle='rgba(255,246,200,'+alpha+')';
  for(let i=0;i<8;i++){ const a=i/8*Math.PI*2+time*1.5;
    ctx.beginPath(); ctx.arc(cx+Math.cos(a)*30,cy-4+Math.sin(a)*23,2.2,0,7); ctx.fill(); }
  ctx.restore();
}
function drawAuras(camX,camY){
  for(const a of auras){
    const p=a.t/a.dur, alpha=Math.sin(Math.min(1,p)*Math.PI);
    const cx=(player.px-camX)*TILE+16, cy=(player.py-camY)*TILE+16;
    if(a.kind==='heal'){ // exura = SAN suporte: anel harmônico corporal (hexágono é do exori)
      drawManifestsAtHarmonic(cx,cy,alpha,a.t,a.seed);
    } else if(a.kind==='lux'){ // utevo: só luz quente acendendo
      radialGlow(cx,cy+2,30,'rgba(255,236,190,',alpha*0.5);
    } else if(a.kind==='shieldArc'){ // utamo vis: constelação defensiva
      drawNodeNetwork(cx,cy,alpha,a.t,a.seed);
    } else if(a.kind==='shieldHollow'){ // utamo hollow: espaço deformado ORBITANDO, sem fenda central
      drawOrbitShards(cx,cy,alpha,a.t,a.seed);
      hollowLens(cx,cy-8,18,alpha*0.7);
    } else if(a.kind==='iceArmor'||a.kind==='iceEnchant'){
      const al=Math.min(1,a.t*4,Math.max(0,a.dur-a.t));
      drawIcePlates(cx,cy,al,a.t,a.kind==='iceEnchant',KNIGHT.iceOn);
    }
  }
  ctx.globalAlpha=1;
}
function drawNodeNetwork(cx,cy,alpha,time,seed){
  const nodes=[];
  for(let i=0;i<6;i++){
    const a=time*1.7+i*Math.PI/3+seed%7;
    nodes.push([cx+Math.cos(a)*27,cy-4+Math.sin(a)*21]);
  }
  ctx.save(); ctx.globalCompositeOperation='lighter'; ctx.lineCap='round';
  ctx.strokeStyle='rgba(200,150,255,'+(alpha*0.9)+')'; ctx.lineWidth=1.7;
  for(let i=0;i<6;i++){
    const [x0,y0]=nodes[i],[x1,y1]=nodes[(i+1)%6];
    ctx.beginPath(); ctx.moveTo(x0,y0);
    ctx.lineTo((x0+x1)/2+Math.sin(time*22+i*3)*3,(y0+y1)/2+Math.cos(time*19+i)*3);
    ctx.lineTo(x1,y1); ctx.stroke();
    ctx.strokeStyle='rgba(200,150,255,'+(alpha*0.9)+')'; // órbita corporal, sem raios ao centro
  }
  ctx.fillStyle='rgba(255,255,255,'+alpha+')';
  for(const [nx,ny] of nodes){
    ctx.beginPath(); ctx.moveTo(nx,ny-4.5); ctx.lineTo(nx+3.2,ny);
    ctx.lineTo(nx,ny+4.5); ctx.lineTo(nx-3.2,ny); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}
function drawDustShape(shape,sx,sy,size,rot,color,alpha){
  // dust = sprite texturizado do atlas, variante por posição/rotação
  const arr=SPR.dust[shape]||SPR.dust.mote;
  const spr=arr[sprVar(sx*0.37+sy*0.91+rot*3.1,3)];
  const w=size*3.4;
  drawSpr(spr,sx,sy,w,w,alpha,rot,sprVar(sx+sy,2)===0);
}
function drawParticles(camX,camY){
  for(const pt of particles){
    if(pt.t<0) continue;
    const p=Math.min(1,pt.t/pt.dur);
    let x,y;
    if(pt.mode==='converge'){
      const e=easeInOut(p), q=1-e;
      x=q*q*pt.sx+2*q*e*pt.mx+e*e*pt.tx;
      y=q*q*pt.sy+2*q*e*pt.my+e*e*pt.ty;
    } else { x=pt.x; y=pt.y; }
    const sx=(x-camX)*TILE+16, sy=(y-camY)*TILE+16;
    if(sx<-20||sx>500||sy<-20||sy>372) continue;
    const scale=(0.65+0.55*Math.sin(Math.min(1,p*1.15)*Math.PI))*(1-p*0.25);
    drawDustShape(pt.shape||'mote',sx,sy,pt.size*scale,(pt.rot||0)+pt.t*(pt.vr||0),
      pt.color,(1-p*0.55)*0.95);
  }
  ctx.globalAlpha=1;
}
function updateVisuals(dt){
  for(let i=pending.length-1;i>=0;i--){ pending[i].t-=dt;
    if(pending[i].t<=0){ const fn=pending[i].fn; pending.splice(i,1); fn(); } }
  for(let i=tileFx.length-1;i>=0;i--){ const f=tileFx[i];
    if(f.delay>0){f.delay-=dt;continue;} f.t+=dt;
    if(f.kind==='ice'&&!f.shattered&&f.t>f.dur*0.8){ // gelo quebra em partículas ao final
      f.shattered=true; fluidStats.iceShatters++;
      withEffectOrigin(f.origin||'self',()=>{
        if((f.seed%3)!==0) return; // perf: só 1/3 dos sqm estilhaça em partículas
        burstParticles(f.x,f.y-0.35,ELEMENTS.ice.parts,7,2.7,'shard');
        for(let di=0;di<2;di++) spawnParticle({mode:'free',x:f.x+(Math.random()-0.5)*0.7,
          y:f.y-0.2,vx:(Math.random()-0.5)*0.8,vy:0.5+Math.random()*0.7,grav:1.6,
          dur:0.55,shape:'droplet',color:'#bdeaff',size:1.2+Math.random(),prio:1});
      });
    }
    if(f.t>f.dur) tileFx.splice(i,1); }
  for(let i=plants.length-1;i>=0;i--){ const pl=plants[i];
    if(pl.delay>0){pl.delay-=dt;continue;} pl.t+=dt;
    if(pl.t>pl.dur) plants.splice(i,1); }
  for(let i=particles.length-1;i>=0;i--){ const pt=particles[i]; pt.t+=dt;
    if(pt.t>=0&&pt.mode!=='converge'){
      pt.vy+=(pt.grav||0)*dt;
      if(pt.drag){const d=Math.max(0,1-pt.drag*dt);pt.vx*=d;pt.vy*=d;}
      if(pt.mode==='rise'){pt.vx+=Math.sin(pt.seed+pt.t*7)*dt*0.7;}
      if(pt.mode==='flow'&&pt.flow){
        const [fvx,fvy]=flowVelocity(pt.flow,pt.x,pt.y);
        const k=1-Math.pow(0.000001,dt);
        pt.vx+=(fvx-pt.vx)*k; pt.vy+=(fvy-pt.vy)*k;
        const nx=pt.x+pt.vx*dt, ny=pt.y+pt.vy*dt;
        if(!pt.flow.set.has(Math.round(nx)+','+Math.round(ny))) pt.t=pt.dur; // corrente não atravessa parede
        else { pt.x=nx; pt.y=ny; }
      } else { pt.x+=pt.vx*dt; pt.y+=pt.vy*dt; }
      pt.rot=(pt.rot||0)+(pt.vr||0)*dt;
    }
    if(pt.t>pt.dur) particles.splice(i,1); }
  for(let i=sigils.length-1;i>=0;i--){ sigils[i].t+=dt;
    if(sigils[i].t>sigils[i].dur) sigils.splice(i,1); }
  for(let i=hands.length-1;i>=0;i--){ hands[i].t+=dt;
    if(hands[i].t>hands[i].dur) hands.splice(i,1); }
  for(let i=residues.length-1;i>=0;i--){ residues[i].t+=dt;
    if(residues[i].t>residues[i].dur) residues.splice(i,1); }
  for(let i=lights.length-1;i>=0;i--){ lights[i].t+=dt;
    if(lights[i].t>lights[i].dur) lights.splice(i,1); }
  for(let i=auras.length-1;i>=0;i--){ auras[i].t+=dt;
    if(auras[i].t>auras[i].dur) auras.splice(i,1); }
  for(const arr of [clouds,bolts,beams,flashes])
    for(let i=arr.length-1;i>=0;i--){ arr[i].t+=dt;
      if(arr[i].t>arr[i].dur) arr.splice(i,1); }
  for(let i=trails.length-1;i>=0;i--){ trails[i].t+=dt;
    if(trails[i].t>trails[i].dur) trails.splice(i,1); }
  for(let i=dynLights.length-1;i>=0;i--){ dynLights[i].t+=dt;
    if(dynLights[i].t>dynLights[i].dur) dynLights.splice(i,1); }
  for(const arr of [links,hexes,serpents])
    for(let i=arr.length-1;i>=0;i--){ arr[i].t+=dt;
      if(arr[i].t>arr[i].dur) arr.splice(i,1); }
  for(let i=manifests.length-1;i>=0;i--){ manifests[i].t+=dt;
    if(manifests[i].t>manifests[i].dur) manifests.splice(i,1); }
  for(let i=rifts.length-1;i>=0;i--){ const r=rifts[i]; r.t+=dt;
    if(r.t>=0&&(r.vx||r.vy)){ r.x+=r.vx*dt; r.y+=r.vy*dt; } // rasgo viaja, não fica desenhado
    if(r.t>=0&&r.t<r.dur){ // sucção contínua: poeira/luz do entorno morrem na fenda
      const wx=r.follow?player.px:r.x, wy=r.follow?player.py-0.25:r.y;
      r.suckAcc=(r.suckAcc||0)+dt*(quality==='alto'?28:quality==='medio'?20:12);
      const n=Math.floor(r.suckAcc); r.suckAcc-=n; if(n<=0) { if(r.t>r.dur) rifts.splice(i,1); continue; }
      withEffectOrigin(r.origin||'self',()=>
        suckParticles(wx,wy,n,['#e6dcff','#9d8fd8','#ffffff'],'voidmote',1.6+1.7*r.scale));
    }
    if(r.t>r.dur) rifts.splice(i,1); }
  updateFlows(dt);
  updateOrbs(dt);
}

// ===== KNIGHT — Vanguarda de Gelo e Ferro (Design v2.0, congelado p/ prototipação) =====
// Identidade: sacrifício/resistência/controle; gelo+ferro, nunca frigo arcano.
// Estilos v2: Dual Wield (duas armas IGUAIS) · Guardian (arma+escudo) ·
// Executioner (duas mãos). Nenhuma build obrigatória. Skills oficiais apenas:
// Sword/Axe/Club Fighting + Shielding (pilar ofensivo e defensivo).
// (chaves internas onehand/shield/twohand mantidas; rótulos são os da v2)
const KNIGHT_MASTERIES={
  onehand:{name:'Dual Wield',addon:'Domínio das Armas de Uma Mão',autoInterval:1.05,
    desc:'duas armas iguais · velocidade/pressão · recebe +20% dano'},
  shield:{name:'Guardian',addon:'Guardião de Krimhorn',autoInterval:1.6,
    desc:'arma + escudo · sobrevivência/threat/reflect/controle'},
  twohand:{name:'Executioner',addon:'Executor do Exílio',autoInterval:2.1,
    desc:'arma de duas mãos · cleave/área/burst · ataques lentos'}};
const KNIGHT_WEAPONS={
  sword:{name:'Sword',desc:'Lâmina Perfeita: crítico/precisão'},
  axe:{name:'Axe',desc:'Hemorragia: sangramento'},
  club:{name:'Club',desc:'Fratura: reduz armadura/impacto'}};
// Arquétipos v2 (arma × estilo) e rótulo do equipamento de cada combinação
const KNIGHT_ARCHETYPES={
  sword:{shield:'Capitão da Vanguarda',onehand:'Duelista Glacial',twohand:'Executor'},
  axe:{shield:'Guardião Berserker',onehand:'Tempestade de Aço',twohand:'Carniceiro'},
  club:{shield:'Muralha de Krimhorn',onehand:'Quebrador de Ossos',twohand:'Demolidor Glacial'}};
const KNIGHT_WEAPON_LABEL={
  sword:{shield:'Sword + Escudo',onehand:'Sword + Sword',twohand:'Great Sword'},
  axe:{shield:'Axe + Escudo',onehand:'Axe + Axe',twohand:'Great Axe'},
  club:{shield:'Club + Escudo',onehand:'Club + Club',twohand:'War Hammer'}};
const KNIGHT={mastery:'shield',weapon:'sword',shielding:150,iceOn:false,armorT:0,
  presencePulseT:0,ultT:0,ultAbsorbed:0,autoT:0,dash:null,forceBlock:false,
  stats:{secondHits:0,blocks:0,reflects:0,lifeSteal:0,iceDamage:0,physDamage:0,
    slows:0,taunts:0,presenceTaunts:0,crits:0,bleeds:0,fractures:0,cleaves:0,
    autoAttacks:0,throwTargets:0,throwHits:0,veteranReductions:0,
    ultAbsorbed:0,ultExplosions:0}};
function knightArchetype(){ return KNIGHT_ARCHETYPES[KNIGHT.weapon][KNIGHT.mastery]; }
function knightAddon(){ return KNIGHT_MASTERIES[KNIGHT.mastery].addon; }
function knightWeaponLabel(){ return KNIGHT_WEAPON_LABEL[KNIGHT.weapon][KNIGHT.mastery]; }
// Shielding como pilar (v2): potencializa crit Sword, hemorragia Axe, fratura
// Club, block/reflect/threat e eficiência das magias. Valores de protótipo
// derivados do Shielding exibido (150 = requisito do addon Guardião).
function shieldingBonuses(){
  const s=KNIGHT.shielding;
  return {
    critChance:Math.min(0.45,0.08+s*0.0011),        // 150 → 24,5%
    critMul:1.5+s*0.001,                            // 150 → ×1,65
    bleedChance:Math.min(0.9,0.35+s*0.003),          // 150 → 80%
    bleedDur:3+s*0.02, bleedDps:6+Math.round(s*0.04), // 150 → 6s, 12 dps
    fractureChance:Math.min(0.9,0.35+s*0.003),       // 150 → 80%
    fractureSlow:Math.max(0.45,0.85-s*0.0016),       // 150 → ×0,61
    fractureDur:1.5+s*0.01,                         // 150 → 3s
    blockChance:Math.min(0.6,0.18+s*0.0012),         // 150 → 36% (Guardian)
    reflectPct:0.22+s*0.0012,                       // 150 → 40%
    threatRadius:7+(KNIGHT.mastery==='shield'?2:0)+(s>=150?1:0), // Guardian 10, demais 8
    spellMul:1+s*0.0006,                            // 150 → +9% nas magias
    icePct:0.24+s*0.0004,                           // 150 → 30% (100 físico + 30 gelo)
  };
}
function knightPresenceRadius(){ return shieldingBonuses().threatRadius; }
// Presença da Muralha (v2): AURA PASSIVA, não conjurável. Mobs próximos focam
// o Knight continuamente; pulso visual discreto a cada ~4s como indicador.
function applyKnightPresence(dt){
  if(path!=='knight') return 0;
  KNIGHT.presencePulseT-=dt;
  if(KNIGHT.presencePulseT<=0){ KNIGHT.presencePulseT=4;
    spawnManifest('presenceRing',player.px,player.py,{dur:1.1,scale:1.25}); }
  const radius=knightPresenceRadius(); let n=0;
  for(const r of aliveMobs()) if(cheb(r,player)<=radius){
    if(!(r.threatT>0)){ r.path=[]; KNIGHT.stats.taunts++; KNIGHT.stats.presenceTaunts++; }
    r.threatT=Math.max(r.threatT||0,0.6); n++; }
  return n;
}
const spellCds={}; // cooldown por magia (knight: arremesso/ultimate longos do MD)
function setMastery(m){ if(!KNIGHT_MASTERIES[m])return; KNIGHT.mastery=m; updateKnightUI();
  addFloat(player.px,player.py-0.9,knightArchetype()+' · '+KNIGHT_MASTERIES[m].name,'#bdeaff'); }
function setWeapon(w){ if(!KNIGHT_WEAPONS[w])return; KNIGHT.weapon=w; updateKnightUI();
  addFloat(player.px,player.py-0.9,knightArchetype()+' · '+knightWeaponLabel(),'#e8fbff'); }
function updateKnightUI(){
  const box=document.getElementById('knight-controls');
  if(box&&box.style) box.style.display=path==='knight'?'grid':'none';
  { const lbl=document.getElementById('knight-menu-label');
    if(lbl&&lbl.style) lbl.style.display=path==='knight'?'block':'none'; }
  // Barra superior: Knight é SEMPRE STEAL. As duas metades são tons de
  // aço e indicam o estilo: aço claro aceso = Dual Wield, aço escuro
  // aceso = Executioner, os dois acesos = Guardian. Gelo é só ativa
  // liga/desliga (Suporte): ligada, o ícone ganha brilho azul discreto.
  { const light=document.getElementById('knight-half-steel-light');
    if(light) light.classList.toggle('active',
      path==='knight'&&(KNIGHT.mastery==='onehand'||KNIGHT.mastery==='shield'));
    const dark=document.getElementById('knight-half-steel-dark');
    if(dark) dark.classList.toggle('active',
      path==='knight'&&(KNIGHT.mastery==='twohand'||KNIGHT.mastery==='shield'));
    const sl=document.getElementById('knight-style-label');
    if(sl) sl.textContent='STEAL · '+KNIGHT_MASTERIES[KNIGHT.mastery].name;
    const kb=document.getElementById('btn-knight');
    if(kb){ kb.classList.toggle('ice-on',!!KNIGHT.iceOn);
      kb.title='Knight STEAL · '+KNIGHT_MASTERIES[KNIGHT.mastery].name+
        ' — toque alterna Dual Wield/Guardian/Executioner · ativa de gelo '+
        (KNIGHT.iceOn?'ligada':'desligada');
      if(kb.setAttribute) kb.setAttribute('aria-label',kb.title); } }
  for(const w of Object.keys(KNIGHT_WEAPONS)){
    const b=document.getElementById('btn-weapon-'+w);
    if(b){ b.title=KNIGHT_WEAPONS[w].desc+' · Shielding '+KNIGHT.shielding+' potencializa';
      b.classList.toggle('active',KNIGHT.weapon===w); } }
  if(path==='knight'){ const el=document.getElementById('path-info');
    if(el) el.textContent=knightArchetype()+' · '+KNIGHT_MASTERIES[KNIGHT.mastery].name+
      ' · '+knightWeaponLabel()+' · Shielding '+KNIGHT.shielding+'\n'+
      'Addon: '+knightAddon()+' · STEAL permanente · '+(KNIGHT.iceOn?'GELO ATIVO (ativa ligada)':'gelo desligado')+' · Presença passiva (threat)'+
      (player.hp<player.maxHp*0.3?' · Sangue de Krimhorn ATIVO':''); }
}
function toggleKnightIce(){
  KNIGHT.iceOn=!KNIGHT.iceOn;
  for(let i=auras.length-1;i>=0;i--) if(auras[i].kind==='iceEnchant') auras.splice(i,1);
  if(KNIGHT.iceOn) spawnAura('iceEnchant','#bdeaff',9999);
  addFloat(player.px,player.py-0.95,KNIGHT.iceOn?'GELO ATIVO':'STEAL',KNIGHT.iceOn?'#9fe8ff':'#d7e3ee');
  knightLight(player.px,player.py,2.6,0.85,0.7);
  updateKnightUI(); buildButtons();
  return KNIGHT.iceOn;
}
function initKnightControls(){
  for(const w of Object.keys(KNIGHT_WEAPONS)){
    const b=document.getElementById('btn-weapon-'+w);
    if(b) b.addEventListener('click',()=>setWeapon(w)); }
  updateKnightUI();
}
// Ícone knight da barra superior: 1º toque seleciona o Knight; toques
// seguintes alternam o estilo Dual Wield -> Guardian -> Executioner.
const KNIGHT_STYLE_ORDER=['onehand','shield','twohand'];
function cycleKnight(){
  if(path!=='knight'){ setPath('knight'); return KNIGHT.mastery; }
  const next=KNIGHT_STYLE_ORDER[(KNIGHT_STYLE_ORDER.indexOf(KNIGHT.mastery)+1)%3];
  setMastery(next); return next;
}
function applySlow(r,mul,dur){
  if(!r||r.hp<=0)return;
  const resist=r.kind==='dragon'?0.55:1; // dragon resiste parte da lentidão
  r.slowMul=Math.min(r.slowMul??1,1-(1-mul)*resist);
  r.slowT=Math.max(r.slowT||0,dur); KNIGHT.stats.slows++;
}
// Dano do knight: físico + (encantamento) gelo. SÓ o gelo gera life steal.
function knightDamage(r,phys,opts={}){
  if(!r||r.hp<=0||r.emergeT>0.25)return 0;
  const sb=shieldingBonuses();
  let p=Math.round(phys);
  if(opts.spell) p=Math.round(p*sb.spellMul); // Shielding: eficiência das magias
  if(r.fractureT>0) p=Math.round(p*1.12); // Fratura: armadura reduzida
  if(KNIGHT.weapon==='club') p=Math.round(p*1.1); // Club: impacto
  let crit=false;
  if(KNIGHT.weapon==='sword'&&Math.random()<sb.critChance){ // Lâmina Perfeita × Shielding
    p=Math.round(p*sb.critMul); crit=true; KNIGHT.stats.crits++; }
  const ice=KNIGHT.iceOn?Math.round(p*sb.icePct):0; // só com GELO ATIVO: 100 físico + 30 gelo
  KNIGHT.stats.physDamage+=p; KNIGHT.stats.iceDamage+=ice;
  damageRotworm(r,p+ice,crit?'#ffffff':KNIGHT.iceOn?'#cfe9ff':'#e8eef4',KNIGHT.iceOn?'ice':null,opts.burst??7,{big:!!opts.big});
  if(crit) addFloat(r.px,r.py-1.05,'CRÍTICO','#ffffff');
  if(ice>0){ const steal=Math.max(1,Math.round(ice*0.4)); // life steal SÓ da parcela de gelo
    const healed=Math.min(player.maxHp-player.hp,steal);
    if(healed>0){ player.hp+=healed; KNIGHT.stats.lifeSteal+=healed;
      addFloat(player.px,player.py-0.95,'+'+healed+' gelo','#9fe8ff');
      spawnManifest('stealThread',r.px,r.py-0.35,{dur:0.55,scale:1}); } }
  if(KNIGHT.weapon==='axe'&&r.hp>0&&Math.random()<sb.bleedChance){ // Hemorragia × Shielding
    r.bleedT=sb.bleedDur; r.bleedDps=sb.bleedDps; KNIGHT.stats.bleeds++; }
  if(KNIGHT.weapon==='club'&&r.hp>0&&Math.random()<sb.fractureChance){ // Fratura × Shielding
    r.fractureT=sb.fractureDur; applySlow(r,sb.fractureSlow,sb.fractureDur);
    KNIGHT.stats.fractures++; }
  if(opts.slow) applySlow(r,opts.slow[0],opts.slow[1]);
  if(opts.melee&&KNIGHT.mastery==='onehand'&&!opts.second&&r.hp>0){
    // Dual Wield v2: a 2ª arma IGUAL bate em seguida (pressão/velocidade),
    // golpe próprio com variação — sem tabela fixa de % do golpe principal.
    const second=Math.round(phys*(0.7+Math.random()*0.4));
    schedulePending(0.16,()=>{ if(r.hp>0){ KNIGHT.stats.secondHits++;
      { const sm=spawnManifest('slashArc',r.px,r.py-0.25,{dur:0.35,scale:0.8}); sm.second=true; }
      knightDamage(r,second,{second:true,burst:5}); } });
  }
  return p+ice;
}
function knightHitTiles(tiles,a,b,opts={}){
  cinematicImpact({tiles});
  const set=new Set(tiles.map(([x,y])=>x+','+y)); let hits=0;
  for(const r of aliveMobs()){
    const rad=(r.size||1)-1; let inside=set.has(r.x+','+r.y);
    if(!inside&&rad>0) for(let dy=-rad;dy<=rad&&!inside;dy++)for(let dx=-rad;dx<=rad;dx++)
      if(set.has((r.x+dx)+','+(r.y+dy))){inside=true;break;}
    if(inside){ knightDamage(r,randRange(a,b),opts); hits++; }
  }
  return hits;
}
// Dano recebido pelo player (knight: armadura/block/reflect/sangue/ultimate)
function hurtPlayer(amount,src){
  let dmg=Math.max(0,Math.round(amount));
  if(dmg<=0)return 0;
  if(KNIGHT.ultT>0){ KNIGHT.ultAbsorbed++; KNIGHT.stats.ultAbsorbed++;
    addFloat(player.px,player.py-0.9,'absorvido','#bdeaff');
    burstParticles(player.px,player.py-0.3,ELEMENTS.ice.parts,6,1.8,'shard'); return 0; }
  if(path==='knight'){
    if(KNIGHT.mastery==='onehand') dmg=Math.round(dmg*1.2); // fraqueza dual
    if(KNIGHT.armorT>0) dmg=Math.round(dmg*0.65); // Armadura de Gelo: mitigação
    if(player.hp<player.maxHp*0.3) dmg=Math.round(dmg*0.75); // Sangue de Krimhorn
    const sb=shieldingBonuses();
    if(KNIGHT.mastery==='shield'&&(KNIGHT.forceBlock||Math.random()<sb.blockChance)){
      KNIGHT.stats.blocks++;
      const reflected=Math.max(1,Math.round(amount*sb.reflectPct)); // reflect × Shielding
      dmg=Math.round(dmg*0.35);
      addFloat(player.px,player.py-0.95,'BLOCK','#e8fbff');
      spawnManifest('shieldBlock',player.px,player.py-0.25,{dur:0.45,scale:1});
      if(src&&src.hp>0){ KNIGHT.stats.reflects++;
        damageRotworm(src,reflected,'#bdeaff','ice',6); }
    }
  }
  if(dmg>0){ player.hp=Math.max(1,player.hp-dmg); player.lastHitAt=gameTime;
    addFloat(player.px,player.py-0.8,dmg,'#ff6b6b'); updateHud(); updateKnightUI(); }
  return dmg;
}
function knightLight(x,y,radius=3,intensity=0.9,dur=0.8){
  addDynLight(x,y,KNIGHT.iceOn?[150,220,255]:[235,225,205],radius,intensity,dur,2);
}
function castKnight(id,opening){
  faceLocked();
  const [dx,dy]=dirVec();
  switch(id){
    case 'kExori': { // Redemoinho Glacial: 3x3 ao redor, giro de arma + fragmentos
      const tiles=propagateTiles(squareTiles(player.x,player.y,1),player.x,player.y,1)
        .filter(([x,y])=>!(x===player.x&&y===player.y));
      spawnManifest('whirl',player.px,player.py-0.2,{dur:0.75,scale:1.15});
      burstParticles(player.px,player.py-0.3,['#bdeaff','#8fb8d8','#ffffff'],12,3.2,'shard');
      knightLight(player.px,player.py,3.2,0.95,0.7); addShake(1.4,0.18);
      knightHitTiles(tiles,55,80,{melee:true,spell:true});
    } break;
    case 'kGran': { // Exori Gran v2: SÓ o Executioner aumenta a área (5×5; demais 3×3)
      const exec=KNIGHT.mastery==='twohand';
      const r=exec?2:1;
      const tiles=propagateTiles(squareTiles(player.x,player.y,r),player.x,player.y,r)
        .filter(([x,y])=>!(x===player.x&&y===player.y));
      spawnManifest('whirl',player.px,player.py-0.2,{dur:0.85,scale:exec?1.9:1.4,gran:true});
      burstParticles(player.px,player.py-0.3,['#bdeaff','#8fb8d8','#ffffff'],exec?18:13,3.8,'shard');
      knightLight(player.px,player.py,exec?4.4:3.4,1.05,0.8); addShake(exec?2.6:1.8,0.22);
      if(exec) addHitStop(0.035);
      knightHitTiles(tiles,85,125,{melee:true,big:true,spell:true}); // mesmo dano/cd p/ todos
      if(exec) addFloat(player.px,player.py-0.95,'Executioner: área ampliada','#e8fbff');
    } break;
    case 'kThrow': { // Arremesso Glacial v2: lança e retorna, progressão até 3 alvos (avançado) · cd 20s
      const inLine=r=>{ const vx=r.x-player.x, vy=r.y-player.y;
        return (dx!==0&&vy===0&&Math.sign(vx)===dx)||(dy!==0&&vx===0&&Math.sign(vy)===dy); };
      const targets=aliveMobs().filter(r=>cheb(r,player)<=7)
        .sort((a,b)=>(inLine(b)-inLine(a))||(cheb(a,player)-cheb(b,player))).slice(0,3);
      KNIGHT.stats.throwTargets=targets.length;
      if(CIN?.current){CIN.current.targetPoints=targets; if(targets.length)CIN.current.target=targets[targets.length-1];}
      const far=targets.length?targets[targets.length-1]:null;
      const tdx=far?Math.sign(far.x-player.x):dx, tdy=far?Math.sign(far.y-player.y):dy;
      const dist=far?Math.max(1,cheb(far,player)):4;
      spawnManifest('thrown',player.px,player.py-0.35,{dur:1.05,dx:tdx,dy:tdy,scale:dist,targets});
      knightLight(player.px+tdx*2,player.py+tdy*2,3,0.8,0.7);
      addFloat(player.px,player.py-0.95,
        'Arremesso Glacial: '+targets.length+'/3 alvos (avançado)','#bdeaff');
      targets.forEach((r,i)=>{ // ida: acerta cada alvo; volta: acerta de novo no retorno
        schedulePending(0.12+i*0.16,()=>{ if(r.hp>0){ KNIGHT.stats.throwHits++;
          spawnManifest('slashArc',r.px,r.py-0.25,{dur:0.35,scale:0.9});
          knightDamage(r,randRange(90,130),{big:true,spell:true}); } });
        schedulePending(0.78-i*0.1,()=>{ if(r.hp>0){ KNIGHT.stats.throwHits++;
          knightDamage(r,randRange(54,78),{spell:true}); } });
      });
    } break;
    case 'kWave': { // Onda Congelante v2: dano + lentidão na área AO REDOR do Knight (5×5)
      const tiles=propagateTiles(squareTiles(player.x,player.y,2),player.x,player.y,2)
        .filter(([x,y])=>!(x===player.x&&y===player.y));
      spawnManifest('frostWave',player.px,player.py,{dur:0.9,scale:1});
      fieldLights(tiles,'ice',0.8,0.9);
      const hits=knightHitTiles(tiles,60,90,{slow:KNIGHT.iceOn?[0.55,3]:[0.85,0.6],spell:true});
      burstParticles(player.px,player.py-0.3,KNIGHT.iceOn?ELEMENTS.ice.parts:['#d8c8a8','#b09a72','#8a7350'],16,2.8,KNIGHT.iceOn?'shard':'mote');
      knightLight(player.px,player.py,3.6,0.9,0.8);
      addFloat(player.px,player.py-0.95,(KNIGHT.iceOn?'Onda Congelante':'Onda de Choque')+': '+hits+' alvo(s) ao redor',KNIGHT.iceOn?'#bdeaff':'#e8eef4');
    } break;
    case 'kImpact': { // Impacto Glacial: frontal devastador 2 de profundidade
      const shape=hurTiles([3,3]);
      const tiles=propagateTiles(shape,player.x,player.y,2);
      spawnManifest('frostImpact',player.px+dx,player.py+dy,{dur:0.8,dx,dy,scale:1.2});
      knightLight(player.px+dx*1.5,player.py+dy*1.5,3.6,1.1,0.75);
      addShake(3,0.26); addHitStop(0.04);
      knightHitTiles(tiles,130,180,{melee:true,big:true,slow:KNIGHT.iceOn?[0.7,1.6]:[0.85,0.8],spell:true});
    } break;
    case 'kChains': { // Correntes de Gelo: controle/lentidão forte em volta
      const tiles=propagateTiles(squareTiles(player.x,player.y,4),player.x,player.y,4);
      const set=new Set(tiles.map(([x,y])=>x+','+y)); let n=0;
      cinematicImpact({tiles,targets:aliveMobs().filter(r=>set.has(r.x+','+r.y))});
      addShake(1.5,0.2);
      for(const r of aliveMobs()) if(set.has(r.x+','+r.y)){
        const m=spawnManifest('iceChains',r.px,r.py-0.2,{dur:2.6,scale:r.size||1});
        m.mob=r; knightDamage(r,randRange(30,50),{slow:[0.35,3.5],spell:true}); n++; }
      knightLight(player.px,player.py,4.2,0.9,0.9);
      addFloat(player.px,player.py-0.9,n?'correntes: '+n+' alvo(s)':'correntes: sem alvo','#bdeaff');
    } break;
    case 'kEnchant': { // Ativa de Gelo: toggle sem duração (substitui buff temporário)
      toggleKnightIce();
    } break;
    case 'kArmor': { // Armadura de Gelo: mitigação seguindo o corpo
      KNIGHT.armorT=10; spawnAura('iceArmor','#cfe9ff',10);
      knightLight(player.px,player.py,2.8,0.8,0.8);
      addFloat(player.px,player.py-0.95,'Armadura de Gelo: -35% dano','#cfe9ff');
    } break;
    // Presença da Muralha v2: aura passiva (applyKnightPresence), sem botão/conjuração.
    case 'kMarch': { // Marcha do Exílio: avanço rápido 3-4 sqm
      let tx=player.x,ty=player.y,steps=0;
      for(let i=1;i<=4;i++){ const nx=player.x+dx*i,ny=player.y+dy*i;
        if(blocked(nx,ny))break;
        if(aliveMobs().some(r=>r.x===nx&&r.y===ny))break;
        tx=nx;ty=ny;steps=i; }
      if(CIN?.current)CIN.current.dashSteps=steps;
      if(steps===0){ if(CIN?.current)CIN.current.buffEnd=gameTime; addFloat(player.px,player.py-0.9,'Marcha bloqueada','#bdeaff'); break; }
      for(let i=0;i<=steps;i++)
        spawnManifest('frostTrail',player.x+dx*i,player.y+dy*i+0.28,{dur:1.1,scale:1,delay:i*0.05});
      KNIGHT.dash={fx:player.px,fy:player.py,tx,ty,t:0,dur:0.24};
      player.path=[]; player.moveT=0;
      knightLight(tx,ty,2.8,0.8,0.7);
      addFloat(tx,ty-0.9,'Marcha do Exílio: '+steps+' sqm','#bdeaff');
    } break;
    case 'kUlt': { // Última Muralha: estátua 3s imune imóvel, depois explosão
      KNIGHT.ultT=3; KNIGHT.ultAbsorbed=0; player.path=[]; player.moveT=0;
      spawnManifest('lastWall',player.px,player.py-0.2,{dur:3.05,scale:1.5});
      knightLight(player.px,player.py,4,1.1,1.2); addShake(2.2,0.3);
      addFloat(player.px,player.py-1.1,'ÚLTIMA MURALHA','#ffffff');
    } break;
  }
}
function knightExplodeUlt(){
  const absorbed=KNIGHT.ultAbsorbed;
  const tiles=propagateTiles(squareTiles(player.x,player.y,3),player.x,player.y,3)
    .filter(([x,y])=>!(x===player.x&&y===player.y));
  spawnManifest('wallBlast',player.px,player.py-0.2,{dur:1.05,scale:2.2,absorbed});
  burstParticles(player.px,player.py-0.4,['#ffffff','#bdeaff','#8fb8d8'],22,4.4,'shard');
  knightLight(player.px,player.py,5.2,1.25,1.0); addShake(4.2,0.34); addHitStop(0.05);
  const bonus=absorbed*25; // quanto mais absorveu, maior o dano final
  knightHitTiles(tiles,160+bonus,220+bonus,{big:true,slow:[0.5,3],spell:true});
  KNIGHT.stats.ultExplosions++;
  addFloat(player.px,player.py-1.1,'explosão +'+bonus+' (absorveu '+absorbed+')','#ffffff');
}
function knightTick(dt){
  for(const id of Object.keys(spellCds)) spellCds[id]=Math.max(0,spellCds[id]-dt);
  if(KNIGHT.ultT>0&&path!=='knight'){ KNIGHT.ultT-=dt;
    if(KNIGHT.ultT<=0){ KNIGHT.ultT=0; knightExplodeUlt(); } }
  if(path!=='knight')return;
  KNIGHT.armorT=Math.max(0,KNIGHT.armorT-dt);
  applyKnightPresence(dt); // Presença da Muralha: aura passiva de threat
  if(player.hp<player.maxHp*0.3&&player.hp>0){ // Sangue de Krimhorn: sustain
    player.hp=Math.min(player.maxHp,player.hp+3*dt); }
  if(KNIGHT.dash){ const d=KNIGHT.dash; d.t+=dt;
    const k=easeOutCubic(Math.min(1,d.t/d.dur));
    player.px=d.fx+(d.tx-d.fx)*k; player.py=d.fy+(d.ty-d.fy)*k;
    if(d.t>=d.dur){ player.x=d.tx; player.y=d.ty; player.px=d.tx; player.py=d.ty;
      player.fromX=d.tx; player.fromY=d.ty; KNIGHT.dash=null; } }
  if(KNIGHT.ultT>0){ player.path=[]; player.moveT=0;
    KNIGHT.ultT-=dt; if(KNIGHT.ultT<=0){ KNIGHT.ultT=0; knightExplodeUlt(); } }
  // auto-attack: sistema unificado em updateAutoAttack (persegue + bate)

}

function performKnightAutoAttack(){
  KNIGHT.stats.autoAttacks++;
  if((spellCds.kUlt||0)>0){ spellCds.kUlt=Math.max(0,spellCds.kUlt-0.5);
    KNIGHT.stats.veteranReductions++; } // Veterano da Muralha: -0,5s por autoataque
  spawnManifest('slashArc',locked.px,locked.py-0.25,{dur:0.38,scale:1});
  if(KNIGHT.mastery==='twohand'){
    knightDamage(locked,randRange(95,125),{melee:true,big:true});
    for(const r of aliveMobs()) if(r!==locked&&cheb(r,player)<=1){
      KNIGHT.stats.cleaves++;
      spawnManifest('slashArc',r.px,r.py-0.25,{dur:0.38,scale:0.85});
      knightDamage(r,randRange(50,75),{melee:true}); }
  } else if(KNIGHT.mastery==='onehand'){
    knightDamage(locked,75,{melee:true}); // + 2ª arma igual em seguida
  } else knightDamage(locked,80,{melee:true});
}
function performMageAutoAttack(){
  const target=locked, arc=path==='arc';
  AUTO.shots++;
  const m=spawnManifest('basicShot',player.px,player.py-0.35,
    {dur:0.34,scale:1,targets:[target]});
  m.branch=path;
  schedulePending(0.30,()=>{ if(target.hp>0)
    damageRotworm(target,Math.round(randRange(arc?18:24,arc?32:42)),
      arc?'#b7e3ff':'#ffb347',arc?'energy':'fire',5); });
}
function autoAttackRange(){ return path==='knight'?1:4; }
function updateAutoAttack(dt){
  AUTO.animT=Math.max(0,AUTO.animT-dt);
  AUTO.t-=dt; AUTO.manualT=Math.max(0,AUTO.manualT-dt); AUTO.repathT-=dt;
  validateLock();
  if(!locked||locked.hp<=0){ AUTO.lastTarget=null; return; } // sem alvo: nada
  if(KNIGHT.ultT>0||KNIGHT.dash||worldPaused) return;
  if(AUTO.lastTarget!==locked){ AUTO.lastTarget=locked; AUTO.t=Math.min(AUTO.t,0.12); }
  const range=autoAttackRange();
  const inRange=cheb(locked,player)<=range&&
    (range===1||!lineBlocked(player.x,player.y,locked.x,locked.y));
  if(!inRange){
    if(AUTO.manualT>0||(player.path.length&&!AUTO.ownPath)) return; // andar manual manda
    if(AUTO.repathT<=0&&!player.moving){
      AUTO.repathT=0.35;
      const full=bfsPath(player.x,player.y,locked.x,locked.y,occupiedSet(player));
      if(full&&full.length){
        let cut=full.length;
        for(let i=0;i<full.length;i++){
          const d=Math.max(Math.abs(full[i][0]-locked.x),Math.abs(full[i][1]-locked.y));
          if(d<=range&&(range===1||!lineBlocked(full[i][0],full[i][1],locked.x,locked.y))){cut=i+1;break;} }
        player.path=full.slice(0,Math.max(0,cut-(range===1&&cut===full.length?1:0)));
        if(player.path.length){ AUTO.ownPath=true; AUTO.pursuits++; }
      }
    }
    return;
  }
  if(AUTO.ownPath){ player.path=[]; AUTO.ownPath=false; }
  if(player.moving) return;
  faceLocked();
  if(AUTO.t>0||AUTO.manualT>0) return;
  const interval=path==='knight'?KNIGHT_MASTERIES[KNIGHT.mastery].autoInterval
    :path==='arc'?1.5:1.8;
  AUTO.t=interval;
  AUTO.animDur=path==='knight'?(KNIGHT.mastery==='twohand'?0.62:KNIGHT.mastery==='onehand'?0.34:0.44):0.46;
  AUTO.animT=AUTO.animDur; AUTO.attacks++;
  if(path==='knight') performKnightAutoAttack(); else performMageAutoAttack();
}
const cooldowns={attack:0,healing:0,support:0};
// Identidade por caminho:
//  Arcanista (azul/branco/amarelo/verde): direcionadas exori/hur estreito/beam,
//    canalização com sigilo e partículas convergindo pro mob.
//  Conjurador (fogo/hollow/mort): área e volume, hur que alarga no
//    final, mãos de esqueleto, sigilos grandes e volumosos.
// Todos os "mas" = campo enorme 13x13 em cruz (AREA_CROSS do Lua), preenchendo cada sqm.
const SPELLS={
  // --- Arcanista ---
  visStrike:{words:'exori vis',path:'arc',group:'attack',cat:'exori',cd:2,family:'rune',desc:'nó que conecta no alvo · auto-lock'},
  frigo:{words:'exori frigo',path:'arc',group:'attack',cat:'exori',cd:2,family:'rune',desc:'cristal cresce no alvo e rompe · auto-lock'},
  tera:{words:'exori tera',path:'arc',group:'attack',cat:'exori',cd:2,family:'rune',desc:'selo folha: cipó persegue e raízes agarram · auto-lock'},
  san:{words:'exori san',path:'arc',group:'attack',cat:'exori',cd:2,family:'rune',desc:'cruz dourada se forma e sela o alvo · auto-lock'},
  visHur:{words:'exevo vis hur',path:'arc',group:'attack',cat:'hur',cd:2,family:'rune',desc:'circuito estreito ligando SQM a SQM'},
  frigoHur:{words:'exevo frigo hur',path:'arc',group:'attack',cat:'hur',cd:2,family:'rune',desc:'estalagmites em cadeia, flicker e ruptura'},
  visLux:{words:'exevo gran vis lux',path:'arc',group:'attack',cat:'hur',cd:2,family:'rune',desc:'linha de circuito com nós · 6 sqm'},
  granFrigo:{words:'exevo gran frigo',path:'arc',group:'attack',cat:'mas',cd:2,family:'rune',desc:'placa de gelo 3×3 que quebra junto'},
  utamoVis:{words:'utamo vis',path:'arc',group:'support',cat:'suporte',cd:2,family:'rune',desc:'órbita de nós ao redor do mago'},
  vis:{words:'exevo gran mas vis',path:'arc',group:'attack',cat:'mas',cd:4,family:'rune',desc:'MAS 13×13 rede conectando todo o campo'},
  masFrigo:{words:'exevo gran mas frigo',path:'arc',group:'attack',cat:'mas',cd:4,family:'rune',desc:'MAS 13×13 cristalização que rompe em anéis'},
  masTera:{words:'exevo gran mas tera',path:'arc',group:'attack',cat:'mas',cd:4,family:'rune',desc:'MAS 13×13 World Bloom: árvore e raízes agarrando'},
  // --- Conjurador ---
  flam:{words:'exori flam',path:'conj',group:'attack',cat:'exori',cd:2,family:'wave',desc:'selo Ignite: serpente de chama persegue · auto-lock'},
  hollow:{words:'exori hollow',path:'conj',group:'attack',cat:'exori',cd:2,family:'wave',desc:'ruptura dimensional no alvo · auto-lock'},
  mort:{words:'exori mort',path:'conj',group:'attack',cat:'exori',cd:2,family:'wave',desc:'marca que corrompe e reabre · auto-lock'},
  flamHur:{words:'exevo flam hur',path:'conj',group:'attack',cat:'hur',cd:2,family:'wave',desc:'parede de línguas de fogo alargando sqm a sqm'},
  hollowHur:{words:'exevo hollow hur',path:'conj',group:'attack',cat:'hur',cd:2,family:'wave',desc:'rasgo avançando pelo espaço'},
  mortHur:{words:'exevo mort hur',path:'conj',group:'attack',cat:'hur',cd:2,family:'wave',desc:'sangue pesado e garras rente ao chão'},
  hollowBoom:{words:'exevo gran hollow',path:'conj',group:'attack',cat:'mas',cd:2,family:'wave',desc:'implosão localizada no alvo'},
  mortRain:{words:'exevo mort pluvia',path:'conj',group:'attack',cat:'mas',cd:2,family:'wave',desc:'ferida espiritual abrindo sobre 5×5'},
  utamo:{words:'utamo hollow',path:'conj',group:'support',cat:'suporte',cd:2,family:'wave',desc:'espaço deformado orbitando o mago'},
  masFlam:{words:'exevo gran mas flam',path:'conj',group:'attack',cat:'mas',cd:4,family:'wave',desc:'MAS 13×13 fênix sobre nova de chamas'},
  masHollow:{words:'exevo gran mas hollow',path:'conj',group:'attack',cat:'mas',cd:4,family:'wave',desc:'MAS 13×13 falha consumindo a área'},
  masMort:{words:'exevo gran mas mort',path:'conj',group:'attack',cat:'mas',cd:4,family:'wave',desc:'MAS 13×13 sigilo gigante que sangra'},
  // --- Knight STEAL (gelo é só ativa liga/desliga no Suporte) ---
  kExori:{words:'Redemoinho Glacial',path:'knight',group:'attack',cat:'exori',cd:2,family:'steel',desc:'exori 3×3 steel · giro de arma e fragmentos'},
  kGran:{words:'Exori Gran',path:'knight',group:'attack',cat:'exori',cd:4,family:'steel',desc:'giro avançado · Executioner amplia a área'},
  kThrow:{words:'Arremesso Glacial',path:'knight',group:'attack',cat:'hur',cd:2,spellCd:20,family:'steel',desc:'arma steel lança e retorna · até 3 alvos · cd 20s'},
  kWave:{words:'Onda Congelante',path:'knight',group:'attack',cat:'hur',cd:2,spellCd:6,family:'steel',desc:'STEAL onda de choque · GELO onda congelante + lentidão'},
  kImpact:{words:'Impacto Glacial',path:'knight',group:'attack',cat:'hur',cd:2,spellCd:5,family:'steel',desc:'STEAL rompe o solo · GELO leque de lâminas'},
  kChains:{words:'Correntes de Gelo',path:'knight',group:'attack',cat:'mas',cd:2,spellCd:8,family:'steel',desc:'correntes steel/gelo: controle + lentidão forte'},
  kUlt:{words:'Última Muralha',path:'knight',group:'attack',cat:'mas',cd:2,spellCd:30,family:'steel',desc:'ULT steel/gelo: estátua 3s imune → explosão · cd teste 30s'},
  kEnchant:{words:'Ativa de Gelo',path:'knight',group:'support',cat:'suporte',cd:0,family:'steel',desc:'alterna STEAL / GELO ATIVO'},
  kArmor:{words:'Armadura de Gelo',path:'knight',group:'support',cat:'suporte',cd:2,spellCd:12,family:'steel',desc:'placas steel/gelo: -35% dano · 10s'},
  // Presença da Muralha v2 é aura passiva: fora do dock (indicador no path-info).
  kMarch:{words:'Marcha do Exílio',path:'knight',group:'support',cat:'suporte',cd:2,spellCd:6,family:'steel',desc:'avanço rápido 3-4 sqm · rastro steel/geada com ativa'},
  kExura:{words:'exura (Knight)',path:'knight',group:'healing',cat:'suporte',cd:1.2,family:'steel',desc:'cura STEAL: arma cravada, gelo fecha feridas'},
  // --- Paladin: distância + holy ---
  pSan:{words:'exori san (Paladin)',path:'paladin',group:'attack',cat:'exori',cd:2,family:'holy',desc:'flecha sagrada persegue o alvo · auto-lock'},
  pDivine:{words:'divine missile',path:'paladin',group:'attack',cat:'exori',cd:2,family:'holy',desc:'míssil divino de luz · auto-lock'},
  pHur:{words:'exevo san hur',path:'paladin',group:'attack',cat:'hur',cd:2,family:'holy',desc:'leque de flechas de luz'},
  pMas:{words:'exevo mas san',path:'paladin',group:'attack',cat:'mas',cd:4,family:'holy',desc:'chuva de cruzes ao redor'},
  pHeal:{words:'exura san',path:'paladin',group:'healing',cat:'suporte',cd:1,family:'holy',desc:'cura sagrada forte'},
  // --- comum ---
  exura:{words:'exura',path:'both',group:'healing',cat:'suporte',cd:0.9,desc:'anel harmônico SAN'},
  utevoLux:{words:'utevo lux',path:'both',group:'support',cat:'suporte',cd:2,desc:'luz ao redor do mago · 25s'},
};
const SPELL_KEYS=['1','2','3','4','5','6','7','8','9','0','q','e','r','f','g'];
const TABS=[['exori','Exori'],['hur','Hur'],['mas','Mas'],['suporte','Suporte']];
let activeTab='exori';
let exhaustionOn=true; // botão liga/desliga a exaustão (cooldown)
const castStats={openings:{},continuations:{}}; // spam: abertura 1x, continuações sem reiniciar
let lastCast={id:null,at:-99,streak:0};
let gameTime=0;
function spellsForPath(p){ return Object.keys(SPELLS).filter(id=>SPELLS[id].path===p||SPELLS[id].path==='both'); }
function visibleSpells(){ return spellsForPath(path).filter(id=>SPELLS[id].cat===activeTab); }
function setTab(tab){ activeTab=tab; buildButtons(); }
function buildButtons(){
  const tabs=document.getElementById('tabs');
  if(tabs){ tabs.innerHTML='';
    for(const [id,label] of TABS){
      const b=document.createElement('button');
      b.id='tab-'+id; b.textContent=label;
      b.classList.toggle('active',id===activeTab);
      b.addEventListener('click',()=>setTab(id));
      tabs.appendChild(b);
    } }
  const box=document.getElementById('spells'); if(!box) return;
  box.innerHTML='';
  visibleSpells().forEach((id,i)=>{
    const s=SPELLS[id];
    const b=document.createElement('button');
    b.id='btn-'+id; b.className='spell-btn';
    b.innerHTML='<span class="cd-sweep"></span>'+(id==='kEnchant'
      ?(KNIGHT.iceOn?'GELO ATIVO':'STEAL')+' — toque alterna':s.words)+
      '<small>'+(id==='kEnchant'
        ?(KNIGHT.iceOn?'skills com gelo + life steal do gelo':'skills de aço puro, sem gelo')
        :s.desc)+' · mana ∞ · '+SPELL_KEYS[i].toUpperCase()+'</small>';
    if(id==='kEnchant') b.classList.toggle('active',KNIGHT.iceOn);
    b.addEventListener('click',()=>castSpell(id));
    box.appendChild(b);
  });
  updateCooldownUI();
}
function updateCooldownUI(){
  for(const id of visibleSpells()){
    const b=document.getElementById('btn-'+id); if(!b||!b.querySelector) continue;
    const sweep=b.querySelector('.cd-sweep'); if(!sweep) continue;
    const s=SPELLS[id];
    const frac=exhaustionOn?Math.max(0,Math.min(1,Math.max(cooldowns[s.group]/s.cd,(spellCds[id]||0)/(s.spellCd||s.cd)))):0;
    const pct=Math.round(frac*100);
    if(b.dataset.cdPct!==String(pct)){ b.dataset.cdPct=String(pct);
      sweep.style.height=pct+'%'; b.classList.toggle('on-cd',frac>0); }
    if(id==='utevoLux'){ const sm=b.querySelector('small');
      if(sm) sm.textContent=utevoT>0
        ? 'luz ativa · '+Math.ceil(utevoT)+'s · toque pra renovar'
        : s.desc+' · mana ∞'; }
  }
}
function setExhaustion(on){
  exhaustionOn=!!on; prefs.exhaustion=exhaustionOn; savePrefs();
  const b=document.getElementById('btn-exhaust');
  if(b){ b.textContent=exhaustionOn?'Exaustão: ON':'Exaustão: OFF';
    b.classList.toggle('active',!exhaustionOn); }
  if(!exhaustionOn){ cooldowns.attack=0; cooldowns.healing=0; cooldowns.support=0; }
  updateCooldownUI();
}
function pathBonus(id){ return SPELLS[id].family===PATHS[path].family ? 1.1 : 1; }
function randRange(a,b){return Math.round(a+Math.random()*(b-a));}
function dmg(id,a,b){return Math.round(randRange(a,b)*pathBonus(id));}
function damageRotworm(r,amount,color,kind,burst=10,opts={}){
  if(r.hp<=0||r.emergeT>0.25) return;
  r.hp-=amount; r.lastHitAt=gameTime;
  addFloat(r.px,r.py-0.6,amount,color||'#ffdf6b',{big:!!opts.big});
  r.flashT=0.20; r.flashColor=color||'#ffffff'; r.hitT=0.28;
  r.hitDx=Math.sign(r.px-player.px)||1; r.hitDy=Math.sign(r.py-player.py);
  const el=ELEMENTS[kind]||null;
  burstParticles(r.px,r.py,el?el.parts:[color||'#ffdf6b','#ffffff'],
    Math.max(2,Math.round((kind?burst:6)*supportScale)),2.0,el?el.dust:'mote');
  if(r.hp<=0){
    r.hp=0; r.path=[]; r.deathT=r.kind==='dragon'?1.7:0.75;
    r.respawnT=r.kind==='dragon'?25:8; polishStats.deaths++;
    addGroundMark(r.x,r.y,r.kind==='dragon'?'scorch':'blood',r.kind==='dragon'?34:26,r.kind==='dragon'?2.1:1);
    addGroundMark(r.x,r.y,'dirt',24,r.kind==='dragon'?1.8:1.05);
    for(let i=0;i<(r.kind==='dragon'?16:7);i++)
      spawnAmbPuff(r.px+(Math.random()-0.5)*(r.size||1)*1.4,r.py+0.35,
        {vy:-0.18-Math.random()*0.25,dur:0.9,size:r.kind==='dragon'?11:6,alpha:0.20});
    if(r.kind==='dragon'){ addShake(2.4,0.35); disturbAmbient(r.px,r.py,'fire',1.3,false); }
    // vizinho percebe a morte: pausa e vira a cabeça (ecossistema encenado)
    for(const o of rotworms){
      if(o!==r&&o.hp>0&&o.kind!=='dragon'&&cheb(o,r)<=4){
        o.reactT=0.55; o.reactX=r.x; o.reactY=r.y; o.path=[]; polishStats.reactions++;
      }
    }
  }
}
const DIR_NAMES=['north','east','south','west'];
function dirVec(){ return DIRS[DIR_NAMES[player.dir]]; }
function faceTile(tx,ty){ player.dir=DIR_BY_DELTA[`${Math.sign(tx-player.x)},${Math.sign(ty-player.y)}`]??player.dir; }

// --- formas de área estilo Tibia ---
const MAS_WIDTHS=[1,3,5,7,9,11,13,11,9,7,5,3,1]; // AREA_CROSS 13x13, 85 sqm
function masTiles(cx,cy){
  const tiles=[];
  for(let row=0;row<13;row++){ const dy=row-6, half=(MAS_WIDTHS[row]-1)/2;
    for(let dx=-half;dx<=half;dx++) tiles.push([cx+dx,cy+dy]); }
  return tiles;
}
function hurTiles(widths){ // widths por profundidade; cone/leque a partir do player
  const [dx,dy]=dirVec(); const px=-dy,py=dx; const tiles=[];
  widths.forEach((w,i)=>{ const depth=i+1, half=(w-1)/2;
    for(let side=-half;side<=half;side++)
      tiles.push([player.x+dx*depth+px*side, player.y+dy*depth+py*side, depth]); });
  return tiles;
}
function squareTiles(cx,cy,r){
  const tiles=[];
  for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++)tiles.push([cx+dx,cy+dy]);
  return tiles;
}
// COLISÃO/PROPAGAÇÃO de área: a magia é um fluido/onda que nasce no caster e
// só existe em sqm caminhável alcançável por caminho real (BFS 8 direções,
// sem cortar canto de parede, como o movimento do personagem). O orçamento
// é em PASSOS de propagação (= alcance da forma), não distância atravessando
// parede: parede bloqueia desenho/dano/partícula/resíduo naquele sqm e além
// dela sem caminho; por uma porta aberta o efeito vaza e se espalha do outro
// lado até o alcance restante. Resultado = forma ∩ alcançáveis, cada tile
// com a distância de propagação (usada no ripple: a onda contorna a parede).
// BFS limitado ao raio da magia (mas: no máx. 13x13), custo só no cast.
const PROP_STEPS=[[0,-1],[1,0],[0,1],[-1,0],[1,-1],[1,1],[-1,1],[-1,-1]];
function propagateTiles(shape,ox,oy,maxSteps){
  const dist=new Map(); const q=[[ox,oy,0]];
  dist.set(ox+','+oy,0);
  for(let head=0;head<q.length;head++){
    const [x,y,d]=q[head];
    if(d>=maxSteps) continue;
    for(const [dx,dy] of PROP_STEPS){
      const nx=x+dx,ny=y+dy,k=nx+','+ny;
      if(dist.has(k)||blocked(nx,ny)) continue;
      if(dx&&dy&&(blocked(x+dx,y)||blocked(x,y+dy))) continue; // sem cortar canto
      dist.set(k,d+1); q.push([nx,ny,d+1]);
    }
  }
  const out=[];
  for(const [x,y] of shape){
    const d=dist.get(x+','+y);
    if(d!==undefined) out.push([x,y,d]);
  }
  return out;
}
function hitTiles(id,tiles,a,b,color,opts={}){
  cinematicImpact({tiles});
  const set=new Set(tiles.map(([x,y])=>x+','+y)); let hits=0,handCount=0;
  for(const r of aliveMobs()){
    const rad=(r.size||1)-1; let inside=set.has(r.x+','+r.y);
    if(!inside&&rad>0) for(let dy=-rad;dy<=rad&&!inside;dy++)for(let dx=-rad;dx<=rad;dx++)
      if(set.has((r.x+dx)+','+(r.y+dy))){inside=true;break;}
    if(inside&&!(opts.skipCaster&&r.x===player.x&&r.y===player.y)){
      damageRotworm(r,dmg(id,a,b),color,opts.kind,3,{big:true}); hits++; // área: número grande, burst pequeno
      if(opts.hands&&opts.kind==='mort'&&handCount<4){ spawnHand(r.x,r.y,opts.handColor,'mort'); handCount++; }
    }
  }
  return hits;
}
// preenchimento visual de cada sqm + ondulação a partir do centro
function fillTiles(tiles,kind,opts={}){
  if(cinematicReplacing()) return null;
  if(kind==='hollow') return; // uma fenda viva, nunca cópia por SQM
  for(const [x,y,propDist] of tiles){
    // ripple pela distância de PROPAGAÇÃO: a onda chega atrasada atrás da porta
    const dist=propDist??Math.max(Math.abs(x-player.x),Math.abs(y-player.y));
    // perf: campo gigante (mas) desbasta a borda em xadrez; partes maiores
    // cobrem o sqm vizinho e a manifestação protagonista carrega o centro.
    // Só desenho: hitTiles usa a lista completa, dano/área intactos.
    if(tiles.length>42&&dist>=4&&((x+y)&1)) continue;
    const edge=opts.edgeFrom?Math.max(0,Math.min(1,(dist-opts.edgeFrom)/3)):0;
    spawnTileFx(x,y,kind,{delay:(opts.delayBase??0)+(opts.ripple??0.028)*dist,
      dur:opts.dur??0.95,edge,prio:opts.prio??1});
  }
}

// --- arquétipos de magia (opening=false no spam: sem reiniciar a abertura) ---
function castStrike(id,cfg,opening){
  // EXORI: objeto-assinatura nasce do centro, paira (mira travada), dispara.
  // Arcanista desenha antes (nó/hexágono/broto/cristal); Conjurador ocupa
  // (serpente/fenda/marca). Impacto e resíduo são do elemento, não do arquétipo.
  const target=acquireTarget(cfg.range??4,true);
  const [dx,dy]=dirVec();
  const tx=target?target.x:player.x+dx*2, ty=target?target.y:player.y+dy*2;
  faceTile(tx,ty);
  if(CIN?.current){CIN.current.tx=tx;CIN.current.ty=ty;[CIN.current.dx,CIN.current.dy]=dirVec();}
  const el=ELEMENTS[cfg.kind]||ELEMENTS.energy;
  const objScale=target?(target.size||1):1; // objeto escala com o alvo; área não
  if(opening){ // sem sigilo de abertura: sigilo é exclusividade do mas mort
    if(cfg.kind==='energy') spawnLink([[player.px,player.py-0.4],[tx,ty-0.3]],{dur:0.75});
    if(cfg.kind==='holy') channelParticles(tx,ty,el.parts,8,el.dust); // motas convergem p/ lente
    if(cfg.kind==='hollow') suckParticles(player.px,player.py-0.4,10,el.parts,'voidmote',1.7);
    if(cfg.kind!=='holy'&&cfg.kind!=='hollow')
      channelParticles(tx,ty,el.parts,10,el.dust);
    spawnLight(player.px,player.py,el.glow,1.0,0.55);
  }
  const orb=spawnOrb({kind:cfg.kind,target,tx,ty,small:!opening,onHit:(hx,hy)=>{
    cinematicImpact({x:hx,y:hy});
    const ix=Math.round(hx), iy=Math.round(hy);
    const t=target&&target.hp>0?target:null;
    if(cfg.kind==='energy'){ // nó arcano: UM ponto marca o alvo, arco curto fecha (rede é do mas)
      spawnLink([[player.px,player.py-0.4],[hx,hy]],{dur:0.85});
      spawnManifest('constellation',hx,hy,{dur:0.55,scale:0.42*objScale});
      spawnTileFx(ix,iy,'energy',{dur:0.8,prio:2});
    } else if(cfg.kind==='holy'){ // cruz-herói sela sobre o corpo + ecos
      spawnHex(hx,hy-0.25,{r:1.55*objScale,dur:0.95});
      spawnTileFx(ix,iy,'holy',{dur:0.9,prio:2});
    } else if(cfg.kind==='earth'){ // cipó chega, raízes agarram as pernas
      spawnTileFx(ix,iy,'earth',{dur:1.25,prio:2,parts:2});
      spawnManifest('vineBind',hx,hy,{dur:1.4,scale:1.15*objScale});
      spawnResidue(ix,iy,'earth',0.3);
    } else if(cfg.kind==='ice'){ // UM cristal cresce no mob, segura e rompe
      spawnTileFx(ix,iy,'ice',{dur:1.15,prio:2,parts:1,single:true});
    } else if(cfg.kind==='fire'){ // serpente de chama abre em leque de línguas
      spawnManifest('flameImpact',hx,hy,{dur:1.05,scale:1.25*objScale});
      spawnTileFx(ix,iy,'fire',{dur:1.1,prio:2,parts:2});
      burstParticles(hx,hy,ELEMENTS.fire.parts,9,1.9,'ember');
      spawnResidue(ix,iy,'fire',0.35);
    } else if(cfg.kind==='hollow'){ // pequena ruptura dimensional: corte curto que fecha
      spawnRift(hx,hy-0.25,{scale:0.85*objScale,elong:2.3,dur:0.95,mode:'rupture'});
      suckParticles(hx,hy-0.25,18,['#e6dcff','#9d8fd8','#ffffff'],'voidmote',2.4);
      addHitStop(0.03);
    } else if(cfg.kind==='mort'){ // marca amaldiçoada gravada; garra é consequência breve
      spawnTileFx(ix,iy,'mort',{dur:1.3,prio:2});
      spawnManifest('cursedMark',hx,hy-0.25,{dur:1.25,scale:1.1*objScale});
      spawnHand(ix,iy,cfg.handColor,'mort');
      spawnResidue(ix,iy,'mort',0.2);
      burstParticles(hx,hy,['#c0161d','#8f0f14','#5e060a'],10,1.7,'blood');
    }
    spawnLight(ix,iy,el.glow,1.15,0.5);
    if(t){
      damageRotworm(t,dmg(id,cfg.a,cfg.b),cfg.color,cfg.kind,6);
      if(cfg.tick) schedulePending(0.9,()=>{ if(t.hp>0){ // ferida reabre: doença
        damageRotworm(t,dmg(id,ML*0.8,ML*1.4),cfg.color,cfg.kind,5);
        spawnTileFx(t.x,t.y,'mort',{dur:1.0,prio:2});
        spawnManifest('cursedMark',t.px,t.py-0.25,{dur:0.9,scale:1.0});
        spawnResidue(t.x,t.y,'mort',0.1); }});
    }
  }});
  return orb;
}
function drawBeamFx(hx,hy){ // feixe vertical fino do SAN (precisão, não coluna de caos)
  beams.push({x0:hx,y0:hy-3.2,x1:hx,y1:hy,t:0,dur:0.42,seed:Math.random()*1000,holy:true});
  if(beams.length>CAPS.beams) beams.shift();
}
function castHur(id,cfg,opening){
  faceLocked();
  if(CIN?.current)[CIN.current.dx,CIN.current.dy]=dirVec();
  const tiles=propagateTiles(hurTiles(cfg.widths),player.x,player.y,cfg.widths.length);
  const tileSet=new Set(tiles.map(([x,y])=>x+','+y));
  const el=ELEMENTS[cfg.kind]||ELEMENTS.energy;
  const anticipation=opening?anticipationFor(0.20):0;
  // mort hur sem sigilo: garras e sangue são a manifestação
  if(opening&&cfg.kind==='energy') chainLinks(tiles,player.px,player.py-0.4,{dur:1.0});
  const impact=()=>{
    if(opening&&cfg.vol) addShake(1.5,0.16);
    const [dx,dy]=dirVec();
    if(cfg.kind==='energy'){ // circuito avançando SQM a SQM na ordem da propagação
      chainLinks(tiles,player.px,player.py-0.4,{dur:1.05});
      fillTiles(tiles,'energy',{ripple:0.07,dur:1.0,prio:2});
    } else if(cfg.kind==='ice'){ // só matéria sólida em cadeia
      fillTiles(tiles,'ice',{ripple:0.08,dur:1.2,prio:2});
    } else if(cfg.kind==='fire'){ // parede de línguas avançando sqm a sqm
      fillTiles(tiles,'fire',{ripple:0.06,dur:1.2,prio:2});
      spawnManifest('flameWaveFront',player.px,player.py,{dur:1.05,dx,dy,scale:1.15});
    } else if(cfg.kind==='hollow'){ // UMA rasgadura avançando e sugando
      const fx2=player.px+dx*2.6, fy2=player.py+dy*2.6;
      spawnRift(player.px+dx*1.1,player.py+dy*1.1-0.25,{scale:1.25,elong:2.7,dur:1.05,
        angle:Math.atan2(dy,dx),mode:'tear',vx:dx*3.4,vy:dy*3.4}); // rasgo VIAJA pelo espaço
      suckParticles(fx2,fy2-0.25,22,['#e6dcff','#9d8fd8','#ffffff'],'voidmote',3.0);
      spawnFlow(tiles,'hollow',{mode:'vortex',ox:fx2,oy:fy2,dur:1.05,opening});
    } else if(cfg.kind==='mort'){ // garras e sangue avançando rente ao chão
      fillTiles(tiles,'mort',{ripple:0.09,dur:1.35,prio:2});
      spawnManifest('clawWave',player.px,player.py,{dur:1.05,dx,dy});
      spawnFlow(tiles,'mort',{mode:'wave',ox:player.px,oy:player.py,dx,dy,dur:1.15,opening});
    }
    fieldParticles(tiles,el.parts,'rise',el.dust,cfg.kind);
    fieldLights(tiles,cfg.kind,0.75,0.9);
    const lx=player.x+dx*2, ly=player.y+dy*2;
    spawnLight(tileSet.has(lx+','+ly)?lx:player.x,
      tileSet.has(lx+','+ly)?ly:player.y,el.glow,1.5,0.65);
    hitTiles(id,tiles,cfg.a,cfg.b,cfg.color,{hands:cfg.hands,handColor:cfg.handColor,kind:cfg.kind});
  };
  if(anticipation) schedulePending(anticipation,impact); else impact();
}
function castMas(id,cfg,opening){
  // campo 13x13 com colisão/propagação; cada elemento ocupa o campo com seu verbo
  const tiles=propagateTiles(masTiles(player.x,player.y),player.x,player.y,6);
  const el=ELEMENTS[cfg.kind]||ELEMENTS.energy;
  const anticipation=opening?anticipationFor(0.26):0;
  if(opening&&cfg.kind==='mort') spawnSigil(player.px,player.py,{radius:3.3,color:'#ff2e2e',
    dur:2.2,follow:false,contract:anticipation,style:'satanic',manifest:'sigilo-gigante'}); // UM sigilo gigante, exclusivo do mas
  if(opening&&cfg.kind==='energy') chainLinks(tiles,player.px,player.py-0.4,{dur:1.3});
  if(opening&&cfg.kind==='hollow') suckParticles(player.px,player.py-0.3,16,el.parts,'voidmote',3.2);
  const impact=()=>{
    addShake(opening?(path==='arc'?3.8:4.6):2.6,opening?0.28:0.18);
    if(opening) addHitStop(0.045);
    if(cfg.kind==='energy'){ // rede conectando o campo: malha terreno + mob->mob
      chainLinks(tiles,player.px,player.py-0.4,{dur:1.6});
      const meshMobs=aliveMobs().filter(r=>tiles.some(([x,y])=>x===r.x&&y===r.y));
      for(let i=1;i<meshMobs.length;i++)
        spawnLink([[meshMobs[i-1].px,meshMobs[i-1].py-0.3],[meshMobs[i].px,meshMobs[i].py-0.3]],{dur:1.55});
      if(meshMobs.length) spawnLink([[player.px,player.py-0.4],
        [meshMobs[0].px,meshMobs[0].py-0.3]],{dur:1.55});
      fillTiles(tiles,'energy',{ripple:0.045,dur:1.25,edgeFrom:3.5,prio:2});
      spawnManifest('stormCore',player.px,player.py-0.9,{dur:1.5,scale:1.25});
    } else if(cfg.kind==='ice'){ // tempestade de cristalização: clima sólido em anéis
      fillTiles(tiles,'ice',{ripple:0.055,dur:1.45,edgeFrom:3.5,prio:2});
      spawnManifest('iceStorm',player.px,player.py,{dur:1.65});
    } else if(cfg.kind==='earth'){ // World Bloom: árvore central, raízes e placas
      fillTiles(tiles,'earth',{ripple:0.045,dur:1.5,edgeFrom:3.5,prio:2});
      spawnManifest('worldBloom',player.px,player.py,{dur:1.85,scale:1.2});
    } else if(cfg.kind==='fire'){ // nova em anel + fênix como forma principal
      fillTiles(tiles,'fire',{ripple:0.07,dur:1.55,edgeFrom:3.5,prio:2});
      spawnManifest('phoenixMas',player.px,player.py,{dur:1.85,scale:1.2});
    } else if(cfg.kind==='hollow'){ // falha consumindo a área: bordas dobram, luz apaga
      if(!cinematicReplacing())spawnRift(player.px,player.py-0.3,{scale:1.85,elong:1.3,dur:1.7,mode:'field'});
      spawnManifest('fieldFailure',player.px,player.py,{dur:1.75});
      suckParticles(player.px,player.py-0.3,22,['#e6dcff','#9d8fd8','#ffffff'],'voidmote',5.2);
      spawnFlow(tiles,'hollow',{mode:'vortex',ox:player.px,oy:player.py,dur:1.4,opening});
      addHitStop(0.05);
    } else if(cfg.kind==='mort'){ // sigilo gigante sangra; mãos nos vértices
      fillTiles(tiles,'mort',{ripple:0.06,dur:1.6,edgeFrom:3.5,prio:2});
      for(let i=0;i<5;i++){
        const a=-Math.PI/2+i*Math.PI*2/5;
        const vx=Math.round(player.x+Math.cos(a)*2.6), vy=Math.round(player.y+Math.sin(a)*2.2);
        if(tiles.some(([x,y])=>x===vx&&y===vy)) spawnHand(vx,vy,cfg.handColor,'mort');
      }
      spawnFlow(tiles,'mort',{mode:'radial',ox:player.px,oy:player.py,dur:1.2,opening});
    }
    fieldParticles(tiles,el.parts,'rise',el.dust,cfg.kind);
    spawnLight(player.x,player.y,el.glow,2.1,0.9);
    fieldLights(tiles,cfg.kind,0.85,1.05);
    hitTiles(id,tiles,cfg.a,cfg.b,cfg.color,
      {skipCaster:true,hands:cfg.hands,handColor:cfg.handColor,kind:cfg.kind});
  };
  if(anticipation) schedulePending(anticipation,impact); else impact();
}
function castArea(id,cfg,opening){
  let cx=player.x,cy=player.y;
  if(cfg.targeted){
    const target=acquireTarget(cfg.range??4,false);
    const [dx,dy]=dirVec();
    cx=target?target.x:player.x+dx*3; cy=target?target.y:player.y+dy*3;
    faceTile(cx,cy);
  }
  const reach=Math.max(Math.abs(cx-player.x),Math.abs(cy-player.y))+cfg.r;
  const tiles=propagateTiles(squareTiles(cx,cy,cfg.r),player.x,player.y,reach);
  const centerReached=tiles.some(([x,y])=>x===cx&&y===cy);
  const el=ELEMENTS[cfg.kind]||ELEMENTS.energy;
  const anticipation=opening?anticipationFor(0.2):0;
  // mort gran sem sigilo: ferida espiritual é a manifestação (sigilo só no mas)
  const impact=()=>{
    if(CIN?.current){CIN.current.hitX=cx;CIN.current.hitY=cy;}
    if(cfg.kind==='ice')addShake(1.5,0.18);
    if(opening&&kindClass(cfg.kind)==='conj'){ const dist=Math.max(Math.abs(cx-player.x),Math.abs(cy-player.y));
      addShake(Math.max(1.4,3.1-dist*0.35),0.22); addHitStop(0.032); } // gran frigo: ruptura limpa, sem tremer
    if(cfg.kind==='ice'){ // placa única facetada aprisionando: cresce junto, quebra junto
      fillTiles(tiles,'ice',{ripple:0,dur:1.35,prio:2});
      if(centerReached) spawnManifest('icePlate',cx,cy-0.2,{dur:1.4});
    } else if(cfg.kind==='hollow'){ // implosão localizada: espaço colapsa p/ ponto ausente
      if(centerReached) spawnManifest('implosion',cx,cy-0.25,{dur:1.3,scale:1.15});
      suckParticles(cx,cy-0.25,22,['#e6dcff','#9d8fd8','#ffffff'],'voidmote',3.6);
      spawnFlow(tiles,'hollow',{mode:'vortex',ox:cx,oy:cy,dur:1.1,opening});
      addHitStop(0.04);
    } else if(cfg.kind==='mort'){ // ferida espiritual aberta sobre a área, sangrando
      fillTiles(tiles,'mort',{ripple:0.05,dur:1.5,prio:2});
      if(centerReached) spawnManifest('spiritWound',cx,cy-0.55,{dur:1.65,scale:1.25});
      for(let i=0;i<12;i++){ // gotas pesadas caindo da ferida
        const tile=tiles[(Math.random()*tiles.length)|0]; if(!tile) break;
        spawnParticle({mode:'free',x:tile[0]+(Math.random()-0.5)*0.8,y:tile[1]-2.2,
          vx:(Math.random()-0.5)*0.4,vy:1.2,grav:5.5,drag:0.1,
          dur:0.65,shape:'blood',color:['#c0161d','#8f0f14','#5e060a'][i%3],
          size:1.8+Math.random()*1.6,prio:2});
      }
      spawnFlow(tiles,'mort',{mode:'radial',ox:cx,oy:cy,dur:1.1,opening});
    }
    fieldParticles(tiles,el.parts,'rise',el.dust,cfg.kind);
    spawnLight(centerReached?cx:player.x,centerReached?cy:player.y,el.glow,1.7,0.7);
    fieldLights(tiles,cfg.kind,0.8,0.9);
    hitTiles(id,tiles,cfg.a,cfg.b,cfg.color,{hands:cfg.hands,handColor:cfg.handColor,kind:cfg.kind});
  };
  if(anticipation) schedulePending(anticipation,impact); else impact();
}

function castSpell(id,opts={}){
  if(worldPaused) return; // modal de outfit: nada conjura com o mundo pausado
  // origem: 'self' (padrão, completo) | 'other' (outro player, simplificado)
  if(opts.origin) return withEffectOrigin(opts.origin,()=>castSpell(id));
  const s=SPELLS[id]; if(!s) return;
  const msg=document.getElementById('msg');
  if(KNIGHT.ultT>0){ return; } // Última Muralha: imóvel, não ataca, não conjura
  if(exhaustionOn&&(cooldowns[s.group]>0||(spellCds[id]||0)>0)){ return; }
  cooldowns[s.group]=s.cd; if(s.spellCd) spellCds[id]=s.spellCd; AUTO.manualT=Math.max(AUTO.manualT,0.55); // spell manual pausa o auto-attack e retoma
  castPoseT=path==='arc'?0.5:0.42; classStats.casts[path]++; nextCastSeed(); animStats.lastCastSeed=currentCastSeed; // mana infinita
  lastCastKind={pMas:'holy',pHur:'holy',pHeal:'holy',visStrike:'energy',visHur:'energy',visLux:'energy',vis:'energy',utamoVis:'energy',
    frigo:'ice',frigoHur:'ice',granFrigo:'ice',masFrigo:'ice',tera:'earth',masTera:'earth',
    san:'holy',exura:'holy',utevoLux:'holy',flam:'fire',flamHur:'fire',masFlam:'fire',
    hollow:'hollow',hollowHur:'hollow',hollowBoom:'hollow',masHollow:'hollow',utamo:'hollow',
    mort:'mort',mortHur:'mort',mortRain:'mort',masMort:'mort',
    kExori:'ice',kGran:'ice',kThrow:'ice',kWave:'ice',kImpact:'ice',kChains:'ice',kUlt:'ice',
    kEnchant:'ice',kArmor:'ice',kMarch:'ice'}[id]||lastCastKind;
  // cast único × spam: repetir a mesma magia em <1s = continuação, abertura NÃO reinicia
  const opening=!(lastCast.id===id&&gameTime-lastCast.at<1.0);
  supportScale=opening?1:0.5; // spam mais limpo que a abertura, nunca mais poluído
  disturbAmbient(player.px,player.py,lastCastKind,
    s.cat==='mas'?1.25:s.cat==='hur'?0.8:0.45,s.cat==='mas'&&opening);
  lastCast={id,at:gameTime,streak:opening?1:lastCast.streak+1};
  recordManifestation(id); if(window.__ext) __ext.sfx(lastCastKind==='ice'?'ice':lastCastKind);
  if(opening) castStats.openings[id]=(castStats.openings[id]||0)+1;
  else castStats.continuations[id]=(castStats.continuations[id]||0)+1;
  msg.textContent=''; // cast não narra o óbvio
  const strikeBase={a:LEVEL/5+ML*1.5+12,b:LEVEL/5+ML*2.4+22};
  if(s.path==='knight'&&id!=='kExura'){ castKnight(id,opening); updateHud(); return; }
  if(id==='kExura'){ const heal=Math.min(player.maxHp-player.hp,randRange(28,46));
    player.hp+=heal; spawnAura('heal','#9fe8ff',1.2);
    if(typeof drawIceEruption==='function') drawMagic(fxTop,()=>drawIceEruption(player.px,player.py,0.8,0.9,0.7));
    addFloat(player.px,player.py-0.9,'+'+heal+' STEAL','#9fe8ff');
    if(window.__ext) __ext.sfx('heal'); updateHud(); return; }
  if(s.path==='paladin'){ castPaladin(id,opening); updateHud(); return; }
  switch(id){
    // Arcanista: canalização + sigilo + partículas convergindo
    case 'visStrike': castStrike(id,{...strikeBase,kind:'energy',fx:'lightningStrike',channel:true,
      palette:'energy',color:'#b7e3ff',sigilColor:'#c77dff',
      fxOpts:{scale:0.42,stopAfter:0.9,palette:'energy',anchorDy:8}},opening); break;
    case 'frigo': castStrike(id,{...strikeBase,kind:'ice',fx:'iceSpikes',channel:true,
      palette:'ice',color:'#bdeaff',sigilColor:'#c77dff',particleColors:['#c77dff','#e8fbff','#ffffff'],
      fxOpts:{scale:0.45,stopAfter:1.1,palette:'ice'}},opening); break;
    case 'tera': castStrike(id,{...strikeBase,kind:'earth',fx:'earthSpike',channel:true,
      palette:'earth',color:'#c9f28a',sigilColor:'#9ed65a',particleColors:['#9ed65a','#eaffc9','#ffe97a'],
      fxOpts:{scale:0.45,stopAfter:1.1,palette:'earth'}},opening); break;
    case 'san': castStrike(id,{...strikeBase,kind:'holy',fx:'smite',channel:true,
      palette:'holy',color:'#ffe97a',sigilColor:'#ffe97a',particleColors:['#ffe97a','#fffbe0','#ffffff'],
      fxOpts:{scale:0.42,stopAfter:1.0,palette:'holy',anchorDy:8}},opening); break;
    case 'visHur': castHur(id,{widths:[1,1,3,3],kind:'energy',tileFx:'zapHit',tileFxCount:8,
      color:'#b7e3ff',
      a:LEVEL/3+ML*4+7,b:LEVEL/3+ML*5+7},opening); break;
    case 'frigoHur': castHur(id,{widths:[1,3,3,3],kind:'ice',coneFx:'frostBreath',coneScale:0.8,
      color:'#bdeaff',
      a:LEVEL/3+ML*4+7,b:LEVEL/3+ML*5+7},opening); break;
    case 'visLux': { // linha de circuito: nós ao longo do caminho, para na parede
      faceLocked();
      if(CIN?.current)[CIN.current.dx,CIN.current.dy]=dirVec();
      const [dx,dy]=dirVec(); const tiles=[];
      for(let i=1;i<=6;i++){ const tx=player.x+dx*i,ty=player.y+dy*i;
        if(blocked(tx,ty)) break; tiles.push([tx,ty,i]); }
      const end=tiles.length?tiles[tiles.length-1]:[player.x+dx,player.y+dy];
      spawnBeam(player.px,player.py-0.35,end[0],end[1]);
      chainLinks(tiles,player.px,player.py-0.4,{dur:0.9});
      spawnManifest('constellation',end[0],end[1]-0.25,{dur:1.05,scale:1.0}); // constelação fecha no ponto final
      fillTiles(tiles,'energy',{ripple:0.05,dur:0.85,prio:2});
      spawnLight(player.x+dx*3,player.y+dy*3,ELEMENTS.energy.glow,1.4,0.55);
      hitTiles(id,tiles,LEVEL/3+ML*4.5,LEVEL/3+ML*6.5,'#b7e3ff',{kind:'energy'});
    } break;
    case 'granFrigo': castArea(id,{targeted:true,r:1,kind:'ice',centerFx:'frostNova',
      centerOpts:{scale:0.55,stopAfter:1.3,palette:'ice'},tileFx:'iceSpikes',tileFxCount:5,
      palette:'ice',color:'#bdeaff',sigilColor:'#c77dff',
      a:LEVEL/3+ML*3+10,b:LEVEL/3+ML*4.5+10},opening); break;
    case 'utamoVis':
      shield=120; shieldT=12; shieldKind='arc';
      spawnAura('shieldArc','#c77dff',1.8);
      addFloat(player.px,player.py-0.8,'órbita de nós','#c77dff'); break;
    case 'vis': castMas(id,{kind:'energy',centerFx:'thunderclap',
      centerOpts:{scale:1.7,stopAfter:1.6,palette:'energy'},
      secondFx:'chainLightning',secondOpts:{scale:1.1,stopAfter:1.0,palette:'energy',anchorDy:4},
      tileFx:'zapHit',tileFxCount:14,palette:'energy',color:'#b7e3ff',sigilColor:'#c77dff',
      particleColors:['#c77dff','#ffffff','#ffe97a'],
      a:LEVEL/5+ML*5,b:LEVEL/5+ML*12},opening); break;
    case 'masFrigo': castMas(id,{kind:'ice',centerFx:'frostNova',
      centerOpts:{scale:1.6,stopAfter:1.8,palette:'ice'},
      tileFx:'iceSpikes',tileFxCount:14,palette:'ice',color:'#bdeaff',sigilColor:'#c77dff',
      particleColors:['#c77dff','#e8fbff','#ffffff'],
      a:LEVEL/5+ML*5,b:LEVEL/5+ML*12},opening); break;
    case 'masTera': castMas(id,{kind:'earth',plants:true,
      tileFx:'earthSpike',tileFxCount:14,palette:'earth',color:'#7CFC00',sigilColor:'#57e51e',
      particleColors:['#7CFC00','#57e51e','#c9f28a'],
      a:LEVEL/5+ML*5,b:LEVEL/5+ML*12},opening); break;
    // Conjurador: fogo/hollow/mort, área, volume, mãos de esqueleto
    case 'flam': castStrike(id,{...strikeBase,kind:'fire',fx:'flamePillar',range:3,
      color:'#ffb347',fxOpts:{scale:0.4,preroll:0.5,stopAfter:1.35}},opening); break;
    case 'hollow': castStrike(id,{...strikeBase,kind:'hollow',range:3,
      color:'#d9ccff',sigilColor:'#b79cff',sigilStyle:'void',handColor:'#6a55b8',fxOpts:{scale:0.45,stopAfter:1.4,palette:'hollow'}},opening); break;
    case 'mort': castStrike(id,{...strikeBase,kind:'mort',fx:'curse',range:3,hands:true,tick:true,
      color:'#cfd3d8',sigilColor:'#ff2e2e',sigilStyle:'satanic',handColor:'#8f959d',fxOpts:{scale:0.45,stopAfter:1.8,palette:'mort'}},opening); break;
    case 'flamHur': castHur(id,{widths:[1,3,5,7],kind:'fire',coneFx:'fireBreath',coneScale:1.0,
      tileFx:'flamePillar',tileFxCount:8,tileFxScale:0.3,palette:'fire',color:'#ffb347',
      vol:true,
      a:LEVEL/3+ML*4+7,b:LEVEL/3+ML*5.5+7},opening); break;
    case 'hollowHur': castHur(id,{widths:[1,3,5,7],kind:'hollow',coneFx:'fireBreath',coneScale:1.05,
      tileFx:'shadowFlames',tileFxCount:8,tileFxScale:0.34,palette:'hollow',color:'#d18cff',
      vol:true,
      a:LEVEL/3+ML*4+7,b:LEVEL/3+ML*5.5+7},opening); break;
    case 'mortHur': castHur(id,{widths:[1,3,5,7],kind:'mort',coneFx:'fireBreath',coneScale:1.0,
      tileFx:'poisonCloud',tileFxCount:6,tileFxScale:0.4,palette:'mort',color:'#cfd3d8',
      vol:true,hands:false,handColor:'#8f959d',
      a:LEVEL/3+ML*4+7,b:LEVEL/3+ML*5.5+7},opening); break;
    case 'hollowBoom': castArea(id,{targeted:true,r:1,kind:'hollow',centerFx:'darkExplosion',
      centerOpts:{scale:0.5,stopAfter:1.6,palette:'hollow'},
      tileFx:'shadowFlames',tileFxCount:5,palette:'hollow',color:'#d18cff',
      vol:true,
      a:LEVEL/3+ML*3+10,b:LEVEL/3+ML*4.5+10},opening); break;
    case 'mortRain': castArea(id,{r:2,kind:'mort',centerFx:'starFall',
      centerOpts:{scale:0.95,stopAfter:1.8,palette:'mort'},
      tileFx:'poisonCloud',tileFxCount:8,palette:'mort',color:'#cfd3d8',
      vol:true,hands:false,handColor:'#8f959d',
      a:LEVEL/5+ML*3,b:LEVEL/5+ML*5.5},opening); break;
    case 'utamo':
      shield=120; shieldT=12; shieldKind='conj';
      spawnAura('shieldHollow','#b79cff',2.0);
      suckParticles(player.px,player.py-0.3,14,ELEMENTS.hollow.parts,'voidmote',2.0);
      addFloat(player.px,player.py-0.8,'espaço deformado orbitando','#d18cff'); break;
    case 'masFlam': castMas(id,{kind:'fire',centerFx:'fireRing',
      centerOpts:{scale:1.9,stopAfter:1.8,palette:'fire'},
      secondFx:'meteor',secondOpts:{scale:0.8,stopAfter:1.6,palette:'fire'},
      tileFx:'flamePillar',tileFxCount:14,tileFxScale:0.32,palette:'fire',color:'#ffb347',
      sigilColor:'#ff8a2a',sigilRadius:3.8,vol:true,
      particleColors:['#ff8a2a','#ffc23d','#ffe98a'],
      a:LEVEL/5+ML*6,b:LEVEL/5+ML*13},opening); break;
    case 'masHollow': castMas(id,{kind:'hollow',centerFx:'blackHole',
      centerOpts:{scale:1.35,stopAfter:2.0,palette:'hollow'},
      secondFx:'darkExplosion',secondOpts:{scale:0.85,stopAfter:1.7,palette:'hollow'},
      tileFx:'shadowFlames',tileFxCount:12,palette:'hollow',color:'#d18cff',
      vol:true,
      particleColors:['#9d3ce0','#d18cff','#ffffff'],
      a:LEVEL/5+ML*6,b:LEVEL/5+ML*13},opening); break;
    case 'masMort': castMas(id,{kind:'mort',centerFx:'hexSigil',
      centerOpts:{scale:1.5,stopAfter:2.0,palette:'mort'},
      secondFx:'necroSkulls',secondOpts:{scale:0.9,stopAfter:1.9,palette:'mort',anchorDy:10},
      tileFx:'poisonCloud',tileFxCount:10,palette:'mort',color:'#cfd3d8',
      sigilColor:'#ff2e2e',sigilStyle:'satanic',sigilRadius:3.8,vol:true,hands:true,handsFx:true,handColor:'#8f959d',
      particleColors:['#cfd3d8','#8f959d','#4a4f57'],
      a:LEVEL/5+ML*5.5,b:LEVEL/5+ML*12},opening); break;
    case 'utevoLux': {
      utevoT=UTEVO_DUR; // recast renova; sem sigilo/enfeite, só a luz
      spawnAura('lux','#ffe9b8',1.1);
      addDynLight(player.px,player.py,[255,242,205],6.8,1.2,0.8,3);
      addFloat(player.px,player.py-0.9,'utevo lux','#ffe9b8');
    } break;
    case 'exura': {
      const heal=Math.min(player.maxHp-player.hp,randRange(LEVEL/15+ML*3,LEVEL/15+ML*4));
      player.hp+=heal;
      spawnAura('heal','#ffe97a',1.35); // SAN geométrico, acompanha andando
      spawnLight(player.px,player.py,ELEMENTS.holy.glow,1.2,0.7);
      addFloat(player.px,player.py-0.8,'+'+heal,'#ffe97a');
    } break;
  }
  updateHud();
}

function occupiedSet(except){
  const s=new Set();
  if(except!==player) s.add(player.y*MAP.w+player.x);
  for(const r of rotworms) if(r!==except&&r.hp>0) s.add(r.y*MAP.w+r.x);
  return s;
}
function triggerDragonEntrance(){
  const d=rotworms.find(r=>r.kind==='dragon');
  if(!d||d.hp<=0||dragonIntroDone) return;
  dragonIntroDone=true; dragonIntroT=2.2; roomDarken=Math.max(roomDarken,0.65);
  addShake(2.8,0.4); disturbAmbient(d.px,d.py,'fire',1.5,false);
  for(let i=0;i<22;i++) spawnAmbPuff(d.px+(Math.random()-0.5)*3.4,d.py-2.1-Math.random(),
    {vy:0.7+Math.random()*0.7,grav:0.85,dur:1.25,size:6.5,alpha:0.18});
  // rugido visual: anel de poeira rente ao chão
  for(let i=0;i<18;i++){ const a=i/18*Math.PI*2;
    spawnAmbPuff(d.px+Math.cos(a)*1.2,d.py+0.55+Math.sin(a)*0.55,
      {vx:Math.cos(a)*1.15,vy:Math.sin(a)*0.28-0.08,dur:0.95,size:7,alpha:0.16}); }
}
function updateRotworm(r,dt){
  if(r.deathT>0) r.deathT=Math.max(0,r.deathT-dt);
  if(r.hp<=0){
    if(r.deathT<=0){ r.respawnT-=dt;
      if(r.respawnT<=0){
        r.hp=r.maxHp; r.x=r.home[0]; r.y=r.home[1]; r.px=r.x; r.py=r.y; r.path=[];
        r.emergeT=r.kind==='dragon'?1.15:0.75; r.lastHitAt=-99; polishStats.respawns++;
        if(r.kind==='dragon') dragonIntroDone=false;
        for(let i=0;i<(r.kind==='dragon'?14:7);i++)
          spawnAmbPuff(r.px+(Math.random()-0.5)*1.2,r.py+0.38,
            {vy:-0.35-Math.random()*0.35,dur:0.85,size:r.kind==='dragon'?10:6,alpha:0.20});
        addGroundMark(r.x,r.y,'dirt',20,r.kind==='dragon'?1.7:1);
      }
    }
    return;
  }
  if(r.emergeT>0){ r.emergeT=Math.max(0,r.emergeT-dt); return; } // emergindo: sem pop, sem ataque
  if(r.slowT>0){ r.slowT-=dt; if(r.slowT<=0) r.slowMul=1; }
  if(r.threatT>0) r.threatT-=dt;
  if(r.fractureT>0) r.fractureT-=dt; // Fratura (Club × Shielding): armadura reduzida
  if(r.bleedT>0){ r.bleedT-=dt; r.bleedAcc=(r.bleedAcc||0)+(r.bleedDps||0)*dt;
    if(r.bleedAcc>=5){ const bd=Math.floor(r.bleedAcc); r.bleedAcc-=bd;
      damageRotworm(r,bd,'#ff5a4d','mort',3); if(r.hp<=0)return; } }
  const dist=Math.max(Math.abs(r.x-player.x),Math.abs(r.y-player.y));
  if(r.kind==='dragon'&&dist<=8) triggerDragonEntrance();
  if(r.reactT>0){ // vizinho olhando a morte ao lado
    r.reactT-=dt;
    r.dir=DIR_BY_DELTA[`${Math.sign(r.reactX-r.x)},${Math.sign(r.reactY-r.y)}`]??r.dir;
    return;
  }
  if(r.sniffT>0){ r.sniffT-=dt; return; } // farejando: pausa com cabeça levantada
  if(dist<=1&&r.attackCd<=0){
    r.attackCd=(r.slowT>0?2.8:2); r.attackAnimT=0.42; let dmg=randRange(0,r.meleeMax||18);
    if(dmg>0&&shield>0){const ab=Math.min(shield,dmg);shield-=ab;dmg-=ab;
      addFloat(player.px,player.py-0.8,'-'+ab+' escudo','#d18cff');}
    if(dmg>0) hurtPlayer(dmg,r);
    r.dir=DIR_BY_DELTA[`${Math.sign(player.x-r.x)},${Math.sign(player.y-r.y)}`]??r.dir;
  }
  // rastro de terra: presença no chão, some devagar
  if(r.moving){
    r.trailAcc=(r.trailAcc||0)+dt*(r.kind==='dragon'?1.5:0.85);
    if(r.trailAcc>1){ r.trailAcc=0;
      addGroundMark(r.x,r.y,'dirt',r.kind==='dragon'?18:13,r.kind==='dragon'?1.45:0.72); }
  }
  if(r.moving||r.path.length) return;
  const aggro=path==='knight'?knightPresenceRadius() // Presença da Muralha (aura passiva × Shielding)
    :(r.threatT>0?10:(r.aggroRange||6));
  if(dist<=aggro&&dist>1){
    const path=bfsPath(r.x,r.y,player.x,player.y,occupiedSet(r));
    if(path&&path.length>1) r.path=path.slice(0,Math.max(1,path.length-1));
    else if(path&&path.length===1) r.path=[];
  } else if(dist>aggro){
    r.wanderT-=dt;
    if(r.wanderT<=0){
      if(r.kind!=='dragon'&&Math.random()<0.42){
        r.sniffT=0.85+Math.random()*0.5; r.wanderT=1.6+Math.random()*2.2; polishStats.sniffs++;
        r.dir=(r.dir+1+((Math.random()*3)|0))%4; return;
      }
      r.wanderT=2+Math.random()*3;
      const tx=r.home[0]+randRange(-3,3),ty=r.home[1]+randRange(-3,3);
      if(!blocked(tx,ty)){const p=bfsPath(r.x,r.y,tx,ty,occupiedSet(r)); if(p) r.path=p.slice(0,4);}
    }
  }
}

// input: tap/click to walk
canvas.addEventListener('pointerdown',e=>{ if(KNIGHT.ultT>0||KNIGHT.dash) return;
  const rect=canvas.getBoundingClientRect();
  const vx=(e.clientX-rect.left)/rect.width*VIEW_W;
  const vy=(e.clientY-rect.top)/rect.height*VIEW_H;
  const camX=player.px-(VIEW_W-1)/2+camLookX, camY=player.py-(VIEW_H-1)/2+camLookY;
  const tx=Math.floor(camX+vx), ty=Math.floor(camY+vy);
  // segurar o clique/toque NO personagem abre o Select Outfit (Tibia original);
  // toque curto anda/trava normalmente, segurar em mob/chão não abre.
  const onPlayer=Math.abs(camX+vx-(player.px+0.5))<0.75&&Math.abs(camY+vy-(player.py+0.2))<1.05;
  if(onPlayer) longPressStart(e.clientX,e.clientY,true);
  // tocar num mob (com tolerância de 1 sqm pro dedo) trava a mira nele
  let tapped=null,bestTap=99;
  for(const r of aliveMobs()){const d=Math.max(Math.abs(r.x-tx),Math.abs(r.y-ty));
    if(d<=(r.size||1)&&d<bestTap){bestTap=d;tapped=r;}}
  if(tapped){ setLock(tapped); return; }
  if(blocked(tx,ty)) return;
  const path=bfsPath(player.x,player.y,tx,ty,occupiedSet(player));
  if(path){ player.path=path; AUTO.ownPath=false; AUTO.manualT=Math.max(AUTO.manualT,0.8); } // andar manual cancela perseguição, sem destravar
});
canvas.addEventListener('pointermove',e=>longPressMove(e.clientX,e.clientY));
canvas.addEventListener('pointerup',()=>longPressCancel());
canvas.addEventListener('pointercancel',()=>longPressCancel());
canvas.addEventListener('pointerleave',()=>longPressCancel());
const keys={};
addEventListener('keydown',e=>{
  const tag=e.target&&e.target.tagName;
  if(tag==='INPUT'||tag==='TEXTAREA') return; // digitando (chat/nome/sala)
  if(e.key==='Enter'){ e.preventDefault(); setChatOpen(true); return; }
  keys[e.key.toLowerCase()]=true;
  const ki=SPELL_KEYS.indexOf(e.key.toLowerCase());
  if(ki>=0){ const id=visibleSpells()[ki]; if(id) castSpell(id); }
  if(e.key.toLowerCase()==='z')setPath(path==='arc'?'conj':path==='conj'?'knight':path==='knight'?'paladin':'arc');
  if(e.key==='Tab'||e.key.toLowerCase()==='t'){cycleTarget();e.preventDefault();}
  if(e.key==='Escape')clearLock();
  if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key))e.preventDefault();
});
addEventListener('keyup',e=>{ const tag=e.target&&e.target.tagName;
  if(tag==='INPUT'||tag==='TEXTAREA') return;
  keys[e.key.toLowerCase()]=false; });
function keyboardMove(){
  if(KNIGHT.ultT>0||KNIGHT.dash) return;
  if(player.moving||player.path.length) return;
  let dx=0,dy=0;
  if(keys['arrowup']||keys['w'])dy=-1; if(keys['arrowdown']||keys['s'])dy=1;
  if(keys['arrowleft']||keys['a'])dx=-1; if(keys['arrowright']||keys['d'])dx=1;
  if(dx||dy){ player.dir=DIR_BY_DELTA[`${dx},${dy}`]??player.dir;
    if(!blocked(player.x+dx,player.y+dy)){ player.stepTo(player.x+dx,player.y+dy); AUTO.ownPath=false; AUTO.manualT=Math.max(AUTO.manualT,0.8); } }
}
buildButtons();
// MENU PRÓPRIO: weapon/ajustes/info fora da tela (vocação e estilo
// do knight ficam na barra superior de ícones meio a meio)
// principal. Fechado não ocupa nada; aberto é painel sobre o topo do jogo.
let menuOpen=false;
function setMenu(open){
  menuOpen=!!open;
  const panel=document.getElementById('menu-panel');
  if(panel&&panel.classList) panel.classList.toggle('open',menuOpen);
  const b=document.getElementById('btn-menu');
  if(b){ b.setAttribute('aria-expanded',menuOpen?'true':'false');
    b.textContent=menuOpen?'Fechar':'Menu'; }
  return menuOpen;
}
function toggleMenu(){ return setMenu(!menuOpen); }
{ const mb=document.getElementById('btn-menu');
  if(mb) mb.addEventListener('click',toggleMenu);
  const cb=document.getElementById('btn-menu-close');
  if(cb) cb.addEventListener('click',()=>setMenu(false)); }
const settingsBtn=document.getElementById('btn-settings');
if(settingsBtn) settingsBtn.addEventListener('click',()=>{
  const panel=document.getElementById('settings-panel');
  const open=panel&&panel.classList.toggle('open');
  settingsBtn.setAttribute('aria-expanded',open?'true':'false');
  settingsBtn.textContent=open?'Fechar ajustes':'Ajustes';
});
document.getElementById('btn-cycle').addEventListener('click',cycleTarget);
document.getElementById('btn-unlock').addEventListener('click',clearLock);
document.getElementById('btn-arc').addEventListener('click',()=>setPath('arc'));
document.getElementById('btn-conj').addEventListener('click',()=>setPath('conj'));
{ const kb=document.getElementById('btn-knight');
  if(kb) kb.addEventListener('click',cycleKnight); }
initKnightControls();
const exhaustBtn=document.getElementById('btn-exhaust');
if(exhaustBtn) exhaustBtn.addEventListener('click',()=>setExhaustion(!exhaustionOn));
setExhaustion(prefs.exhaustion!==false);
setPath(PATHS[prefs.path]?prefs.path:'arc');

function drawSprite(key,dx,dy){
  const s=MAP.sprites[key]; if(!s)return;
  ctx.drawImage(sheet,s[0],s[1],s[2],s[3],dx,dy,s[2],s[3]); // sem round: câmera fluida
}
function hpBar(x,y,frac){
  ctx.fillStyle='#000';ctx.fillRect(x-14,y,28,4);
  ctx.fillStyle=frac>0.5?'#3f3':frac>0.25?'#ff3':'#f33';
  ctx.fillRect(x-13,y+1,26*Math.max(0,frac),2);
}

// ===== DETALHE PROCEDURAL DO MAPA (textura alta, sem repetir tile) =====
// Variantes pré-renderizadas de grão/rachadura/sujeira/brilho úmido, escolhidas
// por hash da posição + deformação por tile: o chão nunca repete o mesmo desenho.
let MAP_DETAIL=null;
try{
  MAP_DETAIL=[];
  for(let v=0;v<14;v++){
    const rng=mulberry(9000+v*131);
    MAP_DETAIL.push(makeSpr(64,64,(g)=>{
      g.clearRect(0,0,64,64);
      for(let i=0;i<150;i++){ const x=rng()*64,y=rng()*64,r=0.5+rng()*1.8;
        g.globalAlpha=0.05+rng()*0.16;
        g.fillStyle=rng()<0.55?'#000000':(rng()<0.5?'#ffe9c4':'#7a5a34');
        g.beginPath(); g.ellipse(x,y,r,r*0.6,rng()*3,0,7); g.fill(); }
      g.globalAlpha=1;
      for(let c=0;c<3;c++){ // rachadura ramificada
        let x=rng()*64,y=rng()*64; g.strokeStyle='rgba(10,6,3,0.5)'; g.lineWidth=1.1;
        g.beginPath(); g.moveTo(x,y);
        for(let seg=0;seg<6;seg++){ x+=(rng()-0.5)*22; y+=(rng()-0.5)*22; g.lineTo(x,y); }
        g.stroke(); }
      for(let i=0;i<5;i++){ // brilho úmido (chão de cave molhado reflete a luz)
        const x=rng()*64,y=rng()*64,r=5+rng()*13;
        const gr=g.createRadialGradient(x,y,0,x,y,r);
        gr.addColorStop(0,'rgba(255,240,210,0.13)'); gr.addColorStop(1,'rgba(255,240,210,0)');
        g.fillStyle=gr; g.beginPath(); g.ellipse(x,y,r,r*0.42,rng()*3,0,7); g.fill(); }
      for(let i=0;i<7;i++){ // pedrinhas com sombra própria
        const x=4+rng()*56,y=4+rng()*56,r=1.4+rng()*2.6;
        g.globalAlpha=0.5; g.fillStyle='#140c06';
        g.beginPath(); g.ellipse(x+1,y+1.4,r,r*0.55,0,0,7); g.fill();
        g.globalAlpha=0.75; g.fillStyle=rng()<0.5?'#8a7355':'#6e5a42';
        g.beginPath(); g.ellipse(x,y,r,r*0.7,rng()*3,0,7); g.fill();
        g.globalAlpha=0.8; g.fillStyle='#c9b18a';
        g.beginPath(); g.ellipse(x-r*0.3,y-r*0.3,r*0.4,r*0.25,0,0,7); g.fill(); }
      g.globalAlpha=1;
    }));
  }
}catch(e){ MAP_DETAIL=null; }
function drawMapDetail(x,y,sx,sy){
  if(!MAP_DETAIL||quality==='baixo') return;
  // raro e agrupado: ~70% do chão limpo, manchas em clusters de baixa frequência
  const cluster=fbm(x*0.16,y*0.16,20240);
  const h=hash2(x,y,4242);
  if(cluster<0.52||h<0.28) return;
  const spr=MAP_DETAIL[(h*MAP_DETAIL.length)|0];
  const flip=hash2(x,y,777)<0.5;
  const dsx=0.92+hash2(x,y,31)*0.2, dsy=0.92+hash2(x,y,97)*0.2;
  const alpha=0.34+Math.min(0.34,(cluster-0.52)*0.85);
  drawSpr(spr,sx+16,sy+16,TILE,TILE,alpha,0,flip,{sx:dsx,sy:dsy,skew:(h-0.5)*0.06});
  // brilho úmido reage à luz próxima, não é tinta fixa
  const li=lightApprox(x,y);
  if(li>0.42&&h>0.72){ ctx.save(); ctx.globalCompositeOperation='lighter';
    ctx.fillStyle=`rgba(255,240,210,${(li-0.4)*0.13})`;
    ctx.beginPath(); ctx.ellipse(sx+10+h*14,sy+19,8,2.6,-0.3,0,7); ctx.fill(); ctx.restore(); }
}
function drawWallShading(x,y,sx,sy){
  // profundidade sem trocar sprite: AO de canto/base por vizinhos,
  // face sul mais escura/alta, aresta norte iluminada, sombra no chão ao sul
  if(blocked(x,y)){
    const southOpen=!blocked(x,y+1), northOpen=!blocked(x,y-1);
    ctx.fillStyle=southOpen?'rgba(0,0,0,0.34)':'rgba(0,0,0,0.16)';
    ctx.fillRect(sx,sy+TILE*0.58,TILE,TILE*0.42);
    ctx.fillStyle='rgba(255,220,170,0.07)';
    ctx.fillRect(sx,sy,TILE,TILE*0.34);
    if(northOpen){ ctx.fillStyle='rgba(255,230,190,0.20)'; ctx.fillRect(sx,sy,TILE,2); }
    if(southOpen){ ctx.fillStyle='rgba(0,0,0,0.52)'; ctx.fillRect(sx,sy+TILE-4,TILE,4); }
    // AO nos cantos internos onde paredes se encontram
    const corners=[
      [blocked(x-1,y)&&blocked(x,y-1),sx,sy],
      [blocked(x+1,y)&&blocked(x,y-1),sx+TILE-9,sy],
      [blocked(x-1,y)&&blocked(x,y+1),sx,sy+TILE-9],
      [blocked(x+1,y)&&blocked(x,y+1),sx+TILE-9,sy+TILE-9]];
    ctx.fillStyle='rgba(0,0,0,0.34)';
    for(const [on,cx,cy] of corners) if(on) ctx.fillRect(cx,cy,9,9);
    if(!blocked(x-1,y)){ ctx.fillStyle='rgba(0,0,0,0.20)'; ctx.fillRect(sx,sy,4,TILE); }
    if(!blocked(x+1,y)){ ctx.fillStyle='rgba(255,230,190,0.06)'; ctx.fillRect(sx+TILE-3,sy,3,TILE); }
  } else {
    if(blocked(x,y-1)){ // sombra projetada + base escura encostada na parede
      ctx.fillStyle='rgba(0,0,0,0.42)'; ctx.fillRect(sx,sy,TILE,5);
      ctx.fillStyle='rgba(0,0,0,0.24)'; ctx.fillRect(sx,sy+5,TILE,6);
      ctx.fillStyle='rgba(0,0,0,0.10)'; ctx.fillRect(sx,sy+11,TILE,6);
    }
    if(blocked(x-1,y)){ ctx.fillStyle='rgba(0,0,0,0.18)'; ctx.fillRect(sx,sy,5,TILE); }
    if(blocked(x+1,y)){ ctx.fillStyle='rgba(0,0,0,0.18)'; ctx.fillRect(sx+TILE-5,sy,5,TILE); }
    if(blocked(x,y+1)){ ctx.fillStyle='rgba(255,230,190,0.05)'; ctx.fillRect(sx,sy+TILE-3,TILE,3); }
    // canto interno do chão (duas paredes) recebe AO
    if(blocked(x-1,y)&&blocked(x,y-1)){ctx.fillStyle='rgba(0,0,0,0.30)';ctx.fillRect(sx,sy,10,10);}
    if(blocked(x+1,y)&&blocked(x,y-1)){ctx.fillStyle='rgba(0,0,0,0.30)';ctx.fillRect(sx+TILE-10,sy,10,10);}
  }
}
function contactShadow(cx,cy,w,alpha=0.42){
  ctx.save(); ctx.fillStyle=`rgba(0,0,0,${alpha})`;
  ctx.beginPath(); ctx.ellipse(cx,cy,w,w*0.34,0,0,7); ctx.fill(); ctx.restore();
}
// ===== OUTFITS / SKINS (Select Outfit estilo Tibia original) =====
// Troca de skin com addons e cores Head/Primary/Secondary/Detail, por vocação,
// persistido nas prefs. Desenho procedural a partir das referências (board
// Knight + tela clássica), nenhum asset copiado.
const OUTFITS={
  // Knight pela board: base Recruta (masc/fem) ou Veterano completo;
  // Addon 1 One-Hand / Addon 2 Shield / Addon 3 Two-Hand combináveis e a
  // variante por weapon skill (sword/axe/club) vêm do estado, não do outfit.
  knight:[
    {id:'recruta',name:'Recruta de Krimhorn'},
    {id:'veterano',name:'Veterano da Vanguarda'},
  ],
  // Mago: outfits clássicos + skin própria por elemento (hollow/mort/san/
  // flam/frigo/tera/vis), cada uma com Addon 1/2/3 combináveis. O campo
  // element do estado é derivado daqui e sincronizado online.
  arc:[
    {id:'arcanista',name:'Arcanista',hood:false},
    {id:'runico',name:'Arcanista Rúnico',hood:true},
    {id:'arquimago',name:'Arquimago Azul',hood:true,grand:true},
    {id:'hollow',name:'Arcanista Hollow',element:'hollow',hood:true},
    {id:'mort',name:'Arcanista Mort',element:'mort',hood:true},
    {id:'san',name:'Arcanista San',element:'san',hood:true},
    {id:'flam',name:'Arcanista Flam',element:'flam',hood:true},
    {id:'frigo',name:'Arcanista Frigo',element:'frigo',hood:true},
    {id:'tera',name:'Arcanista Tera',element:'tera',hood:true},
    {id:'vis',name:'Arcanista Vis',element:'vis',hood:true},
  ],
  conj:[
    {id:'conjurador',name:'Conjurador',hat:true},
    {id:'bruxo',name:'Bruxo do Hollow',hat:true,dark:true},
    {id:'mestre',name:'Mestre do Cajado',hat:true,grand:true},
    {id:'hollow',name:'Conjurador Hollow',element:'hollow',hat:true},
    {id:'mort',name:'Conjurador Mort',element:'mort',hat:true},
    {id:'san',name:'Conjurador San',element:'san',hat:true},
    {id:'flam',name:'Conjurador Flam',element:'flam',hat:true},
    {id:'frigo',name:'Conjurador Frigo',element:'frigo',hat:true},
    {id:'tera',name:'Conjurador Tera',element:'tera',hat:true},
    {id:'vis',name:'Conjurador Vis',element:'vis',hat:true},
  ],
};
const OUTFIT_DEFAULTS={
  knight:{outfit:'recruta',sex:'m',element:'classico',addon1:false,addon2:true,addon3:false,colors:{head:'#4a3520',primary:'#3d6d99',secondary:'#4c3a28',detail:'#d9b96a'}},
  arc:{outfit:'arcanista',sex:'m',element:'classico',addon1:false,addon2:false,addon3:false,colors:{head:'#2b1d12',primary:'#24407e',secondary:'#3f6fd8',detail:'#7fd4ff'}},
  conj:{outfit:'conjurador',sex:'m',element:'classico',addon1:false,addon2:false,addon3:false,colors:{head:'#1c1410',primary:'#7e1f16',secondary:'#c0392b',detail:'#ffb35c'}},
};
// Skins por elemento (mago arc/conj + San do paladin): paleta sugerida e
// labels dos Addon 1/2/3. Espelha drawPixelChar.ELEMENT_SKINS (pixel-char.js);
// cores Head/Primary/Secondary/Detail continuam recoloríveis sem perder a
// identidade (acentos do elemento são fixos no renderer).
const ELEMENT_OUTFITS={
  hollow:{label:'Hollow',colors:{'head': '#17102b', 'primary': '#1b1430', 'secondary': '#3b2566', 'detail': '#b79cff'},addons:['Addon 1 · Coroa de acreção', 'Addon 2 · Debris orbitando', 'Addon 3 · Anel de acreção']},
  mort:{label:'Mort',colors:{'head': '#2a2a2e', 'primary': '#232428', 'secondary': '#4a4d52', 'detail': '#c0161d'},addons:['Addon 1 · Chifres de cinza', 'Addon 2 · Manto rasgado de sangue', 'Addon 3 · Garras e sigilo']},
  san:{label:'San',colors:{'head': '#4a2f14', 'primary': '#e8e0cc', 'secondary': '#b8860b', 'detail': '#ffe97a'},addons:['Addon 1 · Diadema da cruz', 'Addon 2 · Raios radiantes', 'Addon 3 · Cruz se formando']},
  flam:{label:'Flam',colors:{'head': '#2b1408', 'primary': '#6e1a0d', 'secondary': '#a8320f', 'detail': '#ffb35c'},addons:['Addon 1 · Crista de fênix', 'Addon 2 · Serpente de chama', 'Addon 3 · Asas de fênix']},
  frigo:{label:'Frigo',colors:{'head': '#274b63', 'primary': '#2c5f86', 'secondary': '#7fc4e8', 'detail': '#dff6ff'},addons:['Addon 1 · Coroa de cristais', 'Addon 2 · Cristais nas costas', 'Addon 3 · Placas de gelo']},
  tera:{label:'Tera',colors:{'head': '#2e2412', 'primary': '#3d4a22', 'secondary': '#5d7a35', 'detail': '#c9e88a'},addons:['Addon 1 · Galhos e folhas', 'Addon 2 · Raízes e cipós', 'Addon 3 · Pedra e árvore']},
  vis:{label:'Vis',colors:{'head': '#1d1030', 'primary': '#2c1a52', 'secondary': '#5a2ea6', 'detail': '#d0a2ff'},addons:['Addon 1 · Nós na coroa', 'Addon 2 · Circuito ramificado', 'Addon 3 · Constelação']},
};
const ELEMENT_IDS=Object.keys(ELEMENT_OUTFITS);
function outfitElementOf(p,outfitId){ const d=(OUTFITS[p]||[]).find(o=>o.id===outfitId);
  return (d&&d.element)||'classico'; }
function outfitIdForElement(p,element){ const d=(OUTFITS[p]||[]).find(o=>o.element===element);
  return d?d.id:null; }
// grade de cores estilo Tibia: matizes x tons + cinzas
const OUTFIT_PALETTE=(()=>{ const out=[];
  for(let row=0;row<7;row++) for(let col=0;col<19;col++){
    const h=col/19*360, l=[88,72,58,45,34,24,15][row];
    out.push(`hsl(${h|0},${row===0?18:72}%,${l}%)`); }
  for(let i=0;i<19;i++){ const l=96-i*5; out.push(`hsl(0,0%,${l}%)`); }
  return out; })();
// outfits antigos do Knight viram Recruta + addon correspondente ligado
// (toggles de addon que o jogador já tinha são preservados)
const KNIGHT_LEGACY_OUTFITS={dual:'addon1',guardian:'addon2',executioner:'addon3'};
function outfitState(p){ p=p||path;
  if(!prefs.outfits) prefs.outfits={};
  if(!prefs.outfits[p]) prefs.outfits[p]=JSON.parse(JSON.stringify(OUTFIT_DEFAULTS[p]));
  const st=prefs.outfits[p];
  if(p==='knight'){
    const legacy=KNIGHT_LEGACY_OUTFITS[st.outfit];
    if(legacy){ st[legacy]=true; st.outfit='recruta'; }
    delete st.extras; // extras antigos conflitam com a board do Knight
  }
  if(!OUTFITS[p].some(o=>o.id===st.outfit)){
    // save/cliente com element válido mas outfit desconhecido: usa a skin
    // daquele elemento nesta vocação; senão volta ao padrão da vocação.
    st.outfit=outfitIdForElement(p,st.element)||OUTFIT_DEFAULTS[p].outfit; }
  // element é derivado do outfit (fonte única); saves antigos sem element
  // viram 'classico' sem trocar outfit/cores/addons que já tinham.
  st.element=outfitElementOf(p,st.outfit);
  st.sex=st.sex==='f'?'f':'m';
  st.addon1=!!st.addon1; st.addon2=!!st.addon2; st.addon3=!!st.addon3;
  const baseColors=(st.element!=='classico'&&!st.colors)
    ? ELEMENT_OUTFITS[st.element].colors : OUTFIT_DEFAULTS[p].colors;
  st.colors={...baseColors,...(st.colors||{})};
  return st; }
function outfitDef(p,st){ return OUTFITS[p].find(o=>o.id===(st||outfitState(p)).outfit)||OUTFITS[p][0]; }
let outfitOverride=null; // preview: {path,state} sem aplicar
function activeOutfit(p){ if(outfitOverride&&outfitOverride.path===p) return outfitOverride.state;
  return outfitState(p); }
function shade(col,amt){ // amt -1..1 escurece/clareia hex ou hsl
  const m=/^hsl\((\d+),(\d+)%,(\d+)%\)$/.exec(col||'');
  if(m){ const l=Math.max(2,Math.min(97,+m[3]+amt*38));
    return `hsl(${m[1]},${m[2]}%,${l}%)`; }
  const n=parseInt((col||'#888888').slice(1),16);
  let r=(n>>16)&255,g=(n>>8)&255,b=n&255;
  const f=v=>Math.max(0,Math.min(255,Math.round(amt<0?v*(1+amt):v+(255-v)*amt)));
  return `rgb(${f(r)},${f(g)},${f(b)})`; }

// --- mago procedural (recolorível, addons) ---
function drawMage(c,sx,sy,castK){
  const st=activeOutfit(path), def=outfitDef(path,st), col=st.colors;
  const t=c.animT, moving=c.moving?1:0, dir=c.dir, back=dir===0;
  const side=dir===1?1:dir===3?-1:0;
  const bob=moving?Math.abs(Math.sin(c.walkPhase*Math.PI*2))*2.6:Math.sin(t*2.1)*0.8;
  const cx=sx+16, feet=sy+30-bob;
  ctx.save(); ctx.translate(cx,feet); ctx.rotate(c.lean*0.08);
  // capa atrás (Secondary)
  const sway=Math.sin(t*3.1)*2.2+moving*Math.sin(c.walkPhase*Math.PI*2)*3.4+windAt(c.px,c.py)[0]*9;
  const cg=ctx.createLinearGradient(0,-32,0,2);
  cg.addColorStop(0,shade(col.secondary,0.08)); cg.addColorStop(1,shade(col.secondary,-0.55));
  ctx.fillStyle=cg; ctx.strokeStyle='rgba(0,0,0,0.55)'; ctx.lineWidth=1;
  ctx.beginPath(); ctx.moveTo(-9,-31);
  ctx.quadraticCurveTo(-13+sway*0.4,-14,-10+sway,0);
  ctx.lineTo(10+sway,0); ctx.quadraticCurveTo(13+sway*0.4,-14,9,-31);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  // manto (Primary) com barra e abertura
  const step=moving?Math.sin(c.walkPhase*Math.PI*2)*3:0;
  const rg=ctx.createLinearGradient(-10,-34,10,0);
  rg.addColorStop(0,shade(col.primary,0.22)); rg.addColorStop(0.5,col.primary);
  rg.addColorStop(1,shade(col.primary,-0.45));
  ctx.fillStyle=rg; ctx.strokeStyle='rgba(0,0,0,0.6)';
  ctx.beginPath(); ctx.moveTo(-8,-33); ctx.lineTo(8,-33);
  ctx.lineTo(11+step*0.4,-1); ctx.lineTo(3,-1); ctx.lineTo(0,-12);
  ctx.lineTo(-3,-1); ctx.lineTo(-11-step*0.4,-1); ctx.closePath(); ctx.fill(); ctx.stroke();
  // faixa/detalhe (Detail) + cinto
  ctx.strokeStyle=col.detail; ctx.lineWidth=1.6;
  ctx.beginPath(); ctx.moveTo(0,-32); ctx.lineTo(0,-13); ctx.stroke();
  ctx.fillStyle=shade(col.detail,-0.25); ctx.fillRect(-8,-17,16,2.6);
  if(def.grand){ ctx.strokeStyle=col.detail; ctx.lineWidth=2;
    ctx.beginPath(); ctx.moveTo(-11,-3); ctx.lineTo(11,-3); ctx.stroke(); }
  // ombros/mangas
  for(const sgn of [-1,1]){ ctx.fillStyle=shade(col.primary,-0.12);
    ctx.beginPath(); ctx.ellipse(sgn*9.5,-30,4.6,6.5,sgn*0.3,0,7); ctx.fill();
    ctx.fillStyle='#e0b48f'; ctx.beginPath();
    ctx.arc(sgn*11,-23+Math.sin(t*2.4+sgn)*0.8-castK*3,2.4,0,7); ctx.fill(); }
  // cabeça (Head = cabelo) / capuz / chapéu
  ctx.fillStyle=back?col.head:'#e0b48f';
  ctx.beginPath(); ctx.arc(0,-39.5,6.2,0,7); ctx.fill();
  if(path==='conj'&&def.hat){ // chapéu largo do Conjurador
    ctx.fillStyle=shade(col.primary,-0.3); ctx.strokeStyle='rgba(0,0,0,0.6)';
    ctx.beginPath(); ctx.ellipse(0,-43,11.5,3.4,side*0.12,0,7); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-6,-43); ctx.quadraticCurveTo(-3,-56,4,-57+Math.sin(t*3)*1.2);
    ctx.quadraticCurveTo(7,-50,6,-43); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle=col.detail; ctx.fillRect(-6,-45,12,2.2);
    if(!back){ ctx.fillStyle='#e8e2d4'; // barba longa
      ctx.beginPath(); ctx.moveTo(-4.5,-37); ctx.lineTo(0,-26-Math.sin(t*2)*1);
      ctx.lineTo(4.5,-37); ctx.closePath(); ctx.fill(); }
  } else if(def.hood||st.addon1){ // capuz rúnico (addon 1 do Arcanista)
    ctx.fillStyle=shade(col.primary,-0.18); ctx.strokeStyle='rgba(0,0,0,0.6)';
    ctx.beginPath(); ctx.arc(0,-40,8,Math.PI*0.9,Math.PI*2.1);
    ctx.quadraticCurveTo(9,-33,6,-31); ctx.lineTo(-6,-31);
    ctx.quadraticCurveTo(-9,-33,-8,-40); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle=col.detail; ctx.lineWidth=1.4;
    ctx.beginPath(); ctx.arc(0,-40,7.2,Math.PI*1.05,Math.PI*1.95); ctx.stroke();
  } else { ctx.fillStyle=col.head;
    ctx.beginPath(); ctx.arc(0,-41.5,6.2,Math.PI*0.95,Math.PI*2.05); ctx.fill(); }
  if(!back&&!(path==='conj'&&def.hat)){ ctx.fillStyle='#1c1410';
    ctx.fillRect(-3.4,-40,1.6,1.6); ctx.fillRect(1.8,-40,1.6,1.6); }
  // addon 2: runas/orbes flutuantes ao redor
  if(st.addon2){ for(let i=0;i<3;i++){ const a=t*1.6+i*Math.PI*2/3;
      const ox=Math.cos(a)*15, oy=-26+Math.sin(a)*7;
      ctx.fillStyle=col.detail; ctx.save(); ctx.translate(ox,oy); ctx.rotate(a);
      ctx.fillRect(-1.8,-1.8,3.6,3.6); ctx.restore();
      ctx.strokeStyle=col.detail; ctx.globalAlpha=0.35; ctx.lineWidth=1;
      ctx.beginPath(); ctx.arc(0,-26,15,0,7); ctx.stroke(); ctx.globalAlpha=1; } }
  ctx.restore();
  drawCapeAndStaff(c,sx,sy-bob,castK,true);
}

// --- tela Select Outfit (funções do Tibia original) ---
let outfitUI={open:false,dir:2,movement:false,showOutfit:true,showFloor:true,
  onlyMine:false,onlyMounts:false,tab:'primary',draft:null,raf:0};
function openOutfit(){
  outfitUI.open=true; worldPaused=true; outfitUI.dir=player.dir;
  outfitUI.draft=JSON.parse(JSON.stringify(outfitState(path)));
  const el=document.getElementById('outfit-panel');
  if(el&&el.classList) el.classList.add('open');
  syncOutfitUI(); outfitPreviewLoop();
  return true; }
function closeOutfit(apply){
  if(apply&&outfitUI.draft){ prefs.outfits[path]=JSON.parse(JSON.stringify(outfitUI.draft));
    savePrefs(); if(typeof updateHud==='function') updateHud();
    if(typeof onlineBroadcastState==='function') onlineBroadcastState(); }
  outfitUI.open=false; worldPaused=false; outfitUI.draft=null;
  if(outfitUI.raf&&typeof cancelAnimationFrame==='function') cancelAnimationFrame(outfitUI.raf);
  outfitUI.raf=0;
  const el=document.getElementById('outfit-panel');
  if(el&&el.classList) el.classList.remove('open');
  return !!apply; }
function outfitPaletteFor(p,def){ return def&&def.element
  ? ELEMENT_OUTFITS[def.element].colors : OUTFIT_DEFAULTS[p].colors; }
function outfitApplySelection(p,draft,outfitId,forcePalette){
  const prevDef=outfitDef(p,draft);
  const prevPalette=outfitPaletteFor(p,prevDef);
  const uncustomized=['head','primary','secondary','detail']
    .every(k=>draft.colors&&draft.colors[k]===prevPalette[k]);
  draft.outfit=outfitId;
  draft.element=outfitElementOf(p,outfitId);
  // Trocar de skin aplica a paleta do elemento só se as cores ainda eram a
  // paleta anterior (não apaga recolorização do jogador ao navegar); chip
  // de elemento força a paleta. Recolorir depois é livre nas abas de cor.
  if(forcePalette||uncustomized)
    draft.colors={...outfitPaletteFor(p,outfitDef(p,draft))};
}
function outfitCycle(delta){ const list=OUTFITS[path];
  const i=list.findIndex(o=>o.id===outfitUI.draft.outfit);
  outfitApplySelection(path,outfitUI.draft,
    list[(i+delta+list.length)%list.length].id,false); syncOutfitUI(); }
function outfitSelectElement(element){ if(!outfitUI.draft) return;
  const id=element==='classico' ? OUTFITS[path][0].id
    : outfitIdForElement(path,element);
  if(!id) return;
  outfitApplySelection(path,outfitUI.draft,id,true); syncOutfitUI(); }
function syncOutfitUI(){
  const d=outfitUI.draft; if(!d) return;
  const name=document.getElementById('outfit-name');
  if(name) name.textContent=outfitDef(path,d).name;
  const a1=document.getElementById('outfit-addon1'), a2=document.getElementById('outfit-addon2'),
        a3=document.getElementById('outfit-addon3');
  if(a1) a1.checked=!!d.addon1; if(a2) a2.checked=!!d.addon2; if(a3) a3.checked=!!d.addon3;
  const isKnight=path==='knight';
  const def=outfitDef(path,d);
  const labels=isKnight?['Addon 1 · One-Hand','Addon 2 · Shield','Addon 3 · Two-Hand']
    : def.element ? ELEMENT_OUTFITS[def.element].addons
    : path==='paladin' ? ['Addon 1 · Ombreiras e diadema alado',
        'Addon 2 · Emblema solar e capa radiante','Addon 3 · Cruz se formando']
    : path==='conj' ? ['Addon 1 · Chapéu alto e anéis na barba',
        'Addon 2 · Orla de brasas','Addon 3 · Manto de brasas']
    : ['Addon 1 · Capuz rúnico','Addon 2 · Runas flutuantes',
        'Addon 3 · Manto celeste'];
  labels.forEach((txt,i)=>{ const sp=document.getElementById('outfit-addon'+(i+1)+'-label');
    if(sp) sp.textContent=txt; });
  const a3row=document.getElementById('outfit-addon3-row');
  if(a3row&&a3row.style) a3row.style.display='flex'; // Addon 3 em todas
  const sexRow=document.getElementById('outfit-sex-row');
  if(sexRow&&sexRow.style) sexRow.style.display='flex'; // masc/fem em todas
  // chips de elemento: mago tem os 7, paladin só San, knight nenhum
  const elBox=document.getElementById('outfit-elements');
  if(elBox){
    const els=isKnight?[]:path==='paladin'?['san']:ELEMENT_IDS;
    elBox.style.display=els.length?'flex':'none';
    if(elBox.children) for(const b of elBox.children){
      const el=b.dataset&&b.dataset.element;
      if(!el) continue; // rotulo do grupo
      const show=el==='classico'||els.includes(el);
      if(b.style) b.style.display=show?'':'none';
      const active=(def.element||'classico')===el;
      if(b.classList) b.classList.toggle('active',active);
      if(b.setAttribute) b.setAttribute('aria-pressed',String(active)); } }
  for(const sx of ['m','f']){ const b=document.getElementById('outfit-sex-'+sx);
    if(!b) continue;
    if(b.classList) b.classList.toggle('active',(d.sex==='f'?'f':'m')===sx);
    if(b.setAttribute) b.setAttribute('aria-pressed',String((d.sex==='f'?'f':'m')===sx)); }
  for(const tab of ['head','primary','secondary','detail']){
    const b=document.getElementById('outfit-tab-'+tab);
    if(b&&b.classList) b.classList.toggle('active',outfitUI.tab===tab); }
  const grid=document.getElementById('outfit-colors');
  if(grid&&grid.children) for(const btn of grid.children){
    if(btn.classList) btn.classList.toggle('sel',btn.dataset&&btn.dataset.color===d.colors[outfitUI.tab]); }
}
function drawOutfitPreview(){
  const cv=document.getElementById('outfit-preview'); if(!cv||!cv.getContext) return;
  const g=cv.getContext('2d'); if(!g) return;
  const W=cv.width,H=cv.height;
  g.clearRect(0,0,W,H);
  if(outfitUI.showFloor){ const s=W/4; // chão quadriculado clássico
    for(let y=0;y<4;y++)for(let x=0;x<4;x++){
      g.fillStyle=(x+y)%2?'#8d8d94':'#a9a9b0'; g.fillRect(x*s,y*s,s,s);
      g.strokeStyle='rgba(0,0,0,0.25)'; g.strokeRect(x*s+0.5,y*s+0.5,s-1,s-1); } }
  else { g.fillStyle='#2a2a30'; g.fillRect(0,0,W,H); }
  if(!outfitUI.showOutfit) return;
  const t=performance.now()/1000;
  const fake={...player,dir:outfitUI.dir,animT:t,lean:0,squash:0,
    faceAngle:[ -Math.PI/2,0,Math.PI/2,Math.PI ][outfitUI.dir],
    moving:outfitUI.movement,moveT:outfitUI.movement?1:0,
    walkPhase:outfitUI.movement?(t*1.6)%1:0,hp:player.maxHp};
  const prevCtx=ctx, prevPath=path;
  outfitOverride={path,state:outfitUI.draft};
  try{ ctx=g; g.save(); g.translate(W/2-64,H-164); g.scale(2,2); // sprite centrado: pés ~H-36, margem nas 4 direções/Movement
    // Knight: preview usa mastery/weapon atuais (outfit não força estilo)
    if(path==='knight') drawKnight(fake,16,34,0);
    else if(path==='paladin'&&typeof drawPaladin==='function') drawPaladin(fake,16,34,0);
    else drawMage(fake,16,34,0);
    g.restore();
  } finally { ctx=prevCtx; path=prevPath; outfitOverride=null; }
}
function outfitPreviewLoop(){ if(!outfitUI.open) return;
  drawOutfitPreview();
  if(typeof requestAnimationFrame==='function')
    outfitUI.raf=requestAnimationFrame(outfitPreviewLoop); }
function buildOutfitUI(){
  const grid=document.getElementById('outfit-colors');
  if(grid&&!grid.children.length&&typeof document!=='undefined'&&document.createElement){
    for(const color of OUTFIT_PALETTE){ const b=document.createElement('button');
      b.className='outfit-swatch'; b.style.background=color; if(b.dataset)b.dataset.color=color;
      b.title=color; b.setAttribute('aria-label','Cor '+color);
      b.addEventListener('click',()=>{ if(outfitUI.draft){
        outfitUI.draft.colors[outfitUI.tab]=color; syncOutfitUI(); } });
      grid.appendChild(b); } }
  const elBox=document.getElementById('outfit-elements');
  if(elBox&&!(elBox.querySelector&&elBox.querySelector('.outfit-element'))&&typeof document!=='undefined'&&document.createElement){
    const mk=(element,label)=>{ const b=document.createElement('button');
      b.type='button'; b.className='outfit-element'; b.textContent=label;
      if(b.dataset) b.dataset.element=element;
      b.title=element==='classico'?'Outfit clássico da vocação'
        :'Skin '+label+' (aplica a paleta do elemento)';
      b.addEventListener('click',()=>outfitSelectElement(element));
      elBox.appendChild(b); };
    mk('classico','Clássico');
    for(const el of ELEMENT_IDS) mk(el,ELEMENT_OUTFITS[el].label); }
  const on=(id,fn)=>{ const el=document.getElementById(id);
    if(el) el.addEventListener('click',fn); };
  on('outfit-ok',()=>closeOutfit(true));
  on('outfit-cancel',()=>closeOutfit(false));
  on('outfit-prev',()=>outfitCycle(-1));
  on('outfit-next',()=>outfitCycle(1));
  on('outfit-rot-left',()=>{ outfitUI.dir=(outfitUI.dir+3)%4; });
  on('outfit-rot-right',()=>{ outfitUI.dir=(outfitUI.dir+1)%4; });
  on('outfit-mount-prev',()=>{}); on('outfit-mount-next',()=>{});
  for(const tab of ['head','primary','secondary','detail'])
    on('outfit-tab-'+tab,()=>{ outfitUI.tab=tab; syncOutfitUI(); });
  const chk=(id,fn)=>{ const el=document.getElementById(id);
    if(el) el.addEventListener('change',()=>fn(!!el.checked)); };
  chk('outfit-addon1',v=>{ if(outfitUI.draft) outfitUI.draft.addon1=v; });
  chk('outfit-addon2',v=>{ if(outfitUI.draft) outfitUI.draft.addon2=v; });
  chk('outfit-addon3',v=>{ if(outfitUI.draft) outfitUI.draft.addon3=v; });
  for(const sx of ['m','f'])
    on('outfit-sex-'+sx,()=>{ if(outfitUI.draft){ outfitUI.draft.sex=sx; syncOutfitUI(); } });
  chk('outfit-movement',v=>{ outfitUI.movement=v; });
  chk('outfit-show',v=>{ outfitUI.showOutfit=v; });
  chk('outfit-floor',v=>{ outfitUI.showFloor=v; });
  chk('outfit-only-mine',v=>{ outfitUI.onlyMine=v; });
  chk('outfit-only-mounts',v=>{ outfitUI.onlyMounts=v; });
  chk('outfit-mount',()=>{});
}
buildOutfitUI();

// --- long-press no personagem abre o Select Outfit (gatilho do Tibia) ---
const LONG_PRESS_MS=450;
let longPress={timer:0,x:0,y:0,active:false,progress:0};
function longPressCancel(){ if(longPress.timer) clearTimeout(longPress.timer);
  longPress.timer=0; longPress.active=false; longPress.progress=0;
  const ring=document.getElementById('longpress-ring');
  if(ring&&ring.style) ring.style.display='none'; }
function longPressStart(clientX,clientY,onPlayer){
  longPressCancel(); if(!onPlayer) return false;
  longPress={timer:0,x:clientX,y:clientY,active:true,progress:0};
  const ring=document.getElementById('longpress-ring');
  const t0=performance.now();
  const tick=()=>{ if(!longPress.active) return;
    longPress.progress=Math.min(1,(performance.now()-t0)/LONG_PRESS_MS);
    if(ring&&ring.style){ ring.style.display='block';
      ring.style.left=(clientX-26)+'px'; ring.style.top=(clientY-26)+'px';
      ring.style.background=`conic-gradient(#ffd76b ${longPress.progress*360}deg, rgba(0,0,0,0.35) 0deg)`; }
    if(longPress.progress>=1){ longPressCancel(); openOutfit(); return; }
    longPress.timer=setTimeout(tick,30); };
  longPress.timer=setTimeout(tick,30);
  return true; }
function longPressMove(clientX,clientY){
  if(longPress.active&&Math.hypot(clientX-longPress.x,clientY-longPress.y)>14)
    longPressCancel(); }


// ===== KNIGHT visual: boneco procedural azul-gelo/aço/peles (sem sprite externo) =====
function drawKnightWeapon(x,y,angle,len,weapon,enchant,scale=1){
  ctx.save(); ctx.translate(x,y); ctx.rotate(angle); ctx.scale(scale,scale);
  const steel=enchant?'#dff6ff':'#aebfd0', edge=enchant?'#ffffff':'#e6f2fb', dark='#5d7186';
  if(weapon==='axe'){
    ctx.strokeStyle='#4a3421'; ctx.lineWidth=3.4; ctx.lineCap='round';
    ctx.beginPath(); ctx.moveTo(0,4); ctx.lineTo(0,-len); ctx.stroke();
    ctx.fillStyle=steel; ctx.strokeStyle=dark; ctx.lineWidth=1.1;
    ctx.beginPath(); ctx.moveTo(0,-len);
    ctx.quadraticCurveTo(len*0.62,-len*0.96,len*0.52,-len*0.52);
    ctx.quadraticCurveTo(len*0.24,-len*0.66,0,-len*0.6); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle=edge; ctx.beginPath();
    ctx.moveTo(len*0.5,-len*0.9); ctx.quadraticCurveTo(len*0.56,-len*0.7,len*0.5,-len*0.55); ctx.stroke();
  } else if(weapon==='club'){
    ctx.strokeStyle='#4a3421'; ctx.lineWidth=3.6; ctx.lineCap='round';
    ctx.beginPath(); ctx.moveTo(0,4); ctx.lineTo(0,-len*0.72); ctx.stroke();
    ctx.fillStyle=steel; ctx.strokeStyle=dark; ctx.lineWidth=1.1;
    ctx.beginPath(); ctx.ellipse(0,-len*0.86,len*0.24,len*0.3,0,0,7); ctx.fill(); ctx.stroke();
    ctx.fillStyle=edge;
    for(let i=0;i<5;i++){ const a=i/5*Math.PI*2;
      ctx.beginPath(); ctx.moveTo(Math.cos(a)*len*0.2,-len*0.86+Math.sin(a)*len*0.24);
      ctx.lineTo(Math.cos(a)*len*0.34,-len*0.86+Math.sin(a)*len*0.4);
      ctx.lineTo(Math.cos(a+0.5)*len*0.2,-len*0.86+Math.sin(a+0.5)*len*0.24); ctx.fill(); }
  } else { // sword
    ctx.fillStyle=steel; ctx.strokeStyle=dark; ctx.lineWidth=1;
    ctx.beginPath(); ctx.moveTo(-2.4,0); ctx.lineTo(0,-len); ctx.lineTo(2.4,0); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.strokeStyle=edge; ctx.lineWidth=1.2;
    ctx.beginPath(); ctx.moveTo(0,-len+2); ctx.lineTo(0,-3); ctx.stroke();
    ctx.fillStyle='#7a5a2e'; ctx.fillRect(-5,-1,10,2.6); // guarda
    ctx.fillStyle='#3a2a18'; ctx.fillRect(-1.4,1.6,2.8,5);
  }
  if(enchant){ ctx.globalCompositeOperation='lighter';
    ctx.strokeStyle='rgba(150,225,255,0.85)'; ctx.lineWidth=2;
    ctx.beginPath(); ctx.moveTo(0,0); ctx.lineTo(0,-len); ctx.stroke();
    for(let i=0;i<3;i++){ const yy=-len*(0.3+i*0.28)+Math.sin(gameTime*9+i*2)*2;
      drawIceShard(0,yy+5,11,2.7,-Math.PI/2+(i-1)*0.38,0.95,(0xB1ADE+i*7919)>>>0,{fast:true,glow:false}); }
    drawIceSparks(0,-len*0.55,len*0.4,0.85,0xB1ADE,gameTime,6); }
  ctx.restore();
}
function drawIcePlates(cx,cy,alpha,t,enchant=false,iceOn=true){
  if(enchant){ // Encantamento: foco na arma (chama nela + fio de vida), sem aura no corpo
    drawIceSparks(cx+13,cy-24,15,alpha*0.95,0xE11CE,t,7); return; }
  // Armadura: placas facetadas VESTIDAS (peito/ombros/antebraços/coxas/costas),
  // acompanham o corpo; racham e refazem no golpe (brilho correndo na faceta).
  const plates=[[-8,-26,17,-0.5],[8,-26,17,0.5],[-13,-31,15,-0.95],[13,-31,15,0.95],
    [-14,-17,13,-1.25],[14,-17,13,1.25],[-7,-9,13,-0.35],[7,-9,13,0.35],[0,-33,14,0]];
  plates.forEach(([ox,oy,len,tilt],i)=>{
    const grow=Math.min(1,alpha*1.6-i*0.06); if(grow<=0.05) return;
    if(iceOn) drawIceShard(cx+ox,cy+oy+len*0.42,len*grow,4.6,-Math.PI/2+tilt,alpha,
      (Math.imul(i+3,2654435761)^0xA1202)>>>0,{fast:i%2===0,
        crack:0.25+0.25*Math.sin(t*2.2+i*1.7)});
    else { ctx.save(); ctx.globalAlpha=alpha; ctx.translate(cx+ox,cy+oy); ctx.rotate(tilt);
      const g=ctx.createLinearGradient(-6,0,6,0);
      g.addColorStop(0,'#5d7186'); g.addColorStop(0.5,'#c7d5e2'); g.addColorStop(1,'#42566b');
      ctx.fillStyle=g; ctx.strokeStyle='rgba(16,26,38,0.9)'; ctx.lineWidth=1.1;
      ctx.beginPath(); ctx.moveTo(-6,6); ctx.lineTo(-4,-len*grow*0.6); ctx.lineTo(0,-len*grow);
      ctx.lineTo(4,-len*grow*0.6); ctx.lineTo(6,6); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle='#e8f0f8'; ctx.beginPath(); ctx.arc(0,1,1.6,0,7); ctx.fill(); ctx.restore(); }
  });
}
function drawKnight(c,sx,sy,castK){
  const t=c.animT, moving=c.moving?1:0;
  const bob=moving?Math.abs(Math.sin(c.walkPhase*Math.PI*2))*2.6:Math.sin(t*2.1)*0.8;
  const cx=sx+16, feet=sy+30-bob, dir=c.dir;
  const side=dir===1?1:dir===3?-1:0, back=dir===0;
  const swing=AUTO.animT>0?attackSwing():(castK>0?Math.sin(castK*Math.PI):0);
  const enchant=KNIGHT.iceOn, two=KNIGHT.mastery==='twohand',
        shieldM=KNIGHT.mastery==='shield', one=KNIGHT.mastery==='onehand';
  const ost=activeOutfit('knight'), oc=ost.colors;
  const veterano=ost.outfit==='veterano'; // completo: elmo-coroa, cristais, escudo nas costas
  ctx.save();
  ctx.translate(cx,feet); ctx.rotate(c.lean*0.08);
  // capa de peles do norte (atrás, vento único)
  const sway=Math.sin(t*3.1)*2+moving*Math.sin(c.walkPhase*Math.PI*2)*3+windAt(c.px,c.py)[0]*8;
  { const capG=ctx.createLinearGradient(0,-32,0,0); capG.addColorStop(0,'#2c5f96'); capG.addColorStop(0.6,'#1d4470'); capG.addColorStop(1,'#10263f'); ctx.fillStyle=capG; } ctx.strokeStyle='rgba(8,16,30,0.9)'; ctx.lineWidth=1;
  ctx.beginPath(); ctx.moveTo(-10,-30);
  ctx.quadraticCurveTo(-13+sway*0.4,-14,-9+sway,-1);
  ctx.lineTo(9+sway,-1); ctx.quadraticCurveTo(13+sway*0.4,-14,10,-30);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle='rgba(214,190,150,0.55)';
  for(let i=0;i<4;i++){ ctx.beginPath(); ctx.moveTo(-8+i*5,-28);
    ctx.quadraticCurveTo(-8+i*5+sway*0.5,-14,-7+i*5+sway,-3); ctx.stroke(); }
  // pernas blindadas + botas
  const step=moving?Math.sin(c.walkPhase*Math.PI*2)*4:0;
  drawArmorPlate(-5,-8+Math.max(0,step)*0.4,7,11,shade(oc.primary,-0.18),oc.detail);
  drawArmorPlate(5,-8+Math.max(0,-step)*0.4,7,11,shade(oc.primary,-0.18),oc.detail);
  ctx.fillStyle='#d9b96a'; // joelheiras douradas
  ctx.beginPath(); ctx.arc(-5,-8+Math.max(0,step)*0.4,1.7,0,7); ctx.fill();
  ctx.beginPath(); ctx.arc(5,-8+Math.max(0,-step)*0.4,1.7,0,7); ctx.fill();
  ctx.fillStyle='#1d2c3e';
  ctx.fillRect(-9,-2+Math.max(0,step)*0.4,8,3); ctx.fillRect(1,-2+Math.max(0,-step)*0.4,8,3);
  // escudo de Krimhorn nas costas (Guardian · addon Guardião de Krimhorn) de costas/lado
  if((shieldM||veterano||ost.addon2)&&back) drawKrimhornShield(0,-21,ost.addon2?1.34:1.16);
  // torso: armadura azul-gelo / aço congelado
  const tg=ctx.createLinearGradient(-11,-34,11,-12);
  tg.addColorStop(0,shade(oc.primary,0.35)); tg.addColorStop(0.45,oc.primary); tg.addColorStop(1,shade(oc.primary,-0.45));
  ctx.fillStyle=tg; ctx.strokeStyle='rgba(10,22,38,0.9)'; ctx.lineWidth=1.2;
  ctx.beginPath(); ctx.moveTo(-11,-33); ctx.lineTo(11,-33); ctx.lineTo(9,-13); ctx.lineTo(-9,-13);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  drawArmorPlate(-5.6,-27,10.5,10,oc.primary,oc.detail); // peitorais facetados
  drawArmorPlate(5.6,-27,10.5,10,oc.primary,oc.detail);
  drawArmorPlate(0,-17.5,15,7,shade(oc.primary,-0.12),oc.detail); // placa abdominal
  { // shader: brilho metálico varrendo a armadura ao girar/atacar
    const sweep=((t*0.35+Math.abs(swing)*0.9)%1.6)-0.3;
    ctx.save(); ctx.globalCompositeOperation='lighter';
    const sg=ctx.createLinearGradient(-14+sweep*28,-34,-4+sweep*28,-12);
    sg.addColorStop(0,'rgba(255,255,255,0)');
    sg.addColorStop(0.5,'rgba(255,255,255,'+(0.10+Math.abs(swing)*0.22)+')');
    sg.addColorStop(1,'rgba(255,255,255,0)');
    ctx.fillStyle=sg; ctx.fillRect(-12,-34,24,22); ctx.restore(); }
  ctx.strokeStyle='rgba(230,248,255,0.75)'; ctx.lineWidth=1.4; // veio de gelo no peito
  ctx.beginPath(); ctx.moveTo(0,-32); ctx.lineTo(-2,-24); ctx.lineTo(2,-19); ctx.lineTo(0,-14); ctx.stroke();
  ctx.fillStyle=enchant?'#eafaff':oc.detail; // cristal aceso só com gelo ativo
  const cr=(two||veterano||ost.addon3)?5:3.2; // cristal maior no Two-Hand/Veterano
  ctx.beginPath(); ctx.moveTo(0,-29-cr); ctx.lineTo(cr*0.7,-25); ctx.lineTo(0,-21+cr*0.4);
  ctx.lineTo(-cr*0.7,-25); ctx.closePath(); ctx.fill();
  // cinto + correias/troféus (Dual Wield · addon Domínio das Armas de Uma Mão)
  ctx.fillStyle='#5a4028'; ctx.fillRect(-9,-15,18,3.4);
  if(one||ost.addon1){ // ADDON 1: correias cruzadas, troféus, coldres, honrarias
    ctx.strokeStyle='#6e4f2a'; ctx.lineWidth=3; ctx.lineCap='round';
    ctx.beginPath(); ctx.moveTo(-9,-32); ctx.lineTo(9,-15); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(9,-32); ctx.lineTo(-9,-15); ctx.stroke();
    ctx.strokeStyle='#c9a24d'; ctx.lineWidth=1.1;
    ctx.beginPath(); ctx.moveTo(-9,-32); ctx.lineTo(9,-15); ctx.stroke();
    ctx.fillStyle='#e8c877'; ctx.beginPath(); ctx.arc(0,-23.5,2.6,0,7); ctx.fill(); // fivela central
    drawCrystalOrnament(0,-21.2,5.5,Math.PI,enchant,31);
    for(const sgn of [-1,1]){ // coldres nas coxas com cabo de adaga
      ctx.fillStyle='#4a3421'; ctx.strokeStyle='#c9a24d'; ctx.lineWidth=1;
      ctx.beginPath(); ctx.moveTo(sgn*10.5,-15); ctx.lineTo(sgn*13,-15);
      ctx.lineTo(sgn*12.4,-7); ctx.lineTo(sgn*10.8,-7); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle='#d7e3ee'; ctx.fillRect(sgn*11.2-1,-18.5,2,4); }
    // troféus: dentes/garras pendurados no cinto + medalhas de honraria
    for(let i=0;i<4;i++){ const tx=-6+i*4;
      ctx.fillStyle='#f2ead8'; ctx.beginPath();
      ctx.moveTo(tx-1.3,-12.4); ctx.lineTo(tx,-8.6-((i*29)%3)); ctx.lineTo(tx+1.3,-12.4);
      ctx.closePath(); ctx.fill(); }
    for(let i=0;i<3;i++){ ctx.fillStyle=['#e8c877','#cfd9e4','#c9853d'][i];
      ctx.beginPath(); ctx.arc(-7.5+i*3.4,-30.5,1.55,0,7); ctx.fill();
      ctx.fillStyle='#7a1f1f'; ctx.fillRect(-8.1+i*3.4,-34,1.3,2.6); }
  }
  // ombreiras (reforçadas no Guardian)
  const pw=(shieldM||ost.addon2)?9.5:7.5;
  for(const sgn of [-1,1]){
    // ombreira em 3 placas sobrepostas com borda dourada (board)
    for(let layer=0;layer<3;layer++){
      drawArmorPlate(sgn*(11+layer*1.1),-34.5+layer*3.1,pw*1.55-layer*1.6,6.4,
        shade(oc.primary,0.22-layer*0.16),oc.detail); }
    drawFurTufts(sgn*11.5,-37.5,pw*1.7,2,sgn*3+5,0.96); // pele branca sobre a ombreira
    if(two||veterano||ost.addon2||ost.addon3){ // cristais maiores nas ombreiras (Shield/Two-Hand/Veterano)
      drawCrystalOrnament(sgn*14.5,-39,13,sgn*0.42,enchant,sgn*7+40);
      drawCrystalOrnament(sgn*10.5,-40,8.5,sgn*0.16,enchant,sgn*11+44); }
  }
  // cabeça: Recruta base sem capacete; Addon 3/Veterano = capacete de guerra
  if(two||veterano||ost.addon3){
    const hg=ctx.createLinearGradient(-7,-48,7,-34);
    hg.addColorStop(0,shade(oc.primary,0.4)); hg.addColorStop(1,shade(oc.primary,-0.4));
    ctx.fillStyle=hg; ctx.strokeStyle='rgba(10,22,38,0.9)';
    ctx.beginPath(); ctx.arc(0,-40,7.6,Math.PI,0); ctx.lineTo(7.6,-34); ctx.lineTo(-7.6,-34);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // crista de pelo escuro atrás do capacete (board) + placas do elmo
    ctx.fillStyle='#4a3421';
    ctx.beginPath(); ctx.moveTo(-2,-47);
    ctx.quadraticCurveTo(-11,-50,-13,-42+Math.sin(t*3.2)*1.4);
    ctx.quadraticCurveTo(-7,-43,-4,-40); ctx.closePath(); ctx.fill();
    drawArmorPlate(0,-43.5,13,7,oc.primary,oc.detail);
    ctx.strokeStyle='rgba(230,248,255,0.8)'; ctx.lineWidth=1.2;
    ctx.beginPath(); ctx.moveTo(-7,-37.5); ctx.lineTo(7,-37.5); ctx.stroke();
    if(veterano){ // coroa de cristais do Veterano
      for(let i=-2;i<=2;i++) drawCrystalOrnament(i*3.6,-46.5,9+ (2-Math.abs(i))*3.4,i*0.16,true,50+i*3); }
    else drawCrystalOrnament(0,-46.5,two?11:8.5,0,enchant,47); // cristal frontal
    if(!back){ ctx.fillStyle='#0e1c2c'; ctx.fillRect(-5,-39,10,2.4);
      ctx.fillStyle='#bdeaff'; ctx.fillRect(-3.6,-38.4,2,1.2); ctx.fillRect(1.8,-38.4,2,1.2); }
  } else {
    ctx.fillStyle=back?oc.head:'#e0b48f';
    ctx.beginPath(); ctx.arc(0,-39.5,6.4,0,7); ctx.fill();
    ctx.fillStyle=oc.head; // cabelo/barba do norte
    ctx.beginPath(); ctx.arc(0,-41.5,6.4,Math.PI*0.95,Math.PI*2.05); ctx.fill();
    if(!back&&ost.sex!=='f'){ ctx.fillStyle=oc.head; // barba só no masc (fallback geométrico)
      ctx.beginPath(); ctx.ellipse(0,-35.6,4.6,3.2,0,0,Math.PI); ctx.fill(); }
    if(!back){
      ctx.fillStyle='#1c1410'; ctx.fillRect(-3.4,-40,1.6,1.6); ctx.fillRect(1.8,-40,1.6,1.6); }
  }
  // gola de pele
  drawFurTufts(0,-36.5,21,3,9,1); // gola de pele branca volumosa
  drawFurTufts(0,-33.8,17,2,15,0.92);
  // armas por estilo v2 (swing no cast/auto-ataque)
  const baseA=side!==0?side*1.15:0.55, swingA=swing*2.1;
  if(two){
    drawKnightWeapon(11+side*2,-24,baseA-swingA+0.25,34,KNIGHT.weapon,enchant,1.12);
  } else if(one){
    drawKnightWeapon(12,-23,baseA-swingA,23,KNIGHT.weapon,enchant,1);
    drawKnightWeapon(-12,-23,-baseA+swingA*0.9,23,KNIGHT.weapon,enchant,1); // dual
  } else { // Guardian: arma + escudo de Krimhorn com brasão do Leão Branco
    drawKnightWeapon(12,-23,baseA-swingA,24,KNIGHT.weapon,enchant,1);
    if(!back) drawKrimhornShield(-12.5,-20,ost.addon2?1.3:1.12);
  }
  // Sangue de Krimhorn: veios vermelhos sob o gelo abaixo de 30% HP
  if(c.hp<c.maxHp*0.3){
    ctx.strokeStyle='rgba(255,70,60,'+(0.55+0.35*Math.sin(t*6))+')'; ctx.lineWidth=1.5;
    ctx.beginPath(); ctx.moveTo(-6,-30); ctx.lineTo(-2,-22); ctx.lineTo(-5,-15);
    ctx.moveTo(6,-29); ctx.lineTo(3,-21); ctx.lineTo(6,-14); ctx.stroke();
  }
  // Última Muralha: casca de estátua glacial sobre o corpo
  if(KNIGHT.ultT>0){
    // silhueta dele visível dentro do gelo + núcleo acendendo a cada absorção
    ctx.save(); ctx.fillStyle='rgba(16,34,58,0.82)';
    ctx.beginPath(); ctx.arc(0,-40,6.2,0,7); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-9,-34); ctx.lineTo(9,-34); ctx.lineTo(7,-12);
    ctx.lineTo(-7,-12); ctx.closePath(); ctx.fill(); ctx.restore();
    ctx.save(); ctx.globalAlpha=0.82;
    const ug=ctx.createLinearGradient(0,-54,0,0);
    if(enchant){ ug.addColorStop(0,'rgba(240,252,255,0.96)'); ug.addColorStop(0.6,'rgba(150,212,248,0.88)');
      ug.addColorStop(1,'rgba(70,140,205,0.92)'); }
    else { ug.addColorStop(0,'rgba(225,235,244,0.97)'); ug.addColorStop(0.6,'rgba(140,160,180,0.94)');
      ug.addColorStop(1,'rgba(66,84,104,0.96)'); } // estátua de ferro
    ctx.fillStyle=ug; ctx.strokeStyle='rgba(255,255,255,0.95)'; ctx.lineWidth=1.4;
    ctx.beginPath();
    ctx.moveTo(-15,0); ctx.lineTo(-13,-26); ctx.lineTo(-8,-44); ctx.lineTo(0,-54);
    ctx.lineTo(9,-45); ctx.lineTo(14,-27); ctx.lineTo(15,0); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.strokeStyle='rgba(255,255,255,0.75)';
    for(let i=0;i<5;i++){ ctx.beginPath(); ctx.moveTo(-10+i*5,-6);
      ctx.lineTo(-6+i*4,-30-i*2); ctx.lineTo(-9+i*5,-46); ctx.stroke(); }
    ctx.restore();
    { const core=0.35+Math.min(0.65,KNIGHT.ultAbsorbed*0.13);
      ctx.save(); ctx.globalCompositeOperation='lighter';
      const cg=ctx.createRadialGradient(0,-25,1,0,-25,17+KNIGHT.ultAbsorbed*1.6);
      cg.addColorStop(0,'rgba(255,255,255,'+core+')');
      cg.addColorStop(0.5,'rgba(170,230,255,'+(core*0.55)+')');
      cg.addColorStop(1,'rgba(120,205,255,0)');
      ctx.fillStyle=cg; ctx.beginPath(); ctx.arc(0,-25,17+KNIGHT.ultAbsorbed*1.6,0,7);
      ctx.fill(); ctx.restore(); }
  }
  ctx.restore();
  if(enchant) drawMagic(fxTop,()=>{ // bloom+partículas: faíscas caindo dos cristais/peles
    drawIceSparks(cx-13,sy-6,20,0.85,0xADD01,gameTime,6);
    drawIceSparks(cx+13,sy-6,20,0.85,0xADD02,gameTime+2,6);
    drawIceSparks(cx,sy-14,16,0.7,0xADD03,gameTime+4,5); });
  if(KNIGHT.armorT>0&&!CIN?.ready()) drawMagic(fxTop,()=>drawIcePlates(cx,sy+16,0.95,gameTime,false,KNIGHT.iceOn));
  if(KNIGHT.ultT>0&&enchant) drawMagic(fxTop,()=>{ // lâminas da estátua glacial
    drawIceShard(cx-17,sy+31,46,7.5,-Math.PI/2-0.38,0.96,0x57A7A,{});
    drawIceShard(cx+17,sy+31,46,7.5,-Math.PI/2+0.38,0.96,0x57A7B,{});
    drawIceShard(cx,sy+31,30,6,-Math.PI/2,0.9,0x57A7C,{fast:true,glow:false});
    drawIceSparks(cx,sy+2,30,0.9,0x57A7A,gameTime,9);
  });
}
// ===== Knight detalhado pela board (pixel, shader, bloom, partículas) =====
// Peças reais: armadura azul-aço facetada, rebites, bordas douradas, peles
// brancas volumosas, capa azul, Leão Branco, cristais nas bordas.
function drawFurTufts(x,y,w,rows,seed,alpha=1){
  // peles brancas volumosas: tufos em pixel com sombra azulada
  ctx.save(); ctx.globalAlpha=alpha;
  for(let r=0;r<rows;r++) for(let i=0;i<9;i++){
    const fx=x-w/2+(i/8)*w+Math.sin(seed+i*2.7+r)*1.6;
    const fy=y+r*3.4+Math.cos(seed*2+i*1.9)*1.2;
    const len=5.5+((i*37+r*17)%4);
    ctx.fillStyle=r%2?'#dfe9f2':'#f7fbff';
    ctx.beginPath(); ctx.moveTo(fx-2.6,fy); ctx.lineTo(fx,fy+len); ctx.lineTo(fx+2.6,fy);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle='rgba(120,150,185,0.55)'; ctx.fillRect(fx-0.6,fy+1,1.2,len-2.4);
  }
  ctx.restore();
}
function drawArmorPlate(x,y,w,h,base,trim){
  // placa facetada com gradiente metálico, borda dourada e rebites
  const g=ctx.createLinearGradient(x-w/2,y-h/2,x+w/2,y+h/2);
  g.addColorStop(0,shade(base,0.5)); g.addColorStop(0.42,base);
  g.addColorStop(0.72,shade(base,-0.28)); g.addColorStop(1,shade(base,-0.55));
  ctx.fillStyle=g; ctx.strokeStyle='rgba(8,18,32,0.95)'; ctx.lineWidth=1.1;
  ctx.beginPath();
  ctx.moveTo(x-w/2,y-h/2+2); ctx.lineTo(x-w*0.28,y-h/2); ctx.lineTo(x+w*0.28,y-h/2);
  ctx.lineTo(x+w/2,y-h/2+2); ctx.lineTo(x+w*0.38,y+h/2); ctx.lineTo(x-w*0.38,y+h/2);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle=trim; ctx.lineWidth=1.1; // fio dourado interno
  ctx.beginPath(); ctx.moveTo(x-w/2+2,y-h/2+3); ctx.lineTo(x+w/2-2,y-h/2+3); ctx.stroke();
  ctx.fillStyle='rgba(255,240,200,0.95)'; // rebites
  for(const [rx,ry] of [[-w/2+3,-h/2+3],[w/2-3,-h/2+3],[-w*0.3,h/2-3],[w*0.3,h/2-3]]){
    ctx.beginPath(); ctx.arc(x+rx,y+ry,1.15,0,7); ctx.fill(); }
  ctx.strokeStyle='rgba(255,255,255,0.5)'; ctx.lineWidth=1; // faceta de luz
  ctx.beginPath(); ctx.moveTo(x-w*0.2,y-h/2+2); ctx.lineTo(x-w*0.05,y+h/2-2); ctx.stroke();
}
function drawCrystalOrnament(x,y,len,angle,glow,seed){
  // cristal ornamental: discreto em STEAL, brilho interno forte com gelo ativo
  ctx.save(); ctx.translate(x,y); ctx.rotate(angle);
  const g=ctx.createLinearGradient(0,0,0,-len);
  g.addColorStop(0,glow?'rgba(90,180,245,0.95)':'rgba(140,175,205,0.9)');
  g.addColorStop(0.6,glow?'rgba(190,240,255,0.98)':'rgba(205,225,240,0.92)');
  g.addColorStop(1,'rgba(255,255,255,0.98)');
  ctx.fillStyle=g; ctx.strokeStyle='rgba(230,250,255,0.9)'; ctx.lineWidth=0.8;
  ctx.beginPath(); ctx.moveTo(-len*0.2,0); ctx.lineTo(0,-len); ctx.lineTo(len*0.2,0);
  ctx.lineTo(0,len*0.22); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle='rgba(255,255,255,0.85)';
  ctx.beginPath(); ctx.moveTo(0,-len+1.5); ctx.lineTo(0,len*0.12); ctx.stroke();
  if(glow){ ctx.globalCompositeOperation='lighter';
    const tw=0.55+0.45*Math.sin(gameTime*5.2+seed);
    ctx.fillStyle='rgba(190,240,255,'+(0.35*tw)+')';
    ctx.beginPath(); ctx.arc(0,-len*0.55,len*0.55,0,7); ctx.fill(); }
  ctx.restore();
}
function drawWhiteLion(x,y,s){
  // Leão Branco rampante desenhado (juba, corpo, patas, cauda) — brasão Krimhorn
  ctx.save(); ctx.translate(x,y); ctx.scale(s,s);
  ctx.fillStyle='#f6fbff'; ctx.strokeStyle='rgba(160,190,220,0.9)'; ctx.lineWidth=0.7;
  // cauda curvada com tufo
  ctx.strokeStyle='#f6fbff'; ctx.lineWidth=2.1; ctx.lineCap='round';
  ctx.beginPath(); ctx.moveTo(3.5,4); ctx.quadraticCurveTo(8.5,3,7.6,-4.5); ctx.stroke();
  ctx.fillStyle='#f6fbff'; ctx.beginPath(); ctx.arc(7.6,-5.6,1.9,0,7); ctx.fill();
  // patas traseiras
  ctx.beginPath(); ctx.moveTo(0.5,3.5); ctx.lineTo(4.8,7.6); ctx.lineTo(6.8,7.2);
  ctx.lineTo(3.6,1.8); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-1.5,4.2); ctx.lineTo(-0.6,8.6); ctx.lineTo(1.6,8.6);
  ctx.lineTo(1.2,3.2); ctx.closePath(); ctx.fill();
  // corpo rampante
  ctx.beginPath(); ctx.moveTo(-3.4,-2.5); ctx.quadraticCurveTo(1.5,-4.4,4.2,-0.5);
  ctx.quadraticCurveTo(4.8,3.4,1.8,5.2); ctx.lineTo(-2.2,4.6);
  ctx.quadraticCurveTo(-4.6,1,-3.4,-2.5); ctx.closePath(); ctx.fill();
  // patas dianteiras erguidas com garras
  ctx.strokeStyle='#f6fbff'; ctx.lineWidth=2.3;
  ctx.beginPath(); ctx.moveTo(-2.8,-1.5); ctx.lineTo(-7.4,-4.6); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-2.2,0.8); ctx.lineTo(-7.8,-0.6); ctx.stroke();
  ctx.lineWidth=0.9;
  for(const [gx,gy] of [[-7.4,-4.6],[-7.8,-0.6]]) for(let i=0;i<3;i++){
    ctx.beginPath(); ctx.moveTo(gx,gy); ctx.lineTo(gx-1.7,gy-1+i); ctx.stroke(); }
  // juba em estrela + cabeça
  ctx.fillStyle='#ffffff';
  ctx.beginPath();
  for(let i=0;i<14;i++){ const a=i/14*Math.PI*2, r=i%2?3.1:4.7;
    const px=-3.6+Math.cos(a)*r, py=-5.6+Math.sin(a)*r;
    i?ctx.lineTo(px,py):ctx.moveTo(px,py); }
  ctx.closePath(); ctx.fill();
  ctx.fillStyle='#eef6fd'; ctx.beginPath(); ctx.arc(-3.6,-5.6,2.7,0,7); ctx.fill();
  ctx.fillStyle='#274b6e'; // olho/focinho
  ctx.fillRect(-5.6,-6.4,1.3,1.3); ctx.fillRect(-6.2,-4.9,1.5,1.1);
  ctx.restore();
}
function drawKrimhornShield(x,y,scale=1,opts={}){
  // escudo grande azul com Leão Branco, bordas douradas e cristais nas bordas
  const glow=opts.glow??KNIGHT.iceOn;
  ctx.save(); ctx.translate(x,y); ctx.scale(scale,scale);
  // cristais atrás das bordas (board: pontas de gelo saindo do escudo)
  drawCrystalOrnament(-10.5,-8,13,-0.65,glow,3);
  drawCrystalOrnament(10.5,-8,13,0.65,glow,7);
  drawCrystalOrnament(-9,7,10,-2.55,glow,11);
  drawCrystalOrnament(9,7,10,2.55,glow,13);
  drawCrystalOrnament(0,13.5,11,Math.PI,glow,17);
  const g=ctx.createLinearGradient(-10,-14,10,15);
  g.addColorStop(0,'#7fb2d9'); g.addColorStop(0.34,'#3d6d99');
  g.addColorStop(0.72,'#24486e'); g.addColorStop(1,'#142c47');
  ctx.fillStyle=g; ctx.strokeStyle='#c9a24d'; ctx.lineWidth=2;
  ctx.beginPath(); ctx.moveTo(-10,-13); ctx.lineTo(10,-13); ctx.lineTo(9.2,4);
  ctx.quadraticCurveTo(8,12,0,15.5); ctx.quadraticCurveTo(-8,12,-9.2,4);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle='rgba(230,250,255,0.85)'; ctx.lineWidth=1; // fio interno de gelo
  ctx.beginPath(); ctx.moveTo(-8,-11); ctx.lineTo(8,-11); ctx.lineTo(7.4,3.6);
  ctx.quadraticCurveTo(6.4,10.4,0,13.2); ctx.quadraticCurveTo(-6.4,10.4,-7.4,3.6);
  ctx.closePath(); ctx.stroke();
  // campo azul profundo + neve/pixel
  ctx.fillStyle='rgba(16,42,72,0.55)';
  ctx.beginPath(); ctx.moveTo(-7.6,-10.6); ctx.lineTo(7.6,-10.6); ctx.lineTo(7,3.4);
  ctx.quadraticCurveTo(6,9.8,0,12.6); ctx.quadraticCurveTo(-6,9.8,-7,3.4);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle='rgba(255,255,255,0.8)';
  for(let i=0;i<14;i++){ const px=-7+((i*37)%15), py=-10+((i*53)%22);
    ctx.fillRect(px,py,1.1,1.1); }
  drawWhiteLion(0.4,0.6,0.92);
  // rebites dourados + cristal central inferior
  ctx.fillStyle='#e8c877';
  for(const [rx,ry] of [[-8.6,-11.6],[8.6,-11.6],[-8.2,3],[8.2,3],[0,13.8]]){
    ctx.beginPath(); ctx.arc(rx,ry,1.25,0,7); ctx.fill(); }
  drawCrystalOrnament(0,10.6,6.5,0,glow,23);
  ctx.restore();
}

// capa/manto ondulando + cajado/grimório procedural (camada sobre o sprite)
function drawCapeAndStaff(c,sx,sy,castK,staffOnly=false){
  const t=c.animT, moving=c.moving?1:0;
  const backX=-Math.cos(c.faceAngle), backY=-Math.sin(c.faceAngle);
  const sway=Math.sin(t*3.1)*2.2+moving*Math.sin(c.walkPhase*Math.PI*2)*3.4+windAt(c.px,c.py)[0]*9;
  const cx=sx+16+backX*7, cy=sy+13+backY*4;
  const len=25+moving*5+castK*4;
  const _oc=activeOutfit(path).colors;
  const col=shade(_oc.secondary,-0.25), col2=_oc.secondary;
  ctx.save();
  for(let layer=staffOnly?2:0;layer<2;layer++){
    const cg=ctx.createLinearGradient(cx,cy,cx,cy+len+8);
    cg.addColorStop(0,layer?col2:col); cg.addColorStop(0.72,layer?col:col);
    cg.addColorStop(1,shade(_oc.secondary,-0.65)); // ponta escura
    ctx.fillStyle=cg; ctx.globalAlpha=layer?0.78:0.94;
    ctx.strokeStyle='rgba(0,0,0,0.6)'; ctx.lineWidth=1.1;
    ctx.beginPath();
    ctx.moveTo(cx-8+layer*2,cy);
    for(let i=0;i<=5;i++){ const u=i/5;
      const wx=cx-8+u*16+backX*u*7+Math.sin(t*4.2+u*5+layer)* (1.5+u*3.2)+sway*u;
      const wy=cy+u*len+backY*u*5+Math.cos(t*3.4+u*4)*1.6*u;
      ctx.lineTo(wx,wy); }
    for(let i=5;i>=0;i--){ const u=i/5;
      const wx=cx+8-u*3+backX*u*7+Math.sin(t*4.2+u*5+1.4+layer)*(1.5+u*3.2)+sway*u;
      const wy=cy+u*len+backY*u*5+Math.cos(t*3.4+u*4+1)*1.6*u;
      ctx.lineTo(wx,wy); }
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
  // cajado (conjurador) / grimório flutuante (arcanista), sobe ao conjurar
  const handX=sx+16+Math.cos(c.faceAngle)*11-Math.sin(c.faceAngle)*8;
  const handY=sy+15+Math.sin(c.faceAngle)*6+Math.cos(c.faceAngle)*3-castK*7
    +Math.sin(t*2.4)*1.3-(c.moving?Math.abs(Math.sin(c.walkPhase*Math.PI))*2:0);
  ctx.save();
  if(path==='conj'){
    ctx.strokeStyle='#4a2c12'; ctx.lineWidth=3; ctx.lineCap='round';
    ctx.beginPath(); ctx.moveTo(handX,handY+13); ctx.lineTo(handX+2,handY-15-castK*4); ctx.stroke();
    // ponta de matéria do último elemento — nunca orbe-glow genérica
    const tipX=handX+2, tipY=handY-17-castK*4;
    if(lastCastKind==='hollow'){
      const shape=riftShapeAt({t:0.45+gameTime*0.1,dur:1.4,scale:0.30+castK*0.12,elong:1.35,
        angle:0.8,seed:777},gameTime);
      drawMagic(fxTop,()=>drawRiftShape(tipX,tipY,shape,777,gameTime,0.95));
    } else if(lastCastKind==='mort'){
      drawSpr(SPR.dust.blood[1],tipX,tipY+2,9+castK*4,13+castK*5,0.96,Math.sin(t*6)*0.15,false);
      ctx.strokeStyle='#d8d2c4'; ctx.lineWidth=1.4;
      for(let i=-1;i<=1;i++){ ctx.beginPath(); ctx.moveTo(tipX,tipY-2);
        ctx.quadraticCurveTo(tipX+i*5,tipY-7-castK*3,tipX+i*6,tipY-3); ctx.stroke(); }
    } else { // brasa viva com forma de língua, no mesmo vento da capa/tocha
      const lean=windAt(c.px,c.py)[0]*1.6+castK*0.25;
      drawMagic(fxTop,()=>drawProceduralFlame(tipX+lean*4,tipY+6,7+castK*3,17+castK*9,
        (777^Math.floor(gameTime*11)*97)>>>0,0.96));
    }
  } else {
    ctx.translate(handX,handY); ctx.rotate(Math.sin(t*1.8)*0.14-castK*0.3);
    ctx.fillStyle=shade(_oc.primary,-0.3); ctx.fillRect(-7,-5,14,11);
    ctx.fillStyle='#e8dcc0'; ctx.fillRect(-6,-4,5.4,9); ctx.fillRect(0.6,-4,5.4,9);
    ctx.strokeStyle='#7fd4ff'; ctx.lineWidth=1;
    for(let i=0;i<3;i++){ ctx.beginPath(); ctx.moveTo(-5,-2+i*3); ctx.lineTo(-1.5,-2+i*3);
      ctx.moveTo(1.5,-2+i*3); ctx.lineTo(5,-2+i*3); ctx.stroke(); }
    ctx.fillStyle=`rgba(196,130,255,${0.55+castK*0.45})`;
    ctx.beginPath(); ctx.arc(0,-8-castK*3,2.4+castK*1.8,0,7); ctx.fill();
  }
  ctx.restore();
}

function hitK0(c){ return c.hitT>0?c.hitT/0.28:0; }
let lastDrawOrder=[]; // ordem das camadas do último frame (verificação/teste)
let lastBossBarRect=null; // retângulo lógico da boss bar no último frame (teste)
// HUD superior DOM: top:6px + linha HP/mana/alvo 36px + gap 4px + barra de
// personagens 48px = fundo em 94px CSS. Boss bar começa em 100px CSS
// (6px de respiro), sempre abaixo da HUD.
const HUD_TOP_BOTTOM_CSS=94, BOSS_BAR_TOP_CSS=100, BOSS_BAR_H_CSS=25;
function bossBarRect(cssWidth){
  const wCss=cssWidth||canvas.clientWidth||VIEW_PX_W;
  const scale=wCss/VIEW_PX_W, u=1/scale;
  const bw=Math.max(80*u,Math.min(210*u,VIEW_PX_W-32*u));
  return {x:(VIEW_PX_W-bw)/2,y:BOSS_BAR_TOP_CSS*u,w:bw,h:BOSS_BAR_H_CSS*u,u,scale,
    cssTop:BOSS_BAR_TOP_CSS,cssBottom:BOSS_BAR_TOP_CSS+BOSS_BAR_H_CSS,
    hudBottomCss:HUD_TOP_BOTTOM_CSS};
}
// ===== ONLINE MÍNIMO (presença + chat, sem sincronizar combate) =====
// Relay: PubNub público (chave demo) via HTTPS long-poll, sem conta e
// sem servidor próprio. Testado com dois clientes reais neste ambiente;
// brokers MQTT públicos foram tentados antes e estavam inacessíveis aqui.
// Sala = código aleatório na URL (?room=xxxxxx); quem abre o mesmo link
// entra na mesma cave. Até 4 jogadores com personagem; o 5º em diante
// entra como espectador (vê os 4, sem personagem na sala) e é promovido
// automaticamente quando um slot libera. Mensagens não são persistidas
// por nós: presença/chat são QoS 0, sem retain, só passam pelo broker.
const ONLINE_RELAY='pubsub.pubnub.com (demo)';
const ONLINE_CHANNEL_PREFIX='muse-tibia-proto-v1-';
const ONLINE_MAX_PLAYERS=4;
const ONLINE={ws:null,connected:false,brokerIdx:0,room:'',id:'',name:'',
  remotes:new Map(),sendAcc:0,reconnectT:0,joinTs:0,spectator:false,gen:0,tt:'0',
  bubble:null,chatOpen:false,started:false,lastStatus:''};
function onlineRand(n){ const chars='abcdefghjkmnpqrstuvwxyz23456789'; let s='';
  const buf=new Uint32Array(n);
  try{ crypto.getRandomValues(buf); }catch(e){ for(let i=0;i<n;i++)buf[i]=(Math.random()*1e9)|0; }
  for(let i=0;i<n;i++) s+=chars[buf[i]%chars.length]; return s; }
function onlineCleanText(s,max){ return String(s??'').replace(/[<>\u0000-\u001f\u007f]/g,'')
  .replace(/\s+/g,' ').trim().slice(0,max); }
function onlineRoomFromUrl(){
  try{ const r=new URLSearchParams(location.search).get('room');
    if(r&&/^[a-z0-9-]{4,24}$/i.test(r)) return r.toLowerCase(); }catch(e){}
  return ''; }
function onlineSetRoomInUrl(room){
  try{ const u=new URL(location.href); u.searchParams.set('room',room);
    history.replaceState(null,'',u.toString()); }catch(e){} }
function onlineRoomLink(){
  try{ const u=new URL(location.href); u.searchParams.set('room',ONLINE.room);
    return u.toString(); }catch(e){ return location.href; } }
// --- Transporte PubNub demo: publish HTTPS + subscribe long-poll ---
function onlineChannel(){ return ONLINE_CHANNEL_PREFIX+(areaId?areaId+'/':'')+ONLINE.room; }
function onlineSend(obj){
  if(!ONLINE.connected&&obj.k!=='bye') return false;
  const gen=ONLINE.gen;
  const url='https://pubsub.pubnub.com/publish/demo/demo/0/'+
    encodeURIComponent(onlineChannel())+'/0/'+
    encodeURIComponent(JSON.stringify(obj))+
    '?store=0&uuid='+encodeURIComponent(ONLINE.id);
  try{
    fetch(url).then(r=>{ if(!r.ok&&gen===ONLINE.gen) ONLINE.connected=false; })
      .catch(()=>{ if(gen===ONLINE.gen) ONLINE.connected=false; });
    return true;
  }catch(e){ return false; } }
function onlineLocalState(){
  const st=outfitState(path);
  return {v:1,k:'state',id:ONLINE.id,name:ONLINE.name,join:ONLINE.joinTs,
    path,mastery:KNIGHT.mastery,weapon:KNIGHT.weapon,ice:!!KNIGHT.iceOn,
    outfit:{outfit:st.outfit,element:st.element||'classico',
      sex:st.sex==='f'?'f':'m',
      addon1:!!st.addon1,addon2:!!st.addon2,addon3:!!st.addon3,
      colors:{...st.colors}},
    x:+player.px.toFixed(2),y:+player.py.toFixed(2),dir:player.dir,
    moving:!!player.moving,ts:Date.now()}; }
function onlineBroadcastState(){ return onlineSend(onlineLocalState()); }
function onlineSanitizeState(m){
  if(!m||typeof m!=='object') return null;
  if(typeof m.id!=='string'||!/^[a-z0-9-]{4,32}$/i.test(m.id)) return null;
  if(m.id===ONLINE.id) return null;
  const p=['arc','conj','knight','paladin'].includes(m.path)?m.path:'arc';
  const num=(v,lo,hi,d)=>{ v=+v; return Number.isFinite(v)?Math.max(lo,Math.min(hi,v)):d; };
  const col=v=>typeof v==='string'&&/^(#[0-9a-f]{6}|hsl\(\d{1,3},\d{1,3}%,\d{1,3}%\))$/i.test(v)
    ?v:'#888888';
  const o=(m.outfit&&typeof m.outfit==='object')?m.outfit:{};
  let outfitId=OUTFITS[p].some(x=>x.id===o.outfit)?o.outfit:null;
  const addons={addon1:!!o.addon1,addon2:!!o.addon2,addon3:!!o.addon3};
  if(p==='knight'){ // cliente antigo: dual/guardian/executioner -> recruta+addon
    const legacy=KNIGHT_LEGACY_OUTFITS[o.outfit];
    if(legacy){ outfitId='recruta'; addons[legacy]=true; } }
  // element: cliente antigo não manda (deriva do outfit); cliente novo com
  // outfit desconhecido mas element válido cai na skin daquele elemento.
  const sentElement=ELEMENT_IDS.includes(o.element)?o.element:null;
  if(!outfitId) outfitId=(sentElement&&outfitIdForElement(p,sentElement))
    ||OUTFITS[p][0].id;
  const element=outfitElementOf(p,outfitId);
  const oc=(o.colors&&typeof o.colors==='object')?o.colors:{};
  return {id:m.id,name:onlineCleanText(m.name,16)||'Jogador',
    join:num(m.join,0,9e15,Date.now()),path:p,
    mastery:['onehand','shield','twohand'].includes(m.mastery)?m.mastery:'shield',
    weapon:['sword','axe','club'].includes(m.weapon)?m.weapon:'sword',
    ice:!!m.ice,
    outfit:{outfit:outfitId,element,sex:o.sex==='f'?'f':'m',
      addon1:addons.addon1,addon2:addons.addon2,addon3:addons.addon3,
      colors:{head:col(oc.head),primary:col(oc.primary),
        secondary:col(oc.secondary),detail:col(oc.detail)}},
    tx:num(m.x,0,MAP.w-1,player.px),ty:num(m.y,0,MAP.h-1,player.py),
    dir:[0,1,2,3].includes(m.dir)?m.dir:2,moving:!!m.moving,
    lastSeen:performance.now()}; }
function onlineRoster(){
  const now=performance.now();
  const list=[{id:ONLINE.id,join:ONLINE.joinTs,self:true}];
  for(const r of ONLINE.remotes.values())
    if(now-r.lastSeen<7000) list.push({id:r.id,join:r.join,self:false});
  list.sort((a,b)=>a.join-b.join||(a.id<b.id?-1:1));
  return list; }
function onlineIsPlayer(id){
  const roster=onlineRoster();
  const i=roster.findIndex(r=>r.id===id);
  return i>=0&&i<ONLINE_MAX_PLAYERS; }
function onlineUpdateStatus(){
  const roster=onlineRoster();
  const players=Math.min(roster.length,ONLINE_MAX_PLAYERS);
  const specs=Math.max(0,roster.length-ONLINE_MAX_PLAYERS);
  ONLINE.spectator=!onlineIsPlayer(ONLINE.id);
  const txt=(ONLINE.connected?'● ':'○ ')+players+'/'+ONLINE_MAX_PLAYERS+' online'+
    (specs?' +'+specs+' esp.':'')+(ONLINE.spectator?' · espectador':'');
  if(txt!==ONLINE.lastStatus){ ONLINE.lastStatus=txt;
    const el=document.getElementById('online-status');
    if(el){ el.textContent=txt;
      el.classList.toggle('on',ONLINE.connected); }
    const room=document.getElementById('online-room-label');
    if(room) room.textContent='Sala: '+ONLINE.room+
      (ONLINE.connected?'':' (reconectando…)'); }
  return txt; }
function onlineHandleMessage(text){
  let m; try{ m=JSON.parse(text); }catch(e){ return; }
  if(!m||m.v!==1||m.id===ONLINE.id) return;
  if(m.k==='bye'){ ONLINE.remotes.delete(m.id); onlineUpdateStatus(); return; }
  if(m.k==='state'){
    const s=onlineSanitizeState(m); if(!s) return;
    const prev=ONLINE.remotes.get(s.id);
    if(prev){ Object.assign(prev,s); }
    else ONLINE.remotes.set(s.id,{...s,px:s.tx,py:s.ty,animT:Math.random()*10,
      walkPhase:0,lean:0,squash:0,faceAngle:Math.PI/2,bubble:null});
    onlineUpdateStatus(); return; }
  if(m.k==='chat'){
    const r=ONLINE.remotes.get(m.id); if(!r) return;
    if(!onlineIsPlayer(m.id)) return; // espectador não tem personagem/balão
    const txt=onlineCleanText(m.text,120); if(!txt) return;
    r.bubble={text:txt,until:performance.now()+6000}; // nova apaga a anterior
    r.lastSeen=performance.now(); } }
async function onlineSubscribeLoop(gen){
  let backoff=800;
  while(gen===ONLINE.gen){
    try{
      const url='https://pubsub.pubnub.com/v2/subscribe/demo/'+
        encodeURIComponent(onlineChannel())+'/0?tt='+ONLINE.tt+
        '&uuid='+encodeURIComponent(ONLINE.id);
      const r=await fetch(url);
      if(gen!==ONLINE.gen) return;
      if(!r.ok) throw new Error('subscribe '+r.status);
      const data=await r.json();
      if(gen!==ONLINE.gen) return;
      if(data&&data.t&&data.t.t) ONLINE.tt=String(data.t.t);
      if(!ONLINE.connected){ ONLINE.connected=true; backoff=800;
        onlineBroadcastState(); onlineUpdateStatus(); }
      const msgs=(data&&Array.isArray(data.m))?data.m:[];
      for(const m of msgs){
        if(m&&m.d) onlineHandleMessage(JSON.stringify(m.d)); }
    }catch(e){
      if(gen!==ONLINE.gen) return;
      ONLINE.connected=false; onlineUpdateStatus();
      await new Promise(res=>setTimeout(res,backoff));
      backoff=Math.min(8000,backoff*1.7);
    }
  } }
function onlineConnect(){
  ONLINE.gen++; ONLINE.tt='0'; ONLINE.connected=false;
  onlineSubscribeLoop(ONLINE.gen);
  onlineUpdateStatus(); }
function onlineJoinRoom(room){
  room=String(room||'').toLowerCase().replace(/[^a-z0-9-]/g,'').slice(0,24);
  if(room.length<4) room=onlineRand(6);
  if(ONLINE.room&&ONLINE.connected) onlineSend({v:1,k:'bye',id:ONLINE.id});
  ONLINE.room=room; ONLINE.joinTs=Date.now();
  ONLINE.remotes.clear(); ONLINE.spectator=false; ONLINE.lastStatus='';
  onlineSetRoomInUrl(room);
  ONLINE.connected=false;
  onlineConnect(); onlineUpdateStatus();
  return room; }
function onlineTick(dt){
  if(!ONLINE.started) return;
  ONLINE.sendAcc+=dt;
  if(ONLINE.connected&&ONLINE.sendAcc>=0.2){ ONLINE.sendAcc=0;
    onlineBroadcastState(); }
  const now=performance.now();
  for(const [id,r] of ONLINE.remotes){
    if(now-r.lastSeen>7000){ ONLINE.remotes.delete(id); continue; }
    const dx=r.tx-r.px, dy=r.ty-r.py, dist=Math.hypot(dx,dy);
    const k=1-Math.pow(0.0000001,dt); // interpolação suave
    if(dist>3){ r.px=r.tx; r.py=r.ty; } // teleporte longo: snap
    else { r.px+=dx*k; r.py+=dy*k; }
    r.movingNow=dist>0.03||r.moving;
    if(r.movingNow) r.walkPhase+=dt*8.5;
    r.animT+=dt;
    const targetAngle=[-Math.PI/2,0,Math.PI/2,Math.PI][r.dir]??Math.PI/2;
    let da=targetAngle-r.faceAngle;
    while(da>Math.PI)da-=Math.PI*2; while(da<-Math.PI)da+=Math.PI*2;
    r.faceAngle+=da*(1-Math.pow(0.000001,dt));
    if(r.bubble&&now>r.bubble.until) r.bubble=null; }
  if(ONLINE.bubble&&now>ONLINE.bubble.until) ONLINE.bubble=null;
  onlineUpdateStatus(); }
function onlineRemoteCreatures(){
  const out=[];
  for(const r of ONLINE.remotes.values()){
    if(!onlineIsPlayer(r.id)) continue; // só os 4 slots têm personagem
    out.push({c:{px:r.px,py:r.py,x:Math.round(r.px),y:Math.round(r.py),
      dir:r.dir,animT:r.animT,walkPhase:r.walkPhase,lean:0,squash:0,
      faceAngle:r.faceAngle,moving:!!r.movingNow,moveT:r.movingNow?1:0,
      hp:600,maxHp:600,size:1,remote:r},kind:'remote'}); }
  return out; }
function drawRemotePlayer(c,sx,sy){
  const r=c.remote; if(!r) return;
  const prevPath=path, prevOverride=outfitOverride;
  const prevMastery=KNIGHT.mastery, prevWeapon=KNIGHT.weapon,
        prevIce=KNIGHT.iceOn, prevAnim=AUTO.animT;
  try{
    path=r.path; outfitOverride={path:r.path,state:r.outfit};
    KNIGHT.mastery=r.mastery; KNIGHT.weapon=r.weapon; KNIGHT.iceOn=r.ice;
    AUTO.animT=0;
    if(r.path==='knight') drawKnight(c,sx,sy,0); else if(r.path==='paladin'&&typeof drawPaladin==='function') drawPaladin(c,sx,sy,0); else drawMage(c,sx,sy,0);
  } finally {
    path=prevPath; outfitOverride=prevOverride;
    KNIGHT.mastery=prevMastery; KNIGHT.weapon=prevWeapon;
    KNIGHT.iceOn=prevIce; AUTO.animT=prevAnim; } }
function drawSpeechBubble(cx,topY,text){
  if(!text) return;
  ctx.save();
  ctx.font='700 11px system-ui,sans-serif'; ctx.textAlign='center';
  const words=String(text).split(' '), lines=[]; let line='';
  for(const w of words){
    const test=line?line+' '+w:w;
    if(ctx.measureText(test).width>132&&line){ lines.push(line); line=w; }
    else line=test; }
  if(line)lines.push(line);
  const shown=lines.slice(0,4);
  let w=0; for(const l of shown)w=Math.max(w,ctx.measureText(l).width);
  w=Math.min(148,w+16); const h=shown.length*14+10;
  const x=Math.max(3,Math.min(VIEW_PX_W-w-3,cx-w/2)), y=Math.max(3,topY-h);
  ctx.fillStyle='rgba(255,252,240,0.94)';
  ctx.strokeStyle='rgba(60,42,18,0.85)'; ctx.lineWidth=1.2;
  ctx.beginPath();
  if(ctx.roundRect) ctx.roundRect(x,y,w,h,8); else ctx.rect(x,y,w,h);
  ctx.fill(); ctx.stroke();
  ctx.beginPath(); // rabicho do balão
  ctx.moveTo(cx-4,y+h-1); ctx.lineTo(cx+4,y+h-1); ctx.lineTo(cx,y+h+6);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle='#241809';
  shown.forEach((l,i)=>ctx.fillText(l,x+w/2,y+16+i*14));
  ctx.restore(); }
function drawOnlineLabels(camX,camY){
  const now=performance.now();
  const label=(px,py,name,bubble)=>{
    const cx=(px-camX)*TILE+16, top=(py-camY)*TILE;
    ctx.save(); ctx.font='800 10.5px system-ui,sans-serif';
    ctx.textAlign='center'; ctx.lineWidth=3;
    ctx.strokeStyle='rgba(0,0,0,0.85)';
    ctx.strokeText(name,cx,top-16);
    ctx.fillStyle='#ffe9b8'; ctx.fillText(name,cx,top-16);
    ctx.restore();
    if(bubble&&now<bubble.until) drawSpeechBubble(cx,top-24,bubble.text); };
  label(player.px,player.py,ONLINE.name,ONLINE.bubble);
  for(const r of ONLINE.remotes.values())
    if(onlineIsPlayer(r.id)) label(r.px,r.py,r.name,r.bubble); }
function onlineSay(text){
  text=onlineCleanText(text,120);
  if(!text) return false;
  if(ONLINE.spectator){
    const el=document.getElementById('msg');
    if(el) el.textContent='Sala cheia (4/4): você está como espectador.';
    return false; }
  ONLINE.bubble={text,until:performance.now()+6000}; // substitui a anterior
  onlineSend({v:1,k:'chat',id:ONLINE.id,text});
  return true; }
function setChatOpen(open){
  ONLINE.chatOpen=!!open;
  const bar=document.getElementById('chat-bar');
  if(bar&&bar.classList) bar.classList.toggle('open',ONLINE.chatOpen);
  const input=document.getElementById('chat-input');
  if(ONLINE.chatOpen&&input){ input.value='';
    setTimeout(()=>{ try{input.focus();}catch(e){} },30); }
  else if(input){ try{input.blur();}catch(e){} }
  return ONLINE.chatOpen; }
function initOnline(){
  if(ONLINE.started) return;
  ONLINE.started=true;
  ONLINE.id=onlineRand(10);
  ONLINE.name=onlineCleanText(prefs.onlineName,16)||
    ('Jogador '+onlineRand(4).toUpperCase());
  prefs.onlineName=ONLINE.name;
  const nameInput=document.getElementById('online-name');
  if(nameInput){ nameInput.value=ONLINE.name;
    nameInput.addEventListener('change',()=>{
      ONLINE.name=onlineCleanText(nameInput.value,16)||ONLINE.name;
      nameInput.value=ONLINE.name; prefs.onlineName=ONLINE.name;
      savePrefs(); onlineBroadcastState(); }); }
  const copyBtn=document.getElementById('btn-copy-room');
  if(copyBtn) copyBtn.addEventListener('click',async()=>{
    const link=onlineRoomLink();
    let ok=false;
    try{ await navigator.clipboard.writeText(link); ok=true; }catch(e){}
    const el=document.getElementById('msg');
    if(el) el.textContent=ok?'Link da sala copiado: '+ONLINE.room
      :'Link da sala: '+link;
    if(!ok){ try{ window.prompt('Copie o link da sala:',link); }catch(e){} } });
  const newBtn=document.getElementById('btn-new-room');
  if(newBtn) newBtn.addEventListener('click',()=>{
    onlineJoinRoom(onlineRand(6));
    const el=document.getElementById('msg');
    if(el) el.textContent='Nova sala: '+ONLINE.room+' — copie o link no Menu.'; });
  const joinBtn=document.getElementById('btn-join-room');
  if(joinBtn) joinBtn.addEventListener('click',()=>{
    const inp=document.getElementById('online-join-code');
    const code=inp?onlineCleanText(inp.value,24):'';
    if(code.length>=4){ onlineJoinRoom(code); setMenu(false); } });
  const chatBtn=document.getElementById('btn-chat');
  if(chatBtn) chatBtn.addEventListener('click',()=>setChatOpen(!ONLINE.chatOpen));
  const input=document.getElementById('chat-input');
  if(input){
    input.addEventListener('keydown',e=>{
      e.stopPropagation();
      if(e.key==='Enter'){ e.preventDefault();
        if(onlineSay(input.value)) setChatOpen(false); }
      else if(e.key==='Escape'){ e.preventDefault(); setChatOpen(false); } });
    input.addEventListener('keyup',e=>e.stopPropagation()); }
  const sendBtn=document.getElementById('btn-chat-send');
  if(sendBtn) sendBtn.addEventListener('click',()=>{
    if(input&&onlineSay(input.value)) setChatOpen(false); });
  const bye=()=>{ onlineSend({v:1,k:'bye',id:ONLINE.id}); };
  addEventListener('pagehide',bye);
  addEventListener('beforeunload',bye);
  onlineJoinRoom(onlineRoomFromUrl()||onlineRand(6));
}

function cinematicState(){return {time:gameTime,player,quality,armor:KNIGHT.armorT,shield,iceOn:KNIGHT.iceOn,lux:utevoT,drawWeapon:(x,y,a,len,weapon,ice)=>drawKnightWeapon(x,y,a,len,weapon,ice)};}
function render(){
  lastDrawOrder=[];
  ctx=mainCtx;
  clearFxLayers();
  const [shX,shY]=shakeOffset();
  const camX=player.px-(VIEW_W-1)/2+camLookX+shX/TILE;
  const camY=player.py-(VIEW_H-1)/2+camLookY+shY/TILE;
  ctx.fillStyle='#000';ctx.fillRect(0,0,VIEW_PX_W,VIEW_PX_H);
  const x0=Math.floor(camX)-1,x1=Math.ceil(camX)+VIEW_W,y0=Math.floor(camY)-1,y1=Math.ceil(camY)+VIEW_H;
  for(let pass=0;pass<2;pass++){
    if(pass===1&&CIN){
      CIN.refract(ctx,camX,camY,gameTime,RENDER_SCALE,quality);
      drawMagic(fxGround,()=>CIN.draw(ctx,camX,camY,cinematicState(),'ground'));
      ctx.drawImage(fxGround.canvas,0,0,VIEW_PX_W,VIEW_PX_H);
      // Ground VFX already composited before objects. Keep only the later
      // legacy ground pass here; the cinematic ground is not drawn twice.
      fxGround.ctx.clearRect(0,0,VIEW_PX_W,VIEW_PX_H);
    }
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
      if(x<0||y<0||x>=MAP.w||y>=MAP.h)continue;
      if(DAYLIGHT&&window.ForestSurface){window.ForestSurface.drawTile(ctx,MAP.terrain[y][x],x,y,(x-camX)*TILE,(y-camY)*TILE,pass);continue;}
      const cell=MAP.tiles[y][x];
      cell.forEach(([key,w,h,sx,sy],idx)=>{
        if((pass===0)!==(idx===0))return;
        drawSprite(key,(x-camX)*TILE-(w-1)*TILE-sx,(y-camY)*TILE-(h-1)*TILE-sy);
      });
      if(pass===0&&!blocked(x,y)) drawMapDetail(x,y,(x-camX)*TILE,(y-camY)*TILE);
      if(pass===1) drawWallShading(x,y,(x-camX)*TILE,(y-camY)*TILE);
    }
  }
  lastDrawOrder.push('effects');
  ICE_STATS.frameShards=0; // contagem honesta de shards do frame (chão+topo)
  drawMagic(fxGround,()=>{ // magia de chão: camada fx (bloom), composta sob as criaturas
    drawResidues(camX,camY);
    drawTileFx(camX,camY);
    drawSigils(camX,camY);
    drawLights(camX,camY);
  });
  ctx.drawImage(fxGround.canvas,0,0,VIEW_PX_W,VIEW_PX_H);
  drawAmbientGround(camX,camY); // terra/sangue com memória + anel da goteira
  validateLock();
  const creatures=[...rotworms.filter(r=>r.hp>0||r.deathT>0).map(r=>({c:r,kind:r.kind||'rot'})),...onlineRemoteCreatures(),{c:player,kind:'player'}]
    .sort((a,b)=>a.c.py-b.c.py);
  for(const {c} of creatures){
    const bobK=c===player&&c.moving?Math.abs(Math.sin(c.walkPhase*Math.PI*2)):0;
    const deathK=c.deathT>0?1-c.deathT/(c.kind==='dragon'?1.7:0.75):0;
    contactShadow((c.px-camX)*TILE+16,(c.py-camY)*TILE+29,
      (c===player?13-bobK*2.2:15*(c.size||1))*(1-deathK*0.25),
      (c===player?0.46-bobK*0.10:0.4)*(1-deathK*0.45));
  }
  for(const {c,kind} of creatures){
    const sx=(c.px-camX)*TILE, sy=(c.py-camY)*TILE;
    if(kind==='dragon'){
      // sprite real do cliente (64x64) ampliado: corpo grande, respiro e avanço
      const ph=c.moving?(Math.floor(c.walkPhase*2)%3):(Math.floor(c.animT*1.6)%3);
      const spr=MAP.sprites[`drag_${c.dir}_${ph}`];
      const lunge=c.attackAnimT>0?Math.sin((0.42-c.attackAnimT)/0.42*Math.PI)*9:0;
      const lx=Math.cos(c.faceAngle)*lunge, ly=Math.sin(c.faceAngle)*lunge*0.7;
      const hitK=c.hitT>0?c.hitT/0.28:0, sc=1.42;
      const deathK=c.hp<=0?1-Math.max(0,c.deathT)/1.7:0;
      const emergeK=c.emergeT>0?1-c.emergeT/1.15:1;
      const introK=dragonIntroT>0?1-dragonIntroT/2.2:1;
      if(spr){ const [ox,oy,ow,oh]=spr;
        const breathe=1+Math.sin(c.animT*2.3)*0.015-hitK*0.05;
        ctx.save();
        ctx.globalAlpha=Math.min(1,0.25+0.75*Math.min(emergeK,introK))*(1-deathK*0.72);
        ctx.translate(sx+16+lx,sy+32+ly+deathK*10+(1-emergeK)*22);
        ctx.rotate(deathK*0.38*(c.dir===3?-1:1));
        ctx.scale(1+deathK*0.10,(1-deathK*0.42)*breathe);
        ctx.drawImage(sheet,ox,oy,ow,oh,-ow*sc/2,-oh*sc,ow*sc,oh*sc);
        if(c.flashT>0){ ctx.globalCompositeOperation='lighter';
          ctx.globalAlpha=Math.min(0.55,c.flashT*2.4);
          ctx.drawImage(sheet,ox,oy,ow,oh,-ow*sc/2,-oh*sc,ow*sc,oh*sc); }
        ctx.restore(); }
    } else if(kind==='rot'){
      // rotworm segmentado ondulante: fatias do sprite com onda senoidal,
      // avanço ao atacar, squash ao apanhar — sem troca seca de frame
      const ph=c.moving?(Math.floor(c.walkPhase*2)%2):0;
      const spr=MAP.sprites[`rot_${c.dir}_${ph}`];
      const lunge=c.attackAnimT>0?Math.sin((0.42-c.attackAnimT)/0.42*Math.PI)*7:0;
      const recoil=hitK0(c)*4;
      const lx=Math.cos(c.faceAngle)*lunge+(c.hitDx||0)*recoil;
      const ly=Math.sin(c.faceAngle)*lunge*0.7+(c.hitDy||0)*recoil*0.6;
      const hitK=c.hitT>0?c.hitT/0.28:0;
      const deathK=c.hp<=0?1-Math.max(0,c.deathT)/0.75:0;
      const emergeK=c.emergeT>0?1-c.emergeT/0.75:1;
      const sniffK=c.sniffT>0?Math.sin(Math.min(1,c.sniffT/0.9)*Math.PI):0;
      if(spr){
        const [ox,oy,ow,oh]=spr;
        const slices=7;
        ctx.save();
        ctx.globalAlpha=(1-deathK*0.78)*Math.min(1,0.3+0.7*emergeK);
        for(let pass=0;pass<(c.flashT>0?2:1);pass++){
          if(pass===1){ ctx.globalCompositeOperation='lighter';
            ctx.globalAlpha=Math.min(0.6,c.flashT*2.6)*(1-deathK); }
          for(let si=0;si<slices;si++){
            const u=si/slices;
            const wave=Math.sin(c.animT*(c.moving?11:4.5)+u*6.2+c.animSeed%7)*(c.moving?2.6:1.3);
            const segH=oh/slices;
            const squashY=(1+c.squash-hitK*0.16)*(1-deathK*0.55)*(0.72+0.28*emergeK);
            const squashX=(1-c.squash*0.7+hitK*0.12)*(1+deathK*0.16);
            const headLift=sniffK*(1-u)*7;
            ctx.drawImage(sheet,ox,oy+si*segH,ow,segH+0.6,
              sx-32+wave+lx-(ow*squashX-ow)/2,
              sy-32+si*segH*squashY+ly+deathK*13+(1-emergeK)*17-headLift,
              ow*squashX, segH*squashY+0.6);
          }
        }
        ctx.restore();
      }
    } else if(kind==='remote'){
      drawRemotePlayer(c,sx,sy);
    } else {
      // personagem fluido: respiração idle, balanço/inclinação ao andar,
      // pose de conjuração com recuo, capa ondulando, cajado/grimório vivo
      const castK=castPoseT>0?Math.sin(Math.min(1,(0.45-castPoseT)/0.45)*Math.PI):0;
      let key;
      if(castPoseT>0.12) key=`${path}_attack_2`;
      else if(c.moving&&c.dir===2) key=`${path}_walk_${Math.floor(c.walkPhase*4)%4}`;
      else key=`${path}_dir_${c.dir}`;
      const v=VOC[key];
      const breathe=c.moving?0:Math.sin(c.animT*2.1)*1.1;
      const bob=c.moving?Math.abs(Math.sin(c.walkPhase*Math.PI*2))*2.6:0;
      const recoil=-castK*3.2;
      const drawX=sx+16+Math.cos(c.faceAngle)*recoil;
      const drawY=sy+30-bob+breathe*0.4-castK*1.6;
      if(path==='knight'){ drawKnight(c,sx+Math.cos(c.faceAngle)*recoil,sy,castK); }
      else if(path==='paladin'&&typeof drawPaladin==='function'){ drawPaladin(c,sx+Math.cos(c.faceAngle)*recoil,sy,castK); }
      else drawMage(c,sx+Math.cos(c.faceAngle)*recoil,sy,castK);
      if(false&&path!=='knight'&&v){
        ctx.save();
        ctx.translate(drawX,drawY);
        ctx.rotate(c.lean*0.10+Math.sin(c.animT*1.7)*0.008-castK*0.05);
        ctx.scale(1-c.squash*0.6,1+c.squash+(c.moving?0:Math.sin(c.animT*2.1)*0.012));
        ctx.drawImage(vocSheet,v[0],v[1],v[2],v[3],-v[2]/2,-v[3],v[2],v[3]);
        ctx.restore();
      }
      if(shield>0&&!CIN?.ready()) drawMagic(fxTop,()=>{
        if(shieldKind==='arc') drawNodeNetwork(sx+16,sy+12,0.95,performance.now()/1000,7);
        else drawOrbitShards(sx+16,sy+12,0.95,gameTime,4242); // espaço deformado orbitando
      });
    }
  }
  drawAmbientAir(camX,camY); // poeira só na luz + gota + puffs (mundo, sem bloom)
  drawMagic(fxTop,()=>{ // magia sobre as criaturas: camada fx (bloom)
    drawTorchFlamesFx(camX,camY);
    drawBeams(camX,camY);
    drawLinks(camX,camY);
    drawHexes(camX,camY);
    drawSerpents(camX,camY);
    for(const h of hands) drawHand(h,camX,camY);
    drawFlows(camX,camY);
    drawPlants(camX,camY);
    drawManifests(camX,camY);
    drawRifts(camX,camY);
    drawTrails(camX,camY);
    drawParticles(camX,camY);
    drawOrbs(camX,camY);
    drawAuras(camX,camY);
    if(CIN)CIN.draw(ctx,camX,camY,cinematicState(),'top');
    drawFlashes();
  });
  ctx.drawImage(fxTop.canvas,0,0,VIEW_PX_W,VIEW_PX_H);
  drawHollowDistortion(camX,camY); // distorce luz/fundo; HP/alvo/dano depois, intactos
  lastDrawOrder.push('flash');
  drawLighting(camX,camY); // escuridão/luz sobre mundo+magia; HP/alvo/dano depois, sem escurecer
  lastDrawOrder.push('lighting');
  // camada de leitura: HP de todos por cima de nuvens/raios/clarão
  lastDrawOrder.push('hp');
  polishStats.hpShown=0;
  for(const r of rotworms){
    if(r.hp<=0||r.kind==='dragon') continue;
    if(r!==locked&&gameTime-(r.lastHitAt??-99)>3) continue; // HP seletivo: tela limpa
    polishStats.hpShown++;
    hpBar((r.px-camX)*TILE+16,(r.py-camY)*TILE-14,r.hp/r.maxHp);
  }
  if(player.hp<player.maxHp&&gameTime-(player.lastHitAt??-99)<4)
    hpBar((player.px-camX)*TILE+16,(player.py-camY)*TILE-18,player.hp/player.maxHp);
  // Boss bar abaixo da HUD superior DOM (top:6 + 36px de HP/mana = fundo em
  // 42px CSS): topo fixo em 48px CSS, convertido pra coordenadas lógicas do
  // canvas pela escala real de exibição. Assim nunca fica atrás de
  // HP/mana/alvo/Menu em retrato ou paisagem, e continua longe do centro.
  { const d=rotworms.find(r=>r.kind==='dragon');
    if(d&&d.hp>0&&(locked===d||dragonIntroT>0||gameTime-(d.lastHitAt??-99)<5)){
      const r=bossBarRect(); lastBossBarRect=r;
      const u=r.u,bw=r.w,bx=r.x,by=r.y;
      ctx.save();
      ctx.font='700 '+(11*u)+'px system-ui,sans-serif'; ctx.textAlign='center';
      ctx.fillStyle='rgba(0,0,0,0.55)'; ctx.fillRect(bx-8*u,by,bw+16*u,25*u);
      ctx.fillStyle='#e8dcc0'; ctx.fillText('DRAGON',VIEW_PX_W/2,by+11*u);
      ctx.fillStyle='#160d08'; ctx.fillRect(bx,by+15*u,bw,5*u);
      ctx.fillStyle='#b8321f'; ctx.fillRect(bx+1*u,by+16*u,(bw-2*u)*Math.max(0,d.hp/d.maxHp),3*u);
      ctx.restore();
    } else lastBossBarRect=null; }
  validateLock();
  lastDrawOrder.push('lock');
  if(locked&&locked.hp>0){
    // Highlight estilo Tibia de navegador: bordas do sqm do mob em azul quase
    // branco, suave, acompanhando o mob. Camada UI (canvas principal): sem bloom,
    // sem cantos de mira/seta/elipse e sem preencher o quadrado.
    const tx=(locked.px-camX)*TILE, ty=(locked.py-camY)*TILE;
    const pulse=0.84+Math.sin(performance.now()/260)*0.12;
    ctx.save();
    ctx.lineJoin='round'; ctx.lineCap='round';
    // halo externo suave
    const ls=TILE*(locked.size||1), lo=(ls-TILE)/2;
    ctx.strokeStyle=`rgba(150,200,255,${0.38*pulse})`; ctx.lineWidth=5;
    ctx.strokeRect(tx-lo+1.5,ty-lo+1.5,ls-3,ls-3);
    // borda principal azul quase branco
    ctx.strokeStyle=`rgba(230,246,255,${pulse})`; ctx.lineWidth=2.2;
    ctx.strokeRect(tx-lo+1,ty-lo+1,ls-2,ls-2);
    // fio interno tênue pra dar profundidade sem acender o sqm
    ctx.strokeStyle=`rgba(170,215,255,${0.35*pulse})`; ctx.lineWidth=1;
    ctx.strokeRect(tx-lo+3.5,ty-lo+3.5,ls-7,ls-7);
    ctx.restore();
    const lx=tx+16, ly=ty+16;
    ctx.font='700 11px system-ui,sans-serif';ctx.textAlign='center';
    ctx.fillStyle='#000';ctx.fillText(locked.name+' '+Math.ceil(locked.hp),lx+1,ly-21);
    ctx.fillStyle='#eaf6ff';ctx.fillText(locked.name+' '+Math.ceil(locked.hp),lx,ly-22);
  }
  // indicador de auto-lock e números de dano: última camada, acima de qualquer efeito
  lastDrawOrder.push('damage');
  drawOnlineLabels(camX,camY); // nomes + balões de fala (só texto)
  ctx.textAlign='center';
  for(const f of floats){
    const dur=f.dur||1.1, p=Math.min(1,f.t/dur);
    const pop=1+(f.pop||0.25)*Math.max(0,1-f.t/0.16)*0.55;
    ctx.font='800 '+Math.round((f.size||11.5)*pop)+'px system-ui,sans-serif';
    ctx.globalAlpha=Math.max(0,1-p*p);
    const fx=(f.x-camX)*TILE+16, fy=(f.y-camY)*TILE-f.t*24;
    ctx.lineWidth=3; ctx.strokeStyle='rgba(0,0,0,0.82)';
    ctx.strokeText(f.text,fx,fy);
    ctx.fillStyle=f.color; ctx.fillText(f.text,fx,fy);
  }
  ctx.globalAlpha=1;
}
let _hudCache='';
function updateHud(){
  const key=Math.ceil(player.hp)+'|'+(locked?locked.name+Math.ceil(locked.hp)+cheb(locked,player):'');
  if(key===_hudCache) return; _hudCache=key;
  document.getElementById('hpbar').style.width=(player.hp/player.maxHp*100)+'%';
  document.getElementById('mpbar').style.width='100%';
  document.getElementById('hptext').textContent=`HP ${Math.ceil(player.hp)}/${player.maxHp}`;
  document.getElementById('mptext').textContent='Mana ∞ infinita';
  updateTargetInfo();
}
// ---------- SHADER DE BLOOM/GLOW (WebGL, meia resolução, fallback Canvas2D) ----------
// O shader lê APENAS a camada de magias (fxAll = fxGround+fxTop), nunca a tela
// inteira: barra de vida, indicador de alvo, dano, sprites e UI ficam fora do
// bloom, nítidos e sem halo. Se WebGL falhar, cai pra Canvas2D em meia resolução
// sobre a mesma camada de magias.
const bloomCanvas=document.getElementById('bloom');
let bloomGL=null,bloomProg=null,bloomTex=null,bloomMode='off',bloom2d=null;
function initBloom(){
  if(!bloomCanvas) return;
  try{
    const gl=bloomCanvas.getContext('webgl',{alpha:true,antialias:false,depth:false,stencil:false})
      ||bloomCanvas.getContext('experimental-webgl');
    if(!gl) throw new Error('no webgl');
    const vs=`attribute vec2 p;varying vec2 uv;
      void main(){uv=p*0.5+0.5;gl_Position=vec4(p,0.0,1.0);}`;
    const fs=`precision mediump float;varying vec2 uv;uniform sampler2D tex;
      uniform vec2 px;uniform float intensity;uniform float radius;uniform float time;
      vec3 bright(vec2 o){vec3 c=texture2D(tex,uv+o).rgb;
        float l=max(c.r,max(c.g,c.b));
        float k=smoothstep(0.74,0.99,l);
        return c*k*k*k;}
      // refração do gelo: só pixels azul-gelo (b>g>r, luminosos) ganham
      // amostras deslocadas ciano — brilho interno do cristal, sem lavar a cena
      vec3 iceCol(vec2 o){vec3 c=texture2D(tex,uv+o).rgb;
        float ice=smoothstep(0.10,0.42,c.b-c.r)*smoothstep(0.38,0.85,c.g);
        return c*ice;}
      void main(){
        vec3 b=bright(vec2(0.0))*0.16;
        b+=bright(px*vec2(radius,0.0))*0.07;
        b+=bright(px*vec2(-radius,0.0))*0.07;
        b+=bright(px*vec2(0.0,radius))*0.07;
        b+=bright(px*vec2(0.0,-radius))*0.07;
        b+=bright(px*vec2(radius,radius)*0.72)*0.045;
        b+=bright(px*vec2(-radius,radius)*0.72)*0.045;
        b+=bright(px*vec2(radius,-radius)*0.72)*0.045;
        b+=bright(px*vec2(-radius,-radius)*0.72)*0.045;
        b+=bright(px*vec2(radius*1.7,0.0))*0.022;
        b+=bright(px*vec2(-radius*1.7,0.0))*0.022;
        b+=bright(px*vec2(0.0,radius*1.7))*0.022;
        b+=bright(px*vec2(0.0,-radius*1.7))*0.022;
        float shim=sin(time*2.6+uv.y*46.0+uv.x*18.0)*0.7;
        vec3 ice=iceCol(px*vec2(2.1+shim,0.6))+iceCol(px*vec2(-2.1-shim,-0.6))
          +iceCol(px*vec2(0.8,2.0+shim*0.5));
        b+=ice*vec3(0.30,0.52,0.66)*0.16;
        b*=intensity;
        gl_FragColor=vec4(b,1.0);
      }`;
    function sh(type,src){const o=gl.createShader(type);gl.shaderSource(o,src);
      gl.compileShader(o);
      if(!gl.getShaderParameter(o,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o));
      return o;}
    bloomProg=gl.createProgram();
    gl.attachShader(bloomProg,sh(gl.VERTEX_SHADER,vs));
    gl.attachShader(bloomProg,sh(gl.FRAGMENT_SHADER,fs));
    gl.linkProgram(bloomProg);
    if(!gl.getProgramParameter(bloomProg,gl.LINK_STATUS)) throw new Error('link');
    gl.useProgram(bloomProg);
    const buf=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,buf);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
    const loc=gl.getAttribLocation(bloomProg,'p');
    gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
    bloomTex=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,bloomTex);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
    bloomGL=gl; bloomMode='webgl';
  }catch(e){
    try{ bloom2d=bloomCanvas.getContext('2d'); bloomMode=bloom2d?'canvas2d':'off'; }
    catch(e2){ bloomMode='off'; }
  }
  resizeBloom();
}
function resizeBloom(){
  if(!bloomCanvas) return;
  const scale=budget().bloomScale; // meia resolução (ou menos): shader leve no iPhone
  bloomCanvas.width=Math.max(2,Math.round(VIEW_PX_W*scale));
  bloomCanvas.height=Math.max(2,Math.round(VIEW_PX_H*scale));
  if(bloomGL) bloomGL.viewport(0,0,bloomCanvas.width,bloomCanvas.height);
}
function updateBloom(){
  if(!bloomCanvas||bloomMode==='off') return;
  const intensity=budget().bloom;
  bloomCanvas.style.display=intensity>0?'block':'none';
  if(intensity<=0) return;
  if(bloomMode==='webgl'&&bloomGL){
    const gl=bloomGL;
    gl.bindTexture(gl.TEXTURE_2D,bloomTex);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,composeMagicForBloom());
    gl.uniform1i(gl.getUniformLocation(bloomProg,'tex'),0);
    gl.uniform2f(gl.getUniformLocation(bloomProg,'px'),1/VIEW_PX_W,1/VIEW_PX_H);
    gl.uniform1f(gl.getUniformLocation(bloomProg,'intensity'),intensity*0.85);
    gl.uniform1f(gl.getUniformLocation(bloomProg,'radius'),quality==='alto'?3.5:2.5);
    gl.uniform1f(gl.getUniformLocation(bloomProg,'time'),performance.now()/1000);
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  } else if(bloomMode==='canvas2d'&&bloom2d){
    const b=bloom2d;
    b.clearRect(0,0,bloomCanvas.width,bloomCanvas.height);
    b.save();
    b.globalCompositeOperation='lighter';
    b.globalAlpha=0.20*intensity;
    try{ b.filter='blur(2px) brightness(1.12) saturate(1.25) contrast(1.1)'; }catch(e){}
    b.drawImage(composeMagicForBloom(),0,0,bloomCanvas.width,bloomCanvas.height);
    b.restore();
  }
}
function setQuality(q,fromUser=true){
  if(fromUser){ userQuality=q; prefs.quality=q; savePrefs(); }
  quality=q;
  const btn=document.getElementById('btn-quality');
  if(btn) btn.textContent='Brilho: '+(q==='alto'?'ALTO':q==='medio'?'MÉDIO':'BAIXO')+
    (fromUser?'':' (auto)');
  resizeBloom();
}
function cycleQuality(){
  setQuality(userQuality==='alto'?'medio':userQuality==='medio'?'baixo':'alto',true);
}
// degradação automática: FPS baixo reduz glow/partículas; recuperou, volta até o nível do usuário
let frameEma=16,slowFrames=0,fastFrames=0;
function autoQuality(dtMs){
  frameEma=frameEma*0.95+dtMs*0.05;
  if(frameEma>23.5){ slowFrames++; fastFrames=0; }
  else if(frameEma<17){ fastFrames++; slowFrames=0; }
  else { slowFrames=0; fastFrames=0; }
  const order=['baixo','medio','alto'];
  if(slowFrames>40&&quality!=='baixo'){
    setQuality(order[order.indexOf(quality)-1],false);
    slowFrames=0; frameEma=20;
  } else if(fastFrames>300&&order.indexOf(quality)<order.indexOf(userQuality)){
    setQuality(order[order.indexOf(quality)+1],false);
    fastFrames=0;
  }
}
initBloom();
const qualityBtn=document.getElementById('btn-quality');
if(qualityBtn) qualityBtn.addEventListener('click',cycleQuality);
const shakeBtn=document.getElementById('btn-shake');
if(shakeBtn) shakeBtn.addEventListener('click',()=>setShake(!shakeOn));
setShake(prefs.shake!==false);
const lightBtn=document.getElementById('btn-light');
if(lightBtn) lightBtn.addEventListener('click',()=>setLight(!lightOn));
setLight(prefs.light!==false);
setQuality(['alto','medio','baixo'].includes(prefs.quality)?prefs.quality:'alto',true);

let last=performance.now();
let renderErrLogged=false;
function loop(now){
  requestAnimationFrame(loop); // agenda já: erro num frame nunca congela o jogo
  const frameMs=now-last; last=now; // last sempre avança: fechar o modal não dá salto de tempo
  onlineTick(Math.min(0.05,frameMs/1000)); // presença/chat mesmo com modal aberto
  if(worldPaused) return; // Select Outfit modal: mobs/dano/cooldowns/timers congelados; preview tem loop próprio
  let dt=Math.min(0.05,frameMs/1000);
  if(hitStopT>0){ hitStopT-=dt; dt*=0.12; } // hit-stop: tempo quase para por ~40ms
  gameTime+=dt;
  if(frameMs>0&&frameMs<250) autoQuality(frameMs);
  keyboardMove();
  updateAutoAttack(dt);
  player.update(dt);
  { // lookahead: antecipa movimento/alvo, deadzone pequena, nunca cola nem foge
    let tx=Math.max(-0.75,Math.min(0.75,player.velX*0.16));
    let ty=Math.max(-0.55,Math.min(0.55,player.velY*0.13));
    if(locked&&locked.hp>0){
      tx+=Math.max(-0.45,Math.min(0.45,(locked.px-player.px)*0.07));
      ty+=Math.max(-0.35,Math.min(0.35,(locked.py-player.py)*0.06));
    }
    if(Math.abs(tx)<0.05)tx=0; if(Math.abs(ty)<0.05)ty=0;
    const k=1-Math.pow(0.002,dt); camLookX+=(tx-camLookX)*k; camLookY+=(ty-camLookY)*k;
  }
  for(const r of rotworms){updateRotworm(r,dt);r.update(dt);if(r.flashT>0)r.flashT-=dt;}
  mana=maxMana; // infinita
  cooldowns.attack=Math.max(0,cooldowns.attack-dt);
  cooldowns.healing=Math.max(0,cooldowns.healing-dt);
  cooldowns.support=Math.max(0,cooldowns.support-dt);
  castPoseT=Math.max(0,castPoseT-dt);
  if(shakeT>0) shakeT=Math.max(0,shakeT-dt);
  if(shieldT>0){shieldT-=dt; if(shieldT<=0)shield=0;}
  if(utevoT>0) utevoT=Math.max(0,utevoT-dt);
  knightTick(dt);
  for(let i=floats.length-1;i>=0;i--){floats[i].t+=dt;if(floats[i].t>(floats[i].dur||1.1))floats.splice(i,1);}
  updateVisuals(dt); updateAmbient(dt);
  try{ render(); }catch(e){ if(!renderErrLogged){renderErrLogged=true;
    if(window.console)console.warn('Erro de render isolado; jogo continua.',e);} }
  try{ updateBloom(); }catch(e){ bloomMode='off'; }
  updateHud(); updateCooldownUI();
}
updateHud();
initOnline();
requestAnimationFrame(loop);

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

// ===== EXTENSÃO 2026-12-15: STEAL/Paladin/PK/party/debug/loot/progressão/som/minimapa =====
const EXT={pk:false,deadT:0,vignette:0,loot:[],party:new Set(),partyInvites:new Set(),
  emote:null,emoteT:0,fpsTier:0,fpsEma:16,fpsSlow:0,fpsFast:0,sound:prefs.sound!==false,
  debugOpen:false,host:false,mobSeq:0,lastMobSync:0,crits:0,deaths:0,kills:0};
window.__ext=EXT;
// --- personagem salvo + progressão ---
if(!prefs.char) prefs.char={level:1,xp:0,gold:0,potions:3};
const CHAR=prefs.char;
function charSave(){ prefs.char=CHAR; savePrefs(); }
function xpNeed(l){ return 100*l; }
function gainXp(n,shared){
  CHAR.xp+=n; let up=false;
  while(CHAR.xp>=xpNeed(CHAR.level)){ CHAR.xp-=xpNeed(CHAR.level); CHAR.level++; up=true; }
  if(up){ player.maxHp=600+(CHAR.level-1)*25; player.hp=player.maxHp;
    addFloat(player.px,player.py-1.2,'LEVEL '+CHAR.level+'!','#ffd76b',{big:true});
    sfx('levelup'); }
  else addFloat(player.px,player.py-1.0,'+'+n+' XP'+(shared?' (party)':''),'#c9f28a');
  charSave(); extHud();
}
player.maxHp=600+(CHAR.level-1)*25; player.hp=Math.min(player.hp,player.maxHp);
// --- som WebAudio gerado, sem arquivos ---
let AC=null,ambTimer=null;
function audioInit(){ if(AC||!EXT.sound) return;
  try{ AC=new (window.AudioContext||window.webkitAudioContext)(); }catch(e){ return; }
  ambTimer=setInterval(()=>{ if(EXT.sound&&Math.random()<0.6) sfx('drip'); },4200); }
addEventListener('pointerdown',audioInit,{once:false});
addEventListener('keydown',audioInit);
function tone(f0,f1,dur,type,vol){ if(!AC||!EXT.sound) return;
  const t=AC.currentTime,o=AC.createOscillator(),g=AC.createGain();
  o.type=type||'sine'; o.frequency.setValueAtTime(f0,t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t+dur);
  g.gain.setValueAtTime(vol||0.08,t); g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
  o.connect(g).connect(AC.destination); o.start(t); o.stop(t+dur+0.02); }
function noiseHit(dur,vol,fc){ if(!AC||!EXT.sound) return;
  const t=AC.currentTime,len=Math.max(1,AC.sampleRate*dur|0);
  const buf=AC.createBuffer(1,len,AC.sampleRate),d=buf.getChannelData(0);
  for(let i=0;i<len;i++) d[i]=(Math.random()*2-1)*(1-i/len);
  const src=AC.createBufferSource(); src.buffer=buf;
  const f=AC.createBiquadFilter(); f.type='lowpass'; f.frequency.value=fc||900;
  const g=AC.createGain(); g.gain.value=vol||0.12;
  src.connect(f).connect(g).connect(AC.destination); src.start(t); }
function sfx(kind){ if(!AC||!EXT.sound) return;
  switch(kind){
    case 'hit': noiseHit(0.09,0.10,1200); break;
    case 'crit': noiseHit(0.14,0.16,2400); tone(880,1320,0.12,'square',0.04); break;
    case 'hurt': tone(160,70,0.18,'sawtooth',0.07); break;
    case 'death': tone(300,40,0.7,'sawtooth',0.09); break;
    case 'mobdeath': tone(220,55,0.35,'triangle',0.08); noiseHit(0.2,0.06,600); break;
    case 'heal': tone(520,880,0.35,'sine',0.06); tone(780,1170,0.3,'sine',0.04); break;
    case 'levelup': [523,659,784,1046].forEach((f,i)=>setTimeout(()=>tone(f,f,0.22,'triangle',0.07),i*110)); break;
    case 'loot': tone(990,1480,0.12,'sine',0.06); break;
    case 'potion': tone(400,700,0.25,'sine',0.06); break;
    case 'drip': tone(1400,700,0.09,'sine',0.025); break;
    case 'fire': noiseHit(0.35,0.10,700); break;
    case 'ice': tone(1600,2400,0.2,'sine',0.05); noiseHit(0.15,0.05,4000); break;
    case 'holy': tone(660,990,0.4,'sine',0.06); break;
    case 'energy': tone(1800,300,0.16,'sawtooth',0.05); break;
    case 'hollow': {
      const t=AC.currentTime;
      // Duas harmônicas em ascensão, ruptura e cauda subgrave.
      for(const [start,peak,end,vol,type] of [[185,920,55,0.044,'sawtooth'],
          [370,1850,86,0.035,'triangle'],[58,155,31,0.15,'sine']]){
        const o=AC.createOscillator(), g=AC.createGain();
        o.type=type; o.frequency.setValueAtTime(start,t);
        o.frequency.exponentialRampToValueAtTime(peak,t+0.15);
        o.frequency.exponentialRampToValueAtTime(end,t+0.39);
        g.gain.setValueAtTime(0.001,t); g.gain.exponentialRampToValueAtTime(vol,t+0.15);
        g.gain.exponentialRampToValueAtTime(0.0001,t+0.87);
        o.connect(g).connect(AC.destination); o.start(t); o.stop(t+0.9);
      }
      setTimeout(()=>noiseHit(0.36,0.15,2100),150); break;
    }
    case 'mort': tone(220,110,0.4,'triangle',0.07); break;
    case 'earth': noiseHit(0.3,0.11,350); break;
    case 'steel': noiseHit(0.12,0.09,3000); tone(2400,1800,0.08,'square',0.03); break;
    case 'arrow': noiseHit(0.08,0.06,5000); break;
  } }
EXT.sfx=sfx;
// --- Paladin ---
function castPaladin(id,opening){
  faceLocked();
  if(CIN?.current)[CIN.current.dx,CIN.current.dy]=dirVec();
  if(id==='pHeal'){ const heal=Math.min(player.maxHp-player.hp,randRange(55,85));
    player.hp+=heal; spawnAura('heal','#ffe97a',1.35);
    addFloat(player.px,player.py-0.9,'+'+heal,'#ffe97a'); sfx('heal'); return; }
  if(id==='pMas'){ const tiles=propagateTiles(squareTiles(player.x,player.y,2),player.x,player.y,2);
    addShake(opening?3.6:2.4,0.24);
    for(const [x,y] of tiles) if((x+y)%2===0 || (x===player.x&&y===player.y)){
      const d=Math.hypot(x-player.x,y-player.y);
      spawnHex(x,y,{r:d?0.63:1.35,dur:0.65,delay:d*0.085});
    }
    hitTiles(id,tiles,40,75,'#ffe97a',{kind:'holy'}); sfx('holy'); return; }
  if(id==='pHur'){ const tiles=hurTiles([1,3,5,5]);
    hitTiles(id,tiles,30,55,'#ffe97a',{kind:'holy'}); sfx('arrow'); return; }
  // exori san / divine missile: projétil sagrado no alvo travado
  const t=acquireTarget(7,true);
  sfx('arrow');
  if(t){
    if(CIN?.current)CIN.current.target=t;
    const hit=()=>{cinematicImpact({x:t.px,y:t.py}); if(t.hp>0) damageRotworm(t,randRange(45,80),'#ffe97a','holy',8);};
    if(CIN?.ready())schedulePending(id==='pSan'?0.24:0.30,hit);else hit();
  }
  else addFloat(player.px,player.py-0.9,'sem alvo','#ffe9b8');
}
function drawPaladin(c,sx,sy,castK){ // substituído pelo renderer pixel quando presente
  if(typeof drawPixelChar==='function'){ const pst=activeOutfit('paladin');
    drawPixelChar(ctx,{path:'paladin',dir:c.dir,
    x:sx+16,y:sy+30,scale:1,colors:pst.colors,outfit:pst.outfit,
    element:pst.element||'classico',
    sex:pst.sex==='f'?'f':'m',
    addon1:pst.addon1,addon2:pst.addon2,addon3:!!pst.addon3,
    extras:pst.extras||[],walkPhase:c.walkPhase,moving:c.moving,
    castK,swing:attackSwing(),emote:EXT.emote,t:gameTime}); return; }
  ctx.save(); ctx.fillStyle='#f3e5c3'; ctx.fillRect(sx+8,sy+6,16,24);
  ctx.fillStyle='#b8860b'; ctx.fillRect(sx+8,sy+6,16,5); ctx.restore(); }
// outfits paladin + extras
OUTFITS.paladin=[{id:'paladino',name:'Paladin'},{id:'cruzado',name:'Cruzado'},
  {id:'arqueiro',name:'Arqueiro Real'},
  {id:'san',name:'Paladin San',element:'san'}];
OUTFIT_DEFAULTS.paladin={outfit:'paladino',sex:'m',element:'classico',
  addon1:false,addon2:false,addon3:false,extras:[],
  colors:{head:'#3a2a16',primary:'#e8dcc0',secondary:'#b8860b',detail:'#ffe97a'}};
const EXTRA_ADDONS={knight:[], // board do Knight: sem extras (addons 1/2/3 são o visual)
  arc:[['pointyhat','Chapéu pontudo'],['orbs','Orbes orbitando'],['starcloak','Manto estrelado']],
  conj:[['mask','Máscara'],['skullstaff','Cajado caveira'],['shoulderflames','Chamas nos ombros']],
  paladin:[['halo','Halo'],['wings','Asas de luz'],['quiver','Aljava real']]};
// --- mapa maior: sala leste com porta + mobs fortes ---
(function extendMap(){
  const addW=18, oldW=MAP.w;
  const floor=[['351_3_3',1,1,0,0]], wall=[['1007_0_0',1,1,0,0]];
  for(let y=0;y<MAP.h;y++){
    let row=MAP.blocking[y];
    for(let x=0;x<addW;x++){
      const border=(x===addW-1||y===0||y===MAP.h-1);
      const door=(x===0&&y===13);
      const pillar=(x===6&&y===7)||(x===12&&y===20)||(x===9&&y===13);
      const blockedCell=border||pillar||(x===0&&!door);
      MAP.tiles[y].push(blockedCell?wall:floor);
      row+=blockedCell?'#':'.';
    }
    MAP.blocking[y]=row;
  }
  MAP.w=oldW+addW; rebuildWalkable();
  // abre a porta na parede antiga (coluna oldW-1, linha 13) se bloqueada
  if(blocked(oldW-1,13)){ const r=MAP.blocking[13].split(''); r[oldW-1]='.';
    MAP.blocking[13]=r.join(''); MAP.tiles[13][oldW-1]=floor; rebuildWalkable(); }
  const strong=[[oldW+4,6,'Dragon Lord','dragon_lord',1900,60],
    [oldW+13,21,'Behemoth','behemoth',4000,85],[oldW+13,5,'Frost Dragon','frost_dragon',1800,55]];
  for(const [x,y,name,kind,hp,melee] of strong)
    rotworms.push(new Creature(x,y,{hp,maxHp:hp,speed:1.6,name,kind,size:2,
      home:[x,y],wanderT:2,respawnT:0,aggroRange:7,meleeMax:melee,extMob:kind}));
})();
// --- mobs de debug (sprites reais) ---
const mobSheet=new Image(); if(window.MOB_SHEET_DATA_URI) mobSheet.src=window.MOB_SHEET_DATA_URI;
const MOB_DEFS={demon:{name:'Demon',hp:8200,melee:110,xp:6000,row:0},
  ferumbras:{name:'Ferumbras',hp:35000,melee:130,xp:12000,row:1},
  dragon_lord:{name:'Dragon Lord',hp:1900,melee:70,xp:2100,row:2},
  frost_dragon:{name:'Ice Dragon',hp:1800,melee:65,xp:2100,row:3},
  behemoth:{name:'Behemoth',hp:4000,melee:100,xp:2500,row:4}};
function summonMob(kind,x,y){
  const d=MOB_DEFS[kind]; if(!d) return null;
  const sx=x??Math.min(MAP.w-2,player.x+3), sy=y??player.y;
  const m=new Creature(sx,sy,{hp:d.hp,maxHp:d.hp,speed:1.7,name:d.name,kind,
    size:2,home:[sx,sy],wanderT:2,respawnT:0,aggroRange:9,meleeMax:d.melee,
    extMob:kind,summoned:true,xp:d.xp,uid:'m'+(++EXT.mobSeq)+Date.now().toString(36)});
  rotworms.push(m); sfx('hollow');
  addFloat(sx,sy-1.2,d.name+'!','#ff6b6b',{big:true});
  onlineSend({v:1,k:'summon',id:ONLINE.id,mob:kind,x:sx,y:sy,uid:m.uid});
  return m;
}
function clearSummons(){ for(let i=rotworms.length-1;i>=0;i--)
    if(rotworms[i].summoned) rotworms.splice(i,1);
  onlineSend({v:1,k:'clearsummons',id:ONLINE.id}); }
// desenha mobs ext por cima do render base (sprite real 64x64)
function drawExtMobs(camX,camY){
  for(const r of rotworms){ if(!r.extMob||r.hp<=0) continue;
    const d=MOB_DEFS[r.extMob]; if(!d||!mobSheet.complete) continue;
    const ph=r.moving?(Math.floor(r.walkPhase*2)%3):(Math.floor(r.animT*1.4)%3);
    const sx=(r.px-camX)*TILE, sy=(r.py-camY)*TILE;
    ctx.save(); if(r.flashT>0) ctx.globalAlpha=0.75;
    ctx.drawImage(mobSheet,(r.dir*3+ph)*64,d.row*64,64,64,sx-16,sy-34,64,64);
    ctx.restore();
    hpBar(sx+16,sy-38,Math.max(0,r.hp/r.maxHp)); } }
// --- loot ---
function dropLoot(r){
  const gold=randRange(5,40)*(r.kind==='dragon'?10:r.extMob?25:1);
  EXT.loot.push({x:r.x,y:r.y,kind:'gold',amount:gold});
  if(Math.random()<0.45||r.extMob) EXT.loot.push({x:r.x,y:r.y,kind:'potion',amount:1});
}
function pickupLootAt(tx,ty){
  let got=false;
  for(let i=EXT.loot.length-1;i>=0;i--){ const l=EXT.loot[i];
    if(Math.abs(l.x-tx)<=0&&Math.abs(l.y-ty)<=0){
      if(l.kind==='gold'){ CHAR.gold+=l.amount;
        addFloat(player.px,player.py-0.9,'+'+l.amount+' gold','#ffd76b'); }
      else { CHAR.potions+=1; addFloat(player.px,player.py-0.9,'+1 poção','#ff9db0'); }
      EXT.loot.splice(i,1); got=true; } }
  if(got){ sfx('loot'); charSave(); extHud(); }
  return got;
}
function usePotion(){ if(CHAR.potions<=0){ addFloat(player.px,player.py-0.9,'sem poções','#ff9db0'); return false; }
  CHAR.potions--; const heal=Math.min(player.maxHp-player.hp,180); player.hp+=heal;
  addFloat(player.px,player.py-0.9,'+'+heal+' poção','#ff9db0'); sfx('potion');
  charSave(); extHud(); updateHud(); return true; }
// --- wraps de dano/morte/feedback ---
const _damageRotworm=damageRotworm;
damageRotworm=function(r,amount,color,kind,burst,opts){
  opts=opts||{};
  let crit=false;
  if(!opts.noCrit&&r.hp>0&&Math.random()<0.12){ amount=Math.round(amount*1.6);
    crit=true; EXT.crits++; }
  const wasAlive=r.hp>0;
  _damageRotworm(r,amount,crit?'#ffd76b':color,kind,burst,{...opts,big:crit||opts.big});
  if(crit&&wasAlive){ addFloat(r.px,r.py-1.15,'CRÍTICO!','#ffd76b',{big:true}); sfx('crit'); }
  else if(wasAlive) sfx('hit');
  // sincroniza dano (host ou qualquer cliente reporta; autoridade = quem bateu)
  if(wasAlive&&ONLINE.connected&&!opts.remote)
    onlineSend({v:1,k:'mobdmg',id:ONLINE.id,uid:r.uid||(r.kind+'@'+r.home[0]+','+r.home[1]),
      amount,hp:r.hp});
  if(wasAlive&&r.hp<=0){ EXT.kills++; sfx('mobdeath'); dropLoot(r);
    const xp=r.xp||(r.kind==='dragon'?700:r.extMob?1500:40);
    gainXp(xp,false);
    for(const pid of EXT.party) onlineSend({v:1,k:'partyxp',id:ONLINE.id,to:pid,amount:Math.round(xp/2)});
    if(r.summoned){ r.respawnT=99999; }
    if(ONLINE.connected&&!opts.remote)
      onlineSend({v:1,k:'mobdead',id:ONLINE.id,uid:r.uid||(r.kind+'@'+r.home[0]+','+r.home[1])});
  }
};
const _hurtPlayer=hurtPlayer;
hurtPlayer=function(amount,src){
  if(EXT.deadT>0) return 0;
  const before=player.hp;
  const dmg=_hurtPlayer(amount,src);
  if(dmg>0){ EXT.vignette=Math.min(1,0.35+dmg/60); sfx('hurt');
    if(dmg>=35) addShake(2.2,0.25); }
  if(before-dmg<=0&&dmg>0) playerDie(src);
  return dmg;
};
function playerDie(src){
  EXT.deadT=3; EXT.deaths++; sfx('death'); addShake(3,0.4);
  player.path=[]; clearLock();
  onlineSend({v:1,k:'pkdead',id:ONLINE.id});
}
function playerRespawn(){
  player.x=21; player.y=14; player.px=21; player.py=14; player.fromX=21; player.fromY=14;
  player.hp=player.maxHp; player.path=[]; EXT.deadT=0; updateHud();
  addFloat(player.px,player.py-1,'Você retornou','#ffe9b8');
}
// --- PK ---
function setPk(on){ EXT.pk=!!on; extHud(); onlineBroadcastState();
  addFloat(player.px,player.py-1.1,EXT.pk?'PK ATIVO ☠':'PK desligado',
    EXT.pk?'#ffffff':'#cdb98f'); }
function pkAttackRemote(r){ // auto-attack/spell em jogador PK
  if(!EXT.pk||!r.pk||EXT.deadT>0) return false;
  const dmg=randRange(25,60);
  onlineSend({v:1,k:'pkhit',id:ONLINE.id,to:r.id,amount:dmg});
  addFloat(r.px,r.py-0.8,dmg,'#ffd76b'); sfx('hit'); return true;
}
// --- party ---
function partyInvite(){ // convida todos os jogadores da sala
  let n=0; for(const r of ONLINE.remotes.values()) if(onlineIsPlayer(r.id)){
    onlineSend({v:1,k:'partyinvite',id:ONLINE.id,to:r.id,name:ONLINE.name}); n++; }
  addFloat(player.px,player.py-1,n?'Convite de party enviado':'Sem jogadores na sala','#9fe8a8');
}
// --- comandos de chat: /debug /wave /dance /pk /party /som ---
const _onlineSay=onlineSay;
onlineSay=function(text){
  const t=String(text||'').trim().toLowerCase();
  if(t==='/debug'){ toggleDebugMenu(); return true; }
  if(t==='/wave'||t==='/dance'){ EXT.emote=t.slice(1); EXT.emoteT=2.2;
    onlineSend({v:1,k:'emote',id:ONLINE.id,emote:EXT.emote});
    return _onlineSay(t==='/wave'?'👋':'💃'); }
  if(t==='/pk'){ setPk(!EXT.pk); return true; }
  if(t==='/party'){ partyInvite(); return true; }
  if(t==='/som'){ EXT.sound=!EXT.sound; prefs.sound=EXT.sound; savePrefs();
    addFloat(player.px,player.py-1,EXT.sound?'Som ligado':'Som desligado','#ffe9b8');
    if(EXT.sound) audioInit(); return true; }
  return _onlineSay(text);
};
// --- mensagens online novas ---
const _onlineHandleMessage=onlineHandleMessage;
onlineHandleMessage=function(text){
  let m; try{ m=JSON.parse(text); }catch(e){ return _onlineHandleMessage(text); }
  if(!m||m.id===ONLINE.id) return _onlineHandleMessage(text);
  const r=ONLINE.remotes.get(m.id);
  switch(m.k){
    case 'emote': if(r){ r.emote=m.emote; r.emoteT=2.2; } return;
    case 'summon': if(MOB_DEFS[m.mob]&&!rotworms.some(x=>x.uid===m.uid)){
      const mm=summonMobSilent(m.mob,m.x,m.y,m.uid); } return;
    case 'clearsummons': for(let i=rotworms.length-1;i>=0;i--)
      if(rotworms[i].summoned) rotworms.splice(i,1); return;
    case 'mobdmg': { const mob=findMobByUid(m.uid);
      if(mob&&mob.hp>0){ mob.hp=Math.min(mob.hp,m.hp);
        if(mob.hp<=0) _damageRotworm(mob,0,'#ffd76b',null,4,{noCrit:true}); } } return;
    case 'mobdead': { const mob=findMobByUid(m.uid);
      if(mob&&mob.hp>0){ mob.hp=1; _damageRotworm(mob,9999,'#ffd76b',null,4,{noCrit:true});
        if(mob.summoned) mob.respawnT=99999; } } return;
    case 'pkhit': if(m.to===ONLINE.id&&EXT.pk&&EXT.deadT<=0){
      EXT.vignette=0.8; sfx('hurt');
      player.hp-=m.amount; addFloat(player.px,player.py-0.8,m.amount,'#ff6b6b');
      if(player.hp<=0) playerDie(null); updateHud(); } return;
    case 'pkdead': if(r) addFloat(r.px,r.py-1.1,'☠ morreu','#ffffff'); return;
    case 'partyinvite': if(m.to===ONLINE.id){
      EXT.party.add(m.id);
      onlineSend({v:1,k:'partyaccept',id:ONLINE.id,to:m.id});
      addFloat(player.px,player.py-1,'Party com '+(m.name||'jogador')+'!','#9fe8a8'); extHud(); } return;
    case 'partyaccept': if(m.to===ONLINE.id){ EXT.party.add(m.id); extHud(); } return;
    case 'partyxp': if(m.to===ONLINE.id) gainXp(m.amount,true); return;
  }
  return _onlineHandleMessage(text);
};
function summonMobSilent(kind,x,y,uid){
  const d=MOB_DEFS[kind]; if(!d) return null;
  const m=new Creature(x,y,{hp:d.hp,maxHp:d.hp,speed:1.7,name:d.name,kind,size:2,
    home:[x,y],wanderT:2,respawnT:0,aggroRange:9,meleeMax:d.melee,extMob:kind,
    summoned:true,xp:d.xp,uid});
  rotworms.push(m); return m;
}
function findMobByUid(uid){
  return rotworms.find(r=>(r.uid||(r.kind+'@'+r.home[0]+','+r.home[1]))===uid);
}
// estado online ganha pk/hp/extras
const _onlineLocalState=onlineLocalState;
onlineLocalState=function(){ const s=_onlineLocalState();
  s.pk=EXT.pk; s.hp=Math.ceil(player.hp); s.maxHp=player.maxHp; s.level=CHAR.level;
  s.outfit.extras=[...(outfitState(path).extras||[])];
  s.party=[...EXT.party]; return s; };
const _onlineSanitizeState=onlineSanitizeState;
onlineSanitizeState=function(m){ const s=_onlineSanitizeState(m); if(!s) return s;
  s.pk=!!m.pk; s.hp=Math.max(0,Math.min(9999,+m.hp||600));
  s.maxHp=Math.max(1,Math.min(9999,+m.maxHp||600)); s.level=+m.level||1;
  const ex=(m.outfit&&Array.isArray(m.outfit.extras))?m.outfit.extras:[];
  s.outfit.extras=ex.filter(e=>(EXTRA_ADDONS[s.path]||[]).some(([id])=>id===e));
  return s; };
// caveira PK + nome/nível nos labels
const _drawOnlineLabels=drawOnlineLabels;
drawOnlineLabels=function(camX,camY){
  _drawOnlineLabels(camX,camY);
  const skull=(px,py)=>{ const cx=(px-camX)*TILE+16, top=(py-camY)*TILE;
    ctx.save(); ctx.font='13px system-ui'; ctx.textAlign='center';
    ctx.fillText('☠',cx+26,top-15); ctx.restore(); };
  if(EXT.pk) skull(player.px,player.py);
  for(const r of ONLINE.remotes.values()) if(r.pk&&onlineIsPlayer(r.id)) skull(r.px,r.py);
};
// --- HUD extensão: gold/poção/nível/PK/FPS + debug menu (só via /debug) ---
let extHudEl=null,debugEl=null;
function extHud(){
  if(!extHudEl){ extHudEl=document.createElement('div');
    extHudEl.id='ext-hud';
    extHudEl.style.cssText='position:absolute;left:6px;top:104px;z-index:6;'+
      'display:flex;gap:5px;flex-wrap:wrap;pointer-events:auto';
    const stage=document.getElementById('stage')||document.body;
    stage.appendChild(extHudEl); }
  const btn=(id,label,fn)=>'<button id="'+id+'" style="height:30px;min-height:30px;'+
    'padding:2px 9px;font-size:11.5px;background:#2a1a0ce6;border:1px solid #8a6428;'+
    'border-radius:8px;color:#ffe9b8">'+label+'</button>';
  extHudEl.innerHTML=
    btn('ext-potion','🧪 '+CHAR.potions)+
    btn('ext-pk',EXT.pk?'☠ PK ON':'☠ PK')+
    '<span style="align-self:center;font-size:11px;font-weight:800;color:#ffd76b;'+
    'text-shadow:0 1px 2px #000">Nv '+CHAR.level+' · '+CHAR.gold+' gold'+
    (EXT.fpsTier?' · FPS eco '+EXT.fpsTier:'')+'</span>';
  const p=document.getElementById('ext-potion'); if(p)p.onclick=usePotion;
  const k=document.getElementById('ext-pk'); if(k)k.onclick=()=>setPk(!EXT.pk);
}
function toggleDebugMenu(){
  EXT.debugOpen=!EXT.debugOpen;
  if(!debugEl){ debugEl=document.createElement('div');
    debugEl.style.cssText='position:fixed;left:8px;right:8px;top:120px;z-index:70;'+
      'max-width:420px;margin:0 auto;background:#1a1008f2;border:1px solid #d9b96a;'+
      'border-radius:12px;padding:12px;color:#ffe9b8;font:700 13px system-ui';
    document.body.appendChild(debugEl); }
  debugEl.style.display=EXT.debugOpen?'block':'none';
  if(!EXT.debugOpen) return;
  debugEl.innerHTML='<div style="margin-bottom:8px">DEBUG · sumonar mob</div>'+
    Object.keys(MOB_DEFS).map(k=>'<button data-mob="'+k+'" style="display:block;'+
      'width:100%;margin:4px 0;height:38px;background:#2a1a0c;border:1px solid #8a6428;'+
      'border-radius:9px;color:#ffe9b8;font-weight:800">'+MOB_DEFS[k].name+
      ' · HP '+MOB_DEFS[k].hp+'</button>').join('')+
    '<button data-mob="__clear" style="display:block;width:100%;margin:4px 0;height:38px;'+
    'background:#3a1414;border:1px solid #a33;border-radius:9px;color:#ffd7d7;'+
    'font-weight:800">Limpar summons</button>'+
    '<button data-mob="__close" style="display:block;width:100%;margin:4px 0;height:34px;'+
    'background:transparent;border:1px solid #8a6428;border-radius:9px;color:#cdb98f">Fechar</button>';
  debugEl.querySelectorAll('button').forEach(b=>b.onclick=()=>{
    const k=b.dataset.mob;
    if(k==='__close') toggleDebugMenu();
    else if(k==='__clear') clearSummons();
    else summonMob(k); });
}
// clique em loot / jogador PK
canvas.addEventListener('pointerdown',e=>{
  const rect=canvas.getBoundingClientRect();
  const vx=(e.clientX-rect.left)/rect.width*VIEW_W;
  const vy=(e.clientY-rect.top)/rect.height*VIEW_H;
  const camX=player.px-(VIEW_W-1)/2+camLookX, camY=player.py-(VIEW_H-1)/2+camLookY;
  const tx=Math.floor(camX+vx), ty=Math.floor(camY+vy);
  if(pickupLootAt(tx,ty)) return;
  for(const r of ONLINE.remotes.values()){
    if(onlineIsPlayer(r.id)&&Math.abs(Math.round(r.px)-tx)<=0&&
       Math.abs(Math.round(r.py)-ty)<=1&&cheb({x:Math.round(r.px),y:Math.round(r.py)},player)<=7){
      // clique trava o jogador (PK dos dois = spells/auto acertam nele)
      if(typeof playerProxy==='function'){ setLock(playerProxy(r));
        player.path=[]; AUTO.ownPath=false;
        addFloat(r.px,r.py-1.1,'Alvo: '+r.name+(r.pk?' ☠':''),'#ffd76b');
        return; }
      if(pkAttackRemote(r)) return; } }
});
// --- tick/render hooks ---
const _onlineTick=onlineTick;
onlineTick=function(dt){ _onlineTick(dt); extTick(dt); };
function extTick(dt){
  if(EXT.deadT>0){ EXT.deadT-=dt; if(EXT.deadT<=0) playerRespawn(); }
  if(EXT.vignette>0) EXT.vignette=Math.max(0,EXT.vignette-dt*1.6);
  if(EXT.emoteT>0){ EXT.emoteT-=dt; if(EXT.emoteT<=0) EXT.emote=null; }
  for(const r of ONLINE.remotes.values())
    if(r.emoteT>0){ r.emoteT-=dt; if(r.emoteT<=0) r.emote=null; }
  // autopreservação FPS em degraus
  const ms=dt*1000;
  if(ms>0&&ms<250){ EXT.fpsEma=EXT.fpsEma*0.95+ms*0.05;
    if(EXT.fpsEma>24){ EXT.fpsSlow++; EXT.fpsFast=0; }
    else if(EXT.fpsEma<16.5){ EXT.fpsFast++; EXT.fpsSlow=0; }
    if(EXT.fpsSlow>35&&EXT.fpsTier<2){ EXT.fpsTier++; EXT.fpsSlow=0;
      setQuality(EXT.fpsTier===1?'medio':'baixo',false); extHud(); }
    else if(EXT.fpsFast>240&&EXT.fpsTier>0){ EXT.fpsTier--; EXT.fpsFast=0;
      setQuality(EXT.fpsTier===0?userQuality:'medio',false); extHud(); } }
  // host sincroniza mobs periodicamente (autoridade: menor join)
  const roster=onlineRoster();
  EXT.host=roster.length&&roster[0].self;
  EXT.lastMobSync+=dt;
  if(EXT.host&&ONLINE.connected&&EXT.lastMobSync>2){ EXT.lastMobSync=0;
    onlineSend({v:1,k:'mobsync',id:ONLINE.id,
      mobs:rotworms.filter(r=>r.hp>0).slice(0,24).map(r=>({
        uid:r.uid||(r.kind+'@'+r.home[0]+','+r.home[1]),
        x:+r.px.toFixed(1),y:+r.py.toFixed(1),hp:Math.ceil(r.hp)}))}); }
}
const _render=render;
render=function(){ _render(); extDraw(); };
function extDraw(){
  const camX=player.px-(VIEW_W-1)/2+camLookX, camY=player.py-(VIEW_H-1)/2+camLookY;
  drawExtMobs(camX,camY);
  // loot no chão
  for(const l of EXT.loot){ const sx=(l.x-camX)*TILE+16, sy=(l.y-camY)*TILE+22;
    ctx.save(); ctx.font='13px system-ui'; ctx.textAlign='center';
    ctx.fillText(l.kind==='gold'?'🪙':'🧪',sx,sy); ctx.restore(); }
  // emotes
  const emoteDraw=(px,py,e)=>{ if(!e)return;
    const sx=(px-camX)*TILE+16, sy=(py-camY)*TILE-34+Math.sin(gameTime*8)*3;
    ctx.save(); ctx.font='16px system-ui'; ctx.textAlign='center';
    ctx.fillText(e==='wave'?'👋':'💃',sx,sy); ctx.restore(); };
  emoteDraw(player.px,player.py,EXT.emote);
  for(const r of ONLINE.remotes.values()) emoteDraw(r.px,r.py,r.emote);
  // minimapa
  const mw=86,mh=Math.round(86*MAP.h/MAP.w),mx=VIEW_PX_W-mw-6,my=104;
  ctx.save(); ctx.globalAlpha=0.88;
  ctx.fillStyle='#120c06'; ctx.fillRect(mx-2,my-2,mw+4,mh+4);
  ctx.strokeStyle='#8a6428'; ctx.strokeRect(mx-2,my-2,mw+4,mh+4);
  const sc=mw/MAP.w;
  ctx.fillStyle='#4a3a22';
  for(let y=0;y<MAP.h;y++)for(let x=0;x<MAP.w;x++)
    if(!blocked(x,y)) ctx.fillRect(mx+x*sc,my+y*sc,Math.max(1,sc),Math.max(1,sc));
  ctx.fillStyle='#ff6b6b';
  for(const r of rotworms) if(r.hp>0) ctx.fillRect(mx+r.px*sc-1,my+r.py*sc-1,2.4,2.4);
  ctx.fillStyle='#9fe8a8';
  for(const r of ONLINE.remotes.values()) if(onlineIsPlayer(r.id))
    ctx.fillRect(mx+r.px*sc-1.5,my+r.py*sc-1.5,3,3);
  ctx.fillStyle='#ffffff';
  ctx.fillRect(mx+player.px*sc-1.5,my+player.py*sc-1.5,3,3);
  ctx.restore();
  // party HP lateral
  let py2=104;
  for(const pid of EXT.party){ const r=ONLINE.remotes.get(pid); if(!r) continue;
    ctx.save(); ctx.font='800 10px system-ui'; ctx.textAlign='left';
    ctx.fillStyle='rgba(0,0,0,0.55)'; ctx.fillRect(6,py2+18,104,20);
    ctx.fillStyle='#9fe8a8'; ctx.fillText(r.name+' Nv '+(r.level||1),10,py2+28);
    ctx.fillStyle='#160d08'; ctx.fillRect(10,py2+31,96,4);
    ctx.fillStyle='#3fae5a';
    ctx.fillRect(10,py2+31,96*Math.max(0,Math.min(1,(r.hp||600)/(r.maxHp||600))),4);
    ctx.restore(); py2+=24; }
  // vinheta de dano
  if(EXT.vignette>0){ const g=ctx.createRadialGradient(
      VIEW_PX_W/2,VIEW_PX_H/2,VIEW_PX_H*0.32,VIEW_PX_W/2,VIEW_PX_H/2,VIEW_PX_H*0.75);
    g.addColorStop(0,'rgba(180,0,0,0)');
    g.addColorStop(1,'rgba(180,0,0,'+(0.55*EXT.vignette)+')');
    ctx.fillStyle=g; ctx.fillRect(0,0,VIEW_PX_W,VIEW_PX_H); }
  // morte: escurece + contagem só pra quem morreu
  if(EXT.deadT>0){ ctx.fillStyle='rgba(0,0,0,0.72)';
    ctx.fillRect(0,0,VIEW_PX_W,VIEW_PX_H);
    ctx.save(); ctx.textAlign='center'; ctx.fillStyle='#e8dcc0';
    ctx.font='900 26px system-ui';
    ctx.fillText('Você morreu',VIEW_PX_W/2,VIEW_PX_H/2-30);
    ctx.font='900 54px system-ui'; ctx.fillStyle='#ffd76b';
    ctx.fillText(String(Math.ceil(EXT.deadT)),VIEW_PX_W/2,VIEW_PX_H/2+34);
    ctx.restore(); }
}
// mobsync handler (host autoridade)
const _omh2=onlineHandleMessage;
onlineHandleMessage=function(text){
  let m; try{ m=JSON.parse(text); }catch(e){ return _omh2(text); }
  if(m&&m.k==='mobsync'&&m.id!==ONLINE.id&&Array.isArray(m.mobs)){
    for(const s of m.mobs){ const mob=findMobByUid(s.uid);
      if(mob&&mob.hp>0){ mob.px=s.x; mob.py=s.y; mob.hp=Math.min(mob.hp,s.hp); } }
    return; }
  return _omh2(text);
};
// extras no Select Outfit: checkboxes injetados
(function injectExtras(){
  const panel=document.getElementById('outfit-panel'); if(!panel) return;
  const box=document.createElement('div'); box.id='outfit-extras';
  box.style.cssText='display:flex;gap:8px;flex-wrap:wrap;margin:6px 0';
  panel.appendChild(box);
  const refresh=()=>{ const list=EXTRA_ADDONS[path]||[];
    if(!list.length){ box.innerHTML=''; box.style.display='none'; return; }
    box.style.display='flex';
    const st=outfitState(path); if(!st.extras) st.extras=[];
    box.innerHTML='<span style="font-size:11px;font-weight:800;color:#cdb98f">ADDONS EXTRAS:</span>'+
      list.map(([id,label])=>
        '<label style="font-size:12px;color:#ffe9b8"><input type="checkbox" data-extra="'+id+'"'+
        (st.extras.includes(id)?' checked':'')+'> '+label+'</label>').join('');
    box.querySelectorAll('input').forEach(inp=>inp.onchange=()=>{
      const s=outfitState(path); if(!s.extras)s.extras=[];
      if(inp.checked&&!s.extras.includes(inp.dataset.extra))s.extras.push(inp.dataset.extra);
      if(!inp.checked)s.extras=s.extras.filter(e=>e!==inp.dataset.extra);
      savePrefs(); onlineBroadcastState(); }); };
  new MutationObserver(refresh).observe(panel,{attributes:true,attributeFilter:['style','class']});
  refresh();
})();
// botão paladin + tecla Z inclui paladin
{ const bp=document.getElementById('btn-paladin');
  if(bp) bp.addEventListener('click',()=>setPath('paladin')); }

// personagem pixel art detalhado substitui o desenho geométrico
function pixelOpts(c,sx,sy,castK,p){
  const st=activeOutfit(p);
  return {path:p,dir:c.dir,x:sx+16,y:sy+30,scale:1,colors:st.colors,
    outfit:st.outfit,element:st.element||'classico',
    sex:st.sex==='f'?'f':'m',
    addon1:st.addon1,addon2:st.addon2,addon3:!!st.addon3,extras:st.extras||[],
    walkPhase:c.walkPhase,moving:c.moving,castK:castK||0,
    swing:Math.max(0,attackSwing()),weapon:KNIGHT.weapon,
    mastery:KNIGHT.mastery,iceOn:KNIGHT.iceOn,
    emote:(c===player?EXT.emote:(c.remote&&c.remote.emote))||null,t:gameTime};
}
const _drawMageGeo=drawMage,_drawKnightGeo=drawKnight;
drawMage=function(c,sx,sy,castK){
  if(typeof drawPixelChar==='function') drawPixelChar(ctx,pixelOpts(c,sx,sy,castK,path));
  else _drawMageGeo(c,sx,sy,castK); };
drawKnight=function(c,sx,sy,castK){
  if(typeof drawPixelChar==='function') drawPixelChar(ctx,pixelOpts(c,sx,sy,castK,'knight'));
  else _drawKnightGeo(c,sx,sy,castK); };
extHud();


// ===== EXT2 2026-12-15 (parte 2): spells no PK, mobs sincronizados,
// spells dos outros (toggle), épicas de vitrine. Não regredir skins/knight/STEAL.
// Dano continua autoritativo por evento (pkhit/mobdmg/mobdead); animação
// remota é só visual (origin 'other', sem dano duplicado).
const EXT2={currentSpell:null,epicActive:null,charging:null,castSeq:0,pkSeq:0,pkSeen:new Set(),
  pkHits:0,pkReceived:0,remoteCasts:0,remoteCastsSkipped:0,
  hostId:null,snapSeq:0,lastSnapAt:-99,lastFullAt:-99,lastReqAt:-99,
  snapAcc:0,fullAcc:0,forceFull:false,gotFull:false,snapFrom:null,
  lastSeqByHost:{},proxies:new Map(),soundLog:[],epicLog:[]};
window.__ext2=EXT2;
EXT.otherSpells=prefs.otherSpells!==false;
function setOtherSpells(on){
  EXT.otherSpells=!!on; prefs.otherSpells=EXT.otherSpells; savePrefs();
  extHud();
  addFloat(player.px,player.py-1.1,
    'Spells dos outros: '+(EXT.otherSpells?'ON':'OFF'),'#ffe9b8');
  return EXT.otherSpells;
}
// --- som desenhado das épicas: carga crescente, silêncio breve, impacto+cauda
function toneAt(delay,f0,f1,dur,type,vol){
  if(!AC||!EXT.sound) return;
  const t=AC.currentTime+Math.max(0,delay),o=AC.createOscillator(),g=AC.createGain();
  o.type=type||'sine'; o.frequency.setValueAtTime(Math.max(20,f0),t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t+dur);
  g.gain.setValueAtTime(0.0001,t);
  g.gain.exponentialRampToValueAtTime(vol||0.08,t+Math.min(0.08,dur*0.3));
  g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
  o.connect(g).connect(AC.destination); o.start(t); o.stop(t+dur+0.03);
}
function noiseAt(delay,dur,vol,fc0,fc1){
  if(!AC||!EXT.sound) return;
  const t=AC.currentTime+Math.max(0,delay);
  const len=Math.max(1,AC.sampleRate*dur|0);
  const buf=AC.createBuffer(1,len,AC.sampleRate),d=buf.getChannelData(0);
  for(let i=0;i<len;i++) d[i]=(Math.random()*2-1)*(1-i/len*0.7);
  const src=AC.createBufferSource(); src.buffer=buf;
  const f=AC.createBiquadFilter(); f.type='lowpass';
  f.frequency.setValueAtTime(fc0||900,t);
  f.frequency.exponentialRampToValueAtTime(Math.max(40,fc1||fc0||900),t+dur);
  const g=AC.createGain(); g.gain.setValueAtTime(0.0001,t);
  g.gain.exponentialRampToValueAtTime(vol||0.12,t+Math.min(0.06,dur*0.25));
  g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
  src.connect(f).connect(g).connect(AC.destination); src.start(t);
}
const EPIC_SOUND={
  fire:{charge:[90,430,'sawtooth',0.05],impact:[150,38,'sawtooth',0.13],noise:[500,2400,0.16]},
  earth:{charge:[58,165,'triangle',0.09],impact:[82,34,'sine',0.16],noise:[320,120,0.15]},
  hollow:{charge:[240,42,'sine',0.11],impact:[58,24,'sine',0.17],noise:[900,90,0.10]},
  mort:{charge:[110,233,'triangle',0.08],impact:[98,49,'triangle',0.14],noise:[700,180,0.11]},
  energy:{charge:[280,1850,'sawtooth',0.045],impact:[1500,190,'sawtooth',0.09],noise:[5200,900,0.13]},
  ice:{charge:[880,2480,'sine',0.05],impact:[1900,320,'sine',0.08],noise:[6000,1400,0.12]},
  holy:{charge:[523,1046,'sine',0.06],impact:[784,784,'sine',0.09],noise:[2600,900,0.06]},
  steel:{charge:[190,760,'square',0.035],impact:[96,36,'triangle',0.16],noise:[3400,500,0.15]},
};
function epicSfx(kind,phase,delay=0){
  if(!EXT.sound) return false;
  const p=EPIC_SOUND[kind]||EPIC_SOUND.energy;
  EXT2.soundLog.push({kind,phase,at:gameTime,delay});
  if(EXT2.soundLog.length>80) EXT2.soundLog.shift();
  if(phase==='charge'){
    toneAt(delay,p.charge[0],p.charge[1],0.46,p.charge[2],p.charge[3]);
    toneAt(delay+0.1,p.charge[0]*1.5,p.charge[1]*1.5,0.36,'sine',p.charge[3]*0.6);
    noiseAt(delay,0.46,0.035,p.noise[0]*0.4,p.noise[0]);
  } else if(phase==='silence'){
    ambientSilenceT=Math.max(ambientSilenceT,0.14); // respiro antes do clímax
  } else { // impact: grave + ruído do elemento + cauda
    toneAt(delay,p.impact[0],p.impact[1],0.55,p.impact[2],p.impact[3]);
    toneAt(delay,52,30,0.7,'sine',0.14);
    noiseAt(delay,0.5,p.noise[2],p.noise[0],p.noise[1]);
    noiseAt(delay+0.18,0.65,p.noise[2]*0.45,p.noise[1],80);
    if(kind==='holy'){ toneAt(delay,659,659,0.6,'sine',0.06);
      toneAt(delay+0.07,1046,1046,0.7,'sine',0.06); }
    if(kind==='mort') toneAt(delay,104,52,0.6,'triangle',0.09);
    if(kind==='ice'||kind==='steel') toneAt(delay+0.05,2400,1700,0.3,'sine',0.04);
  }
  return true;
}
const EPIC_SPELLS={
  masFlam:{kind:'fire',name:'Fênix'},
  masTera:{kind:'earth',name:'Árvore World Bloom'},
  masHollow:{kind:'hollow',name:'Colapso'},
  masMort:{kind:'mort',name:'Sigilo'},
  vis:{kind:'energy',name:'Storm Core'},
  masFrigo:{kind:'ice',name:'Cristalização'},
  pMas:{kind:'holy',name:'Chuva de Cruzes'},
  kUlt:{kind:'steel',name:'Última Muralha'},
};
const EPIC_CHARGE=0.48;
function epicAnticipation(id){
  if(id==='pMas'||id==='kUlt') return 0;
  const p=SPELLS[id]&&SPELLS[id].path;
  return 0.26*(p==='arc'?1.45:0.62);
}
function epicChargeFx(x,y,kind){
  if(cinematicReplacing()){ addDynLight(x,y,ELEMENT_LIGHT[kind]||[255,230,190],3.6,0.85,EPIC_CHARGE+0.1,2);return; }
  const el=ELEMENTS[kind]||ELEMENTS.energy;
  const n=(quality==='alto'?16:quality==='medio'?12:9)*(isOtherFx()?1.5:1);
  for(let i=0;i<n;i++){
    const a=i/n*Math.PI*2+Math.random()*0.4, d=2.0+Math.random()*0.7;
    spawnParticle({mode:'converge',
      x:x+Math.cos(a)*d,y:y-0.35+Math.sin(a)*d*0.72,
      sx:x+Math.cos(a)*d,sy:y-0.35+Math.sin(a)*d*0.72,
      mx:x+Math.cos(a+1.15)*d*0.55,my:y-0.35+Math.sin(a+1.15)*d*0.4,
      tx:x,ty:y-0.35,t:-Math.random()*0.05,dur:EPIC_CHARGE,
      color:el.parts[i%el.parts.length],shape:el.dust,
      size:2.2+Math.random()*1.6,prio:2});
  }
  spawnLight(x,y,el.glow,1.7,EPIC_CHARGE+0.15);
  addDynLight(x,y,ELEMENT_LIGHT[kind]||[255,230,190],3.6,0.9,EPIC_CHARGE+0.1,2);
}
function epicImpactFx(x,y,kind,spellId){
  const el=ELEMENTS[kind]||ELEMENTS.energy;
  if(!cinematicReplacing()){burstParticles(x,y-0.3,el.parts,20,3.6,el.dust);
  spawnFlash(el.glow,0.5,0.3);}
  spawnLight(x,y,el.glow,2.3,0.9);
  addDynLight(x,y,ELEMENT_LIGHT[kind]||[255,230,190],4.6,1.05,0.9,2);
  if(['fire','earth','mort','hollow'].includes(kind))
    for(let i=0;i<4;i++){ const a=i/4*Math.PI*2+0.6;
      spawnResidue(Math.round(x+Math.cos(a)*2),Math.round(y+Math.sin(a)*2),kind,0.25); }
  if(kind==='holy') for(let i=0;i<5;i++){ const a=i/5*Math.PI*2;
    spawnHex(x+Math.cos(a)*1.8,y+Math.sin(a)*1.5,{r:1.15,dur:1.05}); }
  addHitStop(0.05); if(spellId==='kUlt') addShake(2.4,0.3); // MAS já treme no impacto
  EXT2.epicLog.push({spell:spellId,kind,at:gameTime,origin:effectOrigin});
  if(EXT2.epicLog.length>40) EXT2.epicLog.shift();
}
// --- jogador remoto como alvo travável (proxy vivo sobre o estado da sala)
function playerProxy(r){
  if(!r) return null;
  let p=EXT2.proxies.get(r.id);
  if(p) return p;
  p={isPlayerRemote:true,remoteId:r.id,kind:'player',size:1,emergeT:0,deathT:0,
    get remote(){ return ONLINE.remotes.get(r.id)||r; },
    get name(){ return this.remote.name||'Jogador'; },
    get x(){ return Math.round(this.remote.px); },
    get y(){ return Math.round(this.remote.py); },
    get px(){ return this.remote.px; },
    get py(){ return this.remote.py; },
    get hp(){ return this.remote.hp??600; },
    get maxHp(){ return this.remote.maxHp||600; },
    get dir(){ return this.remote.dir; },
    get pk(){ return !!this.remote.pk; },
    get flashT(){ return this.remote.flashT||0; },
    set flashT(v){ this.remote.flashT=v; },
  };
  EXT2.proxies.set(r.id,p);
  return p;
}
function pkPlayers(){
  const out=[];
  if(!EXT.pk||ONLINE.spectator) return out;
  for(const r of ONLINE.remotes.values())
    if(r.pk&&onlineIsPlayer(r.id)&&(r.hp??600)>0) out.push(playerProxy(r));
  return out;
}
function isPkTarget(t){
  return !!(t&&t.isPlayerRemote&&EXT.pk&&t.pk&&t.hp>0&&onlineIsPlayer(t.remoteId));
}
function nearestTargetAny(range,needLos){
  let target=null,best=1e9;
  for(const r of [...aliveMobs(),...pkPlayers()]){
    const d=cheb(r,player);
    if(d<=range&&d<best&&(!needLos||!lineBlocked(player.x,player.y,r.x,r.y))){
      best=d; target=r; }
  }
  return target;
}
const _validateLock=validateLock;
validateLock=function(){
  if(locked&&locked.isPlayerRemote){
    const r=ONLINE.remotes.get(locked.remoteId);
    if(!r||!onlineIsPlayer(r.id)||(r.hp??600)<=0){
      locked=nearestTargetAny(7,false); updateTargetInfo();
    }
    return;
  }
  if(locked&&locked.hp<=0){
    locked=nearestTargetAny(7,false); updateTargetInfo();
  }
};
cycleTarget=function(){
  const alive=[...aliveMobs(),...pkPlayers()]
    .sort((a,b)=>cheb(a,player)-cheb(b,player));
  if(!alive.length){ setLock(null); return; }
  const i=alive.indexOf(locked);
  setLock(alive[(i+1)%alive.length]);
};
acquireTarget=function(range,needLos=true){
  validateLock();
  // jogador PK travado mantém o lock mesmo um pouco fora do alcance:
  // exori persegue ele em vez de roubar o lock p/ um mob próximo
  const lockRange=locked&&locked.isPlayerRemote?range+3:range;
  if(locked&&(!locked.isPlayerRemote||isPkTarget(locked))&&
     cheb(locked,player)<=lockRange&&
     (!needLos||!lineBlocked(player.x,player.y,locked.x,locked.y)))
    return locked;
  const near=nearestTargetAny(range,needLos);
  if(near){ if(near!==locked) setLock(near,false); return near; }
  return null;
};
updateTargetInfo=function(){
  const el=document.getElementById('target-info'); if(!el) return;
  const txt=locked&&locked.hp>0
    ? locked.name+(locked.isPlayerRemote?(locked.pk?' ☠':''):'')+
      ' · HP '+Math.max(0,Math.ceil(locked.hp))+'/'+locked.maxHp+
      ' · '+cheb(locked,player)+' sqm'
    : 'Sem alvo travado';
  if(el.textContent!==txt) el.textContent=txt;
};
const _updateAutoAttack=updateAutoAttack;
updateAutoAttack=function(dt){
  if(EXT.deadT>0) return;
  if(locked&&locked.isPlayerRemote&&!isPkTarget(locked)) return; // sem PK dos dois: não persegue
  _updateAutoAttack(dt);
};
// --- dano de spell em jogador PK (sincronizado por pkhit, feedback local)
function pkMul(id){
  if(!id) return 0.6;
  const s=SPELLS[id]; if(!s) return 0.6;
  if(s.group==='healing'||s.group==='support') return 0;
  let m=s.cat==='mas'?0.42:s.cat==='hur'?0.5:0.55;
  if(id==='granFrigo'||id==='hollowBoom') m=0.55;
  if(id==='mortRain') m=0.5;
  if(id==='kUlt') m=0.45;
  if(EXT2.epicActive===id) m*=1.35; // épica dói mais, sem apagar (HP 600)
  return m;
}
function pkSpellHit(r,amount,opts={}){
  if(!r||!EXT.pk||!r.pk||ONLINE.spectator||EXT.deadT>0) return 0;
  if(!onlineIsPlayer(r.id)||(r.hp??600)<=0) return 0;
  amount=Math.max(1,Math.min(175,Math.round(amount)));
  let crit=false;
  if(!opts.noCrit&&Math.random()<0.10){
    amount=Math.min(190,Math.round(amount*1.5)); crit=true; }
  EXT2.pkHits++;
  const hitMsg={v:1,k:'pkhit',id:ONLINE.id,to:r.id,amount,seq:++EXT2.pkSeq,
    spell:opts.spell||EXT2.currentSpell||'',kind:opts.kind||'',
    epic:!!opts.epic||EXT2.epicActive===(opts.spell||EXT2.currentSpell)};
  onlineSend(hitMsg); onlineSend(hitMsg); // relay demo perde msg: reenvio c/ dedupe por seq
  addFloat(r.px,r.py-0.85,amount,crit?'#ffd76b':'#ffb347',{big:crit||amount>=70});
  if(crit) addFloat(r.px,r.py-1.2,'CRÍTICO!','#ffd76b',{big:true});
  r.flashT=0.25;
  const el=ELEMENTS[opts.kind];
  burstParticles(r.px,r.py-0.3,el?el.parts:['#ffd76b','#ffffff'],7,2.0,
    el?el.dust:'mote');
  sfx(crit?'crit':'hit');
  return amount;
}
function pkAreaHit(tiles,a,b,opts={}){
  if(isOtherFx()||!EXT.pk) return 0;
  const set=new Set(tiles.map(([x,y])=>x+','+y)); let hits=0;
  for(const r of ONLINE.remotes.values()){
    if(!r.pk||!onlineIsPlayer(r.id)||(r.hp??600)<=0) continue;
    const tx=Math.round(r.px),ty=Math.round(r.py);
    if(!set.has(tx+','+ty)) continue;
    if(opts.skipCaster&&tx===player.x&&ty===player.y) continue;
    const amount=randRange(a,b)*pkMul(EXT2.currentSpell);
    if(pkSpellHit(r,amount,{kind:opts.kind})) hits++;
  }
  return hits;
}
const _hitTiles=hitTiles;
hitTiles=function(id,tiles,a,b,color,opts={}){
  if(isOtherFx()){cinematicImpact({tiles});return 0;} // visual remoto sem dano duplicado
  const prev=EXT2.currentSpell; EXT2.currentSpell=id;
  try{
    const hits=_hitTiles(id,tiles,a,b,color,opts);
    return hits+pkAreaHit(tiles,a,b,opts);
  } finally { EXT2.currentSpell=prev; }
};
const _knightHitTiles=knightHitTiles;
knightHitTiles=function(tiles,a,b,opts={}){
  if(isOtherFx()){cinematicImpact({tiles});return 0;}
  const hits=_knightHitTiles(tiles,a,b,opts);
  return hits+pkAreaHit(tiles,a,b,{kind:KNIGHT.iceOn?'ice':'steel'});
};
const _damageRotwormExt=damageRotworm;
damageRotworm=function(r,amount,color,kind,burst,opts){
  if(!r||r.isFakeTarget) return 0;
  if(r.isPlayerRemote){
    if(isOtherFx()) return 0;
    return pkSpellHit(r.remote,amount*pkMul(EXT2.currentSpell),
      {kind:kind||'',spell:EXT2.currentSpell});
  }
  if(isOtherFx()) return 0;
  return _damageRotwormExt(r,amount,color,kind,burst,opts);
};
const _knightDamage=knightDamage;
knightDamage=function(r,phys,opts={}){
  if(!r||r.isFakeTarget||isOtherFx()) return 0;
  if(r.isPlayerRemote){
    const sb=shieldingBonuses();
    let p=phys*(opts.spell?sb.spellMul:1);
    if(KNIGHT.weapon==='sword'&&Math.random()<sb.critChance) p*=sb.critMul;
    if(KNIGHT.iceOn) p*=1+sb.icePct;
    const dealt=pkSpellHit(r.remote,p*pkMul(EXT2.currentSpell),
      {kind:KNIGHT.iceOn?'ice':'steel',spell:EXT2.currentSpell});
    if(dealt&&opts.slow) addFloat(r.px,r.py-1.1,'lentidão','#bdeaff');
    return dealt;
  }
  return _knightDamage(r,phys,opts);
};
// captura spell/épica em impactos atrasados e orbes (exori persegue o lock)
const _schedulePending=schedulePending;
schedulePending=function(t,fn){
  const spell=EXT2.currentSpell, epic=EXT2.epicActive, cinematic=CIN?.current;
  _schedulePending(t,()=>{
    const ps=EXT2.currentSpell, pe=EXT2.epicActive;
    EXT2.currentSpell=spell; EXT2.epicActive=epic;
    try{ return cinematicScope(cinematic,fn); } finally { EXT2.currentSpell=ps; EXT2.epicActive=pe; }
  });
};
const _spawnOrb=spawnOrb;
spawnOrb=function(cfg){
  const orb=_spawnOrb(cfg);
  orb.casterX=player.px; orb.casterY=player.py; orb.casterDir=player.dir;
  orb.spellId=EXT2.currentSpell;
  const cinematic=CIN?.current;
  if(cinematic){cinematic.orb=orb;orb.cinematic=true;cinematic.target=orb.target;}
  if(cfg.onHit){
    const orig=cfg.onHit, spell=EXT2.currentSpell, epic=EXT2.epicActive;
    orb.onHit=(hx,hy)=>{
      const ps=EXT2.currentSpell, pe=EXT2.epicActive;
      EXT2.currentSpell=spell; EXT2.epicActive=epic;
      try{ return cinematicScope(cinematic,()=>orig(hx,hy)); } finally { EXT2.currentSpell=ps; EXT2.epicActive=pe; }
    };
  }
  return orb;
};
const _orbHoverPos=orbHoverPos;
orbHoverPos=function(orb){
  if(orb.origin==='other'&&orb.casterX!==undefined){
    const d=DIRS[DIR_NAMES[orb.casterDir??2]];
    return [orb.casterX+d[0]*0.55-d[1]*0.5*orb.side,
            orb.casterY-0.75+d[1]*0.4+d[0]*0.5*orb.side];
  }
  return _orbHoverPos(orb);
};
// --- cast: broadcast + épica (carga -> silêncio -> cast) + hooks knight
const _gameCastSpell=castSpell;
const _castSpell=function(id,opts={}){
  if(CIN?.current||!CIN||!SPELLS[id])return _gameCastSpell(id,opts);
  const sp=SPELLS[id];
  if(worldPaused||KNIGHT.ultT>0||(exhaustionOn&&(cooldowns[sp.group]>0||(spellCds[id]||0)>0)))return _gameCastSpell(id,opts);
  return cinematicScope(cinematicStart(id,{origin:opts.origin||effectOrigin}),()=>_gameCastSpell(id,opts));
};
function castTargetInfo(){
  if(locked&&locked.isPlayerRemote)
    return {tp:locked.remoteId,tx:locked.x,ty:locked.y};
  if(locked&&locked.hp>0)
    return {tu:locked.uid||(locked.kind+'@'+locked.home[0]+','+locked.home[1]),
      tx:locked.x,ty:locked.y};
  const d=dirVec();
  return {tx:player.x+d[0]*3,ty:player.y+d[1]*3};
}
function doSelfCast(id,epic){
  EXT2.currentSpell=id; EXT2.epicActive=epic?id:null;
  try{ _castSpell(id); } finally { EXT2.currentSpell=null; EXT2.epicActive=null; }
  if(id==='kEnchant') onlineBroadcastState();
  if(id==='kChains'&&EXT.pk){ // correntes também prendem jogador PK na área
    const tiles=propagateTiles(squareTiles(player.x,player.y,4),player.x,player.y,4);
    const set=new Set(tiles.map(([x,y])=>x+','+y));
    for(const p of pkPlayers()) if(set.has(p.x+','+p.y)){
      spawnManifest('iceChains',p.px,p.py-0.2,{dur:2.6,scale:1});
      EXT2.currentSpell=id;
      knightDamage(p,randRange(30,50),{slow:[0.35,3.5],spell:true});
      EXT2.currentSpell=null;
    }
  }
  if(id==='kThrow'&&locked&&isPkTarget(locked)&&cheb(locked,player)<=7){
    const p=locked; EXT2.currentSpell=id;
    schedulePending(0.2,()=>{ if(isPkTarget(p)){
      spawnManifest('slashArc',p.px,p.py-0.25,{dur:0.35,scale:0.9});
      knightDamage(p,randRange(90,130),{big:true,spell:true}); } });
    schedulePending(0.78,()=>{ if(isPkTarget(p))
      knightDamage(p,randRange(54,78),{spell:true}); });
    EXT2.currentSpell=null;
  }
  if(id==='pMas'){ // chuva de cruzes legível mesmo fora da abertura épica
    spawnManifest('harmonicRing',player.px,player.py,{dur:1.1,scale:1.3});
  }
}
castSpell=function(id,opts={}){
  if(opts.origin||isOtherFx()) return _castSpell(id,opts);
  const s=SPELLS[id]; if(!s) return _castSpell(id,opts);
  if(worldPaused||KNIGHT.ultT>0||EXT.deadT>0) return;
  if(ONLINE.spectator){
    addFloat(player.px,player.py-1,'Espectador não conjura','#cdb98f'); return; }
  if(exhaustionOn&&(cooldowns[s.group]>0||(spellCds[id]||0)>0)) return;
  if(EXT2.charging===id)return;
  const cinematic=cinematicStart(id);
  return cinematicScope(cinematic,()=>{
  if(CIN?.ready()&&cinematic?.kind==='hollow'&&(!EPIC_SPELLS[id]||(lastCast.id===id&&gameTime-lastCast.at<1))){
    epicSfx('hollow','charge'); schedulePending(.16,()=>epicSfx('hollow','impact'));
  }
  const opening=!(lastCast.id===id&&gameTime-lastCast.at<1.0);
  const epic=!!(EPIC_SPELLS[id]&&opening);
  if(ONLINE.connected&&!ONLINE.spectator){
    const t=castTargetInfo();
    const castMsg={v:1,k:'cast',id:ONLINE.id,seq:++EXT2.castSeq,spell:id,
      x:+player.px.toFixed(2),y:+player.py.toFixed(2),dir:player.dir,
      path,opening:opening?1:0,epic:epic?1:0,...t};
    onlineSend(castMsg); onlineSend(castMsg); // dedupe por seq no receptor
  }
  if(epic&&id!=='kUlt'){
    if(EXT2.charging===id) return;
    EXT2.charging=id;
    const kind=EPIC_SPELLS[id].kind, cx=player.px, cy=player.py;
    epicChargeFx(cx,cy,kind); epicSfx(kind,'charge');
    addFloat(cx,cy-1.25,EPIC_SPELLS[id].name+'…','#ffffff',{big:true});
    schedulePending(EPIC_CHARGE-0.09,()=>epicSfx(kind,'silence'));
    schedulePending(EPIC_CHARGE,()=>{
      EXT2.charging=null;
      if(EXT.deadT>0) return;
      doSelfCast(id,true);
    });
    schedulePending(EPIC_CHARGE+epicAnticipation(id),()=>{
      epicImpactFx(cx,cy,kind,id); epicSfx(kind,'impact');
    });
    return;
  }
  if(epic&&id==='kUlt'){ // carga durante a estátua; explosão é o clímax
    epicSfx('steel','charge');
    schedulePending(2.82,()=>epicSfx('steel','silence'));
  }
  doSelfCast(id,epic);
  });
};
const _knightExplodeUlt=knightExplodeUlt;
knightExplodeUlt=function(){
  const cx=player.px, cy=player.py;
  EXT2.currentSpell='kUlt'; EXT2.epicActive='kUlt';
  const record=CIN?.events.slice().reverse().find(e=>e.id==='kUlt'&&e.origin==='self');
  try{ cinematicScope(record,()=>_knightExplodeUlt()); } finally { EXT2.currentSpell=null; EXT2.epicActive=null; }
  epicImpactFx(cx,cy,KNIGHT.iceOn?'ice':'steel','kUlt');
  epicSfx(KNIGHT.iceOn?'ice':'steel','impact');
};
// --- animação das spells dos outros (toggle; dano segue por evento)
function remoteTargetObj(m){
  if(m.tp){
    if(m.tp===ONLINE.id)
      return {isFakeTarget:true,name:ONLINE.name,x:player.x,y:player.y,
        px:player.px,py:player.py,hp:Math.max(1,player.hp),maxHp:player.maxHp,size:1};
    const r=ONLINE.remotes.get(m.tp);
    if(r) return playerProxy(r);
  }
  if(m.tu){ const mob=findMobByUid(m.tu); if(mob) return mob; }
  if(Number.isFinite(m.tx)&&Number.isFinite(m.ty))
    return {isFakeTarget:true,name:'',x:Math.round(m.tx),y:Math.round(m.ty),
      px:m.tx,py:m.ty,hp:9999,maxHp:9999,size:1};
  return null;
}
function doRemoteCast(m,r,epic){
  const s=SPELLS[m.spell]; if(!s) return false;
  const cx=Number.isFinite(m.x)&&Math.abs(m.x-r.px)<8?m.x:r.px;
  const cy=Number.isFinite(m.y)&&Math.abs(m.y-r.py)<8?m.y:r.py;
  const SPELL_KIND={visStrike:'energy',visHur:'energy',visLux:'energy',vis:'energy',
    utamoVis:'energy',frigo:'ice',frigoHur:'ice',granFrigo:'ice',masFrigo:'ice',
    tera:'earth',masTera:'earth',san:'holy',exura:'holy',utevoLux:'holy',
    flam:'fire',flamHur:'fire',masFlam:'fire',hollow:'hollow',hollowHur:'hollow',
    hollowBoom:'hollow',masHollow:'hollow',utamo:'hollow',mort:'mort',
    mortHur:'mort',mortRain:'mort',masMort:'mort',pSan:'holy',pDivine:'holy',
    pHur:'holy',pMas:'holy',pHeal:'holy'};
  const kind=(EPIC_SPELLS[m.spell]||{}).kind||SPELL_KIND[m.spell]||
    (m.spell&&m.spell[0]==='k'?'ice':'energy');
  // suporte/cura: só visual no caster remoto, nunca mexe no estado local
  if(s.group==='healing'||s.group==='support'){
    if(CIN?.ready()&&CIN.current){sfx(s.group==='healing'?'heal':kind==='ice'?'ice':kind);return true;}
    withEffectOrigin('other',()=>{
      const el=ELEMENTS[s.group==='healing'?'holy':kind]||ELEMENTS.holy;
      burstParticles(cx,cy-0.3,el.parts,12,1.8,el.dust);
      spawnLight(cx,cy,el.glow,1.4,0.7);
      if(m.spell==='exura'||m.spell==='pHeal'||m.spell==='kExura')
        spawnHex(cx,cy-0.25,{r:1.2,dur:1.0});
      if(m.spell==='kArmor') spawnManifest('icePlate',cx,cy-0.2,{dur:1.1});
      if(m.spell==='kMarch') for(let i=0;i<3;i++)
        spawnManifest('frostTrail',cx,cy+0.28,{dur:1.0,scale:1,delay:i*0.06});
    });
    sfx(s.group==='healing'?'heal':kind==='ice'?'ice':kind);
    return true;
  }
  const saved={x:player.x,y:player.y,px:player.px,py:player.py,dir:player.dir,
    path,locked,cd:{...cooldowns},scd:{...spellCds},last:{...lastCast},
    support:supportScale,shield,shieldT,utevoT,hp:player.hp,pose:castPoseT,
    manual:AUTO.manualT,mastery:KNIGHT.mastery,weapon:KNIGHT.weapon,
    ice:KNIGHT.iceOn,ultT:KNIGHT.ultT,armorT:KNIGHT.armorT,dash:KNIGHT.dash};
  try{
    player.x=Math.round(cx); player.y=Math.round(cy);
    player.px=cx; player.py=cy; player.dir=[0,1,2,3].includes(m.dir)?m.dir:r.dir;
    path=['arc','conj','knight','paladin'].includes(m.path)?m.path:r.path;
    KNIGHT.mastery=r.mastery||KNIGHT.mastery;
    KNIGHT.weapon=r.weapon||KNIGHT.weapon;
    KNIGHT.iceOn=!!r.ice;
    locked=remoteTargetObj(m);
    cooldowns.attack=0; cooldowns.healing=0; cooldowns.support=0;
    for(const k of Object.keys(spellCds)) spellCds[k]=0;
    lastCast={id:null,at:-99,streak:0}; // abertura remota não vira spam local
    EXT2.currentSpell=m.spell; EXT2.epicActive=epic?m.spell:null;
    withEffectOrigin('other',()=>_castSpell(m.spell));
    if(m.spell==='pMas') withEffectOrigin('other',()=>{
      spawnManifest('harmonicRing',cx,cy,{dur:1.1,scale:1.3});
    });
    if(m.spell==='kUlt'){ // estátua remota já desenhada; explosão visual em 3s
      const ux=cx,uy=cy;
      withEffectOrigin('other',()=>schedulePending(3,()=>{
        spawnManifest('wallBlast',ux,uy-0.2,{dur:1.05,scale:2.2});
        epicImpactFx(ux,uy,KNIGHT.iceOn?'ice':'steel','kUlt');
        epicSfx(KNIGHT.iceOn?'ice':'steel','impact');
      }));
    }
  } finally {
    player.x=saved.x; player.y=saved.y; player.px=saved.px; player.py=saved.py;
    player.dir=saved.dir; path=saved.path; locked=saved.locked;
    Object.assign(cooldowns,saved.cd);
    for(const k of Object.keys(spellCds)) delete spellCds[k];
    Object.assign(spellCds,saved.scd);
    lastCast=saved.last; supportScale=saved.support;
    shield=saved.shield; shieldT=saved.shieldT; utevoT=saved.utevoT;
    player.hp=saved.hp; castPoseT=saved.pose; AUTO.manualT=saved.manual;
    KNIGHT.mastery=saved.mastery; KNIGHT.weapon=saved.weapon;
    KNIGHT.iceOn=saved.ice; KNIGHT.ultT=saved.ultT;
    KNIGHT.armorT=saved.armorT; KNIGHT.dash=saved.dash;
    EXT2.currentSpell=null; EXT2.epicActive=null;
  }
  return true;
}
function renderRemoteCast(m,r){
  if(!EXT.otherSpells){ EXT2.remoteCastsSkipped++; return false; }
  if(!SPELLS[m.spell]||!r) return false;
  EXT2.remoteCasts++;
  const direction=DIRS[DIR_NAMES[m.dir??r.dir??2]]||[0,1];
  const cinematic=cinematicStart(m.spell,{origin:'other',actor:r,x:m.x??r.px,y:m.y??r.py,
    dx:direction[0],dy:direction[1],target:remoteTargetObj(m),tx:m.tx,ty:m.ty,
    ice:!!r.ice,weapon:r.weapon||'sword'});
  return cinematicScope(cinematic,()=>{
  const epic=!!(m.epic&&EPIC_SPELLS[m.spell]);
  if(epic&&m.spell!=='kUlt'){
    const kind=EPIC_SPELLS[m.spell].kind;
    const cx=Number.isFinite(m.x)?m.x:r.px, cy=Number.isFinite(m.y)?m.y:r.py;
    withEffectOrigin('other',()=>epicChargeFx(cx,cy,kind));
    epicSfx(kind,'charge');
    addFloat(cx,cy-1.25,EPIC_SPELLS[m.spell].name+'…','#ffffff',{big:true});
    schedulePending(EPIC_CHARGE-0.09,()=>epicSfx(kind,'silence'));
    schedulePending(EPIC_CHARGE,()=>doRemoteCast(m,r,true));
    withEffectOrigin('other',()=>schedulePending(
      EPIC_CHARGE+epicAnticipation(m.spell),()=>{
        epicImpactFx(cx,cy,kind,m.spell); epicSfx(kind,'impact');
      }));
    return true;
  }
  if(epic&&m.spell==='kUlt') epicSfx('steel','charge');
  return doRemoteCast(m,r,epic);
  });
}
// --- mobs sincronizados: host = menor join entre jogadores; snapshot
// compacto frequente + full periódico/sob pedido; não-host interpola.
function ensureMobNet(r){
  if(r.netX===undefined){
    r.netX=r.px; r.netY=r.py; r.netVx=0; r.netVy=0; r.netMoving=false;
    try{ Object.defineProperty(r,'moving',
      {get(){ return this.moveT>0||!!this.netMoving; },configurable:true}); }
    catch(e){}
  }
  return r;
}
rotworms.forEach((r,i)=>{
  if(!r.uid) r.uid='f'+i+'-'+r.kind+'@'+r.home[0]+','+r.home[1];
  ensureMobNet(r);
});
function mobUid(r){ return r.uid||(r.kind+'@'+r.home[0]+','+r.home[1]); }
function electedHostId(){
  const now=performance.now();
  const list=[{id:ONLINE.id,join:ONLINE.joinTs,self:true}];
  for(const r of ONLINE.remotes.values())
    if(now-r.lastSeen<3500) list.push({id:r.id,join:r.join,self:false});
  list.sort((a,b)=>a.join-b.join||(a.id<b.id?-1:1));
  const players=list.slice(0,ONLINE_MAX_PLAYERS);
  return players.length?players[0].id:null;
}
function isMobHost(){ return electedHostId()===ONLINE.id&&!ONLINE.spectator; }
function onlineWithOthers(){
  return ONLINE.connected&&onlineRoster().length>1;
}
function mobSnapshotMsg(){
  return {v:1,k:'mobsync2',id:ONLINE.id,seq:++EXT2.snapSeq,
    m:rotworms.map(r=>[mobUid(r),r.x,r.y,r.dir,Math.ceil(Math.max(0,r.hp)),
      (r.hp>0?1:0)|(r.summoned?2:0)|(r.emergeT>0?4:0)|
      ((r.moving||r.path.length)?8:0),
      +(r.respawnT||0).toFixed(1),
      +r.px.toFixed(2),+r.py.toFixed(2)])};
}
function mobFullMsg(){
  return {v:1,k:'mobfull',id:ONLINE.id,seq:++EXT2.snapSeq,
    m:rotworms.map(r=>({u:mobUid(r),k:r.kind,e:r.extMob||'',
      s:r.summoned?1:0,x:r.x,y:r.y,px:+r.px.toFixed(2),py:+r.py.toFixed(2),
      d:r.dir,hp:Math.ceil(Math.max(0,r.hp)),mh:r.maxHp,home:r.home,
      rt:+(r.respawnT||0).toFixed(1),dt:+(r.deathT||0).toFixed(2),
      em:+(r.emergeT||0).toFixed(2),sz:r.size||1,sp:r.speed,
      me:r.meleeMax||0,xp:r.xp||0,name:r.name}))};
}
function acceptSnapshotFrom(senderId){
  if(senderId===electedHostId()) return true;
  return gameTime-EXT2.lastSnapAt>2.5; // host eleito sumiu: aceita o próximo
}
function seqOk(senderId,seq){
  if(!Number.isFinite(seq)) return true;
  const last=EXT2.lastSeqByHost[senderId]||0;
  if(seq<=last) return false;
  EXT2.lastSeqByHost[senderId]=seq;
  return true;
}
function applyMobEntry(uid,x,y,dir,hp,flags,respawnT,px,py,authoritativeHp){
  const r=findMobByUid(uid); if(!r) return null;
  ensureMobNet(r);
  const dtSnap=Math.max(0.05,Math.min(1,gameTime-EXT2.lastSnapAt||0.25));
  const jump=Math.hypot(px-r.netX,py-r.netY);
  const vmax=(r.speed||2)*1.25;
  if(jump>1.6){ r.netVx=0; r.netVy=0; r.px=px; r.py=py; } // teleporte/respawn: sem extrapolar
  else {
    r.netVx=Math.max(-vmax,Math.min(vmax,(px-r.netX)/dtSnap));
    r.netVy=Math.max(-vmax,Math.min(vmax,(py-r.netY)/dtSnap));
  }
  r.netX=px; r.netY=py; r.x=x; r.y=y; r.dir=dir;
  r.netMoving=!!(flags&8);
  if(Math.hypot(px-r.px,py-r.py)>3){ r.px=px; r.py=py; }
  const alive=!!(flags&1);
  if(alive){
    if(r.hp<=0){ // respawn do host: revive no lugar certo, sem duplicar
      r.hp=hp; r.px=px; r.py=py; r.deathT=0; r.path=[]; r.moveT=0;
      r.emergeT=(flags&4)?0.75:0; r.lastHitAt=-99;
    } else {
      r.hp=authoritativeHp&&gameTime-r.lastHitAt>0.9?hp:Math.min(r.hp,hp);
      if(flags&4) r.emergeT=Math.max(r.emergeT||0,0.3);
    }
    r.respawnT=0;
  } else {
    if(r.hp>0){ r.hp=0; r.path=[]; r.moveT=0;
      r.deathT=r.kind==='dragon'?1.7:0.75; }
    r.respawnT=respawnT;
    if(r.summoned&&respawnT>9000) r.respawnT=99999;
  }
  return r;
}
function applyMobSnapshot(m){
  if(!Array.isArray(m.m)) return 0;
  let n=0,missingSummon=false;
  for(const e of m.m){
    if(!Array.isArray(e)||e.length<9) continue;
    const r=applyMobEntry(e[0],e[1],e[2],e[3],e[4],e[5],e[6],e[7],e[8],false);
    if(r) n++; else if(e[5]&2) missingSummon=true;
  }
  EXT2.lastSnapAt=gameTime; EXT2.snapFrom=m.id;
  if(missingSummon) EXT2.gotFull=false; // pede full p/ criar o summon
  return n;
}
function applyMobFull(m){
  if(!Array.isArray(m.m)) return 0;
  const seen=new Set(); let n=0;
  for(const e of m.m){
    if(!e||typeof e.u!=='string') continue;
    seen.add(e.u);
    let r=findMobByUid(e.u);
    if(!r){
      r=new Creature(e.px??e.x,e.py??e.y,{hp:e.hp,maxHp:e.mh||e.hp||65,
        speed:e.sp||1.8,name:e.name||e.k,kind:e.k,size:e.sz||1,
        home:e.home||[e.x,e.y],wanderT:2,respawnT:e.rt||0,
        aggroRange:8,meleeMax:e.me||18,extMob:e.e||undefined,
        summoned:!!e.s,xp:e.xp||0,uid:e.u});
      rotworms.push(r); ensureMobNet(r);
    }
    r.kind=e.k; r.extMob=e.e||r.extMob; r.summoned=!!e.s;
    r.maxHp=e.mh||r.maxHp; r.home=e.home||r.home; r.name=e.name||r.name;
    r.size=e.sz||r.size; r.speed=e.sp||r.speed;
    if(e.me) r.meleeMax=e.me;
    if(e.xp) r.xp=e.xp;
    const flags=(e.hp>0?1:0)|(e.s?2:0)|(e.em>0?4:0);
    applyMobEntry(e.u,e.x,e.y,e.d,e.hp,flags,e.rt,e.px,e.py,true);
    r.deathT=e.dt||r.deathT; r.emergeT=e.em||0;
    n++;
  }
  // summon que o host não tem mais (clearsummons/morte) some aqui também
  for(let i=rotworms.length-1;i>=0;i--)
    if(rotworms[i].summoned&&!seen.has(mobUid(rotworms[i]))&&
       gameTime-(rotworms[i].summonedAt||-99)>6) // summon novo: host pode não ter visto ainda
      rotworms.splice(i,1);
  EXT2.gotFull=true; EXT2.lastSnapAt=gameTime; EXT2.snapFrom=m.id;
  return n;
}
const _updateRotworm=updateRotworm;
updateRotworm=function(r,dt){
  ensureMobNet(r);
  if(onlineWithOthers()&&!isMobHost()){
    // não-host: nada de IA/respawn próprios; interpola o snapshot do host
    if(r.deathT>0) r.deathT=Math.max(0,r.deathT-dt);
    if(r.emergeT>0) r.emergeT=Math.max(0,r.emergeT-dt);
    if(r.slowT>0) r.slowT-=dt;
    r.path=[]; r.moveT=0;
    if(r.hp>0){
      const age=Math.min(0.35,Math.max(0,gameTime-EXT2.lastSnapAt));
      const tx=r.netX+r.netVx*age, ty=r.netY+r.netVy*age;
      const k=1-Math.pow(0.00001,dt);
      r.px+=(tx-r.px)*k; r.py+=(ty-r.py)*k;
      if(r.netMoving||Math.hypot(tx-r.px,ty-r.py)>0.03)
        r.walkPhase+=dt*(r.speed||2)*1.9;
    }
    return;
  }
  const wasDead=r.hp<=0;
  _updateRotworm(r,dt);
  if(wasDead&&r.hp>0&&ONLINE.connected&&onlineRoster().length>1){
    onlineSend({v:1,k:'mobrespawn',id:ONLINE.id,uid:mobUid(r),
      x:r.x,y:r.y,hp:Math.ceil(r.hp)});
    EXT2.snapAcc=99; // snapshot imediato no próximo tick
  }
};
function mobSyncTick(dt){
  const hostId=electedHostId();
  if(hostId!==EXT2.hostId){
    const wasHost=EXT2.hostId===ONLINE.id;
    EXT2.hostId=hostId;
    if(hostId===ONLINE.id){ EXT2.forceFull=true; EXT2.snapAcc=99; }
    else if(hostId){ EXT2.gotFull=false; EXT2.lastReqAt=-99; }
    if(wasHost&&hostId!==ONLINE.id) EXT2.gotFull=false;
  }
  if(!ONLINE.connected) return;
  const roster=onlineRoster();
  if(isMobHost()){
    EXT2.snapAcc+=dt; EXT2.fullAcc+=dt;
    const anyMoving=rotworms.some(r=>r.hp>0&&(r.moving||r.path.length))||
      rotworms.some(r=>r.hp<=0&&r.respawnT>0&&r.respawnT<2);
    const interval=!anyMoving?1:
      (roster.length>=4?0.33:EXT.fpsTier>0?0.4:0.25);
    if(roster.length>1&&EXT2.snapAcc>=interval){
      EXT2.snapAcc=0; onlineSend(mobSnapshotMsg());
    }
    if((EXT2.forceFull&&EXT2.fullAcc>0.7)||
       (roster.length>1&&EXT2.fullAcc>5)){
      EXT2.forceFull=false; EXT2.fullAcc=0;
      onlineSend(mobFullMsg());
    }
  } else if(roster.length>1){
    const needFull=!EXT2.gotFull||gameTime-EXT2.lastSnapAt>3;
    if(needFull&&gameTime-EXT2.lastReqAt>1.5){
      EXT2.lastReqAt=gameTime;
      onlineSend({v:1,k:'mobreq',id:ONLINE.id,to:hostId});
    }
  }
}
const _extTick=extTick;
extTick=function(dt){ _extTick(dt); mobSyncTick(dt); };
const _summonMob=summonMob;
summonMob=function(kind,x,y){
  const m=_summonMob(kind,x,y);
  if(m){ ensureMobNet(m); m.summonedAt=gameTime; EXT2.forceFull=true;
    onlineSend({v:1,k:'summon',id:ONLINE.id,mob:kind,x:m.x,y:m.y,uid:m.uid}); }
  return m;
};
const _clearSummons=clearSummons;
clearSummons=function(){ _clearSummons(); EXT2.forceFull=true; };
const _onlineJoinRoom=onlineJoinRoom;
onlineJoinRoom=function(room){
  const out=_onlineJoinRoom(room);
  EXT2.hostId=null; EXT2.gotFull=false; EXT2.lastSnapAt=-99;
  EXT2.lastSeqByHost={}; EXT2.proxies.clear();
  if(locked&&locked.isPlayerRemote) setLock(null,false);
  return out;
};
// --- mensagens novas/interceptadas
const _omhExt2=onlineHandleMessage;
onlineHandleMessage=function(text){
  let m; try{ m=JSON.parse(text); }catch(e){ return _omhExt2(text); }
  if(!m||m.id===ONLINE.id) return _omhExt2(text);
  const r=ONLINE.remotes.get(m.id);
  switch(m.k){
    case 'cast': {
      if(!r||!onlineIsPlayer(m.id)) return;
      if(Number.isFinite(m.seq)){
        if(m.seq<=(r.lastCastSeq||0)) return;
        r.lastCastSeq=m.seq;
      }
      r.lastSeen=performance.now();
      renderRemoteCast(m,r);
      return;
    }
    case 'pkhit': {
      if(m.to!==ONLINE.id||!EXT.pk||ONLINE.spectator||EXT.deadT>0) return;
      if(!r||!r.pk||!onlineIsPlayer(m.id)) return; // sem PK dos dois: sem dano
      if(Number.isFinite(m.seq)){
        const key=m.id+':'+m.seq;
        if(EXT2.pkSeen.has(key)) return; // reenvio do relay: dano uma vez só
        EXT2.pkSeen.add(key);
        if(EXT2.pkSeen.size>64) EXT2.pkSeen.delete(EXT2.pkSeen.values().next().value);
      }
      let amount=Math.max(0,Math.min(200,Math.round(+m.amount||0)));
      if(amount<=0) return;
      EXT2.pkReceived++;
      if(shield>0){ const ab=Math.min(shield,amount); shield-=ab; amount-=ab;
        addFloat(player.px,player.py-0.95,'-'+ab+' escudo','#d18cff'); }
      if(amount>0){
        EXT.vignette=Math.min(1,0.45+amount/90); sfx('hurt');
        const el=ELEMENTS[m.kind];
        burstParticles(player.px,player.py-0.3,
          el?el.parts:['#ff6b6b','#ffffff'],8,2.2,el?el.dust:'mote');
        hurtPlayer(amount,null); // armadura/block/ult do knight valem no PK
        updateHud();
      }
      return;
    }
    case 'mobsync2': {
      if(!acceptSnapshotFrom(m.id)||!seqOk(m.id,m.seq)) return;
      applyMobSnapshot(m); return;
    }
    case 'mobfull': {
      if(!acceptSnapshotFrom(m.id)||!seqOk(m.id,m.seq)) return;
      applyMobFull(m); return;
    }
    case 'mobreq': {
      if(isMobHost()) EXT2.forceFull=true;
      return;
    }
    case 'mobrespawn': {
      const mob=findMobByUid(m.uid);
      if(mob&&mob.hp<=0){
        mob.hp=m.hp||mob.maxHp; mob.x=m.x; mob.y=m.y;
        mob.px=m.x; mob.py=m.y; mob.netX=m.x; mob.netY=m.y;
        mob.deathT=0; mob.respawnT=0; mob.emergeT=0.75; mob.path=[];
      }
      return;
    }
    case 'mobdmg': {
      const mob=findMobByUid(m.uid);
      if(mob&&mob.hp>0){
        const before=mob.hp;
        mob.hp=Math.max(0,Math.min(mob.hp,+m.hp||mob.hp));
        mob.flashT=0.2; mob.hitT=0.28; mob.lastHitAt=gameTime;
        if(before>mob.hp)
          addFloat(mob.px,mob.py-0.6,Math.round(before-mob.hp),'#ffd76b');
        if(mob.hp<=0){ mob.path=[]; mob.deathT=mob.kind==='dragon'?1.7:0.75;
          mob.respawnT=mob.summoned?99999:mob.kind==='dragon'?25:8; }
      }
      return;
    }
    case 'mobdead': {
      const mob=findMobByUid(m.uid);
      if(mob&&mob.hp>0){
        mob.hp=0; mob.path=[]; mob.flashT=0.2;
        mob.deathT=mob.kind==='dragon'?1.7:0.75;
        mob.respawnT=mob.summoned?99999:mob.kind==='dragon'?25:8;
        addFloat(mob.px,mob.py-0.8,'☠','#ffd76b');
      }
      return;
    }
    case 'summon': {
      _omhExt2(text);
      const mob=findMobByUid(m.uid);
      if(mob) ensureMobNet(mob);
      if(isMobHost()) EXT2.forceFull=true;
      return;
    }
    case 'clearsummons': {
      _omhExt2(text);
      if(isMobHost()) EXT2.forceFull=true;
      return;
    }
  }
  return _omhExt2(text);
};
// --- HUD: toggle visível das spells dos outros + comando /spells
const _extHud=extHud;
extHud=function(){
  _extHud();
  const hud=document.getElementById('ext-hud'); if(!hud) return;
  const b=document.createElement('button');
  b.id='ext-other-spells';
  b.textContent='Spells dos outros: '+(EXT.otherSpells?'ON':'OFF');
  b.style.cssText='height:30px;min-height:30px;padding:2px 9px;'+
    'font-size:11.5px;background:#2a1a0ce6;border:1px solid '+
    (EXT.otherSpells?'#3f7a4a':'#8a6428')+';border-radius:8px;color:'+
    (EXT.otherSpells?'#9fe8a8':'#cdb98f');
  b.onclick=()=>setOtherSpells(!EXT.otherSpells);
  hud.appendChild(b);
};
const _onlineSayExt2=onlineSay;
onlineSay=function(text){
  const t=String(text||'').trim().toLowerCase();
  if(t==='/spells'){ setOtherSpells(!EXT.otherSpells); return true; }
  if(t==='/spells on'){ setOtherSpells(true); return true; }
  if(t==='/spells off'){ setOtherSpells(false); return true; }
  return _onlineSayExt2(text);
};
extHud();

// Visual-only gallery: same game camera and world, no damage/cooldowns/network.
function previewCinematic(id){
  if(!CIN?.ready()||!CIN.profiles[id])return false;
  const e=cinematicStart(id,{preview:true,origin:'self',follow:false});
  const s=SPELLS[id], [dx,dy]=dirVec(), x=player.x,y=player.y;
  const mas=s.cat==='mas', hur=s.cat==='hur';
  let shape=mas?masTiles(x,y):hur?hurTiles([1,3,3,5,5,5]):squareTiles(x,y,1);
  const tiles=propagateTiles(shape,x,y,6);
  const t=locked||aliveMobs().find(m=>Math.hypot(m.x-x,m.y-y)<5);
  if(t){e.target=t;e.tx=t.px;e.ty=t.py;}else{e.tx=x+dx*3;e.ty=y+dy*3;}
  if(e.mode==='chains'){
    e.targetPoints=aliveMobs().filter(m=>tiles.some(([u,v])=>u===m.x&&v===m.y));
    if(!e.targetPoints.length){
      e.targetPoints=tiles.filter(([, ,distance])=>distance===1).slice(0,3)
        .map(([u,v])=>({x:u,y:v}));
    }
  }
  if(e.mode==='wall')e.explodeAt=gameTime+3;
  if(e.buffEnd)e.buffEnd=gameTime+2.0;
  const impact=()=>{CIN.impact(e,gameTime,{tiles,x:e.tx,y:e.ty});
    if(mas)addShake(3.8,.30);
    if(e.kind==='hollow')epicSfx('hollow','impact');
    const rgb=ELEMENT_LIGHT[e.kind]||[210,223,255];
    addDynLight(mas?x:e.tx,mas?y:e.ty,rgb,mas?5.5:2.8,mas?1.08:.7,mas?1.28:.72,2);
    if(mas&&['hollow','earth'].includes(e.kind))fieldLights(tiles,e.kind,.73,1.1);
  };
  if(e.kind==='hollow')epicSfx('hollow','charge');
  schedulePending(e.mode==='wall'?3:mas?.45:hur?.18:.25,impact);
  return true;
}
{ const panel=document.getElementById('vfx-gallery'), select=document.getElementById('vfx-spell');
  const open=document.getElementById('btn-vfx-gallery'), play=document.getElementById('btn-vfx-play'),
    loop=document.getElementById('btn-vfx-repeat'), close=document.getElementById('btn-vfx-close');
  let timer=null;
  if(CIN&&panel&&select&&open&&play&&loop&&close){
    for(const id of Object.keys(CIN.profiles)){const opt=document.createElement('option');opt.value=id;opt.textContent=SPELLS[id].words;select.appendChild(opt);}
    select.value='visStrike';
    function stop(){if(timer!==null)clearInterval(timer);timer=null;loop.textContent='Repetir: OFF';}
    const run=()=>previewCinematic(select.value);
    open.addEventListener('click',()=>{setMenu(false);panel.hidden=false;});
    close.addEventListener('click',()=>{stop();panel.hidden=true;});
    play.addEventListener('click',run);
    loop.addEventListener('click',()=>{if(timer!==null){stop();return;}run();timer=setInterval(run,select.value==='kUlt'?4500:2100);loop.textContent='Repetir: ON';});
    select.addEventListener('change',()=>{stop();run();});
  }
}
window.__game={CIN,previewCinematic,DAYLIGHT,SPR,ATLAS_INFO,drawSpr,castSpell,setPath,player,rotworms,SPELLS,spellsForPath,visibleSpells,setTab,
  masTiles,hurTiles,squareTiles,propagateTiles,blocked,rebuildWalkable,tileFx,particles,sigils,hands,pending,orbs,auras,residues,lights,
  cycleTarget,clearLock,setLock,acquireTarget,updateVisuals,ELEMENTS,castStats,
  setExhaustion,get exhaustionOn(){return exhaustionOn},
  clouds,bolts,beams,storms,flashes,effectCounts,spawnTileFx,spawnParticle,spawnCloud,
  spawnBolt,fieldParticles,burstParticles,setQuality,cycleQuality,autoQuality,
  get quality(){return quality},get userQuality(){return userQuality},
  get bloomMode(){return bloomMode},QUALITY_BUDGET,
  BLOOM_SOURCE,fxGround,fxTop,fxAll,composeMagicForBloom,drawMagic,
  get mainCtx(){return mainCtx},get ctx(){return ctx},
  addShake,setShake,shakeOffset,shakeStats,get shakeOn(){return shakeOn},
  get shakeT(){return shakeT},get shakeAmp(){return shakeAmp},
  get activeTab(){return activeTab},get lastCast(){return lastCast},get gameTime(){return gameTime},
  advanceTime(s){gameTime+=s;},
  get locked(){return locked},get path(){return path},
  prefs,savePrefs,loadPrefs,PREF_KEY,
  flashAlphaCap,flashEnv,get flashMode(){return flashMode},
  withEffectOrigin,get effectOrigin(){return effectOrigin},fxScale,spawnFlash,render,
  get lastDrawOrder(){return lastDrawOrder},floats,addFloat,
  trails,drawTrails,hitStopStats,addHitStop,get hitStopT(){return hitStopT},easeOutCubic,easeInOut,drawDustShape,
  get mana(){return mana},set mana(v){mana=v},cooldowns,
  get shield(){return shield},
  dynLights,addDynLight,fieldLights,collectLightSources,computeLightGrid,drawLighting,
  flows,spawnFlow,updateFlows,drawFlows,flowVelocity,flowAngle,fbm,valueNoise,hash2,
  plants,spawnCarnivorousPlants,drawPlants,drawHollowDistortion,drawProceduralFlame,FLUID,fluidStats,
  IDENTITY,identityStats,CLASS_GRAMMAR,ELEMENT_TIMING,SIGNATURE,classStats,links,hexes,rifts,serpents,spawnLink,spawnHex,spawnRift,spawnSerpent,
  drawLinks,drawHexes,drawRifts,drawSerpents,riftShapeAt,suckParticles,chainLinks,
  FAMILIES,MANIFESTATION_BY_SPELL,manifestationStats,manifests,spawnManifest,drawManifests,drawOrbitShards,
  nextCastSeed,get currentCastSeed(){return currentCastSeed},animStats,
  get RENDER_SCALE(){return RENDER_SCALE},MAP_DETAIL,drawMapDetail,drawCapeAndStaff,
  setLight,get lightOn(){return lightOn},get utevoT(){return utevoT},
  polishStats,ambMotes,ambPuffs,groundMarks,DRIP_POINTS,updateAmbient,drawAmbientGround,
  drawAmbientAir,drawTorchFlamesFx,windAt,lightApprox,disturbAmbient,addGroundMark,
  triggerDragonEntrance,damageRotworm,updateRotworm,
  get ambientSilenceT(){return ambientSilenceT},get roomDarken(){return roomDarken},
  get dragonIntroT(){return dragonIntroT},get camLookX(){return camLookX},
  get camLookY(){return camLookY},get supportScale(){return supportScale},
  get lastCastKind(){return lastCastKind},LIGHT_GW,LIGHT_GH,
  set utevoT(v){utevoT=v},UTEVO_DUR,TORCHES,lightStats,ELEMENT_LIGHT,parseLightColor,
  KNIGHT,KNIGHT_MASTERIES,KNIGHT_WEAPONS,KNIGHT_ARCHETYPES,knightArchetype,knightAddon,
  knightWeaponLabel,shieldingBonuses,knightPresenceRadius,applyKnightPresence,toggleKnightIce,
  setMastery,setWeapon,cycleKnight,KNIGHT_STYLE_ORDER,hurtPlayer,knightDamage,
  VIEW_W,VIEW_H,PORTRAIT_VIEW,setMenu,toggleMenu,get menuOpen(){return menuOpen},
  bossBarRect,get lastBossBarRect(){return lastBossBarRect},
  knightTick,castKnight,applySlow,spellCds,drawKnight,
  ICE_STATS,drawIceShard,drawIceEruption,drawIceRing,drawIceFan,drawIceChainLink,
  drawIceMist,drawIceSparks,iceGrow,iceCountScale,iceFrameBudget,drawIcePlates,drawKnightWeapon,
  drawHolyCross,drawHollowCore,drawWhiteLion,drawFurTufts,drawArmorPlate,drawCrystalOrnament,AUTO,updateAutoAttack,attackSwing,performKnightAutoAttack,performMageAutoAttack,OUTFITS,OUTFIT_PALETTE,ELEMENT_OUTFITS,ELEMENT_IDS,outfitState,outfitDef,outfitElementOf,outfitIdForElement,openOutfit,closeOutfit,outfitCycle,outfitSelectElement,syncOutfitUI,drawOutfitPreview,drawMage,longPressStart,longPressMove,longPressCancel,get outfitUI(){return outfitUI},get worldPaused(){return worldPaused},get longPress(){return longPress},LONG_PRESS_MS,drawSteelArc,drawFlameRibbon,drawIgniteSeal,drawLeafSeal,drawVine,drawStonePlate,drawPhoenix,drawWorldTree,
  ONLINE,ONLINE_RELAY,ONLINE_MAX_PLAYERS,onlineJoinRoom,onlineSay,onlineTick,onlineRoster,onlineIsPlayer,onlineHandleMessage,onlineBroadcastState,onlineSend,onlineLocalState,onlineSanitizeState,pixelOpts,OUTFIT_DEFAULTS,setChatOpen,drawSpeechBubble,drawOnlineLabels,EXT,CHAR,summonMob,clearSummons,setPk,partyInvite,usePotion,gainXp,sfx,castPaladin,drawPaladin,MOB_DEFS,EXTRA_ADDONS,toggleDebugMenu,pickupLootAt,playerDie,EXT2,EPIC_SPELLS,setOtherSpells,
  renderRemoteCast,pkSpellHit,playerProxy,pkPlayers,mobSnapshotMsg,mobFullMsg,
  applyMobSnapshot,applyMobFull,electedHostId,isMobHost,epicSfx,epicChargeFx,
  epicImpactFx,mobUid,ensureMobNet,hitTiles,knightHitTiles,updateRotworm,
  validateLock,cycleTarget,updateAutoAttack,knightExplodeUlt};
