// Enlaces para el móvil: suscripción al calendario y entrada a la torre sin teclear la clave.
import { firma, nuevoEnlace } from "./auth.js";

const base = (origin) => (process.env.PUBLIC_URL || origin).replace(/\/$/, "");
export function enlacesCalendario(origin) {
  const ics = `${base(origin)}/api/movil?ics=${firma("calendario")}`, webcal = ics.replace(/^https?:/, "webcal:");
  return { ics, webcal, google: `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcal)}` };
}
export const enlaceEntrada = (origin) => `${base(origin)}/api/movil?entrar=${nuevoEnlace()}`;
