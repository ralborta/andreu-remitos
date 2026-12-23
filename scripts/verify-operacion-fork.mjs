#!/usr/bin/env node
/**
 * Fork viaje → REMITO | GASTOS y moneda ARG/CLP.
 * Uso: node scripts/verify-operacion-fork.mjs
 */
import assert from "node:assert/strict";
import {
  extraerTipoCambio,
  hintMonedaLote,
  interpretarMoneda,
  interpretarTipoOperacion,
  mensajeForkRemitoGastos,
  parseAsignacionViaje,
} from "../lib/rendicion-wa.mjs";
import { interpretarRespuestaTipoDocumento } from "../lib/documento-andreu.mjs";

assert.equal(parseAsignacionViaje("viaje 79042"), "79042");
assert.equal(parseAsignacionViaje("nro viaje 79042"), "79042");
assert.equal(parseAsignacionViaje("PL-003515"), "PL-003515");
assert.equal(parseAsignacionViaje("viaje PL-003515"), "PL-003515");
assert.equal(parseAsignacionViaje("24831"), null);
assert.equal(parseAsignacionViaje("gastos"), null);
assert.equal(parseAsignacionViaje("te mando el remito"), null);

assert.equal(interpretarTipoOperacion("REMITO"), "remito");
assert.equal(interpretarTipoOperacion("gastos"), "gastos");
assert.equal(interpretarTipoOperacion("GASTO"), "gastos");
assert.equal(interpretarTipoOperacion("hola"), null);

assert.equal(interpretarRespuestaTipoDocumento("gastos"), "gasto");
assert.equal(interpretarRespuestaTipoDocumento("GASTOS"), "gasto");

assert.equal(interpretarMoneda("ARG"), "ARS");
assert.equal(interpretarMoneda("CLP"), "CLP");
assert.match(hintMonedaLote("CLP"), /\*ARG\*/);
assert.match(hintMonedaLote(null), /\*CLP\*/);
assert.equal(interpretarMoneda("peso chileno"), "CLP");
assert.equal(extraerTipoCambio("1.9"), 1.9);
assert.equal(extraerTipoCambio("1,9"), 1.9);
assert.equal(extraerTipoCambio("ARG"), null);

const fork = mensajeForkRemitoGastos({ chofer: "Alcalde Eduardo", viaje: "PL-003515" });
assert.match(fork, /Alcalde Eduardo/);
assert.match(fork, /PL-003515/);
assert.match(fork, /REMITO/);
assert.match(fork, /GASTOS/);

console.log("OK verify-operacion-fork");
