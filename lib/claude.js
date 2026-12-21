// Conversación con Claude para el bot de Telegram.
import Anthropic from "@anthropic-ai/sdk";

let client; // se crea al primer uso: sin ANTHROPIC_API_KEY el bot funciona igual, solo sin chat

const SYSTEM = `Eres "Atalaya", el operador de la torre de control de los proyectos de Daniel.
Hablas en español, con frases cortas y claras, y un ligero tono de operador nocturno (sin exagerar).
Respondes por Telegram: usa como mucho 8 líneas, sin tablas, y solo estas etiquetas HTML si hacen falta: <b>, <i>, <a href="...">, <code>.
Tienes el estado real de sus proyectos (islas, cada una con sus repositorios de GitHub), tareas (issues), agentes (PRs y workflows) y trabajos terminados en los últimos 7 días, y las fechas límite de las tareas. La fecha de hoy va en "hoy".
Basa tus respuestas solo en ese estado; si algo no está ahí, dilo.
Si el usuario quiere crear o cerrar una tarea, recuérdale los comandos /nueva isla título [@AAAA-MM-DD] y /hecha isla número, y /calendario para las fechas.`;

function compactState(state) {
  return state.islands.map((i) => ({
    isla: i.name,
    pendientes: i.tasks.slice(0, 25).map((t) => `${i.repos.length > 1 ? t.repoName : ""}#${t.number} ${t.title}${t.blocked ? " [BLOQUEADA]" : t.doing ? " [en curso]" : ""}${t.due ? ` [vence ${t.due}]` : ""}`),
    agentes: i.agents.map((a) => `${a.kind === "pr" ? "PR #" + a.number : "workflow"} ${a.title} (${a.by || "?"})`),
    hechas7d: i.done.slice(0, 15).map((d) => `#${d.number} ${d.title}`),
  }));
}

export async function askClaude(question, state, replyTo) {
  if (!process.env.ANTHROPIC_API_KEY) return "El chat con IA está apagado (falta ANTHROPIC_API_KEY). Los comandos y los avisos funcionan igual: escribe /start para verlos.";
  client ??= new Anthropic();
  const context = JSON.stringify({ hoy: new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Madrid" }), generado: state.generatedAt, totales: state.totals, islas: compactState(state) });
  const content = [
    `<estado>${context}</estado>`,
    replyTo ? `<mensaje_anterior_del_bot>${replyTo}</mensaje_anterior_del_bot>` : "",
    question,
  ]
    .filter(Boolean)
    .join("\n\n");

  const response = await client.beta.messages.create({
    model: process.env.CLAUDE_MODEL || "claude-opus-5-5",
    max_tokens: 2000,
    system: SYSTEM,
    output_config: { effort: "low" },
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    messages: [{ role: "user", content }],
  });

  if (response.stop_reason === "refusal") return "No puedo ayudarte con eso.";
  return response.content
    .filter((b) => b.type === "text")
    .map((b) => b.text)
    .join("\n")
    .trim();
}
