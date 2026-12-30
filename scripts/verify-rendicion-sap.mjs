#!/usr/bin/env node
/**
 * Verifica marca En SAP: filtro, cartel lógico, Excel ERP sin reimportar.
 *
 *   node scripts/verify-rendicion-sap.mjs
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { mapaPosiblesDuplicados } from "../lib/rendicion-duplicados.mjs";
import { gastoYaEnSap } from "../lib/rendicion.mjs";
import { buildPlanillaRendicion } from "../lib/rendicion-export.mjs";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "rendicion-sap-"));
process.env.DATA_DIR = tmp;

const store = await import("../backend/src/db/rendicion-store.mjs");

const base = {
  estado: "aprobado",
  categoria: "peaje",
  monto: 1000,
  telefono: "5491111111111",
  chofer_nombre: "Juan",
  fecha_comprobante: "2026-09-04",
  historial: [],
  created_at: "2026-09-04T12:00:00.000Z",
};
const rows = [
  { ...base, id: "P", codigo: "RG-1", estado: "pendiente_aprobacion", nro_t: "11111" },
  { ...base, id: "A", codigo: "RG-2", nro_t: "22222" },
  { ...base, id: "B", codigo: "RG-3", nro_t: "33333" },
  { ...base, id: "T", codigo: "RG-4", nro_t: "44444", sap_docentry: 88, sap_company: "TEST_TRANS_ANDREU" },
  { ...base, id: "R", codigo: "RG-5", nro_t: "55555", sap_docentry: 90, sap_company: "TRANS_ANDREU" },
];
fs.writeFileSync(path.join(tmp, "rendicion-gastos.json"), JSON.stringify(rows));
const codigosErp = async () =>
  buildPlanillaRendicion(await store.listGastos({ estado: "aprobado" }), { formato: "erp" }).filas.map((f) => f.codigo);

assert.equal(gastoYaEnSap(rows[3]), false, "TEST no es el SAP real");
assert.equal(gastoYaEnSap(rows[4]), true);
assert.deepEqual(await codigosErp(), ["RG-2", "RG-3", "RG-4"]);

await assert.rejects(() => store.marcarGastosSap({}), /Seleccion/, "sin selección no marca nada");
const res = await store.marcarGastosSap({ ids: ["A", "P", "R"], marcado_por: "mayra" });
assert.deepEqual(res.marcados.map((r) => r.id), ["A"]);
assert.deepEqual(res.omitidos, ["RG-1", "RG-5"]);
assert.deepEqual(await codigosErp(), ["RG-3", "RG-4"]);
await assert.rejects(() => store.decidirGasto("A", { estado: "rechazado", nota: "x" }), /SAP/);
await assert.rejects(() => store.decidirGasto("R", { estado: "rechazado", nota: "x" }), /SAP/);

await store.marcarGastosSap({ ids: ["A"], en_sap: false });
assert.deepEqual(await codigosErp(), ["RG-2", "RG-3", "RG-4"], "la marca se puede deshacer");

// Un duplicado que solo está en TEST se puede sacar antes de la importación real.
await store.decidirGasto("T", { estado: "rechazado", nota: "duplicado" });
assert.deepEqual(await codigosErp(), ["RG-2", "RG-3"]);

// Casos reales de producción
const g = (codigo, chofer_nombre, nro_t, punto_venta, monto, fecha_comprobante, estado = "aprobado") => ({
  id: codigo, codigo, chofer_nombre, nro_t, punto_venta, monto, fecha_comprobante, estado,
});
const m = mapaPosiblesDuplicados([
  g("0333", "Arenas Alberto", "3943", "32568170", 11765.17, null),
  g("0334", "Arenas Alberto", null, "32585170", 11765.17, "13/12/2026"),
  g("0261", "Frites", null, "001", 28690, "21/12/26"),
  g("0264", "Frites", "3016312", "0000011032", 28690, "2026-12-21"),
  g("0287", "Ocampo", "3012868", "0000011032", 28690, "16/12/26"),
  g("0206", "Ocampo", "Via 5B", "2617", 500, "12/12/2026"),
  g("0207", "Ocampo", "Via 5B", "2618", 500, "12/12/2026"),
  g("0329", "Arenas Alberto", "00531995", "00274", 7000, "2026-12-13"),
  g("0330", "Arenas Alberto", "00180308", "00329", 7000, "2026-12-13"),
  g("0335", "Arenas Alberto", "00531995", "00274", 7000, "2026-12-13", "rechazado"),
]);
assert.deepEqual([...m.keys()].sort(), ["0261", "0264", "0333", "0334"]);
assert.deepEqual(m.get("0333"), ["0334"]);

console.log("OK verify-rendicion-sap");
