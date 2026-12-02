/* Opening atmosphere, weather, foreground and whispers.
   Owner values live in Tune (gj.cks12.tune). Visitor choices live in gj.cks.vatmo
   and ease in only after the opening rise, so the first look is always the owner's.
   The gold bed is two soft passes on this same canvas: one behind the opening, one in front for depth.
   The canvas uses pointer-events:none. Photographs, stills, clips and film are never blurred.
   Red mode is safelight red. No mint. No gold in red mode. */
(function(){
  var de=document.documentElement;
  var reduce=false;
  try{reduce=matchMedia('(prefers-reduced-motion: reduce)').matches}catch(e){}
  try{var mq=matchMedia('(prefers-reduced-motion: reduce)'); if(mq.addEventListener) mq.addEventListener('change',function(ev){reduce=!!ev.matches; wake()})}catch(e){}

  function val(k){try{if(window.GJ12&&GJ12.val) return GJ12.val(k)}catch(e){} return null}
  function num(k,d){var v=+val(k); return isNaN(v)?d:v}
  function clamp(v,a,b){return Math.max(a,Math.min(b,v))}
  function appr(cur,to,dt,tau){if(cur==null) return to; var k=1-Math.exp(-Math.max(1,dt)/Math.max(40,tau)); return cur+(to-cur)*k}

  /* visitor choices. Loaded now, applied visually only once the opening has risen. */
  var VK='gj.cks.vatmo';
  var VDEF={atmo:1,rain:1,cloud:1,fg:1,haze:1,dust:1,open:1,snd:1,vol:1,hints:1,keep:0};
  var V={}; var vk;
  for(vk in VDEF) V[vk]=VDEF[vk];
  try{var raw=JSON.parse(localStorage.getItem(VK)||'null'); if(raw){for(vk in VDEF) if(raw[vk]!=null) V[vk]=raw[vk]}}catch(e){}
  V.atmo=clamp(+V.atmo||1,0.4,1.25);
  V.vol=clamp(+V.vol,0,1);
  function vsave(){try{localStorage.setItem(VK,JSON.stringify(V))}catch(e){}}
  function vreset(){for(vk in VDEF) V[vk]=VDEF[vk]; vsave()}

  var rise=0, applyK=0, iK=1, lastAct=0, placeSm=0, envSm=0;
  var shown={}, applied={};
  var px=0, py=0, panSm=0, ptrSeen=0;
  var raf=0, lastT=0, hidden=false;
  var inkCache='232,206,170';

  function master(){return clamp(num('atmo',1),0,2.2)}
  function envTarget(){
    var dist=Math.max(0.35,num('easedist',1.05))*Math.max(1,innerHeight);
    var p=clamp((window.scrollY||0)/dist,0,1);
    if(de.classList.contains('in')) p=1;
    var s=p*p*(3-2*p);
    var c=clamp(num('easecurve',1.6),0.4,3);
    return Math.pow(s,c);
  }
  function envK(){
    var open=num('openint',1); if(!(open>0)) open=1;
    var settled=num('constint',0); if(!(settled>=0)) settled=0;
    return (open+(settled-open)*envSm)/open;
  }
  function wantVis(group){
    var slider=clamp(+V.atmo||1,0.4,1.25);
    if(!group) return 1+(slider-1)*applyK;
    var tog=V[group]==null?1:(+V[group]?1:0);
    return 1+(slider*tog-1)*applyK;
  }
  function vis(group){
    var id=group||'all';
    if(applied[id]==null) applied[id]=1;
    return applied[id];
  }
  function smooth(id,target,dt,tau){
    if(shown[id]==null) shown[id]=0;
    shown[id]=appr(shown[id],target,dt,tau||520);
    return shown[id];
  }
  function ink(){
    if(de.classList.contains('red')) return '255,68,87';
    var gld=clamp(num('gold',0.62),0,1);
    var r=Math.round(214+(236-214)*gld);
    var g=Math.round(224+(186-224)*gld);
    var b=Math.round(236+(140-236)*gld);
    return r+','+g+','+b;
  }
  function layer(key,d,group,calmMode){
    var base=num(key,d);
    var calm=calmMode==='soft'?(0.72+0.28*envK()):envK();
    var vm=vis(group);
    return base*master()*calm*rise*vm*iK;
  }

  function factors(){
    var now=performance.now();
    if(factors.c&&now-factors.t<32) return factors.c;
    factors.t=now;
    var h=layer('haze',0.48,'haze');
    var dust=layer('dustdrift',1.2,'dust');
    var out={
      hazeMul:h/0.48,
      glowMul:layer('atmoglow',0.55,null)/0.55,
      dustMul:dust/1.2,
      twinkle:clamp(num('twinkle',0.9)*master()*vis(null)*Math.max(0.55,rise),0,1.8),
      fieldpar:clamp(num('fieldpar',0.9)*master()*vis(null),0,1.8),
      ink:ink(),
      gold:num('gold',0.62),
      haze:h,
      dust:dust
    };
    factors.c=out;
    return out;
  }

  /* The shell calls this from its own e(). Unknown keys, including sound, pass through. */
  function shell(k, v){
    if(k!=='fog'&&k!=='fogs'&&k!=='tw'&&k!=='par'&&k!=='bokeh'&&k!=='breath') return v;
    var f=factors();
    if(k==='fog') return clamp((+v||0)*(f.hazeMul||0),0,1.5);
    if(k==='fogs') return clamp((+v||0)*clamp(layer('hazerise',0.42,'haze')/0.42,0,2),0,1.5);
    if(k==='tw') return f.twinkle;
    if(k==='par') return f.fieldpar;
    if(k==='bokeh') return clamp((+v||0)*(f.dustMul||0),0,1.4);
    if(k==='breath') return clamp((+v||0)*(0.7+0.5*clamp(num('openbreath',0.5),0,1.5))*Math.max(0.45,rise),0,1.6);
    return v;
  }

  var lay=document.createElement('div'); lay.id='alive'; lay.setAttribute('aria-hidden','true'); lay.style.pointerEvents='none';
  var cv=document.createElement('canvas'); cv.style.pointerEvents='none'; lay.appendChild(cv);
  var wh=document.createElement('div'); wh.id='whispers'; wh.setAttribute('aria-hidden','true'); wh.style.pointerEvents='none'; wh.style.opacity='0';
  function mount(){
    if(!document.body) return;
    if(!lay.parentNode) document.body.appendChild(lay);
    if(wh&&!wh.parentNode) document.body.appendChild(wh);
  }
  if(document.body) mount(); else document.addEventListener('DOMContentLoaded',mount);

  var g=cv.getContext('2d',{alpha:true});
  var W=0,H=0,dpr=1;
  function rnd(i){var x=Math.sin(i*127.1+311.7)*43758.5453; return x-Math.floor(x)}
  var DUST=[], WISP=[], MOTE=[], CLOUD=[], RAIN=[];
  function seed(){
    var i;
    DUST=[]; for(i=0;i<22;i++) DUST.push({x:rnd(i+3), y:rnd(i+9), s:0.15+rnd(i+4)*0.55, r:1.2+rnd(i+5)*2.4, p:rnd(i+6)*6.28});
    WISP=[]; for(i=0;i<5;i++) WISP.push({x:0.08+rnd(i+20)*0.84, y:0.2+rnd(i+21)*0.7, r:0.18+rnd(i+22)*0.16, p:rnd(i+23)*6.28, d:1.15+rnd(i+24)*0.7});
    MOTE=[]; for(i=0;i<4;i++) MOTE.push({x:rnd(i+40), y:rnd(i+41), r:16+rnd(i+42)*28, p:rnd(i+43)*6.28, d:1.4+rnd(i+44)*0.5});
    CLOUD=[]; for(i=0;i<4;i++) CLOUD.push({x:rnd(i+60), y:0.08+rnd(i+61)*0.42, w:0.28+rnd(i+62)*0.22, h:0.06+rnd(i+63)*0.04, p:rnd(i+64)*6.28});
    RAIN=[]; for(i=0;i<64;i++) RAIN.push({x:rnd(i+80), y:rnd(i+81), z:0.4+rnd(i+82)*0.8, p:rnd(i+83)});
  }
  seed();

  function size(){
    W=innerWidth; H=innerHeight;
    /* Soft layers are drawn small and scaled up. The blur is the sprite, never a filter on a photograph. */
    dpr=W>900?0.4:0.55;
    var w=Math.max(1,Math.round(W*dpr)), h=Math.max(1,Math.round(H*dpr));
    if(cv.width!==w||cv.height!==h){cv.width=w; cv.height=h}
  }
  var sprite=null, spriteCol='';
  function blob(x,y,R,a,col){
    if(a<0.006||R<2) return;
    if(!sprite||spriteCol!==col){
      spriteCol=col; sprite=document.createElement('canvas'); sprite.width=48; sprite.height=48;
      var sg=sprite.getContext('2d'), gr=sg.createRadialGradient(24,24,0,24,24,24);
      gr.addColorStop(0,'rgba('+col+',1)'); gr.addColorStop(1,'rgba('+col+',0)');
      sg.fillStyle=gr; sg.fillRect(0,0,48,48);
    }
    g.globalAlpha=a>1?1:a;
    g.drawImage(sprite, x-R, y-R, R*2, R*2);
  }
  function parShift(depth){
    return panSm*0.012*depth + (px-0.5)*36*depth;
  }

  /* Gold bed. One canvas, two passes: a slow field behind the opening, then a nearer veil.
     Amounts ease. Visitor atmosphere clamps them through vis(), which follows V.atmo.
     Red mode uses safelight red only. Nothing here is a filter on a picture. */
  var bedPh=0, bedRise=0, bedPx=0.5, bedPy=0.5, bedOffX=0, bedOffY=0;
  function bedCol(w){
    if(de.classList.contains('red')) return '255,68,87';
    w=clamp(w,0,1);
    var r=Math.round(168+(255-168)*w);
    var g=Math.round(150+(198-150)*w);
    var b=Math.round(132+(62-132)*w);
    return r+','+g+','+b;
  }
  function skyCover(){
    if(!de.classList.contains('pt-live')) return 1;
    var sky=document.getElementById('sky');
    var o=sky?parseFloat(sky.style.opacity):1;
    if(!(o>=0)) return 1;
    return clamp(o,0,1);
  }
  function revealScenery(cover){
    if(cover<0.05) return;
    var nodes=document.querySelectorAll('#room a.st img.orb,#room a.st video.orbv');
    var i,im,r,op,cx,cy,rad,grd,a;
    g.save();
    g.globalCompositeOperation='destination-out';
    for(i=0;i<nodes.length;i++){
      im=nodes[i];
      r=im.getBoundingClientRect();
      if(r.width<12||r.height<12) continue;
      op=1;
      try{op=parseFloat(getComputedStyle(im).opacity);if(!(op>=0))op=1}catch(e){}
      if(op<0.08) continue;
      cx=r.left+r.width/2; cy=r.top+r.height/2; rad=Math.max(r.width,r.height)*0.5;
      a=Math.min(1,cover*op);
      grd=g.createRadialGradient(cx,cy,rad*0.88,cx,cy,rad*1.06);
      grd.addColorStop(0,'rgba(0,0,0,'+a.toFixed(3)+')');
      grd.addColorStop(1,'rgba(0,0,0,0)');
      g.fillStyle=grd;
      g.beginPath();
      g.arc(cx,cy,rad*1.08,0,6.283);
      g.fill();
    }
    g.restore();
    g.globalCompositeOperation='source-over';
    g.globalAlpha=1;
  }
  function bedState(dt){
    var vk=vis(null);
    if(reduce) bedRise=1;
    else bedRise=bedRise+(1-bedRise)*(1-Math.exp(-Math.max(16,dt)/2400));
    var op=smooth('bedop', Math.max(0, num('bedop',0.72)*master()*envK()*bedRise*vk*iK), dt, 980);
    var warm=clamp(num('gold',0.62),0,1);
    var warmK=smooth('bedwk', clamp(warm*(0.35+0.65*vk),0,1), dt, 1200);
    var spd=clamp(num('bedspd',0.34),0,1.5)*vk;
    var lay=clamp(num('bedlay',0.62),0,1);
    var layK=smooth('bedlay', clamp(lay*(0.3+0.7*Math.min(1.15,vk)),0,1.15), dt, 1100);
    if(!reduce) bedPh+=dt*0.000085*Math.max(0,spd);
    var ax=Math.sin(bedPh)*W*0.11;
    var ay=Math.cos(bedPh*0.71)*H*0.045;
    bedOffX=appr(bedOffX, ax, dt, 2100);
    bedOffY=appr(bedOffY, ay, dt, 2500);
    bedPx=appr(bedPx, ptrSeen?px:0.5, dt, 1700);
    bedPy=appr(bedPy, ptrSeen?py:0.5, dt, 1700);
    return {op:op, col:bedCol(warmK), lay:layK};
  }
  function bedPar(depth){
    return (bedPx-0.5)*W*0.045*depth + (bedPy-0.5)*H*0.028*depth + bedOffX*depth;
  }
  function paintBed(st, which){
    if(!st||st.op<0.012||W<2) return;
    var col=st.col, M=Math.max(W,H), op=st.op;
    if(which==='back'){
      var back=op*(0.84-0.26*st.lay);
      blob(W*0.5, H*0.56, M*0.95, Math.min(0.18, back*0.24), col);
      blob(W*0.48+bedPar(0.16), H*0.76+bedOffY*0.3, M*0.72, Math.min(0.36, back*0.5), col);
      blob(W*(0.36+0.22*(0.5+0.5*Math.sin(bedPh)))+bedPar(0.26), H*0.82+bedOffY, M*0.48, Math.min(0.2, back*0.28), col);
      blob(W*0.78+bedPar(0.1), H*0.4, M*0.42, Math.min(0.09, back*0.12), col);
    } else {
      var front=op*(0.16+0.84*st.lay);
      var i, ang, fx, fy;
      for(i=0;i<3;i++){
        ang=bedPh*0.62+i*2.094;
        fx=W*(0.2+i*0.3)+Math.sin(ang)*W*0.055+bedPar(0.9+st.lay*0.65);
        fy=H*(0.56+i*0.09)+Math.cos(ang*0.8)*H*0.035+bedOffY*(0.55+i*0.2);
        blob(fx, fy, M*(0.26+i*0.07), Math.min(0.1, front*0.15), col);
      }
      blob(W*0.5+bedPar(1.2+st.lay), H*0.92, M*0.58, Math.min(0.07, front*0.1), col);
    }
    g.globalAlpha=1;
  }

  function drawStatic(t){
    size();
    g.setTransform(dpr,0,0,dpr,0,0);
    g.clearRect(0,0,W,H);
    var col=ink(); inkCache=col;
    var bed=bedState(400);
    paintBed(bed,'back');
    var haze=smooth('haze', Math.max(0,layer('haze',0.48,'haze')), 400, 500);
    smooth('rain', Math.max(0,layer('rain',0.04,'rain')), 400, 500);
    smooth('clouds', Math.max(0,layer('clouds',0.06,'cloud')), 400, 500);
    var y=H*0.72, R=Math.max(W,H)*0.55;
    blob(W*0.5, y, R, Math.min(0.05, haze*0.08), col);
    var dust=smooth('dust', Math.max(0,layer('dustdrift',1.2,'dust')), 400, 500);
    var i,q,a;
    for(i=0;i<DUST.length;i++){q=DUST[i]; a=Math.min(0.16, dust*0.05*(0.4+q.s)); if(a<0.01) continue; g.globalAlpha=a; g.fillStyle='rgb('+col+')'; g.fillRect(q.x*W, q.y*H*0.85+H*0.1, 1.2, 1.2)}
    g.globalAlpha=1;
    revealScenery(skyCover());
    paintBed(bed,'front');
  }

  function draw(t,dt){
    size();
    g.setTransform(dpr,0,0,dpr,0,0);
    g.clearRect(0,0,W,H);
    var col=ink(); inkCache=col;
    var bed=bedState(dt);
    paintBed(bed,'back');
    var red=de.classList.contains('red');
    var breath=clamp(num('openbreath',0.5),0,1.5);
    var br=reduce?1:(0.86+0.14*Math.sin(t*0.00032*(0.5+breath)));
    var drift=clamp(num('opendrift',0.36),0,1.5);
    var haze=smooth('haze', Math.max(0, layer('haze',0.48,'haze')), dt, 640);
    var riseSp=smooth('hrise', Math.max(0, layer('hazerise',0.42,'haze')), dt, 640);
    var dust=smooth('dust', Math.max(0, layer('dustdrift',1.2,'dust')), dt, 640);
    var glow=smooth('glow', Math.max(0, layer('atmoglow',0.55,null)), dt, 640);
    var clouds=smooth('clouds', Math.max(0, layer('clouds',0.06,'cloud')), dt, 700);
    var cspd=clamp(num('cloudspd',0.22),0,1.4);
    var rain=smooth('rain', Math.max(0, layer('rain',0.04,'rain')), dt, 700);
    var rspd=clamp(num('rainspd',0.26),0,1.6);
    var rang=clamp(num('rainang',0.12),-1,1);
    var wisp=smooth('wisp', Math.max(0, layer('wisp',0.32,'fg')), dt, 700);
    var wpar=clamp(num('wisppar',1.45),0,2.4);
    var wblur=clamp(num('wispblur',0.72),0.15,1.6);
    var mote=smooth('mote', Math.max(0, layer('mote',0.28,'fg')), dt, 700);
    var mpar=clamp(num('motepar',1.7),0,2.6);
    var mblur=clamp(num('moteblur',0.8),0.15,1.8);
    var silOn=+val('sil')!==0;
    var sil=smooth('sil', silOn?Math.max(0, layer('silamt',0.22,'fg')):0, dt, 800);
    var spar=clamp(num('silpar',1.85),0,2.8);
    var light=smooth('light', Math.max(0, layer('hidelit',0.42,'open')), dt, 760);

    /* hidden lights: slow, dim, drifting toward the middle of the sky */
    var lx=W*(0.32+0.36*(0.5+0.5*Math.sin(t*0.00005*drift)));
    var ly=H*(0.78-0.34*rise)+Math.sin(t*0.00007)*H*0.02*drift;
    blob(lx, ly, Math.max(W,H)*(0.42+0.08*wblur), Math.min(0.055, light*0.09*br), col);
    blob(W*0.5, H*0.9, Math.max(W,H)*0.48, Math.min(0.06, haze*0.1*br), col);

    /* haze rising from below */
    var bi, by, ba;
    for(bi=0;bi<2;bi++){
      by=H*(0.58+bi*0.16) - riseSp*H*0.08*Math.sin(t*0.00008+bi);
      ba=Math.min(0.07, haze*0.05*(1-bi*0.28)*br);
      blob(W*(0.4+bi*0.22)+parShift(0.35), by, Math.max(W,H)*(0.36-bi*0.06), ba, col);
    }

    /* clouds */
    var ci, c, cx, cy, ca;
    var nCloud=clouds<0.03?0:3;
    for(ci=0;ci<nCloud;ci++){
      c=CLOUD[ci];
      cx=((c.x + t*0.000008*cspd*(0.4+c.w) + 1)%1)*W*1.3 - W*0.15;
      cy=c.y*H*0.55 + Math.sin(t*0.00005+c.p)*8;
      ca=Math.min(0.05, clouds*0.45*br);
      blob(cx, cy, c.w*W*0.55, ca, red?col:'228,220,206');
    }

    /* dust motes rising */
    var di, q, dy, da, nDust=dust<0.08?4:10;
    for(di=0;di<nDust;di++){
      q=DUST[di];
      dy=((q.y - t*0.000012*(0.35+q.s)*Math.max(0.2,dust) + 1)%1);
      da=Math.min(0.18, dust*0.045*(0.35+q.s)*br);
      g.globalAlpha=da;
      g.fillStyle='rgb('+col+')';
      g.beginPath();
      g.arc(q.x*W + Math.sin(t*0.0002+q.p)*6*drift + parShift(0.45), dy*H, q.r, 0, 6.283);
      g.fill();
    }
    g.globalAlpha=1;

    /* fine rain */
    var nRain=Math.round(clamp(rain/0.12,0,1)*22);
    if(nRain>0){
      g.strokeStyle='rgba('+(red?col:'226,220,210')+','+Math.min(0.28, 0.08+rain*0.8)+')';
      g.lineWidth=1;
      g.globalAlpha=Math.min(0.35, 0.15+rain);
      g.beginPath();
      var ang=rang*0.55, ri, drop, x, y, len;
      for(ri=0;ri<nRain;ri++){
        drop=RAIN[ri];
        x=(drop.x + t*0.00004*rspd*Math.sin(ang) + ang*0.05 + 2)%1;
        y=(drop.y + t*0.00018*rspd*drop.z)%1;
        len=7+drop.z*8;
        g.moveTo(x*W, y*H);
        g.lineTo(x*W+Math.sin(ang)*len, y*H+Math.cos(ang)*len);
      }
      g.stroke();
      g.globalAlpha=1;
    }

    /* foreground wisps, stronger parallax, soft gradients only */
    var wi, ws, wx, wy;
    for(wi=0;wi<WISP.length;wi++){
      ws=WISP[wi];
      wx=ws.x*W + Math.sin(t*0.00006*drift+ws.p)*18 + parShift(wpar*ws.d);
      wy=ws.y*H + Math.cos(t*0.00005+ws.p)*10;
      blob(wx, wy, Math.max(W,H)*ws.r*(0.7+wblur*0.55), Math.min(0.05, wisp*0.06*br), col);
    }
    var mi, mo;
    for(mi=0;mi<3&&mi<MOTE.length;mi++){
      mo=MOTE[mi];
      wx=((mo.x + t*0.000004*(0.3+dust))%1)*W + parShift(mpar*mo.d);
      wy=((mo.y + Math.sin(t*0.00008+mo.p)*0.02+1)%1)*H;
      blob(wx, wy, mo.r*(0.8+mblur), Math.min(0.07, mote*0.08), col);
    }

    g.globalAlpha=1;
    /* the back bed sits behind the pictures; this nearer pass is the depth in front of them */
    revealScenery(skyCover());
    paintBed(bed,'front');
    /* edge silhouettes: dark shapes with a faint rim of the same light. Edges only. */
    if(sil>0.01){
      var sh=parShift(spar);
      g.save();
      g.translate(sh, 0);
      g.fillStyle='rgba('+(red?'40,8,12':'14,11,9')+','+Math.min(0.55, sil*1.3)+')';
      g.beginPath();
      g.moveTo(0, H*0.15);
      g.quadraticCurveTo(W*0.06, H*0.28, W*0.02, H*0.48);
      g.quadraticCurveTo(W*0.1, H*0.42, W*0.04, H*0.7);
      g.quadraticCurveTo(W*0.12, H*0.78, 0, H*0.95);
      g.lineTo(0, H*0.15);
      g.fill();
      g.beginPath();
      g.moveTo(W, H*0.2);
      g.quadraticCurveTo(W*0.94, H*0.32, W*0.98, H*0.5);
      g.quadraticCurveTo(W*0.9, H*0.58, W*0.97, H*0.8);
      g.quadraticCurveTo(W*0.92, H*0.9, W, H);
      g.lineTo(W, H*0.2);
      g.fill();
      g.strokeStyle='rgba('+col+','+Math.min(0.08, sil*0.2)+')';
      g.lineWidth=1;
      g.stroke();
      g.restore();
    }

    stepWhisper(t, dt, {haze:haze, rain:rain, clouds:clouds, dust:dust});
  }

  /* whispers: once each per session, never Lost in Time, never over a tap */
  var seen={}; try{seen=JSON.parse(sessionStorage.getItem('gj.cks.whispers')||'{}')||{}}catch(e){seen={}}
  function see(k){seen[k]=1; try{sessionStorage.setItem('gj.cks.whispers', JSON.stringify(seen))}catch(e){}}
  var msg=null, msgA=0, msgTo=0, booted=performance.now(), hinted={};
  function hintsOn(){
    if(+val('hints')===0) return false;
    if(V.hints===0||V.hints==='0') return false;
    return true;
  }
  function cue(key){
    var t=String(val(key)||'');
    if(!t||/lost\s*in\s*time/i.test(t)) return '';
    return t;
  }
  function offer(id, text){
    if(!hintsOn()||!text||msg) return;
    if(seen[id]||hinted[id]) return;
    if(performance.now()-booted < num('hintdelay',5.5)*1000) return;
    if(Math.random() > clamp(num('hintfreq',0.4),0.05,1)){ hinted[id]=1; see(id); return }
    hinted[id]=1; see(id);
    msg={text:text}; msgA=0; msgTo=1;
    wh.textContent=text;
  }
  function stepWhisper(t,dt,visNow){
    if(!hintsOn()){ msgTo=0; }
    else {
      if(visNow.rain>0.025) offer('rain', cue('hintrain'));
      if(visNow.clouds>0.035) offer('cloud', cue('hintcloud'));
      if(visNow.haze>0.18) offer('haze', cue('hinthaze'));
      if(visNow.dust>0.45) offer('dust', cue('hintdust'));
      if(performance.now()-lastAct > num('openidle',3.2)*1000 && rise>0.45) offer('drag', cue('hintdrag'));
      if(allowSnd()&&rise>0.7) offer('air', cue('hintair'));
    }
    var op=clamp(num('hintop',0.16),0,0.6)*clamp(num('hintstr',0.7),0,1.5);
    if(msg){ msgA=appr(msgA, msgTo?op:0, dt, msgTo?900:1100); wh.style.opacity=msgA.toFixed(3); if(!msgTo && msgA<0.01){ msg=null; wh.textContent=''; } }
    else wh.style.opacity='0';
    /* keep the whisper off the header and off the centre where orbs sit */
    wh.style.bottom='18vh'; wh.style.left='max(16px, 6vw)';
  }

  var nearT=0, nearEl=null;
  document.addEventListener('pointermove', function(e){
    px=e.clientX/Math.max(1,innerWidth); py=e.clientY/Math.max(1,innerHeight); ptrSeen=1;
    lastAct=performance.now();
    if(!hintsOn()){ if(nearEl){nearEl.classList.remove('alive-near'); nearEl=null} return }
    var a=e.target&&e.target.closest&&e.target.closest('#room a.st');
    if(a&&a.getAttribute('data-k')==='lost-in-time') a=null;
    if(a!==nearEl){
      if(nearEl) nearEl.classList.remove('alive-near');
      nearEl=a; nearT=performance.now();
    }
    if(a && performance.now()-nearT>900) a.classList.add('alive-near');
  }, {passive:true, capture:true});
  ['pointerdown','keydown','touchstart','wheel'].forEach(function(ev){
    document.addEventListener(ev, function(){ lastAct=performance.now(); }, {passive:true, capture:true});
  });

  function allowSnd(){
    if(+val('ambient')===0) return 0;
    if(V.snd===0||V.snd==='0') return 0;
    try{var PI=window.GJPI; if(PI&&PI.e&&+PI.e('sound')<=0) return 0}catch(e){}
    return 1;
  }
  function pushAudio(){
    var wx=window.GJ12&&GJ12.wx; if(!wx||!wx.set) return;
    var rain=shown.rain||0, clouds=shown.clouds||0, haze=shown.haze||0;
    wx.set({
      rise:rise,
      place:placeSm,
      rain:clamp(rain/0.2,0,1),
      cloud:clamp(clouds/0.2,0,1),
      haze:clamp(haze/0.6,0,1),
      rainspd:clamp(num('rainspd',0.26),0,1.6),
      allow:allowSnd(),
      vol:clamp(num('wxvol',0.32),0,1)*clamp(+V.vol||0,0,1),
      focus:clamp(num('focus',0.16),0,1),
      focustone:clamp(num('focustone',0.4),0,1),
      mixrain:clamp(num('mixrain',0.62),0,1.5),
      mixcloud:clamp(num('mixcloud',0.5),0,1.5),
      mixhaze:clamp(num('mixhaze',0.36),0,1.5),
      tonerain:clamp(num('tonerain',0.58),0,1),
      tonecloud:clamp(num('tonecloud',0.3),0,1),
      tonehaze:clamp(num('tonehaze',0.22),0,1),
      reduce:reduce?1:0
    });
  }

  function step(dt,t){
    if(reduce){ rise=1; }
    else {
      var sp=clamp(num('openrise',0.4),0.12,1.8);
      var tau=4800/sp;
      rise=rise+(1-rise)*(1-Math.exp(-dt/tau));
      if(rise>0.99) rise=1;
    }
    var opened=rise>=0.98;
    applyK=appr(applyK, opened?1:0, dt, 1000);
    var idle=num('openidle',3.2)*1000;
    var floor=clamp(num('interact',0.62),0.2,1);
    var moving=(t-lastAct)<idle;
    iK=appr(iK, moving?floor:1, dt, 800);
    var keepOn=+V.keep===1;
    placeSm=appr(placeSm, keepOn?0:envTarget(), dt, 1200);
    envSm=placeSm;
    var groups=['rain','cloud','fg','haze','dust','open',''];
    var gi, id, target;
    for(gi=0;gi<groups.length;gi++){
      id=groups[gi]||'all';
      target=wantVis(groups[gi]||null);
      if(applied[id]==null) applied[id]=1;
      applied[id]=appr(applied[id], target, dt, 900);
    }
  }

  function frame(t){
    raf=0;
    if(hidden||document.hidden) return;
    var dt=lastT?Math.min(48, t-lastT):16;
    if(lastT && t-lastT<48 && !reduce){ raf=requestAnimationFrame(frame); return }
    lastT=t;
    try{ if(window.GJ12&&GJ12.room) panSm=appr(panSm, +GJ12.room().pan||0, dt, 180) }catch(e){}
    var veil=(de.classList.contains('in') && +V.keep!==1)?0.05:1;
    if(lay._op==null) lay._op=1;
    lay._op=appr(lay._op, veil, dt||16, 900);
    lay.style.opacity=lay._op.toFixed(3);
    if(reduce){
      step(dt,t);
      if(!frame.stillAt||t-frame.stillAt>500){ frame.stillAt=t; drawStatic(t); }
      stepWhisper(t, dt, {haze:shown.haze||0, rain:0, clouds:0, dust:shown.dust||0});
    } else { step(dt,t); draw(t,dt); }
    raf=requestAnimationFrame(frame);
  }
  function wake(){ if(!raf && !document.hidden) raf=requestAnimationFrame(frame); }
  document.addEventListener('visibilitychange', function(){ hidden=document.hidden; if(hidden){ if(raf) cancelAnimationFrame(raf); raf=0 } else wake() });
  addEventListener('resize', function(){ size(); wake() });
  setInterval(pushAudio, 250);
  wake();

  /* owner tune rows, same range pattern as the rest of Tune */
  var ROWS=[
    ['atmo','atmosphere',0,2.2,.01],
    ['haze','haze',0,1.6,.01],
    ['hazerise','haze rise',0,1.6,.01],
    ['dustdrift','dust drift',0,2,.01],
    ['stardens','star density',0,2,.01],
    ['twinkle','twinkle',0,1.6,.01],
    ['fieldpar','field parallax',0,1.8,.01],
    ['atmoglow','glow',0,1.6,.01],
    ['clouds','clouds',0,1,.01],
    ['cloudspd','cloud speed',0,1.4,.01],
    ['rain','rain',0,1,.01],
    ['rainspd','rain speed',0,1.6,.01],
    ['rainang','wind',-1,1,.01],
    ['wisp','wisps',0,1.4,.01],
    ['wisppar','wisp depth',0,2.4,.01],
    ['wispblur','wisp softness',0.1,1.6,.01],
    ['mote','dust motes',0,1.4,.01],
    ['motepar','mote depth',0,2.6,.01],
    ['moteblur','mote softness',0.1,1.8,.01],
    ['silamt','edge darkness',0,1,.01],
    ['silpar','edge depth',0,2.8,.01],
    ['openrise','opening rise',0.12,1.8,.01],
    ['openbreath','breath',0,1.5,.01],
    ['opendrift','drift',0,1.5,.01],
    ['openidle','idle return, seconds',0.8,8,.1],
    ['hidelit','hidden light',0,1.2,.01],
    ['interact','calm while moving',0.2,1,.01],
    ['openint','opening strength',0.2,1.6,.01],
    ['constint','settled strength',0,1,.01],
    ['easedist','ease distance',0.4,2.5,.05],
    ['easecurve','ease curve',0.4,3,.05],
    ['wxvol','weather volume',0,1,.01],
    ['mixrain','rain in the mix',0,1.5,.01],
    ['mixcloud','cloud in the mix',0,1.5,.01],
    ['mixhaze','haze in the mix',0,1.5,.01],
    ['tonerain','rain tone',0,1,.01],
    ['tonecloud','cloud tone',0,1,.01],
    ['tonehaze','haze tone',0,1,.01],
    ['focus','focus bed',0,0.6,.01],
    ['focustone','focus tone',0,1,.01],
    ['hintop','hint opacity',0,0.6,.01],
    ['hintfreq','hint frequency',0.05,1,.01],
    ['hintstr','hint strength',0,1.5,.01],
    ['hintdelay','hint delay, seconds',0,16,.1]
  ];
  var BED=[
    ['bedop','gold bed opacity',0,1,.01],
    ['gold','gold warmth',0,1,.01],
    ['bedspd','drift speed',0,1.5,.01],
    ['bedlay','depth layering',0,1,.01]
  ];
  var TOG=[['ambient','ambient sound'],['sil','edge silhouettes'],['hints','hints']];
  var TEXTS=[['hintdrag','hint, explore'],['hintrain','hint, rain'],['hintcloud','hint, clouds'],['hinthaze','hint, haze'],['hintdust','hint, dust'],['hintair','hint, air']];

  function rowOf(r){
    var v=num(r[0], r[2]);
    return '<label><span class="tl">'+r[1]+'</span><input type="range" data-k="'+r[0]+'" min="'+r[2]+'" max="'+r[3]+'" step="'+r[4]+'" value="'+v+'"><output>'+v+'</output></label>';
  }
  function tuneHTML(){
    var h='<p class="tune-h">atmosphere</p>';
    h+='<p class="tune-sub">1 is this preset. 0 is a clear sky. individual controls sit under it.</p>';
    TOG.forEach(function(t){
      var on=+val(t[0])!==0;
      h+='<div class="abc"><span>'+t[1]+'</span><button type="button" data-'+t[0]+'="1"'+(on?' class="on"':'')+'>on</button><button type="button" data-'+t[0]+'="0"'+(!on?' class="on"':'')+'>off</button></div>';
    });
    ROWS.forEach(function(r){
      h+=rowOf(r);
      if(r[0]==='atmo'){
        h+='<div class="alive-bed"><p class="tune-sub">gold bed</p>';
        BED.forEach(function(b){ h+=rowOf(b); });
        h+='</div>';
      }
    });
    TEXTS.forEach(function(t){
      var v=String(val(t[0])==null?'':val(t[0]));
      h+='<label class="ttext"><span class="tl">'+t[1]+'</span><input type="text" data-tk="'+t[0]+'" maxlength="48" spellcheck="false" autocomplete="off" value="'+v.replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;')+'"></label>';
    });
    return h;
  }
  function fillTune(){
    var slots=document.querySelectorAll('.alive-slot');
    if(!slots.length) return;
    var html=tuneHTML();
    for(var i=0;i<slots.length;i++){ if(slots[i].getAttribute('data-filled')==='1' && slots[i].innerHTML) continue; slots[i].innerHTML=html; slots[i].setAttribute('data-filled','1'); }
  }
  function armWatch(){
    var root=document.body; if(!root){ document.addEventListener('DOMContentLoaded', armWatch); return; }
    new MutationObserver(function(recs){
      var i,j,n;
      for(i=0;i<recs.length;i++){
        n=recs[i].addedNodes;
        for(j=0;j<n.length;j++){ if(n[j].id==='tune') fillTune(); }
      }
    }).observe(root,{childList:true});
  }
  armWatch();

  /* visitor: one arc, a few plain toggles. Numbers stay in owner Tune. */
  function qTick(t){
    t=clamp(t,0,1); var u=1-t;
    var x=u*u*16+2*u*t*80+t*t*144, y=u*u*44+2*u*t*4+t*t*44;
    var dx=2*u*(64)+2*t*(64), dy=2*u*(-40)+2*t*(40);
    var len=Math.sqrt(dx*dx+dy*dy)||1, nx=-dy/len, ny=dx/len;
    if(ny>0){ nx=-nx; ny=-ny; }
    return {x:x,y:y,x2:x+nx*11,y2:y+ny*11};
  }
  function placeTick(el, x){
    var p=qTick(x), line=el.querySelector('.tick'); if(!line) return;
    line.setAttribute('x1', p.x.toFixed(1)); line.setAttribute('y1', p.y.toFixed(1));
    line.setAttribute('x2', p.x2.toFixed(1)); line.setAttribute('y2', p.y2.toFixed(1));
  }
  function arc(kind, label, x){
    var p=qTick(x);
    return '<div class="vt-arc" data-arc="'+kind+'"><svg viewBox="0 0 160 54" aria-hidden="true"><path class="track" d="M16 44 Q80 4 144 44"></path><line class="tick" x1="'+p.x.toFixed(1)+'" y1="'+p.y.toFixed(1)+'" x2="'+p.x2.toFixed(1)+'" y2="'+p.y2.toFixed(1)+'"></line></svg><span class="vt-arc-l">'+label+'</span></div>';
  }
  function flip(k, label){
    var on=+V[k]!==0;
    return '<div class="vt-r"><span>'+label+'</span><button type="button" class="vt-flip'+(on?' on':'')+'" data-vt="'+k+'" aria-pressed="'+(on?'true':'false')+'">'+(on?'on':'off')+'</button></div>';
  }
  function visitorHTML(){
    var ax=(clamp(+V.atmo||1,0.4,1.25)-0.4)/(1.25-0.4);
    return '<div class="vt-alive">'+arc('atmo','atmosphere',ax)+flip('rain','rain')+flip('cloud','clouds')+flip('fg','foreground')+flip('haze','haze')+flip('dust','dust')+flip('open','opening light')+flip('keep','keep environment on')+flip('snd','ambient')+arc('vol','volume', clamp(+V.vol,0,1))+flip('hints','hints')+'<button type="button" class="vt-reset" data-vt="reset">reset</button></div>';
  }
  function paintVisitor(){
    var box=document.querySelector('#vtune .vt-alive-host');
    if(!box) return;
    if(box.getAttribute('data-hot')==='1') return;
    var next=visitorHTML();
    if(box.getAttribute('data-html')!==next){ box.innerHTML=next; box.setAttribute('data-html', next); }
  }
  document.addEventListener('pointerdown', function(e){
    var arcEl=e.target.closest&&e.target.closest('#vtune .vt-arc');
    if(!arcEl) return;
    e.stopPropagation();
    var host=arcEl.parentNode; if(host) host.setAttribute('data-hot','1');
    arcEl.classList.add('hot');
    var kind=arcEl.getAttribute('data-arc');
    function at(ev){
      var r=arcEl.getBoundingClientRect();
      var x=clamp((ev.clientX-r.left)/Math.max(1,r.width),0,1);
      if(kind==='vol') V.vol=Math.round(x*100)/100;
      else V.atmo=Math.round((0.4+x*(1.25-0.4))*100)/100;
      vsave();
      var live=document.querySelector('#vtune .vt-arc[data-arc="'+kind+'"]')||arcEl;
      placeTick(live, x);
      live.classList.add('hot');
    }
    at(e);
    function move(ev){ at(ev); }
    function up(){
      var live=document.querySelector('#vtune .vt-arc.hot'); if(live) live.classList.remove('hot');
      if(host) host.setAttribute('data-hot','0');
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', up);
      removeEventListener('pointercancel', up);
    }
    addEventListener('pointermove', move);
    addEventListener('pointerup', up);
    addEventListener('pointercancel', up);
  }, true);
  document.addEventListener('click', function(e){
    var b=e.target.closest&&e.target.closest('#vtune [data-vt]');
    if(!b) return;
    var k=b.getAttribute('data-vt');
    if(k==='reset'){ vreset(); }
    else { V[k]=+V[k]?0:1; vsave(); }
    var host=document.querySelector('#vtune .vt-alive-host');
    if(host){ host.setAttribute('data-hot','0'); host.setAttribute('data-html',''); }
    paintVisitor();
  }, true);

  window.GJ12=window.GJ12||{};
  GJ12.atmosLive={
    factors:factors,
    starMul:function(){return clamp(num('stardens',1)*master(),0,2.2)},
    starAlpha:function(){return clamp((0.82+0.18*rise)*iK*vis(null),0,1.35)},
    shell:shell,
    now:function(){return {rise:rise, place:placeSm, env:envK(), master:master(), apply:applyK, ink:ink()}},
    visitorHTML:visitorHTML,
    ranges:ROWS.concat(BED),
    toggles:TOG,
    texts:TEXTS
  };
  /* the visitor panel asks for this host */
  var _vhtml=visitorHTML;
  GJ12.atmosLive.visitorMount=function(html){
    return '<div class="vt-alive-host">'+_vhtml()+'</div>';
  };

  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', function(){ mount(); fillTune(); paintVisitor(); });
  else { mount(); fillTune(); }
})();
