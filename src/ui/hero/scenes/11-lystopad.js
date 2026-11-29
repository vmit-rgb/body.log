/*
 * body.log · шапка головної, серія ASCII v15: тиха листопадова ніч, дощ, ліхтар (Олеся + Нитка / AI).
 * Згенеровано з header-animations/v15/11-lystopad.html (2026-11-29); сцена дослівно, рушій — ../engine.js.
 */

export const SEED = 11;

/** @param {Record<string, any>} E the engine (../engine.js) */
export function scene(E) {
  const { W, HH, CW, CH, COLS, OX, X, R, mix, cl, rgba, fbm, WIND, WAVE, DRIFT, FALL, HASH, cellAt, ccx, put, line, band, thick, area, M, PS, pDraw, pSet, FS, rawLayer, blob, bumpy } = E;

  // ===== листопад: дощова ніч, ліхтар із конусом, голе дерево, купа листя, калюжа, дорога =====
  const COLD=[92,140,148],TEAL=[110,178,170],PALE=[205,225,232],WARM=[255,190,110],HOT=[255,236,190],RUST=[196,98,45],OCHRE=[214,150,60],SLATE=[74,92,112],YEL=[214,168,52],BRN=[130,66,36];
  const GY=228;                                   // обрій
  const LX=99,LBASE=297,LTOP=44,HEAD={x:150,y:50};
  const AX=Math.atan2(1,0.44);                     // вісь конуса, нахилена до дороги
  function light(x,y){const dx=x-HEAD.x,dy=y-HEAD.y,d=Math.hypot(dx,dy);if(dy<0)return Math.max(0,1-d/40)*.9;
    const a=Math.abs(Math.atan2(dy,dx)-AX),cone=cl((.54-a)/.2);return Math.min(1,cone*Math.max(0,1-d/470)*1.05+Math.max(0,1-d/46)*.8)}
  const lit=(col,x,y,k=.8)=>mix(col,WARM,light(x,y)*k);
  // ---- сирий шар: мла, конус, пляма світла ----
  const RAW=rawLayer(g=>{blob(g,330,100,170,[40,52,72],.55);blob(g,60,170,150,[34,44,62],.5);blob(g,240,240,200,[30,40,56],.45);
    g.beginPath();g.moveTo(HEAD.x-6,HEAD.y+4);g.lineTo(HEAD.x+6,HEAD.y+4);g.lineTo(430,251);g.lineTo(430,380);g.lineTo(HEAD.x-96,380);g.closePath();
    const cg=g.createLinearGradient(0,HEAD.y,0,370);cg.addColorStop(0,rgba(WARM,.26));cg.addColorStop(1,rgba(WARM,.03));g.fillStyle=cg;g.fill();
    blob(g,200,309,130,[200,140,70],.18);blob(g,345,285,110,[200,140,70],.12);blob(g,140,313,60,WARM,.2)});
  const GLOW=rawLayer(g=>{blob(g,HEAD.x,HEAD.y+6,70,WARM,.5);blob(g,HEAD.x,HEAD.y+4,24,HOT,.7)});
  // ---- дорога: від низу ліворуч до правого краю ----
  const RU=x=>377-(x-171)*.4636,RL=x=>409-(x-310)*.758,inRoad=(x,y)=>y>RU(x)&&y<RL(x);
  // ---- калюжа, купа листя ----
  const PUD={x:112,y:313,rx:50,ry:10},inPud=(x,y)=>((x-PUD.x)/PUD.rx)**2+((y-PUD.y)/PUD.ry)**2<1;
  const PILE={x:228,y:283,rx:84,ry:28};
  const pileTop=x=>{const nx=(x-PILE.x)/PILE.rx;return Math.abs(nx)>=1?1e9:PILE.y-Math.sqrt(1-nx*nx)*PILE.ry*(1+.18*Math.sin(x*.21))};
  const pileBot=x=>{const nx=(x-PILE.x)/PILE.rx;return PILE.y+PILE.ry*(.5-.45*nx*nx)};
  const inPile=(x,y)=>y>pileTop(x)&&y<pileBot(x);
  // ---- голе дерево: гілки з потоншенням, не прямі ----
  const SEG=[];
  function seg(x,y,ang,len,w,w2,d){const bend=(R()-.5)*.3,mx=x+Math.sin(ang)*len*.5,my=y-Math.cos(ang)*len*.5,a2=ang+bend,x2=mx+Math.sin(a2)*len*.5,y2=my-Math.cos(a2)*len*.5;
    SEG.push({x,y,x2:mx,y2:my,w,w2:(w+w2)/2,d},{x:mx,y:my,x2,y2,w:(w+w2)/2,w2,d});return [x2,y2,a2]}
  function grow(x,y,ang,len,w,d){const [x2,y2,a2]=seg(x,y,ang,len,w,w*.7,d);if(d>=4)return;
    const n=d===0?3:2,spread=d===0?.5:.42;for(let i=0;i<n;i++){const s2=n>1?(i/(n-1)-.5)*2:0;grow(x2,y2,a2*.5+s2*spread*(.8+R()*.4)+(R()-.5)*.15,len*(d===0?.68:.62+R()*.1),w*.62,d+1)}}
  SEG.push({x:334,y:294,x2:331,y2:285,w:32,w2:22,d:0});           // розширення біля кореня
  grow(331,285,-.04,82,22,0);
  const TTOP=Math.min(...SEG.map(s=>Math.min(s.y,s.y2)));
  // ---- статичні сідла: опале листя в траві та на дорозі ----
  const LEAVES=[];for(let i=0;i<34;i++){const x=R()*W,y=GY+24+Math.pow(R(),.7)*(FS-GY-10);if(inPud(x,y)||inPile(x,y))continue;LEAVES.push({x,y,ch:'&%*&'[(R()*4)|0],c:R()<.45?YEL:R()<.6?RUST:OCHRE,road:inRoad(x,y)})}
  // ---- частинки ----
  const drops=[];const newDrop=init=>({x:R()*(W+80)-60,y:init?R()*FS:-10-R()*60,z:R(),hit:GY+6+R()*(FS-GY),ch:'|'});
  for(let i=0;i<190;i++)drops.push(newDrop(true));
  const leavesF=[];const newLeaf=()=>{const c0=R()<.5?RUST:OCHRE;return {x:250+R()*150,y:TTOP+10+R()*70,vy:16+R()*10,ph:R()*6.28,ch:'&',k:0,col:c0,col0:c0}};
  for(let i=0;i<5;i++){const l=newLeaf();l.y+=R()*120;leavesF.push(l)}
  const dust=[];for(let i=0;i<26;i++)dust.push({u:R(),v:R(),s:.4+R()*.8,ch:R()<.6?'.':"'"});
  PS.push(...drops,...leavesF);
  const splash=[];
  const SCENE={
  raw(t){X.drawImage(RAW,0,0,W,HH);X.globalAlpha=.3;X.drawImage(RAW,Math.sin(t*.07)*18,0,W,HH);
    const fl=.92+Math.sin(t*23)*.03+(Math.sin(t*3.1)>.985?-.3:0);X.globalAlpha=fl;X.drawImage(GLOW,0,0,W,HH);X.globalAlpha=1;this.fl=fl},
  cells(t,dt){const wd=WIND(t),dr=DRIFT(t);
    // небо: низькі дощові хмари, рідко, повільно пливуть
    band(0,GY-40,(i,x,y)=>{const v=fbm((x+t*dr)*.011,y*.034);if(v<.6)return;const k=(v-.6)/.3,L=light(x,y);put(i,M.CLOUD,k*.7,0,mix(SLATE,WARM,L*.6),.08+k*.18+L*.2)});
    // далека лісосмуга з голих дерев: суцільна, горбиста, від краю до краю
    const top=x=>-bumpy(x,8)*.8+GY-24+9*Math.sin(x*.029)+5*Math.sin(x*.091+1)+3*Math.sin(x*.23+2);
    band(GY-60,GY+2,(i,x,y)=>{const tp=top(x);if(y<tp-CH*.5)return;const edge=y<tp+CH*.5,v=fbm(x*.06,y*.09),L=light(x,y);
      put(i,M.HEDGE,v,edge?3:0,mix([78,96,128],WARM,L*.55),(edge?.42:.2+v*.25)+L*.3)});
    // трава: кожна клітинка — травинка з нахилом від вітру; хвиля пориву біжить полем
    band(GY,FS+40,(i,x,y,cx,cy)=>{const p=(y-GY)/(FS-GY),n=fbm(x*.035,y*.06),h=HASH[i];if(n<.5-p*.08||(n<.58&&h<.45))return;
      const lean=.06+.32*wd*(1-p*.3)+.26*WAVE(x,y,t)+(h-.5)*.35,L=light(x,y),yel=h>.6||n>.62;
      const col=mix(yel?mix([150,124,46],[220,188,80],n):mix(COLD,TEAL,n),WARM,L*.8);
      put(i,M.GRASS,n<.56?.2:.3+n,Math.atan2(-Math.cos(lean),Math.sin(lean)),col,(.08+(n-.45)*.6+L*.62)*(yel?1:.85))});
    // близькі травинки — довші, на дві клітинки
    for(let k=0;k<40;k++){const h=HASH[k*7],x=h*W,y=GY+60+HASH[k*7+1]*(FS-GY-40);if(inRoad(x,y)||inPud(x,y)||inPile(x,y))continue;
      const lean=.06+.36*wd+.3*WAVE(x,y,t)+(HASH[k*7+2]-.5)*.3,len=14+HASH[k*7+3]*10,L=light(x,y);
      line(x,y,x+Math.sin(lean)*len,y-Math.cos(lean)*len,M.GRASS,lit(HASH[k*7+4]<.5?[214,180,74]:TEAL,x,y),.3+L*.6,1)}
    for(const q of LEAVES)if(!q.road)put(cellAt(q.x,q.y),M.GLYPH,0,0,mix(q.c,HOT,light(q.x,q.y)*.45),.35+light(q.x,q.y)*.6,q.ch);
    // дорога: асфальт, мокрі відблиски, бровки сходинками _/
    area(GY+40,HH,inRoad,(i,x,y)=>{const v=fbm(x*.08,y*.2),L=light(x,y),h=HASH[i];
      if(h>.78&&Math.sin(t*1.3+h*40)>.55)put(i,M.ROAD,1,0,mix([130,140,156],HOT,L),.35+L*.5,'~');else put(i,M.ROAD,v,0,mix([84,94,110],HOT,L*.8),.22+v*.25+L*.3)});
    for(const [f,col,al] of [[RU,[176,184,194],.85],[RL,[136,144,156],.7]]){let prev=null;for(let cx=0;cx<COLS;cx++){const x=ccx(cx);if(x<150)continue;const y=f(x),i=cellAt(x,y);if(i<0)continue;const ny=f(x+CW),rowNext=Math.floor(ny/CH),row=Math.floor(y/CH);
      put(i,M.ROAD,1,0,mix(col,HOT,light(x,y)*.7),al,rowNext<row?'/':'_')}}
    for(const q of LEAVES)if(q.road)put(cellAt(q.x,q.y),M.GLYPH,0,0,mix(q.c,HOT,light(q.x,q.y)*.4),.75,q.ch);
    // калюжа з відблиском ліхтаря
    area(PUD.y-PUD.ry,PUD.y+PUD.ry,inPud,(i,x,y)=>{const v=fbm(x*.09+t*.25,y*.3),L=light(x,y);if(v<.42)return;put(i,M.WATER,v+.2,0,mix([110,140,170],WARM,L),.25+v*.3+L*.35)});
    for(let y=PUD.y-PUD.ry+2;y<PUD.y+PUD.ry;y+=CH){const i=cellAt(HEAD.x-6+Math.sin(t*1.7+y)*2,y);put(i,M.LIGHT,1,0,HOT,.6*this.fl,(Math.sin(t*2+y)>0?'|':'!'))}
    // купа листя: яскравий горбистий контур, усередині рідко
    area(PILE.y-PILE.ry-2,PILE.y+PILE.ry,inPile,(i,x,y)=>{const tp=pileTop(x),edge=y<tp+CH,h=HASH[i],L=light(x,y);
      if(!edge&&h>.28)return;const col=h<.4?RUST:h<.7?OCHRE:BRN;put(i,M.PILE,edge?.9:(h<.25?.5:.2),0,mix(col,HOT,(edge?.45:.2)*L),edge?.8+L*.2:.22+L*.22)});
    // голе дерево, хитається від спільного вітру
    const sway=y=>(wd*5+Math.sin(t*1.3)*.8)*Math.pow(Math.max(0,294-y)/220,2);
    for(const s of SEG){const x1=s.x+sway(s.y),x2=s.x2+sway(s.y2);
      if(s.w>CW*1.15)thick(x1,s.y,x2,s.y2,s.w,s.w2,M.BARK,(x,y,edge)=>{const L=light(x,y);return [mix(edge?[150,172,184]:SLATE,WARM,L*.7),edge?.8+L*.2:.3+L*.2]});
      else line(x1,s.y,x2,s.y2,M.TWIG,null,0,1,'',(x,y)=>{const L=light(x,y);return [mix([140,162,178],WARM,L*.75),(.68+L*.3)*(s.d>3?.5:1)]})}
    // ліхтар: стовп, кронштейн, голова нахилена до конуса
    for(let y=Math.floor((HEAD.y-6)/CH)*CH+CH*.5;y<LBASE;y+=CH*.5){const L=Math.max(0,1-(y-LTOP)/120);put(cellAt(LX,y),M.METAL,1,Math.PI/2,mix([150,166,180],WARM,L*.4),.85);put(cellAt(LX+CW,y),M.METAL,.3,Math.PI/2,[60,72,88],.55,':')}
    put(cellAt(LX-CW,LBASE),M.METAL,1,0,[140,150,162],.8,'/');put(cellAt(LX+CW*2,LBASE),M.METAL,1,0,[140,150,162],.8,'\\');
    {const r=Math.floor((HEAD.y-6)/CH),c=Math.floor((HEAD.x-OX)/CW),pc=Math.floor((LX-OX)/CW),A=[170,180,190];
      put((r-1)*COLS+pc,M.METAL,1,0,A,.85,'.');for(let k=pc+1;k<c-1;k++)put((r-1)*COLS+k,M.METAL,1,0,A,.85,'-');put((r-1)*COLS+c-1,M.METAL,1,0,A,.85,'.');
      [['/',-2],['=',-1],['=',0],['=',1],['\\',2]].forEach(([ch,k])=>put(r*COLS+c+k,M.METAL,1,0,PALE,.92,ch));
      [['#',-1],['@',0],['#',1]].forEach(([ch,k])=>put((r+1)*COLS+c+k,M.LIGHT,1,0,HOT,this.fl,ch));
      put((r+2)*COLS+c,M.LIGHT,.3,0,HOT,.5*this.fl,"'")}
    // бризки й кола на калюжі
    for(let k=splash.length-1;k>=0;k--){const s=splash[k];s.age+=dt;const L=light(s.x,s.y);
      if(s.pud){const st=Math.floor(s.age/.16);if(st>3){splash.splice(k,1);continue}const a=(1-s.age/.64)*(.55+L*.4),col=mix(PALE,HOT,L);
        if(st===0)put(cellAt(s.x,s.y),M.WATER,1,0,col,a,'o');else{put(cellAt(s.x-st*CW,s.y),M.WATER,1,0,col,a,'(');put(cellAt(s.x+st*CW,s.y),M.WATER,1,0,col,a,')');if(st>1)put(cellAt(s.x,s.y+CH*.5),M.WATER,1,0,col,a*.6,'_')}}
      else{if(s.age>.3){splash.splice(k,1);continue}put(cellAt(s.x,s.y),M.GLYPH,0,0,mix(PALE,HOT,L),(1-s.age/.3)*(.4+L*.5),s.age<.12?',':'.')}}
    for(let k=0;k<2;k++)if(R()<.5)splash.push({x:PUD.x+(R()-.5)*PUD.rx*1.5,y:PUD.y+(R()-.5)*PUD.ry,age:0,pud:true});
  },
  parts(t,dt){const wd=WIND(t),sl=.12+.1*wd;
    // пил у конусі світла — повільно, як тло
    for(const d of dust){const y=HEAD.y+24+((d.v+t*.012*d.s)%1)*230,x=HEAD.x+(y-HEAD.y)*.46+(d.u-.5)*(y-HEAD.y)*1.15,L=light(x,y);if(L<.2)continue;pDraw({x,y,ch:d.ch,col:HOT},L*.55)}
    // дощ: швидкий, косий за вітром
    for(const d of drops){const sp=FALL[0]+d.z*(FALL[1]-FALL[0]);d.y+=sp*dt;d.x+=sp*sl*dt;
      if(d.y>d.hit){if(R()<.5)splash.push({x:d.x,y:d.hit,age:0,pud:inPud(d.x,d.hit)});Object.assign(d,newDrop(false))}
      if(d.x>W+20)d.x-=W+60;const L=light(d.x,d.y);d.col=mix(mix(TEAL,PALE,d.z*.6),HOT,L);d.ch=d.z<.3?"'":(sl>.2&&d.z>.6?'\\':'|');
      pDraw(d,Math.max(0,(.05+d.z*.13)*(d.y<40?d.y/40:1)+L*(.5+d.z*.5)))}
    // падаюче листя: один листок — один символ, перекидається плавною зміною гліфа
    for(const l of leavesF){l.y+=l.vy*dt;l.x+=(Math.sin(t*1.4+l.ph)*16+wd*12)*dt;l.k+=dt;
      if(l.k>.38){l.k=0;const seq='&%*\'';pSet(l,seq[(seq.indexOf(l.ch)+1)%4])}
      if(l.y>pileTop(l.x)-4&&l.y>PILE.y-PILE.ry-6||l.y>PILE.y+30){Object.assign(l,newLeaf(),{pch:'',pf:1})}
      const L=light(l.x,l.y);l.col=mix(l.col0||(l.col0=l.col),HOT,L*.3);pDraw(l,.92)}
  }};

  return SCENE;
}
