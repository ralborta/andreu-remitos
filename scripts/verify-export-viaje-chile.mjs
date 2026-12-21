#!/usr/bin/env node
import assert from "node:assert/strict";
import { infoDetalladaRendicion, buildPlanillaRendicion } from "../lib/rendicion-export.mjs";

assert.equal(infoDetalladaRendicion({ descripcion: "peaje" }), "");
assert.match(
  infoDetalladaRendicion({
    moneda_origen: "CLP",
    tc_clp_ars: 1.9,
    chofer_nombre: "LAUREL, GUSTAVO",
  }),
  /Viaje Chile · TC 1\.9/,
);

const plan = buildPlanillaRendicion(
  [
    {
      codigo: "RG-1",
      moneda_origen: "CLP",
      tc_clp_ars: 1.55,
      chofer_nombre: "X",
      monto: 100,
    },
  ],
  { formato: "erp" },
);
assert.ok(plan.columnas.some((c) => c.key === "info_detallada"));
assert.match(String(plan.filas[0].info_detallada), /Viaje Chile/);

console.log("OK verify-export-viaje-chile");
