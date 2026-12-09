#!/usr/bin/env node
/**
 * Reclamo Antonela: algunos remitos de mes 11 no se pueden modificar/guardar.
 * - Destino TRON 28 no puede matchear TRON 37.
 * - Nro legal 001-00001605 no se come como copia -05.
 */
import assert from "node:assert/strict";
import { findLocalidad, numeroTron } from "../lib/planilla-common.mjs";
import { normalizarNroRemitoGuia } from "../lib/sanitizar-campos-remito.mjs";

const beraldi = [
  { nombre: "TRON-22", codigo: "2944" },
  { nombre: "TRON 37", codigo: "TRON 37" },
  { nombre: "TRON-21", codigo: "2741" },
  { nombre: "TRON-20", codigo: "2994" },
  { nombre: "TRON-27", codigo: "2993" },
  { nombre: "LOMA CAMPANA-YPF", codigo: "1722" },
  { nombre: "TACKER-03", codigo: "2901" },
];

assert.equal(numeroTron("TRON 28"), "28");
assert.equal(numeroTron("TRON-28"), "28");
assert.equal(numeroTron("TRON 15-CIMSA"), "15");
assert.equal(findLocalidad(beraldi, "TRON 37")?.nombre, "TRON 37");
assert.equal(findLocalidad(beraldi, "TRON-21")?.nombre, "TRON-21");
assert.equal(findLocalidad(beraldi, "LOMA CAMPANA")?.nombre, "LOMA CAMPANA-YPF");
assert.equal(findLocalidad(beraldi, "TRON 22")?.nombre, "TRON-22");
assert.equal(findLocalidad(beraldi, "TRON 28"), null, "TRON 28 no debe caer en otro TRON");
assert.equal(findLocalidad(beraldi, "TRON-28"), null);

assert.equal(normalizarNroRemitoGuia("00177056-4", { tenant: "beraldi" }), "00177056-4");
assert.equal(normalizarNroRemitoGuia("00189131-3", { tenant: "beraldi" }), "00189131-3");
assert.equal(
  normalizarNroRemitoGuia("001-00001605", { tenant: "beraldi" }),
  "001-00001605",
  "remito legal no es copia manuscrita",
);
assert.equal(
  normalizarNroRemitoGuia("00009-001-00001605", { tenant: "beraldi" }),
  "001-00001605",
);

console.log("OK verify-remito-guardar-maestros");
