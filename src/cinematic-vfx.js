/* Runtime spell choreography. Combat supplies world SQMs and impact times. */
window.SpellCinema = (() => {
  const profiles = {
    visStrike: [0,'bolt','energy',0.58,2.0], frigo:[1,'jaws','ice',0.95,2.2],
    tera:[2,'root','earth',1.0,2.2], san:[3,'swordfall','holy',0.78,2.0],
    visHur:[4,'electricWave','energy',0.76,4], frigoHur:[5,'iceWave','ice',1.0,4],
    visLux:[6,'beam','energy',0.75,6], granFrigo:[7,'glacier','ice',1.3,3],
    utamoVis:[8,'shield','energy',1.1,1.9], vis:[9,'storm','energy',1.65,8],
    masFrigo:[10,'glacierField','ice',1.75,7], masTera:[11,'rootField','earth',1.85,8],
    flam:[12,'pillar','fire',0.95,2.1], hollow:[13,'rift','hollow',0.95,2.2],
    mort:[14,'wraith','mort',1.45,2.2], flamHur:[15,'fireWave','fire',1.05,4],
    hollowHur:[16,'voidWave','hollow',1.05,4], mortHur:[17,'ghostWave','mort',1.2,4],
    hollowBoom:[18,'singularity','hollow',1.22,3.7], mortRain:[19,'spiritRain','mort',1.45,5],
    utamo:[20,'voidShield','hollow',1.1,2], masFlam:[21,'volcano','fire',1.85,8],
    masHollow:[22,'blackhole','hollow',1.8,8], masMort:[23,'lich','mort',1.85,8],
    kExori:[24,'slash','steel',0.64,2.9], kGran:[25,'heavySlash','steel',0.85,3.3],
    kThrow:[26,'throw','steel',1.15,1.5], kWave:[27,'pressure','steel',0.92,5],
    kImpact:[28,'fracture','steel',0.88,2.6], kChains:[29,'chains','steel',2.65,1.65],
    kUlt:[30,'wall','steel',1.25,6.8], kEnchant:[31,'enchant','ice',0.85,1.5],
    kArmor:[32,'armor','steel',1.1,1.8], kMarch:[33,'dash','steel',0.66,3.9],
    kExura:[34,'restore','ice',0.9,1.65],
    pSan:[36,'arrow','holy',0.64,1.15], pDivine:[37,'spear','holy',0.8,1.7],
    pHur:[38,'fan','holy',0.83,4], pMas:[39,'arrowRain','holy',1.55,5],
    pHeal:[40,'wings','holy',1.15,2.3], exura:[41,'heal','life',0.72,1.45],
    utevoLux:[42,'lantern','holy',1.1,1.1]
  };
  const colors={energy:'#a9caff', ice:'#c7f3ff', earth:'#9ed16e', holy:'#ffdf99',
    fire:'#ffb45b', hollow:'#cab1ff', mort:'#d65c7a', steel:'#d8c2a3', life:'#73f5a0'};
  const strikes=new Set(['bolt','jaws','root','swordfall','pillar','rift','wraith','arrow','spear']);
  const waves=new Set(['electricWave','iceWave','fireWave','voidWave','ghostWave','beam','fan','fracture']);
  const fields=new Set(['storm','glacierField','rootField','volcano','lich','arrowRain','spiritRain','glacier','singularity','blackhole','pressure']);
  const buffs=new Set(['shield','voidShield','armor','enchant','wings','heal','restore','lantern']);
  const events=[];
  const stats={casts:{},impacts:{},peak:0,draws:0};
  let current=null;
  let serial=0;
  const art=window.ProceduralSpellArt;
  const ready=()=>!!art;
  const clamp=(t,a=0,b=1)=>Math.max(a,Math.min(b,t));
  const out=t=>1-Math.pow(1-clamp(t),3);
  const rand=(seed,index)=>{ const a=Math.sin(seed*12.9898+index*78.233)*43758.5453; return a-Math.floor(a); };
  function start(id, options) {
    const profile=profiles[id]; if(!profile)return null;
    const [asset,mode,kind,duration,size]=profile;
    const record={...options,id,asset,mode,kind,duration,size,seed:++serial,hit:null,tiles:null,
      targetPoints:[],orb:null,now:options.time,impactCount:0};
    if (buffs.has(mode)||mode==='slash'||mode==='heavySlash'||mode==='dash'||mode==='throw'||mode==='chains') record.hit=options.time;
    if(mode==='wall')record.explodeAt=options.time+3;
    if(mode==='armor'||mode==='shield'||mode==='voidShield')record.buffEnd=options.time+(mode==='armor'?10:12);
    if(mode==='lantern')record.buffEnd=options.time+25;
    if(mode==='throw')record.targetPoints=options.target?[options.target]:[];
    events.push(record);
    stats.casts[id]=(stats.casts[id]||0)+1;
    // Keep newest local casts preferentially under network spam.
    if(events.length>32){const i=events.findIndex(x=>x.origin==='other'); events.splice(i<0?0:i,1);}
    stats.peak=Math.max(stats.peak,events.length);
    return record;
  }
  function scope(record, fn) { const prev=current;current=record;try{return fn();}finally{current=prev;} }
  function impact(record, time, data={}) {
    if(!record)return;
    record.hit=time;record.impactCount++;
    if(data.tiles){
      record.tiles=data.tiles.map(([x,y,d])=>[x,y,d||0]);
      if(record.id==='masTera')record.roots=makeRootPaths(record.tiles);
    }
    if(data.x!==undefined){record.hitX=data.x;record.hitY=data.y;}
    if(data.targets)record.targetPoints=data.targets;
    stats.impacts[record.id]=(stats.impacts[record.id]||0)+1;
  }
  function point(e, state) {
    if(e.follow&&e.origin==='self')return [state.player.px,state.player.py];
    if(e.follow&&e.actor)return [e.actor.px,e.actor.py];
    return [e.x,e.y];
  }
  function aim(e) {
    const target=e.target;
    if(target&&Number.isFinite(target.px)&&target.hp>0)return [target.px,target.py];
    return [e.tx??e.x+e.dx*3,e.ty??e.y+e.dy*3];
  }
  function light(g,x,y,r,color,a) {
    if(a<=0||r<=0)return;
    g.save();g.globalAlpha=clamp(a);g.globalCompositeOperation='lighter';
    const grad=g.createRadialGradient(x,y,0,x,y,r);
    grad.addColorStop(0,color);grad.addColorStop(0.24,color+'70');grad.addColorStop(1,color+'00');
    g.fillStyle=grad;g.fillRect(x-r,y-r,r*2,r*2);g.restore();
  }
  function flare(g,x,y,w,a) {
    if(a<=0)return;g.save();g.globalCompositeOperation='lighter';g.globalAlpha=clamp(a);
    const grad=g.createLinearGradient(x-w,y,x+w,y);
    for(const [k,c] of [[0,'#6d66ff00'],[.32,'#7864ee70'],[.49,'#fcdfff'],[.5,'#fff'],[.51,'#dbfaff'],[.68,'#6c61dc80'],[1,'#ba62ff00']])grad.addColorStop(k,c);
    g.fillStyle=grad;g.fillRect(x-w,y-1.5,2*w,3);
    g.globalAlpha*=0.22;g.fillRect(x-w*.76,y-5,1.52*w,10);g.restore();
  }
  function streak(g,x,y,x2,y2,color,a,w=1.4) {
    if(a<=0)return;g.save();g.globalCompositeOperation='lighter';g.globalAlpha=clamp(a);
    g.beginPath();g.moveTo(x,y);g.lineTo(x2,y2);g.strokeStyle=color;g.lineWidth=w;g.lineCap='round';g.stroke();g.restore();
  }
  function fragments(g,e,x,y,p,size,count,color,reverse=false) {
    const detail=e.origin==='other'?Math.max(4,Math.floor(count*.5)):count;
    for(let i=0;i<detail;i++){
      const a=rand(e.seed,i)*Math.PI*2;
      const speed=.35+rand(e.seed,i+47)*.85,q=reverse?1-p:p;
      const d=size*speed*q;
      const px=x+Math.cos(a)*d,py=y+Math.sin(a)*d*.64-(reverse?0:Math.sin(p*Math.PI)*size*.28);
      const op=(reverse?Math.sin((1-p)*Math.PI/2):(1-p))*.83;
      if(e.kind==='ice'||e.kind==='steel'||e.kind==='earth'){
        art.draw(g,e.kind==='earth'?46:e.kind==='ice'?45:35,px,py,8+rand(e.seed,i+13)*14,10+rand(e.seed,i+25)*18,op,a+p*2,false,p,e.seed+i);
      } else streak(g,px,py,px+Math.cos(a)*size*.10,py+Math.sin(a)*size*.08,color,op,1.1+rand(e.seed,i+13)*1.8);
    }
  }
  function tileClip(g,e,toScreen) {
    if(!e.tiles||!e.tiles.length)return false;
    g.save();g.beginPath();
    for(const [x,y] of e.tiles){const [px,py]=toScreen(x,y);g.rect(px-16,py-16,32,32);}
    g.clip();return true;
  }
  function sample(e,max) {
    const tiles=e.tiles||[];
    if(tiles.length<=max)return tiles;
    // Distributed across the field rather than repeatedly drawing identical tiles.
    const sorted=tiles.slice().sort((a,b)=>a[2]-b[2]||a[1]-b[1]||a[0]-b[0]);
    return Array.from({length:max},(_,i)=>sorted[Math.floor((i+.5)*sorted.length/max)]);
  }
  function makeRootPaths(tiles) {
    const byPosition=new Map(tiles.map(tile=>[tile[0]+','+tile[1],tile]));
    const paths=[];
    for(const [x,y,d] of tiles){
      if(d===0)continue;
      const options=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]];
      const offset=(x*41+y*19)&7;
      for(let j=0;j<options.length;j++){
        const [dx,dy]=options[(j+offset)%options.length];
        const parent=byPosition.get((x+dx)+','+(y+dy));
        if(!parent||parent[2]!==d-1)continue;
        if(dx&&dy&&(!byPosition.has((x+dx)+','+y)||!byPosition.has(x+','+(y+dy))))continue;
        paths.push([parent[0],parent[1],x,y,d]);
        break;
      }
    }
    return paths;
  }
  function drawTeraGround(g,e,toScreen,age,impact,p,cx,cy) {
    if(impact<0){
      light(g,cx,cy,37,'#b4df72',Math.min(.65,age*1.2));
      return;
    }
    const fade=1-clamp((p-.58)/.42), clipped=tileClip(g,e,toScreen);
    g.save();g.globalAlpha=fade;
    for(const [parentX,parentY,x,y,distance] of e.roots||[]){
      const grow=out((impact-(distance-1)*.11)/.30);
      if(grow<=0)continue;
      const [x0,y0]=toScreen(parentX,parentY),[x1,y1]=toScreen(x,y);
      const bend=(rand(e.seed,x*33+y)-.5)*.62;
      const width=5.4-distance*.48;
      const points=Array.from({length:6},(_,i)=>{
        const k=i/5*grow, deviation=Math.sin(k*Math.PI)*bend;
        return [x0+(x1-x0)*k-(y1-y0)*deviation,y0+(y1-y0)*k+(x1-x0)*deviation];
      });
      art.line(g,points,'#19160fcf',width+2.8);
      art.line(g,points,'#65623d',width);
      art.line(g,points.map(([u,v])=>[u-.7,v-.6]),'#b2cd6c',width*.23);
      if(grow>.75&&rand(e.seed,x+y*55)>.66){
        const [u,v]=points[3];
        art.line(g,[[u,v],[u-5,v-6],[u-9,v-9]],'#8bac57',1.2);
        art.ellipse(g,u-9,v-9,2.1,1.3,'#d7ec98');
      }
    }
    light(g,cx,cy,96,'#a3dc62',fade*.33);
    g.restore();
    if(clipped)g.restore();
  }
  function drawTeraCrown(g,e,x,y,age,impact,p,compact){
    if(impact<0)return;
    const rise=out(impact/.59);
    const fade=1-clamp((p-.60)/.40);
    if(rise<=0||fade<=0)return;
    const sway=Math.sin(age*5+e.seed)*4;
    g.save();g.globalAlpha=fade;
    const trunk=[[x,y+5],[x-4,y-19*rise],[x+6,y-47*rise],[x+sway,y-90*rise]];
    art.line(g,trunk,'#25180ff2',12*rise);
    art.line(g,trunk,'#6b6940',7*rise);
    art.line(g,trunk.map(([u,v])=>[u-2,v]),'#c5d083',1.6*rise);
    const branches=compact?9:15;
    for(let j=0;j<branches;j++){
      const a=j*2.39996,r=rand(e.seed,j+301);
      const height=36+r*45, crown=out((impact-.14-j*.014)/.42);
      if(crown<=0)continue;
      const spread=(17+35*r)*crown;
      const tip=[x+Math.cos(a)*spread+sway,y-(height+13)*rise+Math.sin(a)*8];
      const base=[x+2,y-height*.58*rise];
      const joint=[base[0]+(tip[0]-base[0])*.56,base[1]-11*crown];
      art.line(g,[base,joint,tip],'#312b16',5*crown);
      art.line(g,[base,joint,tip],'#a1a758',1.9*crown);
      const leaf=2+3*crown;
      art.ellipse(g,tip[0],tip[1],leaf*1.6,leaf,'#375f31');
      art.ellipse(g,tip[0]-2,tip[1]-2,leaf,leaf*.55,'#a1cd61');
      if(j%3===0)art.ellipse(g,tip[0]+Math.sin(age*6+j)*10,tip[1]+(p*21)%17,1.7,2.1,'#e3ff9a');
    }
    g.restore();
    stats.draws++;
  }
  function hollowEnvelope(age,impact,p){
    if(impact<0)return clamp(age/.47)*.46;
    return clamp(.65+impact*8)*Math.pow(1-p,.85);
  }
  function drawHollowGround(g,e,toScreen,age,impact,p,x,y){
    const strength=hollowEnvelope(age,impact,p);
    const clipped=tileClip(g,e,toScreen);
    light(g,x,y,111,'#8562f6',strength*.48);
    if(impact>=0){
      const radius=24+93*out(impact/.38);
      art.ellipse(g,x,y,radius,radius*.62,'#9a70ff75',1.8*strength);
    }
    if(clipped)g.restore();
  }
  function drawHollowRift(g,e,x,y,age,impact,p,compact,drawForm){
    const strength=hollowEnvelope(age,impact,p);
    if(strength<.025)return;
    const opening=impact<0?.21+clamp(age/.52)*.30:.53+.47*out(impact/.19);
    const spread=154*opening*(1-.70*p);
    drawForm(g,22,x,y-13,spread*1.12,spread,strength,Math.sin(age*2)*.13);
    flare(g,x,y-13,spread*(1.55+.3*Math.exp(-Math.max(0,impact)*8)),strength*.93);
    const count=compact?14:24;
    for(let i=0;i<count;i++){
      const u=(rand(e.seed,i+400)+age*(.68+rand(e.seed,i)*.48))%1;
      const a=i*2.399963+age*3.8+(1-u)*1.9;
      const r=(1-u)*spread*(.80+rand(e.seed,i+600)*.53)+9;
      const sx=x+Math.cos(a)*r,sy=y-13+Math.sin(a)*r*.64;
      const tail=(3+u*13)*opening;
      streak(g,sx,sy,sx-Math.cos(a+.65)*tail,sy-Math.sin(a+.65)*tail*.64,
        i%3===0?'#9bcfff':'#c4a1ff',Math.sin(Math.PI*u)*strength,1.1+u*1.7);
    }
  }
  function refract(g,camX,camY,time,scale,quality){
    if(!window.SpellRefraction)return;
    // Latest local spell wins this expensive pass. All cast silhouettes still render.
    let event=null;
    for(let i=events.length-1;i>=0;i--){
      const candidate=events[i];
      if(candidate.id!=='masHollow'||time<candidate.time||time>=(candidate.hit??candidate.time+2)+candidate.duration)continue;
      if(!event||candidate.origin!=='other')event=candidate;
      if(candidate.origin!=='other')break;
    }
    if(!event)return;
    const t=time-event.time,impact=event.hit===null?-1:time-event.hit,p=clamp(impact/event.duration);
    const strength=hollowEnvelope(t,impact,p);
    const size=(quality==='baixo'?124:174)*(impact<0?.36+clamp(t/.48)*.31:1-.63*p);
    const x=(event.x-camX)*32+16,y=(event.y-camY)*32+16;
    if(x+size/2<0||y+size/2<0||x-size/2>g.canvas.width/scale||y-size/2>g.canvas.height/scale)return;
    const clipped=tileClip(g,event,(u,v)=>[(u-camX)*32+16,(v-camY)*32+16]);
    window.SpellRefraction.draw(g,x,y-8,size,t,strength,scale);
    if(clipped)g.restore();
  }
  function draw(g,camX,camY,state,layer='top') {
    if(!ready())return;
    const time=state.time,toScreen=(x,y)=>[(x-camX)*32+16,(y-camY)*32+16];
    stats.draws=0;
    for(let i=events.length-1;i>=0;i--){
      const e=events[i],age=time-e.time,kind=e.kind;
      const end=e.buffEnd||((e.mode==='wall'?e.explodeAt:(e.hit??e.time+2))+e.duration);
      if(age<0)continue;
      if(time>end+.15){if(layer==='top')events.splice(i,1);continue;}
      const drawForm=(ctx,index,x,y,w,h,alpha,angle,flip)=>{
        if(art.draw(ctx,index,x,y,w,h,alpha,angle,flip,age,e.seed))stats.draws++;
      };
      const color=colors[kind],compact=state.quality==='baixo'||e.origin==='other';
      const [sx,sy]=point(e,state),[cx,cy]=toScreen(sx,sy);
      const [tx,ty]=aim(e);const [ax,ay]=toScreen(tx,ty);
      const impactAge=e.hit===null?-1:time-e.hit;
      const p=clamp(impactAge/e.duration),env=impactAge<0?0:Math.max(0,1-p),rise=out(p*5);
      const [hx,hy]=toScreen(e.hitX??tx,e.hitY??ty);
      const angle=Math.atan2(e.dy,e.dx), size=e.size*32;
      if(e.id==='masTera'){
        if(layer==='ground')drawTeraGround(g,e,toScreen,age,impactAge,p,cx,cy);
        else drawTeraCrown(g,e,cx,cy,age,impactAge,p,compact);
        continue;
      }
      if(e.id==='masHollow'){
        if(layer==='ground')drawHollowGround(g,e,toScreen,age,impactAge,p,cx,cy);
        else drawHollowRift(g,e,cx,cy,age,impactAge,p,compact,drawForm);
        continue;
      }
      if(layer==='ground'){
        if(impactAge>=0&&(fields.has(e.mode)||waves.has(e.mode)||e.mode==='slash'||e.mode==='heavySlash'||e.mode==='dash'||e.mode==='wall')){
          const clipped=tileClip(g,e,toScreen);
          light(g,cx,cy,size*.64,color,env*.24);
          if(e.mode==='volcano'||e.mode==='rootField'||e.mode==='pressure'||e.mode==='fracture'||e.mode==='glacierField'){
            for(const [x,y] of sample(e,compact?6:12)){
              const [u,v]=toScreen(x,y);drawForm(g,e.mode==='volcano'?44:e.mode==='glacierField'?45:46,u,v,48,24,env*.4,rand(e.seed,x+y)*Math.PI);
            }
          }
          if(clipped)g.restore();
        }
        continue;
      }
      if(buffs.has(e.mode)){
        const on=e.preview||e.origin==='other'||(e.mode==='armor'?state.armor>0:e.mode==='shield'||e.mode==='voidShield'?state.shield>0:e.mode==='enchant'?state.iceOn:e.mode==='lantern'?state.lux>0:true);
        if(!on&&age>.15)continue;
        const initial=Math.min(1,age*9),tail=e.buffEnd?clamp((e.buffEnd-time)*4):Math.sin(clamp(age/e.duration)*Math.PI);
        const a=e.buffEnd?initial*tail:Math.max(.08,tail);
        if(e.mode==='voidShield'){
          for(let j=0;j<3;j++){const z=age*2.5+j*2.094;drawForm(g,e.asset,cx+Math.cos(z)*14,cy-10+Math.sin(z)*8,36,36,a*.62,z*.35);}
          flare(g,cx,cy-12,50,a*.28);
        }else if(e.mode==='lantern'){
          drawForm(g,e.asset,cx+12+Math.sin(age*3)*3,cy-28,27,40,a*.9);
          light(g,cx+12,cy-28,44,color,a*.18);
        }else if(e.mode==='wings'){
          drawForm(g,e.asset,cx,cy-17,80*(.5+initial*.5),68,a);
          fragments(g,e,cx,cy-15,clamp(age),48,compact?4:8,color);
        }else{
          drawForm(g,e.asset,cx,cy-11,size*(.56+initial*.44),size,a*(e.buffEnd?.72:1),Math.sin(age*2)*.025);
          if(!e.buffEnd)fragments(g,e,cx,cy-13,clamp(age/e.duration),28,compact?4:9,color,true);
          if(e.mode==='shield'||e.mode==='armor')light(g,cx,cy-12,30,color,a*.12);
        }
        continue;
      }
      if(strikes.has(e.mode)){
        if(impactAge<0){
          const orb=e.orb;
          const f=orb?1:clamp(age/.28);
          const [px,py]=orb?toScreen(orb.x,orb.y):[cx+(ax-cx)*f,cy+(ay-cy)*f];
          const dir=Math.atan2(ay-py,ax-px);
          if(e.mode==='bolt') {
            drawForm(g,e.asset,(cx+px)/2,(cy+py)/2,Math.max(22,Math.hypot(px-cx,py-cy)),35,.85,dir);
            light(g,px,py,20,color,.6);
          }else if(e.mode==='swordfall'){
            drawForm(g,e.asset,ax,ay-54+f*22,35,70,Math.min(1,age*6));
          }else if(e.mode==='root'){
            drawForm(g,e.asset,px,py+5,43,30,.93,dir*.35);
          }else if(e.mode==='arrow'||e.mode==='spear'){
            drawForm(g,e.asset,px,py-12,e.mode==='arrow'?49:62,22,1,dir);
          }else if(e.mode==='rift'){
            drawForm(g,e.asset,px,py,34,25,.85);flare(g,px,py,37,.7);
          }else{
            drawForm(g,e.asset,px,py-4,e.mode==='pillar'?22:30,e.mode==='pillar'?40:30,.88,Math.sin(age*6)*.28);
            light(g,px,py,17,color,.28);
          }
          continue;
        }
        const power=Math.max(.08,rise)*env;
        const x=hx,y=hy-10;
        if(e.mode==='swordfall')drawForm(g,e.asset,x,y-45+out(p*5)*38,44,96,env);
        else if(e.mode==='bolt') {
          drawForm(g,e.asset,(cx+x)/2,(cy+y)/2,Math.max(35,Math.hypot(x-cx,y-cy)),52,env,Math.atan2(y-cy,x-cx));
          light(g,x,y,48,color,env*.68);
        }else if(e.mode==='jaws'){
          drawForm(g,e.asset,x,y,size*(.55+rise*.45),size*(1.2-rise*.2),env);
        }else if(e.mode==='root')drawForm(g,e.asset,x,y+10,size,size*(.45+.55*rise),env,-.14+p*.35);
        else if(e.mode==='wraith')drawForm(g,e.asset,x+(p-.35)*23,y-10,size,size,env);
        else if(e.mode==='pillar')drawForm(g,e.asset,x,y-25,size*.78,size*1.55*(.6+rise*.4),env);
        else if(e.mode==='rift'){drawForm(g,e.asset,x,y,size*(1.2-.45*p),size,env);flare(g,x,y,85,env*.9);}
        else drawForm(g,e.asset,x,y,size*(.9+rise*.4),size*.7,env,Math.atan2(y-cy,x-cx));
        light(g,x,y,42,color,Math.max(0,1-p*3)*.55);
        fragments(g,e,x,y,p,40,compact?6:12,color);
        continue;
      }
      if(waves.has(e.mode)){
        if(impactAge<0){drawForm(g,e.asset,cx+e.dx*16,cy+e.dy*16,28+age*45,24,.65,angle);continue;}
        const tiles=e.tiles||[];
        const reach=tiles.length?Math.max(1,...tiles.map(([x,y])=>(x-e.x)*e.dx+(y-e.y)*e.dy)):e.size;
        const travel=out(p*2.2)*reach*32;
        const x=cx+e.dx*travel,y=cy+e.dy*travel;
        const width=tiles.length?Math.max(...tiles.map(([x,y])=>Math.abs((x-e.x)*e.dy-(y-e.y)*e.dx)))*2+1:3;
        const cross=Math.max(32,width*32*(.55+.45*rise));
        if(e.mode==='beam'){
          drawForm(g,e.asset,cx+e.dx*reach*16,cy+e.dy*reach*16,reach*32,60,env,angle);
          light(g,cx,cy,38,color,env*.4);
        }else if(e.mode==='fan'){
          for(let j=-2;j<=2;j++){const a=angle+j*.16;drawForm(g,36,cx+Math.cos(a)*travel,cy+Math.sin(a)*travel,48,22,env,a);}
        }else{
          const orient=e.mode==='iceWave'||e.mode==='fireWave'||e.mode==='ghostWave'?angle+Math.PI/2:angle;
          drawForm(g,e.asset,x,y-6,cross,Math.max(50,cross*.66),env,orient);
          if(e.mode==='voidWave')flare(g,x,y,Math.min(95,cross),env*.6);
          if(e.mode==='iceWave'||e.mode==='fracture'||e.mode==='electricWave'){
            for(const [u,v,d] of sample(e,compact?4:8)){
              if(d*32>travel+28)continue;
              const [qx,qy]=toScreen(u,v);drawForm(g,e.asset,qx,qy-6,54,48,env*.38,orient);
            }
          }
          const clipped=tileClip(g,e,toScreen);
          fragments(g,e,x,y,p,54,compact?4:10,color);
          if(clipped)g.restore();
        }
        continue;
      }
      if(fields.has(e.mode)){
        const center=['glacier','singularity'].includes(e.mode)?[e.hitX??tx,e.hitY??ty]:[e.x,e.y];
        const [x,y]=toScreen(...center);
        if(impactAge<0){
          const a=Math.min(.85,age*2.8);
          const grow=Math.min(1,.18+age);
          if(e.mode==='blackhole'||e.mode==='singularity'){drawForm(g,e.asset,x,y-13,size*grow,size*grow,a);flare(g,x,y-13,95,a*.55);fragments(g,e,x,y,clamp(age/.7),size*.45,compact?6:14,color,true);}
          else if(e.mode==='storm'||e.mode==='lich')drawForm(g,e.asset,x,y-size*.18,size*grow,size*grow,a*.65);
          else light(g,x,y,size*.3,color,a*.35);
          continue;
        }
        const cover=e.mode==='glacier'||e.mode==='singularity'?size:size*.92;
        const sampled=sample(e,compact?5:9);
        if(e.mode==='storm'){
          drawForm(g,e.asset,x,y-58,cover,cover*.9,env*(.85+.15*Math.sin(age*35)));
          for(const [u,v] of sampled){const [qx,qy]=toScreen(u,v);drawForm(g,0,qx,qy-27,24,70,env*.8,Math.PI/2);}
        }else if(e.mode==='arrowRain'||e.mode==='spiritRain'){
          for(let j=0;j<sampled.length;j++){
            const [u,v]=sampled[j],[qx,qy]=toScreen(u,v);
            const f=clamp(p*2.5-j*.055);
            drawForm(g,e.mode==='arrowRain'?36:e.asset,qx,qy-80*(1-f),38,76,env,Math.PI/2);
            light(g,qx,qy,21,color,(1-f)*env*.3);
          }
          drawForm(g,e.asset,x,y-40,cover,cover*.8,env*.74);
        }else if(e.mode==='pressure'){
          drawForm(g,e.asset,x,y,cover*(.2+.8*rise),cover*(.16+.52*rise),env);
        }else if(e.mode==='blackhole'||e.mode==='singularity'){
          const collapse=1.1-.62*out(p*1.75);
          drawForm(g,e.asset,x,y-12,cover*collapse,cover*collapse,env,Math.sin(age*2)*.08);
          flare(g,x,y-12,Math.min(188,size*.7),env*(1+Math.sin(p*Math.PI))*.75);
          fragments(g,e,x,y,p,size*.6,compact?8:18,color,p<.6);
        }else if(e.mode==='lich'){
          drawForm(g,e.asset,x,y-60,cover,cover*(.55+.45*rise),env);
          for(const [u,v] of sampled){const [qx,qy]=toScreen(u,v);drawForm(g,47,qx,qy,34,50,env*.7,rand(e.seed,u+v)*.7);}
        }else{
          // Individual material pieces rise, lean, break away and settle.
          const height=e.mode==='volcano'?cover*.91:e.mode==='rootField'?cover*.82:cover*.9;
          drawForm(g,e.asset,x,y-30,cover,height*(.25+.75*rise),env);
          for(let j=0;j<sampled.length;j++){
            const [u,v,d]=sampled[j],[qx,qy]=toScreen(u,v);
            const q=clamp(p*2.8-d*.09);
            if(q>0)drawForm(g,e.mode==='volcano'?12:e.mode==='rootField'?2:1,qx,qy-12,
              55,60*(.5+.5*out(q)),env*.72, (rand(e.seed,j)-.5)*.28);
          }
        }
        light(g,x,y,cover*.55,color,env*.32);
        fragments(g,e,x,y,p,cover*.52,compact?8:18,color);
        continue;
      }
      if(e.mode==='wall'){
        if(time<e.explodeAt){const a=clamp(age*5);drawForm(g,e.asset,cx,cy-18,90,110,a);light(g,cx,cy-14,40,color,.20+age*.07);}
        else{const q=clamp((time-e.explodeAt)/e.duration);drawForm(g,27,cx,cy,size*out(q*4),size*.68*out(q*4),1-q);fragments(g,e,cx,cy,q,size*.68,compact?10:22,e.ice?colors.ice:color);}
      }else if(e.mode==='slash'||e.mode==='heavySlash'){
        const s=e.weapon==='club'?.83:e.weapon==='axe'?1.13:1;
        const rot=angle+(p-.5)*Math.PI*2;
        drawForm(g,e.asset,cx,cy-3,size*s*(.8+.2*rise),size*.85,env,rot);
        if(e.ice)drawForm(g,35,cx,cy,size*1.1,size*.82,env*.58,rot);
        fragments(g,e,cx,cy,p,size*.62,compact?6:12,e.ice?colors.ice:color);
      }else if(e.mode==='throw'){
        const [x,y]=aim(e),[qx,qy]=toScreen(x,y);
        const f=age<.62?out(age/.62):1-clamp((age-.62)/.53);
        const px=cx+(qx-cx)*f,py=cy+(qy-cy)*f-Math.sin(f*Math.PI)*12;
        if(e.weapon==='axe')drawForm(g,e.asset,px,py,50,50,Math.max(0,1-age/1.4),age*17);
        else if(state.drawWeapon){g.save();g.globalAlpha=env;state.drawWeapon(px,py,age*17,36,e.weapon,e.ice);g.restore();}
        if(e.ice)drawForm(g,35,px,py,32,32,env*.4,age*8);
      }else if(e.mode==='chains'){
        const targets=e.targetPoints.length?e.targetPoints:(e.target?[e.target]:[]);
        for(const target of targets.slice(0,compact?5:10)){
          const [x,y]=toScreen(target.px??target.x,target.py??target.y);
          drawForm(g,e.asset,x,y-7,54*(.6+.4*rise),56,env,Math.sin(age*4)*.07);
          if(e.ice)light(g,x,y,30,colors.ice,env*.24);
        }
      }else if(e.mode==='dash'){
        const f=out(age/.28),length=e.dashSteps!==undefined?e.dashSteps*32:size;
        for(let j=0;j<3;j++){const d=Math.max(0,f-j*.18)*length;drawForm(g,e.asset,cx+e.dx*d,cy+e.dy*d-5,74,40,env*(1-j*.22),angle);}
      }
    }
  }
  return {profiles,events,stats,ready,start,scope,impact,draw,refract,get current(){return current;}};
})();
