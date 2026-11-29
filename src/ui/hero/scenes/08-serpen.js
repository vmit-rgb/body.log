/*
 * body.log · шапка головної, серія ASCII v15: синя година, персеїди над соняшниками в контражурі (Олеся + Нитка / AI).
 * Згенеровано з header-animations/v15/08-serpen.html (2026-11-29); сцена дослівно, рушій — ../engine.js.
 */

export const SEED = 808;

/** @param {Record<string, any>} E the engine (../engine.js) */
export function scene(E) {
  const { W, HH, CW, CH, X, R, mix, rgba, fbm, WIND, WAVE, HASH, cellAt, put, band, M, PS, pDraw, FS, rawLayer, disc, blob, leanAng, makeStars, drawStars, radial, bumpy } = E;

  // ===== серпень: синя година, персеїди й Чумацький Шлях над полем соняшників у контражурі, сяйливий край лісосмуги =====
  const HZ=218,GLOW=[255,170,110],GOLD=[255,200,60],DISC1=[60,36,20],DISC2=[130,80,36];
  const RAW=rawLayer(g=>{const gr=g.createLinearGradient(0,0,0,HZ);gr.addColorStop(0,'#141a3a');gr.addColorStop(.7,'#3a3a6a');gr.addColorStop(1,'#c0705a');g.fillStyle=gr;g.fillRect(0,0,W,HZ);
    g.save();g.translate(215,110);g.rotate(-.42);const mg=g.createLinearGradient(0,-40,0,40);mg.addColorStop(0,'rgba(170,170,230,0)');mg.addColorStop(.5,'rgba(170,170,230,.18)');mg.addColorStop(1,'rgba(170,170,230,0)');g.fillStyle=mg;g.fillRect(-320,-40,640,80);g.restore();
    blob(g,215,HZ,220,GLOW,.25);const gg=g.createLinearGradient(0,HZ,0,FS);gg.addColorStop(0,'#2a2030');gg.addColorStop(1,'rgba(14,14,22,0)');g.fillStyle=gg;g.fillRect(0,HZ,W,FS-HZ)});
  const inMW=(x,y)=>{const u=(x-215)*Math.cos(.42)-(y-110)*Math.sin(.42),v=(x-215)*Math.sin(.42)+(y-110)*Math.cos(.42);return Math.abs(v)<34+8*Math.sin(u*.03)};
  const STARS=makeStars(70,0,HZ-30);
  // соняшники дивляться на нас: великі спереду, менші далі
  const SUNF=[];for(const [y,n,r] of [[HZ+14,10,9],[HZ+44,6,17],[HZ+92,3,30]]){for(let k=0;k<n;k++)SUNF.push({x:(k+.5)*W/n+(R()-.5)*20,y:y+(R()-.5)*8,r,ph:R()*6})}SUNF.sort((a,b)=>a.y-b.y);
  const met=[];const flies=[];for(let k=0;k<14;k++)flies.push({x:R()*W,y:HZ+20+R()*90,ph:R()*6,ch:'.',col:[255,232,120]});PS.push(...flies);
  const SCENE={
  raw(t){X.drawImage(RAW,0,0,W,HH)},
  cells(t,dt){const wd=WIND(t);
    drawStars(STARS,t);band(0,HZ-30,(i,x,y)=>{if(!inMW(x,y))return;const v=fbm(x*.09,y*.09);if(v<.5)return;put(i,M.GLYPH,0,0,[200,200,240],.18+(v-.5)*1.2*(.7+.3*Math.sin(t+HASH[i]*20)),v>.66?'+':v>.58?':':'.')});
    // метеори: швидкий штрих із хвостом, що згасає
    if(R()<dt*.35)met.push({x:60+R()*300,y:10+R()*60,age:0});
    for(let k=met.length-1;k>=0;k--){const m=met[k];m.age+=dt;if(m.age>.9){met.splice(k,1);continue}const hx=m.x+m.age*260,hy=m.y+m.age*120;for(let j=0;j<6;j++){const x=hx-j*CW*1.3,y=hy-j*CW*.6;put(cellAt(x,y),M.GLYPH,0,0,[230,235,255],(1-j/6)*(1-m.age/.9),j?'\\':'*')}}
    // лісосмуга: темний силует, край сяє від заходу
    const belt=x=>-bumpy(x,2)+HZ-12+5*Math.sin(x*.06)+4*Math.sin(x*.17+1)+3*Math.abs(Math.sin(x*.37));
    band(HZ-56,HZ+8,(i,x,y)=>{const tp=belt(x);if(y<tp-CH*.5)return;const top=y<tp+CH*.5,v=fbm(x*.07,y*.1);put(i,M.FOREST,v,top?3:0,top?mix(GLOW,[255,220,160],HASH[i]):[50,40,56],top?.8:.34+v*.32)});
    // поле: листя й стебла, голови соняшників у контражурі
    band(HZ+8,FS+40,(i,x,y)=>{const v=fbm(x*.05,y*.08);if(v<.45)return;const l=.2*wd+.2*WAVE(x,y,t);put(i,M.GRASS,v,leanAng(l+(HASH[i]-.5)*.6),mix([30,50,30],[80,110,50],v),.22+(v-.45)*.8)});
    for(const f of SUNF){const bob=Math.sin(t*1.2+f.ph)*1.5+wd*2*(f.r/19),cx=f.x+bob;for(let y=f.y+f.r*.9;y<f.y+f.r*4;y+=CH)put(cellAt(f.x+bob*(1-(y-f.y)/(f.r*4)),y),M.STEM,1,Math.PI/2,[60,90,40],.7);
      radial(cx,f.y,f.r,{sy:.85,disc:.46,np:f.r>14?16:10,d1:DISC1,d2:DISC2,p1:[200,140,30],p2:GOLD})}
  },
  parts(t,dt){for(const f of flies){f.x+=Math.sin(t*.7+f.ph)*12*dt;f.y+=Math.cos(t*.9+f.ph)*8*dt;pDraw(f,.4+.5*Math.max(0,Math.sin(t*2.2+f.ph*3)))}}};

  return SCENE;
}
