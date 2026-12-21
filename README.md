# Torre de control

Un panel de mando con estética de videojuego noir para tus proyectos de GitHub, con un bot de Telegram que te avisa y con el que puedes hablar.

- **Cada repositorio es una isla** de pixel art isométrico en una bahía nocturna.
- **Edificios = tareas pendientes** (issues abiertas). Ventanas ámbar: en curso. Ventanas rojas y baliza: bloqueada.
- **Trabajadores** = personas asignadas a issues, caminando por su isla.
- **Agentes** = PRs abiertas y workflows de GitHub Actions en marcha, como drones que orbitan la isla (cian: bot/IA, blanco: persona, ámbar: workflow).
- **La torre central** apunta su foco a la isla que selecciones. Los enlaces punteados se animan cuando una isla tiene agentes trabajando.
- **Lateral**: tareas pendientes con filtros y búsqueda, ficha de cada isla y registro de lo terminado en 7 días.
- **Telegram**: avisos de tareas terminadas, PRs integradas, bloqueos y workflows fallidos; comandos y chat con Claude.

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

## Puesta en marcha (unos 15 minutos)

1. **Sube esta carpeta a un repositorio de GitHub** (puede ser privado).
2. **Crea el bot**: en Telegram habla con `@BotFather`, usa `/newbot` y guarda el token y el nombre del bot.
3. **Crea un token de GitHub** *fine-grained* en *Settings → Developer settings → Personal access tokens*, con acceso a tus repos y estos permisos: Issues (lectura y escritura), Pull requests (lectura), Actions (lectura), Metadata (lectura) y Webhooks (lectura y escritura).
4. **Consigue una clave de la API de Claude** en console.anthropic.com.
5. **Importa el repo en Vercel** (vercel.com → Add New → Project). No hace falta configurar nada de build.
6. **Añade las variables de entorno** de `.env.example` en *Settings → Environment Variables*. Inventa cadenas largas para `GITHUB_WEBHOOK_SECRET`, `TELEGRAM_WEBHOOK_SECRET`, `DASHBOARD_KEY` y `SETUP_KEY`. Deja `TELEGRAM_CHAT_ID` vacío por ahora y despliega.
7. **Conecta los webhooks**: abre `https://TU-APP.vercel.app/api/setup?key=TU_SETUP_KEY`. Registra el bot y crea el webhook en cada isla.
8. **Averigua tu chat id**: escribe `/start` a tu bot. Te responderá con tu id. Ponlo en `TELEGRAM_CHAT_ID` y vuelve a desplegar. Desde ese momento el bot solo te responde a ti.
9. **Abre el panel** en `https://TU-APP.vercel.app` y escribe tu `DASHBOARD_KEY`.

Si añades islas nuevas (o cambias `GOTHAM_REPOS`), vuelve a abrir `/api/setup` para crear sus webhooks.

## Comandos del bot

| Comando | Qué hace |
|---|---|
| `/estado` | Resumen de todas las islas |
| `/islas` | Lista de islas |
| `/tareas [isla]` | Tareas pendientes |
| `/bloqueos` | Lo que está atascado |
| `/hechas` | Lo terminado en 7 días |
| `/nueva isla título` | Crea una issue |
| `/hecha isla número` | Cierra una issue |
| Cualquier otro texto | Claude te responde con el estado real |

Por defecto solo avisa de lo **terminado** y de los **bloqueos**. Con `NOTIFY_NEW_TASKS=true` también avisa de tareas nuevas.

## Probar en local

Abre `public/index.html` con cualquier servidor estático: sin API muestra datos de ejemplo. Para probar las funciones: `npm i -g vercel` y `vercel dev` con un `.env` relleno.

## Notas

- El estilo es propio, inspirado en el noir gótico: no usa logos ni personajes con copyright.
- El chat usa `claude-opus-5-5` con esfuerzo bajo para responder rápido. Puedes cambiarlo con `CLAUDE_MODEL`.
- La API de GitHub permite 5.000 peticiones por hora; el panel se actualiza cada 45 s y el servidor guarda 25 s de caché, así que con 8 islas y el panel abierto se gastan unas 2.600/h como mucho.
