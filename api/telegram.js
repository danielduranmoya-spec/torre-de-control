// POST /api/telegram → mensajes que le escribes al bot.
import { json, safeEqual } from "../lib/auth.js";
import { send, tg, esc } from "../lib/telegram.js";
import { readState, createIssue, editIssue, resolveRepo, findIsland } from "../lib/github.js";
import { agenda, fecha } from "../lib/agenda.js";
import { askClaude, interpretarMision } from "../lib/claude.js";
import { REGLAS, lineaRepetir, completar } from "../lib/repetir.js";
import { leerProgreso } from "../lib/progreso.js";
import { leerConfig } from "../lib/config.js";
import { enPausa } from "../lib/horario.js";
import { textoSemana, resumenDiario } from "../lib/resumen.js";
import { esFecha, today } from "../lib/fechas.js";
import { textoPlan } from "../lib/plan.js";
import { enlaceEntrada, enlacesCalendario } from "../lib/movil.js";
import { crearMision } from "../lib/misiones.js";
import { transcribir, MAX_SEGUNDOS } from "../lib/voz.js";
import { pulsar, huella, repoDe } from "../lib/aprobar.js";

const HELP = `<b>Torre de control</b> en línea.
/estado · resumen de todas las islas
/islas · lista de islas
/tareas [isla] · tareas pendientes
/bloqueos · lo que está atascado
/hechas · lo terminado en 7 días
/calendario · fechas límite próximas
/plan · tres prioridades para hoy
/movil · entrar sin clave y llevar las fechas a tu calendario
/resumen · el resumen de la mañana, ahora
/horario · clases de la semana
/nivel · puntos, racha y niveles
/semana · resumen semanal por isla
/nueva isla título [@2026-12-31] [~semanal] · crea una tarea
/hecha isla número · cierra una tarea
O escríbeme lo que quieras y te respondo con el estado real.
🎙 Con una nota de voz («examen el viernes a las diez») creo la misión.`;

const line = (t) => `• <a href="${esc(t.url)}">#${t.number}</a> ${esc(t.title)}${t.blocked ? " 🚧" : t.doing ? " ⏳" : ""}${t.repetir ? " 🔁" : ""}${t.due ? ` 📅 ${fecha(t.due)}` : ""}`;

function estado(s) {
  const T = s.totals;
  const active = s.islands.filter((i) => i.tasks.length || i.agents.length || i.done.length);
  const top = active
    .sort((a, b) => b.tasks.length - a.tasks.length)
    .slice(0, 15)
    .map((i) => `<b>${esc(i.name)}</b>: ${i.tasks.length} pendientes · ${i.agents.length} agentes · ${i.done.length} hechas`)
    .join("\n") + (active.length > 15 ? `\n…y ${active.length - 15} islas más` : "") + (s.islands.length > active.length ? `\n${s.islands.length - active.length} islas en calma` : "");
  return `🗼 <b>Estado</b>\n${T.open} pendientes · ${T.blocked} bloqueos · ${T.agents} agentes activos · ${T.done7d}/${s.weeklyGoal} hechas esta semana\n\n${top}`;
}

async function handle(text, s, replyTo, origin) {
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
      return s.islands.map((i) => `🏝 ${i.url ? `<a href="${esc(i.url)}">${esc(i.name)}</a>` : esc(i.name)} <code>${esc(i.id)}</code> · ${i.tasks.length} tareas`).join("\n") || "No hay islas.";
    case "/calendario":
      return agenda(s, Number(arg) || 30);
    case "/plan":
      return textoPlan(s, await leerConfig().catch(() => null));
    case "/movil": {
      if (!process.env.DASHBOARD_KEY) return "Define primero DASHBOARD_KEY en Vercel.";
      const c = enlacesCalendario(origin);
      return {
        text: `📲 <b>La torre en el móvil</b>\n1. Pulsa «Entrar» (vale 10 minutos). Si se abre dentro de Telegram, elige abrir en el navegador.\n2. En el menú del navegador, «Añadir a pantalla de inicio».\n\n📅 <b>Tus fechas en Google Calendar</b>\nAbre «Google Calendar» en un ordenador y acepta. Google lo refresca cada 12–24 horas. En iPhone puedes suscribirte con esta dirección:\n<code>${esc(c.ics)}</code>\nNo la compartas: quien la tenga ve tus fechas.`,
        extra: { reply_markup: { inline_keyboard: [[{ text: "🗼 Entrar", url: enlaceEntrada(origin) }, { text: "📅 Google Calendar", url: c.google }]] } },
      };
    }
    case "/resumen": {
      const [progreso, config] = await Promise.all([leerProgreso().catch(() => null), leerConfig().catch(() => null)]);
      return resumenDiario(s, { progreso, config });
    }
    case "/horario": {
      const c = await leerConfig(), D = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
      if (!c.horario.length) return "🏫 Aún no hay horario. Añádelo en la web, pestaña Clases.";
      return `🏫 <b>Horario</b>${enPausa(c, today()) ? ` (en pausa hasta el ${fecha(c.pausaHasta)})` : ""}\n` + D.map((d, k) => [d, c.horario.filter((x) => x.dia === k + 1)]).filter(([, l]) => l.length)
        .map(([d, l]) => `<b>${d}</b>\n${l.map((x) => `• ${x.inicio}–${x.fin} ${esc(x.nombre)}${x.aula ? ` · ${esc(x.aula)}` : ""}`).join("\n")}`).join("\n");
    }
    case "/nivel": {
      const p = await leerProgreso(), con = (l) => l.filter((x) => x.xp).slice(0, 8).map((x) => `• ${esc(x.name)}: nivel ${x.nivel} · ${x.xp} pts`).join("\n") || "Aún nada.";
      return `⭐ <b>Nivel ${p.total.nivel}</b> · ${p.total.xp} pts (faltan ${p.total.siguiente - p.total.xp})\n🔥 Racha: ${p.racha.actual} · mejor: ${p.racha.mejor}\n\n<b>Islas</b>\n${con(p.islas)}\n\n<b>Personajes</b>\n${con(p.personajes)}`;
    }
    case "/semana": {
      const p = await leerProgreso();
      return `${textoSemana(p.semana)}\n\n${textoSemana(p.anterior)}`;
    }
    case "/tareas": {
      const one = arg ? findIsland(arg, s.islands) : null;
      if (arg && !one) return `No encuentro la isla «${esc(arg)}». Mira los nombres con /islas.`;
      const islands = one ? [one] : s.islands;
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
      const dueWord = words.find((w) => /^@\d{4}-\d{2}-\d{2}$/.test(w));
      const repWord = words.find((w) => /^~/.test(w)), regla = repWord?.slice(1).toLowerCase();
      const title = words.filter((w) => w !== dueWord && w !== repWord).join(" ");
      if (!repo || !title) return "Uso: /nueva isla título de la tarea [@2026-12-31] [~semanal]";
      if (regla && !REGLAS.includes(regla)) return `Repeticiones posibles: ${REGLAS.map((r) => "~" + r).join(", ")}.`;
      if (dueWord && !esFecha(dueWord.slice(1))) return "Esa fecha no existe. Usa @AAAA-MM-DD.";
      const due = dueWord?.slice(1) || (regla ? today() : undefined);
      const body = `Creada desde Telegram (torre de control).${due ? `\n\nFecha límite: ${due}` : ""}${regla ? `\n${lineaRepetir(regla, due)}` : ""}`;
      const issue = await createIssue(repo, title, body);
      return `🆕 Tarea creada en <b>${esc(repo)}</b>: <a href="${esc(issue.html_url)}">#${issue.number} ${esc(issue.title)}</a>${due ? `\n📅 Vence el ${fecha(due)}` : ""}`;
    }
    case "/hecha": {
      const [isla, num] = rest;
      const repo = resolveRepo(isla, s.islands);
      const n = Number(String(num || "").replace("#", ""));
      if (!repo || !n) return "Uso: /hecha isla número";
      const { issue, siguiente } = await completar(repo, n);
      return `✅ Cerrada <a href="${esc(issue.html_url)}">#${issue.number} ${esc(issue.title)}</a>${siguiente ? `\n🔁 La siguiente, el ${fecha(siguiente.fecha)}` : ""}`;
    }
    default:
      if (cmd.startsWith("/")) return `No conozco ese comando.\n\n${HELP}`;
      return askClaude(text, s, { replyTo, horario: (await leerConfig().catch(() => null))?.horario });
  }
}

// Nota de voz: se transcribe y, si describe algo que hacer, se crea la misión. Si es una pregunta, se responde.
async function voz(nota, s, replyTo) {
  if (!process.env.GROQ_API_KEY) return "🎙 Las notas de voz están apagadas: falta la variable GROQ_API_KEY en Vercel.";
  if (!process.env.ANTHROPIC_API_KEY) return "🎙 Para entender las notas de voz falta la variable ANTHROPIC_API_KEY en Vercel.";
  if (nota.duration > MAX_SEGUNDOS) return `🎙 Esa nota es muy larga. Máximo ${MAX_SEGUNDOS / 60} minutos.`;
  const islas = s.islands.filter((i) => i.repos.length).map((i) => i.name);
  const dictado = await transcribir(nota.file_id, islas);
  if (!dictado) return "🎙 No he oído nada en esa nota.";
  const oido = `🎙 <i>«${esc(dictado)}»</i>`;
  const m = await interpretarMision(dictado, islas);
  if (!m) return `${oido}\n\n${await askClaude(dictado, s, { replyTo, horario: (await leerConfig().catch(() => null))?.horario })}`;
  if (!esFecha(m.fecha)) m.fecha = m.repetir ? today() : "";
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(m.hora)) m.hora = "";
  const c = await crearMision(m, { sinFecha: true, origen: "Dictada al bot de la Torre de control." });
  const ICONO = { examen: "🎓 Examen", entrega: "📦 Entrega", evento: "📅 Evento", tarea: "⚑ Tarea" };
  return {
    text: `${oido}\n\n${ICONO[c.clase]} en <b>${esc(c.island)}</b>: <a href="${esc(c.url)}">${esc(c.title)}</a>\n${c.due ? `📅 ${fecha(c.due)}${c.hora ? ` a las ${c.hora}` : ""}` : "📅 Sin fecha"}${c.repetir ? ` · 🔁 ${c.repetir}` : ""}`,
    extra: { reply_markup: { inline_keyboard: [[{ text: "↩️ Deshacer", callback_data: `fuera:${huella(c.repo)}:${c.number}` }]] } },
  };
}

// Botones de los mensajes: integrar una PR (con confirmación) y deshacer una misión dictada.
async function boton(q) {
  const [accion, h, num, sha] = String(q.data || "").split(":"), n = Number(num);
  let r = { aviso: "No conozco ese botón." };
  try {
    if (["pr", "si", "no"].includes(accion) && n && sha) r = await pulsar(accion, h, n, sha);
    else if (accion === "fuera" && n) {
      const repo = await repoDe(h);
      if (!repo) r = { aviso: "Ese repositorio ya no es una isla de la torre.", alerta: true };
      else { await editIssue(repo, n, { state: "closed", state_reason: "not_planned" }); r = { aviso: "Misión deshecha.", botones: { inline_keyboard: [[{ text: "↩️ Deshecha", callback_data: "nada" }]] } }; }
    } else if (accion === "nada") r = { aviso: "Ya está deshecha." };
  } catch (e) { r = { aviso: `⚠️ ${e.message}`, alerta: true }; }
  // Si Telegram da por caducada la pulsación, el cambio de botones debe llegar igual.
  await tg("answerCallbackQuery", { callback_query_id: q.id, text: r.aviso.slice(0, 200), show_alert: !!r.alerta }).catch((e) => console.error(e.message));
  if (r.botones) await tg("editMessageReplyMarkup", { chat_id: q.message.chat.id, message_id: q.message.message_id, reply_markup: r.botones }).catch((e) => console.error(e.message));
}

// Telegram repite un envío si tardamos en contestar: así no se crea dos veces la misma misión.
const vistos = new Set();
function repetido(id) {
  if (id === undefined) return false;
  if (vistos.has(id)) return true;
  vistos.add(id); if (vistos.size > 200) vistos.delete(vistos.values().next().value);
  return false;
}

export async function POST(request) {
  // Telegram manda este encabezado si registramos el webhook con secret_token.
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (!secret || !safeEqual(request.headers.get("x-telegram-bot-api-secret-token") || "", secret))
    return json({ error: "no autorizado" }, 401);

  const update = await request.json();
  if (repetido(update.update_id)) return json({ ok: true });
  if (update.callback_query) {
    const q = update.callback_query, owner = process.env.TELEGRAM_CHAT_ID;
    if (owner && String(q.message?.chat?.id) === String(owner)) await boton(q);
    return json({ ok: true });
  }
  const msg = update.message || update.edited_message;
  const nota = update.message?.voice || update.message?.audio;
  if (!msg?.text && !nota) return json({ ok: true });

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
    const previo = msg.reply_to_message?.text;
    const r = nota ? await voz(nota, state, previo) : await handle(msg.text, state, previo, new URL(request.url).origin);
    await (r.text ? send(r.text, chatId, r.extra) : send(r, chatId));
  } catch (e) {
    await send(`⚠️ Error en la torre: ${esc(e.message).slice(0, 500)}`, chatId);
  }
  return json({ ok: true });
}
