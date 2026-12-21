#!/usr/bin/env node
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "dup-nro-t-"));
process.env.DATA_DIR = tmp;
const store = await import("../backend/src/db/rendicion-store.mjs");

assert.equal(store.claveDuplicadoGasto({ nro_t: "0001234", monto: 5000 }), "nro:1234");
assert.equal(
  store.claveDuplicadoGasto({ nro_t: "1234", punto_venta: "0009", monto: 1 }),
  "pv:9|nro:1234",
);
assert.equal(store.claveDuplicadoGasto({ monto: 5000, proveedor: "YPF" }), null);

const a = await store.crearGasto({
  nro_t: "77881",
  punto_venta: "5",
  monto: 400,
  categoria: "peaje",
  telefono: "549111",
  chofer_nombre: "Uno",
});
const mismoNroOtroMonto = await store.buscarDuplicadoGasto({
  nro_t: "00077881",
  punto_venta: "0005",
  monto: 99999,
  telefono: "549222",
});
assert.equal(mismoNroOtroMonto?.id, a.id, "mismo Nº T = duplicado aunque cambie el monto o el chofer");

const otroPv = await store.buscarDuplicadoGasto({ nro_t: "77881", punto_venta: "6" });
assert.equal(otroPv, null, "otro punto de venta no es el mismo ticket");

const sinNro = await store.buscarDuplicadoGasto({ monto: 400, proveedor: "peaje" });
assert.equal(sinNro, null, "sin Nº T no se bloquea por monto");

await assert.rejects(
  () => store.crearGasto({ nro_t: "77881", punto_venta: "5", monto: 1 }),
  /duplicado/i,
);

await store.crearGasto({
  nro_t: "77881",
  punto_venta: "5",
  monto: 1,
  forzar_duplicado: true,
});

console.log("OK verify-duplicado-nro-t");
