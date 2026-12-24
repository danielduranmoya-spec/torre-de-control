// Plan del día: tres prioridades según fechas, tipo de misión y clases, y los huecos que dejan las clases de hoy.
import { esc } from "./telegram.js";
import { clasesDe } from "./horario.js";
import { today, entre, sumar } from "./fechas.js";

const dias = (n) => (n === 0 ? "hoy" : n === 1 ? "mañana" : `en ${n} días`);

function valorar(t, isla, hoy, manana) {
  const clase = manana.some((c) => c.isla === isla.id), n = t.due ? entre(hoy, t.due) : null;
  let p, motivo;
  if (n === null) { p = t.doing ? 15 : 5; motivo = t.doing ? "ya la tienes empezada" : "sin fecha, para avanzar"; }
  else if (n < 0) { p = 85; motivo = n === -1 ? "venció ayer" : `venció hace ${-n} días`; }
  else if (t.clase === "examen") { p = n === 0 ? 110 : n <= 14 ? 92 - 5 * n : 12; motivo = `examen ${dias(n)}`; }
  else if (t.clase === "entrega") { p = n === 0 ? 105 : n <= 10 ? 88 - 7 * n : 10; motivo = `se entrega ${dias(n)}`; }
  else { p = n === 0 ? 95 : n <= 10 ? 70 - 7 * n : 8; motivo = `vence ${dias(n)}`; }
  if (clase) { p += 10; motivo += ", y mañana tienes clase"; }
  return { ...t, island: isla.name, puntos: p, motivo };
}

// Fuera: lo bloqueado, lo que ya lleva un agente, y eventos y exámenes pasados (no se pueden «hacer»).
export function prioridades(s, config, hoy = today()) {
  const manana = config ? clasesDe(config, sumar(hoy, 1)) : [];
  return s.islands
    .flatMap((i) => i.tasks
      .filter((t) => !t.blocked && !t.agente && t.clase !== "evento" && !(t.clase === "examen" && t.due && t.due < hoy))
      .map((t) => valorar(t, i, hoy, manana)))
    .sort((a, b) => b.puntos - a.puntos || (a.due || "9").localeCompare(b.due || "9") || String(a.createdAt || "").localeCompare(String(b.createdAt || "")))
    .slice(0, 3);
}

const min = (h) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3));
export function huecos(config, hoy = today()) {
  const l = config ? [...clasesDe(config, hoy)].sort((a, b) => a.inicio.localeCompare(b.inicio)) : [];
  if (!l.length) return "";
  const out = []; let fin = l[0].fin;
  for (const c of l.slice(1)) {
    if (min(c.inicio) - min(fin) >= 45) out.push(`de ${fin} a ${c.inicio}`);
    if (c.fin > fin) fin = c.fin;
  }
  out.push(`desde las ${fin}`);
  return `🕐 Entre clases tienes libre ${out.join(" y ")}.`;
}

export function textoPlan(s, config, hoy = today()) {
  const l = prioridades(s, config, hoy);
  if (!l.length) return "🎯 <b>Plan del día</b>\nNada pendiente que priorizar.";
  return [`🎯 <b>Plan del día</b>`, ...l.map((t, k) => `${k + 1}. <b>${esc(t.island)}</b> · <a href="${esc(t.url)}">${esc(t.title)}</a>\n    <i>${esc(t.motivo)}</i>`), huecos(config, hoy)].filter(Boolean).join("\n");
}
