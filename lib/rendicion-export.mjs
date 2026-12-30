/**
 * Exportación de rendiciones / gastos → planilla Excel (mesa + ERP).
 */
import {
  gastoYaEnSap,
  labelCategoria,
  labelEstadoGasto,
  moneyAR,
} from "./rendicion.mjs";

/** Columnas operativas (mesa de control). */
export const RENDICION_MESA_COLUMNS = [
  { key: "codigo", header: "Código", width: 88 },
  { key: "fecha", header: "Fecha", width: 100 },
  { key: "chofer", header: "Chofer", width: 140 },
  { key: "telefono", header: "Teléfono", width: 120 },
  { key: "categoria", header: "Categoría", width: 140 },
  { key: "monto", header: "Monto", width: 100 },
  { key: "moneda", header: "Moneda", width: 72 },
  { key: "proveedor", header: "Proveedor / detalle", width: 180 },
  { key: "descripcion", header: "Descripción", width: 200 },
  { key: "viaje", header: "Viaje / remito", width: 120 },
  { key: "nro_viaje_delfos", header: "Nº viaje Delfos", width: 120 },
  { key: "viaje_documento", header: "Viaje en documento", width: 120 },
  { key: "punto_venta", header: "Punto venta", width: 96 },
  { key: "nro_t", header: "Nº T", width: 96 },
  { key: "estado", header: "Estado", width: 140 },
  { key: "en_sap", header: "En SAP", width: 88 },
  { key: "posible_duplicado", header: "Posible duplicado de", width: 160 },
  { key: "info_detallada", header: "Info detallada", width: 180 },
  { key: "nota_chofer", header: "Nota chofer", width: 160 },
  { key: "nota_aprobacion", header: "Nota aprobación / rechazo", width: 180 },
  { key: "aprobado_por", header: "Aprobado por", width: 120 },
  { key: "comprobante_url", header: "URL comprobante", width: 200 },
  { key: "creado", header: "Creado", width: 140 },
];

/**
 * Columnas para importación ERP / liquidación
 * (headers ASCII estables, sin acentos).
 */
export const RENDICION_ERP_COLUMNS = [
  { key: "codigo", header: "CodigoGasto", width: 96 },
  { key: "fecha_iso", header: "Fecha", width: 100 },
  { key: "chofer", header: "Chofer", width: 140 },
  { key: "telefono", header: "Telefono", width: 120 },
  { key: "categoria_id", header: "CategoriaId", width: 120 },
  { key: "categoria", header: "Categoria", width: 140 },
  { key: "monto_num", header: "Monto", width: 96 },
  { key: "moneda", header: "Moneda", width: 72 },
  { key: "proveedor", header: "Proveedor", width: 160 },
  { key: "descripcion", header: "Descripcion", width: 200 },
  { key: "viaje", header: "ViajeRef", width: 120 },
  { key: "nro_viaje_delfos", header: "NroViajeDelfos", width: 120 },
  { key: "viaje_documento", header: "ViajeDocumento", width: 120 },
  { key: "punto_venta", header: "PuntoVenta", width: 96 },
  { key: "nro_t", header: "NroT", width: 96 },
  { key: "iva_pct", header: "IvaPct", width: 72 },
  { key: "rae", header: "RAE", width: 56 },
  { key: "estado_id", header: "EstadoId", width: 120 },
  { key: "estado", header: "Estado", width: 140 },
  { key: "info_detallada", header: "InfoDetallada", width: 180 },
  { key: "nota_chofer", header: "NotaChofer", width: 160 },
  { key: "nota_aprobacion", header: "NotaAprobacion", width: 180 },
  { key: "aprobado_por", header: "AprobadoPor", width: 120 },
  { key: "comprobante_url", header: "UrlComprobante", width: 200 },
  { key: "creado_iso", header: "CreatedAt", width: 160 },
];

function fmtFechaCorta(raw) {
  if (!raw) return "";
  try {
    if (/^\d{4}-\d{2}-\d{2}$/.test(String(raw))) {
      const [y, m, d] = String(raw).split("-");
      return `${d}/${m}/${y}`;
    }
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) return String(raw);
    return d.toLocaleDateString("es-AR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  } catch {
    return String(raw);
  }
}

function fechaIso(raw) {
  if (!raw) return "";
  const s = String(raw).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  try {
    const d = new Date(s);
    if (Number.isNaN(d.getTime())) return s;
    return d.toISOString().slice(0, 10);
  } catch {
    return s;
  }
}

export function infoDetalladaRendicion(row = {}) {
  const parts = [];
  if (String(row.moneda_origen || "").toUpperCase() === "CLP") {
    const tc = row.tc_clp_ars != null ? Number(row.tc_clp_ars) : null;
    parts.push("Viaje Chile");
    if (Number.isFinite(tc)) parts.push(`TC ${tc}`);
    if (row.chofer_nombre) parts.push(row.chofer_nombre);
  }
  if (row.nro_correlativo) parts.push(`Comida ${row.nro_correlativo}`);
  return parts.join(" · ");
}

function mapRow(row) {
  const fechaRaw = row.fecha_comprobante || row.created_at || "";
  return {
    codigo: row.codigo || "",
    fecha: fmtFechaCorta(fechaRaw),
    fecha_iso: fechaIso(fechaRaw),
    chofer: row.chofer_nombre || "",
    telefono: row.telefono || "",
    categoria_id: row.categoria || "",
    categoria: labelCategoria(row.categoria),
    monto: row.monto != null ? moneyAR(row.monto) : "",
    monto_num: row.monto != null && Number.isFinite(Number(row.monto)) ? Number(row.monto) : "",
    moneda: row.moneda || "ARS",
    proveedor: row.proveedor || "",
    descripcion: row.descripcion || "",
    viaje: row.nro_viaje_delfos || row.viaje_ref || row.remito_ref || "",
    nro_viaje_delfos: row.nro_viaje_delfos || "",
    viaje_documento: row.viaje_documento || "",
    punto_venta: row.punto_venta || "",
    nro_t: row.nro_t || row.nro_correlativo || "",
    info_detallada: infoDetalladaRendicion(row),
    iva_pct: row.iva_pct ?? "",
    rae: row.rae ? "SI" : "",
    estado_id: row.estado || "",
    estado: labelEstadoGasto(row.estado),
    en_sap: gastoYaEnSap(row) ? "SI" : "",
    nota_chofer: row.nota_chofer || "",
    nota_aprobacion: row.nota_aprobacion || "",
    aprobado_por: row.aprobado_por || "",
    comprobante_url: row.imagen_url || "",
    creado: fmtFechaCorta(row.created_at),
    creado_iso: row.created_at || "",
  };
}

export function filasAoaRendicion(filas, columnas) {
  const headers = columnas.map((c) => c.header);
  const keys = columnas.map((c) => c.key);
  return [headers, ...filas.map((f) => keys.map((k) => f[k] ?? ""))];
}

/**
 * @param {object[]} rows — filas del store (snake_case)
 * @param {{ formato?: "mesa" | "erp", duplicados?: Map<string, string[]> }} opts
 */
export function buildPlanillaRendicion(rows, opts = {}) {
  const formato = opts.formato === "erp" ? "erp" : "mesa";
  const columnas = formato === "erp" ? RENDICION_ERP_COLUMNS : RENDICION_MESA_COLUMNS;
  const fuente =
    formato === "erp" ? (rows || []).filter((r) => !gastoYaEnSap(r)) : rows || [];
  const filas = fuente.map((r) => ({
    ...mapRow(r),
    posible_duplicado: (opts.duplicados?.get(r.id) || []).join(", "),
  }));
  return {
    formato,
    columnas,
    filas,
    meta: {
      total: filas.length,
      generado_en: new Date().toISOString(),
    },
  };
}
