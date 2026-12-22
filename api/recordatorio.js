// GET /api/recordatorio → resumen de la mañana por Telegram con la voz del personaje del día:
// lo que vence, exámenes y entregas a 7, 3 y 1 día, clases de hoy y pendiente por isla. Los lunes, la semana anterior.
// Lo lanza la programación de vercel.json. Vercel manda "Authorization: Bearer CRON_SECRET".
import { json, cronAllowed } from "../lib/auth.js";
import { send } from "../lib/telegram.js";
import { readState, gh, calendar } from "../lib/github.js";
import { recrear } from "../lib/repetir.js";
import { leerConfig } from "../lib/config.js";
import { leerProgreso } from "../lib/progreso.js";
import { resumenDiario } from "../lib/resumen.js";
import { vozDelDia } from "../lib/claude.js";
import { delDia } from "../lib/personajes.js";
import { clasesDe } from "../lib/horario.js";
import { today } from "../lib/fechas.js";

export async function GET(request) {
  if (!cronAllowed(request)) return json({ error: "no autorizado" }, 401);
  if (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== "production") return json({ ok: true, omitido: "vista previa" });

  let state = await readState({ fresh: true });
  // Red de seguridad: series cerradas en GitHub en una isla sin webhook.
  let recreadas = 0;
  for (const d of state.islands.flatMap((i) => i.done.filter((x) => x.repetir))) {
    try { if (await recrear(d.repo, (await gh(`/repos/${d.repo}/issues/${d.number}`)).data)) recreadas++; }
    catch (e) { console.error("repetir", d.number, e.message); }
  }
  if (recreadas) state = await readState({ fresh: true });
  if (!process.env.TELEGRAM_CHAT_ID) return json({ ok: false, recreadas, motivo: "falta TELEGRAM_CHAT_ID" });

  const hoy = today();
  const [config, progreso] = await Promise.all([leerConfig().catch(() => null), leerProgreso({ fresh: true }).catch(() => null)]);
  const voz = await vozDelDia(delDia(hoy), {
    hoy, pendientes: state.totals.open, bloqueos: state.totals.blocked, vencen_hoy: calendar(state).filter((t) => t.due === hoy).length,
    vencidas: calendar(state).filter((t) => t.due < hoy).length, clases: config ? clasesDe(config, hoy).length : 0, racha: progreso?.racha.actual,
  });
  await send(resumenDiario(state, { progreso, config, voz, hoy }));
  return json({ ok: true, enviado: true, recreadas });
}
