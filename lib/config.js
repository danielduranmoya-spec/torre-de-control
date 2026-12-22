// Configuración de la torre (el horario de clases). Sin base de datos: vive en una issue del repo privado
// de la isla Agenda, así los nombres de las asignaturas nunca pasan por este repositorio público.
import { gh, listIslands, createIssue, editIssue, TITULO_CONFIG } from "./github.js";
import { esFecha } from "./fechas.js";

const VACIA = { horario: [], pausaHasta: null };
let cache = { at: 0, v: null };

async function repoAgenda() {
  return (await listIslands()).find((i) => i.grupo === "Agenda")?.repos[0] || null;
}
async function buscar(repo) {
  const { data } = await gh(`/repos/${repo}/issues?state=all&sort=created&direction=asc&per_page=100&creator=${repo.split("/")[0]}`);
  return data.find((it) => it.title === TITULO_CONFIG && !it.pull_request) || null;
}
export function parse(body) {
  const m = String(body || "").match(/```json\s*([\s\S]*?)```/);
  if (!m) return { ...VACIA };
  return validar(JSON.parse(m[1]));
}
const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
export function validar(c) {
  const horario = Array.isArray(c?.horario) ? c.horario : [];
  if (horario.length > 60) throw new Error("demasiadas clases");
  return {
    horario: horario.map((x) => {
      const o = { isla: String(x?.isla || "").slice(0, 60), nombre: String(x?.nombre || "").trim().slice(0, 60), dia: Number(x?.dia), inicio: String(x?.inicio || ""), fin: String(x?.fin || ""), aula: String(x?.aula || "").trim().slice(0, 40) };
      if (!o.nombre) throw new Error("cada clase necesita una asignatura");
      if (!Number.isInteger(o.dia) || o.dia < 1 || o.dia > 7) throw new Error("día no válido");
      if (!HORA.test(o.inicio) || !HORA.test(o.fin) || o.fin <= o.inicio) throw new Error("la clase debe terminar después de empezar");
      return o;
    }).sort((a, b) => a.dia - b.dia || a.inicio.localeCompare(b.inicio)),
    pausaHasta: c?.pausaHasta && esFecha(String(c.pausaHasta)) ? String(c.pausaHasta) : null,
  };
}

export async function leerConfig() {
  if (cache.v && Date.now() - cache.at < 60000) return cache.v;
  const repo = await repoAgenda();
  const it = repo ? await buscar(repo) : null;
  cache = { at: Date.now(), v: it ? parse(it.body) : { ...VACIA } };
  return cache.v;
}
export async function guardarConfig(c) {
  const v = validar(c), repo = await repoAgenda();
  if (!repo) throw new Error('no hay isla Agenda: crea un repo privado con descripción "Agenda: …"');
  const { data: r } = await gh(`/repos/${repo}`);
  if (!r.private) throw new Error("el repo de la Agenda es público: hazlo privado para guardar ahí tu horario");
  const body = `La torre guarda aquí tu horario. No borres esta issue; puedes editarla desde la web.\n\n\`\`\`json\n${JSON.stringify(v, null, 1)}\n\`\`\``;
  const it = await buscar(repo);
  if (it) await editIssue(repo, it.number, { body }); else await createIssue(repo, TITULO_CONFIG, body);
  cache = { at: Date.now(), v };
  return v;
}
