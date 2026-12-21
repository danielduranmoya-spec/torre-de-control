// Agentes de la Torre: retratos pixel art elegidos por Daniel (imágenes en public/agentes/).
// draw() pinta el retrato con un halo de su color, balanceo, respiración y líneas de holograma.
window.Agentes = (() => {
const DEF = [
  { id: "bufon", name: "Bufón", arch: "Villano", c: "#3fdc6a", intro: "¡Ja, ja! Misión apuntada:", tail: "Que nadie diga que no avisé.", hecha: "¡Ja, ja, ja! Se acabó la función:", hechaTail: "¡Qué aburrido es ganar siempre!" },
  { id: "enigma", name: "Enigma", arch: "Villano", c: "#b6f23a", intro: "¿Qué tiene fecha y no se escapa?", tail: "Respuesta: tu misión.", hecha: "Acertijo resuelto:", hechaTail: "Demasiado fácil para mí." },
  { id: "pinguino", name: "Pingüino", arch: "Villano", c: "#9fb4ff", intro: "Negocio cerrado.", tail: "Puntualidad de caballero.", hecha: "Trato cumplido, como debe ser:", hechaTail: "Apúntalo en mi cuenta de favores." },
  { id: "doscaras", name: "Dos Caras", arch: "Villano", c: "#ff8a5c", intro: "Lancé la moneda y salió cara:", tail: "Esta vez, sin segunda tirada.", hecha: "La moneda decidió y salió cara:", hechaTail: "Esta vez la suerte estaba de tu lado." },
  { id: "hielo", name: "Hielo", arch: "Villano", c: "#7fe6ff", intro: "Congelado en la agenda:", tail: "Sin margen para el deshielo.", hecha: "Caso cerrado y bien congelado:", hechaTail: "Ni una gota fuera de sitio." },
  { id: "comisario", name: "Comisario", arch: "Aliado", c: "#ffc35c", intro: "Recibido en comisaría.", tail: "Queda en el expediente.", hecha: "Buen trabajo, detective:", hechaTail: "Archivo el expediente." },
];
const imgs = new Map();
const src = (d) => `agentes/${d.id}.webp`, face = (d) => `agentes/${d.id}-cara.webp`;
function img(d) {
  if (!imgs.has(d.id)) { const im = new Image(); im.decoding = "async"; im.src = src(d); imgs.set(d.id, im); }
  return imgs.get(d.id);
}
DEF.forEach(img); // precarga
const byName = (n) => DEF.find((d) => d.name === n);
function draw(cv, def, t, still) {
  const x = cv.getContext("2d"), W = cv.width, H = cv.height, im = img(def);
  x.clearRect(0, 0, W, H);
  const g = x.createRadialGradient(W / 2, H * 0.5, 10, W / 2, H * 0.5, W * 0.5); g.addColorStop(0, def.c + "40"); g.addColorStop(1, def.c + "00"); x.fillStyle = g; x.fillRect(0, 0, W, H);
  if (!im.complete || !im.naturalWidth) return;
  const sc = Math.min(W / im.naturalWidth, H / im.naturalHeight), bob = still ? 0 : Math.sin(t / 560) * H * 0.01, br = still ? 1 : 1 + Math.sin(t / 900) * 0.006;
  const w = im.naturalWidth * sc, h = im.naturalHeight * sc * br;
  x.imageSmoothingEnabled = true; x.imageSmoothingQuality = "high";
  x.drawImage(im, (W - w) / 2, H - h + bob, w, h);
  x.globalCompositeOperation = "source-atop"; x.fillStyle = "rgba(111,220,255,.05)";
  for (let y = ((t / 40) | 0) % 4 * 2; y < H; y += 8) x.fillRect(0, y, W, 2);
  x.globalCompositeOperation = "source-over";
}
return { list: DEF, draw, byName, face };
})();
