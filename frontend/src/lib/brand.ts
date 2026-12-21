/** Marca Empliados Logística / Empliados Logistics Cloud (rama demo). Andreu prod usa otra rama. */
export const BRAND = {
  /** empliados | andreu — separa reglas de negocio entre productos. */
  productId: "empliados" as const,
  /** Empresa / marca (header derecha). */
  name: "Empliados Logística",
  shortName: "Empliados",
  tagline: "Logistics Cloud",
  logoPath: "/brand/empliados-logistica.png",
  /** Producto (sidebar / login). */
  productName: "Empliados Logistics Cloud",
  productLogoPath: "/brand/empliados-logo.png",
  /** Un solo cliente de remitos; pipeline Document AI = TSB. */
  remitoTenantSlug: "tsb" as const,
  remitoTenantLabel: "TransitOne",
  productLine: "Mesa de control",
  primary: "#0a1628",
  accent: "#00b8c4",
  features: {
    rendicionRequireNroViajeDelfos: false,
  },
};
