// GET /api/setup?key=SETUP_KEY → registra el webhook de Telegram y crea los webhooks de GitHub
// en cada isla. Ejecútalo una vez tras desplegar (y cada vez que añadas islas).
import { json, safeEqual } from "../lib/auth.js";
import { tg } from "../lib/telegram.js";
import { listIslandRepos, ensureRepoWebhook } from "../lib/github.js";

export async function GET(request) {
  const url = new URL(request.url);
  if (!process.env.SETUP_KEY || !safeEqual(url.searchParams.get("key") || "", process.env.SETUP_KEY))
    return json({ error: "no autorizado" }, 401);

  const origin = process.env.PUBLIC_URL || url.origin;
  const out = { telegram: null, github: {} };

  try {
    await tg("setWebhook", {
      url: `${origin}/api/telegram`,
      secret_token: process.env.TELEGRAM_WEBHOOK_SECRET,
      allowed_updates: ["message", "edited_message", "callback_query"],
    });
    await tg("setMyCommands", {
      commands: [
        ["estado", "Resumen de todas las islas"],
        ["islas", "Lista de islas"],
        ["tareas", "Tareas pendientes (opcional: isla)"],
        ["bloqueos", "Lo que está atascado"],
        ["hechas", "Lo terminado en 7 días"],
        ["calendario", "Fechas límite próximas"],
        ["plan", "Tres prioridades para hoy"],
        ["movil", "Entrar sin clave y llevar las fechas a tu calendario"],
        ["resumen", "El resumen de la mañana, ahora"],
        ["horario", "Clases de la semana"],
        ["nivel", "Puntos, racha y niveles"],
        ["semana", "Resumen semanal por isla"],
        ["nueva", "Crear tarea: isla título [@AAAA-MM-DD] [~semanal]"],
        ["hecha", "Cerrar tarea: isla número"],
      ].map(([command, description]) => ({ command, description })),
    });
    out.telegram = "webhook registrado";
  } catch (e) {
    out.telegram = "error: " + e.message;
  }

  for (const repo of await listIslandRepos()) {
    try {
      out.github[repo] = await ensureRepoWebhook(repo, `${origin}/api/github-webhook`, process.env.GITHUB_WEBHOOK_SECRET);
    } catch (e) {
      out.github[repo] = "error: " + e.message;
    }
  }
  return json(out);
}
