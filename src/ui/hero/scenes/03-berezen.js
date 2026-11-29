/*
 * body.log · шапка головної, серія ASCII v15: світанок відлиги, струмок, берези з бурульками, підсніжники й проліски (Олеся + Нитка / AI).
 * Згенеровано з header-animations/v15/03-berezen.html (2026-11-29); сцена дослівно, рушій — ../engine.js.
 */

export const SEED = 303;

/** @param {Record<string, any>} E the engine (../engine.js) */
export function scene(E) {
  const { W, HH, CH, X, R, mix, rgba, fbm, WIND, WAVE, DRIFT, HASH, cellAt, put, line, band, area, M, PS, pDraw, pSet, FS, rawLayer, blob, grassF, leanAng, makeTree, birch, bumpy } = E;

  // ===== березень: світанок відлиги, струмок від краю до краю, плакучі берези з бурульками, підсніжники й проліски =====
  const HZ=150,DAWN=[255,190,150],PINK=[230,150,170],SNOW=[230,234,244];
  const RAW=rawLayer(g=>{const gr=g.createLinearGradient(0,0,0,HZ+10);gr.addColorStop(0,'#2c2f4a');gr.addColorStop(.6,'#6a5d78');gr.addColorStop(1,'#c99a8a');g.fillStyle=gr;g.fillRect(0,0,W,HZ+10);
    blob(g,240,HZ,180,DAWN,.35);const gg=g.createLinearGradient(0,HZ,0,FS);gg.addColorStop(0,'#6a6878');gg.addColorStop(1,'rgba(20,20,30,0)');g.fillStyle=gg;g.fillRect(0,HZ,W,FS-HZ)});
  const stream=x=>262+10*Math.sin(x*.018+.6)+5*Math.sin(x*.05);
  // берези: різні, гілкуються вгорі, плакучі гілочки звисають
  const B1=makeTree(30,350,{len:250,w:20,depth:3,n0:2,spread0:.35,spread:.4,ang:.03,k0:.4}),B2=makeTree(392,345,{len:200,w:17,depth:3,n0:2,spread0:.4,ang:-.04,k0:.42}),B3=makeTree(352,336,{len:150,w:11,depth:3,n0:2,spread0:.4,ang:.05,k0:.45});
  const HANG=[];for(const S of [B1,B2,B3])for(const s of S)if(s.d>=2&&s.y2<140&&R()<.45)HANG.push({x:s.x2,y:s.y2,dir:Math.sign(s.x2-s.x)||1,len:24+R()*36,ph:R()*6,ice:R()<.22});
  const FLOW=[];for(let k=0;k<90;k++){const cx=40+R()*360,cy=R()<.5?stream(cx)+18+R()*50:HZ+20+R()*(stream(cx)-HZ-36);FLOW.push({x:cx+(R()-.5)*20,y:cy,blue:R()<.45,ph:R()*6})}
  const PATCH=[[70,196,80,14],[230,200,90,12],[340,214,70,12],[140,236,70,10],[300,300,90,14],[90,312,80,12],[210,328,70,10]];
  const birds=[{t0:2,y:120,dir:1,ch:'v',k:0,col:[40,36,50]},{t0:7,y:96,dir:-1,ch:'v',k:0,col:[40,36,50]}];PS.push(...birds);
  const SCENE={
  raw(t){X.drawImage(RAW,0,0,W,HH)},
  cells(t,dt){const wd=WIND(t),dr=DRIFT(t);
    // лісосмуга на обрії: ялинки й берізки суцільною смугою
    const belt=x=>-bumpy(x,3)+HZ-12+5*Math.sin(x*.08)+4*Math.sin(x*.21+1)+3*Math.abs(Math.sin(x*.33));
    band(HZ-56,HZ+3,(i,x,y)=>{const tp=belt(x);if(y<tp-CH*.5)return;const top=y<tp+CH*.5,v=fbm(x*.07,y*.1);put(i,M.FOREST,v,top?3:0,mix([60,70,80],mix([150,120,120],DAWN,.3),top?.6:v*.4),top?.8:.34+v*.32)});
    // земля, що відтає: мокра трава й латки снігу
    band(HZ+2,FS+40,(i,x,y)=>{const v=fbm(x*.03+7,y*.06);if(v<.38||Math.abs(y-stream(x))<12)return;put(i,M.GLYPH,0,0,mix([200,205,225],SNOW,v),.3+(v-.38)*1.2,v>.66?'~':v>.58?'-':HASH[i]<.5?'.':'_')});
    grassF(t,HZ+4,FS+40,{th:.5,c1:[90,100,80],c2:[160,160,120],a:.24,amp:.7,skip:(x,y)=>Math.abs(y-stream(x))<12});
    for(const [px,py,rx,ry] of PATCH)area(py-ry,py+ry,(x,y)=>((x-px)/rx)**2+((y-py)/ry)**2<1,(i,x,y)=>{const v=fbm(x*.1,y*.2);put(i,M.GLYPH,0,0,mix(SNOW,PINK,.15),.3+v*.35,v>.55?'-':v>.4?'_':'.')});
    // струмок: тече зліва направо, відбиває рожеве небо
    band(250,320,(i,x,y)=>{const c=stream(x),d=y-c;if(Math.abs(d)>11)return;const edge=Math.abs(d)>7,v=fbm((x-t*dr*3)*.04,y*.3);
      if(edge){put(i,M.GLYPH,0,0,[170,165,175],.5,d<0?'_':'~');return}put(i,M.WATER,v+.15,0,mix([120,140,180],DAWN,.4*v),.35+.45*v)});
    // підсніжники (білі) і проліски (сині)
    for(const f of FLOW){const l=.05+.25*wd+.3*WAVE(f.x,f.y,t),hx=f.x+Math.sin(l)*7;put(cellAt(f.x,f.y),M.STEM,1,leanAng(l),[90,140,90],.6);
      put(cellAt(hx,f.y-CH),M.GLYPH,0,0,f.blue?[80,120,255]:[240,244,250],.92,f.blue?'*':(HASH[cellAt(f.x,f.y)]<.5?'o':'*'))}
    // берези
    const sw=(b,h)=>y=>(wd*3+Math.sin(t*1.2)*.6)*Math.pow(Math.max(0,b-y)/h,2);
    for(const S of [B3,B2,B1])birch(S,sw(S[0].y,300),t);
    for(const h of HANG){const s=(wd*6+Math.sin(t*1.6+h.ph)*4),n=Math.ceil(h.len/CH);let px=h.x,py=h.y;
      for(let k=1;k<=n;k++){const f=k/n,x=h.x+h.dir*14*Math.sin(f*1.6)+s*f*f,y=h.y-6*Math.sin(f*2.2)+h.len*f*f;line(px,py,x,y,M.STEM,[170,120,104],.45);px=x;py=y}
      if(h.ice){put(cellAt(h.x+2,h.y+CH),M.GLYPH,0,0,[210,230,250],.85,'|');put(cellAt(h.x+2,h.y+CH*2),M.GLYPH,0,0,[210,230,250],.6,"'")}}
  },
  parts(t,dt){for(const b of birds){const ph=((t+b.t0)%12)/12;if(ph>=.5)continue;const u=ph/.5;b.x=b.dir>0?-20+u*(W+40):W+20-u*(W+40);const y0=b.y;b.y=y0+Math.sin(u*8)*10;b.k+=dt;if(b.k>.2){b.k=0;pSet(b,b.ch==='v'?'w':'v')}pDraw(b,.8);b.y=y0}}};

  return SCENE;
}
