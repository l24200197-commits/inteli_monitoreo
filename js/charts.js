// Graficas de barras en SVG puro (sin librerias, compatible con CSP). Todo el texto se asigna con textContent.
const NS = "http://www.w3.org/2000/svg";
const s = (tag, attrs = {}, texto) => {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
  if (texto !== undefined) n.textContent = texto;
  return n;
};

/**
 * Dibuja barras verticales en `contenedor`. datos: [{etiqueta, valor}].
 * Incluye titulo/descripcion accesibles y una tabla equivalente solo para lectores de pantalla.
 */
export function graficaBarras(contenedor, { id, titulo, datos, unidad = "" }) {
  contenedor.replaceChildren();
  if (!datos.length) {
    const p = document.createElement("p");
    p.className = "text-muted small m-0 py-4 text-center";
    p.textContent = "Sin datos para mostrar.";
    contenedor.append(p);
    return;
  }
  const W = 560, H = 240, mi = 34, md = 10, ms = 22, mb = 52;
  const max = Math.max(1, ...datos.map((d) => d.valor));
  // Escala "bonita": 4 intervalos con paso entero 1, 2, 5, 10, 20, 25, 50, 100...
  const crudo = max / 4;
  const base = Math.pow(10, Math.floor(Math.log10(crudo)));
  const paso = [1, 2, 2.5, 5, 10].map((m) => m * base).find((p) => p >= crudo && Number.isInteger(p)) || Math.ceil(crudo);
  const techo = paso * 4;
  const ancho = (W - mi - md) / datos.length;
  const barra = Math.min(56, ancho * 0.62);
  const svg = s("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-labelledby": `${id}-t ${id}-d`, class: "grafica" });
  svg.append(s("title", { id: `${id}-t` }, titulo));
  svg.append(s("desc", { id: `${id}-d` }, datos.map((d) => `${d.etiqueta}: ${d.valor}`).join("; ")));
  for (let i = 0; i <= 4; i += 1) {
    const y = H - mb - ((H - mb - ms) * i) / 4;
    svg.append(s("line", { x1: mi, x2: W - md, y1: y, y2: y, class: "g-eje" }));
    svg.append(s("text", { x: mi - 6, y: y + 4, "text-anchor": "end", class: "g-txt" }, String(paso * i)));
  }
  datos.forEach((d, i) => {
    const h = ((H - mb - ms) * d.valor) / techo;
    const x = mi + ancho * i + (ancho - barra) / 2;
    const y = H - mb - h;
    const r = s("rect", { x, y, width: barra, height: Math.max(h, d.valor > 0 ? 1 : 0), rx: 3, class: "g-barra" });
    r.append(s("title", {}, `${d.etiqueta}: ${d.valor}${unidad}`));
    svg.append(r);
    svg.append(s("text", { x: x + barra / 2, y: y - 5, "text-anchor": "middle", class: "g-valor" }, String(d.valor)));
    const et = d.etiqueta.length > 28 ? `${d.etiqueta.slice(0, 27)}…` : d.etiqueta;
    const palabras = et.split(" ");
    const corte = et.length > 11 && palabras.length > 1 ? Math.ceil(palabras.length / 2) : palabras.length;
    const linea1 = palabras.slice(0, corte).join(" ");
    const linea2 = palabras.slice(corte).join(" ");
    const t = s("text", { x: x + barra / 2, y: H - mb + 16, "text-anchor": "middle", class: "g-txt" });
    t.append(s("tspan", { x: x + barra / 2, dy: 0 }, linea1));
    if (linea2) t.append(s("tspan", { x: x + barra / 2, dy: 13 }, linea2));
    svg.append(t);
  });
  contenedor.append(svg);
  const tabla = document.createElement("table");
  tabla.className = "visually-hidden";
  const cap = document.createElement("caption");
  cap.textContent = titulo;
  tabla.append(cap);
  for (const d of datos) {
    const tr = document.createElement("tr");
    const th = document.createElement("th"); th.scope = "row"; th.textContent = d.etiqueta;
    const td = document.createElement("td"); td.textContent = String(d.valor);
    tr.append(th, td); tabla.append(tr);
  }
  contenedor.append(tabla);
}
