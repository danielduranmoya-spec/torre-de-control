// POST /api/telegram → mensajes que le escribes al bot.
import { json, safeEqual } from "../lib/auth.js";
import { send, esc } from "../lib/telegram.js";
import { readState, createIssue, closeIssue, resolveRepo } from "../lib/github.js";
import { askClaude } from "../lib/claude.js";

const HELP = `<b>Torre de control</b> en línea.
/estado · resumen de todas las islas
/islas · lista de islas
/tareas [isla] · tareas pendientes
/bloqueos · lo que está atascado
/hechas · lo terminado en 7 días
/nueva isla título · crea una tarea
/hecha isla número · cierra una tarea
O escríbeme lo que quieras y te respondo con el estado real.`;

const line = (t) => `• <a href="${esc(t.url)}">#${t.number}</a> ${esc(t.title)}${t.blocked ? " 🚧" : t.doing ? " ⏳" : ""}`;

function estado(s) {
  const T = s.totals;
  const top = s.islands
    .map((i) => `<b>${esc(i.name)}</b>: ${i.tasks.length} pendientes · ${i.agents.length} agentes · ${i.done.length} hechas`)
    .join("\n");
  return `🗼 <b>Estado</b>\n${T.open} pendientes · ${T.blocked} bloqueos · ${T.agents} agentes activos · ${T.done7d}/${s.weeklyGoal} hechas esta semana\n\n${top}`;
}

async function handle(text, s, replyTo) {
  const [cmdRaw, ...rest] = text.trim().split(/\s+/);
  const cmd = cmdRaw.toLowerCase().replace(/@.*$/, "");
  const arg = rest.join(" ");

  switch (cmd) {
    case "/start":
    case "/ayuda":
    case "/help":
      return HELP;
    case "/estado":
      return estado(s);
    case "/islas":
      return s.islands.map((i) => `🏝 <a href="${esc(i.url)}">${esc(i.id)}</a> · ${i.tasks.length} tareas`).join("\n") || "No hay islas.";
    case "/tareas": {
      const id = arg ? resolveRepo(arg, s.islands) : null;
      const islands = id ? s.islands.filter((i) => i.id === id) : s.islands;
      if (arg && !islands.length) return `No encuentro la isla «${esc(arg)}».`;
      return (
        islands
          .filter((i) => i.tasks.length)
          .map((i) => `<b>${esc(i.name)}</b>\n${i.tasks.slice(0, 15).map(line).join("\n")}`)
          .join("\n\n") || "No hay tareas pendientes. Gotham duerme tranquila."
      );
    }
    case "/bloqueos": {
      const out = s.islands.flatMap((i) => i.tasks.filter((t) => t.blocked).map((t) => `<b>${esc(i.name)}</b> ${line(t)}`));
      return out.length ? `🚧 <b>Bloqueos</b>\n${out.join("\n")}` : "Sin bloqueos. 👌";
    }
    case "/hechas": {
      const out = s.islands.flatMap((i) => i.done.map((d) => `✅ <b>${esc(i.name)}</b> <a href="${esc(d.url)}">#${d.number}</a> ${esc(d.title)}`));
      return out.length ? out.slice(0, 30).join("\n") : "Nada terminado en los últimos 7 días.";
    }
    case "/nueva": {
      const [isla, ...words] = rest;
      const repo = resolveRepo(isla, s.islands);
      if (!repo || !words.length) return "Uso: /nueva isla título de la tarea";
      const issue = await createIssue(repo, words.join(" "), "Creada desde Telegram (torre de control).");
      return `🆕 Tarea creada en <b>${esc(repo)}</b>: <a href="${esc(issue.html_url)}">#${issue.number} ${esc(issue.title)}</a>`;
    }
    case "/hecha": {
      const [isla, num] = rest;
      const repo = resolveRepo(isla, s.islands);
      const n = Number(String(num || "").replace("#", ""));
      if (!repo || !n) return "Uso: /hecha isla número";
      const issue = await closeIssue(repo, n);
      return `✅ Cerrada <a href="${esc(issue.html_url)}">#${issue.number} ${esc(issue.title)}</a>`;
    }
    default:
      if (cmd.startsWith("/")) return `No conozco ese comando.\n\n${HELP}`;
      return askClaude(text, s, replyTo);
  }
}

export async function POST(request) {
  // Telegram manda este encabezado si registramos el webhook con secret_token.
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (!secret || !safeEqual(request.headers.get("x-telegram-bot-api-secret-token") || "", secret))
    return json({ error: "no autorizado" }, 401);

  const update = await request.json();
  const msg = update.message || update.edited_message;
  if (!msg?.text) return json({ ok: true });

  const chatId = String(msg.chat.id);
  const owner = process.env.TELEGRAM_CHAT_ID;

  // Mientras no hayas configurado TELEGRAM_CHAT_ID, /start te dice cuál es tu id.
  if (!owner) {
    await send(`Tu chat id es <code>${esc(chatId)}</code>. Ponlo en TELEGRAM_CHAT_ID y vuelve a desplegar.`, chatId);
    return json({ ok: true });
  }
  if (chatId !== String(owner)) return json({ ok: true }); // el bot solo te habla a ti

  try {
    const state = await readState();
    const reply = await handle(msg.text, state, msg.reply_to_message?.text);
    await send(reply, chatId);
  } catch (e) {
    await send(`⚠️ Error en la torre: ${esc(e.message).slice(0, 500)}`, chatId);
  }
  return json({ ok: true });
}
