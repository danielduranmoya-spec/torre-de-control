// Calendario en formato iCalendar (RFC 5545) para suscribirse desde Google Calendar o el iPhone.
import { calendar } from "./github.js";
import { sumar, hhmm, dia } from "./fechas.js";

const txt = (s) => String(s).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
// Las líneas no pueden pasar de 75 bytes: se parten sin romper caracteres.
function plegar(l) {
  let out = "", n = 0;
  for (const c of l) { const b = Buffer.byteLength(c); if (n + b > 74) { out += "\r\n "; n = 1; } out += c; n += b; }
  return out;
}
const sello = (d) => new Date(d).toISOString().replace(/[-:]|\.\d+/g, "");
// Hora de Madrid a UTC, también en verano.
export function utc(ymd, hora) {
  for (const off of [1, 2]) { const t = Date.parse(`${ymd}T${hora}:00Z`) - off * 3600e3; if (dia(t) === ymd && hhmm(t) === hora) return t; }
  return Date.parse(`${ymd}T${hora}:00Z`) - 3600e3;
}
const ICONO = { examen: "🎓 ", entrega: "📦 ", evento: "", tarea: "⚑ " };

export function aIcs(state) {
  const l = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Torre de control//ES", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "X-WR-CALNAME:Torre de control", "X-WR-TIMEZONE:Europe/Madrid", "REFRESH-INTERVAL;VALUE=DURATION:PT1H", "X-PUBLISHED-TTL:PT1H"];
  for (const t of calendar(state)) {
    l.push("BEGIN:VEVENT", `UID:${t.key.replace(/[^\w.-]+/g, "-")}@torre-de-control`, `DTSTAMP:${sello(t.updatedAt || state.generatedAt)}`);
    if (t.hora) { const a = utc(t.due, t.hora); l.push(`DTSTART:${sello(a)}`, `DTEND:${sello(a + 3600e3)}`); }
    else l.push(`DTSTART;VALUE=DATE:${t.due.replace(/-/g, "")}`, `DTEND;VALUE=DATE:${sumar(t.due, 1).replace(/-/g, "")}`, "TRANSP:TRANSPARENT");
    l.push(`SUMMARY:${txt(`${ICONO[t.clase] ?? ""}${t.title} · ${t.island}`)}`, `DESCRIPTION:${txt(t.url)}`, `URL:${t.url}`, "END:VEVENT");
  }
  l.push("END:VCALENDAR");
  return l.map(plegar).join("\r\n") + "\r\n";
}
