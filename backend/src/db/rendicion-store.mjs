/**
 * Store de gastos / rendición (SOL + Andreu).
 * Archivo: DATA_DIR/rendicion-gastos.json
 *
 * Reglas Andreu (nº viaje Delfos al aprobar) vía lib/rendicion-rules.mjs.
 */
import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { sanitizePhone } from "../../../lib/builderbot-webhook.mjs";
import {
  GASTO_ESTADOS,
  RENDICION_CATEGORIAS,
  gastoYaEnSap,
} from "../../../lib/rendicion.mjs";
import { mapaPosiblesDuplicados } from "../../../lib/rendicion-duplicados.mjs";
import { getRendicionRules } from "../../../lib/rendicion-rules.mjs";

const DATA_DIR = process.env.DATA_DIR || "./data";
const FILE = path.join(DATA_DIR, "rendicion-gastos.json");

function readAll() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(FILE)) return [];
  try {
    const raw = JSON.parse(fs.readFileSync(FILE, "utf8"));
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

function writeAll(rows) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify(rows, null, 2));
}

function nextCodigo(rows) {
  const n = rows.length + 1;
  return `RG-${String(n).padStart(4, "0")}`;
}

const CORRELATIVO_COMIDA_RE = /^CH-C-(\d+)$/i;

/** Folio interno de comida Chile. No entra a la clave de duplicado (Nº T). */
export function nextCorrelativoComidaChile(rows = readAll()) {
  let max = 0;
  for (const r of rows) {
    const m = String(r.nro_correlativo || "").trim().match(CORRELATIVO_COMIDA_RE);
    if (m) max = Math.max(max, Number(m[1]));
  }
  return `CH-C-${String(max + 1).padStart(5, "0")}`;
}

function parseBound(iso, endOfDay = false) {
  if (!iso) return null;
  const s = String(iso).trim();
  if (!s) return null;
  const d = /^\d{4}-\d{2}-\d{2}$/.test(s)
    ? new Date(`${s}T${endOfDay ? "23:59:59.999" : "00:00:00.000"}`)
    : new Date(s);
  const t = d.getTime();
  return Number.isFinite(t) ? t : null;
}

function normStr(v) {
  if (v == null) return null;
  const s = String(v).trim();
  return s || null;
}

function matchesQuery(row, q) {
  const needle = String(q || "")
    .toLowerCase()
    .trim();
  if (!needle) return true;
  const hay = [
    row.codigo,
    row.chofer_nombre,
    row.telefono,
    row.viaje_ref,
    row.nro_viaje_delfos,
    row.viaje_documento,
    row.proveedor,
    row.descripcion,
    row.nota_chofer,
    row.texto_ocr,
    row.patente,
    row.remito_ref,
    row.nro_remito,
    row.punto_venta,
    row.nro_t,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return hay.includes(needle);
}

export async function listGastos({
  limit = 100,
  estado,
  telefono,
  q,
  desde,
  hasta,
  sap,
  duplicados = false,
} = {}) {
  let rows = readAll();
  if (duplicados) {
    const mapa = mapaPosiblesDuplicados(rows);
    rows = rows.filter((r) => mapa.has(r.id));
  }
  if (estado) rows = rows.filter((r) => r.estado === estado);
  if (sap === "si" || sap === "no") {
    const want = sap === "si";
    rows = rows.filter((r) => gastoYaEnSap(r) === want);
  }
  if (telefono) {
    const p = sanitizePhone(telefono);
    rows = rows.filter((r) => r.telefono === p);
  }
  if (q) rows = rows.filter((r) => matchesQuery(r, q));
  const fromTs = parseBound(desde, false);
  const toTs = parseBound(hasta, true);
  if (fromTs != null) {
    rows = rows.filter((r) => {
      const t = new Date(r.created_at).getTime();
      return Number.isFinite(t) && t >= fromTs;
    });
  }
  if (toTs != null) {
    rows = rows.filter((r) => {
      const t = new Date(r.created_at).getTime();
      return Number.isFinite(t) && t <= toTs;
    });
  }
  return rows.slice(0, limit);
}

/** Se calcula contra todos los gastos, no solo contra los del filtro. */
export async function posiblesDuplicados() {
  return mapaPosiblesDuplicados(readAll());
}

export async function getGasto(id) {
  return readAll().find((r) => r.id === id) ?? null;
}

export function normNroTicket(raw) {
  return String(raw || "")
    .replace(/\D/g, "")
    .replace(/^0+/, "");
}

function normPuntoVenta(raw) {
  return String(raw || "")
    .replace(/\D/g, "")
    .replace(/^0+/, "");
}

/**
 * Duplicado = mismo Nº T (y P.V. si está).
 * No usa monto ni concepto: hay miles de peajes al mismo valor.
 */
export function claveDuplicadoGasto(g = {}) {
  const nro = normNroTicket(g.nro_t);
  if (!nro) return null;
  const pv = normPuntoVenta(g.punto_venta);
  return pv ? `pv:${pv}|nro:${nro}` : `nro:${nro}`;
}

/**
 * Mismo ticket fiscal ya cargado (cualquier chofer / admin).
 * No considera rechazados. El viaje no importa.
 */
export async function buscarDuplicadoGasto({
  nro_t,
  punto_venta,
} = {}) {
  const clave = claveDuplicadoGasto({ nro_t, punto_venta });
  if (!clave) return null;
  const rows = readAll().filter((r) => {
    if (r.estado === "rechazado") return false;
    return claveDuplicadoGasto(r) === clave;
  });
  return rows[0] || null;
}

export async function listGastosPorViaje(nroViaje) {
  const nro = String(nroViaje || "").trim();
  if (!nro) return [];
  return readAll().filter((r) => String(r.nro_viaje_delfos || "").trim() === nro);
}

/** El chofer ya usó este Nº Delfos (puede reabrirlo hasta el cierre de período). */
export async function nroViajeConocidoPorChofer(telefono, nroViaje) {
  const nro = String(nroViaje || "").trim();
  const phone = sanitizePhone(telefono);
  if (!nro || !phone) return false;
  return readAll().some(
    (r) =>
      r.telefono === phone && String(r.nro_viaje_delfos || "").trim() === nro,
  );
}

export async function crearGasto(body = {}) {
  const rows = readAll();
  const now = new Date().toISOString();
  const phone = sanitizePhone(body.telefono);
  let categoria = String(body.categoria || "otro").toLowerCase().trim();
  if (!RENDICION_CATEGORIAS.includes(categoria)) categoria = "otro";
  let estado = String(body.estado || "pendiente_aprobacion");
  if (!GASTO_ESTADOS.includes(estado)) estado = "pendiente_aprobacion";

  if (!body.forzar_duplicado) {
    const dup = await buscarDuplicadoGasto({
      nro_t: body.nro_t,
      punto_venta: body.punto_venta || body.pv,
    });
    if (dup) {
      throw Object.assign(
        new Error(`Ticket duplicado: ${dup.codigo} (Nº T ${dup.nro_t})`),
        { statusCode: 409, duplicado: dup },
      );
    }
  }

  const row = {
    id: `RG-${randomUUID().slice(0, 8).toUpperCase()}`,
    codigo: nextCodigo(rows),
    estado,
    categoria,
    monto: body.monto != null && Number.isFinite(Number(body.monto)) ? Number(body.monto) : null,
    moneda: body.moneda || "ARS",
    /** Moneda del ticket original (ej. CLP). null = mismo que moneda. */
    moneda_origen: normStr(body.moneda_origen),
    monto_origen:
      body.monto_origen != null && Number.isFinite(Number(body.monto_origen))
        ? Number(body.monto_origen)
        : null,
    tc_clp_ars:
      body.tc_clp_ars != null && Number.isFinite(Number(body.tc_clp_ars))
        ? Number(body.tc_clp_ars)
        : null,
    tc_fecha: body.tc_fecha || null,
    tc_fuente: normStr(body.tc_fuente),
    proveedor: normStr(body.proveedor),
    fecha_comprobante: body.fecha_comprobante || null,
    descripcion: normStr(body.descripcion),
    /** Referencia libre / legacy SOL */
    viaje_ref: normStr(body.viaje_ref),
    /**
     * Nº viaje Delfos confirmado por mesa (Andreu).
     * Distinto de cualquier número leído en el comprobante.
     */
    nro_viaje_delfos: normStr(body.nro_viaje_delfos),
    /** Número de viaje que apareció en OCR/documento (puede NO ser Delfos). */
    viaje_documento: normStr(body.viaje_documento),
    remito_ref: normStr(body.remito_ref || body.nro_remito || body.remito),
    remito_id: normStr(body.remito_id),
    patente: normStr(body.patente),
    punto_venta: normStr(body.punto_venta || body.pv),
    nro_t: normStr(body.nro_t),
    nro_correlativo: (() => {
      const dado = normStr(body.nro_correlativo);
      if (dado) return dado;
      const chileComida =
        categoria === "comida" &&
        String(body.moneda_origen || "").toUpperCase() === "CLP" &&
        !normStr(body.nro_t);
      return chileComida ? nextCorrelativoComidaChile(rows) : null;
    })(),
    iva_pct:
      body.iva_pct != null && Number.isFinite(Number(body.iva_pct))
        ? Number(body.iva_pct)
        : null,
    rae: Boolean(body.rae),
    monto_rae:
      body.monto_rae != null && Number.isFinite(Number(body.monto_rae))
        ? Number(body.monto_rae)
        : null,
    cuit_proveedor: normStr(body.cuit_proveedor),
    telefono: phone || null,
    chofer_nombre: body.chofer_nombre || body.nombre || null,
    origen_carga: body.origen_carga === "administracion" ? "administracion" : "chofer",
    cargado_por_telefono: sanitizePhone(body.cargado_por_telefono) || null,
    cargado_por_nombre: normStr(body.cargado_por_nombre),
    imagen_url: body.imagen_url || null,
    nota_chofer: body.nota_chofer || null,
    texto_ocr: body.texto_ocr ? String(body.texto_ocr).slice(0, 12000) : null,
    nota_aprobacion: null,
    aprobado_por: null,
    sap_docentry: null,
    sap_docnum: null,
    sap_company: null,
    sap_cuenta_chofer: null,
    sap_cuenta_concepto: null,
    sap_importado_at: null,
    sap_importado_por: null,
    historial: [`${now} · Creado (${estado})`],
    created_at: now,
    updated_at: now,
  };
  rows.unshift(row);
  writeAll(rows);
  return row;
}

const PATCH_KEYS = [
  "categoria",
  "monto",
  "moneda",
  "moneda_origen",
  "monto_origen",
  "tc_clp_ars",
  "tc_fecha",
  "tc_fuente",
  "proveedor",
  "fecha_comprobante",
  "descripcion",
  "viaje_ref",
  "nro_viaje_delfos",
  "viaje_documento",
  "remito_ref",
  "remito_id",
  "patente",
  "punto_venta",
  "nro_t",
  "nro_correlativo",
  "iva_pct",
  "rae",
  "monto_rae",
  "cuit_proveedor",
  "chofer_nombre",
  "imagen_url",
  "nota_chofer",
  "texto_ocr",
  "nota_aprobacion",
  "aprobado_por",
  "sap_docentry",
  "sap_docnum",
  "sap_company",
  "sap_cuenta_chofer",
  "sap_cuenta_concepto",
  "sap_importado_at",
  "sap_importado_por",
];

export async function actualizarGasto(id, patch = {}) {
  const rows = readAll();
  const i = rows.findIndex((r) => r.id === id);
  if (i < 0) return null;
  const row = rows[i];
  const now = new Date().toISOString();
  const eraClp =
    String(row.moneda_origen || "").toUpperCase() === "CLP" || row.monto_origen != null;

  for (const k of PATCH_KEYS) {
    if (patch[k] !== undefined) {
      if (
        k === "proveedor" ||
        k === "descripcion" ||
        k === "viaje_ref" ||
        k === "nro_viaje_delfos" ||
        k === "viaje_documento" ||
        k === "remito_ref" ||
        k === "remito_id" ||
        k === "patente" ||
        k === "punto_venta" ||
        k === "nro_t" ||
        k === "nro_correlativo" ||
        k === "cuit_proveedor" ||
        k === "moneda_origen" ||
        k === "tc_fuente"
      ) {
        row[k] = normStr(patch[k]);
      } else if (k === "rae") {
        row[k] = Boolean(patch[k]);
      } else {
        row[k] = patch[k];
      }
    }
  }
  if (patch.texto_ocr !== undefined && patch.texto_ocr != null) {
    row.texto_ocr = String(patch.texto_ocr).slice(0, 12000);
  }
  if (patch.monto != null) row.monto = Number(patch.monto);
  if (patch.monto_origen != null) row.monto_origen = Number(patch.monto_origen);
  if (patch.tc_clp_ars != null) row.tc_clp_ars = Number(patch.tc_clp_ars);
  if (patch.iva_pct != null) row.iva_pct = Number(patch.iva_pct);
  if (patch.monto_rae != null) row.monto_rae = Number(patch.monto_rae);
  if (patch.categoria && RENDICION_CATEGORIAS.includes(patch.categoria)) {
    row.categoria = patch.categoria;
  }
  if (patch.estado && GASTO_ESTADOS.includes(patch.estado)) {
    row.estado = patch.estado;
  }

  // Recalcular ARS si cambió TC o monto origen (ticket CLP)
  const tcChanged = patch.tc_clp_ars != null;
  const origenChanged = patch.monto_origen != null;
  const pideClp =
    patch.moneda_origen !== undefined &&
    String(patch.moneda_origen || "").toUpperCase() === "CLP";
  const pideArg =
    patch.moneda_origen !== undefined &&
    String(patch.moneda_origen || "").toUpperCase() !== "CLP";
  if (pideArg && eraClp) {
    if (row.estado !== "pendiente_aprobacion") {
      throw Object.assign(new Error("Solo se puede cambiar la moneda de un gasto pendiente"), {
        statusCode: 400,
      });
    }
    const papel =
      row.monto_origen != null && Number.isFinite(Number(row.monto_origen))
        ? Number(row.monto_origen)
        : Number(row.monto);
    row.moneda_origen = null;
    row.monto_origen = null;
    row.tc_clp_ars = null;
    row.tc_fecha = null;
    row.tc_fuente = null;
    row.moneda = "ARS";
    if (Number.isFinite(papel)) row.monto = papel;
    if (!patch.historial_push) {
      patch.historial_push = `${now} · Moneda → ARG (importe del ticket ${papel})`;
    }
  }
  if (pideClp) {
    row.moneda_origen = "CLP";
  }
  // Solo recalcular ARS si cambió el TC, el monto en CLP o se marcó el ticket como CLP.
  // Un importe ARS cargado a mano no se pisa.
  if (
    (tcChanged || origenChanged || pideClp) &&
    (row.moneda_origen === "CLP" || pideClp) &&
    row.monto_origen != null &&
    row.tc_clp_ars != null &&
    Number(row.tc_clp_ars) > 0
  ) {
    const prev = row.monto;
    row.moneda_origen = "CLP";
    row.monto = Math.round(Number(row.monto_origen) * Number(row.tc_clp_ars) * 100) / 100;
    row.moneda = "ARS";
    if (patch.tc_fecha !== undefined) row.tc_fecha = patch.tc_fecha || null;
    else if (tcChanged) row.tc_fecha = now;
    if (patch.tc_fuente !== undefined) row.tc_fuente = normStr(patch.tc_fuente) || row.tc_fuente;
    else if (tcChanged && !row.tc_fuente) row.tc_fuente = "manual";
    if (!patch.historial_push) {
      patch.historial_push = `${now} · TC CLP→ARS ${row.tc_clp_ars} · ${prev} → ${row.monto} ARS`;
    }
  }

  if (patch.historial_push) {
    row.historial = [...(row.historial ?? []), patch.historial_push];
  }
  row.updated_at = now;
  writeAll(rows);
  return row;
}

export async function decidirGasto(
  id,
  { estado, nota, aprobado_por, nro_viaje_delfos, remito_ref } = {},
) {
  if (!["aprobado", "rechazado"].includes(estado)) {
    throw Object.assign(new Error("Estado inválido (aprobado|rechazado)"), { statusCode: 400 });
  }
  const notaNorm = typeof nota === "string" ? nota.trim() : "";
  if (estado === "rechazado" && !notaNorm) {
    throw Object.assign(new Error("El rechazo requiere un comentario"), { statusCode: 400 });
  }

  const actual = await getGasto(id);
  if (!actual) return null;
  if (estado === "rechazado" && gastoYaEnSap(actual)) {
    throw Object.assign(
      new Error("Este gasto ya está en SAP; no se puede anular desde acá."),
      { statusCode: 400 },
    );
  }

  const rules = getRendicionRules();
  let nroDelfos = normStr(nro_viaje_delfos) || normStr(actual.nro_viaje_delfos);

  if (estado === "aprobado" && rules.requireNroViajeDelfosOnApprove) {
    if (!nroDelfos) {
      throw Object.assign(
        new Error(
          "Andreu: para aprobar debés confirmar el Nº viaje Delfos (no uses otros números del documento).",
        ),
        { statusCode: 400 },
      );
    }
  }

  const patch = {
    estado,
    nota_aprobacion: notaNorm || null,
    aprobado_por: aprobado_por || "backoffice",
    historial_push: `${new Date().toISOString()} · ${estado}${
      nroDelfos ? ` · viaje Delfos ${nroDelfos}` : ""
    }${notaNorm ? `: ${notaNorm}` : ""}`,
  };
  if (nro_viaje_delfos !== undefined) patch.nro_viaje_delfos = nroDelfos;
  if (remito_ref !== undefined) patch.remito_ref = normStr(remito_ref);

  return actualizarGasto(id, patch);
}

/** Aprueba varios gastos. Cada uno conserva su Nº viaje Delfos. El rechazo no entra acá. */
export async function decidirGastosLote(ids, { nota, aprobado_por } = {}) {
  const unique = [...new Set((Array.isArray(ids) ? ids : []).map((id) => String(id || "").trim()).filter(Boolean))];
  if (!unique.length) {
    throw Object.assign(new Error("Indicá al menos un gasto"), { statusCode: 400 });
  }
  if (unique.length > 200) {
    throw Object.assign(new Error("Máximo 200 gastos por tanda"), { statusCode: 400 });
  }

  const aprobados = [];
  const errores = [];
  for (const id of unique) {
    try {
      const row = await decidirGasto(id, {
        estado: "aprobado",
        nota,
        aprobado_por,
      });
      if (!row) errores.push({ id, error: "Gasto no encontrado" });
      else aprobados.push(row);
    } catch (err) {
      errores.push({ id, error: err.message || "No se pudo aprobar" });
    }
  }
  return { aprobados, errores };
}

/**
 * Aplica el mismo TC CLP→ARS a varios pendientes (solo los que ya son Chile).
 */
export async function aplicarTcLote({ ids, tc_clp_ars, editado_por } = {}) {
  const tc = Number(tc_clp_ars);
  if (!Number.isFinite(tc) || tc <= 0) {
    throw Object.assign(new Error("Cotización inválida"), { statusCode: 400 });
  }
  const unique = [...new Set((ids || []).map((id) => String(id || "").trim()).filter(Boolean))];
  if (!unique.length) {
    throw Object.assign(new Error("Indicá al menos un gasto"), { statusCode: 400 });
  }
  const quien = String(editado_por || "").trim() || "mesa";
  const listos = [];
  const omitidos = [];
  const now = new Date().toISOString();
  for (const id of unique) {
    const actual = await getGasto(id);
    if (!actual) {
      omitidos.push({ id, error: "Gasto no encontrado" });
      continue;
    }
    if (actual.estado !== "pendiente_aprobacion") {
      omitidos.push({ id, codigo: actual.codigo, error: "Solo pendientes" });
      continue;
    }
    if (String(actual.moneda_origen || "").toUpperCase() !== "CLP" || actual.monto_origen == null) {
      omitidos.push({ id, codigo: actual.codigo, error: "No es gasto CLP" });
      continue;
    }
    const row = await actualizarGasto(id, {
      tc_clp_ars: tc,
      tc_fuente: "manual",
      moneda_origen: "CLP",
      historial_push: `${now} · ${quien} · TC lote ${tc}`,
    });
    listos.push(row);
  }
  return { listos, omitidos, tc };
}

/**
 * Marca (o desmarca) aprobados como importados al SAP real.
 * Siempre por ids elegidos: marcar un filtro entero daría por importados
 * gastos que nunca llegaron a la cuenta del chofer.
 */
export async function marcarGastosSap({ ids, en_sap = true, marcado_por } = {}) {
  const quien = String(marcado_por || "").trim() || "mesa";
  const unique = [...new Set((Array.isArray(ids) ? ids : []).map((id) => String(id || "").trim()).filter(Boolean))];
  if (!unique.length) {
    throw Object.assign(new Error("Seleccioná los gastos a marcar"), { statusCode: 400 });
  }
  const now = new Date().toISOString();
  const marcados = [];
  const omitidos = [];
  for (const id of unique) {
    const actual = await getGasto(id);
    const corresponde = en_sap
      ? actual?.estado === "aprobado" && !gastoYaEnSap(actual)
      : Boolean(actual?.sap_importado_at);
    if (!corresponde) {
      omitidos.push(actual?.codigo || id);
      continue;
    }
    marcados.push(
      await actualizarGasto(id, {
        sap_importado_at: en_sap ? now : null,
        sap_importado_por: en_sap ? quien : null,
        historial_push: `${now} · ${quien} · ${en_sap ? "marcado En SAP" : "quitada la marca En SAP"}`,
      }),
    );
  }
  return { marcados, omitidos };
}

export async function resumenGastos() {
  const rows = readAll();
  const sum = (est) =>
    rows.filter((r) => r.estado === est).reduce((a, r) => a + (Number(r.monto) || 0), 0);
  const aprobados = rows.filter((r) => r.estado === "aprobado");
  return {
    total: rows.length,
    pendientes: rows.filter((r) => r.estado === "pendiente_aprobacion").length,
    aprobados: aprobados.length,
    rechazados: rows.filter((r) => r.estado === "rechazado").length,
    en_sap: aprobados.filter((r) => gastoYaEnSap(r)).length,
    aprobados_sin_sap: aprobados.filter((r) => !gastoYaEnSap(r)).length,
    posibles_duplicados: mapaPosiblesDuplicados(rows).size,
    monto_pendiente: sum("pendiente_aprobacion"),
    monto_aprobado: sum("aprobado"),
  };
}
