/* Generated naming captions: editable only while text-edit mode is on
   (Tune "text edit", the E key, or ?names). Same in-place pattern as
   "It can be activated or left to rest." Current wording stays the default.
   Edits auto-save in this browser (localStorage, ii.names) and, when "send saves"
   is on, also POST to the local receiver at 127.0.0.1:8789. Failures stay silent;
   the browser copy is the source of truth. Tune values already persist in
   gj.cks12.tune; they are sent the same way. ↺ puts a field back to its original
   line. Copy to CEO still copies the edits and downloads ii-names-edits-<time>.json.
   Off by default: no chrome, no key capture. */
(function(){
  'use strict';
  var STORE='ii.names', TUNE_STORE='gj.cks12.tune', SEND_URL='http://127.0.0.1:8789/save';
  var CAP=400, PT=null, timer=0, de=document.documentElement;
  var DEF_EDIT=0, DEF_WAIT=300, DEF_SEND=1;
  var pending=[], sendTimer=0, sendBusy=0, lastFail=0, lastOk=0, restoring=0, sendState='offline';
  var FLAG={
    'Ceramic Ice Cream Scooper with a dark handle, held in the hand.':1,
    'The scoop in the studio, among carved paddles.':1,
    'The scoop, from the side.':1,
    'The scoop, bowl in profile, held in the hand.':1,
    'A close view of the scoop.':1,
    'The joio cup, held in the hand.':1,
    'The finished joio cup filled with espresso, with other study vessels on a table.':1,
    'A joio cup. A small cup of coffee on a wooden board, the glaze catching the light.':1,
    'The joio cup held in the hand, filled with a dark drink.':1,
    'The joio cup in use.':1,
    'A carved paddle. Close on the blade, the grain and the carved hollow catching the light.':1,
    "Moss and pinecones in a small vessel. Window light throws the plant's shadow on the wall.":1,
    'A Hobby horse sculpture. The piece on a plain wall, a branch curving down.':1,
    'Hobby horse sculpture, close on the head.':1,
    'A Hobby horse sculpture in a blade of sunlight, with a long curved shadow on the wall.':1,
    'Forest canopy in mist. Looking straight up, light falling through the fog.':1,
    'Rosebuds. Two buds in a bar of window light, their shadows on the wall.':1,
    'From Weird Kid. The horse rears against the sunset.':1
  };

  function $(s,r){return (r||document).querySelector(s)}
  function $$(s,r){return [].slice.call((r||document).querySelectorAll(s))}
  function load(){try{var o=JSON.parse(localStorage.getItem(STORE)||'');return (o&&typeof o==='object')?o:{}}catch(e){return {}}}
  function saveAll(o){try{localStorage.setItem(STORE,JSON.stringify(o))}catch(e){}}
  function clip(s){return String(s||'').replace(/[\r\n\t]+/g,' ').replace(/^\s+|\s+$/g,'').slice(0,CAP)}
  function installDefaults(){
    var D=window.GJ12&&GJ12.DEFAULTS;if(!D)return false;
    if(!Object.prototype.hasOwnProperty.call(D,'namesedit'))D.namesedit=DEF_EDIT;
    if(!Object.prototype.hasOwnProperty.call(D,'nameswait'))D.nameswait=DEF_WAIT;
    if(!Object.prototype.hasOwnProperty.call(D,'namessend'))D.namessend=DEF_SEND;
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
  function modeOn(){return +tval('namesedit',DEF_EDIT)===1}
  function waitMs(){var n=+tval('nameswait',DEF_WAIT);if(isNaN(n))n=DEF_WAIT;return Math.max(100,Math.min(1000,n))}
  function sendOn(){return +tval('namessend',DEF_SEND)===1}
  function nowIso(){
    var d=new Date(), off=-d.getTimezoneOffset(), sign=off>=0?'+':'-', a=Math.abs(off);
    function p(n){return (n<10?'0':'')+n}
    return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())+'T'+p(d.getHours())+':'+p(d.getMinutes())+':'+p(d.getSeconds())+sign+p(Math.floor(a/60))+':'+p(a%60);
  }
  function parseObj(s){try{var o=JSON.parse(s||'');return (o&&typeof o==='object')?o:{}}catch(e){return {}}}
  function tuneStored(){try{return parseObj(localStorage.getItem(TUNE_STORE)||'')}catch(e){return {}}}
  function tuneIsEmpty(s){
    if(s==null||s==='')return true;
    var o=parseObj(s);
    return !Object.keys(o).length;
  }
  function tuneEffective(){
    var stored=tuneStored(), out={}, D=window.GJ12&&GJ12.DEFAULTS, k;
    if(D){
      for(k in D)if(Object.prototype.hasOwnProperty.call(D,k)){
        out[k]=(window.GJ12&&GJ12.val)?GJ12.val(k):(stored[k]!=null?stored[k]:D[k]);
      }
    }
    for(k in stored)if(Object.prototype.hasOwnProperty.call(stored,k)&&!Object.prototype.hasOwnProperty.call(out,k))out[k]=stored[k];
    return out;
  }
  function captionSnapshot(){
    var fields=[], seen={}, store=load();
    sources().forEach(function(el){
      rememberOrig(el);
      var id=fieldId(el);if(seen[id])return;seen[id]=1;
      fields.push({id:id,where:whereOf(el),original:origOf(el),new:shownText(el)});
    });
    try{
      var line=localStorage.getItem('gj.pi.line'), base='It can be activated or left to rest.';
      fields.push({id:'ii-line-pi',where:'Permanent Impermanence line (sky, Tune library, archive)',original:base,new:line||base});
    }catch(e){}
    try{
      var tt=JSON.parse(localStorage.getItem('gj.ii.titles')||''), def={t1:'permanent impermanence',t2work:'Gill James work examples',t2pi:'Gill James permanent impermanence',t3:'work examples'};
      if(tt&&typeof tt==='object'){
        if(tt.t1!=null)fields.push({id:'ii-titles-t1',where:'top screen, first title card',original:def.t1,new:tt.t1});
        if(tt.t2work!=null)fields.push({id:'ii-titles-t2-work',where:'top screen, middle title card (work examples)',original:def.t2work,new:tt.t2work});
        if(tt.t2pi!=null)fields.push({id:'ii-titles-t2-pi',where:'top screen, middle title card (permanent impermanence)',original:def.t2pi,new:tt.t2pi});
        if(tt.t3!=null)fields.push({id:'ii-titles-t3',where:'top screen, third title card',original:def.t3,new:tt.t3});
      }
    }catch(e){}
    return {store:store,fields:fields};
  }
  function paintSendDot(state){
    if(state)sendState=state;
    var label=sendState==='sent'?'sent':(sendState==='off'?'off':'offline');
    $$('[data-ii-send]').forEach(function(n){
      n.setAttribute('data-ii-send',sendState);
      n.setAttribute('title',label);
      n.setAttribute('aria-label',label);
    });
  }
  function queueChange(source,key,oldVal,newVal){
    if(restoring)return;
    pending.push({source:source,key:key,old:oldVal,new:newVal,ts:nowIso()});
    scheduleSend();
  }
  function scheduleSend(){
    if(!sendOn()){paintSendDot('off');return}
    clearTimeout(sendTimer);
    sendTimer=setTimeout(function(){flushSend('save')},waitMs());
  }
  function retrySend(){
    if(!sendOn()){paintSendDot('off');return}
    if(pending.length||!lastOk||lastFail>=lastOk)scheduleSend();
  }
  function flushSend(kind, extra){
    if(!sendOn()){paintSendDot('off');return}
    if(sendBusy){scheduleSend();return}
    var changes=pending.slice();
    pending=[];
    var body={
      kind:kind||'save',
      when:nowIso(),
      captions:captionSnapshot(),
      tune:tuneStored(),
      tuneEffective:tuneEffective(),
      changes:changes
    };
    if(extra){var ek;for(ek in extra)if(Object.prototype.hasOwnProperty.call(extra,ek))body[ek]=extra[ek]}
    var raw;
    try{raw=JSON.stringify(body)}catch(e){pending=changes.concat(pending);paintSendDot('offline');return}
    var MAX=900000;
    if(raw.length>MAX&&changes.length>1){
      var keep=changes.splice(Math.ceil(changes.length/2));
      pending=keep.concat(pending);
      body.changes=changes;
      try{raw=JSON.stringify(body)}catch(e){pending=changes.concat(pending);paintSendDot('offline');return}
    }
    sendBusy=1;
    function fail(){
      sendBusy=0;
      lastFail=Date.now();
      pending=changes.concat(pending);
      paintSendDot('offline');
    }
    try{
      fetch(SEND_URL,{method:'POST',headers:{'Content-Type':'application/json'},body:raw}).then(function(r){
        if(!r.ok){fail();return}
        sendBusy=0;
        lastOk=Date.now();
        paintSendDot('sent');
        if(pending.length)scheduleSend();
      }).catch(fail);
    }catch(e){fail()}
  }
  function sendSessionStart(){
    if(!sendOn()){paintSendDot('off');return}
    flushSend('session-start');
  }
  function applyRestoredTune(obj){
    if(!obj||typeof obj!=='object')return;
    restoring=1;
    try{
      if(window.GJ12&&GJ12.setTune){
        var k;for(k in obj)if(Object.prototype.hasOwnProperty.call(obj,k)){
          try{GJ12.setTune(k,obj[k])}catch(e){}
        }
      }else{
        try{localStorage.setItem(TUNE_STORE,JSON.stringify(obj))}catch(e){}
      }
    }finally{restoring=0}
  }
  function restoreTuneThen(done){
    var existing=null;
    try{existing=localStorage.getItem(TUNE_STORE)}catch(e){}
    if(!tuneIsEmpty(existing)){done&&done();return}
    var finished=0;
    function next(){if(finished)return;finished=1;done&&done()}
    try{
      fetch('http://127.0.0.1:8789/tune-latest.json',{cache:'no-store'}).then(function(r){
        if(!r.ok)throw 0;
        return r.json();
      }).then(function(doc){
        var obj=doc&&doc.tune;
        if(obj&&typeof obj==='object'&&Object.keys(obj).length)applyRestoredTune(obj);
        next();
      }).catch(next);
    }catch(e){next()}
    setTimeout(next,800);
  }
  function hookTuneStore(){
    if(hookTuneStore._on)return;
    hookTuneStore._on=1;
    var proto=Storage.prototype, orig=proto.setItem;
    proto.setItem=function(k,v){
      var prev=null;
      if(k===TUNE_STORE||k==='gj.pi.line'||k==='gj.ii.titles'){
        try{prev=this.getItem(k)}catch(e){}
      }
      var r=orig.apply(this,arguments);
      if(restoring)return r;
      try{
        if(k===TUNE_STORE){
          var a=parseObj(prev), b=parseObj(v), keys={}, key;
          for(key in a)if(Object.prototype.hasOwnProperty.call(a,key))keys[key]=1;
          for(key in b)if(Object.prototype.hasOwnProperty.call(b,key))keys[key]=1;
          for(key in keys){
            var ov=Object.prototype.hasOwnProperty.call(a,key)?a[key]:null;
            var nv=Object.prototype.hasOwnProperty.call(b,key)?b[key]:null;
            if(String(ov)!==String(nv))queueChange('tune',key,ov,nv);
          }
        }else if(k==='gj.pi.line'||k==='gj.ii.titles'){
          if(String(prev||'')!==String(v||''))queueChange('caption',k,prev,v);
        }
      }catch(e){}
      return r;
    };
  }
  function setMode(on){
    on=!!on;
    if(modeOn()===on){de.classList.toggle('ii-names',on);paintAll();paintChrome();return}
    tset('namesedit',on?1:0);
    de.classList.toggle('ii-names',on);
    paintAll();
    paintChrome();
  }
  function syncFromTune(){
    installDefaults();
    var on=modeOn();
    de.classList.toggle('ii-names',on);
    paintAll();
    paintChrome();
  }
  function fromQuery(){try{return /(?:^|[?&])names(?:&|=|$)/.test(location.search||'')}catch(e){return false}}
  function typingIn(el){if(!el)return false;var n=el.tagName;return n==='INPUT'||n==='TEXTAREA'||n==='SELECT'||el.isContentEditable}
  function plainOK(){if(PT!==null)return PT;var d=document.createElement('div');try{d.contentEditable='plaintext-only';PT=d.contentEditable==='plaintext-only'}catch(e){PT=false}return PT}
  function caretEnd(el){var s=getSelection(),r=document.createRange();r.selectNodeContents(el);r.collapse(false);s.removeAllRanges();s.addRange(r)}
  function decode(s){var t=document.createElement('textarea');t.innerHTML=s||'';return t.value}

  function srcOf(el){
    var s=el.getAttribute('data-big')||el.getAttribute('data-src')||el.getAttribute('data-poster')||'';
    s=String(s).split('?')[0].split('#')[0];
    var base=s.split('/').pop()||'';
    if(base)return base;
    var k=el.getAttribute('data-kind')||'', note=el.getAttribute('data-note')||'';
    if(k||note)return (k||'item')+(note?('-'+note):'');
    return '';
  }
  function plateOf(el){var p=el.closest&&el.closest('section.plate');return p?p.id:'page'}
  function titleOf(plateId){
    var p=document.getElementById(plateId),h=p&&p.querySelector('h2');
    return (h&&h.textContent||plateId||'').replace(/\s+/g,' ').trim();
  }
  function fieldId(el){
    if(el.getAttribute('data-ii-k'))return el.getAttribute('data-ii-k');
    var plate=plateOf(el), src=srcOf(el)||('n'+String($$('[data-cap]',el.closest('section.plate')||document).indexOf(el)+1));
    var id='ii-cap-'+plate+'-'+src.replace(/[^\w.-]+/g,'-');
    el.setAttribute('data-ii-k',id);
    return id;
  }
  function isFigure(el){return el.tagName==='FIGURE'}
  function isCupFigure(el){return isFigure(el)&&plateOf(el)==='cup'}
  function origOf(el){
    var o=el.getAttribute('data-ii-orig');
    if(o!=null)return decode(o);
    return decode(el.getAttribute('data-cap')||'');
  }
  function flagged(el){
    if(!el||!el.getAttribute)return false;
    if(isCupFigure(el))return true;
    var cap=origOf(el);
    return !!(cap&&FLAG[cap]);
  }
  function sources(){return $$('section.plate figure[data-cap], section.plate .strip button[data-cap]').filter(flagged)}

  function whereOf(el){
    var plate=plateOf(el), title=titleOf(plate), src=srcOf(el);
    if(isFigure(el)){
      var figs=$$('figure[data-cap]',el.closest('.dial')||el.parentNode);
      var i=figs.indexOf(el), n=figs.length, ang=el.getAttribute('data-o')||'';
      return title+' · dial '+(i+1)+' of '+n+(ang?(' · '+ang):'');
    }
    var kind=el.getAttribute('data-kind')||'still';
    return title+' · '+(kind==='dial'?'dial still':kind==='video'||kind==='clip'?'clip':'stills')+(src?(' · '+src):'');
  }

  function rememberOrig(el){
    if(!el.hasAttribute('data-ii-orig'))el.setAttribute('data-ii-orig',el.getAttribute('data-cap')||'');
    fieldId(el);
  }
  function shownText(el){
    var id=fieldId(el), store=load(), orig=origOf(el);
    if(Object.prototype.hasOwnProperty.call(store,id))return store[id];
    return orig;
  }
  function applySource(el){
    rememberOrig(el);
    var t=shownText(el);
    if((el.getAttribute('data-cap')||'')!==t)el.setAttribute('data-cap',t);
  }
  function put(id, text, orig){
    var o=load();
    var old=Object.prototype.hasOwnProperty.call(o,id)?o[id]:orig;
    text=clip(text);
    var next;
    if(!text||text===orig){if(Object.prototype.hasOwnProperty.call(o,id)){delete o[id];saveAll(o)}next=orig}
    else{o[id]=text;saveAll(o);next=text}
    if(String(old||'')!==String(next||''))queueChange('caption',id,old,next);
    else scheduleSend();
  }
  function revert(id, orig){
    var o=load();
    var old=Object.prototype.hasOwnProperty.call(o,id)?o[id]:orig;
    if(Object.prototype.hasOwnProperty.call(o,id)){delete o[id];saveAll(o)}
    sources().forEach(function(el){if(fieldId(el)===id){el.setAttribute('data-cap',orig);applySource(el)}});
    if(String(old||'')!==String(orig||''))queueChange('caption',id,old,orig);
    else scheduleSend();
    paintCaps();
  }

  function currentSource(plate){
    if(!plate)return null;
    var dial=plate.querySelector('.dial');
    if(dial&&!dial.hidden){
      var figs=$$('figure[data-cap]',dial), ticks=$$('.ticks button',dial), on=dial.querySelector('.ticks button.on');
      var i=on?ticks.indexOf(on):-1;
      if(i>=0&&figs[i])return figs[i];
      var auto=figs.filter(function(f){return f.style.pointerEvents==='auto'});
      if(auto[0])return auto[0];
      if(figs[0])return figs[0];
    }
    return plate.querySelector('.strip button.on[data-cap]')||plate.querySelector('.strip button.on');
  }

  function wrapCap(cap, src){
    if(!cap)return;
    var keep=cap.querySelector('small');
    var text='';
    [].slice.call(cap.childNodes).forEach(function(n){
      if(n===keep)return;
      if(n.nodeType===3)text+=n.nodeValue;
      else if(n.classList&&n.classList.contains('ii-name'))text+=n.textContent;
    });
    text=String(text||'').replace(/\s+/g,' ').trim();
    if(!modeOn()||!src||!flagged(src)){
      /* leave the node's own structure if we did not wrap yet; if we did, unwrap */
      var sp0=cap.querySelector('.ii-name');
      if(sp0){
        cap.innerHTML='';
        cap.appendChild(document.createTextNode(text));
        if(keep)cap.appendChild(keep);
      }
      var rs0=cap.parentNode&&cap.parentNode.querySelector('.ii-reset[data-for]');
      if(rs0)rs0.hidden=true;
      return;
    }
    var id=fieldId(src), orig=origOf(src);
    applySource(src);
    var want=shownText(src);
    if(text!==want)text=want;
    var sp=cap.querySelector('.ii-name');
    if(!sp){
      sp=document.createElement('span');
      sp.className='ii-name';
      cap.innerHTML='';
      cap.appendChild(sp);
      if(keep)cap.appendChild(keep);
      wire(sp);
    }else if(keep&&keep.parentNode!==cap){cap.appendChild(keep)}
    sp.setAttribute('data-ii-k',id);
    sp.setAttribute('data-ii-orig',orig);
    if(!sp.hasAttribute('data-editing')&&sp.textContent!==text)sp.textContent=text;
    var p=cap.parentNode, rs=p&&p.querySelector('.ii-reset');
    if(p&&!rs){
      rs=document.createElement('button');
      rs.type='button';rs.className='ii-reset';rs.hidden=true;
      rs.setAttribute('aria-label','back to the first line');rs.title='back to the first line';rs.textContent='↺';
      rs.addEventListener('click',function(e){
        e.preventDefault();e.stopPropagation();
        var k=sp.getAttribute('data-ii-k'), o=sp.getAttribute('data-ii-orig')||'';
        if(sp.hasAttribute('data-editing')){sp.textContent=o;sp.removeAttribute('data-editing');sp.removeAttribute('contenteditable');sp.classList.remove('gjl-on')}
        revert(k,o);
      });
      if(cap.nextSibling)p.insertBefore(rs,cap.nextSibling);else p.appendChild(rs);
    }
    if(rs){rs.setAttribute('data-for',id);rs.hidden=!(modeOn()&&load()[id])}
  }

  function paintCaps(){
    sources().forEach(applySource);
    $$('.plate .cap, #lb .cap, #lb [class*="cap"]').forEach(function(cap){
      if(!cap.classList.contains('cap')&&cap.id!=='lbcap')return;
      var plate=cap.closest('section.plate')||(document.getElementById((cap.closest('#lb')&&$('#lb').getAttribute('data-k'))||'')||null);
      if(!plate&&cap.closest('#lb')){
        var k=$('#lb')&&$('#lb').getAttribute('data-k');
        plate=k&&document.getElementById(k);
      }
      var src=currentSource(plate);
      /* lightbox set */
      if(!src&&cap.closest('#lb')){
        /* keep applying against the plate current, already handled */
      }
      wrapCap(cap,src);
    });
  }
  function paintAll(){sources().forEach(applySource);paintCaps();if(!modeOn())endAll()}
  function endAll(){
    $$('.ii-name[data-editing]').forEach(function(el){commit(el,true)});
    $$('.ii-reset').forEach(function(b){b.hidden=true});
  }

  function wire(el){
    if(el._iiName)return;el._iiName=1;
    el.addEventListener('click',function(e){if(!modeOn())return;e.preventDefault();e.stopPropagation();start(el)});
    el.addEventListener('blur',function(){if(el.hasAttribute('data-editing'))commit(el)});
    el.addEventListener('paste',function(e){if(!el.hasAttribute('data-editing'))return;e.preventDefault();var t=clip((e.clipboardData||window.clipboardData).getData('text'));document.execCommand('insertText',false,t)});
    el.addEventListener('drop',function(e){e.preventDefault()});
    el.addEventListener('input',function(){
      if(!el.hasAttribute('data-editing'))return;
      var t=el.textContent;
      if(t.length>CAP||/[\r\n\t]/.test(t)||el.children.length){el.textContent=clip(t);caretEnd(el)}
      schedule(el);
    });
  }
  function start(el){
    if(!modeOn()||el.hasAttribute('data-editing'))return;
    el._old=el.textContent;
    el.setAttribute('data-editing','');
    el.classList.add('gjl-on');
    el.contentEditable=plainOK()?'plaintext-only':'true';
    el.spellcheck=false;
    el.setAttribute('role','textbox');
    el.focus();caretEnd(el);
  }
  function end(el){
    el.removeAttribute('contenteditable');el.removeAttribute('data-editing');el.classList.remove('gjl-on');
    try{getSelection().removeAllRanges()}catch(e){}
  }
  function commit(el,silent){
    if(!el.hasAttribute('data-editing'))return;
    var id=el.getAttribute('data-ii-k'), orig=el.getAttribute('data-ii-orig')||'', v=clip(el.textContent);
    put(id,v,orig);
    var src=sources().filter(function(s){return fieldId(s)===id})[0];
    if(src)src.setAttribute('data-cap',(v&&v!==orig)?v:orig);
    end(el);
    if(!silent)paintCaps();
  }
  function cancel(el){
    if(!el.hasAttribute('data-editing'))return;
    el.textContent=el._old||'';
    end(el);
    paintCaps();
  }
  function schedule(el){
    clearTimeout(timer);
    timer=setTimeout(function(){
      if(!el.hasAttribute('data-editing'))return;
      var id=el.getAttribute('data-ii-k'), orig=el.getAttribute('data-ii-orig')||'', v=clip(el.textContent);
      put(id,v,orig);
      var src=sources().filter(function(s){return fieldId(s)===id})[0];
      if(src)src.setAttribute('data-cap',(v&&v!==orig)?v:orig);
      var rs=el.parentNode&&el.parentNode.parentNode&&el.parentNode.parentNode.querySelector('.ii-reset[data-for="'+id+'"]');
      if(rs)rs.hidden=!(load()[id]);
    },waitMs());
  }

  window.addEventListener('keydown',function(e){
    var el=e.target;
    if(el&&el.classList&&el.classList.contains('ii-name')&&el.hasAttribute('data-editing')){
      if(e.key==='Tab')return;
      e.stopImmediatePropagation();
      if(e.key==='Enter'){e.preventDefault();commit(el);el.blur()}
      else if(e.key==='Escape'){e.preventDefault();cancel(el);el.blur()}
      return;
    }
    if(e.key==='e'||e.key==='E'){
      if(e.metaKey||e.ctrlKey||e.altKey)return;
      if(typingIn(el))return;
      e.preventDefault();
      setMode(!modeOn());
    }
  },true);
  document.addEventListener('click',function(e){
    var t=e.target&&e.target.closest&&e.target.closest('[data-namesedit],[data-namessend],#tune [data-reset],#tune [data-preset]');
    if(!t)return;
    var b=e.target.closest&&e.target.closest('[data-namesedit]');
    if(b&&!(b.closest&&b.closest('#tune'))){tset('namesedit',b.getAttribute('data-namesedit')==='1'?1:0)}
    var s=e.target.closest&&e.target.closest('[data-namessend]');
    if(s&&!(s.closest&&s.closest('#tune'))){tset('namessend',s.getAttribute('data-namessend')==='1'?1:0)}
    setTimeout(function(){syncFromTune();if(sendOn())scheduleSend();else paintSendDot('off')},0);
  });
  document.addEventListener('input',function(e){
    var t=e.target;if(!t||!t.getAttribute)return;
    if(t.getAttribute('data-k')!=='nameswait')return;
    if(!(t.closest&&t.closest('#tune')))tset('nameswait',+t.value);
    var out=t.nextElementSibling;if(out&&out.tagName==='OUTPUT')out.textContent=t.value;
    setTimeout(syncFromTune,0);
  });

  function stamp(){
    var d=new Date(), p=function(n){return (n<10?'0':'')+n};
    return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())+'-'+p(d.getHours())+p(d.getMinutes())+p(d.getSeconds());
  }
  function stampNice(){
    var d=new Date();
    try{return d.toLocaleString('en-US',{timeZone:'America/Los_Angeles',hour:'numeric',minute:'2-digit',month:'short',day:'numeric',year:'numeric'})+' Pacific'}catch(e){return d.toString()}
  }
  function editedList(){
    var out=[], store=load(), seen={};
    sources().forEach(function(el){
      rememberOrig(el);
      var id=fieldId(el);if(seen[id])return;seen[id]=1;
      if(!Object.prototype.hasOwnProperty.call(store,id))return;
      out.push({id:id,where:whereOf(el),original:origOf(el),new:store[id]});
    });
    /* include the Permanent Impermanence line and pitop title cards if he rewrote them */
    try{
      var line=localStorage.getItem('gj.pi.line'), base='It can be activated or left to rest.';
      if(line&&line!==base)out.push({id:'ii-line-pi',where:'Permanent Impermanence line (sky, Tune library, archive)',original:base,new:line});
    }catch(e){}
    try{
      var t=JSON.parse(localStorage.getItem('gj.ii.titles')||''), def={t1:'permanent impermanence',t2work:'Gill James work examples',t2pi:'Gill James permanent impermanence',t3:'work examples'};
      if(t&&typeof t==='object'){
        if(t.t1)out.push({id:'ii-titles-t1',where:'top screen, first title card',original:def.t1,new:t.t1});
        if(t.t2work)out.push({id:'ii-titles-t2-work',where:'top screen, middle title card (work examples)',original:def.t2work,new:t.t2work});
        if(t.t2pi)out.push({id:'ii-titles-t2-pi',where:'top screen, middle title card (permanent impermanence)',original:def.t2pi,new:t.t2pi});
        if(t.t3)out.push({id:'ii-titles-t3',where:'top screen, third title card',original:def.t3,new:t.t3});
      }
    }catch(e){}
    return out;
  }
  function readable(list, when){
    var b=['CKS naming edits',when,'',list.length?list.length+' edited field'+(list.length===1?'':'s')+':':'No edited fields yet.',''];
    list.forEach(function(f,i){
      b.push((i+1)+'. '+f.id);
      b.push('   Where: '+f.where);
      b.push('   Original: '+f.original);
      b.push('   New: '+f.new);
      b.push('');
    });
    b.push('--- JSON ---');
    b.push(JSON.stringify({when:when,fields:list},null,2));
    return b.join('\n');
  }
  function copyToCeo(){
    var when=stampNice(), list=editedList(), text=readable(list,when), data={when:when,fields:list};
    var json=JSON.stringify(data,null,2);
    function ok(){$$('.ii-ceo-ok').forEach(function(n){n.hidden=false;clearTimeout(n._t);n._t=setTimeout(function(){n.hidden=true},1800)})}
    function fail(){$$('.ii-ceo-ok').forEach(function(n){n.hidden=false;n.textContent='download ready';clearTimeout(n._t);n._t=setTimeout(function(){n.hidden=true;n.textContent='copied'},1800)})}
    var wrote=0;
    if(navigator.clipboard&&navigator.clipboard.writeText){
      navigator.clipboard.writeText(text).then(function(){wrote=1;ok()}).catch(fail);
    }else{
      try{var ta=document.createElement('textarea');ta.value=text;ta.setAttribute('readonly','');ta.style.position='fixed';ta.style.left='-9999px';document.body.appendChild(ta);ta.select();document.execCommand('copy');document.body.removeChild(ta);wrote=1;ok()}catch(e){fail()}
    }
    try{
      var blob=new Blob([json],{type:'application/json'});
      var a=document.createElement('a');
      a.href=URL.createObjectURL(blob);
      a.download='ii-names-edits-'+stamp()+'.json';
      document.body.appendChild(a);a.click();
      setTimeout(function(){URL.revokeObjectURL(a.href);if(a.parentNode)a.parentNode.removeChild(a)},500);
      if(!wrote)fail();
    }catch(e){if(!wrote)fail()}
  }

  function padHTML(){
    var on=modeOn(), wait=waitMs(), send=sendOn(), dot=send?(sendState||'offline'):'off';
    return '<div class="abc"><i class="tg" data-g="namesedit"></i><span>text edit</span>'+
      '<button type="button" data-namesedit="0"'+(on?'':' class="on"')+' aria-pressed="'+(!on)+'">off</button>'+
      '<button type="button" data-namesedit="1"'+(on?' class="on"':'')+' aria-pressed="'+on+'">on</button>'+
      '<span class="ii-send-dot" data-ii-send="'+dot+'" title="'+dot+'" aria-label="'+dot+'"></span></div>'+
      '<div class="abc"><i class="tg" data-g="namessend"></i><span>send saves</span>'+
      '<button type="button" data-namessend="0"'+(send?'':' class="on"')+' aria-pressed="'+(!send)+'">off</button>'+
      '<button type="button" data-namessend="1"'+(send?' class="on"':'')+' aria-pressed="'+send+'">on</button></div>'+
      '<label class="ii-names-row"><i class="tg" data-g="nameswait"></i><span class="tl">save delay</span>'+
      '<input type="range" data-k="nameswait" min="100" max="1000" step="50" value="'+wait+'"><output>'+wait+'</output></label>'+
      '<button type="button" class="ii-ceo" data-ii-ceo>Copy to CEO</button>'+
      '<span class="ii-ceo-ok" hidden>copied</span>';
  }
  function paintPad(box){
    if(!box)return;
    var on=modeOn(), wait=waitMs(), send=sendOn();
    $$('[data-namesedit]',box).forEach(function(b){
      var v=b.getAttribute('data-namesedit')==='1';
      b.classList.toggle('on',v===on);
      b.setAttribute('aria-pressed',String(v===on));
    });
    $$('[data-namessend]',box).forEach(function(b){
      var v=b.getAttribute('data-namessend')==='1';
      b.classList.toggle('on',v===send);
      b.setAttribute('aria-pressed',String(v===send));
    });
    paintSendDot(send?(sendState==='off'?'offline':sendState):'off');
    $$('input[data-k="nameswait"]',box).forEach(function(i){
      if(document.activeElement!==i)i.value=wait;
      var out=i.nextElementSibling,ws=String(wait);if(out&&out.tagName==='OUTPUT'&&out.textContent!==ws)out.textContent=ws;
    });
  }
  function injectTune(root){
    if(!root)return;
    var existing=root.querySelector('#ii-names-tune');
    if(existing)return;
    var body=root.querySelector('.tune-body')||root;
    var box=document.createElement('div');
    box.id='ii-names-tune';box.className='ii-names-pad';
    box.innerHTML=padHTML();
    body.insertBefore(box,body.firstChild);
    paintPad(box);
  }
  function injectStudy(){
    var P=document.getElementById('pistudy');if(!P)return;
    var existing=P.querySelector('#ii-names-study');
    if(existing)return;
    var box=document.createElement('div');box.id='ii-names-study';box.className='ii-names-pad';
    box.innerHTML=padHTML();
    var col=P.querySelector('.pib');
    var foot=P.querySelector('.pif');
    if(col)col.appendChild(box);
    else if(foot)P.insertBefore(box,foot);
    else P.appendChild(box);
    paintPad(box);
  }
  function paintChrome(){var t=document.getElementById('tune');injectTune(t);injectStudy();if(t)paintPad(t.querySelector('#ii-names-tune'));var p=document.getElementById('pistudy');if(p)paintPad(p.querySelector('#ii-names-study'))}

  document.addEventListener('click',function(e){
    var b=e.target&&e.target.closest&&e.target.closest('[data-ii-ceo]');
    if(!b)return;
    e.preventDefault();e.stopPropagation();
    copyToCeo();
  },true);

  var capObs=new MutationObserver(function(){if(paintCaps._w)return;paintCaps._w=1;requestAnimationFrame(function(){paintCaps._w=0;if(!$$('.ii-name[data-editing]').length)paintCaps()})});
  function watchCaps(){$$('.plate .cap, #lb .cap').forEach(function(c){if(c._iiObs)return;c._iiObs=1;try{capObs.observe(c,{childList:true,characterData:true,subtree:true})}catch(e){}})}

  var boot=function(){
    installDefaults();
    hookTuneStore();
    if(fromQuery())tset('namesedit',1);
    de.classList.toggle('ii-names',modeOn());
    sources().forEach(rememberOrig);
    paintAll();
    watchCaps();
    paintChrome();
    try{
      var ob=new MutationObserver(function(){injectTune(document.getElementById('tune'));injectStudy();watchCaps()});
      ob.observe(document.body,{childList:true,subtree:true});
    }catch(e){}
    restoreTuneThen(function(){
      syncFromTune();
      sendSessionStart();
    });
    try{
      window.addEventListener('focus',retrySend);
      document.addEventListener('visibilitychange',function(){if(!document.hidden)retrySend()});
    }catch(e){}
  };
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);
  else boot();

  window.GJIIN={mode:modeOn,setMode:setMode,edited:editedList,copy:copyToCeo};
})();
