/* ── Sesiones extraordinarias ──────────────────────────────────────────────
   Lee SESEXT_DATA (data/sesiones_extraordinarias.json) y dibuja la pestaña.
   Además de lo que informa la Prosecretaría, cruza con los datos del propio sistema:
   sanciones (SANCIONES_DATA), órdenes del día pendientes (AYUDA_MEMORIA) y pliegos
   (PLIEGOS_DATA), para que esos números se actualicen solos.

   Edición desde el sitio: con la misma "clave del editor" del plan de sesión y la agenda
   se pueden agregar, editar y quitar asuntos. Cada cambio se guarda en el repositorio
   (data/sesiones_extraordinarias.json) aplicando SOLO ese asunto sobre la última versión
   publicada, así dos personas que editen asuntos distintos no se pisan. */
(function(){
  var root=document.getElementById('main-sesext');
  if(!root)return;
  var D=(typeof SESEXT_DATA!=='undefined'&&SESEXT_DATA)?SESEXT_DATA:null;
  var cards=document.getElementById('sx-cards');
  if(!D||!D.temas||!D.temas.length){
    cards.innerHTML='<p class="sx-count">No hay datos cargados para esta secci&oacute;n.</p>';
    return;
  }
  function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]});}
  function fecha(iso){var m=/^(\d{4})-(\d{2})-(\d{2})/.exec(iso||'');return m?m[3]+'/'+m[2]+'/'+m[1]:(iso||'');}
  var T=D.temas,filtro='todos',texto='',editando=false;
  var ARCHIVO='data/sesiones_extraordinarias.json';

  /* ── Datos vivos del sistema ── */
  function vivoSancion(t){
    if(!t.exp_hsn||typeof SANCIONES_DATA==='undefined'||!SANCIONES_DATA)return null;
    var L=Array.isArray(SANCIONES_DATA)?SANCIONES_DATA:(SANCIONES_DATA.sanciones||[]);
    for(var i=0;i<L.length;i++){
      var s=L[i];
      if(t.exp_hsn.indexOf(s.expediente)>=0&&/aprob/i.test(s.resultado||''))return s;
    }
    return null;
  }
  function vivoOd(t){
    if(!t.od_hsn||typeof AYUDA_MEMORIA==='undefined'||!AYUDA_MEMORIA)return null;
    for(var i=0;i<AYUDA_MEMORIA.length;i++){
      var a=AYUDA_MEMORIA[i];
      if(String(a.numero)===String(t.od_hsn)&&(!a.periodo||+a.periodo===2026))return a;
    }
    return null;
  }
  function cuentaPliegos(){
    var P=(typeof PLIEGOS_DATA!=='undefined'&&PLIEGOS_DATA&&PLIEGOS_DATA.pliegos)?PLIEGOS_DATA.pliegos:null;
    if(!P)return null;
    var c={total:P.length,sancionado:0,con_od:0,sin_audiencia:0,dar_cuenta:0,rechazado:0};
    P.forEach(function(p){if(c[p.categoria]!=null)c[p.categoria]++;});
    return c;
  }
  function lista(a){return a.length<2?a.join(''):a.slice(0,-1).join(', ')+' y '+a[a.length-1];}

  /* ── Resumen, composición y filtros (se recalculan al editar) ── */
  var OPC=[['todos','Todos'],['dip','Diputados'],['sen','Senado'],['pen','A enviar por el PEN'],['plg','Pliegos']];
  function pintarResumen(){
    document.getElementById('sx-titulo').textContent=D.titulo||'Sesiones extraordinarias';
    document.getElementById('sx-hint').textContent=D.estado_al?('Estado al '+D.estado_al):'';
    document.getElementById('sx-sub').textContent=D.subtitulo||'';
    var conMedia=T.filter(function(t){return /media sanci/i.test(t.estado||'')});
    var enRev=T.filter(function(t){return t.pasos==='rev'}).length;
    var enSen=T.filter(function(t){return t.pasos==='sen'}).length;
    var conOD=T.filter(function(t){return t.od});
    var nOD=conOD.map(function(t){return t.n});
    var sinIng=T.filter(function(t){return t.grupo==='pen'}).length;
    var kp=[
      [T.length,'Asuntos en el temario','Anexo del decreto de convocatoria'],
      [conMedia.length,'Con media sanción',enRev+' en revisión en el Senado y '+enSen+' sancionados por el Senado'],
      [conOD.length,'Con Orden del Día',nOD.length?('Asunto'+(nOD.length>1?'s ':' ')+lista(nOD)):'Ninguno por ahora'],
      [sinIng,'Sin ingresar','A enviar por el Poder Ejecutivo Nacional']
    ];
    document.getElementById('sx-kpis').innerHTML=kp.map(function(k){
      return '<div class="sx-kpi"><div class="n">'+k[0]+'</div><div class="l">'+esc(k[1])+'</div><div class="d">'+esc(k[2])+'</div></div>';
    }).join('');
    var G=D.grupos||{},cnt={};
    T.forEach(function(t){cnt[t.grupo]=(cnt[t.grupo]||0)+1;});
    var mx=Math.max.apply(null,[1].concat(Object.keys(cnt).map(function(k){return cnt[k]})));
    document.getElementById('sx-comp').innerHTML='<div class="sx-comp-t">Ubicaci&oacute;n actual del tr&aacute;mite</div>'+
      Object.keys(G).map(function(g){
        var c=cnt[g]||0;
        return '<div class="sx-row" title="'+esc(G[g].nombre)+': '+c+'"><div class="lab">'+esc(G[g].nombre)+'</div><div class="track"><div class="seg" style="width:'+(mx?c/mx*100:0)+'%;background:'+esc(G[g].color)+'"></div></div><div class="val">'+c+'</div></div>';
      }).join('');
    document.getElementById('sx-filtros').innerHTML=OPC.map(function(o){
      var n=o[0]==='todos'?T.length:(cnt[o[0]]||0);
      return '<button type="button" class="sx-chip" data-f="'+o[0]+'" aria-pressed="'+(o[0]===filtro)+'">'+o[1]+' ('+n+')</button>';
    }).join('');
    var nota='';
    if(D.estado_al)nota+='<b>Estado al '+esc(D.estado_al)+'.</b> ';
    nota+=esc(D.nota||'');
    if(D.fuente&&D.fuente.txt){
      nota+='<br>Fuente: '+(D.fuente.url?'<a href="'+esc(D.fuente.url)+'" target="_blank" rel="noopener">'+esc(D.fuente.txt)+'</a>':esc(D.fuente.txt));
    }
    if(D.actualizado_por&&D.actualizado)nota+='<br><span class="sx-quien">&Uacute;ltima edici&oacute;n desde el sitio: '+esc(D.actualizado_por)+', '+esc(String(D.actualizado).slice(0,10).split('-').reverse().join('/'))+'.</span>';
    document.getElementById('sx-nota').innerHTML=nota;
  }
  var fBox=document.getElementById('sx-filtros');
  fBox.addEventListener('click',function(e){
    var b=e.target.closest?e.target.closest('button'):null;if(!b)return;
    filtro=b.getAttribute('data-f');
    [].forEach.call(fBox.querySelectorAll('button'),function(x){x.setAttribute('aria-pressed',x===b?'true':'false');});
    render();
  });
  document.getElementById('sx-q').addEventListener('input',function(e){texto=e.target.value.toLowerCase().trim();render();});

  /* ── Tarjetas ── */
  function stepper(t){
    var P=t.pasos&&D.pasos?D.pasos[t.pasos]:null;
    if(!P)return '';
    return '<div class="sx-steps" aria-label="Etapas del trámite">'+P.map(function(e,i){
      var c=t.etapa==null?'':(i<t.etapa?'done':(i===t.etapa?(t.od?'done':'now'):''));
      return '<div class="sx-step '+c+'">'+esc(e)+'</div>';
    }).join('')+'</div>';
  }
  function pill(t){
    if(t.estado==='Sin ingresar')return '<span class="sx-pill pend">Sin ingresar</span>';
    return '<span class="sx-pill">'+esc(t.estado||'')+'</span>';
  }
  function btn(txt,url){return '<a class="sx-btn" href="'+esc(url)+'" target="_blank" rel="noopener">'+esc(txt)+'</a>';}
  function links(t){
    var h='';
    if(t.link)h+=btn(t.link_txt||'Ver expediente',t.link);
    if(t.ir_a)h+='<a class="sx-btn" href="#'+esc(t.ir_a)+'" onclick="switchMain(\''+esc(t.ir_a)+'\');return false;">'+esc(t.link_txt||'Abrir sección')+'</a>';
    (t.extra||[]).forEach(function(x){h+=btn(x.txt,x.url);});
    if(t.od)h+=btn(t.od.txt,t.od.url);
    if(!h&&t.grupo==='pen')h='<span class="sx-btn off">Link pendiente</span>';
    return '<span class="sx-links">'+h+'</span>';
  }
  function vivo(t){
    var h='';
    var s=vivoSancion(t);
    if(s)h+='<div class="sx-vivo"><b>En el sistema:</b> aprobado en la sesi&oacute;n del '+esc(fecha(s.fecha_sesion))+'.</div>';
    var a=vivoOd(t);
    if(a)h+='<div class="sx-vivo"><b>En el sistema:</b> la OD '+esc(a.numero)+'/26 sigue pendiente de tratamiento. <a href="#ayuda" onclick="switchMain(\'ayuda\');return false;">Ver en Ayuda Memoria</a></div>';
    if(t.pliegos_vivo){
      var c=cuentaPliegos();
      if(c)h+='<div class="sx-vivo"><b>Pliegos judiciales en el sistema:</b> '+c.total+' en total &middot; '+c.sancionado+' con acuerdo prestado &middot; '+c.con_od+' con orden del d&iacute;a &middot; '+c.sin_audiencia+' en comisi&oacute;n'+(c.dar_cuenta?' &middot; '+c.dar_cuenta+' para dar cuenta':'')+(c.rechazado?' &middot; '+c.rechazado+' rechazados':'')+'.</div>';
    }
    return h;
  }
  function render(){
    var L=T.filter(function(t){
      if(filtro!=='todos'&&t.grupo!==filtro)return false;
      if(!texto)return true;
      return (t.titulo+' '+(t.expedientes||[]).join(' ')+' '+(t.mensaje||'')).toLowerCase().indexOf(texto)>=0;
    });
    cards.innerHTML=L.map(function(t){
      return '<article class="sx-card '+esc(t.grupo)+'">'+
        (editando?'<div class="sx-edit-tools"><button type="button" class="sx-mini" data-ed="'+t.n+'">Editar</button><button type="button" class="sx-mini sx-del" data-del="'+t.n+'">Quitar</button></div>':'')+
        '<div class="sx-head"><div class="sx-num">'+t.n+'</div><h3>'+esc(t.titulo)+'</h3></div>'+
        '<div class="sx-tags">'+(t.mensaje?'<span class="sx-tag">'+esc(t.mensaje)+'</span>':'')+
          ((t.expedientes||[]).map(function(x){return '<span class="sx-tag exp">'+esc(x)+'</span>';}).join(''))+
          ((t.expedientes||[]).length?'':'<span class="sx-tag exp">Sin expediente</span>')+'</div>'+
        stepper(t)+
        (t.obs?'<div class="sx-obs">'+esc(t.obs)+'</div>':'')+
        vivo(t)+
        '<div class="sx-foot">'+pill(t)+links(t)+'</div>'+
      '</article>';
    }).join('')||'<p class="sx-count">Sin resultados para el filtro aplicado.</p>';
    document.getElementById('sx-count').textContent='Mostrando '+L.length+' de '+T.length+' asuntos.';
  }
  function pintar(){pintarResumen();render();}

  /* ═══════════════ Edición desde el sitio ═══════════════ */
  var UBIC={
    dip_origen:{txt:'En Diputados (el proyecto empezó en Diputados)',grupo:'dip',pasos:'dip',camara:'Diputados',estado:'En Diputados'},
    sen_rev:{txt:'En el Senado, con media sanción de Diputados',grupo:'sen',pasos:'rev',camara:'Senado (en revisión)',estado:'Con media sanción · en el Senado'},
    dip_rev:{txt:'En Diputados, con media sanción del Senado',grupo:'dip',pasos:'sen',camara:'Diputados (revisora)',estado:'Con media sanción · en Diputados'},
    sen_origen:{txt:'En el Senado (el proyecto empezó en el Senado)',grupo:'sen',pasos:'sen',camara:'Senado',estado:'En el Senado'},
    pen:{txt:'Sin ingresar (lo tiene que enviar el Poder Ejecutivo)',grupo:'pen',pasos:null,camara:'Sin ingresar',estado:'Sin ingresar'},
    plg:{txt:'Pliegos (Acuerdos del Senado)',grupo:'plg',pasos:null,camara:'Senado',estado:'Ver HSN'}
  };
  function ubicDe(t){
    if(t.grupo==='pen')return 'pen';
    if(t.grupo==='plg')return 'plg';
    if(t.grupo==='dip'&&t.pasos==='sen')return 'dip_rev';
    if(t.grupo==='dip')return 'dip_origen';
    if(t.grupo==='sen'&&t.pasos==='sen')return 'sen_origen';
    return 'sen_rev';
  }
  function token(){try{return localStorage.getItem(PLAN_TOKEN_KEY)||''}catch(e){return ''}}
  function repo(){return (typeof planRepoActual==='function')?planRepoActual():'Prosecretaria-Parlamentaria-HSN/hsn-sistema-legislativo'}
  function msg(t,error){var m=document.getElementById('sx-edmsg');if(m){m.textContent=t||'';m.className='sx-edmsg'+(error?' err':'');}}

  var barra=document.createElement('div');
  barra.className='sx-edbar';
  barra.innerHTML='<button type="button" class="sx-btn" id="sx-edit" aria-pressed="false">&#9998; Editar asuntos</button>'+
    '<button type="button" class="sx-btn sx-add" id="sx-add" hidden>&#65291; Agregar asunto</button>'+
    '<span class="sx-edmsg" id="sx-edmsg" role="status"></span>';
  var ctrl=root.querySelector('.sx-controls');
  ctrl.parentNode.insertBefore(barra,ctrl);

  function conexionForm(onOk){
    var w=document.getElementById('sx-conn');
    if(w){w.remove();}
    w=document.createElement('div');w.id='sx-conn';w.className='sx-conn';
    w.innerHTML='<span>Para guardar, conectate con la clave del editor (es la misma del plan de sesi&oacute;n y de la agenda):</span>'+
      '<input type="password" id="sx-conn-tk" autocomplete="off" placeholder="Pegá la clave acá" aria-label="Clave del editor">'+
      '<button type="button" class="sx-btn" id="sx-conn-go">Conectar</button>';
    var acc=modal&&modal.querySelector('.sx-m-acc');
    if(acc)acc.parentNode.insertBefore(w,acc);else barra.parentNode.insertBefore(w,barra.nextSibling);
    var go=function(){
      var t=document.getElementById('sx-conn-tk').value.trim();if(!t)return;
      msg('Verificando la clave…');
      fetch('https://api.github.com/repos/'+repo(),{headers:{Authorization:'Bearer '+t}}).then(function(r){
        if(!r.ok)throw new Error('La clave no sirve para este repositorio ('+r.status+')');
        try{localStorage.setItem(PLAN_TOKEN_KEY,t)}catch(e){}
        w.remove();msg('Conectado.');if(onOk)onOk();
      }).catch(function(e){msg(e.message,true)});
    };
    document.getElementById('sx-conn-go').addEventListener('click',go);
    document.getElementById('sx-conn-tk').addEventListener('keydown',function(e){if(e.key==='Enter')go();});
    document.getElementById('sx-conn-tk').focus();
  }
  function modoEdicion(on){
    editando=on;
    var b=document.getElementById('sx-edit');
    b.setAttribute('aria-pressed',on?'true':'false');
    b.innerHTML=on?'&#10005; Salir de la edici&oacute;n':'&#9998; Editar asuntos';
    document.getElementById('sx-add').hidden=!on;
    if(!on){var w=document.getElementById('sx-conn');if(w)w.remove();msg('');}
    render();
  }
  document.getElementById('sx-edit').addEventListener('click',function(){modoEdicion(!editando)});
  document.getElementById('sx-add').addEventListener('click',function(){abrirForm(null)});
  cards.addEventListener('click',function(e){
    var b=e.target.closest?e.target.closest('button'):null;if(!b)return;
    var n;
    if(b.hasAttribute('data-ed')){n=+b.getAttribute('data-ed');abrirForm(T.filter(function(t){return t.n===n})[0]||null);}
    if(b.hasAttribute('data-del')){n=+b.getAttribute('data-del');quitar(T.filter(function(t){return t.n===n})[0]);}
  });

  /* ── Formulario ── */
  var modal=null;
  function cerrarForm(){if(modal){modal.remove();modal=null;document.removeEventListener('keydown',escCierra);}}
  function escCierra(e){if(e.key==='Escape')cerrarForm();}
  function fila(label,id,html,ayuda){return '<div class="sx-f"><label for="'+id+'">'+label+'</label>'+html+(ayuda?'<small>'+ayuda+'</small>':'')+'</div>';}
  function parsearExpHsn(lineas){
    var out=[];
    lineas.forEach(function(l){
      if(/diputados|hcdn/i.test(l))return;
      var m=/\b(S|PE|CD|OV|OVD|JGM|P)\s*[-\s]?\s*0*(\d+)\s*[\/-]\s*(\d{2,4})\b/i.exec(l);
      var o,nro,an;
      if(m){o=m[1].toUpperCase();nro=m[2];an=m[3];}
      else{m=/0*(\d+)\s*-\s*(S|PE|CD|OV|OVD|JGM|P)\s*-\s*(\d{4})/i.exec(l);if(!m)return;o=m[2].toUpperCase();nro=m[1];an=m[3];}
      var k=o+'-'+(+nro)+'/'+String(an).slice(-2);
      if(out.indexOf(k)<0)out.push(k);
    });
    return out;
  }
  function abrirForm(t){
    cerrarForm();
    var nuevo=!t;
    var base=t?JSON.parse(JSON.stringify(t)):{};
    var max=T.reduce(function(m,x){return Math.max(m,x.n||0)},0);
    var ub=nuevo?'sen_rev':ubicDe(base);
    var extras=(base.extra||[]).slice();
    var opcUb=Object.keys(UBIC).filter(function(k){return k!=='plg'||ub==='plg'}).map(function(k){return '<option value="'+k+'"'+(k===ub?' selected':'')+'>'+esc(UBIC[k].txt)+'</option>'}).join('');
    var h='<div class="sx-modal-back"><div class="sx-modal" role="dialog" aria-modal="true" aria-labelledby="sx-m-t">'+
      '<div class="sx-m-head"><h3 id="sx-m-t">'+(nuevo?'Agregar asunto':'Editar asunto '+base.n)+'</h3><button type="button" class="sx-mini" id="sx-m-x" aria-label="Cerrar">&#10005;</button></div>'+
      '<form id="sx-form" class="sx-form" autocomplete="off" novalidate>'+
      fila('N&uacute;mero en el temario','sx-f-n','<input type="number" id="sx-f-n" min="1" value="'+(nuevo?max+1:base.n)+'">','El n&uacute;mero del anexo del decreto.')+
      fila('T&iacute;tulo *','sx-f-titulo','<textarea id="sx-f-titulo" rows="2">'+esc(base.titulo||'')+'</textarea>')+
      fila('Mensaje del Poder Ejecutivo','sx-f-mensaje','<input type="text" id="sx-f-mensaje" value="'+esc(base.mensaje||'')+'" placeholder="Ej.: Msje. PEN 181/26">')+
      fila('Expedientes (uno por l&iacute;nea)','sx-f-exp','<textarea id="sx-f-exp" rows="3" placeholder="CD 23/26 (Senado)&#10;PE 305/26 (Senado)">'+esc((base.expedientes||[]).join('\n'))+'</textarea>','Como se muestran en la tarjeta. Si es de Diputados, agreg&aacute; &quot;(Diputados)&quot;.')+
      fila('D&oacute;nde est&aacute; ahora','sx-f-ub','<select id="sx-f-ub">'+opcUb+'</select>')+
      fila('Etapa del tr&aacute;mite','sx-f-etapa','<select id="sx-f-etapa"></select>')+
      fila('Texto de la etiqueta de estado','sx-f-estado','<input type="text" id="sx-f-estado" value="'+esc(base.estado||UBIC[ub].estado)+'">','Se completa solo al cambiar la ubicaci&oacute;n; pod&eacute;s ajustarlo.')+
      '<fieldset class="sx-fs"><legend>Bot&oacute;n principal</legend>'+
        fila('Texto del bot&oacute;n','sx-f-linktxt','<input type="text" id="sx-f-linktxt" value="'+esc(base.link_txt||'')+'" placeholder="Ej.: Ver CD 23/26 en el Senado">')+
        fila('Link','sx-f-link','<input type="url" id="sx-f-link" value="'+esc(base.link||'')+'" placeholder="https://…">')+
      '</fieldset>'+
      '<fieldset class="sx-fs"><legend>Otros links (PDF, informes, fichas)</legend><div id="sx-f-extras"></div><button type="button" class="sx-mini" id="sx-f-addx">&#65291; Agregar link</button></fieldset>'+
      '<fieldset class="sx-fs"><legend>Orden del D&iacute;a (si ya tiene)</legend>'+
        fila('Texto','sx-f-odtxt','<input type="text" id="sx-f-odtxt" value="'+esc(base.od?base.od.txt:'')+'" placeholder="Ej.: OD 530/26">')+
        fila('Link','sx-f-odurl','<input type="url" id="sx-f-odurl" value="'+esc(base.od?base.od.url:'')+'" placeholder="https://…">')+
        fila('N&ordm; de OD del Senado','sx-f-odhsn','<input type="number" id="sx-f-odhsn" min="1" value="'+esc(base.od_hsn||'')+'">','Opcional: sirve para avisar si sigue pendiente en Ayuda Memoria.')+
      '</fieldset>'+
      fila('Observaciones','sx-f-obs','<textarea id="sx-f-obs" rows="3">'+esc(base.obs||'')+'</textarea>','Fechas, giros a comisiones, novedades.')+
      fila('Expedientes del Senado para cruzar con el sistema','sx-f-hsn','<input type="text" id="sx-f-hsn" value="'+esc(nuevo?'':(base.exp_hsn||[]).join(', '))+'" placeholder="Se completa solo desde los expedientes">','Opcional. Sirve para avisar si ya fue aprobado en una sesi&oacute;n.')+
      '<div class="sx-m-err" id="sx-m-err" role="alert"></div>'+
      '<div class="sx-m-acc"><button type="button" class="sx-btn" id="sx-m-cancel">Cancelar</button><button type="submit" class="sx-btn sx-primary" id="sx-m-save">Guardar</button></div>'+
      '</form></div></div>';
    document.body.insertAdjacentHTML('beforeend',h);
    modal=document.body.lastElementChild;
    document.addEventListener('keydown',escCierra);
    var $=function(id){return document.getElementById(id)};

    function llenarEtapas(clave,sel){
      var P=UBIC[clave].pasos?(D.pasos||{})[UBIC[clave].pasos]:null,e=$('sx-f-etapa');
      if(!P){e.innerHTML='<option value="">No corresponde</option>';e.disabled=true;return;}
      e.disabled=false;
      e.innerHTML='<option value="">Todavía no empezó</option>'+P.map(function(n,i){return '<option value="'+i+'"'+(sel===i?' selected':'')+'>'+esc(n)+'</option>'}).join('');
    }
    llenarEtapas(ub,nuevo?null:(base.etapa==null?null:base.etapa));
    var sugerido=UBIC[ub].estado;
    $('sx-f-ub').addEventListener('change',function(){
      var k=this.value;llenarEtapas(k,null);
      var est=$('sx-f-estado');
      if(!est.value.trim()||est.value===sugerido)est.value=UBIC[k].estado;
      sugerido=UBIC[k].estado;
    });
    function pintarExtras(){
      $('sx-f-extras').innerHTML=extras.map(function(x,i){
        return '<div class="sx-xrow"><input type="text" data-x="t" data-i="'+i+'" value="'+esc(x.txt)+'" placeholder="Texto del botón" aria-label="Texto del link '+(i+1)+'"><input type="url" data-x="u" data-i="'+i+'" value="'+esc(x.url)+'" placeholder="https://…" aria-label="Dirección del link '+(i+1)+'"><button type="button" class="sx-mini sx-del" data-xdel="'+i+'" aria-label="Quitar link">&#10005;</button></div>';
      }).join('')||'<small>Sin links adicionales.</small>';
    }
    pintarExtras();
    function leerExtras(){[].forEach.call($('sx-f-extras').querySelectorAll('input'),function(i){var x=extras[+i.getAttribute('data-i')];if(x)x[i.getAttribute('data-x')==='t'?'txt':'url']=i.value;});}
    $('sx-f-addx').addEventListener('click',function(){leerExtras();extras.push({txt:'',url:''});pintarExtras();});
    $('sx-f-extras').addEventListener('click',function(e){var b=e.target.closest('button');if(!b||!b.hasAttribute('data-xdel'))return;leerExtras();extras.splice(+b.getAttribute('data-xdel'),1);pintarExtras();});
    var hsnTocado=!nuevo;
    $('sx-f-hsn').addEventListener('input',function(){hsnTocado=true;});
    $('sx-f-exp').addEventListener('input',function(){
      if(hsnTocado&&$('sx-f-hsn').value.trim())return;
      $('sx-f-hsn').value=parsearExpHsn($('sx-f-exp').value.split('\n')).join(', ');
    });
    $('sx-m-x').addEventListener('click',cerrarForm);
    $('sx-m-cancel').addEventListener('click',cerrarForm);
    modal.addEventListener('mousedown',function(e){if(e.target===modal)cerrarForm();});
    $('sx-form').addEventListener('submit',function(ev){
      ev.preventDefault();leerExtras();
      var err=function(m){$('sx-m-err').textContent=m;};
      var n=parseInt($('sx-f-n').value,10),titulo=$('sx-f-titulo').value.trim();
      if(!titulo){err('Falta el título.');$('sx-f-titulo').focus();return;}
      if(!(n>0)){err('El número del temario tiene que ser mayor que 0.');return;}
      if(T.some(function(x){return x.n===n&&(nuevo||x.n!==base.n)})){err('Ya existe el asunto '+n+'. Elegí otro número.');return;}
      var okUrl=function(u){return !u||/^https?:\/\//i.test(u)};
      var link=$('sx-f-link').value.trim(),odtxt=$('sx-f-odtxt').value.trim(),odurl=$('sx-f-odurl').value.trim();
      if(!okUrl(link)||!okUrl(odurl)){err('Los links tienen que empezar con https://');return;}
      var ex=[];
      for(var i=0;i<extras.length;i++){
        var tx=(extras[i].txt||'').trim(),ur=(extras[i].url||'').trim();
        if(!tx&&!ur)continue;
        if(!tx||!ur){err('Cada link adicional necesita texto y dirección (o quitalo).');return;}
        if(!okUrl(ur)){err('Los links tienen que empezar con https://');return;}
        ex.push({txt:tx,url:ur});
      }
      if(!!odtxt!==!!odurl){err('La Orden del Día necesita texto y link (o dejá los dos vacíos).');return;}
      var u=UBIC[$('sx-f-ub').value],et=$('sx-f-etapa').value;
      var nt=JSON.parse(JSON.stringify(base));
      nt.n=n;nt.titulo=titulo;
      var set=function(k,v){if(v===''||v==null||(Array.isArray(v)&&!v.length))delete nt[k];else nt[k]=v;};
      set('mensaje',$('sx-f-mensaje').value.trim());
      nt.expedientes=$('sx-f-exp').value.split('\n').map(function(x){return x.trim()}).filter(Boolean);
      nt.grupo=u.grupo;nt.camara=u.camara;nt.estado=$('sx-f-estado').value.trim()||u.estado;
      if(u.pasos){nt.pasos=u.pasos;if(et==='')delete nt.etapa;else nt.etapa=parseInt(et,10);}else{delete nt.pasos;delete nt.etapa;}
      set('link',link);set('link_txt',link?$('sx-f-linktxt').value.trim():'');
      set('extra',ex);
      if(odtxt)nt.od={txt:odtxt,url:odurl};else delete nt.od;
      set('obs',$('sx-f-obs').value.trim());
      set('exp_hsn',$('sx-f-hsn').value.split(/[,\n]/).map(function(x){return x.trim()}).filter(Boolean));
      var oh=parseInt($('sx-f-odhsn').value,10);set('od_hsn',oh>0?oh:'');
      guardar({tipo:'upsert',previo:nuevo?null:base.n,tema:nt},$('sx-m-save'),err);
    });
    $('sx-f-titulo').focus();
  }

  /* ── Guardado en el repositorio ── */
  function ordenar(doc){doc.temas.sort(function(a,b){return a.n-b.n});}
  function hoy(){var d=new Date();function z(x){return (x<10?'0':'')+x}return z(d.getDate())+'/'+z(d.getMonth()+1)+'/'+d.getFullYear();}
  function guardar(op,boton,errFn,despues){
    if(!token()){
      conexionForm(function(){guardar(op,boton,errFn,despues)});
      if(errFn)errFn('Para guardar, conectate con la clave del editor (arriba de la página).');
      return;
    }
    if(typeof planPut!=='function'){if(errFn)errFn('Falta el módulo de guardado. Recargá la página.');return;}
    var autor='';try{autor=localStorage.getItem(PLAN_AUTOR_KEY)||''}catch(e){}
    if(!autor){autor=prompt('¿Tu nombre? (para dejar registro de quién editó)')||'Sin identificar';try{localStorage.setItem(PLAN_AUTOR_KEY,autor)}catch(e){}}
    var headers={Authorization:'Bearer '+token(),Accept:'application/vnd.github+json'},resultado=null,problema=null;
    if(boton)boton.disabled=true;
    msg('Guardando…');if(errFn)errFn('');
    var etq=op.tipo==='borrar'?('quitar asunto '+op.n):((op.previo==null?'agregar':'editar')+' asunto '+op.tema.n);
    planPut(repo(),ARCHIVO,function(actual){
      var doc;
      try{doc=actual?JSON.parse(actual):JSON.parse(JSON.stringify(D));}catch(e){throw new Error('No pude leer la versión publicada del temario; no se guardó nada.');}
      if(!doc.temas)doc.temas=[];
      if(op.tipo==='borrar'){
        doc.temas=doc.temas.filter(function(x){return x.n!==op.n});
      }else{
        var clave=op.previo==null?op.tema.n:op.previo;
        var i=-1;doc.temas.forEach(function(x,k){if(x.n===clave)i=k});
        if(op.previo==null&&i>=0)throw new Error('Alguien acaba de cargar el asunto '+op.tema.n+'. Recargá la página y elegí otro número.');
        if(i>=0)doc.temas[i]=op.tema;else doc.temas.push(op.tema);
      }
      ordenar(doc);
      doc.estado_al=hoy();
      doc.actualizado=new Date().toISOString();doc.actualizado_por=autor;
      resultado=doc;
      return JSON.stringify(doc,null,2)+'\n';
    },'Extraordinarias: '+etq+' ('+autor+')',headers).then(function(){
      D=resultado;T=D.temas;pintar();cerrarForm();
      msg('Guardado. Los demás lo van a ver en un par de minutos.');
      if(despues)despues();
    }).catch(function(e){
      problema=e.message||String(e);
      msg('No se pudo guardar: '+problema,true);if(errFn)errFn('No se pudo guardar: '+problema);
    }).then(function(){if(boton)boton.disabled=false;});
  }
  function quitar(t){
    if(!t)return;
    if(!confirm('¿Quitar el asunto '+t.n+' ("'+String(t.titulo).slice(0,70)+'") del temario?\n\nDeja de verse para todos. Se puede volver a cargar a mano, pero no se deshace desde la página.'))return;
    guardar({tipo:'borrar',n:t.n},null,null);
  }

  /* ── Versión más nueva publicada (por si el sitio todavía no se regeneró) ── */
  try{
    fetch(ARCHIVO,{cache:'no-store'}).then(function(r){return r.ok?r.json():null}).catch(function(){return null}).then(function(j){if(j)return j;return fetch('https://raw.githubusercontent.com/'+repo()+'/main/'+ARCHIVO,{cache:'no-store'}).then(function(r){return r.ok?r.json():null})}).then(function(j){
      if(!j||!j.temas||!j.temas.length||!j.actualizado)return;
      if(!D.actualizado||String(j.actualizado)>String(D.actualizado)){D=j;T=D.temas;pintar();}
    }).catch(function(){});
  }catch(e){}

  pintar();
})();
