#!/usr/bin/env node
/**
 * Corina de baja — mensaje y flag.
 * Uso: node scripts/verify-corina-fuera-servicio.mjs
 */
import assert from "node:assert/strict";
import {
  corinaFueraDeServicio,
  mensajeCorinaFueraDeServicio,
  mensajeCorinaFueraConAlternativas,
  mensajeMenuChofer,
  mensajeSaludo,
  pareceIntentoRemitoCorina,
} from "../lib/builderbot-webhook.mjs";

process.env.PRODUCT_PROFILE = "andreu";
delete process.env.CORINA_FUERA_DE_SERVICIO;
assert.equal(corinaFueraDeServicio(), true);

process.env.CORINA_FUERA_DE_SERVICIO = "false";
assert.equal(corinaFueraDeServicio(), false);

process.env.CORINA_FUERA_DE_SERVICIO = "true";
assert.equal(corinaFueraDeServicio(), true);

const msg = mensajeCorinaFueraDeServicio();
assert.match(msg, /ya no está en servicio/i);
assert.match(msg, /Gracias/i);

const menu = mensajeSaludo("corina", "SUAREZ");
assert.match(menu, /Hola SUAREZ/i);
assert.match(menu, /Rendición/i);
assert.doesNotMatch(menu, /ya no está en servicio/i);
assert.equal(menu, mensajeMenuChofer("SUAREZ"));

assert.equal(pareceIntentoRemitoCorina("Hola"), false);
assert.equal(pareceIntentoRemitoCorina("corina"), true);
assert.equal(pareceIntentoRemitoCorina("Cervecería"), true);

const alt = mensajeCorinaFueraConAlternativas();
assert.match(alt, /Beraldi/i);
assert.match(alt, /hoja de ruta/i);

console.log("OK verify-corina-fuera-servicio");
