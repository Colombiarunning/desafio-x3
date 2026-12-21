// Función de Supabase "wompi": firma pagos, recibe los eventos de Wompi y confirma pagos.
// Publicar con "Verify JWT" APAGADO: Wompi llama esta URL sin sesión.
// URL de eventos para el panel de Wompi: https://<proyecto>.supabase.co/functions/v1/wompi
import { createClient } from "npm:@supabase/supabase-js@2";
import { makeHandler } from "./handler.ts";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false },
});

Deno.serve(makeHandler((fn, args) => sb.rpc(fn, args), (k) => Deno.env.get(k)));
