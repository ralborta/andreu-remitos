/**
 * Dominio Rendición de gastos (SOL) — gastos menores del viaje.
 * Siempre sujetos a verificación humana.
 */

export const RENDICION_CATEGORIAS = [
  "combustible",
  "peaje",
  "comida",
  "arreglo_menor",
  "llantas",
  "aceite",
  "remolque",
  "auxilio_mecanico",
  "otro",
];

export const RENDICION_CATEGORIA_LABEL = {
  combustible: "Combustible / nafta",
  peaje: "Peaje",
  comida: "Comida",
  arreglo_menor: "Arreglo menor",
  llantas: "Llantas",
  aceite: "Aceite",
  remolque: "Remolque",
  auxilio_mecanico: "Auxilio mecánico",
  otro: "Otro",
};

/** Estados de un comprobante/gasto individual */
export const GASTO_ESTADOS = [
  "borrador",
  "pendiente_aprobacion",
  "aprobado",
  "rechazado",
];

export const GASTO_ESTADO_LABEL = {
  borrador: "Borrador",
  pendiente_aprobacion: "Pendiente aprobación",
  aprobado: "Aprobado",
  rechazado: "Rechazado",
};

export function labelCategoria(cat) {
  return RENDICION_CATEGORIA_LABEL[cat] || cat || "Otro";
}

export function labelEstadoGasto(est) {
  return GASTO_ESTADO_LABEL[est] || est || "—";
}

/** Asiento de prueba: existe en una base TEST_*, no en el SAP real. */
export function gastoEnSapTest(row) {
  return Boolean(row?.sap_docentry) && /^TEST_/i.test(String(row.sap_company || "").trim());
}

/** Ya está en el SAP real: marcado por la mesa o posteado fuera de TEST. */
export function gastoYaEnSap(row) {
  if (!row) return false;
  if (row.sap_importado_at) return true;
  return Boolean(row.sap_docentry) && !gastoEnSapTest(row);
}

export function moneyAR(n) {
  const v = Number(n);
  if (!Number.isFinite(v)) return "—";
  return new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 0,
  }).format(v);
}

export function moneyCLP(n) {
  const v = Number(n);
  if (!Number.isFinite(v)) return "—";
  return new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    maximumFractionDigits: 0,
  }).format(v);
}
