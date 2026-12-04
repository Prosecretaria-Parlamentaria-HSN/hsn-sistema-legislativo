/* ── Pestaña Consultar (versión de prueba) ─────────────────────────────────
   Solo se activa con ?consultar=1 en el link. Sin el parámetro no hace nada.
   - Acopla el chat del asistente en la mitad izquierda.
   - La mitad derecha muestra la FICHA de la Orden del Día que mencione la respuesta.
   La ficha la arma el código con los datos del sistema (AYUDA_MEMORIA); no la genera la IA. */
(function(){
  var ON=false;try{ON=/[?&]consultar=1(?:&|$)/.test(location.search)}catch(e){}
  var tab=document.getElementById('main-consultar');
  if(!ON||!tab)return;
  function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]});}
  function norm(s){return String(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim();}
  var AM=(typeof AYUDA_MEMORIA!=='undefined'&&AYUDA_MEMORIA)?AYUDA_MEMORIA:[];
  var chatBox=document.getElementById('cs-chat'),fichaBox=document.getElementById('cs-ficha');
  var vistas=[],actual=null;

  /* botón en la barra de pestañas */
  var nav=document.querySelector('.main-nav');
  if(nav){
    var b=document.createElement('button');b.className='mtab-btn';b.setAttribute('data-main','consultar');b.setAttribute('data-ini','Co');b.title='Consultar';
    b.textContent='Consultar';b.onclick=function(){switchMain('consultar')};
    var ref=nav.querySelector('[data-main="sesext"]');
    if(ref&&ref.nextSibling)nav.insertBefore(b,ref.nextSibling);else nav.appendChild(b);
  }

  /* datos */
  function buscarOd(num,per){
    per=+per;if(per<100)per+=2000;
    for(var i=0;i<AM.length;i++){var a=AM[i];if(String(+a.numero)===String(+num)&&(+a.periodo===per))return a;}
    return null;
  }
  function claveOd(a){return a.numero+'/'+a.periodo;}
  function limpiarDesc(s){return String(s||'').replace(/\s*\((?:S|PE|CD|OV|OVD|JGM|P)-[^)]*\)\s*$/,'');}
  function comisionesUnicas(a){
    var vis={},out=[];
    (a.comisiones||[]).forEach(function(c){var k=norm(c).replace(/^de /,'');if(!vis[k]){vis[k]=1;out.push(c);}});
    /* preferir la forma "bonita" (con minúsculas) si hay duplicados */
    return out.map(function(c){return c===c.toUpperCase()?c.charAt(0)+c.slice(1).toLowerCase():c;});
  }
  function asuntoExt(a){
    try{var T=(SESEXT_DATA&&SESEXT_DATA.temas)||[];for(var i=0;i<T.length;i++){if(String(T[i].od_hsn)===String(+a.numero)&&+a.periodo===2026)return T[i];}}catch(e){}
    return null;
  }

  /* ficha */
  function vacio(){
    fichaBox.innerHTML='<div class="cs-vacio"><div class="ic">&#10022;</div><h3>La ficha se abre ac&aacute;</h3><p>Cuando una respuesta mencione una Orden del D&iacute;a, vas a ver su ficha con los datos del sistema.</p><div class="cs-ej">'+
      ['¿Qué ODs hay pendientes?','¿Qué Orden del Día tiene el Súper RIGI?','Contame la OD 530/26'].map(function(t){return '<button type="button" data-q="'+esc(t)+'">'+esc(t)+'</button>';}).join('')+'</div></div>';
  }
  function chips(){
    if(!vistas.length)return '';
    return '<div class="cs-lista"><span>Fichas de la conversaci&oacute;n ('+vistas.length+'):</span>'+vistas.map(function(k){return '<button type="button" class="cs-chip'+(actual===k?' on':'')+'" data-od="'+esc(k)+'">OD '+esc(k)+'</button>';}).join('')+'</div>';
  }
  function fichaHtml(a){
    var exps=(a.expedientes||[]);
    var ext=asuntoExt(a);
    var coms=comisionesUnicas(a);
    var firm=a.firmantesMayoria||[];
    var h=chips()+'<div class="cs-fh"><div class="cs-tp">ORDEN DEL D&Iacute;A</div><h3>OD '+esc(a.numero)+'/'+esc(a.periodo)+' &middot; '+esc(limpiarDesc(a.descripcion))+'</h3>'+
      '<span class="cs-pill">Pendiente de tratamiento</span>'+(a.categoria?'<span class="cs-pill az">'+esc(a.categoria)+'</span>':'')+(a.fechaDictamen?'<span class="cs-pill vd">Con dictamen</span>':'')+(ext?'<span class="cs-pill az">Asunto '+esc(ext.n)+' de Extraordinarias</span>':'')+'</div>';
    h+='<div class="cs-fb"><dl class="cs-kv">';
    if(exps.length)h+='<dt>Expediente</dt><dd>'+exps.map(function(x){return x.url?'<a class="cs-tag" href="'+esc(x.url)+'" target="_blank" rel="noopener">'+esc(x.codigo)+'</a>':'<span class="cs-tag">'+esc(x.codigo)+'</span>';}).join('')+'</dd>';
    if(a.origen)h+='<dt>Origen</dt><dd>'+esc(a.origen)+'</dd>';
    if(a.autor)h+='<dt>Autor</dt><dd>'+esc(a.autor)+'</dd>';
    if(a.comisionCabecera)h+='<dt>Comisi&oacute;n cabecera</dt><dd>'+esc(a.comisionCabecera)+'</dd>';
    if(coms.length>1)h+='<dt>Comisiones</dt><dd>'+esc(coms.join(' · '))+'</dd>';
    if(a.fechaDictamen)h+='<dt>Fecha del dictamen</dt><dd>'+esc(a.fechaDictamen)+'</dd>';
    if(a.tipoOD)h+='<dt>Tipo de OD</dt><dd>'+esc(String(a.tipoOD).charAt(0)+String(a.tipoOD).slice(1).toLowerCase())+'</dd>';
    h+='</dl>';
    if(firm.length)h+='<details class="cs-det"><summary>Firmantes del dictamen ('+firm.length+')</summary><p>'+esc(firm.join(', '))+'</p></details>';
    h+='<div><div class="cs-h4">D&oacute;nde seguirlo</div><div class="cs-btns">';
    exps.forEach(function(x){if(x.url)h+='<a class="cs-btn" href="'+esc(x.url)+'" target="_blank" rel="noopener">Ver '+esc(x.codigo)+' en el Senado</a>';});
    if(a.odLink)h+='<a class="cs-btn" href="'+esc(a.odLink)+'" target="_blank" rel="noopener">Texto del Orden del D&iacute;a (PDF)</a>';
    h+='<button type="button" class="cs-btn" data-ir="ayuda">Ver en Ayuda Memoria</button>';
    if(ext)h+='<button type="button" class="cs-btn" data-ir="sesext">Ver en Extraordinarias</button>';
    h+='</div></div></div><div class="cs-fa"><span>Datos del Sistema Legislativo HSN (se actualizan dos veces por d&iacute;a)</span><span>Verific&aacute; en la fuente oficial</span></div>';
    return h;
  }
  function abrir(k){
    var p=k.split('/'),a=buscarOd(p[0],p[1]);if(!a)return;
    actual=k;if(vistas.indexOf(k)<0)vistas.push(k);
    fichaBox.innerHTML=fichaHtml(a);fichaBox.scrollTop=0;
  }
  fichaBox.addEventListener('click',function(e){
    var t=e.target.closest?e.target.closest('button'):null;if(!t)return;
    if(t.hasAttribute('data-od')){abrir(t.getAttribute('data-od'));return;}
    if(t.hasAttribute('data-ir')){irA(t.getAttribute('data-ir'));return;}
    if(t.hasAttribute('data-q')){preguntar(t.getAttribute('data-q'));}
  });
  /* ir a Ayuda Memoria / Extraordinarias ya filtrado en el asunto de la ficha */
  function disparar(el,tipo){try{el.dispatchEvent(new Event(tipo,{bubbles:true}));}catch(e){}}
  function irA(donde){
    var a=actual?buscarOd.apply(null,actual.split('/')):null;
    if(donde==='ayuda'){
      switchMain('ayuda');
      if(typeof setAmVista==='function'){try{setAmVista('principal')}catch(e){}}
      ['am-comision-select','am-autor-select','am-bloque-select'].forEach(function(id){var el=document.getElementById(id);if(el&&el.value){el.value='';disparar(el,'change');}});
      var chip=document.querySelector('#am-chips .chip');if(chip&&!chip.classList.contains('on'))chip.click();
      var q=document.getElementById('am-search');
      if(q&&a){q.value=((a.expedientes||[])[0]||{}).codigo||('OD '+a.numero);disparar(q,'input');}
      var g=document.getElementById('am-grid');if(g&&g.scrollIntoView)g.scrollIntoView({block:'start'});
    }else if(donde==='sesext'){
      switchMain('sesext');
      var ch=document.querySelector('#sx-filtros [data-f="todos"]');if(ch)ch.click();
      var ex=a?asuntoExt(a):null,sq=document.getElementById('sx-q');
      if(sq&&ex){sq.value=((ex.expedientes||[])[0])||ex.titulo;disparar(sq,'input');}
    }else switchMain(donde);
    try{window.scrollTo(0,0)}catch(e){}
  }
  function preguntar(txt){
    var i=document.getElementById('gem-q');if(!i)return;
    i.value=txt;i.focus();
    var f=i.form;if(f&&f.requestSubmit)f.requestSubmit();else if(typeof gemEnviar==='function')gemEnviar();
  }

  /* detectar ODs mencionadas en cada respuesta del asistente */
  var RE=/(?:orden(?:es)? del d[ií]a|\bODs?\b)\s*(?:n[º°o.]*\s*)?(\d{1,4})\s*\/\s*(\d{2,4})/gi;
  function odsEn(texto){
    var out=[],m,v={};RE.lastIndex=0;
    while((m=RE.exec(texto))){var a=buscarOd(m[1],m[2]);if(a){var k=claveOd(a);if(!v[k]){v[k]=1;out.push(k);}}}
    return out;
  }
  function revisar(nodo){
    if(!nodo||nodo.nodeType!==1||!nodo.classList||!nodo.classList.contains('gem-a')||nodo.classList.contains('gem-wait')||nodo.getAttribute('data-cs'))return;
    var ods=odsEn(nodo.textContent||'');
    nodo.setAttribute('data-cs','1');
    if(!ods.length)return;
    ods.forEach(function(k){if(vistas.indexOf(k)<0)vistas.push(k);});
    var d=document.createElement('div');d.className='cs-vf';
    d.innerHTML='<span>Ver ficha:</span>'+ods.slice(0,6).map(function(k){return '<button type="button" class="cs-chip" data-od="'+esc(k)+'">OD '+esc(k)+'</button>';}).join('');
    nodo.appendChild(d);
    d.addEventListener('click',function(e){var t=e.target.closest('button');if(t&&t.hasAttribute('data-od'))abrir(t.getAttribute('data-od'));});
    if(ods.length===1)abrir(ods[0]);
    else if(actual)fichaBox.innerHTML=fichaHtml(buscarOd.apply(null,actual.split('/'))); /* refresca la lista de chips */
  }
  var obs=null;
  function vigilar(){
    var m=document.getElementById('gem-msgs');if(!m)return false;
    if(obs)obs.disconnect();
    obs=new MutationObserver(function(muts){muts.forEach(function(mu){[].forEach.call(mu.addedNodes,revisar);});});
    obs.observe(m,{childList:true});
    return true;
  }

  /* acoplar / desacoplar el panel del asistente */
  var panel=null;
  function acoplar(){
    panel=document.getElementById('gem-panel');if(!panel)return;
    chatBox.appendChild(panel);panel.classList.add('gem-dock','on');
    var fab=document.getElementById('gem-fab');if(fab)fab.style.display='none';
    if(!vigilar())setTimeout(vigilar,300);
    if(!actual&&!fichaBox.innerHTML)vacio();
  }
  function desacoplar(){
    if(!panel)return;
    panel.classList.remove('gem-dock','on');document.body.appendChild(panel);
    var fab=document.getElementById('gem-fab');if(fab)fab.style.display='';
  }
  /* el asistente se crea unos instantes después de cargar la página: reintentar hasta que exista */
  function intentar(n){
    if(!tab.classList.contains('active'))return;
    if(!document.getElementById('gem-panel')&&n<40){setTimeout(function(){intentar(n+1)},250);return;}
    acoplar();
  }
  new MutationObserver(function(){tab.classList.contains('active')?intentar(0):desacoplar();}).observe(tab,{attributes:true,attributeFilter:['class']});
  vacio();
  intentar(0);
  window.addEventListener('load',function(){setTimeout(function(){intentar(0)},400);});
})();
