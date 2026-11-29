/*
 * body.log · шапка головної, серія ASCII v15: завірюха, ЛЕП із ліхтарем, дорога, багатоповерхівки (Олеся + Нитка / AI).
 * Згенеровано з header-animations/v15/01-sichen.html (2026-11-29); сцена дослівно, рушій — ../engine.js.
 */

export const SEED = 101;

/** @param {Record<string, any>} E the engine (../engine.js) */
export function scene(E) {
  const { W, HH, CW, CH, COLS, OX, X, R, mix, rgba, fbm, WIND, HASH, cellAt, ccx, put, line, band, area, M, PS, FS, rawLayer, blob, makeTree, drawTree, snowOnTree, makeSnow } = E;

  // ===== січень: завірюха, ЛЕП із ліхтарем, дорога вздовж, багатоповерхівки в снігу =====
  const HZ=226,SNOW=[226,234,248],ICE=[150,172,205],WARM=[255,200,120],HOT=[255,236,196];
  const POLES=[{x:368,base:318,top:52,arm:26},{x:236,base:250,top:132,arm:14},{x:176,base:236,top:176,arm:8}];
  const LAMP={x:POLES[1].x-16,y:POLES[1].top+10};
  const lampL=(x,y)=>{const d=Math.hypot(x-LAMP.x,(y-LAMP.y)*.8);return Math.max(0,1-d/150)};
  const RAW=rawLayer(g=>{const gr=g.createLinearGradient(0,0,0,HZ+20);gr.addColorStop(0,'#1a2440');gr.addColorStop(1,'#3a4a6c');g.fillStyle=gr;g.fillRect(0,0,W,HZ+20);
    const gg=g.createLinearGradient(0,HZ,0,FS);gg.addColorStop(0,'#33425f');gg.addColorStop(1,'rgba(20,24,38,0)');g.fillStyle=gg;g.fillRect(0,HZ,W,FS-HZ);
    blob(g,LAMP.x,LAMP.y,90,WARM,.28);blob(g,LAMP.x,LAMP.y,26,HOT,.5);blob(g,120,190,160,[90,110,150],.25)});
  // будинки на обрії
  const BL=[];{let x=-4;while(x<330){const w=26+R()*30,h=40+R()*60;BL.push({x,w,top:HZ-h,win:[]});x+=w+4+R()*10}}
  for(const b of BL)for(let y=b.top+8;y<HZ-6;y+=CH)for(let x=b.x+5;x<b.x+b.w-4;x+=CW*1.5)if(R()<.55)b.win.push({x,y,on:R()<.65,ph:R()*30});
  // дерева в снігу: різні, не копії
  const TREES=[makeTree(84,318,{len:84,w:20,depth:4,n0:3,spread0:.62,spread:.48,ang:.05,k0:.66}),makeTree(196,252,{len:30,w:7,depth:3,n0:2,spread0:.55,ang:-.1}),
    makeTree(318,262,{len:34,w:8,depth:3,n0:3,spread0:.6}),makeTree(28,262,{len:28,w:7,depth:3,n0:2,spread0:.5,ang:.1})];
  const RDu=x=>HZ+4+(x-150)*.25,RDl=x=>HZ+4+(x-120)*.55,inRoad=(x,y)=>x>120&&y>RDu(x)&&y<RDl(x);
  const snow=makeSnow(260,{vx:[200,680],vy:[30,90],streak:true});PS.push(...snow);
  const SCENE={
  raw(t){X.drawImage(RAW,0,0,W,HH)},
  cells(t,dt){const wd=WIND(t);
    // будинки: контури, вікна вмикаються й гаснуть плавно
    for(const b of BL){area(b.top,HZ+2,(x,y)=>x>b.x&&x<b.x+b.w&&y>b.top,(i,x,y)=>{const e=x<b.x+CW||x>b.x+b.w-CW,top=y<b.top+CH;
        if(top)put(i,M.GLYPH,0,0,SNOW,.5,'_');else if(e)put(i,M.GLYPH,0,0,[140,158,192],.55,'|');else if(HASH[i]<.25)put(i,M.GLYPH,0,0,[90,106,140],.25,'.')});
      for(const w of b.win){if(Math.sin(t*.05+w.ph)>.96)w.on=!w.on;if(w.on)put(cellAt(w.x,w.y),M.GLYPH,0,0,mix(WARM,HOT,HASH[cellAt(w.x,w.y)]),.62,HASH[cellAt(w.x,w.y)]<.5?'#':'=')}}
    // сніжне поле з переметами, що біжать за вітром
    band(HZ,FS+40,(i,x,y)=>{const v=fbm((x-t*90*wd)*.03,y*.12),p=(y-HZ)/(FS-HZ),L=lampL(x,y);if(v<.42)return;
      put(i,M.GLYPH,0,0,mix(mix(ICE,SNOW,v),WARM,L*.5),.18+(v-.42)*.9+L*.25,v>.62?'~':v>.52?'-':'.')});
    // дорога вздовж ЛЕП
    area(HZ,FS+40,inRoad,(i,x,y)=>{const v=fbm(x*.07,y*.2),L=lampL(x,y);put(i,M.ROAD,v,0,mix([150,165,190],WARM,L*.5),.18+v*.2+L*.25)});
    for(const [f,col] of [[RDu,[200,212,232]],[RDl,[180,192,214]]])for(let cx=0;cx<COLS;cx++){const x=ccx(cx);if(x<130)continue;const y=f(x);if(y>FS+30)continue;put(cellAt(x,y),M.ROAD,1,0,col,.7,Math.floor(f(x+CW)/CH)>Math.floor(y/CH)?'\\':'_')}
    // дерева: гілки пудряться снігом
    const sway=(b,h)=>y=>(wd*3+Math.sin(t*1.4)*.6)*Math.pow(Math.max(0,b-y)/h,2);
    TREES.forEach((S,k)=>{const b=S[0].y,sw=sway(b,k?80:200);drawTree(S,sw,(x,y,e,side,d)=>[e?(side===1?[200,212,232]:[120,136,166]):[70,82,110],e?(k?.6:.85):.35]);snowOnTree(S,sw,SNOW,k?.55:.85)});
    // ЛЕП: стовпи, траверси, дроти провисають і гойдаються від вітру
    for(const p of POLES){for(let y=p.top;y<p.base;y+=CH*.5)put(cellAt(p.x,y),M.METAL,1,Math.PI/2,[150,165,190],.85);for(let k=-p.arm;k<=p.arm;k+=CW)put(cellAt(p.x+k,p.top+4),M.METAL,1,0,[170,182,205],.85,k===-p.arm||k===p.arm?'+':'=')}
    for(const w of [0,2]){let px=POLES[0].x+(w-1)*POLES[0].arm,py=POLES[0].top+4;
      for(let j=1;j<=POLES.length;j++){const q=POLES[j],qx=q?q.x+(w-1)*q.arm:-20,qy=q?q.top+4:POLES[2].top-14,n=14,sag=(10+wd*12)*(q?1:.5);let lx=px,ly=py;
        for(let k=1;k<=n;k++){const f=k/n,x=px+(qx-px)*f,y=py+(qy-py)*f+Math.sin(f*Math.PI)*sag+Math.sin(t*2.2+w+j)*wd*2*Math.sin(f*Math.PI);line(lx,ly,x,y,M.STEM,mix([150,160,185],WARM,lampL(x,y)*.5),.45);lx=x;ly=y}px=qx;py=qy;if(!q)break}}
    {const r=Math.floor(LAMP.y/CH),c=Math.floor((LAMP.x-OX)/CW);[['_',-1],['=',0],['=',1]].forEach(([ch,k])=>put((r-1)*COLS+c+k,M.METAL,1,0,[200,210,230],.9,ch));put(r*COLS+c,M.LIGHT,1,0,HOT,.95,'@');put(r*COLS+c+1,M.LIGHT,1,0,HOT,.7,'#')}
  },
  parts(t,dt){snow.step(t,dt)}};

  return SCENE;
}
