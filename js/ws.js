// WebSocket del Monitor: conexion publica (sin JWT ni ticket), reconexion controlada con backoff exponencial + jitter.
import { CONFIG } from "./config.js";
import { UUID_RE } from "./util.js";

const TIPOS = new Set(["conversation.created", "message.created", "message.completed"]);

/** Valida un mensaje recibido. Devuelve el evento saneado (solo campos conocidos) o null. Nunca inserta HTML. */
export function validarEvento(texto) {
  if (typeof texto !== "string" || texto.length > 4096) return null;
  let o;
  try { o = JSON.parse(texto); } catch { return null; }
  if (!o || typeof o !== "object" || Array.isArray(o)) return null;
  if (!TIPOS.has(o.type)) return null;
  if (!UUID_RE.test(String(o.conversation_id))) return null;
  const id = typeof o.event_id === "number" || /^\d{1,20}$/.test(String(o.event_id)) ? String(o.event_id) : null;
  if (id === null) return null;
  const ts = new Date(o.timestamp);
  if (typeof o.timestamp !== "string" || Number.isNaN(ts.getTime())) return null;
  return { event_id: id, type: o.type, conversation_id: String(o.conversation_id), timestamp: o.timestamp };
}

export class MonitorSocket {
  /** @param {{onEstado:Function,onEvento:Function,onInvalido:Function,onConectado:Function}} cb */
  constructor(cb) {
    this.cb = cb;
    this.ws = null;
    this.intentos = 0;
    this.temporizador = null;
    this.ping = null;
    this.abiertoEn = 0;
    this.cerradoPorUsuario = false;
    this.hayBackend = !/REEMPLAZA/i.test(CONFIG.WS_URL);
  }

  conectar() {
    if (!this.hayBackend) { this.cb.onEstado({ estado: "sin_configurar" }); return; }
    clearTimeout(this.temporizador);
    this.cerradoPorUsuario = false;
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) return;
    this.cb.onEstado({ estado: "conectando", intento: this.intentos + 1 });
    let ws;
    try { ws = new WebSocket(CONFIG.WS_URL); } catch { this.#programar(); return; }
    this.ws = ws;
    ws.addEventListener("open", () => {
      this.abiertoEn = Date.now();
      this.cb.onEstado({ estado: "conectado" });
      this.cb.onConectado();
      clearInterval(this.ping);
      this.ping = setInterval(() => { if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ action: "ping" })); }, CONFIG.WS_PING_MS);
    });
    ws.addEventListener("message", (m) => {
      const e = validarEvento(m.data);
      if (e) this.cb.onEvento(e); else this.cb.onInvalido();
    });
    ws.addEventListener("close", () => {
      clearInterval(this.ping);
      if (this.ws === ws) this.ws = null;
      if (this.cerradoPorUsuario) { this.cb.onEstado({ estado: "desconectado" }); return; }
      if (this.abiertoEn && Date.now() - this.abiertoEn >= CONFIG.WS_STABLE_AFTER_MS) this.intentos = 0;
      this.abiertoEn = 0;
      this.#programar();
    });
    ws.addEventListener("error", () => { /* el evento close siempre sigue; la reconexion se decide alli */ });
  }

  #programar() {
    this.intentos += 1;
    const exp = Math.min(CONFIG.WS_BACKOFF_MAX_MS, CONFIG.WS_BACKOFF_BASE_MS * 2 ** (this.intentos - 1));
    const espera = Math.round(exp * (0.8 + Math.random() * 0.4));   // jitter +-20 %
    this.cb.onEstado({ estado: "reconectando", intento: this.intentos, esperaMs: espera });
    clearTimeout(this.temporizador);
    this.temporizador = setTimeout(() => this.conectar(), espera);
  }

  reconectarAhora() {
    clearTimeout(this.temporizador);
    this.intentos = 0;
    if (this.ws) { try { this.ws.close(); } catch { /* ya cerrado */ } }
    this.conectar();
  }

  cerrar() {
    this.cerradoPorUsuario = true;
    clearTimeout(this.temporizador);
    clearInterval(this.ping);
    if (this.ws) this.ws.close(1000);
  }
}
