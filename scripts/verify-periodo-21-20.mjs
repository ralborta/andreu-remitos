#!/usr/bin/env node
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  periodo21a20De,
  puedeCerrarPeriodoRendicion,
  periodoCerradoContiene,
} from "../lib/rendicion-periodo.mjs";

const p = periodo21a20De("2026-12-21");
assert.equal(p.id, "2026-12");
assert.equal(p.desde, "2026-12-21");
assert.equal(p.hasta, "2027-01-20");

const q = periodo21a20De("2027-01-10");
assert.equal(q.id, "2026-12");
assert.equal(q.hasta, "2027-01-20");

assert.equal(puedeCerrarPeriodoRendicion({ username: "mduarte" }), true);
assert.equal(puedeCerrarPeriodoRendicion({ username: "admin" }), false);

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "periodo-"));
process.env.DATA_DIR = tmp;
const store = await import("../backend/src/db/rendicion-store.mjs");
const per = await import("../backend/src/db/rendicion-periodo-store.mjs");
await store.crearGasto({
  nro_viaje_delfos: "79042",
  nro_t: "111",
  monto: 10,
  fecha_comprobante: "2026-12-22",
  chofer_nombre: "X",
});
await per.cerrarPeriodo({
  id: "2026-12",
  desde: "2026-12-21",
  hasta: "2027-01-20",
  cerrado_por: "mduarte",
});
const lock = await per.viajeBloqueadoPorCierre("79042");
assert.ok(lock, "viaje del período cerrado no se reabre");
const nuevo = await per.viajeBloqueadoPorCierre("99999");
assert.equal(nuevo, null, "viaje nuevo sí se puede usar");
assert.ok(periodoCerradoContiene(await per.listPeriodosCerrados(), "2026-12-30"));

await store.crearGasto({
  nro_viaje_delfos: "55501",
  nro_t: "222",
  monto: 10,
  fecha_comprobante: "2026-12-22",
  chofer_nombre: "Y",
});
await per.cerrarViaje({ nro_viaje: "55501", cerrado_por: "mduarte" });
const lockViaje = await per.viajeBloqueadoPorCierre("55501");
assert.ok(lockViaje, "viaje cerrado por el perfil de Mayra no se reabre");
assert.equal(puedeCerrarPeriodoRendicion({ username: "admin" }), false);

console.log("OK verify-periodo-21-20");
