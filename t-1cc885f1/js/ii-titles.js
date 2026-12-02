/* staggered title cards on the permanent impermanence top screen.
   Tied to scroll position on this screen: a first slight scroll reveals "permanent impermanence",
   a further scroll reveals the middle line, then "work examples". Scrolling back reverses the reveals.
   Middle line defaults to "Gill James work examples"; ?pi2=pi (or the small setting, or Tune) switches it to
   "Gill James permanent impermanence". Each line is editable in place, same pattern as
   "It can be activated or left to rest.", saved only in this browser (localStorage), never sent anywhere.
   Every tunable also lives in the Tune menu (scroll titles), auto-saved with the rest of these settings.
   Own file + css/ii-titles.css; two small hooks in index.html. */
(function(){
  'use strict';
  function start(){try{boot()}catch(e){try{window.__GJIIT_ERR=String((e&&e.stack)||e)}catch(x){}}}
  if(!document.body||!document.getElementById('pitop')){document.addEventListener('DOMContentLoaded',start);return}
  start();
  function boot(){
  if(window.GJIIT)return;
  var de=document.documentElement,sec=document.getElementById('pitop');
  if(!sec||!document.body)return;
  var KEY='gj.ii.titles',CAP=120,PT=null,userSet=false,raf=0,lastP=-1,PH=0;
  var DEF={
    t1:'permanent impermanence',t2work:'Gill James work examples',t2pi:'Gill James permanent impermanence',t3:'work examples',
    pi2:'work',on:1,s1:.03,s2:.22,s3:.42,fade:.08,end:.66
  };
  var NUMS=['s1','s2','s3','fade','end'];

  function load(){
    var s={t1:'',t2work:'',t2pi:'',t3:'',pi2:DEF.pi2,on:DEF.on,s1:DEF.s1,s2:DEF.s2,s3:DEF.s3,fade:DEF.fade,end:DEF.end};
    try{var r=JSON.parse(localStorage.getItem(KEY)||'');if(r&&typeof r==='object'){for(var k in r)if(Object.prototype.hasOwnProperty.call(r,k))s[k]=r[k]}}catch(e){}
    return s}
  function save(s){try{localStorage.setItem(KEY,JSON.stringify(s))}catch(e){}}
  function clip(v){return String(v||'').replace(/[\r\n\t]+/g,' ').slice(0,CAP)}
  function clamp(n,a,b,d){n=+n;if(isNaN(n))n=d;return Math.max(a,Math.min(b,n))}
  function whichPi2(s){
    if(!userSet){
      try{var q=new URLSearchParams(location.search).get('pi2');
        if(q!=null){q=String(q).toLowerCase();
          if(q==='pi'||q==='1'||q==='permanent'||q==='impermanence')return 'pi';
          return 'work'}}catch(e){}}
    return s&&s.pi2==='pi'?'pi':'work'}
  function isOn(s){s=s||load();return !(s.on===0||s.on==='0'||s.on===false)}
  /* derive fade windows from the Tune thresholds: each title fades in over `fade`, then yields to the next */
  function cfg(s){
    s=s||load();
    var f=clamp(s.fade,.02,.25,DEF.fade),a=clamp(s.s1,0,.9,DEF.s1),b=clamp(s.s2,0,.95,DEF.s2),c=clamp(s.s3,0,.98,DEF.s3),e=clamp(s.end,.2,1,DEF.end);
    if(b<a+f*.5)b=Math.min(.95,a+f);
    if(c<b+f*.5)c=Math.min(.98,b+f);
    if(e<c+f)e=Math.min(1,c+f);
    return {on:isOn(s)?1:0,pi2:whichPi2(s),fade:f,s1:a,s2:b,s3:c,end:e,win:{t1:[a,a+f,b,b+f],t2:[b,b+f,c,c+f],t3:[c,c+f,Math.max(c+f,e-f),e]}}}
  function baseFor(k,s){
    if(k==='t1')return DEF.t1;
    if(k==='t3')return DEF.t3;
    return whichPi2(s)==='pi'?DEF.t2pi:DEF.t2work}
  function storedFor(k,s){
    if(k==='t1')return s.t1;if(k==='t3')return s.t3;
    return whichPi2(s)==='pi'?s.t2pi:s.t2work}
  function showFor(k,s){var v=storedFor(k,s);return clip(v)||baseFor(k,s)}
  function putFor(k,v,s){
    v=clip(v);var b=baseFor(k,s);v=(v&&v!==b)?v:'';
    if(k==='t1')s.t1=v;else if(k==='t3')s.t3=v;else if(whichPi2(s)==='pi')s.t2pi=v;else s.t2work=v;
    save(s)}

  function sm(a,b,x){x=Math.max(0,Math.min(1,(x-a)/(b-a)));return x*x*(3-2*x)}
  function gate(p,w){return sm(w[0],w[1],p)*(1-sm(w[2],w[3],p))}
  function topH(){var G=window.GJPT;return (G&&G.top&&G.top())||sec.offsetHeight||innerHeight||1}
  function blocked(){return de.classList.contains('in')||de.classList.contains('pi-space')||!!document.querySelector('#full.on,#lb.on,#all.on,#wall.on,#subframe.on')}
  function plainOK(){if(PT!==null)return PT;var d=document.createElement('div');try{d.contentEditable='plaintext-only';PT=d.contentEditable==='plaintext-only'}catch(e){PT=false}return PT}
  function caretEnd(el){var s=getSelection(),r=document.createRange();r.selectNodeContents(el);r.collapse(false);s.removeAllRanges();s.addRange(r)}

  var root=document.createElement('div');root.id='ii-titles';root.setAttribute('aria-hidden','true');
  var cards={},lines={};
  function cardHTML(k,label){
    var c=document.createElement('div');c.className='ii-tcard';c.setAttribute('data-ii-t',k);
    var sp=document.createElement('span');sp.className='ii-tline';sp.setAttribute('data-ii-k',k);
    sp.tabIndex=-1;sp.setAttribute('role','textbox');sp.spellcheck=false;
    sp.setAttribute('aria-label',label+' — a line you can rewrite; press Enter to keep it, Escape to leave it');
    c.appendChild(sp);
    var rs=document.createElement('button');rs.type='button';rs.className='ii-treset';rs.hidden=true;
    rs.setAttribute('aria-label','back to the first line');rs.title='back to the first line';rs.textContent='↺';
    c.appendChild(rs);
    if(k==='t2'){
      var mid=document.createElement('div');mid.className='ii-tmid';mid.setAttribute('role','group');mid.setAttribute('aria-label','middle title');
      mid.innerHTML='<button type="button" data-ii-pi2="work">work examples</button><button type="button" data-ii-pi2="pi">permanent impermanence</button>';
      c.appendChild(mid)}
    root.appendChild(c);cards[k]=c;lines[k]=sp;return c}
  cardHTML('t1','permanent impermanence');
  cardHTML('t2','middle title');
  cardHTML('t3','work examples');
  document.body.appendChild(root);

  function paint(s){
    s=s||load();
    ['t1','t2','t3'].forEach(function(k){
      var el=lines[k],v=showFor(k,s),rs=el.parentNode.querySelector('.ii-treset');
      if(!el.hasAttribute('data-editing')&&el.textContent!==v)el.textContent=v;
      if(rs)rs.hidden=!(storedFor(k,s))});
    paintSwitch(s);paintTune(s)}
  function paintSwitch(s){
    s=s||load();var cur=whichPi2(s),on=isOn(s);
    [].forEach.call(document.querySelectorAll('[data-ii-pi2]'),function(b){
      b.classList.toggle('on',b.getAttribute('data-ii-pi2')===cur);
      b.setAttribute('aria-pressed',b.getAttribute('data-ii-pi2')===cur?'true':'false')});
    [].forEach.call(document.querySelectorAll('[data-ii-ton]'),function(b){
      b.classList.toggle('on',(b.getAttribute('data-ii-ton')==='1')===on);
      b.setAttribute('aria-pressed',((b.getAttribute('data-ii-ton')==='1')===on)?'true':'false')})}
  function setPi2(v){
    userSet=true;var s=load();s.pi2=(v==='pi'?'pi':'work');save(s);paint(s);tick()}
  function setOn(v){
    var s=load();s.on=v?1:0;save(s);paint(s);tick()}
  function setNum(k,v){
    if(NUMS.indexOf(k)<0)return;var s=load();s[k]=+v;save(s);paintTune(s);tick()}
  function resetTune(){
    var s=load();s.on=DEF.on;s.pi2=DEF.pi2;s.s1=DEF.s1;s.s2=DEF.s2;s.s3=DEF.s3;s.fade=DEF.fade;s.end=DEF.end;userSet=true;save(s);paint(s);tick()}

  function start(el){if(el.hasAttribute('data-editing'))return;el._old=el.textContent;el.setAttribute('data-editing','');el.contentEditable=plainOK()?'plaintext-only':'true';el.focus();caretEnd(el);tick()}
  function end(el){el.removeAttribute('contenteditable');el.removeAttribute('data-editing');try{getSelection().removeAllRanges()}catch(e){}paint();tick()}
  function commit(el){if(!el.hasAttribute('data-editing'))return;var k=el.getAttribute('data-ii-k'),s=load();putFor(k,el.textContent,s);end(el)}
  function cancel(el){if(!el.hasAttribute('data-editing'))return;el.textContent=el._old||'';end(el)}
  function wireLine(el){
    if(el._ii)return;el._ii=1;
    el.addEventListener('click',function(e){e.stopPropagation();start(el)});
    el.addEventListener('blur',function(){commit(el)});
    el.addEventListener('paste',function(e){e.preventDefault();var t=clip((e.clipboardData||window.clipboardData).getData('text'));document.execCommand('insertText',false,t)});
    el.addEventListener('drop',function(e){e.preventDefault()});
    el.addEventListener('input',function(){var t=el.textContent;if(t.length>CAP||/[\r\n\t]/.test(t)||el.children.length){el.textContent=clip(t);caretEnd(el)}});
    var rs=el.parentNode.querySelector('.ii-treset');
    if(rs)rs.addEventListener('click',function(e){e.preventDefault();e.stopPropagation();var k=el.getAttribute('data-ii-k'),s=load();putFor(k,'',s);if(el.hasAttribute('data-editing'))end(el);else paint(s)})}
  ['t1','t2','t3'].forEach(function(k){wireLine(lines[k])});
  document.addEventListener('click',function(e){
    var t=e.target&&e.target.closest&&e.target.closest('[data-ii-pi2],[data-ii-ton],[data-ii-treset]');
    if(!t)return;
    e.preventDefault();e.stopPropagation();
    if(t.hasAttribute('data-ii-treset')){resetTune();return}
    if(t.hasAttribute('data-ii-ton')){setOn(t.getAttribute('data-ii-ton')==='1');return}
    setPi2(t.getAttribute('data-ii-pi2'))},true);
  document.addEventListener('input',function(e){
    var t=e.target;if(!t||!t.getAttribute||!t.getAttribute('data-ii-tk'))return;
    setNum(t.getAttribute('data-ii-tk'),t.value)},true);
  window.addEventListener('keydown',function(e){
    var el=e.target;if(!el||!el.classList||!el.classList.contains('ii-tline'))return;
    if(!el.hasAttribute('data-editing')){if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopImmediatePropagation();start(el)}return}
    if(e.key==='Tab')return;e.stopImmediatePropagation();
    if(e.key==='Enter'){e.preventDefault();commit(el);el.blur()}
    else if(e.key==='Escape'){e.preventDefault();cancel(el);el.blur()}},true);

  function row(k,lab,a,b,st){
    return '<label><i class="tg" aria-hidden="true"></i><span class="tl">'+lab+'</span><input type="range" data-ii-tk="'+k+'" min="'+a+'" max="'+b+'" step="'+st+'"><output></output></label>'}
  function tuneHTML(){
    return '<summary><span>scroll titles</span><button type="button" class="tune-sec-reset" data-ii-treset>reset</button></summary>'+
      '<div class="tune-sec-b">'+
        '<div class="abc"><span>titles</span><button type="button" data-ii-ton="1">on</button><button type="button" data-ii-ton="0">off</button></div>'+
        '<div class="abc"><span>middle title</span><button type="button" data-ii-pi2="work">Gill James work examples</button><button type="button" data-ii-pi2="pi">Gill James permanent impermanence</button></div>'+
        row('s1','stage 1 starts',0,.6,.01)+
        row('s2','stage 2 starts',0,.8,.01)+
        row('s3','stage 3 starts',.05,.9,.01)+
        row('fade','fade',.02,.25,.01)+
        row('end','last title ends',.2,1,.01)+
        '<p class="tune-sub">thresholds are a fraction of the top screen. fade is how much of that screen each title takes to appear or leave. the three lines stay editable in place on the night.</p>'+
      '</div>'}
  function paintTune(s){
    var box=document.getElementById('ii-titles-tune');if(!box)return;
    s=s||load();var c=cfg(s),active=document.activeElement;
    NUMS.forEach(function(k){
      var i=box.querySelector('input[data-ii-tk="'+k+'"]');if(!i)return;
      var v=(c[k]).toFixed(2);
      if(active!==i&&i.value!==String(c[k])&&i.value!==v)i.value=c[k];
      if(i.nextSibling&&i.nextSibling.tagName==='OUTPUT'&&i.nextSibling.textContent!==v)i.nextSibling.textContent=v});
    paintSwitch(s)}
  function injectTune(){
    var T=document.getElementById('tune');if(!T)return;
    if(T.querySelector('#ii-titles-tune'))return;
    var body=T.querySelector('.tune-body')||T;
    var box=document.createElement('details');
    box.id='ii-titles-tune';box.className='tune-sec sec-titles';
    box.innerHTML=tuneHTML();
    var typ=body.querySelector('.sec-type');
    if(typ&&typ.parentNode)typ.parentNode.insertBefore(box,typ.nextSibling);
    else body.appendChild(box);
    paintTune()}

  function injectStudy(){
    var P=document.getElementById('pistudy');if(!P||P.querySelector('#ii-tset-study'))return;
    var box=document.createElement('div');box.id='ii-tset-study';
    box.innerHTML='<div class="pis">scroll titles</div><div class="piseg"><button type="button" data-ii-ton="1">on</button><button type="button" data-ii-ton="0">off</button></div>'+
      '<div class="pis">middle title</div><div class="piseg"><button type="button" data-ii-pi2="work">Gill James work examples</button><button type="button" data-ii-pi2="pi">Gill James permanent impermanence</button></div>';
    var line=P.querySelector('.piline');
    if(line&&line.parentNode)line.parentNode.insertBefore(box,line.nextSibling);
    else P.appendChild(box);
    paintSwitch()}
  function watchChrome(){
    try{
      if(!document.body._iiTitleObs){
        var ob=new MutationObserver(function(){injectTune();injectStudy()});
        ob.observe(document.body,{childList:true,subtree:true});
        document.body._iiTitleObs=1}
    }catch(e){}
    injectTune();injectStudy()}

  var settleHeld=null;
  function holdSettle(on){
    var G=window.GJPT&&GJPT.cfg;if(!G)return;
    if(on){if(settleHeld===null)settleHeld=G.settle;G.settle=0}
    else if(settleHeld!==null){G.settle=settleHeld;settleHeld=null}
  }
  function tick(){
    raf=0;
    PH=topH();
    var sy=window.scrollY||0,p=PH?Math.max(0,Math.min(1,sy/PH)):0,s=load(),c=cfg(s);
    /* keep the top screen from settling to either end while a title is meant to be read */
    holdSettle(!!c.on&&!blocked()&&p>0.02&&p<c.end);
    var hide=!c.on||blocked()||p<=0.001||p>=0.995,any=0,editing=null;
    ['t1','t2','t3'].forEach(function(k){if(lines[k].hasAttribute('data-editing'))editing=k});
    ['t1','t2','t3'].forEach(function(k){
      var a=hide&&!editing?0:gate(p,c.win[k]);
      if(editing===k)a=Math.max(a,.88);
      if(a<0.004)a=0;
      var card=cards[k],vis=a>=.2;
      if(Math.abs((+card.style.opacity||0)-a)>0.002)card.style.opacity=a.toFixed(3);
      card.classList.toggle('ii-vis',vis);
      lines[k].tabIndex=vis?0:-1;
      any=any||a>0.01});
    var show=!hide&&any;
    root.classList.toggle('ii-on',show);
    root.setAttribute('aria-hidden',show?'false':'true');
    lastP=p}
  function wake(){if(!raf)raf=requestAnimationFrame(tick)}

  addEventListener('scroll',wake,{passive:true});
  addEventListener('resize',function(){PH=topH();wake()});
  document.addEventListener('visibilitychange',function(){if(!document.hidden)wake()});
  new MutationObserver(function(){wake()}).observe(de,{attributes:true,attributeFilter:['class']});
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',function(){watchChrome();paint();wake()});
  else{watchChrome();paint();wake()}
  addEventListener('load',function(){watchChrome();paint();wake()});
  window.GJIIT={pi2:function(){return whichPi2(load())},setPi2:setPi2,setOn:setOn,cfg:function(){return cfg()},paint:paint,progress:function(){return lastP}};
  }
})();
