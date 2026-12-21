import fs from "node:fs";
import path from "node:path";
import { periodo21a20De, periodoCerradoContiene } from "../../../lib/rendicion-periodo.mjs";
import { listGastosPorViaje } from "./rendicion-store.mjs";

const DATA_DIR = process.env.DATA_DIR || "./data";
const FILE = path.join(DATA_DIR, "rendicion-periodos.json");

function readDb() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(FILE)) return { cerrados: [], viajes: [] };
  try {
    const raw = JSON.parse(fs.readFileSync(FILE, "utf8"));
    const cerrados = Array.isArray(raw?.cerrados) ? raw.cerrados : [];
    const viajes = Array.isArray(raw?.viajes) ? raw.viajes : [];
    return { cerrados, viajes };
  } catch {
    return { cerrados: [], viajes: [] };
  }
}

function writeDb(db) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify(db, null, 2));
}

export async function listPeriodosCerrados() {
  return readDb().cerrados;
}

export async function listViajesCerrados() {
  return readDb().viajes;
}

/** Cierra un Nº viaje: nadie lo reabre. Lo que falte va a un viaje nuevo. */
export async function cerrarViaje({ nro_viaje, cerrado_por } = {}) {
  const nro = String(nro_viaje || "").trim();
  if (!nro) {
    throw Object.assign(new Error("Falta el Nº viaje Delfos"), { statusCode: 400 });
  }
  const db = readDb();
  if (db.viajes.some((v) => String(v.nro_viaje || "").trim() === nro)) {
    throw Object.assign(new Error(`El viaje ${nro} ya está cerrado`), { statusCode: 409 });
  }
  const row = {
    nro_viaje: nro,
    cerrado_por: String(cerrado_por || "").trim() || null,
    cerrado_at: new Date().toISOString(),
  };
  db.viajes.push(row);
  writeDb(db);
  return row;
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
  const db = readDb();
  const viajeHit = (db.viajes || []).find((v) => String(v.nro_viaje || "").trim() === nro);
  if (viajeHit) {
    return {
      nro_viaje: nro,
      viaje: viajeHit,
      mensaje:
        `Mayra ya cerró el viaje *${nro}*. ` +
        `No se puede reabrir. Lo que falte va a un viaje nuevo.`,
    };
  }
  const cerrados = db.cerrados || [];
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
