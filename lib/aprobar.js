// Aprobar desde Telegram el trabajo de los agentes: aviso con resumen, confirmación e integración de la PR.
import crypto from "node:crypto";
import { gh, linkedIssues, lower, listIslandRepos, invalidar } from "./github.js";
import { esc } from "./telegram.js";
import { resumirPR } from "./claude.js";

// Los botones de Telegram admiten 64 bytes: el repo viaja como huella y solo vale si es una isla de la torre.
export const huella = (repo) => crypto.createHash("sha256").update(repo.toLowerCase()).digest("hex").slice(0, 10);
export const repoDe = async (h) => (await listIslandRepos()).find((r) => huella(r) === h) || null;

export const botonesPR = (repo, pr) => ({ inline_keyboard: [[
  { text: "✅ Integrar", callback_data: `pr:${huella(repo)}:${pr.number}:${pr.head.sha.slice(0, 12)}` },
  { text: "👀 Ver la PR", url: pr.html_url },
]] });
const botonesConfirmar = (repo, pr) => {
  const d = `${huella(repo)}:${pr.number}:${pr.head.sha.slice(0, 12)}`;
  return { inline_keyboard: [[{ text: "Sí, integrar ya", callback_data: `si:${d}` }, { text: "Cancelar", callback_data: `no:${d}` }]] };
};

// Es de un agente si sale de una rama claude/… o cierra una tarea lanzada desde la torre. Las PR de forks nunca lo son.
export async function esDeAgente(repo, pr) {
  if (pr.head?.repo?.full_name !== repo) return false;
  if (/^claude\//.test(pr.head.ref || "")) return true;
  for (const n of linkedIssues(`${pr.title} ${pr.body || ""}`).slice(0, 3)) {
    try { if (lower((await gh(`/repos/${repo}/issues/${n}`)).data.labels).includes("agente")) return true; } catch {}
  }
  return false;
}

const limpio = (b) => String(b || "").replace(/<!--[\s\S]*?-->/g, "").replace(/^#+\s*/gm, "").replace(/\n{2,}/g, "\n").trim();
export async function avisoPR(repo, pr) {
  const archivos = (await gh(`/repos/${repo}/pulls/${pr.number}/files?per_page=100`).catch(() => ({ data: [] }))).data;
  const texto = limpio(pr.body), corto = texto.length > 500 ? texto.slice(0, 500) + "…" : texto;
  const resumen = (await resumirPR(pr, texto, archivos)) || corto || "Sin descripción.";
  const n = pr.changed_files ?? archivos.length;
  return {
    text: [
      `🤖 <b>Isla ${esc(repo.split("/")[1])}</b> · el agente ha abierto su PR, lista para revisar`,
      `<a href="${esc(pr.html_url)}">${esc(`PR #${pr.number} ${pr.title}`)}</a>`,
      "", esc(resumen), "",
      `📄 ${n} ${n === 1 ? "archivo" : "archivos"} · +${pr.additions ?? 0} −${pr.deletions ?? 0}`,
    ].join("\n"),
    extra: { reply_markup: botonesPR(repo, pr) },
  };
}

async function fusionar(repo, pr) {
  if (pr.draft) {
    const { data } = await gh("/graphql", { method: "POST", body: { query: "mutation($id:ID!){markPullRequestReadyForReview(input:{pullRequestId:$id}){pullRequest{isDraft}}}", variables: { id: pr.node_id } } });
    if (data.errors?.length) throw new Error(`la PR es un borrador y no se pudo marcar como lista: ${data.errors[0].message}`);
  }
  let error;
  for (const merge_method of ["merge", "squash", "rebase"]) {
    try { await gh(`/repos/${repo}/pulls/${pr.number}/merge`, { method: "PUT", body: { sha: pr.head.sha, merge_method } }); invalidar(); return; }
    catch (e) { error = e; if (e.status !== 405 || !/not allowed/i.test(e.message)) break; } // el repo no permite ese método: se prueba el siguiente
  }
  throw error;
}

const AVISOS = {
  dirty: "Tiene conflictos con la rama principal: no se podrá integrar hasta resolverlos.",
  unstable: "Ojo: hay comprobaciones que fallan o que aún no han terminado.",
  blocked: "Las reglas del repositorio impiden integrarla por ahora.",
};
export function explicar(e) {
  if (e.status === 403 || e.status === 404) return "El token de GitHub no puede integrar. Dale Contents y Pull requests en «Read and write» (y Workflows si la PR los toca).";
  if (e.status === 405) return "GitHub no deja integrarla: tiene conflictos, es un borrador o faltan comprobaciones.";
  if (e.status === 409) return "La PR ha cambiado mientras tanto. Vuelve a pulsar Integrar.";
  return e.message;
}

// Pulsación de un botón de PR. Devuelve { aviso, alerta?, botones? }: el texto emergente y los botones nuevos del mensaje.
export async function pulsar(accion, h, numero, sha) {
  const repo = await repoDe(h);
  if (!repo) return { aviso: "Ese repositorio ya no es una isla de la torre.", alerta: true };
  const { data: pr } = await gh(`/repos/${repo}/pulls/${numero}`);
  const ver = { inline_keyboard: [[{ text: pr.merged ? "✅ Integrada" : "Cerrada", url: pr.html_url }]] };
  if (pr.merged) return { aviso: "Ya estaba integrada.", botones: ver };
  if (pr.state !== "open") return { aviso: "Esta PR está cerrada.", botones: ver };
  if (accion === "no") return { aviso: "Cancelado.", botones: botonesPR(repo, pr) };
  // Solo se integra lo que viste: si hay commits nuevos, hay que volver a mirarla.
  if (!pr.head.sha.startsWith(sha)) return { aviso: "El agente ha añadido cambios desde este aviso. Revisa la PR y vuelve a pulsar Integrar.", alerta: true, botones: botonesPR(repo, pr) };
  if (accion === "pr") {
    const pega = AVISOS[pr.mergeable_state];
    return { aviso: pega || "¿Seguro? Confírmalo abajo.", alerta: !!pega, botones: botonesConfirmar(repo, pr) };
  }
  try { await fusionar(repo, pr); }
  catch (e) { console.error("integrar:", e.message); return { aviso: explicar(e).slice(0, 190), alerta: true, botones: botonesPR(repo, pr) }; }
  return { aviso: "✅ Integrada", botones: { inline_keyboard: [[{ text: "✅ Integrada", url: pr.html_url }]] } };
}
