// Envío de mensajes con la Bot API de Telegram.
const base = () => {
  const t = process.env.TELEGRAM_BOT_TOKEN;
  if (!t) throw new Error("Falta la variable TELEGRAM_BOT_TOKEN");
  return `https://api.telegram.org/bot${t}`;
};

export async function tg(method, payload) {
  const res = await fetch(`${base()}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const json = await res.json();
  if (!json.ok) throw new Error(`Telegram ${method}: ${json.description}`);
  return json.result;
}

// Escapa texto para parse_mode HTML de Telegram.
export const esc = (s = "") => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export async function send(text, chatId = process.env.TELEGRAM_CHAT_ID, extra = {}) {
  if (!chatId) throw new Error("Falta la variable TELEGRAM_CHAT_ID");
  // Telegram corta en 4096 caracteres.
  const chunks = [];
  for (let i = 0; i < text.length; i += 4000) chunks.push(text.slice(i, i + 4000));
  const { reply_markup, ...resto } = extra;
  for (const [i, chunk] of chunks.entries()) {
    const payload = { chat_id: chatId, text: chunk, disable_web_page_preview: true, ...resto };
    if (reply_markup && i === chunks.length - 1) payload.reply_markup = reply_markup; // los botones, en el último trozo
    try {
      await tg("sendMessage", { ...payload, parse_mode: "HTML" });
    } catch (e) {
      // Si el HTML no es válido para Telegram, se manda como texto plano.
      if (!/parse entities/i.test(e.message)) throw e;
      await tg("sendMessage", { ...payload, text: chunk.replace(/<[^>]+>/g, "") });
    }
  }
}
