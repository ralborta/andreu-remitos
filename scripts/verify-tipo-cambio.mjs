#!/usr/bin/env node
/**
 * Detección de boletas chilenas (RUT / Torres / +56) y no peajes AR "RUTAS".
 * Uso: node scripts/verify-tipo-cambio.mjs
 */
import assert from "node:assert/strict";
import { pareceComprobanteChileno, convertirClpAArs } from "../lib/tipo-cambio.mjs";

const ocrLiberacion = `TORRES
MULTINACIONAL
LIMITADA
CELULAR: +56 9 49838908 / +56 9 64465998
MAIL: REPLOSANDES@HOTMAIL.COM
ID: 68408
Cliente: TRANSPORTES FELIPE ANDREU E HIJOS S.A. -- PAUT:2290
Tramite
LIBERACION TRANSPORTES PROPIOS
Total
$ 18000,0
Firma operador: Rut: 28.348.702-4`;

const ocrLastre = `TORRES MULTINACIONAL LIMITADA
ID: 68410
LASTRE 2026
exportacion
Total $ 7000,0
Firma operador: RUT: 28.348.702-4`;

assert.equal(pareceComprobanteChileno({ ocrTexto: ocrLiberacion }), true);
assert.equal(pareceComprobanteChileno({ ocrTexto: ocrLastre }), true);
assert.equal(pareceComprobanteChileno({ ocrTexto: "Firma operador: Ruti: 28.348.702-4" }), true);
assert.equal(pareceComprobanteChileno({ ocrTexto: "CELULAR: +56 9 49838908" }), true);
assert.equal(pareceComprobanteChileno({ texto: "RUT 77.142.609-3" }), true);
assert.equal(
  pareceComprobanteChileno({
    ocrTexto: "ENTE DE CONTROL DE RUTAS PROVINCIALES\nC.U.I.T. Nro.: 30707017630\nTOTAL 7000.00",
  }),
  false,
);
assert.equal(convertirClpAArs(18000, 1.5518), 27932.4);
assert.equal(convertirClpAArs(7000, 1.572), 11004);

console.log("OK verify-tipo-cambio");
