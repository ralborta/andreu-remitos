#!/usr/bin/env node
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "comida-chile-"));
process.env.DATA_DIR = tmp;
const store = await import("../backend/src/db/rendicion-store.mjs");

const a = await store.crearGasto({
  categoria: "comida",
  moneda_origen: "CLP",
  monto_origen: 20000,
  monto: 32000,
  tc_clp_ars: 1.6,
  chofer_nombre: "Ocampo",
  nro_viaje_delfos: "PL-4165",
});
assert.equal(a.categoria, "comida");
assert.equal(a.nro_t, null);
assert.equal(a.nro_correlativo, "CH-C-00001");
assert.equal(store.claveDuplicadoGasto(a), null, "correlativo no es clave de duplicado");

const b = await store.crearGasto({
  categoria: "comida",
  moneda_origen: "CLP",
  monto_origen: 20000,
  monto: 32000,
  tc_clp_ars: 1.6,
  chofer_nombre: "Ocampo",
  nro_viaje_delfos: "PL-4165",
});
assert.equal(b.nro_correlativo, "CH-C-00002", "cada comida Chile tiene correlativo propio");
assert.notEqual(b.id, a.id, "mismo importe no bloquea la segunda comida");

const peaje = await store.crearGasto({
  categoria: "peaje",
  nro_t: "77881",
  monto: 400,
});
assert.equal(peaje.nro_correlativo, null);

const tc = await store.aplicarTcLote({
  ids: [a.id, b.id, peaje.id],
  tc_clp_ars: 1.9,
  editado_por: "Mayra",
});
assert.equal(tc.listos.length, 2);
assert.equal(tc.omitidos.length, 1);
assert.equal(Number(tc.listos[0].tc_clp_ars), 1.9);
assert.equal(Number(tc.listos[0].monto), Math.round(20000 * 1.9 * 100) / 100);

const arg = await store.actualizarGasto(a.id, { moneda_origen: "ARS" });
assert.equal(arg.moneda_origen, null);
assert.equal(arg.tc_clp_ars, null);
assert.equal(Number(arg.monto), 20000, "al pasar a ARG vuelve el importe del papel");

const otraVezClp = await store.actualizarGasto(a.id, {
  moneda_origen: "CLP",
  monto_origen: 20000,
  tc_clp_ars: 1.6,
});
assert.equal(otraVezClp.moneda_origen, "CLP");
assert.equal(Number(otraVezClp.monto), 32000);

console.log("OK verify-comida-chile");
