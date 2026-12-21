// Agentes de la Torre: retratos pixel art de cadera hacia arriba (diseños propios, inspirados en arquetipos).
// Se dibujan con formas suaves en coordenadas 64×104, se reducen a 96×156 píxeles con su paleta,
// se les pone contorno y sombreado, y se hornean como vóxeles una sola vez.
window.Agentes = (() => {
// Motor de retratos: cada personaje se dibuja con formas suaves en una rejilla de 64×104
// (de cadera hacia arriba), se reduce a píxeles con su paleta y recibe contorno y sombreado.
const GW = 64, GH = 104, RS = 1.5, PW = GW * RS, PH = GH * RS; // coordenadas de dibujo 64×104, píxeles finales 96×156
const hex2 = (h) => { const n = parseInt(h.slice(1, 7), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const mix = (h, f) => "#" + hex2(h).map((v) => Math.max(0, Math.min(255, Math.round(f > 0 ? v + (255 - v) * f : v * (1 + f))))).map((v) => v.toString(16).padStart(2, "0")).join("");
function spline(pts, closed) {
  const p = new Path2D(), n = pts.length, at = (i) => pts[closed ? (i + n) % n : Math.max(0, Math.min(n - 1, i))];
  p.moveTo(pts[0][0], pts[0][1]);
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
    p.bezierCurveTo(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, c[0], c[1]);
  }
  if (closed) p.closePath();
  return p;
}
const flip = (pts) => pts.map(([x, y]) => [GW - x, y]);
function painter(x, used) {
  const go = (col, fn) => { used.add(col.toLowerCase()); x.fillStyle = x.strokeStyle = col; fn(); };
  const P = {
    B(col, pts, m) { go(col, () => { x.fill(spline(pts, true)); if (m) x.fill(spline(flip(pts), true)); }); },
    Q(col, pts, m) { go(col, () => { for (const ps of m ? [pts, flip(pts)] : [pts]) { x.beginPath(); ps.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.closePath(); x.fill(); } }); },
    E(col, cx, cy, rx, ry, m, rot = 0) { go(col, () => { for (const [c, r] of m ? [[cx, rot], [GW - cx, -rot]] : [[cx, rot]]) { x.beginPath(); x.ellipse(c, cy, rx, ry, r, 0, 6.2832); x.fill(); } }); },
    R(col, a, b, w, h, m) { go(col, () => { x.fillRect(a, b, w, h); if (m) x.fillRect(GW - a - w, b, w, h); }); },
    C(col, pts, w = 1, m) { go(col, () => { x.lineWidth = w; x.lineCap = x.lineJoin = "round"; x.stroke(spline(pts, false)); if (m) x.stroke(spline(flip(pts), false)); }); },
    L(col, pts, w = 1, m) { go(col, () => { x.lineWidth = w; x.lineCap = x.lineJoin = "round"; for (const ps of m ? [pts, flip(pts)] : [pts]) { x.beginPath(); ps.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.stroke(); } }); },
    D(col, a, b) { go(col, () => x.fillRect(Math.floor(a), Math.floor(b), 1, 1)); }, // un píxel exacto
  };
  return P;
}
const armPts = (w = 0) => [[9 - w, 47], [16 - w, 50], [17.5 - w, 62], [16.5 - w, 76], [15.5 - w, 86], [7.5 - w, 86], [5.5 - w, 74], [4.5 - w, 60], [5.5 - w, 51]];
const torsoRight = (w = 0) => [[32, 43], [39, 43], [50 + w, 46.5], [55 + w, 52], [54 + w, 64], [50 + w, 78], [48 + w / 2, 86], [32, 86]];
function qmark(P, col, x, y, s = 1, w = 1) { P.C(col, [[x, y + s], [x + 1.6 * s, y - 0.6 * s], [x + 3.4 * s, y + 0.6 * s], [x + 2.2 * s, y + 2.6 * s], [x + 1.6 * s, y + 4 * s]], w); P.E(col, x + 1.6 * s, y + 5.6 * s, 0.6 * w, 0.6 * w); }
// Cuerpo de cadera hacia arriba
function base(P, o) {
  const w = o.w || 0, h = w / 2;
  P.B(o.pants, [[16 - h, 84], [48 + h, 84], [50 + h, 108], [14 - h, 108]]);
  P.L(mix(o.pants, -0.3), [[32, 92], [32, 104]], 1);
  P.B(o.suit, [[25, 43], [39, 43], [50 + w, 46.5], [55 + w, 52], [54 + w, 64], [50 + w, 78], [48 + h, 86], [16 - h, 86], [14 - w, 78], [10 - w, 64], [9 - w, 52], [14 - w, 46.5]]);
  const arm = o.arm || mix(o.suit, -0.08);
  P.B(arm, armPts(w), true);
  P.C(mix(arm, -0.38), [[16.5 - w, 53], [17 - w, 64], [16 - w, 77], [15.5 - w, 84]], 1, true);
  P.C(mix(arm, -0.25), [[8 - w, 70], [11 - w, 72], [15 - w, 71]], 0.8, true);
  if (o.cuff) P.Q(o.cuff, [[6.5 - w, 82.5], [15.5 - w, 82.5], [15.5 - w, 86.5], [7 - w, 86.5]], true);
  P.B(o.hand, [[6.5 - w, 86], [15 - w, 86], [15.5 - w, 92], [12.5 - w, 97], [8 - w, 96.5], [5.5 - w, 91.5]], true);
  P.L(mix(o.hand, -0.32), [[9 - w, 91], [9 - w, 95.5]], 0.8, true); P.L(mix(o.hand, -0.32), [[12 - w, 91], [12 - w, 96]], 0.8, true);
  if (o.belt) P.R(o.belt, 15 - h, 82, 34 + w, 4);
  if (o.buckle) P.R(o.buckle, 29.5, 82, 5, 4);
  P.R(o.neck || o.skin, 27, 33, 10, 12);
  P.R(mix(o.neck || o.skin, -0.25), 27, 38, 10, 3);
}
function headShape(P, skin, o = {}) {
  const j = o.jaw || 0;
  P.E(skin, 19.6, 26, 2.6, 4.2, true);
  P.E(mix(skin, -0.3), 19.8, 26.5, 1, 2.2, true);
  P.B(skin, [[32, 8], [40, 9.5], [44.5, 16], [45, 26], [43 + j, 33], [38 + j / 2, 39.5], [32, 41.5], [26 - j / 2, 39.5], [21 - j, 33], [19, 26], [19.5, 16], [24, 9.5]]);
  P.B(mix(skin, -0.16), [[43, 20], [45, 26], [43, 33], [38.5, 39], [36, 40], [40, 32], [41.5, 25]]); // sombra lateral
}
function eyes(P, o) {
  const y = o.y ?? 24, d = o.dx ?? 0;
  if (o.socket) P.E(o.socket, 26.5, y, 4.4, 3.4, true);
  P.E(o.white || "#f4f1ea", 26.5, y, 3.3, o.h ?? 2.1, true);
  P.E(o.iris, 27 + d, y + 0.2, 1.7, o.h ?? 2.0); P.E(o.iris, 37 + d, y + 0.2, 1.7, o.h ?? 2.0);
  P.D(o.pupil || "#111", 27 + d, y); P.D(o.pupil || "#111", 37 + d, y);
  P.D("#ffffff", 26 + d, y - 1); P.D("#ffffff", 36 + d, y - 1);
  P.L(o.lid || "#2a1a1a", [[23, y - 1.4], [26.5, y - 2.4], [30, y - 1.2]], 1, true);
  if (o.brow) P.Q(o.brow, o.browPts || [[22, y - 4.2], [26.5, y - 6], [30.5, y - 4.6], [30.3, y - 3.4], [26.5, y - 4.6], [22.4, y - 3]], true);
}
function nose(P, col, y = 30) { P.L(col, [[32.5, 25], [33.5, y], [31.5, y + 0.6]], 1); P.D(mix(col, -0.2), 30, y); }

// Contorno con el tono oscuro de la zona vecina y sombreado en dos tonos
function bake(def) {
  const K = 4, cv = document.createElement("canvas"); cv.width = PW * K; cv.height = PH * K;
  const x = cv.getContext("2d", { willReadFrequently: true }), used = new Set();
  x.scale(K * RS, K * RS); def.draw(painter(x, used));
  const pal = [...used].filter((c) => c.length === 7).map((c) => [c, hex2(c)]);
  const d = x.getImageData(0, 0, PW * K, PH * K).data, src = new Array(PW * PH).fill(null), memo = new Map();
  const near = (r, g, b) => { const key = (r << 16) | (g << 8) | b; if (memo.has(key)) return memo.get(key); let best = null, bd = 1e9; for (const [h, [R, G, Bv]] of pal) { const e = (r - R) ** 2 * 0.3 + (g - G) ** 2 * 0.59 + (b - Bv) ** 2 * 0.11; if (e < bd) { bd = e; best = h; } } memo.set(key, best); return best; };
  // Cada píxel final es el color mayoritario de su bloque de 4×4 (bordes limpios, sin mezclas)
  for (let by = 0; by < PH; by++) for (let bx = 0; bx < PW; bx++) {
    const cnt = new Map(); let empty = 0;
    for (let j = 0; j < K; j++) for (let i = 0; i < K; i++) {
      const o = ((by * K + j) * PW * K + bx * K + i) * 4;
      if (d[o + 3] < 128) { empty++; continue; }
      const h = near(d[o], d[o + 1], d[o + 2]); cnt.set(h, (cnt.get(h) || 0) + 1);
    }
    if (empty >= (K * K) / 2) continue;
    let best = null, bn = 0; for (const [h, n] of cnt) if (n > bn) { bn = n; best = h; }
    src[by * PW + bx] = best;
  }
  const at = (a, b) => (a >= 0 && a < PW && b >= 0 && b < PH ? src[b * PW + a] : null), out = src.slice();
  for (let b = 0; b < PH; b++) for (let a = 0; a < PW; a++) {
    const v = at(a, b);
    if (!v) { const n = [at(a + 1, b), at(a - 1, b), at(a, b - 1), at(a, b + 1)].find(Boolean); if (n && b < PH - 1) out[b * PW + a] = mix(n, -0.78); continue; }
    let f = -(a / PW) * 0.1 - (b / PH) * 0.06;
    if (!at(a - 1, b) || !at(a, b - 1)) f += 0.16; else if (at(a, b - 1) !== v) f += 0.07;
    if (!at(a + 1, b)) f -= 0.28; else if (!at(a + 2, b)) f -= 0.14; else if (at(a + 1, b) !== v) f -= 0.08;
    if (!at(a, b + 1)) f -= 0.1;
    out[b * PW + a] = mix(v, f);
  }
  return out;
}

const shadeRGB = (h, f) => mix(h, f);
const DEF = [
{id:"bufon",name:"Bufón",arch:"Villano",isla:"Torre de control",c:"#3fdc6a",look:"Melena verde peinada hacia atrás, sonrisa pintada de oreja a oreja, chaqueta morada y una carta en la mano.",
 intro:"¡Ja, ja! Misión apuntada:",q:"Entrega de prácticas",when:"martes 23 · 18:00",tail:"Que nadie diga que no avisé.",
 draw(P){
  const W="#eeebe2",Pu="#7434ad",pu="#4c1f7a",V="#2f8f4a",O="#ee8a2a",G="#52c94e",g2="#2f8a3a",R="#c41a30",Y="#d8b24a";
  base(P,{suit:Pu,hand:W,pants:pu,belt:"#2a1440",buckle:Y,cuff:"#8a4fc4",skin:W});
  for(const xx of [20,26,38,44]) P.L("#5d2891",[[xx,88],[xx,104]],1);
  P.Q(V,[[26,45],[38,45],[39.5,82],[24.5,82]]);
  P.Q(pu,[[23,44],[28,45],[31,80],[26.5,80],[17,58],[16,49]],true);
  P.Q("#8a4fc4",[[16.5,49],[22,50.5],[19.5,57]],true);
  P.Q(O,[[26.5,42],[32,49],[37.5,42],[37,47],[32,52.5],[27,47]]);
  P.Q("#2a1440",[[30.5,49.5],[33.5,49.5],[34.8,66],[32,70],[29.2,66]]);
  for(const y of [54,59,64]) P.L("#52c94e",[[30.3,y],[33.8,y+2]],1);
  for(const y of [56,63,70,77]) P.E(Y,27.4,y,0.9,0.9,true);
  P.L("#256f3c",[[26,74],[38,74]],0.8);
  P.E("#f1e8ff",47.5,53,1.6,2.6); P.E("#f6e05a",47.5,52,1.3,1.4);
  headShape(P,W);
  P.E("#d7d2c4",24.5,32,2.2,1.6,true);
  // pelo
  P.B(G,[[19,25],[18,14],[22,6],[30,2.5],[40,3],[46,9],[47.5,18],[46,26],[44,17],[38,11.5],[27,11.5],[21,17],[20.5,25]]);
  P.Q(G,[[18.5,16],[11,9],[20,10]]); P.Q(G,[[45,9],[52,3],[48,14]]); P.Q(G,[[19,22],[13,20],[19.5,18]]); P.Q(G,[[46,21],[52,19],[46,16]]);
  P.Q(g2,[[24,4],[22,-1],[30,2]]); P.Q(g2,[[36,2],[41,-1],[40,4]]);
  P.C(g2,[[22,10],[28,6],[36,6],[43,10]],1); P.C(g2,[[24,13],[31,9],[40,11]],1); P.C("#8be27a",[[25,6],[32,4],[38,5]],1);
  eyes(P,{y:24,socket:"#5a4a70",white:"#fff6c8",iris:"#2fa04a",lid:"#1a1020",brow:"#1f5e2a",browPts:[[21.5,20],[26,17.5],[30.5,19.5],[30,20.6],[26,19],[22,21.2]]});
  P.L("#b9b4a6",[[32.5,25],[34,31],[31.5,31.8]],1);
  P.B(R,[[20.5,30.5],[26,33.5],[32,34.5],[38,33.5],[43.5,30.5],[41,36],[35,39],[29,39],[23,36]]);
  P.Q("#fffbea",[[23.5,33.2],[40.5,33.2],[38.5,36.2],[25.5,36.2]]);
  for(const xx of [27,30,33,36]) P.L("#a8a090",[[xx+0.5,33.4],[xx+0.5,36]],0.8);
  P.L("#5a0d18",[[25.5,36.4],[38.5,36.4]],0.8);
  P.L(R,[[20.5,30.5],[19,27.5]],1,true);
  // carta
  P.Q("#fafafa",[[49,86],[57,83],[61,94],[53,97]]); P.Q(R,[[54.5,88.5],[56.2,87.8],[57.5,91.6],[55.8,92.3]]); P.D(R,51,87); P.D(R,58,93);
 }},
{id:"enigma",name:"Enigma",arch:"Villano",isla:"Redes y Servicios",c:"#b6f23a",look:"Bombín verde, antifaz morado, sonrisa de listillo, traje con interrogantes y bastón con signo de pregunta.",
 intro:"¿Qué tiene fecha y no se escapa?",q:"Examen de Redes",when:"lunes 12 de enero",tail:"Respuesta: tu misión.",
 draw(P){
  const H="#2f9e44",h="#1b6a2c",Pu="#6a2fa0",S="#eec7a0",G="#3db54f",Q="#f5c542",k="#14101c";
  base(P,{suit:G,hand:"#255f2f",pants:h,belt:"#173d20",buckle:Q,skin:S,cuff:h,w:-1});
  P.Q("#f1f1f1",[[27,43],[37,43],[36,60],[28,60]]);
  P.Q(Pu,[[30.6,46],[33.4,46],[34.6,62],[32,66],[29.4,62]]); P.Q("#8a4fd0",[[30.4,44],[33.6,44],[33.2,47],[30.8,47]]);
  P.Q(h,[[24,44],[28.5,44],[31.5,76],[27,76],[18,57],[17.5,49]],true);
  P.L(h,[[32,64],[32,84]],0.8); P.E(Q,29.6,70,0.9,0.9); P.E(Q,29.6,77,0.9,0.9);
  qmark(P,Q,11,57,1.2,1); qmark(P,Q,45,63,1.2,1); qmark(P,"#2a7a38",21,73,1.1,1); qmark(P,"#2a7a38",8,74,1,1);
  qmark(P,"#2a7a38",40,92,1.4,1.1);
  headShape(P,S);
  P.R("#b36a3a",19.5,15,3.5,9,true);
  P.B(H,[[22,14],[22.6,4.5],[32,1.5],[41.4,4.5],[42,14]]); P.R(Pu,22,10,20,3);
  P.C("#4fc860",[[25,4],[32,2.5],[38,4]],0.8);
  P.B(H,[[15.5,14.5],[32,12.3],[48.5,14.5],[47.5,17.4],[32,15.6],[16.5,17.4]]);
  P.B(Pu,[[19.8,20.5],[32,22.4],[44.2,20.5],[43.4,27.5],[36.5,28.6],[32,26.4],[27.5,28.6],[20.6,27.5]]);
  eyes(P,{y:24,iris:"#7dff4a",lid:k,h:1.8,brow:"#7a3f20",browPts:[[22,19.2],[26.5,17.8],[30.5,18.6],[30.3,19.5],[26.5,18.8],[22.4,20.3]]});
  P.L("#c99a72",[[32.5,28],[33.6,31.4],[31.6,32]],1);
  P.C(k,[[26.8,35.2],[31.5,36],[36,35],[38,33.4]],1); P.L("#c99a72",[[38.6,33],[39.4,34.4]],0.8);
  P.L("#d9ab82",[[29,39],[35,39]],0.8);
  P.L("#4a2a7a",[[58.5,40],[58.5,104]],1.6); qmark(P,Q,54.5,30,2.2,1.8);
 }},
{id:"pinguino",name:"Pingüino",arch:"Villano",isla:"CRM iZone",c:"#9fb4ff",look:"Chistera, monóculo dorado con cadena, nariz ganchuda, boquilla, barriga en frac y paraguas cerrado.",
 intro:"Negocio cerrado.",q:"Reunión con cliente",when:"jueves 8 · 10:00",tail:"Puntualidad de caballero.",
 draw(P){
  const H="#15151d",b="#7a2b4e",S="#ecd8c4",N="#d9a07f",m="#f2cd5c",k="#111",T="#272734",W="#f4f4f4";
  base(P,{suit:T,hand:"#c4c4ce",pants:"#3c3c4a",belt:T,skin:S,w:3,cuff:W});
  for(let x=18;x<48;x+=4) P.L("#2e2e3a",[[x,88],[x,104]],0.8);
  P.B(W,[[25,44],[39,44],[45,60],[42,82],[22,82],[19,60]]);
  P.Q(H,[[22,44],[27,45],[30,82],[23,82],[16,60],[15,50]],true);
  P.C("#3a3a4c",[[24,46],[20,58],[23,76]],0.8,true);
  P.Q(b,[[25.5,45],[32,47.5],[38.5,45],[38.5,50.5],[32,48.5],[25.5,50.5]]); P.E("#9a3b62",32,47.8,1.6,1.6);
  for(const y of [55,62,69,76]) P.E(k,32,y,0.9,0.9);
  P.L(m,[[24,64],[28,69],[25,74]],0.8);
  headShape(P,S,{jaw:1.5});
  P.R(H,19.5,15,4,7,true);
  P.R(H,23,-2,18,14); P.R(b,23,8,18,3); P.L("#2c2c3a",[[25,0],[25,7]],1);
  P.B(H,[[16.5,13.4],[32,11.4],[47.5,13.4],[46.5,16.4],[32,15],[17.5,16.4]]);
  eyes(P,{y:24.5,iris:"#3a2a2a",h:1.4,lid:"#2a1a1a",brow:"#2a1a1a",browPts:[[21.5,20.5],[26.5,21],[30.5,22.6],[30.3,23.4],[26.5,22],[22,21.6]]});
  P.E(m,37,24.5,3.9,3.9); P.E("#d8eefc",37,24.5,2.9,2.9); P.E("#3a2a2a",37.4,24.8,1.5,1.4); P.D("#ffffff",36,23);
  P.C(m,[[40.6,26],[43.5,33],[44,40],[42,48]],0.8);
  P.B(N,[[31,24.5],[34,24.5],[36.5,30],[37,34],[35,35.4],[32,34]]); P.L(mix(N,-0.3),[[35,35.2],[32.5,34]],0.8);
  P.L("#6a3a2a",[[27.6,38],[35,37.6]],1); P.L("#9a6a52",[[27,37],[26,38.6]],0.8);
  P.L("#222",[[35,37.4],[45,41.5]],1); P.R("#f4f4f4",44.5,40.6,2.4,1.4); P.D("#ff8a3a",47,41);
  P.L(k,[[4,30],[4,104]],2); P.B("#24242e",[[2,40],[6.5,40],[7.4,82],[4.2,90],[1.2,82]]); P.L("#3c3c4c",[[4.6,44],[5.6,80]],0.8);
  P.C(m,[[4,31],[4,26.5],[7.5,25.5],[8.4,29]],1.6);
 }},
{id:"doscaras",name:"Dos Caras",arch:"Villano",isla:"CV Almendralejo",c:"#ff8a5c",look:"Medio rostro sereno y medio quemado, pelo partido en dos tonos, traje blanco y negro y moneda en la mano.",
 intro:"Lancé la moneda y salió cara:",q:"Subir la web",when:"miércoles 31",tail:"Esta vez, sin segunda tirada.",
 draw(P){
  const Hd="#2b2420",Hg="#7a6e6a",S="#e6bf9a",X="#9a3b4a",x2="#5e2030",E="#ffffff",k="#111",B="#1c1c24",V="#ececec";
  base(P,{suit:B,hand:S,pants:B,belt:"#111",skin:S});
  P.Q(V,torsoRight()); P.B(mix(V,-0.08),flip(armPts())); P.C("#9a9aa4",flip([[16.5,53],[17,64],[16,77],[15.5,84]]),1);
  P.Q(V,[[32,84],[49,84],[51,108],[32,108]]);
  P.B(X,flip([[6.5,86],[15,86],[15.5,92],[12.5,97],[8,96.5],[5.5,91.5]]));
  P.Q("#f4f4f4",[[27,43],[32,43],[32,60],[28,60]]); P.Q("#2a2a2a",[[32,43],[37,43],[36,60],[32,60]]);
  P.Q("#c41e3a",[[30.2,46],[32,46],[32,66],[29.4,62]]); P.Q("#6a1f7a",[[32,46],[33.8,46],[34.6,62],[32,66]]);
  P.Q("#0c0c12",[[24,44],[28.5,44],[31,80],[27,80],[18,57],[17.5,49]]); P.Q("#c8c8d0",flip([[24,44],[28.5,44],[31,80],[27,80],[18,57],[17.5,49]]));
  P.E("#e6b84a",56,91,2.6,2.6); P.E("#a8792a",56,91,1.4,1.6); P.D("#fff2a0",55,89.5);
  headShape(P,S);
  P.Q(X,[[32,8],[40,9.5],[44.5,16],[45,26],[43,33],[38,39.5],[32,41.5]]);
  for(const [x,y] of [[36,14],[41,19],[38,30],[42,27],[35,37],[39,23]]) P.E(x2,x,y,1.4,1);
  P.L(x2,[[32.4,9],[32.4,41]],1);
  P.B(Hd,[[19.5,22],[19,12],[24,6],[32,4],[32,11.5],[24,13],[21,22]]);
  P.B(Hg,[[32,4],[40,5.5],[45,12],[45.5,22],[43.5,18],[44,14],[41,12],[38,10.5],[35,12],[33.5,10],[32,11.5]]);
  for(const [a,b] of [[41,5],[44,8],[46,13]]) P.L(Hg,[[a,b],[a+2.5,b-2]],1);
  P.C("#4a3c34",[[22,10],[27,7],[31,6]],0.8);
  P.E(E,26.5,24,3.3,2.1); P.E("#5a3a22",27,24.2,1.7,2); P.D(k,27,24); P.D("#fff",26,23);
  P.L("#2a1a1a",[[23,22.6],[26.5,21.6],[30,22.8]],1); P.Q(Hd,[[22,20],[26.5,18.4],[30.5,19.6],[30.3,20.6],[26.5,19.6],[22.4,21]]);
  P.E(x2,37.5,24,4.2,3.6); P.E(E,37.5,24,3.4,3.1); P.E("#c41e3a",38,24.3,1.4,1.4); P.D(k,38,24);
  P.L("#c79a76",[[32,26],[31,30.6],[32,31]],1);
  P.L("#7a3a2a",[[26,35.2],[32,35.6]],1);
  P.B(x2,[[32,33],[39.5,32.6],[41,35.4],[38,38.4],[32,38]]); P.Q(E,[[32.2,34],[39.4,33.6],[38.6,36.6],[32.2,37]]);
  for(const x of [34,36,38]) P.L("#a89a8a",[[x,34],[x,36.8]],0.6); P.L(x2,[[32.2,35.4],[39.4,35.2]],0.5);
 }},
{id:"hielo",name:"Hielo",arch:"Villano",isla:"Electrónica",c:"#7fe6ff",look:"Cúpula de cristal sobre la cabeza, piel azulada, gafas rojas, armadura criogénica con tubos y pistola de hielo.",
 intro:"Congelado en la agenda:",q:"Práctica de Electrónica",when:"viernes 9",tail:"Sin margen para el deshielo.",
 draw(P){
  const D="#a8e8f8",W="#86bcd8",k="#0d1a26",R="#ff3b3b",A="#b9c8d8",a="#6f8296",C="#4ff3ff";
  base(P,{suit:A,hand:a,pants:a,belt:"#4d5d70",buckle:C,skin:W,neck:a,w:3,cuff:"#4d5d70"});
  P.B("#d4dee8",[[16,44],[26,44],[28,50],[22,54],[13,52]],true);
  P.R(a,23,56,18,14); P.R(k,25,58,14,10); P.R(C,26.5,59.5,11,7); P.R("#e8ffff",29,61,6,3);
  P.C(C,[[26,72],[20,74],[14,70],[10,62]],1.4,true); P.C("#2a9ab4",[[26,73],[20,75.5],[13.5,71.5]],0.6,true);
  for(const y of [74,78]) P.L(a,[[18,y],[46,y]],0.8);
  for(const y of [56,62,68]) P.L(a,[[4,y],[11,y+1]],0.8,true);
  P.R(C,4,64,2,1,true);
  headShape(P,W);
  P.E("#5a7a90",32,6,9,3); P.L("#3e5a70",[[26,7],[38,7]],0.8);
  P.Q("#c6303a",[[21,21],[31,21.5],[31,27],[21.5,27]]); P.Q("#c6303a",flip([[21,21],[31,21.5],[31,27],[21.5,27]]));
  P.Q(R,[[22.4,22.4],[29.8,22.8],[29.6,25.8],[22.8,25.8]],true); P.R("#ffb0b0",23.5,23.2,2.5,1,true);
  P.R("#333",30.5,23,3,1.4);
  P.L("#6aa2c0",[[32.5,27.5],[33.4,31],[31.6,31.5]],0.8);
  P.L(k,[[27,35.6],[37,35.6]],1); P.L("#5a8aa6",[[28,38],[36,38]],0.6);
  P.R("#4d5d70",20,36,6,8,true); P.E(C,23,40,1.2,1.2,true);
  // cúpula: aro, reflejos y base
  P.C(D,[[18,40],[15,26],[18,10],[26,2.5],[32,1.5],[38,2.5],[46,10],[49,26],[46,40]],1.2);
  P.C("#e8fbff",[[20,16],[24,8],[29,5]],1.2); P.C("#e8fbff",[[46,26],[45,33]],1);
  P.R("#8aa0b4",15,40,34,4); P.R("#d4dee8",15,40,34,1.4);
  P.B("#dfe8f0",[[44,82],[60,80],[62,84],[46,86]]); P.R(a,46,86,5,6); P.R(C,58,78,4,8); P.E("#e8ffff",61,82,1.4,1.4);
 }},
{id:"comisario",name:"Comisario",arch:"Aliado",isla:"Agenda",c:"#ffc35c",look:"Pelo canoso, gafas redondas, bigote poblado, gabardina con el cuello alzado y linterna encendida.",
 intro:"Recibido en comisaría.",q:"Llamar a la gestoría",when:"lunes 5 · 12:00",tail:"Queda en el expediente.",
 draw(P){
  const H="#b4b8bc",h="#8a8e92",S="#e5b48c",G="#2b2b2b",L="#cfe9ff",M="#9a9ea2",T="#b88d50",t="#7d5f33",W="#ececec",N="#3b5ea8";
  base(P,{suit:T,hand:S,pants:"#5a5248",belt:t,buckle:"#c9a14a",skin:S,cuff:t,w:1});
  P.Q(W,[[25,43],[39,43],[38,82],[26,82]]); P.Q(N,[[30.6,46],[33.4,46],[34.6,68],[32,72],[29.4,68]]); P.Q("#2a4580",[[30.4,44],[33.6,44],[33.2,47],[30.8,47]]);
  P.L("#c4c4c4",[[32,72],[32,82]],0.6);
  P.Q(t,[[19,40],[25,43],[29,58],[27,84],[22,84],[17,62],[14,48]],true);
  P.Q(T,[[16,42],[22,44],[25,54],[21,58],[14,48]],true);
  for(const y of [62,70,78]) P.E("#5a4220",22.5,y,1,1,true);
  P.R(t,14,72,10,3,true); P.C("#9a7440",[[10,52],[12,66]],0.8,true);
  P.B("#3a3a3a",[[50,86],[56,84],[58,94],[52,96]]); P.Q("#fff6b0",[[54,76],[62,72],[63,84],[57,86]]); P.R("#c9c9a0",54,84,4,2);
  headShape(P,S);
  P.B(H,[[19.5,23],[19,13],[23,6.5],[32,4],[41,6.5],[45,13],[44.5,23],[42.5,15],[38,11.5],[30,12],[24,14.5],[21.5,22]]);
  P.C(h,[[22,12],[28,8],[36,7]],0.8); P.C(h,[[26,13],[34,10],[41,12]],0.8);
  P.Q(G,[[21.5,21],[30.5,21],[30,27],[22,27]]); P.Q(G,flip([[21.5,21],[30.5,21],[30,27],[22,27]]));
  P.Q(L,[[22.6,22],[29.4,22],[29,26],[23,26]],true); P.R(G,30,22.6,4,1.2);
  P.E("#2a3a48",26.4,24.2,1.4,1.4,true); P.D("#ffffff",28,22.8); P.D("#ffffff",39,22.8);
  P.Q(h,[[22,18.6],[26.5,17.6],[30.4,18.8],[30.2,19.8],[26.5,18.8],[22.4,19.8]],true);
  P.L("#c99a72",[[32.5,27.5],[33.6,31.5],[31.5,32]],1);
  P.B(M,[[24,34],[28,32.2],[32,33],[36,32.2],[40,34],[38.5,36.6],[32,35.6],[25.5,36.6]]); P.C("#7a7e82",[[26,34.4],[32,34],[38,34.4]],0.6);
  P.L("#a8705a",[[29,38],[35,38]],0.8);
 }}
];
const cache = new Map();
function voxel(def) {
  if (cache.has(def.id)) return cache.get(def.id);
  const cl = bake(def), n = PW, m = PH, S = 6, D = S * 0.9, ox = Math.cos(0.85) * D, oy = -Math.sin(0.85) * D;
  const cv = document.createElement("canvas"); cv.width = Math.ceil(n * S + ox + 4); cv.height = Math.ceil(m * S - oy + 4);
  const x = cv.getContext("2d"), X0 = 2, Y0 = 2 - oy;
  const on = (r, k) => r >= 0 && r < m && k >= 0 && k < n && cl[r * n + k];
  for (let r = m - 1; r >= 0; r--) for (let k = 0; k < n; k++) {
    const col = on(r, k); if (!col) continue;
    const px = X0 + k * S, py = Y0 + r * S;
    if (!on(r - 1, k)) { x.fillStyle = shadeRGB(col, 0.32); x.beginPath(); x.moveTo(px, py); x.lineTo(px + ox, py + oy); x.lineTo(px + S + ox, py + oy); x.lineTo(px + S, py); x.fill(); }
    if (!on(r, k + 1)) { x.fillStyle = shadeRGB(col, -0.5); x.beginPath(); x.moveTo(px + S, py); x.lineTo(px + S + ox, py + oy); x.lineTo(px + S + ox, py + S + oy); x.lineTo(px + S, py + S); x.fill(); }
  }
  for (let r = 0; r < m; r++) for (let k = 0; k < n; k++) { const col = on(r, k); if (col) { x.fillStyle = col; x.fillRect(X0 + k * S, Y0 + r * S, S, S); } }
  cache.set(def.id, cv);
  return cv;
}
// Pinta el agente en un canvas: halo de su color, respiración, balanceo y líneas de holograma
function draw(cv, def, t, still) {
  const x = cv.getContext("2d"), W = cv.width, H = cv.height, img = voxel(def);
  x.clearRect(0, 0, W, H);
  const g = x.createRadialGradient(W / 2, H * 0.45, 10, W / 2, H * 0.45, W * 0.5); g.addColorStop(0, def.c + "40"); g.addColorStop(1, def.c + "00"); x.fillStyle = g; x.fillRect(0, 0, W, H);
  const sc = Math.min((W * 0.92) / img.width, (H * 0.97) / img.height), bob = still ? 0 : Math.sin(t / 560) * H * 0.008, br = still ? 1 : 1 + Math.sin(t / 900) * 0.006;
  const w = img.width * sc, h = img.height * sc * br;
  x.imageSmoothingEnabled = true; x.imageSmoothingQuality = "high";
  x.drawImage(img, (W - w) / 2, H - h + bob, w, h);
  x.globalCompositeOperation = "source-atop"; x.fillStyle = "rgba(111,220,255,.06)";
  for (let y = ((t / 40) | 0) % 4 * 2; y < H; y += 8) x.fillRect(0, y, W, 2);
  x.globalCompositeOperation = "source-over";
}
return { list: DEF, draw, voxel };
})();
