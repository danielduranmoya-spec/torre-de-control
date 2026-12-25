// POST /api/tareas → crea una tarea o un evento desde la web como issue de GitHub en el repo de su isla.
// Cuerpo JSON: { titulo, fecha: "AAAA-MM-DD", isla?, tipo?: "tarea" | "evento" | "examen" | "entrega", hora?: "HH:MM", repetir?, nota? }
// Sin isla, va a la isla del grupo "Agenda" (un repo tuyo cuya descripción empiece por "Agenda:").
// Protegido con la misma clave que el panel (cabecera x-dashboard-key = DASHBOARD_KEY).
import { dashboardAllowed, json } from "../lib/auth.js";
import { listIslands, horaOf, isEvento, claseOf } from "../lib/github.js";
import { reglaDe, completar, pararSerie } from "../lib/repetir.js";
import { crearMision } from "../lib/misiones.js";

export async function POST(request) {
  if (!dashboardAllowed(request)) return json({ error: "clave incorrecta" }, 401);
  let b;
  try { b = await request.json(); } catch { return json({ error: "JSON no válido" }, 400); }
  try { return json({ ok: true, mision: await crearMision(b) }, 201); }
  catch (e) { return json({ error: e.message }, e.entrada ? 400 : 502); }
}

// PATCH /api/tareas → marca una tarea como completada (cierra su issue) sin salir de la web.
// Si es recurrente, crea la siguiente y la devuelve en "siguiente". Con accion: "parar" deja de repetirse.
// Cuerpo JSON: { repo: "dueño/repo", number, accion? }. Solo vale para repos que son islas de la torre.
export async function PATCH(request) {
  if (!dashboardAllowed(request)) return json({ error: "clave incorrecta" }, 401);
  let b;
  try { b = await request.json(); } catch { return json({ error: "JSON no válido" }, 400); }
  const repo = String(b?.repo || "").trim(), number = Number(b?.number);
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo) || !Number.isInteger(number) || number < 1) return json({ error: "faltan repo y número" }, 400);
  try {
    const islands = await listIslands();
    const isla = islands.find((i) => i.repos.some((r) => r.toLowerCase() === repo.toLowerCase()));
    if (!isla) return json({ error: "ese repo no es una isla de la torre" }, 403);
    if (b?.accion === "parar") { await pararSerie(repo, number); return json({ ok: true }); }
    const { issue: it, siguiente } = await completar(repo, number);
    const s = siguiente?.issue;
    return json({ ok: true, siguiente: s ? {
      key: `${repo}#${s.number}`, repo, number: s.number, title: s.title, url: s.html_url, due: siguiente.fecha, hora: horaOf(s), evento: isEvento(s),
      clase: claseOf(s, isla.grupo === "Asignaturas"), repetir: reglaDe(s.body), island: isla.name, islandId: isla.id,
    } : null, tarea: { key: `${repo}#${number}`, repo, number, title: it.title, url: it.html_url, island: isla.name, islandId: isla.id, closedAt: it.closed_at } });
  } catch (e) {
    return json({ error: e.message }, 502);
  }
}
