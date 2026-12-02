/* grab-to-front for the constellation room.
   When you start a drag from an area of the sky, the nearest orb in screen
   space comes to the front — z-order and a little visual depth — so the one
   you are reaching for is never hidden behind others. It eases forward,
   holds after you let go, then eases back. Works alongside ii-space.
   Tune: orb front on/off, grab radius, front ease, front hold.
   ?iifront=0 turns it off. */
(function(){
  'use strict';
  var G=window.GJ12=window.GJ12||{};
  var DEF={iifront:1,iigrab:96,iifrontease:.18,iifronthold:.45};
  var DEPTH=.15,Z=22;
  var key=null,down=0,holdUntil=0,bound=0;

  function tun(k,d){
    var t=G.tune,D=G.DEFAULTS,v;
    if(G.val){v=G.val(k);if(v!=null&&v!==''){v=+v;return isNaN(v)?(d!=null?d:DEF[k]||0):v}}
    if(t&&t[k]!=null&&t[k]!=='')v=t[k];
    else if(D&&D[k]!=null)v=D[k];
    else v=(d!=null?d:DEF[k]);
    v=+v;return isNaN(v)?(d!=null?d:DEF[k]||0):v;
  }
  function clamp(n,a,b){return n<a?a:n>b?b:n}
  function on(){
    if(/(?:^|[?&])iifront=0(?:&|$)/.test(location.search||''))return false;
    return tun('iifront',1)!==0;
  }

  function room(){return document.getElementById('room')}
  function skip(){
    var de=document.documentElement;
    return !!(de.classList.contains('in')||de.classList.contains('pi-space'));
  }

  function nearest(N,x,y,rad){
    var el=room(),rr=el&&el.getBoundingClientRect(),best=null,bd=1e9,i,o,px,py,d,im,ib;
    if(!N||!N.length)return null;
    for(i=0;i<N.length;i++){
      o=N[i];
      if(!o||!o.a||o.a.hidden)continue;
      if(o._px!=null&&o._py!=null&&rr){px=o._px+rr.left;py=o._py+rr.top}
      else{
        im=o.a.querySelector('img.orb,img');
        ib=(im||o.a).getBoundingClientRect();
        px=ib.left+ib.width/2;py=ib.top+ib.height/2;
      }
      d=Math.hypot(x-px,y-py);
      if(d<bd){bd=d;best=o}
    }
    if(!best||bd>rad)return null;
    return best;
  }

  function ofKey(N,k){
    var i,o;
    if(!k||!N)return null;
    for(i=0;i<N.length;i++){o=N[i];if(o&&o.a&&o.a.getAttribute('data-k')===k)return o}
    return null;
  }

  function onDown(e){
    if(!on()||skip()||e.button>0)return;
    var el=room();if(!el||(e.target&&el!==e.target&&!el.contains(e.target)))return;
    var N=G._iiFrontN,rad=clamp(tun('iigrab',96),24,280),o=nearest(N,e.clientX,e.clientY,rad);
    if(!o||!o.a){return}
    key=o.a.getAttribute('data-k');
    down=1;holdUntil=0;
  }
  function onUp(){
    if(!down)return;
    down=0;
    holdUntil=performance.now()+clamp(tun('iifronthold',.45),0,3)*1000;
  }

  function bind(){
    var el=room();
    if(!el||bound)return;
    bound=1;
    el.addEventListener('pointerdown',onDown);
    el.addEventListener('pointerup',onUp);
    el.addEventListener('pointercancel',onUp);
    addEventListener('pointerup',onUp);
    addEventListener('pointercancel',onUp);
  }

  function apply(N){
    bind();
    G._iiFrontN=N;
    if(!N||!N.length)return;
    var ease=clamp(tun('iifrontease',.18),.04,.6),now=performance.now(),want=0,active=null,i,o,k,cur,t,lift,sc;
    if(on()&&!skip()){
      active=ofKey(N,key);
      if(active&&(down||now<holdUntil))want=1;
      else if(!down&&now>=holdUntil)key=null;
    }else{
      down=0;key=null;holdUntil=0;
    }
    for(i=0;i<N.length;i++){
      o=N[i];if(!o||!o.a)continue;
      k=o.a.getAttribute('data-k');
      cur=o._iiF||0;
      o._iiF=cur+( ((k===key?want:0)-cur)*ease );
      if(o._iiF<0.004){o._iiF=0;continue}
      lift=o._iiF;
      o.a.style.zIndex=String(Z);
      t=o.a.style.transform||'';
      sc=(1+DEPTH*lift).toFixed(3);
      if(t)o.a.style.transform=t+' scale('+sc+')';
    }
  }

  if(document.getElementById('room'))bind();
  else document.addEventListener('DOMContentLoaded',bind);
  G.iiFront={apply:apply,on:on};
})();
