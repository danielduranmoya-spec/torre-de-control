// GET /api/entrar?t=… → enlace de 10 minutos que manda el bot con /movil: abre la torre con la sesión iniciada.
import { enlaceValido, cookieSesion } from "../lib/auth.js";

export async function GET(request) {
  const ok = enlaceValido(new URL(request.url).searchParams.get("t") || "");
  // Si ha caducado, la torre se abre igual y pide la clave.
  return new Response(null, { status: 302, headers: { Location: "/", "Cache-Control": "no-store", "Referrer-Policy": "no-referrer", ...(ok ? { "Set-Cookie": cookieSesion() } : {}) } });
}
