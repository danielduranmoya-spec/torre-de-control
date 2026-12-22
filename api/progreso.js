// GET /api/progreso → puntos, racha, niveles, línea de tiempo de 30 días y resumen semanal.
import { dashboardAllowed, json } from "../lib/auth.js";
import { leerProgreso } from "../lib/progreso.js";

export async function GET(request) {
  if (!dashboardAllowed(request)) return json({ error: "clave incorrecta" }, 401);
  try { return json(await leerProgreso(), 200, { "Cache-Control": "private, no-store" }); }
  catch (e) { return json({ error: e.message }, 500); }
}
