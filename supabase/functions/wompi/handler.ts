// Lógica de pagos con Wompi. La usa index.ts; está aparte para poder probarla.
// Secretos (Supabase > Edge Functions > Secrets):
//   WOMPI_PUBLIC_KEY        pub_test_... (pruebas) o pub_prod_... (real)
//   WOMPI_INTEGRITY_SECRET  "Integridad" en el panel de Wompi > Desarrolladores
//   WOMPI_EVENTS_SECRET     "Eventos" en el panel de Wompi > Desarrolladores
//   WOMPI_PRIVATE_KEY       opcional: prv_test_... / prv_prod_..., para confirmar al volver del pago sin esperar el evento

export type Rpc = (fn: string, args: Record<string, unknown>) => Promise<{ data: any; error: any }>;
export type Env = (k: string) => string | undefined;

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

export async function sha256(s: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

const pick = (obj: any, path: string) => path.split(".").reduce((o, k) => (o == null ? undefined : o[k]), obj);
const errCode = (e: any) => String(e?.message || e || "error").match(/[a-z_]{4,}/)?.[0] || "error";

const escHtml = (v: unknown) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const pesos = (n: unknown) => "$ " + Number(n || 0).toLocaleString("es-CO");

const medalAbs = (u: unknown, site: string) => !u ? "" : String(u).startsWith("http") ? String(u) : `${site}/${String(u).replace(/^\//, "")}`;
// Muchos correos (Outlook, por ejemplo) pintan de negro la transparencia. Por eso cada medalla tiene
// una copia con fondo blanco: medalla.webp -> medalla-correo.jpg (la página la crea al subir la imagen).
export const medalCorreo = (u: string) => u.replace(/\.(webp|png|jpe?g)$/i, "-correo.jpg");

// Correo de confirmación de inscripción (HTML sencillo, se ve bien en celular)
export function correoHtml(d: any, site: string) {
  const link = `${site}/#acceso=${d.id}.${d.secret}&ev=${encodeURIComponent(d.event_id)}`;
  const medal = medalAbs(d.medal_url, site);
  const envio = d.direccion ? `<p style="margin:0 0 6px"><b>Envío de ${escHtml(d.envio_texto || "tu premio")}:</b> ${escHtml(d.direccion)}, ${escHtml(d.ciudad)}.</p>` : "";
  const html = `<!doctype html><html><body style="margin:0;background:#f4f6fb;font-family:Archivo,Arial,Helvetica,sans-serif;color:#0b1433">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border-radius:8px;overflow:hidden">
<tr><td bgcolor="#0b1433" style="background:#0b1433;color:#fff;padding:14px 20px;font-weight:bold;font-size:20px"><img src="${site}/marca/logo-correo.png" alt="COLOMBIA RUNNING" width="200" style="display:block;width:200px;height:auto"></td></tr>
<tr><td style="padding:28px 24px 8px">
${medal ? `<img src="${escHtml(medal)}" alt="Medalla" width="140" style="display:block;margin:0 auto 16px;width:140px;height:auto">` : ""}
<h1 style="font-size:26px;margin:0 0 8px">¡Estás inscrito, ${escHtml(String(d.name || "").split(/\s+/)[0])}!</h1>
<p style="margin:0 0 16px;font-size:16px;line-height:1.5">Tu inscripción a <b>${escHtml(d.event_name)}</b> quedó confirmada.</p>
<p style="margin:0 0 6px"><b>Usuario:</b> tu cédula ${escHtml(d.ced)}</p>
${d.monto ? `<p style="margin:0 0 6px"><b>Valor pagado:</b> ${pesos(d.monto)}${d.referencia ? ` · Ref. ${escHtml(d.referencia)}` : ""}</p>` : ""}
${envio}
<p style="margin:16px 0;font-size:16px;line-height:1.5">${d.modalidad === "virtual" ? "Es un reto virtual: el día del reto abre este enlace en tu celular, toca <b>Iniciar etapa</b> y sal a correr. Al terminar toca <b>Detener y guardar</b>." : "Con este enlace entras a tu inscripción desde cualquier celular."}</p>
<p style="text-align:center;margin:24px 0"><a href="${escHtml(link)}" style="background:#ffc800;color:#0b1433;text-decoration:none;font-weight:bold;padding:14px 26px;border-radius:4px;display:inline-block">Entrar a mi reto</a></p>
<p style="margin:0 0 16px;font-size:14px;color:#4f5a7c">Desde ahí también puedes crear tu contraseña para entrar con tu cédula en cualquier celular. No compartas este enlace: es tu acceso personal.</p>
</td></tr>
<tr><td style="padding:16px 24px;background:#edf0f8;font-size:13px;color:#4f5a7c">¿Dudas? Escríbenos por WhatsApp al 320 893 4430 o en Instagram @colombiarunningofc.</td></tr>
</table></td></tr></table></body></html>`;
  return { asunto: `Inscripción confirmada: ${d.event_name}`, html, link };
}

export function makeHandler(rpc: Rpc, rawEnv: Env, fetchFn: typeof fetch = fetch) {
  // Los valores se limpian: al pegarlos suelen llevar espacios, saltos de línea o comillas
  const env: Env = (k) => { const v = rawEnv(k); return v == null ? v : v.trim().replace(/^["']|["']$/g, "").trim(); };
  const PUB = env("WOMPI_PUBLIC_KEY") || "";
  const MODO = PUB.startsWith("pub_prod_") ? "prod" : "test";
  const API = PUB.startsWith("pub_prod_") ? "https://production.wompi.co/v1" : "https://sandbox.wompi.co/v1";
  const SITE = (env("SITE_URL") || "https://colombiarunning.com").replace(/\/+$/, "");

  // Envía el correo de confirmación una sola vez por inscripción. Nunca hace fallar el pago.
  const confirmar = async (args: { p_ref?: string; p_pid?: string; p_event?: string }) => {
    const key = env("RESEND_API_KEY");
    if (!key) return;
    try {
      const { data: d, error } = await rpc("correo_reclamar", { p_ref: args.p_ref ?? null, p_pid: args.p_pid ?? null, p_event: args.p_event ?? null });
      if (error || !d?.email) return;
      const m = medalCorreo(medalAbs(d.medal_url, SITE));
      if (m) { try { if ((await fetchFn(m, { method: "HEAD", signal: AbortSignal.timeout(4000) })).ok) d.medal_url = m; } catch (_) { /* se usa la original */ } }
      const c = correoHtml(d, SITE);
      const r = await fetchFn("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from: env("CORREO_REMITENTE") || "Colombia Running <inscripciones@colombiarunning.com>", to: [d.email], subject: c.asunto, html: c.html }),
      });
      if (!r.ok) { console.error("correo", r.status, await r.text()); await rpc("correo_liberar", { p_pid: d.id, p_event: d.event_id }); }
    } catch (e) { console.error("correo", e); }
  };

  return async (req: Request): Promise<Response> => {
    if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
    if (req.method !== "POST") return json({ error: "metodo" }, 405);
    let body: any;
    try { body = await req.json(); } catch { return json({ error: "json" }, 400); }

    // Diagnóstico: modo (prod/test) y si cada secreto es del mismo ambiente. No devuelve ningún secreto.
    if (body?.accion === "modo") return json({ modo: MODO, integ_ok: (env("WOMPI_INTEGRITY_SECRET") || "").startsWith(`${MODO}_integrity_`), events_ok: (env("WOMPI_EVENTS_SECRET") || "").startsWith(`${MODO}_events_`), priv_ok: (env("WOMPI_PRIVATE_KEY") || "").startsWith(`prv_${MODO}_`), correo_ok: !!env("RESEND_API_KEY") });

    // 1) Evento de Wompi (webhook). Se valida la firma con el secreto de eventos.
    if (body && body.event && body.signature) {
      const secret = env("WOMPI_EVENTS_SECRET");
      if (!secret) return json({ ok: false, motivo: "sin_secreto_eventos" }, 500); // Wompi reintentará
      const props: string[] = body.signature.properties || [];
      const chain = props.map((p) => String(pick(body.data, p) ?? "")).join("") + String(body.timestamp ?? "") + secret;
      const sum = await sha256(chain);
      const recibido = String(req.headers.get("x-event-checksum") || body.signature.checksum || "").toLowerCase();
      if (sum !== recibido) return json({ ok: false, motivo: "firma_invalida" }); // se ignora (200 para que no reintente)
      if (body.event !== "transaction.updated" || !body.data?.transaction) return json({ ok: true, ignorado: body.event });
      const { data, error } = await rpc("pago_registrar", { p_tx: body.data.transaction });
      if (error) return json({ ok: false, motivo: errCode(error) }, 500);
      if (data?.estado === "APPROVED") await confirmar({ p_ref: String(body.data.transaction.reference || "") });
      return json(data);
    }

    // 2) La página pide la firma para abrir el widget
    if (body?.accion === "firmar") {
      const integ = env("WOMPI_INTEGRITY_SECRET");
      if (!PUB || !integ) return json({ error: "pagos_no_configurados" }, 503);
      // La llave pública y el secreto de integridad deben ser del mismo ambiente (pruebas o producción)
      if (/^(test|prod)_integrity_/.test(integ) && !integ.startsWith(`${MODO}_integrity_`)) {
        return json({ error: "llaves_de_distinto_ambiente" }, 503);
      }
      const args: Record<string, unknown> = { p_id: body.p_id, p_secret: body.p_secret, p_event: body.p_event };
      if (typeof body.p_codigo === "string" && body.p_codigo.trim()) args.p_codigo = body.p_codigo.trim().slice(0, 40);
      const { data, error } = await rpc("pago_crear", args);
      if (error) return json({ error: errCode(error) }, 400);
      if (data?.gratis) { await confirmar({ p_pid: body.p_id, p_event: body.p_event }); return json({ gratis: true, codigo: data.codigo }); }  // el código cubre el 100%
      const firma = await sha256(`${data.reference}${data.amount_in_cents}${data.currency}${integ}`);
      return json({
        publicKey: PUB, reference: data.reference, amountInCents: data.amount_in_cents, currency: data.currency,
        integrity: firma, sandbox: !PUB.startsWith("pub_prod_"),
        customer: { name: data.name, email: data.email, ced: data.ced, cel: data.cel },
      });
    }

    // 3) Al volver del widget: consulta la transacción en Wompi (si hay llave privada) y responde el estado
    if (body?.accion === "verificar") {
      const priv = env("WOMPI_PRIVATE_KEY");
      if (priv && typeof body.tx_id === "string" && /^[A-Za-z0-9_-]{4,80}$/.test(body.tx_id)) {
        try {
          const r = await fetchFn(`${API}/transactions/${body.tx_id}`, { headers: { Authorization: `Bearer ${priv}` } });
          if (r.ok) { const t = await r.json(); if (t?.data) await rpc("pago_registrar", { p_tx: t.data }); }
        } catch (_) { /* si falla, se espera el evento de Wompi */ }
      }
      let { data, error } = await rpc("pago_estado", { p_id: body.p_id, p_secret: body.p_secret, p_event: body.p_event });
      if (error) return json({ error: errCode(error) }, 400);
      // Sin id de transacción (la persona cerró la ventana o volvió más tarde): buscar por referencia
      const ref = data?.ultimo?.reference;
      if (priv && !data?.pagada && typeof ref === "string" && /^[A-Za-z0-9_-]{4,80}$/.test(ref)) {
        try {
          const r = await fetchFn(`${API}/transactions?reference=${encodeURIComponent(ref)}`, { headers: { Authorization: `Bearer ${priv}` } });
          if (r.ok) {
            const t = await r.json();
            for (const tx of Array.isArray(t?.data) ? t.data : []) await rpc("pago_registrar", { p_tx: tx });
            ({ data, error } = await rpc("pago_estado", { p_id: body.p_id, p_secret: body.p_secret, p_event: body.p_event }));
            if (error) return json({ error: errCode(error) }, 400);
          }
        } catch (_) { /* se espera el evento de Wompi */ }
      }
      if (data?.pagada) await confirmar({ p_pid: body.p_id, p_event: body.p_event });
      return json(data);
    }

    return json({ error: "accion" }, 400);
  };
}
