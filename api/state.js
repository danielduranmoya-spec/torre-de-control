// GET /api/state → estado de todas las islas para el panel.
import { readState } from "../lib/github.js";
import { dashboardAllowed, json, recordar } from "../lib/auth.js";

export async function GET(request) {
  if (!dashboardAllowed(request)) return json({ error: "clave incorrecta" }, 401);
  try {
    const state = await readState();
    state.rutina = !!(process.env.CLAUDE_ROUTINE_URL && process.env.CLAUDE_ROUTINE_TOKEN);
    state.bot = process.env.TELEGRAM_BOT_USERNAME || null;
    return json(state, 200, { "Cache-Control": "private, max-age=10", ...recordar(request) });
  } catch (e) {
    return json({ error: e.message }, 500);
  }
}
