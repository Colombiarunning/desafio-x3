/* Estadísticas de visitas con Google Analytics (el ID está en config.js, medicionId).
   - Nada se carga ni se envía hasta que la persona toca "Aceptar".
   - La dirección que se envía se arma aquí (evento, sección y etiquetas utm_). Nunca sale la dirección real,
     porque puede llevar accesos personales (#acceso=...) o datos del pago.
   - No se mide el panel Organizar ni a quien entró como organizador. */
{
const ID=(window.X3_CONFIG||{}).medicionId||'';
const KEY='x3-cookies',KPAGO='x3-medir-pago';
const get=k=>{try{return JSON.parse(localStorage.getItem(k))}catch{return null}};
const set=(k,v)=>{try{v==null?localStorage.removeItem(k):localStorage.setItem(k,JSON.stringify(v))}catch{}};
/* Se leen al abrir, antes de que app.js limpie la dirección */
const UTM=[...new URLSearchParams(location.search)].filter(([k])=>/^utm_(source|medium|campaign|content|term|id)$/.test(k));
const REF=(()=>{try{const u=new URL(document.referrer);return u.host===location.host||/(^|\.)wompi\.co$/.test(u.host)?'':u.origin+'/'}catch{return''}})();
let resp=get(KEY),activo=false,ultima='',S=null,ayuda=null,tocados=new Set();
function gtag(){window.dataLayer.push(arguments)}

function activar(){if(activo)return;activo=true;window['ga-disable-'+ID]=false;
  if(window.dataLayer)return;
  window.dataLayer=[];
  gtag('consent','default',{analytics_storage:'granted',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
  /* Con "set" y no solo en "config": la etiqueta de Google se configura sola y descarta las opciones de "config",
     y entonces manda una visita de más, sin las etiquetas utm_ */
  gtag('set',{page_location:location.origin+'/',page_referrer:REF,send_page_view:false,allow_google_signals:false,allow_ad_personalization_signals:false});
  gtag('js',new Date());
  gtag('config',ID,{send_page_view:false});
  const s=document.createElement('script');s.async=true;s.src='https://www.googletagmanager.com/gtag/js?id='+encodeURIComponent(ID);document.head.append(s)}
function desactivar(){activo=false;window['ga-disable-'+ID]=true;set(KPAGO,null);
  document.cookie.split(';').map(c=>c.split('=')[0].trim()).filter(n=>/^_ga(_|$)/.test(n)).forEach(n=>{
    for(const d of ['','; domain='+location.hostname,'; domain=.'+location.hostname.replace(/^www\./,'')])document.cookie=n+'=; path=/; max-age=0'+d})}

const mide=()=>activo&&S&&S.loaded&&!S.admin&&S.tab!=='admin';
const item=e=>({item_id:e.id,item_name:e.name,quantity:1});
function vista(){
  const ruta=S.tab==='home'?'/':S.tab==='pass'?'/pasaporte':'/'+S.ev+(S.tab==='rank'?'/clasificacion':'');
  if(ruta===ultima)return;
  const primera=!ultima;ultima=ruta;
  const url=location.origin+ruta;
  gtag('set',{page_location:url,page_title:document.title});
  gtag('event','page_view',{page_title:document.title,page_location:url+(primera&&UTM.length?'?'+new URLSearchParams(UTM):''),page_referrer:primera?REF:''})}
/* El pago se confirma a veces mucho después (PSE, Nequi): se recuerda en este navegador y se cuenta una sola vez */
function pagos(){const p=get(KPAGO);if(!p||!S.me)return;let cambio=false;
  for(const ev in p){const e=ayuda.evById(ev);if(!e||!ayuda.joined(S.me.id,ev))continue;
    gtag('event','purchase',{transaction_id:p[ev].ref,currency:'COP',value:p[ev].valor,items:[{...item(e),price:p[ev].valor}]});delete p[ev];cambio=true}
  if(cambio)set(KPAGO,Object.keys(p).length?p:null)}

window.X3M={
  /* La llama app.js cada vez que dibuja la página */
  pagina(estado,fns){S=estado;ayuda=fns;aviso();if(!mide())return;vista();pagos()},
  pago(ev,f){if(!mide())return;const e=ayuda.evById(ev);if(!e)return;const valor=f.amountInCents/100;
    set(KPAGO,{...(get(KPAGO)||{}),[ev]:{ref:f.reference,valor}});
    gtag('event','begin_checkout',{currency:'COP',value:valor,items:[{...item(e),price:valor}]})},
  gratis(ev){if(mide())gtag('event','inscripcion_gratis',{evento:ev})}
};
document.addEventListener('input',e=>{const f=e.target.closest?.('#rapido,#reg');if(!f||!mide())return;const ev=S.ev||'cuenta';
  if(tocados.has(ev))return;tocados.add(ev);gtag('event','inscripcion_iniciada',{evento:ev})});

/* ---------- Aviso de cookies ---------- */
const caja=document.getElementById('cookies');
function aviso(abrir){if(!ID)return;caja.hidden=!(abrir||resp==null&&S&&S.loaded&&!S.admin&&S.tab!=='admin')}
if(ID){
  if(resp==='si')activar();
  caja.addEventListener('click',e=>{const v=e.target.closest('[data-cookies]')?.dataset.cookies;if(!v)return;
    resp=v;set(KEY,v);caja.hidden=true;
    if(v==='si'){activar();if(mide()){vista();pagos()}}else desactivar()});
  const l=document.getElementById('cookies-link');l.hidden=false;l.addEventListener('click',e=>{e.preventDefault();aviso(true);caja.querySelector('button').focus()});
}
}
