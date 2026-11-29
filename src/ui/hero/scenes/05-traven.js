/*
 * body.log · шапка головної, серія ASCII v15: луг на вітрі під горою, трави цвітуть, тіні хмар (Олеся + Нитка / AI).
 * Згенеровано з header-animations/v15/05-traven.html (2026-11-29); сцена дослівно, рушій — ../engine.js.
 */

export const SEED = 505;

/** @param {Record<string, any>} E the engine (../engine.js) */
export function scene(E) {
  const { W, HH, CH, X, R, mix, sm, rgba, fbm, WIND, WAVE, DRIFT, cellAt, put, band, M, PS, pDraw, pSet, FS, rawLayer, blob, grassF, bumpy } = E;

  // ===== травень: одна широка гора зі снігом і ялиновим лісом, три шари передгір'їв, луг із хвилями вітру, тіні хмар =====
  const HZ=176,LIT=[255,220,170],SNOW=[236,240,246];
  const RAW=rawLayer(g=>{const gr=g.createLinearGradient(0,0,0,HZ);gr.addColorStop(0,'#34445a');gr.addColorStop(1,'#8a9a8a');g.fillStyle=gr;g.fillRect(0,0,W,HZ);
    blob(g,80,60,160,[240,210,170],.22);blob(g,330,40,140,[200,210,220],.18);const gg=g.createLinearGradient(0,HZ,0,FS);gg.addColorStop(0,'#3c5040');gg.addColorStop(1,'rgba(20,24,24,0)');g.fillStyle=gg;g.fillRect(0,HZ,W,FS-HZ)});
  const mt=x=>{const p=Math.max(0,1-Math.abs(x-300)/(x<300?230:170));return HZ-14-140*Math.pow(p,1.4)-6*Math.sin(x*.11)*p-3*Math.abs(Math.sin(x*.27))};
  const hills=[x=>-bumpy(x,9)*.7+HZ-40+8*Math.sin(x*.02+1)+5*Math.sin(x*.06),x=>-bumpy(x,10)*.6+HZ-24+7*Math.sin(x*.025+3)+4*Math.sin(x*.07+1),x=>-bumpy(x,11)*.5+HZ-8+5*Math.sin(x*.03+2)+3*Math.sin(x*.09)];
  const birds=[{t0:1,y:80,dir:1,ch:'v',k:0,col:[40,44,50]},{t0:6,y:60,dir:1,ch:'v',k:0,col:[40,44,50]}];PS.push(...birds);
  const FL=[];for(let k=0;k<50;k++){const x=R()*W,y=HZ+20+Math.pow(R(),.8)*(FS-HZ-10);FL.push({x,y,c:[[250,240,150],[240,170,220],[200,200,255],[255,255,255]][(R()*4)|0],ch:R()<.5?'*':','})}
  const SCENE={
  raw(t){X.drawImage(RAW,0,0,W,HH);{const mg=X.createLinearGradient(0,0,0,HZ+30);mg.addColorStop(0,'rgba(40,64,70,.55)');mg.addColorStop((HZ-30)/(HZ+30),'rgba(40,64,70,.5)');mg.addColorStop(1,'rgba(40,64,70,0)');X.fillStyle=mg}X.beginPath();X.moveTo(0,HZ+30);for(let x=0;x<=W;x+=4)X.lineTo(x,mt(x));X.lineTo(W,HZ+30);X.closePath();X.fill()},
  cells(t,dt){const wd=WIND(t),dr=DRIFT(t);const shade=(x,y)=>sm(.45,.7,fbm((x-t*dr*1.5)*.006,y*.01));
    // гора: гребінь, сніг угорі, ялиновий ліс нижче; тіні хмар пливуть схилами
    band(0,HZ,(i,x,y)=>{const tp=mt(x);if(y<tp-CH*.5)return;const ridge=y<tp+CH*.5,sl=mt(x+3)-mt(x-3),lt=sl>0?.45:1,hgt=(HZ-y)/150,sh=1-shade(x,y)*.55,v=fbm(x*.06,y*.09);
      if(ridge){put(i,M.RIDGE,1,Math.atan2(sl,6),mix([190,215,230],SNOW,lt*.6),.98*sh);return}
      if(hgt>.62){if(v>.4)put(i,M.GLYPH,0,0,mix([200,215,235],SNOW,v),(.55+lt*.4)*sh,v>.6?'^':v>.5?'-':'.');return}
      if(v>.3)put(i,M.GLYPH,0,0,mix([40,120,80],[120,190,110],lt*v),(.5+lt*.4)*sh,v>.58?'A':'^')});
    hills.forEach((f,k)=>band(HZ-80,HZ+4,(i,x,y)=>{const tp=f(x);if(y<tp-CH*.5||(k<2&&y>hills[k+1](x)-CH*.5))return;const top=y<tp+CH*.5,v=fbm(x*.07+k*5,y*.1),sh=1-shade(x,y)*.5;
      put(i,M.FOREST,v,top?3:0,mix([[60,100,80],[56,104,70],[52,110,62]][k],LIT,top?.25:.05),(top?.85:.34+v*.3)*sh)}));
    // луг: хвилі вітру біжать помітно, квітучі трави
    grassF(t,HZ+4,FS+40,{th:.33,c1:[60,120,64],c2:[160,200,110],a:.32,amp:1.25});
    for(const f of FL){const l=.04+.36*wd+.46*WAVE(f.x,f.y,t);put(cellAt(f.x+Math.sin(l)*8,f.y-CH),M.GLYPH,0,0,f.c,.85,f.ch)}
  },
  parts(t,dt){for(const b of birds){const ph=((t+b.t0)%14)/14;if(ph>=.5)continue;const u=ph/.5;b.x=-20+u*(W+40);const y0=b.y;b.y=y0+Math.sin(u*7)*10;b.k+=dt;if(b.k>.2){b.k=0;pSet(b,b.ch==='v'?'w':'v')}pDraw(b,.75);b.y=y0}}};

  return SCENE;
}
