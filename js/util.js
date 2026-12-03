const hora = new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit", second: "2-digit" });
const fechaHora = new Intl.DateTimeFormat(undefined, { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
const fecha = new Intl.DateTimeFormat(undefined, { weekday: "short", day: "2-digit", month: "short" });

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const horaLocal = (iso) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? "" : hora.format(d); };
export const fechaHoraLocal = (iso) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? "" : fechaHora.format(d); };
export const numero = (n) => (typeof n === "number" && Number.isFinite(n) ? n.toLocaleString() : "—");

/** "YYYY-MM-DD" (UTC, como lo entrega la API) -> etiqueta corta sin desfase de zona horaria. */
export function etiquetaDia(yyyyMmDd) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(yyyyMmDd));
  if (!m) return String(yyyyMmDd);
  return fecha.format(new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], 12)));
}

/** Medianoche LOCAL de una fecha <input type=date> expresada en UTC ISO. offsetDias=1 -> inicio del dia siguiente. */
export function limiteLocalAUtc(yyyyMmDd, offsetDias = 0) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(yyyyMmDd || ""));
  if (!m) return null;
  const d = new Date(+m[1], +m[2] - 1, +m[3] + offsetDias, 0, 0, 0, 0);
  return Number.isNaN(d.getTime()) ? null : d.toISOString().replace(/\.\d{3}Z$/, "Z");
}

export const corto = (uuid) => String(uuid).slice(0, 8);
