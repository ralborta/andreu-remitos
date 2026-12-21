import fs from "node:fs";
import path from "node:path";
import { periodo21a20De, periodoCerradoContiene } from "../../../lib/rendicion-periodo.mjs";
import { listGastosPorViaje } from "./rendicion-store.mjs";

const DATA_DIR = process.env.DATA_DIR || "./data";
const FILE = path.join(DATA_DIR, "rendicion-periodos.json");

function readDb() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(FILE)) return { cerrados: [] };
  try {
    const raw = JSON.parse(fs.readFileSync(FILE, "utf8"));
    const cerrados = Array.isArray(raw?.cerrados) ? raw.cerrados : [];
    return { cerrados };
  } catch {
    return { cerrados: [] };
  }
}

function writeDb(db) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify(db, null, 2));
}

export async function listPeriodosCerrados() {
  return readDb().cerrados;
}

export async function cerrarPeriodo({ desde, hasta, id, cerrado_por } = {}) {
  const per = id
    ? { id, desde, hasta }
    : periodo21a20De(desde) || periodo21a20De(new Date().toISOString());
  if (!per?.id || !per.desde || !per.hasta) {
    throw Object.assign(new Error("Período inválido"), { statusCode: 400 });
  }
  const db = readDb();
  if (db.cerrados.some((c) => c.id === per.id)) {
    throw Object.assign(new Error(`El período ${per.id} ya está cerrado`), { statusCode: 409 });
  }
  const row = {
    id: per.id,
    desde: per.desde,
    hasta: per.hasta,
    cerrado_por: String(cerrado_por || "").trim() || null,
    cerrado_at: new Date().toISOString(),
  };
  db.cerrados.push(row);
  writeDb(db);
  return row;
}

/**
 * Un viaje ya usado en un período cerrado no se reabre.
 * Un nº de viaje nuevo (sin gastos) sí se puede usar.
 */
export async function viajeBloqueadoPorCierre(nroViaje) {
  const nro = String(nroViaje || "").trim();
  if (!nro) return null;
  const cerrados = readDb().cerrados;
  if (!cerrados.length) return null;
  const gastos = await listGastosPorViaje(nro);
  for (const g of gastos) {
    const hit = periodoCerradoContiene(
      cerrados,
      g.fecha_comprobante || g.created_at,
    );
    if (hit) {
      return {
        nro_viaje: nro,
        periodo: hit,
        mensaje:
          `Mayra ya cerró el período ${hit.desde} → ${hit.hasta}. ` +
          `El viaje *${nro}* no se puede reabrir. Cargalo en un viaje nuevo.`,
      };
    }
  }
  return null;
}
