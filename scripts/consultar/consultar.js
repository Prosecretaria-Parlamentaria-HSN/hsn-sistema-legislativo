/* ── Pestaña Consultar (versión de prueba) ─────────────────────────────────
   Pestaña activa para todos (ya no requiere ?consultar=1).
   - Acopla el chat del asistente en la mitad izquierda.
   - La mitad derecha muestra la FICHA de lo que mencione la respuesta: una Orden del Día pendiente
     (datos de AYUDA_MEMORIA) o una sanción del Senado (datos de SANCIONES_DATA y VOTACIONES_DATA).
   La ficha la arma el código con los datos del sistema; no la genera la IA. */
(function(){
  var ON=true;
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
    /* justo después de Inicio (si no hay Inicio, primero de todos) */
    var ref=nav.querySelector('[data-main="inicio"]');
    if(ref)nav.insertBefore(b,ref.nextSibling);else nav.insertBefore(b,nav.firstChild);
  }

  /* datos */
  function buscarOd(num,per){
    per=+per;if(per<100)per+=2000;
    for(var i=0;i<AM.length;i++){var a=AM[i];if(String(+a.numero)===String(+num)&&(+a.periodo===per))return a;}
    return null;
  }
  function claveOd(a){return 'OD:'+a.numero+'/'+a.periodo;}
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

  /* sanciones */
  var SA=(typeof SANCIONES_DATA!=='undefined'&&SANCIONES_DATA)?SANCIONES_DATA:[];
  function buscarSancion(exp){
    var mejor=null;
    for(var i=0;i<SA.length;i++){var x=SA[i];
      if(x.expediente!==exp||x.seccion==='preferencia')continue;
      if(!mejor||String(x.fecha_sesion)>String(mejor.fecha_sesion))mejor=x;}
    return mejor;
  }
  function claveSa(x){return 'SA:'+x.expediente+'@'+x.fecha_sesion;}
  function sancionDeClave(k){
    var m=/^SA:(.+)@(.+)$/.exec(k);if(!m)return null;
    for(var i=0;i<SA.length;i++){var x=SA[i];if(x.expediente===m[1]&&String(x.fecha_sesion)===m[2]&&x.seccion!=='preferencia')return x;}
    return null;
  }
  /* pliegos judiciales */
  function PL(){return (typeof PLIEGOS_DATA!=='undefined'&&PLIEGOS_DATA&&PLIEGOS_DATA.pliegos)||[];}
  function buscarPliego(exp){var L=PL();for(var i=0;i<L.length;i++){if(L[i].expediente===exp)return L[i];}return null;}
  function plDeClave(k){return k.indexOf('PL:')===0?buscarPliego(k.slice(3)):null;}
  var PL_EST={sancionado:['Acuerdo prestado','vd'],rechazado:['Rechazado','rj'],con_od:['Con orden del d\u00eda',''],sin_audiencia:['En comisi\u00f3n',''],dar_cuenta:['Para dar cuenta','az']};
  function titulo1(t){t=String(t||'').toLowerCase();var chicas={de:1,del:1,la:1,el:1,los:1,las:1,en:1,lo:1,y:1,e:1,al:1,a:1};return t.replace(/[^\s.()\/,-]+/g,function(w,pos){if(pos>0&&chicas[w])return w;return w.charAt(0).toUpperCase()+w.slice(1);});}
  function fichaPliego(p){
    var t=p.timeline||{},est=PL_EST[p.categoria]||[p.categoria,''];
    var h=chips()+'<div class="cs-fh"><div class="cs-tp">PLIEGO JUDICIAL &middot; '+esc(String(p.rango||'').toUpperCase())+'</div><h3>'+esc(titulo1(p.candidato))+'</h3>'+
      '<span class="cs-pill '+est[1]+'">'+esc(est[0])+'</span>'+(p.provincia?'<span class="cs-pill az">'+esc(p.provincia)+'</span>':'')+(p.fuero&&p.fuero!=='Otros'?'<span class="cs-pill">'+esc(p.fuero)+'</span>':'')+'</div>'+
      '<div class="cs-fb"><dl class="cs-kv">'+
      '<dt>Cargo</dt><dd>'+esc(titulo1(p.cargo))+'</dd>'+
      '<dt>Expediente</dt><dd>'+(p.url?'<a class="cs-tag" href="'+esc(p.url)+'" target="_blank" rel="noopener">'+esc(p.expediente)+'</a>':'<span class="cs-tag">'+esc(p.expediente)+'</span>')+'</dd>';
    var pasos='';
    if(t.ingreso)pasos+='<li>Ingres&oacute; al Senado: '+esc(t.ingreso)+'</li>';
    if(t.dado_cuenta&&(t.dado_cuenta.fecha||t.dado_cuenta.sesion))pasos+='<li>Se dio cuenta en sesi&oacute;n'+(t.dado_cuenta.sesion?' N&ordm; '+esc(t.dado_cuenta.sesion):'')+(t.dado_cuenta.fecha?' ('+esc(t.dado_cuenta.fecha)+')':'')+'</li>';
    if(t.audiencia)pasos+='<li>Audiencia p&uacute;blica realizada: '+esc(t.audiencia)+'</li>';
    else if(p.audiencia_programada)pasos+='<li>Audiencia p&uacute;blica programada: '+esc(typeof p.audiencia_programada==='string'?p.audiencia_programada:(p.audiencia_programada.fecha||''))+'</li>';
    if(t.orden_del_dia){var od=t.orden_del_dia,odA=buscarOd(od.numero,od.anio);pasos+='<li>Dictamen'+(od.fecha_dictamen?' del '+esc(od.fecha_dictamen):'')+' &middot; '+(odA?'<button type="button" class="cs-chip" data-od="'+esc(claveOd(odA))+'">OD '+esc(od.numero)+'/'+esc(od.anio)+'</button>':'OD '+esc(od.numero)+'/'+esc(od.anio))+(od.firmantes&&od.firmantes.length?' &middot; '+od.firmantes.length+' firmantes':'')+'</li>';}
    if(t.sancion)pasos+='<li>Acuerdo prestado en sesi&oacute;n: '+esc(t.sancion)+'</li>';
    if(t.rechazo)pasos+='<li>Rechazado: '+esc(t.rechazo)+'</li>';
    var sp=buscarSancion(p.expediente),vt2='';if(sp){try{vt2=sancVotoResumen(sp)}catch(e){}}
    h+='</dl>'+(pasos?'<div><div class="cs-h4">Recorrido</div><ul class="cs-tl">'+pasos+'</ul></div>':'')+(vt2?'<div><div class="cs-h4">C&oacute;mo se vot&oacute;</div>'+vt2+'</div>':'')+
      '<div><div class="cs-h4">D&oacute;nde seguirlo</div><div class="cs-btns">'+(p.url?'<a class="cs-btn" href="'+esc(p.url)+'" target="_blank" rel="noopener">Ver '+esc(p.expediente)+' en el Senado</a>':'')+'<button type="button" class="cs-btn" data-ir="pliegos">Ver en Pliegos judiciales</button>'+(sp?'<button type="button" class="cs-btn" data-ir="sanciones">Ver en Sanciones HSN</button>':'')+'</div></div></div>'+
      '<div class="cs-fa"><span>Datos del Sistema Legislativo HSN (se actualizan dos veces por d&iacute;a)</span><span>Verific&aacute; en la fuente oficial</span></div>';
    return h;
  }
  /* proyectos */
  function prCodigo(p){return p.origen+'-'+p.nro+'/'+String(p.anio).slice(-2);}
  function prDeClave(k){if(k.indexOf('PR:')!==0)return null;var e=parseExpNumero(k.slice(3));return e?proyectoDeExp(e):null;}
  function fichaProyecto(p){
    var cod=prCodigo(p),pills='';
    var est=[];
    if(p.sancionado)pills+='<span class="cs-pill vd">Sancionado'+(p.ley_numero?' &middot; Ley N&ordm; '+esc(p.ley_numero):'')+'</span>';
    if(p.archivado)pills+='<span class="cs-pill">Archivado</span>';
    if(p.caduca)pills+='<span class="cs-pill rj">Caducado</span>';
    if(!p.sancionado&&!p.archivado&&!p.caduca)pills+='<span class="cs-pill">'+(p.od?'Con orden del d&iacute;a':'En tr&aacute;mite')+'</span>';
    pills+='<span class="cs-pill az">'+esc(p.tipo_label||p.tipo||'')+'</span>';
    var autores=lista(p.autores).map(nombreProp),co=lista(p.coautores).map(nombreProp);
    var h=chips()+'<div class="cs-fh"><div class="cs-tp">PROYECTO &middot; '+esc(String(p.tipo_label||p.tipo||'').toUpperCase())+'</div><h3>'+esc(cod)+' &middot; '+esc(limpiarDesc(p.extracto)||cod)+'</h3>'+pills+'</div>'+
      '<div class="cs-fb"><dl class="cs-kv"><dt>Expediente</dt><dd><a class="cs-tag" href="'+esc(p.url||'#')+'" target="_blank" rel="noopener">'+esc(cod)+'</a></dd>';
    if(autores.length)h+='<dt>'+(autores.length>1?'Autores':'Autor/a')+'</dt><dd>'+esc(autores.join('; '))+'</dd>';
    if(co.length)h+='<dt>Coautores</dt><dd>'+esc(co.join('; '))+'</dd>';
    if(lista(p.bloques).length)h+='<dt>Bloque</dt><dd>'+esc(lista(p.bloques).join(' \u00b7 '))+'</dd>';
    if(lista(p.provincias).length)h+='<dt>Provincia</dt><dd>'+esc(lista(p.provincias).join(' \u00b7 '))+'</dd>';
    if(lista(p.comisiones).length)h+='<dt>Comisiones</dt><dd>'+esc(lista(p.comisiones).join(' \u00b7 '))+'</dd>';
    if(p.fecha)h+='<dt>Ingres&oacute;</dt><dd>'+esc(p.fecha)+'</dd>';
    if(p.fecha_dictamen)h+='<dt>Dictamen</dt><dd>'+esc(p.fecha_dictamen)+'</dd>';
    if(p.od){var odA=buscarOd(p.od.nro_od,p.od.anio_od);h+='<dt>Orden del D&iacute;a</dt><dd>'+(odA?'<button type="button" class="cs-chip" data-od="'+esc(claveOd(odA))+'">OD '+esc(p.od.nro_od)+'/'+esc(p.od.anio_od)+'</button>':'OD '+esc(p.od.nro_od)+'/'+esc(p.od.anio_od))+'</dd>';}
    h+='</dl>';
    var tl=[];try{tl=String(gemLineaTiempoTxt(p)).split('\n').filter(function(l){return l.indexOf('- ')===0;}).map(function(l){return l.slice(2).replace(/\s*\([^)]*\)\.?$/,function(m){return /Ingres/.test(l)?'.':m;});});}catch(e){}
    tl=tl.map(function(l){return l.replace(/^\(sin fecha exacta\)\s*/,'');}).filter(function(l,i,a){return a.indexOf(l)===i;});
    if(tl.length)h+='<div><div class="cs-h4">Recorrido</div><ul class="cs-tl">'+tl.map(function(l){return '<li>'+esc(l)+'</li>';}).join('')+'</ul></div>';
    var sa=buscarSancion(cod);
    h+='<div><div class="cs-h4">D&oacute;nde seguirlo</div><div class="cs-btns">'+(p.url?'<a class="cs-btn" href="'+esc(p.url)+'" target="_blank" rel="noopener">Ver '+esc(cod)+' en el Senado</a>':'')+'<button type="button" class="cs-btn" data-ir="proyecto">Ver en Proyectos</button>'+(sa?'<button type="button" class="cs-btn" data-ir="sanciones">Ver en Sanciones HSN</button>':'')+'</div></div></div>'+
      '<div class="cs-fa"><span>Datos del Sistema Legislativo HSN (se actualizan dos veces por d&iacute;a)</span><span>Verific&aacute; en la fuente oficial</span></div>';
    return h;
  }
  /* comisiones */
  function comList(){return (typeof COMISIONES!=='undefined'&&COMISIONES)||[];}
  function comNorm(s){try{return gemNorm(s)}catch(e){return String(s||'').toLowerCase();}}
  function comDeClave(k){if(k.indexOf('CO:')!==0)return null;var n=k.slice(3),L=comList();for(var i=0;i<L.length;i++){if(L[i].nombre===n)return L[i];}return null;}
  function comIdx(c){return comList().indexOf(c);}
  function comProxima(c){
    var out=null,nn=comNorm(nombreCom(c.nombre)),ahora=new Date().toISOString().slice(0,16);
    try{(AGENDA||[]).forEach(function(r){
      if(r.suspendida||!r.fecha_iso||r.fecha_iso.slice(0,16)<ahora)return;
      if(!(r.comisiones||[]).some(function(x){return comNorm(x).replace(/^de /,'')===nn;}))return;
      if(!out||r.fecha_iso<out.fecha_iso)out=r;});}catch(e){}
    return out;
  }
  function comOds(c){
    var nn=comNorm(nombreCom(c.nombre)),vis={},n=0;
    AM.forEach(function(a){if(comNorm(a.comisionCabecera||'').replace(/^de /,'')!==nn)return;var k=a.numero+'|'+a.periodo;if(!vis[k]){vis[k]=1;n++;}});
    return n;
  }
  function fichaComision(c){
    var I=c.integrantes||c.miembros||[],rol={};
    I.forEach(function(m){var r=String(m.rol||'').toLowerCase();if(r)(rol[r]=rol[r]||[]).push(nombreProp(m.nombre));});
    function r1(re){for(var k in rol){if(re.test(k))return rol[k].join('; ');}return '';}
    var pres=r1(/^president/),vice=r1(/^vice/),sec=r1(/^secret/),nm=nombreCom(c.nombre);
    var bl={};I.forEach(function(m){var b=m.bloque||'S/D';bl[b]=(bl[b]||0)+1;});
    var bls=Object.keys(bl).sort(function(a,b){return bl[b]-bl[a];});
    var px=comProxima(c),nOd=comOds(c);
    var h=chips()+'<div class="cs-fh"><div class="cs-tp">COMISI&Oacute;N PERMANENTE</div><h3>'+esc('Comisión de '+nm)+'</h3>'+
      '<span class="cs-pill az">'+I.length+(c.cupo?' de '+esc(c.cupo):'')+' integrantes</span>'+(c.cupo&&I.length<c.cupo?'<span class="cs-pill">'+(c.cupo-I.length)+' lugar(es) sin cubrir</span>':'')+'</div>'+
      '<div class="cs-acc"><div class="cs-btns"><button type="button" class="cs-btn" data-ir="comision">Ver en Comisiones</button>'+(nOd?'<button type="button" class="cs-btn" data-ir="odcom">Ver sus &oacute;rdenes del d&iacute;a ('+nOd+')</button>':'')+'</div></div>'+
      '<div class="cs-fb"><dl class="cs-kv">'+
      '<dt>Presidente/a</dt><dd>'+esc(pres||'El sistema no lo informa')+'</dd>'+
      (vice?'<dt>Vicepresidente/a</dt><dd>'+esc(vice)+'</dd>':'')+(sec?'<dt>Secretario/a</dt><dd>'+esc(sec)+'</dd>':'')+
      '<dt>Proyectos girados</dt><dd>'+(c.nProyectos!=null?esc(c.nProyectos):'s/d')+'</dd>'+
      '<dt>&Oacute;rdenes del d&iacute;a pendientes</dt><dd>'+nOd+'</dd>'+
      '<dt>Pr&oacute;xima reuni&oacute;n</dt><dd>'+(px?esc((px.dia?String(px.dia).charAt(0)+String(px.dia).slice(1).toLowerCase()+' ':'')+(px.fecha_completa||px.fecha)+(px.hora?' &middot; '+px.hora+' hs':'')+(px.salon?' &middot; sal&oacute;n '+px.salon:'')):'Sin reuniones programadas en el sistema')+'</dd></dl>'+
      '<div><div class="cs-h4">Composici&oacute;n por bloque</div><div>'+bls.map(function(b){return '<span class="cs-tag">'+esc(capitulos(b))+' &middot; '+bl[b]+'</span>';}).join('')+'</div></div>'+
      (I.length?'<details class="cs-det"><summary>Ver los '+I.length+' integrantes</summary><ul class="cs-int">'+I.map(function(m){return '<li><b>'+esc(nombreProp(m.nombre))+'</b>'+(m.rol?' <i>('+esc(String(m.rol).toLowerCase())+')</i>':'')+'<span>'+esc(capitulos(m.bloque||''))+'</span></li>';}).join('')+'</ul></details>':'')+
      '</div><div class="cs-fa"><span>Datos del Sistema Legislativo HSN (se actualizan dos veces por d&iacute;a)</span><span>Verific&aacute; en la fuente oficial</span></div>';
    return h;
  }
  function comisionesEn(texto){
    var n=comNorm(texto),out=[];
    comList().forEach(function(c){
      var nm=comNorm(nombreCom(c.nombre)).replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
      if(new RegExp('comisi(?:on|ones) (?:permanentes? )?(?:de la |del |de los |de las |de )?'+nm).test(n))out.push('CO:'+c.nombre);
    });
    return out;
  }
  function nombreProp(n){try{return sancNombre(n)}catch(e){return n}}
  function lista(v){return Array.isArray(v)?v:(v?[v]:[])}
  function fichaSancion(x){
    var exp=parseExpNumero(x.expediente),p=exp?proyectoDeExp(exp):null;
    var urlExp=(p&&p.url)?p.url:(exp?'https://www.senado.gob.ar/parlamentario/comisiones/verExp/'+exp.nro+'.'+String(exp.anio).slice(-2)+'/'+exp.origen+'/PL':'');
    var sec=(typeof SANC_SECCION_LABEL!=='undefined'&&SANC_SECCION_LABEL[x.seccion])||x.seccion;
    var titulo=p&&p.extracto?p.extracto:(x.seccion==='acuerdo'?'Acuerdo del Senado ('+x.expediente+')':'Expediente '+x.expediente);
    var autores=lista(p&&p.autores).map(nombreProp),co=lista(p&&p.coautores).map(nombreProp);
    var h=chips()+'<div class="cs-fh"><div class="cs-tp">SANCI&Oacute;N DEL SENADO &middot; '+esc(String(sec).toUpperCase())+'</div><h3>'+esc(x.expediente)+' &middot; '+esc(titulo)+'</h3>'+
      '<span class="cs-pill vd">'+esc(String(x.resultado||'Aprobado').charAt(0)+String(x.resultado||'Aprobado').slice(1).toLowerCase())+'</span>'+
      '<span class="cs-pill az">Sesi&oacute;n del '+esc(fechaSesionDisplay(x.fecha_sesion))+'</span>'+
      (p&&p.ley_numero?'<span class="cs-pill az">Ley N&ordm; '+esc(p.ley_numero)+'</span>':'')+(x.od_nro?'<span class="cs-pill az">OD N&ordm; '+esc(x.od_nro)+'</span>':'')+'</div>';
    h+='<div class="cs-fb"><dl class="cs-kv"><dt>Expediente</dt><dd>'+(urlExp?'<a class="cs-tag" href="'+esc(urlExp)+'" target="_blank" rel="noopener">'+esc(x.expediente)+'</a>':'<span class="cs-tag">'+esc(x.expediente)+'</span>')+'</dd>';
    if(autores.length)h+='<dt>'+(autores.length>1?'Autores':'Autor/a')+'</dt><dd>'+esc(autores.join('; '))+'</dd>';
    if(co.length)h+='<dt>Coautores</dt><dd>'+esc(co.join('; '))+'</dd>';
    if(p&&lista(p.bloques).length)h+='<dt>Bloque</dt><dd>'+esc(lista(p.bloques).join(' · '))+'</dd>';
    if(p&&lista(p.comisiones).length)h+='<dt>Comisiones</dt><dd>'+esc(lista(p.comisiones).join(' · '))+'</dd>';
    if(p&&p.fecha)h+='<dt>Ingres&oacute;</dt><dd>'+esc(p.fecha)+'</dd>';
    if(p&&p.fecha_dictamen)h+='<dt>Dictamen</dt><dd>'+esc(p.fecha_dictamen)+'</dd>';
    if(x.od_nro)h+='<dt>Orden del D&iacute;a</dt><dd>OD N&ordm; '+esc(x.od_nro)+'</dd>';
    h+='<dt>Sesi&oacute;n</dt><dd>'+esc(fechaSesionDisplay(x.fecha_sesion))+(x.nro_boletin?' &middot; Bolet&iacute;n '+esc(x.nro_boletin):'')+'</dd>';
    if(p&&p.ley_numero)h+='<dt>Ley</dt><dd>N&ordm; '+esc(p.ley_numero)+(p.fecha_ley?' &middot; '+esc(p.fecha_ley):'')+'</dd>';
    if(x.observaciones&&x.observaciones!=='-')h+='<dt>Observaciones</dt><dd>'+esc(x.observaciones)+'</dd>';
    var otras=SA.filter(function(o){return o.expediente===x.expediente&&o.seccion!=='preferencia'&&String(o.fecha_sesion)!==String(x.fecha_sesion);}).sort(function(m,n){return String(n.fecha_sesion).localeCompare(String(m.fecha_sesion));});
    if(otras.length)h+='<dt>Tambi&eacute;n se trat&oacute;</dt><dd>'+otras.map(function(o){return '<button type="button" class="cs-chip" data-od="'+esc(claveSa(o))+'">'+esc(fechaSesionDisplay(o.fecha_sesion))+(o.od_nro?' (OD '+esc(o.od_nro)+')':'')+'</button>';}).join(' ')+'</dd>';
    h+='</dl>';
    var vt='';try{vt=sancVotoResumen(x)}catch(e){}
    if(vt)h+='<div><div class="cs-h4">C&oacute;mo se vot&oacute;</div>'+vt+'</div>';
    h+='<div><div class="cs-h4">D&oacute;nde seguirlo</div><div class="cs-btns">'+(urlExp?'<a class="cs-btn" href="'+esc(urlExp)+'" target="_blank" rel="noopener">Ver '+esc(x.expediente)+' en el Senado</a>':'')+
      '<button type="button" class="cs-btn" data-ir="sanciones">Ver en Sanciones HSN</button>'+(p?'<button type="button" class="cs-btn" data-ir="proyecto">Ver el proyecto</button>':'')+'</div></div></div>'+
      '<div class="cs-fa"><span>Datos del Sistema Legislativo HSN (se actualizan dos veces por d&iacute;a)</span><span>Verific&aacute; en la fuente oficial</span></div>';
    return h;
  }

  /* ficha */
  function vacio(){
    fichaBox.innerHTML='<div class="cs-vacio"><div class="ic">&#10022;</div><h3>La ficha se abre ac&aacute;</h3><p>Cuando una respuesta mencione un proyecto, una Orden del D&iacute;a, una sanci&oacute;n, una comisi&oacute;n o un pliego, vas a ver su ficha ac&aacute; con los datos del sistema.</p><div class="cs-ej">'+
      ['¿Qué ODs hay pendientes?','¿Qué Orden del Día tiene el Súper RIGI?','Contame la OD 530/26','¿Qué se aprobó en la última sesión?'].map(function(t){return '<button type="button" data-q="'+esc(t)+'">'+esc(t)+'</button>';}).join('')+'</div></div>';
  }
  function etiqueta(k){return k.indexOf('OD:')===0?'OD '+k.slice(3):(k.indexOf('SA:')===0?k.slice(3).split('@')[0]:((k.indexOf('PL:')===0||k.indexOf('PR:')===0)?k.slice(3):(k.indexOf('CO:')===0?nombreComCorto(k.slice(3)):k)));}
  function chips(){
    if(!vistas.length)return '';
    return '<div class="cs-lista"><span>Fichas de la conversaci&oacute;n ('+vistas.length+'):</span>'+vistas.map(function(k){return '<button type="button" class="cs-chip'+(actual===k?' on':'')+'" data-od="'+esc(k)+'">'+esc(etiqueta(k))+'</button>';}).join('')+'</div>';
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
  function htmlDe(k){
    if(k.indexOf('OD:')===0){var p=k.slice(3).split('/'),a=buscarOd(p[0],p[1]);return a?fichaHtml(a):'';}
    if(k.indexOf('PL:')===0){var pl=plDeClave(k);return pl?fichaPliego(pl):'';}
    if(k.indexOf('PR:')===0){var pr=prDeClave(k);return pr?fichaProyecto(pr):'';}
    if(k.indexOf('CO:')===0){var co=comDeClave(k);return co?fichaComision(co):'';}
    var x=sancionDeClave(k);return x?fichaSancion(x):'';
  }

  /* retoque de formato: título en minúsculas, datos en tarjetas, recorrido en línea de tiempo, botones al pie */
  var SIGLAS={inssjp:'INSSJP',ucr:'UCR',pro:'PRO',lla:'LLA',pj:'PJ',caba:'CABA',pen:'PEN',ara:'ARA',inta:'INTA',afip:'AFIP',anses:'ANSES',pami:'PAMI',onu:'ONU',uba:'UBA',rigi:'RIGI',dnu:'DNU',iva:'IVA',eeuu:'EEUU',ee:'EE',uu:'UU',pyme:'PyME',pymes:'PyMEs',mercosur:'Mercosur',unesco:'UNESCO',oea:'OEA',inadi:'INADI',indec:'INDEC',conicet:'CONICET',senasa:'SENASA',ypf:'YPF',arsat:'ARSAT',ii:'II',iii:'III',iv:'IV',vi:'VI',vii:'VII',viii:'VIII',ix:'IX',xx:'XX',xxi:'XXI'};
  var CHICAS={de:1,del:1,la:1,el:1,los:1,las:1,en:1,lo:1,y:1,e:1,al:1,a:1,con:1,por:1,para:1,que:1,su:1,sus:1,o:1,u:1,se:1,un:1,una:1,sobre:1};
  function esMayus(t){var l=String(t).replace(/[^A-Za-zÀ-ÿ]/g,'');return l.length>8&&l===l.toUpperCase();}
  var LUGARES=['ciudad autónoma de buenos aires','república argentina','buenos aires','catamarca','chaco','chubut','córdoba','corrientes','entre ríos','formosa','jujuy','la pampa','la rioja','mendoza','misiones','neuquén','río negro','salta','san juan','san luis','santa cruz','santa fe','santiago del estero','tierra del fuego','tucumán','argentina','senado','nación argentina','malvinas','poder ejecutivo nacional','poder ejecutivo','poder judicial','congreso'];
  var ABREV=/(?:^|\s)(prov|dr|dra|art|arts|nro|n|cdad|pcia|ref|sr|sra|ing|lic|gral|av|ptdo|dpto|expte|inc)\.$/;
  function oracion(t){
    var s=String(t||'').toLowerCase().replace(/\s+\./g,'.').replace(/[a-záéíóúñü]+/g,function(w){return SIGLAS[w]||w;});
    s=s.replace(/(^|[.:;]\s+|["“(]\s*)([a-záéíóúñ])/g,function(m,p,c,off){
      if(off>0&&/[.]\s+$/.test(p)&&ABREV.test(s.slice(0,off+p.length-1).replace(/\s+$/,'')+''))return m;
      return p+c.toUpperCase();});
    LUGARES.forEach(function(l){
      var lp=l.replace(/á/g,'[áa]').replace(/é/g,'[eé]').replace(/í/g,'[ií]').replace(/ó/g,'[oó]').replace(/ú/g,'[uú]');var re=new RegExp('(^|[^a-záéíóúñ])'+lp+'(?![a-záéíóúñ])','g');
      s=s.replace(re,function(m,p){return p+l.replace(/(^|\s)([a-záéíóúñ])/g,function(x,a,c){return a+c.toUpperCase();}).replace(/ (De|Del|La|Los|Las|Y)\b/g,function(x){return x.toLowerCase();});});
    });
    return s;
  }
  function capitulos(t){return titulo1(t).replace(/[A-Za-zÀ-ÿ]+/g,function(w){return SIGLAS[w.toLowerCase()]||w;});}
  function pulir(box){
    try{
      var h=box.querySelector('.cs-fh h3');
      if(h&&!h.getAttribute('data-p')){
        h.setAttribute('data-p','1');
        var t=h.textContent,i=t.indexOf(' · ');
        if(i>0&&i<16){
          var cod=t.slice(0,i),tit=t.slice(i+3);
          if(esMayus(tit))tit=oracion(tit);
          var tp=box.querySelector('.cs-tp');
          h.textContent=tit;
          if(tp){var c=document.createElement('span');c.className='cs-cod';c.textContent=cod;tp.appendChild(c);}
        }else if(esMayus(t))h.textContent=oracion(t);
      }
      [].forEach.call(box.querySelectorAll('dl.cs-kv'),function(dl){
        var wrap=document.createElement('div');wrap.className='cs-cards';
        var kids=[].slice.call(dl.children);
        for(var j=0;j<kids.length-1;j+=2){
          var dt=kids[j],dd=kids[j+1];if(dt.tagName!=='DT'||dd.tagName!=='DD')continue;
          var lab=dt.textContent,card=document.createElement('div');
          var txt=dd.textContent;
          if(!dd.children.length&&/[A-Z\u00c0-\u00dd]{3}/.test(txt)&&txt===txt.toUpperCase()&&!/^expediente$/i.test(lab))dd.textContent=capitulos(txt);
          if(/^expediente$/i.test(lab)&&box.querySelector('.cs-cod'))continue;
          var ancho=/comisi|cargo|autor|coautor|observ/i.test(lab)||txt.length>42;
          card.className='cs-card'+(ancho?' w':'');
          card.innerHTML='<div class="l"></div><div class="v"></div>';
          card.firstChild.textContent=lab;card.lastChild.innerHTML=dd.innerHTML;
          wrap.appendChild(card);
        }
        dl.parentNode.replaceChild(wrap,dl);
      });
      [].forEach.call(box.querySelectorAll('.cs-tl li'),function(li){
        if(li.getAttribute('data-p'))return;li.setAttribute('data-p','1');
        var m=/^(\d{2}\/\d{2}\/\d{4})\s*:\s*([\s\S]*)$/.exec(li.textContent);
        if(m&&!li.querySelector('button')){li.innerHTML='<span class="cs-fecha"></span><span class="cs-tx"></span>';li.firstChild.textContent=m[1];li.lastChild.textContent=m[2].replace(/[A-Z\u00c1\u00c9\u00cd\u00d3\u00da\u00d1][A-Z\u00c1\u00c9\u00cd\u00d3\u00da\u00d1 ,]{10,}/g,function(x){return capitulos(x);});}
        else if(!li.querySelector('button'))li.textContent=li.textContent.replace(/[A-Z\u00c1\u00c9\u00cd\u00d3\u00da\u00d1][A-Z\u00c1\u00c9\u00cd\u00d3\u00da\u00d1 ,]{10,}/g,function(x){return capitulos(x);});
      });
      [].forEach.call(box.querySelectorAll('.cs-btns'),function(b){var bl=b.parentNode,fh=box.querySelector('.cs-fh');if(bl&&fh&&bl.parentNode&&bl.parentNode.classList.contains('cs-fb')){var h4=bl.querySelector('.cs-h4');if(h4)h4.parentNode.removeChild(h4);bl.className='cs-acc';fh.parentNode.insertBefore(bl,fh.nextSibling);}});
    }catch(e){}
  }

  /* PDF de la ficha: imprime solo la ficha (en el diálogo se elige "Guardar como PDF") */
  function ponerBotonPdf(box){
    var acc=box.querySelector('.cs-btns');if(!acc||box.querySelector('.cs-pdf'))return;
    var b=document.createElement('button');b.type='button';b.className='cs-btn cs-pdf';b.innerHTML='&#11015; Descargar PDF';b.setAttribute('data-pdf','1');acc.appendChild(b);
    if(!box.querySelector('.cs-print-head')){
      var ph=document.createElement('div');ph.className='cs-print-head';
      box.insertBefore(ph,box.firstChild);
    }
  }
  function imprimirFicha(){
    var ph=fichaBox.querySelector('.cs-print-head');
    var d=new Date(),p2=function(n){return ('0'+n).slice(-2);};
    var cuando=p2(d.getDate())+'/'+p2(d.getMonth()+1)+'/'+d.getFullYear()+' '+p2(d.getHours())+':'+p2(d.getMinutes());
    if(ph)ph.innerHTML='<b>Senado de la Naci&oacute;n Argentina &middot; Prosecretar&iacute;a Parlamentaria</b><br>Sistema Legislativo HSN &middot; Ficha generada el '+cuando+' con datos del sistema. Verificar en la fuente oficial.';
    var dets=[].slice.call(fichaBox.querySelectorAll('details'));dets.forEach(function(x){x._abierto=x.open;x.open=true;});
    var tit=document.title,h3=fichaBox.querySelector('.cs-fh h3'),cod=fichaBox.querySelector('.cs-cod');
    document.title='Ficha '+(cod?cod.textContent:(h3?h3.textContent.slice(0,40):''))+' - HSN';
    var clon=document.createElement('div');clon.id='cs-print-clone';clon.className='cs-ficha';clon.innerHTML=fichaBox.innerHTML;
    [].forEach.call(clon.querySelectorAll('.cs-lista,.cs-acc'),function(x){x.parentNode.removeChild(x);});
    document.body.appendChild(clon);document.body.classList.add('cs-print');
    function fin(){document.body.classList.remove('cs-print');if(clon.parentNode)clon.parentNode.removeChild(clon);document.title=tit;dets.forEach(function(x){x.open=!!x._abierto;});window.removeEventListener('afterprint',fin);}
    window.addEventListener('afterprint',fin);
    setTimeout(function(){try{window.print();}catch(e){fin();}},50);
  }
  function abrir(k){
    var h=htmlDe(k);if(!h)return;
    actual=k;if(vistas.indexOf(k)<0)vistas.push(k);
    fichaBox.innerHTML=htmlDe(k);pulir(fichaBox);ponerBotonPdf(fichaBox);fichaBox.scrollTop=0;
  }
  fichaBox.addEventListener('click',function(e){
    var t=e.target.closest?e.target.closest('button'):null;if(!t)return;
    if(t.hasAttribute('data-pdf')){imprimirFicha();return;}
    if(t.hasAttribute('data-od')){abrir(t.getAttribute('data-od'));return;}
    if(t.hasAttribute('data-ir')){irA(t.getAttribute('data-ir'));return;}
    if(t.hasAttribute('data-q')){preguntar(t.getAttribute('data-q'));}
  });
  /* ir a Ayuda Memoria / Extraordinarias ya filtrado en el asunto de la ficha */
  function disparar(el,tipo){try{el.dispatchEvent(new Event(tipo,{bubbles:true}));}catch(e){}}
  function irA(donde){
    var a=null;if(actual&&actual.indexOf('OD:')===0){var pp=actual.slice(3).split('/');a=buscarOd(pp[0],pp[1]);}
    var sx=actual&&actual.indexOf('SA:')===0?sancionDeClave(actual):null;
    if(donde==='comision'&&actual&&actual.indexOf('CO:')===0){var cc=comDeClave(actual);switchMain('comisiones');if(cc&&typeof abrirComision==='function')abrirComision(comIdx(cc));}
    else if(donde==='odcom'&&actual&&actual.indexOf('CO:')===0){var c2=comDeClave(actual);switchMain('ayuda');if(typeof setAmVista==='function'){try{setAmVista('principal')}catch(e){}}var sl=document.getElementById('am-comision-select');if(sl&&c2){var nn=comNorm(nombreCom(c2.nombre));for(var oi=0;oi<sl.options.length;oi++){if(comNorm(sl.options[oi].value).replace(/^de /,'')===nn){sl.value=sl.options[oi].value;disparar(sl,'change');break;}}}}
    else if(donde==='sanciones'&&actual&&(actual.indexOf('PL:')===0||actual.indexOf('PR:')===0)){irASanciones(actual.slice(3));}
    else if(donde==='sanciones'&&sx){irASanciones(sx.expediente);}
    else if(donde==='pliegos'&&actual&&actual.indexOf('PL:')===0){
      switchMain('pliegos');var pq=document.getElementById('pj-search');if(pq){pq.value=actual.slice(3);disparar(pq,'input');}
    }
    else if(donde==='proyecto'&&actual&&actual.indexOf('PR:')===0){irAExpediente(actual.slice(3));}
    else if(donde==='proyecto'&&sx){irAExpediente(sx.expediente);}
    else if(donde==='ayuda'){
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
  var RE_SA=/(?:orden(?:es)? del d[ií]a|\bODs?\b)\s*(?:n[º°o.]*\s*)?(\d{1,4})\b(?!\s*\/)/gi;
  function odUnica(num){
    var r=null,n=0;for(var i=0;i<AM.length;i++){if(String(+AM[i].numero)===String(+num)){r=AM[i];n++;}}
    return n===1?r:null;
  }
  function odsEn(texto){
    var out=[],m,v={};RE.lastIndex=0;
    while((m=RE.exec(texto))){var a=buscarOd(m[1],m[2]);if(a){var k=claveOd(a);if(!v[k]){v[k]=1;out.push(k);}}}
    RE_SA.lastIndex=0;
    while((m=RE_SA.exec(texto))){var b=odUnica(m[1]);if(b){var k2=claveOd(b);if(!v[k2]){v[k2]=1;out.push(k2);}}}
    return out;
  }
  var RE_EXP=/\b(S|PE|CD|OV|OVD|JGM|P)\s?-?\s?(\d{1,5})\s?\/\s?(\d{2,4})\b/gi;
  function sancionesEn(texto){
    var out=[],m,v={};RE_EXP.lastIndex=0;
    while((m=RE_EXP.exec(texto))){
      var e=m[1].toUpperCase()+'-'+parseInt(m[2],10)+'/'+m[3].slice(-2),x=buscarSancion(e);
      if(buscarPliego(e)){var kp='PL:'+e;if(!v[kp]){v[kp]=1;out.push(kp);}continue;}
      if(x){var k=claveSa(x);if(!v[k]){v[k]=1;out.push(k);}}
      else{var ee=parseExpNumero(e),pp=null;try{pp=ee?proyectoDeExp(ee):null}catch(er){}if(pp){var kr='PR:'+e;if(!v[kr]){v[kr]=1;out.push(kr);}}}
    }
    return out;
  }
  function revisar(nodo){
    if(!nodo||nodo.nodeType!==1||!nodo.classList||!nodo.classList.contains('gem-a')||nodo.classList.contains('gem-wait')||nodo.getAttribute('data-cs'))return;
    var txt=nodo.textContent||'';
    var refs0=odsEn(txt).concat(sancionesEn(txt)),cos=comisionesEn(txt),refs=refs0.concat(cos);
    nodo.setAttribute('data-cs','1');
    if(!refs.length)return;
    if(refs.length>6){var ll=refs.filter(function(k){var x=k.indexOf('SA:')===0?sancionDeClave(k):null;return !x||x.seccion==='ley';});if(ll.length)refs=ll;}
    var d=document.createElement('div');d.className='cs-vf';
    d.innerHTML='<span>Ver ficha:</span>'+refs.slice(0,6).map(function(k){return '<button type="button" class="cs-chip" data-od="'+esc(k)+'">'+esc(etiqueta(k))+'</button>';}).join('')+(refs.length>6?'<span>(+'+(refs.length-6)+' m&aacute;s)</span>':'');
    nodo.appendChild(d);
    var apr=refs.filter(function(k){return k.indexOf('SA:')===0;}).map(sancionDeClave).filter(function(x){return x&&/aprob|sancion/i.test(String(x.resultado||'aprob'));});
    if(apr.length&&/tr[aá]mite|no (?:ha sido|fue|fueron) (?:votad|tratad|aprobad|sancionad)|a[uú]n no/i.test(txt)){
      var w=document.createElement('div');w.className='cs-vf';w.style.cssText='margin-top:6px;color:#8a4b00';
      w.innerHTML='&#9888;&#65039; Seg&uacute;n Sanciones, '+apr.map(function(x){return esc(x.expediente)+' fue tratado en la sesi&oacute;n del '+esc(fechaSesionDisplay(x.fecha_sesion));}).join('; ')+'. Revis&aacute; la ficha.';
      nodo.insertBefore(w,d);
    }
    d.addEventListener('click',function(e){var t=e.target.closest('button');if(t&&t.hasAttribute('data-od'))abrir(t.getAttribute('data-od'));});
    if(refs0.length===1)abrir(refs0[0]);else if(!refs0.length&&cos.length===1)abrir(cos[0]);
  }
  chatBox.addEventListener('click',function(e){
    var a=e.target.closest&&e.target.closest('.gem-a a');if(!a||!ON)return;
    var h=a.getAttribute('href')||'';if(h.indexOf('senado.gob.ar')>=0)return;
    var k=sancionesEn(a.textContent)[0]||odsEn(a.textContent)[0];
    if(!k)return;
    /* abrir la ficha en la mitad derecha; frenar el onclick del link (que llevaría a la pestaña Proyectos, OD, etc.) */
    e.preventDefault();e.stopPropagation();abrir(k);
  },true);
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
