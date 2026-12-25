// Notas de voz del bot: Groq (Whisper) las pasa a texto.
import { tg } from "./telegram.js";

export const MAX_SEGUNDOS = 300;

export async function transcribir(fileId, nombres = []) {
  const { file_path } = await tg("getFile", { file_id: fileId });
  const audio = await fetch(`https://api.telegram.org/file/bot${process.env.TELEGRAM_BOT_TOKEN}/${file_path}`);
  if (!audio.ok) throw new Error(`no pude descargar la nota de voz (${audio.status})`);
  const form = new FormData();
  form.set("file", new Blob([await audio.arrayBuffer()]), "nota.ogg"); // Telegram la llama .oga y Groq solo acepta .ogg
  form.set("model", "whisper-large-v3");
  form.set("language", "es");
  // El contexto ayuda a escribir bien los nombres de islas y asignaturas (máximo 224 tokens).
  form.set("prompt", `Misiones, exámenes y entregas. Nombres: ${nombres.join(", ")}`.slice(0, 500));
  const res = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", { method: "POST", headers: { Authorization: `Bearer ${process.env.GROQ_API_KEY.trim()}` }, body: form });
  const out = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Groq no pudo transcribir (${res.status}): ${String(out.error?.message || "sin detalle").slice(0, 200)}`);
  return String(out.text || "").trim();
}
