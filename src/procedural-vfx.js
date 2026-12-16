/* Runtime spell geometry, in logical screen pixels. No image inputs. */
window.ProceduralSpellArt = (() => {
  const ink = {
    volt: ['#252452','#7474ed','#bdcaff','#f7f4ff'],
    frost: ['#18314e','#528fb4','#a4e2ff','#effcff'],
    bark: ['#211b13','#656036','#b1cb62','#e4ffad'],
    sun: ['#72401f','#c38032','#ffd277','#fff9d6'],
    flame: ['#671d1c','#ed4a18','#ff9d38','#fff1a6'],
    void: ['#0a051b','#4b26aa','#ad86fa','#e8e3ff'],
    blood: ['#330c26','#992753','#ef5276','#ffc4cf'],
    steel: ['#2f303c','#827d82','#e2d8cd','#fff7f0'],
    life: ['#13392c','#358b5c','#74e0a4','#e2ffdb']
  };
  const forms = [
    ['arc','volt',2.8,4], ['spires','frost',1.25,5], ['vine','bark',1.2,4], ['blade','sun',.37,1],
    ['arc','volt',1.9,7], ['spires','frost',1.5,8], ['beam','volt',4.8,3], ['spires','frost',.72,9],
    ['ward','volt',1.45,4], ['storm','volt',1.25,8], ['spires','frost',1.45,12], ['vine','bark',1.5,9],
    ['flame','flame',.6,6], ['tear','void',3.5,3], ['wraith','blood',.86,5], ['flame','flame',1.8,9],
    ['tear','void',3.9,5], ['wraith','blood',1.55,7], ['vortex','void',1.45,4], ['arrow','blood',1.7,1],
    ['ward','void',1.48,2], ['flame','flame',1.3,12], ['vortex','void',1.52,7], ['wraith','blood',1.24,9],
    ['crescent','steel',1.4,1], ['crescent','steel',1.45,3], ['axe','steel',.95,1], ['ring','steel',1.9,3],
    ['spires','steel',1.7,6], ['chain','steel',.87,6], ['plate','steel',.66,3], ['blade','frost',.56,1],
    ['plate','steel',.87,1], ['wake','steel',2.8,7], ['motes','frost',.76,7], ['spires','frost',1.15,3],
    ['arrow','sun',3.2,1], ['arrow','sun',2.55,3], ['wake','sun',2.05,5], ['motes','sun',1.35,13],
    ['wings','sun',1.6,7], ['motes','life',.83,8], ['lantern','sun',.72,1], ['motes','sun',1,5],
    ['flame','flame',1.5,3], ['spires','frost',1.2,3], ['spires','bark',1.7,4], ['wraith','blood',.8,3]
  ];
  const TAU = 2*Math.PI;
  const clamp = (x, low=0, high=1) => Math.max(low,Math.min(high,x));
  function rng(seed) {
    let state = (seed*2654435761)>>>0;
    return () => {
      state ^= state << 13; state ^= state >>> 17; state ^= state << 5;
      return (state>>>0)/4294967296;
    };
  }
  function polygon(g, points, color) {
    g.beginPath();
    for(let i=0;i<points.length;i++){
      const [x,y]=points[i];
      if(i===0)g.moveTo(x,y); else g.lineTo(x,y);
    }
    g.closePath(); g.fillStyle=color; g.fill();
  }
  function line(g, points, color, width) {
    g.beginPath(); g.moveTo(...points[0]);
    for(let i=1;i<points.length;i++)g.lineTo(...points[i]);
    g.strokeStyle=color; g.lineWidth=width; g.lineCap='round'; g.lineJoin='round'; g.stroke();
  }
  function thread(g, points, pal, width) {
    line(g,points,pal[1]+'60',width*3.8);
    line(g,points,pal[2],width);
    line(g,points,pal[3],width*.38);
  }
  function ellipse(g,x,y,rx,ry,color,width=0,a=0,b=TAU) {
    g.beginPath(); g.ellipse(x,y,rx,ry,0,a,b);
    if(width){g.strokeStyle=color;g.lineWidth=width;g.stroke();}
    else{g.fillStyle=color;g.fill();}
  }
  function shard(g,x,y,width,height,lean,pal) {
    const tip=[x+lean,y-height], flank=[x+width*.19,y-height*.2];
    polygon(g,[[x-width,y],[x-width*.67,y-height*.44],tip,[x+width,y-height*.2],[x+width*.61,y+.02]],pal[0]);
    polygon(g,[[x-width*.82,y],[x-width*.52,y-height*.44],tip,flank],pal[1]);
    polygon(g,[tip,[x+width*.82,y-height*.21],flank],pal[2]);
    line(g,[[x-width*.52,y-height*.44],tip,flank],pal[3]+'bf',.009);
  }
  function ribbon(g, center, width, pal) {
    const left=[],right=[];
    for(let i=0;i<center.length;i++){
      const p=center[i],next=center[Math.min(i+1,center.length-1)],prev=center[Math.max(i-1,0)];
      const a=Math.atan2(next[1]-prev[1],next[0]-prev[0])+Math.PI/2;
      const r=width*(.13+.87*Math.sin(Math.PI*i/(center.length-1)));
      left.push([p[0]+r*Math.cos(a),p[1]+r*Math.sin(a)]);
      right.unshift([p[0]-r*Math.cos(a),p[1]-r*Math.sin(a)]);
    }
    polygon(g,left.concat(right),pal[1]+'a0');
    line(g,left,pal[2]+'d5',.014);
    line(g,center,pal[3]+'bf',.008);
  }
  const painters = {
    arc(g,pal,n,t,r){
      for(let j=0;j<Math.min(3,n-1);j++){
        const points=Array.from({length:n+3},(_,i)=>[i/(n+2)-.5,(r()-.5)*.44*Math.sin(i/(n+2)*Math.PI)+Math.sin(i*2-t*24)*.10]);
        thread(g,points,pal,.028-j*.004);
        const k=2+j;
        thread(g,[points[k],[points[k][0]+.14,points[k][1]-.20],[points[k][0]+.31,points[k][1]-.34]],pal,.013);
      }
    },
    spires(g,pal,n,t,r){
      for(let j=0;j<n;j++){
        const x=(j/(n-1)-.5)*.84;
        const h=(.29+r()*.57)*(1-Math.abs(x)*.4);
        shard(g,x,.40-r()*.15,.055+r()*.047,h,(r()-.5)*.28+Math.sin(t*5+j)*.035,pal);
      }
    },
    vine(g,pal,n,t,r){
      for(let j=0;j<n;j++){
        const angle=j/n*TAU, bend=(r()-.5)*.48;
        const points=Array.from({length:11},(_,i)=>{
          const p=i/10, a=angle+bend*p+Math.sin(t*5+p*4+j)*.10*p;
          return [Math.cos(a)*p*.47,Math.sin(a)*p*.44];
        });
        ribbon(g,points,.048,pal);
      }
    },
    blade(g,pal,n,t){
      polygon(g,[[0,-.49],[.21,-.31],[.13,.22],[0,.34],[-.13,.22],[-.21,-.31]],pal[1]);
      polygon(g,[[0,-.49],[.21,-.31],[0,.30],[-.08,-.20]],pal[3]);
      line(g,[[-.38,.25],[.38,.25]],pal[2],.08);
      line(g,[[0,.24],[0,.48]],pal[1],.13);
      ellipse(g,0,-.25,.22,.19,pal[2]+'3c',.015,0,TAU*(.62+.25*Math.sin(t*5)));
    },
    beam(g,pal,n,t){
      for(let i=0;i<n;i++){
        const points=Array.from({length:14},(_,j)=>[j/13-.5,Math.sin(j*.9+i*2+t*17)*(.07+i*.035)]);
        thread(g,points,pal,.028);
      }
      line(g,[[-.5,0],[.5,0]],pal[3],.042);
    },
    ward(g,pal,n,t){
      ellipse(g,0,0,.46,.47,pal[0]+'5b');
      for(let j=0;j<n;j++){
        const a=t*1.4+j*TAU/n;
        ellipse(g,0,0,.47-j*.038,.46-j*.047,pal[j%2+1]+'c5',.018,a,a+3.15);
        const x=Math.cos(a)*.44,y=Math.sin(a)*.44;
        ellipse(g,x,y,.039,.036,pal[3]);
      }
    },
    storm(g,pal,n,t,r){
      for(let j=0;j<n;j++){
        const x=(r()-.5)*.82,y=(r()-.5)*.33-.13;
        ellipse(g,x,y,.11+r()*.10,.07+r()*.10,pal[0]+'90');
        if(j%2===0)thread(g,[[x,y],[x+.07,y+.17],[x-.02,y+.29],[x+.06,.49]],pal,.016+Math.sin(t*20+j)*.006);
      }
    },
    flame(g,pal,n,t,r){
      for(let j=0;j<n;j++){
        const base=(j/(n-1)-.5)*.87, height=(.43+r()*.52)*(1-Math.abs(base)*.54);
        const points=Array.from({length:13},(_,i)=>{
          const p=i/12;
          return [base*(1-p*.55)+Math.sin(p*6+t*10+j)*.15*p,.43-p*height];
        });
        ribbon(g,points,.105, pal);
        const [x,y]=points[10];
        ellipse(g,x+Math.sin(t*6+j)*.06,y-.08,.015,.028,pal[2]+'c0');
      }
    },
    tear(g,pal,n,t){
      const points=Array.from({length:13},(_,i)=>{
        const p=i/12;
        return [p-.5,Math.sin(p*9+t*6)*Math.sin(Math.PI*p)*.24];
      });
      ribbon(g,points,.14,pal);
      for(let j=0;j<n;j++){
        const p=points[2+j*2];
        line(g,[p,[p[0]-.12,p[1]+.27*Math.cos(j*2+t*4)]],pal[2]+'a0',.011);
      }
    },
    wraith(g,pal,n,t,r){
      for(let j=0;j<n;j++){
        const x=(r()-.5)*.71, y=(r()-.5)*.31-.18;
        const path=Array.from({length:12},(_,i)=>{const p=i/11;return [x*(1-.3*p)+Math.sin(p*6+t*5+j)*.13*p,y+p*.60];});
        ribbon(g,path,.059,pal);
        if(j%2===0)ellipse(g,x,y,.061,.075,pal[1]+'90');
      }
      ellipse(g,-.07,-.11,.034,.015,pal[3]);
      ellipse(g,.07,-.11,.034,.015,pal[3]);
    },
    arrow(g,pal,n,t){
      for(let j=0;j<n;j++){
        const y=(j-(n-1)/2)*.18;
        thread(g,[[-.47,y+Math.sin(t*11+j)*.12],[-.05,y],[.37,y]],pal,.033);
        polygon(g,[[.49,y],[.26,y-.10],[.31,y],[.26,y+.10]],pal[3]);
        line(g,[[-.38,y-.10],[-.29,y],[-.39,y+.09]],pal[2],.023);
      }
    },
    vortex(g,pal,n,t){
      ellipse(g,0,0,.23,.23,pal[0]);
      for(let j=0;j<n;j++){
        const points=Array.from({length:19},(_,i)=>{
          const p=i/18, a=2.9*p+j*TAU/n-t*(2+j*.06), radius=.24+.24*p;
          return [Math.cos(a)*radius,Math.sin(a)*radius*.82];
        });
        ribbon(g,points,.021,pal);
      }
    },
    crescent(g,pal,n,t){
      for(let j=0;j<n;j++){
        const points=Array.from({length:18},(_,i)=>{
          const a=-2.8+i/17*3.1;
          return [( .45-j*.075)*Math.cos(a),(.47-j*.067)*Math.sin(a)+.15+Math.sin(t*11+j)*.03];
        });
        ribbon(g,points,.045,pal);
      }
    },
    axe(g,pal){
      line(g,[[-.25,.43],[.13,-.38]],'#7c5232',.078);
      polygon(g,[[.03,-.32],[.39,-.43],[.43,-.22],[.31,-.07],[.04,-.10],[.15,-.22]],pal[1]);
      line(g,[[.39,-.43],[.43,-.22],[.31,-.07]],pal[3],.035);
    },
    ring(g,pal,n,t,r){
      for(let j=0;j<n*4;j++){
        const a=j*TAU/(n*4)+t*.4;
        ellipse(g,0,0,.33+r()*.15,.29+r()*.15,pal[j%2+1]+'a8',.018,a,a+.31+r()*.22);
      }
    },
    chain(g,pal,n,t){
      for(let j=0;j<n;j++){
        const x=Math.sin(j*1.8+t*4)*.20, y=j/(n-1)*.79-.42;
        ellipse(g,x,y,.20-j*.011,.108,pal[0],.09);
        ellipse(g,x,y,.20-j*.011,.108,pal[2],.039);
        ellipse(g,x,y-.026,.18-j*.01,.085,pal[3],.012,3.1,5.8);
      }
    },
    plate(g,pal,n,t){
      const nudge=Math.sin(t*7)*.035;
      for(const side of [-1,1]){
        polygon(g,[[0,-.37],[side*.28,-.45],[side*.45,-.28],[side*.32,.22],[side*.12,.47],[0,.39]],pal[0]);
        polygon(g,[[side*.02,-.32],[side*.27,-.39],[side*.39,-.25],[side*.30,.13],[side*.13,.32]],pal[1]);
        line(g,[[side*.03,.36],[side*.22+nudge,.11],[side*.36,-.25],[side*.25,-.40]],pal[2],.026);
      }
      if(n>1)ellipse(g,0,0,.48,.47,pal[3]+'75',.019,Math.PI*.08,Math.PI*.94);
    },
    wake(g,pal,n,t){
      for(let j=0;j<n;j++){
        const y=(j/(n-1)-.5)*.77;
        ribbon(g,[[-.49,y],[.02,y*.8+.09*Math.sin(t*13+j)],[.49,y*.31]],.035,pal);
      }
    },
    motes(g,pal,n,t,r){
      for(let j=0;j<n;j++){
        const a=j*2.4+t*2.1, h=((r()+t*(.37+r()*.34))%1)-.5;
        const x=Math.cos(a)*(.17+r()*.29), y=.5-h-.5;
        thread(g,[[x-.11*Math.sin(a),y+.12],[x,y]],pal,.015);
        ellipse(g,x,y,.017,.024,pal[3]);
      }
    },
    wings(g,pal,n,t){
      for(const side of [-1,1])for(let j=0;j<n;j++){
        const f=j/n,a=Math.sin(t*5)*.11;
        ribbon(g,[[side*.03,.24],[side*(.20+f*.08),.06-f*.17],[side*(.47-f*.14),-.08-f*.37+a]],.04,pal);
      }
    },
    lantern(g,pal,n,t){
      ellipse(g,0,0,.45,.47,pal[1]+'53');
      polygon(g,[[0,-.42],[.23,-.20],[.18,.22],[0,.39],[-.18,.22],[-.23,-.20]],pal[1]);
      ellipse(g,Math.sin(t*8)*.053,0,.105,.22,pal[3]);
      line(g,[[-.23,-.2],[.23,-.2],[.18,.22],[-.18,.22],[-.23,-.2]],pal[2],.044);
    }
  };
  function draw(g,index,x,y,w,h,alpha=1,angle=0,flip=false,time=0,seed=1){
    if(alpha<.006||w<1||h<1)return false;
    const form=forms[index];
    if(!form)return false;
    const [name,palette,ratio,count]=form;
    g.save();
    g.globalAlpha*=clamp(alpha);
    g.translate(x,y);g.rotate(angle);
    g.scale(Math.min(w,h*ratio)*(flip?-1:1),Math.min(h,w/ratio));
    painters[name](g,ink[palette],count,time,rng(seed+index*17+1));
    g.restore();
    return true;
  }
  return {draw,ink,line,ellipse,thread,clamp,rng};
})();

/* Copy a small patch of the live terrain; bend its existing pixels on the GPU.
 * One local lens per frame. The world and spell shapes keep the Canvas2D path.
 */
window.SpellRefraction = (() => {
  const SIZE=160;
  const shader=`#version 300 es
precision highp float;
uniform sampler2D scene;
uniform vec3 lens; // strength, radius in patch units, phase
in vec2 uv;
out vec4 pixel;
void main(){
  vec2 p=(uv-.5)*vec2(1.,1.18);
  float r=length(p);
  vec2 n=p/max(r,.003);
  float influence=1.-smoothstep(lens.y*.12,lens.y,r);
  float edge=exp(-pow((r-lens.y*.42)/max(.012,lens.y*.14),2.));
  vec2 tangent=vec2(-n.y,n.x);
  float ripple=sin(r*90.-lens.z*17.);
  vec2 warp=(n*(.093+.015*ripple)+tangent*.072)*influence*lens.x;
  vec2 q=uv+warp;
  vec2 split=n*edge*.013*lens.x;
  vec3 sceneRgb=vec3(texture(scene,q-split).r,texture(scene,q).g,texture(scene,q+split).b);
  float core=1.-smoothstep(.02,max(.024,lens.y*.32),r);
  vec3 color=mix(sceneRgb,vec3(.06,.018,.13),core*.78*lens.x);
  color+=vec3(.13,.045,.25)*edge*lens.x;
  pixel=vec4(color,smoothstep(0.,.28,influence)*min(1.,lens.x*1.8));
}`;
  let patch, patchCtx, surface, gl, program, texture, lensLocation, initialized=false;
  let mode='idle';
  function init(){
    if(initialized)return;
    initialized=true;
    patch=document.createElement('canvas');
    patch.width=patch.height=SIZE;
    patchCtx=patch.getContext('2d');
    surface=document.createElement('canvas');
    surface.width=surface.height=SIZE;
    mode='canvas2d';
    try{
      gl=surface.getContext('webgl2',{alpha:true,premultipliedAlpha:false,
        antialias:false,depth:false,stencil:false,preserveDrawingBuffer:false});
      if(!gl||typeof gl.createShader!=='function')return;
      const vertex=`#version 300 es
out vec2 uv;
void main(){
  vec2 p=vec2(float((gl_VertexID << 1) & 2),float(gl_VertexID & 2));
  uv=p;
  gl_Position=vec4(p*2.-1.,0.,1.);
}`;
      program=gl.createProgram();
      for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,shader]]){
        const stage=gl.createShader(type);
        if(!stage)throw new Error('shader unavailable');
        gl.shaderSource(stage,source);gl.compileShader(stage);
        if(!gl.getShaderParameter(stage,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(stage));
        gl.attachShader(program,stage);gl.deleteShader(stage);
      }
      gl.linkProgram(program);
      if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program));
      gl.useProgram(program);
      gl.viewport(0,0,SIZE,SIZE);
      texture=gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D,texture);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,SIZE,SIZE,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
      gl.uniform1i(gl.getUniformLocation(program,'scene'),0);
      lensLocation=gl.getUniformLocation(program,'lens');
      surface.addEventListener('webglcontextlost',()=>{mode='canvas2d';});
      mode='webgl2';
    }catch(error){
      gl=null;
      mode='canvas2d';
    }
  }
  function draw(g,x,y,width,phase,strength,scale){
    if(strength<.025||width<8)return;
    init();
    const left=x-width/2,top=y-width/2;
    patchCtx.clearRect(0,0,SIZE,SIZE);
    patchCtx.imageSmoothingEnabled=false;
    patchCtx.drawImage(g.canvas,left*scale,top*scale,width*scale,width*scale,0,0,SIZE,SIZE);
    g.save();g.imageSmoothingEnabled=false;
    if(mode==='webgl2'&&!gl.isContextLost()){
      gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,patch);
      gl.uniform3f(lensLocation,strength,.43,phase);
      gl.drawArrays(gl.TRIANGLES,0,3);
      g.drawImage(surface,left,top,width,width);
    }else{
      for(let i=0;i<10;i++){
        const a=i/10*Math.PI*2+phase*3;
        const px=x+Math.cos(a)*width*.21,py=y+Math.sin(a)*width*.16;
        g.save();g.beginPath();g.ellipse(px,py,width*.105,width*.085,0,0,Math.PI*2);g.clip();
        g.globalAlpha=strength*.45;
        g.drawImage(patch,left+Math.sin(a)*width*.055,top-Math.cos(a)*width*.045,width,width);
        g.restore();
      }
    }
    g.restore();
  }
  return {draw,get mode(){return mode;}};
})();
