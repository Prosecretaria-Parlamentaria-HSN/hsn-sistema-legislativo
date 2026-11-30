/* ── Sesiones extraordinarias ──────────────────────────────────────────────
   Lee SESEXT_DATA (data/sesiones_extraordinarias.json) y dibuja la pestaña.
   Además de lo que informa la Prosecretaría, cruza con los datos del propio sistema:
   sanciones (SANCIONES_DATA), órdenes del día pendientes (AYUDA_MEMORIA) y pliegos
   (PLIEGOS_DATA), para que esos números se actualicen solos. */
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
  var T=D.temas,filtro='todos',texto='';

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

  /* ── Encabezado ── */
  document.getElementById('sx-titulo').textContent=D.titulo||'Sesiones extraordinarias';
  document.getElementById('sx-hint').textContent=D.estado_al?('Estado al '+D.estado_al):'';
  document.getElementById('sx-sub').textContent=D.subtitulo||'';

  /* ── Resumen ── */
  var conMedia=T.filter(function(t){return /media sanci/i.test(t.estado||'')});
  var enRev=T.filter(function(t){return t.pasos==='rev'}).length;
  var enSen=T.filter(function(t){return t.pasos==='sen'}).length;
  var conOD=T.filter(function(t){return t.od});
  var nOD=conOD.map(function(t){return t.n});
  var sinIng=T.filter(function(t){return t.grupo==='pen'}).length;
  function lista(a){return a.length<2?a.join(''):a.slice(0,-1).join(', ')+' y '+a[a.length-1];}
  var kp=[
    [T.length,'Asuntos en el temario','Anexo del decreto de convocatoria'],
    [conMedia.length,'Con media sanción',enRev+' en revisión en el Senado y '+enSen+' sancionados por el Senado'],
    [conOD.length,'Con Orden del Día','Asunto'+(nOD.length>1?'s ':' ')+lista(nOD)],
    [sinIng,'Sin ingresar','A enviar por el Poder Ejecutivo Nacional']
  ];
  document.getElementById('sx-kpis').innerHTML=kp.map(function(k){
    return '<div class="sx-kpi"><div class="n">'+k[0]+'</div><div class="l">'+esc(k[1])+'</div><div class="d">'+esc(k[2])+'</div></div>';
  }).join('');

  /* ── Composición ── */
  var G=D.grupos||{},cnt={};
  T.forEach(function(t){cnt[t.grupo]=(cnt[t.grupo]||0)+1;});
  var mx=Math.max.apply(null,Object.keys(cnt).map(function(k){return cnt[k]}));
  document.getElementById('sx-comp').innerHTML='<div class="sx-comp-t">Ubicaci&oacute;n actual del tr&aacute;mite</div>'+
    Object.keys(G).map(function(g){
      var c=cnt[g]||0;
      return '<div class="sx-row" title="'+esc(G[g].nombre)+': '+c+'"><div class="lab">'+esc(G[g].nombre)+'</div><div class="track"><div class="seg" style="width:'+(mx?c/mx*100:0)+'%;background:'+esc(G[g].color)+'"></div></div><div class="val">'+c+'</div></div>';
    }).join('');

  /* ── Filtros ── */
  var OPC=[['todos','Todos'],['dip','Diputados'],['sen','Senado'],['pen','A enviar por el PEN'],['plg','Pliegos']];
  var fBox=document.getElementById('sx-filtros');
  fBox.innerHTML=OPC.map(function(o){
    var n=o[0]==='todos'?T.length:(cnt[o[0]]||0);
    return '<button type="button" class="sx-chip" data-f="'+o[0]+'" aria-pressed="'+(o[0]==='todos')+'">'+o[1]+' ('+n+')</button>';
  }).join('');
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

  /* ── Nota al pie ── */
  var nota='';
  if(D.estado_al)nota+='<b>Estado al '+esc(D.estado_al)+'.</b> ';
  nota+=esc(D.nota||'');
  if(D.fuente&&D.fuente.txt){
    nota+='<br>Fuente: '+(D.fuente.url?'<a href="'+esc(D.fuente.url)+'" target="_blank" rel="noopener">'+esc(D.fuente.txt)+'</a>':esc(D.fuente.txt));
  }
  document.getElementById('sx-nota').innerHTML=nota;
  render();
})();
