# Torre de control

Un panel de mando con estética de videojuego noir para tus proyectos de GitHub, con un bot de Telegram que te avisa y con el que puedes hablar.

- **Cada proyecto es una isla** de pixel art isométrico en una bahía nocturna, con su propio bioma: ciudad, bosque, puerto, fábrica, laboratorio, catedral, nieve o jardín. Las islas con más actividad quedan más cerca de la torre.
- **Edificios = tareas pendientes** (issues abiertas), con el estilo del bioma. Ventanas ámbar: en curso. Ventanas rojas y baliza: bloqueada.
- **Pulsa una isla y la cámara se acerca**: cada edificio lleva su etiqueta con la tarea, la fecha límite y quién trabaja en ella. Rueda para zoom, arrastra para moverte, Esc o «← Bahía» para volver.
- **Trabajadores** = personas (o bots) asignadas a issues, trabajando junto al edificio de su tarea.
- **Agentes** = PRs abiertas y workflows en marcha, como drones. Una PR que diga `Closes #12` (o «cierra #12») se queda sobre el edificio de la tarea 12 escaneándolo; las demás orbitan la isla.
- **La torre central** proyecta en el cielo una señal luminosa con un murciélago (dibujo propio) y el contador de tareas pendientes.
- **Lateral**: tareas con filtros y búsqueda, **calendario** de fechas límite, ficha de cada isla y registro de lo terminado en 7 días.
- **Telegram**: avisos de tareas terminadas, PRs integradas, bloqueos y workflows fallidos; comandos y chat con Claude.

- **Puntos, racha y niveles** para la torre, cada isla y cada personaje, con celebración al subir. Se calculan del historial de GitHub.
- **Clases**: cuenta atrás de exámenes y entregas, y horario semanal con aviso antes de cada clase.
- **Registro**: línea de tiempo de 30 días y resumen semanal por isla.
- **Chat con los personajes** (💬) y **agentes de verdad** (🤖): Claude Code trabaja en el repo y su personaje se queda en la isla hasta que abre la PR.
- **Aprobar desde Telegram**: cuando un agente abre su PR llega un resumen con un botón para integrarla.
- **Notas de voz** que crean misiones, **plan del día** con tres prioridades, fechas en **Google Calendar** y **app instalable** en el móvil.
- **Luz de día y de noche** (automática por la hora, o fija) y batseñal encendida solo si hay tareas vencidas.
- **Sonidos de videojuego y música ambiental**, generados en el navegador, con botón de silencio.

## Cómo funciona

```
GitHub (issues, PRs, Actions)
   │  webhooks firmados                 ┌──────────────┐
   ├────────────────────────────────▶  │ /api/github-  │──▶ Telegram (aviso < 5 s)
   │                                    │   webhook     │
   │  API REST (token en el servidor)   ├──────────────┤
   ├────────────────────────────────▶  │ /api/state    │──▶ Panel (cada 45 s)
   │                                    ├──────────────┤
   └────────────────────────────────▶  │ /api/telegram │◀── Tus mensajes al bot
                                        └──────────────┘        │
                                         Vercel (gratis)        └─▶ Claude (chat)
```

No necesita base de datos: GitHub es la fuente de verdad. Los tokens viven solo en las variables de entorno de Vercel, nunca en el navegador.

## Convenciones en GitHub

| Quieres ver… | Haz esto en GitHub |
|---|---|
| Una tarea pendiente | Abre una issue |
| Una tarea en curso | Asígnatela o ponle la etiqueta `en curso` |
| Una tarea bloqueada | Etiqueta `bloqueado` (o `blocked`) |
| Una tarea terminada | Cierra la issue como completada |
| Un agente trabajando | Una PR abierta o un workflow en marcha |
| Un agente en una tarea concreta | En la PR escribe `Closes #12` |
| Una fecha límite | En la issue escribe `Fecha límite: 2026-12-31`, o ponle un *milestone* con fecha |
| Una misión recurrente | `Repetir: diaria`, `laborables`, `semanal`, `quincenal` o `mensual` en la issue |
| Un examen o una entrega | `Tipo: examen` o `Tipo: entrega` en la issue (en las asignaturas también se deduce del título) |

**Misiones recurrentes.** Al completar una (en la web, el bot o GitHub) se crea la siguiente con la nueva fecha. Para terminar la serie pulsa 🔁 en la tarea, o cierra la issue como *not planned*. Solo cuentan las issues abiertas por el dueño del repo.

**Horario.** Se guarda en una issue del repo privado de la isla Agenda («⚙️ Torre de control: configuración»), así los nombres de las asignaturas no pasan por este repositorio. Si ese repo es público, la torre se niega a guardarlo.

## Agentes de verdad

El botón 🤖 crea una issue con la etiqueta `agente` y lanza una sesión de Claude Code mediante el [disparador API de una rutina](https://code.claude.com/docs/en/routines). Hay que prepararlo una vez:

1. En [claude.ai/code/routines](https://claude.ai/code/routines) crea una rutina, añade **todos los repos** en los que quieras lanzar agentes y elige el disparador **API**.
2. Usa estas instrucciones (hacen falta: Claude ignora el texto del disparo si la rutina no dice que lo siga):

   > El bloque routine-fire-payload trae un encargo de mi torre de control: un repositorio, una issue y unas instrucciones. Haz ese encargo solo en ese repositorio. Trabaja en una rama nueva, comprueba el resultado y abre una pull request cuya descripción incluya "Closes #N" con el número de la issue. No integres la PR.

3. Copia la URL y el token (solo se muestra una vez) en `CLAUDE_ROUTINE_URL` y `CLAUDE_ROUTINE_TOKEN` en Vercel y vuelve a desplegar.

Límites: cada agente gasta de tu plan de Claude, hay un máximo de 30 lanzamientos por hora y la función está en vista previa. La torre sabe que el agente trabaja y cuándo abre la PR, pero no ve su progreso por dentro: para eso está el enlace a la sesión en la ficha de la isla. Si en 48 horas no hay PR, el personaje se retira. Los agentes solo pueden trabajar en los repositorios añadidos a la rutina de [claude.ai/code](https://claude.ai/code/routines): para usarlos en otra isla, edita la rutina y añade su repo.

## Aprobar el trabajo de un agente

Cuando un agente abre una PR (desde una rama `claude/…` o cerrando una tarea con la etiqueta `agente`), el bot manda un resumen y dos botones. **Integrar** pide confirmación, avisa si hay conflictos o comprobaciones sin pasar, y solo integra la versión que se te enseñó: si el agente sube más cambios, hay que revisarla otra vez. Si la PR era un borrador, la marca como lista.

El `GITHUB_TOKEN` necesita **Contents** y **Pull requests** en *Read and write* (y **Workflows** si las PR tocan `.github/workflows`).

## Notas de voz

Dicta al bot «examen de Física el viernes a las diez» y crea la misión, con un botón para deshacerla. Sin asignatura ni proyecto reconocible va a la Agenda. Hacen falta `GROQ_API_KEY` ([clave gratuita](https://console.groq.com/keys)) para pasar el audio a texto y `ANTHROPIC_API_KEY` para entenderlo. El audio se envía a Groq. Máximo 5 minutos.

## En el móvil

- **Entrar sin clave**: el navegador recuerda la sesión un año. Con `/movil` el bot manda un enlace de 10 minutos que la inicia sin teclear nada.
- **Instalar**: «Añadir a pantalla de inicio» en el menú del navegador. En iPhone la app instalada puede pedir la clave la primera vez.
- **Calendario**: pestaña Calendario → «📲 Llevarlo a mi móvil», o `/movil`. Google Calendar solo deja añadirlo desde un ordenador y lo refresca cada 12–24 horas. La dirección es secreta; para anularla, cambia `DASHBOARD_KEY`.

## Islas: `islas.json`

Cada entrada es un proyecto: su nombre, sus repos (uno, varios o ninguno) y su bioma.

```json
{ "nombre": "CRM iZone", "repos": ["usuario/crm-izone"], "tipo": "fabrica" }
```

El orden no importa: las islas con más tareas y agentes se colocan cerca de la torre. Si borras `islas.json`, cada repo tuyo (no fork, no archivado) es una isla y el bioma se elige solo. Si el repo de la torre es público, recuerda que `islas.json` también lo es: no pongas ahí nombres de repos privados que no quieras enseñar.

Para añadir un proyecto sin nombrarlo aquí, crea un repo privado tuyo con la descripción `Proyecto: <nombre>` (o con el tema `proyecto`): la torre lo descubre sola y lo pone junto a los demás proyectos. Lo mismo vale para `Asignatura: <nombre>`.

## Puesta en marcha (unos 15 minutos)

1. **Sube esta carpeta a un repositorio de GitHub** (puede ser privado).
2. **Crea el bot**: en Telegram habla con `@BotFather`, usa `/newbot` y guarda el token y el nombre del bot.
3. **Crea un token de GitHub** *fine-grained* en *Settings → Developer settings → Personal access tokens*, con acceso a tus repos y estos permisos: Issues (lectura y escritura), Pull requests y Contents (lectura y escritura), Actions (lectura), Metadata (lectura) y Webhooks (lectura y escritura).
4. **Consigue una clave de la API de Claude** en console.anthropic.com.
5. **Importa el repo en Vercel** (vercel.com → Add New → Project). No hace falta configurar nada de build.
6. **Añade las variables de entorno** de `.env.example` en *Settings → Environment Variables*. Inventa cadenas largas para `GITHUB_WEBHOOK_SECRET`, `TELEGRAM_WEBHOOK_SECRET`, `DASHBOARD_KEY` y `SETUP_KEY`. Deja `TELEGRAM_CHAT_ID` vacío por ahora y despliega.
7. **Conecta los webhooks**: abre `https://TU-APP.vercel.app/api/setup?key=TU_SETUP_KEY`. Registra el bot y crea el webhook en cada isla.
8. **Resumen de la mañana y avisos de clase**: añade la variable `CRON_SECRET` (una cadena larga inventada). Vercel llama a `/api/recordatorio` cada día a las 8:00 de Madrid (puede llegar hasta 15 minutos después) y a `/api/avisos` cada 15 minutos entre las 7:00 y las 21:45, de lunes a sábado. En el plan Hobby son unas 1.600 ejecuciones al mes de las 5.000 incluidas.
9. **Averigua tu chat id**: escribe `/start` a tu bot. Te responderá con tu id. Ponlo en `TELEGRAM_CHAT_ID` y vuelve a desplegar. Desde ese momento el bot solo te responde a ti.
10. **Abre el panel** en `https://TU-APP.vercel.app` y escribe tu `DASHBOARD_KEY`.

Tras actualizar la torre con comandos o botones nuevos, vuelve a abrir `/api/setup`: sin eso Telegram no manda las pulsaciones. Si añades islas nuevas (o cambias `GOTHAM_REPOS`), vuelve a abrir `/api/setup` para crear sus webhooks.

## Comandos del bot

| Comando | Qué hace |
|---|---|
| `/estado` | Resumen de todas las islas |
| `/islas` | Lista de islas |
| `/tareas [isla]` | Tareas pendientes |
| `/bloqueos` | Lo que está atascado |
| `/hechas` | Lo terminado en 7 días |
| `/calendario [días]` | Fechas límite próximas (30 días por defecto) |
| `/plan` | Tres prioridades para hoy y los huecos entre clases |
| `/movil` | Entrar sin teclear la clave y llevar las fechas a tu calendario |
| `/resumen` | El resumen de la mañana, ahora |
| `/horario` | Clases de la semana |
| `/nivel` | Puntos, racha y niveles |
| `/semana` | Resumen semanal por isla |
| `/nueva isla título @2026-12-31 ~semanal` | Crea una issue, con fecha y repetición opcionales |
| `/hecha isla número` | Cierra una issue |
| Nota de voz | Crea la misión dictada (o responde, si es una pregunta) |
| Cualquier otro texto | Claude te responde con el estado real |

Cada mañana manda el resumen del día con la voz de un personaje distinto: tres prioridades, lo que vence, exámenes y entregas a 7, 3 y 1 día, clases y pendiente por isla; los lunes añade la semana anterior. También avisa entre 15 y 45 minutos antes de cada clase y cuando un agente abre su PR.

El resto del tiempo solo avisa de lo **terminado** y de los **bloqueos**. Con `NOTIFY_NEW_TASKS=true` también avisa de tareas nuevas.

## Probar en local

Abre `public/index.html` con cualquier servidor estático: sin API muestra datos de ejemplo. Pruebas: `npm install && npm test`. Para probar las funciones: `npm i -g vercel` y `vercel dev` con un `.env` relleno.

## Notas

- El estilo es propio, inspirado en el noir gótico: no usa logos ni personajes con copyright.
- El chat usa `claude-opus-5-5` con esfuerzo bajo para responder rápido. Puedes cambiarlo con `CLAUDE_MODEL`.
- La API de GitHub permite 5.000 peticiones por hora. El servidor guarda 60 s de caché y usa peticiones condicionales (ETag): las respuestas sin cambios no gastan cuota, así que con 30 islas y el panel abierto todo el día sobra margen.
