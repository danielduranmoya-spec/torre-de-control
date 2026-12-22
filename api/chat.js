// POST /api/chat → chat con la IA desde la web, con la voz del personaje elegido.
// Cuerpo JSON: { personaje, mensajes: [{ de: "yo" | "agente", texto }] } (el último es la pregunta).
import { json, privado } from "../lib/auth.js";
import { readState } from "../lib/github.js";
import { askClaude } from "../lib/claude.js";
import { personaje } from "../lib/personajes.js";
import { leerConfig } from "../lib/config.js";

export function aHistorial(mensajes) {
  const l = (Array.isArray(mensajes) ? mensajes : []).slice(-13)
    .map((m) => ({ role: m?.de === "agente" ? "assistant" : "user", content: String(m?.texto || "").trim().slice(0, 4000) }))
    .filter((m) => m.content);
  while (l.length && l[0].role !== "user") l.shift(); // la conversación empieza siempre por el usuario
  return l;
}

export async function POST(request) {
  const no = privado(request); if (no) return no;
  let b;
  try { b = await request.json(); } catch { return json({ error: "JSON no válido" }, 400); }
  const historial = aHistorial(b?.mensajes), ultimo = historial.pop();
  if (!ultimo || ultimo.role !== "user") return json({ error: "falta el mensaje" }, 400);
  try {
    const [state, config] = await Promise.all([readState(), leerConfig().catch(() => null)]);
    const texto = await askClaude(ultimo.content, state, { web: true, personaje: personaje(b?.personaje)?.id, historial, horario: config?.horario });
    return json({ ok: true, texto });
  } catch (e) {
    return json({ error: e.message }, 502);
  }
}
