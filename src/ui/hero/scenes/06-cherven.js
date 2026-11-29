/*
 * body.log · шапка головної, серія ASCII v15: червень, прайд-місяць: веселка — головна героїня (Олеся + Нитка / AI).
 * Згенеровано з header-animations/v15/06-cherven.html (2026-11-29); сцена дослівно, рушій — ../engine.js.
 */

export const SEED = 77;

/** @param {Record<string, any>} E the engine (../engine.js) */
export function scene(E) {
  const { W, HH, CW, CH, X, R, mix, cl, sm, rgba, fbm, WIND, WAVE, DRIFT, FALL, HASH, TM, TL, cellAt, put, line, band, thick, M, PS, pDraw, pSet, FS, rawLayer, blob, bumpy } = E;

  // ===== червень: веселка pride на грозовій хмарі, відбиток у річці, гора, лісосмуга, очерет, луг, велике дерево =====
  const HZ=215,WB=284;                                  // дальній берег, межа води
  const RB=[[235,40,40],[255,140,0],[255,226,30],[30,175,70],[50,100,255],[165,60,195]];
  const RC={x:215,y:HZ+16,r:198,bw:13};
  const SKYL=[150,160,186],SKYD=[70,78,100],LIT=[255,210,160],GRN=[70,130,70],GRL=[150,190,110];
  const mt=x=>HZ-6-70*Math.exp(-(((x-300)/(x<300?110:80))**2))-26*Math.exp(-(((x-90)/60)**2))-4*Math.abs(Math.sin(x*.09));
  const belt=x=>-bumpy(x,5)+HZ-13+4*Math.sin(x*.07)+3*Math.sin(x*.19+1)+2*Math.sin(x*.41+2);
  const bowAt=(x,y)=>{if(y>HZ)return -1;const d=Math.hypot(x-RC.x,y-RC.y),s=Math.floor((RC.r-d)/RC.bw);return s>=0&&s<6?s:-1};
  // ---- сирий шар ----
  const RAW=rawLayer(g=>{const gr=g.createLinearGradient(0,0,W,0);gr.addColorStop(0,'#4f5c76');gr.addColorStop(.42,'#283044');gr.addColorStop(1,'#151824');g.fillStyle=gr;g.fillRect(0,0,W,HZ+6);
    blob(g,310,80,230,[16,18,28],.55);blob(g,30,50,140,[210,180,160],.18);
    g.lineWidth=RC.bw+6;for(let s=0;s<6;s++){g.strokeStyle=rgba(RB[s],.08);g.beginPath();g.arc(RC.x,RC.y,RC.r-RC.bw*(s+.5),Math.PI,2*Math.PI);g.stroke()}
    {const wg=g.createLinearGradient(0,HZ+4,0,WB+10);wg.addColorStop(0,'rgba(34,42,62,.9)');wg.addColorStop(.75,'rgba(26,32,48,.7)');wg.addColorStop(1,'rgba(12,12,20,0)');g.fillStyle=wg;g.fillRect(0,HZ+4,W,WB-HZ+6)}
    g.save();g.beginPath();g.rect(0,HZ+4,W,WB-HZ-2);g.clip();g.translate(0,2*(HZ+5));g.scale(1,-1);g.globalAlpha=.55;for(let s=0;s<6;s++){g.strokeStyle=rgba(RB[s],.08);g.beginPath();g.arc(RC.x,RC.y,RC.r-RC.bw*(s+.5),Math.PI,2*Math.PI);g.stroke()}g.restore();
    blob(g,215,HZ,260,[150,140,150],.08)});
  // ---- очерет: дві густі хащі + поодинокі ----
  const REEDS=[];for(const [a,b,dens] of [[86,206,3.4],[230,322,3.6],[-6,86,14],[206,230,12],[322,440,16]])for(let x=a;x<b;x+=dens*(.6+R()*.8))REEDS.push({x,base:WB+3+R()*8,h:(dens<5?26:16)+R()*(dens<5?22:12),lean:(R()-.5)*.25,st:.6+R()*.6,head:R()<(dens<5?.3:.15),blade:R()<.35,bd:R()<.5?-1:1});
  REEDS.sort((a,b)=>a.base-b.base);
  // ---- квіти в кольорах прапора ----
  const FL=[];for(let i=0;i<64;i++){const x=R()*(W-12)+6,y=WB+22+Math.pow(R(),.8)*(FS-WB-14);if(x>360&&y<WB+60)continue;FL.push({x,y,c:RB[(R()*6)|0],ch:'*@o*+'[(R()*5)|0],ph:R()*6})}
  // ---- дерево праворуч: звужений стовбур, кілька груп крони з темними щілинами між ними ----
  const TRK=[{x:390,y:400,x2:386,y2:384,w:40,w2:28},{x:386,y:384,x2:380,y2:330,w:28,w2:20},{x:380,y:330,x2:374,y2:272,w:20,w2:15}];
  const LIMBS=[[374,272,330,196,12,7],[376,276,404,188,11,6],[372,262,352,128,10,5],[378,268,420,236,8,5],[352,200,302,160,6,4],[350,150,396,104,5,3]];
  const CLUMPS=[{x:300,y:166,rx:30,ry:24},{x:338,y:204,rx:34,ry:24},{x:410,y:196,rx:32,ry:26},{x:348,y:120,rx:36,ry:28},{x:404,y:110,rx:32,ry:26},{x:424,y:236,rx:22,ry:18},{x:372,y:158,rx:30,ry:24}].map(c=>Object.assign(c,{ph:R()*6}));
  // ---- частинки ----
  const rain=[];const newRain=init=>({x:180+R()*300,y:init?R()*HZ:-10-R()*50,z:R(),ch:'|',col:[170,190,225]});for(let i=0;i<70;i++)rain.push(newRain(true));
  const birds=[0,1,2].map(i=>({t0:R()*12,y:150+R()*40,dir:i%2?1:-1,ch:'v',k:0,col:[24,24,32]}));
  PS.push(...rain,...birds);
  const rings=[];
  const SCENE={
  raw(t){X.drawImage(RAW,0,0,W,HH)},
  cells(t,dt){const wd=WIND(t),dr=DRIFT(t);
    // грозова хмара: праворуч щільніша, повільно пливе
    band(0,HZ-40,(i,x,y)=>{const v=fbm((x-t*dr)*.010,y*.032)*(.75+.35*x/W);if(v<.55)return;const k=(v-.55)/.35;put(i,M.CLOUD,k*.8,0,mix(SKYD,SKYL,.3+k*.4),.1+k*.25)});
    // гора
    band(HZ-90,HZ+2,(i,x,y)=>{const tp=mt(x);if(y<tp-CH*.5||y>HZ+2)return;const ridge=y<tp+CH*.5,sl=mt(x+3)-mt(x-3),lt=sl>0?.4:1,v=fbm(x*.05,y*.08);
      if(ridge)put(i,M.RIDGE,1,Math.atan2(sl,6),mix([130,160,190],[190,205,225],lt*.6),.88);else if(v>.48)put(i,M.GLYPH,0,0,mix([50,110,90],[110,160,130],lt*v),.38+lt*.3,v>.62?'^':'.')});
    // веселка: смуги прапора, символ іде за дотичною дуги
    const sh=.86+.1*Math.sin(t*.5);
    band(RC.y-RC.r-4,HZ,(i,x,y)=>{const d=Math.hypot(x-RC.x,y-RC.y),q=(RC.r-d)/RC.bw,s=Math.floor(q);if(s<0||s>5)return;const f=q-s,v=1-Math.abs(f-.5)*2,ang=Math.atan2(y-RC.y,x-RC.x)+Math.PI/2;
      put(i,M.BOW,v,ang,RB[s],sh*(.72+.25*v)*(1-.3*sm(HZ-30,HZ,y)))});
    // друга бліда дуга, кольори навпаки
    band(RC.y-RC.r-50,HZ-20,(i,x,y)=>{const d=Math.hypot(x-RC.x,y-RC.y),s=Math.floor((d-RC.r-34)/6);if(s<0||s>5||HASH[i]<.5)return;put(i,M.BOW,.2,Math.atan2(y-RC.y,x-RC.x)+Math.PI/2,RB[5-s],.1)});
    // лісосмуга на дальньому березі: суцільна, горбиста
    band(HZ-56,HZ+4,(i,x,y)=>{const tp=belt(x);if(y<tp-CH*.5)return;const top=y<tp+CH*.5,sl=belt(x+4)-belt(x-4),v=fbm(x*.07,y*.11);
      put(i,M.FOREST,v,top?3:0,mix([46,92,58],[110,160,96],top?.7:v*.6),top?.6:.25+v*.3)});
    band(HZ+4,HZ+5,(i,x,y)=>put(i,M.GLYPH,0,0,[100,128,110],.5,HASH[i]<.7?'_':'.'));
    // вода: течія зліва направо, відбиває веселку, ліс і небо
    band(HZ+6,WB,(i,x,y)=>{const p=(y-HZ)/(WB-HZ),v=fbm((x-t*dr*1.2)*.03,y*.22),rx=x+Math.sin(y*.6+t*1.6)*3,my=2*(HZ+5)-y,s=bowAt(rx,my);
      if(s>=0&&v>.22){put(i,M.WATER,v+.15,0,mix(RB[s],[150,160,190],.25),.42+.4*v);return}
      if(v<.4)return;const fr=my>belt(rx)?mix([40,80,58],[80,120,90],v):mix([90,100,128],[170,180,205],v);put(i,M.WATER,v,0,fr,.16+.3*(v-.4)+p*.08)});
    if(R()<dt*2.5)rings.push({x:20+R()*(W-40),y:HZ+12+R()*(WB-HZ-20),age:0});
    for(let k=rings.length-1;k>=0;k--){const r=rings[k];r.age+=dt;const st=Math.floor(r.age/.3);if(st>3){rings.splice(k,1);continue}const a=(1-r.age/1.2)*.6,col=[210,215,232];
      if(st===0)put(cellAt(r.x,r.y),M.WATER,1,0,col,a,'o');else{put(cellAt(r.x-st*CW,r.y),M.WATER,1,0,col,a,'(');put(cellAt(r.x+st*CW,r.y),M.WATER,1,0,col,a,')')}}
    // берег
    band(WB-2,WB+6,(i,x,y)=>{const yy=WB+Math.sin(x*.07)*2;if(Math.abs(y-yy)>CH*.6)return;put(i,M.GLYPH,0,0,[140,168,140],.5,HASH[i]<.55?'~':'_')});
    // луг: травинки під спільним вітром, хвиля пориву помітно біжить полем
    band(WB+6,FS+40,(i,x,y)=>{const p=(y-WB)/(FS-WB),n=fbm(x*.04,y*.07),h=HASH[i];if(n<.4||(n<.47&&h<.5))return;
      const lean=.04+.3*wd+.38*WAVE(x,y,t)+(h-.5)*.3;put(i,M.GRASS,n<.45?.2:.4+n,Math.atan2(-Math.cos(lean),Math.sin(lean)),mix(mix([56,110,60],[140,180,100],n),LIT,.12),.32+(n-.4)*1.3)});
    for(const f of FL){const lean=.04+.3*wd+.38*WAVE(f.x,f.y,t),hx=f.x+Math.sin(lean)*8,hy=f.y-CH;
      put(cellAt(f.x+Math.sin(lean)*3,f.y),M.STEM,1,Math.atan2(-Math.cos(lean),Math.sin(lean)),[90,140,80],.6);put(cellAt(hx,hy),M.GLYPH,0,0,f.c,.92,f.ch)}
    // очерет: густа стіна, хитається
    for(const r of REEDS){const lean=r.lean+(.18*wd+.14*WAVE(r.x,r.base,t))*r.st,l2=lean*1.6;
      const mx=r.x+Math.sin(lean)*r.h*.55,my=r.base-Math.cos(lean)*r.h*.55,tx=mx+Math.sin(l2)*r.h*.45,ty=my-Math.cos(l2)*r.h*.45;
      const cS=mix([62,98,52],[150,160,96],r.st*.5),aS=r.h>40?.72:.5;line(r.x,r.base,mx,my,M.STEM,cS,aS);line(mx,my,tx,ty,M.STEM,mix(cS,[190,190,130],.3),aS);
      if(r.head){put(cellAt(tx,ty+2),M.GLYPH,0,0,[132,82,48],.95,'0');put(cellAt(tx-Math.sin(l2)*8,ty+12),M.GLYPH,0,0,[118,72,42],.9,'8')}
      if(r.blade){const bx=r.x+r.bd*16+Math.sin(lean)*14,by=r.base-r.h*.55;line(r.x,r.base-6,bx,by,M.STEM,[86,124,64],.55)}}
    // дерево: стовбур і гілки, потім групи крони (кожну обводить темна щілина)
    const sway=y=>(wd*4+Math.sin(t*1.1)*.8)*Math.pow(Math.max(0,392-y)/290,2);
    for(const s of TRK)thick(s.x+sway(s.y),s.y,s.x2+sway(s.y2),s.y2,s.w,s.w2,M.BARK,(x,y,e,side)=>[e?(side===1?[178,150,112]:[120,98,74]):[92,76,58],e?.92:.45]);
    for(const [x1,y1,x2,y2,w1,w2] of LIMBS){if(w1>CW*1.15)thick(x1+sway(y1),y1,x2+sway(y2),y2,w1,w2,M.BARK,(x,y,e,side)=>[side===1?[150,128,100]:[100,84,66],e?.8:.3]);else line(x1+sway(y1),y1,x2+sway(y2),y2,M.TWIG,[120,100,80],.75)}
    for(const C of CLUMPS){const cx=C.x+sway(C.y)+Math.sin(t*1.7+C.ph)*1.2,cy=C.y,lobe=a=>1+.14*Math.sin(a*4+C.ph)+.07*Math.sin(a*9+C.ph*2);
      band(cy-C.ry*1.35,cy+C.ry*1.35,(i,x,y)=>{const dx=(x-cx)/C.rx,dy=(y-cy)/C.ry,a=Math.atan2(dy,dx),r=Math.hypot(dx,dy)/lobe(a);
        if(r>1&&r<1.22){if(TM[i]===M.LEAF){TM[i]=0;TL[i]=0}return}if(r>1)return;
        const lt=cl(-dx*.55-dy*.7+.25),h=HASH[i],rust=(h+Math.floor(t*.6+h*7)*.37)%1;
        if(r>.8){const ca=Math.cos(a),sa=Math.sin(a),part=sa<-.6?3:sa>.6?4:ca<0?1:2;put(i,M.LEAF,1,part,mix([110,180,96],LIT,lt*.45),.75+lt*.25);return}
        const v=lt*.65+fbm(x*.09,y*.09)*.45;if(v<.3&&h<.6)return;put(i,M.LEAF,v,0,mix(mix([60,124,66],[160,214,112],v),LIT,lt*.35),.55+lt*.45,rust<.12?(rust<.06?'*':'o'):'')})}
  },
  parts(t,dt){const wd=WIND(t),sl=.12+.1*wd;
    for(const d of rain){const sp=FALL[0]+d.z*(FALL[1]-FALL[0]);d.y+=sp*dt;d.x+=sp*sl*dt;if(d.y>HZ-10){Object.assign(d,newRain(false))}
      d.ch=sl>.19?'\\':'|';pDraw(d,(.1+d.z*.22)*(d.y<30?d.y/30:1)*sm(170,260,d.x))}
    for(const b of birds){const ph=((t+b.t0)%10)/10;if(ph>=.5)continue;const u=ph/.5;b.x=b.dir>0?-20+u*(W+40):W+20-u*(W+40);b.y2=b.y+Math.sin(u*9)*12+u*40;
      b.k+=dt;if(b.k>.16){b.k=0;pSet(b,b.ch==='v'?'w':'v')}const yy=b.y;b.y=b.y2;pDraw(b,.85);b.y=yy}
  }};

  return SCENE;
}
