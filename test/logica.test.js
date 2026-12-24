import test from "node:test";
import assert from "node:assert/strict";
import { siguienteFecha, siguienteCuerpo } from "../lib/repetir.js";
import { nivel, racha, xpDe, calcular } from "../lib/progreso.js";
import { clasesPorAvisar } from "../lib/horario.js";
import { validar, parse } from "../lib/config.js";
import { hitos, resumenDiario } from "../lib/resumen.js";
import { aHistorial } from "../api/chat.js";
import { prioridades, huecos } from "../lib/plan.js";
import { aIcs } from "../lib/ics.js";
import { deIsla } from "../lib/personajes.js";

test("siguiente fecha de cada regla", () => {
  assert.equal(siguienteFecha("diaria", "2026-12-20", "2026-12-22"), "2026-12-23");
  assert.equal(siguienteFecha("diaria", "2026-12-25", "2026-12-22"), "2026-12-26"); // completada antes de tiempo
  assert.equal(siguienteFecha("semanal", "2026-12-14", "2026-12-22"), "2026-12-28");
  assert.equal(siguienteFecha("quincenal", "2026-12-22", "2026-12-22"), "2027-01-05");
  assert.equal(siguienteFecha("laborables", "2026-12-25", "2026-12-25"), "2026-12-28");
  assert.equal(siguienteFecha("mensual", "2027-01-31", "2027-01-31", 31), "2027-02-28");
  assert.equal(siguienteFecha("mensual", "2027-02-28", "2027-02-28", 31), "2027-03-31");
  assert.equal(siguienteFecha("mensual", "2026-12-31", "2026-12-31"), "2027-01-31");
});
test("la siguiente issue conserva el texto y cambia la fecha", () => {
  const it = { number: 7, body: "Fecha límite: 2026-12-20\nHora: 10:00\nRepetir: semanal\nRepetida de: #3\nAgente: Hielo\n\nNota" };
  const r = siguienteCuerpo(it, "2026-12-22");
  assert.equal(r.fecha, "2026-12-27");
  assert.equal(r.body, "Fecha límite: 2026-12-27\nHora: 10:00\nRepetir: semanal\n\nNota\n\nRepetida de: #7");
  assert.equal(siguienteCuerpo({ number: 1, body: "hola" }), null);
});
test("niveles, racha y puntos", () => {
  assert.deepEqual([0, 49, 50, 149, 150, 300].map((x) => nivel(x).nivel), [1, 1, 2, 2, 3, 4]);
  assert.deepEqual(racha(["2026-12-22", "2026-12-21", "2026-12-18", "2026-12-17", "2026-12-16"], "2026-12-22"), { actual: 2, mejor: 3, hoy: true });
  assert.equal(racha(["2026-12-21"], "2026-12-22").actual, 1); // hoy aún no rompe la racha
  assert.equal(racha(["2026-12-20"], "2026-12-22").actual, 0);
  assert.equal(xpDe({ clase: "examen", due: "2026-12-22", at: "2026-12-22T22:30:00Z" }), 25);
  assert.equal(xpDe({ clase: "tarea", due: "2026-12-22", at: "2026-12-22T23:30:00Z" }), 10); // ya es día 23 en Madrid
});
test("semana y línea de tiempo", () => {
  const e = (k, at, n) => ({ k, at, key: "r#" + n, clase: "tarea", isla: "a" });
  const p = calcular([e("hecha", "2026-12-21T10:00:00Z", 1), e("creada", "2026-12-20T10:00:00Z", 1), e("hecha", "2026-12-15T10:00:00Z", 2)], [{ id: "a", name: "A" }], "2026-12-22");
  assert.deepEqual(p.semana, { desde: "2026-12-21", islas: [{ id: "a", name: "A", hechas: 1, creadas: 0, xp: 10 }] });
  assert.equal(p.anterior.islas[0].hechas, 1); assert.equal(p.anterior.islas[0].creadas, 1);
  assert.equal(p.dias.length, 3); assert.equal(p.total.xp, 20);
});
test("cada clase se avisa en una sola pasada de 15 min, también en verano", () => {
  for (const [ymd, off] of [["2026-12-22", 1], ["2027-06-22", 2]]) for (const inicio of ["09:00", "09:10", "10:30", "08:55"]) {
    const c = { horario: [{ nombre: "X", dia: 2, inicio, fin: "13:00" }], pausaHasta: null };
    let n = 0, antes;
    for (let m = 7 * 60; m < 22 * 60; m += 15) {
      const t = Date.parse(ymd + "T00:00:00Z") + (m - off * 60) * 60e3;
      if (clasesPorAvisar(c, new Date(t)).length) { n++; antes = Number(inicio.slice(0, 2)) * 60 + Number(inicio.slice(3)) - m; }
    }
    assert.equal(n, 1); assert.ok(antes >= 30 && antes < 45);
    assert.equal(clasesPorAvisar({ ...c, pausaHasta: ymd }, new Date(ymd + "T07:30:00Z")).length, 0);
  }
});
test("horario: valida y se lee de la issue", () => {
  assert.throws(() => validar({ horario: [{ nombre: "X", dia: 1, inicio: "10:00", fin: "09:00" }] }));
  assert.throws(() => validar({ horario: [{ nombre: "X", dia: 9, inicio: "10:00", fin: "11:00" }] }));
  const v = validar({ horario: [{ isla: "x", nombre: "X", dia: 1, inicio: "10:00", fin: "11:00", aula: "A" }], pausaHasta: "2027-01-07" });
  assert.deepEqual(parse("texto\n```json\n" + JSON.stringify(v) + "\n```"), v);
});
test("resumen: hitos a 7, 3 y 1 día y escape de HTML", () => {
  const t = (title, due, clase) => ({ title, due, clase, url: "https://x", number: 1 });
  const s = { islands: [{ name: "Alquimia <1>", tasks: [t("Parcial", "2026-12-29", "examen"), t("Práctica", "2026-12-27", "entrega"), t("Leer", "2026-12-25", "tarea"), t("Hoy", "2026-12-22", "tarea")] }], totals: {} };
  assert.deepEqual(hitos(s, "2026-12-22").map((x) => x.title), ["Parcial"]);
  const r = resumenDiario(s, { hoy: "2026-12-22" });
  assert.match(r, /quedan 7 días/); assert.match(r, /Alquimia &lt;1&gt;/); assert.doesNotMatch(r, /<1>/);
});
test("el historial del chat empieza por el usuario", () => {
  assert.deepEqual(aHistorial([{ de: "agente", texto: "hola" }, { de: "yo", texto: "a" }]).map((m) => m.role), ["user"]);
});
test("plan del día: tres prioridades según fechas y clases", () => {
  const t = (title, due, clase = "tarea", x = {}) => ({ title, due, clase, url: "https://x", number: 1, ...x });
  const s = { islands: [{ id: "a", name: "A", tasks: [t("Sin fecha"), t("Examen lejano", "2026-12-28", "examen"), t("Bloqueada", "2026-12-22", "tarea", { blocked: true }), t("Cita", "2026-12-22", "evento"), t("Examen pasado", "2026-12-20", "examen")] },
    { id: "b", name: "B", tasks: [t("Vence hoy", "2026-12-22"), t("Leer", "2026-12-26"), t("La hace un agente", "2026-12-22", "tarea", { agente: {} })] }, { id: "c", name: "C", tasks: [t("Problemas", "2026-12-26")] }] };
  const clase = (isla, dia, inicio, fin) => ({ isla, nombre: isla, dia, inicio, fin });
  const c = { horario: [clase("a", 2, "09:00", "11:00"), clase("a", 2, "12:30", "14:00"), clase("c", 3, "09:00", "10:00")], pausaHasta: null }; // martes 22
  const l = prioridades(s, c, "2026-12-22");
  assert.deepEqual(l.map((x) => x.title), ["Vence hoy", "Examen lejano", "Problemas"]); // la clase de mañana desempata
  assert.match(l[2].motivo, /mañana tienes clase/);
  assert.match(huecos(c, "2026-12-22"), /de 11:00 a 12:30 y desde las 14:00/);
});
test("calendario ICS: horas en UTC, días completos y líneas de 75 bytes", () => {
  const t = (n, due, x) => ({ key: `yo/r#${n}`, title: "Año, examen; ñ".repeat(9), due, clase: "examen", url: "https://x", updatedAt: "2026-12-22T10:00:00Z", ...x });
  const r = aIcs({ islands: [{ name: "Alquimia", tasks: [t(1, "2026-12-28", { hora: "10:00" }), t(2, "2027-06-28", { hora: "00:30" }), t(3, "2026-12-31")] }] });
  assert.match(r, /DTSTART:20261228T090000Z/); assert.match(r, /DTSTART:20270627T223000Z/); assert.match(r, /DTSTART;VALUE=DATE:20261231\r\nDTEND;VALUE=DATE:20270101/);
  assert.ok(r.split("\r\n").every((l) => Buffer.byteLength(l) <= 75)); assert.ok(r.replace(/\r\n /g, "").includes("Año\\, examen\\; ñ"));
});
test("cada isla tiene un personaje fijo", () => { assert.equal(deIsla("agenda").id, deIsla("agenda").id); });

test("un repo privado con descripción «Proyecto: …» sale como isla de Proyectos", async (t) => {
  const { listIslands } = await import("../lib/github.js");
  const antes = process.env.GITHUB_TOKEN;
  process.env.GITHUB_TOKEN = "x";
  t.after(() => { if (antes === undefined) delete process.env.GITHUB_TOKEN; else process.env.GITHUB_TOKEN = antes; });
  t.mock.method(globalThis, "fetch", async () => new Response(JSON.stringify([
    { full_name: "yo/ejemplo", name: "ejemplo", description: "Proyecto: Mi Ejemplo", private: true, topics: [] },
    { full_name: "yo/suelto", name: "suelto", description: "Otra cosa", private: true, topics: [] },
  ])));
  const islas = await listIslands();
  const nueva = islas.find((i) => i.repos[0] === "yo/ejemplo");
  assert.equal(nueva.name, "Mi Ejemplo");
  assert.equal(nueva.grupo, "Proyectos");
  assert.ok(!islas.some((i) => i.repos[0] === "yo/suelto"));
});
test("caben en el plan Hobby de Vercel: 12 funciones por despliegue", async () => {
  const { readdirSync } = await import("node:fs");
  assert.ok(readdirSync(new URL("../api", import.meta.url)).length <= 12);
});
