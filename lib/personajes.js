// Los seis personajes de la torre, en el mismo orden que public/agentes.js.
// Cada isla tiene siempre el mismo (hash del id de la isla), igual que en la web.
export const PERSONAJES = [
  { id: "bufon", name: "Bufón", voz: "bufón teatral y burlón, de risa fácil; bromea con las tareas pero nunca es cruel",
    saludo: "🃏 ¡Ja, ja! Buenos días. Se abre el telón y esta es la función de hoy:", cierre: "¡Que no falte nadie al número final!" },
  { id: "enigma", name: "Enigma", voz: "obsesionado con los acertijos; suele colar una pregunta breve y su respuesta",
    saludo: "❓ ¿Qué llega cada mañana y nunca se repite? Tu lista de misiones:", cierre: "Resuélvelas y me quedaré sin acertijos." },
  { id: "pinguino", name: "Pingüino", voz: "hombre de negocios elegante y tacaño; habla de tratos, favores y cuentas pendientes",
    saludo: "🎩 Buenos días, socio. Repasemos los negocios de la jornada:", cierre: "El tiempo es oro, y el oro es mío." },
  { id: "doscaras", name: "Dos Caras", voz: "lo decide todo a cara o cruz y ve siempre dos lados en cada asunto",
    saludo: "🪙 He lanzado la moneda. Cara: te levantas. Cruz: también. Esto es lo que hay:", cierre: "Cara, lo haces hoy. Cruz, lo haces ahora." },
  { id: "hielo", name: "Hielo", voz: "científico frío, preciso y melancólico; usa metáforas de hielo y temperatura",
    saludo: "❄️ Temperatura estable. Informe de la mañana:", cierre: "Mantén la cabeza fría." },
  { id: "comisario", name: "Comisario", voz: "comisario veterano, directo, protector y algo cansado; llama detective al usuario",
    saludo: "👮 Buenos días, detective. Este es el parte de la mañana:", cierre: "Ten cuidado ahí fuera." },
];
export const personaje = (id) => PERSONAJES.find((p) => p.id === id || p.name === id) || null;

export function hash(s) { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; }
export const deIsla = (islandId) => PERSONAJES[hash(islandId) % PERSONAJES.length];
// Uno distinto cada día, por turnos.
export const delDia = (ymd) => PERSONAJES[Math.floor(Date.parse(ymd + "T00:00:00Z") / 864e5) % PERSONAJES.length];
