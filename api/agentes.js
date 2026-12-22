// POST /api/agentes → lanza un agente de Claude Code sobre el repo de una isla.
// Cuerpo JSON: { isla, personaje, number? } sobre una tarea existente, o { isla, personaje, titulo, encargo } para una nueva.
import { json, privado } from "../lib/auth.js";
import { findIsland, listIslands } from "../lib/github.js";
import { personaje, deIsla } from "../lib/personajes.js";
import { configurado, lanzar } from "../lib/lanzar.js";

export async function POST(request) {
  const no = privado(request); if (no) return no;
  if (!configurado()) return json({ error: "Falta conectar Claude Code: crea la rutina y pon CLAUDE_ROUTINE_URL y CLAUDE_ROUTINE_TOKEN en Vercel (pasos en el README).", falta: "rutina" }, 501);
  let b;
  try { b = await request.json(); } catch { return json({ error: "JSON no válido" }, 400); }
  const titulo = String(b?.titulo || "").trim().slice(0, 200), encargo = String(b?.encargo || "").trim().slice(0, 8000);
  const number = b?.number ? Number(b.number) : null;
  if (number !== null && (!Number.isInteger(number) || number < 1)) return json({ error: "número de tarea no válido" }, 400);
  if (!number && !titulo) return json({ error: "falta el título del encargo" }, 400);
  try {
    const isla = findIsland(String(b?.isla || ""), await listIslands());
    if (!isla?.repos.length) return json({ error: "no encuentro esa isla o no tiene repositorio" }, 400);
    const repo = b?.repo ? isla.repos.find((r) => r === b.repo) : isla.repos[0];
    if (!repo) return json({ error: "ese repo no es de la isla" }, 400);
    const p = personaje(b?.personaje) || deIsla(isla.id);
    const r = await lanzar({ repo, number, titulo, encargo, personaje: p.name });
    return json({ ok: true, agente: { ...r, repo, key: `${repo}#${r.number}`, personaje: p.name, island: isla.name, islandId: isla.id } }, 201);
  } catch (e) {
    return json({ error: e.message }, 502);
  }
}
