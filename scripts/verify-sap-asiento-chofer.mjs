#!/usr/bin/env node
import assert from "node:assert/strict";
import {
  buildPurchaseInvoiceRendicion,
  empresaYCuentaChofer,
  isTestCompanyDb,
} from "../lib/sap-b1-rendicion.mjs";

const felipe = empresaYCuentaChofer({
  cuenta_fasa: "1.1.100.10.070",
  cuenta_tasa: null,
  nombre: "ABALLAY, ESTEBAN ANDRES",
});
assert.equal(felipe.empresa, "felipe");
assert.equal(felipe.cuentaChofer, "1.1.100.10.070");
assert.equal(isTestCompanyDb(felipe.companyDb), true);

const trans = empresaYCuentaChofer({ cuenta_tasa: "1.1.100.10.056", cuenta_fasa: null });
assert.equal(trans.empresa, "transporte");
assert.equal(trans.cuentaChofer, "1.1.100.10.056");

const built = buildPurchaseInvoiceRendicion({
  gasto: {
    codigo: "RG-0001",
    categoria: "peaje",
    monto: 400,
    nro_t: "999001",
    punto_venta: "0009",
    chofer_nombre: "ABALLAY, ESTEBAN ANDRES",
    nro_viaje_delfos: "79042",
    cuit_proveedor: "30-70701769-0",
    fecha_comprobante: "2026-11-19",
  },
  chofer: { cuenta_fasa: "1.1.100.10.070" },
});
assert.equal(built.ok, true);
assert.equal(built.preview.cuentaChofer, "1.1.100.10.070");
assert.equal(built.preview.cuentaConcepto, "4.4.006.02.002");
assert.equal(built.invoice.CashAccount, "1.1.100.10.070");
assert.equal(built.invoice.DocumentLines[0].AccountCode, "4.4.006.02.002");
assert.equal(built.invoice.DocumentLines[0].ItemCode, "Z-T0001");

const chile = buildPurchaseInvoiceRendicion({
  gasto: {
    codigo: "RG-0002",
    categoria: "peaje",
    monto: 11000,
    moneda_origen: "CLP",
    tc_clp_ars: 1.9,
    chofer_nombre: "LAUREL, GUSTAVO",
  },
  chofer: { cuenta_fasa: "1.1.100.10.081" },
});
assert.match(String(chile.invoice.Comments), /Viaje Chile/i);

const sinCuenta = buildPurchaseInvoiceRendicion({
  gasto: { codigo: "RG-0003", categoria: "peaje", monto: 100 },
  chofer: {},
});
assert.equal(sinCuenta.ok, false);

console.log("OK verify-sap-asiento-chofer");
