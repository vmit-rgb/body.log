/*
 * body.log · шапка головної, серія ASCII v15: сильна завірюха, обліплені снігом дерева, міст над замерзлою рікою, потяг (Олеся + Нитка / AI).
 * Згенеровано з header-animations/v15/02-lyutyi.html (2026-11-29); сцена дослівно, рушій — ../engine.js.
 */

export const SEED = 202;

/** @param {Record<string, any>} E the engine (../engine.js) */
export function scene(E) {
  const { W, HH, CW, CH, X, R, mix, rgba, fbm, WIND, WAVE, HASH, cellAt, put, line, band, M, PS, FS, rawLayer, blob, makeTree, drawTree, snowOnTree, makeSnow } = E;

  // ===== лютий: сильна завірюха, обліплені снігом дерева, міст над замерзлою рікою, потяг =====
  const HZ=240,SNOW=[230,238,250],ICE=[150,175,210],WARM=[255,200,120],HOT=[255,236,196];
  const deckY=x=>98+x*.17;
  const PIERS=[18,98,178,258,338,418];
  const RAW=rawLayer(g=>{const gr=g.createLinearGradient(0,0,0,HZ);gr.addColorStop(0,'#2a3350');gr.addColorStop(1,'#56637e');g.fillStyle=gr;g.fillRect(0,0,W,HZ);
    const gi=g.createLinearGradient(0,HZ,0,FS);gi.addColorStop(0,'#4a5874');gi.addColorStop(1,'rgba(20,24,38,0)');g.fillStyle=gi;g.fillRect(0,HZ,W,FS-HZ);
    for(const x of [60,160,260,360])blob(g,x,deckY(x)-22,46,WARM,.3)});
  const TREES=[makeTree(112,338,{len:70,w:18,depth:4,n0:3,spread0:.7,spread:.5,ang:-.08}),makeTree(338,330,{len:84,w:20,depth:4,n0:3,spread0:.6,spread:.46,ang:.06,k0:.7})];
  const BUSH=[];for(const [x,b] of [[24,298],[200,300],[236,296],[296,302],[404,298]])BUSH.push(makeTree(x,b,{len:12,w:4,depth:3,n0:4,spread0:1.1,spread:.6}));
  const REEDS=[];for(let x=-4;x<W+4;x+=3+R()*6){if(R()<.25)continue;REEDS.push({x,base:HZ+52+R()*10,h:14+R()*20,lean:(R()-.5)*.3,st:.5+R()*.6})}
  const snow=makeSnow(330,{vx:[260,760],vy:[40,110],streak:true});PS.push(...snow);
  let trainX=-200;
  const SCENE={
  raw(t){X.drawImage(RAW,0,0,W,HH)},
  cells(t,dt){const wd=WIND(t);trainX+=24*dt;if(trainX>W+60)trainX=-260;
    // замерзла ріка: лід, тріщини, позмітаний сніг
    band(HZ,HZ+50,(i,x,y)=>{const v=fbm((x-t*60*wd)*.025,y*.18),c=fbm(x*.06+3,y*.06);if(c>.7){put(i,M.GLYPH,0,0,[190,205,230],.45,(x+y)%2?'/':'\\');return}if(v<.4)return;put(i,M.GLYPH,0,0,mix(ICE,SNOW,v),.18+(v-.4)*.8,v>.6?'~':v>.5?'-':'_')});
    // міст: опори, арки (символи за дотичною дуги), настил
    for(let k=0;k<PIERS.length-1;k++){const a=PIERS[k]+7,b=PIERS[k+1]-7,mid=(a+b)/2,half=(b-a)/2;
      for(let x=a;x<=b;x+=2){const f=(x-mid)/half,top=deckY(x)+12,sp=deckY(mid)+(HZ-deckY(mid))*.62,y=sp-(sp-top)*Math.sqrt(Math.max(0,1-f*f));
        put(cellAt(x,y),M.BOW,1,Math.atan2((sp-top)*f/Math.sqrt(Math.max(.02,1-f*f))/half,1),[160,175,205],.72)}}
    for(const px of PIERS)for(let y=deckY(px)+10;y<HZ+2;y+=CH*.5){put(cellAt(px-6,y),M.GLYPH,0,0,[170,182,210],.75,'|');put(cellAt(px+6,y),M.GLYPH,0,0,[110,122,150],.6,'|');if(HASH[cellAt(px,y)]<.35)put(cellAt(px,y),M.GLYPH,0,0,[100,112,140],.35,'#')}
    for(let x=0;x<W;x+=2){put(cellAt(x,deckY(x)),M.GLYPH,0,0,[200,210,232],.85,'=');put(cellAt(x,deckY(x)+9),M.GLYPH,0,0,[120,132,160],.6,'_')}
    for(const x of [60,160,260,360]){for(let y=deckY(x)-22;y<deckY(x);y+=CH*.5)put(cellAt(x,y),M.METAL,1,Math.PI/2,[170,180,205],.8);put(cellAt(x,deckY(x)-26),M.LIGHT,1,0,HOT,.95,'@')}
    // потяг повільно їде по мосту, вікна теплі
    for(let k=0;k<4;k++){const x0=trainX+k*62;for(let x=x0;x<x0+56;x+=CW){if(x<-6||x>W+6)continue;const y=deckY(x)-CH*.9,f=(x-x0)/56,i=cellAt(x,y),it=cellAt(x,y-CH);
      put(i,M.GLYPH,0,0,f<.06||f>.9?[180,190,215]:mix(WARM,HOT,HASH[i]),.9,f<.06?'[':f>.9?']':HASH[i]<.6?'#':'=');put(it,M.GLYPH,0,0,SNOW,.7,'_')}}
    // берег: сухий очерет у снігу і кущі
    band(HZ+50,FS+40,(i,x,y)=>{const v=fbm((x-t*90*wd)*.03,y*.12);if(v<.45)return;put(i,M.GLYPH,0,0,mix(ICE,SNOW,v),.2+(v-.45)*.9,v>.62?'~':v>.54?'-':'.')});
    for(const r of REEDS){const l=r.lean+(.22*wd+.15*WAVE(r.x,r.base,t))*r.st,tx=r.x+Math.sin(l)*r.h,ty=r.base-Math.cos(l)*r.h;line(r.x,r.base,tx,ty,M.STEM,[196,176,126],.62);put(cellAt(tx,ty-3),M.GLYPH,0,0,SNOW,.75,HASH[cellAt(tx,ty)]<.5?'.':"'")}
    const sw=(b,h)=>y=>(wd*3.4+Math.sin(t*1.5)*.7)*Math.pow(Math.max(0,b-y)/h,2);
    for(const S of BUSH){const s=sw(S[0].y,30);drawTree(S,s,()=>[[214,222,240],.6]);snowOnTree(S,s,SNOW,.6)}
    // великі дерева, гілки обліплені снігом
    TREES.forEach(S=>{const b=S[0].y,s=sw(b,230);drawTree(S,s,(x,y,e,side,d)=>[e?(d>2?[226,232,246]:side===1?[220,228,244]:[120,134,164]):[70,80,108],e?.88:.4]);snowOnTree(S,s,SNOW,.9)})
  },
  parts(t,dt){snow.step(t,dt)}};

  return SCENE;
}
