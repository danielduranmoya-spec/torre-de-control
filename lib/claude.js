// Conversación con Claude para el bot de Telegram y el chat de la web.
import Anthropic from "@anthropic-ai/sdk";
import { personaje } from "./personajes.js";

let client; // se crea al primer uso: sin ANTHROPIC_API_KEY el bot funciona igual, solo sin chat

const QUIEN = `Eres "Atalaya", el operador de la torre de control de los proyectos de Daniel.
Hablas en español, con frases cortas y claras, y un ligero tono de operador nocturno (sin exagerar).`;
const quienEs = (p) => `Eres ${p.name}, uno de los agentes de la torre de control de los proyectos de Daniel, un panel con estética de videojuego.
Tu personalidad: ${p.voz}. Hablas en español, con frases cortas y claras. El personaje da el tono, pero los datos van primero y siempre son exactos.`;
const TELEGRAM = `Respondes por Telegram: usa como mucho 8 líneas, sin tablas, y solo estas etiquetas HTML si hacen falta: <b>, <i>, <a href="...">, <code>.
Si el usuario quiere crear o cerrar una tarea, recuérdale los comandos /nueva isla título [@AAAA-MM-DD] y /hecha isla número, y /calendario para las fechas.`;
const WEB = `Respondes en el chat de la web: texto plano sin HTML ni Markdown, como mucho 8 líneas.
Si el usuario quiere crear una tarea, recuérdale el botón ＋ de Misiones; para completarla, el botón ✓ de cada tarea; para encargar trabajo a un agente, el botón 🤖 del mapa.`;
const DATOS = `Tienes el estado real de sus proyectos (islas, cada una con sus repositorios de GitHub), tareas (issues), agentes (PRs y workflows) y trabajos terminados en los últimos 7 días, y las fechas límite de las tareas. La fecha de hoy va en "hoy".
Basa tus respuestas solo en ese estado; si algo no está ahí, dilo.`;

function compactState(state) {
  return state.islands.map((i) => ({
    isla: i.name,
    pendientes: i.tasks.slice(0, 25).map((t) => `${i.repos.length > 1 ? t.repoName : ""}#${t.number} ${t.title}${t.blocked ? " [BLOQUEADA]" : t.doing ? " [en curso]" : ""}${t.clase && t.clase !== "tarea" ? ` [${t.clase}]` : ""}${t.due ? ` [vence ${t.due}${t.hora ? " " + t.hora : ""}]` : ""}`),
    agentes: i.agents.map((a) => `${a.kind === "pr" ? "PR #" + a.number : a.kind === "hilo" ? "agente lanzado en #" + a.number : "workflow"} ${a.title} (${a.by || "?"})`),
    hechas7d: i.done.slice(0, 15).map((d) => `#${d.number} ${d.title}`),
  }));
}

const texto = (r) => r.content.filter((b) => b.type === "text").map((b) => b.text).join("\n").trim();
function crear(system, messages, max_tokens = 2000, opts) {
  client ??= new Anthropic();
  return client.beta.messages.create({
    model: process.env.CLAUDE_MODEL || "claude-opus-5-5",
    max_tokens,
    system,
    output_config: { effort: "low" },
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    messages,
  }, opts);
}

// Saludo y cierre del resumen diario con la voz del personaje. Devuelve null si no hay clave o algo falla:
// el resumen sale igual con las frases fijas de lib/personajes.js.
export async function vozDelDia(p, datos) {
  if (!process.env.ANTHROPIC_API_KEY) return null;
  try {
    const r = await crear(`${quienEs(p)}\nEscribes el saludo y la despedida del resumen de la mañana. La lista de tareas va aparte: no la repitas ni inventes datos.\nResponde con dos líneas de texto plano, de menos de 160 caracteres cada una: la primera es el saludo y la segunda la despedida.`,
      [{ role: "user", content: `<datos>${JSON.stringify(datos)}</datos>` }], 1000, { timeout: 20000, maxRetries: 0 });
    const l = r.stop_reason === "end_turn" ? texto(r).split("\n").map((x) => x.trim()).filter(Boolean) : [];
    return l.length === 2 ? { saludo: l[0].slice(0, 300), cierre: l[1].slice(0, 300) } : null;
  } catch (e) { console.error("voz del día:", e.message); return null; }
}

// opts: { replyTo } en Telegram; { personaje, historial, web } en la web.
export async function askClaude(question, state, { replyTo, personaje: pid, historial = [], web = false, horario } = {}) {
  if (!process.env.ANTHROPIC_API_KEY) return web ? "El chat con IA está apagado: falta la variable ANTHROPIC_API_KEY en Vercel." : "El chat con IA está apagado (falta ANTHROPIC_API_KEY). Los comandos y los avisos funcionan igual: escribe /start para verlos.";
  const context = JSON.stringify({ hoy: new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Madrid" }), generado: state.generatedAt, totales: state.totals, horario, islas: compactState(state) });
  const content = [
    `<estado>${context}</estado>`,
    replyTo ? `<mensaje_anterior_del_bot>${replyTo}</mensaje_anterior_del_bot>` : "",
    question,
  ]
    .filter(Boolean)
    .join("\n\n");

  const p = pid ? personaje(pid) : null;
  const response = await crear(`${p ? quienEs(p) : QUIEN}\n${web ? WEB : TELEGRAM}\n${DATOS}`, [...historial, { role: "user", content }]);

  if (response.stop_reason === "refusal") return "No puedo ayudarte con eso.";
  return texto(response);
}
