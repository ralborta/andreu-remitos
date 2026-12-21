#!/usr/bin/env node
import assert from "node:assert/strict";
import {
  parseAsignacionViaje,
  parseNroTicketRespuesta,
  necesitaNroT,
} from "../lib/rendicion-wa.mjs";
import { isTestCompanyDb } from "../lib/sap-b1-rendicion.mjs";

assert.equal(parseAsignacionViaje("viaje 79042"), "79042");
assert.equal(parseAsignacionViaje("abrir viaje 79042"), "79042");
assert.equal(parseAsignacionViaje("mismo viaje 79042"), "79042");
assert.equal(parseAsignacionViaje("79042"), null, "número suelto no es viaje salvo que el chofer ya lo haya usado");

assert.equal(parseNroTicketRespuesta("123456"), "123456");
assert.equal(parseNroTicketRespuesta("Nº T 0001234"), "0001234");
assert.equal(parseNroTicketRespuesta("listo"), null);

assert.equal(necesitaNroT({ monto: 400, nro_t: null }), true);
assert.equal(necesitaNroT({ monto: 400, nro_t: "12" }), false);
assert.equal(necesitaNroT({ monto: 400, moneda_origen: "CLP" }), false);
assert.equal(necesitaNroT({ combustible_cta_cte: true, monto: 0 }), false);

assert.equal(isTestCompanyDb("TEST_FELIPE_ANDREU_110526"), true);
assert.equal(isTestCompanyDb("FELIPE_ANDREU"), false);

console.log("OK verify-nro-t-y-reabrir");
