// POST /api/tareas → crea una tarea o un evento desde la web como issue de GitHub en el repo de su isla.
// Cuerpo JSON: { titulo, fecha: "AAAA-MM-DD", isla?, tipo?: "tarea" | "evento" | "examen" | "entrega", hora?: "HH:MM", repetir?, nota? }
// Sin isla, va a la isla del grupo "Agenda" (un repo tuyo cuya descripción empiece por "Agenda:").
// Protegido con la misma clave que el panel (cabecera x-dashboard-key = DASHBOARD_KEY).
import { dashboardAllowed, json } from "../lib/auth.js";
import { createIssue, findIsland, listIslands, horaOf, isEvento, claseOf } from "../lib/github.js";
import { REGLAS, reglaDe, lineaRepetir, completar, pararSerie } from "../lib/repetir.js";
import { esFecha } from "../lib/fechas.js";

const TIPOS = ["evento", "examen", "entrega"], HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

export async function POST(request) {
  if (!dashboardAllowed(request)) return json({ error: "clave incorrecta" }, 401);
  let b;
  try { b = await request.json(); } catch { return json({ error: "JSON no válido" }, 400); }
  const titulo = String(b?.titulo || "").trim().slice(0, 200);
  const fecha = String(b?.fecha || "").trim();
  const tipo = TIPOS.includes(b?.tipo) ? b.tipo : "tarea";
  const repetir = b?.repetir ? String(b.repetir) : "";
  const hora = String(b?.hora || "").trim();
  const nota = String(b?.nota || "").trim().slice(0, 2000);
  if (!titulo) return json({ error: "falta el título" }, 400);
  if (repetir && !REGLAS.includes(repetir)) return json({ error: "repetición no válida" }, 400);
  if (!esFecha(fecha)) return json({ error: "la fecha debe ser AAAA-MM-DD" }, 400);
  if (hora && !HORA.test(hora)) return json({ error: "la hora debe ser HH:MM" }, 400);

  try {
    const islands = await listIslands();
    const isla = b?.isla ? findIsland(String(b.isla), islands) : islands.find((i) => i.grupo === "Agenda");
    if (!isla) return json({ error: b?.isla ? "no encuentro esa isla" : "no hay isla Agenda: elige una isla o crea un repo con descripción \"Agenda: …\"" }, 400);
    if (!isla.repos.length) return json({ error: `la isla ${isla.name} no tiene repositorio` }, 400);
    const repo = isla.repos[0];
    const body = [
      `Fecha límite: ${fecha}`,
      hora && `Hora: ${hora}`,
      `Tipo: ${tipo}`,
      repetir && lineaRepetir(repetir, fecha),
      nota && `\n${nota}`,
      `\n_Creada desde la Torre de control._`,
    ].filter(Boolean).join("\n");
    let it;
    try { it = await createIssue(repo, titulo, body, tipo === "tarea" ? [] : [tipo]); }
    catch { it = await createIssue(repo, titulo, body); } // por si la etiqueta no se puede crear
    return json({
      ok: true,
      mision: {
        key: `${repo}#${it.number}`, repo, number: it.number, title: it.title, url: it.html_url,
        due: fecha, hora: hora || null, evento: tipo === "evento" || tipo === "examen", clase: tipo, repetir: repetir || null, island: isla.name, islandId: isla.id,
      },
    }, 201);
  } catch (e) {
    return json({ error: e.message }, 502);
  }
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
