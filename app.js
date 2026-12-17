new MutationObserver(()=>{for(const c of document.querySelectorAll('.stack td:not([data-l])')){let i=0,p=c;while(p=p.previousElementSibling)i+=p.colSpan;c.dataset.l=c.closest('table').rows[0].cells[i]?.textContent||''}}).observe(document,{childList:true,subtree:true});
{
const $=i=>document.getElementById(i);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=ms=>{if(ms==null||isNaN(ms))return'—';ms=Math.max(0,ms);const s=Math.floor(ms/1000),h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=s%60;return(h?h+':':'')+String(m).padStart(h?2:1,'0')+':'+String(x).padStart(2,'0')};
const km=m=>m?(m/1000).toFixed(2)+' km':'';
const toast=t=>{const e=$('toast');e.textContent=t;e.style.display='block';clearTimeout(toast.t);toast.t=setTimeout(()=>e.style.display='none',3200)};
const ls={get(k,d){try{const v=localStorage.getItem(k);return v?JSON.parse(v):d}catch{return d}},set(k,v){try{v==null?localStorage.removeItem(k):localStorage.setItem(k,JSON.stringify(v))}catch{}}};
const ERR={etapa_bloqueada:'Esta etapa todavía está bloqueada.',etapa_ya_cumplida:'Ya cumpliste esta etapa.',otra_etapa_en_curso:'Tienes otra etapa en curso. Termínala primero.',no_autorizado:'Tu sesión no es válida. Recupera tu inscripción con tu cédula y correo.',cedula_ya_inscrita:'Esa cédula ya está inscrita. Usa "Ya me inscribí" para entrar.',correo_invalido:'Revisa el correo.',nombre_invalido:'Escribe tu nombre completo.',falta_autorizacion:'Debes aceptar el tratamiento de datos.',no_encontrado:'No encontramos una inscripción con esa cédula y correo.',etapa_no_iniciada:'La etapa no estaba iniciada.',agotado:'Este premio se agotó.',saldo_insuficiente:'No te alcanzan los puntos.',canje_cerrado:'El canje de puntos está cerrado para esta temporada.',limite_por_persona:'Ya canjeaste este premio el máximo de veces.',premio_no_existe:'Este premio ya no está disponible.',codigo_invalido:'Ese código no existe o ya venció.',codigo_ya_usado:'Ya usaste un código de este tipo para esta etapa.',bono_ya_asignado:'Ese corredor ya tiene este bono en esta etapa.',bono_invalido:'Revisa el tipo de bono y los puntos.',modalidad_invalida:'Ese premio no admite esa forma de canje.'};
const errMsg=e=>{const m=String(e?.message||e||'');for(const k in ERR)if(m.includes(k))return ERR[k];if(/fetch|network/i.test(m))return'Sin conexión. Revisa tu internet e inténtalo de nuevo.';return'Algo falló. Inténtalo de nuevo.'};

const C=window.X3_CONFIG||{};
const configured=C.supabaseUrl&&!/PEGA_AQUI/.test(C.supabaseUrl)&&C.supabaseAnonKey&&!/PEGA_AQUI/.test(C.supabaseAnonKey);
const sb=configured&&window.supabase?window.supabase.createClient(C.supabaseUrl,C.supabaseAnonKey):null;

const S={live:{},livePos:[],tab:location.hash==='#organizar'?'admin':location.hash==='#pasaporte'?'pass':'me',cfg:null,parts:[],runs:[],me:ls.get('x3-me',null),mine:{},offset:ls.get('x3-offset',0),admin:false,ad:null,urls:{},rankStage:'all',editStages:null,gpsMsg:'',regMode:'new',loaded:false,preview:{}};
let watch=null,track=[],lock=null,cgStage=null;

const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const stages=()=>S.cfg?.stages||[];
const isOpen=s=>!!s.open||(!!s.date&&s.date<=today());
const fdate=d=>{try{return new Date(d+'T12:00:00').toLocaleDateString('es',{day:'numeric',month:'long'})}catch{return d}};
const kmOf=s=>{const v=parseFloat(String(s?.km??'').replace(',','.'));return v>0?v:0};
const ms=r=>r&&r.ended_at?Date.parse(r.ended_at)-Date.parse(r.started_at):null;
const now=()=>Date.now()+S.offset;

function hav(a,b){const R=6371000,r=Math.PI/180,dLa=(b[0]-a[0])*r,dLo=(b[1]-a[1])*r,s=Math.sin(dLa/2)**2+Math.cos(a[0]*r)*Math.cos(b[0]*r)*Math.sin(dLo/2)**2;return 2*R*Math.asin(Math.sqrt(s))}
function dist(t){let d=0;for(let i=1;i<t.length;i++)d+=hav(t[i-1],t[i]);return d}
function routeSvg(t){if(!Array.isArray(t)||t.length<2)return'';const la=t.map(p=>p[0]),lo=t.map(p=>p[1]),a=Math.min(...la),b=Math.max(...la),c=Math.min(...lo),d=Math.max(...lo),w=Math.max(d-c,1e-6),h=Math.max(b-a,1e-6),k=Math.min(104/w,72/h);
  const pts=t.map(p=>((p[1]-c)*k+8).toFixed(1)+','+((b-p[0])*k+8).toFixed(1)).join(' ');
  return`<svg class="route" viewBox="0 0 120 88" role="img" aria-label="Ruta registrada"><polyline points="${pts}" fill="none" stroke="#d7301f" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/></svg>`}

/* ---------- Datos ---------- */
async function load(){
  if(!sb)return;
  try{
    const [c,p,r]=await Promise.all([sb.from('config').select('name,stages').eq('id',1).single(),sb.from('participants').select('id,name'),sb.from('runs').select('participant_id,stage,started_at,ended_at,dist_m,ok')]);
    if(c.error)throw c.error;S.cfg=c.data;S.parts=p.data||[];S.runs=r.data||[];
    const lk=await sb.rpc('live_km');S.live={};(lk.data||[]).forEach(x=>S.live[x.participant_id]=x);
    if(S.me){const m=await sb.rpc('my_runs',{p_id:S.me.id,p_secret:S.me.secret});
      if(m.error){if(String(m.error.message).includes('no_autorizado')){S.me=null;ls.set('x3-me',null)}}
      else{S.mine={};(m.data||[]).forEach(x=>S.mine[x.stage]=x)}}
    if(S.admin)await loadAdmin();
    if(window.X3G)await window.X3G.load();
    S.loaded=true;S.err='';
  }catch(e){console.error(e);S.err=errMsg(e)}
  const lv=live();if(lv&&watch==null)startGps(lv);
  soft();
}
async function loadAdmin(){const {data,error}=await sb.rpc('admin_list');if(error){S.admin=false;return}S.ad=data;if(window.X3G)await window.X3G.loadAdmin();
  const lp=await sb.from('live_positions').select('*');S.livePos=lp.data||[];drawMap();
  const paths=(data.runs||[]).map(r=>r.photo).filter(p=>p&&!S.urls[p]);
  if(paths.length){const {data:u}=await sb.storage.from('fotos').createSignedUrls(paths,3600);(u||[]).forEach(x=>{if(x.signedUrl&&x.path)S.urls[x.path]=x.signedUrl})}}

const live=()=>Object.keys(S.mine).find(k=>S.mine[k].started_at&&!S.mine[k].ended_at);
function totals(pid,runs){let t=0,n=0;for(const s of stages()){const x=runs.find(r=>r.participant_id===pid&&r.stage===s.id);if(x&&x.ended_at){t+=ms(x);n++}}return{t,n}}
const ranking=()=>S.parts.map(p=>({p,...totals(p.id,S.runs)})).sort((a,b)=>b.n-a.n||a.t-b.t);

/* ---------- Mapa en vivo (organizador) ---------- */
let map=null,layer=null,leafletP=null,fitted=false;
function leaflet(){return leafletP||(leafletP=new Promise((ok,ko)=>{const l=document.createElement('link');l.rel='stylesheet';l.href='https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css';document.head.append(l);const sc=document.createElement('script');sc.src='https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js';sc.onload=ok;sc.onerror=ko;document.head.append(sc)}))}
const ago=t=>{const m=Math.round((Date.now()-Date.parse(t))/60000);return m<1?'ahora':m<60?'hace '+m+' min':'hace '+Math.floor(m/60)+' h'};
async function drawMap(){
  if($('live').hidden)return;
  const P=S.ad?.participants||[],nm=id=>P.find(p=>p.id===id)?.name||'',stn=id=>stages().find(s=>s.id===id),L=S.livePos;
  $('live-n').textContent=L.length?L.length+(L.length===1?' participante en carrera':' participantes en carrera'):'Nadie está corriendo en este momento';
  $('live-list').innerHTML=L.map(x=>{const st=stn(x.stage),T=kmOf(st),d=(x.dist_m||0)/1000,old=Date.now()-Date.parse(x.updated_at)>120000;
    return`<li><b>${esc(nm(x.participant_id))}</b> · ${esc(st?.name||'')} · <b>${d.toFixed(2)} km</b>${T?' · faltan '+Math.max(0,T-d).toFixed(2)+' km':''} <span class="note">${ago(x.updated_at)}${old?' (sin señal reciente)':''}</span></li>`}).join('');
  try{await leaflet()}catch{$('map').textContent='No se pudo cargar el mapa.';return}
  if(!map){map=L_.map('map');L_.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; OpenStreetMap'}).addTo(map);layer=L_.layerGroup().addTo(map);map.setView([4.71,-74.07],10)}
  setTimeout(()=>map.invalidateSize(),50);
  layer.clearLayers();const pts=[];
  L.forEach(x=>{const old=Date.now()-Date.parse(x.updated_at)>120000,ll=[x.lat,x.lng];pts.push(ll);
    L_.circleMarker(ll,{radius:9,weight:3,color:'#fff',fillColor:old?'#888':'#d7301f',fillOpacity:1}).addTo(layer)
      .bindTooltip(nm(x.participant_id)+' · '+((x.dist_m||0)/1000).toFixed(2)+' km',{permanent:true,direction:'top',offset:[0,-8]})});
  if(pts.length&&!fitted){map.fitBounds(pts,{padding:[40,40],maxZoom:15});fitted=true}
}
const L_={map:(...a)=>window.L.map(...a),tileLayer:(...a)=>window.L.tileLayer(...a),layerGroup:()=>window.L.layerGroup(),circleMarker:(...a)=>window.L.circleMarker(...a)};
document.addEventListener('click',e=>{if(e.target.id==='live-fit'&&map&&S.livePos.length){map.fitBounds(S.livePos.map(x=>[x.lat,x.lng]),{padding:[40,40],maxZoom:15})}});

/* ---------- Vistas ---------- */
function render(){
  document.querySelectorAll('nav button').forEach(b=>b.dataset.tab===S.tab?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));
  $('tab-admin').hidden=!(S.admin||location.hash==='#organizar');
  if(S.cfg?.name){$('title').textContent=S.cfg.name;document.title=S.cfg.name}
  const v=$('view');
  if(!sb){v.innerHTML='<div class="card"><h3>Falta configurar la conexión</h3><p class="desc">Pon la URL y la clave pública de Supabase en <code>config.js</code>.</p></div>';return}
  if(!S.loaded){v.innerHTML=`<div class="card">${S.err?esc(S.err)+' <button class="b" data-act="reload">Reintentar</button>':'Cargando el desafío…'}</div>`;return}
  const G=window.X3G;
  v.innerHTML=S.tab==='rank'?rankView()+(G?G.ads('clasificacion'):''):S.tab==='pass'&&G?G.view():S.tab==='admin'?adminView()+(S.admin&&G?G.adminView():''):meView();
  $('live').hidden=!(S.tab==='admin'&&S.admin);if(!$('live').hidden)drawMap();
  tick();
}
function soft(){const a=document.activeElement;if(a&&a.matches('input:not([type=file]):not([type=checkbox]),textarea,select')&&$('view').contains(a)){clearTimeout(soft.t);soft.t=setTimeout(soft,1500);return}render()}

function progHtml(s){if(S.gpsMsg)return'';const d=dist(track)/1000,T=kmOf(s);return`<div class="prog" id="prog-${esc(s.id)}">${T?`<div class="bar"><i style="width:${Math.min(100,d/T*100).toFixed(1)}%"></i></div>`:''}<p>Llevas <b data-km>${d.toFixed(2)} km</b>${T?` · Faltan <b data-left>${Math.max(0,T-d).toFixed(2)} km</b>`:''}</p></div>`}
function updProg(sid){const box=$('prog-'+sid);if(!box)return;const s=stages().find(x=>x.id===sid),d=dist(track)/1000,T=kmOf(s);box.querySelector('[data-km]').textContent=d.toFixed(2)+' km';if(T){box.querySelector('[data-left]').textContent=Math.max(0,T-d).toFixed(2)+' km';box.querySelector('.bar i').style.width=Math.min(100,d/T*100).toFixed(1)+'%'}}

function meView(){
  if(!stages().length)return'<div class="card"><h3>El desafío aún no tiene etapas</h3><p class="desc">El organizador todavía lo está preparando.</p></div>';
  if(!S.me){
    const tabs=`<div class="tabs2" role="group"><button data-reg="new" aria-pressed="${S.regMode==='new'}">Inscribirme</button><button data-reg="old" aria-pressed="${S.regMode==='old'}">Ya me inscribí</button></div>`;
    if(S.regMode==='old')return`<div class="card"><h2 class="big" style="font-size:34px">Entrar</h2>${tabs}<p class="desc">¿Cambiaste de celular o de navegador? Entra con los datos con que te inscribiste.</p>
      <form id="rec"><label class="f" for="rec-ced">Cédula</label><input id="rec-ced" required inputmode="numeric" autocomplete="off">
      <label class="f" for="rec-mail">Correo</label><input id="rec-mail" type="email" required autocomplete="email">
      <div class="row"><button class="b go" type="submit">Entrar</button></div></form></div>`;
    return`<div class="card"><h2 class="big" style="font-size:34px">Inscríbete</h2>${tabs}<p class="desc">${stages().length} etapas: ${stages().map(s=>esc(s.name)).join(', ')}. Hazlas solo, a tu ritmo.</p>
    <form id="reg"><label class="f" for="reg-name">Nombre y apellido</label><input id="reg-name" required autocomplete="name" maxlength="80">
    <label class="f" for="reg-mail">Correo</label><input id="reg-mail" type="email" required autocomplete="email" maxlength="120">
    <label class="f" for="reg-ced">Cédula</label><input id="reg-ced" required inputmode="numeric" autocomplete="off" maxlength="20">
    <label class="chk" style="margin-top:12px;align-items:flex-start"><input type="checkbox" id="reg-ok" required> <span>Autorizo el tratamiento de mis datos personales (nombre, correo, cédula, tiempos, ruta GPS y fotos) para gestionar mi participación en el desafío, según la Ley 1581 de 2012.</span></label>
    <p class="note">Tu correo y cédula solo los ve el organizador. En la clasificación solo aparece tu nombre.</p>
    <div class="row"><button class="b go" type="submit">Inscribirme</button></div></form></div>`;
  }
  const {t,n}=totals(S.me.id,Object.values(S.mine)),lv=live();
  const G=window.X3G;
  return`<div class="hero"><div><div class="big">${esc(S.me.name)}</div><div class="note">${n} de ${stages().length} etapas completadas</div></div><div style="text-align:end"><div class="note">Tiempo total</div><div class="total">${fmt(t)}</div></div></div>`+(G?G.widget()+G.ads('inicio'):'')+
  stages().map((s,i)=>{const r=S.mine[s.id]||{},running=r.started_at&&!r.ended_at,done=!!r.ended_at,open=isOpen(s);
    let body='';
    if(running)body=`<div class="clock" data-start="${Date.parse(r.started_at)}">0:00</div>${progHtml(s)}<p class="note" id="gps-${esc(s.id)}">${S.gpsMsg?esc(S.gpsMsg):'Buscando señal GPS…'}</p>${S.gpsDenied?GPS_HELP:''}<p class="note" id="live-ok-${esc(s.id)}"></p><p class="note">Mantén la pantalla encendida y esta página abierta para que la ruta quede completa.</p><div class="row"><button class="b stop" data-act="end" data-s="${esc(s.id)}">Detener y guardar</button><button class="b" data-act="cancel" data-s="${esc(s.id)}">Cancelar</button></div>`;
    else if(done){const pv=S.preview[s.id];body=`<div class="row"><span class="total">${fmt(ms(r))}</span><span class="pill ok">Cumplida</span>${r.dist_m?`<span class="pill">${km(r.dist_m)}</span>`:''}${r.ok?'<span class="pill ok">Validada</span>':''}</div>
      <div class="row">${pv?`<img class="thumb" src="${pv}" alt="Tu foto">`:''}${routeSvg(r.track)}${r.photo?'<span class="note">Foto enviada.</span>':''}<button class="b" data-g="story" data-s="${esc(s.id)}">Historia para Instagram</button>
      <label class="b"><input class="sr" type="file" accept="image/*" capture="environment" data-s="${esc(s.id)}">${r.photo?'Cambiar foto':'Agregar foto (opcional)'}</label></div>`}
    else if(!open)body=`<div class="row"><span class="pill">Bloqueada</span><span class="note">${s.date?'Se habilita el '+esc(fdate(s.date)):'Aún no está habilitada'}</span></div>`;
    else body=`<div class="row"><button class="b go" data-act="start" data-s="${esc(s.id)}" ${lv?'disabled':''}>Iniciar etapa</button>${lv?'<span class="note">Termina la etapa en curso primero.</span>':''}</div>`;
    return`<div class="card stage ${running?'live':done?'done':!open?'lock':''}"><div class="num">${i+1}</div><h3>${esc(s.name)}</h3><p class="desc">${kmOf(s)?'Distancia: '+kmOf(s).toLocaleString('es')+' km. ':''}${esc(s.desc)}</p><div>${body}</div></div>`}).join('')+
  `<p class="note" style="text-align:center">¿No eres ${esc(S.me.name)}? <button class="b" data-act="logout" style="min-height:40px;padding:4px 14px">Salir</button></p>`;
}

function rankView(){
  const st=stages(),k=S.rankStage;
  if(!S.parts.length)return'<div class="card">Aún no hay inscritos.</div>';
  const tabs=`<div class="tabs2" role="group" aria-label="Ver clasificación">${[['all','General'],...st.map(s=>[s.id,s.name])].map(([id,nm])=>`<button data-rank="${esc(id)}" aria-pressed="${id===k}">${esc(nm)}</button>`).join('')}</div>`;
  let body;
  if(k==='all'){const L=ranking();
    body=`<p class="note">Primero quien completa más etapas; a igual número, menor tiempo total.</p><table class="stack"><thead><tr><th>#</th><th>Participante</th>${st.map(s=>`<th>${esc(s.name)}</th>`).join('')}<th>Total</th></tr></thead><tbody>`+
    L.map((x,i)=>`<tr class="${i===0&&x.n?'first':''}"><td class="pos">${i+1}</td><td>${esc(x.p.name)}</td>${st.map(s=>{const y=S.runs.find(r=>r.participant_id===x.p.id&&r.stage===s.id);const lv=S.live[x.p.id];return`<td>${y&&y.ended_at?fmt(ms(y)):y?'<span class="pill warn">en curso'+(lv&&lv.stage===s.id&&lv.dist_m?' · '+km(lv.dist_m):'')+'</span>':'—'}</td>`}).join('')}<td><b>${x.n?fmt(x.t):'—'}</b></td></tr>`).join('')+'</tbody></table>';}
  else{const L=S.runs.filter(r=>r.stage===k&&r.ended_at).sort((a,b)=>ms(a)-ms(b));const nm=id=>S.parts.find(p=>p.id===id)?.name||'';
    body=L.length?`<table><thead><tr><th>#</th><th>Participante</th><th>Tiempo</th></tr></thead><tbody>${L.map((y,i)=>`<tr class="${i?'':'first'}"><td class="pos">${i+1}</td><td>${esc(nm(y.participant_id))}</td><td><b>${fmt(ms(y))}</b></td></tr>`).join('')}</tbody></table>`:'<p class="note">Nadie ha completado esta etapa todavía.</p>';}
  return`<div class="card"><h2 class="big" style="font-size:34px;margin-bottom:8px">Clasificación</h2>${tabs}${body}</div>`;
}

function adminView(){
  if(!S.admin)return`<div class="card"><h2 class="big" style="font-size:32px">Organizador</h2><form id="login"><label class="f" for="ad-mail">Correo</label><input id="ad-mail" type="email" required autocomplete="username"><label class="f" for="ad-pass">Contraseña</label><input id="ad-pass" type="password" required autocomplete="current-password"><div class="row"><button class="b go" type="submit">Entrar</button></div></form></div>`;
  const es=S.editStages||(S.editStages=JSON.parse(JSON.stringify(stages())));
  const st=stages(),P=S.ad?.participants||[],R=S.ad?.runs||[];
  const L=P.map(p=>({p,...totals(p.id,R)})).sort((a,b)=>b.n-a.n||a.t-b.t);
  return`<div class="card"><h2 class="big" style="font-size:32px">Configurar desafío</h2>
  <label class="f" for="cfg-name">Nombre del desafío</label><input id="cfg-name" value="${esc(S.cfg?.name||'')}">
  <label class="f">Etapas</label><p class="note">Una etapa se desbloquea si la marcas como habilitada o cuando llega su fecha de apertura (hora de Colombia).</p>${es.map((s,i)=>`<div class="edit"><input id="st-n-${i}" data-i="${i}" data-k="name" value="${esc(s.name)}" aria-label="Nombre etapa ${i+1}"><textarea id="st-d-${i}" data-i="${i}" data-k="desc" rows="2" aria-label="Descripción etapa ${i+1}" placeholder="Descripción o instrucciones">${esc(s.desc)}</textarea>
    <div class="row"><label class="chk">Distancia <input type="number" id="st-k-${i}" data-i="${i}" data-k="km" value="${esc(s.km??'')}" min="0" step="0.1" inputmode="decimal" style="width:6em"> km</label><label class="chk"><input type="checkbox" id="st-o-${i}" data-i="${i}" data-k="open" ${s.open?'checked':''}>Habilitada ya</label><label class="chk">Abre el <input type="date" id="st-f-${i}" data-i="${i}" data-k="date" value="${esc(s.date||'')}" style="width:auto"></label><button class="b" data-act="rm" data-i="${i}" aria-label="Quitar etapa ${i+1}">Quitar</button></div></div>`).join('')}
  <div class="row"><button class="b" data-act="add">Añadir etapa</button><button class="b go" data-act="save">Guardar</button></div>
  <p class="note">Cambiar el nombre de una etapa conserva los tiempos ya registrados.</p></div>
  <div class="card"><h2 class="big" style="font-size:32px;margin-bottom:8px">Inscritos y resultados</h2><p class="note">${P.length} inscritos.</p>${L.map(x=>{const done=st.map(s=>[s,R.find(r=>r.participant_id===x.p.id&&r.stage===s.id)]).filter(([,y])=>y&&y.ended_at);
    return`<div style="border-top:1px solid var(--line);padding:10px 0"><b>${esc(x.p.name)}</b> <span class="note">${esc(x.p.email||'')} · CC ${esc(x.p.ced||'')} · ${x.n}/${st.length} · ${fmt(x.t)}</span>${done.map(([s,y])=>`<div class="row"><span style="min-width:9em">${esc(s.name)}: <b>${fmt(ms(y))}</b>${y.dist_m?' · '+km(y.dist_m):''}</span>${y.photo&&S.urls[y.photo]?`<a href="${esc(S.urls[y.photo])}" target="_blank" rel="noopener"><img class="mini" src="${esc(S.urls[y.photo])}" alt="Foto"></a>`:'<span class="pill">Sin foto</span>'}${routeSvg(y.track)}<button class="b" data-act="ok" data-u="${esc(x.p.id)}" data-s="${esc(s.id)}" data-v="${y.ok?0:1}">${y.ok?'Quitar validación':'Validar'}</button></div>`).join('')}</div>`}).join('')}
  <div class="row"><button class="b" data-act="csv">Descargar resultados (CSV)</button><button class="b" data-act="adlogout">Cerrar sesión</button></div></div>`;
}

function tick(){const t=now();document.querySelectorAll('.clock[data-start]').forEach(e=>e.textContent=fmt(t-+e.dataset.start))}
setInterval(tick,250);

/* ---------- GPS ---------- */
async function keepAwake(on){try{if(on&&'wakeLock'in navigator&&!lock){lock=await navigator.wakeLock.request('screen');lock.addEventListener('release',()=>lock=null)}if(!on&&lock){await lock.release();lock=null}}catch{}}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&live())keepAwake(true)});
const GPS_HELP=`<details class="card" style="padding:12px;margin:8px 0" open><summary><b>Cómo activar la ubicación</b></summary><p class="note"><b>iPhone:</b> Ajustes, Privacidad y seguridad, Localización: debe estar activada. Ahí mismo entra a <b>Safari</b> (o "Sitios web de Safari") y elige <b>Mientras se usa la app</b> con <b>Ubicación exacta</b> activada. Luego en Safari toca <b>aA</b> en la barra de dirección, Ajustes del sitio web, Ubicación: <b>Preguntar</b> o <b>Permitir</b>.</p><p class="note"><b>Android (Chrome):</b> toca el candado junto a la dirección, Permisos, Ubicación: <b>Permitir</b>. Revisa también que la ubicación del celular esté encendida.</p><p class="note">Después recarga esta página: tu etapa sigue corriendo.</p></details>`;
function startGps(sid){
  track=ls.get('x3t-'+sid,[]);S.gpsMsg='';S.gpsDenied=false;keepAwake(true);
  if(!navigator.geolocation){S.gpsMsg='Este celular no tiene GPS disponible. El tiempo sí se guarda.';return}
  watch=navigator.geolocation.watchPosition(p=>{
    const e0=$('gps-'+sid);
    if(p.coords.accuracy>50){if(e0)e0.textContent='Señal GPS débil (±'+Math.round(p.coords.accuracy)+' m). Si estás bajo techo, sal al aire libre.';ping(sid,[+p.coords.latitude.toFixed(6),+p.coords.longitude.toFixed(6)],p.coords.accuracy);return}
    const pt=[+p.coords.latitude.toFixed(6),+p.coords.longitude.toFixed(6)],last=track[track.length-1];
    if(!last||hav(last,pt)>8){track.push(pt);ls.set('x3t-'+sid,track)}
    const e=$('gps-'+sid);if(e)e.textContent='GPS activo · precisión '+Math.round(p.coords.accuracy)+' m';updProg(sid);ping(sid,pt,p.coords.accuracy)},
  err=>{if(err.code!==1){const e=$('gps-'+sid);if(e&&!S.gpsMsg)e.textContent='Buscando señal GPS… si estás bajo techo, sal al aire libre.';return}
    S.gpsMsg='La ubicación está bloqueada en este celular. El tiempo sí se guarda, pero no los km.';S.gpsDenied=true;render()},
  {enableHighAccuracy:true,maximumAge:3000,timeout:20000});
}
let lastPing=0;
function ping(sid,pt,acc){if(!S.me||Date.now()-lastPing<8000)return;lastPing=Date.now();sb.rpc('ping',{...who(),p_stage:sid,p_lat:pt[0],p_lng:pt[1],p_acc:Math.round(acc),p_dist:Math.round(dist(track))}).then(r=>{const e=$('live-ok-'+sid);if(e)e.textContent=r.error?'No se pudo enviar tu posición al mapa.':'Posición enviada al mapa en vivo.';if(r.error){console.warn(r.error);lastPing=0}})}
function stopGps(){lastPing=0;if(watch!=null)navigator.geolocation.clearWatch(watch);watch=null;keepAwake(false);let t=track;
  if(t.length>1500){const k=t.length/1500;t=Array.from({length:1500},(_,i)=>t[Math.floor(i*k)]).concat([t[t.length-1]])}return t}

async function shrink(file){try{const bm=await createImageBitmap(file),k=Math.min(1,1600/Math.max(bm.width,bm.height)),c=document.createElement('canvas');c.width=Math.round(bm.width*k);c.height=Math.round(bm.height*k);c.getContext('2d').drawImage(bm,0,0,c.width,c.height);return await new Promise(r=>c.toBlob(b=>r(b||file),'image/jpeg',.85))}catch{return file}}

function congrats(sid,t){cgStage=sid;$('cg-story').dataset.s=sid;$('cg-stage').textContent=stages().find(s=>s.id===sid)?.name||'';$('cg-time').textContent=fmt(t);$('modal').hidden=false;$('cg-close').focus()}
$('cg-close').addEventListener('click',()=>{$('modal').hidden=true});

/* ---------- Acciones ---------- */
const rpc=async(fn,args)=>{const {data,error}=await sb.rpc(fn,args);if(error)throw error;return data};
const who=()=>({p_id:S.me.id,p_secret:S.me.secret});
function syncEdit(){document.querySelectorAll('[data-k]').forEach(i=>{const s=S.editStages[+i.dataset.i];if(s)s[i.dataset.k]=i.type==='checkbox'?i.checked:i.type==='number'?(i.value===''?'':+i.value):i.value})}

document.addEventListener('click',async e=>{
  const rb=e.target.closest('button[data-rank]');if(rb){S.rankStage=rb.dataset.rank;render();return}
  const gb=e.target.closest('button[data-reg]');if(gb){S.regMode=gb.dataset.reg;render();return}
  const tb=e.target.closest('nav button');if(tb){S.tab=tb.dataset.tab;if(S.tab==='admin')S.editStages=null;history.replaceState(null,'',S.tab==='admin'?'#organizar':S.tab==='pass'?'#pasaporte':location.pathname);render();if(S.tab!=='admin')load();return}
  const b=e.target.closest('button[data-act]');if(!b)return;const a=b.dataset.act,sid=b.dataset.s;
  b.disabled=true;
  try{
    if(a==='reload'){S.err='';render();await load()}
    else if(a==='start'){ls.set('x3t-'+sid,null);startGps(sid);/* el permiso de ubicación se pide aquí, dentro del toque, como exige Safari */
      let st;try{const t0=Date.now();st=await rpc('start_stage',{...who(),p_stage:sid});const t1=Date.now();S.offset=Date.parse(st)-(t0+t1)/2;if(Math.abs(S.offset)<1500||t1-t0>8000)S.offset=0;ls.set('x3-offset',S.offset)}catch(er){stopGps();throw er}
      S.mine[sid]={stage:sid,started_at:st};render();toast('¡Etapa iniciada!')}
    else if(a==='end'){const t=stopGps(),d=Math.round(dist(t)),r=await rpc('finish_stage',{...who(),p_stage:sid,p_dist:d,p_track:t});ls.set('x3t-'+sid,null);S.mine[sid]={...S.mine[sid],...r,dist_m:d,track:t};render();congrats(sid,ms(S.mine[sid]));load()}
    else if(a==='cancel'){stopGps();ls.set('x3t-'+sid,null);await rpc('cancel_stage',{...who(),p_stage:sid});delete S.mine[sid];render();toast('Etapa cancelada')}
    else if(a==='logout'){if(live()){toast('Termina o cancela la etapa en curso antes de salir.');b.disabled=false;return}S.me=null;S.mine={};ls.set('x3-me',null);render()}
    else if(a==='ok'){const {error}=await sb.from('runs').update({ok:b.dataset.v==='1'}).eq('participant_id',b.dataset.u).eq('stage',sid);if(error)throw error;await loadAdmin();render()}
    else if(a==='add'){syncEdit();S.editStages.push({id:'s'+Date.now().toString(36),name:'Etapa '+(S.editStages.length+1),desc:'',km:'',open:false,date:''});render()}
    else if(a==='rm'){syncEdit();S.editStages.splice(+b.dataset.i,1);render()}
    else if(a==='save'){syncEdit();const cfg={name:$('cfg-name').value.trim()||'Desafío',stages:S.editStages.filter(s=>String(s.name).trim())};const {error}=await sb.from('config').update(cfg).eq('id',1);if(error)throw error;S.cfg=cfg;S.editStages=null;render();toast('Desafío guardado')}
    else if(a==='csv'){const st=stages(),P=S.ad?.participants||[],R=S.ad?.runs||[],L=P.map(p=>({p,...totals(p.id,R)})).sort((x,y)=>y.n-x.n||x.t-y.t);
      const rows=[['Posición','Nombre','Correo','Cédula',...st.flatMap(s=>[s.name,s.name+' km',s.name+' validada']),'Etapas','Total']];
      L.forEach((x,i)=>rows.push([i+1,x.p.name,x.p.email||'',x.p.ced||'',...st.flatMap(s=>{const y=R.find(r=>r.participant_id===x.p.id&&r.stage===s.id&&r.ended_at);return y?[fmt(ms(y)),y.dist_m?(y.dist_m/1000).toFixed(2):'',y.ok?'sí':'no']:['','','']}),x.n,x.n?fmt(x.t):'']));
      const csv='\ufeff'+rows.map(r=>r.map(c=>'"'+String(c).replace(/"/g,'""')+'"').join(';')).join('\r\n');
      const u=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'})),l=document.createElement('a');l.href=u;l.download='resultados-'+today()+'.csv';document.body.append(l);l.click();l.remove();setTimeout(()=>URL.revokeObjectURL(u),2000)}
    else if(a==='adlogout'){await sb.auth.signOut();S.admin=false;S.ad=null;render()}
  }catch(err){console.error(err);toast(errMsg(err));if(a==='start'||a==='end')load()}
  b.disabled=false;
});

document.addEventListener('submit',async e=>{
  const f=e.target;e.preventDefault();const btn=f.querySelector('button[type=submit]');btn.disabled=true;
  try{
    if(f.id==='reg'){if(!$('reg-ok').checked){toast(ERR.falta_autorizacion);return}
      const r=await rpc('register',{p_name:$('reg-name').value,p_email:$('reg-mail').value,p_ced:$('reg-ced').value,p_consent:true});
      S.me=r;ls.set('x3-me',r);document.activeElement?.blur();await load();toast('¡Inscrito! Ya puedes iniciar tu etapa.')}
    else if(f.id==='rec'){const r=await rpc('recover',{p_ced:$('rec-ced').value,p_email:$('rec-mail').value});S.me=r;ls.set('x3-me',r);document.activeElement?.blur();await load();toast('¡Hola de nuevo, '+r.name+'!')}
    else if(f.id==='login'){const {error}=await sb.auth.signInWithPassword({email:$('ad-mail').value.trim(),password:$('ad-pass').value});if(error){toast('Correo o contraseña incorrectos.');return}
      await checkAdmin();if(!S.admin)toast('Esta cuenta no es de organizador.');document.activeElement?.blur();render()}
  }catch(err){console.error(err);toast(errMsg(err))}
  finally{btn.disabled=false}
});

document.addEventListener('change',async e=>{const i=e.target;if(!i.matches('input[type=file][data-s],#cg-file')||!i.files[0])return;
  const sid=i.id==='cg-file'?cgStage:i.dataset.s;if(!sid||!S.me)return;$('modal').hidden=true;toast('Subiendo foto…');
  try{const blob=await shrink(i.files[0]);const path=S.me.id+'/'+sid+'-'+Date.now()+'.jpg';
    const {error}=await sb.storage.from('fotos').upload(path,blob,{contentType:'image/jpeg'});if(error)throw error;
    await rpc('set_photo',{...who(),p_stage:sid,p_path:path});S.preview[sid]=URL.createObjectURL(blob);S.mine[sid]={...S.mine[sid],photo:path};render();toast('Foto enviada')}
  catch(err){console.error(err);toast('No se pudo subir la foto. Inténtalo de nuevo.')}
  i.value=''});

async function checkAdmin(){const {data}=await sb.auth.getSession();if(!data?.session){S.admin=false;return}const r=await sb.rpc('is_admin');S.admin=r.data===true;if(S.admin){await loadAdmin();$('tab-admin').hidden=false}}
addEventListener('hashchange',()=>{if(location.hash==='#organizar'){S.tab='admin';render()}else if(location.hash==='#pasaporte'){S.tab='pass';render()}});

window.X3={S,sb,fmt,toast,rpc,who,stages,ms,kmOf,render,errMsg,load};
render();
if(sb){checkAdmin().then(load);setInterval(()=>{if(document.visibilityState==='visible'&&!(S.admin&&S.tab==='admin'))load()},20000);setInterval(()=>{if(document.visibilityState==='visible'&&S.admin&&S.tab==='admin')loadAdmin().then(()=>{S.loaded&&soft()})},10000)}
}
