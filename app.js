new MutationObserver(()=>{for(const c of document.querySelectorAll('.stack td:not([data-l])')){let i=0,p=c;while(p=p.previousElementSibling)i+=p.colSpan;c.dataset.l=c.closest('table').rows[0].cells[i]?.textContent||''}}).observe(document,{childList:true,subtree:true});
{
const $=i=>document.getElementById(i);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=ms=>{if(ms==null||isNaN(ms))return'—';ms=Math.max(0,ms);const s=Math.floor(ms/1000),h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=s%60;return(h?h+':':'')+String(m).padStart(h?2:1,'0')+':'+String(x).padStart(2,'0')};
const km=m=>m?(m/1000).toFixed(2)+' km':'';
const toast=t=>{const e=$('toast');e.textContent=t;e.style.display='block';clearTimeout(toast.t);toast.t=setTimeout(()=>e.style.display='none',3200)};
const ls={get(k,d){try{const v=localStorage.getItem(k);return v?JSON.parse(v):d}catch{return d}},set(k,v){try{v==null?localStorage.removeItem(k):localStorage.setItem(k,JSON.stringify(v))}catch{}}};
const ERR={cedula_otro_correo:'Esa cédula ya está inscrita con otro correo. Escribe el mismo correo con el que te inscribiste.',cedula_invalida:'Revisa el número de cédula.',etapa_bloqueada:'Esta etapa todavía está bloqueada.',etapa_ya_cumplida:'Ya cumpliste esta etapa.',otra_etapa_en_curso:'Tienes otra etapa en curso. Termínala primero.',no_autorizado:'Tu sesión no es válida. Recupera tu inscripción con tu cédula y correo.',cedula_ya_inscrita:'Esa cédula ya está inscrita. Usa "Ya me inscribí" para entrar.',correo_invalido:'Revisa el correo.',pago_pendiente:'Primero completa el pago de la inscripción.',pagos_no_configurados:'Los pagos en línea aún no están activos. Escríbele al organizador.',ya_pagado:'Ya pagaste este evento.',llaves_de_distinto_ambiente:'Las llaves de Wompi no coinciden (pruebas y producción mezcladas). Escríbele al organizador.',wompi_no_carga:'No se pudo abrir Wompi. Prueba con "Pagar en la página de Wompi".',evento_gratis:'Este evento es gratis.',codigo_invalido:'Ese código no existe, ya venció o se agotó.',codigo_repetido:'Ya existe un código con ese nombre.',direccion_incompleta:'Escribe la dirección y la ciudad.',evento_no_completado:'Primero termina el reto.',envio_ya_despachado:'Tu envío ya salió; para cambios escríbele al organizador.',contrasena_corta:'La contraseña debe tener al menos 6 caracteres.',credenciales_invalidas:'Cédula o contraseña incorrecta.',cuenta_bloqueada:'Demasiados intentos. Espera 15 minutos e inténtalo de nuevo.',sin_contrasena:'Esta cuenta aún no tiene contraseña. Usa "Entra con cédula y correo" para crearla.',usa_contrasena:'Esta cuenta ya tiene contraseña. Entra con tu cédula y contraseña.',celular_invalido:'Revisa el celular: solo números, entre 7 y 15 dígitos.',nombre_invalido:'Escribe tu nombre completo.',falta_autorizacion:'Debes aceptar el tratamiento de datos.',no_encontrado:'No encontramos una inscripción con esa cédula y correo.',etapa_no_iniciada:'La etapa no estaba iniciada.',agotado:'Este premio se agotó.',saldo_insuficiente:'No te alcanzan los puntos.',canje_cerrado:'El canje de puntos está cerrado para esta temporada.',limite_por_persona:'Ya canjeaste este premio el máximo de veces.',premio_no_existe:'Este premio ya no está disponible.',codigo_ya_usado:'Ya usaste un código de este tipo para esta etapa.',bono_ya_asignado:'Ese corredor ya tiene este bono en esta etapa.',bono_invalido:'Revisa el tipo de bono y los puntos.',modalidad_invalida:'Ese premio no admite esa forma de canje.',evento_no_existe:'Este evento ya no está disponible.',etapa_repetida:'Hay dos etapas con el mismo código. Recarga la página e inténtalo de nuevo.',etapa_sin_id:'Una etapa quedó sin código. Recarga la página.',nombre_no_coincide:'El nombre no coincide. Escríbelo igual que aparece arriba.',pagos_en_curso:'Alguien está pagando este evento ahora mismo. Déjalo inactivo e inténtalo más tarde.',duplicate:'Ya existe un evento con ese nombre.'};
const errMsg=e=>{const m=String(e?.message||e||'');for(const k in ERR)if(m.includes(k))return ERR[k];if(/fetch|network/i.test(m))return'Sin conexión. Revisa tu internet e inténtalo de nuevo.';return'Algo falló. Inténtalo de nuevo.'};

const C=window.X3_CONFIG||{};
const configured=C.supabaseUrl&&!/PEGA_AQUI/.test(C.supabaseUrl)&&C.supabaseAnonKey&&!/PEGA_AQUI/.test(C.supabaseAnonKey);
const sb=configured&&window.supabase?window.supabase.createClient(C.supabaseUrl,C.supabaseAnonKey):null;

const S={live:{},livePos:[],tab:'home',ev:null,events:[],ins:[],adEv:null,newEv:'',pay:{},envios:{},envEdit:{},code:{},adEnv:[],adDesc:[],paySandbox:false,cfg:null,parts:[],runs:[],me:ls.get('x3-me',null),mine:{},offset:ls.get('x3-offset',0),admin:false,ad:null,urls:{},rankStage:'all',editStages:null,gpsMsg:'',regMode:'new',loaded:false,preview:{}};
let watch=null,track=[],lock=null,cgStage=null;

const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const BRAND='Colombia Running';
const evs=()=>S.events||[];
const evById=id=>evs().find(e=>e.id===id)||null;
const cur=()=>evById(S.ev);
const passEv=()=>evs().find(e=>e.pasaporte)||null;
const stages=()=>cur()?.stages||[];
const passStages=()=>evs().filter(e=>e.pasaporte).flatMap(e=>e.stages||[]);
const allStages=()=>evs().flatMap(e=>(e.stages||[]).map(s=>({...s,ev:e})));
const evOfStage=sid=>evs().find(e=>(e.stages||[]).some(s=>s.id===sid))||null;
const precio=e=>+(e?.precio_cop||0);
const cop=n=>'$ '+Number(n||0).toLocaleString('es-CO');
const inscrito=(pid,eid)=>S.ins.some(x=>x.participant_id===pid&&x.event_id===eid);
const joined=(pid,eid)=>S.ins.some(x=>x.participant_id===pid&&x.event_id===eid&&x.pagada!==false)||!precio(evById(eid))&&S.runs.some(r=>r.participant_id===pid&&(evById(eid)?.stages||[]).some(s=>s.id===r.stage));
const slug=t=>String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,34)||'evento';
const evDone=e=>(e?.stages||[]).length>0&&(e.stages||[]).every(s=>S.mine[s.id]?.ended_at);
const evKm=e=>(e?.stages||[]).reduce((a,s)=>a+kmOf(s),0);
/* Al salir de otra app hacia el navegador, el evento llega como ?ev=navirunner */
{const v=new URLSearchParams(location.search).get('ev');if(v&&!location.hash)history.replaceState(null,'',location.pathname+'#'+encodeURIComponent(v))}
/* Rutas: #  (portada) · #navirunner · #navirunner/clasificacion · #pasaporte · #organizar */
function route(){const h=decodeURIComponent(location.hash.replace(/^#\/?/,''));
  if(h==='organizar'){S.tab='admin';S.editStages=null;return}
  if(h==='pasaporte'){S.tab='pass';S.ev=passEv()?.id||S.ev;return}
  const [id,sub]=h.split('/');
  if(id&&(evById(id)||!S.loaded)){S.ev=id;S.tab=sub==='clasificacion'?'rank':'me';return}
  S.ev=null;S.tab='home'}
const hashFor=(tab,ev)=>tab==='admin'?'#organizar':tab==='pass'?'#pasaporte':!ev?location.pathname:tab==='rank'?'#'+ev+'/clasificacion':'#'+ev;
function go(tab,ev=S.ev){S.tab=tab;S.ev=tab==='home'?null:ev;if(tab==='admin')S.editStages=null;history.replaceState(null,'',hashFor(tab,S.ev));render();window.scrollTo(0,0)}
const isOpen=s=>!!s.open||(!!s.date&&s.date<=today());
const fdate=d=>{try{return new Date(d+'T12:00:00').toLocaleDateString('es',{day:'numeric',month:'long'})}catch{return d}};
const kmOf=s=>{const v=parseFloat(String(s?.km??'').replace(',','.'));return v>0?v:0};
const ms=r=>r&&r.ended_at?Date.parse(r.ended_at)-Date.parse(r.started_at):null;
const now=()=>Date.now()+S.offset;

function hav(a,b){const R=6371000,r=Math.PI/180,dLa=(b[0]-a[0])*r,dLo=(b[1]-a[1])*r,s=Math.sin(dLa/2)**2+Math.cos(a[0]*r)*Math.cos(b[0]*r)*Math.sin(dLo/2)**2;return 2*R*Math.asin(Math.sqrt(s))}
function dist(t){let d=0;for(let i=1;i<t.length;i++)d+=hav(t[i-1],t[i]);return d}
function routeSvg(t){if(!Array.isArray(t)||t.length<2)return'';const la=t.map(p=>p[0]),lo=t.map(p=>p[1]),a=Math.min(...la),b=Math.max(...la),c=Math.min(...lo),d=Math.max(...lo),w=Math.max(d-c,1e-6),h=Math.max(b-a,1e-6),k=Math.min(104/w,72/h);
  const pts=t.map(p=>((p[1]-c)*k+8).toFixed(1)+','+((b-p[0])*k+8).toFixed(1)).join(' ');
  return`<svg class="route" viewBox="0 0 120 88" role="img" aria-label="Ruta registrada"><polyline points="${pts}" fill="none" stroke="#16309a" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/></svg>`}

/* ---------- Datos ---------- */
async function load(){
  if(!sb)return;
  try{
    const [c,p,r,ins,mev]=await Promise.all([sb.from('events').select('*').order('orden').order('created_at'),sb.from('participants').select('id,name'),sb.from('runs').select('participant_id,stage,started_at,ended_at,dist_m,ok'),sb.from('inscripciones').select('participant_id,event_id,pagada'),S.me?sb.rpc('mis_eventos',{p_id:S.me.id,p_secret:S.me.secret}):null]);
    if(c.error)throw c.error;S.events=c.data||[];/* inactivos donde ya estoy inscrito */(mev?.data||[]).forEach(e=>{if(!evById(e.id))S.events.push(e)});S.events.sort((a,b)=>(a.orden||0)-(b.orden||0));S.parts=p.data||[];S.runs=r.data||[];S.ins=ins.data||[];
    S.cfg=passEv();const wasLoaded=S.loaded;S.loaded=true;if(!wasLoaded)route();
    const lk=await sb.rpc('live_km');S.live={};(lk.data||[]).forEach(x=>S.live[x.participant_id]=x);
    if(S.me){const m=await sb.rpc('my_runs',{p_id:S.me.id,p_secret:S.me.secret});
      if(m.error){if(String(m.error.message).includes('no_autorizado')){S.me=null;ls.set('x3-me',null)}}
      else{S.mine={};(m.data||[]).forEach(x=>S.mine[x.stage]=x);const c=await sb.rpc('mi_cuenta',{p_id:S.me.id,p_secret:S.me.secret});if(!c.error&&c.data)S.hasPass=!!c.data.has_pass;
      for(const e of evs().filter(e=>e.pide_envio&&(evDone(e)||e.registro_simple&&inscrito(S.me.id,e.id)))){const r=await sb.rpc('mi_envio',{p_id:S.me.id,p_secret:S.me.secret,p_event:e.id});if(!r.error)S.envios[e.id]=r.data||null}}}
    if(S.admin)await loadAdmin();
    if(window.X3G)await window.X3G.load();
    S.loaded=true;S.err='';setTimeout(autoCheck,0);
  }catch(e){console.error(e);S.err=errMsg(e)}
  const lv=live();if(lv&&watch==null)startGps(lv);
  soft();
}
async function loadAdmin(){const {data,error}=await sb.rpc('admin_list');if(error){S.admin=false;return}S.ad=data;{const [en,de]=await Promise.all([sb.from('envios').select('*').order('created_at'),sb.from('descuentos').select('*').order('created_at')]);S.adEnv=en.data||[];S.adDesc=de.data||[]}if(window.X3G)await window.X3G.loadAdmin();
  const lp=await sb.from('live_positions').select('*');S.livePos=lp.data||[];drawMap();
  const paths=(data.runs||[]).map(r=>r.photo).filter(p=>p&&!S.urls[p]);
  if(paths.length){const {data:u}=await sb.storage.from('fotos').createSignedUrls(paths,3600);(u||[]).forEach(x=>{if(x.signedUrl&&x.path)S.urls[x.path]=x.signedUrl})}}

const live=()=>Object.keys(S.mine).find(k=>S.mine[k].started_at&&!S.mine[k].ended_at);
function totals(pid,runs){let t=0,n=0;for(const s of stages()){const x=runs.find(r=>r.participant_id===pid&&r.stage===s.id);if(x&&x.ended_at){t+=ms(x);n++}}return{t,n}}
const ranking=()=>S.parts.filter(p=>joined(p.id,S.ev)).map(p=>({p,...totals(p.id,S.runs)})).sort((a,b)=>b.n-a.n||a.t-b.t);

/* ---------- Mapa en vivo (organizador) ---------- */
let map=null,layer=null,leafletP=null,fitted=false;
function leaflet(){return leafletP||(leafletP=new Promise((ok,ko)=>{const l=document.createElement('link');l.rel='stylesheet';l.href='https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css';document.head.append(l);const sc=document.createElement('script');sc.src='https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js';sc.onload=ok;sc.onerror=ko;document.head.append(sc)}))}
const ago=t=>{const m=Math.round((Date.now()-Date.parse(t))/60000);return m<1?'ahora':m<60?'hace '+m+' min':'hace '+Math.floor(m/60)+' h'};
async function drawMap(){
  if($('live').hidden)return;
  const P=S.ad?.participants||[],nm=id=>P.find(p=>p.id===id)?.name||'',stn=id=>allStages().find(s=>s.id===id),L=S.livePos;
  $('live-n').textContent=L.length?L.length+(L.length===1?' participante en carrera':' participantes en carrera'):'Nadie está corriendo en este momento';
  $('live-list').innerHTML=L.map(x=>{const st=stn(x.stage),T=kmOf(st),d=(x.dist_m||0)/1000,old=Date.now()-Date.parse(x.updated_at)>120000;
    return`<li><b>${esc(nm(x.participant_id))}</b> · ${esc(st?.name||'')} · <b>${d.toFixed(2)} km</b>${T?' · faltan '+Math.max(0,T-d).toFixed(2)+' km':''} <span class="note">${ago(x.updated_at)}${old?' (sin señal reciente)':''}</span></li>`}).join('');
  try{await leaflet()}catch{$('map').textContent='No se pudo cargar el mapa.';return}
  if(!map){map=L_.map('map');L_.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; OpenStreetMap'}).addTo(map);layer=L_.layerGroup().addTo(map);map.setView([4.71,-74.07],10)}
  setTimeout(()=>map.invalidateSize(),50);
  layer.clearLayers();const pts=[];
  L.forEach(x=>{const old=Date.now()-Date.parse(x.updated_at)>120000,ll=[x.lat,x.lng];pts.push(ll);
    L_.circleMarker(ll,{radius:9,weight:3,color:'#fff',fillColor:old?'#888':'#16309a',fillOpacity:1}).addTo(layer)
      .bindTooltip(nm(x.participant_id)+' · '+((x.dist_m||0)/1000).toFixed(2)+' km',{permanent:true,direction:'top',offset:[0,-8]})});
  if(pts.length&&!fitted){map.fitBounds(pts,{padding:[40,40],maxZoom:15});fitted=true}
}
const L_={map:(...a)=>window.L.map(...a),tileLayer:(...a)=>window.L.tileLayer(...a),layerGroup:()=>window.L.layerGroup(),circleMarker:(...a)=>window.L.circleMarker(...a)};
document.addEventListener('click',e=>{if(e.target.id==='live-fit'&&map&&S.livePos.length){map.fitBounds(S.livePos.map(x=>[x.lat,x.lng]),{padding:[40,40],maxZoom:15})}});

/* ---------- Vistas ---------- */
const ini=n=>(n||'').trim().split(/\s+/).slice(0,2).map(w=>w[0]||'').join('').toUpperCase()||'?';
/* Las portadas sin fondo se guardan en PNG y se ven sobre el color del evento; las demás son JPG */
const sinFondo=u=>/\.png$/i.test(u||'');
/* Logo propio del evento: en la cabecera reemplaza a la vista el nombre en letras (el título sigue ahí para lectores de pantalla) */
const LOGO_EVENTO={navirunner:'marca/eventos/navirunner.webp'};
function headExtras(e){const pm=$('ph-medal'),m=$('ph-meta'),c=$('ph-cta'),lg=$('ph-logo'),lu=e&&Object.hasOwn(LOGO_EVENTO,e.id)?LOGO_EVENTO[e.id]:'';
  if(lu&&lg.getAttribute('src')!==lu)lg.src=lu;lg.hidden=!lu;$('title').classList.toggle('sr',!!lu);
  if(e&&e.medal_url&&!e.cover_url){/* con portada, la medalla no se repite al lado */if(pm.getAttribute('src')!==e.medal_url)pm.src=e.medal_url;pm.alt='Medalla de '+e.name;pm.hidden=false}else pm.hidden=true;
  const cv=$('ph-cover');if(e&&e.cover_url){if(cv.getAttribute('src')!==e.cover_url)cv.src=e.cover_url;cv.alt='Portada de '+e.name;cv.classList.toggle('corte',sinFondo(e.cover_url));cv.hidden=false}else cv.hidden=true;$('pagehead').classList.toggle('con-portada',!!e?.cover_url);
  if(!e||!S.loaded){m.innerHTML='';c.innerHTML='';return}
  const st=e.stages||[],op=st.some(isOpen),ins=S.parts.filter(p=>joined(p.id,e.id)).length,mine=S.me&&joined(S.me.id,e.id);
  m.innerHTML=`<span${op&&e.visible?' class="on"':''}>${!e.visible?'Inscripciones cerradas':op?'Inscripciones abiertas':'Próximamente'}</span><span>${e.modalidad==='virtual'?'Virtual':'Presencial'}</span><span>${esc(evMeta(e))}</span><span>${precio(e)?cop(precio(e)):'Gratis'}</span><span>${ins} ${ins===1?'inscrito':'inscritos'}</span>`;
  c.innerHTML=e.visible&&!mine&&st.length&&!(S.tab==='me'&&S.me)?`<button class="b white" data-act="tojoin">${S.me?(precio(e)?'Inscribirme · '+cop(precio(e)):'Inscribirme'):'Inscribirme'+(precio(e)?' · '+cop(precio(e)):' gratis')}</button>`:'';}
function acctRender(){const b=$('acct'),av=$('acct-av'),t=$('acct-t'),m=$('acct-menu'),me=S.me;
  b.classList.toggle('out',!me);av.classList.toggle('out',!me);
  if(me){av.textContent=ini(me.name);t.textContent=me.name.split(/\s+/)[0];b.setAttribute('aria-label','Mi cuenta: '+me.name)}
  else{av.innerHTML='<svg class="ico" viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>';t.textContent='Ingresar';b.removeAttribute('aria-label');m.hidden=true;b.setAttribute('aria-expanded','false')}
  m.innerHTML=me?`<div class="mh"><b>${esc(me.name)}</b><span class="note">Tu cuenta sirve para todos los eventos</span></div><button data-act="acct-home">Mis eventos</button><button data-act="pwopen">Cambiar contraseña</button><button data-act="logout">Cerrar sesión</button>`:'';}
function toAuth(){const f=$('auth')||document.querySelector('#view .joincard');if(!f)return false;f.scrollIntoView({behavior:'smooth',block:'start'});const i=f.querySelector('input:not([type=checkbox]),button.go');if(i)setTimeout(()=>i.focus({preventScroll:true}),350);return true}
function render(){
  const e=S.tab==='admin'||S.tab==='home'?null:cur(),G=window.X3G;
  document.querySelectorAll('nav button').forEach(b=>{b.dataset.tab===S.tab?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current');
    const t=b.dataset.tab;b.hidden=t==='admin'?!(S.admin||S.tab==='admin'):t==='home'?false:t==='pass'?!(e&&e.pasaporte):!e});
  $('title').textContent=e?e.name:S.tab==='admin'?'Organizar':BRAND;
  $('sub').textContent=e?(e.tagline||'Elige la etapa habilitada, inicia el cronómetro y detenlo al terminar.'):S.tab==='admin'?'Eventos, etapas, inscritos y resultados.':'Retos y carreras, presenciales y virtuales. Elige tu evento.';
  $('brand').hidden=!e&&S.tab!=='admin';
  document.title=e?e.name+' · '+BRAND:BRAND;
  const col=e?.color||'#16309a';document.documentElement.style.setProperty('--ev-col',col);
  const nv=document.querySelector('nav');nv.dataset.n=[...nv.querySelectorAll('button')].filter(b=>!b.hidden).length;
  $('pagehead').hidden=S.tab==='home';$('view').className=S.tab==='me'||S.tab==='pass'?'narrow':'';headExtras(e);acctRender();
  const v=$('view');
  if(!sb){v.innerHTML='<div class="card"><h3>Falta configurar la conexión</h3><p class="desc">Pon la URL y la clave pública de Supabase en <code>config.js</code>.</p></div>';return}
  if(!S.loaded){v.innerHTML=`<div class="card${S.err?'':' loading'}">${S.err?esc(S.err)+' <button class="b" data-act="reload">Reintentar</button>':'Cargando…'}</div>`;return}
  if(S.tab!=='admin'&&S.tab!=='home'&&!e){S.tab='home';S.ev=null;history.replaceState(null,'',location.pathname);return render()}
  v.innerHTML=S.tab==='home'?homeView():S.tab==='rank'?rankView()+(G?G.ads('clasificacion'):''):S.tab==='pass'&&G?G.view():S.tab==='admin'?adminView()+(S.admin&&G&&evById(S.adEv)?.pasaporte?G.adminView():''):meView();
  $('live').hidden=!(S.tab==='admin'&&S.admin);if(!$('live').hidden)drawMap();
  tick();window.X3M?.pagina(S,{evById,joined});
}
/* Refresco en segundo plano: no debe borrar lo que la persona está escribiendo */
/* etapas=true: se añadió o quitó una etapa; sus campos ya están en S.editStages y su número pudo cambiar */
function soft(etapas){const a=document.activeElement;if(a&&a.matches('input:not([type=file]):not([type=checkbox]),textarea,select')&&$('view').contains(a)){clearTimeout(soft.t);soft.t=setTimeout(soft,1500,etapas);return}
  const keep={};$('view').querySelectorAll('input[id]:not([type=file]),textarea[id],select[id]').forEach(i=>{if(etapas&&i.dataset.k)return;keep[i.id]=i.type==='checkbox'?{c:i.checked,d:i.defaultChecked}:{v:i.value,d:i.defaultValue,t:i.type}});
  render();
  for(const id in keep){const i=document.getElementById(id),k=keep[id];if(!i||!$('view').contains(i))continue;
    if(i.type==='checkbox'){if(k.c!==k.d)i.checked=k.c}else{if(k.v!==k.d&&k.v!==i.value)i.value=k.v;if(k.t==='text'&&i.type==='password'){i.type='text';const b=document.querySelector('[data-pw="'+id+'"]');if(b)b.textContent='Ocultar'}}}}

function progHtml(s){if(S.gpsMsg)return'';const d=dist(track)/1000,T=kmOf(s);return`<div class="prog" id="prog-${esc(s.id)}">${T?`<div class="bar"><i style="width:${Math.min(100,d/T*100).toFixed(1)}%"></i></div>`:''}<p>Llevas <b data-km>${d.toFixed(2)} km</b>${T?` · Faltan <b data-left>${Math.max(0,T-d).toFixed(2)} km</b>`:''}</p></div>`}
function updProg(sid){const box=$('prog-'+sid);if(!box)return;const s=stages().find(x=>x.id===sid),d=dist(track)/1000,T=kmOf(s);box.querySelector('[data-km]').textContent=d.toFixed(2)+' km';if(T){box.querySelector('[data-left]').textContent=Math.max(0,T-d).toFixed(2)+' km';box.querySelector('.bar i').style.width=Math.min(100,d/T*100).toFixed(1)+'%'}}

function medalImg(e,cls='medal'){if(e.medal_url)return`<img class="${cls}" src="${esc(e.medal_url)}" alt="Medalla de ${esc(e.name)}" loading="lazy">`;
  return`<div class="${cls} medal-ph" style="background:${esc(e.color)}" aria-hidden="true">${esc(e.name.split(/\s+/).map(w=>w[0]||'').join('').slice(0,3).toUpperCase())}</div>`}
function evMeta(e){const n=(e.stages||[]).length,k=evKm(e);return(n===1?'1 etapa':n+' etapas')+(k?' · '+k.toLocaleString('es')+' km':'')}
function homeView(){
  const E=evs().filter(e=>e.visible);
  const hi=S.me?`<div class="card hello"><span class="av" aria-hidden="true">${esc(ini(S.me.name))}</span><div><b style="font-size:18px">Hola, ${esc(S.me.name.split(/\s+/)[0])}</b><p class="note" style="margin:0">Con tu cuenta entras a todos los eventos desde cualquier celular o computador.</p></div><div class="row"><button class="b" data-act="pwopen">Cambiar contraseña</button><button class="b" data-act="logout">Cerrar sesión</button></div></div>`+pwCard():(S.homeAuth?authView(null):'');
  const virt=E.filter(e=>e.modalidad==='virtual').length,pres=E.length-virt,med=evs().filter(e=>e.visible&&e.medal_url);
  const art=med.find(e=>E.some(x=>x.id===e.id&&x.stages?.some(isOpen)))||med[0];
  const intro=`<section class="landing-hero"><div><p class="kicker">Colombia Running · Temporada ${new Date().getFullYear()}</p><h2>Corre, cumple el reto y <em>gana tu medalla.</em></h2>
    <p class="lead">Carreras y retos <b>presenciales</b> y <b>virtuales</b> para todos los niveles. Te inscribes en línea, corres con tu celular, que toma tu tiempo y tu ruta, y te llevas tu medalla.</p>
    <div class="row"><button class="b go" data-act="toevents">Ver eventos</button>${S.me?'':'<button class="b light" data-act="showlogin">Iniciar sesión</button>'}</div>
    <ul class="stats"><li><b>${E.length}</b>${E.length===1?'evento vigente':'eventos vigentes'}</li><li><b>${virt}</b>${virt===1?'virtual':'virtuales'}</li><li><b>${pres}</b>${pres===1?'presencial':'presenciales'}</li></ul></div>
    ${art?`<a class="lh-art" href="#${esc(art.id)}" aria-label="Ver ${esc(art.name)}"><img src="${esc(art.medal_url)}" alt="Medalla de ${esc(art.name)}"></a>`:''}</section>`;
  const como=`<section class="card"><h2 class="big sec">¿Cómo funciona?</h2><ol class="steps">
    <li><b>Crea tu cuenta</b><span>Con tu cédula y una contraseña. Una sola cuenta sirve para todos los eventos.</span></li>
    <li><b>Inscríbete y paga</b><span>Elige el evento y paga aquí mismo con Wompi: tarjeta, PSE o Nequi. Si tienes un código de descuento, lo aplicas antes de pagar.</span></li>
    <li><b>Corre</b><span>Toca "Iniciar etapa" y sal a correr. Tu celular toma el tiempo y, con GPS, la ruta y los kilómetros. Toca "Detener" al terminar.</span></li>
    <li><b>Recibe tu medalla</b><span>Al cumplir el reto apareces en la clasificación y, en los eventos con envío, te mandamos la medalla a tu dirección.</span></li></ol></section>`;
  const tipos=`<section class="two-cards"><div class="card"><h3><i aria-hidden="true">🏃</i>Retos virtuales</h3><p class="desc">Corres donde quieras: en la calle, en el parque o en la caminadora, el día que se habilite. La página toma tu tiempo y tu ruta. Si no tienes GPS, subes una foto del reloj o de la caminadora.</p></div>
    <div class="card"><h3><i aria-hidden="true">📍</i>Retos presenciales</h3><p class="desc">Recorridos reales en lugares definidos, por etapas que se habilitan por fecha. Cada etapa la haces a tu ritmo y el organizador valida tu tiempo.</p></div></section>`;
  const meds=med.length?`<section class="card"><h2 class="big sec">Medallas</h2><div class="medals">${med.map(e=>`<a href="#${esc(e.id)}" class="medal-item">${medalImg(e)}<span>${esc(e.name)}</span></a>`).join('')}</div></section>`:'';
  const faq=`<section class="card faq" id="faq"><h2 class="big sec">Preguntas frecuentes</h2>
    <details><summary>¿Necesito una app?</summary><p>No. Todo funciona en esta página desde el navegador del celular. Mantén la pantalla encendida mientras corres para que la ruta quede completa.</p></details>
    <details><summary>¿Puedo entrar desde otro celular o computador?</summary><p>Sí. Inicia sesión con tu cédula y tu contraseña y verás tus inscripciones y tus tiempos.</p></details>
    <details><summary>¿Cómo pago la inscripción?</summary><p>Dentro de la página, con Wompi (Bancolombia): tarjeta, PSE o Nequi. Apenas se aprueba el pago quedas inscrito.</p></details>
    <details><summary>¿Cómo se registra mi tiempo?</summary><p>La hora de inicio y de fin la registra el servidor, no el celular, así que el tiempo es confiable. El GPS suma los kilómetros y dibuja tu ruta.</p></details>
    <details><summary>¿Cuándo llega mi medalla?</summary><p>En los eventos con envío te pedimos dirección, ciudad y celular al inscribirte o al terminar. Te avisamos cuando salga, con el número de guía.</p></details>
    <details><summary>¿Tengo otra pregunta?</summary><p>Escríbenos por <a href="https://wa.me/573208934430" target="_blank" rel="noopener">WhatsApp al 320 893 4430</a> o por Instagram a <a href="https://www.instagram.com/colombiarunningofc" target="_blank" rel="noopener">@colombiarunningofc</a>.</p></details>
    <details><summary>¿Quién ve mis datos?</summary><p>Tu correo, cédula, celular y dirección solo los ve el organizador. En la clasificación solo aparece tu nombre.</p></details></section>`;
  const card=e=>{const st=e.stages||[],n=st.length,ins=S.parts.filter(p=>joined(p.id,e.id)).length,mine=S.me&&joined(S.me.id,e.id),d=st.filter(x=>S.mine[x.id]?.ended_at).length,op=st.some(isOpen);
    const tags=`<div class="tag"><span${op&&e.visible?' class="on"':''}>${!e.visible?'Inscripciones cerradas':op?'Abierto':'Próximamente'}</span><span>${e.modalidad==='virtual'?'Virtual':'Presencial'}</span></div><span class="prc">${precio(e)?cop(precio(e)):'Gratis'}</span>`;
    return`<a class="evcard" href="#${esc(e.id)}" style="--ev:${esc(e.color)}">${e.cover_url?`<img class="ev-cover${sinFondo(e.cover_url)?' corte':''}" src="${esc(e.cover_url)}" alt="Portada de ${esc(e.name)}" loading="lazy"><div class="ev-tags">${tags}</div>`:`<div class="ev-art">${tags}${medalImg(e)}</div>`}<div class="evbody">
      <h2>${esc(e.name)}</h2>${e.tagline?`<p class="desc">${esc(e.tagline)}</p>`:''}<p class="note" style="margin:4px 0 0">${evMeta(e)} · ${ins} ${ins===1?'inscrito':'inscritos'}</p>
      <div class="cta">${mine?`<span class="pill ok">${d===n&&n?'¡Completado!':'Inscrito · '+d+' de '+n}</span>${d===n&&n&&e.pide_envio&&!S.envios[e.id]?'<span class="pill warn">Falta tu dirección de envío</span>':''}`:S.me&&inscrito(S.me.id,e.id)?'<span class="pill warn">Pago pendiente</span>':''}<span class="b go">${mine?'Entrar':'Ver evento'}</span></div></div></a>`};
  const mios=S.me?evs().filter(e=>!e.visible&&joined(S.me.id,e.id)):[];
  const misInact=mios.length?`<h2 class="big sec">Tus eventos con inscripciones cerradas</h2><div class="evgrid">${mios.map(card).join('')}</div>`:'';
  if(!E.length)return hi+intro+misInact+'<div class="card" id="eventos"><h3>Pronto anunciaremos el próximo evento</h3></div>'+como+faq;
  return hi+intro+`<h2 class="big sec" id="eventos">Eventos vigentes</h2><div class="evgrid">${E.map(card).join('')}</div>`+misInact+como+tipos+meds+faq;
}

function quickView(E){const p=precio(E),C=S.code[E.id];
  const f=(id,l,attrs)=>`<label class="f" for="${id}">${l}</label><input id="${id}" ${attrs}>`;
  return`<div class="card auth" id="auth"><h2 class="big" style="font-size:26px">Inscríbete en ${esc(E.name)}</h2>
    <p class="desc">Llena tus datos y paga. Con tu cédula quedas con cuenta en ${BRAND}; la contraseña la creas después de pagar.</p>
    <form id="rapido">${f('rq-name','Nombre y apellido','required autocomplete="name" maxlength="80"')}
    ${f('rq-mail','Correo','type="email" required autocomplete="email" maxlength="120"')}
    <div class="two"><div>${f('rq-cel','Celular','type="tel" required inputmode="tel" autocomplete="tel" maxlength="20" placeholder="Ej.: 300 123 4567"')}</div>
    <div>${f('rq-ced','Cédula','required inputmode="numeric" autocomplete="username" maxlength="20"')}</div></div>
    ${f('rq-ciu','Ciudad','required autocomplete="address-level2" maxlength="60"')}
    ${f('rq-dir','Dirección'+(E.pide_envio?' (aquí te enviamos '+esc(E.envio_texto||'tu premio')+')':''),'required minlength="5" maxlength="160" autocomplete="street-address" placeholder="Ej.: Calle 123 # 45-67, apto 801, barrio"')}
    ${p?f('rq-cod','Código de descuento (opcional)','maxlength="30" autocapitalize="characters" style="text-transform:uppercase" value="'+esc(C?.codigo||'')+'"'):''}
    <label class="chk" style="margin-top:14px;align-items:flex-start"><input type="checkbox" id="rq-ok" required> <span>Autorizo el tratamiento de mis datos personales (nombre, correo, cédula, celular, dirección, tiempos y ruta GPS) para gestionar mi participación y el envío, según la Ley 1581 de 2012.</span></label>
    <div class="row"><button class="b go" type="submit">${p?'Continuar al pago · '+cop(p):'Inscribirme'}</button></div>
    <p class="note">¿Ya te inscribiste? Escribe la misma cédula y el mismo correo y vuelves a tu inscripción. ¿Tienes cuenta con contraseña? <button type="button" class="b" data-act="quickauth" style="min-height:36px;padding:2px 12px">Iniciar sesión</button></p></form></div>`}
function inscritosCard(E){const L=S.parts.filter(p=>joined(p.id,E.id)).map(p=>p.name).sort((a,b)=>a.localeCompare(b,'es'));
  return`<section class="card" id="inscritos"><h2 class="big" style="font-size:23px">Inscritos <span class="note" style="font:600 18px Archivo,system-ui,sans-serif">(${L.length})</span></h2>
    ${L.length?`<ul class="names">${L.map(n=>`<li>${esc(n)}</li>`).join('')}</ul>`:'<p class="desc">Sé el primero en inscribirte.</p>'}</section>`}
const PW=(id,lbl,ac)=>`<label class="f" for="${id}">${lbl}</label><div class="pw"><input id="${id}" type="password" required minlength="6" maxlength="72" autocomplete="${ac}"><button type="button" class="b" data-pw="${id}" aria-label="Mostrar contraseña">Ver</button></div>`;
function authView(E){
  const m=S.regMode;
  const tabs=`<div class="tabs2" role="group"><button data-reg="new" aria-pressed="${m==='new'}">Crear cuenta</button><button data-reg="old" aria-pressed="${m!=='new'}">Iniciar sesión</button></div>`;
  if(m==='old')return`<div class="card auth" id="auth"><h2 class="big" style="font-size:26px">Iniciar sesión</h2>${tabs}<p class="desc">Entra con tu cédula y tu contraseña, desde cualquier celular o computador.</p>
      <form id="login-p"><label class="f" for="lg-ced">Usuario (tu número de cédula)</label><input id="lg-ced" required inputmode="numeric" autocomplete="username" maxlength="20">
      ${PW('lg-pass','Contraseña','current-password')}
      <div class="row"><button class="b go" type="submit">Entrar</button></div></form>
      <p class="note">¿Te inscribiste antes de que hubiera contraseñas? <button class="b" data-reg="rec" style="min-height:36px;padding:2px 12px">Entra con cédula y correo</button><br>¿Olvidaste tu contraseña? Escríbele al organizador para que la restablezca.</p></div>`;
  if(m==='rec')return`<div class="card auth" id="auth"><h2 class="big" style="font-size:26px">Entrar y crear contraseña</h2>${tabs}<p class="desc">Solo para cuentas sin contraseña. Entra con los datos con que te inscribiste y luego crea tu contraseña.</p>
      <form id="rec"><label class="f" for="rec-ced">Cédula</label><input id="rec-ced" required inputmode="numeric" autocomplete="off">
      <label class="f" for="rec-mail">Correo</label><input id="rec-mail" type="email" required autocomplete="email">
      <div class="row"><button class="b go" type="submit">Entrar</button></div></form></div>`;
  const st=E?.stages||[];
  return`<div class="card auth" id="auth"><h2 class="big" style="font-size:26px">Crea tu cuenta</h2>${tabs}<p class="desc">${E?(st.length===1?esc(evMeta(E))+'.':st.length+' etapas: '+st.map(x=>esc(x.name)).join(', ')+'.')+' Hazlo solo, a tu ritmo. ':''}Con esta cuenta entras a todos los eventos de ${BRAND}, desde cualquier celular o computador.</p>
    <form id="reg"><label class="f" for="reg-name">Nombre y apellido</label><input id="reg-name" required autocomplete="name" maxlength="80">
    <label class="f" for="reg-mail">Correo</label><input id="reg-mail" type="email" required autocomplete="email" maxlength="120">
    <label class="f" for="reg-ced">Cédula (será tu usuario)</label><input id="reg-ced" required inputmode="numeric" autocomplete="username" maxlength="20">
    <label class="f" for="reg-cel">Celular</label><input id="reg-cel" type="tel" required inputmode="tel" autocomplete="tel" maxlength="20" placeholder="Ej.: 300 123 4567">
    ${PW('reg-pass','Contraseña (mínimo 6 caracteres)','new-password')}${PW('reg-pass2','Repite la contraseña','new-password')}
    <label class="chk" style="margin-top:12px;align-items:flex-start"><input type="checkbox" id="reg-ok" required> <span>Autorizo el tratamiento de mis datos personales (nombre, correo, cédula, celular, tiempos, ruta GPS y fotos) para gestionar mi participación en los eventos de ${BRAND}, según la Ley 1581 de 2012.</span></label>
    <p class="note">Tu correo, cédula y celular solo los ve el organizador. En la clasificación solo aparece tu nombre.</p>
    <div class="row"><button class="b go" type="submit">Crear cuenta${E?' e inscribirme':''}</button></div></form></div>`;
}
function pwCard(){if(!S.me||S.hasPass!==false&&!S.showPw)return'';
  return`<div class="card" style="border:2px solid var(--yel)"><h3>${S.hasPass===false?'Crea tu contraseña':'Cambiar contraseña'}</h3><p class="desc">${S.hasPass===false?'Así podrás entrar con tu cédula y contraseña desde cualquier celular o computador.':''}</p>
    <form id="setpw">${PW('sp-pass','Nueva contraseña (mínimo 6 caracteres)','new-password')}${PW('sp-pass2','Repite la contraseña','new-password')}<div class="row"><button class="b go" type="submit">Guardar contraseña</button>${S.hasPass===false?'':'<button type="button" class="b" data-act="pwclose">Cancelar</button>'}</div></form></div>`}

function sobreCard(E){const d=(E.descripcion||'').trim();return d?`<section class="card" id="sobre"><h2 class="big" style="font-size:23px">Sobre el evento</h2><p class="sobre">${esc(d)}</p></section>`:''}
function meView(){
  if(!stages().length)return'<div class="card"><h3>El desafío aún no tiene etapas</h3><p class="desc">El organizador todavía lo está preparando.</p></div>';
  const E=cur();
  if(!S.me)return sobreCard(E)+(E.registro_simple&&!S.quickAuth?quickView(E):authView(E))+inscritosCard(E);
  const pw=E.registro_simple&&!joined(S.me.id,E.id)?'':pwCard();
  if(!joined(S.me.id,E.id))return pw+sobreCard(E)+joinView(E)+inscritosCard(E);
  return pw+eventMine(E)+sobreCard(E)+inscritosCard(E);
}
function payBox(E){const pend=inscrito(S.me.id,E.id),P=S.pay[E.id]||{},w=P.waiting;
  const msg=w?'<p class="note"><b>Confirmando tu pago con Wompi…</b> Esto toma unos segundos. No cierres esta página.</p>'
    :P.estado==='DECLINED'?'<p class="note"><b>El pago fue rechazado.</b> Puedes intentarlo de nuevo con otro medio.</p>'
    :P.estado==='ERROR'||P.estado==='VOIDED'?'<p class="note"><b>El pago no se completó.</b> Puedes intentarlo de nuevo.</p>'
    :P.estado==='PENDING'?'<p class="note"><b>Tu pago está en proceso.</b> Cuando Wompi lo apruebe quedas inscrito; puedes volver más tarde.</p>':'';
  const C=S.code[E.id],fin=C?.final??precio(E);
  return`<p class="price">Inscripción: ${C&&C.descuento?`<s>${cop(C.precio)}</s> `:''}<b>${cop(fin)}</b>${C&&C.descuento?` <span class="pill ok">Código ${esc(C.codigo)}: −${cop(C.descuento)}</span>`:''}</p>
  <form id="codigo" class="row" style="margin:4px 0 8px"><label class="sr" for="cod-in">Código de descuento</label><input id="cod-in" placeholder="¿Tienes un código de descuento?" maxlength="30" autocapitalize="characters" style="flex:1 1 12em;text-transform:uppercase" value="${esc(C?.codigo||'')}"><button class="b" type="submit">Aplicar</button>${C?'<button type="button" class="b" data-act="codquitar">Quitar</button>':''}</form>${pend?'<p class="note"><span class="pill warn">Pago pendiente</span> Tu cupo queda listo cuando se apruebe el pago.</p>':''}${msg}
  <div class="row"><button class="b go" data-act="pagar" ${w?'disabled':''}>${fin<=0?'Inscribirme gratis con el código':(pend?'Pagar ':'Inscribirme y pagar ')+cop(fin)}</button>${pend&&!w?'<button class="b" data-act="paycheck">Ya pagué, revisar</button>':''}</div>
  <p class="note">El pago se hace aquí mismo con Wompi (Bancolombia): tarjeta, PSE, Nequi y más.${S.paySandbox?' <b>Modo de pruebas: no se cobra dinero real.</b>':''}</p>
  <p class="note">¿La ventana de pago no abre o muestra un error? <button class="b" data-act="payout" style="min-height:36px;padding:2px 12px" ${w?'disabled':''}>Pagar en la página de Wompi</button></p>`}
function joinView(E){return`<div class="card joincard"><div><h2 class="big" style="font-size:26px">Únete a ${esc(E.name)}</h2><p class="desc">${esc(evMeta(E))}${E.modalidad==='virtual'?'. Es virtual: corres donde quieras y la página toma tu tiempo y tu ruta.':'.'}</p>
    ${precio(E)?payBox(E):`<p class="note">Ya tienes tu cuenta de ${BRAND} como <b>${esc(S.me.name)}</b>, así que solo falta un toque.</p><div class="row"><button class="b go" data-act="join">Inscribirme en ${esc(E.name)}</button></div>`}</div></div>
    <p class="note" style="text-align:center">¿No eres ${esc(S.me.name)}? <button class="b" data-act="logout" style="min-height:40px;padding:4px 14px">Cerrar sesión</button></p>`}
function envioCard(E){
  if(!E.pide_envio||!evDone(E))return'';const v=S.envios[E.id],ed=S.envEdit[E.id]||!v,qué=esc(E.envio_texto||'tu premio');
  if(!ed)return`<div class="card envio" id="envio-card"><h3>📦 Envío de ${qué}</h3><p class="desc">Lo enviaremos a <b>${esc(v.nombre)}</b>, ${esc(v.direccion)}${v.barrio?', '+esc(v.barrio):''}, <b>${esc(v.ciudad)}</b>${v.departamento?' ('+esc(v.departamento)+')':''}. Tel. ${esc(v.telefono)}.${v.notas?' Nota: '+esc(v.notas):''}</p>
    <div class="row">${v.estado==='pendiente'?'<span class="pill warn">Por enviar</span><button class="b" data-act="envedit">Cambiar dirección</button>':v.estado==='enviado'?`<span class="pill ok">Enviado</span>${v.guia?'<span class="note">Guía: <b>'+esc(v.guia)+'</b></span>':''}`:'<span class="pill ok">Entregado</span>'}</div></div>`;
  return`<div class="card envio" id="envio-card" style="border:2px solid var(--ev-col)"><h3>🎉 ¡Completaste ${esc(E.name)}! ¿A dónde te enviamos ${qué}?</h3><p class="desc"><b>Paso obligatorio para recibir ${qué}.</b> Sin estos datos no podemos hacer el envío.</p>
    <form id="envio" data-ev="${esc(E.id)}"><label class="f" for="en-nom">Nombre de quien recibe</label><input id="en-nom" required maxlength="80" autocomplete="name" value="${esc(v?.nombre||S.me.name)}">
    <label class="f" for="en-dir">Dirección</label><input id="en-dir" required minlength="5" maxlength="160" autocomplete="street-address" placeholder="Ej.: Calle 123 # 45-67, apto 801" value="${esc(v?.direccion||'')}">
    <label class="f" for="en-bar">Barrio</label><input id="en-bar" maxlength="80" value="${esc(v?.barrio||'')}">
    <div class="two"><div><label class="f" for="en-ciu">Ciudad</label><input id="en-ciu" required maxlength="60" autocomplete="address-level2" value="${esc(v?.ciudad||'')}"></div>
    <div><label class="f" for="en-dep">Departamento</label><input id="en-dep" maxlength="60" autocomplete="address-level1" value="${esc(v?.departamento||'')}"></div></div>
    <label class="f" for="en-tel">Celular de contacto</label><input id="en-tel" type="tel" required inputmode="tel" maxlength="20" autocomplete="tel" value="${esc(v?.telefono||'')}">
    <label class="f" for="en-not">Indicaciones (opcional)</label><input id="en-not" maxlength="200" placeholder="Ej.: dejar en portería" value="${esc(v?.notas||'')}">
    <div class="row"><button class="b go" type="submit">Guardar dirección de envío</button>${v?'<button type="button" class="b" data-act="envcancel">Cancelar</button>':''}</div></form></div>`}
function eventMine(E){
  const {t,n}=totals(S.me.id,Object.values(S.mine)),lv=live(),lvEv=lv&&evOfStage(lv),lvOther=lvEv&&lvEv.id!==E.id;
  const G=window.X3G,N=stages().length;
  return`<div class="hero"><div><div class="big">${esc(S.me.name)}</div><div class="note">${N===1?(n?'Etapa completada':'Aún no has corrido'):n+' de '+N+' etapas completadas'}</div></div><div style="text-align:end"><div class="note">${N===1?'Tu tiempo':'Tiempo total'}</div><div class="total">${fmt(t)}</div></div></div>`+
  envioCard(E)+(lvOther?`<div class="card"><b>Tienes una etapa en curso en ${esc(lvEv.name)}.</b> <a href="#${esc(lvEv.id)}">Ir a esa etapa</a></div>`:'')+(G&&E.pasaporte?G.widget():'')+(G?G.ads('inicio'):'')+
  stages().map((s,i)=>{const r=S.mine[s.id]||{},running=r.started_at&&!r.ended_at,done=!!r.ended_at,open=isOpen(s);
    let body='';
    if(running)body=`<div class="clock" data-start="${Date.parse(r.started_at)}">0:00</div>${progHtml(s)}<p class="note" id="gps-${esc(s.id)}">${S.gpsMsg?esc(S.gpsMsg):'Buscando señal GPS…'}</p>${!esMovil?PC_HELP+(S.gpsDenied?PC_PERM+retryBtn(s.id):''):S.gpsDenied?gpsHelp(s.id):''}<p class="note" id="live-ok-${esc(s.id)}"></p><p class="note">Mantén la pantalla encendida y esta página abierta para que la ruta quede completa.</p><div class="row"><button class="b stop" data-act="end" data-s="${esc(s.id)}">Detener y guardar</button><button class="b" data-act="cancel" data-s="${esc(s.id)}">Cancelar</button></div>`;
    else if(done){const pv=S.preview[s.id];body=`<div class="row"><span class="total">${fmt(ms(r))}</span><span class="pill ok">Cumplida</span>${r.dist_m?`<span class="pill">${km(r.dist_m)}</span>`:''}${r.ok?'<span class="pill ok">Validada</span>':''}</div>
      <div class="row">${pv?`<img class="thumb" src="${pv}" alt="Tu foto">`:''}${routeSvg(r.track)}${r.photo?'<span class="note">Foto enviada.</span>':''}${cur()?.pasaporte?`<button class="b" data-g="story" data-s="${esc(s.id)}">Historia para Instagram</button>`:''}
      <label class="b"><input class="sr" type="file" accept="image/*" capture="environment" data-s="${esc(s.id)}">${r.photo?'Cambiar foto':'Agregar foto (opcional)'}</label></div>`}
    else if(!open)body=`<div class="row"><span class="pill">Bloqueada</span><span class="note">${s.date?'Se habilita el '+esc(fdate(s.date)):'Aún no está habilitada'}</span></div>`;
    else body=`<div class="row"><button class="b go" data-act="start" data-s="${esc(s.id)}" ${lv?'disabled':''}>Iniciar etapa</button>${lv?'<span class="note">Termina primero la etapa que tienes en curso.</span>':''}</div>${!esMovil?PC_HELP:APP?appHelp():''}`;
    return`<div class="card stage ${running?'live':done?'done':!open?'lock':''}"><div class="num">${i+1}</div><h3>${esc(s.name)}</h3><p class="desc">${kmOf(s)?'Distancia: '+kmOf(s).toLocaleString('es')+' km. ':''}${esc(s.desc)}</p><div>${body}</div></div>`}).join('')+
  `<p class="note" style="text-align:center">¿No eres ${esc(S.me.name)}? <button class="b" data-act="logout" style="min-height:40px;padding:4px 14px">Cerrar sesión</button></p>`;
}

function rankView(){
  const st=stages(),k=st.length===1?st[0].id:st.some(s=>s.id===S.rankStage)?S.rankStage:'all';
  if(!ranking().length)return'<div class="card">Aún no hay inscritos en este evento.</div>';
  const tabs=st.length===1?'':`<div class="tabs2" role="group" aria-label="Ver clasificación">${[['all','General'],...st.map(s=>[s.id,s.name])].map(([id,nm])=>`<button data-rank="${esc(id)}" aria-pressed="${id===k}">${esc(nm)}</button>`).join('')}</div>`;
  let body;
  if(k==='all'){const L=ranking();
    body=`<p class="note">Primero quien completa más etapas; a igual número, menor tiempo total.</p><table class="stack"><thead><tr><th>#</th><th>Participante</th>${st.map(s=>`<th>${esc(s.name)}</th>`).join('')}<th>Total</th></tr></thead><tbody>`+
    L.map((x,i)=>`<tr class="${i===0&&x.n?'first':''}"><td class="pos">${i+1}</td><td>${esc(x.p.name)}</td>${st.map(s=>{const y=S.runs.find(r=>r.participant_id===x.p.id&&r.stage===s.id);const lv=S.live[x.p.id];return`<td>${y&&y.ended_at?fmt(ms(y)):y?'<span class="pill warn">en curso'+(lv&&lv.stage===s.id&&lv.dist_m?' · '+km(lv.dist_m):'')+'</span>':'—'}</td>`}).join('')}<td><b>${x.n?fmt(x.t):'—'}</b></td></tr>`).join('')+'</tbody></table>';}
  else{const L=S.runs.filter(r=>r.stage===k&&r.ended_at).sort((a,b)=>ms(a)-ms(b));const nm=id=>S.parts.find(p=>p.id===id)?.name||'';
    body=L.length?`<table><thead><tr><th>#</th><th>Participante</th><th>Tiempo</th></tr></thead><tbody>${L.map((y,i)=>`<tr class="${i?'':'first'}"><td class="pos">${i+1}</td><td>${esc(nm(y.participant_id))}</td><td><b>${fmt(ms(y))}</b></td></tr>`).join('')}</tbody></table>`:'<p class="note">Nadie ha completado esta etapa todavía.</p>';}
  return`<div class="card"><h2 class="big" style="font-size:26px;margin-bottom:8px">Clasificación</h2>${tabs}${body}</div>`;
}

function envAdmin(E){if(!E.pide_envio)return'';const P=S.ad?.participants||[],L=S.adEnv.filter(x=>x.event_id===E.id),done=P.filter(p=>{const sv=S.ev;S.ev=E.id;const ok=stages().every(s=>(S.ad?.runs||[]).some(r=>r.participant_id===p.id&&r.stage===s.id&&r.ended_at));S.ev=sv;return ok&&stages().length}).length;
  return`<div class="card"><h2 class="big" style="font-size:24px">Envíos · ${esc(E.name)}</h2><p class="note">${L.length} direcciones de ${done} que terminaron · ${L.filter(x=>x.estado!=='pendiente').length} enviados.</p>
  ${L.map(x=>{const p=P.find(y=>y.id===x.participant_id)||{};return`<div style="border-top:1px solid var(--line);padding:10px 0"><b>${esc(x.nombre)}</b> <span class="note">(${esc(p.name||'')} · CC ${esc(p.ced||'')})</span><br>${esc(x.direccion)}${x.barrio?', '+esc(x.barrio):''}, <b>${esc(x.ciudad)}</b>${x.departamento?' ('+esc(x.departamento)+')':''} · Cel ${esc(x.telefono)}${x.notas?'<br><span class="note">'+esc(x.notas)+'</span>':''}
    <div class="row"><span class="pill ${x.estado==='pendiente'?'warn':'ok'}">${x.estado==='pendiente'?'Por enviar':x.estado==='enviado'?'Enviado':'Entregado'}</span><input id="guia-${esc(x.participant_id)}" value="${esc(x.guia||'')}" placeholder="Número de guía" maxlength="60" style="width:12em"><button class="b" data-act="envsend" data-u="${esc(x.participant_id)}" data-v="enviado">Marcar enviado</button>${x.estado!=='pendiente'?`<button class="b" data-act="envsend" data-u="${esc(x.participant_id)}" data-v="${x.estado==='enviado'?'entregado':'pendiente'}">${x.estado==='enviado'?'Marcar entregado':'Volver a por enviar'}</button>`:''}</div></div>`}).join('')||'<p class="note">Aún nadie ha dejado su dirección.</p>'}
  <div class="row"><button class="b" data-act="envcsv">Descargar envíos (CSV)</button></div></div>`}
function descAdmin(E){const L=S.adDesc.filter(d=>!d.event_id||d.event_id===E.id);
  return`<div class="card"><h2 class="big" style="font-size:24px">Códigos de descuento</h2><p class="note">Se aplican al pagar la inscripción. Un código "para todos" sirve en cualquier evento con precio. Cuenta un uso cuando el pago se aprueba.</p>
  ${L.map(d=>`<div class="row" style="border-top:1px solid var(--line);padding-top:8px"><b class="g-code">${esc(d.codigo)}</b><span>${d.tipo==='pct'?d.valor+' %':cop(d.valor)}</span><span class="note">${d.event_id?'solo este evento':'todos los eventos'} · ${d.usos}${d.usos_max?' de '+d.usos_max:''} usos${d.vence?' · vence '+esc(fdate(d.vence)):''}</span>${d.activo?'<span class="pill ok">Activo</span>':'<span class="pill">Pausado</span>'}<button class="b" data-act="desctoggle" data-c="${esc(d.codigo)}" data-v="${d.activo?0:1}">${d.activo?'Pausar':'Activar'}</button>${d.usos?'':`<button class="b" data-act="descdel" data-c="${esc(d.codigo)}">Borrar</button>`}</div>`).join('')||'<p class="note">No hay códigos todavía.</p>'}
  <form id="newdesc" class="desc-form"><label>Código<input id="nd-cod" required maxlength="30" placeholder="NAVIDAD20" style="text-transform:uppercase"></label>
  <label>Tipo<select id="nd-tipo"><option value="pct">Porcentaje (%)</option><option value="monto">Pesos ($)</option></select></label>
  <label>Valor<input id="nd-val" type="number" required min="1" inputmode="numeric" placeholder="20"></label>
  <label>Máx. usos<input id="nd-max" type="number" min="1" inputmode="numeric" placeholder="Sin límite"></label>
  <label>Vence<input id="nd-ven" type="date"></label>
  <label class="chk"><input type="checkbox" id="nd-ev" checked>Solo para ${esc(E.name)}</label>
  <button class="b go" type="submit">Crear código</button></form></div>`}
function delForm(E){const P=(S.ad?.participants||[]).filter(p=>inscrito(p.id,E.id)||joined(p.id,E.id)),pg=precio(E)?P.filter(p=>joined(p.id,E.id)).length:0,ids=(E.stages||[]).map(s=>s.id),nr=(S.ad?.runs||[]).filter(r=>ids.includes(r.stage)&&r.ended_at).length;
  return`<form id="delev"><p>Vas a eliminar <b>${esc(E.name)}</b> con ${P.length} ${P.length===1?'inscrito':'inscritos'}${precio(E)?' ('+pg+' con pago aprobado)':''} y ${nr} ${nr===1?'tiempo registrado':'tiempos registrados'}, además de sus envíos y códigos de descuento propios. Las cuentas de los corredores se conservan.</p>
  ${pg?'<p><b>Eliminarlo no devuelve el dinero.</b> Los reembolsos se hacen desde Wompi.</p>':''}${E.pasaporte?'<p>También se pierden los puntos ganados por sus etapas.</p>':''}<p class="note">Desde el panel no se puede deshacer. Si solo quieres cerrarlo, déjalo Inactivo: conserva todos sus datos.</p>
  <label class="f" for="del-name">Para confirmar, escribe el nombre del evento: ${esc(E.name)}</label><input id="del-name" type="text" maxlength="80" autocomplete="off" autocapitalize="off" required>
  <div class="row"><button class="b go" type="submit">Eliminar definitivamente</button><button class="b" type="button" data-act="delno">Cancelar</button></div></form>`}
function evRow(e){const id=esc(e.id),n=esc(e.name),del=S.delEv===e.id;
  return`<li><div class="evrow"><button class="evname" data-adev="${id}" aria-pressed="${e.id===S.adEv}">${n}<span>${e.id===S.adEv?'Configurando':'Configurar'}</span></button>
    <div class="tabs2 estado" role="group" aria-label="Estado de ${n}"><button data-act="estado" data-ev="${id}" data-v="1" aria-pressed="${!!e.visible}">Activo</button><button data-act="estado" data-ev="${id}" data-v="0" aria-pressed="${!e.visible}">Inactivo</button><button class="del" data-act="delask" data-ev="${id}" aria-expanded="${del}" aria-label="Eliminar ${n}">Eliminar</button></div></div>${del?delForm(e):''}</li>`}
function adminView(){
  if(!S.admin)return`<div class="card"><h2 class="big" style="font-size:24px">Organizador</h2><form id="login"><label class="f" for="ad-mail">Correo</label><input id="ad-mail" type="email" required autocomplete="username"><label class="f" for="ad-pass">Contraseña</label><input id="ad-pass" type="password" required autocomplete="current-password"><div class="row"><button class="b go" type="submit">Entrar</button></div></form></div>`;
  if(!evById(S.adEv))S.adEv=S.ev&&evById(S.ev)?S.ev:evs()[0]?.id||null;
  const E=evById(S.adEv);
  const evTabs=`<div class="card"><h2 class="big" style="font-size:24px">Eventos</h2><ul class="evlist">${evs().map(evRow).join('')}</ul>
    <p class="note"><b>Activo:</b> sale en la página y recibe inscripciones. <b>Inactivo:</b> no sale ni recibe inscripciones o pagos nuevos, pero los ya inscritos pueden entrar y terminar.</p>
    <form id="newev" class="row"><label class="sr" for="newev-n">Nombre del nuevo evento</label><input id="newev-n" placeholder="Nombre del nuevo evento" maxlength="80" style="flex:1 1 14em" required><button class="b" type="submit">Crear evento</button></form>
    ${E?`<p class="note">Enlace para compartir: <a href="${esc(location.origin+location.pathname+'#'+E.id)}" target="_blank" rel="noopener">${esc(location.host+'/#'+E.id)}</a></p>`:''}</div>`;
  if(!E)return evTabs;
  const es=S.editStages||(S.editStages=JSON.parse(JSON.stringify(E.stages||[])));
  const sv=S.ev;S.ev=E.id;const st=stages();
  const P=(S.ad?.participants||[]).filter(p=>inscrito(p.id,E.id)||joined(p.id,E.id)),R=S.ad?.runs||[];
  const L=P.map(p=>({p,...totals(p.id,R)})).sort((a,b)=>b.n-a.n||a.t-b.t);S.ev=sv;
  return evTabs+`<div class="card"><h2 class="big" style="font-size:24px">Configurar ${esc(E.name)}</h2>
  <div class="evedit">${medalImg(E)}<div>
  <label class="f" for="cfg-name">Nombre del evento</label><input id="cfg-name" value="${esc(E.name)}" maxlength="80">
  <label class="f" for="cfg-tag">Frase corta</label><input id="cfg-tag" value="${esc(E.tagline||'')}" maxlength="140" placeholder="Ej.: Carrera navideña virtual">
  <label class="f" for="cfg-desc">Descripción del evento</label><textarea id="cfg-desc" rows="6" maxlength="1000" aria-describedby="cfg-desc-n" placeholder="Cuenta de qué se trata, para quién es, cuándo y dónde se corre, y qué recibe quien participa.">${esc(E.descripcion||'')}</textarea><p class="note" id="cfg-desc-n">Sale en la página del evento, en "Sobre el evento". Máximo 1.000 caracteres; se respetan los renglones que dejes. Toca Guardar para publicarla.</p>
  <div class="row"><label class="chk">Modalidad <select id="cfg-mod" style="width:auto"><option value="presencial" ${E.modalidad==='presencial'?'selected':''}>Presencial</option><option value="virtual" ${E.modalidad==='virtual'?'selected':''}>Virtual</option></select></label>
  <label class="chk">Color <input type="color" id="cfg-col" value="${esc(E.color)}" style="width:56px;padding:2px"></label>
  <label class="chk">Orden <input type="number" id="cfg-ord" value="${E.orden||0}" style="width:5em"></label>
  <label class="chk">Precio $ <input type="number" id="cfg-pre" value="${E.precio_cop||''}" min="0" step="1000" inputmode="numeric" placeholder="Gratis" style="width:8em"> COP</label></div>
  <div class="row"><label class="chk"><input type="checkbox" id="cfg-env" ${E.pide_envio?'checked':''}>Al terminar, pedir dirección para enviar</label><input id="cfg-envt" value="${esc(E.envio_texto||'')}" maxlength="80" placeholder="Ej.: tu medalla y tu gorro de Navidad" style="flex:1 1 14em" aria-label="Qué se envía"></div>
  <div class="row"><label class="b"><input class="sr" type="file" accept="image/png,image/jpeg,image/webp" id="cfg-medal">${E.medal_url?'Cambiar imagen de la medalla':'Subir imagen de la medalla'}</label>${E.medal_url?'<button class="b" data-act="nomedal">Quitar imagen</button>':''}</div>
  </div></div>
  <label class="f">Imagen de portada</label><div class="cfg-cover">${E.cover_url?`<img class="ev-cover${sinFondo(E.cover_url)?' corte':''}" style="--ev:${esc(E.color)}" src="${esc(E.cover_url)}" alt="Portada de ${esc(E.name)}">`:''}<div><p class="note">Sale en la tarjeta del evento y arriba en su página. Queda mejor horizontal (1600 × 900). Si es cuadrada o vertical, se ve completa con el fondo difuminado. Si es un PNG sin fondo, se ve sobre el color del evento. Se publica apenas la subes.</p>
  <div class="row"><label class="b"><input class="sr" type="file" accept="image/png,image/jpeg,image/webp" id="cfg-cover">${E.cover_url?'Cambiar portada':'Subir portada'}</label>${E.cover_url?'<button class="b" data-act="nocover">Quitar portada</button>':''}</div></div></div>
  <label class="f">Etapas</label><p class="note">Una etapa se desbloquea si la marcas como habilitada o cuando llega su fecha de apertura (hora de Colombia). Todas las etapas, de cualquier evento, toman el tiempo y la ruta con el GPS del celular: no hay que activar nada.</p>${es.map((s,i)=>`<div class="edit"><input id="st-n-${i}" data-i="${i}" data-k="name" value="${esc(s.name)}" aria-label="Nombre etapa ${i+1}"><textarea id="st-d-${i}" data-i="${i}" data-k="desc" rows="2" aria-label="Descripción etapa ${i+1}" placeholder="Descripción o instrucciones">${esc(s.desc)}</textarea>
    <div class="row"><label class="chk">Distancia <input type="number" id="st-k-${i}" data-i="${i}" data-k="km" value="${esc(s.km??'')}" min="0" step="0.1" inputmode="decimal" style="width:6em"> km</label><label class="chk"><input type="checkbox" id="st-o-${i}" data-i="${i}" data-k="open" ${s.open?'checked':''}>Habilitada ya</label><label class="chk">Abre el <input type="date" id="st-f-${i}" data-i="${i}" data-k="date" value="${esc(s.date||'')}" style="width:auto"></label><button class="b" data-act="rm" data-i="${i}" aria-label="Quitar etapa ${i+1}">Quitar</button></div></div>`).join('')}
  <div class="row"><button class="b" data-act="add">Añadir etapa</button><button class="b go" data-act="save">Guardar</button></div>
  <p class="note">Cambiar el nombre de una etapa conserva los tiempos ya registrados.</p></div>
  <div class="card"><h2 class="big" style="font-size:24px;margin-bottom:8px">Inscritos y resultados · ${esc(E.name)}</h2><p class="note">${P.length} inscritos${precio(E)?' · '+P.filter(p=>joined(p.id,E.id)).length+' con pago aprobado':''}.</p>${L.map(x=>{const done=st.map(s=>[s,R.find(r=>r.participant_id===x.p.id&&r.stage===s.id)]).filter(([,y])=>y&&y.ended_at);
    return`<div style="border-top:1px solid var(--line);padding:10px 0"><b>${esc(x.p.name)}</b> <span class="note">${esc(x.p.email||'')} · CC ${esc(x.p.ced||'')}${x.p.cel?' · Cel '+esc(x.p.cel):''}${x.p.has_pass===false?' · <span class="pill warn">Sin contraseña</span>':x.p.has_pass?` · <button class="b" data-act="resetpw" data-u="${esc(x.p.id)}" style="min-height:32px;padding:0 10px;font-size:13px">Restablecer contraseña</button>`:''} · ${x.n}/${st.length} · ${fmt(x.t)}</span>${precio(E)?(joined(x.p.id,E.id)?` <span class="pill ok">Pagó</span> <button class="b" data-act="paymark" data-u="${esc(x.p.id)}" data-v="0" style="min-height:32px;padding:0 10px;font-size:13px">Quitar pago</button>`:` <span class="pill warn">Pago pendiente</span> <button class="b" data-act="paymark" data-u="${esc(x.p.id)}" data-v="1" style="min-height:32px;padding:0 10px;font-size:13px">Marcar pagado</button>`):''}${done.map(([s,y])=>`<div class="row"><span style="min-width:9em">${esc(s.name)}: <b>${fmt(ms(y))}</b>${y.dist_m?' · '+km(y.dist_m):''}</span>${y.photo&&S.urls[y.photo]?`<a href="${esc(S.urls[y.photo])}" target="_blank" rel="noopener"><img class="mini" src="${esc(S.urls[y.photo])}" alt="Foto"></a>`:'<span class="pill">Sin foto</span>'}${routeSvg(y.track)}<button class="b" data-act="ok" data-u="${esc(x.p.id)}" data-s="${esc(s.id)}" data-v="${y.ok?0:1}">${y.ok?'Quitar validación':'Validar'}</button></div>`).join('')}</div>`}).join('')}
  <div class="row"><button class="b" data-act="csv">Descargar resultados (CSV)</button><button class="b" data-act="adlogout">Cerrar sesión</button></div></div>`+envAdmin(E)+descAdmin(E);
}

function tick(){const t=now();document.querySelectorAll('.clock[data-start]').forEach(e=>e.textContent=fmt(t-+e.dataset.start))}
setInterval(tick,250);

/* ---------- GPS ---------- */
async function keepAwake(on){try{if(on&&'wakeLock'in navigator&&!lock){lock=await navigator.wakeLock.request('screen');lock.addEventListener('release',()=>lock=null)}if(!on&&lock){await lock.release();lock=null}}catch{}}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&live())keepAwake(true)});
/* Ayuda según el teléfono y el navegador. Un navegador no reconocido recibe pasos que sirven en cualquiera. */
const UA=navigator.userAgent;
const esIOS=/iPhone|iPad|iPod/i.test(UA)||/Macintosh/.test(UA)&&navigator.maxTouchPoints>1,esAndroid=/Android/i.test(UA);
/* Navegadores dentro de otra app (Instagram, Facebook...): a menudo no dejan usar la ubicación */
const APP=/Instagram/i.test(UA)?'Instagram':/FBAN|FBAV|FB_IAB|FBIOS/i.test(UA)?'Facebook':/TikTok|musical_ly|Bytedance/i.test(UA)?'TikTok':/Snapchat/i.test(UA)?'Snapchat':/LinkedInApp/i.test(UA)?'LinkedIn':/Twitter/i.test(UA)?'X':/WhatsApp/i.test(UA)?'WhatsApp':/; wv\)/.test(UA)||esIOS&&!/Safari\//.test(UA)&&!navigator.standalone?'otra app':'';
const NAV=/CriOS/.test(UA)?'Chrome':/FxiOS|Firefox/.test(UA)?'Firefox':/EdgiOS|EdgA/.test(UA)?'Edge':/SamsungBrowser/.test(UA)?'Samsung Internet':/OPiOS|OPT\/|OPR\//.test(UA)?'Opera':/DuckDuckGo|Ddg\//.test(UA)?'DuckDuckGo':/HuaweiBrowser|MiuiBrowser|YaBrowser|UCBrowser|Vivaldi|GSA\//.test(UA)?'':esIOS&&/Version\/.*Safari/.test(UA)?'Safari':esAndroid&&/Chrome\//.test(UA)?'Chrome':'';
const retryBtn=sid=>`<div class="row"><button class="b go" data-act="gpsretry" data-s="${esc(sid)}">Reintentar GPS</button></div>`;
const nav1=NAV?`<b>${NAV}</b>`:'el navegador que estás usando';
const GPS_STEPS=esIOS?`<p class="note">1. En el iPhone abre <b>Ajustes, Privacidad y seguridad, Localización</b> y actívala.</p><p class="note">2. Ahí mismo entra a ${NAV==='Safari'?'<b>Safari</b> (o "Sitios web de Safari")':nav1}, elige <b>Mientras se usa la app</b> y activa <b>Ubicación exacta</b>.</p><p class="note">3. ${NAV==='Safari'?'En Safari, toca el botón de la barra de dirección (<b>aA</b> o el ícono de página), Ajustes del sitio web, Ubicación: <b>Permitir</b>.':'Vuelve al navegador y, cuando pregunte por tu ubicación, toca <b>Permitir</b>.'}</p>`
  :`<p class="note">1. Enciende la <b>ubicación</b> del celular (baja el menú rápido y toca Ubicación).</p><p class="note">2. En el celular abre <b>Ajustes, Aplicaciones</b>, busca ${nav1} y en <b>Permisos, Ubicación</b> elige <b>Permitir si la app está en uso</b>, con <b>ubicación precisa</b>.</p><p class="note">3. En el navegador, toca el ícono que está junto a la dirección de la página, entra a <b>Permisos</b> y deja la <b>Ubicación</b> en <b>Permitir</b>.</p>`;
const appHelp=()=>{const u=location.origin+'/'+(S.ev?'#'+encodeURIComponent(S.ev):''),h=location.host+'/'+(S.ev?'?ev='+encodeURIComponent(S.ev):'');
  return`<div class="card app-gps" style="padding:12px;margin:8px 0"><b>Abriste la página dentro de ${APP}.</b><p class="note">Ahí el GPS puede no funcionar. Ábrela en el navegador de tu celular: toca el menú (<b>⋯</b> o <b>⋮</b>) y elige <b>Abrir en el navegador</b>, o copia el enlace y pégalo en tu navegador. Entras con tu cédula y tu contraseña.</p><div class="row">${esAndroid?`<a class="b go" href="intent://${esc(h)}#Intent;scheme=https;action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;end">Abrir en el navegador</a>`:''}<button class="b" data-act="copylink" data-u="${esc(u)}">Copiar enlace</button></div></div>`};
const gpsHelp=sid=>`${APP?appHelp():`<details class="card" style="padding:12px;margin:8px 0" open><summary><b>Cómo activar la ubicación${NAV?' en '+NAV:''}</b></summary>${GPS_STEPS}</details>`}${retryBtn(sid)}<p class="note">Tu etapa sigue corriendo mientras lo activas. Si no funciona, recarga la página.</p>`;
/* El GPS es igual para todos los eventos. Un computador no trae GPS: se avisa antes de iniciar. */
const esMovil=/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)||/Macintosh/.test(navigator.userAgent)&&navigator.maxTouchPoints>1;
const PC_HELP=`<p class="note pc-gps"><b>Estás en un computador, que no tiene GPS.</b> Para registrar tu ruta y tus kilómetros, abre <b>colombiarunning.com</b> en tu celular, entra con tu cédula y tu contraseña, e inicia la etapa ahí.</p>`;
const PC_PERM=`<p class="note">Si solo quieres probar aquí: toca el ícono que está junto a la dirección de la página, pon la <b>Ubicación</b> en <b>Permitir</b> y toca Reintentar GPS. En un computador la ubicación es aproximada.</p>`;
function startGps(sid){
  track=ls.get('x3t-'+sid,[]);S.gpsMsg='';S.gpsDenied=false;keepAwake(true);
  if(!navigator.geolocation){S.gpsMsg='Este '+(esMovil?'celular':'computador')+' no tiene GPS disponible. El tiempo sí se guarda.';return}
  watch=navigator.geolocation.watchPosition(p=>{
    const e0=$('gps-'+sid);
    if(p.coords.accuracy>50){if(e0)e0.textContent='Señal GPS débil (±'+Math.round(p.coords.accuracy)+' m). Si estás bajo techo, sal al aire libre.';ping(sid,[+p.coords.latitude.toFixed(6),+p.coords.longitude.toFixed(6)],p.coords.accuracy);return}
    const pt=[+p.coords.latitude.toFixed(6),+p.coords.longitude.toFixed(6)],last=track[track.length-1];
    if(!last||hav(last,pt)>8){track.push(pt);ls.set('x3t-'+sid,track)}
    const e=$('gps-'+sid);if(e)e.textContent='GPS activo · precisión '+Math.round(p.coords.accuracy)+' m';updProg(sid);ping(sid,pt,p.coords.accuracy)},
  err=>{if(err.code!==1){const e=$('gps-'+sid);if(e&&!S.gpsMsg)e.textContent=esMovil?'Buscando señal GPS… si estás bajo techo, sal al aire libre.':'Este computador no está dando su ubicación. El tiempo sí se guarda, pero no los km.';return}
    S.gpsMsg='La ubicación está bloqueada en este '+(esMovil?'celular':'computador')+'. El tiempo sí se guarda, pero no los km.';S.gpsDenied=true;render()},
  {enableHighAccuracy:true,maximumAge:3000,timeout:20000});
}
let lastPing=0;
function ping(sid,pt,acc){if(!S.me||Date.now()-lastPing<8000)return;lastPing=Date.now();sb.rpc('ping',{...who(),p_stage:sid,p_lat:pt[0],p_lng:pt[1],p_acc:Math.round(acc),p_dist:Math.round(dist(track))}).then(r=>{const e=$('live-ok-'+sid);if(e)e.textContent=r.error?'No se pudo enviar tu posición al mapa.':'Posición enviada al mapa en vivo.';if(r.error){console.warn(r.error);lastPing=0}})}
function stopGps(){lastPing=0;if(watch!=null)navigator.geolocation.clearWatch(watch);watch=null;keepAwake(false);let t=track;
  if(t.length>1500){const k=t.length/1500;t=Array.from({length:1500},(_,i)=>t[Math.floor(i*k)]).concat([t[t.length-1]])}return t}

async function shrink(file){try{const bm=await createImageBitmap(file),k=Math.min(1,1600/Math.max(bm.width,bm.height)),c=document.createElement('canvas');c.width=Math.round(bm.width*k);c.height=Math.round(bm.height*k);c.getContext('2d').drawImage(bm,0,0,c.width,c.height);return await new Promise(r=>c.toBlob(b=>r(b||file),'image/jpeg',.85))}catch{return file}}

// Copia de la medalla con fondo blanco para el correo: muchos programas de correo pintan de negro la transparencia
async function medalMail(file){const bm=await createImageBitmap(file),k=Math.min(1,480/bm.width),c=document.createElement('canvas');c.width=Math.round(bm.width*k);c.height=Math.round(bm.height*k);const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(bm,0,0,c.width,c.height);return new Promise((r,ko)=>c.toBlob(b=>b?r(b):ko(new Error('imagen')),'image/jpeg',.88))}
// Supabase admite hasta 3 MB por imagen: una medalla más pesada se reduce, sin perder la transparencia
async function medalFit(file){if(file.size<2.5e6)return file;const bm=await createImageBitmap(file),k=Math.min(1,900/Math.max(bm.width,bm.height)),c=document.createElement('canvas');c.width=Math.round(bm.width*k);c.height=Math.round(bm.height*k);const x=c.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(bm,0,0,c.width,c.height);return new Promise((r,ko)=>c.toBlob(b=>b?r(b):ko(new Error('imagen')),'image/png'))}
// Portada siempre en 16:9. Lo que ya es casi horizontal se recorta un poco; un afiche cuadrado o vertical queda completo sobre su propia imagen difuminada
// Un PNG sin fondo conserva la transparencia: solo se le quitan los bordes vacíos
async function recorte(bm){const k=Math.min(1,1200/Math.max(bm.width,bm.height)),c=document.createElement('canvas');c.width=Math.round(bm.width*k);c.height=Math.round(bm.height*k);const x=c.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(bm,0,0,c.width,c.height);
  const {width:w,height:h}=c,d=x.getImageData(0,0,w,h).data;let l=w,t=h,R=-1,B=-1,vacios=0;
  for(let y=0,i=3;y<h;y++)for(let z=0;z<w;z++,i+=4){if(d[i]<16)vacios++;else{if(z<l)l=z;if(z>R)R=z;if(y<t)t=y;if(y>B)B=y}}
  if(R<0||vacios<w*h*.03)return null;
  for(let W=R-l+1,H=B-t+1,q=1;;q*=.8){const o=document.createElement('canvas');o.width=Math.round(W*q);o.height=Math.round(H*q);const y=o.getContext('2d');y.imageSmoothingQuality='high';y.drawImage(c,l,t,W,H,0,0,o.width,o.height);
    const b=await new Promise((r,ko)=>o.toBlob(b=>b?r(b):ko(new Error('imagen')),'image/png'));if(b.size<2.8e6)return b}}
async function coverImg(file){const bm=await createImageBitmap(file),png=file.type==='image/jpeg'?null:await recorte(bm);if(png)return png;
  const W=1600,H=900,q=bm.width/bm.height,c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d');x.imageSmoothingQuality='high';
  const put=(im,k)=>{const w=im.width*k,h=im.height*k;x.drawImage(im,(W-w)/2,(H-h)/2,w,h)},fill=Math.max(W/bm.width,H/bm.height);
  x.fillStyle='#fff';x.fillRect(0,0,W,H);
  if(q>=1.65&&q<=1.95)put(bm,fill);
  else{/* reducir mucho y volver a ampliar difumina en cualquier navegador */const t=document.createElement('canvas'),k=24/Math.max(bm.width,bm.height);t.width=Math.max(2,Math.round(bm.width*k));t.height=Math.max(2,Math.round(bm.height*k));const y=t.getContext('2d');y.fillStyle='#fff';y.fillRect(0,0,t.width,t.height);y.drawImage(bm,0,0,t.width,t.height);
    put(t,Math.max(W/t.width,H/t.height)*1.1);x.fillStyle='rgba(0,0,0,.25)';x.fillRect(0,0,W,H);put(bm,Math.min(W/bm.width,H/bm.height))}
  return new Promise((r,ko)=>c.toBlob(b=>b?r(b):ko(new Error('imagen')),'image/jpeg',.86))}
function congrats(sid,t){cgStage=sid;$('cg-story').dataset.s=sid;$('cg-stage').textContent=allStages().find(s=>s.id===sid)?.name||'';
  const E=evOfStage(sid),full=E&&(E.stages||[]).every(s=>S.mine[s.id]?.ended_at);$('cg-medal').hidden=!(full&&E.medal_url);if(full&&E.medal_url)$('cg-medal').src=E.medal_url;
  $('cg-story').hidden=!E?.pasaporte;$('cg-pts').hidden=!E?.pasaporte;
  const env=full&&E.pide_envio&&!S.envios[E.id];$('cg-envio').hidden=!env;if(env)$('cg-envio-t').textContent='Último paso obligatorio: para enviarte '+(E.envio_texto||'tu premio')+' necesitamos tu dirección, ciudad y celular.';$('cg-envio-b').textContent='Dejar mi dirección de envío';$('cg-time').textContent=fmt(t);$('modal').hidden=false;$('cg-close').focus()}
const toEnvio=()=>{$('modal').hidden=true;render();setTimeout(()=>{const c=$('envio-card');if(c){c.scrollIntoView({behavior:'smooth',block:'start'});$('en-dir')?.focus()}},50)};
$('cg-close').addEventListener('click',()=>{if(!$('cg-envio').hidden)return toEnvio();$('modal').hidden=true});
$('cg-envio-b').addEventListener('click',toEnvio);

function dl(name,rows){const csv='\ufeff'+rows.map(r=>r.map(c=>'"'+String(c??'').replace(/"/g,'""')+'"').join(';')).join('\r\n');
  const u=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'})),l=document.createElement('a');l.href=u;l.download=name;document.body.append(l);l.click();l.remove();setTimeout(()=>URL.revokeObjectURL(u),2000)}
/* ---------- Pagos con Wompi ---------- */
/* Cada intento de pago abre un widget nuevo: se borra el anterior (su iframe y su script) para que
   Wompi pida un token de aceptación nuevo. Si no, el segundo intento falla con "token ya usado". */
function wompiJs(){
  document.querySelectorAll('script[data-wompi]').forEach(x=>x.remove());
  document.querySelectorAll('iframe[src*="wompi"],[id^="wompi"],[class*="waybox"]').forEach(x=>x.remove());
  try{delete window.WidgetCheckout}catch{window.WidgetCheckout=undefined}
  return new Promise((ok,ko)=>{const sc=document.createElement('script');sc.dataset.wompi='1';sc.src='https://checkout.wompi.co/widget.js?t='+Date.now();
    const t=setTimeout(()=>ko(new Error('wompi_no_carga')),12000);sc.onload=()=>{clearTimeout(t);window.WidgetCheckout?ok():ko(new Error('wompi_no_carga'))};sc.onerror=()=>{clearTimeout(t);ko(new Error('wompi_no_carga'))};document.head.append(sc)})}
function wompiCustomer(f){const cel=String(f.customer.cel||'').replace(/^\+?57/,'');
  return{email:f.customer.email,fullName:f.customer.name,...(cel?{phoneNumber:cel,phoneNumberPrefix:'+57'}:{}),...(f.customer.ced?{legalId:f.customer.ced,legalIdType:'CC'}:{})}}
const retUrl=ev=>location.origin+location.pathname+'?ev='+encodeURIComponent(ev);  // sin #: Wompi agrega &id=... al final
// Respaldo: pagar en la página de Wompi (sale de la página y vuelve sola al terminar)
async function pagarFuera(ev){const f=await fx({accion:'firmar',...who(),p_event:ev,p_codigo:S.code[ev]?.codigo||undefined});if(f.gratis){window.X3M?.gratis(ev);await load();toast('¡Listo! Quedaste inscrito con el código.');return}window.X3M?.pago(ev,f);const c=wompiCustomer(f);
  const q=new URLSearchParams({'public-key':f.publicKey,currency:f.currency,'amount-in-cents':String(f.amountInCents),reference:f.reference,'signature:integrity':f.integrity,'redirect-url':retUrl(ev),
    'customer-data:email':c.email||'','customer-data:full-name':c.fullName||''});
  if(c.phoneNumber){q.set('customer-data:phone-number',c.phoneNumber);q.set('customer-data:phone-number-prefix','+57')}
  if(c.legalId){q.set('customer-data:legal-id',c.legalId);q.set('customer-data:legal-id-type','CC')}
  location.href='https://checkout.wompi.co/p/?'+q.toString()}
async function fx(body){const {data,error}=await sb.functions.invoke('wompi',{body});if(error){let m=error.message;try{const j=await error.context.json();m=j.error||j.motivo||m}catch{}throw new Error(m)}return data}
async function pagar(ev){
  const cod=S.code[ev]?.codigo||undefined;
  if(S.code[ev]&&S.code[ev].final<=0){const g=await fx({accion:'firmar',...who(),p_event:ev,p_codigo:cod});if(g.gratis){window.X3M?.gratis(ev);await load();toast('¡Listo! Quedaste inscrito con el código '+g.codigo+'.');return}}
  const [f]=await Promise.all([fx({accion:'firmar',...who(),p_event:ev,p_codigo:cod}),wompiJs()]);S.paySandbox=!!f.sandbox;
  if(f.gratis){window.X3M?.gratis(ev);await load();toast('¡Listo! Quedaste inscrito con el código '+f.codigo+'.');return}
  window.X3M?.pago(ev,f);
  if(!S.ins.some(x=>x.participant_id===S.me.id&&x.event_id===ev))S.ins.push({participant_id:S.me.id,event_id:ev,pagada:false});render();
  const cfg={currency:f.currency,amountInCents:f.amountInCents,reference:f.reference,publicKey:f.publicKey,signature:{integrity:f.integrity},
    redirectUrl:retUrl(ev),customerData:wompiCustomer(f)};
  new window.WidgetCheckout(cfg).open(r=>{const t=r&&r.transaction;S.pay[ev]={...(S.pay[ev]||{}),intentos:(S.pay[ev]?.intentos||0)+1};esperarPago(ev,t&&t.id,t&&t.status)});
}
async function esperarPago(ev,txId,status){
  S.pay[ev]={...(S.pay[ev]||{}),waiting:true,estado:status||null};render();
  let st=null;
  for(let i=0;i<20;i++){
    try{st=await fx({accion:'verificar',...who(),p_event:ev,tx_id:txId||undefined})}catch(e){console.warn(e)}
    if(st?.pagada)break;
    const e=st?.ultimo?.estado;if(e&&['DECLINED','ERROR','VOIDED'].includes(e)&&(!status||status!=='APPROVED'))break;
    if(!txId&&i>=3)break;
    await new Promise(r=>setTimeout(r,3000));
  }
  S.pay[ev]={waiting:false,estado:st?.pagada?'APPROVED':st?.ultimo?.estado||status||null};
  await load();
  if(st?.pagada)toast('¡Pago aprobado! Ya estás inscrito en '+(evById(ev)?.name||'el evento')+'.');
  else if(S.pay[ev].estado==='DECLINED')toast('El pago fue rechazado.');
  else render();
}
// Enlace del correo de confirmación: #acceso=<id>.<secreto>&ev=<evento>
{const m=location.hash.match(/acceso=([0-9a-f-]{36})\.([0-9a-f-]{36})/i),ev=(location.hash.match(/[&?]ev=([a-z0-9-]+)/)||[])[1];
  if(m){history.replaceState(null,'',location.pathname+(ev?'#'+ev:''));
    (async()=>{if(!sb)return;const c=await sb.rpc('mi_cuenta',{p_id:m[1],p_secret:m[2]});
      if(c.error||!c.data){toast('El enlace no es válido. Entra con tu cédula y correo.');return}
      S.me={id:m[1],secret:m[2],name:''};S.hasPass=!!c.data.has_pass;await load();S.me.name=S.parts.find(p=>p.id===m[1])?.name||'';ls.set('x3-me',S.me);render();toast('¡Hola, '+(S.me.name.split(/\s+/)[0]||'')+'!')})()}}
// Si Wompi devolvió a la página (PSE, etc.), revisar el pago
{const q=new URLSearchParams(location.search),hq=new URLSearchParams((location.hash.split('&').slice(1)).join('&'));
  const ev=q.get('ev')||(location.hash.match(/^#([a-z0-9-]+)/)||[])[1],tx=q.get('id')||hq.get('id');
  if(q.get('ev')||hq.get('id')){history.replaceState(null,'',location.pathname+(ev?'#'+ev:''));
    if(ev)setTimeout(()=>{if(S.me)esperarPago(ev,tx||null)},800)}}
// Al entrar a un evento con pago pendiente, revisar una vez si Wompi ya lo aprobó
function autoCheck(){const E=cur();if(!S.me||!E||!precio(E)||joined(S.me.id,E.id)||!inscrito(S.me.id,E.id))return;S.autoChk=S.autoChk||{};if(S.autoChk[E.id]||S.pay[E.id]?.waiting)return;S.autoChk[E.id]=1;esperarPago(E.id,null)}

/* ---------- Acciones ---------- */
const rpc=async(fn,args)=>{const {data,error}=await sb.rpc(fn,args);if(error)throw error;return data};
const who=()=>({p_id:S.me.id,p_secret:S.me.secret});
function syncEdit(){document.querySelectorAll('[data-k]').forEach(i=>{const s=S.editStages[+i.dataset.i];if(s)s[i.dataset.k]=i.type==='checkbox'?i.checked:i.type==='number'?(i.value===''?'':+i.value):i.value})}

document.addEventListener('click',async e=>{
  const rb=e.target.closest('button[data-rank]');if(rb){S.rankStage=rb.dataset.rank;render();return}
  const gb=e.target.closest('button[data-reg]');if(gb){S.regMode=gb.dataset.reg;render();return}
  const pb=e.target.closest('button[data-pw]');if(pb){const i=$(pb.dataset.pw);const show=i.type==='password';i.type=show?'text':'password';pb.textContent=show?'Ocultar':'Ver';pb.setAttribute('aria-label',show?'Ocultar contraseña':'Mostrar contraseña');return}
  const ac=e.target.closest('#acct');if(ac){const m=$('acct-menu');
    if(S.me){m.hidden=!m.hidden;ac.setAttribute('aria-expanded',String(!m.hidden));if(!m.hidden)m.querySelector('button')?.focus();return}
    if((S.tab==='me'&&cur())||S.tab==='home'&&$('auth')){if(toAuth())return}
    S.homeAuth=true;S.regMode='old';go('home');requestAnimationFrame(toAuth);return}
  if(!e.target.closest('#acct-menu'))$('acct-menu').hidden=true,$('acct').setAttribute('aria-expanded','false');
  const fl=e.target.closest('a[data-foot]');if(fl){e.preventDefault();if(fl.dataset.foot==='login'&&!S.me){S.homeAuth=true;S.regMode='old'}go('home');requestAnimationFrame(()=>fl.dataset.foot==='faq'?$('faq')?.scrollIntoView({behavior:'smooth'}):toAuth());return}
  const tb=e.target.closest('nav button');if(tb){go(tb.dataset.tab);if(S.tab!=='admin')load();return}
  const ab=e.target.closest('button[data-adev]');if(ab){S.adEv=ab.dataset.adev;S.editStages=null;S.delEv=null;render();return}
  const b=e.target.closest('button[data-act]');if(!b)return;const a=b.dataset.act,sid=b.dataset.s;
  b.disabled=true;
  try{
    if(a==='reload'){S.err='';render();await load()}
    else if(a==='start'){ls.set('x3t-'+sid,null);startGps(sid);/* el permiso de ubicación se pide aquí, dentro del toque, como exige Safari */
      let st;try{const t0=Date.now();st=await rpc('start_stage',{...who(),p_stage:sid});const t1=Date.now();S.offset=Date.parse(st)-(t0+t1)/2;if(Math.abs(S.offset)<1500||t1-t0>8000)S.offset=0;ls.set('x3-offset',S.offset)}catch(er){stopGps();throw er}
      S.mine[sid]={stage:sid,started_at:st};render();toast('¡Etapa iniciada!')}
    else if(a==='gpsretry'){if(watch!=null&&navigator.geolocation)navigator.geolocation.clearWatch(watch);watch=null;startGps(sid);render()}
    else if(a==='copylink'){const u=b.dataset.u;let ok=false;try{await navigator.clipboard.writeText(u);ok=true}catch{const t=document.createElement('textarea');t.value=u;t.style.cssText='position:fixed;opacity:0';document.body.append(t);t.select();t.setSelectionRange(0,u.length);try{ok=document.execCommand('copy')}catch{}t.remove()}toast(ok?'Enlace copiado. Pégalo en tu navegador.':'Escribe en tu navegador: '+location.host);b.disabled=false}
    else if(a==='end'){const t=stopGps(),d=Math.round(dist(t)),r=await rpc('finish_stage',{...who(),p_stage:sid,p_dist:d,p_track:t});ls.set('x3t-'+sid,null);S.mine[sid]={...S.mine[sid],...r,dist_m:d,track:t};render();congrats(sid,ms(S.mine[sid]));load()}
    else if(a==='cancel'){stopGps();ls.set('x3t-'+sid,null);await rpc('cancel_stage',{...who(),p_stage:sid});delete S.mine[sid];render();toast('Etapa cancelada')}
    else if(a==='logout'){if(live()){toast('Termina o cancela la etapa en curso antes de salir.');b.disabled=false;return}S.me=null;S.mine={};S.hasPass=null;S.showPw=false;S.homeAuth=false;S.regMode='old';ls.set('x3-me',null);S.events=evs().filter(e=>e.visible||S.admin);render()}
    else if(a==='ok'){const {error}=await sb.from('runs').update({ok:b.dataset.v==='1'}).eq('participant_id',b.dataset.u).eq('stage',sid);if(error)throw error;await loadAdmin();render()}
    else if(a==='showlogin'){S.homeAuth=!S.homeAuth;S.regMode='old';render()}
    else if(a==='pwopen'){S.showPw=true;$('acct-menu').hidden=true;if(S.tab!=='home'&&!(S.tab==='me'&&cur()))go('home');else render();requestAnimationFrame(()=>$('setpw')?.scrollIntoView({behavior:'smooth',block:'center'}))}
    else if(a==='pwclose'){S.showPw=false;render()}
    else if(a==='resetpw'){await rpc('admin_reset_password',{p_pid:b.dataset.u});await loadAdmin();render();toast('Contraseña borrada. Esa persona entra con cédula y correo y crea una nueva.')}
    else if(a==='pagar'){await pagar(S.ev)}
    else if(a==='acct-home'){$('acct-menu').hidden=true;go('home')}
    else if(a==='quickauth'){S.quickAuth=true;S.regMode='old';render();requestAnimationFrame(toAuth)}
    else if(a==='tojoin'){if(S.tab!=='me')go('me');requestAnimationFrame(toAuth)}
    else if(a==='toevents'){$('eventos')?.scrollIntoView({behavior:'smooth'})}
    else if(a==='codquitar'){delete S.code[S.ev];render()}
    else if(a==='envedit'){S.envEdit[S.ev]=true;render()}
    else if(a==='envcancel'){S.envEdit[S.ev]=false;render()}
    else if(a==='envsend'){const g=$('guia-'+b.dataset.u)?.value.trim()||'';const {error}=await sb.from('envios').update({estado:b.dataset.v,guia:g,updated_at:new Date().toISOString()}).eq('participant_id',b.dataset.u).eq('event_id',S.adEv);if(error)throw error;await loadAdmin();render();toast(b.dataset.v==='enviado'?'Marcado como enviado':'Actualizado')}
    else if(a==='desctoggle'){const {error}=await sb.from('descuentos').update({activo:b.dataset.v==='1'}).eq('codigo',b.dataset.c);if(error)throw error;await loadAdmin();render()}
    else if(a==='descdel'){const {error}=await sb.from('descuentos').delete().eq('codigo',b.dataset.c);if(error)throw error;await loadAdmin();render();toast('Código borrado')}
    else if(a==='envcsv'){const E=evById(S.adEv),P=S.ad?.participants||[],rows=[['Nombre inscrito','Cédula','Correo','Recibe','Dirección','Barrio','Ciudad','Departamento','Celular','Indicaciones','Estado','Guía','Fecha']];
      S.adEnv.filter(x=>x.event_id===S.adEv).forEach(x=>{const p=P.find(y=>y.id===x.participant_id)||{};rows.push([p.name||'',p.ced||'',p.email||'',x.nombre,x.direccion,x.barrio,x.ciudad,x.departamento,x.telefono,x.notas,x.estado,x.guia,x.created_at.slice(0,10)])});
      dl('envios-'+S.adEv+'-'+today()+'.csv',rows)}
    else if(a==='payout'){await pagarFuera(S.ev)}
    else if(a==='paycheck'){await esperarPago(S.ev,null)}
    else if(a==='paymark'){await rpc('admin_marcar_pago',{p_pid:b.dataset.u,p_event:S.adEv,p_pagada:b.dataset.v==='1'});await load();toast(b.dataset.v==='1'?'Marcado como pagado':'Pago quitado')}
    else if(a==='join'){await rpc('join_event',{...who(),p_event:S.ev});window.X3M?.gratis(S.ev);S.ins.push({participant_id:S.me.id,event_id:S.ev});render();toast('¡Listo! Ya estás inscrito en '+(cur()?.name||'el evento')+'.');load()}
    else if(a==='nomedal'){const {error}=await sb.from('events').update({medal_url:null}).eq('id',S.adEv);if(error)throw error;await load();toast('Imagen quitada')}
    else if(a==='nocover'){const {error}=await sb.from('events').update({cover_url:null}).eq('id',S.adEv);if(error)throw error;syncEdit();await load();toast('Portada quitada')}
    else if(a==='add'){syncEdit();S.editStages.push({id:S.adEv.slice(0,20)+'-'+Date.now().toString(36),name:'Etapa '+(S.editStages.length+1),desc:'',km:'',open:false,date:''});document.activeElement?.blur();soft(true)}
    else if(a==='estado'){const E=evById(b.dataset.ev),v=b.dataset.v==='1';if(!E||E.visible===v)return;const {error}=await sb.from('events').update({visible:v}).eq('id',E.id);if(error)throw error;E.visible=v;document.activeElement?.blur();soft();toast(E.name+(v?' está activo: ya sale en la página.':' está inactivo: no recibe inscripciones nuevas.'))}
    else if(a==='delask'){S.delEv=S.delEv===b.dataset.ev?null:b.dataset.ev;document.activeElement?.blur();soft();$('del-name')?.focus()}
    else if(a==='delno'){S.delEv=null;document.activeElement?.blur();soft()}
    else if(a==='rm'){syncEdit();S.editStages.splice(+b.dataset.i,1);document.activeElement?.blur();soft(true)}
    else if(a==='save'){syncEdit();const cfg={name:$('cfg-name').value.trim()||'Evento',tagline:$('cfg-tag').value.trim(),descripcion:$('cfg-desc').value.trim(),precio_cop:Math.max(0,Math.round(+$('cfg-pre').value||0))||null,modalidad:$('cfg-mod').value,color:$('cfg-col').value,orden:+$('cfg-ord').value||0,pide_envio:$('cfg-env').checked,envio_texto:$('cfg-envt').value.trim(),stages:S.editStages.filter(s=>String(s.name).trim())};
      const {error}=await sb.from('events').update(cfg).eq('id',S.adEv);if(error)throw error;Object.assign(evById(S.adEv),cfg);S.cfg=passEv();S.editStages=null;render();toast('Evento guardado')}
    else if(a==='csv'){const sv=S.ev;S.ev=S.adEv;const st=stages(),P=(S.ad?.participants||[]).filter(p=>inscrito(p.id,S.adEv)||joined(p.id,S.adEv)),R=S.ad?.runs||[],L=P.map(p=>({p,...totals(p.id,R)})).sort((x,y)=>y.n-x.n||x.t-y.t);S.ev=sv;
      const rows=[['Posición','Nombre','Correo','Cédula','Celular','Pago',...st.flatMap(s=>[s.name,s.name+' km',s.name+' validada']),'Etapas','Total']];
      L.forEach((x,i)=>rows.push([i+1,x.p.name,x.p.email||'',x.p.ced||'',x.p.cel||'',precio(evById(S.adEv))?(joined(x.p.id,S.adEv)?'aprobado':'pendiente'):'gratis',...st.flatMap(s=>{const y=R.find(r=>r.participant_id===x.p.id&&r.stage===s.id&&r.ended_at);return y?[fmt(ms(y)),y.dist_m?(y.dist_m/1000).toFixed(2):'',y.ok?'sí':'no']:['','','']}),x.n,x.n?fmt(x.t):'']));
      const csv='\ufeff'+rows.map(r=>r.map(c=>'"'+String(c).replace(/"/g,'""')+'"').join(';')).join('\r\n');
      const u=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'})),l=document.createElement('a');l.href=u;l.download='resultados-'+S.adEv+'-'+today()+'.csv';document.body.append(l);l.click();l.remove();setTimeout(()=>URL.revokeObjectURL(u),2000)}
    else if(a==='adlogout'){await sb.auth.signOut();S.admin=false;S.ad=null;render()}
  }catch(err){console.error(err);toast(errMsg(err));if(a==='start'||a==='end')load()}
  b.disabled=false;
});

document.addEventListener('submit',async e=>{
  const f=e.target;e.preventDefault();const btn=f.querySelector('button[type=submit]');btn.disabled=true;
  try{
    if(f.id==='reg'){if(!$('reg-ok').checked){toast(ERR.falta_autorizacion);return}
      if($('reg-pass').value!==$('reg-pass2').value){toast('Las contraseñas no coinciden.');return}
      const r=await rpc('register',{p_name:$('reg-name').value,p_email:$('reg-mail').value,p_ced:$('reg-ced').value,p_cel:$('reg-cel').value,p_pass:$('reg-pass').value,p_consent:true});S.hasPass=true;S.homeAuth=false;
      S.me=r;ls.set('x3-me',r);if(S.ev)await rpc('join_event',{...who(),p_event:S.ev}).catch(console.warn);document.activeElement?.blur();await load();window.scrollTo({top:0,behavior:'smooth'});toast('¡Inscrito! Ya puedes iniciar tu etapa.')}
    else if(f.id==='rapido'){const ev=S.ev,E=evById(ev),cod=($('rq-cod')?.value||'').trim();
      if(cod&&precio(E)){S.code[ev]=await rpc('probar_codigo',{p_event:ev,p_codigo:cod})}else delete S.code[ev];
      const r=await rpc('registro_rapido',{p_event:ev,p_name:$('rq-name').value,p_email:$('rq-mail').value,p_ced:$('rq-ced').value,p_cel:$('rq-cel').value,p_ciudad:$('rq-ciu').value,p_direccion:$('rq-dir').value,p_consent:$('rq-ok').checked});
      S.me={id:r.id,secret:r.secret,name:r.name};S.hasPass=false;ls.set('x3-me',S.me);document.activeElement?.blur();(S.autoChk=S.autoChk||{})[ev]=1;/* el pago se abre enseguida: no revisar uno anterior */await load();window.scrollTo({top:0,behavior:'smooth'});
      if(joined(S.me.id,ev)){toast('¡Hola, '+r.name.split(/\s+/)[0]+'! Ya estás inscrito.');return}
      if(precio(E))await pagar(ev);else{window.X3M?.gratis(ev);toast('¡Inscrito!')}}
    else if(f.id==='codigo'){const c=$('cod-in').value.trim();if(!c){delete S.code[S.ev];render();return}
      const r=await rpc('probar_codigo',{p_event:S.ev,p_codigo:c});S.code[S.ev]=r;render();toast(r.final<=0?'¡Código aplicado! La inscripción te queda gratis.':'Código aplicado: −'+cop(r.descuento))}
    else if(f.id==='envio'){const ev=f.dataset.ev;await rpc('guardar_envio',{...who(),p_event:ev,p_nombre:$('en-nom').value,p_direccion:$('en-dir').value,p_barrio:$('en-bar').value,p_ciudad:$('en-ciu').value,p_departamento:$('en-dep').value,p_telefono:$('en-tel').value,p_notas:$('en-not').value});
      const r=await sb.rpc('mi_envio',{...who(),p_event:ev});S.envios[ev]=r.data||null;S.envEdit[ev]=false;render();toast('¡Gracias! Guardamos tu dirección de envío.')}
    else if(f.id==='newdesc'){const cod=$('nd-cod').value.trim().toUpperCase().replace(/\s/g,''),tipo=$('nd-tipo').value,val=Math.round(+$('nd-val').value||0),mx=Math.round(+$('nd-max').value||0)||null,ve=$('nd-ven').value||null,ev=$('nd-ev').checked?S.adEv:null;
      if(!/^[A-Z0-9-]{3,30}$/.test(cod)){toast('El código solo puede tener letras, números y guiones (3 a 30).');return}
      if(val<=0||(tipo==='pct'&&val>100)){toast('Revisa el valor del descuento.');return}
      const {error}=await sb.from('descuentos').insert({codigo:cod,tipo,valor:val,usos_max:mx,vence:ve,event_id:ev});if(error)throw new Error(/duplicate/.test(error.message)?'codigo_repetido':error.message);await loadAdmin();render();toast('Código '+cod+' creado')}
    else if(f.id==='login-p'){const r=await rpc('login',{p_ced:$('lg-ced').value,p_pass:$('lg-pass').value});if(r?.error)throw new Error(r.error);
      S.me={id:r.id,secret:r.secret,name:r.name};S.hasPass=true;S.homeAuth=false;ls.set('x3-me',S.me);document.activeElement?.blur();await load();window.scrollTo({top:0,behavior:'smooth'});toast('¡Hola de nuevo, '+r.name+'!')}
    else if(f.id==='setpw'){if($('sp-pass').value!==$('sp-pass2').value){toast('Las contraseñas no coinciden.');return}
      await rpc('set_password',{...who(),p_pass:$('sp-pass').value});S.hasPass=true;S.showPw=false;render();toast('Contraseña guardada. Ya puedes entrar con tu cédula y contraseña.')}
    else if(f.id==='rec'){const r=await rpc('recover',{p_ced:$('rec-ced').value,p_email:$('rec-mail').value});S.hasPass=false;S.homeAuth=false;r.has_pass=undefined;S.me=r;ls.set('x3-me',r);document.activeElement?.blur();await load();toast('¡Hola de nuevo, '+r.name+'!')}
    else if(f.id==='delev'){const E=evById(S.delEv);if(!E)return;await rpc('admin_eliminar_evento',{p_event:E.id,p_nombre:$('del-name').value});
      S.delEv=null;if(S.adEv===E.id){S.adEv=null;S.editStages=null}document.activeElement?.blur();await load();window.scrollTo({top:0,behavior:'smooth'});toast('Evento eliminado: '+E.name)}
    else if(f.id==='newev'){const name=$('newev-n').value.trim();if(name.length<2)return;let id=slug(name),i=2;while(evById(id))id=slug(name)+'-'+i++;
      const {error}=await sb.from('events').insert({id,name,color:'#16309a',orden:evs().length+1,visible:false,stages:[{id:id.slice(0,20)+'-'+Date.now().toString(36),name,desc:'',km:5,open:false,date:''}]});if(error)throw error;
      await load();S.adEv=id;S.editStages=null;render();toast('Evento creado. Queda inactivo hasta que toques "Activo".')}
    else if(f.id==='login'){const {error}=await sb.auth.signInWithPassword({email:$('ad-mail').value.trim(),password:$('ad-pass').value});if(error){toast('Correo o contraseña incorrectos.');return}
      await checkAdmin();if(!S.admin)toast('Esta cuenta no es de organizador.');document.activeElement?.blur();render()}
  }catch(err){console.error(err);toast(errMsg(err))}
  finally{btn.disabled=false}
});

/* La página se redibuja cada pocos segundos. Si pasa mientras alguien elige un archivo, el botón original ya no está
   en la página y su "change" no llega a document: se vuelve a poner un instante, oculto, para que la imagen sí se suba. */
document.addEventListener('click',e=>{const i=e.target;if(!i.matches?.('input[type=file]')||i.vigilado)return;i.vigilado=true;
  i.addEventListener('change',()=>{if(i.isConnected)return;const h=document.createElement('div');h.hidden=true;h.append(i);document.body.append(h);i.dispatchEvent(new Event('change',{bubbles:true}));h.remove()})});
document.addEventListener('change',async e=>{if(e.target.id!=='cfg-medal'||!e.target.files[0])return;const i=e.target;toast('Subiendo imagen…');
  try{const f=await medalFit(i.files[0]),ext=(f.type.split('/')[1]||'png').replace('jpeg','jpg'),path='medallas/'+S.adEv+'-'+Date.now()+'.'+ext;
    const up=await sb.storage.from('publico').upload(path,f,{contentType:f.type});if(up.error)throw up.error;
    try{await sb.storage.from('publico').upload(path.replace(/\.\w+$/,'-correo.jpg'),await medalMail(f),{contentType:'image/jpeg'})}catch(er){console.warn(er)}
    const url=sb.storage.from('publico').getPublicUrl(path).data.publicUrl;const {error}=await sb.from('events').update({medal_url:url}).eq('id',S.adEv);if(error)throw error;
    await load();toast('Medalla actualizada')}catch(err){console.error(err);toast('No se pudo subir la imagen.')}
  i.value=''});
document.addEventListener('change',async e=>{if(e.target.id!=='cfg-cover'||!e.target.files[0])return;const i=e.target,ev=S.adEv;toast('Subiendo portada…');
  try{const img=await coverImg(i.files[0]),path='portadas/'+ev+'-'+Date.now()+(img.type==='image/png'?'.png':'.jpg'),up=await sb.storage.from('publico').upload(path,img,{contentType:img.type});if(up.error)throw up.error;
    const {error}=await sb.from('events').update({cover_url:sb.storage.from('publico').getPublicUrl(path).data.publicUrl}).eq('id',ev);if(error)throw error;
    if(S.editStages)syncEdit();await load();toast('Portada actualizada')}catch(err){console.error(err);toast('No se pudo subir la portada. Prueba con una imagen JPG o PNG.')}
  i.value=''});
document.addEventListener('change',async e=>{const i=e.target;if(!i.matches('input[type=file][data-s],#cg-file')||!i.files[0])return;
  const sid=i.id==='cg-file'?cgStage:i.dataset.s;if(!sid||!S.me)return;$('modal').hidden=true;toast('Subiendo foto…');
  try{const blob=await shrink(i.files[0]);const path=S.me.id+'/'+sid+'-'+Date.now()+'.jpg';
    const {error}=await sb.storage.from('fotos').upload(path,blob,{contentType:'image/jpeg'});if(error)throw error;
    await rpc('set_photo',{...who(),p_stage:sid,p_path:path});S.preview[sid]=URL.createObjectURL(blob);S.mine[sid]={...S.mine[sid],photo:path};render();toast('Foto enviada')}
  catch(err){console.error(err);toast('No se pudo subir la foto. Inténtalo de nuevo.')}
  i.value=''});

async function checkAdmin(){const {data}=await sb.auth.getSession();if(!data?.session){S.admin=false;return}const r=await sb.rpc('is_admin');S.admin=r.data===true;if(S.admin){await loadAdmin();$('tab-admin').hidden=false}}
addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('acct-menu').hidden){$('acct-menu').hidden=true;$('acct').setAttribute('aria-expanded','false');$('acct').focus()}});
addEventListener('hashchange',()=>{route();render();window.scrollTo(0,0)});

window.X3={S,sb,fmt,toast,rpc,who,stages:passStages,ms,kmOf,render,errMsg,load,go,passEv};
route();render();
if(sb){checkAdmin().then(load);setInterval(()=>{if(document.visibilityState==='visible'&&!(S.admin&&S.tab==='admin'))load()},20000);setInterval(()=>{if(document.visibilityState==='visible'&&S.admin&&S.tab==='admin')loadAdmin().then(()=>{S.loaded&&soft()})},10000)}
}
