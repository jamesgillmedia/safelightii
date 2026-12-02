/* screen-space orb spacing for the constellation room.
   After each projection, overlapping orbs are pushed apart along the line
   between their centres so they work around one another instead of covering.
   Nearer (bigger) orbs move less; the Spirit Eye stays put. The push is eased
   and leftover offset relaxes back when there is room, so nothing jumps.
   Drop lines and threads follow the displaced positions. The chain's zigzag
   and depth are left alone — this does not re-layout the sky.
   Cutout and cup-mask orbs use their visible footprint, not the full square.
   Tune: orb spacing on/off, spacing margin, spacing push, spacing ease,
   near-orb weight (saved in this browser). ?iispace=0 also turns it off. */
(function(){
  'use strict';
  var G=window.GJ12=window.GJ12||{};
  var ITERS=6,CAP=.22,CUT=1.22,CUP_SRC='media/orbs/cut/mask-cup.png';
  var DEF={iispace:1,iimargin:10,iipush:1,iiease:.22,iiweight:1};
  var FP={},PEND={};

  function tun(k,d){
    var t=G.tune,D=G.DEFAULTS,v;
    if(t&&t[k]!=null&&t[k]!=='')v=t[k];
    else if(D&&D[k]!=null)v=D[k];
    else v=(d!=null?d:DEF[k]);
    v=+v;return isNaN(v)?(d!=null?d:DEF[k]||0):v;
  }
  function clamp(n,a,b){return n<a?a:n>b?b:n}
  function on(){
    if(/(?:^|[?&])iispace=0(?:&|$)/.test(location.search||''))return false;
    return tun('iispace',1)!==0;
  }

  function measure(key,src){
    if(!src||FP[key]||PEND[key])return;
    PEND[key]=1;
    var im=new Image();
    im.onload=function(){
      try{
        var S=48,c=document.createElement('canvas');c.width=S;c.height=S;
        var g=c.getContext('2d');g.drawImage(im,0,0,S,S);
        var d=g.getImageData(0,0,S,S).data,x,y,a,minx=S,miny=S,maxx=-1,maxy=-1,maxr=0,cx=S/2,cy=S/2,i;
        for(y=0;y<S;y++)for(x=0;x<S;x++){
          a=d[(y*S+x)*4+3];
          if(a>24){
            if(x<minx)minx=x;if(x>maxx)maxx=x;if(y<miny)miny=y;if(y>maxy)maxy=y;
            i=Math.hypot(x+.5-cx,y+.5-cy);if(i>maxr)maxr=i;
          }
        }
        if(maxx<0)FP[key]={rf:.9,hx:.45,hy:.45};
        else FP[key]={rf:Math.max(.55,Math.min(1,maxr/(S/2))),hx:Math.max(.28,(maxx-minx+1)/(2*S)),hy:Math.max(.28,(maxy-miny+1)/(2*S))};
      }catch(e){FP[key]={rf:.9,hx:.45,hy:.45}}
      PEND[key]=0;
    };
    im.onerror=function(){FP[key]={rf:.9,hx:.45,hy:.45};PEND[key]=0};
    im.src=src;
  }

  function kindOf(a){
    if(!a)return 'circle';
    if(a.classList.contains('eye'))return 'eye';
    if(a.classList.contains('is-cut'))return 'cut';
    if(a.classList.contains('is-cupmask'))return 'cup';
    return 'circle';
  }

  function foot(o){
    var a=o&&o.a,k=a&&a.getAttribute('data-k'),kind=kindOf(a),src,im;
    if(kind==='cup'){measure('__cup__',CUP_SRC);return FP['__cup__']||{rf:.9,hx:.45,hy:.45}}
    if(kind==='cut'&&k){
      im=a.querySelector('img.orb,img');
      src=(im&&(im.currentSrc||im.getAttribute('src')))||('media/orbs/cut/'+k+'.png');
      measure(k,src);
      return FP[k]||{rf:.92,hx:.45,hy:.45};
    }
    return {rf:1,hx:.5,hy:.5};
  }

  function sizeOf(o){
    var a=o&&o.a,kind=kindOf(a),os,es;
    if(kind==='eye'){
      es=64;
      try{if(a)es=parseFloat(getComputedStyle(a).width)||es}catch(e){}
      return es;
    }
    os=(o._osE!=null&&o._osE>1)?o._osE:(o._w||0);
    if(os<8)os=52;
    if(kind==='cut'||kind==='cup')os=os*CUT;
    return os;
  }

  /* visible radius: circumradius of the opaque footprint, as a fraction of the drawn size */
  function rad(fp,disp){
    return (disp/2)*Math.max(.55,fp&&fp.rf?fp.rf:.9);
  }

  function apply(N,P,opt){
    opt=opt||{};
    var n=N&&N.length||0,W=opt.W||(typeof innerWidth==='number'?innerWidth:400);
    var margin=clamp(tun('iimargin',10),0,32);
    var push=clamp(tun('iipush',1),0,2);
    var ease=clamp(tun('iiease',.22),.04,.6);
    var weight=clamp(tun('iiweight',1),0,2);
    var i,j,o,restX=[],restY=[],k,kind,shown=[],dx,dy,dist,need,nx,ny,ov,mA,mB,sum,cap,tl,tx,ty,fp,disp,rSoft,maxNeed=0;
    if(!n||!P||P.length<n)return;
    if(!on()||push<=0){
      for(i=0;i<n;i++){
        o=N[i];if(!o||!P[i])continue;
        if(o._iiSx)o._iiSx*=(1-ease);if(o._iiSy)o._iiSy*=(1-ease);
        if(Math.hypot(o._iiSx||0,o._iiSy||0)<.2){o._iiSx=0;o._iiSy=0;continue}
        P[i][0]+=(o._iiSx||0);P[i][1]+=(o._iiSy||0);
      }
      return;
    }
    for(i=0;i<n;i++){
      o=N[i];
      if(!o||!o.a||!P[i])continue;
      k=o.a.getAttribute('data-k');
      if(!k)continue;
      if(o.a.hidden||o.a.getAttribute('aria-hidden')==='true')continue;
      kind=kindOf(o.a);
      fp=foot(o);disp=sizeOf(o);rSoft=rad(fp,disp);
      if(rSoft>maxNeed)maxNeed=rSoft;
      restX[i]=P[i][0]+(o._odx||0);
      restY[i]=P[i][1]+(o._ody||0);
      shown.push({i:i,o:o,eye:kind==='eye',r:rSoft,x:restX[i],y:restY[i]});
    }
    maxNeed=maxNeed*2+margin+4;
    for(k=0;k<ITERS;k++){
      shown.sort(function(a,b){return a.x-b.x});
      for(i=0;i<shown.length;i++){
        for(j=i+1;j<shown.length;j++){
          dx=shown[j].x-shown[i].x;
          if(dx>maxNeed)break;
          dy=shown[j].y-shown[i].y;
          dist=Math.hypot(dx,dy);
          need=shown[i].r+shown[j].r+margin;
          if(dist>=need)continue;
          if(dist<.001){dx=1;dy=0;dist=1}
          nx=dx/dist;ny=dy/dist;
          ov=(need-dist)*push;
          mA=shown[i].eye?0:1/Math.pow(Math.max(12,shown[i].r),weight);
          mB=shown[j].eye?0:1/Math.pow(Math.max(12,shown[j].r),weight);
          sum=mA+mB;if(sum<=0)continue;
          shown[i].x-=nx*ov*(mA/sum);
          shown[i].y-=ny*ov*(mA/sum);
          shown[j].x+=nx*ov*(mB/sum);
          shown[j].y+=ny*ov*(mB/sum);
        }
      }
    }
    cap=Math.min(140,W*CAP);
    for(i=0;i<shown.length;i++){
      o=shown[i].o;
      tx=shown[i].x-restX[shown[i].i];
      ty=shown[i].y-restY[shown[i].i];
      tl=Math.hypot(tx,ty);
      if(tl>cap){tx*=cap/tl;ty*=cap/tl}
      o._iiSx=(o._iiSx||0)+(tx-(o._iiSx||0))*ease;
      o._iiSy=(o._iiSy||0)+(ty-(o._iiSy||0))*ease;
      if(Math.hypot(o._iiSx,o._iiSy)<.15){o._iiSx=0;o._iiSy=0}
      P[shown[i].i][0]+=o._iiSx;
      P[shown[i].i][1]+=o._iiSy;
    }
  }

  measure('__cup__',CUP_SRC);
  G.iiSpace={apply:apply,on:on};
})();
