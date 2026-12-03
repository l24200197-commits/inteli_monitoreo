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
