/**
 * Asiento de rendición → SAP B1 (factura de proveedor).
 * Haber: cuenta mayor del chofer. Debe: cuenta del concepto (peaje, etc.).
 * Nunca postear CompanyDB que no sea TEST_*.
 */

export const SAP_CARD_GENERICO = "P30999999006";
export const SAP_COSTING_DEFAULT = "GRAL-L";
export const SAP_SERIES_ARG = 14;

const DB_FELIPE_TEST = "TEST_FELIPE_ANDREU_110526";
const DB_TRANSPORTE_TEST = "TEST_TRANS_ANDREU";

export const CONCEPTOS_SAP = {
  peaje: {
    itemCode: "Z-T0001",
    accountCode: "4.4.006.02.002",
    taxCode: "IVA_21",
    costingCode: SAP_COSTING_DEFAULT,
    label: "Peajes",
  },
  rae: {
    itemCode: "Z-TRA035",
    accountCode: "4.4.006.02.002",
    taxCode: "IVA_NG",
    costingCode: SAP_COSTING_DEFAULT,
    label: "Peaje no gravado (RAE)",
  },
  otro: {
    itemCode: "Z-T0013",
    accountCode: "4.4.006.02.002",
    taxCode: "IVA_21",
    costingCode: SAP_COSTING_DEFAULT,
    label: "Gastos de viaje",
  },
};

export function isTestCompanyDb(db) {
  return /^TEST_/i.test(String(db || "").trim());
}

export function companyDbFelipe() {
  return process.env.SAP_B1_DB_FELIPE?.trim() || DB_FELIPE_TEST;
}

export function companyDbTransporte() {
  return process.env.SAP_B1_DB_TRANSPORTE?.trim() || DB_TRANSPORTE_TEST;
}

/** cuenta_fasa = Felipe; cuenta_tasa = Transportes. */
export function empresaYCuentaChofer(chofer = {}) {
  const fasa = String(chofer.cuenta_fasa || "").trim() || null;
  const tasa = String(chofer.cuenta_tasa || "").trim() || null;
  if (fasa && !tasa) {
    return {
      empresa: "felipe",
      empresaLabel: "Felipe Andreu e Hijos",
      cuentaChofer: fasa,
      companyDb: companyDbFelipe(),
    };
  }
  if (tasa && !fasa) {
    return {
      empresa: "transporte",
      empresaLabel: "Transportes Andreu",
      cuentaChofer: tasa,
      companyDb: companyDbTransporte(),
    };
  }
  if (fasa && tasa) {
    return {
      empresa: null,
      cuentaChofer: null,
      companyDb: null,
      error: "El chofer tiene cuenta en Felipe y en Transportes; hay que dejar una sola.",
    };
  }
  return {
    empresa: null,
    cuentaChofer: null,
    companyDb: null,
    error: "El chofer no tiene cuenta contable (Felipe/Transportes).",
  };
}

export function conceptoSap(categoria) {
  const cat = String(categoria || "").toLowerCase();
  if (cat === "peaje") return CONCEPTOS_SAP.peaje;
  return CONCEPTOS_SAP.otro;
}

export function cardCodeDesdeCuit(cuit) {
  const d = String(cuit || "").replace(/\D/g, "");
  if (d.length >= 10) return `P${d}`;
  return null;
}

function folioNumero(nroT) {
  const n = Number(String(nroT || "").replace(/\D/g, ""));
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** Argentina localization: PurchaseInvoice exige PointOfIssueCode. En TEST los docs usan "1". */
export const SAP_POI_DEFAULT = "1";

function puntoVentaCode(pv) {
  const d = String(pv || "").replace(/\D/g, "");
  if (!d || d.length > 5) return SAP_POI_DEFAULT;
  return d.replace(/^0+(?=\d)/, "") || SAP_POI_DEFAULT;
}

function fechaDoc(iso) {
  const s = String(iso || "").trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  return null;
}

/**
 * Payload Service Layer (sin postear).
 * @returns {{ ok: boolean, error?: string, skip?: boolean, preview: object, invoice?: object }}
 */
export function buildPurchaseInvoiceRendicion({ gasto, chofer } = {}) {
  const g = gasto || {};
  const monto = Number(g.monto);
  if (g.categoria === "combustible" && (!Number.isFinite(monto) || monto === 0)) {
    return {
      ok: true,
      skip: true,
      preview: { motivo: "Combustible cuenta corriente (importe 0): no va a SAP." },
    };
  }
  if (!Number.isFinite(monto) || monto <= 0) {
    return {
      ok: false,
      error: "Sin importe para SAP.",
      preview: { codigo: g.codigo, chofer: g.chofer_nombre, motivo: "Sin importe para SAP." },
    };
  }

  const emp = empresaYCuentaChofer(chofer);
  if (emp.error) {
    return {
      ok: false,
      error: emp.error,
      preview: {
        codigo: g.codigo,
        chofer: g.chofer_nombre,
        motivo: emp.error,
      },
    };
  }

  const concepto = conceptoSap(g.categoria);
  const card = cardCodeDesdeCuit(g.cuit_proveedor) || SAP_CARD_GENERICO;
  const fecha = fechaDoc(g.fecha_comprobante) || fechaDoc(g.created_at);
  const folio = folioNumero(g.nro_t);
  const poi = puntoVentaCode(g.punto_venta);
  const comments = [
    g.codigo,
    g.nro_viaje_delfos ? `Viaje ${g.nro_viaje_delfos}` : null,
    g.chofer_nombre,
    g.moneda_origen === "CLP" && g.tc_clp_ars != null
      ? `Viaje Chile TC ${g.tc_clp_ars}`
      : null,
    g.nro_correlativo ? `Comida ${g.nro_correlativo}` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  const raeMonto =
    g.rae && g.monto_rae != null && Number(g.monto_rae) > 0 ? Number(g.monto_rae) : 0;
  const gravado = Math.max(0, monto - raeMonto);
  const neto21 = Math.round((gravado / 1.21) * 100) / 100;

  const lines = [
    {
      ItemCode: concepto.itemCode,
      Quantity: 1,
      UnitPrice: concepto.taxCode === "IVA_21" ? neto21 : gravado,
      TaxCode: concepto.taxCode,
      VatGroup: concepto.taxCode,
      AccountCode: concepto.accountCode,
      CostingCode: concepto.costingCode,
    },
  ];
  if (raeMonto > 0) {
    const rae = CONCEPTOS_SAP.rae;
    lines.push({
      ItemCode: rae.itemCode,
      Quantity: 1,
      UnitPrice: raeMonto,
      TaxCode: rae.taxCode,
      VatGroup: rae.taxCode,
      AccountCode: rae.accountCode,
      CostingCode: rae.costingCode,
    });
  }

  const invoice = {
    CardCode: card,
    DocDate: fecha,
    DocDueDate: fecha,
    TaxDate: fecha,
    Comments: comments.slice(0, 250),
    JournalMemo: comments.slice(0, 50),
    Series: SAP_SERIES_ARG,
    Letter: "fLetterA",
    CashAccount: emp.cuentaChofer,
    CashSum: monto,
    NumAtCard: String(g.codigo || "").slice(0, 100) || undefined,
    DocumentLines: lines,
  };
  if (folio != null) invoice.FolioNumber = folio;
  invoice.PointOfIssueCode = poi || SAP_POI_DEFAULT;

  return {
    ok: true,
    skip: false,
    preview: {
      codigo: g.codigo,
      chofer: g.chofer_nombre,
      empresa: emp.empresaLabel,
      companyDb: emp.companyDb,
      cuentaChofer: emp.cuentaChofer,
      cuentaConcepto: concepto.accountCode,
      concepto: concepto.label,
      item: concepto.itemCode,
      socio: card,
      monto,
      viaje: g.nro_viaje_delfos || null,
      nroT: g.nro_t || null,
      poi: invoice.PointOfIssueCode,
      testDb: isTestCompanyDb(emp.companyDb),
    },
    invoice,
    companyDb: emp.companyDb,
  };
}
