import { CONFIG, TEMAS } from "./config.js";
import { api, ApiError } from "./api.js";
import { MonitorSocket } from "./ws.js";
import { limiteLocalAUtc, corto, UUID_RE } from "./util.js";
import * as ui from "./ui.js";

const estado = {
  filtros: { temaId: "", desde: "", hasta: "" },
  pagina: 0,
  filas: [],
  eventosVistos: new Set(),
  totalEventos: 0,
  invalidos: 0,
  wsConectado: false,
  ultimoResumen: null,
  seqResumen: 0,
  seqTabla: 0,
  seqDetalle: 0,
  temporizadorResync: null,
  ultimaSync: Date.now(),
};

const hayApi = () => !/REEMPLAZA/i.test(CONFIG.API_BASE_URL);

// ---------------------------------------------------------------- resumen (KPIs + graficas)
async function cargarResumen() {
  const seq = ++estado.seqResumen;
  try {
    const [stats, temas] = await Promise.all([api.stats(), api.temas()]);
    if (seq !== estado.seqResumen) return;   // llego una respuesta mas nueva
    estado.ultimoResumen = { stats, temas: temas.temas };
    ui.renderResumen(stats, temas.temas);
    ui.ocultarBanner();
  } catch (e) {
    if (seq !== estado.seqResumen) return;
    ui.renderResumen(estado.ultimoResumen?.stats, estado.ultimoResumen?.temas, { desactualizado: true });
    ui.mostrarBanner(`No se pudieron actualizar las métricas: ${e.message}`);
  }
}

// ---------------------------------------------------------------- tabla con filtros y paginacion
function parametrosTabla() {
  const f = estado.filtros;
  return {
    temaId: f.temaId || undefined,
    desde: limiteLocalAUtc(f.desde, 0) || undefined,
    hasta: limiteLocalAUtc(f.hasta, 1) || undefined,   // hasta = inicio del dia siguiente (hora local)
    limit: CONFIG.PAGE_SIZE + 1,                        // +1 para saber si existe pagina siguiente sin consultar el total
    offset: estado.pagina * CONFIG.PAGE_SIZE,
  };
}

async function cargarTabla() {
  const seq = ++estado.seqTabla;
  ui.tablaCargando(true);
  try {
    const r = await api.conversaciones(parametrosTabla());
    if (seq !== estado.seqTabla) return;
    const hayMas = r.conversaciones.length > CONFIG.PAGE_SIZE;
    estado.filas = r.conversaciones.slice(0, CONFIG.PAGE_SIZE);
    if (!estado.filas.length && estado.pagina > 0) { estado.pagina -= 1; return cargarTabla(); }   // pagina vacia tras filtrar/borrar
    ui.renderTabla(estado.filas, { pagina: estado.pagina, hayMas, alVer: (c) => abrirDetalle(c.id, c) });
  } catch (e) {
    if (seq !== estado.seqTabla) return;
    ui.mostrarBanner(`No se pudo cargar la lista de conversaciones: ${e.message}`);
  } finally {
    if (seq === estado.seqTabla) ui.tablaCargando(false);
  }
}

function leerFiltros(ev) {
  ev?.preventDefault();
  const desde = ui.el.fDesde.value, hasta = ui.el.fHasta.value;
  if (desde && hasta && desde > hasta) {
    ui.el.errorFiltros.textContent = "La fecha «Desde» no puede ser posterior a «Hasta».";
    ui.el.errorFiltros.hidden = false;
    return;
  }
  ui.el.errorFiltros.hidden = true;
  estado.filtros = { temaId: ui.el.fTema.value, desde, hasta };
  estado.pagina = 0;
  cargarTabla();
}

function limpiarFiltros() {
  ui.el.fTema.value = ""; ui.el.fDesde.value = ""; ui.el.fHasta.value = "";
  ui.el.errorFiltros.hidden = true;
  estado.filtros = { temaId: "", desde: "", hasta: "" };
  estado.pagina = 0;
  cargarTabla();
}

// ---------------------------------------------------------------- detalle de una conversacion
async function abrirDetalle(id, meta) {
  if (!UUID_RE.test(id)) return;
  const seq = ++estado.seqDetalle;
  const fila = meta || estado.filas.find((c) => c.id === id);
  ui.renderDetalle({ titulo: fila?.titulo || `Conversación ${corto(id)}`, subtitulo: fila ? `${fila.tema} · ${id}` : id, mensajes: null });
  globalThis.bootstrap?.Offcanvas.getOrCreateInstance(ui.el.detalle).show();
  try {
    const r = await api.mensajes(id);
    if (seq !== estado.seqDetalle) return;
    const ordenados = [...r.mensajes].sort((a, b) => (a.creado_en < b.creado_en ? -1 : a.creado_en > b.creado_en ? 1 : a.id - b.id));
    ui.renderDetalle({ titulo: fila?.titulo || `Conversación ${corto(id)}`, subtitulo: fila ? `${fila.tema} · ${id}` : id, mensajes: ordenados });
  } catch (e) {
    if (seq !== estado.seqDetalle) return;
    ui.renderDetalle({ titulo: fila?.titulo || `Conversación ${corto(id)}`, subtitulo: id, error: e instanceof ApiError && e.code === "NOT_FOUND" ? "La conversación ya no existe." : `No se pudieron cargar los mensajes: ${e.message}` });
  }
}

// ---------------------------------------------------------------- tiempo real
function programarResync() {
  clearTimeout(estado.temporizadorResync);
  estado.temporizadorResync = setTimeout(resincronizar, CONFIG.RESYNC_DEBOUNCE_MS);
}
const resincronizar = () => { estado.ultimaSync = Date.now(); return Promise.all([cargarResumen(), cargarTabla()]); };

const socket = new MonitorSocket({
  onEstado: (e) => { estado.wsConectado = e.estado === "conectado"; ui.setEstadoWs(e); },
  onConectado: () => resincronizar(),   // los eventos perdidos durante una caida NO se reenvian: se recupera el estado por REST
  onEvento: (e) => {
    if (estado.eventosVistos.has(e.event_id)) return;
    estado.eventosVistos.add(e.event_id);
    if (estado.eventosVistos.size > 500) estado.eventosVistos.delete(estado.eventosVistos.values().next().value);
    estado.totalEventos += 1;
    ui.agregarEvento(e, { max: CONFIG.FEED_MAX, total: estado.totalEventos, alVer: (id) => abrirDetalle(id) });
    programarResync();
  },
  onInvalido: () => { estado.invalidos += 1; ui.setInvalidos(estado.invalidos); },
});

// Refresco de respaldo: el intervalo se evalua cada segundo para adaptarse de inmediato al estado del socket
// (lento con WebSocket conectado, rapido si esta caido) y se reinicia con cada sincronizacion.
function programarRespaldo() {
  setInterval(() => {
    const cada = estado.wsConectado ? CONFIG.POLL_CONNECTED_MS : CONFIG.POLL_DISCONNECTED_MS;
    if (!document.hidden && Date.now() - estado.ultimaSync >= cada) resincronizar();
  }, 1000);
}

// ---------------------------------------------------------------- arranque
function iniciar() {
  ui.poblarFiltroTemas(TEMAS);
  ui.el.formFiltros.addEventListener("submit", leerFiltros);
  ui.el.btnLimpiar.addEventListener("click", limpiarFiltros);
  ui.el.btnAnterior.addEventListener("click", () => { if (estado.pagina > 0) { estado.pagina -= 1; cargarTabla(); } });
  ui.el.btnSiguiente.addEventListener("click", () => { estado.pagina += 1; cargarTabla(); });
  ui.el.btnReintentar.addEventListener("click", resincronizar);
  ui.el.btnReconectar.addEventListener("click", () => socket.reconectarAhora());
  addEventListener("online", () => { socket.reconectarAhora(); resincronizar(); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) resincronizar(); });

  if (!hayApi()) {
    ui.mostrarBanner("Falta configurar API_BASE_URL en js/config.js (ver README).", false);
  } else {
    resincronizar();
  }
  socket.conectar();
  programarRespaldo();
}

iniciar();
