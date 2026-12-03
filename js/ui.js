// Presentacion del Monitor. TODO texto externo se asigna con textContent; nunca innerHTML.
import { horaLocal, fechaHoraLocal, numero, corto, etiquetaDia } from "./util.js";
import { graficaBarras } from "./charts.js";

const $ = (id) => document.getElementById(id);
export const el = {
  banner: $("banner"), bannerTexto: $("banner-texto"), btnReintentar: $("btn-reintentar"),
  estadoWs: $("estado-ws"), estadoWsTexto: $("estado-ws-texto"), btnReconectar: $("btn-reconectar"),
  actualizado: $("actualizado"),
  kpi: { conversaciones: $("kpi-conversaciones"), mensajes: $("kpi-mensajes"), temas: $("kpi-temas"), actividad: $("kpi-actividad"), conexiones: $("kpi-conexiones") },
  graficaTemas: $("grafica-temas"), graficaActividad: $("grafica-actividad"),
  formFiltros: $("form-filtros"), fTema: $("f-tema"), fDesde: $("f-desde"), fHasta: $("f-hasta"), btnLimpiar: $("btn-limpiar"), errorFiltros: $("error-filtros"),
  tbody: $("tbody-conv"), tabla: document.querySelector(".tabla-conv"), tablaVacia: $("tabla-vacia"),
  btnAnterior: $("btn-anterior"), btnSiguiente: $("btn-siguiente"), paginaInfo: $("pagina-info"),
  feed: $("feed"), feedVacio: $("feed-vacio"), feedContador: $("feed-contador"), feedInvalidos: $("feed-invalidos"),
  detalle: $("detalle"), detalleTitulo: $("detalle-titulo"), detalleSub: $("detalle-sub"), detalleMensajes: $("detalle-mensajes"),
};

const nodo = (tag, clase, texto) => { const n = document.createElement(tag); if (clase) n.className = clase; if (texto !== undefined) n.textContent = texto; return n; };

export function poblarFiltroTemas(temas) {
  for (const t of temas) { const o = nodo("option", "", t.nombre); o.value = String(t.id); el.fTema.append(o); }
}

export function mostrarBanner(texto, conReintento = true) {
  el.bannerTexto.textContent = texto;
  el.btnReintentar.hidden = !conReintento;
  el.banner.hidden = false;
}
export const ocultarBanner = () => { el.banner.hidden = true; };

const ETIQUETAS_WS = {
  conectado: "Conectado",
  conectando: "Conectando…",
  desconectado: "Desconectado",
  sin_configurar: "Sin configurar (falta WS_URL)",
};
export function setEstadoWs({ estado, intento, esperaMs }) {
  let texto = ETIQUETAS_WS[estado] || estado;
  if (estado === "reconectando") texto = `Desconectado · reintento ${intento} en ${Math.max(1, Math.round(esperaMs / 1000))} s`;
  el.estadoWs.dataset.estado = estado;
  el.estadoWsTexto.textContent = texto;
  el.btnReconectar.hidden = !(estado === "reconectando" || estado === "desconectado");
}

export function renderResumen(stats, temas, { desactualizado = false } = {}) {
  const k = el.kpi;
  k.conversaciones.textContent = numero(stats?.total_conversaciones);
  k.mensajes.textContent = numero(stats?.total_mensajes);
  k.temas.textContent = numero(stats?.total_temas);
  k.actividad.textContent = numero(stats?.actividad_24h);
  k.conexiones.textContent = numero(stats?.conexiones_ws_activas);
  for (const n of Object.values(k)) n.closest(".kpi").classList.toggle("desactualizado", desactualizado);
  graficaBarras(el.graficaTemas, { id: "g-temas", titulo: "Conversaciones por tema", datos: (temas || []).map((t) => ({ etiqueta: t.tema, valor: Number(t.total_conversaciones) })) });
  const dias = [...(stats?.actividad_diaria || [])].sort((a, b) => (a.fecha_utc < b.fecha_utc ? -1 : 1));
  graficaBarras(el.graficaActividad, { id: "g-actividad", titulo: "Mensajes por día (UTC)", datos: dias.map((d) => ({ etiqueta: etiquetaDia(d.fecha_utc), valor: Number(d.total_mensajes) })) });
  el.actualizado.textContent = `${desactualizado ? "Desactualizado · último dato" : "Actualizado"} ${horaLocal(stats?.generado_en || new Date().toISOString())}`;
}

export function renderTabla(filas, { pagina, hayMas, alVer }) {
  el.tbody.replaceChildren();
  el.tablaVacia.hidden = filas.length > 0;
  for (const c of filas) {
    const tr = document.createElement("tr");
    tr.dataset.id = c.id;
    tr.append(nodo("td", "titulo", c.titulo || "Sin título"), nodo("td", "", c.tema), nodo("td", "text-end num", numero(c.total_mensajes)), nodo("td", "", fechaHoraLocal(c.creada_en)));
    const td = document.createElement("td");
    const b = nodo("button", "btn btn-outline-primary btn-sm", "Ver");
    b.type = "button";
    b.setAttribute("aria-label", `Ver mensajes de ${c.titulo || "conversación sin título"}`);
    b.addEventListener("click", () => alVer(c));
    td.append(b);
    tr.append(td);
    el.tbody.append(tr);
  }
  el.btnAnterior.disabled = pagina === 0;
  el.btnSiguiente.disabled = !hayMas;
  el.paginaInfo.textContent = `Página ${pagina + 1}${filas.length ? ` · ${filas.length} resultados` : ""}`;
}
export const tablaCargando = (v) => el.tabla.classList.toggle("cargando", v);

const TIPO_ETIQUETA = { "conversation.created": ["Conversación creada", "created"], "message.created": ["Pregunta recibida", "created"], "message.completed": ["Respuesta guardada", "completed"] };
export function agregarEvento(e, { max, total, alVer }) {
  el.feedVacio.hidden = true;
  const li = nodo("li", "nuevo");
  const t = nodo("time", "", horaLocal(e.timestamp));
  t.dateTime = e.timestamp;
  const [txt, cls] = TIPO_ETIQUETA[e.type];
  const b = nodo("button", "", corto(e.conversation_id));
  b.type = "button";
  b.title = e.conversation_id;
  b.setAttribute("aria-label", `Ver conversación ${corto(e.conversation_id)}`);
  b.addEventListener("click", () => alVer(e.conversation_id));
  li.dataset.eventId = e.event_id;
  li.append(t, nodo("span", `tipo ${cls}`, txt), b);
  el.feed.prepend(li);
  while (el.feed.children.length > max) el.feed.lastElementChild.remove();
  el.feedContador.textContent = `${total} recibidos`;
}
export function setInvalidos(n) {
  el.feedInvalidos.hidden = n === 0;
  el.feedInvalidos.textContent = `${n} mensaje(s) WebSocket inválido(s) ignorado(s).`;
}

export function renderDetalle({ titulo, subtitulo, mensajes, error }) {
  el.detalleTitulo.textContent = titulo;
  el.detalleSub.textContent = subtitulo || "";
  el.detalleMensajes.replaceChildren();
  if (error) { el.detalleMensajes.append(nodo("p", "text-danger small", error)); return; }
  if (!mensajes) { el.detalleMensajes.append(nodo("p", "text-muted small", "Cargando mensajes…")); return; }
  if (!mensajes.length) { el.detalleMensajes.append(nodo("p", "text-muted small", "Esta conversación aún no tiene mensajes.")); return; }
  for (const m of mensajes) {
    const b = nodo("article", `burbuja ${m.rol === "user" ? "user" : "assistant"}`);
    b.append(nodo("div", "rol", m.rol === "user" ? "Usuario" : "Asistente"), nodo("p", "texto", m.contenido));
    const meta = nodo("div", "meta");
    const t = nodo("time", "", fechaHoraLocal(m.creado_en));
    t.dateTime = m.creado_en;
    meta.append(t);
    if (m.estado && m.estado !== "completado") meta.append(nodo("span", "", ` · ${m.estado}`));
    b.append(meta);
    el.detalleMensajes.append(b);
  }
}
