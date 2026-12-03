# Monitor en tiempo real · Modo demo

Práctica 3.5 · Aplicación web estática (HTML5 + Bootstrap 5.3.8 + JS ES modules). Público y **sin login**: solo datos ficticios.

## Qué muestra
- KPIs: conversaciones, mensajes, temas, actividad 24 h y monitores conectados (`GET /monitor/stats`, `GET /monitor/topics`).
- Gráficas SVG accesibles: conversaciones por tema y mensajes por día (UTC).
- Tabla de conversaciones con **filtros** de tema y fecha (se interpretan en **hora local** y se envían como UTC), **paginación** y detalle de mensajes (`GET /monitor/conversations[/{id}/messages]`).
- **Eventos en vivo** por WebSocket (`conversation.created`, `message.created`, `message.completed`): solo metadatos. Cada evento dispara una recarga REST (agrupada) de métricas y tabla.
- Estado **Conectado / Desconectado**, reconexión controlada (backoff exponencial 1 s → 30 s con jitter), botón *Reconectar ahora*, sondeo REST de respaldo (60 s conectado, 15 s caído). Los eventos perdidos durante una caída **no se reenvían**: al reconectar se recupera el estado por REST.
- Los mensajes WebSocket se validan estrictamente (tipo permitido, UUID, fecha); los inválidos se descartan y se cuentan. Nada se inserta como HTML.

## Configuración
Edita `js/config.js`:

```js
API_BASE_URL: "https://API-ID.execute-api.REGION.amazonaws.com",   // HTTP API, sin barra final
WS_URL:       "wss://WS-ID.execute-api.REGION.amazonaws.com/STAGE", // incluye la etapa
```

En el **HTTP API** configura CORS con el origen de este Monitor (sin ruta, p. ej. `https://l24200197-commits.github.io`), métodos `GET, OPTIONS`. El Monitor solo envía GET sin cabeceras personalizadas ni credenciales.

La CSP permite `*.execute-api.us-east-1.amazonaws.com` (HTTPS y WSS). Si tu API Gateway está en otra región o dominio, ajusta `connect-src` en el `<meta>` de CSP de `index.html`.

## Publicar en GitHub Pages
Repositorio independiente con esta carpeta en la raíz → Settings → Pages → `main` / `(root)`.

## Estructura
```
index.html  css/styles.css  assets/{favicon.svg,fonts/,vendor/}
js/{config,api,ws,charts,util,ui,main}.js
```

## Despliegue y pruebas

> **MODO DEMO**: sin inicio de sesión, con datos **ficticios y compartidos** entre todos los visitantes. **No es apto para producción.**

### Arquitectura
```
Chat (GitHub Pages)
  → Webhook n8n (HTTPS)
  → HTTP Request con X-Lab-Key → API Gateway HTTP → Lambda pc35-data (VPC) → RDS MySQL privado
  → OpenAI
  → Lambda guarda la respuesta
  → n8n Respond to Webhook (respuesta al Chat)

Eventos en vivo:
n8n → POST /internal/ws-broadcast → Lambda pc35-ws-notify (fuera de VPC) → API Gateway WebSocket → Monitor
```
La Lambda `pc35-ws` (dentro de la VPC) registra y borra el `connection_id` de cada cliente WebSocket (`$connect` / `$disconnect`).

La clave `X-Lab-Key` solo existe en n8n (credencial) y en la variable de entorno `LAB_API_KEY` de la Lambda; nunca está en este repositorio ni la envía el navegador.

### Endpoints
| Servicio | URL | Notas |
|---|---|---|
| HTTP API (base) | `https://91cim4q38h.execute-api.us-east-1.amazonaws.com` | `GET /health` → 200. La raíz `/` responde 404 por diseño. Las rutas `/conversations` exigen `X-Lab-Key` y responden 401 sin ella. |
| WebSocket | `wss://7adalozbi6.execute-api.us-east-1.amazonaws.com/production` | Etapa `production`. |
| Webhook n8n (producción, POST) | `https://inteligencia23.app.n8n.cloud/webhook/plataforma-chat` | Solo acepta POST. |

### Pruebas realizadas (03-dic-2026)
- `GET /health` → **200**.
- Sin `X-Lab-Key`: `GET /conversations` y `POST /conversations` → **401**.
- Crear conversación vía n8n → **201**.
- Validaciones → **400** (UUID inválido, pregunta vacía, acción inválida); **404** (conversación inexistente); **409** (mismo `request_id` con otra pregunta); **429** (límite por minuto).
- Idempotencia: el mismo `request_id` devuelve la misma respuesta sin duplicar filas.
- Cinco turnos relacionados con contexto, y aislamiento entre conversaciones.
- Rutas de IA `http` y `nativo`.
- Eventos `conversation.created`, `message.created` y `message.completed` recibidos en el Monitor.

### No verificado aún
- Vista móvil.
- Reconexión con dos clientes WebSocket.
- Errores 5xx de SQL y timeouts.

### Limpieza al terminar la evaluación
1. Despublicar el workflow de n8n.
2. Eliminar RDS, las Lambdas (`pc35-data`, `pc35-ws`, `pc35-ws-notify`), las APIs (HTTP y WebSocket) y los grupos de logs de CloudWatch.

### Decisión técnica: carga de la base de datos
La carga del esquema y los datos SQL se hizo con una **Lambda temporal dentro de la VPC** (ya eliminada), en lugar de una instancia EC2 con Session Manager como sugiere la práctica 3.5, porque el laboratorio no ofrecía esa vía.

### Aviso: CSP
La CSP de `index.html` permite conexiones a `https://*.execute-api.us-east-1.amazonaws.com` y `wss://*.execute-api.us-east-1.amazonaws.com`. Se usa el comodín con la región `us-east-1`, que es la configuración verificada en el despliegue; si la API cambia de región, hay que actualizarlo.
