/**
 * Reglas de Rendición por producto (Empliados vs Andreu).
 * Andreu exige confirmar nº viaje Delfos al aprobar; Empliados no.
 *
 * Fuente de verdad: PRODUCT_PROFILE env → BRAND.productId.
 * Compat: PRODUCT_PROFILE=sol (legacy Easypanel) se trata como empliados.
 */
import { BRAND } from "./brand.mjs";

function normalizeProductId(raw) {
  const v = String(raw || "")
    .trim()
    .toLowerCase();
  if (v === "andreu") return "andreu";
  // Legacy "sol" y nombre actual "empliados" → mismo perfil de producto.
  if (v === "empliados" || v === "sol") return "empliados";
  return null;
}

export function getProductId() {
  const fromEnv = normalizeProductId(process.env.PRODUCT_PROFILE);
  if (fromEnv) return fromEnv;
  const fromBrand = normalizeProductId(BRAND?.productId);
  if (fromBrand) return fromBrand;
  return "andreu";
}

/** Reglas runtime para store / API / UI (vía /meta). */
export function getRendicionRules() {
  const productId = getProductId();
  const isAndreu = productId === "andreu";

  return {
    productId,
    requireNroViajeDelfosOnApprove: isAndreu,
    suggestViajeFromRemitos: isAndreu,
    labelNroViaje: "Nº viaje Delfos",
    hintNroViaje:
      "Confirmá el número de viaje de Delfos. Los documentos pueden traer otros números que no sirven para anticipo/SAP.",
  };
}
