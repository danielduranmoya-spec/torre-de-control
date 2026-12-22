// POST /api/github-webhook → GitHub avisa de cada cambio y aquí decidimos qué llega a Telegram.
// Por defecto solo avisa de tareas terminadas y de bloqueos (NOTIFY_NEW_TASKS=true añade las nuevas).
import { verifyGithubSignature, json } from "../lib/auth.js";
import { send, esc } from "../lib/telegram.js";
import { gh, isBlocked, esSistema, linkedIssues, lower } from "../lib/github.js";
import { recrear } from "../lib/repetir.js";
import { fecha } from "../lib/agenda.js";

const link = (url, text) => `<a href="${esc(url)}">${esc(text)}</a>`;

async function messageFor(event, p) {
  const repo = p.repository?.name || "?";
  const isla = `<b>Isla ${esc(repo)}</b>`;

  if (event === "issues") {
    const i = p.issue;
    if (esSistema(i)) return null;
    const label = (p.label?.name || "").toLowerCase();
    if (p.action === "closed" && i.state_reason !== "not_planned") {
      const s = await recrear(p.repository.full_name, i).catch((e) => { console.error("repetir:", e.message); return null; });
      return `✅ ${isla} · tarea terminada\n${link(i.html_url, `#${i.number} ${i.title}`)}${s ? `\n🔁 La siguiente, el ${fecha(s.fecha)}` : ""}`;
    }
    if (p.action === "labeled" && isBlocked([label]))
      return `🚧 ${isla} · tarea bloqueada\n${link(i.html_url, `#${i.number} ${i.title}`)}`;
    if (p.action === "unlabeled" && isBlocked([label]))
      return `🔓 ${isla} · desbloqueada\n${link(i.html_url, `#${i.number} ${i.title}`)}`;
    if (p.action === "opened" && process.env.NOTIFY_NEW_TASKS === "true")
      return `🆕 ${isla} · nueva tarea por hacer\n${link(i.html_url, `#${i.number} ${i.title}`)}`;
    return null;
  }

  if (event === "pull_request") {
    const pr = p.pull_request;
    if (p.action === "opened" && (await esDeAgente(p.repository.full_name, pr)))
      return `🤖 ${isla} · el agente ha abierto su PR, lista para revisar\n${link(pr.html_url, `PR #${pr.number} ${pr.title}`)}`;
    if (p.action === "closed" && pr.merged)
      return `✅ ${isla} · trabajo integrado por ${esc(pr.user?.login)}\n${link(pr.html_url, `PR #${pr.number} ${pr.title}`)}`;
    if (p.action === "labeled" && isBlocked([(p.label?.name || "").toLowerCase()]))
      return `🚧 ${isla} · PR bloqueada\n${link(pr.html_url, `PR #${pr.number} ${pr.title}`)}`;
    return null;
  }

  if (event === "workflow_run" && p.action === "completed") {
    const r = p.workflow_run;
    if (["failure", "timed_out", "startup_failure"].includes(r.conclusion))
      return `❌ ${isla} · el agente «${esc(r.name)}» ha fallado\n${link(r.html_url, r.display_title || r.name)}`;
    return null;
  }
  return null;
}

// ¿La PR cierra una tarea que lanzaste desde la torre?
async function esDeAgente(repo, pr) {
  if (pr.head?.repo?.full_name !== repo) return false; // las PR de forks no son de tus agentes
  for (const n of linkedIssues(`${pr.title} ${pr.body || ""}`).slice(0, 3)) {
    try { if (lower((await gh(`/repos/${repo}/issues/${n}`)).data.labels).includes("agente")) return true; } catch {}
  }
  return false;
}

export async function POST(request) {
  const raw = await request.text();
  const ok = verifyGithubSignature(raw, request.headers.get("x-hub-signature-256"), process.env.GITHUB_WEBHOOK_SECRET);
  if (!ok) return json({ error: "firma no válida" }, 401);

  const event = request.headers.get("x-github-event");
  if (event === "ping") return json({ ok: true, pong: true });

  const text = await messageFor(event, JSON.parse(raw));
  if (text) await send(text);
  return json({ ok: true, notified: !!text });
}
