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

export function makeHandler(rpc: Rpc, rawEnv: Env, fetchFn: typeof fetch = fetch) {
  // Los valores se limpian: al pegarlos suelen llevar espacios, saltos de línea o comillas
  const env: Env = (k) => { const v = rawEnv(k); return v == null ? v : v.trim().replace(/^["']|["']$/g, "").trim(); };
  const PUB = env("WOMPI_PUBLIC_KEY") || "";
  const MODO = PUB.startsWith("pub_prod_") ? "prod" : "test";
  const API = PUB.startsWith("pub_prod_") ? "https://production.wompi.co/v1" : "https://sandbox.wompi.co/v1";

  return async (req: Request): Promise<Response> => {
    if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
    if (req.method !== "POST") return json({ error: "metodo" }, 405);
    let body: any;
    try { body = await req.json(); } catch { return json({ error: "json" }, 400); }

    // Diagnóstico: modo (prod/test) y si cada secreto es del mismo ambiente. No devuelve ningún secreto.
    if (body?.accion === "modo") return json({ modo: MODO, integ_ok: (env("WOMPI_INTEGRITY_SECRET") || "").startsWith(`${MODO}_integrity_`), events_ok: (env("WOMPI_EVENTS_SECRET") || "").startsWith(`${MODO}_events_`), priv_ok: (env("WOMPI_PRIVATE_KEY") || "").startsWith(`prv_${MODO}_`) });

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
      if (data?.gratis) return json({ gratis: true, codigo: data.codigo });  // el código cubre el 100%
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
      return json(data);
    }

    return json({ error: "accion" }, 400);
  };
}
