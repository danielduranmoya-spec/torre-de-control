// Resumen diario por Telegram con la voz del personaje de turno, y resumen semanal por isla.
import { esc } from "./telegram.js";
import { calendar } from "./github.js";
import { clasesDe } from "./horario.js";
import { textoPlan } from "./plan.js";
import { delDia } from "./personajes.js";
import { today, entre, diaSemana, sumar } from "./fechas.js";

const corto = (d) => new Date(d + "T12:00:00Z").toLocaleDateString("es-ES", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
const li = (t) => `• <b>${esc(t.island)}</b> · ${t.clase === "examen" ? "🎓 " : t.clase === "entrega" ? "📦 " : ""}<a href="${esc(t.url)}">${esc(t.title)}</a>${t.hora ? ` · ${esc(t.hora)}` : ""}${t.blocked ? " 🚧" : ""}`;
const lista = (titulo, l, max = 12) => (l.length ? `${titulo}\n${l.slice(0, max).map(li).join("\n")}${l.length > max ? `\n…y ${l.length - max} más` : ""}` : "");

// Exámenes y entregas que toca avisar: a 7, 3 y 1 día.
export const hitos = (s, hoy) => calendar(s).filter((t) => ["examen", "entrega"].includes(t.clase) && [7, 3, 1].includes(entre(hoy, t.due)));

export function textoSemana(sem) {
  const max = (d) => corto(sumar(d, 6));
  if (!sem.islas.length) return `📊 <b>Semana del ${corto(sem.desde)}</b>\nSin actividad.`;
  const n = sem.islas.reduce((a, i) => a + i.hechas, 0), xp = sem.islas.reduce((a, i) => a + i.xp, 0);
  return `📊 <b>Semana del ${corto(sem.desde)} al ${max(sem.desde)}</b>\n${n} hechas · ${xp} puntos\n` + sem.islas.map((i) => `• <b>${esc(i.name)}</b>: ${i.hechas} hechas, ${i.creadas} nuevas, ${i.xp} pts`).join("\n");
}

export function resumenDiario(s, { progreso, config, voz, hoy = today() } = {}) {
  const p = delDia(hoy), cal = calendar(s), h = hitos(s, hoy), clases = config ? clasesDe(config, hoy) : [];
  const vence = (f) => cal.filter((t) => f(entre(hoy, t.due)));
  const pend = s.islands.filter((i) => i.tasks.length).sort((a, b) => b.tasks.length - a.tasks.length);
  const hoyL = vence((n) => n === 0);
  return [
    `<b>${esc(p.name)}</b>\n${esc(voz?.saludo || p.saludo)}`,
    textoPlan(s, config, hoy),
    lista("⛔ <b>Vencidas</b>", vence((n) => n < 0)),
    hoyL.length ? lista("🔴 <b>Vence hoy</b>", hoyL) : "🔴 <b>Vence hoy</b>\nNada.",
    lista("🟠 <b>Mañana</b>", vence((n) => n === 1)),
    h.length ? `⏳ <b>Exámenes y entregas</b>\n${h.map((t) => { const n = entre(hoy, t.due); return `${li(t)} · <b>${n === 1 ? "queda 1 día" : `quedan ${n} días`}</b> (${corto(t.due)})`; }).join("\n")}` : "",
    clases.length ? `🏫 <b>Clases de hoy</b>\n${clases.map((c) => `• ${c.inicio}–${c.fin} <b>${esc(c.nombre)}</b>${c.aula ? ` · ${esc(c.aula)}` : ""}`).join("\n")}` : "",
    pend.length ? `🏝 <b>Pendiente por isla</b>\n${pend.map((i) => { const b = i.tasks.filter((t) => t.blocked).length; return `• ${esc(i.name)}: ${i.tasks.length}${b ? ` (${b} 🚧)` : ""}`; }).join("\n")}` : "🏝 Ninguna isla tiene tareas pendientes.",
    progreso ? `⭐ Nivel ${progreso.total.nivel} · ${progreso.total.xp} pts · 🔥 racha de ${progreso.racha.actual} ${progreso.racha.actual === 1 ? "día" : "días"}` : "",
    progreso && diaSemana(hoy) === 1 ? textoSemana(progreso.anterior) : "",
    `<i>${esc(voz?.cierre || p.cierre)}</i>`,
  ].filter(Boolean).join("\n\n");
}
