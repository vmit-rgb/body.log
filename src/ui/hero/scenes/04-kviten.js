/*
 * body.log · шапка головної, серія ASCII v15: гілка вишні з білими гронами, пелюстки на вітрі, сутінки (Олеся + Нитка / AI).
 * Згенеровано з header-animations/v15/04-kviten.html (2026-11-29); сцена дослівно, рушій — ../engine.js.
 */

export const SEED = 404;

/** @param {Record<string, any>} E the engine (../engine.js) */
export function scene(E) {
  const { W, HH, CW, CH, X, R, mix, rgba, fbm, WIND, HASH, cellAt, put, line, band, thick, M, PS, pDraw, pSet, FS, rawLayer, blob, grassF, bumpy } = E;

  // ===== квітень: одна велика гілка вишні зліва, білі квіти гронами на довгих ніжках, пелюстки на вітрі, приглушені сутінки =====
  const HZ=232,DUSK=[200,160,190],PET=[248,236,244],PETP=[240,200,220];
  const RAW=rawLayer(g=>{const gr=g.createLinearGradient(0,0,0,HZ+10);gr.addColorStop(0,'#2a2440');gr.addColorStop(.7,'#5a4a68');gr.addColorStop(1,'#8a6a80');g.fillStyle=gr;g.fillRect(0,0,W,HZ+10);
    blob(g,330,HZ,160,[230,170,170],.22);const gg=g.createLinearGradient(0,HZ,0,FS);gg.addColorStop(0,'#3a3448');gg.addColorStop(1,'rgba(20,20,30,0)');g.fillStyle=gg;g.fillRect(0,HZ,W,FS-HZ)});
  // гілка: від лівого краю, звужується, кілька відгалужень із вигином; квіти гронами на довгих ніжках
  const BR=[];const lim=(x,y,ang,len,w,d)=>{let px=x,py=y,a=ang;const n=Math.max(3,Math.round(len/26));for(let k=0;k<n;k++){a+=(R()-.5)*.28;const nx=px+Math.cos(a)*len/n,ny=py+Math.sin(a)*len/n,ww=w*(1-k/n*.55);BR.push({x:px,y:py,x2:nx,y2:ny,w:ww,w2:ww*.9,d});
    if(d<3&&k>0&&R()<(d?.42:.55))lim(nx,ny,a+(R()<.55?-(.35+R()*.35):(.25+R()*.3)),len*(.45+R()*.22),ww*.58,d+1);px=nx;py=ny}};
  lim(-10,52,.1,400,26,0);lim(-10,170,-.18,330,16,1);lim(-10,250,-.32,220,11,1);
  const CL=[];BR.forEach((s,k)=>{if(s.d>2||s.x2<30||R()<.45)return;const n=7+((R()*4)|0),hx=s.x2,hy=s.y2+s.w*.4;for(let j=0;j<n;j++)CL.push({x:hx+(R()-.5)*26,y:hy,len:3+R()*16,dx:(R()-.5)*6,ph:R()*6,ch:R()<.4?'@':R()<.55?'o':R()<.7?'*':'.'})});
  const petals=[];const newPet=init=>({x:init?R()*W:R()*300,y:init?R()*FS:20+R()*200,vy:10+R()*8,ph:R()*6,ch:'(',k:R(),col:R()<.6?PET:PETP});for(let k=0;k<34;k++)petals.push(newPet(true));PS.push(...petals);
  const SCENE={
  raw(t){X.drawImage(RAW,0,0,W,HH);const sw=x=>(WIND(t)*4+Math.sin(t*1.2)*1.2)*Math.pow(Math.max(0,x)/430,1.6);X.lineCap='round';X.strokeStyle='rgba(44,28,34,.9)';for(const s of BR){X.lineWidth=s.w*.95;X.beginPath();X.moveTo(s.x,s.y+sw(s.x));X.lineTo(s.x2,s.y2+sw(s.x2));X.stroke()}},
  cells(t,dt){const wd=WIND(t);
    // низька лісосмуга й луг, трава хитається
    const belt=x=>-bumpy(x,1)+HZ-10+4*Math.sin(x*.07)+3*Math.sin(x*.2+2)+2*Math.abs(Math.sin(x*.4));
    band(HZ-56,HZ+3,(i,x,y)=>{const tp=belt(x);if(y<tp-CH*.5)return;const top=y<tp+CH*.5,v=fbm(x*.07,y*.1);put(i,M.FOREST,v,top?3:0,mix([60,60,80],[160,130,160],top?.55:v*.4),top?.8:.34+v*.32)});
    grassF(t,HZ+4,FS+40,{th:.42,c1:[70,96,80],c2:[150,170,130],a:.28,amp:1.1});
    // гілка гойдається від вітру; кінці сильніше
    const sw=x=>(wd*4+Math.sin(t*1.2)*1.2)*Math.pow(Math.max(0,x)/430,1.6);
    for(const s of BR){const y1=s.y+sw(s.x),y2=s.y2+sw(s.x2);if(s.w>CW*1.15)thick(s.x,y1,s.x2,y2,s.w,s.w2,M.BARK,(x,y,e,side)=>[e?(side===1?[200,140,130]:[130,86,86]):[90,60,62],e?.95:.45]);else line(s.x,y1,s.x2,y2,M.TWIG,[140,94,90],.8)}
    // грона: довга ніжка вниз, квітка на кінці
    for(const c of CL){const y0=c.y+sw(c.x),s=Math.sin(t*1.8+c.ph)*2+wd*3,ex=c.x+c.dx+s,ey=y0+c.len;if(c.len>9)line(c.x,y0+2,ex,ey-CH*.5,M.STEM,[150,170,120],.28);put(cellAt(ex,ey+CH*.4),M.GLYPH,0,0,HASH[cellAt(ex,ey)]<.3?PETP:PET,.95,c.ch)}
  },
  parts(t,dt){const wd=WIND(t);for(const p of petals){const sw=Math.sin(t*1.6+p.ph);p.y+=p.vy*(.6+.4*Math.abs(sw))*dt;p.x+=(22*wd+sw*26)*dt;p.k+=dt;if(p.k>.32){p.k=0;const q="(c-)'";pSet(p,q[(q.indexOf(p.ch)+1)%5])}
    if(p.y>FS||p.x>W+10)Object.assign(p,newPet(false),{pch:'',pf:1});pDraw(p,.85)}}};

  return SCENE;
}
