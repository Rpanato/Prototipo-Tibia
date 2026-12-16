/* Surface render for the original Styller z7 crop; original 32px pixel textures. */
window.ForestSurface=(()=>{
 const tiles={}, trees=[];
 function rng(seed){return ()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};}
 function canvas(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'));return c;}
 function texture(kind,v){
   return canvas(32,32,g=>{
     const r=rng(5409+v*233), pal=kind==='r'?['#65685d','#747364','#797e6e','#575d56']:kind==='p'?['#9c8d68','#aa9870','#93855e','#b2a47b']:['#617c39','#6a843e','#577334','#739044','#7c9449'];
     g.fillStyle=pal[0];g.fillRect(0,0,32,32);
     for(let i=0;i<230;i++){
       const x=r()*32|0,y=r()*32|0;g.fillStyle=pal[1+(r()*(pal.length-1)|0)];
       g.fillRect(x,y,(r()*3|0)+1,(r()*2|0)+1);
     }
     if(kind==='g')for(let i=0;i<18;i++){
       const x=r()*30|0,y=r()*29|0;g.fillStyle='#45622d';g.fillRect(x,y,1,3);g.fillStyle='#8da34e';g.fillRect(x+1,y,1,2);
     }
     if(kind==='r')for(let i=0;i<6;i++){let x=r()*30|0,y=r()*30|0;g.fillStyle='#444c43';g.fillRect(x,y,5,2);g.fillStyle='#929780';g.fillRect(x,y-1,4,1);}
   });
 }
 function tree(v){
   return canvas(52,68,g=>{
     const r=rng(25+v*1029);
     g.fillStyle='#4a3722';g.fillRect(22,32,9,31);
     g.fillStyle='#80603b';g.fillRect(23,35,3,26);
     g.fillStyle='#34291c';g.fillRect(29,40,3,22);g.fillRect(18,62,19,3);
     const clumps=[[26,12,15],[13,25,13],[36,25,14],[23,37,17],[37,41,10],[12,38,10],[26,25,16]];
     for(const [cx,cy,rad] of clumps){
       for(let y=-rad;y<=rad;y++) for(let x=-rad;x<=rad;x++){
         const d=Math.hypot(x,y);if(d>rad*(.80+r()*.27))continue;
         const k=Math.min(4,Math.max(0,Math.floor((1-y/rad-x/rad*.5)*1.45+r()*1.8)));
         g.fillStyle=['#264323','#395c2b','#4a7031','#658b3b','#82a14c'][k];
         g.fillRect(cx+x,cy+y,1+(r()<.16?1:0),1);
       }
     }
   });
 }
 function init(){if(trees.length)return;for(const k of ['g','p','r'])tiles[k]=Array.from({length:12},(_,v)=>texture(k,v));for(let i=0;i<8;i++)trees.push(tree(i));}
 function drawTile(g,kind,x,y,sx,sy,pass){
   init();let v=(x*37+y*53+x*y*7)%12;g.save();g.imageSmoothingEnabled=false;
   if(pass===0){g.drawImage(tiles[kind==='t'?'g':kind][v],sx,sy); }
   else if(kind==='t'){
     g.fillStyle='#1e321c52';g.beginPath();g.ellipse(sx+22,sy+23,18,8,.26,0,Math.PI*2);g.fill();
     g.drawImage(trees[v%8],sx-10,sy-37,52,68);
   }
   g.restore();
 }
 return {drawTile};
})();
