// GET /api/avisos → avisa por Telegram de la clase que está a punto de empezar.
// Lo lanza cada 15 min la programación de vercel.json, con "Authorization: Bearer CRON_SECRET".
import { json, cronAllowed } from "../lib/auth.js";
import { send, esc } from "../lib/telegram.js";
import { leerConfig } from "../lib/config.js";
import { clasesPorAvisar } from "../lib/horario.js";

export async function GET(request) {
  if (!cronAllowed(request)) return json({ error: "no autorizado" }, 401);
  // Las vistas previas de Vercel también ejecutan programaciones: solo avisa la web publicada.
  if (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== "production") return json({ ok: true, omitido: "vista previa" });
  if (!process.env.TELEGRAM_CHAT_ID) return json({ ok: false, motivo: "falta TELEGRAM_CHAT_ID" });
  const h = request.headers.get("ce-vssscheduledat"), programada = h && !isNaN(Date.parse(h)) ? new Date(h) : new Date();
  const clases = clasesPorAvisar(await leerConfig(), programada);
  for (const c of clases) await send(`🏫 <b>${esc(c.nombre)}</b> empieza a las ${c.inicio}${c.aula ? ` · ${esc(c.aula)}` : ""}`);
  return json({ ok: true, avisos: clases.length });
}
