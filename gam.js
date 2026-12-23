/* =========================================================
   Desafío X3 — Pasaporte de puntos, medalla virtual, premios,
   historias para Instagram y publicidad.
   Se apoya en window.X3 (lo expone app.js).
   ========================================================= */
{
const X=()=>window.X3;
const $=i=>document.getElementById(i);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const cop=n=>'$'+Math.round(n||0).toLocaleString('es-CO');
const pts=n=>(n||0).toLocaleString('es-CO')+' pts';
const fday=d=>{try{return new Date(d).toLocaleDateString('es-CO',{day:'numeric',month:'long',year:'numeric',timeZone:'America/Bogota'})}catch{return''}};
const COL=['#FFC800','#3D6BFF','#F0182F'];           // amarillo, azul y rojo de Colombia
const G={pas:null,premios:[],anuncios:[],ad:null,filtro:'todos',draft:{},seen:new Set(),confirm:null,story:null};
window.X3G=G;

/* ---------- Datos ---------- */
G.load=async()=>{const {sb,S}=X();if(!sb)return;
  const [p,a]=await Promise.all([sb.from('premios').select('*').order('orden').order('id'),sb.from('anuncios').select('id,ubicacion,anunciante,texto,imagen_url,enlace,orden').order('orden')]);
  G.premios=p.data||[];G.anuncios=a.data||[];
  if(S.me){const r=await sb.rpc('mi_pasaporte',{p_id:S.me.id,p_secret:S.me.secret});if(!r.error)G.pas=r.data}else G.pas=null;
  if(S.admin)await G.loadAdmin();
};
G.loadAdmin=async()=>{const {sb}=X();const r=await sb.rpc('admin_gam');if(!r.error)G.ad=r.data};

/* ---------- Medalla virtual (SVG dinámico) ---------- */
// estados por etapa: 'on' validada, 'wait' cumplida sin validar, 'off' pendiente
function medalSvg(states,gold,{size=260,anim=true,label=true}={}){
  const n=Math.max(1,states.length),cx=100,cy=100,r1=56,r2=93,gap=4;
  const arc=(i)=>{const a0=(-90+i*360/n+gap/2)*Math.PI/180,a1=(-90+(i+1)*360/n-gap/2)*Math.PI/180,large=(360/n-gap)>180?1:0;
    const p=(r,a)=>(cx+r*Math.cos(a)).toFixed(2)+' '+(cy+r*Math.sin(a)).toFixed(2);
    return`M${p(r2,a0)} A${r2} ${r2} 0 ${large} 1 ${p(r2,a1)} L${p(r1,a1)} A${r1} ${r1} 0 ${large} 0 ${p(r1,a0)}Z`};
  const mid=i=>(-90+(i+.5)*360/n)*Math.PI/180;
  const segs=states.map((st,i)=>{const c=gold?'url(#g-gold)':COL[i%3],m=mid(i),tx=(cx+74.5*Math.cos(m)).toFixed(1),ty=(cy+74.5*Math.sin(m)).toFixed(1);
    const fill=st==='on'?c:st==='wait'?COL[i%3]:'#2a3a78',stroke=st==='wait'?COL[i%3]:'none';
    return`<path d="${arc(i)}" fill="${fill}" stroke="${stroke}" stroke-width="${st==='wait'?3:0}" ${st==='wait'?'stroke-dasharray="6 5" fill-opacity=".3"':''} class="${st==='wait'&&anim?'g-pulse':''} ${st==='on'&&anim?'g-pop':''}" style="--d:${i*.15}s"/>`+
      (label?`<text x="${tx}" y="${ty}" text-anchor="middle" dominant-baseline="central" font-family="Archivo,Arial,sans-serif" font-weight="900" font-size="20" fill="${st==='on'?(gold||i%3===0?'#3b2a00':'#fff'):'#aeb8dc'}">${st==='off'?'🔒':i+1}</text>`:'')}).join('');
  return`<svg class="g-medal ${gold?'gold':''}" viewBox="0 0 200 200" width="${size}" height="${size}" role="img" aria-label="Medalla virtual: ${states.filter(s=>s==='on').length} de ${n} piezas${gold?', edición dorada':''}">
  <defs><radialGradient id="g-gold" cx="35%" cy="30%" r="80%"><stop offset="0" stop-color="#fdf0c4"/><stop offset=".35" stop-color="#f7dc92"/><stop offset=".7" stop-color="#dda63a"/><stop offset="1" stop-color="#a9741c"/></radialGradient>
  <linearGradient id="g-shine" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".75"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
  <clipPath id="g-clip"><circle cx="100" cy="100" r="98"/></clipPath></defs>
  <circle cx="100" cy="100" r="98" fill="${gold?'url(#g-gold)':'#121d45'}"/>
  <circle cx="100" cy="100" r="95" fill="#0b1433"/>
  ${segs}
  <circle cx="100" cy="100" r="${r1-4}" fill="${gold?'url(#g-gold)':'#121d45'}" stroke="${gold?'#fff3b0':'#2a3a78'}" stroke-width="2"/>
  ${label?`<text x="100" y="${gold?94:104}" text-anchor="middle" dominant-baseline="central" font-family="Archivo,Arial,sans-serif" font-weight="900" font-size="${gold?46:54}" fill="${gold?'#3b2a00':'#fff'}">X3</text>
  ${gold?`<text x="100" y="128" text-anchor="middle" font-family="Archivo,Arial,sans-serif" font-weight="900" font-size="13" letter-spacing="1" fill="#3b2a00">FINISHER</text>`:''}`:''}
  ${gold&&anim?`<g clip-path="url(#g-clip)"><rect class="g-shine" x="-120" y="-20" width="70" height="240" fill="url(#g-shine)" transform="rotate(20 100 100)"/></g>`:''}
  </svg>`}

function medalState(){const {S,stages}=X();const pz=G.pas?.medalla?.piezas||[];
  const st=stages().map(s=>pz.includes(s.id)?'on':S.mine[s.id]?.ended_at?'wait':'off');
  return{st,gold:!!G.pas?.medalla?.completa,on:st.filter(x=>x==='on').length,wait:st.filter(x=>x==='wait').length}}

/* ---------- Publicidad ---------- */
G.ads=place=>{const L=G.anuncios.filter(a=>a.ubicacion===place);if(!L.length)return'';
  const fresh=L.filter(a=>!G.seen.has(a.id)).map(a=>a.id);if(fresh.length){fresh.forEach(i=>G.seen.add(i));X().sb.rpc('anuncio_evento',{p_ids:fresh,p_clic:false}).then(()=>{})}
  return`<aside class="g-ads" aria-label="Patrocinadores">${L.map(a=>{const inner=`${a.imagen_url?`<img src="${esc(a.imagen_url)}" alt="${esc(a.anunciante)}" loading="lazy">`:''}<span><small>Patrocinador</small><b>${esc(a.anunciante)}</b>${a.texto?`<span>${esc(a.texto)}</span>`:''}</span>`;
    return a.enlace?`<a class="g-ad" href="${esc(a.enlace)}" target="_blank" rel="noopener sponsored" data-ad="${a.id}">${inner}</a>`:`<div class="g-ad">${inner}</div>`}).join('')}</aside>`};
document.addEventListener('click',e=>{const a=e.target.closest('a[data-ad]');if(a)X().sb.rpc('anuncio_evento',{p_ids:[+a.dataset.ad],p_clic:true}).then(()=>{})});

/* ---------- Widget de puntos (en "Mi desafío") ---------- */
function pendientes(){const {S,stages}=X();const t=G.pas?.temporada;if(!t)return 0;const pz=G.pas?.medalla?.piezas||[];
  return stages().filter(s=>S.mine[s.id]?.ended_at&&!pz.includes(s.id)).length*(t.pts?.etapa||0)}
function limite(t){if(!t)return'';if(t.cerrada)return'La temporada cerró: los puntos no redimidos expiraron.';
  return t.canje_hasta?'Redime antes del '+fday(t.canje_hasta)+'. Luego los puntos expiran.':'Redime antes del cierre de la temporada. Luego los puntos expiran.'}
G.widget=()=>{const {S}=X();if(!S.me||!G.pas?.temporada)return'';const b=G.pas.billetera||{saldo:0},t=G.pas.temporada,m=medalState(),pe=pendientes();
  return`<button class="card g-widget" data-g="go-pass" aria-label="Abrir mi pasaporte"><div class="g-wmed">${medalSvg(m.st,m.gold,{size:72,anim:false})}</div>
  <div><div class="note">Mis puntos · ${esc(t.nombre)}</div><div class="g-saldo">${pts(b.saldo)}</div>${pe?`<div class="note">+${pts(pe)} por validar</div>`:''}<div class="note">${esc(limite(t))}</div></div><span class="g-chev" aria-hidden="true">›</span></button>`};

/* ---------- Vista "Pasaporte" ---------- */
G.view=()=>{const {S,stages,fmt,ms}=X();const t=G.pas?.temporada;
  if(!S.me)return`<div class="card"><h2 class="big" style="font-size:26px">Pasaporte X3</h2><p class="desc">Inscríbete para ganar puntos, construir tu medalla virtual y canjear premios.</p><div class="row"><button class="b go" data-g="go-me">Inscribirme</button></div></div>${catalogo()}${G.ads('pasaporte')}`;
  if(!G.pas)return'<div class="card">Cargando tu pasaporte…</div>';
  if(!t)return'<div class="card">El organizador todavía no ha abierto la temporada de puntos.</div>';
  const b=G.pas.billetera||{saldo:0,ganados:0,usados:0},m=medalState(),med=G.pas.medalla||{},pe=pendientes(),P=t.pts||{};
  const tot=Object.values(S.mine).filter(r=>r.ended_at);
  const msg=m.gold?'¡Edición Dorada Finisher! Completaste la trilogía.':m.on?`Llevas ${m.on} de ${m.st.length} piezas.`+(m.wait?` ${m.wait} esperando validación.`:''):m.wait?'Tu primera pieza se ilumina cuando el organizador valide la etapa.':'Cumple cada etapa para iluminar una pieza.';
  return`<div class="g-grid">
  <section class="card g-vitrina ${m.gold?'is-gold':''}"><div class="g-tilt" data-tilt>${medalSvg(m.st,m.gold)}</div>
    <h2 class="big">${m.gold?'FINISHER X3':'Medalla virtual'}</h2><p class="desc">${esc(msg)}</p>
    ${m.gold?`<p class="g-fin"><b>${esc(S.me.name)}</b><br>${fday(med.completada_at)} · ${fmt(med.tiempo_total_ms)}${med.metros_total?' · '+(med.metros_total/1000).toFixed(1)+' km':''}</p>`:''}
    <ol class="g-piezas">${stages().map((s,i)=>`<li class="${m.st[i]}"><span style="background:${COL[i%3]}"></span>${esc(s.name)} <em>${m.st[i]==='on'?'Desbloqueada':m.st[i]==='wait'?'Por validar':'Pendiente'}</em></li>`).join('')}</ol>
    <div class="row" style="justify-content:center"><button class="b go" data-g="story" data-s="${m.gold?'all':(stages().find(s=>S.mine[s.id]?.ended_at)?.id||'all')}">Compartir en historias</button></div></section>
  <section class="card"><div class="note">Saldo disponible</div><div class="g-saldo big">${pts(b.saldo)}</div>
    ${pe?`<p class="note">+${pts(pe)} se suman cuando el organizador valide tus etapas.</p>`:''}
    <p class="g-limit ${t.cerrada?'off':''}">${esc(limite(t))}</p>
    <p class="note">Ganados ${pts(b.ganados)} · Usados ${pts(b.usados)}</p>
    <h3 style="margin-top:14px">Cómo ganar puntos</h3>
    <ul class="g-rules"><li><b>+${P.etapa}</b> por cada etapa validada</li><li><b>+${P.trilogia}</b> bono al completar las ${stages().length} etapas</li><li><b>+${P.salida}</b> por ir a la salida grupal oficial</li><li><b>+${P.evidencia}</b> por evidencia en checkpoint o redes</li></ul>
    <form id="g-code" class="row" style="flex-wrap:nowrap"><label class="sr" for="g-code-in">Código de check-in</label><input id="g-code-in" placeholder="Código de check-in" autocomplete="off" autocapitalize="characters" maxlength="16"><button class="b" type="submit">Usar</button></form>
  </section></div>
  ${catalogo()}
  ${G.pas.canjes?.length?`<section class="card"><h2 class="big" style="font-size:23px">Mis canjes</h2>${G.pas.canjes.map(c=>`<div class="g-canje"><div><b>${esc(c.nombre)}</b><div class="note">${c.modalidad==='copago'?pts(c.puntos)+' + '+cop(c.cop):pts(c.puntos)} · ${fday(c.created_at)}</div></div><div style="text-align:end"><div class="g-code">${esc(c.codigo)}</div>${estado(c)}</div></div>`).join('')}<p class="note">Muestra el código al reclamar tu premio.</p></section>`:''}
  <details class="card"><summary><b>Historial de puntos</b></summary>${(G.pas.movimientos||[]).map(x=>`<div class="g-mov"><span>${esc(movTxt(x))}</span><b class="${x.puntos<0?'neg':''}">${x.puntos>0?'+':''}${x.puntos}</b></div>`).join('')||'<p class="note">Aún no tienes movimientos.</p>'}</details>
  ${G.ads('pasaporte')}`};
const estado=c=>c.estado==='pendiente_pago'?`<span class="pill warn">Pendiente de pago</span>${c.vence_pago_at?`<div class="note">Paga antes del ${fday(c.vence_pago_at)}</div>`:''}`:c.estado==='confirmado'?'<span class="pill ok">Listo para reclamar</span>':c.estado==='entregado'?'<span class="pill">Entregado</span>':'<span class="pill">Cancelado</span>';
function movTxt(x){const {stages}=X();const st=stages().find(s=>s.id===x.ref)?.name;
  return{etapa:'Etapa validada: '+(st||x.ref),trilogia:'Bono Trilogía X3',salida_grupal:'Salida grupal'+(st?' · '+st:''),evidencia:'Evidencia / checkpoint'+(st?' · '+st:''),ajuste:'Ajuste del organizador'+(x.nota?': '+x.nota:''),canje:'Canje: '+(x.nota||''),reembolso:'Devolución de canje',expiracion:'Puntos expirados'}[x.tipo]||x.tipo}

/* ---------- Catálogo de recompensas ---------- */
function catalogo(){const {S}=X();if(!G.premios.length)return'';const t=G.pas?.temporada,saldo=G.pas?.billetera?.saldo||0,vp=t?.valor_punto_cop||100,abierto=!!t?.canje_abierto;
  const L=G.premios.filter(p=>G.filtro==='todos'||(G.filtro==='alcanza'&&p.puntos&&p.puntos<=saldo)||(G.filtro==='copago'&&p.precio_cop));
  const chips=[['todos','Todos'],['alcanza','Me alcanza'],['copago','Con copago']].map(([k,n])=>`<button data-g="filtro" data-v="${k}" aria-pressed="${G.filtro===k}">${n}</button>`).join('');
  return`<section class="card"><h2 class="big" style="font-size:23px">Recompensas</h2><p class="note">Hasta agotar existencias. ${t?`1 punto = ${cop(vp)} en copago.`:''}</p><div class="tabs2" role="group" aria-label="Filtrar premios">${chips}</div>
  <div class="g-cat">${L.map(p=>{const pct=p.stock_inicial>0?Math.min(100,p.stock/p.stock_inicial*100):p.stock?100:0,ag=p.stock<=0,falta=p.puntos?Math.max(0,p.puntos-saldo):0;
    return`<article class="g-prize ${ag?'ag':''}">${p.imagen_url?`<img src="${esc(p.imagen_url)}" alt="" loading="lazy">`:`<div class="g-ph" aria-hidden="true">🎁</div>`}
    <div class="g-pbody"><h3>${esc(p.nombre)}</h3>${p.patrocinador?`<div class="note">Patrocina ${esc(p.patrocinador)}</div>`:''}${p.descripcion?`<p class="note">${esc(p.descripcion)}</p>`:''}
    <div class="g-price">${p.puntos?`<b>${pts(p.puntos)}</b>`:''}${p.puntos&&p.precio_cop?' <span class="note">o</span> ':''}${p.precio_cop?`<span>${cop(p.precio_cop)} <small class="note">con descuento por puntos</small></span>`:''}</div>
    <div class="g-stock"><div class="bar"><i style="width:${pct.toFixed(0)}%;background:${pct<25?'var(--ev-col)':'var(--ok)'}"></i></div><span class="note">${ag?'Agotado':'Quedan '+p.stock}</span></div>
    ${S.me?`<button class="b ${!ag&&abierto&&(!falta||p.precio_cop)?'go':''}" data-g="canje" data-id="${p.id}" ${ag||!abierto?'disabled':''}>${ag?'Agotado':!abierto?'Canje cerrado':falta&&!p.precio_cop?'Te faltan '+pts(falta):'Canjear'}</button>`:''}</div></article>`}).join('')||'<p class="note">No hay premios con este filtro.</p>'}</div></section>`}

/* ---------- Modales (fuera de #view para que el refresco no los borre) ---------- */
function modal(html,cls=''){closeModal();const d=document.createElement('div');d.className='modal g-modal';d.id='g-modal';d.innerHTML=`<div class="g-dlg ${cls}" role="dialog" aria-modal="true">${html}</div>`;document.body.append(d);
  d.addEventListener('click',e=>{if(e.target===d)closeModal()});setTimeout(()=>d.querySelector('button,input')?.focus(),30);return d}
function closeModal(){$('g-modal')?.remove();if(G.story?.url)URL.revokeObjectURL(G.story.url);G.story=null}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('g-modal'))closeModal()});

function canjeModal(id){const p=G.premios.find(x=>x.id===id);if(!p)return;const t=G.pas.temporada,saldo=G.pas.billetera?.saldo||0,vp=t.valor_punto_cop;
  const maxP=p.precio_cop?Math.min(saldo,Math.floor(p.precio_cop/vp)):0,canFull=p.puntos&&saldo>=p.puntos,mode=canFull||!p.precio_cop?'puntos':'copago';
  modal(`<h2 class="big" style="font-size:24px">${esc(p.nombre)}</h2><p class="note">Tu saldo: <b>${pts(saldo)}</b></p>
  <fieldset class="g-modes"><legend class="sr">Modalidad</legend>
  ${p.puntos?`<label class="g-mode"><input type="radio" name="g-mod" value="puntos" ${mode==='puntos'?'checked':''} ${canFull?'':'disabled'}><span><b>100% con puntos</b><br>${pts(p.puntos)}${canFull?'':' · te faltan '+pts(p.puntos-saldo)}</span></label>`:''}
  ${p.precio_cop?`<label class="g-mode"><input type="radio" name="g-mod" value="copago" ${mode==='copago'?'checked':''}><span><b>Puntos + dinero</b><br>Usa tus puntos como descuento sobre ${cop(p.precio_cop)}</span></label>`:''}</fieldset>
  ${p.precio_cop?`<div id="g-cp" ${mode==='copago'?'':'hidden'}><label class="f" for="g-pts">Puntos a usar: <b id="g-pv">${maxP}</b></label><input type="range" id="g-pts" min="0" max="${maxP}" step="10" value="${maxP}">
    <p class="g-total">Pagas <b id="g-cop">${cop(p.precio_cop-maxP*vp)}</b> <span class="note">(descuento ${cop(maxP*vp)})</span></p><p class="note">Tendrás ${t.horas_pago||48} horas para pagar; si no, el premio vuelve al inventario y recuperas los puntos.</p></div>`:''}
  <div class="row"><button class="b go" data-g="canje-ok" data-id="${p.id}">Confirmar canje</button><button class="b" data-g="close">Cancelar</button></div>`);
  const upd=()=>{const v=+($('g-pts')?.value||0);if($('g-pv'))$('g-pv').textContent=v;if($('g-cop'))$('g-cop').textContent=cop(p.precio_cop-v*vp)};
  $('g-modal').addEventListener('input',e=>{if(e.target.name==='g-mod')$('g-cp')&&($('g-cp').hidden=e.target.value!=='copago');upd()});
  $('g-modal').addEventListener('change',e=>{if(e.target.name==='g-mod'&&$('g-cp'))$('g-cp').hidden=e.target.value!=='copago'});
}

/* ---------- Historia de Instagram (1080×1920) ---------- */
const loadImg=(src,cors)=>new Promise((ok,ko)=>{const i=new Image();if(cors)i.crossOrigin='anonymous';i.onload=()=>ok(i);i.onerror=ko;i.src=src});
function fitText(c,txt,font,max,size){let s=size;do{c.font=font.replace('#',s)}while(c.measureText(txt).width>max&&(s-=4)>20);return s}
async function drawStory(){const {S,stages,fmt,ms,kmOf}=X();const st=G.story,t=G.pas?.temporada||{},W=1080,H=1920;
  const cv=$('g-canvas'),c=cv.getContext('2d');
  try{await Promise.all([document.fonts.load('900 expanded 100px Archivo'),document.fonts.load('600 40px Archivo')])}catch{}
  // fondo
  const g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,'#16309a');g.addColorStop(1,'#0b1433');c.fillStyle=g;c.fillRect(0,0,W,H);
  if(st.photo){try{const im=await loadImg(st.photo),k=Math.max(W/im.width,H/im.height);c.drawImage(im,(W-im.width*k)/2,(H-im.height*k)/2,im.width*k,im.height*k)}catch{}}
  else{c.save();c.globalAlpha=.08;c.fillStyle='#fff';c.font='900 expanded 900px Archivo';c.textAlign='center';c.fillText('X3',W/2,1000);c.restore()}
  let sh=c.createLinearGradient(0,0,0,560);sh.addColorStop(0,'rgba(0,0,0,.65)');sh.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=sh;c.fillRect(0,0,W,560);
  sh=c.createLinearGradient(0,H*.42,0,H);sh.addColorStop(0,'rgba(0,0,0,0)');sh.addColorStop(.45,'rgba(0,0,0,.72)');sh.addColorStop(1,'rgba(0,0,0,.92)');c.fillStyle=sh;c.fillRect(0,H*.42,W,H*.58);
  // franja tricolor
  [['#FFC800',0,.5],['#3D6BFF',.5,.75],['#F0182F',.75,1]].forEach(([col,a,b])=>{c.fillStyle=col;c.fillRect(W*a,0,W*(b-a),14)});
  // marca (logo si existe)
  c.fillStyle='#fff';c.textBaseline='alphabetic';c.textAlign='left';let drewLogo=false;
  if(t.logo_url){try{const lg=await loadImg(t.logo_url,true),h=110,w=lg.width*h/lg.height;c.drawImage(lg,70,150,Math.min(w,520),h);drewLogo=true}catch{}}
  if(!drewLogo&&(!t.marca||/^colombia running$/i.test(t.marca.trim()))){try{const lg=await loadImg('marca/logo.svg');c.drawImage(lg,70,110,464,145);drewLogo=true}catch{}}
  if(!drewLogo){c.font='900 expanded 46px Archivo';c.fillText(t.marca||'COLOMBIA RUNNING',70,230)}
  c.font='600 38px Archivo';c.globalAlpha=.9;c.fillText(X().S.cfg?.name||'Desafío X3',70,300);c.globalAlpha=1;
  // patrocinador de historias
  const sp=G.anuncios.find(a=>a.ubicacion==='historia');
  if(sp){c.textAlign='right';c.font='600 26px Archivo';c.globalAlpha=.85;c.fillText('CON EL APOYO DE',W-70,180);c.globalAlpha=1;let ok=false;
    if(sp.imagen_url){try{const im=await loadImg(sp.imagen_url,true),h=80,w=Math.min(300,im.width*h/im.height);c.drawImage(im,W-70-w,200,w,h);ok=true}catch{}}
    if(!ok){c.font='800 semi-expanded 34px Archivo';c.fillText(sp.anunciante,W-70,240)}}
  // medalla
  const m=medalState(),all=st.sid==='all',states=all?m.st:m.st.map((s,i)=>stages()[i].id===st.sid&&S.mine[st.sid]?.ended_at?'on':s);
  const svg=medalSvg(states,all&&m.gold,{size:460,anim:false}).replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" ');
  try{const u=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'})),im=await loadImg(u);c.save();c.shadowColor='rgba(0,0,0,.6)';c.shadowBlur=40;c.drawImage(im,(W-460)/2,820,460,460);c.restore();URL.revokeObjectURL(u)}catch{}
  // textos
  c.textAlign='center';c.fillStyle=all&&m.gold?'#f7dc92':'#fff';
  const head=all?(m.gold?'FINISHER X3':`${m.on+m.wait} DE ${m.st.length} ETAPAS`):'¡ETAPA CUMPLIDA!';fitText(c,head,'900 expanded #px Archivo',W-140,128);c.fillText(head,W/2,1410);
  c.fillStyle='#fff';const nm=(S.me?.name||'').toUpperCase();fitText(c,nm,'900 expanded #px Archivo',W-140,76);c.fillText(nm,W/2,1500);
  let tiempo,metros,fecha;
  if(all){const R=Object.values(S.mine).filter(r=>r.ended_at);tiempo=R.reduce((a,r)=>a+ms(r),0);metros=R.reduce((a,r)=>a+(r.dist_m||0),0);fecha=G.pas?.medalla?.completada_at||R.map(r=>r.ended_at).sort().pop()}
  else{const r=S.mine[st.sid]||{};tiempo=ms(r);metros=r.dist_m||kmOf(stages().find(s=>s.id===st.sid))*1000;fecha=r.ended_at}
  const sub=all?stages().map(s=>s.name).join(' · '):(stages().find(s=>s.id===st.sid)?.name||'');
  c.font='600 40px Archivo';c.globalAlpha=.9;fitText(c,sub,'600 #px Archivo',W-140,40);c.fillText(sub,W/2,1565);c.globalAlpha=1;
  const stats=[[fmt(tiempo),'TIEMPO'],[metros?(metros/1000).toFixed(1)+' km':'—','DISTANCIA'],[fecha?new Date(fecha).toLocaleDateString('es-CO',{day:'numeric',month:'short',timeZone:'America/Bogota'}).replace('.',''):'—','FECHA']];
  stats.forEach(([v,l],i)=>{const x=W/2+(i-1)*320;c.font='800 semi-expanded 52px Archivo';c.fillText(v,x,1665);c.font='600 26px Archivo';c.globalAlpha=.75;c.fillText(l,x,1705);c.globalAlpha=1});
  c.font='900 expanded 30px Archivo';c.fillStyle='#f7dc92';c.fillText('#DESAFIOX3',W/2,1790);
}
async function storyModal(sid){const {S}=X();if(!S.me)return;
  const photo=sid!=='all'&&S.preview[sid]||Object.values(S.preview).pop()||null;
  modal(`<h2 class="big" style="font-size:23px">Tu historia</h2><canvas id="g-canvas" width="1080" height="1920" class="g-canvas" aria-label="Vista previa de la historia"></canvas>
  <div class="row" style="justify-content:center"><label class="b"><input class="sr" type="file" accept="image/*" id="g-photo">${photo?'Cambiar foto':'Poner mi foto'}</label>${photo?'<button class="b" data-g="nophoto">Sin foto</button>':''}</div>
  <div class="row" style="justify-content:center"><button class="b go" data-g="share">Compartir</button><button class="b" data-g="download">Descargar</button><button class="b" data-g="close">Cerrar</button></div>
  <p class="note" style="text-align:center">En el celular, "Compartir" abre Instagram o WhatsApp: elige <b>Historia</b>.</p>`,'g-story');
  G.story={sid,photo,url:null};await drawStory()}
async function storyBlob(){return new Promise(r=>$('g-canvas').toBlob(r,'image/png'))}

/* ---------- Panel del organizador ---------- */
const dv=(f,k,d='')=>esc(G.draft[f]?.[k]??d);
G.adminView=()=>{const {S,stages,fmt}=X();const A=G.ad;if(!A)return'<div class="card">Cargando puntos y premios…</div>';
  const t=A.temporada||{},P=S.ad?.participants||[],nm=id=>P.find(p=>p.id===id)?.name||'—',stOpts=stages().map(s=>`<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('');
  const bil=id=>A.billeteras.find(b=>b.participant_id===id)||{saldo:0,ganados:0,usados:0},med=id=>A.medallas.find(m=>m.participant_id===id);
  const tf=G.draft.t||(G.draft.t={nombre:t.nombre,canje_hasta:t.canje_hasta?new Date(t.canje_hasta).toLocaleDateString('en-CA',{timeZone:'America/Bogota'}):'',valor_punto_cop:t.valor_punto_cop,pts_etapa:t.pts_etapa,pts_trilogia:t.pts_trilogia,pts_salida:t.pts_salida,pts_evidencia:t.pts_evidencia,horas_pago:t.horas_pago,marca:t.marca,logo_url:t.logo_url||''});
  const C=G.confirm;
  return`<div class="card g-adm"><h2 class="big" style="font-size:24px">Temporada de puntos</h2>
  ${t.cerrada_at?`<p class="g-limit off">Cerrada el ${fday(t.cerrada_at)}: los puntos sin usar expiraron.</p>`:''}
  <div class="g-form">
   <label>Nombre<input data-gf="t.nombre" value="${esc(tf.nombre)}"></label>
   <label>Redimir hasta<input type="date" data-gf="t.canje_hasta" value="${esc(tf.canje_hasta)}"></label>
   <label>1 punto = pesos<input type="number" min="1" data-gf="t.valor_punto_cop" value="${esc(tf.valor_punto_cop)}"></label>
   <label>Horas para pagar copago<input type="number" min="1" data-gf="t.horas_pago" value="${esc(tf.horas_pago)}"></label>
   <label>Pts etapa<input type="number" min="0" data-gf="t.pts_etapa" value="${esc(tf.pts_etapa)}"></label>
   <label>Pts trilogía<input type="number" min="0" data-gf="t.pts_trilogia" value="${esc(tf.pts_trilogia)}"></label>
   <label>Pts salida grupal<input type="number" min="0" data-gf="t.pts_salida" value="${esc(tf.pts_salida)}"></label>
   <label>Pts evidencia<input type="number" min="0" data-gf="t.pts_evidencia" value="${esc(tf.pts_evidencia)}"></label>
   <label>Marca en historias<input data-gf="t.marca" value="${esc(tf.marca)}"></label>
   <label>Logo (PNG) <input type="file" accept="image/png,image/webp,image/svg+xml" data-gup="t.logo_url">${tf.logo_url?`<img src="${esc(tf.logo_url)}" alt="Logo" class="g-thumb">`:''}</label>
  </div>
  <p class="note">Después de la fecha límite, los puntos sin usar expiran solos. Los cambios de puntaje aplican a lo que se gane desde ahora.</p>
  <div class="row"><button class="b go" data-g="t-save">Guardar temporada</button>
  ${t.cerrada_at?`<button class="b" data-g="t-new">${C==='t-new'?'¿Seguro? Toca de nuevo':'Abrir nueva edición'}</button>`:`<button class="b" data-g="t-close">${C==='t-close'?'¿Seguro? Los puntos sin usar se pierden':'Cerrar temporada y expirar puntos'}</button>`}</div></div>

  <div class="card g-adm"><h2 class="big" style="font-size:24px">Bonos extra</h2>
  <div class="g-form">
   <label>Corredor<select data-gf="b.pid"><option value="">Elige…</option>${P.map(p=>`<option value="${esc(p.id)}" ${G.draft.b?.pid===p.id?'selected':''}>${esc(p.name)} · CC ${esc(p.ced||'')}</option>`).join('')}</select></label>
   <label>Tipo<select data-gf="b.tipo">${[['salida_grupal',`Salida grupal (+${t.pts_salida})`],['evidencia',`Evidencia / redes (+${t.pts_evidencia})`],['ajuste','Ajuste manual']].map(([k,n])=>`<option value="${k}" ${G.draft.b?.tipo===k?'selected':''}>${n}</option>`).join('')}</select></label>
   <label>Etapa<select data-gf="b.etapa">${stages().map(s=>`<option value="${esc(s.id)}" ${G.draft.b?.etapa===s.id?'selected':''}>${esc(s.name)}</option>`).join('')}</select></label>
   ${G.draft.b?.tipo==='ajuste'?`<label>Puntos (+/-)<input type="number" data-gf="b.puntos" value="${dv('b','puntos')}"></label><label>Motivo<input data-gf="b.nota" value="${dv('b','nota')}"></label>`:''}
  </div><div class="row"><button class="b go" data-g="b-add">Dar bono</button></div>
  <h3 style="margin-top:16px">Códigos de check-in</h3><p class="note">Muestra el código en la salida grupal o en el checkpoint. Cada corredor lo usa una vez desde su pasaporte.</p>
  <div class="g-form"><label>Código<input data-gf="c.codigo" value="${dv('c','codigo')}" placeholder="Ej. CALERA30" maxlength="16"></label>
   <label>Tipo<select data-gf="c.tipo"><option value="salida_grupal" ${G.draft.c?.tipo!=='evidencia'?'selected':''}>Salida grupal</option><option value="evidencia" ${G.draft.c?.tipo==='evidencia'?'selected':''}>Evidencia / checkpoint</option></select></label>
   <label>Etapa<select data-gf="c.etapa">${stages().map(s=>`<option value="${esc(s.id)}" ${G.draft.c?.etapa===s.id?'selected':''}>${esc(s.name)}</option>`).join('')}</select></label>
   <label>Vence el<input type="date" data-gf="c.vence" value="${dv('c','vence')}"></label></div>
  <div class="row"><button class="b" data-g="c-gen">Generar código</button><button class="b go" data-g="c-add">Crear código</button></div>
  ${A.codigos.map(c=>`<div class="g-mov"><span><b class="g-code">${esc(c.codigo)}</b> ${c.tipo==='salida_grupal'?'Salida grupal':'Evidencia'} · ${esc(stages().find(s=>s.id===c.etapa)?.name||'')} · ${c.usos} usos${c.vence_at?' · vence '+fday(c.vence_at):''}</span><button class="b sm" data-g="c-tog" data-id="${esc(c.codigo)}" data-v="${c.activo?0:1}">${c.activo?'Desactivar':'Activar'}</button></div>`).join('')}
  <h3 style="margin-top:16px">Bonos dados</h3>${A.movimientos.slice(0,40).map(x=>`<div class="g-mov ${x.anulado?'anul':''}"><span>${esc(nm(x.participant_id))} · ${esc(movTxt(x))} · ${fday(x.created_at)}</span><span><b>${x.puntos>0?'+':''}${x.puntos}</b> ${x.anulado?'<span class="pill">Anulado</span>':`<button class="b sm" data-g="m-del" data-id="${x.id}">Anular</button>`}</span></div>`).join('')||'<p class="note">Ninguno todavía.</p>'}
  </div>

  <div class="card g-adm"><h2 class="big" style="font-size:24px">Puntos por corredor</h2><div class="scroll"><table><thead><tr><th>Corredor</th><th>Medalla</th><th>Saldo</th><th>Ganados</th><th>Usados</th></tr></thead><tbody>
  ${P.map(p=>({p,b:bil(p.id),m:med(p.id)})).sort((a,b)=>b.b.ganados-a.b.ganados).map(({p,b,m})=>`<tr><td>${esc(p.name)}</td><td>${m?.completa?'<span class="pill ok">Dorada</span>':(m?.piezas?.length||0)+'/'+stages().length}</td><td><b>${b.saldo}</b></td><td>${b.ganados}</td><td>${b.usados}</td></tr>`).join('')}</tbody></table></div></div>

  <div class="card g-adm"><h2 class="big" style="font-size:24px">Premios e inventario</h2>
  ${A.premios.map(p=>`<div class="g-adprize ${p.activo?'':'off'}">${p.imagen_url?`<img src="${esc(p.imagen_url)}" alt="" class="g-thumb">`:'<div class="g-thumb g-ph">🎁</div>'}<div><b>${esc(p.nombre)}</b><div class="note">${p.puntos?pts(p.puntos):''}${p.puntos&&p.precio_cop?' · ':''}${p.precio_cop?'copago sobre '+cop(p.precio_cop):''} · máx ${p.max_por_persona} por persona${p.activo?'':' · oculto'}</div>
   <div class="row"><b class="${p.stock?'':'neg'}">Stock ${p.stock}</b> <span class="note">de ${p.stock_inicial}</span><button class="b sm" data-g="s-delta" data-id="${p.id}" data-v="-1" aria-label="Quitar uno">−1</button><button class="b sm" data-g="s-delta" data-id="${p.id}" data-v="1">+1</button><button class="b sm" data-g="s-delta" data-id="${p.id}" data-v="10">+10</button><button class="b sm" data-g="p-edit" data-id="${p.id}">Editar</button><button class="b sm" data-g="p-tog" data-id="${p.id}" data-v="${p.activo?0:1}">${p.activo?'Ocultar':'Mostrar'}</button></div></div></div>`).join('')||'<p class="note">Aún no hay premios.</p>'}
  <h3 style="margin-top:14px">${G.draft.p?.id?'Editar premio':'Nuevo premio'}</h3>
  <div class="g-form"><label>Nombre<input data-gf="p.nombre" value="${dv('p','nombre')}" maxlength="80"></label><label>Patrocinador<input data-gf="p.patrocinador" value="${dv('p','patrocinador')}"></label>
   <label class="wide">Descripción<input data-gf="p.descripcion" value="${dv('p','descripcion')}"></label>
   <label>Puntos (canje 100%)<input type="number" min="1" data-gf="p.puntos" value="${dv('p','puntos')}" placeholder="vacío = no aplica"></label>
   <label>Precio COP (copago)<input type="number" min="1" data-gf="p.precio_cop" value="${dv('p','precio_cop')}" placeholder="vacío = no aplica"></label>
   ${G.draft.p?.id?'':`<label>Stock inicial<input type="number" min="0" data-gf="p.stock" value="${dv('p','stock')}"></label>`}<label>Máx. por persona<input type="number" min="1" data-gf="p.max_por_persona" value="${dv('p','max_por_persona',1)}"></label>
   <label>Foto<input type="file" accept="image/*" data-gup="p.imagen_url">${G.draft.p?.imagen_url?`<img src="${esc(G.draft.p.imagen_url)}" alt="" class="g-thumb">`:''}</label></div>
  <div class="row"><button class="b go" data-g="p-save">${G.draft.p?.id?'Guardar cambios':'Crear premio'}</button>${G.draft.p?.id?'<button class="b" data-g="p-new">Cancelar edición</button>':''}</div></div>

  <div class="card g-adm"><h2 class="big" style="font-size:24px">Canjes</h2><p class="note">${A.canjes.filter(c=>c.estado==='pendiente_pago').length} pendientes de pago · ${A.canjes.filter(c=>c.estado==='confirmado').length} por entregar. Los copagos no pagados a tiempo se cancelan solos y devuelven stock y puntos.</p>
  <div class="scroll"><table class="stack"><thead><tr><th>Código</th><th>Corredor</th><th>Premio</th><th>Pago</th><th>Estado</th><th></th></tr></thead><tbody>
  ${A.canjes.map(c=>`<tr><td><b class="g-code">${esc(c.codigo)}</b></td><td>${esc(nm(c.participant_id))}</td><td>${esc(A.premios.find(p=>p.id===c.premio_id)?.nombre||'')}</td><td>${pts(c.puntos)}${c.cop?' + '+cop(c.cop):''}</td><td>${estado(c)}</td><td>${c.estado==='pendiente_pago'?`<button class="b sm" data-g="r-act" data-id="${c.id}" data-v="pagado">Marcar pagado</button>`:''}${c.estado==='confirmado'?`<button class="b sm" data-g="r-act" data-id="${c.id}" data-v="entregado">Entregado</button>`:''}${['pendiente_pago','confirmado'].includes(c.estado)?`<button class="b sm" data-g="r-act" data-id="${c.id}" data-v="cancelar">${C==='r-'+c.id?'¿Seguro?':'Cancelar'}</button>`:''}</td></tr>`).join('')||'<tr><td colspan="6" class="note">Sin canjes todavía.</td></tr>'}</tbody></table></div>
  <div class="row"><button class="b" data-g="r-csv">Descargar canjes (CSV)</button></div></div>

  <div class="card g-adm"><h2 class="big" style="font-size:24px">Espacios publicitarios</h2><p class="note">Banners de patrocinadores en Mi desafío, Clasificación y Pasaporte, y un logo en las historias de Instagram. Se cuentan las veces que se muestran y los clics.</p>
  ${A.anuncios.map(a=>`<div class="g-adprize ${a.activo?'':'off'}">${a.imagen_url?`<img src="${esc(a.imagen_url)}" alt="" class="g-thumb">`:'<div class="g-thumb g-ph">📣</div>'}<div><b>${esc(a.anunciante)}</b> <span class="pill">${esc(UB[a.ubicacion])}</span><div class="note">${esc(a.texto)} ${a.desde||a.hasta?'· '+(a.desde||'…')+' a '+(a.hasta||'…'):''}</div><div class="note">${a.impresiones} vistas · ${a.clics} clics</div>
   <div class="row"><button class="b sm" data-g="a-edit" data-id="${a.id}">Editar</button><button class="b sm" data-g="a-tog" data-id="${a.id}" data-v="${a.activo?0:1}">${a.activo?'Pausar':'Activar'}</button><button class="b sm" data-g="a-del" data-id="${a.id}">${C==='a-'+a.id?'¿Seguro?':'Borrar'}</button></div></div></div>`).join('')}
  <h3 style="margin-top:14px">${G.draft.a?.id?'Editar anuncio':'Nuevo anuncio'}</h3>
  <div class="g-form"><label>Anunciante<input data-gf="a.anunciante" value="${dv('a','anunciante')}"></label>
   <label>Dónde<select data-gf="a.ubicacion">${Object.entries(UB).map(([k,n])=>`<option value="${k}" ${(G.draft.a?.ubicacion||'inicio')===k?'selected':''}>${n}</option>`).join('')}</select></label>
   <label class="wide">Texto<input data-gf="a.texto" value="${dv('a','texto')}" maxlength="120"></label>
   <label>Enlace (https://)<input type="url" data-gf="a.enlace" value="${dv('a','enlace')}"></label>
   <label>Desde<input type="date" data-gf="a.desde" value="${dv('a','desde')}"></label><label>Hasta<input type="date" data-gf="a.hasta" value="${dv('a','hasta')}"></label>
   <label>Imagen o logo<input type="file" accept="image/*" data-gup="a.imagen_url">${G.draft.a?.imagen_url?`<img src="${esc(G.draft.a.imagen_url)}" alt="" class="g-thumb">`:''}</label></div>
  <div class="row"><button class="b go" data-g="a-save">${G.draft.a?.id?'Guardar cambios':'Crear anuncio'}</button>${G.draft.a?.id?'<button class="b" data-g="a-new">Cancelar edición</button>':''}</div></div>`};
const UB={inicio:'Mi desafío',clasificacion:'Clasificación',pasaporte:'Pasaporte',historia:'Historias de Instagram'};

/* ---------- Eventos ---------- */
const num=v=>v===''||v==null?null:+v;
document.addEventListener('input',e=>{const f=e.target.dataset?.gf;if(!f)return;const [a,k]=f.split('.');(G.draft[a]||(G.draft[a]={}))[k]=e.target.value;if(e.target.tagName==='SELECT')X().render()});
document.addEventListener('change',async e=>{const i=e.target;
  if(i.id==='g-photo'&&i.files[0]){G.story.photo=URL.createObjectURL(i.files[0]);G.story.url=G.story.photo;await drawStory();return}
  const up=i.dataset?.gup;if(!up||!i.files[0])return;const {sb,toast}=X();const [a,k]=up.split('.');toast('Subiendo imagen…');
  try{const f=i.files[0],ext=(f.name.split('.').pop()||'png').toLowerCase().replace(/[^a-z]/g,'')||'png',path=a+'/'+Date.now()+'.'+ext;
    const {error}=await sb.storage.from('publico').upload(path,f,{contentType:f.type,upsert:false});if(error)throw error;
    (G.draft[a]||(G.draft[a]={}))[k]=sb.storage.from('publico').getPublicUrl(path).data.publicUrl;X().render();toast('Imagen lista')}
  catch(err){console.error(err);toast('No se pudo subir la imagen.')}});

document.addEventListener('pointermove',e=>{const el=e.target.closest?.('[data-tilt]');if(!el||matchMedia('(prefers-reduced-motion: reduce)').matches)return;const r=el.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;el.style.transform=`rotateY(${x*24}deg) rotateX(${-y*24}deg)`});
document.addEventListener('pointerout',e=>{const el=e.target.closest?.('[data-tilt]');if(el&&!el.contains(e.relatedTarget))el.style.transform=''});

document.addEventListener('submit',async e=>{if(e.target.id!=='g-code')return;e.preventDefault();e.stopImmediatePropagation();const {rpc,who,toast,errMsg,render}=X(),v=$('g-code-in').value.trim();if(!v)return;
  try{const r=await rpc('usar_codigo',{...who(),p_codigo:v});toast('¡+'+r.puntos+' puntos!');$('g-code-in').value='';await G.load();render()}catch(err){toast(errMsg(err))}},true);

document.addEventListener('click',async e=>{const b=e.target.closest('[data-g]');if(!b)return;const g=b.dataset.g,id=b.dataset.id,v=b.dataset.v,{S,sb,rpc,who,toast,errMsg,render}=X();
  const confirm2=k=>{if(G.confirm===k){G.confirm=null;return true}G.confirm=k;render();setTimeout(()=>{if(G.confirm===k){G.confirm=null;render()}},5000);return false};
  const reloadAd=async(msg)=>{await G.loadAdmin();await G.load();render();if(msg)toast(msg)};
  const T=async q=>{const r=await q;if(r.error)throw r.error;return r.data};
  if(b.tagName==='BUTTON')b.disabled=true;
  try{
    if(g==='go-pass'){X().go('pass',X().passEv()?.id)}
    else if(g==='go-me'){X().go('me',X().passEv()?.id)}
    else if(g==='filtro'){G.filtro=v;render()}
    else if(g==='canje')canjeModal(+id);
    else if(g==='canje-ok'){const mod=document.querySelector('input[name=g-mod]:checked')?.value||'puntos';
      const r=await rpc('canjear',{...who(),p_premio:+id,p_modalidad:mod,p_puntos:mod==='copago'?+($('g-pts')?.value||0):null});
      modal(`<h2 class="big" style="font-size:26px">¡Canje hecho!</h2><p>Tu código</p><div class="g-code big" style="font-size:52px">${esc(r.codigo)}</div>
        <p>${r.estado==='pendiente_pago'?`Usaste ${pts(r.puntos)}. Falta pagar <b>${cop(r.cop)}</b>${r.vence_pago_at?' antes del '+fday(r.vence_pago_at):''}. El organizador te indicará cómo pagar.`:`Usaste ${pts(r.puntos)}. Muestra este código para reclamar tu premio.`}</p>
        <div class="row" style="justify-content:center"><button class="b go" data-g="close">Listo</button></div>`);await G.load();render()}
    else if(g==='close')closeModal();
    else if(g==='story'){$('modal').hidden=true;await storyModal(b.dataset.s||'all')}
    else if(g==='nophoto'){G.story.photo=null;await drawStory()}
    else if(g==='download'||g==='share'){const blob=await storyBlob(),name='desafio-x3-'+(G.story.sid||'medalla')+'.png',file=new File([blob],name,{type:'image/png'});
      if(g==='share'&&navigator.canShare&&navigator.canShare({files:[file]})){try{await navigator.share({files:[file],title:'Desafío X3'})}catch(er){if(er?.name!=='AbortError')throw er}}
      else{const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),3000);if(g==='share')toast('Imagen descargada. Súbela a tu historia desde la galería.')}}
    /* --- organizador --- */
    else if(g==='t-save'){const d=G.draft.t,ch=d.canje_hasta?d.canje_hasta+'T23:59:59-05:00':null;
      await T(sb.from('temporadas').update({nombre:d.nombre,canje_hasta:ch,valor_punto_cop:num(d.valor_punto_cop),pts_etapa:num(d.pts_etapa),pts_trilogia:num(d.pts_trilogia),pts_salida:num(d.pts_salida),pts_evidencia:num(d.pts_evidencia),horas_pago:num(d.horas_pago),marca:d.marca,logo_url:d.logo_url||null}).eq('id',G.ad.temporada.id));
      G.draft.t=null;await reloadAd('Temporada guardada')}
    else if(g==='t-close'){if(confirm2('t-close')){await rpc('admin_cerrar_temporada',{});G.draft.t=null;await reloadAd('Temporada cerrada. Puntos expirados.')}}
    else if(g==='t-new'){if(confirm2('t-new')){await rpc('admin_nueva_temporada',{p_nombre:(S.cfg?.name||'Desafío X3')+' '+new Date().getFullYear()});G.draft.t=null;await reloadAd('Nueva edición abierta')}}
    else if(g==='b-add'){const d=G.draft.b||{};if(!d.pid){toast('Elige un corredor.');b.disabled=false;return}
      const r=await rpc('admin_bono',{p_pid:d.pid,p_tipo:d.tipo||'salida_grupal',p_etapa:d.etapa||X().stages()[0]?.id||'',p_puntos:num(d.puntos),p_nota:d.nota||null});G.draft.b={tipo:d.tipo,etapa:d.etapa};await reloadAd((r.puntos>0?'+':'')+r.puntos+' puntos asignados')}
    else if(g==='m-del'){await rpc('admin_anular_mov',{p_mov:+id});await reloadAd('Bono anulado')}
    else if(g==='c-gen'){const s='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';(G.draft.c||(G.draft.c={})).codigo=Array.from(crypto.getRandomValues(new Uint8Array(6)),x=>s[x%s.length]).join('');render()}
    else if(g==='c-add'){const d=G.draft.c||{},code=String(d.codigo||'').toUpperCase().replace(/[^A-Z0-9]/g,'');if(code.length<4){toast('El código debe tener al menos 4 letras o números.');b.disabled=false;return}
      await T(sb.from('codigos_checkin').insert({codigo:code,temporada_id:G.ad.temporada.id,tipo:d.tipo||'salida_grupal',etapa:d.etapa||X().stages()[0]?.id||'',vence_at:d.vence?d.vence+'T23:59:59-05:00':null}));G.draft.c=null;await reloadAd('Código creado')}
    else if(g==='c-tog'){await T(sb.from('codigos_checkin').update({activo:v==='1'}).eq('codigo',id));await reloadAd()}
    else if(g==='s-delta'){await rpc('admin_stock',{p_premio:+id,p_delta:+v});await reloadAd()}
    else if(g==='p-edit'){const p=G.ad.premios.find(x=>x.id===+id);G.draft.p={...p};render();document.querySelector('[data-gf="p.nombre"]')?.focus()}
    else if(g==='p-new'){G.draft.p=null;render()}
    else if(g==='p-tog'){await T(sb.from('premios').update({activo:v==='1'}).eq('id',+id));await reloadAd()}
    else if(g==='p-save'){const d=G.draft.p||{};if(!String(d.nombre||'').trim()||(!num(d.puntos)&&!num(d.precio_cop))){toast('Pon nombre y puntos o precio.');b.disabled=false;return}
      const row={nombre:d.nombre.trim(),descripcion:d.descripcion||'',patrocinador:d.patrocinador||null,puntos:num(d.puntos),precio_cop:num(d.precio_cop),max_por_persona:num(d.max_por_persona)||1,imagen_url:d.imagen_url||null};
      if(d.id)await T(sb.from('premios').update(row).eq('id',d.id));else{const s=Math.max(0,num(d.stock)||0);await T(sb.from('premios').insert({...row,temporada_id:G.ad.temporada.id,stock:s,stock_inicial:s}))}
      G.draft.p=null;await reloadAd('Premio guardado')}
    else if(g==='r-act'){if(v!=='cancelar'||confirm2('r-'+id)){await rpc('admin_canje',{p_id:+id,p_accion:v});await reloadAd({pagado:'Marcado como pagado',entregado:'Marcado como entregado',cancelar:'Canje cancelado: stock y puntos devueltos'}[v])}}
    else if(g==='r-csv'){const A=G.ad,P=S.ad?.participants||[],rows=[['Código','Corredor','Cédula','Correo','Premio','Modalidad','Puntos','COP','Estado','Fecha']];
      A.canjes.forEach(c=>{const p=P.find(x=>x.id===c.participant_id)||{};rows.push([c.codigo,p.name||'',p.ced||'',p.email||'',A.premios.find(x=>x.id===c.premio_id)?.nombre||'',c.modalidad,c.puntos,c.cop,c.estado,new Date(c.created_at).toLocaleString('es-CO',{timeZone:'America/Bogota'})])});
      const csv='\ufeff'+rows.map(r=>r.map(x=>'"'+String(x).replace(/"/g,'""')+'"').join(';')).join('\r\n'),u=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=u;a.download='canjes.csv';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),2000)}
    else if(g==='a-edit'){G.draft.a={...G.ad.anuncios.find(x=>x.id===+id)};render();document.querySelector('[data-gf="a.anunciante"]')?.focus()}
    else if(g==='a-new'){G.draft.a=null;render()}
    else if(g==='a-tog'){await T(sb.from('anuncios').update({activo:v==='1'}).eq('id',+id));await reloadAd()}
    else if(g==='a-del'){if(confirm2('a-'+id)){await T(sb.from('anuncios').delete().eq('id',+id));await reloadAd('Anuncio borrado')}}
    else if(g==='a-save'){const d=G.draft.a||{};if(!String(d.anunciante||'').trim()){toast('Pon el nombre del anunciante.');b.disabled=false;return}
      if(d.enlace&&!/^https:\/\//.test(d.enlace)){toast('El enlace debe empezar por https://');b.disabled=false;return}
      const row={anunciante:d.anunciante.trim(),ubicacion:d.ubicacion||'inicio',texto:d.texto||'',enlace:d.enlace||null,imagen_url:d.imagen_url||null,desde:d.desde||null,hasta:d.hasta||null};
      if(d.id)await T(sb.from('anuncios').update(row).eq('id',d.id));else await T(sb.from('anuncios').insert(row));G.draft.a=null;await reloadAd('Anuncio guardado')}
  }catch(err){console.error(err);toast(errMsg(err))}
  if(b.isConnected&&b.tagName==='BUTTON')b.disabled=false;
});
}
