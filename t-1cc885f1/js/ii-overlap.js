/* Lost in Time field over safelight ii.
   Ports the connected look from the live CKS reviewer sky
   (t-3b17f6d7 / t-02c77ca1 / gilljames.com/cks as of 27 Nov 2026):
   safelight ii with Lost in Time's snowy-water field sitting over the bottom
   of the clip, so the two feel joined. The album-art cover on Lost in Time
   is left as it is.
   On the safelight ii plate: a quiet ᑕᐣᓯ Mark (gold, red in red mode, never mint)
   and play / volume in the existing #now player style. Both drive the same
   Lost in Time audio (#lit-audio) through GJ12.toggleLit and the existing
   volume path — no second audio element. White Noise still closes when play
   starts, because that lives inside toggleLit.
   Tune: overlap, amount, opacity, UI on/off, Mark size and opacity,
   control size and position. ?iioverlap=0 and ?iioverlapui=0 also turn those off. */
(function(){
  'use strict';
  var G=window.GJ12=window.GJ12||{};
  var DEF={
    iioverlap:1,iioverlapamt:.42,iioverlapop:.85,
    iioverlapui:1,iimarksize:16,iimarkop:.72,
    iictlsize:1,iictlx:.5,iictly:.82
  };
  var PT=[],ready=0,raf=0,uiBound=0,auHooked=0;

  function rnd(i){var x=Math.sin(i*78.233+12.9898)*43758.5453;return x-Math.floor(x)}
  for(var i=0;i<900;i++)PT.push({x:rnd(i),y:rnd(i+2000),r:.5+1.3*Math.pow(rnd(i+4000),2),p:rnd(i+6000)*6.28,s:.3+rnd(i+8000)});

  function clamp(n,a,b){return n<a?a:n>b?b:n}
  function tval(k,d){
    var D=G.DEFAULTS,v;
    if(G.val){v=G.val(k);if(v!=null&&v!==''){v=+v;return isNaN(v)?(d!=null?d:DEF[k]||0):v}}
    if(G.tune&&G.tune[k]!=null&&G.tune[k]!=='')v=G.tune[k];
    else if(D&&D[k]!=null)v=D[k];
    else v=(d!=null?d:DEF[k]);
    v=+v;return isNaN(v)?(d!=null?d:DEF[k]||0):v;
  }
  function tset(k,v){
    if(G.setTune)G.setTune(k,v);
    else if(G.tune)G.tune[k]=v;
  }
  function on(){
    if(/(?:^|[?&])iioverlap=0(?:&|$)/.test(location.search||''))return false;
    return tval('iioverlap',1)!==0;
  }
  function uiOn(){
    if(/(?:^|[?&])iioverlapui=0(?:&|$)/.test(location.search||''))return false;
    return tval('iioverlapui',1)!==0;
  }
  function amt(){return clamp(tval('iioverlapamt',DEF.iioverlapamt),0,1)}
  function op(){return clamp(tval('iioverlapop',DEF.iioverlapop),0,1)}

  function ensureDefaults(){
    var D=G.DEFAULTS,k;if(!D)return;
    for(k in DEF){if(Object.prototype.hasOwnProperty.call(DEF,k)&&!Object.prototype.hasOwnProperty.call(D,k))D[k]=DEF[k]}
  }

  function audioEl(){return document.getElementById('lit-audio')||document.querySelector('#lost-in-time audio, .player audio')}
  function playerEl(){return document.querySelector('#lost-in-time .player, .plate.sound .player')}
  var peaksRaw=null,peaksCache=[];
  function peaksOf(){
    var el=playerEl();
    if(!el)return [];
    var raw=el.getAttribute('data-peaks')||'[]';
    if(raw===peaksRaw)return peaksCache;
    peaksRaw=raw;
    try{peaksCache=JSON.parse(raw)||[]}catch(e){peaksCache=[]}
    return peaksCache;
  }
  function durOf(au){
    var el=playerEl(),d=0;
    if(au&&isFinite(au.duration)&&au.duration)return au.duration;
    if(el)d=+el.getAttribute('data-dur')||0;
    return d;
  }
  function densOf(){
    try{if(G.field){var f=G.field();if(f&&f.dens!=null)return f.dens}}catch(e){}
    return .35;
  }
  function skyOn(){
    try{if(G.val)return +G.val('skyplay')!==0}catch(e){}
    return document.documentElement.classList.contains('skyplay');
  }
  function starWave(g,w,h,mid,au,peaks){
    var n=peaks.length||1,red=document.documentElement.classList.contains('red');
    var ink=red?'#ff4457':'#f4f8ff',D=durOf(au),head=(au&&D)?au.currentTime/D:0,bw=w/n,y0=mid==null?h/2:mid,i,x,ph,hh,lit;
    g.lineWidth=1;g.lineCap='round';
    for(i=0;i<n;i++){
      x=i*bw+bw/2;ph=peaks[i]||.1;hh=ph*(y0<h*.5?Math.max(24,y0):h)*.42+2;lit=(i+.5)/n<=head;
      g.globalAlpha=lit?.7:.16;g.strokeStyle=ink;
      g.beginPath();g.moveTo(x,y0-hh);g.lineTo(x,y0+hh*.36);g.stroke();
      g.globalAlpha=lit?.95:.35;g.fillStyle=ink;
      g.beginPath();g.arc(x,y0-hh,lit?1.4:.9,0,6.283);g.fill();
      if(lit&&i%3===0){g.globalAlpha=.16;g.beginPath();g.arc(x,y0-hh,5,0,6.283);g.fill()}
    }
    g.globalAlpha=.8;g.strokeStyle=ink;
    g.beginPath();g.moveTo(head*w,y0-h*.4);g.lineTo(head*w,y0+h*.16);g.stroke();
    g.globalAlpha=1;
  }

  function drawField(cv,t,opts){
    opts=opts||{};
    var g=cv.getContext('2d');if(!g)return;
    var dpr=Math.min(2,window.devicePixelRatio||1);
    var W=cv.clientWidth,H=cv.clientHeight;if(!W||!H)return;
    if(cv.width!==Math.round(W*dpr)||cv.height!==Math.round(H*dpr)){cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr)}
    var au=audioEl(),peaks=peaksOf(),want=0,lv=cv._lv||0,D=durOf(au),dens=densOf();
    if(au&&!au.paused&&peaks.length&&D){want=peaks[Math.min(peaks.length-1,Math.floor(au.currentTime/D*peaks.length))]||0}
    lv+=(want-lv)*.08;cv._lv=lv;
    var red=document.documentElement.classList.contains('red'),col=red?'255,68,87':'236,240,244';
    var hz=H*Math.max(.28,Math.min(.78,opts.hz||.55));
    var n=Math.round(PT.length*Math.min(1,dens*(.55+1.1*lv)+.04));
    g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,W,H);
    var gl=g.createLinearGradient(0,hz-70,0,hz+2);
    gl.addColorStop(0,'rgba('+col+',0)');
    gl.addColorStop(1,'rgba('+col+','+(.07+.1*dens+.12*lv)+')');
    g.fillStyle=gl;g.fillRect(0,hz-70,W,72);
    g.fillStyle='rgba('+col+',.22)';g.fillRect(0,hz,W,1);
    for(var i=0;i<n;i++){
      var q=PT[i],x=((q.x+t*.000006*q.s)%1)*W,y=q.y*hz*.98;
      var a=(.35+.65*Math.abs(Math.sin(q.p+t*.0012*q.s)))*(.5+.5*q.s);
      g.globalAlpha=a;g.fillStyle='rgb('+col+')';g.beginPath();g.arc(x,y,q.r,0,6.283);g.fill();
      var ry=hz+(hz-y)*.62;if(ry<H){g.globalAlpha=a*.34;g.beginPath();g.arc(x+Math.sin(t*.002+q.p)*1.5,ry,q.r*.9,0,6.283);g.fill()}
    }
    g.globalAlpha=1;
    if(skyOn()&&peaks.length)starWave(g,W,H,hz,au,peaks);
  }

  function wrapOf(stage){
    var w=stage.querySelector('.ii-overlap');
    if(!w){
      w=document.createElement('div');
      w.className='ii-overlap';
      w.setAttribute('aria-hidden','true');
      var c=document.createElement('canvas');
      c.className='ii-overlap-cv';
      w.appendChild(c);
      stage.appendChild(w);
    }
    return w;
  }

  function layoutWrap(w,host,kind){
    var a=amt(),o=op(),onNow=on();
    w.classList.toggle('is-on',onNow);
    w.classList.toggle('is-orb',kind==='orb');
    w.style.setProperty('--iiovh',(a*100)+'%');
    w.style.setProperty('--iiovop',String(o));
    w.style.opacity=onNow?String(o):'0';
    w.style.pointerEvents='none';
    if(kind!=='orb')w.style.height=(a*100)+'%';
    if(kind==='orb'){
      /* only show on a zoomed-in clip, so the small home-sky orb stays a clean colour field */
      var im=host.querySelector('img.orb,img,video'),r=(im||host).getBoundingClientRect();
      if(r.width<90||r.height<90){w.classList.remove('is-on');w.style.opacity='0'}
    }
  }

  function hosts(){
    var list=[],p,st,orb;
    p=document.getElementById('colour-field');
    if(p){st=p.querySelector('.stage');if(st)list.push({el:st,kind:'plate'})}
    orb=document.querySelector('#room a.st[data-k="colour-field"]');
    if(orb)list.push({el:orb,kind:'orb'});
    return list;
  }

  /* —— plate UI: Mark + now-style play / volume, same audio —— */
  function volLocked(){
    var now=document.getElementById('now'),vol=document.querySelector('.plate.sound .vol');
    if(now&&now.classList.contains('vol-locked'))return true;
    if(vol&&vol.classList.contains('vol-locked'))return true;
    return false;
  }
  function currentVol(){
    var au=audioEl(),v;
    if(volLocked())return au&&au.muted?0:1;
    if(G.val){v=G.val('piecevol');if(v!=null&&v!==''){v=+v;if(!isNaN(v))return clamp(v,0,1)}}
    if(au&&typeof au.volume==='number')return clamp(au.volume,0,1);
    return .4;
  }
  function isPlaying(){
    var au=audioEl();
    return !!(au&&!au.paused);
  }
  function paintUi(ui){
    if(!ui)return;
    var pp=ui.querySelector('.ii-ov-pp'),nv=ui.querySelector('.ii-ov-vol'),playing=isPlaying(),vol=currentVol(),pct=(vol*100).toFixed(1)+'%';
    if(pp){
      pp.classList.toggle('is-playing',playing);
      pp.setAttribute('aria-label',playing?'pause Lost in Time':'play Lost in Time');
    }
    if(nv){
      nv.style.setProperty('--vol',pct);
      nv.setAttribute('aria-valuenow',Math.round(vol*100));
      nv.classList.toggle('is-muted',!!(volLocked()&&audioEl()&&audioEl().muted));
    }
    ui.classList.toggle('vol-locked',volLocked());
  }
  function hookAudio(){
    if(auHooked)return;
    var au=audioEl();if(!au)return;
    auHooked=1;
    ['play','pause','ended','volumechange'].forEach(function(ev){
      au.addEventListener(ev,function(){
        var p=document.getElementById('colour-field');
        var ui=p&&p.querySelector('.ii-ov-ui');
        if(ui)paintUi(ui);
      });
    });
  }
  function applyVol(v){
    v=clamp(v,0,1);
    var au=audioEl();
    if(volLocked())return;
    if(au){try{au.volume=v}catch(e){}}
    try{localStorage.setItem('gj.cks12.vol',String(v))}catch(e){}
    if(G.syncPieceVol&&G.setTune){/* keep Tune in sync; syncPieceVol is called from apply */}
  }
  function commitVol(v){
    applyVol(v);
    if(G.setTune)G.setTune('piecevol',clamp(v,0,1));
    else if(G.syncPieceVol)G.syncPieceVol();
  }
  function toggleMute(){
    var au=audioEl();if(!au)return;
    au.muted=!au.muted;
  }
  function bindUi(ui){
    if(ui.getAttribute('data-bound')==='1')return;
    ui.setAttribute('data-bound','1');
    var pp=ui.querySelector('.ii-ov-pp'),nv=ui.querySelector('.ii-ov-vol'),down=0;
    if(pp){
      pp.addEventListener('click',function(e){
        e.preventDefault();e.stopPropagation();
        if(G.toggleLit)G.toggleLit(e);
        else{
          var au=audioEl();if(!au)return;
          if(au.paused){var p=au.play();if(p&&p.catch)p.catch(function(){})}else au.pause();
        }
        paintUi(ui);
      });
    }
    if(nv){
      function at(e){
        var r=nv.getBoundingClientRect();
        if(volLocked())return;
        applyVol((e.clientX-r.left)/Math.max(1,r.width));
        paintUi(ui);
      }
      nv.addEventListener('pointerdown',function(e){
        e.preventDefault();e.stopPropagation();
        if(volLocked()){toggleMute();paintUi(ui);return}
        down=1;try{nv.setPointerCapture(e.pointerId)}catch(x){}
        at(e);
      });
      nv.addEventListener('pointermove',function(e){if(down)at(e)});
      function up(e){
        if(!down)return;down=0;
        if(!volLocked()&&e){
          var r=nv.getBoundingClientRect();
          commitVol((e.clientX-r.left)/Math.max(1,r.width));
        }
        paintUi(ui);
      }
      nv.addEventListener('pointerup',up);
      nv.addEventListener('pointercancel',function(){down=0});
    }
    hookAudio();
  }
  function uiOf(stage){
    var ui=stage.querySelector('.ii-ov-ui');
    if(!ui){
      ui=document.createElement('div');
      ui.className='ii-ov-ui';
      ui.innerHTML='<span class="ii-ov-mark" lang="cr" aria-hidden="true">ᑕᐣᓯ</span>'+
        '<div class="ii-ov-ctrls">'+
          '<button type="button" class="ii-ov-pp" aria-label="play or pause Lost in Time"></button>'+
          '<div class="ii-ov-vol" role="slider" aria-label="volume" aria-valuemin="0" aria-valuemax="100" tabindex="0"><i></i><b></b></div>'+
        '</div>';
      stage.appendChild(ui);
      bindUi(ui);
    }
    return ui;
  }
  function layoutUi(stage){
    var ui=uiOf(stage),show=uiOn();
    ui.classList.toggle('is-on',show);
    ui.style.setProperty('--iimarksize',clamp(tval('iimarksize',DEF.iimarksize),10,36)+'px');
    ui.style.setProperty('--iimarkop',String(clamp(tval('iimarkop',DEF.iimarkop),0,1)));
    ui.style.setProperty('--iictlsize',String(clamp(tval('iictlsize',DEF.iictlsize),.6,1.8)));
    ui.style.setProperty('--iictlx',(clamp(tval('iictlx',DEF.iictlx),0,1)*100)+'%');
    ui.style.setProperty('--iictly',(clamp(tval('iictly',DEF.iictly),0,1)*100)+'%');
    if(!show){ui.style.pointerEvents='none'}
    paintUi(ui);
    hookAudio();
  }

  function tick(t){
    raf=requestAnimationFrame(tick);
    if(!ready||document.hidden)return;
    var list=hosts(),i,h,w,cv;
    for(i=0;i<list.length;i++){
      h=list[i];
      w=wrapOf(h.el);
      layoutWrap(w,h.el,h.kind);
      if(h.kind==='plate')layoutUi(h.el);
      cv=w.querySelector('canvas');
      if(!cv)continue;
      if(!on()||w.style.opacity==='0'){if(cv.getContext){var g=cv.getContext('2d');if(g)g.clearRect(0,0,cv.width,cv.height)}continue}
      drawField(cv,t,{hz:.58});
    }
  }

  /* —— Tune —— */
  function row(k,label,min,max,step){
    var v=tval(k,DEF[k]);
    return '<label class="tune-row">'+label+
      '<input type="range" data-iiov="'+k+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+v+'">'+
      '<em data-iiovv="'+k+'">'+v+'</em></label>';
  }
  function abc(k,label,opts){
    var v=String(tval(k,DEF[k])),i,h='<div class="abc"><i class="tg" data-g="'+k+'"></i><span>'+label+'</span>';
    for(i=0;i<opts.length;i++){
      h+='<button type="button" data-iiov="'+k+'" data-iiovset="'+opts[i][0]+'"'+(String(opts[i][0])===v?' class="on"':'')+' aria-pressed="'+(String(opts[i][0])===v)+'">'+opts[i][1]+'</button>';
    }
    return h+'</div>';
  }
  function paintTune(){
    var box=document.getElementById('ii-overlap-tune');if(!box)return;
    var onNow=on();
    box.querySelectorAll('[data-iiovset]').forEach(function(b){
      var k=b.getAttribute('data-iiov'),v=String(tval(k,DEF[k]));
      var is=b.getAttribute('data-iiovset')===v;
      b.classList.toggle('on',is);b.setAttribute('aria-pressed',is);
    });
    box.querySelectorAll('input[data-iiov]').forEach(function(inp){
      var k=inp.getAttribute('data-iiov'),v=tval(k,DEF[k]);
      if(document.activeElement!==inp)inp.value=v;
      var em=box.querySelector('[data-iiovv="'+k+'"]'),sv=String(v);
      if(em&&em.textContent!==sv)em.textContent=sv;
    });
    box.classList.toggle('is-off',!onNow);
  }
  function tuneHTML(){
    return '<summary><span>safelight · Lost in Time overlap</span><button type="button" class="tune-sec-reset" data-ii-ovreset>reset</button></summary>'+
      '<div class="tune-sec-b">'+
      abc('iioverlap','overlap field',[['1','on'],['0','off']])+
      row('iioverlapamt','overlap amount',0,1,.01)+
      row('iioverlapop','overlap opacity',0,1,.01)+
      abc('iioverlapui','Mark and player',[['1','on'],['0','off']])+
      row('iimarksize','Mark size',10,36,1)+
      row('iimarkop','Mark opacity',0,1,.01)+
      row('iictlsize','control size',.6,1.8,.05)+
      row('iictlx','control left',0,1,.01)+
      row('iictly','control top',0,1,.01)+
      '<p class="tune-sub">Lost in Time&rsquo;s snowy-water field sits over the bottom of the safelight ii clip. The ᑕᐣᓯ Mark sits quietly at the top left, off the colour. Play and volume use the same style as the floating Lost in Time player, and they drive that same track — nothing double-plays. Amount is how far up the clip the field covers. Control left and top are a fraction of the plate. ?iioverlap=0 and ?iioverlapui=0 also turn those off.</p>'+
      '</div>';
  }
  function injectTune(){
    var T=document.getElementById('tune');if(!T)return;
    var box=T.querySelector('#ii-overlap-tune');
    if(box){
      if(!box.querySelector('[data-iiov="iioverlapui"]')){box.innerHTML=tuneHTML();paintTune()}
      return;
    }
    var body=T.querySelector('.tune-body')||T;
    box=document.createElement('details');
    box.id='ii-overlap-tune';box.className='tune-sec sec-overlap';
    box.innerHTML=tuneHTML();
    var sky=body.querySelector('.sec-sky')||body.querySelector('.sec-stars');
    if(sky&&sky.parentNode)sky.parentNode.insertBefore(box,sky.nextSibling);
    else{
      var names=body.querySelector('#ii-names-tune');
      if(names&&names.parentNode)names.parentNode.insertBefore(box,names.nextSibling);
      else body.appendChild(box);
    }
    paintTune();
  }
  function resetAll(){
    var k;
    for(k in DEF){if(Object.prototype.hasOwnProperty.call(DEF,k))tset(k,DEF[k])}
  }
  function bindTune(){
    if(uiBound)return;uiBound=1;
    document.addEventListener('click',function(e){
      var b=e.target&&e.target.closest&&e.target.closest('#ii-overlap-tune [data-iiovset],#ii-overlap-tune [data-ii-ovreset]');
      if(!b)return;
      if(b.hasAttribute('data-ii-ovreset')){resetAll();paintTune();return}
      tset(b.getAttribute('data-iiov'),+b.getAttribute('data-iiovset'));
      paintTune();
    });
    document.addEventListener('input',function(e){
      var inp=e.target&&e.target.closest&&e.target.closest('#ii-overlap-tune input[data-iiov]');
      if(!inp)return;
      tset(inp.getAttribute('data-iiov'),+inp.value);
      paintTune();
    });
  }

  function boot(){
    ensureDefaults();
    bindTune();
    injectTune();
    ready=1;
    if(!raf)raf=requestAnimationFrame(tick);
    try{
      var ob=new MutationObserver(function(){injectTune();ensureDefaults()});
      ob.observe(document.documentElement,{childList:true,subtree:true});
    }catch(e){}
  }

  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);
  else boot();
  G.iiOverlap={on:on,uiOn:uiOn,amt:amt,op:op};
})();
