// Cliente REST de solo lectura del HTTP API (datos DEMO publicos). Sin credenciales ni cabeceras personalizadas.
import { CONFIG } from "./config.js";

export class ApiError extends Error {
  constructor(code, message, status = 0) { super(message); this.name = "ApiError"; this.code = code; this.status = status; }
}

async function get(ruta, params = {}) {
  const url = new URL(CONFIG.API_BASE_URL.replace(/\/+$/, "") + ruta);
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, String(v));
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), CONFIG.REQUEST_TIMEOUT_MS);
  let resp;
  try {
    resp = await fetch(url, { method: "GET", headers: { Accept: "application/json" }, signal: ctl.signal, credentials: "omit", cache: "no-store", referrerPolicy: "no-referrer" });
  } catch (e) {
    throw new ApiError(e && e.name === "AbortError" ? "TIMEOUT" : "NETWORK", e && e.name === "AbortError" ? "El servidor tardó demasiado." : "No hay conexión con la API.");
  } finally { clearTimeout(t); }
  let datos = null;
  try { datos = await resp.json(); } catch { /* no JSON */ }
  if (resp.ok && datos && datos.ok === true) return datos;
  const code = datos?.error?.code || "UPSTREAM_ERROR";
  throw new ApiError(code, datos?.error?.message || `La API respondió ${resp.status || "con error"}.`, resp.status);
}

export const api = {
  stats: () => get("/monitor/stats"),
  temas: () => get("/monitor/topics"),
  conversaciones: ({ temaId, desde, hasta, limit, offset }) => get("/monitor/conversations", { tema_id: temaId, desde, hasta, limit, offset }),
  mensajes: (id) => get(`/monitor/conversations/${encodeURIComponent(id)}/messages`, { limit: 100 }),
};
