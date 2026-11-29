/*
 * body.log · шапка головної, серія ASCII v15: ялини, хатинка з теплими вікнами, стежка, місяць (Олеся + Нитка / AI).
 * Згенеровано з header-animations/v15/12-hruden.html (2026-11-29); сцена дослівно, рушій — ../engine.js.
 */

export const SEED = 1212;

/** @param {Record<string, any>} E the engine (../engine.js) */
export function scene(E) {
  const { W, HH, CW, CH, COLS, OX, X, R, mix, cl, rgba, fbm, WIND, HASH, cellAt, put, band, area, M, PS, pDraw, pSet, FS, rawLayer, disc, blob, spruce, moonC, makeStars, drawStars, makeSnow, bumpy } = E;

  // ===== грудень: ялини-крила по краях, хатинка з теплими вікнами й димом, стежка від лівого краю, лісові пагорби, два хребти, місяць =====
  const HZ=222,MOON={x:350,y:50,r:20},SNOW=[230,236,248],WARM=[255,196,110],HOT=[255,232,180];
  const CAB={x:292,y:248,w:76,h:32};const EAVE=CAB.y-CAB.h,APEX=EAVE-28;
  const RAW=rawLayer(g=>{const gr=g.createLinearGradient(0,0,0,HZ);gr.addColorStop(0,'#141c38');gr.addColorStop(1,'#34406a');g.fillStyle=gr;g.fillRect(0,0,W,HZ);
    blob(g,MOON.x,MOON.y,90,[200,210,250],.22);const gg=g.createLinearGradient(0,HZ,0,FS);gg.addColorStop(0,'#3a4466');gg.addColorStop(1,'rgba(18,20,34,0)');g.fillStyle=gg;g.fillRect(0,HZ,W,FS-HZ);
    blob(g,CAB.x,CAB.y+6,50,WARM,.14);g.fillStyle='rgba(30,34,58,.72)';g.fillRect(CAB.x-CAB.w/2,EAVE,CAB.w,CAB.h)});
  const ridges=[x=>110+18*Math.sin(x*.02+1)+10*Math.sin(x*.05)+6*Math.abs(Math.sin(x*.11)),x=>146+14*Math.sin(x*.024+3)+8*Math.sin(x*.06+1)];
  const hill=x=>-bumpy(x,7)+HZ-16+6*Math.sin(x*.04)+4*Math.sin(x*.11+2);
  const path=y=>{const p=cl((y-CAB.y)/(FS+20-CAB.y));return CAB.x-20-p*260+Math.sin(p*4)*24};
  const STARS=makeStars(40,0,100,(x,y)=>Math.hypot(x-MOON.x,y-MOON.y)<36);
  const smoke=[];const chim={x:CAB.x+16,y:APEX+12};for(let k=0;k<14;k++)smoke.push({x:chim.x,y:chim.y,age:R()*4,ch:'o',col:[170,175,195]});
  const snow=makeSnow(110,{vx:[10,40],vy:[24,60],a:.8});PS.push(...smoke,...snow);
  const inRoof=(x,y)=>y<EAVE+2&&y>APEX-2&&Math.abs(x-CAB.x)<(y-APEX)*1.55+5;
  const SCENE={
  raw(t){X.drawImage(RAW,0,0,W,HH);disc(X,MOON.x,MOON.y,MOON.r+4,[200,206,230],.35);X.fillStyle='rgba(30,34,58,.74)';X.beginPath();X.moveTo(CAB.x-CAB.w/2-10,EAVE+2);X.lineTo(CAB.x,APEX-2);X.lineTo(CAB.x+CAB.w/2+10,EAVE+2);X.closePath();X.fill()},
  cells(t,dt){const wd=WIND(t);
    drawStars(STARS,t);moonC(MOON.x,MOON.y,MOON.r,[230,232,245]);
    // два хребти і лісові пагорби
    ridges.forEach((f,k)=>band(80,HZ,(i,x,y)=>{const tp=f(x);if(y<tp-CH*.5||(k===0&&y>ridges[1](x)-CH*.5))return;const top=y<tp+CH*.5,sl=f(x+3)-f(x-3),v=fbm(x*.06+k,y*.09);
      if(top)put(i,M.RIDGE,1,Math.atan2(sl,6),mix([150,175,235],SNOW,k?.5:.3),k?.98:.85);else if(v>.42)put(i,M.GLYPH,0,0,mix([90,120,200],SNOW,v*.6),k?.55:.42,v>.62?'^':'.')}));
    band(HZ-56,HZ+3,(i,x,y)=>{const tp=hill(x);if(y<tp-CH*.5)return;const top=y<tp+CH*.5,v=fbm(x*.08,y*.1);put(i,M.GLYPH,0,0,top?SNOW:mix([50,70,80],[180,195,220],v),top?.55:.2+v*.25,top?(HASH[i]<.5?'^':'*'):v>.55?'^':':')});
    // сніжна галявина й стежка від лівого краю до хатинки
    band(HZ,FS+40,(i,x,y)=>{const v=fbm(x*.04,y*.12),pd=Math.abs(x-path(y));if(y>CAB.y&&pd<6+(y-CAB.y)*.12){put(i,M.GLYPH,0,0,mix([150,160,190],WARM,.15),.35,HASH[i]<.5?'.':'_');return}
      if(v<.42)return;put(i,M.GLYPH,0,0,mix([170,185,215],SNOW,v),.2+(v-.42)*.9,v>.62?'~':v>.52?'-':'.')});
    // хатинка: дах суцільний, без пластівців на ньому; теплі вікна
    area(APEX-4,EAVE+2,inRoof,(i,x,y)=>{const edge=!inRoof(x-CW,y)||!inRoof(x+CW,y),top=!inRoof(x,y-CH);put(i,M.GLYPH,0,0,top||edge?SNOW:[165,175,205],top||edge?.95:.6,top?'_':edge?(x<CAB.x?'/':'\\'):'=')});
    // стіни зі зрубу: колоди рядами, кути, вікна, двері
    area(EAVE+3,CAB.y+2,(x,y)=>Math.abs(x-CAB.x)<CAB.w/2,(i,x,y)=>{const e=Math.abs(x-CAB.x)>CAB.w/2-CW,row=Math.floor(y/CH)%2;put(i,M.GLYPH,0,0,e?[220,206,200]:row?[170,154,150]:[140,128,128],e?.9:.64,e?(row?'#':'|'):row?'=':'-')});
    for(let c=Math.floor((CAB.x-CAB.w/2-OX)/CW);c<=Math.floor((CAB.x+CAB.w/2-OX)/CW);c++)put(Math.floor((CAB.y+1)/CH)*COLS+c,M.GLYPH,0,0,SNOW,.85,'_');
    for(const wx of [-24,20]){const r=Math.floor((EAVE+10)/CH),c=Math.floor((CAB.x+wx-OX)/CW),g=.5+.5*Math.sin(t*1.7+wx);put(r*COLS+c-1,M.GLYPH,0,0,[170,160,164],.75,'[');put(r*COLS+c+2,M.GLYPH,0,0,[170,160,164],.75,']');
      for(const dc of [0,1])for(const dr of [0,1])put((r+dr)*COLS+c+dc,M.LIGHT,1,0,mix([240,186,110],WARM,g),.95,dr?'=':'#')}
    {const c=Math.floor((CAB.x-2-OX)/CW);for(let r=Math.floor((EAVE+12)/CH);r<=Math.floor(CAB.y/CH);r++){put(r*COLS+c-1,M.GLYPH,0,0,[190,180,184],.8,'|');put(r*COLS+c,M.GLYPH,0,0,[80,76,92],.65,'#');put(r*COLS+c+1,M.GLYPH,0,0,[190,180,184],.8,'|')}}
    for(let y=chim.y;y<chim.y+12;y+=CH)put(cellAt(chim.x,y),M.GLYPH,0,0,[150,130,120],.85,'|');
    // ялини-крила по краях і кілька на пагорбах — різних розмірів
    for(const [x,b,h,w] of [[140,HZ+6,34,18],[186,HZ+4,26,14],[220,HZ+6,24,12],[110,HZ+10,22,12]])spruce(x,b,h,w,t,{snow:true,sway:.3});
    spruce(28,FS+10,250,104,t,{snow:true,tiers:7,fill:.4});spruce(410,FS+20,220,92,t,{snow:true,tiers:6,fill:.4});spruce(366,FS+16,96,44,t,{snow:true,tiers:3})
  },
  parts(t,dt){const wd=WIND(t);for(const s of smoke){s.age+=dt;if(s.age>4){s.age=0}const a=s.age/4;s.x=chim.x+a*30*wd+Math.sin(s.age*1.5+s.age)*4;s.y=chim.y-6-a*70;pSet(s,a<.3?'o':a<.6?'O':'~');pDraw(s,.45*(1-a))}
    snow.step(t,dt,(x,y)=>inRoof(x,y)||(Math.abs(x-CAB.x)<CAB.w/2+4&&y>EAVE-2&&y<CAB.y+4))}};

  return SCENE;
}
