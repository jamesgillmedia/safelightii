/* v3edit · text + style edit layer for the site-v3 w5 one-pager. Locked = the original site. Everything here is additive. */
(function(){
'use strict';
var ID='t-iso-final-players-14ee8c27',KT='gj-'+ID+':text',KS='gj-'+ID+':style',HOLD=900;
var T={},S={},R={},REG=Object.create(null),on=false,editingEl=null,needsReload=false,obs=null;
var has=function(o,k){return Object.prototype.hasOwnProperty.call(o,k)};
function lsGet(k){try{return JSON.parse(localStorage.getItem(k)||'{}')||{}}catch(e){return{}}}
function lsSet(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}
T=lsGet(KT);S=lsGet(KS);
function rebuildR(){R={};for(var k in T)if(has(T,k))R[T[k]]=k}rebuildR();
function norm(s){return String(s==null?'':s).replace(/\s+/g,' ').trim()}
var PROT=/ᑕᐣᓯ|Crəə/g,FORBID=/artistry\s+is\s+starlight/i;
function isText(n){if(!n)return false;var L=n.match(/\p{L}/gu);if(!L||L.length<2)return false;if(/^[\u1400-\u167F\s]+$/.test(n))return false;if(/^[\p{N}\s:.\/·\-–%]+$/u.test(n))return false;return true}
function validate(o,v){var a=(o.match(PROT)||[]).join('|'),b=(v.match(PROT)||[]).join('|');if(a!==b)return 'ᑕᐣᓯ and Crəə stay exactly as they are';if(FORBID.test(v))return 'that phrase can not be used';if(!norm(v))return 'text can not be empty';return ''}
/* registry of every editable string: original text -> where it appears */
function reg(n,where,kind){var r=REG[n];if(!r)r=REG[n]={w:{},k:{}};r.w[where]=1;r.k[kind]=1}
function X(s,where){var n=norm(s);if(!isText(n))return s;reg(n,where||'sky labels (drawn on the canvas)','canvas');return has(T,n)?T[n]:s}
window.__X=X;
/* ---- data globals (before anything reads them) */
(function(){
  var dropSil=/silence/i;
  function ov(o,f,w){if(!o||typeof o[f]!=='string')return;var n=norm(o[f]);if(!isText(n))return;reg(n,w,'data');if(has(T,n))o[f]=T[n]}
  try{var C=(window.GJ_COPY||{}).credits||{};Object.keys(C).forEach(function(k){ov(C[k],'t','film credits (title)');ov(C[k],'b','film credits (brand / artist)');ov(C[k],'dir','film credits (director)');ov(C[k],'cam','film credits (camera)')})}catch(e){}
  try{var TR=window.TRACKS||{};Object.keys(TR).forEach(function(k){if(dropSil.test(k)||dropSil.test(TR[k].title||'')||dropSil.test(TR[k].file||'')){delete TR[k];return}ov(TR[k],'title','sound player (song title)');ov(TR[k],'artist','sound player (artist)')})}catch(e){}
  try{(window.GJ_JOIO||[]).forEach(function(o){ov(o,'title','joio.co feed (title)')})}catch(e){}
  try{(window.GJ_REEL||[]).forEach(function(o){ov(o,'b','demo reel card (film / brand)');ov(o,'r','demo reel card (reel)')})}catch(e){}
})();
/* ---- where does a node live (for the readable export) */
function whereOf(el){
  var e;if(e=el.closest('#data .ch'))return 'sky data · '+(e.id||'chapter')+' chapter';
  if(el.closest('#data'))return 'sky data';
  if(e=el.closest('template'))return 'card template · '+(e.id||'');
  if(el.closest('.imm'))return 'work panel';if(el.closest('.cd')){var c=el.closest('.cd');return 'card · '+(c.getAttribute('data-kind')||'about')}
  if(el.closest('.wn'))return 'navigation bar';if(el.closest('.wr'))return 'depth rail';if(el.closest('.sp'))return 'sound player';
  if(el.closest('.wpick'))return 'selection pill';if(el.closest('.rl,.reel,[class^=rl-],[class^=rp-]'))return 'reel';
  var p=el.closest('[class]');return p?'page · .'+String(p.className).split(' ')[0]:'page'}
/* ---- text nodes */
var SKIP='script,style,noscript,textarea,input,select,svg,canvas,.gje,[data-gj-skip],[lang=cr],.sig';
function proc(tn,inFrag){
  var par=tn.parentElement;if(!par)return;if(par.closest&&par.closest(SKIP))return;
  if(editingEl&&editingEl.contains(tn))return;
  var raw=tn.nodeValue,n=norm(raw);if(!isText(n))return;
  var o=n;if(has(T,n)){var m=raw.match(/^(\s*)[\s\S]*?(\s*)$/);var nv=m[1]+T[n]+m[2];if(nv!==raw)tn.nodeValue=nv}else if(has(R,n))o=R[n];
  var inData=!inFrag&&!!par.closest('#data');
  reg(o,whereOf(par),inData?'data':(inFrag?'tpl':'dom'));
  if(inData||inFrag)return;
  if(on)makeEditable(tn,par,o)}
function interactive(el){return el.closest('a,button,[role=button],[role=slider],label,summary,select,.wh')}
function makeEditable(tn,par,o){
  if(interactive(par)||par.closest('#data,.gje'))return;
  var t=par;
  if(par.childNodes.length!==1||par.childNodes[0]!==tn){
    if(par.classList.contains('gje-t')){t=par}else{var sp=document.createElement('span');sp.className='gje-t';par.replaceChild(sp,tn);sp.appendChild(tn);t=sp}}
  if(t.dataset.gjo!==o)t.dataset.gjo=o;
  t.classList.add('gje-ed');t.setAttribute('contenteditable','plaintext-only');t.setAttribute('spellcheck','false');
  if(has(T,o))t.classList.add('gje-ch');else t.classList.remove('gje-ch')}
function walk(root,inFrag){var w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,null),a=[],n;while(n=w.nextNode())a.push(n);a.forEach(function(x){proc(x,inFrag)})}
function scanAll(){walk(document.body,false);[].forEach.call(document.querySelectorAll('template'),function(t){walk(t.content,true)})}
/* ---- commit an edit */
function commit(o,v,src){
  v=norm(v);var err=validate(o,v);if(err){toast(err);return false}
  var prev=has(T,o)?T[o]:o;
  if(v===o)delete T[o];else T[o]=v;rebuildR();lsSet(KT,T);
  var r=REG[o];if(r&&(r.k.canvas||r.k.data))needsReload=true;
  /* update every other instance in the live page and in the card templates */
  function sweep(root,frag){var w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,null),n,a=[];while(n=w.nextNode())a.push(n);
    a.forEach(function(x){var p=x.parentElement;if(!p||p.closest('.gje')||(src&&src.contains(x)))return;if(norm(x.nodeValue)===prev){var m=x.nodeValue.match(/^(\s*)[\s\S]*?(\s*)$/);x.nodeValue=m[1]+v+m[2]}})}
  sweep(document.body);[].forEach.call(document.querySelectorAll('template'),function(t){sweep(t.content,true)});
  [].forEach.call(document.querySelectorAll('.gje-ed'),function(e){if(e.dataset.gjo===o)e.classList.toggle('gje-ch',has(T,o))});
  refreshCount();if(panelOpen('text'))renderText(true);return true}
/* ---- toast */
var toastEl,toastT;function toast(s){if(!toastEl)return;toastEl.textContent=s;toastEl.classList.add('on');clearTimeout(toastT);toastT=setTimeout(function(){toastEl.classList.remove('on')},2600)}
/* ---- in-place editing events (delegated) */
document.addEventListener('focusin',function(e){var t=e.target;if(t&&t.classList&&t.classList.contains('gje-ed')){editingEl=t;var n=norm(t.textContent);t.dataset.gjo=has(R,n)?R[n]:(has(T,n)?n:(t.dataset.gjo&&norm(t.dataset.gjo)&&REG[t.dataset.gjo]&&(has(T,t.dataset.gjo)?T[t.dataset.gjo]:t.dataset.gjo)===n?t.dataset.gjo:n))}},true);
document.addEventListener('input',function(e){var t=e.target;if(!t||!t.classList||!t.classList.contains('gje-ed'))return;clearTimeout(t._gt);t._gt=setTimeout(function(){doCommit(t)},350)},true);
function doCommit(t){var o=t.dataset.gjo,v=t.textContent;if(!commit(o,v,t)){t.textContent=has(T,o)?T[o]:o}}
document.addEventListener('focusout',function(e){var t=e.target;if(t&&t.classList&&t.classList.contains('gje-ed')){clearTimeout(t._gt);var o=t.dataset.gjo;if(o!==undefined&&norm(t.textContent)!==(has(T,o)?T[o]:o))doCommit(t);if(!norm(t.textContent))t.textContent=has(T,o)?T[o]:o;editingEl=null;setTimeout(function(){scanAll()},0)}},true);
/* keys typed in an editable (or in the panels) never reach the site's own shortcuts */
window.addEventListener('keydown',function(e){var t=e.target;if(!t||!t.closest)return;if(t.closest('.gje-ed,.gje')){if(e.key==='Enter'&&t.classList.contains('gje-ed')){e.preventDefault();t.blur()}if(e.key==='Escape'&&t.blur)t.blur();e.stopImmediatePropagation();e.stopPropagation()}},true);
window.addEventListener('keyup',function(e){var t=e.target;if(t&&t.closest&&t.closest('.gje-ed,.gje'))e.stopImmediatePropagation()},true);
window.addEventListener('paste',function(e){var t=e.target;if(t&&t.classList&&t.classList.contains('gje-ed')){e.preventDefault();var s=(e.clipboardData||window.clipboardData).getData('text');document.execCommand('insertText',false,s.replace(/\s+/g,' '))}},true);
/* ========================================================= Tune (style dials) */
var FAM=[['original',''],['system sans','system-ui,-apple-system,"Segoe UI",Roboto,sans-serif'],['Poppins','Poppins,sans-serif'],['serif','Georgia,"Times New Roman",serif'],['humanist','"Gill Sans","Trebuchet MS",Verdana,sans-serif'],['mono','ui-monospace,Menlo,Consolas,monospace']];
var NOSYL=':not(.sig):not([lang=cr])';
var G=[
 {id:'h',name:'headings',sel:'.cd-in h2,.cd-in h3,.gjc-h,.gja-h,.imm-t,.sp-ti b'},
 {id:'b',name:'body',sel:'.cd-in p,.cd-in .poem span,.gjc-p,.gja-note'},
 {id:'c',name:'captions',sel:'.imm-m,.imm-c dt,.imm-c dd,.gja-f figcaption,.sp-songs small,.sp-sync,.sp-ti small,.gjc small'},
 {id:'n',name:'navigation (and sky labels)',sel:'.wn,.wn *,.wr,.wr *,.wpick,.wpick *',canvas:true}];
var CTRL=[];
G.forEach(function(g){var i=g.id;
  CTRL.push({k:i+'_fam',g:g.id,sub:'type',l:'font family',t:'sel',o:FAM.map(function(f){return f[0]}),d:0});
  CTRL.push({k:i+'_size',g:g.id,sub:'type',l:'size',t:'r',min:.6,max:2.2,s:.01,d:1,u:'×'});
  CTRL.push({k:i+'_wt',g:g.id,sub:'type',l:'weight',t:'r',min:0,max:900,s:100,d:0,u:'',zero:'original'});
  CTRL.push({k:i+'_lh',g:g.id,sub:'spacing',l:'line spacing',t:'r',min:.8,max:2.4,s:.01,d:0,u:'',zero:'original'});
  CTRL.push({k:i+'_ls',g:g.id,sub:'spacing',l:'letter spacing',t:'r',min:-.05,max:.6,s:.01,d:0,u:'em'});
  CTRL.push({k:i+'_cu',g:g.id,sub:'colour',l:'custom colour',t:'tg',d:0});
  CTRL.push({k:i+'_hue',g:g.id,sub:'colour',l:'hue',t:'r',min:0,max:360,s:1,d:180,u:'°'});
  CTRL.push({k:i+'_sat',g:g.id,sub:'colour',l:'saturation',t:'r',min:0,max:100,s:1,d:10,u:'%'});
  CTRL.push({k:i+'_lt',g:g.id,sub:'colour',l:'lightness',t:'r',min:25,max:100,s:1,d:88,u:'%'});
  CTRL.push({k:i+'_al',g:g.id,sub:'layout',l:'alignment',t:'sel',o:['original','left','center','right'],d:0});
});
CTRL.push({k:'h_up',g:'h',sub:'layout',l:'UPPERCASE',t:'tg',d:0});
CTRL.push({k:'b_mw',g:'b',sub:'layout',l:'line length',t:'r',min:20,max:90,s:1,d:0,u:'ch',zero:'original'});
CTRL.push({k:'c_op',g:'c',sub:'layout',l:'opacity',t:'r',min:.2,max:1,s:.01,d:0,u:'',zero:'original'});
CTRL.push({k:'c_up',g:'c',sub:'layout',l:'UPPERCASE',t:'tg',d:0});
CTRL.push({k:'n_op',g:'n',sub:'layout',l:'opacity',t:'r',min:.2,max:1,s:.01,d:0,u:'',zero:'original'});
CTRL.push({k:'n_up',g:'n',sub:'layout',l:'UPPERCASE',t:'tg',d:0});
CTRL.push({k:'sp_pad',g:'sp',sub:'cards',l:'card padding',t:'r',min:.4,max:3,s:.01,d:1,u:'×'});
CTRL.push({k:'sp_gap',g:'sp',sub:'cards',l:'paragraph gap',t:'r',min:0,max:36,s:1,d:0,u:'px',zero:'original'});
CTRL.push({k:'sp_sec',g:'sp',sub:'cards',l:'section spacing',t:'r',min:0,max:120,s:2,d:0,u:'px',zero:'original'});
CTRL.push({k:'sp_w',g:'sp',sub:'cards',l:'card width',t:'r',min:.6,max:1.8,s:.01,d:1,u:'×'});
CTRL.push({k:'sp_gr',g:'sp',sub:'archive grid',l:'image size',t:'r',min:.6,max:2,s:.01,d:1,u:'×'});
CTRL.push({k:'m_zoom',g:'m',sub:'motion',l:'constellation zoom speed',t:'r',min:.3,max:3,s:.01,d:1,u:'×'});
CTRL.push({k:'m_reel',g:'m',sub:'motion',l:'reel drift speed',t:'r',min:0,max:3,s:.05,d:1,u:'×'});
var GN={h:'headings',b:'body',c:'captions',n:'navigation',sp:'space',m:'motion'};
function val(k){var c=ctrl(k);return has(S,k)?S[k]:c.d}
var CM={};CTRL.forEach(function(c){CM[c.k]=c});function ctrl(k){return CM[k]}
function isSet(k){return has(S,k)}
var styleEl;
function rules(){
  var css='';
  G.forEach(function(g){var i=g.id,sel=g.sel.split(',').map(function(s){return s+NOSYL}).join(',');var d=[];
    if(isSet(i+'_fam')&&S[i+'_fam']>0)d.push('font-family:'+FAM[S[i+'_fam']][1]+' !important');
    if(isSet(i+'_wt')&&S[i+'_wt']>0)d.push('font-weight:'+S[i+'_wt']+' !important');
    if(isSet(i+'_lh')&&S[i+'_lh']>0)d.push('line-height:'+S[i+'_lh']+' !important');
    if(isSet(i+'_ls')&&S[i+'_ls']!==0)d.push('letter-spacing:'+S[i+'_ls']+'em !important');
    if(S[i+'_cu'])d.push('color:hsl('+val(i+'_hue')+' '+val(i+'_sat')+'% '+val(i+'_lt')+'%) !important');
    if(isSet(i+'_al')&&S[i+'_al']>0)d.push('text-align:'+['','left','center','right'][S[i+'_al']]+' !important');
    if(S[i+'_up'])d.push('text-transform:uppercase !important');
    if(i==='b'&&S.b_mw>0)d.push('max-width:'+S.b_mw+'ch !important');
    if((i==='c'||i==='n')&&S[i+'_op']>0)d.push('opacity:'+S[i+'_op']+' !important');
    if(d.length)css+=sel.split(',').map(function(s){return 'html '+s}).join(',')+'{'+d.join(';')+'}\n'});
  var r=document.documentElement.style;
  r.setProperty('--gj-pad',String(val('sp_pad')));r.setProperty('--gj-w',String(val('sp_w')));r.setProperty('--gj-gr',String(val('sp_gr')));
  if(S.sp_gap>0)css+='html .cd-in p,html .gjc-p{margin-bottom:'+S.sp_gap+'px !important}\n';
  if(S.sp_sec>0)css+='html .gjc-pg,html .gja-sec{margin-top:'+S.sp_sec+'px !important}\n';
  if(isSet('sp_pad')||isSet('sp_w')||isSet('sp_gr'))css+='html .cd{padding-left:calc(18px*var(--gj-pad)) !important;padding-right:calc(18px*var(--gj-pad)) !important}\nhtml .cd[data-kind=concept] .cd-in,html .cd[data-kind=archive] .cd-in{max-width:calc(var(--gj-base-w,520px)*var(--gj-w)) !important}\nhtml .cd[data-kind=archive] .gja-g{--gj-cell:calc(110px*var(--gj-gr))}\n';
  window.__slow=isSet('m_zoom')?S.m_zoom:1;window.__reelRate=isSet('m_reel')?S.m_reel:1;
  return css}
var szTimer;
function applyStyle(){
  if(!styleEl){styleEl=document.createElement('style');styleEl.id='gje-style';document.head.appendChild(styleEl)}
  styleEl.textContent=rules();restyleSizes();
  clearTimeout(szTimer);szTimer=setTimeout(function(){try{window.dispatchEvent(new Event('resize'))}catch(e){}},60)}
function restyleSizes(){
  G.forEach(function(g){var els=[].slice.call(document.querySelectorAll(g.sel.split(',').map(function(s){return s+NOSYL}).join(',')));
    els.forEach(function(e){if(!e.closest('.gje')&&e.dataset.gjfs0===undefined)e.dataset.gjfs0=String(parseFloat(getComputedStyle(e).fontSize)||0)});
    var k=(isSet(g.id+'_size')?S[g.id+'_size']:1);
    els.forEach(function(e){if(e.closest('.gje'))return;var b=parseFloat(e.dataset.gjfs0);if(!b)return;if(k===1)e.style.removeProperty('font-size');else e.style.setProperty('font-size',(b*k).toFixed(2)+'px','important')})})}
/* canvas text (sky labels) follows the navigation group */
(function(){try{var P=CanvasRenderingContext2D.prototype,d=Object.getOwnPropertyDescriptor(P,'font');if(!d||!d.set)return;
  Object.defineProperty(P,'font',{configurable:true,enumerable:d.enumerable,get:d.get,set:function(v){
    try{if(isSet('n_fam')||isSet('n_size')||isSet('n_wt')){var m=/^\s*(italic\s+|oblique\s+)?(\d+|normal|bold)?\s*([\d.]+)px\s+(.*)$/.exec(v);
      if(m){var w=(isSet('n_wt')&&S.n_wt>0)?S.n_wt:(m[2]||'400'),sz=(+m[3])*(isSet('n_size')?S.n_size:1),f=(isSet('n_fam')&&S.n_fam>0)?FAM[S.n_fam][1]:m[4];
        if(!/Syl/.test(m[4]))v=(m[1]||'')+w+' '+sz.toFixed(2)+'px '+f}}}catch(e){}
    d.set.call(this,v)}})}catch(e){}})();
/* ========================================================= UI */
var root,hold,chipBox,tp,xp;
function el(t,c,h){var e=document.createElement(t);if(c)e.className=c;if(h!=null)e.innerHTML=h;return e}
function panelOpen(n){var p=n==='text'?xp:tp;return p&&p.classList.contains('open')}
function changedKeys(){return Object.keys(T)}
function refreshCount(){if(!chipBox)return;var c=chipBox.querySelector('.gjnn');if(c)c.textContent=changedKeys().length}
function setOn(v){
  if(v===on)return;on=v;document.documentElement.classList.toggle('gje-on',on);
  hold.querySelector('b').textContent=on?'hold to lock':'hold to edit';hold.title=on?'hold to lock editing':'hold to edit';hold.setAttribute('aria-pressed',String(on));
  chipBox.hidden=!on;
  if(on){scanAll()}else{
    [].forEach.call(document.querySelectorAll('.gje-ed'),function(e){e.removeAttribute('contenteditable')});
    if(document.activeElement&&document.activeElement.blur)document.activeElement.blur();
    xp.classList.remove('open');tp.classList.remove('open');
    if(needsReload){needsReload=false;toast('updating the sky labels…');setTimeout(function(){location.reload()},350)}}}
function build(){
  root=el('div','gje');root.setAttribute('data-gj-skip','');
  hold=el('button','gje-hold','<i></i><b>hold to edit</b>');hold.type='button';hold.title='hold to edit';hold.setAttribute('aria-pressed','false');hold.setAttribute('aria-label','hold to unlock or lock editing');
  chipBox=el('div','gje-chips','<button type="button" data-a="text">text</button><button type="button" data-a="tune">tune</button><button type="button" data-a="export">export</button><button type="button" data-a="reset" class="gjrs">reset</button><span class="gje-cn"><span class="gjnn">0</span> changed</span>');chipBox.hidden=true;
  toastEl=el('div','gje-toast');
  xp=el('section','gje-panel gje-text','<header><b>text</b><input type="search" placeholder="find a string" aria-label="find a string"><nav><button type="button" data-t="all" class="on">all</button><button type="button" data-t="chg">changed</button></nav><button type="button" class="gjx" aria-label="close">✕</button></header><p class="gjn"></p><div class="gjl"></div>');
  tp=el('section','gje-panel gje-tune','<header><b>tune</b><button type="button" class="gjrs" data-a="rs">reset style</button><button type="button" class="gjx" aria-label="close">✕</button></header><div class="gjb"></div>');
  root.appendChild(xp);root.appendChild(tp);root.appendChild(chipBox);root.appendChild(hold);root.appendChild(toastEl);document.body.appendChild(root);
  /* hold to unlock / lock */
  var tm=0,t0=0,raf=0,pid=null;
  function ring(){var p=Math.min(1,(performance.now()-t0)/HOLD);hold.style.setProperty('--p',p);if(p<1)raf=requestAnimationFrame(ring)}
  function start(e){if(e&&e.preventDefault)e.preventDefault();stop(true);t0=performance.now();hold.classList.add('hl');raf=requestAnimationFrame(ring);tm=setTimeout(function(){tm=0;hold.classList.remove('hl');hold.style.setProperty('--p',0);setOn(!on);try{navigator.vibrate&&navigator.vibrate(18)}catch(x){}},HOLD)}
  function stop(q){clearTimeout(tm);tm=0;cancelAnimationFrame(raf);hold.classList.remove('hl');hold.style.setProperty('--p',0)}
  hold.addEventListener('pointerdown',function(e){e.stopPropagation();try{hold.setPointerCapture(e.pointerId)}catch(x){}start(e)});
  ['pointerup','pointercancel','pointerleave','lostpointercapture'].forEach(function(n){hold.addEventListener(n,function(){stop()})});
  hold.addEventListener('contextmenu',function(e){e.preventDefault()});
  hold.addEventListener('keydown',function(e){if((e.key==='Enter'||e.key===' ')&&!e.repeat){start(e)}});hold.addEventListener('keyup',function(e){if(e.key==='Enter'||e.key===' ')stop()});
  hold.addEventListener('click',function(e){e.preventDefault();e.stopPropagation()});
  /* chips */
  chipBox.addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;var a=b.dataset.a;
    if(a==='text'){tp.classList.remove('open');xp.classList.toggle('open');if(xp.classList.contains('open'))renderText(true)}
    if(a==='tune'){xp.classList.remove('open');tp.classList.toggle('open');if(tp.classList.contains('open'))renderTune()}
    if(a==='export')doExport();
    if(a==='reset'){if(b.dataset.arm){clearTimeout(b._t);b.dataset.arm='';b.textContent='reset';resetAll()}else{b.dataset.arm='1';b.textContent='tap again';b._t=setTimeout(function(){b.dataset.arm='';b.textContent='reset'},3000)}}});
  [xp,tp].forEach(function(p){p.addEventListener('click',function(e){if(e.target.closest('.gjx'))p.classList.remove('open')})});
  /* text panel */
  var q=xp.querySelector('input'),mode='all';
  q.addEventListener('input',function(){renderText(true)});
  xp.querySelector('nav').addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;mode=b.dataset.t;[].forEach.call(xp.querySelectorAll('nav button'),function(x){x.classList.toggle('on',x===b)});renderText(true)});
  xp._mode=function(){return mode};xp._q=function(){return q.value};
  /* tune panel: rows are made on first open */
  window.addEventListener('pointerup',function(){tp.classList.remove('drag');[].forEach.call(tp.querySelectorAll('.act'),function(a){a.classList.remove('act')})},true);
  window.addEventListener('pointercancel',function(){tp.classList.remove('drag')},true);
  refreshCount()}
var rendT=0;
function renderText(force){
  var L=xp.querySelector('.gjl'),q=norm(xp._q()).toLowerCase(),mode=xp._mode();
  if(L.contains(document.activeElement)&&!force)return;
  var keys=Object.keys(REG).filter(function(k){return !/^[\u1400-\u167F\s]+$/.test(k)});
  if(mode==='chg')keys=keys.filter(function(k){return has(T,k)});
  if(q)keys=keys.filter(function(k){var cur=has(T,k)?T[k]:k;return (k+' '+cur+' '+Object.keys(REG[k].w).join(' ')).toLowerCase().indexOf(q)>=0});
  keys.sort(function(a,b){var wa=Object.keys(REG[a].w)[0],wb=Object.keys(REG[b].w)[0];return wa<wb?-1:wa>wb?1:0});
  var total=keys.length,lim=q||mode==='chg'?400:120;keys=keys.slice(0,lim);
  var note=xp.querySelector('.gjn');note.textContent=total+' strings'+(total>lim?' · showing '+lim+', search to narrow':'')+(needsReload?' · sky labels update when you lock':'');
  var h='',last='';
  keys.forEach(function(k,i){var r=REG[k],w=Object.keys(r.w).sort().join(' · '),cur=has(T,k)?T[k]:k;
    if(w!==last){h+='<h4>'+esc(w)+'</h4>';last=w}
    h+='<div class="gjr'+(has(T,k)?' ch':'')+'" data-i="'+i+'"><textarea rows="1" spellcheck="false" aria-label="'+esc(k)+'">'+esc(cur)+'</textarea>'+(has(T,k)?'<small>was: '+esc(k)+' <button type="button" class="gjv">undo</button></small>':'')+'</div>'});
  L.innerHTML=h||'<p class="gjn">nothing here</p>';
  [].forEach.call(L.querySelectorAll('.gjr'),function(row){var k=keys[+row.dataset.i],ta=row.querySelector('textarea');
    function grow(){ta.style.height='auto';ta.style.height=Math.min(160,ta.scrollHeight)+'px'}grow();
    ta.addEventListener('input',function(){grow();clearTimeout(ta._t);ta._t=setTimeout(function(){if(commit(k,ta.value,null)){row.classList.toggle('ch',has(T,k));var sm=row.querySelector('small');if(!sm&&has(T,k)){sm=document.createElement('small');sm.innerHTML='was: '+esc(k)+' <button type="button" class="gjv">undo</button>';row.appendChild(sm)}if(sm&&!has(T,k))sm.remove();bindRv(row,k,ta)}else{ta.value=has(T,k)?T[k]:k}},500)});
    bindRv(row,k,ta)})}
function bindRv(row,k,ta){var b=row.querySelector('.gjv');if(b)b.onclick=function(){commit(k,k,null);ta.value=k;renderText(true)}}
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function renderTune(){
  var B=tp.querySelector('.gjb');if(B.dataset.built)return;B.dataset.built='1';
  var order=['h','b','c','n','sp','m'];
  order.forEach(function(gid){var cs=CTRL.filter(function(c){return c.g===gid});var subs=[];cs.forEach(function(c){if(subs.indexOf(c.sub)<0)subs.push(c.sub)});
    var d=el('details','gjt-g');d.appendChild(el('summary','gjt-sum',GN[gid]));
    subs.forEach(function(sn){var dd=el('details','gjt-s');dd.appendChild(el('summary','gjt-sum2',sn));
      cs.filter(function(c){return c.sub===sn}).forEach(function(c){dd.appendChild(row(c))});d.appendChild(dd)});
    B.appendChild(d)});
  function row(c){var r=el('div','gjt-row');r.dataset.k=c.k;var lab=el('label','', '<span>'+c.l+'</span><em></em>');r.appendChild(lab);var inp;
    if(c.t==='r'){inp=el('input');inp.type='range';inp.min=c.min;inp.max=c.max;inp.step=c.s;r.appendChild(inp);
      inp.addEventListener('pointerdown',function(){tp.classList.add('drag');r.classList.add('act')});
      inp.addEventListener('input',function(){var v=+inp.value;var og=c.zero?(v<=c.min):(v===c.d);if(og)delete S[c.k];else S[c.k]=v;sync();lsSet(KS,S);applyStyle()})}
    else if(c.t==='sel'){inp=el('select');c.o.forEach(function(o,i){var op=el('option','',o);op.value=i;inp.appendChild(op)});r.appendChild(inp);inp.addEventListener('change',function(){var v=+inp.value;if(v===c.d)delete S[c.k];else S[c.k]=v;lsSet(KS,S);applyStyle()})}
    else{inp=el('input');inp.type='checkbox';r.classList.add('tgl');r.appendChild(inp);inp.addEventListener('change',function(){if(inp.checked)S[c.k]=1;else delete S[c.k];lsSet(KS,S);applyStyle()})}
    function sync(){var em=lab.querySelector('em');if(c.t==='r'){var v=isSet(c.k)?S[c.k]:(c.zero?c.min:c.d);inp.value=v;em.textContent=(c.zero&&!isSet(c.k))?c.zero:(+v).toFixed(c.s<1?2:0).replace(/(\.\d)0$/,'$1').replace(/\.00$/,'')+(c.u||'')}else if(c.t==='sel'){inp.value=val(c.k);em.textContent=''}else{inp.checked=!!isSet(c.k);em.textContent=''}}
    r._sync=sync;sync();return r}
}
function resyncTune(){[].forEach.call(tp.querySelectorAll('.gjt-row'),function(r){r._sync&&r._sync()})}
function resetStyle(){S={};lsSet(KS,S);applyStyle();resyncTune();toast('style reset')}
function resetAll(){T={};R={};S={};lsSet(KT,T);lsSet(KS,S);try{localStorage.removeItem(KT);localStorage.removeItem(KS)}catch(e){}toast('everything reset');setTimeout(function(){location.reload()},350)}
/* export */
function dl(name,mime,text){var b=new Blob([text],{type:mime}),a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=name;document.body.appendChild(a);a.click();setTimeout(function(){a.remove();URL.revokeObjectURL(a.href)},1500)}
function doExport(){
  var ks=changedKeys(),where={};ks.forEach(function(k){where[k]=REG[k]?Object.keys(REG[k].w).sort():[]});
  var json={tool:ID,exported:new Date().toISOString(),texts:T,where:where,style:S};
  var t='EDITED TEXT · '+ks.length+' changed\n\n';
  ks.forEach(function(k){t+='WAS: '+k+'\nNOW: '+T[k]+'\nWHERE: '+where[k].join(' · ')+'\n\n'});
  var sk=Object.keys(S);t+='STYLE · '+sk.length+' dials moved\n';sk.forEach(function(k){var c=ctrl(k);t+=GN[c.g]+' / '+c.sub+' / '+c.l+': '+(c.t==='sel'?c.o[S[k]]:S[k])+'\n'});
  dl(ID+'-edits.json','application/json',JSON.stringify(json,null,1));setTimeout(function(){dl(ID+'-edits.txt','text/plain',t)},400);toast('exported: .json and .txt')}
/* ---- boot */
function boot(){
  scanAll();applyStyle();build();
  obs=new MutationObserver(function(recs){var seen=[];recs.forEach(function(r){if(r.target.nodeType===1&&r.target.closest&&r.target.closest('.gje'))return;
      if(r.type==='characterData'){seen.push(r.target)}else r.addedNodes.forEach(function(n){if(n.nodeType===3)seen.push(n);else if(n.nodeType===1&&!n.closest('.gje')){var w=document.createTreeWalker(n,NodeFilter.SHOW_TEXT,null),x;while(x=w.nextNode())seen.push(x)}})});
    if(!seen.length)return;seen.forEach(function(x){proc(x,false)});
    if(Object.keys(S).length){clearTimeout(boot._rt);boot._rt=setTimeout(restyleSizes,80)}});
  obs.observe(document.body,{childList:true,subtree:true,characterData:true});
  /* templates get cloned into the card: keep their text overridden too */
  window.__gje={T:function(){return T},S:function(){return S},on:function(){return on},setOn:setOn,REG:REG,scan:scanAll};
}
/* the pre-pass must run before world.js reads the hidden lists: do the DOM replace now, the UI after load */
(function(){scanAll()})();
if(document.readyState==='complete')setTimeout(boot,0);else window.addEventListener('load',function(){setTimeout(boot,50)});
})();
