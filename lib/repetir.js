// Misiones recurrentes: la issue lleva una línea "Repetir: semanal" y, al completarse, se crea la siguiente.
// La siguiente lleva "Repetida de: #N", y eso evita duplicados aunque la cierren la web y el webhook a la vez.
import { gh, createIssue, closeIssue, dueOf, lower, BLOCK_LABELS, DOING_LABELS } from "./github.js";
import { today, sumar, diaSemana } from "./fechas.js";

export const REGLAS = ["diaria", "laborables", "semanal", "quincenal", "mensual"];
const RE = /^[ \t]*repetir[ \t]*:[ \t]*(diaria|laborables|semanal|quincenal|mensual)(?:[ \t]+el[ \t]+(\d{1,2}))?[ \t]*$/im;

export function reglaDe(body) { const m = String(body || "").match(RE); return m ? m[1].toLowerCase() : null; }
// En las mensuales se guarda el día original: del 31 de enero se pasa al 28 de febrero y luego al 31 de marzo.
export const lineaRepetir = (regla, fecha) => `Repetir: ${regla}${regla === "mensual" ? ` el ${Number(fecha.slice(8))}` : ""}`;

function paso(d, regla, ancla) {
  if (regla === "diaria") return sumar(d, 1);
  if (regla === "semanal") return sumar(d, 7);
  if (regla === "quincenal") return sumar(d, 14);
  if (regla === "laborables") { do d = sumar(d, 1); while (diaSemana(d) > 5); return d; }
  const [y, m] = d.split("-").map(Number), ny = m === 12 ? y + 1 : y, nm = m === 12 ? 1 : m + 1;
  const ultimo = new Date(Date.UTC(ny, nm, 0)).getUTCDate();
  return `${ny}-${String(nm).padStart(2, "0")}-${String(Math.min(ancla, ultimo)).padStart(2, "0")}`;
}
export function siguienteFecha(regla, base, hoy, ancla = Number(base.slice(8))) {
  let d = base;
  do d = paso(d, regla, ancla); while (d <= hoy);
  return d;
}

export function siguienteCuerpo(it, hoy = today()) {
  const m = String(it.body || "").match(RE);
  if (!m) return null;
  const fecha = siguienteFecha(m[1].toLowerCase(), dueOf(it) || hoy, hoy, Number(m[2]) || undefined);
  const resto = String(it.body).split(/\r?\n/).filter((l) => !/^\s*(fecha\s*l[ií]mite|repetida de|sesi[oó]n|agente)\s*:/i.test(l)).join("\n").trim();
  return { fecha, body: `Fecha límite: ${fecha}\n${resto}\n\nRepetida de: #${it.number}` };
}

// Crea la siguiente misión de la serie si toca. Devuelve { issue, fecha } o null.
export async function recrear(repo, it) {
  if (it.pull_request || it.state_reason === "not_planned") return null;
  // Solo series tuyas: en un repo público cualquiera puede abrir una issue con "Repetir:".
  if (it.user?.login?.toLowerCase() !== repo.split("/")[0].toLowerCase()) return null;
  const sig = siguienteCuerpo(it);
  if (!sig) return null;
  const { data } = await gh(`/repos/${repo}/issues?state=all&sort=created&direction=desc&per_page=100`);
  const marca = new RegExp(`^Repetida de: #${it.number}\\s*$`, "m");
  if (data.some((x) => marca.test(x.body || ""))) return null;
  const fuera = [...BLOCK_LABELS, ...DOING_LABELS, "agente"];
  const issue = await createIssue(repo, it.title, sig.body, lower(it.labels || []).filter((l) => !fuera.includes(l)));
  return { issue, fecha: sig.fecha };
}

// Completa una tarea: primero crea la siguiente de la serie y después cierra esta.
export async function completar(repo, number) {
  const { data: it } = await gh(`/repos/${repo}/issues/${number}`);
  if (it.pull_request) throw new Error("eso es una PR, no una tarea");
  if (it.state === "closed") return { issue: it, siguiente: null };
  const siguiente = await recrear(repo, it);
  const issue = await closeIssue(repo, number);
  return { issue, siguiente };
}

// Quita la repetición sin cerrar la tarea.
export async function pararSerie(repo, number) {
  const { data: it } = await gh(`/repos/${repo}/issues/${number}`);
  const body = String(it.body || "").split(/\r?\n/).filter((l) => !RE.test(l)).join("\n");
  await gh(`/repos/${repo}/issues/${number}`, { method: "PATCH", body: { body } });
}
