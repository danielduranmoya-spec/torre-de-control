// GET y PUT /api/horario → horario semanal de clases: { horario: [{ isla, nombre, dia, inicio, fin, aula }], pausaHasta }.
import { dashboardAllowed, json } from "../lib/auth.js";
import { leerConfig, guardarConfig, validar } from "../lib/config.js";

export async function GET(request) {
  if (!dashboardAllowed(request)) return json({ error: "clave incorrecta" }, 401);
  try { return json(await leerConfig(), 200, { "Cache-Control": "private, no-store" }); }
  catch (e) { return json({ error: e.message }, 500); }
}
export async function PUT(request) {
  if (!dashboardAllowed(request)) return json({ error: "clave incorrecta" }, 401);
  let c;
  try { c = validar(await request.json()); } catch (e) { return json({ error: e.message }, 400); }
  try { return json(await guardarConfig(c)); }
  catch (e) { return json({ error: e.message }, 502); }
}
