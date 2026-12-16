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
    case 'hollow': tone(120,40,0.5,'sine',0.11); break;
    case 'mort': tone(220,110,0.4,'triangle',0.07); break;
    case 'earth': noiseHit(0.3,0.11,350); break;
    case 'steel': noiseHit(0.12,0.09,3000); tone(2400,1800,0.08,'square',0.03); break;
    case 'arrow': noiseHit(0.08,0.06,5000); break;
  } }
EXT.sfx=sfx;
// --- Paladin ---
function castPaladin(id,opening){
  faceLocked();
  if(id==='pHeal'){ const heal=Math.min(player.maxHp-player.hp,randRange(55,85));
    player.hp+=heal; spawnAura('heal','#ffe97a',1.35);
    addFloat(player.px,player.py-0.9,'+'+heal,'#ffe97a'); sfx('heal'); return; }
  if(id==='pMas'){ const tiles=propagateTiles(squareTiles(player.x,player.y,2),player.x,player.y,2);
    for(const [x,y] of tiles) if(typeof drawHolyCross==='function')
      drawMagic(fxTop,()=>drawHolyCross((x-player.px)*0+player.px,player.py,0,0,0,0));
    hitTiles(id,tiles,40,75,'#ffe97a',{kind:'holy'}); sfx('holy'); return; }
  if(id==='pHur'){ const tiles=hurTiles([1,3,5,5]);
    hitTiles(id,tiles,30,55,'#ffe97a',{kind:'holy'}); sfx('arrow'); return; }
  // exori san / divine missile: projétil sagrado no alvo travado
  const t=acquireTarget(7,true);
  sfx('arrow');
  if(t){ damageRotworm(t,randRange(45,80),'#ffe97a','holy',8); }
  else addFloat(player.px,player.py-0.9,'sem alvo','#ffe9b8');
}
function drawPaladin(c,sx,sy,castK){ // substituído pelo renderer pixel quando presente
  if(typeof drawPixelChar==='function'){ const pst=activeOutfit('paladin');
    drawPixelChar(ctx,{path:'paladin',dir:c.dir,
    x:sx+16,y:sy+30,scale:1,colors:pst.colors,outfit:pst.outfit,
    sex:pst.sex==='f'?'f':'m',
    addon1:pst.addon1,addon2:pst.addon2,addon3:!!pst.addon3,
    extras:pst.extras||[],walkPhase:c.walkPhase,moving:c.moving,
    castK,swing:attackSwing(),emote:EXT.emote,t:gameTime}); return; }
  ctx.save(); ctx.fillStyle='#f3e5c3'; ctx.fillRect(sx+8,sy+6,16,24);
  ctx.fillStyle='#b8860b'; ctx.fillRect(sx+8,sy+6,16,5); ctx.restore(); }
// outfits paladin + extras
OUTFITS.paladin=[{id:'paladino',name:'Paladin'},{id:'cruzado',name:'Cruzado'},
  {id:'arqueiro',name:'Arqueiro Real'}];
OUTFIT_DEFAULTS.paladin={outfit:'paladino',addon1:false,addon2:false,extras:[],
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
    if(EXT.fpsEma>30){ EXT.fpsSlow++; EXT.fpsFast=0; }
    else if(EXT.fpsEma<18){ EXT.fpsFast++; EXT.fpsSlow=0; }
    if(EXT.fpsSlow>80&&EXT.fpsTier<2){ EXT.fpsTier++; EXT.fpsSlow=0;
      setQuality(EXT.fpsTier===1?'medio':'baixo',false); extHud(); }
    else if(EXT.fpsFast>360&&EXT.fpsTier>0){ EXT.fpsTier--; EXT.fpsFast=0;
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
extHud();
