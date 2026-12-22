// Sonido de la torre, sintetizado con Web Audio (sin archivos): efectos de videojuego y música ambiental suave.
window.Sonido = (() => {
const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
let mudo = get("torre.mudo") === "1", musica = get("torre.musica") !== "0";
let ac = null, master, fx, mus, timer = 0, compas = 0;
function abrir() {
  if (ac) return true;
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
  ac = new AC();
  master = ac.createGain(); master.gain.value = mudo ? 0 : 1; master.connect(ac.destination);
  fx = ac.createGain(); fx.gain.value = 0.16; fx.connect(master);
  mus = ac.createGain(); mus.gain.value = 0; const lp = ac.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 900; mus.connect(lp); lp.connect(master);
  return true;
}
const hz = (n) => 440 * 2 ** ((n - 69) / 12); // nota MIDI → frecuencia
function nota(n, t, d, { tipo = "square", vol = 1, a = 0.005, a2, salida = fx } = {}) {
  const o = ac.createOscillator(), g = ac.createGain(), t0 = ac.currentTime + t;
  o.type = tipo; o.frequency.setValueAtTime(hz(n), t0); if (a2) o.frequency.exponentialRampToValueAtTime(hz(a2), t0 + d);
  g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(vol, t0 + a); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
  o.connect(g); g.connect(salida); o.start(t0); o.stop(t0 + d + 0.05);
}
const FX = {
  crear: () => [62, 69, 74].forEach((n, i) => nota(n, i * 0.08, 0.16)),
  hecha: () => { [72, 76, 79, 84].forEach((n, i) => nota(n, i * 0.07, 0.18)); nota(88, 0.3, 0.35, { tipo: "triangle" }); },
  nivel: () => { [60, 64, 67, 72, 67, 72, 76, 79].forEach((n, i) => nota(n, i * 0.1, 0.22)); [72, 76, 79, 84].forEach((n) => nota(n, 0.85, 1, { tipo: "triangle", vol: 0.6 })); },
  agente: () => { nota(45, 0, 0.35, { tipo: "sawtooth", vol: 0.6, a2: 69 }); nota(81, 0.3, 0.12); nota(81, 0.45, 0.12); },
  mensaje: () => { nota(79, 0, 0.08); nota(84, 0.08, 0.12); },
  error: () => { nota(50, 0, 0.16); nota(44, 0.14, 0.26); },
  voz: () => nota(70 + Math.random() * 6, 0, 0.03, { vol: 0.18 }),
};
// Acordes largos y graves en re menor, con una nota suelta de vez en cuando.
const ACORDES = [[38, 45, 50, 53], [34, 41, 50, 53], [31, 43, 50, 58], [33, 45, 49, 52]];
function sonarCompas() {
  if (!ac || ac.state !== "running") return;
  ACORDES[compas++ % 4].forEach((n, i) => nota(n, i * 0.25, 9.5, { tipo: i ? "triangle" : "sine", vol: i ? 0.16 : 0.4, a: 3, salida: mus }));
  if (Math.random() < 0.7) nota([74, 77, 81, 69][Math.floor(Math.random() * 4)], 2 + Math.random() * 4, 3, { tipo: "sine", vol: 0.12, a: 0.02, salida: mus });
}
function ajustar() {
  if (!ac) return;
  master.gain.setTargetAtTime(mudo ? 0 : 1, ac.currentTime, 0.05);
  const on = musica && !mudo;
  mus.gain.setTargetAtTime(on ? 0.16 : 0, ac.currentTime, on ? 1.5 : 0.2);
  if (on && !timer) { sonarCompas(); timer = setInterval(sonarCompas, 8000); }
  if (!on && timer) { clearInterval(timer); timer = 0; }
}
// Los navegadores solo dejan sonar después de un gesto.
const gesto = () => { if (abrir()) (ac.state === "running" ? Promise.resolve() : ac.resume()).then(ajustar).catch(() => {}); };
for (const e of ["pointerdown", "keydown"]) addEventListener(e, gesto, { once: true, capture: true });
document.addEventListener("visibilitychange", () => { if (ac) (document.hidden ? ac.suspend() : ac.resume()).catch(() => {}); });
return {
  play(n) { if (!mudo && ac && ac.state === "running" && FX[n]) FX[n](); },
  get mudo() { return mudo; }, get musica() { return musica; },
  alternarMudo() { mudo = !mudo; set("torre.mudo", mudo ? "1" : "0"); gesto(); ajustar(); return mudo; },
  alternarMusica() { musica = !musica; set("torre.musica", musica ? "1" : "0"); gesto(); ajustar(); return musica; },
};
})();
