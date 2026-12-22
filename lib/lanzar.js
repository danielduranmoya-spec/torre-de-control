// Lanza un agente de Claude Code sobre un proyecto. Usa el disparador API de una rutina de claude.ai/code
// (CLAUDE_ROUTINE_URL y CLAUDE_ROUTINE_TOKEN). El encargo es una issue con la etiqueta "agente".
import { gh, createIssue, editIssue, lower } from "./github.js";

export const configurado = () => !!(process.env.CLAUDE_ROUTINE_URL && process.env.CLAUDE_ROUTINE_TOKEN);

async function disparar(text) {
  const url = new URL(process.env.CLAUDE_ROUTINE_URL.trim());
  if (url.origin !== "https://api.anthropic.com") throw new Error("CLAUDE_ROUTINE_URL debe empezar por https://api.anthropic.com/");
  const res = await fetch(url, {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.CLAUDE_ROUTINE_TOKEN.trim()}`, "anthropic-version": "2023-06-01", "anthropic-beta": "experimental-cc-routine-2026-04-01", "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
  });
  const out = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Claude no aceptó el encargo (${res.status}): ${String(out.error?.message || "sin detalle").slice(0, 200)}`);
  return /^https:\/\/claude\.ai\/\S+$/.test(out.claude_code_session_url || "") ? out.claude_code_session_url : null;
}

const sinLineas = (b) => String(b || "").split(/\r?\n/).filter((l) => !/^\s*(agente|sesi[oó]n)\s*:/i.test(l)).join("\n").trim();

// Con number, el agente trabaja en una tarea que ya existe; sin él, se crea una nueva con el encargo.
export async function lanzar({ repo, number, titulo, encargo, personaje }) {
  let it, nueva = false, antes;
  if (number) {
    it = (await gh(`/repos/${repo}/issues/${number}`)).data;
    if (it.pull_request || it.state !== "open") throw new Error("esa tarea no está abierta");
    antes = { body: it.body || "", labels: (it.labels || []).map((l) => l.name) };
  } else {
    it = await createIssue(repo, titulo, encargo, ["agente"]);
    nueva = true;
  }
  let sesion;
  try {
    sesion = await disparar([
      `Repositorio: ${repo}`,
      `Issue: #${it.number} (${it.html_url})`,
      `Título: ${it.title}`,
      `Al terminar abre una PR que diga "Closes #${it.number}".`,
      "", "Encargo:", encargo || sinLineas(it.body) || it.title,
    ].join("\n"));
  } catch (e) {
    if (nueva) await editIssue(repo, it.number, { state: "closed", state_reason: "not_planned" }).catch(() => {});
    throw e;
  }
  // El agente ya está en marcha: si falla la anotación, no se da el lanzamiento por fallido (repetirlo lanzaría otro).
  const base = nueva ? it.body : antes.body;
  const body = [`Agente: ${personaje}`, sesion && `Sesión: ${sesion}`, "", sinLineas(base)].filter((l) => l !== null).join("\n");
  const labels = [...new Set([...(antes ? antes.labels : lower(it.labels || [])), "agente"])];
  let anotada = true;
  await editIssue(repo, it.number, { body, labels }).catch(() => { anotada = false; });
  return { number: it.number, title: it.title, url: it.html_url, sesion, nueva, anotada };
}
