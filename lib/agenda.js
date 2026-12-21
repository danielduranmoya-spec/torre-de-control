// Fechas límite: textos del calendario para el bot y el recordatorio diario.
import { esc } from "./telegram.js";
import { calendar } from "./github.js";

export const today = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Madrid" });
export const fecha = (d) => new Date(d + "T12:00:00Z").toLocaleDateString("es-ES", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
export const daysTo = (d) => Math.round((Date.parse(d + "T00:00:00Z") - Date.parse(today() + "T00:00:00Z")) / 864e5);

export function agenda(s, days = 30) {
  const items = calendar(s).filter((t) => daysTo(t.due) <= days);
  if (!items.length) return `📅 Sin fechas límite en los próximos ${days} días.\nPon «Fecha límite: AAAA-MM-DD» en una issue o usa un milestone con fecha.`;
  const groups = [["⛔ <b>Vencidas</b>", (n) => n < 0], ["🔴 <b>Hoy</b>", (n) => n === 0], ["🟠 <b>Mañana</b>", (n) => n === 1], ["🟡 <b>Esta semana</b>", (n) => n > 1 && n <= 7], ["⚪ <b>Más adelante</b>", (n) => n > 7]];
  return "📅 <b>Calendario</b>\n" + groups
    .map(([title, f]) => {
      const g = items.filter((t) => f(daysTo(t.due)));
      return g.length ? `${title}\n${g.slice(0, 12).map((t) => `• ${fecha(t.due)} · <b>${esc(t.island)}</b> <a href="${esc(t.url)}">#${t.number}</a> ${esc(t.title)}`).join("\n")}` : "";
    })
    .filter(Boolean)
    .join("\n\n");
}

// Resumen corto para el recordatorio de la mañana: vencidas, hoy y mañana. Vacío si no hay nada.
export function recordatorio(s) {
  const items = calendar(s).filter((t) => daysTo(t.due) <= 1);
  if (!items.length) return "";
  const tag = (n) => (n < 0 ? `⛔ vencida hace ${-n} d` : n === 0 ? "🔴 hoy" : "🟠 mañana");
  return "☀️ <b>Fechas límite</b>\n" + items.slice(0, 20).map((t) => `• ${tag(daysTo(t.due))} · <b>${esc(t.island)}</b> <a href="${esc(t.url)}">#${t.number}</a> ${esc(t.title)}`).join("\n") + (items.length > 20 ? `\n…y ${items.length - 20} más (/calendario)` : "");
}
