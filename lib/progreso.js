// Puntos, rachas, niveles y registro de actividad. Todo se calcula del historial de issues y PRs de GitHub.
import { gh, listIslands, dueOf, claseOf, esSistema, cambios } from "./github.js";
import { PERSONAJES, deIsla } from "./personajes.js";
import { dia, today, sumar, lunes } from "./fechas.js";

export const PUNTOS = { tarea: 10, evento: 5, entrega: 20, examen: 20, pr: 15, aTiempo: 5 };
export const xpDe = (e) => (PUNTOS[e.clase] || PUNTOS.tarea) + (e.due && dia(e.at) <= e.due ? PUNTOS.aTiempo : 0);
// Nivel n desde 25·n·(n−1) puntos: 0, 50, 150, 300, 500…
export function nivel(xp) {
  const n = Math.floor((1 + Math.sqrt(1 + (4 * xp) / 25)) / 2);
  return { xp, nivel: n, base: 25 * n * (n - 1), siguiente: 25 * n * (n + 1) };
}
export function racha(dias, hoy) {
  const set = new Set(dias);
  let actual = 0, d = set.has(hoy) ? hoy : sumar(hoy, -1);
  while (set.has(d)) { actual++; d = sumar(d, -1); }
  let mejor = 0;
  for (const x of set) if (!set.has(sumar(x, -1))) { let n = 0, y = x; while (set.has(y)) { n++; y = sumar(y, 1); } mejor = Math.max(mejor, n); }
  return { actual, mejor, hoy: set.has(hoy) };
}

const PAGINAS = 5; // hasta 500 issues y PRs por repo
async function historial(repo, isl) {
  const out = [];
  for (let p = 1; p <= PAGINAS; p++) {
    const { data } = await gh(`/repos/${repo}/issues?state=all&sort=updated&direction=desc&per_page=100&page=${p}`);
    for (const it of data) {
      if (esSistema(it) || it.user?.login === "dependabot[bot]") continue;
      const pr = !!it.pull_request, clase = pr ? "pr" : claseOf(it, isl.grupo === "Asignaturas");
      const e = { key: `${repo}#${it.number}`, repo, number: it.number, title: it.title, url: it.html_url, clase, isla: isl.id };
      out.push({ ...e, k: "creada", at: it.created_at });
      if (it.closed_at && (pr ? it.pull_request.merged_at : it.state_reason !== "not_planned")) out.push({ ...e, k: "hecha", at: it.closed_at, due: dueOf(it) });
    }
    if (data.length < 100) break;
  }
  return out;
}

export function semana(eventos, islas, desde) {
  const hasta = sumar(desde, 6), en = (e) => { const d = dia(e.at); return d >= desde && d <= hasta; };
  return islas.map((i) => {
    const ev = eventos.filter((e) => e.isla === i.id && en(e)), h = ev.filter((e) => e.k === "hecha");
    return { id: i.id, name: i.name, hechas: h.length, creadas: ev.length - h.length, xp: h.reduce((n, e) => n + e.xp, 0) };
  }).filter((x) => x.hechas || x.creadas).sort((a, b) => b.xp - a.xp || b.creadas - a.creadas);
}

export function calcular(eventos, islas, hoy = today()) {
  for (const e of eventos) if (e.k === "hecha") e.xp = xpDe(e);
  eventos.sort((a, b) => b.at.localeCompare(a.at));
  const hechas = eventos.filter((e) => e.k === "hecha"), suma = (l) => l.reduce((n, e) => n + e.xp, 0);
  const porIsla = islas.map((i) => ({ id: i.id, name: i.name, personaje: deIsla(i.id).id, ...nivel(suma(hechas.filter((e) => e.isla === i.id))) }));
  const corte = sumar(hoy, -29), dias = [];
  for (const e of eventos) {
    const f = dia(e.at);
    if (f < corte) break;
    if (dias.at(-1)?.fecha !== f) dias.push({ fecha: f, items: [] });
    dias.at(-1).items.push(e);
  }
  const l = lunes(hoy);
  return {
    total: { ...nivel(suma(hechas)), hechas: hechas.length },
    racha: racha(hechas.map((e) => dia(e.at)), hoy),
    islas: porIsla.sort((a, b) => b.xp - a.xp),
    personajes: PERSONAJES.map((p) => ({ id: p.id, name: p.name, ...nivel(porIsla.filter((i) => i.personaje === p.id).reduce((n, i) => n + i.xp, 0)) })).sort((a, b) => b.xp - a.xp),
    dias,
    semana: { desde: l, islas: semana(eventos, islas, l) },
    anterior: { desde: sumar(l, -7), islas: semana(eventos, islas, sumar(l, -7)) },
  };
}

let cache = { at: 0, v: null, cambios: 0 };
export async function leerProgreso({ fresh = false } = {}) {
  if (!fresh && cache.v && cache.cambios === cambios && Date.now() - cache.at < 120000) return cache.v;
  const version = cambios;
  const islas = await listIslands();
  const partes = await Promise.allSettled(islas.flatMap((i) => i.repos.map((r) => historial(r, i))));
  const v = calcular(partes.flatMap((p) => (p.status === "fulfilled" ? p.value : [])), islas);
  v.errores = partes.filter((p) => p.status === "rejected").length;
  cache = { at: Date.now(), v, cambios: version };
  return v;
}
