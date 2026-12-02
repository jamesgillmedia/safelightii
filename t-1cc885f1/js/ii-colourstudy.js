/* Colour Study in motion: looping companion beside safelightii (Photo Lab).
   Not a counted work and not a constellation star. Album-art size (640px cap,
   same rule as the Lost in Time cover). Source: media/av/cup-rim-720.mp4
   (728×720), muted, looping, autoplaying, never pausing on idle while the
   Photo Lab plate is current. Hover/tap is only a focus ring — nothing
   navigates or changes. Tune: colour study on/off, size. ?iics=0 turns it off. */
(function(){
  'use strict';
  var SRC='media/av/cup-rim-720.mp4';
  var DEF_ON=1, DEF_SIZE=640, SIZE_MIN=240, SIZE_MAX=640;
  var de=document.documentElement;
  var wrap, fig, vid, want=false, hooked=false;

  function $(s,r){return (r||document).querySelector(s)}
  function $$(s,r){return [].slice.call((r||document).querySelectorAll(s))}
  function clamp(n,a,b){n=+n;if(isNaN(n))n=a;return n<a?a:n>b?b:n}

  function installDefaults(){
    var D=window.GJ12&&GJ12.DEFAULTS;if(!D)return false;
    if(!Object.prototype.hasOwnProperty.call(D,'iics'))D.iics=DEF_ON;
    if(!Object.prototype.hasOwnProperty.call(D,'iicsize'))D.iicsize=DEF_SIZE;
    return true;
  }
  function tval(k,fallback){
    installDefaults();
    if(window.GJ12&&GJ12.val){var v=GJ12.val(k);if(v!=null&&v!=='')return v}
    return fallback;
  }
  function tset(k,v){
    installDefaults();
    if(window.GJ12&&GJ12.setTune)GJ12.setTune(k,v);
  }
  function fromQueryOff(){
    try{return /(?:^|[?&])iics=0(?:&|$)/.test(location.search||'')}catch(e){return false}
  }
  function isOn(){return !fromQueryOff() && +tval('iics',DEF_ON)!==0}
  function sizePx(){return clamp(tval('iicsize',DEF_SIZE),SIZE_MIN,SIZE_MAX)}

  function plateCur(){
    var p=$('#photo-lab');
    if(!p)return false;
    if(p.classList.contains('is-cur'))return true;
    try{if((location.hash||'')==='#photo-lab' && de.classList.contains('in'))return true}catch(e){}
    return false;
  }
  function wantPlay(){
    return isOn() && !!vid && !document.hidden && plateCur();
  }

  function rescue(){
    if(!vid)return;
    vid.hidden=false;
    vid.removeAttribute('hidden');
    vid.classList.remove('clip-wait');
    vid.muted=true;vid.defaultMuted=true;vid.loop=true;vid.controls=false;
    try{vid.volume=0}catch(e){}
    if(fig){
      $$('img.clipstill,.vidplay,.vidmute,.vidctl',fig).forEach(function(n){if(n.parentNode)n.parentNode.removeChild(n)});
    }
    if(wantPlay() && vid.paused){
      var pr=vid.play();if(pr&&pr.catch)pr.catch(function(){});
    }
  }

  function markReady(){
    if(!vid)return;
    if(vid.readyState>=2 || (vid.videoWidth&&vid.videoWidth>0)){
      vid.classList.add('ii-cs-ready');
    }
  }

  function bindVid(v){
    if(!v||v._iics)return;
    v._iics=1;
    v.addEventListener('pause',function(){
      if(!wantPlay())return;
      if(v._iicsResume)return;
      v._iicsResume=1;
      requestAnimationFrame(function(){
        v._iicsResume=0;
        if(wantPlay()&&v.paused){var pr=v.play();if(pr&&pr.catch)pr.catch(function(){})}
      });
    });
    ['playing','loadeddata','canplay','canplaythrough'].forEach(function(ev){
      v.addEventListener(ev,markReady);
    });
    v.addEventListener('timeupdate',function(){
      if(v.paused||!v.loop)return;
      var d=v.duration;if(!isFinite(d)||d<0.4)return;
      if(d-v.currentTime<0.06){try{v.currentTime=0.001}catch(err){}}
    });
    v.addEventListener('ended',function(){
      try{v.currentTime=0.001}catch(err){}
      if(wantPlay()){var pr=v.play();if(pr&&pr.catch)pr.catch(function(){})}
    });
  }

  function stopNav(e){
    e.preventDefault();
    e.stopPropagation();
    if(e.stopImmediatePropagation)e.stopImmediatePropagation();
  }

  function mount(){
    var plate=$('#photo-lab');
    if(!plate)return;
    var stage=plate.querySelector('.stage');
    if(!stage)return;
    if(plate.querySelector('.ii-cs-row')){
      wrap=plate.querySelector('.ii-cs-row');
      fig=plate.querySelector('.ii-cs');
      vid=plate.querySelector('video.ii-cs-vid');
      bindVid(vid);
      applyCS();
      return;
    }
    wrap=document.createElement('div');
    wrap.className='ii-cs-row';
    fig=document.createElement('figure');
    fig.className='ii-cs';
    fig.setAttribute('tabindex','0');
    fig.setAttribute('role','img');
    fig.setAttribute('aria-label','Colour Study in motion');
    fig.innerHTML=
      '<div class="ii-cs-frame">'+
        '<video class="ii-cs-vid" muted loop autoplay playsinline webkit-playsinline preload="auto" disablepictureinpicture controlslist="nodownload nofullscreen noremoteplayback noplaybackrate novolume"></video>'+
      '</div>'+
      '<figcaption class="ii-cs-lab">Colour Study in motion</figcaption>';
    vid=fig.querySelector('video');
    vid.setAttribute('muted','');
    vid.muted=true;vid.defaultMuted=true;vid.loop=true;vid.playsInline=true;
    vid.setAttribute('src',SRC);
    stage.parentNode.insertBefore(wrap,stage);
    wrap.appendChild(fig);
    wrap.appendChild(stage);
    ['click','pointerdown','pointerup','dblclick'].forEach(function(ev){
      fig.addEventListener(ev,stopNav,true);
    });
    fig.addEventListener('keydown',function(e){
      if(e.key==='Enter'||e.key===' ')stopNav(e);
    });
    bindVid(vid);
    applyCS();
  }

  function applyCS(){
    installDefaults();
    var on=isOn(), sz=sizePx();
    de.classList.toggle('ii-cs-off',!on);
    de.style.setProperty('--ii-cs-size',sz+'px');
    if(fig)fig.hidden=!on;
    if(vid){
      if(on){
        if(vid.getAttribute('src')!==SRC)vid.setAttribute('src',SRC);
        vid.preload='auto';
        rescue();
        if(plateCur()){var pr=vid.play();if(pr&&pr.catch)pr.catch(function(){})}
      }else if(!vid.paused){
        try{vid.pause()}catch(e){}
      }
    }
    paintTune();
  }

  function tuneHTML(){
    var on=isOn(), sz=sizePx();
    return '<summary><span>colour study</span><button type="button" class="tune-sec-reset" data-ii-csreset>reset</button></summary>'+
      '<div class="tune-sec-b">'+
        '<div class="abc"><i class="tg" data-g="iics"></i><span>colour study</span>'+
          '<button type="button" data-iics="0"'+(on?'':' class="on"')+' aria-pressed="'+(!on)+'">off</button>'+
          '<button type="button" data-iics="1"'+(on?' class="on"':'')+' aria-pressed="'+on+'">on</button></div>'+
        '<label class="ii-cs-rowctl"><i class="tg" data-g="iicsize"></i><span class="tl">size</span>'+
          '<input type="range" data-k="iicsize" min="'+SIZE_MIN+'" max="'+SIZE_MAX+'" step="10" value="'+sz+'"><output>'+sz+'</output></label>'+
        '<p class="tune-sub">sits beside safelightii at album-art size, in motion. it is not a work of its own. size is capped at the Lost in Time cover, 640px.</p>'+
      '</div>';
  }
  function paintTune(){
    var on=isOn(), sz=sizePx();
    $$('#ii-cs-tune, #ii-cs-study').forEach(function(box){
      $$('[data-iics]',box).forEach(function(b){
        var v=b.getAttribute('data-iics')==='1';
        b.classList.toggle('on',v===on);
        b.setAttribute('aria-pressed',String(v===on));
      });
      $$('input[data-k="iicsize"]',box).forEach(function(i){
        if(document.activeElement!==i)i.value=sz;
        var out=i.nextElementSibling,sv=String(sz);if(out&&out.tagName==='OUTPUT'&&out.textContent!==sv)out.textContent=sv;
      });
    });
  }
  function injectTune(root){
    if(!root)return;
    var existing=root.querySelector('#ii-cs-tune');
    if(existing)return;
    var body=root.querySelector('.tune-body')||root;
    var box=document.createElement('details');
    box.id='ii-cs-tune';box.className='tune-sec ii-cs-tune sec-cs';
    box.innerHTML=tuneHTML();
    body.appendChild(box);
    paintTune();
  }
  function injectStudy(){
    var P=$('#pistudy');if(!P)return;
    if(P.querySelector('#ii-cs-study'))return;
    var box=document.createElement('div');box.id='ii-cs-study';box.className='ii-cs-tune';
    box.innerHTML=tuneHTML();
    var col=P.querySelector('.pib');
    var foot=P.querySelector('.pif');
    if(col)col.appendChild(box);
    else if(foot)P.insertBefore(box,foot);
    else P.appendChild(box);
    paintTune();
  }
  function paintChrome(){injectTune($('#tune'));injectStudy();paintTune()}

  function hookSetTune(){
    if(!window.GJ12||!GJ12.setTune||GJ12.setTune._iics)return;
    var orig=GJ12.setTune;
    GJ12.setTune=function(k,v){
      var r=orig.apply(this,arguments);
      if(k==='iics'||k==='iicsize')applyCS();
      return r;
    };
    GJ12.setTune._iics=1;
  }
  function hookAutoplay(){
    if(!window.GJ12||!GJ12.autoplay||GJ12.autoplay._iics)return;
    var orig=GJ12.autoplay;
    GJ12.autoplay=function(){
      var r=orig.apply(this,arguments);
      rescue();
      return r;
    };
    GJ12.autoplay._iics=1;
  }

  document.addEventListener('click',function(e){
    var t=e.target&&e.target.closest&&e.target.closest('#tune [data-iics],#pistudy [data-iics],#tune [data-ii-csreset],#pistudy [data-ii-csreset]');
    if(!t)return;
    if(t.hasAttribute('data-ii-csreset')){
      e.preventDefault();e.stopPropagation();
      tset('iics',DEF_ON);tset('iicsize',DEF_SIZE);applyCS();return;
    }
    if(t.hasAttribute('data-iics')){
      e.preventDefault();e.stopPropagation();
      tset('iics',t.getAttribute('data-iics')==='1'?1:0);applyCS();
    }
  },true);
  document.addEventListener('input',function(e){
    var t=e.target;
    if(!t||t.getAttribute('data-k')!=='iicsize')return;
    if(!(t.closest&&(t.closest('#tune')||t.closest('#pistudy')||t.closest('.ii-cs-tune'))))return;
    var n=clamp(t.value,SIZE_MIN,SIZE_MAX);
    tset('iicsize',n);applyCS();
  });

  document.addEventListener('visibilitychange',function(){
    if(document.hidden)return;
    rescue();
  });

  var moPlate=null;
  function watchPlate(){
    var p=$('#photo-lab');if(!p||p._iicsObs)return;
    p._iicsObs=1;
    try{
      moPlate=new MutationObserver(function(){if(isOn())rescue()});
      moPlate.observe(p,{attributes:true,attributeFilter:['class']});
    }catch(e){}
  }

  var keepT=0;
  function keep(){
    hookSetTune();hookAutoplay();
    if(isOn())rescue();
    if(!keepT)keepT=setInterval(function(){if(wantPlay())rescue()},800);
  }

  function boot(){
    installDefaults();
    hookSetTune();
    mount();
    paintChrome();
    watchPlate();
    hookAutoplay();
    keep();
    try{
      var ob=new MutationObserver(function(){injectTune($('#tune'));injectStudy();hookSetTune();hookAutoplay()});
      ob.observe(document.body,{childList:true,subtree:true});
    }catch(e){}
    addEventListener('hashchange',function(){applyCS()});
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);
  else boot();

  window.GJICS={on:isOn,size:sizePx,apply:applyCS};
})();
