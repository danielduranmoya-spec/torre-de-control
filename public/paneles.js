// Paneles nuevos de la torre: niveles, clases, registro, chat y lanzamiento de agentes.
// app.js llama a Paneles(T) con sus utilidades y pinta el mapa; aquí solo hay interfaz y datos de estos paneles.
window.Paneles = (T) => {
const { $, esc, store } = T;
const AG = () => window.Agentes.list, agDe = (id) => AG().find((a) => a.id === id) || AG()[0];
const PTS = { tarea: 10, evento: 5, entrega: 20, examen: 20, pr: 15 };
const ICONO = { tarea: "⚑", evento: "📅", entrega: "📦", examen: "🎓", pr: "🔀" };
const puntos = (t) => (PTS[t.clase] || PTS.tarea) + (t.due && T.daysTo(t.due) >= 0 ? 5 : 0);
const calcNivel = (xp) => { const n = Math.floor((1 + Math.sqrt(1 + (4 * xp) / 25)) / 2); return { xp, nivel: n, base: 25 * n * (n - 1), siguiente: 25 * n * (n + 1) }; };
const barra = (x) => `<span class="xpb"><i style="width:${Math.round(((x.xp - x.base) / (x.siguiente - x.base)) * 100)}%"></i></span>`;

async function api(path, method = "GET", body) {
  const res = await fetch(path, { method, cache: "no-store", headers: { "x-dashboard-key": store.get("torre.key") || "", ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined });
  if (res.status === 401) { T.pedirClave(); throw new Error("escribe la clave de la torre"); }
  const out = await res.json().catch(() => ({}));
  if (!res.ok || out.error) throw new Error(out.error || `error ${res.status}`);
  return out;
}

// ================= Puntos, racha y niveles =================
let prog = null;              // lo último de /api/progreso, con lo recién hecho sumado
const extra = new Map();      // completadas aquí que el servidor aún no cuenta
let vistos = null;            // niveles ya celebrados
function sumarPuntos(p, e) {
  p.total = { ...calcNivel(p.total.xp + e.xp), hechas: p.total.hechas + 1 };
  const i = p.islas.find((x) => x.id === e.isla);
  if (i) { Object.assign(i, calcNivel(i.xp + e.xp)); const c = p.personajes.find((x) => x.id === i.personaje); if (c) Object.assign(c, calcNivel(c.xp + e.xp)); }
  if (!p.racha.hoy) { p.racha.actual++; p.racha.hoy = true; p.racha.mejor = Math.max(p.racha.mejor, p.racha.actual); }
  const hoy = T.todayStr(); if (p.dias[0]?.fecha !== hoy) p.dias.unshift({ fecha: hoy, items: [] });
  p.dias[0].items.unshift(e);
  let s = p.semana.islas.find((x) => x.id === e.isla); if (!s) p.semana.islas.push((s = { id: e.isla, name: i?.name || "", hechas: 0, creadas: 0, xp: 0 }));
  s.hechas++; s.xp += e.xp;
}
const esta = (p, k) => p.dias.some((d) => d.items.some((x) => x.k === "hecha" && x.key === k));
function recibir(p) {
  for (const [k, e] of extra) { if (esta(p, k) || Date.now() - e.t > 10 * 60e3) extra.delete(k); else sumarPuntos(p, e); }
  prog = p; pintarNivel(); celebrarSubidas();
  if (["registro", "isla"].includes(T.tab)) T.renderView();
}
async function cargarProgreso() {
  if (T.mode === "demo") { if (!prog) recibir(demoProgreso()); return; }
  try { recibir(await api("/api/progreso")); } catch (e) { console.warn("progreso:", e.message); }
}
// Llamado por app.js cuando una misión queda completada.
function hecha(t, isl) {
  const xp = puntos(t), e = { k: "hecha", key: t.key, clase: t.clase || "tarea", title: t.title, number: t.number, url: t.url, isla: isl.id, at: new Date().toISOString(), xp, t: Date.now() };
  window.Sonido.play("hecha"); confeti(28);
  if (!prog) return T.toast(`⭐ +${xp} puntos`);
  extra.set(e.key, e); sumarPuntos(prog, e);
  T.toast(`⭐ +${xp} puntos · 🔥 racha de ${prog.racha.actual} ${prog.racha.actual === 1 ? "día" : "días"}`);
  pintarNivel(); celebrarSubidas();
}
function pintarNivel() {
  const n = prog.total;
  $("xp").hidden = false;
  $("xp").innerHTML = `<b>Nv ${n.nivel}</b>${barra(n)}<small>${n.xp - n.base}/${n.siguiente - n.base}</small><span class="racha ${prog.racha.hoy ? "on" : ""}" title="Racha de días con algo terminado. Mejor: ${prog.racha.mejor}">🔥 ${prog.racha.actual}</span>`;
}
function celebrarSubidas() {
  const ahora = { torre: prog.total.nivel }; for (const i of prog.islas) ahora["i:" + i.id] = i.nivel; for (const c of prog.personajes) ahora["p:" + c.id] = c.nivel;
  if (!vistos && T.mode !== "demo") { try { vistos = JSON.parse(store.get("torre.niveles")); } catch {} }
  // Se guarda el máximo: si el servidor responde con datos de hace un momento, no se celebra dos veces.
  const antes = vistos; vistos = { ...ahora }; for (const k in antes) vistos[k] = Math.max(antes[k], ahora[k] || 0);
  if (T.mode !== "demo") store.set("torre.niveles", JSON.stringify(vistos));
  if (!antes) return; // primera visita: no se celebra el historial entero
  const sube = (k) => antes[k] !== undefined && ahora[k] > antes[k];
  const l = [];
  if (sube("torre")) l.push(["La torre", prog.total.nivel, AG()[prog.total.nivel % 6]]);
  for (const i of prog.islas) if (sube("i:" + i.id)) l.push([i.name, i.nivel, agDe(i.personaje)]);
  for (const c of prog.personajes) if (sube("p:" + c.id)) l.push([c.name, c.nivel, agDe(c.id)]);
  if (l.length) celebrar(l);
}
let celT = 0;
function celebrar(l) {
  const [quien, nivel, ag] = l[0], el = $("cel");
  el.style.setProperty("--c", ag.c);
  el.innerHTML = `<img src="agentes/${ag.id}.webp" alt=""><div><small>¡Subida de nivel!</small><b>${esc(quien)}</b><strong>Nivel ${nivel}</strong>${l.length > 1 ? `<span>${l.slice(1, 4).map(([q, n]) => `${esc(q)}: nivel ${n}`).join(" · ")}</span>` : ""}</div>`;
  el.hidden = false; window.Sonido.play("nivel"); confeti(120);
  clearTimeout(celT); celT = setTimeout(() => { el.hidden = true; }, 5500);
}
function confeti(n) {
  if (T.reduce) return;
  const box = $("confeti"), C = ["#6fdcff", "#ffc35c", "#5be3a8", "#ff5a4e", "#b98cff", "#ffe9a0"];
  for (let k = 0; k < n; k++) {
    const i = document.createElement("i"), s = 4 + Math.floor(Math.random() * 3) * 2;
    i.style.cssText = `left:${50 + (Math.random() - 0.5) * 30}%;width:${s}px;height:${s}px;background:${C[k % 6]};--x:${Math.round((Math.random() - 0.5) * 700)}px;--y:${Math.round(150 + Math.random() * 450)}px;--u:${-Math.round(60 + Math.random() * 180)}px;animation-duration:${(1.3 + Math.random()).toFixed(2)}s`;
    i.addEventListener("animationend", () => i.remove()); box.appendChild(i);
  }
}
const nivelIsla = (id) => { const i = prog?.islas.find((x) => x.id === id); return i ? `<div class="nvl"><b>Nv ${i.nivel}</b>${barra(i)}<small>${i.xp} pts</small></div>` : ""; };

// ================= Registro: línea de tiempo, semana y niveles =================
let vistaReg = "dias";
const hora = (iso) => new Date(iso).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
const nombreIsla = (id) => T.state.islands.find((i) => i.id === id)?.name || prog.islas.find((i) => i.id === id)?.name || "";
const enlace = (e) => (/^https:/.test(e.url || "") ? `<a href="${esc(e.url)}" target="_blank" rel="noopener">${esc(e.title)}</a>` : `<span class="tt">${esc(e.title)}</span>`);
function vistaRegistro(v) {
  const chips = `<div class="tools">${[["dias", "Día a día"], ["semana", "Semana"], ["niveles", "Niveles"]].map(([k, l]) => `<button class="chip" type="button" data-r="${k}" aria-pressed="${vistaReg === k}">${l}</button>`).join("")}</div>`;
  let h = "";
  if (!prog) h = `<p class="empty">Leyendo el historial…</p>`;
  else if (vistaReg === "dias") {
    h = prog.dias.map((d) => {
      const n = T.daysTo(d.fecha), hechas = d.items.filter((x) => x.k === "hecha");
      return `<div class="day-h">${n === 0 ? "Hoy" : n === -1 ? "Ayer" : esc(T.fdate(d.fecha, { weekday: "long", day: "numeric", month: "long" }))}<small>${hechas.length} hechas · ${hechas.reduce((a, x) => a + x.xp, 0)} pts</small></div><ol class="tl">${d.items.map((e) => `<li class="${e.k}"><time>${hora(e.at)}</time><div>${e.k === "hecha" ? "✅" : "🆕"} ${enlace(e)}<small>${ICONO[e.clase] || ""} ${esc(nombreIsla(e.isla))} · ${e.clase === "pr" ? (e.k === "hecha" ? "PR integrada" : "PR abierta") : e.k === "hecha" ? "completada" : "creada"}${e.k === "hecha" ? ` · +${e.xp} pts` : ""}</small></div></li>`).join("")}</ol>`;
    }).join("") || `<p class="empty">Sin actividad en los últimos 30 días.</p>`;
  } else if (vistaReg === "semana") {
    const bloque = (t, s) => { const max = Math.max(1, ...s.islas.map((i) => i.xp)); return `<div class="day-h">${t}<small>desde el ${esc(T.fdate(s.desde))} · ${s.islas.reduce((a, i) => a + i.hechas, 0)} hechas</small></div>${s.islas.map((i) => `<div class="sem"><b>${esc(i.name)}</b><span class="xpb"><i style="width:${(i.xp / max) * 100}%;background:${T.islColor(i.id)}"></i></span><small>${i.hechas} hechas · ${i.creadas} nuevas · ${i.xp} pts</small></div>`).join("") || `<p class="empty">Sin actividad.</p>`}`; };
    h = bloque("Esta semana", prog.semana) + bloque("Semana anterior", prog.anterior);
  } else {
    const fila = (x, img) => `<div class="sem nv">${img}<b>${esc(x.name)}</b><em>Nv ${x.nivel}</em>${barra(x)}<small>${x.xp} pts · faltan ${x.siguiente - x.xp}</small></div>`;
    h = `<div class="stats tres"><div><b>${prog.total.nivel}</b><span>nivel de la torre</span></div><div><b>${prog.racha.actual}</b><span>días de racha</span></div><div><b>${prog.racha.mejor}</b><span>mejor racha</span></div></div>
      <h3>Personajes</h3>${prog.personajes.map((c) => fila(c, `<img src="agentes/${c.id}-cara.webp" alt="">`)).join("")}
      <h3>Islas</h3>${prog.islas.map((i) => fila(i, `<i class="sw" style="background:${T.islColor(i.id)}"></i>`)).join("")}
      <div class="help"><b>Cómo se gana</b><br>Tarea 10, evento 5, entrega o examen 20, PR integrada 15. Terminar antes de la fecha límite suma 5 más. La racha cuenta los días seguidos con algo terminado.</div>`;
  }
  v.innerHTML = chips + h;
  v.querySelectorAll("[data-r]").forEach((b) => b.addEventListener("click", () => { vistaReg = b.dataset.r; T.renderView(); }));
}

// ================= Clases: exámenes, entregas y horario =================
let cfg = null, cfgErr = "";
const DIAS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"], mins = (h) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3));
async function cargarHorario() {
  if (T.mode === "demo") cfg ??= { pausaHasta: null, horario: [["criptografia", "Criptografía", 1, "09:00", "11:00", "Aula 3"], ["criptografia", "Criptografía", 3, "11:00", "13:00", "Lab 1"], ["astronomia", "Astronomía", 2, "10:00", "12:00", "Aula 5"], ["astronomia", "Astronomía", 4, "09:00", "11:00", "Aula 5"], ["criptografia", "Criptografía", 5, "12:00", "14:00", "Aula 3"]].map(([isla, nombre, dia, inicio, fin, aula]) => ({ isla, nombre, dia, inicio, fin, aula })) };
  else try { cfg = await api("/api/horario"); cfgErr = ""; } catch (e) { cfgErr = e.message; }
  if (T.tab === "clases") T.renderView();
}
async function guardarHorario(nuevo) {
  cfg = T.mode === "demo" ? { ...nuevo, horario: [...nuevo.horario].sort((a, b) => a.dia - b.dia || a.inicio.localeCompare(b.inicio)) } : await api("/api/horario", "PUT", nuevo);
  T.renderView();
}
function proximaClase() {
  if (!cfg?.horario.length) return null;
  const now = new Date(), m = now.getHours() * 60 + now.getMinutes();
  for (let k = 0; k < 60; k++) {
    const d = new Date(now); d.setDate(now.getDate() + k); const ds = T.ymd(d);
    if (cfg.pausaHasta && ds <= cfg.pausaHasta) continue;
    const c = cfg.horario.filter((x) => x.dia === (d.getDay() || 7) && (k || mins(x.fin) > m))[0];
    if (c) return { c, ds, k, falta: mins(c.inicio) - m };
  }
  return null;
}
function rejilla() {
  const h0 = Math.floor(Math.min(...cfg.horario.map((c) => mins(c.inicio))) / 60), h1 = Math.ceil(Math.max(...cfg.horario.map((c) => mins(c.fin))) / 60);
  const nd = cfg.horario.some((c) => c.dia === 6) ? 6 : 5, alto = 34, hoy = new Date().getDay();
  return `<div class="hor" style="--n:${nd};--h:${(h1 - h0) * alto}px;--a:${alto}px"><span></span>${DIAS.slice(0, nd).map((d, k) => `<b class="${hoy === k + 1 ? "hoy" : ""}">${"LMXJVS"[k]}</b>`).join("")}
    <div class="hh">${Array.from({ length: h1 - h0 }, (_, k) => `<span>${h0 + k}</span>`).join("")}</div>${DIAS.slice(0, nd).map((_, k) => `<div class="col">${cfg.horario.filter((c) => c.dia === k + 1).map((c) => `<div class="cl" title="${esc(`${c.nombre} · ${c.inicio}–${c.fin}${c.aula ? " · " + c.aula : ""}`)}" style="--c:${T.islColor(c.isla)};top:${((mins(c.inicio) - h0 * 60) / 60) * alto}px;height:${((mins(c.fin) - mins(c.inicio)) / 60) * alto - 2}px"><b>${esc(c.nombre)}</b><small>${c.inicio}</small></div>`).join("")}</div>`).join("")}</div>`;
}
let editando = false;
function vistaClases(v) {
  const asig = T.state.islands.filter((i) => i.grupo === "Asignaturas"), p = proximaClase();
  const prox = (i) => i.tasks.filter((t) => t.due && ["examen", "entrega"].includes(t.clase)).sort((a, b) => a.due.localeCompare(b.due));
  const cuenta = (t) => { const n = T.daysTo(t.due); return `<span class="cd ${n < 0 ? "late" : n <= 3 ? "urg" : n <= 7 ? "soon" : ""}"><b>${Math.abs(n)}</b>${n < 0 ? "días tarde" : n === 1 ? "día" : "días"}</span>`; };
  const orden = asig.map((i) => [i, prox(i)]).sort((a, b) => (a[1][0]?.due || "9").localeCompare(b[1][0]?.due || "9"));
  const enPausa = cfg?.pausaHasta && cfg.pausaHasta >= T.todayStr();
  v.innerHTML = `${p ? `<div class="prox"><small>${p.k === 0 && p.falta <= 0 ? "Ahora mismo" : "Próxima clase"}</small><b>${esc(p.c.nombre)}</b><span>${p.k === 0 ? (p.falta <= 0 ? `hasta las ${p.c.fin}` : `hoy a las ${p.c.inicio} · en ${p.falta >= 60 ? `${Math.floor(p.falta / 60)} h ` : ""}${p.falta % 60} min`) : `${p.k === 1 ? "mañana" : esc(T.fdate(p.ds, { weekday: "long", day: "numeric", month: "short" }))} a las ${p.c.inicio}`}${p.c.aula ? ` · ${esc(p.c.aula)}` : ""}</span></div>` : ""}
    <div class="tools"><button class="btn" type="button" id="nex">＋ Examen o entrega</button></div>
    <h3>Cuenta atrás</h3>${orden.map(([i, l]) => `<div class="asig" style="--c:${T.islColor(i.id)}"><button class="grp" type="button" data-isl="${esc(i.id)}"><i class="sw" style="background:var(--c)"></i><span>${esc(i.name)}</span></button>${l.map((t) => `<div class="ex">${cuenta(t)}<div><span class="tt">${ICONO[t.clase]} ${esc(t.title)}</span><small>${esc(T.fdate(t.due, { weekday: "short", day: "numeric", month: "short" }))}${t.hora ? " · " + esc(t.hora) : ""}</small></div>${T.okBtn(t)}</div>`).join("") || `<p class="empty">Sin exámenes ni entregas con fecha.</p>`}</div>`).join("") || `<p class="empty">No hay asignaturas. Un repo tuyo cuya descripción empiece por «Asignatura:» aparece aquí.</p>`}
    <h3>Horario semanal</h3>${cfgErr ? `<p class="empty">No pude leer el horario: ${esc(cfgErr)}</p>` : !cfg ? `<p class="empty">Cargando…</p>` : `${enPausa ? `<p class="pausa">⏸ Avisos en pausa hasta el ${esc(T.fdate(cfg.pausaHasta))}</p>` : ""}${cfg.horario.length ? rejilla() : `<p class="empty">Aún no hay clases en el horario.</p>`}
      <button class="btn ghost addhere" type="button" id="hed" aria-expanded="${editando}">${editando ? "Cerrar edición" : cfg.horario.length ? "Editar horario" : "Añadir clases"}</button>
      ${editando ? `<div class="hedit">${cfg.horario.map((c, k) => `<div class="who"><i style="background:${T.islColor(c.isla)}"></i><div>${esc(c.nombre)}<small>${DIAS[c.dia - 1]} · ${c.inicio}–${c.fin}${c.aula ? " · " + esc(c.aula) : ""}</small></div><button class="ok-btn del" type="button" data-del="${k}" aria-label="Quitar ${esc(c.nombre)}, ${DIAS[c.dia - 1]}">✕</button></div>`).join("")}
        <form id="hf" class="mf"><label for="hf-a">Asignatura</label><select id="hf-a" name="isla">${asig.map((i) => `<option value="${esc(i.id)}">${esc(i.name)}</option>`).join("")}</select>
        <label for="hf-d">Día</label><select id="hf-d" name="dia">${DIAS.map((d, k) => `<option value="${k + 1}">${d}</option>`).join("")}</select>
        <div class="row dos"><div><label for="hf-i">Empieza</label><input id="hf-i" name="inicio" type="time" value="09:00" required></div><div><label for="hf-f">Termina</label><input id="hf-f" name="fin" type="time" value="11:00" required></div></div>
        <label for="hf-l">Aula (opcional)</label><input id="hf-l" name="aula" maxlength="40"><p class="err" id="hf-e" role="alert"></p><button class="btn" type="submit" ${asig.length ? "" : "disabled"}>Añadir clase</button></form>
        <form id="hp" class="mf"><label for="hp-f">Pausar avisos hasta (vacaciones)</label><div class="row dos"><input id="hp-f" name="hasta" type="date" value="${esc(cfg.pausaHasta || "")}"><button class="btn ghost" type="submit">Guardar</button></div></form></div>` : ""}
      <div class="help">El bot te escribe entre 15 y 45 minutos antes de cada clase, y a 7, 3 y 1 día de cada examen o entrega.</div>`}`;
  T.bindHover(v);
  $("nex").onclick = () => T.openMission(undefined, { tipo: "examen", isla: orden[0]?.[0].id });
  if ($("hed")) $("hed").onclick = () => { editando = !editando; T.renderView(); };
  const falla = (e) => { const p = $("hf-e"); if (p) p.textContent = e.message; else T.toast(e.message, true); };
  v.querySelectorAll("[data-del]").forEach((b) => b.addEventListener("click", () => { b.disabled = true; guardarHorario({ ...cfg, horario: cfg.horario.filter((_, k) => k !== Number(b.dataset.del)) }).catch((e) => { b.disabled = false; falla(e); }); }));
  $("hf")?.addEventListener("submit", async (e) => {
    e.preventDefault(); const f = e.target;
    if (f.fin.value <= f.inicio.value) return falla(new Error("La clase debe terminar después de empezar."));
    const b = f.querySelector("button"); b.disabled = true;
    try { await guardarHorario({ ...cfg, horario: [...cfg.horario, { isla: f.isla.value, nombre: f.isla.selectedOptions[0].text, dia: Number(f.dia.value), inicio: f.inicio.value, fin: f.fin.value, aula: f.aula.value.trim() }] }); window.Sonido.play("crear"); }
    catch (ex) { b.disabled = false; falla(ex); window.Sonido.play("error"); }
  });
  $("hp")?.addEventListener("submit", (e) => { e.preventDefault(); guardarHorario({ ...cfg, pausaHasta: e.target.hasta.value || null }).then(() => T.toast("Horario guardado")).catch(falla); });
}
// ¿Se está escribiendo en un formulario del lateral? Entonces la recarga automática no lo repinta.
const ocupado = () => editando && T.tab === "clases";

// ================= Selector de personaje =================
function caras(el, actual, alElegir) {
  el.innerHTML = AG().map((a) => `<button type="button" data-p="${a.id}" aria-pressed="${a.id === actual}" title="${esc(a.name)}" aria-label="${esc(a.name)}" style="--c:${a.c}"><img src="${window.Agentes.face(a)}" alt=""></button>`).join("");
  el.querySelectorAll("button").forEach((b) => b.addEventListener("click", () => { el.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", x === b)); alElegir(b.dataset.p); }));
}

// ================= Chat =================
let quien = store.get("torre.chat.con") || "comisario", pensando = false;
let charla = []; try { charla = JSON.parse(sessionStorage.getItem("torre.chat")) || []; } catch {}
function pintarChat() {
  const a = agDe(quien), box = $("chat-l");
  $("chat").style.setProperty("--c", a.c); $("chat-n").textContent = a.name;
  box.innerHTML = (charla.length ? "" : `<p class="empty">Pregúntale a ${esc(a.name)} por tus islas, por ejemplo «¿qué hago primero hoy?».</p>`)
    + charla.map((m) => { const q = agDe(m.p); return `<div class="msg ${m.de}" style="--c:${q.c}">${m.de === "agente" ? `<img src="${window.Agentes.face(q)}" alt="${esc(q.name)}">` : ""}<p>${esc(m.texto)}</p></div>`; }).join("")
    + (pensando ? `<div class="msg agente"><img src="${window.Agentes.face(a)}" alt=""><p class="pens">…</p></div>` : "");
  box.scrollTop = box.scrollHeight;
  $("chat-b").disabled = pensando;
}
function abrirChat(on = $("chat").hidden) {
  $("chat").hidden = !on; $("b-chat").setAttribute("aria-pressed", on);
  if (on) { caras($("chat-c"), quien, (p) => { quien = p; store.set("torre.chat.con", p); pintarChat(); }); pintarChat(); $("chat-i").focus(); }
}
$("b-chat").addEventListener("click", () => abrirChat());
$("chat-x").addEventListener("click", () => abrirChat(false));
$("chat-i").addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); $("chat-f").requestSubmit(); } });
$("chat-f").addEventListener("submit", async (e) => {
  e.preventDefault();
  const i = $("chat-i"), texto = i.value.trim(); if (!texto || pensando || !T.state) return;
  charla.push({ de: "yo", texto }); i.value = ""; $("chat-e").textContent = ""; pensando = true; pintarChat();
  const con = quien;
  try {
    const r = T.mode === "demo" ? await new Promise((ok) => setTimeout(() => ok({ texto: `Modo demostración: con la web desplegada te respondería con el estado real. Ahora mismo hay ${T.state.totals.open} tareas pendientes.` }), 500))
      : await api("/api/chat", "POST", { personaje: con, mensajes: charla.slice(-13).map(({ de, texto }) => ({ de, texto })) });
    charla.push({ de: "agente", p: con, texto: r.texto || "(sin respuesta)" }); window.Sonido.play("mensaje");
  } catch (ex) { charla.pop(); i.value = texto; $("chat-e").textContent = "No se pudo enviar: " + ex.message; window.Sonido.play("error"); }
  pensando = false; charla = charla.slice(-40);
  try { sessionStorage.setItem("torre.chat", JSON.stringify(charla)); } catch {}
  pintarChat();
});

// ================= Lanzar un agente =================
let pj = "comisario";
function tareasDe(isla) {
  const i = T.state.islands.find((x) => x.id === isla), libres = (i?.tasks || []).filter((t) => !t.agente);
  $("af-t").innerHTML = `<option value="">Encargo nuevo</option>${libres.map((t) => `<option value="${esc(t.key)}">#${t.number} ${esc(t.title)}</option>`).join("")}`;
}
const alternarNuevo = () => { const nuevo = !$("af-t").value; $("af-nt").hidden = !nuevo; $("af-ti").required = nuevo; };
function abrirAgente(isla, key) {
  if (!T.state) return;
  const f = $("af"), l = T.state.islands.filter((i) => i.repos?.length);
  f.reset(); $("af-e").textContent = "";
  f.isla.innerHTML = l.map((i) => `<option value="${esc(i.id)}">${esc(i.name)}</option>`).join("");
  f.isla.value = isla || (l.some((i) => i.id === T.selected) ? T.selected : l[0]?.id);
  tareasDe(f.isla.value); if (key) f.tarea.value = key; alternarNuevo();
  pj = AG()[T.hash(f.isla.value) % 6].id; caras($("af-c"), pj, (p) => { pj = p; });
  $("af-aviso").hidden = T.mode === "demo" || T.state.rutina;
  $("amodal").classList.add("on"); setTimeout(() => (key ? f.encargo : f.titulo).focus(), 30);
}
const cerrarAgente = () => $("amodal").classList.remove("on");
$("b-agente").addEventListener("click", () => abrirAgente());
$("af-x").addEventListener("click", cerrarAgente);
$("amodal").addEventListener("click", (e) => { if (e.target === $("amodal")) cerrarAgente(); });
$("af-i").addEventListener("change", (e) => { tareasDe(e.target.value); alternarNuevo(); });
$("af-t").addEventListener("change", alternarNuevo);
$("af").addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = e.target, isl = T.state.islands.find((i) => i.id === f.isla.value), t = isl.tasks.find((x) => x.key === f.tarea.value), b = $("af-ok"), a = agDe(pj);
  const titulo = f.titulo.value.trim(), encargo = f.encargo.value.trim();
  if (!t && !titulo) { $("af-e").textContent = "Pon un título al encargo."; return; }
  b.disabled = true; b.textContent = "Lanzando…"; $("af-e").textContent = "";
  try {
    const r = T.mode === "demo" ? { number: t?.number || 900, title: t?.title || titulo, repo: isl.repos[0], key: t?.key || `${isl.repos[0]}#900`, url: "#", personaje: a.name, anotada: true }
      : (await api("/api/agentes", "POST", { isla: isl.name, repo: t?.repo, number: t?.number, titulo, encargo, personaje: pj })).agente;
    cerrarAgente(); T.agenteLanzado(r, isl); window.Sonido.play("agente");
    if (!r.anotada) T.toast(`El agente trabaja, pero no pude marcar la tarea #${r.number} en GitHub`, true);
  } catch (ex) { $("af-e").textContent = "No se pudo lanzar: " + ex.message; window.Sonido.play("error"); }
  finally { b.disabled = false; b.textContent = "Lanzar agente"; }
});
document.addEventListener("keydown", (e) => { if (e.key !== "Escape") return; if ($("amodal").classList.contains("on")) cerrarAgente(); else if (!$("chat").hidden && $("chat").contains(document.activeElement)) abrirChat(false); });

// ================= En el móvil: instalar la app y suscribirse al calendario =================
let instalar = null;          // Chrome avisa de que la app se puede instalar
window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); instalar = e; $("tm-inst").hidden = false; $("tm-como").hidden = true; });
window.addEventListener("appinstalled", () => { instalar = null; $("tm-inst").hidden = true; T.toast("📲 Torre instalada"); });
$("tm-inst").addEventListener("click", async () => { if (!instalar) return; instalar.prompt(); await instalar.userChoice; instalar = null; $("tm-inst").hidden = true; $("tm-como").hidden = false; });
let enlaces = null;
async function abrirMovil() {
  $("tmodal").classList.add("on"); $("tm-e").textContent = ""; $("tm-l").hidden = !enlaces; $("tm-x").focus();
  if (enlaces) return;
  if (T.mode === "demo") { $("tm-e").textContent = "Con datos de ejemplo no hay calendario al que suscribirse."; return; }
  try { enlaces = await api("/api/calendario?enlace=1"); $("tm-g").href = enlaces.google; $("tm-w").href = enlaces.webcal; $("tm-l").hidden = false; }
  catch (e) { $("tm-e").textContent = "No pude preparar el calendario: " + e.message; }
}
const cerrarMovil = () => $("tmodal").classList.remove("on");
$("tm-x").addEventListener("click", cerrarMovil);
$("tmodal").addEventListener("click", (e) => { if (e.target === $("tmodal")) cerrarMovil(); });
$("tm-c").addEventListener("click", async () => {
  try { await navigator.clipboard.writeText(enlaces.ics); T.toast("📋 Dirección copiada"); } catch { $("tm-e").textContent = enlaces.ics; }
});
document.addEventListener("keydown", (e) => { if (e.key === "Escape") cerrarMovil(); });

// ================= Botones de sonido =================
function pintarSonido() {
  const S = window.Sonido;
  $("b-mudo").textContent = S.mudo ? "🔇" : "🔊"; $("b-mudo").setAttribute("aria-pressed", S.mudo); $("b-mudo").title = S.mudo ? "Activar sonido" : "Silenciar todo";
  $("b-mus").setAttribute("aria-pressed", S.musica && !S.mudo); $("b-mus").title = S.musica ? "Quitar la música" : "Poner la música"; $("b-mus").classList.toggle("no", !S.musica || S.mudo);
}
$("b-mudo").addEventListener("click", () => { window.Sonido.alternarMudo(); pintarSonido(); });
$("b-mus").addEventListener("click", () => { if (window.Sonido.mudo) window.Sonido.alternarMudo(); else window.Sonido.alternarMusica(); pintarSonido(); });
pintarSonido();
$("xp").addEventListener("click", () => { vistaReg = "niveles"; T.setTab("registro"); });

// ================= Datos de ejemplo =================
function demoProgreso() {
  const I = T.state.islands, ev = [], h = (n) => new Date(Date.now() - n * 3600e3).toISOString();
  for (const i of I) for (const d of i.done) { const k = (Date.now() - Date.parse(d.closedAt)) / 3600e3; ev.push({ k: "hecha", key: `${d.repo}#${d.number}`, clase: "tarea", title: d.title, url: "#", isla: i.id, at: d.closedAt, xp: 15 }, { k: "creada", key: `${d.repo}#${d.number}`, clase: "tarea", title: d.title, url: "#", isla: i.id, at: h(k + 30) }); }
  ev.sort((a, b) => b.at.localeCompare(a.at));
  const dias = []; for (const e of ev) { const f = T.ymd(new Date(e.at)); if (dias.at(-1)?.fecha !== f) dias.push({ fecha: f, items: [] }); dias.at(-1).items.push(e); }
  const islas = I.map((i) => ({ id: i.id, name: i.name, personaje: AG()[T.hash(i.id) % 6].id, ...calcNivel(20 + (T.hash(i.id) % 12) * 15) })).sort((a, b) => b.xp - a.xp);
  const d = new Date(), l = new Date(d); l.setDate(d.getDate() - ((d.getDay() + 6) % 7)); const a = new Date(l); a.setDate(l.getDate() - 7);
  const sem = (desde, k) => ({ desde: T.ymd(desde), islas: islas.slice(0, 6).map((i, n) => ({ id: i.id, name: i.name, hechas: 6 - n + k, creadas: n + 1, xp: (6 - n + k) * 12 })) });
  return { total: { ...calcNivel(islas.reduce((n, i) => n + i.xp, 0)), hechas: 84 }, racha: { actual: 4, mejor: 9, hoy: false }, islas, dias, semana: sem(l, 0), anterior: sem(a, 2),
    personajes: AG().map((p) => ({ id: p.id, name: p.name, ...calcNivel(islas.filter((i) => i.personaje === p.id).reduce((n, i) => n + i.xp, 0)) })).sort((x, y) => y.xp - x.xp) };
}
return { cargar() { cargarProgreso(); cargarHorario(); }, cargarProgreso, hecha, nivelIsla, vistaRegistro, vistaClases, ocupado, abrirAgente, abrirMovil, ICONO };
};
