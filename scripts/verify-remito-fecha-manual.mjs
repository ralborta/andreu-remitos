#!/usr/bin/env node
/**
 * Reclamo Antonela (9/12): "lo guardo y no se guarda la modificación" en remito 00189128-4.
 * Causa: la validación Beraldi re-"ajustaba" la fecha al mes más cercano a la recepción,
 * incluso cuando la fecha la había escrito la mesa (03/11 → 03/12).
 */
import assert from "node:assert/strict";
import { sanearFechaRespectoRecepcion, validarCalidadBeraldi, validarFechaEditadaManual } from "../lib/validacion-calidad-beraldi.mjs";

const RECEPCION = "2026-12-09T14:13:10.176Z";
const base = { ot: "342593", km_inicial: "111761", km_final: "111799", peso_kg: 32574, origen: "X", tractor: "AH860KI", semi: "AG952QK" };

// Comportamiento OCR (sin edición manual) se mantiene: sigue ajustando.
assert.equal(sanearFechaRespectoRecepcion("2026-11-03", RECEPCION).iso, "2026-12-03");
assert.equal(validarCalidadBeraldi({ ...base, fecha_remito: "2026-11-03" }, { createdAt: RECEPCION }).fecha_remito, "2026-12-03");

// Edición manual: se respeta la fecha escrita por la mesa.
const man = validarCalidadBeraldi({ ...base, fecha_remito: "2026-11-03", _editado_manual: true }, { createdAt: RECEPCION });
assert.equal(man.fecha_remito, "2026-11-03", "fecha manual no se pisa");
assert.ok(!man.errores.some((e) => /fecha/i.test(e)), "fecha vieja manual no es error");
assert.ok(man.advertencias.some((a) => /anterior a la recepción/.test(a)));

// Cualquier mes: 20/11 manual no salta a 20/12 (antes daba error "demasiado a futuro").
const nov20 = validarCalidadBeraldi({ ...base, fecha_remito: "2026-11-20", _editado_manual: true }, { createdAt: RECEPCION });
assert.equal(nov20.fecha_remito, "2026-11-20");
assert.equal(nov20.errores.length, 0);

// Fecha a futuro o ilegible sigue siendo error aun siendo manual.
assert.equal(validarFechaEditadaManual("2026-12-20", RECEPCION).sospechosa, true);
assert.equal(validarFechaEditadaManual("basura", RECEPCION).iso, null);
// Dentro de rango: sin aviso.
assert.equal(validarFechaEditadaManual("2026-12-03", RECEPCION).aviso, undefined);

console.log("verify-remito-fecha-manual OK");
