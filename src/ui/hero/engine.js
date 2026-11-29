/*
 * body.log · шапки головної, серія ASCII v15 · спільний рушій і мотиви (Олеся + Нитка / AI).
 *
 * Згенеровано з header-animations/v15/*.html у робочому просторі (2026-11-29): рушій і
 * спільні мотиви в усіх 12 файлах однакові, тож тут вони один раз, дослівно. Змінено
 * тільки те, що в прев'ю бралося зі сторінки: canvas, шрифт і тло приходять параметрами,
 * DPR ставить застосунок (масштаб кадру 430×460 під ширину шапки), офскрін-полотна
 * створює makeCanvas, а власний цикл прев'ю і його налагоджувальні хуки прибрано (кадри
 * веде src/ui/hero-scene.ts). Тло #0c0c14 прев'ю тут — параметр bg.
 *
 * Не правити вручну: поправити HTML у v15/ і перегенерувати
 * (node scripts/hero-from-previews.mjs <тека v15> .).
 */

/** '#rrggbb' → [r, g, b] */
function hexRgb(hex) {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(String(hex).trim());
  return m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : [12, 12, 20];
}

/** The scene frame in design px: 430 × 460; it dissolves into the plate from FS to FE. */
export const FRAME_W = 430;
export const FRAME_H = 460;
export const CALM_FROM = 336;
export const CALM_TO = 446;

/**
 * One scene on `canvas`, drawn the way its preview draws it.
 * @param {{ canvas: HTMLCanvasElement, seed: number, scene: (api: Record<string, any>) => { raw: Function, cells: Function, parts: Function }, font: string, bg: string, makeCanvas?: () => HTMLCanvasElement }} o
 */
export function createEngine({ canvas, seed: seedIn, scene, font, bg, makeCanvas = () => document.createElement('canvas') }) {
  const SEED = seedIn;
  // ===== body.log · шапки ASCII v8 · спільний рушій серії · (Олеся + Нитка / AI) =====
  // Сцена стоїть на сітці моноширинних клітинок 6×10. Кожна клітинка отримує матеріал
  // (трава, кора, вода, світло…), а символ береться зі словника матеріалів за формою:
  // напрям штриха, яскравість, край чи середина. Символи не змінюються різко: старий
  // гліф згасає, новий проявляється (≈0,26 с). Частинки (дощ, листя) стоять у колонках
  // сітки й ковзають плавно. Один вітер на всю серію — темп січня.
  const W=430,HH=460,CW=6,CH=10,COLS=Math.ceil(W/CW)+1,ROWS=Math.ceil(HH/CH),N=COLS*ROWS;
  const OX=Math.round((W-COLS*CW)/2);
  const FONT=font;
  const BGc=hexRgb(bg),BG=bg,BGI=BGc.join(',');
  const X=canvas.getContext('2d');
  let DPR=1;
  let seed=SEED;const R=()=>{seed=(seed*16807)%2147483647;return (seed-1)/2147483646};
  const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
  const cl=(x,a=0,b=1)=>x<a?a:x>b?b:x;
  const sm=(a,b,x)=>{x=cl((x-a)/(b-a));return x*x*(3-2*x)};
  const rgba=(c,a)=>`rgba(${c[0]|0},${c[1]|0},${c[2]|0},${cl(a)})`;
  // --- шум ---
  const PERM=new Uint8Array(512);{const p=[...Array(256).keys()];for(let i=255;i>0;i--){const j=(R()*(i+1))|0;[p[i],p[j]]=[p[j],p[i]]}for(let i=0;i<512;i++)PERM[i]=p[i&255]}
  const hv=(x,y)=>PERM[(PERM[x&255]+y)&511]/255;
  function vn(x,y){const xi=Math.floor(x),yi=Math.floor(y),xf=x-xi,yf=y-yi,u=xf*xf*(3-2*xf),v=yf*yf*(3-2*yf);
    const a=hv(xi,yi),b=hv(xi+1,yi),c2=hv(xi,yi+1),d=hv(xi+1,yi+1);return a+(b-a)*u+(c2-a)*v+(a-b-c2+d)*u*v}
  const fbm=(x,y)=>vn(x,y)*.55+vn(x*2.1+5,y*2.1+3)*.3+vn(x*4.3+9,y*4.3+1)*.15;
  // --- ВІТЕР СЕРІЇ: темп січня (Олеся, 29.11) — однаковий у всіх місяцях ---
  const WIND=t=>Math.max(.25,.62+.28*Math.sin(t*.7)+.2*Math.sin(t*1.9+1)+.08*Math.sin(t*4.3));
  const WAVE=(x,y,t)=>Math.sin(x*.026+y*.012-t*2.4);          // порив біжить полем зліва направо
  const DRIFT=t=>10*(.6+.4*WIND(t));                            // тло: хмари, мла, течія, px/с
  const FALL=[480,760];                                         // опади помітно швидші за все інше
  // --- клітинки ---
  const HASH=new Float32Array(N);for(let i=0;i<N;i++)HASH[i]=R();
  const TM=new Uint8Array(N),TV=new Float32Array(N),TA=new Float32Array(N),TR=new Float32Array(N),TG=new Float32Array(N),TB=new Float32Array(N),TL=new Float32Array(N),TC=new Array(N).fill('');
  const SG=new Array(N).fill(' '),PG=new Array(N).fill(' '),SF=new Float32Array(N).fill(1),SR=new Float32Array(N),SGr=new Float32Array(N),SB=new Float32Array(N),SA=new Float32Array(N);
  const cellAt=(x,y)=>{const cx=Math.floor((x-OX)/CW),cy=Math.floor(y/CH);return cx<0||cy<0||cx>=COLS||cy>=ROWS?-1:cy*COLS+cx};
  const ccx=cx=>OX+cx*CW+CW/2,ccy=cy=>cy*CH+CH/2;
  function put(i,m,v,a,col,al,ch){if(i<0)return;TM[i]=m;TV[i]=v;TA[i]=a;TR[i]=col[0];TG[i]=col[1];TB[i]=col[2];TL[i]=al;TC[i]=ch||''}
  // лінія через клітинки; a — напрям штриха (рад), за ним словник обирає / | \ _
  function line(x1,y1,x2,y2,m,col,al,v=1,ch,fn){const L=Math.hypot(x2-x1,y2-y1),a=Math.atan2(y2-y1,x2-x1),n=Math.max(1,Math.ceil(L/2.5));let last=-2;
    for(let k=0;k<=n;k++){const f=k/n,x=x1+(x2-x1)*f,y=y1+(y2-y1)*f,i=cellAt(x,y);if(i!==last&&i>=0){if(fn){const r=fn(x,y,f);put(i,m,r[2]??v,a,r[0],r[1],ch)}else put(i,m,v,a,col,al,ch);last=i}}}
  // кожна клітинка в смузі y0..y1
  function band(y0,y1,fn){const r0=Math.max(0,Math.floor(y0/CH)),r1=Math.min(ROWS-1,Math.floor(y1/CH));for(let cy=r0;cy<=r1;cy++)for(let cx=0;cx<COLS;cx++)fn(cy*COLS+cx,ccx(cx),ccy(cy),cx,cy)}
  // товстий сегмент (стовбур): краї окремими гліфами, середина — рідке волокно
  function thick(x1,y1,x2,y2,w1,w2,m,colF){const dx=x2-x1,dy=y2-y1,L2=dx*dx+dy*dy||1,L=Math.sqrt(L2),a=Math.atan2(dy,dx),nx=-dy/L,ny=dx/L,wm=Math.max(w1,w2)/2+CW;
    const r0=Math.floor((Math.min(y1,y2)-wm)/CH),r1=Math.floor((Math.max(y1,y2)+wm)/CH),c0=Math.floor((Math.min(x1,x2)-wm-OX)/CW),c1=Math.floor((Math.max(x1,x2)+wm-OX)/CW);
    for(let cy=Math.max(0,r0);cy<=Math.min(ROWS-1,r1);cy++)for(let cx=Math.max(0,c0);cx<=Math.min(COLS-1,c1);cx++){const x=ccx(cx),y=ccy(cy);
      let u=((x-x1)*dx+(y-y1)*dy)/L2;if(u<-.02||u>1.02)continue;u=cl(u);const w=(w1+(w2-w1)*u)/2,d=(x-x1)*nx+(y-y1)*ny;if(Math.abs(d)>w+CW*.15)continue;
      const edge=Math.abs(d)>w-CW*.95,side=d<0?1:2,r=colF(x,y,edge,side);put(cy*COLS+cx,m,edge?1:.3,a,r[0],r[1],edge?(side===1?'L':'R'):'')}}
  // заповнення фігури, заданої функцією inside(x,y)
  function area(y0,y1,inside,fn){band(y0,y1,(i,x,y,cx,cy)=>{if(inside(x,y))fn(i,x,y,cx,cy)})}
  // --- СЛОВНИК МАТЕРІАЛІВ (один на всю серію) ---
  const P8=Math.PI/8;
  const bin=a=>{a=((a%Math.PI)+Math.PI)%Math.PI;return a<P8||a>=7*P8?0:a<3*P8?1:a<5*P8?2:3}; // 0 ─  1 \  2 |  3 /
  const M={CLOUD:1,WATER:2,GRASS:3,STEM:4,BARK:5,TWIG:6,LEAF:7,LIGHT:8,METAL:9,ROAD:10,PILE:11,EARTH:12,RIDGE:13,BOW:14,HEDGE:15,SKY:16,FOREST:17,GLYPH:18};
  const DICT=[];
  DICT[M.CLOUD]=(v,a,h)=>v<.25?'.':v<.45?(h<.5?':':'.'):v<.7?(h<.5?'-':'~'):'=';
  DICT[M.WATER]=(v,a,h)=>v<.18?'.':v<.38?'_':v<.6?'-':v<.82?(h<.6?'~':'='):'~';
  DICT[M.GRASS]=(v,a,h)=>{if(v<.3)return h<.5?',':"'";const b=bin(a);return b===2?(h<.75?'|':h<.88?'!':'l'):b===1?'\\':b===3?'/':'~'};
  DICT[M.STEM]=(v,a,h)=>{const b=bin(a);return b===2?(h<.8?'|':'!'):b===1?'\\':b===3?'/':'-'};
  DICT[M.BARK]=(v,a,h,ch)=>{const b=bin(a);if(ch==='L')return b===2?(h<.6?'(':'|'):b===1?'\\':b===3?'/':(h<.6?'=':'-');if(ch==='R')return b===2?(h<.6?')':'|'):b===1?'\\':b===3?'/':(h<.6?'=':'-');return h<.4?':':h<.6?'!':' '};
  DICT[M.TWIG]=(v,a,h)=>{const b=bin(a);return b===0?(h<.7?'_':'~'):b===1?'\\':b===2?'|':'/'};
  // листя: a кодує частину крони: 0 середина, 1 лівий край, 2 правий, 3 верх, 4 низ
  DICT[M.LEAF]=(v,a,h)=>a===1?(h<.6?'(':'{'):a===2?(h<.6?')':'}'):a===3?(h<.5?'~':'^'):a===4?(h<.5?'_':','):v>.78?(h<.5?'@':'&'):v>.55?(h<.4?'%':h<.7?'&':'8'):v>.33?(h<.5?'o':'*'):v>.16?(h<.5?':':'.'):' ';
  DICT[M.LIGHT]=(v)=>v<.2?'.':v<.38?':':v<.56?'o':v<.74?'O':v<.9?'@':'#';
  DICT[M.METAL]=(v,a,h)=>{const b=bin(a);return b===0?'=':b===1?'\\':b===2?'|':'/'};
  DICT[M.ROAD]=(v,a,h)=>v<.25?'.':v<.5?'_':v<.78?'-':'=';
  DICT[M.PILE]=(v,a,h)=>v>.7?(h<.4?'&':h<.75?'%':'Q'):v>.35?(h<.5?'o':'%'):(h<.5?'.':',');
  DICT[M.EARTH]=(v,a,h)=>v<.4?'.':v<.7?',':':';
  DICT[M.RIDGE]=(v,a,h)=>{const b=bin(a);return b===0?'_':b===1?'\\':b===3?'/':'|'};
  DICT[M.BOW]=(v,a,h)=>{const b=bin(a);return b===0?(v>.5?'=':'-'):b===1?'\\':b===3?'/':(v>.5?'|':'!')};
  DICT[M.HEDGE]=(v,a,h)=>a===3?(h<.5?'/':'\\'):v>.66?(h<.3?'Y':'|'):v>.4?(h<.5?'|':':'):(h<.5?':':'.');
  DICT[M.SKY]=(v,a,h)=>v<.6?'.':"'";
  DICT[M.FOREST]=(v,a,h)=>a===1?'(':a===2?')':a===3?(h<.5?'^':'n'):v>.6?(h<.5?'8':'&'):v>.35?(h<.5?'o':'%'):(h<.5?':':'.');
  DICT[M.GLYPH]=()=>'?';
  const pick=i=>{const m=TM[i];if(TC[i]&&TC[i].length===1&&TC[i]!=='L'&&TC[i]!=='R')return TC[i];return DICT[m](TV[i],TA[i],HASH[i],TC[i])};
  // --- частинки: стоять у колонках, ковзають плавно ---
  const PS=[];
  function pDraw(p,a){if(a<=.01)return;const mv=Math.abs(p.x-(p._px??p.x));p._px=p.x;let u=(p.x-OX)/CW-.5,c0=Math.floor(u),f=u-c0;if(mv>CW*.4){c0=Math.round(u);f=0}const fd=1-sm(FS,FE-6,p.y);a*=fd;if(a<=.01)return;
    const ch=p.ch,pc=p.pch||'',pf=p.pf??1,ys=p.y;
    for(const [cx,w] of [[c0,1-f],[c0+1,f]]){if(w<.04)continue;const x=ccx(cx);
      if(pf<1&&pc){fs(p.col,a*w*(1-pf));X.fillText(pc,x,ys)}fs(p.col,a*w*(pf<1&&pc?pf:1));X.fillText(ch,x,ys)}}
  function pSet(p,ch){if(ch!==p.ch){p.pch=p.ch;p.ch=ch;p.pf=0}}
  // --- кеш кольорів ---
  const FSC=new Map();function fs(col,a){a=Math.pow(cl(a),.82);const k=((col[0]|0)>>2)<<18|((col[1]|0)>>2)<<12|((col[2]|0)>>2)<<6|Math.round(cl(a)*48);let s=FSC.get(k);if(!s){s=rgba(col,Math.round(cl(a)*48)/48);FSC.set(k,s)}X.fillStyle=s}
  // --- нижня спокійна зона під фразу: сцена сама розчиняється, маска застосунку лягає на порожнечу ---
  const FS=336,FE=446;
  const ROWF=new Float32Array(ROWS);for(let r=0;r<ROWS;r++)ROWF[r]=1-sm(FS,FE-8,ccy(r));
  const lowMist=(()=>{const o=makeCanvas(),h=HH-FS+44;o.width=W*2;o.height=h;const g=o.getContext('2d');let s=97;const r=()=>{s=(s*16807)%2147483647;return (s-1)/2147483646};
    for(let i=0;i<150;i++){const y=26+r()*(h-26),u=y/h,x=r()*W*2,rad=22+r()*34,a=Math.min(1,u*1.2)*(.16+r()*.18);for(const dx of [0,-W*2,W*2]){const gr=g.createRadialGradient(x+dx,y,0,x+dx,y,rad);gr.addColorStop(0,`rgba(${BGI},${a})`);gr.addColorStop(1,`rgba(${BGI},0)`);g.fillStyle=gr;g.fillRect(x+dx-rad,y-rad,rad*2,rad*2)}}return o})();
  // сирий (не-ASCII) шар: розмиті світіння, мла — малюється у половинній роздільності
  function rawLayer(fn,k=.5,bl=12){const o=makeCanvas();o.width=W*k;o.height=HH*k;const g=o.getContext('2d');g.scale(k,k);fn(g);
    if(bl){const tmp=makeCanvas();tmp.width=o.width;tmp.height=o.height;tmp.getContext('2d').drawImage(o,0,0);g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,o.width,o.height);const n=4;g.globalAlpha=1/(2*n+1);g.globalCompositeOperation='lighter';for(let j=-n;j<=n;j++)g.drawImage(tmp,0,j*bl*k/n);g.globalAlpha=1;g.globalCompositeOperation='source-over'}return o}
  function disc(g,x,y,r,col,a){const gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,rgba(col,a));gr.addColorStop(.8,rgba(col,a*.85));gr.addColorStop(1,rgba(col,0));g.fillStyle=gr;g.beginPath();g.arc(x,y,r,0,7);g.fill()}
  function blob(g,x,y,r,col,a){const gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,rgba(col,a));gr.addColorStop(1,rgba(col,0));g.fillStyle=gr;g.fillRect(x-r,y-r,r*2,r*2)}
  // --- кадр ---
  let first=true;
  function step(t,dt){
    TM.fill(0);TL.fill(0);
    X.setTransform(DPR,0,0,DPR,0,0);X.globalAlpha=1;X.fillStyle=BG;X.fillRect(0,0,W,HH);
    SCENE.raw(t,dt);
    SCENE.cells(t,dt);
    X.setTransform(DPR,0,0,DPR,0,0);X.font=`10px ${FONT}`;X.textAlign='center';X.textBaseline='middle';
    const kc=first?1:1-Math.exp(-dt/.09),fsp=first?1:dt/.26;
    for(let i=0;i<N;i++){const cy=(i/COLS)|0,ta=TM[i]?TL[i]*ROWF[cy]:0;
      if(ta>.012){const tg=pick(i);
        if(tg!==SG[i]){if(SA[i]<.04||first){SG[i]=tg;PG[i]=' ';SF[i]=1;SR[i]=TR[i];SGr[i]=TG[i];SB[i]=TB[i]}else if(SF[i]>=1){PG[i]=SG[i];SG[i]=tg;SF[i]=0}}
        SR[i]+=(TR[i]-SR[i])*kc;SGr[i]+=(TG[i]-SGr[i])*kc;SB[i]+=(TB[i]-SB[i])*kc}
      SA[i]+=(ta-SA[i])*kc;if(SF[i]<1)SF[i]=Math.min(1,SF[i]+fsp);
      const a=SA[i];if(a<.012||SG[i]===' ')continue;const x=ccx(i%COLS),y=ccy(cy),col=[SR[i],SGr[i],SB[i]];
      if(SF[i]<1&&PG[i]!==' '){const f=SF[i]*SF[i]*(3-2*SF[i]);fs(col,a*(1-f));X.fillText(PG[i],x,y);fs(col,a*f);X.fillText(SG[i],x,y)}
      else{fs(col,a);X.fillText(SG[i],x,y)}}
    SCENE.parts(t,dt);
    for(const p of PS)if(p.pf!==undefined&&p.pf<1)p.pf=Math.min(1,p.pf+dt/.26);
    X.setTransform(DPR,0,0,DPR,0,0);
    const fg=X.createLinearGradient(0,FS,0,FE);fg.addColorStop(0,'rgba(12,12,20,0)');fg.addColorStop(.6,`rgba(${BGI},.55)`);fg.addColorStop(1,`rgba(${BGI},1)`);X.fillStyle=fg;X.fillRect(0,FS,W,FE-FS);
    const mx=-((t*DRIFT(t)*.6)%(W*2)),mh=lowMist.height;X.drawImage(lowMist,mx,FS-44,W*2,mh);X.drawImage(lowMist,mx+W*2,FS-44,W*2,mh);
    X.fillStyle=BG;X.fillRect(0,FE-.5,W,HH-FE+1);
    first=false}
  // кадри веде застосунок (hero-scene.ts): 30 кадрів/с, reduced motion — один статичний кадр
  const sim=(t0,t1)=>{first=true;for(let t=t0;t<=t1;t+=1/30)step(t,1/30)};

  // ===== спільні мотиви серії: однакові правила для всіх місяців =====
  // трава під спільним вітром; o: th поріг густоти, c1/c2 кольори, a базова прозорість, amp сила вітру, tint(col,x,y), skip(x,y)
  function grassF(t,y0,y1,o={}){const wd=WIND(t),th=o.th??.42,amp=o.amp??1;
    band(y0,y1,(i,x,y)=>{if(o.skip&&o.skip(x,y))return;const n=fbm(x*.04+(o.nx||0),y*.07),h=HASH[i];if(n<th||(n<th+.07&&h<.5))return;
      const lean=(o.lean0??.04)+.3*wd*amp+.36*WAVE(x,y,t)*amp+(h-.5)*.3,base=mix(o.c1||[56,110,60],o.c2||[140,180,100],cl((n-th)/(.8-th)));
      put(i,M.GRASS,n<th+.05?.2:.4+n,Math.atan2(-Math.cos(lean),Math.sin(lean)),o.tint?o.tint(base,x,y):base,(o.a??.3)+(n-th)*1.3)})}
  const leanAng=l=>Math.atan2(-Math.cos(l),Math.sin(l));
  // голе дерево: звужені гілки з вигином; повертає сегменти
  function makeTree(x,y,o){const S=[],r=o.rng||R;
    const seg=(x,y,ang,len,w,w2,d)=>{const bend=(r()-.5)*.3,mx=x+Math.sin(ang)*len*.5,my=y-Math.cos(ang)*len*.5,a2=ang+bend,x2=mx+Math.sin(a2)*len*.5,y2=my-Math.cos(a2)*len*.5;
      S.push({x,y,x2:mx,y2:my,w,w2:(w+w2)/2,d},{x:mx,y:my,x2,y2,w:(w+w2)/2,w2,d});return [x2,y2,a2]};
    const grow=(x,y,ang,len,w,d)=>{const [x2,y2,a2]=seg(x,y,ang,len,w,w*.7,d);if(d>=o.depth)return;
      const n=d===0?(o.n0||3):(r()<(o.p3||0)?3:2),sp=d===0?(o.spread0||.5):(o.spread||.42);
      for(let i=0;i<n;i++){const s2=n>1?(i/(n-1)-.5)*2:0;grow(x2,y2,a2*(o.keep??.5)+s2*sp*(.8+r()*.4)+(r()-.5)*.15,len*(d===0?(o.k0||.68):(o.k||.62)+r()*.1),w*.62,d+1)}};
    S.push({x:x+2,y:y+9,x2:x,y2:y,w:o.w*1.45,w2:o.w,d:0});grow(x,y,o.ang||0,o.len,o.w,0);return S}
  // малює дерево: товсті частини — двома краями, тонкі — лінією; sway(y) — зсув від вітру
  function drawTree(S,sway,col){for(const s of S){const x1=s.x+sway(s.y),x2=s.x2+sway(s.y2);
    if(s.w>CW*1.15)thick(x1,s.y,x2,s.y2,s.w,s.w2,M.BARK,(x,y,e,side)=>col(x,y,e,side,s.d));
    else line(x1,s.y,x2,s.y2,M.TWIG,null,0,1,'',(x,y)=>col(x,y,true,0,s.d))}}
  // сніг на гілках: клітинка над тонкою гілкою отримує білий наліт
  function snowOnTree(S,sway,col,a=.8){for(const s of S){if(Math.abs(s.x2-s.x)<Math.abs(s.y2-s.y)*.5&&s.w<CW*1.15)continue;const x1=s.x+sway(s.y),x2=s.x2+sway(s.y2),n=Math.max(1,Math.ceil(Math.hypot(x2-x1,s.y2-s.y)/CW));
    for(let k=0;k<=n;k++){const x=x1+(x2-x1)*k/n,y=s.y+(s.y2-s.y)*k/n-s.w*.5-CH*.6,i=cellAt(x,y);if(i>=0&&!TM[i])put(i,M.GLYPH,0,0,col,a*(.7+.3*HASH[i]),HASH[i]<.6?'_':'.')}}}
  // крона з груп; кожну групу обводить темна щілина; col(v,lt,edge) -> [rgb,a]
  function crown(C,t,sway,col){for(const c of C){const cx=c.x+sway(c.y)+Math.sin(t*1.7+c.ph)*1.2,cy=c.y,lobe=a=>1+.14*Math.sin(a*4+c.ph)+.07*Math.sin(a*9+c.ph*2);
    band(cy-c.ry*1.35,cy+c.ry*1.35,(i,x,y)=>{const dx=(x-cx)/c.rx,dy=(y-cy)/c.ry,a=Math.atan2(dy,dx),r=Math.hypot(dx,dy)/lobe(a);
      if(r>1&&r<1.22){if(TM[i]===M.LEAF){TM[i]=0;TL[i]=0}return}if(r>1)return;
      const lt=cl(-dx*.55-dy*.7+.25),h=HASH[i],rs=(h+Math.floor(t*.6+h*7)*.37)%1;
      if(r>.8){const ca=Math.cos(a),sa=Math.sin(a),part=sa<-.6?3:sa>.6?4:ca<0?1:2,q=col(1,lt,true,x,y);put(i,M.LEAF,1,part,q[0],q[1]);return}
      const v=lt*.65+fbm(x*.09,y*.09)*.45;if(v<.3&&h<.6)return;const q=col(v,lt,false,x,y);put(i,M.LEAF,v,0,q[0],q[1],c.alt&&rs<.1?c.alt:'')})}}
  // ялина ярусами; o: snow, col, dark
  function spruce(x,base,h,w,t,o={}){const tiers=o.tiers||Math.max(3,Math.round(h/34)),sw=(o.sway??1)*WIND(t)*2.2,top=base-h;
    for(let k=0;k<tiers;k++){const ty=top+h*(k/tiers)*.92,by=top+h*((k+1)/tiers)*1.02+CH*.4,hw=w*(.32+.68*(k+1)/tiers)/2;
      band(ty,by,(i,X0,y)=>{const f=(y-ty)/(by-ty),half=hw*(.25+.75*f),dx=X0-x-sw*(1-(y-top)/h);if(Math.abs(dx)>half+CW*.5)return;
        const edge=Math.abs(dx)>half-CW*.6,bot=y>by-CH,L=o.lit?o.lit(X0,y):0;
        if(edge){put(i,M.GLYPH,0,0,o.snow&&f<.7?mix([200,215,235],[245,250,255],HASH[i]):mix(o.col||[70,120,90],[255,220,160],L*.4),.8,dx<0?'/':'\\');return}
        if(bot&&o.snow){put(i,M.GLYPH,0,0,[225,235,248],.8,HASH[i]<.5?'~':'_');return}
        if(HASH[i]<(o.fill??.45))put(i,M.GLYPH,0,0,mix(o.dark||[40,80,62],o.col||[70,120,90],HASH[i]),.45,o.snow&&HASH[i]<.15?'*':HASH[i]<.3?'^':':')})}
    put(cellAt(x,top-2),M.GLYPH,0,0,o.snow?[235,240,250]:o.col||[90,140,100],.85,'^');
    for(let y=base-h*.08;y<base+4;y+=CH)put(cellAt(x,y),M.GLYPH,0,0,[110,88,70],.75,'|')}
  // береза: білий стовбур із темними рисками; край — дужки, середина — риски «=» або порожньо
  function birch(S,sway,t){for(const s of S){const x1=s.x+sway(s.y),x2=s.x2+sway(s.y2);
    if(s.w>CW*1.15)thick(x1,s.y,x2,s.y2,s.w,s.w2,M.BARK,(x,y,e,side)=>[e?(side===1?[236,236,228]:[190,192,190]):[40,40,44],e?.92:.85]);
    else line(x1,s.y,x2,s.y2,M.TWIG,null,0,1,'',(x,y)=>[s.d>2?[150,110,96]:[214,212,206],s.d>2?.6:.8])}
    for(const s of S){if(s.w<=CW*1.15)continue;const x1=s.x+sway(s.y),x2=s.x2+sway(s.y2),n=Math.ceil(Math.abs(s.y2-s.y)/CH);for(let k=0;k<n;k++){const y=s.y+(s.y2-s.y)*k/n,x=x1+(x2-x1)*k/n,i=cellAt(x,y);if(i<0)continue;
      const dash=hv(Math.floor(y/CH),Math.floor(s.x))>.55;if(TC[i]==='L'||TC[i]==='R'){if(dash)put(i,M.GLYPH,0,0,[30,30,34],.9,'=');continue}put(i,M.GLYPH,0,0,dash?[26,26,30]:[220,220,214],dash?.95:.5,dash?'=':'.')}}}
  // місяць: контур колом (символи за дотичною), всередині рідкі кратери
  function moonC(x,y,r,col,a=.9){band(y-r-CH,y+r+CH,(i,X0,Y0)=>{const dx=X0-x,dy=Y0-y,d=Math.hypot(dx/CW,dy/CH)*Math.min(CW,CH),dn=Math.hypot(dx/(r+CW*.5),dy/(r+CH*.5));if(dn>1)return;
    if(dn>.74){const an=Math.atan2(dy,dx),s=Math.sin(an),c2=Math.cos(an),ch=s<-.8?(Math.abs(c2)<.3?'-':'~'):s>.8?(Math.abs(c2)<.3?'_':'-'):Math.abs(s)<.5?(c2<0?'(':')'):(s<0?(c2<0?'/':'\\'):(c2<0?'\\':'/'));put(i,M.GLYPH,0,0,col,a,ch);return}const v=fbm(X0*.08,Y0*.08);if(v>.52)put(i,M.GLYPH,0,0,mix(col,[150,150,170],.4),.45,v>.62?'o':':');else if(HASH[i]<.3)put(i,M.GLYPH,0,0,col,.35,'.')})}
  // зорі: мерехтять повільно
  function makeStars(n,y0,y1,skip){const s=[];for(let k=0;k<n;k++){const x=R()*W,y=y0+R()*(y1-y0);if(skip&&skip(x,y))continue;s.push({x,y,b:R(),ph:R()*6,ch:R()<.75?'.':R()<.6?"'":'+'})}return s}
  function drawStars(S,t,col=[220,225,245],k=1){for(const s of S)put(cellAt(s.x,s.y),M.GLYPH,0,0,col,k*(.25+.55*s.b)*(.65+.35*Math.sin(t*(.8+s.b)+s.ph)),s.ch)}
  // кола на воді
  function ringsStep(L,t,dt,col,rate,x0,x1,y0,y1){if(R()<dt*rate)L.push({x:x0+R()*(x1-x0),y:y0+R()*(y1-y0),age:0});
    for(let k=L.length-1;k>=0;k--){const r=L[k];r.age+=dt;const st=Math.floor(r.age/.3);if(st>3){L.splice(k,1);continue}const a=(1-r.age/1.2)*.6;
      if(st===0)put(cellAt(r.x,r.y),M.WATER,1,0,col,a,'o');else{put(cellAt(r.x-st*CW,r.y),M.WATER,1,0,col,a,'(');put(cellAt(r.x+st*CW,r.y),M.WATER,1,0,col,a,')')}}}
  // радіальна квітка (соняшник, жоржина): серединка щільна, пелюстки — штрихи від центру
  function radial(cx,cy,r,o){band(cy-r*o.sy-CH,cy+r*o.sy+CH,(i,x,y)=>{const dx=x-cx,dy=(y-cy)/o.sy,d=Math.hypot(dx,dy);if(d>r+CW*.4)return;const a=Math.atan2(dy*o.sy,dx);
    if(d<r*o.disc){const v=fbm(x*.2,y*.2);put(i,M.GLYPH,0,0,mix(o.d1,o.d2,v),.92,d<r*o.disc*.5?(v<.5?'@':'#'):(v<.5?'8':'%'));return}
    const tip=d>r-CW*.9,v=.5+.5*Math.sin(a*o.np);put(i,M.BOW,1,a,mix(o.p1,o.p2,v*(1-d/r*.4)),tip?.75:.95)})}
  // сніг, що падає; o: n, vx [min,max] (множиться на вітер), vy [min,max], blizzard
  function makeSnow(n,o){const L=[];const spawn=init=>({x:init?R()*W:-10-R()*40,y:init?R()*FS:R()*FS,z:R(),ph:R()*6,ch:'.'});for(let k=0;k<n;k++)L.push(spawn(true));
    L.step=(t,dt,skip)=>{const g=WIND(t);for(const f of L){f.x+=(o.vx[0]+f.z*(o.vx[1]-o.vx[0]))*g*dt+Math.sin(t*2+f.ph)*6*dt;f.y+=(o.vy[0]+f.z*(o.vy[1]-o.vy[0]))*dt+Math.sin(t*1.3+f.ph)*8*dt;
      if(f.x>W+10){f.x=-10;f.y=R()*FS}if(f.x<-12)f.x=W+10;if(f.y>FS+10){f.y=-6;f.x=R()*W}
      if(skip&&skip(f.x,f.y))continue;f.ch=f.z<.35?'.':f.z<.7?(o.streak&&g>.8?'-':'*'):(o.streak&&g>.7?'~':'*');f.col=o.col||[230,236,248];pDraw(f,(.25+f.z*.6)*(o.a??1))}};
    return L}

  // горбистий верх лісосмуги: круглі крони різного розміру
  const bumpy=(x,k=1)=>9*Math.abs(Math.sin(x*.042+k))+6*Math.abs(Math.sin(x*.105+k*2.3))+5*fbm(x*.07,k*3);

  const SCENE = scene({ W, HH, CW, CH, COLS, ROWS, N, OX, FONT, BGc, BG, X, R, mix, cl, sm, rgba, PERM, hv, vn, fbm, WIND, WAVE, DRIFT, FALL, HASH, TM, TV, TA, TR, TG, TB, TL, TC, SG, PG, SF, SR, SGr, SB, SA, cellAt, ccx, ccy, put, line, band, thick, area, P8, bin, M, DICT, pick, PS, pDraw, pSet, FSC, fs, FS, FE, ROWF, lowMist, rawLayer, disc, blob, grassF, leanAng, makeTree, drawTree, snowOnTree, crown, spruce, birch, moonC, makeStars, drawStars, ringsStep, radial, makeSnow, bumpy });
  return {
    /** one frame at time `t`, `dt` seconds after the last one */
    step,
    /** from scratch to `t1` at 30 fps, as the preview plays ahead */
    sim,
    /** canvas px per design px (the preview: devicePixelRatio) */
    setScale(k) { DPR = k; },
  };
}
