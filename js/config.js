// Configuracion publica del Monitor. NO contiene claves: solo lee datos DEMO por REST y recibe eventos por WebSocket.
export const CONFIG = Object.freeze({
  API_BASE_URL: "https://91cim4q38h.execute-api.us-east-1.amazonaws.com",   // URL base del HTTP API (sin barra final)
  WS_URL: "wss://7adalozbi6.execute-api.us-east-1.amazonaws.com/production",      // URL wss:// de la API WebSocket, incluida la etapa
  REQUEST_TIMEOUT_MS: 15000,
  PAGE_SIZE: 10,
  RESYNC_DEBOUNCE_MS: 600,         // agrupa rafagas de eventos en una sola recarga REST
  POLL_CONNECTED_MS: 60000,        // refresco de respaldo con WebSocket conectado
  POLL_DISCONNECTED_MS: 15000,     // refresco de respaldo con WebSocket caido
  WS_BACKOFF_BASE_MS: 1000,
  WS_BACKOFF_MAX_MS: 30000,
  WS_STABLE_AFTER_MS: 10000,       // una conexion que dura esto reinicia el contador de reconexion
  WS_PING_MS: 240000,              // mantiene viva la conexion (API Gateway cierra tras 10 min sin trafico)
  FEED_MAX: 25,
});

export const TEMAS = Object.freeze([
  { id: 1, nombre: "Inteligencia artificial" },
  { id: 2, nombre: "Redes" },
  { id: 3, nombre: "Programación" },
  { id: 4, nombre: "Bases de datos" },
  { id: 5, nombre: "Internet de las cosas" },
]);
