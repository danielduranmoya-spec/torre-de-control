// Clases de hoy y aviso previo.
import { diaSemana, dia, hhmm } from "./fechas.js";

export const enPausa = (c, ymd) => !!c.pausaHasta && ymd <= c.pausaHasta;
export const clasesDe = (c, ymd) => (enPausa(c, ymd) ? [] : c.horario.filter((x) => x.dia === diaSemana(ymd)));
const min = (h) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3));

// El reloj de Vercel pasa cada 15 min y puede llegar hasta 15 min tarde. Cada clase cae en una sola pasada:
// la que queda entre 30 y 44 min antes. Con el retraso, el aviso llega entre 15 y 44 min antes de empezar.
export function clasesPorAvisar(c, programada) {
  const ahora = Math.floor(min(hhmm(programada)) / 15) * 15;
  return clasesDe(c, dia(programada)).filter((x) => { const d = min(x.inicio) - ahora; return d >= 30 && d < 45; });
}
