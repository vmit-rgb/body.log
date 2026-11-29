/*
 * body.log · шапка головної, серія ASCII v15: бабине літо: гілка з яблуками, павутина, високі жоржини (Олеся + Нитка / AI).
 * Згенеровано з header-animations/v15/09-veresen.html (2026-11-29); сцена дослівно, рушій — ../engine.js.
 */

export const SEED = 909;

/** @param {Record<string, any>} E the engine (../engine.js) */
export function scene(E) {
  const { W, HH, CW, CH, COLS, N, OX, X, R, mix, rgba, fbm, WIND, HASH, cellAt, put, line, band, thick, M, PS, pDraw, FS, rawLayer, disc, blob, grassF, crown, radial, bumpy } = E;

  // ===== вересень: бабине літо, вечірній сад; велика яблунева гілка згори праворуч, яблука, павутина в розвилці, павутинки летять, три високі жоржини =====
  const HZ=236,GOLD=[255,200,120],RED=[235,45,40],RED2=[255,110,70];
  const RAW=rawLayer(g=>{const gr=g.createLinearGradient(0,0,0,HZ);gr.addColorStop(0,'#221c28');gr.addColorStop(.6,'#46342c');gr.addColorStop(1,'#6a4c32');g.fillStyle=gr;g.fillRect(0,0,W,HZ);
    blob(g,120,150,190,GOLD,.18);const gg=g.createLinearGradient(0,HZ,0,FS);gg.addColorStop(0,'#3a3226');gg.addColorStop(1,'rgba(20,18,16,0)');g.fillStyle=gg;g.fillRect(0,HZ,W,FS-HZ)});
  // гілка: від верхнього правого кута вниз ліворуч
  const BR=[];const lim=(x,y,ang,len,w,d)=>{let px=x,py=y,a=ang;const n=Math.max(3,Math.round(len/26));for(let k=0;k<n;k++){a+=(R()-.5)*.25;const nx=px+Math.cos(a)*len/n,ny=py+Math.sin(a)*len/n,ww=w*(1-k/n*.5);BR.push({x:px,y:py,x2:nx,y2:ny,w:ww,w2:ww*.9,d});
    if(d<2&&k>0&&R()<(d?.28:.4))lim(nx,ny,a+(R()<.5?-1:1)*(.5+R()*.35),len*(.4+R()*.2),ww*.55,d+1);px=nx;py=ny}};
  lim(440,-6,Math.PI-.62,330,24,0);lim(440,70,Math.PI-.18,200,13,1);
  const APPLES=[],LEAVES=[];for(const s of BR){if(s.w<14&&s.d>0&&R()<.3&&APPLES.length<7&&!APPLES.some(q=>Math.hypot(q.x-s.x2,q.y-s.y2-24)<56))APPLES.push({x:s.x2,y:s.y2+24,ph:R()*6});for(let k=0;k<3;k++)if(R()<.8)LEAVES.push({x:(s.x+s.x2)/2+(R()-.5)*26,y:(s.y+s.y2)/2+(R()-.5)*18,a:R()*6})}
  const WEB={x:BR[2].x2,y:BR[2].y2+22,r:30};
  const DAH=[{x:64,base:FS+20,top:180,r:36,p1:[255,60,130],p2:[255,190,220]},{x:176,base:FS+20,top:206,r:30,p1:[255,130,30],p2:[255,225,120]},{x:120,base:FS+20,top:248,r:26,p1:[230,40,70],p2:[255,140,150]}];
  const SMALL=[];{const C=[[[255,90,170],[255,210,235]],[[250,250,255],[255,230,160]],[[180,110,255],[230,200,255]],[[255,180,40],[255,240,150]],[[255,70,70],[255,180,170]]];for(let k=0;k<20;k++){const x=210+R()*210,y=262+R()*62,cc=C[(R()*C.length)|0];if(x>380&&y<270)continue;SMALL.push({x,y,r:8+R()*5,p1:cc[0],p2:cc[1],ph:R()*6})}for(let k=0;k<8;k++){const cc=C[(R()*C.length)|0];SMALL.push({x:8+R()*200,y:290+R()*36,r:7+R()*4,p1:cc[0],p2:cc[1],ph:R()*6})}SMALL.sort((a,b)=>a.y-b.y)}
  const fall={on:false,x:0,y:0,vy:0,k:0};const goss=[];for(let k=0;k<6;k++)goss.push({x:R()*W,y:60+R()*180,ph:R()*6,ch:'~',col:[240,230,210]});PS.push(...goss);
  const SCENE={
  raw(t){X.drawImage(RAW,0,0,W,HH);const sw=x=>(WIND(t)*3+Math.sin(t*1.1)*1)*Math.pow(Math.max(0,430-x)/430,1.6);for(const d of DAH)disc(X,d.x+Math.sin(t*.6+d.x)*1.5,d.top,d.r+8,[24,18,22],.55);X.lineCap='round';X.strokeStyle='rgba(48,34,24,.9)';for(const s of BR){X.lineWidth=s.w*.95;X.beginPath();X.moveTo(s.x,s.y+sw(s.x));X.lineTo(s.x2,s.y2+sw(s.x2));X.stroke()}},
  cells(t,dt){const wd=WIND(t);
    // сад: далекі дерева смугою, трава, зелені кущі під квітами
    const belt=x=>-bumpy(x,6)+HZ-14+6*Math.sin(x*.05)+4*Math.sin(x*.15+1)+2*Math.abs(Math.sin(x*.33));
    band(HZ-56,HZ+3,(i,x,y)=>{const tp=belt(x);if(y<tp-CH*.5)return;const top=y<tp+CH*.5,v=fbm(x*.07,y*.1);put(i,M.FOREST,v,top?3:0,mix([70,80,50],[200,170,90],top?.5:v*.35),top?.8:.34+v*.32)});
    grassF(t,HZ+4,FS+40,{th:.42,c1:[70,100,50],c2:[170,170,90],a:.28});
    crown([{x:60,y:300,rx:44,ry:22,ph:1},{x:150,y:306,rx:40,ry:20,ph:2},{x:250,y:304,rx:36,ry:18,ph:3}],t,()=>0,(v,lt,e)=>[mix([50,100,50],[150,190,90],e?.7:v),e?.7:.45+lt*.4]);
    // жоржини на довгих стеблах
    for(const d of DAH){const hx=d.x+Math.sin(t*.6+d.x)*1.5;line(d.x,d.base,hx,d.top+d.r*.8,M.STEM,[80,120,60],.8);
      line(hx-2,d.top+40,hx-16,d.top+30,M.STEM,[90,140,70],.6);radial(hx,d.top,d.r,{sy:.8,disc:.3,np:14,d1:[120,60,30],d2:[200,140,60],p1:d.p1,p2:d.p2})}
    for(const f of SMALL){const hx=f.x+Math.sin(t*.7+f.ph)*1.2;line(f.x,f.y+f.r*2.4,hx,f.y+f.r*.6,M.STEM,[80,140,60],.7);radial(hx,f.y,f.r,{sy:.8,disc:.34,np:10,d1:[150,90,30],d2:[230,180,60],p1:f.p1,p2:f.p2})}
    // гілка, листя, яблука
    const sw=x=>(wd*3+Math.sin(t*1.1)*1)*Math.pow(Math.max(0,430-x)/430,1.6);
    for(const s of BR){const y1=s.y+sw(s.x),y2=s.y2+sw(s.x2);if(s.w>CW*1.15)thick(s.x,y1,s.x2,y2,s.w,s.w2,M.BARK,(x,y,e,side)=>[e?(side===1?[200,160,110]:[130,96,66]):[90,66,46],e?.95:.45]);else line(s.x,y1,s.x2,y2,M.TWIG,[150,110,80],.8)}
    for(const l of LEAVES){const y=l.y+sw(l.x),a=l.a+Math.sin(t*1.6+l.a)*.25;const c=Math.floor((l.x-OX)/CW),r=Math.floor(y/CH),gc=mix([70,150,60],[150,210,90],HASH[(r*COLS+c+N)%N]),o=Math.cos(a)>0;put(r*COLS+c,M.GLYPH,0,0,gc,.9,o?'(':'<');put(r*COLS+c+1,M.GLYPH,0,0,mix(gc,[40,90,40],.3),.85,o?')':'>')}
    // павутина в розвилці: промені й кільця
    {const wx=WEB.x,wy=WEB.y+sw(WEB.x);for(let k=0;k<8;k++){const a=k/8*Math.PI*2;line(wx,wy,wx+Math.cos(a)*WEB.r,wy+Math.sin(a)*WEB.r*.8,M.STEM,[230,230,240],.4)}
      for(const rr of [.35,.65,.95])for(let k=0;k<24;k++){const a=k/24*Math.PI*2;put(cellAt(wx+Math.cos(a)*WEB.r*rr,wy+Math.sin(a)*WEB.r*rr*.8),M.BOW,1,a+Math.PI/2,[235,235,245],.35+.15*Math.sin(t*2+k))}}
    // яблуко: (@) над \_/; часом одне падає
    const apple=(x,y,a)=>{const c=Math.floor((x-OX)/CW),r=Math.floor(y/CH),P2=(dr,dc,ch,col,k=1)=>put((r+dr)*COLS+c+dc,M.GLYPH,0,0,col,a*k,ch),HL=[255,200,170];
      P2(-3,0,'|',[130,96,56]);P2(-3,1,'(',[110,190,80]);P2(-3,2,')',[90,160,70]);
      P2(-2,-2,'.',RED);P2(-2,-1,'-',RED2);P2(-2,0,'~',RED2);P2(-2,1,'~',RED2);P2(-2,2,'-',RED);P2(-2,3,'.',RED);
      P2(-1,-3,'(',RED);P2(-1,-2,'@',HL);P2(-1,-1,'o',HL);P2(-1,0,'@',RED2);P2(-1,1,'@',RED2);P2(-1,2,'@',RED);P2(-1,3,')',RED);
      P2(0,-3,'(',RED);P2(0,-2,'@',RED2);P2(0,-1,'@',RED2);P2(0,0,'@',RED);P2(0,1,'@',RED);P2(0,2,'%',RED);P2(0,3,')',RED);
      P2(1,-2,'\\',RED,.9);P2(1,-1,'_',RED,.9);P2(1,0,'_',RED,.9);P2(1,1,'_',RED,.9);P2(1,2,'_',RED,.9);P2(1,3,'/',RED,.9)};
    if(!fall.on&&R()<dt*.08){const a=APPLES[(R()*APPLES.length)|0];Object.assign(fall,{on:true,src:a,x:a.x,y:a.y+sw(a.x),vy:0,k:0})}
    for(const a of APPLES){if(fall.on&&fall.src===a)continue;apple(a.x,a.y+sw(a.x)+Math.sin(t*1.5+a.ph),.95)}
    if(fall.on){fall.vy+=260*dt;fall.y+=fall.vy*dt;if(fall.y>FS-10){fall.k+=dt;fall.y=FS-10}apple(fall.x,fall.y,fall.k>0?Math.max(0,1-fall.k):.95);if(fall.k>1.2)fall.on=false}
  },
  parts(t,dt){const wd=WIND(t);for(const g of goss){g.x+=(14*wd+Math.sin(t*.5+g.ph)*6)*dt;g.y+=Math.sin(t*.7+g.ph)*5*dt;if(g.x>W+10)g.x=-10;pDraw(g,.3+.2*Math.sin(t+g.ph))}}};

  return SCENE;
}
