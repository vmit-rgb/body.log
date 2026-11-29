/*
 * body.log · шапка головної, серія ASCII v15: Геловін: місяць, ріка, жовте дерево, гарбуз і кіт (Олеся + Нитка / AI).
 * Згенеровано з header-animations/v15/10-zhovten.html (2026-11-29); сцена дослівно, рушій — ../engine.js.
 */

export const SEED = 1010;

/** @param {Record<string, any>} E the engine (../engine.js) */
export function scene(E) {
  const { W, HH, CW, CH, COLS, OX, X, R, mix, rgba, fbm, WIND, DRIFT, put, band, area, M, PS, pDraw, pSet, FS, rawLayer, disc, blob, grassF, makeTree, drawTree, crown, moonC, makeStars, drawStars, bumpy } = E;

  // ===== жовтень: Геловін, схід місяця, ріка до глядача з місячною доріжкою, велике жовте дерево, гарбуз-ліхтар і чорний кіт, листя пливе рікою =====
  const HZ=214,MOON={x:110,y:62,r:24},MC=[236,232,210],YEL=[230,180,60],OR=[240,130,30],FIRE=[255,210,110];
  const PK={x:350,y:262,rx:34,ry:22},CAT={x:300,y:288};
  const RAW=rawLayer(g=>{const gr=g.createLinearGradient(0,0,0,HZ);gr.addColorStop(0,'#1c1838');gr.addColorStop(1,'#3a3460');g.fillStyle=gr;g.fillRect(0,0,W,HZ);
    blob(g,MOON.x,MOON.y,110,[200,200,240],.25);const gg=g.createLinearGradient(0,HZ,0,FS);gg.addColorStop(0,'#2a2440');gg.addColorStop(1,'rgba(16,14,24,0)');g.fillStyle=gg;g.fillRect(0,HZ,W,FS-HZ)});
  const PGLOW=rawLayer(g=>{blob(g,PK.x-20,PK.y+4,100,OR,.5);blob(g,PK.x,PK.y,40,FIRE,.45)});
  // ріка від обрію до глядача, звивається вниз ліворуч
  const rivC=y=>{const p=(y-HZ)/(FS+40-HZ);return 205-p*120+Math.sin(p*5)*22},rivW=y=>6+(y-HZ)*.42;
  const inRiv=(x,y)=>y>HZ+3&&Math.abs(x-rivC(y))<rivW(y);
  const STARS=makeStars(50,0,HZ-40,(x,y)=>Math.hypot(x-MOON.x,y-MOON.y)<50);
  const TREE1=makeTree(300,316,{len:70,w:20,depth:3,n0:3,spread0:.55,ang:.04});
  const CR=[{x:268,y:150,rx:40,ry:28},{x:330,y:140,rx:44,ry:30},{x:296,y:104,rx:40,ry:26},{x:356,y:96,rx:30,ry:22},{x:240,y:112,rx:26,ry:20},{x:378,y:168,rx:28,ry:20}].map(c=>Object.assign(c,{ph:R()*6,alt:'*'}));
  const lv=[];const newLv=()=>({x:250+R()*120,y:110+R()*60,vy:16+R()*10,ph:R()*6,ch:'&',k:0,col:R()<.5?YEL:OR,mode:0});for(let k=0;k<6;k++){const l=newLv();l.y+=R()*100;lv.push(l)}PS.push(...lv);
  const SCENE={
  raw(t){X.drawImage(RAW,0,0,W,HH);disc(X,MOON.x,MOON.y,MOON.r+5,[210,208,230],.3);X.globalAlpha=.85+.15*Math.sin(t*7)*Math.sin(t*2.3);X.drawImage(PGLOW,0,0,W,HH);X.globalAlpha=1},
  cells(t,dt){const wd=WIND(t),dr=DRIFT(t);
    drawStars(STARS,t);moonC(MOON.x,MOON.y,MOON.r,MC);
    // жовта лісосмуга на обрії
    const belt=x=>-bumpy(x,4)+HZ-13+5*Math.sin(x*.07)+4*Math.sin(x*.19+1)+2*Math.abs(Math.sin(x*.41));
    band(HZ-56,HZ+3,(i,x,y)=>{const tp=belt(x);if(y<tp-CH*.5)return;const top=y<tp+CH*.5,v=fbm(x*.07,y*.1);put(i,M.FOREST,v,top?3:0,mix([90,70,50],YEL,top?.7:v*.4),top?.8:.34+v*.32)});
    grassF(t,HZ+4,FS+40,{th:.42,c1:[90,80,50],c2:[200,160,80],a:.26,skip:(x,y)=>inRiv(x,y)||((x-PK.x)/(PK.rx+14))**2+((y-PK.y)/(PK.ry+12))**2<1||((x-CAT.x)/30)**2+((y-CAT.y+6)/32)**2<1});
    // ріка: місячна доріжка, течія до глядача
    area(HZ+3,FS+40,inRiv,(i,x,y)=>{const d=Math.abs(x-rivC(y))/rivW(y),edge=d>.8,v=fbm(x*.06,(y-t*dr*1.5)*.2),path=Math.max(0,1-Math.abs(x-(MOON.x+ (rivC(y)-MOON.x)*.6))/30);
      if(edge){put(i,M.GLYPH,0,0,[150,140,160],.45,x<rivC(y)?'(':')');return}if(v<.38&&path<.2)return;put(i,M.WATER,v+.1,0,mix([80,90,140],MC,path*.8+v*.2),.25+v*.35+path*.35)});
    // дерево: стовбур і жовта крона групами
    const sw=y=>(wd*3+Math.sin(t*1.2)*.8)*Math.pow(Math.max(0,316-y)/200,2);
    drawTree(TREE1,sw,(x,y,e,side)=>[e?(side===1?[170,140,110]:[110,90,70]):[80,64,50],e?.85:.4]);
    crown(CR,t,sw,(v,lt,e)=>[mix(mix([150,100,30],YEL,e?.8:v),[255,230,150],lt*.3),e?.75:.45+lt*.45]);
    // гарбуз-ліхтар: ребра дужками, обличчя світиться
    area(PK.y-PK.ry,PK.y+PK.ry,(x,y)=>((x-PK.x)/PK.rx)**2+((y-PK.y)/PK.ry)**2<1,(i,x,y)=>{const nx=(x-PK.x)/PK.rx,ny=(y-PK.y)/PK.ry,rr=Math.hypot(nx,ny);if(rr>.78){const an=Math.atan2(ny*PK.ry,nx*PK.rx),sn=Math.sin(an),cs=Math.cos(an);put(i,M.GLYPH,0,0,[255,170,60],1,sn<-.75?'_':sn>.75?'-':Math.abs(sn)<.45?(cs<0?'(':')'):(sn<0?(cs<0?'/':'\\'):(cs<0?'\\':'/')));return}const edge=Math.abs(nx)>.55;put(i,M.GLYPH,0,0,edge?[230,120,30]:[200,96,24],.9,edge?(nx<0?'(':')'):Math.abs(nx)<.15?'|':nx<0?'(':')')});
    {const r=Math.floor(PK.y/CH),c=Math.floor((PK.x-OX)/CW),fl=.85+.15*Math.sin(t*9),F2=[255,240,160];[[-3,'/'],[-2,'\\'],[2,'/'],[3,'\\']].forEach(([k,ch])=>put((r-1)*COLS+c+k,M.LIGHT,1,0,F2,fl,ch));put(r*COLS+c,M.LIGHT,1,0,F2,fl,'^');[-3,-2,-1,0,1,2,3].forEach(k=>put((r+1)*COLS+c+k,M.LIGHT,1,0,F2,fl,k%2?'^':'v'));put(Math.floor((PK.y-PK.ry-4)/CH)*COLS+c,M.GLYPH,0,0,[90,130,50],.9,'|')}
    // чорний кіт сидить нижче перед гарбузом: темний силует на його світлі, правий край підсвічений
    {const r=Math.floor(CAT.y/CH),c=Math.floor((CAT.x-OX)/CW),D=[14,10,20],RIM=[255,180,80],DIM=[190,170,230],E=[200,230,90],tl=Math.sin(t*1.3);
      const cat=[[-2,-3,'/',0],[-1,-3,'\\',0],[1,-3,'/',1],[2,-3,'\\',1],[-2,-2,'(',0],[2,-2,')',1],[-2,-1,'(',0],[2,-1,')',1],[-3,0,'/',0],[3,0,'\\',1],[-3,1,'(',0],[3,1,')',1],[-2,2,'_',0],[-1,2,'_',0],[0,2,'_',0],[1,2,'_',1],[2,2,'_',1],[4,2,tl>0?'~':'_',1],[5,1,tl>0?')':'~',1]];
      for(let dr2=-2;dr2<=1;dr2++)for(let dc=-2;dc<=2;dc++){if(dr2<0&&Math.abs(dc)>1)continue;put((r+dr2)*COLS+c+dc,M.GLYPH,0,0,D,.95,'#')}
      for(const [dc,dr2,ch,rim] of cat)put((r+dr2)*COLS+c+dc,M.GLYPH,0,0,rim?RIM:DIM,.9,ch);
      const bl=Math.sin(t*.8)>-.95;put((r-2)*COLS+c-1,M.GLYPH,0,0,E,bl?.95:.05,'o');put((r-2)*COLS+c+1,M.GLYPH,0,0,E,bl?.95:.05,'o')}
  },
  parts(t,dt){const wd=WIND(t);for(const l of lv){l.k+=dt;if(l.mode===0){l.y+=l.vy*dt;l.x+=(Math.sin(t*1.4+l.ph)*16-8+wd*8)*dt;if(l.k>.4){l.k=0;const q="&%*'";pSet(l,q[(q.indexOf(l.ch)+1)%4])}
      if(l.y>HZ+8&&inRiv(l.x,l.y))l.mode=1;else if(l.y>HZ+40)Object.assign(l,newLv(),{pch:'',pf:1})}else{l.y+=14*dt;l.x=rivC(l.y)+Math.sin(l.ph)*rivW(l.y)*.5;if(l.y>FS)Object.assign(l,newLv(),{pch:'',pf:1})}pDraw(l,.92)}}};

  return SCENE;
}
