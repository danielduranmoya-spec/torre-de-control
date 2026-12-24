// Torre de control: mapa de islas, cámara, panel lateral y calendario.
{
// ================= Utilidades =================
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const hash = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const rng = (seed) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch {} } };
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const ago = (iso) => { const m = Math.round((Date.now() - new Date(iso)) / 60000); return m < 60 ? `hace ${m} min` : m < 1440 ? `hace ${Math.round(m / 60)} h` : `hace ${Math.round(m / 1440)} d`; };
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const todayStr = () => ymd(new Date());
const daysTo = (d) => Math.round((new Date(d + "T00:00:00") - new Date(todayStr() + "T00:00:00")) / 864e5);
const fdate = (d, o = { day: "numeric", month: "short" }) => new Date(d + "T12:00:00").toLocaleDateString("es-ES", o);
const islColor = (id) => `hsl(${hash(id) % 360} 75% 64%)`;
const WCOL = ["#ff8f6b", "#b98cff", "#7de39b", "#f0d36b", "#6fb8ff", "#ff7fb5"];
// Aspectos de los agentes: personajes pixel art propios inspirados en los arquetipos de Gotham.
// Cada agente recibe uno fijo según su PR o workflow. Los apodos son solo internos.
const SKINS = [
  { n: "Bufón", p: { G: "#3fae4a", W: "#f2f2ee", K: "#111318", R: "#d8303a", P: "#6a3aa0", O: "#e08a2a" },
    s: [".GGGGG.", "GGWWWGG", ".WKWKW.", ".WRRRW.", "..WWW..", ".PPOPP.", "PPPOPPP", ".PPPPP.", ".PP.PP."] },
  { n: "Enigma", p: { H: "#2d7a34", P: "#6a3aa0", S: "#e6c3a0", K: "#111318", G: "#4cc152", Y: "#ffd54a" },
    s: ["..HHH..", ".HPPPH.", "HHHHHHH", ".SKSKS.", ".SSSSS.", ".GGYGG.", "GGGYGGG", ".GGGGG.", ".GG.GG."] },
  { n: "Pingüino", p: { K: "#15161c", S: "#e8d2c0", N: "#d99a6c", O: "#ffc35c", W: "#f2f2ee" },
    s: ["..KKK..", "..KKK..", ".KKKKK.", ".SKSOS.", "..SNS..", ".KWWWK.", "KKWWWKK", ".KKKKK.", "..O.O.."] },
  { n: "Gata", p: { K: "#1a1a24", Y: "#ffd54a", S: "#e6c3a0", V: "#3a2a4a" },
    s: [".K...K.", ".KK.KK.", ".KKKKK.", ".KYKYK.", ".KSSSK.", "..KKK..", ".KVVVK.", ".KKKKK.", ".KK.KK."] },
  { n: "Espantapájaros", p: { B: "#4a3a22", L: "#c9a36a", K: "#1a1208", T: "#6b4f2a" },
    s: ["..BBB..", "BBBBBBB", ".LLLLL.", ".LKLKL.", ".LKKKL.", "..LLL..", ".BTTTB.", "BTTTTTB", ".T.T.T."] },
  { n: "Dos Caras", p: { K: "#15161c", S: "#e6c3a0", R: "#8a3a5a", W: "#e8e8ee", G: "#7a7f8a" },
    s: ["..KKG..", ".SSSRR.", ".SKSKR.", ".SSSRR.", "..SSR..", ".KKWWW.", "KKKWWWW", ".KKWWW.", ".KK.WW."] },
  { n: "Hiedra", p: { R: "#c8402a", V: "#7fc46a", K: "#1a2a14", L: "#2f8a3a" },
    s: [".RRRRR.", "RRVVVRR", "RVKVKVR", "RVVVVVR", "..VVV..", ".LLLLL.", "LLLLLLL", ".LLLLL.", "..L.L.."] },
  { n: "Hielo", p: { C: "#bfeaff", R: "#ff4a4a", S: "#c8d4e0", A: "#5a8fc8" },
    s: [".CCCCC.", "CCCCCCC", "CRSSSRC", "CSSSSSC", ".CCCCC.", ".AAAAA.", "AAAAAAA", ".AAAAA.", ".AA.AA."] },
  { n: "Coloso", p: { K: "#1c1c24", W: "#e8e8ee", S: "#c79a76", A: "#3a3a44", T: "#5ad46a" },
    s: [".KKKKK.", "KKWKWKK", "KKKKKKK", ".KSSSK.", "..KTK..", "SAAAAAS", "SAAAAAS", ".AAAAA.", ".AA.AA."] },
  { n: "Arlequín", p: { R: "#d8303a", B: "#2a3a8a", W: "#f2f2ee", K: "#111318" },
    s: ["RR...BB", ".RWWWB.", ".WKWKW.", ".WWRWW.", "..WWW..", ".RRKKK.", "RRRKKKK", ".RRKKK.", ".RR.KK."] },
  { n: "Mayordomo", p: { G: "#b8bcc4", S: "#e6c3a0", K: "#15161c", W: "#f2f2ee" },
    s: [".GGGGG.", ".GSSSG.", ".SKSKS.", ".SGGGS.", "..SSS..", ".KWKWK.", "KKKWKKK", ".KKKKK.", ".KK.KK."] },
  { n: "Comisario", p: { G: "#b8bcc4", S: "#e6c3a0", K: "#15161c", T: "#b28a5a" },
    s: [".GGGGG.", ".SSSSS.", ".GKSKG.", ".SGGGS.", "..SSS..", ".TTTTT.", "TTTTTTT", ".TTTTT.", ".TT.TT."] },
  { n: "Petirrojo", p: { K: "#15161c", S: "#e6c3a0", R: "#d8303a", Y: "#ffd54a", G: "#3a8a3a" },
    s: [".KKKKK.", ".KSSSK.", ".SKSKS.", ".SSSSS.", "..SSS..", "YRRRRRY", "YRRYRRY", "YGGGGGY", ".GG.GG."] },
];
// El equipo elegido por Daniel: solo estos seis salen en el mapa y en los avisos
const EQUIPO = ["Bufón", "Enigma", "Pingüino", "Dos Caras", "Hielo", "Comisario"];
const TEAM = SKINS.filter((s) => EQUIPO.includes(s.n));
const skinOf = (a) => TEAM.find((k) => k.n === a.personaje) || TEAM[hash(a.url && a.url !== "#" ? a.url : `${a.repo}|${a.kind}|${a.number}|${a.title}`) % TEAM.length];
function drawSkin(c, sk, X, Y) {
  // X,Y: centro de los pies
  const x0 = X - 3, y0 = Y - 9;
  sk.s.forEach((row, r) => { for (let k = 0; k < 7; k++) { const ch = row[k]; if (ch !== ".") { c.fillStyle = sk.p[ch]; c.fillRect(x0 + k, y0 + r, 1, 1); } } });
}
const skinURLs = new Map();
function skinURL(sk) {
  if (skinURLs.has(sk.n)) return skinURLs.get(sk.n);
  const cv = document.createElement("canvas"); cv.width = 9; cv.height = 11;
  drawSkin(cv.getContext("2d"), sk, 4, 10);
  const u = cv.toDataURL(); skinURLs.set(sk.n, u); return u;
}
const skinImg = (sk) => { const d = window.Agentes && window.Agentes.byName(sk.n); return d ? `<img class="skin cara" src="${window.Agentes.face(d)}" alt="" title="${esc(sk.n)}">` : `<img class="skin" src="${skinURL(sk)}" alt="" title="${esc(sk.n)}">`; };
function dueChip(d) {
  if (!d) return "";
  const n = daysTo(d);
  const txt = n === 0 ? "hoy" : n === 1 ? "mañana" : n < 0 ? `vencida ${fdate(d)}` : fdate(d);
  return `<span class="due ${n < 0 ? "late" : n <= 2 ? "soon" : ""}">📅 ${esc(txt)}</span>`;
}

// ================= Datos de ejemplo (sin servidor) =================
function demoState() {
  const now = Date.now();
  const iso = (h) => new Date(now - h * 3600e3).toISOString();
  const day = (n) => ymd(new Date(now + n * 864e5));
  let seq = 0;
  const I = (name, tipo, tasks, agents, workers, done, grupo = "Proyectos") => {
    const id = name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-");
    const repo = "demo/" + id;
    const T = tasks.map(([title, o = {}], k) => ({ key: `${repo}#${k + 1}`, repo, repoName: id, number: k + 1, title, url: "#", labels: [], assignees: o.a || [], blocked: !!o.b, doing: !!o.d || !!(o.a && o.a.length), due: o.due != null ? day(o.due) : null, hora: o.h || null, evento: !!o.ev, clase: o.c || (o.ev ? "evento" : "tarea"), repetir: o.r || null, createdAt: iso(200 - k), updatedAt: iso(k) }));
    const A = agents.map(([kind, title, by, link]) => ({ kind, repo, title, by, bot: /claude|bot|actions/.test(by), number: 40 + ++seq, url: "#", tasks: link ? [`${repo}#${link}`] : [] }));
    const W = workers.map(([login, keys]) => ({ login, bot: /claude/.test(login), tasks: keys.length, doing: keys.map((k) => `#${k} ${tasks[k - 1][0]}`), taskKeys: keys.map((k) => `${repo}#${k}`) }));
    return { id, name, tipo, grupo, repos: [repo], url: "#", description: "Proyecto de ejemplo", tasks: T, agents: A, workers: W, done: done.map(([t, h], k) => ({ number: 90 + k, repo, title: t, url: "#", type: "issue", closedAt: iso(h) })) };
  };
  return {
    demo: true, generatedAt: new Date().toISOString(), weeklyGoal: 10, bot: null, rate: { remaining: 4980, limit: 5000 }, errors: [],
    islands: [
      I("Torre de control", "laboratorio", [["Calendario de fechas límite", { a: ["daniel"], due: 0 }], ["Zoom por isla con agentes", { d: true, due: 1 }], ["Recordatorio diario por Telegram", { due: 3 }], ["Probar el bot en el móvil"]], [["pr", "Calendario y zoom de islas", "claude", 2], ["workflow", "Desplegar en Vercel", "github-actions"]], [["daniel", [1]]], [["Batseñal nueva", 3], ["Webhooks de GitHub", 26]]),
      I("CV Almendralejo", "ciudad", [["Galería de partidos", { a: ["daniel"], due: 5 }], ["Calendario de la liga", { due: 9 }], ["Patrocinadores en el pie"], ["Optimizar el modelo 3D", { b: true }], ["Formulario de socios", { due: -2 }]], [["pr", "Galería con lightbox", "claude", 1]], [["daniel", [1]]], [["Hero con balón 3D", 40]]),
      I("CRM iZone", "fabrica", [["Importar clientes desde CSV", { a: ["claude"], due: 2 }], ["Panel de ventas", { d: true }], ["Permisos por rol", { b: true, due: -1 }], ["Exportar a PDF"], ["Emails automáticos", { due: 14 }], ["Búsqueda global"]], [["pr", "Importador CSV", "claude", 1], ["pr", "Gráfica de ventas", "daniel", 2]], [["claude", [1]], ["daniel", [2]]], [["Login con Google", 30], ["Ficha de cliente", 70]]),
      I("Lara Fotografías", "catedral", [["Portfolio de bodas", { due: 6 }], ["Reservas de sesión", { a: ["daniel"] }]], [], [["daniel", [2]]], [["Galería en masonry", 50]]),
      I("Life App", "jardin", [["Hábitos diarios", { a: ["daniel"], due: 4 }], ["Recordatorios", { d: true }], ["Gráfica semanal"]], [["pr", "Racha de hábitos", "claude", 1]], [["daniel", [1]]], []),
      I("La Valenciana", "puerto", [["Carta de helados", { due: 8 }], ["Mapa de la tienda"]], [["pr", "Carta con filtros", "claude", 1]], [], [["Logo vectorial", 90]]),
      I("Santuario Brainrot", "catedral", [], [], [], [["Vídeo de presentación", 120]]),
      I("Web personal", "ciudad", [["Caso de estudio Melli", { due: 11 }]], [], [], [["Modo oscuro", 20]]),
      I("Melli 3D", "laboratorio", [], [], [], [["Abeja guiada por scroll", 60]]),
      I("Criptografía", "ciudad", [["Práctica de cifrado", { a: ["daniel"], due: 2, c: "entrega" }], ["Examen parcial", { due: 7, h: "09:00", c: "examen" }]], [], [["daniel", [1]]], [], "Asignaturas"),
      I("Astronomía", "puerto", [["Mapa estelar", { due: 6, c: "entrega" }], ["Examen final", { due: 24, h: "16:00", c: "examen" }]], [], [], [["Resumen tema 2", 30]], "Asignaturas"),
      I("Agenda", "catedral", [["Cita en el dentista", { due: 1, h: "10:30", ev: true }], ["Pagar la cuota del gimnasio", { due: 0, r: "mensual" }], ["Cena de Navidad", { due: 3, h: "21:00", ev: true }]], [], [], [], "Agenda"),
    ],
  };
}
function totalsOf(s) {
  const I = s.islands;
  return {
    open: I.reduce((n, i) => n + i.tasks.length, 0),
    blocked: I.reduce((n, i) => n + i.tasks.filter((t) => t.blocked).length + i.agents.filter((a) => a.blocked).length, 0),
    done7d: I.reduce((n, i) => n + i.done.length, 0),
    agents: I.reduce((n, i) => n + i.agents.length, 0),
    workers: new Set(I.flatMap((i) => i.workers.map((w) => w.login))).size,
  };
}

// ================= Estado de la interfaz =================
let state = null, prev = null, selected = store.get("torre.sel") || null, tab = "tareas", filter = "todas", query = "", mode = "live";
let calMonth = (() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); })(), calDay = null, hlKey = null;

// ================= Lienzo y cámara =================
const cv = $("cv"), ctx = cv.getContext("2d"), main = $("main");
let VW = 800, VH = 600;
const cam = { x: 0, y: 0, s: 1 }, camT = { x: 0, y: 0, s: 1 }, fit = { x: 0, y: 0, s: 1 };
let view = "overview"; // overview | island | free
let towerGfx = null, gfx = [], pos = [], skyGfx = null, skyDia = null, drops = [], shimmer = [], fogs = [], flares = [];
let flash = 0, nextFlash = performance.now() + 15000;

function mk(w, h) { const c = document.createElement("canvas"); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); const x = c.getContext("2d"); x.imageSmoothingEnabled = false; return [c, x]; }
// Luz de la escena: 1 = noche, 0 = día. En automático, de noche entre las 19:00 y las 8:00.
let modoLuz = store.get("torre.luz") || "auto";
const esNoche = () => (modoLuz === "auto" ? new Date().getHours() >= 19 || new Date().getHours() < 8 : modoLuz === "noche");
let noche = esNoche() ? 1 : 0;
let senal = 0; // batseñal: 1 encendida (hay tareas vencidas), 0 apagada
const mezcla = (a, b, k) => { const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); const A = p(a), B = p(b); return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * k))})`; };
const w2s = (x, y) => [(x - cam.x) * cam.s + VW / 2, (y - cam.y) * cam.s + VH / 2];
const s2w = (x, y) => [(x - VW / 2) / cam.s + cam.x, (y - VH / 2) / cam.s + cam.y];

// ---------- Biomas ----------
const BIOMES = {
  ciudad:      { tiles: ["#2b3b4c", "#2f4152", "#283646"], hi: "#3d5266", l: "#1a2532", r: "#121b26", label: "Ciudad" },
  bosque:      { tiles: ["#1f3b2b", "#234330", "#1c3527"], hi: "#2f5a3e", l: "#2e251b", r: "#201a13", label: "Bosque" },
  puerto:      { tiles: ["#5a4c36", "#615239", "#544731"], hi: "#7a6748", l: "#3a3125", r: "#2a231a", label: "Puerto" },
  fabrica:     { tiles: ["#3b3633", "#403a36", "#36312e"], hi: "#544b45", l: "#2a2420", r: "#1e1a17", label: "Fábrica" },
  laboratorio: { tiles: ["#1f3e47", "#23464f", "#1c3840"], hi: "#2f6370", l: "#152a31", r: "#0f1f25", label: "Laboratorio" },
  catedral:    { tiles: ["#34304a", "#3a3552", "#2f2b43"], hi: "#4a4466", l: "#221f33", r: "#181626", label: "Catedral" },
  nieve:       { tiles: ["#b9c9d8", "#c6d4e1", "#adbdcc"], hi: "#e4eef6", l: "#6f8598", r: "#53687a", label: "Nieve" },
  jardin:      { tiles: ["#2c4a2a", "#30522d", "#284426"], hi: "#3f6a3a", l: "#3a2c1e", r: "#2a2016", label: "Jardín" },
};
const TIPOS = Object.keys(BIOMES);
const tipoOf = (isl) => (BIOMES[isl.tipo] ? isl.tipo : TIPOS[hash(isl.id) % TIPOS.length]);

const TILE = {};
function tile(top, l, r, hi) {
  const key = top + l + r + hi;
  if (TILE[key]) return TILE[key];
  const [c, x] = mk(16, 14);
  for (let col = 0; col < 16; col++) { const d = col < 8 ? col : 15 - col; x.fillStyle = col < 8 ? l : r; x.fillRect(col, 4 + Math.floor(d / 2), 1, 6); }
  [4, 8, 12, 16, 16, 12, 8, 4].forEach((w, y) => { x.fillStyle = y < 2 ? hi : top; x.fillRect(8 - w / 2, y, w, 1); });
  return (TILE[key] = c);
}

// Prisma isométrico: paredes izquierda/derecha y tapa. Devuelve la y de la cumbre.
function prism(x, X, Y, hw, h, top, l, r) {
  for (let dx = -hw; dx < hw; dx++) {
    const s = Math.floor((hw - Math.abs(dx + 0.5)) / 2);
    x.fillStyle = dx < 0 ? l : r; x.fillRect(X + dx, Y - h + s, 1, h + 1);
    if (top) { x.fillStyle = top; x.fillRect(X + dx, Y - h - s, 1, 2 * s + 1); }
  }
  return Y - h - Math.floor(hw / 2);
}
// Luces encendidas del dibujo en curso: de noche se repintan encima con halo.
let LUCES = null;
const luz = (x, y, c, h = 1) => { if (LUCES) LUCES.push([x, y, c, h]); };
function windows(x, X, Y, hw, h, st, R, lit = "#ffc35c", dark = "#1c2836", step = 4, p = 0.2) {
  const c = st === "b" ? ["#ff5a4e", "#5a2020", 0.6] : st === "d" ? ["#ffc35c", "#5b4824", 0.65] : [lit, dark, p];
  for (let dx = -hw + 1; dx < hw - 1; dx += 2) {
    const s = Math.floor((hw - Math.abs(dx + 0.5)) / 2);
    for (let wy = Y - h + s + 3; wy < Y + s - 2; wy += step) { const on = R() < c[2]; x.fillStyle = on ? c[0] : c[1]; x.fillRect(X + dx, wy, 1, 2); if (on || hash(`${X + dx},${wy}`) % 4 === 0) luz(X + dx, wy, c[0], 2); }
  }
}
function roofPyr(x, X, Y, hw, h, ph, cl, cr) {
  for (let dx = -hw; dx < hw; dx++) {
    const s = Math.floor((hw - Math.abs(dx + 0.5)) / 2), hh = Math.round(ph * (1 - Math.abs(dx + 0.5) / hw));
    x.fillStyle = dx < 0 ? cl : cr; x.fillRect(X + dx, Y - h - s - hh, 1, hh + 2 * s + 1);
  }
  return Y - h - Math.floor(hw / 2) - ph;
}
function roofDome(x, X, Y, hw, h, cl, cr, hi) {
  let topY = Y;
  for (let dx = -hw; dx < hw; dx++) {
    const s = Math.floor((hw - Math.abs(dx + 0.5)) / 2), f = (dx + 0.5) / hw, hh = Math.round(Math.sqrt(Math.max(0, 1 - f * f)) * hw * 0.85);
    x.fillStyle = dx === -2 || dx === -3 ? hi : dx < 0 ? cl : cr; x.fillRect(X + dx, Y - h - s - hh, 1, hh + 2 * s + 1);
    topY = Math.min(topY, Y - h - s - hh);
  }
  return topY;
}
function pine(x, X, Y, R, snow) {
  const h = 6 + Math.floor(R() * 5);
  x.fillStyle = "#3b2a1a"; x.fillRect(X, Y - 2, 1, 2);
  for (let k = 0; k < h; k++) { const w = Math.max(1, Math.round((k / h) * 4)); x.fillStyle = k % 3 === 0 && snow ? "#e8f1f7" : k % 2 ? "#1d4a30" : "#245a3a"; x.fillRect(X - w + 1, Y - 2 - h + k, 2 * w - 1, 1); }
}
function bush(x, X, Y, R, col = "#2f6a35") {
  x.fillStyle = col; x.fillRect(X - 2, Y - 3, 5, 3); x.fillRect(X - 1, Y - 4, 3, 1);
  x.fillStyle = "#4b8a45"; x.fillRect(X - 1, Y - 4, 1, 1);
  if (R() < 0.6) { x.fillStyle = ["#ff7fb5", "#ffd66b", "#c79bff"][Math.floor(R() * 3)]; x.fillRect(X + Math.round(R() * 2 - 1), Y - 3, 1, 1); }
}

// Un edificio por tarea, con el estilo del bioma. fx recoge humo y luces animadas.
function building(x, tipo, X, Y, R, st, fx) {
  let top;
  switch (tipo) {
    case "bosque": case "nieve": {
      const hw = 4, h = 6 + Math.floor(R() * 3);
      prism(x, X, Y, hw, h, null, "#5a3d26", "#432c1b");
      windows(x, X, Y, hw, h, st, R, "#ffcf7a", "#2a1c12", 4, 0.5);
      top = roofPyr(x, X, Y, hw + 1, h, 5 + Math.floor(R() * 2), tipo === "nieve" ? "#eef5fa" : "#2d4a33", tipo === "nieve" ? "#bccbd8" : "#203826");
      if (R() < 0.6) { x.fillStyle = "#3a2c22"; x.fillRect(X + 2, top + 2, 2, 4); fx.push({ k: "smoke", x: X + 3, y: top + 1, light: true }); }
      break;
    }
    case "puerto": {
      const hw = 5, h = 7 + Math.floor(R() * 5);
      top = prism(x, X, Y, hw, h, "#5d6b78", "#4a5560", "#37404a");
      windows(x, X, Y, hw, h, st, R, "#ffc35c", "#262d35", 5, 0.25);
      x.fillStyle = "#6f7f8d"; for (let dx = -hw; dx < hw; dx += 3) x.fillRect(X + dx, Y - h - Math.floor((hw - Math.abs(dx + 0.5)) / 2), 1, 1);
      x.fillStyle = "#7a5a33"; x.fillRect(X + hw - 1, Y + 1, 3, 2); x.fillStyle = "#5e4425"; x.fillRect(X + hw - 1, Y + 1, 3, 1);
      break;
    }
    case "fabrica": {
      const hw = 5, h = 9 + Math.floor(R() * 6);
      prism(x, X, Y, hw, h, "#4d4f55", "#5a3a2e", "#43291f");
      windows(x, X, Y, hw, h, st, R, "#ffb44d", "#2a1a14", 4, 0.3);
      for (let dx = -hw; dx < hw; dx++) { const s = Math.floor((hw - Math.abs(dx + 0.5)) / 2), k = (dx + hw) % 4; if (k < 3) { x.fillStyle = k === 2 ? "#8fd0e0" : "#6b6f75"; x.fillRect(X + dx, Y - h - s - k, 1, k + 1); } }
      const ch = 8 + Math.floor(R() * 7); x.fillStyle = "#6a3b2b"; x.fillRect(X - 3, Y - h - ch, 2, ch); x.fillStyle = "#3a2018"; x.fillRect(X - 3, Y - h - ch, 2, 1);
      fx.push({ k: "smoke", x: X - 2, y: Y - h - ch - 1 });
      top = Y - h - ch;
      break;
    }
    case "laboratorio": {
      const hw = 4 + Math.floor(R() * 2), h = 7 + Math.floor(R() * 6);
      prism(x, X, Y, hw, h, "#b5c9d3", "#9fb3bf", "#7d919e");
      windows(x, X, Y, hw, h, st, R, "#8fe6ff", "#3c5562", 4, 0.45);
      top = roofDome(x, X, Y, hw, h, "#7fc7d8", "#4f97aa", "#d2f4ff");
      x.fillStyle = "#9fb3bf"; x.fillRect(X, top - 6, 1, 6); fx.push({ k: "blink", x: X, y: top - 7, c: "#ff5a4e" });
      top -= 7;
      break;
    }
    case "catedral": {
      const hw = 4, h = 15 + Math.floor(R() * 12);
      prism(x, X, Y, hw, h, null, "#4b4560", "#38334a");
      windows(x, X, Y, hw, h, st, R, "#ffc35c", "#231f33", 5, 0.25);
      x.fillStyle = st === "b" ? "#ff5a4e" : "#e0a84a"; x.fillRect(X - 3, Y - h + 3, 2, 2); x.fillStyle = "#7a4a8a"; x.fillRect(X - 3, Y - h + 3, 1, 1);
      top = roofPyr(x, X, Y, hw, h, 10 + Math.floor(R() * 6), "#2b2840", "#1f1d30");
      x.fillStyle = "#5a5375"; x.fillRect(X, top - 3, 1, 3);
      top -= 3;
      break;
    }
    case "jardin": {
      const hw = 5, h = 6 + Math.floor(R() * 3);
      for (let dx = -hw; dx < hw; dx++) { const s = Math.floor((hw - Math.abs(dx + 0.5)) / 2); x.fillStyle = dx < 0 ? "#3f7f86" : "#2f6469"; x.fillRect(X + dx, Y - h + s, 1, h + 1); if (dx % 3 === 0) { x.fillStyle = "#9ee6e8"; x.fillRect(X + dx, Y - h + s, 1, h + 1); } }
      for (let dx = -hw + 1; dx < hw - 1; dx += 2) { x.fillStyle = R() < 0.5 ? "#4fa34a" : "#2f7a35"; x.fillRect(X + dx, Y + Math.floor((hw - Math.abs(dx + 0.5)) / 2) - 3, 1, 2); }
      top = roofPyr(x, X, Y, hw, h, 5, "#9ee6e8", "#6fc0c6");
      x.fillStyle = st === "b" ? "#ff5a4e" : st === "d" ? "#ffc35c" : "#8fe6ff"; x.fillRect(X, top - 1, 1, 1);
      break;
    }
    default: { // ciudad
      const hw = 4 + Math.floor(R() * 2), h = 10 + Math.floor(R() * 14);
      top = prism(x, X, Y, hw, h, "#344a5f", "#22303f", "#18222e");
      windows(x, X, Y, hw, h, st, R);
      const sh = 4 + Math.floor(R() * 6);
      x.fillStyle = "#2a3c4f"; x.fillRect(X - 1, top - sh, 2, sh); x.fillStyle = "#3f5870"; x.fillRect(X - 1, top - sh - 2, 1, 2);
      top -= sh + 2;
    }
  }
  if (st === "b") fx.push({ k: "blink", x: X, y: top - 2, c: "#ff5a4e", big: true });
  return top;
}

// Monumento central de cada bioma: así se distinguen también las islas sin tareas.
function landmark(x, tipo, X, Y, R, fx) {
  switch (tipo) {
    case "puerto": { // faro
      for (let k = 0; k < 26; k += 4) { prism(x, X, Y - k, 3, Math.min(4, 26 - k), null, k % 8 ? "#d9d4c8" : "#b8463a", k % 8 ? "#aaa59a" : "#8a3329"); }
      prism(x, X, Y - 26, 3, 4, "#3b4652", "#ffe9a0", "#e0c070"); x.fillStyle = "#2a323a"; x.fillRect(X - 3, Y - 33, 6, 2); x.fillRect(X - 1, Y - 35, 2, 2);
      fx.push({ k: "lighthouse", x: X, y: Y - 29 });
      break;
    }
    case "fabrica": { prism(x, X, Y, 3, 34, "#3a2018", "#6a3b2b", "#4e2a1e"); x.fillStyle = "#d8d0c0"; x.fillRect(X - 3, Y - 26, 6, 1); x.fillRect(X - 3, Y - 18, 6, 1); fx.push({ k: "smoke", x: X, y: Y - 36, big: true }); fx.push({ k: "blink", x: X, y: Y - 37, c: "#ff5a4e" }); break; }
    case "laboratorio": {
      x.fillStyle = "#7d919e"; x.fillRect(X, Y - 24, 1, 24); x.fillRect(X - 3, Y - 2, 7, 2);
      for (let k = -6; k <= 6; k++) { const hh = Math.round(Math.sqrt(36 - k * k) * 0.5); x.fillStyle = k < 0 ? "#d2e6ee" : "#9fb3bf"; x.fillRect(X + k, Y - 24 - hh, 1, 1 + hh); }
      x.fillStyle = "#8fe6ff"; x.fillRect(X, Y - 30, 1, 3); fx.push({ k: "blink", x: X, y: Y - 31, c: "#8fe6ff", big: true });
      break;
    }
    case "catedral": {
      prism(x, X, Y, 6, 14, null, "#4b4560", "#38334a");
      x.fillStyle = "#e0a84a"; x.fillRect(X - 4, Y - 10, 3, 3); luz(X - 3, Y - 10, "#ffc35c", 3); x.fillStyle = "#b04a5a"; x.fillRect(X - 3, Y - 9, 1, 1);
      roofPyr(x, X, Y, 6, 14, 6, "#2b2840", "#1f1d30");
      for (const sx of [-5, 4]) { prism(x, X + sx, Y + (sx < 0 ? -1 : 1), 2, 22, null, "#4b4560", "#38334a"); roofPyr(x, X + sx, Y + (sx < 0 ? -1 : 1), 2, 22, 9, "#2b2840", "#1f1d30"); }
      break;
    }
    case "nieve": { // pico nevado
      for (let dx = -12; dx < 12; dx++) { const hh = Math.round(22 * (1 - Math.abs(dx + 0.5) / 12)) + (dx % 3 === 0 ? 1 : 0); x.fillStyle = dx < 0 ? "#5f7184" : "#45566a"; x.fillRect(X + dx, Y - hh, 1, hh + 2); const sn = Math.max(0, hh - 13); x.fillStyle = dx < 0 ? "#f2f8fc" : "#cbd9e5"; x.fillRect(X + dx, Y - hh, 1, sn); }
      break;
    }
    case "jardin": {
      x.fillStyle = "#4a3422"; x.fillRect(X, Y - 10, 2, 10);
      x.fillStyle = "#2f6a35"; x.fillRect(X - 6, Y - 20, 14, 8); x.fillRect(X - 4, Y - 23, 10, 3); x.fillStyle = "#4b8a45"; x.fillRect(X - 4, Y - 21, 5, 3);
      x.fillStyle = "#ff7fb5"; x.fillRect(X - 3, Y - 18, 1, 1); x.fillRect(X + 4, Y - 15, 1, 1); x.fillStyle = "#ffd66b"; x.fillRect(X + 1, Y - 21, 1, 1);
      x.fillStyle = "#7a8a99"; x.fillRect(X + 5, Y - 1, 6, 2); fx.push({ k: "blink", x: X + 8, y: Y - 2, c: "#8fe6ff" });
      break;
    }
    case "bosque": { // torre vigía
      x.fillStyle = "#4a3422"; for (const sx of [-3, 2]) x.fillRect(X + sx, Y - 16, 1, 16);
      x.fillRect(X - 3, Y - 9, 6, 1);
      prism(x, X, Y - 16, 4, 5, null, "#5a3d26", "#432c1b"); roofPyr(x, X, Y - 16, 5, 5, 4, "#2d4a33", "#203826");
      x.fillStyle = "#ffcf7a"; x.fillRect(X - 2, Y - 19, 1, 2); fx.push({ k: "blink", x: X + 1, y: Y - 19, c: "#ffcf7a", slow: true });
      break;
    }
    default: { // reloj gótico
      const top = prism(x, X, Y, 4, 32, "#344a5f", "#22303f", "#18222e");
      x.fillStyle = "#ffe9a0"; x.fillRect(X - 3, Y - 28, 2, 2); luz(X - 2, Y - 28, "#ffe9a0", 2); x.fillStyle = "#1c2836"; x.fillRect(X - 3, Y - 28, 1, 1);
      roofPyr(x, X, Y - 32 + 0, 4, 0, 9, "#2a3c4f", "#1f2d3c"); x.fillStyle = "#3f5870"; x.fillRect(X, top - 14, 1, 5);
      fx.push({ k: "blink", x: X, y: top - 15, c: "#ff5a4e" });
    }
  }
}
function decor(x, tipo, X, Y, R) {
  const v = R();
  switch (tipo) {
    case "bosque": pine(x, X - 3, Y, R); if (v < 0.7) pine(x, X + 3, Y + 1, R); break;
    case "nieve": pine(x, X - 2, Y, R, true); if (v < 0.4) { x.fillStyle = "#f2f8fc"; x.fillRect(X + 3, Y - 3, 3, 3); x.fillRect(X + 4, Y - 5, 1, 2); } break;
    case "puerto": x.fillStyle = "#7a5a33"; x.fillRect(X - 2, Y - 3, 3, 3); x.fillStyle = "#5e4425"; x.fillRect(X - 2, Y - 3, 3, 1); if (v < 0.5) { x.fillStyle = "#3a4b5a"; x.fillRect(X + 2, Y - 2, 2, 2); } break;
    case "fabrica": x.fillStyle = v < 0.5 ? "#7a3b2b" : "#2e5a6b"; x.fillRect(X - 3, Y - 3, 6, 3); x.fillStyle = "#1e1a17"; x.fillRect(X - 3, Y - 1, 6, 1); break;
    case "laboratorio": x.fillStyle = "#24343e"; x.fillRect(X - 3, Y - 2, 6, 2); x.fillStyle = "#3f8fb0"; x.fillRect(X - 3, Y - 3, 6, 1); break;
    case "catedral": x.fillStyle = "#6a6580"; x.fillRect(X - 2, Y - 3, 2, 3); x.fillRect(X + 2, Y - 2, 2, 2); if (v < 0.5) { x.fillStyle = "#2a2433"; x.fillRect(X + 4, Y - 7, 1, 7); x.fillRect(X + 3, Y - 6, 1, 1); x.fillRect(X + 5, Y - 5, 2, 1); } break;
    case "jardin": bush(x, X - 2, Y, R); if (v < 0.7) bush(x, X + 3, Y + 1, R, "#2a5e30"); break;
    default: x.fillStyle = "#2a3c4f"; x.fillRect(X, Y - 6, 1, 6); x.fillStyle = "#ffc35c"; x.fillRect(X, Y - 7, 1, 1); luz(X, Y - 7, "#ffc35c"); if (v < 0.4) { x.fillStyle = "#1a2532"; x.fillRect(X + 2, Y - 1, 3, 1); }
  }
}

// Dos versiones del mismo dibujo: de día (más clara) y de noche (oscura, con las luces y su halo).
function deNoche(c, luces) {
  const [n, x] = mk(c.width, c.height);
  x.drawImage(c, 0, 0); x.globalCompositeOperation = "source-atop"; x.fillStyle = "rgba(3,9,26,.42)"; x.fillRect(0, 0, n.width, n.height);
  x.globalCompositeOperation = "lighter";
  for (const [X, Y, col, h] of luces) { x.fillStyle = col; x.globalAlpha = 0.1; x.fillRect(X - 2, Y - 2, 5, h + 4); x.globalAlpha = 0.16; x.fillRect(X - 1, Y - 1, 3, h + 2); }
  x.globalAlpha = 1; x.globalCompositeOperation = "source-over";
  for (const [X, Y, col, h] of luces) { x.fillStyle = col; x.fillRect(X, Y, 1, h); }
  return n;
}
function deDia(c) {
  const [n, x] = mk(c.width, c.height);
  x.drawImage(c, 0, 0); x.globalCompositeOperation = "source-atop"; x.fillStyle = "rgba(255,226,180,.17)"; x.fillRect(0, 0, n.width, n.height);
  return n;
}
function pintarCapas(g, X, Y) {
  if (noche < 0.99) ctx.drawImage(g.dia, X, Y);
  if (noche > 0.01) { const a = ctx.globalAlpha; ctx.globalAlpha = a * noche; ctx.drawImage(g.canvas, X, Y); ctx.globalAlpha = a; }
}

function islandRadius(isl) { return isl.tasks.length > 3 ? 3 : 2; }

function buildIsland(isl) {
  LUCES = [];
  const tipo = tipoOf(isl), B = BIOMES[tipo];
  const R = rng(hash(isl.id));
  const r = islandRadius(isl);
  const ox = 16 * r + 44, oy = 8 * r + 70;
  const [c, x] = mk(ox * 2, oy + 8 * r + 26);
  const tiles = [];
  for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { const d = a * a + b * b; if (d <= r * r - 1 || (d <= r * r + 1 && R() < 0.55)) tiles.push([a, b]); }
  tiles.sort((p, q) => p[0] + p[1] - (q[0] + q[1]) || p[0] - q[0]);
  const centers = [];
  for (const [a, b] of tiles) {
    const sx = ox + (a - b) * 8, sy = oy + (a + b) * 4;
    x.drawImage(tile(B.tiles[Math.floor(R() * 3)], B.l, B.r, B.hi), sx - 8, sy - 4);
    centers.push([sx - ox, sy - oy]);
  }
  const fx = [], objs = [];
  // Muelle para los puertos
  if (tipo === "puerto") {
    for (let k = 0; k < 4; k++) { const px = ox + 8 * r + 4 + k * 7, py = oy + 4 * r + 6 + k * 3.5; x.fillStyle = "#6b5232"; x.fillRect(px - 3, py, 7, 2); x.fillStyle = "#2a2016"; x.fillRect(px - 3, py + 2, 1, 3); x.fillRect(px + 3, py + 2, 1, 3); }
    fx.push({ k: "boat", x: 8 * r + 34, y: 4 * r + 22 });
  }
  const inner = tiles.filter(([a, b]) => a * a + b * b <= (r - 1) * (r - 1) + 1).map(([a, b]) => [a, b]);
  const hasCenter = isl.tasks.length < inner.length;
  const slots = inner.filter(([a, b]) => !(hasCenter && a === 0 && b === 0));
  const k = Math.min(isl.tasks.length, slots.length);
  // Reparto estable: los huecos se barajan con la semilla de la isla.
  const order = slots.map((s) => [R(), s]).sort((p, q) => p[0] - q[0]).map((p) => p[1]).slice(0, k);
  const spots = [];
  order.forEach(([a, b], j) => {
    const t = isl.tasks[j];
    const sx = ox + (a - b) * 8 + Math.round((R() - 0.5) * 3), sy = oy + (a + b) * 4 + 1;
    objs.push({ y: sy, f: () => { const top = building(x, tipo, sx, sy, R, t.blocked ? "b" : t.doing ? "d" : "p", fx); spots.push({ key: t.key || `${isl.id}#${t.number}`, task: t, x: sx - ox, y: sy - oy, top: top - oy }); } });
  });
  if (hasCenter) objs.push({ y: oy, f: () => landmark(x, tipo, ox, oy + 1, R, fx) });
  const used = new Set(order.map(([a, b]) => a + "," + b).concat(hasCenter ? ["0,0"] : []));
  for (const [a, b] of tiles) if (!used.has(a + "," + b) && R() < 0.6) { const sx = ox + (a - b) * 8 + Math.round((R() - 0.5) * 6), sy = oy + (a + b) * 4 + 1; objs.push({ y: sy, f: () => decor(x, tipo, sx, sy, R) }); }
  objs.sort((p, q) => p.y - q.y).forEach((o) => o.f());
  for (const f of fx) { if (f.k !== "boat") { f.x -= ox; f.y -= oy; } f.seed = R() * 100; }
  const luces = LUCES; LUCES = null;
  return { canvas: deNoche(c, luces), dia: deDia(c), ox, oy, r, tipo, centers, spots, fx };
}

function buildTower() {
  LUCES = [];
  const r = 4, ox = 16 * r + 16, tiers = [[16, 46], [12, 34], [9, 26], [6, 18]];
  const total = tiers.reduce((n, t) => n + t[1] + Math.floor(t[0] / 2), 0) + 40;
  const oy = total + 8 * r + 10;
  const [c, x] = mk(ox * 2, oy + 8 * r + 16);
  const R = rng(7);
  const tiles = [];
  for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (a * a + b * b <= r * r + 1) tiles.push([a, b]);
  tiles.sort((p, q) => p[0] + p[1] - (q[0] + q[1]) || p[0] - q[0]);
  for (const [a, b] of tiles) { const ring = a * a + b * b; x.drawImage(tile(ring <= 4 ? "#33475b" : "#2b3b4c", "#1a2532", "#121b26", "#465d74"), ox + (a - b) * 8 - 8, oy + (a + b) * 4 - 4); }
  let base = oy + 2;
  for (const [hw, h] of tiers) {
    for (let dx = -hw; dx < hw; dx++) {
      const s = Math.floor((hw - Math.abs(dx + 0.5)) / 2);
      x.fillStyle = "#3a5068"; x.fillRect(ox + dx, base - h - s, 1, 2 * s + 1);
      x.fillStyle = dx < 0 ? "#1f2d3c" : "#151f2b"; x.fillRect(ox + dx, base - h + s, 1, h + 1);
      if (Math.abs(dx) < hw - 1 && (dx & 1) === 0) for (let wy = base - h + s + 3; wy < base + s - 2; wy += 3) { const v = R(); x.fillStyle = v < 0.22 ? "#ffc35c" : v < 0.32 ? "#8fe6ff" : "#0e1822"; x.fillRect(ox + dx, wy, 1, 2); if (v < 0.45) luz(ox + dx, wy, v < 0.22 || v > 0.38 ? "#ffc35c" : "#8fe6ff", 2); }
    }
    // gárgolas
    x.fillStyle = "#0e1620";
    x.fillRect(ox - hw - 2, base - h + 1, 3, 2); x.fillRect(ox + hw - 1, base - h + 1, 3, 2);
    x.fillRect(ox - hw - 3, base - h, 1, 1); x.fillRect(ox + hw + 2, base - h, 1, 1);
    base = base - h - Math.floor(hw / 2) + 1;
  }
  // Proyector en la cumbre
  x.fillStyle = "#2a3c4f"; x.fillRect(ox - 4, base - 7, 8, 7);
  x.fillStyle = "#4b6580"; x.fillRect(ox - 5, base - 9, 10, 2);
  x.fillStyle = "#fff3c4"; x.fillRect(ox - 3, base - 12, 6, 3);
  x.fillStyle = "#3f5870"; x.fillRect(ox, base - 30, 1, 18);
  const luces = LUCES; LUCES = null;
  return { canvas: deNoche(c, luces), dia: deDia(c), ox, oy, lamp: [0, base - 11 - oy], tip: [0, base - 30 - oy] };
}

// Cielo y ciudad lejana (en pantalla, con paralaje vertical).
function buildSky(dia) {
  const h = Math.round(Math.max(150, VH * 0.34)), w = VW, P = 2;
  const [c, x] = mk(Math.ceil(w / P), Math.ceil(h / P));
  const W = c.width, H = c.height;
  const R = rng(99);
  if (!dia) for (let s = 0; s < W * 0.35; s++) { x.fillStyle = R() < 0.3 ? "#8fb6d1" : "#3d5d78"; x.fillRect(Math.floor(R() * W), Math.floor(R() * H * 0.7), 1, 1); }
  const mx = Math.round(W * 0.86), my = Math.round(H * 0.28), mr = Math.max(5, Math.round(H * 0.09));
  for (let yy = -mr; yy <= mr; yy++) for (let xx = -mr; xx <= mr; xx++) if (xx * xx + yy * yy <= mr * mr) { x.fillStyle = (xx + 2) ** 2 + (yy - 1) ** 2 < mr * mr * 0.5 ? (dia ? "#fff4d6" : "#d9e9f2") : dia ? "#f3dcaa" : "#b8cfdd"; x.fillRect(mx + xx, my + yy, 1, 1); }
  let px = 0;
  while (px < W) {
    const bw = 5 + Math.floor(R() * 12), bh = 5 + Math.floor(R() * H * 0.22) + (R() < 0.12 ? 14 : 0);
    x.fillStyle = R() < 0.5 ? (dia ? "#4a6276" : "#0a1828") : dia ? "#546c7f" : "#0c1d30"; x.fillRect(px, H - bh, bw, bh);
    if (R() < 0.3) x.fillRect(px + (bw >> 1) - 1, H - bh - 5, 2, 5);
    for (let wy = H - bh + 2; wy < H - 2; wy += 3) for (let wx = px + 1; wx < px + bw - 1; wx += 2) if (R() < (dia ? 0.02 : 0.16)) { x.fillStyle = R() < 0.7 ? "#c79a48" : "#4f7f9c"; x.fillRect(wx, wy, 1, 1); }
    px += bw + Math.floor(R() * 2);
  }
  return { canvas: c, w, h };
}

// ---------- Disposición: retícula isométrica alrededor de la torre ----------
function layout() {
  const n = state ? state.islands.length : 0;
  const cand = [], ky = Math.max(0.7, Math.min(2.4, (1.5 * VW) / Math.max(1, VH)));
  for (let j = -9; j <= 7; j++) for (let i = -9; i <= 9; i++) {
    const x = i * 120 + (j & 1 ? 60 : 0), y = j * 62;
    if (Math.abs(x) < 115 && y > -250 && y < 70) continue; // hueco de la torre
    cand.push({ x, y, d: Math.hypot(x, y * ky) + (y < 0 ? 8 : 0) });
  }
  cand.sort((a, b) => a.d - b.d);
  // Las islas con más actividad, más cerca de la torre.
  const order = state.islands.map((isl, i) => [i, isl.tasks.length * 2 + isl.agents.length * 3 + isl.workers.length]).sort((a, b) => b[1] - a[1] || a[0] - b[0]);
  pos = new Array(n);
  order.forEach(([i], k) => { pos[i] = { x: cand[k].x, y: cand[k].y }; });
}

function worldBounds() {
  let x0 = -90, x1 = 90, y0 = towerGfx ? towerGfx.tip[1] - 6 : -200, y1 = 70;
  pos.forEach((p, i) => { const g = gfx[i]; if (!g) return; const hw = 16 * g.r + 14; x0 = Math.min(x0, p.x - hw); x1 = Math.max(x1, p.x + hw); y0 = Math.min(y0, p.y - 8 * g.r - 50); y1 = Math.max(y1, p.y + 8 * g.r + 18); });
  return { x0, x1, y0, y1 };
}
function hudBottom() {
  const cr = $("crest");
  if (cr.offsetParent && getComputedStyle(cr).display !== "none") return cr.offsetTop + cr.offsetHeight * 0.72;
  return 70;
}
function computeFit() {
  const b = worldBounds();
  const top = hudBottom(), bottom = VH - 52;
  const s = Math.max(0.45, Math.min(3, (VW - 20) / (b.x1 - b.x0), (bottom - top) / (b.y1 - b.y0)));
  fit.s = s; fit.x = (b.x0 + b.x1) / 2; fit.y = (b.y0 + b.y1) / 2 - ((top + bottom) / 2 - VH / 2) / s;
}
function goOverview() {
  view = "overview"; Object.assign(camT, fit); main.classList.remove("zoomed"); renderTags();
}
function focusIsland(id, openTab = true) {
  const i = state.islands.findIndex((x) => x.id === id);
  if (i < 0) return;
  selected = id; store.set("torre.sel", id);
  const g = gfx[i], p = pos[i];
  view = "island";
  camT.s = Math.min(9, Math.max(fit.s * 1.8, Math.min(VW * 0.9 / (32 * g.r + 56), (VH - 120) / (16 * g.r + 90))));
  camT.x = p.x; camT.y = p.y - 22;
  main.classList.add("zoomed");
  $("backname").textContent = "· " + state.islands[i].name;
  renderTags();
  if (openTab) setTab("isla"); else renderView();
}

function resize() {
  VW = main.clientWidth; VH = main.clientHeight;
  cv.width = VW; cv.height = VH; ctx.imageSmoothingEnabled = false;
  skyGfx = buildSky(); skyDia = buildSky(true);
  const R = rng(5);
  shimmer = Array.from({ length: Math.round(VW * VH / 1800) }, () => ({ x: R(), y: R(), p: R() * 6.28, l: 3 + Math.floor(R() * 6) }));
  drops = Array.from({ length: reduce ? 0 : Math.round(VW / 7) }, () => ({ x: R() * VW, y: R() * VH, v: 5 + R() * 4 }));
  fogs = Array.from({ length: 5 }, () => ({ x: R() * VW, y: 0.35 + R() * 0.6, r: 90 + R() * 170, v: 0.08 + R() * 0.12 }));
  if (state) layout();
  computeFit();
  if (view === "overview") { Object.assign(camT, fit); Object.assign(cam, fit); }
  else if (view === "island" && selected) focusIsland(selected, false);
}

function rebuild() {
  if (!state) return;
  gfx = state.islands.map((isl) => {
    const g = buildIsland(isl);
    const R = rng(hash(isl.id) + 1);
    const spotOf = (key) => g.spots.find((s) => s.key === key);
    g.walkers = isl.workers.slice(0, 8).map((w) => {
      const homes = (w.taskKeys || []).map(spotOf).filter(Boolean);
      const c = homes[0] ? [homes[0].x + 5, homes[0].y + 3] : g.centers[Math.floor(R() * g.centers.length)];
      return { w, homes, x: c[0], y: c[1], tx: c[0], ty: c[1], wait: 0, col: w.bot ? "#6fdcff" : WCOL[hash(w.login) % WCOL.length], ph: R() * 6 };
    });
    g.drones = isl.agents.slice(0, 8).map((a, j) => ({ a, skin: skinOf(a), link: (a.tasks || []).map(spotOf).find(Boolean) || null, ang: (j / Math.max(1, isl.agents.length)) * 6.28, rad: 16 * g.r + 6 + R() * 8, sp: 0.006 + R() * 0.006, off: (R() - 0.5) * 6, wx: 0, wy: 0 }));
    return g;
  });
  layout();
  computeFit();
  if (view === "overview") Object.assign(camT, fit);
  renderLabels();
  if (view === "island" && selected && state.islands.some((i) => i.id === selected)) focusIsland(selected, false); else if (view === "island") goOverview();
}

// ---------- Dibujo ----------
function drawIsland(i, t) {
  const g = gfx[i], p = pos[i], isl = state.islands[i];
  if (!g || !p) return;
  const wob = Math.sin(t / 700 + i) * 1.5;
  ctx.fillStyle = "rgba(111,220,255,0.10)";
  for (let k = -g.r * 18 - 4; k <= g.r * 18 + 4; k += 3) ctx.fillRect(p.x + k, Math.round(p.y + g.r * 8 + 10 + wob - Math.abs(k) * 0.18), 2, 1);
  pintarCapas(g, p.x - g.ox, p.y - g.oy);
  if (isl.id === selected) {
    ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.14 + 0.05 * Math.sin(t / 300);
    ctx.drawImage(g.canvas, p.x - g.ox, p.y - g.oy);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
  }
  // Efectos: humo, luces, faro, barca
  for (const f of g.fx) {
    const X = p.x + f.x, Y = p.y + f.y;
    if (f.k === "smoke") {
      for (let k = 0; k < (f.big ? 6 : 4); k++) {
        const age = ((t / (f.big ? 45 : 60) + k * 25 + f.seed) % 100) / 100, sz = 1 + Math.floor(age * (f.big ? 4 : 3));
        ctx.fillStyle = `rgba(${f.light ? "200,200,210" : "150,150,160"},${(0.5 * (1 - age)).toFixed(2)})`;
        ctx.fillRect(Math.round(X + age * 8 + Math.sin(age * 6 + f.seed) * 1.5 - sz / 2), Math.round(Y - age * (f.big ? 26 : 16)), sz, sz);
      }
    } else if (f.k === "blink") {
      if (Math.sin(t / (f.slow ? 900 : 260) + f.seed) > 0) { ctx.fillStyle = f.c; ctx.fillRect(X, Y, 1, 1); if (f.big) { ctx.globalAlpha = 0.3; ctx.fillRect(X - 1, Y - 1, 3, 3); ctx.globalAlpha = 1; } }
    } else if (f.k === "lighthouse") {
      const a = t / 900 + f.seed, dx = Math.cos(a);
      ctx.globalCompositeOperation = "lighter"; ctx.fillStyle = "rgba(255,233,160,0.22)";
      ctx.beginPath(); ctx.moveTo(X, Y); ctx.lineTo(X + dx * 26, Y - 4); ctx.lineTo(X + dx * 26, Y + 4); ctx.closePath(); ctx.fill();
      ctx.globalCompositeOperation = "source-over"; ctx.fillStyle = "#fff3c4"; ctx.fillRect(X - 1, Y - 1, 2, 2);
    } else if (f.k === "boat") {
      const by = Math.round(p.y + f.y + Math.sin(t / 500 + f.seed) * 1), bx = p.x + f.x;
      ctx.fillStyle = "#5a3d26"; ctx.fillRect(bx - 5, by, 10, 2); ctx.fillRect(bx - 4, by + 2, 8, 1);
      ctx.fillStyle = "#c9d4dc"; ctx.fillRect(bx - 1, by - 3, 4, 3); ctx.fillStyle = "#ffc35c"; ctx.fillRect(bx, by - 2, 1, 1);
    }
  }
  // Marcador de la tarea señalada desde el panel
  if (hlKey) for (const s of g.spots) if (s.key === hlKey) {
    const bob = Math.round(Math.sin(t / 200) * 2), X = p.x + s.x, Y = p.y + s.top - 6 + bob;
    ctx.fillStyle = "#6fdcff"; ctx.fillRect(X - 2, Y - 3, 5, 1); ctx.fillRect(X - 1, Y - 2, 3, 1); ctx.fillRect(X, Y - 1, 1, 1);
  }
  // Trabajadores: caminan junto al edificio de su tarea y trabajan en él
  for (const w of g.walkers) {
    const dx = w.tx - w.x, dy = w.ty - w.y, d = Math.hypot(dx, dy);
    if (d < 0.4) {
      if (w.wait-- <= 0) {
        if (w.homes.length) { const h = w.homes[Math.floor(Math.random() * w.homes.length)]; w.tx = h.x + (Math.random() < 0.5 ? -6 : 6) + Math.random() * 2; w.ty = h.y + 2 + Math.random() * 2; }
        else { const c = g.centers[Math.floor(Math.random() * g.centers.length)]; w.tx = c[0] + (Math.random() - 0.5) * 6; w.ty = c[1] + (Math.random() - 0.5) * 3; }
        w.wait = 90 + Math.random() * 160;
      }
    } else if (!reduce) { w.x += (dx / d) * 0.13; w.y += (dy / d) * 0.13; }
    const X = Math.round(p.x + w.x), Y = Math.round(p.y + w.y), moving = d >= 0.4, step = moving ? Math.floor(t / 160 + w.ph) % 2 : 0;
    ctx.fillStyle = "rgba(0,0,0,0.45)"; ctx.fillRect(X - 1, Y, 3, 1);
    ctx.fillStyle = "#20242e"; ctx.fillRect(X - 1 + step, Y - 2, 1, 2); ctx.fillRect(X + 1 - step, Y - 2, 1, 2);
    ctx.fillStyle = w.col; ctx.fillRect(X - 1, Y - 5, 3, 3);
    if (w.w.bot) { ctx.fillStyle = "#cfefff"; ctx.fillRect(X - 1, Y - 7, 3, 2); ctx.fillStyle = "#0b1a26"; ctx.fillRect(X, Y - 7, 1, 1); }
    else { ctx.fillStyle = "#e6cfae"; ctx.fillRect(X, Y - 7, 1, 2); }
    // trabajando: chispa de herramienta
    if (!moving && w.homes.length && Math.floor(t / 220 + w.ph) % 3 === 0) { ctx.fillStyle = "#fff3c4"; ctx.fillRect(X + 2, Y - 5, 1, 1); ctx.fillStyle = "#ffc35c"; ctx.fillRect(X + 3, Y - 6, 1, 1); }
    w.wx = X; w.wy = Y - 8;
  }
  // Agentes: drones sobre el edificio de su tarea (con haz de escaneo) o en órbita
  for (const dr of g.drones) {
    let X, Y;
    if (dr.link) {
      X = Math.round(p.x + dr.link.x + (dr.off < 0 ? -9 : 9) + Math.sin(t / 700 + dr.ang) * 1.5); Y = Math.round(p.y + dr.link.top + 3 + Math.sin(t / 380 + dr.ang) * 1.5);
      // Haz de trabajo desde las manos del personaje hacia su edificio
      const bx = p.x + dr.link.x, by = p.y + dr.link.top + 6;
      ctx.globalCompositeOperation = "lighter";
      ctx.fillStyle = `rgba(111,220,255,${(0.18 + 0.1 * Math.sin(t / 120 + dr.ang)).toFixed(2)})`;
      ctx.beginPath(); ctx.moveTo(X + (X < bx ? 3 : -3), Y - 3); ctx.lineTo(bx, by - 4); ctx.lineTo(bx, by + 4); ctx.closePath(); ctx.fill();
      ctx.globalCompositeOperation = "source-over";
    } else {
      if (!reduce) dr.ang += dr.sp;
      X = Math.round(p.x + Math.cos(dr.ang) * dr.rad); Y = Math.round(p.y - 22 + Math.sin(dr.ang) * dr.rad * 0.4 + Math.sin(t / 400 + dr.ang) * 2);
      ctx.fillStyle = "rgba(111,220,255,0.12)"; ctx.fillRect(X, Y + 3, 1, 10);
    }
    // Personaje con propulsores: pies en Y+1, halo según el tipo de agente
    const halo = dr.a.kind === "hilo" ? "91,227,168" : dr.a.kind === "workflow" ? "255,195,92" : "111,220,255";
    ctx.fillStyle = `rgba(${halo},0.35)`; ctx.fillRect(X - 4, Y + 3, 9, 1); ctx.fillStyle = `rgba(${halo},0.18)`; ctx.fillRect(X - 3, Y + 4, 7, 1);
    drawSkin(ctx, dr.skin, X, Y + 1);
    if (Math.floor(t / 90 + dr.ang) % 2) { ctx.fillStyle = "#ffc35c"; ctx.fillRect(X - 2, Y + 1, 1, 1); ctx.fillRect(X + 2, Y + 1, 1, 1); }
    else { ctx.fillStyle = "#ff7a3a"; ctx.fillRect(X - 2, Y + 1, 1, 2); ctx.fillRect(X + 2, Y + 1, 1, 2); }
    dr.wx = X; dr.wy = Y - 10;
  }
}

function drawTower(t) {
  const g = towerGfx; if (!g) return;
  pintarCapas(g, -g.ox, -g.oy);
  if (Math.floor(t / 700) % 2) { ctx.fillStyle = "#ff5a4e"; ctx.fillRect(g.tip[0], g.tip[1] - 1, 1, 2); }
  // Foco secundario hacia la isla seleccionada
  const idx = state ? state.islands.findIndex((i) => i.id === selected) : -1;
  if (idx >= 0 && pos[idx] && view !== "island") {
    const lx = g.lamp[0], ly = g.lamp[1], p = pos[idx], a = Math.atan2(p.y - 20 - ly, p.x - lx), L = Math.hypot(p.x - lx, p.y - 20 - ly);
    const grad = ctx.createLinearGradient(lx, ly, p.x, p.y - 20);
    grad.addColorStop(0, "rgba(200,240,255,0.30)"); grad.addColorStop(1, "rgba(200,240,255,0.02)");
    ctx.globalCompositeOperation = "lighter"; ctx.fillStyle = grad; ctx.beginPath(); ctx.moveTo(lx, ly);
    ctx.lineTo(lx + Math.cos(a - 0.05) * L, ly + Math.sin(a - 0.05) * L); ctx.lineTo(lx + Math.cos(a + 0.05) * L, ly + Math.sin(a + 0.05) * L); ctx.closePath(); ctx.fill();
    ctx.globalCompositeOperation = "source-over";
  }
}

// Haz principal: de la cumbre de la torre a la señal del cielo (en pantalla).
function drawSignalBeam(t) {
  if (!towerGfx) return;
  const k = Math.max(0, Math.min(1, 1.6 - (cam.s / fit.s - 1) * 1.6)) * senal * (0.6 + 0.4 * noche);
  const cr = $("crest");
  if (k <= 0.01 || getComputedStyle(cr).display === "none") return;
  const [lx, ly] = w2s(towerGfx.lamp[0], towerGfx.lamp[1]);
  const svg = cr.querySelector("svg"), rc = svg.getBoundingClientRect(), rm = main.getBoundingClientRect();
  const cx = rc.left - rm.left + rc.width / 2, cy = rc.top - rm.top + rc.height * 0.5, hw = rc.width * 0.36;
  if (ly <= cy + 10) return;
  const flick = 0.85 + 0.15 * Math.sin(t / 900);
  const grad = ctx.createLinearGradient(lx, ly, cx, cy);
  grad.addColorStop(0, `rgba(255,243,196,${(0.5 * k * flick).toFixed(3)})`); grad.addColorStop(0.7, `rgba(255,233,160,${(0.12 * k).toFixed(3)})`); grad.addColorStop(1, `rgba(255,233,160,${(0.05 * k).toFixed(3)})`);
  ctx.globalCompositeOperation = "lighter"; ctx.fillStyle = grad;
  ctx.beginPath(); ctx.moveTo(lx - 2, ly); ctx.lineTo(cx - hw, cy + rc.height * 0.12); ctx.lineTo(cx + hw, cy - rc.height * 0.12); ctx.lineTo(lx + 2, ly); ctx.closePath(); ctx.fill();
  ctx.globalCompositeOperation = "source-over";
}

function frame(t) {
  if (!skyGfx) return requestAnimationFrame(frame);
  noche += ((esNoche() ? 1 : 0) - noche) * (reduce ? 1 : 0.04);
  senal += ((vencidas() ? 1 : 0) - senal) * (reduce ? 1 : 0.05);
  // Cámara suave
  const ease = reduce ? 1 : 0.12;
  cam.x += (camT.x - cam.x) * ease; cam.y += (camT.y - cam.y) * ease; cam.s = Math.exp(Math.log(cam.s) + (Math.log(camT.s) - Math.log(cam.s)) * ease);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  // Cielo, horizonte y mar
  const b = worldBounds();
  const hz = Math.round(w2s(0, b.y0 + 34)[1]);
  const sky = ctx.createLinearGradient(0, hz - skyGfx.h, 0, hz);
  sky.addColorStop(0, mezcla("#34536d", "#040912", noche)); sky.addColorStop(1, mezcla("#b7a88f", "#12304a", noche));
  ctx.fillStyle = sky; ctx.fillRect(0, 0, VW, Math.max(0, hz));
  if (hz > 0) {
    if (noche < 0.99) ctx.drawImage(skyDia.canvas, 0, hz - skyGfx.h, skyGfx.w, skyGfx.h);
    if (noche > 0.01) { ctx.globalAlpha = noche; ctx.drawImage(skyGfx.canvas, 0, hz - skyGfx.h, skyGfx.w, skyGfx.h); ctx.globalAlpha = 1; }
  }
  const sea = ctx.createLinearGradient(0, Math.max(0, hz), 0, VH);
  sea.addColorStop(0, mezcla("#3d687f", "#0b2236", noche)); sea.addColorStop(1, mezcla("#1c3e55", "#040a13", noche));
  ctx.fillStyle = sea; ctx.fillRect(0, Math.max(0, hz), VW, VH - Math.max(0, hz));
  ctx.fillStyle = "#1b3a55"; ctx.fillRect(0, hz, VW, 1);
  for (const s of shimmer) { const y = Math.max(hz, 0) + 3 + s.y * (VH - Math.max(hz, 0)); const v = Math.sin(t / 900 + s.p); if (v > 0.78) { ctx.fillStyle = v > 0.94 ? "#3f7ea6" : "#1d4b6b"; ctx.fillRect(Math.round(s.x * VW), Math.round(y), s.l, 1); } }
  for (const f of fogs) {
    if (!reduce) f.x = (f.x + f.v) % (VW + f.r * 2);
    const fy = f.y * VH, g = ctx.createRadialGradient(f.x - f.r, fy, 0, f.x - f.r, fy, f.r);
    g.addColorStop(0, "rgba(120,170,210,0.06)"); g.addColorStop(1, "rgba(120,170,210,0)");
    ctx.fillStyle = g; ctx.fillRect(f.x - f.r * 2, fy - f.r, f.r * 2, f.r * 2);
  }
  drawSignalBeam(t);
  // Mundo
  const S = cam.s;
  ctx.setTransform(S, 0, 0, S, Math.round(VW / 2 - cam.x * S), Math.round(VH / 2 - cam.y * S));
  ctx.imageSmoothingEnabled = false;
  if (state) {
    pos.forEach((p, i) => {
      const active = state.islands[i].agents.length > 0, L = Math.hypot(p.x, p.y);
      ctx.fillStyle = active ? "rgba(111,220,255,0.30)" : "rgba(111,220,255,0.10)";
      for (let s = 40; s < L - 30; s += 5) ctx.fillRect(Math.round((p.x * s) / L), Math.round((p.y * s) / L), 1, 1);
      if (active && !reduce) { const s = 40 + ((t / 22 + i * 37) % Math.max(1, L - 70)); ctx.fillStyle = "#bff2ff"; ctx.fillRect(Math.round((p.x * s) / L), Math.round((p.y * s) / L), 2, 1); }
    });
    const order = pos.map((p, i) => i).sort((a, b) => pos[a].y - pos[b].y);
    for (const i of order) if (pos[i].y <= 0) drawIsland(i, t);
    drawTower(t);
    for (const i of order) if (pos[i].y > 0) drawIsland(i, t);
    flares = flares.filter((f) => (f.life -= 1) > 0);
    for (const f of flares) { f.x += f.vx; f.y += f.vy; f.vy += 0.03; ctx.fillStyle = f.life > 30 ? "#e9fbff" : "#6fdcff"; ctx.fillRect(Math.round(f.x), Math.round(f.y), 1, 1); }
  } else drawTower(t);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  // Lluvia y relámpagos (pantalla)
  ctx.fillStyle = "rgba(150,200,240,0.22)";
  for (const d of drops) { d.y += d.v; d.x -= d.v * 0.25; if (d.y > VH) { d.y = -8; d.x = Math.random() * (VW + 80); } ctx.fillRect(Math.round(d.x), Math.round(d.y), 1, 6); }
  if (!reduce && t > nextFlash) { flash = 10; nextFlash = t + 20000 + Math.random() * 30000; }
  if (flash > 0) { ctx.fillStyle = `rgba(200,230,255,${flash % 4 < 2 ? 0.12 : 0.05})`; ctx.fillRect(0, 0, VW, VH); flash--; }
  positionLabels(); positionTags();
  requestAnimationFrame(frame);
}

// ---------- Etiquetas de islas y de tareas ----------
function renderLabels() {
  $("labels").innerHTML = state.islands.map((i, k) => {
    const b = i.tasks.filter((t) => t.blocked).length;
    const name = i.name.length > 20 ? i.name.slice(0, 19) + "…" : i.name;
    const info = i.tasks.length || i.agents.length ? `${i.tasks.length} tareas${i.agents.length ? ` · ${i.agents.length} ag.` : ""}${b ? ` · <span class="x">${b} bloq.</span>` : ""}` : BIOMES[tipoOf(i)].label;
    const tag = i.grupo === "Agenda" ? "📅 " : i.grupo && i.grupo !== "Proyectos" ? "📚 " : "";
    return `<div class="lbl" id="lb${k}">${tag}${esc(name)}<small>${info}</small></div>`;
  }).join("");
}
function positionLabels() {
  if (!state) return;
  const zoomedIn = view === "island";
  pos.forEach((p, k) => {
    const el = $("lb" + k), g = gfx[k]; if (!el || !g) return;
    const [x, y] = w2s(p.x, p.y + 8 * g.r + 12);
    el.style.left = x + "px"; el.style.top = y + "px";
    const me = state.islands[k].id === selected;
    el.classList.toggle("sel", me);
    const isl = state.islands[k], quiet = !isl.tasks.length && !isl.agents.length;
    el.style.opacity = zoomedIn ? (me ? 0 : 0.35) : me ? 1 : cam.s < 0.75 && quiet ? 0 : cam.s < 0.75 ? 0.85 : 1;
    el.querySelector("small").style.display = cam.s < 0.75 && !me ? "none" : "";
  });
}
let tagEls = [];
function renderTags() {
  const box = $("tags"); tagEls = [];
  if (view !== "island" || !state) { box.innerHTML = ""; return; }
  const i = state.islands.findIndex((x) => x.id === selected), g = gfx[i];
  if (!g) { box.innerHTML = ""; return; }
  // Cada edificio lleva su tarea y quién trabaja en ella (agentes y personas).
  box.innerHTML = g.spots.map((s) => {
    const t = s.task;
    const ag = g.drones.filter((d) => d.link === s).map((d) => `<b>${skinImg(d.skin)} ${esc(d.skin.n)} · ${d.a.kind === "pr" ? "PR #" + d.a.number : d.a.kind === "hilo" ? "trabajando" : "workflow"}</b>`);
    const wk = g.walkers.filter((w) => w.homes.includes(s)).map((w) => `<i>${w.w.bot ? "🤖" : "👷"} ${esc(w.w.login)}</i>`);
    const due = t.due ? `<u class="${daysTo(t.due) < 0 ? "late" : ""}">📅 ${esc(fdate(t.due))}</u>` : "";
    const meta = [due, ...ag, ...wk].join(" ");
    return `<span class="tagline"></span><span class="tag ${t.blocked ? "b" : t.doing ? "d" : ""}" title="${esc(t.title)}">#${t.number} ${esc(t.title)}${meta ? `<small>${meta}</small>` : ""}</span>`;
  }).join("");
  const kids = [...box.children];
  g.spots.forEach((s, k) => {
    const el = kids[k * 2 + 1], line = kids[k * 2];
    tagEls.push({ ref: s, el, line, w: el.offsetWidth, h: el.offsetHeight });
    el.addEventListener("mouseenter", () => { hlKey = s.key; }); el.addEventListener("mouseleave", () => { hlKey = null; });
  });
}
function positionTags() {
  if (!tagEls.length) return;
  const i = state.islands.findIndex((x) => x.id === selected), p = pos[i]; if (!p) return;
  const show = cam.s > 2.4 ? 1 : 0;
  // Coloca las etiquetas sin que se pisen: de delante hacia atrás, subiendo si chocan.
  const items = tagEls.map((te) => { const [x, y] = w2s(p.x + te.ref.x, p.y + te.ref.top - 2); return { te, ax: x, ay: y }; }).sort((a, b) => b.ay - a.ay);
  const placed = [];
  for (const it of items) {
    const { w, h } = it.te; let x = Math.round(it.ax - w / 2), y = Math.round(it.ay - h - 6);
    x = Math.max(4, Math.min(VW - w - 4, x));
    for (let n = 0; n < 30; n++) { const hit = placed.find((r) => x < r.x + r.w + 4 && x + w + 4 > r.x && y < r.y + r.h + 3 && y + h + 3 > r.y); if (!hit) break; y = hit.y - h - 3; }
    placed.push({ x, y, w, h });
    it.te.el.style.transform = `translate(${x}px,${y}px)`; it.te.el.style.opacity = show; it.te.el.classList.toggle("hl", it.te.ref.key === hlKey);
    const len = Math.max(0, it.ay - (y + h));
    it.te.line.style.transform = `translate(${Math.round(it.ax)}px,${y + h}px)`; it.te.line.style.height = len + "px"; it.te.line.style.opacity = show && len > 8 ? 1 : 0;
  }
}

// ---------- Interacción con el mapa ----------
function pick(sx, sy) {
  const [x, y] = s2w(sx, sy);
  let best = -1, bd = 1e9;
  pos.forEach((p, i) => { const g = gfx[i]; const d = Math.hypot((p.x - x) / (16 * g.r + 10), (p.y - 10 - y) / (8 * g.r + 26)); if (d < bd) { bd = d; best = i; } });
  return bd < 1 ? best : -1;
}
let drag = null;
cv.addEventListener("pointerdown", (e) => { drag = { x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y, moved: false, id: e.pointerId }; cv.setPointerCapture(e.pointerId); });
cv.addEventListener("pointermove", (e) => {
  if (!drag) { const r = cv.getBoundingClientRect(); cv.style.cursor = state && pick(e.clientX - r.left, e.clientY - r.top) >= 0 ? "pointer" : ""; return; }
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (!drag.moved && Math.hypot(dx, dy) > 5) { drag.moved = true; cv.classList.add("drag"); if (view === "overview") view = "free"; }
  if (drag.moved) { cam.x = camT.x = drag.cx - dx / cam.s; cam.y = camT.y = drag.cy - dy / cam.s; }
});
cv.addEventListener("pointerup", (e) => {
  const d = drag; drag = null; cv.classList.remove("drag");
  if (!d || d.moved || !state) return;
  const r = cv.getBoundingClientRect(), i = pick(e.clientX - r.left, e.clientY - r.top);
  if (i >= 0) focusIsland(state.islands[i].id);
  else if (view !== "overview") goOverview();
});
cv.addEventListener("pointercancel", () => { drag = null; cv.classList.remove("drag"); });
function zoomAt(sx, sy, f) {
  const [wx, wy] = s2w(sx, sy);
  const ns = Math.max(fit.s * 0.7, Math.min(10, camT.s * f));
  camT.s = ns; camT.x = wx - (sx - VW / 2) / ns; camT.y = wy - (sy - VH / 2) / ns;
  if (view === "island" && ns < fit.s * 1.3) { goOverview(); return; }
  if (view === "overview") view = "free";
}
cv.addEventListener("wheel", (e) => { e.preventDefault(); const r = cv.getBoundingClientRect(); zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * 0.0015)); }, { passive: false });
$("zin").addEventListener("click", () => zoomAt(VW / 2, VH / 2, 1.4));
$("zout").addEventListener("click", () => zoomAt(VW / 2, VH / 2, 1 / 1.4));
$("zhome").addEventListener("click", goOverview);
$("back").addEventListener("click", goOverview);
addEventListener("keydown", (e) => { if (e.key === "Escape" && view !== "overview") goOverview(); });

// ================= Panel lateral =================
const TABS = ["tareas", "calendario", "clases", "isla", "registro"];
function setTab(t) { tab = t; for (const id of TABS) $("t-" + id).setAttribute("aria-selected", String(id === t)); renderView(); }
for (const id of TABS) $("t-" + id).addEventListener("click", () => setTab(id));

const okBtn = (t) => `<button type="button" class="ok-btn" data-done="${esc(t.key || "")}" title="Completar" aria-label="Completar ${esc(t.title)}">✓</button>`;
const taskRow = (t, extra = "") => `<div class="task" data-hk="${esc(t.key || "")}"><span class="dot ${t.blocked ? "b" : t.doing ? "d" : ""}"></span><div><span class="tt">${esc(t.title)}</span><small>${extra}#${t.number}${t.assignees?.length ? " · " + esc(t.assignees.join(", ")) : ""}${t.blocked ? " · bloqueada" : t.doing ? " · en curso" : ""}</small>${dueChip(t.due)}${repChip(t)}</div>${okBtn(t)}</div>`;
const repChip = (t) => (t.repetir ? `<button type="button" class="due rep" data-rep="${esc(t.key)}" title="Pulsa para que deje de repetirse">🔁 ${esc(t.repetir)}</button>` : "");
// Dos toques: el primero pregunta, el segundo quita la repetición.
async function pararSerie(b) {
  if (!b.classList.contains("seguro")) { b.classList.add("seguro"); b.textContent = "¿Dejar de repetir?"; setTimeout(() => { if (b.isConnected && b.classList.contains("seguro")) renderView(); }, 4000); return; }
  b.classList.remove("seguro"); b.disabled = true;
  const t = state.islands.flatMap((i) => i.tasks).find((x) => x.key === b.dataset.rep); if (!t) return;
  try {
    if (mode !== "demo") {
      const res = await fetch("/api/tareas", { method: "PATCH", headers: { "content-type": "application/json", "x-dashboard-key": store.get("torre.key") || "" }, body: JSON.stringify({ repo: t.repo, number: t.number, accion: "parar" }) });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || `error ${res.status}`);
    }
    t.repetir = null; toast(`«${t.title}» ya no se repite`);
  } catch (e) { toast(`No se pudo cambiar «${t.title}»: ${e.message}`, true); }
  renderView();
}

function bindHover(v) {
  v.querySelectorAll("[data-rep]").forEach((b) => b.addEventListener("click", () => pararSerie(b)));
  v.querySelectorAll("[data-hk]").forEach((el) => { el.addEventListener("mouseenter", () => { hlKey = el.dataset.hk || null; }); el.addEventListener("mouseleave", () => { hlKey = null; }); });
  v.querySelectorAll("[data-isl]").forEach((b) => b.addEventListener("click", () => focusIsland(b.dataset.isl)));
  v.querySelectorAll("[data-done]").forEach((b) => b.addEventListener("click", (e) => { e.stopPropagation(); completeTask(b.dataset.done); }));
}

function renderCalendar(v) {
  const items = state.islands.flatMap((i) => i.tasks.filter((t) => t.due).map((t) => ({ ...t, isl: i })));
  const byDay = new Map();
  for (const t of items) { if (!byDay.has(t.due)) byDay.set(t.due, []); byDay.get(t.due).push(t); }
  const y = calMonth.getFullYear(), m = calMonth.getMonth(), today = todayStr();
  const start = new Date(y, m, 1); start.setDate(1 - ((start.getDay() + 6) % 7));
  let cells = "";
  for (let k = 0; k < 42; k++) {
    const d = new Date(start); d.setDate(start.getDate() + k);
    const ds = ymd(d), list = byDay.get(ds) || [], late = list.length && ds < today;
    const dots = list.slice(0, 4).map((t) => `<i style="background:${t.blocked ? "var(--red)" : islColor(t.isl.id)}"></i>`).join("");
    cells += `<button type="button" data-day="${ds}" class="${d.getMonth() !== m ? "out" : ""} ${ds === today ? "today" : ""} ${ds === calDay ? "sel" : ""} ${late ? "late" : ""}" aria-label="${fdate(ds, { weekday: "long", day: "numeric", month: "long" })}${list.length ? `, ${list.length} tareas` : ""}">${d.getDate()}<span class="dots">${dots}</span>${list.length > 4 ? `<span class="more">+${list.length - 4}</span>` : ""}</button>`;
  }
  const row = (t) => `<div class="task" data-hk="${esc(t.key || "")}"><span class="dot" style="background:${islColor(t.isl.id)};box-shadow:0 0 8px ${islColor(t.isl.id)}"></span><div><span class="tt">${t.clase && t.clase !== "tarea" ? P.ICONO[t.clase] + " " : ""}${esc(t.title)}</span><small><button class="grp" style="display:inline;width:auto;margin:0;font-weight:600;font-size:13px;color:var(--cyan)" data-isl="${esc(t.isl.id)}">${esc(t.isl.name)}</button>${t.hora ? " · " + esc(t.hora) : ""} · #${t.number}${t.blocked ? " · bloqueada" : t.doing ? " · en curso" : ""}</small>${repChip(t)}</div>${okBtn(t)}</div>`;
  let list;
  if (calDay) {
    const l = byDay.get(calDay) || [];
    l.sort((a, b) => (a.hora || "99").localeCompare(b.hora || "99"));
    list = `<div class="day-h">${esc(fdate(calDay, { weekday: "long", day: "numeric", month: "long" }))}</div>${l.map(row).join("") || `<p class="empty">Nada vence este día.</p>`}<button class="btn ghost addhere" type="button" data-add="${calDay}">＋ Añadir misión este día</button>`;
  } else {
    const upcoming = [...byDay.keys()].filter((d) => daysTo(d) <= 21).sort();
    const label = (d) => { const n = daysTo(d); return n < 0 ? `Vencida · ${fdate(d, { weekday: "short", day: "numeric", month: "short" })}` : n === 0 ? "Hoy" : n === 1 ? "Mañana" : fdate(d, { weekday: "long", day: "numeric", month: "short" }); };
    list = `<div class="day-h" style="color:var(--ink)">Próximas 3 semanas</div>` + (upcoming.map((d) => `<div class="day-h ${daysTo(d) < 0 ? "late" : ""}">${esc(label(d))}</div>${byDay.get(d).map(row).join("")}`).join("") || `<p class="empty">Ninguna fecha límite en las próximas 3 semanas.</p>`);
  }
  v.innerHTML = `<div class="cal-h"><button type="button" id="cprev" aria-label="Mes anterior">‹</button><h2>${calMonth.toLocaleDateString("es-ES", { month: "long", year: "numeric" })}</h2><button type="button" id="cnext" aria-label="Mes siguiente">›</button><button type="button" id="ctoday" style="padding:0 10px">Hoy</button><button type="button" class="btn calnew" data-add="${calDay || ""}">＋ Nueva</button></div>
    <div class="cal">${["L", "M", "X", "J", "V", "S", "D"].map((d) => `<span class="wd">${d}</span>`).join("")}${cells}</div>
    ${list}
    <button class="btn ghost addhere" type="button" id="cmovil">📲 Llevarlo a mi móvil</button>
    <div class="help"><b>Cómo añadir fechas</b><br>Pulsa <b>＋ Nueva</b> (o elige un día y «Añadir misión») para crear una tarea o un evento: se guarda como issue en el repo de la isla y aparece en Misiones. Los eventos sin isla van a la isla Agenda (privada). También puedes poner en una issue de GitHub <code>Fecha límite: 2026-12-31</code>, asígnale un <i>milestone</i> con fecha, o crea la tarea desde Telegram con <code>/nueva isla título @2026-12-31</code>. Cada mañana el bot te avisa de lo que vence.</div>`;
  $("cmovil").onclick = () => P.abrirMovil();
  $("cprev").onclick = () => { calMonth = new Date(y, m - 1, 1); renderView(); };
  $("cnext").onclick = () => { calMonth = new Date(y, m + 1, 1); renderView(); };
  $("ctoday").onclick = () => { const d = new Date(); calMonth = new Date(d.getFullYear(), d.getMonth(), 1); calDay = null; renderView(); };
  v.querySelectorAll("[data-day]").forEach((b) => b.addEventListener("click", () => { calDay = calDay === b.dataset.day ? null : b.dataset.day; renderView(); }));
  v.querySelectorAll("[data-add]").forEach((b) => b.addEventListener("click", () => openMission(b.dataset.add || undefined)));
  bindHover(v);
}

function renderView() {
  const v = $("view");
  if (!state) { v.innerHTML = `<p class="empty">Cargando la bahía…</p>`; return; }
  if (tab === "tareas") {
    const groups = state.islands.map((i) => ({ i, list: i.tasks.filter((t) => (filter === "todas" || (filter === "bloq" ? t.blocked : filter === "fecha" ? t.due : t.doing && !t.blocked)) && (!query || t.title.toLowerCase().includes(query))) })).filter((g) => g.list.length);
    if (filter === "fecha") groups.forEach((g) => g.list.sort((a, b) => a.due.localeCompare(b.due)));
    v.innerHTML = `<input id="q" type="search" placeholder="Buscar tarea" value="${esc(query)}" aria-label="Buscar tarea">
      <div class="tools">${[["todas", "Todas"], ["bloq", "Bloqueadas"], ["curso", "En curso"], ["fecha", "Con fecha"]].map(([k, l]) => `<button class="chip" data-f="${k}" aria-pressed="${filter === k}">${l}</button>`).join("")}</div>
      ${groups.map(({ i, list }) => `<button class="grp" data-isl="${esc(i.id)}"><i class="sw" style="background:${islColor(i.id)}"></i><span>${esc(i.name)}</span> <small>${list.length}</small></button>${list.map((t) => taskRow(t)).join("")}`).join("") || `<p class="empty">Nada pendiente con este filtro.</p>`}`;
    const q = $("q");
    q.addEventListener("input", () => { query = q.value.toLowerCase(); const p = q.selectionStart; renderView(); const n = $("q"); n.focus(); n.setSelectionRange(p, p); });
    v.querySelectorAll("[data-f]").forEach((b) => b.addEventListener("click", () => { filter = b.dataset.f; renderView(); }));
    bindHover(v);
  } else if (tab === "calendario") {
    renderCalendar(v);
  } else if (tab === "isla") {
    const i = state.islands.find((x) => x.id === selected);
    if (!i) {
      const grupos = [...new Set(state.islands.map((x) => x.grupo || "Proyectos"))];
      v.innerHTML = `<p class="empty">Pulsa una isla del mapa para verla de cerca.</p>${grupos.map((gn) => `<h3>${esc(gn)}</h3>${state.islands.filter((x) => (x.grupo || "Proyectos") === gn).map((x) => `<button class="grp" data-isl="${esc(x.id)}"><i class="sw" style="background:${islColor(x.id)}"></i><span>${esc(x.name)}</span> <small>${BIOMES[tipoOf(x)].label} · ${x.tasks.length} tareas</small></button>`).join("")}`).join("")}`;
      bindHover(v); return;
    }
    const linkOf = (t) => i.agents.filter((a) => (a.tasks || []).includes(t.key));
    v.innerHTML = `<div class="isl"><h2>${esc(i.name)}</h2><p>${i.grupo && i.grupo !== "Proyectos" ? esc(i.grupo) + " · " : ""}${BIOMES[tipoOf(i)].label} · ${i.repos?.length ? i.repos.map((r) => `<a href="https://github.com/${esc(r)}" target="_blank" rel="noopener">${esc(r.split("/")[1])}</a>`).join(", ") : "sin repositorio"}</p>
      <div class="tools"><button class="btn ghost" id="zoomme" type="button">${view === "island" ? "Ver toda la bahía" : "Ver de cerca"}</button>${i.repos?.length ? `<button class="btn ghost" id="mandar" type="button">🤖 Enviar un agente</button>` : ""}</div>${P.nivelIsla(i.id)}
      <div class="stats"><div><b>${i.tasks.length}</b><span>pendientes</span></div><div><b style="color:var(--red)">${i.tasks.filter((t) => t.blocked).length}</b><span>bloqueos</span></div><div><b style="color:var(--cyan)">${i.agents.length}</b><span>agentes</span></div><div><b style="color:var(--green)">${i.done.length}</b><span>hechas 7d</span></div></div>
      <h3>Agentes</h3>${i.agents.map((a) => { const t = (a.tasks || []).map((k) => i.tasks.find((x) => x.key === k)).find(Boolean); const sk = skinOf(a); return `<div class="who" data-hk="${esc(t ? t.key : "")}">${skinImg(sk)}<div><a href="${esc(a.url)}" target="_blank" rel="noopener">${esc(a.title)}</a><small>${esc(sk.n)} · ${a.kind === "workflow" ? "Workflow en marcha" : a.kind === "hilo" ? "Trabajando, aún sin PR" : `PR #${a.number}${a.draft ? " (borrador)" : ""}`} · ${esc(a.by || "")}${t ? ` · trabaja en #${t.number} ${esc(t.title)}` : ""}</small></div></div>`; }).join("") || `<p class="empty">Ningún agente activo. Una PR que diga «Closes #12» aparece como un personaje volando sobre la tarea 12.</p>`}
      <h3>Trabajadores</h3>${i.workers.map((w) => `<div class="who" data-hk="${esc(w.taskKeys?.[0] || "")}"><i style="background:${w.bot ? "#6fdcff" : WCOL[hash(w.login) % WCOL.length]}"></i><div>${w.bot ? "🤖 " : ""}${esc(w.login)}<small>${esc(w.doing.join(" · ") || w.tasks + " tareas")}</small></div></div>`).join("") || `<p class="empty">Nadie asignado. Asigna issues en GitHub para verlos trabajar en la isla.</p>`}
      <h3>Pendientes</h3>${i.tasks.map((t) => taskRow(t, linkOf(t).length ? "🤖 " : "")).join("") || `<p class="empty">Sin tareas.</p>`}
      <h3>Terminadas esta semana</h3>${i.done.map((d) => `<div class="task"><span class="dot ok"></span><div><a href="${esc(d.url)}" target="_blank" rel="noopener">${esc(d.title)}</a><small>${d.type === "pr" ? "PR " : "#"}${d.number} · ${ago(d.closedAt)}</small></div></div>`).join("") || `<p class="empty">Nada aún.</p>`}</div>`;
    $("mandar")?.addEventListener("click", () => P.abrirAgente(i.id));
    $("zoomme").addEventListener("click", () => (view === "island" ? goOverview() : focusIsland(i.id, false)));
    bindHover(v);
  } else if (tab === "clases") P.vistaClases(v);
  else P.vistaRegistro(v);
}

// ================= HUD =================
const vencidas = () => (state ? state.islands.reduce((n, i) => n + i.tasks.filter((t) => t.due && daysTo(t.due) < 0).length, 0) : 0);
function pintarLuz() {
  $("b-luz").textContent = { auto: "🌗", noche: "🌙", dia: "☀️" }[modoLuz];
  $("b-luz").title = `Luz: ${{ auto: "automática según la hora", noche: "siempre de noche", dia: "siempre de día" }[modoLuz]}`; $("b-luz").setAttribute("aria-label", $("b-luz").title);
}
$("b-luz").addEventListener("click", () => { const l = ["auto", "noche", "dia"]; modoLuz = l[(l.indexOf(modoLuz) + 1) % 3]; store.set("torre.luz", modoLuz); pintarLuz(); toast($("b-luz").title); });
pintarLuz();
function renderHud() {
  const T = state.totals || totalsOf(state);
  $("num").textContent = T.open;
  const nv = vencidas(); $("crest").classList.toggle("off", !nv);
  $("sigtxt").textContent = nv ? `Señal encendida: ${nv} ${nv === 1 ? "vencida" : "vencidas"}` : "Señal apagada: nada vencido";
  $("goal").textContent = `Objetivo semanal: ${T.done7d} de ${state.weeklyGoal} hechas`;
  $("goalbar").style.width = Math.min(100, (T.done7d / Math.max(1, state.weeklyGoal)) * 100) + "%";
  const dueSoon = state.islands.reduce((n, i) => n + i.tasks.filter((t) => t.due && daysTo(t.due) <= 2).length, 0);
  $("d-blk").textContent = T.blocked; $("d-due").textContent = dueSoon; $("d-ag").textContent = T.agents; $("d-wk").textContent = T.workers; $("d-dn").textContent = T.done7d;
  const days = Array(7).fill(0);
  for (const i of state.islands) for (const d of i.done) { const k = 6 - Math.floor((Date.now() - new Date(d.closedAt)) / 864e5); if (k >= 0 && k < 7) days[k]++; }
  const max = Math.max(1, ...days);
  $("wave").innerHTML = `<polyline points="${days.map((n, k) => `${(k * 100) / 6},${20 - (n / max) * 17}`).join(" ")}" fill="none" stroke="#6fdcff" stroke-width="1.6"/>`;
  $("sub").textContent = `${state.islands.length} islas · ${T.open} tareas · ${T.agents} agentes`;
  const link = $("link");
  link.className = mode === "demo" ? "demo" : mode === "err" ? "err" : "";
  link.textContent = mode === "demo" ? "● Modo demostración" : mode === "err" ? "● Sin enlace" : "● Enlace en vivo";
  $("tg").innerHTML = state.bot ? `📡 Bot: <a href="https://t.me/${esc(state.bot)}" target="_blank" rel="noopener"><b>@${esc(state.bot)}</b></a> · avisos, /calendario y chat` : `📡 Bot de Telegram: ${mode === "demo" ? "se activa al desplegar" : "configura TELEGRAM_BOT_USERNAME"}`;
}
function tick() {
  const d = new Date();
  $("clk").textContent = d.toLocaleTimeString("es-ES", { hour12: false });
  $("date").textContent = "Hora estándar de Gotham · " + d.toLocaleDateString("es-ES", { weekday: "short", day: "numeric", month: "short" });
}
setInterval(tick, 1000); tick();

function toast(text, blocked) { const el = document.createElement("div"); if (blocked) el.className = "b"; el.textContent = text; $("toast").prepend(el); setTimeout(() => el.remove(), 7000); }
function flare(i) { const p = pos[i]; if (!p || reduce) return; for (let k = 0; k < 40; k++) flares.push({ x: p.x, y: p.y - 30, vx: (Math.random() - 0.5) * 1.4, vy: -Math.random() * 1.6 - 0.4, life: 50 + Math.random() * 30 }); }
function diff(a, b) {
  if (!a) return;
  const seen = new Set(a.islands.flatMap((i) => i.done.map((d) => (d.repo || i.id) + d.number)));
  const wasBlocked = new Set(a.islands.flatMap((i) => i.tasks.filter((t) => t.blocked).map((t) => t.key || i.id + t.number)));
  b.islands.forEach((i, k) => {
    for (const d of i.done) if (!seen.has((d.repo || i.id) + d.number)) { toast(`✅ ${i.name}: ${d.title}`); flare(k); }
    for (const t of i.tasks) if (t.blocked && !wasBlocked.has(t.key || i.id + t.number)) toast(`🚧 ${i.name}: ${t.title}`, true);
  });
}

// ================= Datos =================
async function load() {
  let next;
  try {
    const res = await fetch("/api/state", { headers: { "x-dashboard-key": store.get("torre.key") || "" }, cache: "no-store" });
    if (res.status === 401) { $("modal").classList.add("on"); $("kin").focus(); return; }
    const ct = res.headers.get("content-type") || "";
    if (!res.ok || !ct.includes("json")) throw new Error("sin servidor");
    next = await res.json();
    if (next.error) throw new Error(next.error);
    mode = "live";
    $("note").hidden = !(next.errors && next.errors.length);
    if (next.errors && next.errors.length) $("note").textContent = `No pude leer: ${next.errors.map((e) => e.repo).join(", ")}`;
  } catch (e) {
    if (state && mode === "live") { mode = "err"; renderHud(); return; }
    next = demoState(); mode = "demo";
    $("note").hidden = false; $("note").textContent = "Datos de ejemplo: despliega en Vercel para ver tus proyectos reales.";
  }
  next.totals = next.totals || totalsOf(next);
  for (const i of next.islands) for (const t of i.tasks) t.key = t.key || `${i.id}#${t.number}`;
  mergePending(next);
  prev = state; state = next;
  if (selected && !state.islands.some((i) => i.id === selected)) selected = null;
  rebuild(); renderHud(); if (!P.ocupado()) renderView(); renderMissions();
  if (!prev || Date.now() - progAt > 110e3) { progAt = Date.now(); P.cargar(); }
  diff(prev, state);
  alertDue();
}
$("kf").addEventListener("submit", (e) => { e.preventDefault(); store.set("torre.key", $("kin").value); $("modal").classList.remove("on"); load(); });

// ================= Misiones: tareas y eventos con fecha, como avisos a la derecha del mapa =================
let progAt = 0;
let lanzados = [];              // agentes lanzados desde aquí que el servidor aún no devuelve
let pending = [];               // creadas desde la web que el servidor aún no devuelve (su caché tarda hasta 1 min)
const fresh = new Set();         // recién creadas: parpadean al aparecer
let misOpen = store.get("torre.mis") !== "0" && !matchMedia("(max-width:860px)").matches;
function addTask(s, m) {
  let isl = s.islands.find((i) => i.id === m.islandId) || s.islands.find((i) => i.name === m.island);
  if (!isl) { isl = { id: m.islandId, name: m.island, tipo: "catedral", grupo: "Agenda", repos: [m.repo], url: "", description: "", tasks: [], agents: [], workers: [], done: [] }; s.islands.push(isl); }
  if (isl.tasks.some((t) => t.key === m.key)) return false;
  isl.tasks.push({ key: m.key, repo: m.repo, repoName: (m.repo || "").split("/")[1], number: m.number, title: m.title, url: m.url, clase: m.clase || (m.evento ? "evento" : "tarea"), repetir: m.repetir || null, agente: m.agente || null, labels: m.evento ? ["evento"] : [], assignees: [], blocked: false, doing: false, due: m.due, hora: m.hora, evento: m.evento, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
  return true;
}
const closing = new Map();       // completadas desde la web: se ocultan aunque la caché del servidor aún las devuelva
function dropClosed(s) {
  for (const [k, at] of closing) {
    if (Date.now() - at > 5 * 60e3) { closing.delete(k); continue; }
    for (const i of s.islands) i.tasks = i.tasks.filter((t) => t.key !== k);
  }
}
async function completeTask(key) {
  if (!key || closing.has(key) || !state) return;
  const k = state.islands.findIndex((i) => i.tasks.some((t) => t.key === key)); if (k < 0) return;
  const isl = state.islands[k], t = isl.tasks.find((x) => x.key === key);
  const repo = t.repo || (key.includes("/") ? key.split("#")[0] : isl.repos?.[0]);
  closing.set(key, Date.now());
  const undo = () => { closing.delete(key); if (!isl.tasks.includes(t)) isl.tasks.push(t); isl.done = (isl.done || []).filter((d) => d !== doneItem); state.totals = totalsOf(state); rebuild(); renderHud(); renderView(); renderMissions(); };
  const doneItem = { type: "issue", repo, number: t.number, title: t.title, url: t.url, closedAt: new Date().toISOString() };
  isl.tasks = isl.tasks.filter((x) => x !== t); isl.done = [doneItem, ...(isl.done || [])];
  state.totals = totalsOf(state); rebuild(); renderHud(); renderView(); renderMissions(); flare(k);
  let sig = null;
  try {
    if (mode === "demo" && t.repetir) { const d = new Date(Math.max(Date.now(), new Date((t.due || todayStr()) + "T12:00:00"))); d.setDate(d.getDate() + ({ semanal: 7, quincenal: 14, mensual: 30 }[t.repetir] || 1)); sig = { ...t, number: t.number + 500, key: `${repo}#${t.number + 500}`, due: ymd(d), island: isl.name, islandId: isl.id }; }
    if (mode !== "demo") {
      const res = await fetch("/api/tareas", { method: "PATCH", headers: { "content-type": "application/json", "x-dashboard-key": store.get("torre.key") || "" }, body: JSON.stringify({ repo, number: t.number }) });
      if (res.status === 401) { undo(); $("modal").classList.add("on"); $("kin").focus(); return; }
      const out = await res.json().catch(() => ({}));
      if (!res.ok || !out.ok) throw new Error(out.error || `error ${res.status}`);
      sig = out.siguiente;
    }
    announce({ hecha: true, title: t.title, island: isl.name, islandId: isl.id, evento: t.evento });
    P.hecha(t, isl);
    if (sig) {
      sig.at = Date.now(); if (mode !== "demo") pending.push(sig);
      if (addTask(state, sig)) { state.totals = totalsOf(state); rebuild(); renderHud(); renderView(); renderMissions(); }
      toast(`🔁 «${sig.title}» vuelve ${daysTo(sig.due) === 1 ? "mañana" : `el ${fdate(sig.due, { weekday: "long", day: "numeric", month: "short" })}`}`);
    }
  } catch (ex) { undo(); window.Sonido.play("error"); toast(`No se pudo completar «${t.title}»: ${ex.message}`, true); }
}
function ponerAgente(s, a) {
  addTask(s, { ...a, title: a.title, agente: { personaje: a.personaje } });
  const isl = s.islands.find((i) => i.id === a.islandId); if (!isl) return;
  const t = isl.tasks.find((x) => x.key === a.key); if (t) { t.doing = true; t.agente = { personaje: a.personaje }; }
  if (!isl.agents.some((x) => (x.tasks || []).includes(a.key))) isl.agents.push({ kind: "hilo", repo: a.repo, number: a.number, title: a.title, url: a.sesion || a.url, by: "claude", bot: true, tasks: [a.key], personaje: a.personaje });
}
function agenteLanzado(r, isl) {
  const a = { ...r, islandId: isl.id, island: isl.name, at: Date.now() };
  if (mode !== "demo") lanzados.push(a);
  ponerAgente(state, a); state.totals = totalsOf(state);
  focusIsland(isl.id); rebuild(); renderHud(); renderView(); renderMissions();
  const ag = window.Agentes.byName(r.personaje);
  announce({ ag, rol: `Destinado a ${isl.name}`, partes: [["Me pongo con ello: ", ""], [r.title, "q"], [". Estaré en la isla hasta abrir la PR.", ""]], island: isl.name });
}
function mergePending(s) {
  pending = pending.filter((m) => Date.now() - m.at < 5 * 60e3 && !s.islands.some((i) => i.tasks.some((t) => t.key === m.key)));
  for (const m of pending) addTask(s, m);
  lanzados = lanzados.filter((a) => Date.now() - a.at < 5 * 60e3 && !s.islands.some((i) => i.agents.some((x) => (x.tasks || []).includes(a.key))));
  for (const a of lanzados) ponerAgente(s, a);
  dropClosed(s);
  s.totals = totalsOf(s);
}
function missions() {
  return state.islands.flatMap((i) => i.tasks.filter((t) => t.due && daysTo(t.due) <= 14).map((t) => ({ ...t, isl: i })))
    .sort((a, b) => a.due.localeCompare(b.due) || (a.hora || "99").localeCompare(b.hora || "99"));
}
function whenTxt(t) {
  const n = daysTo(t.due), h = t.hora ? ` · ${t.hora}` : "";
  return (n < 0 ? `Vencida hace ${-n} d` : n === 0 ? "Hoy" : n === 1 ? "Mañana" : n < 7 ? fdate(t.due, { weekday: "long" }) : fdate(t.due, { weekday: "short", day: "numeric", month: "short" })) + h;
}
function renderMissions() {
  if (!state) return;
  const all = missions(), shown = all.slice(0, 8);
  $("mis").classList.toggle("open", misOpen);
  $("mis-min").setAttribute("aria-expanded", misOpen);
  $("mis-min").textContent = misOpen ? "–" : "▾";
  const urg = all.filter((t) => daysTo(t.due) <= 1).length;
  $("mis-n").textContent = all.length; $("mis-n").className = urg ? "u" : "";
  $("mis-list").innerHTML = shown.map((t) => {
    const n = daysTo(t.due), c = islColor(t.isl.id);
    return `<button type="button" class="mc ${n < 0 ? "late" : n <= 1 ? "urg" : ""} ${fresh.has(t.key) ? "new" : ""}" style="--c:${c}" data-mk="${esc(t.key)}" data-mi="${esc(t.isl.id)}">
      <small><i>${P.ICONO[t.clase] || "⚑"} ${(t.clase || "tarea").toUpperCase()}${t.repetir ? " 🔁" : ""}</i> · ${esc(t.isl.name)}</small><b>${esc(t.title)}</b><span class="w">${esc(whenTxt(t))}</span><span class="mc-ok" role="button" tabindex="0" data-ok="${esc(t.key)}" title="Completar" aria-label="Completar ${esc(t.title)}">✓</span></button>`;
  }).join("") + (all.length > shown.length ? `<button type="button" class="mc more" id="mis-more">+${all.length - shown.length} más en el calendario</button>` : "")
    + (all.length ? "" : `<p class="mis-empty">Sin misiones en las próximas 2 semanas.<br>Pulsa ＋ para crear una.</p>`);
  $("mis-list").querySelectorAll("[data-mk]").forEach((b) => {
    b.addEventListener("click", () => { hlKey = b.dataset.mk; focusIsland(b.dataset.mi, false); setTimeout(() => { if (hlKey === b.dataset.mk) hlKey = null; }, 4000); });
    b.addEventListener("mouseenter", () => { hlKey = b.dataset.mk; }); b.addEventListener("mouseleave", () => { hlKey = null; });
  });
  $("mis-list").querySelectorAll("[data-ok]").forEach((b) => {
    const go = (e) => { e.stopPropagation(); e.preventDefault(); completeTask(b.dataset.ok); };
    b.addEventListener("click", go); b.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") go(e); });
  });
  const more = $("mis-more"); if (more) more.addEventListener("click", () => { calDay = null; $("t-calendario").click(); });
}
function alertDue() {
  let seen; try { seen = new Set(JSON.parse(sessionStorage.getItem("torre.avisadas") || "[]")); } catch { seen = new Set(); }
  const soon = missions().filter((t) => daysTo(t.due) <= 1 && !seen.has(t.key + t.due));
  if (soon.length <= 2) soon.forEach((t, k) => setTimeout(() => toast(`${daysTo(t.due) < 0 ? "⚠️ Vencida" : daysTo(t.due) === 0 ? "⏰ Hoy" : "🔔 Mañana"}${t.hora ? " " + t.hora : ""}: ${t.title} · ${t.isl.name}`, daysTo(t.due) < 0), 600 + k * 900));
  else {
    const late = soon.filter((t) => daysTo(t.due) < 0).length, hoy = soon.filter((t) => daysTo(t.due) === 0).length, man = soon.length - late - hoy;
    setTimeout(() => toast(`🔔 Misiones: ${[late && `${late} vencidas`, hoy && `${hoy} para hoy`, man && `${man} para mañana`].filter(Boolean).join(" · ")}`, late > 0), 600);
  }
  soon.forEach((t) => seen.add(t.key + t.due));
  try { sessionStorage.setItem("torre.avisadas", JSON.stringify([...seen])); } catch {}
}
$("mis-min").addEventListener("click", () => { misOpen = !misOpen; store.set("torre.mis", misOpen ? "1" : "0"); renderMissions(); });
$("mis-add").addEventListener("click", () => openMission());

// ---------- Formulario de nueva misión ----------
function openMission(date, { tipo = "tarea", isla } = {}) {
  if (!state) return;
  const f = $("mf"), sel = f.isla;
  const grupos = [...new Set(state.islands.map((i) => i.grupo || "Proyectos"))].sort((a, b) => (b === "Agenda") - (a === "Agenda"));
  sel.innerHTML = grupos.map((g) => `<optgroup label="${esc(g)}">${state.islands.filter((i) => (i.grupo || "Proyectos") === g && i.repos?.length).map((i) => `<option value="${esc(i.id)}">${esc(i.name)}</option>`).join("")}</optgroup>`).join("");
  const agenda = state.islands.find((i) => i.grupo === "Agenda");
  f.reset(); f.tipo.value = tipo;
  f.fecha.value = date || calDay || todayStr();
  sel.value = (view === "island" && selected) ? selected : agenda ? agenda.id : (selected || sel.options[0]?.value || "");
  if (isla) sel.value = isla;
  $("mf-err").textContent = "";
  $("mmodal").classList.add("on");
  setTimeout(() => f.titulo.focus(), 30);
}
function closeMission() { $("mmodal").classList.remove("on"); }
$("mf-cancel").addEventListener("click", closeMission);
$("mmodal").addEventListener("click", (e) => { if (e.target === $("mmodal")) closeMission(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && $("mmodal").classList.contains("on")) closeMission(); });
$("mf").addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = e.target, btn = $("mf-ok"), err = $("mf-err");
  const isl = state.islands.find((i) => i.id === f.isla.value);
  const body = { titulo: f.titulo.value.trim(), fecha: f.fecha.value, hora: f.hora.value, tipo: f.tipo.value, repetir: f.repetir.value, isla: isl ? isl.name : "", nota: f.nota.value.trim() };
  if (!body.titulo || !body.fecha) { err.textContent = "Pon un título y una fecha."; return; }
  btn.disabled = true; btn.textContent = "Creando…"; err.textContent = "";
  try {
    let m;
    if (mode === "demo") {
      const n = 100 + Math.floor(Math.random() * 900);
      m = { key: `${isl.repos[0]}#${n}`, repo: isl.repos[0], number: n, title: body.titulo, url: "#", due: body.fecha, hora: body.hora || null, evento: ["evento", "examen"].includes(body.tipo), clase: body.tipo, repetir: body.repetir || null, island: isl.name, islandId: isl.id };
    } else {
      const res = await fetch("/api/tareas", { method: "POST", headers: { "content-type": "application/json", "x-dashboard-key": store.get("torre.key") || "" }, body: JSON.stringify(body) });
      if (res.status === 401) { closeMission(); $("modal").classList.add("on"); $("kin").focus(); return; }
      const out = await res.json().catch(() => ({}));
      if (!res.ok || !out.ok) throw new Error(out.error || `error ${res.status}`);
      m = out.mision;
    }
    m.at = Date.now();
    if (mode !== "demo") pending.push(m);
    const added = addTask(state, m); state.totals = totalsOf(state);
    fresh.add(m.key); setTimeout(() => { fresh.delete(m.key); renderMissions(); }, 6000);
    if (!misOpen) { misOpen = true; }
    closeMission();
    if (added) rebuild();
    renderHud(); renderView(); renderMissions();
    announce(m); window.Sonido.play("crear");
    const k = state.islands.findIndex((i) => i.id === m.islandId); if (k >= 0) flare(k);
  } catch (ex) {
    err.textContent = "No se pudo crear: " + ex.message; window.Sonido.play("error");
  } finally { btn.disabled = false; btn.textContent = "Crear misión"; }
});

// ---------- Diálogo de confirmación: un agente de la isla anuncia la misión ----------
// Retrato: los seis agentes elegidos (imágenes en agentes/, pintadas por agentes.js).
const shade = (hex, f) => { const n = parseInt(hex.slice(1), 16); const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.max(0, Math.min(255, Math.round(f > 0 ? v + (255 - v) * f : v * (1 + f))))); return `rgb(${c})`; };
const dlgQ = []; let dlgCur = null, dlgRaf = 0, dlgTyping = 0, dlgTimer = 0;
function drawPortrait(ag, t) { window.Agentes.draw($("dlg-cv"), ag, t, reduce); }
function dlgLoop(t) { if (!dlgCur) return; drawPortrait(dlgCur.ag, t); dlgRaf = requestAnimationFrame(dlgLoop); }
function announce(m) {
  dlgQ.push(m);
  if (!dlgCur) return dlgNext();
  $("dlg-q").textContent = `+${dlgQ.length}`;
  if (!dlgTyping) { clearTimeout(dlgTimer); dlgTimer = setTimeout(dlgClose, 2500); } // hay más en cola: abrevia
}
function dlgNext() {
  clearTimeout(dlgTimer); clearInterval(dlgTyping); cancelAnimationFrame(dlgRaf);
  const m = dlgQ.shift(), box = $("dlg");
  if (!m) { dlgCur = null; box.hidden = true; return; }
  const AG = window.Agentes.list, ag = m.ag ? m.ag : m.hecha ? AG[Math.floor(Math.random() * AG.length)] : AG[hash(m.islandId || m.island) % AG.length];
  dlgCur = { m, ag };
  box.classList.remove("out"); box.hidden = true; void box.offsetWidth; box.hidden = false;
  box.style.setProperty("--c", ag.c);
  $("dlg-n").textContent = ag.name.toUpperCase(); $("dlg-r").textContent = m.rol ? m.rol : m.hecha ? `Misión cumplida · ${m.island}` : `Agente de ${m.island}`;
  $("dlg-q").textContent = dlgQ.length ? `+${dlgQ.length}` : "";
  const NOMBRE = { evento: "Evento", examen: "Examen", entrega: "Entrega" };
  const parts = m.partes ? m.partes : m.hecha
    ? [[ag.hecha + " ", ""], [m.title, "q"], [` en ${m.island}: completada. ${ag.hechaTail}`, ""]]
    : [[ag.intro + " " + (NOMBRE[m.clase] || (m.evento ? "Evento" : "Tarea")) + " ", ""], [m.title, "q"], [` en ${m.island}, ${whenTxt(m).toLowerCase()}. ${ag.tail}`, ""]];
  const p = $("dlg-t"); p.innerHTML = "";
  const spans = parts.map(([txt, tag]) => { const el = document.createElement(tag || "span"); p.appendChild(el); return [el, txt]; });
  const total = parts.reduce((n, [t]) => n + t.length, 0); let i = 0;
  const show = (n) => { let left = n; for (const [el, txt] of spans) { el.textContent = txt.slice(0, Math.max(0, left)); left -= txt.length; } };
  const done = () => { clearInterval(dlgTyping); dlgTyping = 0; show(total); dlgTimer = setTimeout(dlgClose, dlgQ.length ? 2500 : 6000); };
  if (reduce) done(); else dlgTyping = setInterval(() => { i += 2; show(i); if (i % 6 === 0) window.Sonido.play("voz"); if (i >= total) done(); }, 28);
  dlgCur.finish = done;
  dlgRaf = requestAnimationFrame(dlgLoop);
}
function dlgClose() {
  const box = $("dlg");
  if (!dlgCur || box.classList.contains("out")) return;
  clearTimeout(dlgTimer); box.classList.add("out");
  setTimeout(dlgNext, reduce ? 0 : 280);
}
function dlgClick() { if (!dlgCur) return; if (dlgTyping) dlgCur.finish(); else dlgClose(); }
$("dlg-box").addEventListener("click", dlgClick);
$("dlg-cv").addEventListener("click", dlgClick);
document.addEventListener("keydown", (e) => { if (dlgCur && (e.key === "Escape" || e.key === "Enter") && !$("mmodal").classList.contains("on")) { e.preventDefault(); dlgClick(); } });

const P = window.Paneles({
  $, esc, store, reduce, hash, ymd, todayStr, daysTo, fdate, islColor, toast, okBtn, bindHover, openMission, setTab, agenteLanzado,
  renderView: () => renderView(), pedirClave: () => { $("modal").classList.add("on"); $("kin").focus(); },
  get state() { return state; }, get mode() { return mode; }, get tab() { return tab; }, get selected() { return selected; },
});
towerGfx = buildTower();
new ResizeObserver(() => resize()).observe(main);
resize(); renderView(); load();
setInterval(() => { if (mode !== "demo" && !document.hidden) load(); }, 45000);
requestAnimationFrame(frame);
}
