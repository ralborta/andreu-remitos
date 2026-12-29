#!/usr/bin/env node
import assert from "node:assert/strict";
import { findChoferParaRendicionSap } from "../lib/maestros-match.mjs";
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
assert.equal(built.invoice.PointOfIssueCode, "9");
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
assert.equal(chile.invoice.PointOfIssueCode, "1");

const sinCuenta = buildPurchaseInvoiceRendicion({
  gasto: { codigo: "RG-0003", categoria: "peaje", monto: 100 },
  chofer: {},
});
assert.equal(sinCuenta.ok, false);

const maestros = [
  { nombre: "GUIMIL, ALEJANDRO", cuenta_fasa: "1.1.100.10.090", telefono: "5491" },
  { nombre: "GUIMIL, ALEJANDRO", cuenta_fasa: "1.1.100.10.090", telefono: "5491" },
  { nombre: "GUIMIL, ALEJANDRO", cuenta_fasa: "1.1.100.10.090", telefono: "5491" },
  { nombre: "LAUREL, GUSTAVO", cuenta_fasa: "1.1.100.10.081" },
  { nombre: "LAUREL, HORACIO", cuenta_fasa: "1.1.100.10.047" },
  { nombre: "GENESTAL, FERNANDO", cuenta_tasa: "1.1.100.10.075" },
  { nombre: "GENESTAL, FERNANDO", cuenta_tasa: "1.1.100.10.075" },
  { nombre: "OCAMPO, MAURICIO ADRIAN", cuenta_tasa: "1.1.100.10.037" },
  { nombre: "ROSALES, MAURICIO", cuenta_tasa: "1.1.100.10.197" },
  { nombre: "FRITES, DAVID", cuenta_tasa: "1.1.100.10.034" },
  { nombre: "FRITES, DAVID", cuenta_tasa: "1.1.100.10.034" },
  { nombre: "DAVECCHI, CRISTIAN ANSELMO", cuenta_fasa: "1.1.100.10.057" },
  { nombre: "GUIDOLI, SERGIO", cuenta_tasa: "1.1.100.10.036" },
  { nombre: "FORQUERA, RODOLFO", cuenta_tasa: "1.1.100.10.063", telefono: "5492615543540" },
];

assert.equal(findChoferParaRendicionSap(maestros, { nombre: "Guimil Alejandro" }).chofer?.nombre, "GUIMIL, ALEJANDRO");
assert.equal(findChoferParaRendicionSap(maestros, { nombre: "Laurel Gustavo" }).chofer?.nombre, "LAUREL, GUSTAVO");
assert.equal(findChoferParaRendicionSap(maestros, { nombre: "Genestal" }).chofer?.nombre, "GENESTAL, FERNANDO");
assert.equal(findChoferParaRendicionSap(maestros, { nombre: "Ocampo Mauricio" }).chofer?.nombre, "OCAMPO, MAURICIO ADRIAN");
assert.equal(findChoferParaRendicionSap(maestros, { nombre: "Ocampo Muricio" }).chofer?.nombre, "OCAMPO, MAURICIO ADRIAN");
assert.equal(findChoferParaRendicionSap(maestros, { nombre: "Frites" }).chofer?.nombre, "FRITES, DAVID");
assert.equal(findChoferParaRendicionSap(maestros, { nombre: "Davrcchi Cristian" }).chofer?.nombre, "DAVECCHI, CRISTIAN ANSELMO");
assert.equal(findChoferParaRendicionSap(maestros, { nombre: "Guidoli sergio" }).chofer?.nombre, "GUIDOLI, SERGIO");
assert.equal(
  findChoferParaRendicionSap(maestros, { telefono: "5492615543540", nombre: "Roly Forquera" }).chofer?.nombre,
  "FORQUERA, RODOLFO",
);
assert.equal(findChoferParaRendicionSap(maestros, { nombre: "Laurel" }).chofer, null);
assert.match(findChoferParaRendicionSap(maestros, { nombre: "Laurel" }).error || "", /más de un/i);
assert.equal(findChoferParaRendicionSap(maestros, { nombre: "Ricardo frites" }).chofer, null);
assert.equal(findChoferParaRendicionSap(maestros, { nombre: "vega gerardo" }).chofer, null);

console.log("OK verify-sap-asiento-chofer");
