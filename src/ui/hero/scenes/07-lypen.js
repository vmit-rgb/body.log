/*
 * body.log · шапка головної, серія ASCII v15: захід над морем, вітрильник, мереживна піна на звивистому березі (Олеся + Нитка / AI).
 * Згенеровано з header-animations/v15/07-lypen.html (2026-11-29); сцена дослівно, рушій — ../engine.js.
 */

export const SEED = 707;

/** @param {Record<string, any>} E the engine (../engine.js) */
export function scene(E) {
  const { W, HH, CW, CH, COLS, OX, X, mix, cl, rgba, fbm, WIND, HASH, TM, put, band, M, PS, pDraw, pSet, FS, rawLayer, disc, blob, moonC } = E;

  // ===== липень: захід над морем, сонячна доріжка, ряди хвиль до берега, мис із лісом, вітрильник, мереживна піна на звивистому березі =====
  const HZ=158,SUN={x:126,y:HZ-6,r:16},GOLD=[255,200,120],HOT=[255,238,196],SEA=[70,80,120];
  const RAW=rawLayer(g=>{const gr=g.createLinearGradient(0,0,0,HZ);gr.addColorStop(0,'#2a2848');gr.addColorStop(.6,'#7a5a6a');gr.addColorStop(1,'#e09a70');g.fillStyle=gr;g.fillRect(0,0,W,HZ);
    blob(g,SUN.x,SUN.y,140,GOLD,.45);blob(g,SUN.x,SUN.y,40,HOT,.6);const sg=g.createLinearGradient(0,HZ,0,FS);sg.addColorStop(0,'#4a3c58');sg.addColorStop(1,'rgba(20,18,30,0)');g.fillStyle=sg;g.fillRect(0,HZ,W,FS-HZ);
    blob(g,SUN.x,HZ+40,70,GOLD,.18)});
  const cape=x=>{const p=cl((x-230)/200);return HZ-Math.sin(p*Math.PI*.62)*80*Math.pow(p,.5)+3*Math.sin(x*.2)};
  const shore=x=>300+10*Math.sin(x*.03+1)+7*Math.sin(x*.075)+4*Math.sin(x*.16+2);
  const ROCKS=[[60,8],[180,6],[300,9],[392,7]].map(([x,r])=>({x,y:shore(x)+4,r}));
  const gulls=[{t0:0,y:90,dir:1,ch:'v',k:0,col:[40,30,40]},{t0:5,y:70,dir:-1,ch:'v',k:0,col:[40,30,40]},{t0:9,y:110,dir:1,ch:'v',k:0,col:[40,30,40]}];PS.push(...gulls);
  const SCENE={
  raw(t){X.drawImage(RAW,0,0,W,HH);disc(X,SUN.x,SUN.y,SUN.r+4,[255,220,160],.55)},
  cells(t,dt){const wd=WIND(t);
    moonC(SUN.x,SUN.y,SUN.r,HOT,.95);band(SUN.y-SUN.r,SUN.y+SUN.r,(i,x,y)=>{if(Math.hypot(x-SUN.x,y-SUN.y)<SUN.r-CW&&TM[i]===M.GLYPH)put(i,M.GLYPH,0,0,HOT,.6,HASH[i]<.5?'o':'.')});
    // мис: ліс на схилі, гребінь
    band(30,HZ+4,(i,x,y)=>{if(x<226)return;const tp=cape(x);if(y<tp-CH*.5)return;const top=y<tp+CH*.5,v=fbm(x*.08,y*.1),lt=cl((SUN.x-x+300)/300);
      put(i,M.FOREST,v,top?3:0,mix([70,60,70],[200,140,110],top?.5:v*.35),top?.62:.22+v*.3)});
    // море: хвилі рядами пливуть до берега, доріжка від сонця мерехтить
    band(HZ+2,FS+30,(i,x,y)=>{const sh=shore(x);if(y>sh-6)return;const p=(y-HZ)/(sh-HZ),row=Math.sin(y*.32-t*1.6+Math.sin(x*.02)*1.4),path=Math.max(0,1-Math.abs(x-SUN.x)/(14+p*60)),v=fbm((x+t*8)*.05,y*.3);
      const crest=row>.72,glit=path>0&&v>.45&&Math.sin(t*3+HASH[i]*30)>.2;
      if(glit){put(i,M.WATER,1,0,mix(GOLD,HOT,v),.6+path*.4,v>.6?'=':'-');return}
      if(crest)put(i,M.WATER,.9,0,mix([150,130,160],GOLD,.3+.3*path),.35+.25*p,HASH[i]<.6?'~':'^');else if(v>.55)put(i,M.WATER,.4,0,mix(SEA,[150,120,150],v),.18+.15*p,'_')});
    // берег: пісок, камені, мереживна піна накочується й відступає
    const wash=Math.sin(t*.9)*4+wd*2;
    band(250,FS+40,(i,x,y)=>{const sh=shore(x)+wash,d=y-sh;if(d<-8)return;if(d<4){const v=fbm(x*.15+t*.4,y*.2);if(v>.42)put(i,M.GLYPH,0,0,[240,236,230],.55+v*.4,v>.6?'@':v>.52?'o':HASH[i]<.5?'.':'*');return}
      const v=fbm(x*.06,y*.1);if(v>.48)put(i,M.GLYPH,0,0,mix([150,120,100],[210,170,130],v),.25+v*.25,v>.6?',':'.')});
    for(const r of ROCKS)band(r.y-r.r,r.y+r.r*.6,(i,x,y)=>{const d=Math.hypot((x-r.x)/r.r,(y-r.y)/(r.r*.7));if(d>1)return;put(i,M.GLYPH,0,0,d>.7?[150,140,150]:[90,84,96],d>.7?.8:.5,d>.7?(x<r.x?'(':')'):HASH[i]<.5?'0':'#')});
    // вітрильник ходить туди-сюди
    {const bx=250+Math.sin(t*.07)*110,by=HZ+30,c=Math.floor((bx-OX)/CW),r=Math.floor(by/CH),dir=Math.cos(t*.07)>0;
      const sail=[[0,-3,'|'],[0,-2,'|'],[0,-1,'|'],[1,-3,dir?'\\':'|'],[1,-2,dir?'\\':'|'],[2,-1,dir?'\\':'|'],[1,-1,'|']];
      for(const [dx,dy,ch] of sail)put((r+dy)*COLS+c+(dir?dx:-dx),M.GLYPH,0,0,[245,230,215],.92,dir?ch:ch==='\\'?'/':ch);
      ['\\','_','_','_','/'].forEach((ch,k)=>put(r*COLS+c-2+k,M.GLYPH,0,0,[120,80,70],.9,ch))}
  },
  parts(t,dt){for(const b of gulls){const ph=((t+b.t0)%13)/13;if(ph>=.5)continue;const u=ph/.5;b.x=b.dir>0?-20+u*(W+40):W+20-u*(W+40);const y0=b.y;b.y=y0+Math.sin(u*8)*10;b.k+=dt;if(b.k>.2){b.k=0;pSet(b,b.ch==='v'?'w':'v')}pDraw(b,.8);b.y=y0}}};

  return SCENE;
}
