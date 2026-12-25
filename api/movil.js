// Lo que usa el móvil, en una sola función (el plan Hobby de Vercel admite 12 por despliegue):
// GET /api/movil?ics=…    → misiones con fecha en formato iCalendar, para suscribirse.
// GET /api/movil?entrar=… → enlace de 10 minutos que manda el bot con /movil: abre la torre con la sesión iniciada.
// GET /api/movil          → los enlaces de suscripción (con la clave del panel).
import { json, privado, firma, safeEqual, enlaceValido, cookieSesion } from "../lib/auth.js";
import { readState } from "../lib/github.js";
import { aIcs } from "../lib/ics.js";
import { enlacesCalendario } from "../lib/movil.js";

function entrar(t) {
  // Si ha caducado, la torre se abre igual y pide la clave.
  return new Response(null, { status: 302, headers: { Location: "/", "Cache-Control": "no-store", "Referrer-Policy": "no-referrer", ...(enlaceValido(t) ? { "Set-Cookie": cookieSesion() } : {}) } });
}

async function calendario(t) {
  if (!process.env.DASHBOARD_KEY || !safeEqual(t, firma("calendario"))) return json({ error: "enlace no válido" }, 401);
  try {
    const state = await readState();
    // Si una isla falla de momento, es mejor no responder: el calendario conserva lo que tenía en vez de borrar sus fechas.
    // Un repo que ya no existe o no tiene issues (404 o 410) no cuenta: fallaría siempre.
    if (state.errors.some((e) => !/GitHub (404|410)/.test(e.error))) return json({ error: "GitHub no responde del todo; prueba más tarde" }, 503);
    return new Response(aIcs(state), { headers: { "Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": 'inline; filename="torre.ics"', "Cache-Control": "private, no-store" } });
  } catch (e) { return json({ error: e.message }, 502); }
}

export async function GET(request) {
  const url = new URL(request.url), q = url.searchParams;
  if (q.has("entrar")) return entrar(q.get("entrar"));
  if (q.has("ics")) return calendario(q.get("ics"));
  return privado(request) || json(enlacesCalendario(url.origin), 200, { "Cache-Control": "private, no-store" });
}
