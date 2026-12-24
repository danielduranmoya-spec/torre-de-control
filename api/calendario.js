// GET /api/calendario?t=… → misiones con fecha en formato iCalendar, para suscribirse desde el móvil.
// GET /api/calendario?enlace=1 (con la clave del panel) → los enlaces de suscripción.
import { json, privado, firma, safeEqual } from "../lib/auth.js";
import { readState } from "../lib/github.js";
import { aIcs } from "../lib/ics.js";
import { enlacesCalendario } from "../lib/movil.js";

export async function GET(request) {
  const url = new URL(request.url);
  if (url.searchParams.has("enlace")) return privado(request) || json(enlacesCalendario(url.origin), 200, { "Cache-Control": "private, no-store" });
  if (!process.env.DASHBOARD_KEY || !safeEqual(url.searchParams.get("t") || "", firma("calendario"))) return json({ error: "enlace no válido" }, 401);
  try {
    const state = await readState();
    // Si una isla falla de momento, es mejor no responder: el calendario conserva lo que tenía en vez de borrar sus fechas.
    // Un repo que ya no existe o no tiene issues (404 o 410) no cuenta: fallaría siempre.
    if (state.errors.some((e) => !/GitHub (404|410)/.test(e.error))) return json({ error: "GitHub no responde del todo; prueba más tarde" }, 503);
    return new Response(aIcs(state), { headers: { "Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": 'inline; filename="torre.ics"', "Cache-Control": "private, no-store" } });
  } catch (e) { return json({ error: e.message }, 502); }
}
