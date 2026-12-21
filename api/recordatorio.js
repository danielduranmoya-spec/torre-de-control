// GET /api/recordatorio → aviso diario por Telegram con lo que vence hoy, mañana o ya ha vencido.
// Lo lanza el cron de vercel.json cada mañana. Vercel manda "Authorization: Bearer CRON_SECRET".
import { json, safeEqual } from "../lib/auth.js";
import { send } from "../lib/telegram.js";
import { readState } from "../lib/github.js";
import { recordatorio } from "../lib/agenda.js";

export async function GET(request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || !safeEqual(request.headers.get("authorization") || "", `Bearer ${secret}`))
    return json({ error: "no autorizado" }, 401);
  if (!process.env.TELEGRAM_CHAT_ID) return json({ ok: false, motivo: "falta TELEGRAM_CHAT_ID" });
  const text = recordatorio(await readState({ fresh: true }));
  if (text) await send(text);
  return json({ ok: true, enviado: !!text });
}
