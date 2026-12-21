/** Marca Empliados Logística / Empliados Logistics Cloud (rama demo). Andreu prod usa otra rama. */
export const BRAND = {
  /** empliados | andreu — separa reglas de negocio entre productos. */
  productId: "empliados",
  name: "Empliados Logística",
  shortName: "Empliados",
  tagline: "Logistics Cloud",
  logoPath: "/brand/empliados-logistica.png",
  productName: "Empliados Logistics Cloud",
  productLogoPath: "/brand/empliados-logo.png",
  remitoTenantSlug: "tsb",
  remitoTenantLabel: "TransitOne",
  productLine: "Mesa de control",
  features: {
    /** Solo Andreu: no aprobar gasto sin nº viaje Delfos confirmado. */
    rendicionRequireNroViajeDelfos: false,
  },
};
