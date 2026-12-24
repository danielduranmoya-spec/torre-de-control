// Prueba las funciones contra un GitHub, un Telegram y un Claude Code simulados.
import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";

const YO = "danielduranmoya-spec", AG = `${YO}/agenda`;
Object.assign(process.env, { GITHUB_TOKEN: "t", DASHBOARD_KEY: "k", CRON_SECRET: "c", TELEGRAM_BOT_TOKEN: "b", TELEGRAM_CHAT_ID: "1", GITHUB_WEBHOOK_SECRET: "w" });
delete process.env.ANTHROPIC_API_KEY; delete process.env.VERCEL_ENV;
const issues = new Map(), tg = [], fires = []; let fallaRutina = false;
const groq = [], claude = [], merges = []; let dictado = "", respuesta = "", fallaMerge = 0;
const lista = (r) => { if (!issues.has(r)) issues.set(r, []); return issues.get(r); };
const R = (d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { "content-type": "application/json" } });
globalThis.fetch = async (u, o = {}) => {
  const url = new URL(u), body = typeof o.body === "string" ? JSON.parse(o.body) : null;
  if (url.host === "api.groq.com") { groq.push(o.body); return R({ text: dictado }); }
  if (url.pathname.startsWith("/file/bot")) return new Response("audio");
  if (url.pathname.endsWith("/getFile")) return R({ ok: true, result: { file_path: "voice/file_1.oga" } });
  if (url.host === "api.anthropic.com" && url.pathname === "/v1/messages") { claude.push(body); return R({ type: "message", role: "assistant", stop_reason: "end_turn", content: [{ type: "text", text: respuesta }] }); }
  if (url.host === "api.telegram.org") { tg.push({ metodo: url.pathname.split("/").pop(), ...body }); return R({ ok: true, result: {} }); }
  if (url.host === "api.anthropic.com") { fires.push({ url: String(url), body, h: o.headers }); return fallaRutina ? R({ error: { message: "límite" } }, 429) : R({ claude_code_session_url: "https://claude.ai/code/session_1" }); }
  assert.equal(url.host, "api.github.com");
  if (url.pathname === "/user/repos") return R([{ full_name: AG, name: "agenda", description: "Agenda: Agenda", topics: [] }]);
  if (url.pathname.endsWith("/actions/runs")) return R({ workflow_runs: [] });
  let m = url.pathname.match(/^\/repos\/([^/]+\/[^/]+)\/pulls\/(\d+)(\/files|\/merge)?$/);
  if (m) {
    const pr = lista(m[1]).find((x) => x.number === Number(m[2]));
    if (m[3] === "/files") return R([{ filename: "a.js", additions: 3, deletions: 1 }]);
    if (m[3] === "/merge") { merges.push(body); if (fallaMerge) return R({ message: "no" }, fallaMerge); pr.merged = true; pr.state = "closed"; return R({ merged: true }); }
    return R(pr);
  }
  m = url.pathname.match(/^\/repos\/([^/]+\/[^/]+)$/); if (m) return R({ private: m[1] === AG });
  m = url.pathname.match(/^\/repos\/([^/]+\/[^/]+)\/issues(?:\/(\d+))?$/); assert.ok(m, url.pathname);
  const l = lista(m[1]);
  if (o.method === "POST") { const it = { number: l.length + 1, state: "open", user: { login: YO }, created_at: new Date().toISOString(), updated_at: new Date().toISOString(), html_url: "https://github.com/x", assignees: [], ...body, labels: (body.labels || []).map((name) => ({ name })) }; l.push(it); return R(it, 201); }
  if (m[2]) {
    const it = l.find((x) => x.number === Number(m[2])); if (!it) return R({}, 404);
    if (o.method === "PATCH") { Object.assign(it, body, body.labels ? { labels: body.labels.map((name) => ({ name })) } : {}); if (body.state === "closed") it.closed_at = new Date().toISOString(); }
    return R(it);
  }
  const st = url.searchParams.get("state");
  return R(Number(url.searchParams.get("page") || 1) > 1 ? [] : l.filter((x) => st === "all" || x.state === st));
};
const req = (method, body, h = {}) => new Request("https://t.app/api", { method, headers: { "x-dashboard-key": "k", ...h }, body: body ? JSON.stringify(body) : undefined });
const { today, sumar } = await import("../lib/fechas.js");
const hook = async (event, p) => {
  const { POST } = await import("../api/github-webhook.js"), raw = JSON.stringify(p);
  return POST(new Request("https://t.app", { method: "POST", body: raw, headers: { "x-github-event": event, "x-hub-signature-256": "sha256=" + crypto.createHmac("sha256", "w").update(raw).digest("hex") } }));
};

let uid = 1;
const bot = async (u) => {
  process.env.TELEGRAM_WEBHOOK_SECRET = "s"; tg.length = 0;
  await (await import("../api/telegram.js")).POST(new Request("https://t.app/api/telegram", { method: "POST", headers: { "x-telegram-bot-api-secret-token": "s" }, body: JSON.stringify({ update_id: uid++, ...u }) }));
  return [...tg];
};
const pulsa = (data, chat = 1) => bot({ callback_query: { id: "q", data, message: { message_id: 5, chat: { id: chat } } } });

test("misión recurrente: crear, completar y sin duplicados por el webhook", async () => {
  const { POST, PATCH } = await import("../api/tareas.js");
  const a = await (await POST(req("POST", { titulo: "Repasar", fecha: today(), repetir: "semanal", tipo: "entrega" }))).json();
  assert.equal(a.mision.repetir, "semanal");
  assert.equal((await POST(req("POST", { titulo: "x", fecha: "2026-02-30" }))).status, 400);
  const b = await (await PATCH(req("PATCH", { repo: AG, number: 1 }))).json();
  assert.equal(b.siguiente.due, sumar(today(), 7)); assert.equal(b.siguiente.clase, "entrega");
  await hook("issues", { action: "closed", issue: lista(AG)[0], repository: { name: "agenda", full_name: AG } });
  assert.equal(lista(AG).length, 2);
  await PATCH(req("PATCH", { repo: AG, number: 1 })); assert.equal(lista(AG).length, 2);
  await PATCH(req("PATCH", { repo: AG, number: 2, accion: "parar" }));
  assert.doesNotMatch(lista(AG)[1].body, /Repetir:/);
  // una issue ajena no genera series
  const ajena = { number: 99, title: "spam", body: "Repetir: diaria", user: { login: "otro" }, state: "closed", html_url: "https://x", labels: [] };
  await hook("issues", { action: "closed", issue: ajena, repository: { name: "agenda", full_name: AG } });
  assert.equal(lista(AG).length, 2);
});
test("horario: se guarda en la Agenda y no sale como tarea", async () => {
  const { GET, PUT } = await import("../api/horario.js");
  const h = { horario: [{ isla: "x", nombre: "Alquimia", dia: 1, inicio: "10:00", fin: "11:00", aula: "" }], pausaHasta: null };
  assert.equal((await PUT(req("PUT", h))).status, 200);
  assert.deepEqual(await (await GET(req("GET"))).json(), h);
  const s = await (await (await import("../api/state.js")).GET(req("GET"))).json();
  assert.ok(!s.islands.flatMap((i) => i.tasks).some((t) => /configuración/.test(t.title)));
});
test("agentes: lanza, sale en la isla con su personaje y deshace si Claude falla", async () => {
  const { POST } = await import("../api/agentes.js"), repo = `${YO}/crm-izone`;
  assert.equal((await POST(req("POST", { isla: "CRM iZone", titulo: "a" }))).status, 501);
  Object.assign(process.env, { CLAUDE_ROUTINE_URL: "https://api.anthropic.com/v1/claude_code/routines/trig_1/fire", CLAUDE_ROUTINE_TOKEN: "sk" });
  assert.equal((await POST(req("POST", { isla: "CRM iZone", titulo: "a" }, { "x-dashboard-key": "mal" }))).status, 401);
  const r = await POST(req("POST", { isla: "CRM iZone", titulo: "Exportar a PDF", encargo: "Botón de exportar", personaje: "hielo" }));
  assert.equal(r.status, 201); assert.match(fires[0].body.text, /Closes #1/);
  const { readState } = await import("../lib/github.js");
  let isl = (await readState({ fresh: true })).islands.find((i) => i.name === "CRM iZone");
  assert.equal(isl.agents[0].kind, "hilo"); assert.equal(isl.agents[0].personaje, "Hielo"); assert.equal(isl.agents[0].url, "https://claude.ai/code/session_1");
  const pr = { number: 2, title: "PDF", body: "Closes #1", state: "open", pull_request: {}, user: { login: YO }, labels: [], html_url: "https://x", head: { sha: "a".repeat(40), ref: "x", repo: { full_name: repo } }, merged: false, mergeable_state: "clean", additions: 3, deletions: 1, changed_files: 1, created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
  lista(repo).push(pr);
  isl = (await readState({ fresh: true })).islands.find((i) => i.name === "CRM iZone");
  assert.deepEqual(isl.agents.map((a) => [a.kind, a.personaje]), [["pr", "Hielo"]]);
  tg.length = 0; await hook("pull_request", { action: "opened", pull_request: pr, repository: { name: "crm-izone", full_name: repo } });
  assert.match(tg[0].text, /ha abierto su PR/); assert.match(tg[0].text, /1 archivo · \+3 −1/);
  // Integrar pide confirmación y no integra nada que no hayas visto
  const { data } = { data: tg[0].reply_markup.inline_keyboard[0][0].callback_data };
  assert.ok(Buffer.byteLength(data) <= 64);
  let b = await pulsa(data, 999); assert.equal(b.length, 0); // otro chat
  b = await pulsa(data); assert.equal(merges.length, 0);
  const si = b.at(-1).reply_markup.inline_keyboard[0][0].callback_data; assert.match(si, /^si:/);
  pr.head.sha = "b".repeat(40);
  b = await pulsa(si); assert.equal(merges.length, 0); assert.match(b[0].text, /ha añadido cambios/);
  const si2 = b.at(-1).reply_markup.inline_keyboard[0][0].callback_data.replace(/^pr/, "si");
  fallaMerge = 403; b = await pulsa(si2); assert.match(b[0].text, /token/); fallaMerge = 0;
  b = await pulsa(si2); assert.match(b[0].text, /Integrada/); assert.equal(merges.at(-1).sha, pr.head.sha);
  b = await pulsa(si2); assert.match(b[0].text, /Ya estaba/);
  fallaRutina = true;
  assert.equal((await POST(req("POST", { isla: "CRM iZone", titulo: "Otra" }))).status, 502);
  assert.equal(lista(repo).at(-1).state_reason, "not_planned");
});
test("chat y agentes cerrados si no hay DASHBOARD_KEY", async () => {
  delete process.env.DASHBOARD_KEY;
  assert.equal((await (await import("../api/chat.js")).POST(req("POST", { mensajes: [{ de: "yo", texto: "hola" }] }))).status, 403);
  process.env.DASHBOARD_KEY = "k";
  assert.match((await (await (await import("../api/chat.js")).POST(req("POST", { mensajes: [{ de: "yo", texto: "hola" }] }))).json()).texto, /ANTHROPIC_API_KEY/);
});
test("resumen de la mañana y comandos", async () => {
  tg.length = 0;
  const { GET } = await import("../api/recordatorio.js");
  assert.equal((await GET(req("GET"))).status, 401);
  assert.equal((await GET(req("GET", null, { authorization: "Bearer c" }))).status, 200);
  assert.match(tg[0].text, /Pendiente por isla/); assert.match(tg[0].text, /Nivel/);
  process.env.TELEGRAM_WEBHOOK_SECRET = "s";
  const { POST } = await import("../api/telegram.js");
  for (const [c, re] of [["/horario", /Alquimia/], ["/nivel", /Racha/], ["/semana", /Semana del/], ["/resumen", /Vence hoy/], ["/nueva agenda Regar ~diaria", /Tarea creada/]]) {
    tg.length = 0;
    await POST(new Request("https://t.app", { method: "POST", headers: { "x-telegram-bot-api-secret-token": "s" }, body: JSON.stringify({ message: { text: c, chat: { id: 1 } } }) }));
    assert.match(tg[0].text, re, c);
  }
  assert.match(lista(AG).at(-1).body, /Repetir: diaria/);
});
test("las vistas previas no mandan avisos", async () => {
  process.env.VERCEL_ENV = "preview"; tg.length = 0;
  await (await import("../api/avisos.js")).GET(req("GET", null, { authorization: "Bearer c" }));
  await (await import("../api/recordatorio.js")).GET(req("GET", null, { authorization: "Bearer c" }));
  assert.equal(tg.length, 0); delete process.env.VERCEL_ENV;
});
test("nota de voz: crea la misión, no la duplica y se puede deshacer", async () => {
  const voice = { message: { voice: { file_id: "f", duration: 4 }, chat: { id: 1 } } };
  assert.match((await bot(voice))[0].text, /GROQ_API_KEY/);
  Object.assign(process.env, { GROQ_API_KEY: "g", ANTHROPIC_API_KEY: "a" });
  dictado = "examen de alquimia el viernes a las diez"; const f = sumar(today(), 3);
  respuesta = JSON.stringify({ crear: true, titulo: "Examen de Alquimia", fecha: f, hora: "10:00", tipo: "examen", isla: "", repetir: "", nota: "" });
  const antes = lista(AG).length;
  let r = await bot({ ...voice, update_id: 7000 });
  assert.match(r[0].text, /Examen en <b>Agenda<\/b>/); assert.match(r[0].text, /a las 10:00/);
  assert.equal(groq[0].get("file").name, "nota.ogg");
  assert.equal(claude.at(-1).output_config.format.type, "json_schema");
  await bot({ ...voice, update_id: 7000 }); assert.equal(lista(AG).length, antes + 1);
  assert.match(lista(AG).at(-1).body, new RegExp(`Fecha límite: ${f}\\nHora: 10:00\\nTipo: examen`));
  await pulsa(r[0].reply_markup.inline_keyboard[0][0].callback_data);
  assert.equal(lista(AG).at(-1).state_reason, "not_planned");
  respuesta = JSON.stringify({ crear: false, titulo: "", fecha: "", hora: "", tipo: "tarea", isla: "", repetir: "", nota: "" });
  await bot(voice); assert.equal(lista(AG).length, antes + 1);
  delete process.env.ANTHROPIC_API_KEY;
});
test("sesión recordada: enlace del bot, cookie firmada y calendario", async () => {
  const { GET } = await import("../api/state.js"), con = (h) => GET(new Request("https://t.app/api/state", { headers: h }));
  assert.equal((await con({})).status, 401); assert.equal((await con({ cookie: `torre=${Date.now() + 1e9}.falsa` })).status, 401);
  assert.match((await con({ "x-dashboard-key": "k" })).headers.get("set-cookie"), /^torre=.*HttpOnly; Secure; SameSite=Lax/);
  const [[entrar, google]] = (await bot({ message: { text: "/movil", chat: { id: 1 } } }))[0].reply_markup.inline_keyboard;
  const E = (await import("../api/entrar.js")).GET;
  const cookie = (await E(new Request(entrar.url))).headers.get("set-cookie").split(";")[0];
  const ok = await con({ cookie }); assert.equal(ok.status, 200); assert.equal(ok.headers.get("set-cookie"), null);
  const t = new URL(entrar.url).searchParams.get("t");
  assert.equal((await con({ cookie: `torre=${t}` })).status, 401); // un enlace no sirve como sesión
  assert.equal((await E(new Request("https://t.app/api/entrar?t=1.x"))).headers.get("set-cookie"), null);
  process.env.DASHBOARD_KEY = "otra"; assert.equal((await con({ cookie })).status, 401); process.env.DASHBOARD_KEY = "k";
  const C = (await import("../api/calendario.js")).GET, ics = new URL(google.url).searchParams.get("cid").replace("webcal:", "https:");
  const r = await C(new Request(ics)); assert.equal(r.status, 200); assert.match(await r.text(), /BEGIN:VEVENT/);
  assert.equal((await C(new Request("https://t.app/api/calendario?t=x"))).status, 401);
  assert.equal((await C(new Request("https://t.app/api/calendario?enlace=1"))).status, 401);
});
