// Alta de misiones: la usan el formulario de la web y las notas de voz.
import { createIssue, findIsland, listIslands } from "./github.js";
import { REGLAS, lineaRepetir } from "./repetir.js";
import { esFecha } from "./fechas.js";

const TIPOS = ["evento", "examen", "entrega"], HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
const mal = (m) => Object.assign(new Error(m), { entrada: true }); // fallo de los datos, no del servidor

export async function crearMision(b, { sinFecha = false, origen = "Creada desde la Torre de control." } = {}) {
  const titulo = String(b?.titulo || "").trim().slice(0, 200);
  const fecha = String(b?.fecha || "").trim();
  const tipo = TIPOS.includes(b?.tipo) ? b.tipo : "tarea";
  const repetir = b?.repetir ? String(b.repetir) : "";
  const hora = String(b?.hora || "").trim();
  const nota = String(b?.nota || "").trim().slice(0, 2000);
  if (!titulo) throw mal("falta el título");
  if (repetir && !REGLAS.includes(repetir)) throw mal("repetición no válida");
  if (!(sinFecha && !fecha && !repetir) && !esFecha(fecha)) throw mal("la fecha debe ser AAAA-MM-DD");
  if (hora && !HORA.test(hora)) throw mal("la hora debe ser HH:MM");

  const islands = await listIslands();
  const isla = b?.isla ? findIsland(String(b.isla), islands) : islands.find((i) => i.grupo === "Agenda");
  if (!isla) throw mal(b?.isla ? "no encuentro esa isla" : "no hay isla Agenda: elige una isla o crea un repo con descripción \"Agenda: …\"");
  if (!isla.repos.length) throw mal(`la isla ${isla.name} no tiene repositorio`);
  const repo = isla.repos[0];
  const body = [
    fecha && `Fecha límite: ${fecha}`,
    hora && `Hora: ${hora}`,
    `Tipo: ${tipo}`,
    repetir && lineaRepetir(repetir, fecha),
    nota && `\n${nota}`,
    `\n_${origen}_`,
  ].filter(Boolean).join("\n");
  let it;
  try { it = await createIssue(repo, titulo, body, tipo === "tarea" ? [] : [tipo]); }
  catch { it = await createIssue(repo, titulo, body); } // por si la etiqueta no se puede crear
  return {
    key: `${repo}#${it.number}`, repo, number: it.number, title: it.title, url: it.html_url,
    due: fecha || null, hora: hora || null, evento: tipo === "evento" || tipo === "examen", clase: tipo, repetir: repetir || null, island: isla.name, islandId: isla.id,
  };
}
