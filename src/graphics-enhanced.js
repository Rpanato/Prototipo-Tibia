/* Overhaul Gráfico 01 — extensão exclusivamente visual, independente da simulação.
 * Carregar DEPOIS de game.js. Sem alteração de colisão, cast, dano, rede, save ou entrada.
 * Materiais e alturas são inferidos/procedurais (não são PBR autorados nem DLSS neural). */
(() => {
  'use strict';
  if (window.__graphics01 || !window.__game || typeof render !== 'function') return;
  const base = {render, drawLighting, contactShadow, drawExtMobs};
  const pixelDraw = window.drawPixelChar;
  const originalImage = mainCtx.drawImage.bind(mainCtx);
  const W=VIEW_PX_W,H=VIEW_PX_H;
  const profiles = {original:{label:'Original'},enhanced:{label:'Enhanced',scale:0.85,lights:5,fog:0.42},cinematic:{label:'Cinematic',scale:1,lights:8,fog:1}};
  let mode='enhanced', renderer=null, capturing=false, frameActive=false, extLit=false, failures=0, frameLights=[], frameCam=[0,0], fps=60, lastFrame=0, uiTick=0, renderCount=0, gpuMs=0, autoScale=1, slow=0, fast=0;
  try {const v=localStorage.getItem('graphics01-mode');if(profiles[v])mode=v;}catch(_){}
  const mask=document.createElement('canvas');mask.width=canvas.width;mask.height=canvas.height;
  const maskCtx=mask.getContext('2d');maskCtx.imageSmoothingEnabled=true;
  const terrain=document.createElement('canvas');terrain.width=MAP.w;terrain.height=MAP.h;
  const terrainCtx=terrain.getContext('2d');
  const mapData=terrainCtx.createImageData(MAP.w,MAP.h);
  for(let y=0;y<MAP.h;y++)for(let x=0;x<MAP.w;x++){
    const i=(y*MAP.w+x)*4, wall=blocked(x,y), n=fbm(x*.29,y*.29,7491), near=blocked(x,y-1)||blocked(x-1,y)||blocked(x+1,y)||blocked(x,y+1);
    mapData.data[i]=wall?255:0;
    mapData.data[i+1]=wall?0:Math.round(255*Math.max(0,Math.min(1,(n-.43)*2.6+(near?.10:0))));
    mapData.data[i+2]=Math.round(255*(wall?.83:.30+.45*hash2(x,y,8372)));
    mapData.data[i+3]=255;
  }
  terrainCtx.putImageData(mapData,0,0);
  const lightMap=document.createElement('canvas');lightMap.width=LIGHT_BW;lightMap.height=LIGHT_BH;
  const lightCtx=lightMap.getContext('2d'),lightData=lightCtx.createImageData(LIGHT_BW,LIGHT_BH);
  const waterPoints=DRIP_POINTS.map(d=>[d.x+.5,d.y+.65]);
  const output=document.createElement('canvas');
  const vs=`#version 300 es
  precision highp float;
  out vec2 uv;
  void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));uv=p;gl_Position=vec4(p*2.0-1.0,0.,1.);}`;
  const fs=`#version 300 es
  precision highp float;
  in vec2 uv;out vec4 frag;
  uniform sampler2D scene,material,terrain,emission,field;
  uniform vec2 logical,sourceRes,mapSize,cam,gridOrigin,gridSize,playerPos;
  uniform float time,fogStrength,roomDark,cinema,grain,rx;
  uniform int lightCount,pointCount;
  uniform vec4 lights[8],colors[8];
  uniform vec2 water[8];
  float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
  float sat(float x){return clamp(x,0.,1.);}
  float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float noise(vec2 p){vec2 f=fract(p),i=floor(p);vec2 u=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x),u.y);}
  vec3 tile(vec2 w){if(any(lessThan(w,vec2(0)))||any(greaterThanEqual(w,mapSize)))return vec3(1,0,1);return texture(terrain,(floor(w)+.5)/mapSize).rgb;}
  float occlude(vec2 w,vec2 lightP,float wall,float actor){
    vec2 dp=lightP-w;float d=length(dp);if(d<.7)return 1.;
    float occ=0.;for(int j=1;j<=7;j++){
      float t=float(j)/8.;vec2 p=w+dp*t;float solid=tile(p).r;
      if(j==1 && wall>.5)solid*=.20;occ=max(occ,solid*(.65+.25*sin(t*3.14159)));
    }
    return 1.-occ*.94;
  }
  vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
  vec3 toLinear(vec3 c){return pow(max(c,vec3(0)),vec3(2.2));}
  vec3 getScene(vec2 p){return texture(scene,clamp(p,vec2(.001),vec2(.999))).rgb;}
  void main(){
    vec2 st=vec2(uv.x,1.-uv.y); vec2 px=1./sourceRes;
    vec2 p=st*logical,w=cam+p/32.;vec3 mt=tile(w);float wall=mt.r;
    vec4 actorTex=texture(material,st);float actor=smoothstep(.12,.7,actorTex.a);
    vec4 em=texture(emission,st);float emA=em.a;vec3 emit=em.rgb*emA;
    float chroma=max(max(emit.r,emit.g),emit.b)-min(min(emit.r,emit.g),emit.b);
    float heat=smoothstep(.10,.45,emit.r-emit.b)*emA;
    float ice=smoothstep(.08,.38,emit.b-emit.r)*emA;
    vec2 distort=vec2(noise(w*13.+vec2(time*3.,0.))-.5,noise(w*12.-vec2(0.,time*2.))-.5)*px*3.5*heat*cinema;
    vec3 raw=getScene(st+distort); float l=lum(raw);
    // Gradientes da imagem e micro-altura estável no mundo: bump/normal procedural.
    vec2 nstep=px*2.;float dx=lum(getScene(st+vec2(nstep.x,0)))-lum(getScene(st-vec2(nstep.x,0)));
    float dy=lum(getScene(st+vec2(0,nstep.y)))-lum(getScene(st-vec2(0,nstep.y)));
    float micro=noise(w*12.0), microX=noise((w+vec2(.025,0))*12.)-micro,microY=noise((w+vec2(0,.025))*12.)-micro;
    vec3 n=normalize(vec3(-dx*(1.65+actor*.5)-microX*.20*(1.-actor),-dy*1.65-microY*.20*(1.-actor),.83));
    float wet=mt.g*smoothstep(.35,.62,noise(w*2.1))*(1.-wall)*(1.-actor);
    float ripple=0.;for(int i=0;i<8;i++){if(i>=pointCount)break;float d=length((w-water[i])*vec2(1.,1.35));float rr=1.-smoothstep(.05,.72,d);wet=max(wet,rr*.84*(1.-wall)*(1.-actor));ripple+=sin(d*34.-time*5.5)*rr;}
    float cmax=max(raw.r,max(raw.g,raw.b)),cmin=min(raw.r,min(raw.g,raw.b));
    float metal=actor*smoothstep(.26,.72,l)*(1.-smoothstep(.13,.44,cmax-cmin));
    float cloth=actor*(1.-metal);float rough=mix(mt.b,.65,actor);rough=mix(rough,.18,max(metal,wet*.92));
    float gloss=1.-rough;
    float ao=1.;vec2 f=fract(w);ao-= (1.-wall)*(1.-actor)*.17*(tile(w+vec2(-.6,0)).r*(1.-f.x)+tile(w+vec2(.6,0)).r*f.x+tile(w+vec2(0,-.6)).r*(1.-f.y)+tile(w+vec2(0,.6)).r*f.y);
    // Campo BFS original preserva a semântica de oclusão e luz negativa do Hollow.
    vec2 guv=(w-gridOrigin+.5)/gridSize;vec3 fLight=texture(field,clamp(guv,0.,1.)).rgb*3.-1.;
    float pd=length(w-playerPos);float amb=(.28+.15*(1.-smoothstep(0.,9.,pd)))*(1.-roomDark*.45);
    vec3 irradiance=vec3(.64,.72,.94)*amb*ao + max(fLight,0.)*.23;
    vec3 spec=vec3(0),fog=vec3(0),reflectLight=vec3(0);float neg=max(-min(fLight.r,min(fLight.g,fLight.b)),0.);
    for(int i=0;i<8;i++){
      if(i>=lightCount)break;
      vec4 li=lights[i],co=colors[i];vec2 delta=li.xy-w;float d=length(delta);
      float fall=pow(sat(1.-d/(li.z+.65)),1.4);if(fall<.006)continue;
      float vis=occlude(w,li.xy,wall,actor);float k=li.w*fall;
      if(k<0.){neg+=-k*.65;continue;}
      vec3 L=normalize(vec3(delta,1.45+co.a)); float diffuse=max(.18,dot(n,L));
      vec3 color=toLinear(co.rgb)*k*vis;
      irradiance+=color*(.55+.95*diffuse);vec3 halfway=normalize(L+vec3(0,0,1));
      float s=pow(max(0.,dot(n,halfway)),mix(8.,62.,gloss));
      spec+=color*s*(.035+metal*.80+wet*.62+cloth*.11);
      float stretched=length(vec2(delta.x*1.85,delta.y*.53));
      reflectLight+=color*pow(sat(1.-stretched/(li.z+.1)),4.)*wet*.27;
      fog+=color*pow(fall,1.2)*(.12+.20*co.a);
    }
    float shadow=max(.17,1.-neg*.61);vec3 albedo=toLinear(raw);
    // Emissão não perde a identidade quando a superfície entra em sombra.
    vec3 rgb=(albedo*irradiance+spec+reflectLight)*shadow;
    rgb+=toLinear(emit)*(.2+.32*chroma);
    rgb+=toLinear(raw)*metal*.095;
    // Reflexo estilizado screen-space em regiões molhadas, sem duplicar a interface.
    if(wet>.10){vec2 local=fract(w);vec2 rUV=st+vec2((noise(w*12.+time*.8)-.5)*.006+ripple*.0015,-(.015+local.y*.017));
      vec3 ref=getScene(rUV);rgb+=toLinear(ref)*wet*.10*(.65+cinema*.55)*max(.25,lum(irradiance));}
    // Luz volumétrica aproximada: densidade em coordenadas do mundo, luz e parede limitam o véu.
    float density=smoothstep(.25,.86,noise(w*.58+vec2(time*.055,-time*.025))*.7+noise(w*1.6-vec2(time*.035,0))*.3);
    rgb+=fog*density*fogStrength*(1.-wall*.76)*(1.-actor*.72)*shadow;
    // Refração cromática somente na manifestação fria, não em HUD ou cenário inteiro.
    if(ice>.03 && cinema>.5){vec3 split=vec3(getScene(st+px*vec2(2,0)).r,raw.g,getScene(st-px*vec2(2,0)).b);rgb+=toLinear(split)*ice*.075;}
    vec2 center=st-.5;float vignette=1.-smoothstep(.27,.77,length(center*vec2(1.12,1.)))*(.13+cinema*.12);
    rgb*=vignette;
    rgb=pow(aces(rgb*1.34),vec3(1./2.2));
    rgb=mix(rgb,raw,max(0.,emA*.35));
    rgb+= (hash(floor(w*64.))-.5)*grain*(1.-actor*.75)*(1.-emA);
    frag=vec4(clamp(rgb,0.,1.),1.);
  }`;
  const aa=`#version 300 es
  precision highp float;in vec2 uv;out vec4 frag;uniform sampler2D image;uniform vec2 res;
  float lum(vec3 c){return dot(c,vec3(.299,.587,.114));}
  void main(){vec2 p=1./res;vec3 m=texture(image,uv).rgb,n=texture(image,uv+vec2(0,p.y)).rgb,s=texture(image,uv-vec2(0,p.y)).rgb,e=texture(image,uv+vec2(p.x,0)).rgb,w=texture(image,uv-vec2(p.x,0)).rgb;
  float lo=min(lum(m),min(min(lum(n),lum(s)),min(lum(e),lum(w)))),hi=max(lum(m),max(max(lum(n),lum(s)),max(lum(e),lum(w))));
  float a=smoothstep(.07,.30,hi-lo);vec3 edge=abs(lum(n)-lum(s))>abs(lum(e)-lum(w))?(e+w)*.5:(n+s)*.5;frag=vec4(mix(m,edge,a*.29),1.);}`;
  function build(){
    const gl=output.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:true,powerPreference:'high-performance'});
    if(!gl)return null;
    function shader(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;}
    function program(s){const p=gl.createProgram(),v=shader(gl.VERTEX_SHADER,vs),f=shader(gl.FRAGMENT_SHADER,s);gl.attachShader(p,v);gl.attachShader(p,f);gl.linkProgram(p);gl.deleteShader(v);gl.deleteShader(f);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));return p;}
    function tex(filter){const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,filter);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,filter);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);return t;}
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
    const p=program(fs),post=program(aa),tx=[tex(gl.LINEAR),tex(gl.LINEAR),tex(gl.NEAREST),tex(gl.LINEAR),tex(gl.LINEAR)],target=tex(gl.LINEAR),fb=gl.createFramebuffer();
    const vao=gl.createVertexArray();gl.bindVertexArray(vao);let sw=0,sh=0;
    const uniforms=new Map();function loc(prog,n){const key=(prog===p?'p:':'a:')+n;if(!uniforms.has(key))uniforms.set(key,gl.getUniformLocation(prog,n));return uniforms.get(key);}
    function upload(i,src){gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,tx[i]);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src);}
    upload(2,terrain);
    return {gl,draw(camX,camY,grid,selected){
      if(gl.isContextLost())throw Error('contexto perdido');
      const cfg=profiles[mode],scale=cfg.scale*autoScale*(quality==='baixo'?.72:quality==='medio'?.87:1);
      const nw=Math.max(2,Math.round(canvas.width*scale)),nh=Math.max(2,Math.round(canvas.height*scale));
      if(sw!==nw||sh!==nh){sw=nw;sh=nh;output.width=sw;output.height=sh;gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,target);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,sw,sh,0,gl.RGBA,gl.UNSIGNED_BYTE,null);gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,target,0);if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('framebuffer incompleto');}
      for(let i=0;i<grid.r.length;i++){let j=i*4;lightData.data[j]=Math.round(Math.min(1,Math.max(0,(grid.r[i]+1)/3))*255);lightData.data[j+1]=Math.round(Math.min(1,Math.max(0,(grid.g[i]+1)/3))*255);lightData.data[j+2]=Math.round(Math.min(1,Math.max(0,(grid.b[i]+1)/3))*255);lightData.data[j+3]=255;}
      lightCtx.putImageData(lightData,0,0);
      upload(0,canvas);upload(1,mask);upload(3,composeMagicForBloom());upload(4,lightMap);
      gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.viewport(0,0,sw,sh);gl.useProgram(p);
      const names=['scene','material','terrain','emission','field'];for(let i=0;i<5;i++){gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,tx[i]);gl.uniform1i(loc(p,names[i]),i);}
      const u2=(n,a,b)=>gl.uniform2f(loc(p,n),a,b),u1=(n,a)=>gl.uniform1f(loc(p,n),a);
      u2('logical',W,H);u2('sourceRes',canvas.width,canvas.height);u2('mapSize',MAP.w,MAP.h);u2('cam',camX,camY);u2('gridOrigin',grid.gx0,grid.gy0);u2('gridSize',grid.bw,grid.bh);u2('playerPos',player.px+.5,player.py+.5);
      u1('time',gameTime);u1('fogStrength',cfg.fog);u1('roomDark',roomDarken);u1('cinema',mode==='cinematic'?1:0);u1('grain',mode==='cinematic'?.015:.002);
      const l=new Float32Array(32),c=new Float32Array(32);selected.forEach((s,i)=>{let j=i*4;l.set([s.x+.5,s.y+.5,s.radius,s.intensity],j);c.set([s.rgb[0]/255,s.rgb[1]/255,s.rgb[2]/255,s.kind==='torch'?.45:s.kind==='spell'?.22:0],j);});
      gl.uniform1i(loc(p,'lightCount'),selected.length);gl.uniform4fv(loc(p,'lights[0]'),l);gl.uniform4fv(loc(p,'colors[0]'),c);
      const wp=new Float32Array(16);waterPoints.slice(0,8).forEach((v,i)=>wp.set(v,i*2));gl.uniform1i(loc(p,'pointCount'),Math.min(8,waterPoints.length));gl.uniform2fv(loc(p,'water[0]'),wp);
      gl.drawArrays(gl.TRIANGLES,0,3);
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,sw,sh);gl.useProgram(post);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,target);gl.uniform1i(loc(post,'image'),0);gl.uniform2f(loc(post,'res'),sw,sh);gl.drawArrays(gl.TRIANGLES,0,3);
      if(gl.getError()!==gl.NO_ERROR)throw Error('erro GPU');
      mainCtx.save();mainCtx.globalAlpha=1;mainCtx.globalCompositeOperation='source-over';mainCtx.imageSmoothingEnabled=true;originalImage(output,0,0,W,H);mainCtx.restore();
    }};
  }
  const bar=document.createElement('div');bar.id='graphics01';bar.innerHTML='<div class="g01-switch" role="group" aria-label="Modo gráfico"><button type="button" data-mode="original">Original</button><button type="button" data-mode="enhanced">Enhanced</button><button type="button" data-mode="cinematic">Cinematic</button></div><span id="graphics01-status" aria-live="off"></span>';
  const css=document.createElement('style');css.textContent='#graphics01{position:absolute;z-index:8;bottom:43px;left:50%;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:2px;pointer-events:none;max-width:94%;font:10px system-ui;color:#ddd9d1}.g01-switch{display:flex;gap:2px;background:#0b1116e8;border:1px solid #5d6872;border-radius:7px;padding:2px;box-shadow:0 3px 12px #0008;pointer-events:auto}#graphics01 button{min-height:27px;height:27px;min-width:64px;font:600 11px system-ui;padding:2px 7px;border-radius:4px;background:transparent;color:#b8c1cc;border:1px solid transparent}#graphics01 button[aria-pressed=true]{background:#c9dbe6;color:#162633;border-color:#ecf3f8}#graphics01-status{background:#10161cc9;border-radius:4px;padding:2px 5px;white-space:nowrap}';document.head.appendChild(css);document.getElementById('stage').appendChild(bar);
  let backend='aguardando';
  function refresh(){bar.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode)));const s=bar.querySelector('#graphics01-status');s.textContent=mode==='original'?'Canvas original · '+Math.round(fps)+' FPS':backend+' · '+Math.round(fps)+' FPS · '+Math.round(autoScale*100)+'% escala adaptativa';}
  function choose(v){if(!profiles[v])return false;mode=v;autoScale=1;slow=fast=0;failures=0;try{localStorage.setItem('graphics01-mode',v);}catch(_){}refresh();return true;}
  bar.querySelectorAll('button').forEach(b=>b.addEventListener('click',e=>{e.stopPropagation();choose(b.dataset.mode);b.blur();}));
  try{renderer=build();backend=renderer?'WebGL 2':'Fallback Canvas2D';}catch(e){backend='Fallback Canvas2D';console.warn('[Graphics01] GPU indisponível',e);}
  output.addEventListener('webglcontextlost',e=>{e.preventDefault();renderer=null;backend='Fallback Canvas2D';});output.addEventListener('webglcontextrestored',()=>{try{renderer=build();backend=renderer?'WebGL 2':'Fallback Canvas2D';}catch(_){}});
  refresh();
  // Captura de silhuetas de criaturas a partir dos desenhos atuais, sem substituir artes.
  mainCtx.drawImage=function(img,...args){originalImage(img,...args);if(renderer&&capturing&&(img===sheet||img===vocSheet||(typeof mobSheet!=='undefined'&&img===mobSheet))){try{maskCtx.save();const t=mainCtx.getTransform();maskCtx.setTransform(t);maskCtx.globalAlpha=mainCtx.globalAlpha;maskCtx.drawImage(img,...args);maskCtx.restore();}catch(_){}}};
  if(typeof pixelDraw==='function'){
    const wrapped=function(g,o){pixelDraw(g,o);if(renderer&&frameActive&&g===mainCtx){maskCtx.save();maskCtx.setTransform(mainCtx.getTransform());pixelDraw(maskCtx,o);maskCtx.restore();}};
    Object.assign(wrapped,pixelDraw);window.drawPixelChar=wrapped;
  }
  function softShadow(cx,cy,w,alpha){
    const g=ctx;g.save();let lx=0,ly=1,best=1e9;for(const L of frameLights){if(L.intensity<=0)continue;const dx=cx-(L.x-frameCam[0]+.5)*TILE,dy=cy-(L.y-frameCam[1]+.5)*TILE,dist=Math.hypot(dx,dy);if(dist>8&&dist<best){best=dist;lx=dx/dist;ly=dy/dist;}}
    g.translate(cx,cy);g.rotate(Math.atan2(ly,lx));g.scale(1,.45);const s=g.createRadialGradient(w*.13,0,0,w*.30,0,w*1.52);s.addColorStop(0,'rgba(0,0,0,'+alpha*.78+')');s.addColorStop(.42,'rgba(0,0,0,'+alpha*.44+')');s.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=s;g.fillRect(-w*1.5,-w*1.5,w*3.4,w*3);g.restore();
    g.save();g.translate(cx,cy);g.scale(1,.33);const r=g.createRadialGradient(0,0,0,0,0,w);r.addColorStop(0,'rgba(0,0,0,'+alpha+')');r.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=r;g.fillRect(-w,-w,2*w,2*w);g.restore();
  }
  contactShadow=function(cx,cy,w,alpha=.42){if(!frameActive)return base.contactShadow(cx,cy,w,alpha);capturing=true;softShadow(cx,cy,w,alpha);};
  function extSprites(camX,camY){if(typeof MOB_DEFS==='undefined'||typeof mobSheet==='undefined'||!mobSheet.complete)return;for(const r of rotworms){if(!r.extMob||r.hp<=0)continue;const d=MOB_DEFS[r.extMob];if(!d)continue;const ph=r.moving?Math.floor(r.walkPhase*2)%3:Math.floor(r.animT*1.4)%3,sx=(r.px-camX)*TILE,sy=(r.py-camY)*TILE;ctx.save();if(r.flashT>0)ctx.globalAlpha=.75;ctx.drawImage(mobSheet,(r.dir*3+ph)*64,d.row*64,64,64,sx-16,sy-34,64,64);ctx.restore();}}
  drawExtMobs=function(camX,camY){if(!extLit)return base.drawExtMobs(camX,camY);for(const r of rotworms){if(!r.extMob||r.hp<=0||!MOB_DEFS[r.extMob]||!mobSheet.complete)continue;hpBar((r.px-camX)*TILE+16,(r.py-camY)*TILE-38,Math.max(0,r.hp/r.maxHp));}};
  function fallback(camX,camY){
    base.drawLighting(camX,camY);if(!lightOn)return;
    const g=mainCtx;g.save();g.globalCompositeOperation='screen';for(const L of frameLights.slice(0,5)){if(L.intensity<=0)continue;let x=(L.x-camX+.5)*TILE,y=(L.y-camY+.5)*TILE,r=L.radius*TILE*.75;const rgb=L.rgb.join(',');const v=g.createRadialGradient(x,y,0,x,y,r);v.addColorStop(0,`rgba(${rgb},${mode==='cinematic'?.10:.05})`);v.addColorStop(1,`rgba(${rgb},0)`);g.fillStyle=v;g.fillRect(x-r,y-r,r*2,r*2);}g.restore();
  }
  drawLighting=function(camX,camY){
    if(!frameActive||!lightOn){capturing=false;return base.drawLighting(camX,camY);}
    if(!renderer){capturing=false;return fallback(camX,camY);}
    try{
      extSprites(camX,camY);extLit=true;capturing=false;
      const grid=computeLightGrid(camX,camY),limit=Math.max(3,profiles[mode].lights-(quality==='baixo'?2:0));
      const visible=grid.sources.filter(s=>s.x>camX-s.radius&&s.y>camY-s.radius&&s.x<camX+VIEW_W+s.radius&&s.y<camY+VIEW_H+s.radius);
      // O campo BFS mantém TODAS as luzes; o passe direcional usa as mais relevantes.
      const sources=visible.slice(0,limit);
      // Suporte físico da tocha, agora iluminado junto ao mundo.
      ctx.save();for(const src of grid.sources){if(src.kind!=='torch')continue;const t=src.torch,x=(t.x+t.dx*.34-camX)*TILE+16,y=(t.y+t.dy*.34-camY)*TILE+8;ctx.fillStyle='#422a16';ctx.fillRect(x-1.5,y+4,3,9);ctx.fillStyle='#80613c';ctx.fillRect(x-3,y+3,6,3);}ctx.restore();
      const start=performance.now();renderer.draw(camX,camY,grid,sources);gpuMs=gpuMs*.9+(performance.now()-start)*.1;renderCount++;backend='WebGL 2';
    }catch(e){capturing=false;extLit=false;failures++;renderer=null;backend='Fallback Canvas2D';console.warn('[Graphics01] fallback',e);base.drawLighting(camX,camY);}
  };
  render=function(){
    const now=performance.now(),dt=now-lastFrame;lastFrame=now;if(dt>0&&dt<250)fps=fps*.93+1000/dt*.07;
    if(mode!=='original'&&renderer){if(dt>26&&dt<250){slow++;fast=0;}else if(dt<19){fast++;slow=0;}else{slow=Math.max(0,slow-1);fast=0;}
      if(slow>28){autoScale=Math.max(.55,autoScale-.09);slow=0;}else if(fast>180){autoScale=Math.min(1,autoScale+.07);fast=0;}}
    frameActive=mode!=='original'&&lightOn;extLit=false;capturing=false;
    if(frameActive){maskCtx.setTransform(1,0,0,1,0,0);maskCtx.clearRect(0,0,mask.width,mask.height);frameCam=[player.px-(VIEW_W-1)/2+camLookX,player.py-(VIEW_H-1)/2+camLookY];frameLights=collectLightSources();}
    try{base.render();}finally{frameActive=false;capturing=false;}
    if(now-uiTick>600){uiTick=now;refresh();}
  };
  window.__graphics01={setMode:choose,get mode(){return mode},get backend(){return backend},get stats(){return {fps,autoScale,gpuMs,renderCount,failures}},profiles};
})();
