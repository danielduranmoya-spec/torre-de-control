// Fechas en hora de Madrid, sin dependencias.
const TZ = "Europe/Madrid";
export const dia = (d) => new Date(d).toLocaleDateString("sv-SE", { timeZone: TZ });
export const today = () => dia(Date.now());
export const hhmm = (d) => new Date(d).toLocaleTimeString("es-ES", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
export const sumar = (ymd, n) => new Date(Date.parse(ymd + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
export const entre = (a, b) => Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 864e5);
// 1 = lunes … 7 = domingo
export const diaSemana = (ymd) => new Date(ymd + "T00:00:00Z").getUTCDay() || 7;
export const lunes = (ymd) => sumar(ymd, 1 - diaSemana(ymd));
export const esFecha = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s + "T00:00:00Z")) && new Date(s + "T00:00:00Z").toISOString().slice(0, 10) === s;
