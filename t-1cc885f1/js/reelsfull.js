/* Full-screen video immersion for CKS work-example clips.
   Ports the film/reel player's full-bleed feel (muted autoplay, playsinline, dark plate,
   first-frame cut-in) into this CKS build. CSS takeover — not the browser Fullscreen API.
   Highest-quality file already in the build is used as-is; nothing is re-encoded. */
(function(){
'use strict';

/* Best file already in this build, by work.
   The 360 rim file stays on disk and is omitted from this list.
   OWTD order: excerpt, fire loop, snow trees, wood chop.
   colour-field lists the mp4 first, then the HEVC .mov so we can see if it plays.
   photo-lab p60-p67 are in this private localhost reel only, to match the 20-clip count; not for publish. */
var BEST={
  cup:[
    {src:'media/clips/cup-joio.mp4',poster:'media/clips/cup-joio.jpg',w:720,h:1280,silent:false,loop:true},
    {src:'media/av/cup-rim-720.mp4',poster:'media/orbs/cup-rim.jpg',w:728,h:720,silent:false,loop:true},
    {src:'media/clips/rim-clip.mp4',poster:'media/clips/rim-clip.jpg',w:540,h:960,silent:false,loop:true}
  ],
  paddle:[
    {src:'media/clips/paddle-clip-3542.mp4',poster:'media/clips/paddle-clip-3542.jpg',w:960,h:1280,silent:false,loop:true},
    {src:'media/clips/paddle-clip-3489.mp4',poster:'media/clips/paddle-clip-3489.jpg',w:720,h:960,silent:false,loop:true}
  ],
  'weird-kid':[{src:'media/weird-kid/clips/wk-horse-rears.mp4',poster:'media/weird-kid/stills/wk-hobby-horse-sunset.jpg',w:1280,h:674,silent:true,loop:true}],
  owtd:[
    {src:'media/av/one-with-the-devil-excerpt.mp4',poster:'media/owtd/poster.jpg',w:1280,h:720,silent:false,loop:false},
    {src:'media/orbs/owtd-loop.mp4',poster:'media/orbs/owtd.jpg',w:544,h:544,silent:true,loop:true},
    {src:'media/av/owtd-snow-trees.mp4',poster:'media/owtd/poster.jpg',w:1280,h:720,silent:false,loop:false},
    {src:'media/av/owtd-wood-chop.mp4',poster:'media/owtd/poster.jpg',w:1280,h:720,silent:false,loop:false}
  ],
  'colour-field':[
    {src:'media/av/untitled-colour-field.mp4',poster:'media/photos/colour-field-poster.jpg',w:720,h:1280,silent:false,loop:true},
    {src:'media/av/untitled-colour-field.mov',poster:'media/photos/colour-field-poster.jpg',w:720,h:1280,silent:false,loop:true}
  ],
  'photo-lab':[
    {src:'photo-lab/media/clips/p60.mp4',poster:'photo-lab/media/th/p60.webp',w:608,h:1080,silent:true,loop:true},
    {src:'photo-lab/media/clips/p61.mp4',poster:'photo-lab/media/th/p61.webp',w:1080,h:608,silent:true,loop:true},
    {src:'photo-lab/media/clips/p62.mp4',poster:'photo-lab/media/th/p62.webp',w:608,h:1080,silent:true,loop:true},
    {src:'photo-lab/media/clips/p63.mp4',poster:'photo-lab/media/th/p63.webp',w:608,h:1080,silent:true,loop:true},
    {src:'photo-lab/media/clips/p64.mp4',poster:'photo-lab/media/th/p64.webp',w:608,h:1080,silent:true,loop:true},
    {src:'photo-lab/media/clips/p65.mp4',poster:'photo-lab/media/th/p65.webp',w:608,h:1080,silent:true,loop:true},
    {src:'photo-lab/media/clips/p66.mp4',poster:'photo-lab/media/th/p66.webp',w:608,h:1080,silent:true,loop:true},
    {src:'photo-lab/media/clips/p67.mp4',poster:'photo-lab/media/th/p67.webp',w:608,h:1080,silent:true,loop:true}
  ]
};

var LS={get:function(k){try{return localStorage.getItem(k)}catch(e){return null}},set:function(k,v){try{localStorage.setItem(k,v)}catch(e){}}};
var root,vid,poster,viz,ui,titleEl,btnBack,btnSound,btnViz,btnFit,btnPrev,btnNext;
function reelsFromTune(){
    var f,z;
    try{if(window.GJ12&&GJ12.val){f=GJ12.val('reelsfit');z=GJ12.val('reelsviz')}}catch(e){}
    if(f!=null&&f!=='')st.fill=!(+f===0);
    if(z!=null&&z!=='')st.viz=+z===1;
    try{LS.set('gj.cks.reels.fit',st.fill?'fill':'fit');LS.set('gj.cks.reels.viz',st.viz?'1':'0')}catch(e){}
    if(root){if(typeof paintFit==='function')paintFit();if(typeof paintViz==='function')paintViz()}
  }
  var st={on:false,id:null,i:0,fill:LS.get('gj.cks.reels.fit')!=='fit',viz:LS.get('gj.cks.reels.viz')==='1',unsound:false,saved:null,lastTap:0};
  try{if(window.GJ12&&GJ12.val){var _f=GJ12.val('reelsfit'),_z=GJ12.val('reelsviz');if(_f!=null&&_f!=='')st.fill=!(+_f===0);if(_z!=null&&_z!=='')st.viz=+_z===1}}catch(e){}
var ac=null,an=null,srcNode=null,fbin=null,raf=0,hooked=null;

function $(s,r){return (r||document).querySelector(s)}
function $$(s,r){return [].slice.call((r||document).querySelectorAll(s))}
function clips(id){return BEST[id]||[]}
function has(id){return clips(id).length>0}
function plateTitle(id){var p=document.getElementById(id);var h=p&&p.querySelector('h2');return h?h.textContent.replace(/\s+/g,' ').trim():id}

function mount(){
  if(root)return;
  root=document.createElement('div');
  root.id='reels';
  root.setAttribute('role','dialog');
  root.setAttribute('aria-label','full screen video');
  root.innerHTML=
    '<div class="rf-plate">'+
      '<img class="rf-poster" alt="" draggable="false">'+
      '<video class="rf-v" playsinline webkit-playsinline disablepictureinpicture controlslist="nodownload nofullscreen noremoteplayback noplaybackrate"></video>'+
      '<canvas class="rf-viz" aria-hidden="true"></canvas>'+
    '</div>'+
    '<div class="rf-ui">'+
      '<button type="button" class="rf-back" aria-label="back">‹</button>'+
      '<button type="button" class="rf-sound" aria-label="sound">sound</button>'+
      '<button type="button" class="rf-vizbtn" aria-label="visualizer" aria-pressed="false">viz</button>'+
      '<button type="button" class="rf-fit" aria-label="fill or fit">fill</button>'+
      '<button type="button" class="rf-prev" aria-label="previous">‹</button>'+
      '<button type="button" class="rf-next" aria-label="next">›</button>'+
      '<div class="rf-title"></div>'+
    '</div>';
  document.body.appendChild(root);
  vid=$('video.rf-v',root);poster=$('img.rf-poster',root);viz=$('canvas.rf-viz',root);
  titleEl=$('.rf-title',root);
  btnBack=$('.rf-back',root);btnSound=$('.rf-sound',root);btnViz=$('.rf-vizbtn',root);
  btnFit=$('.rf-fit',root);btnPrev=$('.rf-prev',root);btnNext=$('.rf-next',root);
  vid.setAttribute('playsinline','');vid.setAttribute('webkit-playsinline','');
  try{vid.playsInline=true}catch(e){}
  vid.addEventListener('loadeddata',onFrame);
  vid.addEventListener('playing',onFrame);
  vid.addEventListener('error',function(){/* stay on the poster; no white flash */});
  btnBack.addEventListener('click',function(e){e.preventDefault();e.stopPropagation();close()});
  btnSound.addEventListener('click',function(e){e.preventDefault();e.stopPropagation();toggleSound()});
  btnViz.addEventListener('click',function(e){e.preventDefault();e.stopPropagation();toggleViz()});
  btnFit.addEventListener('click',function(e){e.preventDefault();e.stopPropagation();toggleFit()});
  btnPrev.addEventListener('click',function(e){e.preventDefault();e.stopPropagation();step(-1)});
  btnNext.addEventListener('click',function(e){e.preventDefault();e.stopPropagation();step(1)});
  root.addEventListener('pointerup',onPointerUp);
  document.addEventListener('keydown',function(e){
    if(!st.on)return;
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();return}
    if(e.key==='ArrowLeft'){e.preventDefault();step(-1)}
    if(e.key==='ArrowRight'){e.preventDefault();step(1)}
    if(e.key===' '){e.preventDefault();if(vid.paused)vid.play().catch(function(){});else vid.pause()}
  },true);
  pinch(root,function(sc,done){
    if(!st.on)return;
    if(done&&sc<0.85)close();
  });
  paintFit();paintViz();
}

function onFrame(){
  if(vid.readyState>=2){root.classList.add('is-live')}
}

function paintFit(){
  root.classList.toggle('is-fill',st.fill);
  root.classList.toggle('is-fit',!st.fill);
  btnFit.textContent=st.fill?'fill':'fit';
  btnFit.setAttribute('aria-pressed',st.fill?'true':'false');
}
function paintViz(){
  root.classList.toggle('viz-on',!!st.viz);
  btnViz.setAttribute('aria-pressed',st.viz?'true':'false');
  if(st.viz)startViz();else stopViz();
}
function toggleFit(){st.fill=!st.fill;LS.set('gj.cks.reels.fit',st.fill?'fill':'fit');paintFit()}
function toggleViz(){st.viz=!st.viz;LS.set('gj.cks.reels.viz',st.viz?'1':'0');paintViz()}
function toggleSound(){
  var c=clips(st.id)[st.i];if(!c||c.silent)return;
  st.unsound=!st.unsound;
  vid.muted=!st.unsound;vid.defaultMuted=!st.unsound;
  if(st.unsound)vid.removeAttribute('muted');else vid.setAttribute('muted','');
  btnSound.textContent=st.unsound?'on':'sound';
  btnSound.setAttribute('aria-pressed',st.unsound?'true':'false');
  if(st.unsound)resumeAc();
  if(st.viz&&st.unsound)startViz();
}

function load(i){
  var list=clips(st.id);if(!list.length)return;
  i=(i%list.length+list.length)%list.length;st.i=i;
  var c=list[i];
  root.classList.toggle('one-clip',list.length<2);
  root.classList.toggle('is-silent',!!c.silent);
  root.classList.remove('is-live');
  poster.src=c.poster||'';poster.alt='';
  try{vid.pause()}catch(e){}
  vid.loop=!!c.loop;
  vid.muted=true;vid.defaultMuted=true;vid.setAttribute('muted','');
  st.unsound=false;btnSound.textContent='sound';btnSound.setAttribute('aria-pressed','false');
  if(c.silent){vid.setAttribute('data-silent','1')}else vid.removeAttribute('data-silent');
  vid.preload='auto';
  vid.src=c.src;
  try{vid.load()}catch(e){}
  var p=vid.play();if(p&&p.catch)p.catch(function(){});
  titleEl.textContent=plateTitle(st.id);
  if(st.viz)startViz();
}

function step(d){var list=clips(st.id);if(list.length<2)return;load(st.i+d)}

function saveHere(id){
  var de=document.documentElement;
  st.saved={
    id:id,
    y:de.scrollTop||window.scrollY||0,
    hash:location.hash,
    inClass:de.classList.contains('in')
  };
}

function restore(){
  var s=st.saved;if(!s)return;
  var de=document.documentElement;
  if(s.id&&window.GJ12&&GJ12.gotoPlate){
    try{GJ12.gotoPlate(s.id)}catch(e){}
  }else if(s.id){
    var p=document.getElementById(s.id);
    if(p){de.style.scrollBehavior='auto';p.scrollIntoView();de.style.scrollBehavior=''}
  }
  requestAnimationFrame(function(){
    de.scrollTop=s.y;window.scrollTo(0,s.y);
  });
}

function open(id,i){
  if(!has(id))return false;
  mount();
  if(st.on&&st.id===id){if(i!=null&&i!==st.i)load(i);return true}
  saveHere(id);
  st.on=true;st.id=id;st.i=i||0;
  document.body.style.overflow='hidden';
  document.documentElement.style.scrollSnapType='none';
  root.classList.add('on');
  document.querySelectorAll('video').forEach(function(v){if(v!==vid){try{v.pause()}catch(e){}}});
  load(st.i);
  try{history.pushState({reels:1},'')}catch(e){}
  if(window.GJ12)GJ12._reelsOn=true;
  return true;
}

function close(){
  if(!st.on)return;
  st.on=false;
  try{vid.pause()}catch(e){}
  stopViz();
  root.classList.remove('on','is-live');
  document.body.style.overflow='';
  document.documentElement.style.scrollSnapType='';
  if(window.GJ12)GJ12._reelsOn=false;
  try{if(history.state&&history.state.reels)history.replaceState(null,'')}catch(e){}
  restore();
}

function onPointerUp(e){
  if(!st.on)return;
  if(e.target&&e.target.closest&&e.target.closest('button'))return;
  var now=Date.now();
  if(now-st.lastTap<320){st.lastTap=0;close();return}
  st.lastTap=now;
}

/* two-finger pinch + ctrl-wheel, same idea as the site pinch */
function pinch(el,cb){
  var P={},d0=0,sc=1,on=0,last=0,src='',ws=1;
  function end(scale){if(!on)return;on=0;var now=Date.now();if(now-last<120)return;last=now;cb(scale,true)}
  el.addEventListener('pointerdown',function(e){if(e.pointerType==='mouse')return;P[e.pointerId]=[e.clientX,e.clientY];var k=Object.keys(P);if(k.length===2){src='ptr';d0=Math.hypot(P[k[0]][0]-P[k[1]][0],P[k[0]][1]-P[k[1]][1])||1;sc=1;on=1}});
  el.addEventListener('pointermove',function(e){if(!P[e.pointerId]||src!=='ptr'||!on)return;P[e.pointerId]=[e.clientX,e.clientY];var k=Object.keys(P);if(k.length<2)return;var d=Math.hypot(P[k[0]][0]-P[k[1]][0],P[k[0]][1]-P[k[1]][1]);sc=d/(d0||1);cb(sc,false)});
  function up(e){if(!P[e.pointerId])return;delete P[e.pointerId];var n=Object.keys(P).length;if(on&&src==='ptr'&&n<2)end(sc);if(!n&&src==='ptr')src=''}
  addEventListener('pointerup',up);addEventListener('pointercancel',up);
  el.addEventListener('wheel',function(e){if(!e.ctrlKey)return;e.preventDefault();ws*=Math.exp(-e.deltaY*.01);cb(ws,false);clearTimeout(el._wt);el._wt=setTimeout(function(){var v=ws;ws=1;cb(v,true)},220)},{passive:false});
}

/* Lost Coffee visualizer (sky-player inside view, reduced): a web of stars over the picture.
   Off by default. Uses the video's audio when sound is on, or the Lost in Time player if it is playing. */
function audioEl(){
  if(st.unsound&&vid&&!vid.muted)return vid;
  var lit=document.getElementById('lit-audio');
  if(lit&&!lit.paused)return lit;
  return vid;
}
var srcMap=typeof WeakMap==='function'?new WeakMap():null;
function resumeAc(){
  if(ac&&ac.state!=='running'){try{var p=ac.resume();if(p&&p.catch)p.catch(function(){})}catch(e){}}
}
function getSource(el){
  var node=srcMap?srcMap.get(el):el._rfSrcNode;
  if(node)return node;
  node=ac.createMediaElementSource(el);
  if(srcMap)srcMap.set(el,node);else el._rfSrcNode=node;
  el.addEventListener('play',resumeAc);
  return node;
}
function startViz(){
  if(!st.viz||!st.on)return;
  var el=audioEl();
  try{
    if(!ac)ac=new (window.AudioContext||window.webkitAudioContext)();
    resumeAc();
    if(el&&hooked!==el){
      try{
        if(!an){an=ac.createAnalyser();an.fftSize=1024;an.smoothingTimeConstant=.78;an.connect(ac.destination);fbin=new Uint8Array(an.frequencyBinCount)}
        if(srcNode){try{srcNode.disconnect();srcNode.connect(ac.destination)}catch(e){}}
        var nextNode=getSource(el);
        try{nextNode.disconnect()}catch(e){}
        nextNode.connect(an);
        srcNode=nextNode;
        hooked=el;
      }catch(err){/* already hooked elsewhere; draw a quiet field */}
    }
  }catch(e){}
  if(!raf)raf=requestAnimationFrame(drawViz);
}
function stopViz(){
  if(raf){cancelAnimationFrame(raf);raf=0}
  var c=viz&&viz.getContext('2d');if(c){c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,viz.width,viz.height)}
}
function drawViz(t){
  raf=0;if(!st.viz||!st.on)return;
  var dpr=Math.min(2,window.devicePixelRatio||1),W=innerWidth,H=innerHeight;
  if(viz.width!==W*dpr||viz.height!==H*dpr){viz.width=W*dpr;viz.height=H*dpr;viz.style.width=W+'px';viz.style.height=H+'px'}
  var g=viz.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,W,H);
  var bass=0,mid=0,n=0;
  if(an&&fbin){an.getByteFrequencyData(fbin);for(var i=0;i<12;i++)bass+=fbin[i];bass/=(12*255);for(i=12;i<48;i++)mid+=fbin[i];mid/=(36*255);n=1}
  var cx=W/2,cy=H/2,R=Math.min(W,H)*(.22+.08*bass);
  g.strokeStyle='rgba(232,228,220,'+(n?.28+.35*mid:.16)+')';g.lineWidth=.7;
  var rings=4,stars=36,j,k,a,r;
  for(j=1;j<=rings;j++){
    g.beginPath();g.arc(cx,cy,R*(j/rings)*(1+.06*Math.sin(t/700+j)),0,6.283);g.stroke();
  }
  g.fillStyle='rgba(250,248,242,'+(n?.55+.4*bass:.32)+')';
  for(k=0;k<stars;k++){
    a=k/stars*6.283+t/4000;r=R*(.35+(k%rings)/rings)* (1+.1*bass);
    g.beginPath();g.arc(cx+Math.cos(a)*r,cy+Math.sin(a)*r,1.2+2.2*bass,0,6.283);g.fill();
  }
  raf=requestAnimationFrame(drawViz);
}

function enterButtons(){
  $$('.plate').forEach(function(p){
    if(!has(p.id))return;
    p.classList.add('has-reels');
    if(p.querySelector('.rf-enter'))return;
    var stg=p.querySelector('.stage')||p;
    var b=document.createElement('button');
    b.type='button';b.className='rf-enter';b.setAttribute('aria-label','full screen video');b.textContent='▣';
    b.addEventListener('click',function(e){e.preventDefault();e.stopPropagation();open(p.id,0)});
    stg.appendChild(b);
    pinch(p,function(sc,done){
      if(!done)return;
      if(root&&root.classList.contains('on'))return;
      if(!document.documentElement.classList.contains('in'))return;
      if(document.getElementById('full')&&document.getElementById('full').classList.contains('on'))return;
      if(document.getElementById('lb')&&document.getElementById('lb').classList.contains('on'))return;
      if(sc>1.18)open(p.id,0);
    });
  });
}

function hookWallAndAll(){
  /* from a board (#wall) or every-piece (#all), a second deeper pinch on a video work opens the player after the place is up */
}

addEventListener('popstate',function(){if(st.on)close()});

function boot(){
  mount();
  enterButtons();
  window.GJ12=window.GJ12||{};
  GJ12.reelsFromTune=reelsFromTune;GJ12.reels={open:open,close:close,has:has,fromTune:reelsFromTune,clips:function(id){return clips(id).slice()},all:function(){var a=[],k;for(k in BEST)a=a.concat(BEST[k]);return a},state:function(){return {on:st.on,id:st.id,i:st.i,fill:st.fill,viz:st.viz,muted:!!(vid&&vid.muted),w:vid&&vid.videoWidth,h:vid&&vid.videoHeight,src:vid&&vid.currentSrc,err:vid&&vid.error&&vid.error.code}}};
}

if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);
else boot();
})();
