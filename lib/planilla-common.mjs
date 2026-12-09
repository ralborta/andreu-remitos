/**
 * Utilidades y columnas compartidas — planillas Delfos / Proforma (TSB + Beraldi).
 */

import { remitoListoParaPlanilla } from "./remito-procesable.mjs";
import { normalizarFecha } from "./horarios.mjs";

export { remitoListoParaPlanilla };

/**
 * Columnas A–Y — plantilla de importación Delfos / QuadMy.
 * Headers exactos (guión bajo, sin espacios) — si cambian, Delfos no importa la 1ª fila.
 */
export const PLANILLA_DELFOS_COLUMNS = [
  { key: "nro_viaje", header: "NroViajePlanilla", width: 96 },
  { key: "orden", header: "Orden", width: 56 },
  { key: "fecha_inicio", header: "FechaInicio", width: 96 },
  { key: "tipo_viaje", header: "TipoViaje", width: 88 },
  { key: "producto", header: "Producto", width: 88 },
  { key: "nro_documento", header: "NroDocumento", width: 108 },
  { key: "coef_distrib", header: "CoeficienteDistribucion", width: 120 },
  { key: "suc_origen", header: "Suc_Origen", width: 88 },
  { key: "nro_cta_origen", header: "NroCta_Origen", width: 100 },
  { key: "dir_entrega_origen", header: "Dir_Entrega_Origen", width: 140 },
  { key: "razon_social_origen", header: "RazonSocial_Origen", width: 160 },
  { key: "id_camion", header: "ID Camión", width: 80 },
  { key: "nro_op", header: "Nº OP", width: 72 },
  { key: "nro_cta_destino", header: "NroCta_Destino", width: 108 },
  { key: "dir_entrega_destino", header: "Dir_Entrega_Destino", width: 140 },
  { key: "razon_social_destino", header: "RazonSocial_Destino", width: 160 },
  { key: "producto_pla", header: "Producto planilla", width: 100 },
  { key: "cantidad", header: "Cantidad", width: 80 },
  { key: "hora_inicio", header: "HoraInicio", width: 88 },
  { key: "fecha_fin", header: "FechaFin", width: 96 },
  { key: "hora_fin", header: "HoraFin", width: 88 },
  { key: "tractor_patente", header: "Tractor_Patente", width: 108 },
  { key: "semi_patente", header: "Semi_Patente", width: 100 },
  { key: "chofer", header: "Chofer", width: 120 },
  { key: "unidad_medida", header: "UnidadDeMedida", width: 100 },
];

export const PLANILLA_PROFORMA_COLUMNS = [
  { key: "codigo_viaje", header: "Código Viaje", width: 96 },
  { key: "tipo_viaje", header: "Tipo Viaje", width: 88 },
  { key: "inicio_programado", header: "Inicio Programado", width: 120 },
  { key: "hora_inicio_programado", header: "Hora Inicio Programado", width: 140 },
  { key: "codigo_parada", header: "Código Parada", width: 108 },
  { key: "nro_documento", header: "Nro Documento", width: 108 },
  { key: "cliente", header: "Cliente", width: 88 },
  { key: "transportista", header: "Transportista", width: 120 },
  { key: "patente", header: "Patente", width: 100 },
  { key: "chofer", header: "Chofer", width: 120 },
  { key: "semirremolque", header: "Semirremolque", width: 108 },
];

/** Planilla Diaria — certificación. */
export const PLANILLA_DIARIA_COLUMNS = [
  { key: "fecha", header: "FECHA", width: 96 },
  { key: "origen", header: "ORIGEN", width: 180 },
  { key: "destino", header: "DESTINO", width: 180 },
  { key: "patente_tractor", header: "PATENTE TRACT", width: 108 },
  { key: "int_tractor", header: "INT TRACTO", width: 96 },
  { key: "semi", header: "SEMI", width: 96 },
  { key: "chofer", header: "CHOFER", width: 140 },
  { key: "tn", header: "TN", width: 72 },
  { key: "rt_n", header: "RT. N", width: 108 },
  { key: "observaciones", header: "OBSERVACIONES", width: 140 },
];

/** Proforma Torre de Control / QuadMy — 2 filas por remito (ida + vuelta). */
export const PLANILLA_PROFORMA_TORRE_COLUMNS = [
  { key: "fecha", header: "FECHA", width: 96 },
  { key: "origen", header: "ORIGEN", width: 180 },
  { key: "destino", header: "DESTINO", width: 180 },
  { key: "patente_tractor", header: "PATENTE TRACT", width: 108 },
  { key: "int_tractor", header: "INT TRACTO", width: 96 },
  { key: "semi", header: "SEMI", width: 96 },
  { key: "chofer", header: "CHOFER", width: 140 },
  { key: "nro_viaje", header: "N° de viaje", width: 96 },
  { key: "tn", header: "TN", width: 72 },
  { key: "rt_n", header: "RT. N", width: 108 },
  { key: "observaciones", header: "OBSERVACIONES", width: 140 },
  { key: "rt_n_2", header: "RT. N", width: 108 },
];

export const ESTADOS_PLANILLA = new Set(["confirmado", "pendiente_revision"]);

export function columnasParaFormato(formato) {
  if (formato === "proforma") return PLANILLA_PROFORMA_TORRE_COLUMNS;
  if (formato === "diaria") return PLANILLA_DIARIA_COLUMNS;
  return PLANILLA_DELFOS_COLUMNS;
}

export function findUnidadInterna(unidades, patente, tipo = "tractor") {
  if (!patente) return "";
  const p = patentePlanilla(patente);
  const u = unidades.find((x) => x.tipo === tipo && patentePlanilla(x.patente) === p);
  return u?.unidad_interna ? String(u.unidad_interna) : "";
}

export function filasAoa(filas, columnas = PLANILLA_DELFOS_COLUMNS) {
  const headers = columnas.map((c) => c.header);
  const keys = columnas.map((c) => c.key);
  return [headers, ...filas.map((f) => keys.map((k) => f[k] ?? ""))];
}

export function norm(s) {
  return String(s ?? "")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toUpperCase()
    .replace(/\s+/g, " ")
    .trim();
}

export function claveLocalidad(s) {
  return norm(s).replace(/[^A-Z0-9]/g, "");
}

/** Número de pad TRON (28 de "TRON 28" / "TRON-28" / "TRON 15-CIMSA"). */
export function numeroTron(s) {
  const k = claveLocalidad(s);
  const m = k.match(/TRON(\d{1,3})/);
  return m ? String(Number(m[1])) : null;
}

/** Quita ruido OCR habitual antes de buscar en maestros. */
export function limpiarTextoBusqueda(texto) {
  let s = String(texto ?? "")
    .replace(/\([^)]*\)/g, " ")
    .replace(/\bKMS?\.?\b/gi, " ");
  // Alias OCR Beraldi antes de quitar separadores
  s = s.replace(/\b(iron|tq[nm]|ton|trom|tron\.?)\s*[-–—/]?\s*(\d{1,3})\b/gi, "TRON $2");
  s = s.replace(/\b(coma|loma|lomá)\s+campan[ao]s?\b/gi, "LOMA CAMPANA");
  return s
    .replace(/[/.]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function levenshtein(a, b) {
  const m = a.length;
  const n = b.length;
  if (!m) return n;
  if (!n) return m;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

/** Puntaje de coincidencia texto libre ↔ localidad maestro (mayor = mejor). */
export function puntajeLocalidad(loc, nombre) {
  if (!loc || !nombre) return 0;
  const limpio = limpiarTextoBusqueda(nombre);
  const candidatos = limpio && limpio !== String(nombre).trim() ? [nombre, limpio] : [nombre];

  let best = 0;
  for (const cand of candidatos) {
    best = Math.max(best, puntajeLocalidadRaw(loc, cand));
  }
  return best;
}

function puntajeLocalidadRaw(loc, nombre) {
  if (!loc || !nombre) return 0;
  const n = norm(nombre);
  const k = claveLocalidad(nombre);
  const ln = norm(loc.nombre);
  const lk = claveLocalidad(loc.nombre);
  const lc = loc.codigo ? norm(loc.codigo) : "";
  const tronIn = numeroTron(nombre);
  const tronLoc = numeroTron(loc.nombre) ?? (loc.codigo ? numeroTron(loc.codigo) : null);
  if (tronIn && tronLoc && tronIn !== tronLoc) return 0;

  if (lc && lc === n) return 100;
  if (ln === n) return 100;
  if (k.length >= 4 && lk === k) return 96;
  if (loc.codigo && k.length >= 3 && claveLocalidad(loc.codigo) === k) return 92;

  let score = 0;
  if (ln.includes(n) || n.includes(ln)) {
    score = Math.max(score, 72 - Math.abs(ln.length - n.length) * 0.4);
  }
  if (k.length >= 5 && (lk.includes(k) || k.includes(lk))) {
    score = Math.max(score, 65 - Math.abs(lk.length - k.length) * 0.3);
  }

  const tokensIn = n.split(/[\s\-/.]+/).filter((t) => t.length >= 2);
  for (const t of tokensIn) {
    const tk = claveLocalidad(t);
    if (ln.includes(t) || lk.includes(tk)) score += 10;
  }

  const padIn = k.match(/PAD(\d{1,3})/);
  const padLoc = lk.match(/PAD(\d{1,3})/);
  if (padIn && padLoc && padIn[1] === padLoc[1]) score += 30;

  const padMis = k.match(/PAD([A-Z]{2,5})/);
  if (padMis && padLoc && !/^\d+$/.test(padMis[1])) {
    const a = padMis[1];
    const b = padLoc[1];
    let dist = 0;
    const len = Math.max(a.length, b.length);
    for (let i = 0; i < len; i++) if (a[i] !== b[i]) dist++;
    if (dist <= 2) score += 28 - dist * 4;
  }

  const pampaIn = /PAMPA/.test(k);
  const pampaLoc = /PAMPA/.test(lk);
  if (pampaIn && pampaLoc && padIn && padLoc) score += 15;

  if (pampaIn && pampaLoc) {
    const tailIn = k.replace(/^PAMPA/, "");
    const tailLoc = lk.replace(/^PAMPA/, "");
    if (tailIn.length >= 3 && tailLoc.length >= 3) {
      const dist = levenshtein(tailIn, tailLoc);
      if (dist <= 3) score += 52 - dist * 8;
    }
  }

  // OCR frecuente: "Padiz" / "PADIZ" → PAD13
  if ((/PADIZ/.test(k) || /\bPAD\s*IZ\b/.test(n)) && lk.includes("PAD13")) score += 22;

  // TRON-22 vs Iron/TQN/Ton/Trom 22 (OCR Beraldi)
  const tronInOcr = k.match(/(?:TRON|IRON|TQN|TQM|TON|TROM)(\d{1,3})/);
  const tronLocOcr = lk.match(/TRON(\d{1,3})/);
  if (tronInOcr && tronLocOcr && tronInOcr[1] === tronLocOcr[1]) score = Math.max(score, 90);

  // LOMA CAMPANA vs "coma campana" / "lom campana"
  if (/CAMPANA/.test(k) && /CAMPANA/.test(lk) && (/LOMA|COMA|LOM/.test(k) || /LOMA/.test(lk))) {
    score = Math.max(score, 88);
  }
  if (/CIMSA/.test(k) && /CIMSA/.test(lk)) score = Math.max(score, 95);

  return score;
}

export function findLocalidad(localidades, nombre) {
  if (!nombre || !localidades?.length) return null;
  const limpio = limpiarTextoBusqueda(nombre);
  const candidatos = [nombre];
  if (limpio && limpio !== String(nombre).trim()) candidatos.push(limpio);

  for (const cand of candidatos) {
    const hit = findLocalidadRaw(localidades, cand);
    if (hit) return hit;
  }
  return null;
}

function findLocalidadRaw(localidades, nombre) {
  if (!nombre || !localidades?.length) return null;
  const n = norm(nombre);

  let loc =
    localidades.find((l) => norm(l.codigo) === n) ??
    localidades.find((l) => norm(l.nombre) === n);
  if (loc) return loc;

  const k = claveLocalidad(nombre);
  if (k.length >= 4) {
    loc =
      localidades.find((l) => claveLocalidad(l.nombre) === k) ??
      localidades.find((l) => l.codigo && claveLocalidad(l.codigo) === k);
    if (loc) return loc;
  }

  const tronIn = numeroTron(nombre);
  loc = localidades.find((l) => {
    const ln = norm(l.nombre);
    if (!(n.includes(ln) || ln.includes(n))) return false;
    const tronLoc = numeroTron(l.nombre) ?? (l.codigo ? numeroTron(l.codigo) : null);
    if (tronIn && tronLoc && tronIn !== tronLoc) return false;
    return true;
  });
  if (loc) return loc;

  let best = null;
  let bestScore = 0;
  let secondScore = 0;
  const MIN = 58;

  for (const l of localidades) {
    const s = puntajeLocalidad(l, nombre);
    if (s > bestScore) {
      secondScore = bestScore;
      bestScore = s;
      best = l;
    } else if (s > secondScore) {
      secondScore = s;
    }
  }

  if (bestScore >= MIN && bestScore - secondScore >= 10) return best;
  return null;
}

export function findDistancia(distancias, locOrig, locDest) {
  if (!locOrig?.id || !locDest?.id) return null;
  return (
    distancias.find((d) => d.origen_id === locOrig.id && d.destino_id === locDest.id) ??
    distancias.find((d) => d.destino_id === locOrig.id && d.origen_id === locDest.id) ??
    null
  );
}

export function fechaDdMmYyyy(fecha) {
  if (!fecha) return "";
  const m = String(fecha).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[3]}/${m[2]}/${m[1]}`;
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(String(fecha))) return String(fecha);
  return String(fecha);
}

export function horaSlot(slot) {
  return slot?.hora ?? "";
}

/** Fecha del papel (guía/remito) sin fallback a created_at — para filtrar reportes. */
export function fechaPapelRemito(remito) {
  const d = remito?.datos ?? {};
  return (
    normalizarFecha(d.fecha_guia) ??
    normalizarFecha(d.fecha) ??
    normalizarFecha(d.fecha_remito) ??
    normalizarFecha(d.horarios?.fecha_remito) ??
    null
  );
}

export function parseFechaRemito(remito) {
  // Solo fechas normalizadas/válidas (rechaza años OCR absurdos tipo 8126).
  return fechaPapelRemito(remito) ?? remito.created_at?.slice(0, 10) ?? "";
}

/** Normaliza a YYYY-MM-DD para ordenar / filtrar (acepta ISO o DD/MM/YYYY). */
export function isoFecha(value) {
  if (!value) return null;
  const s = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (m) return `${m[3]}-${m[2]}-${m[1]}`;
  return null;
}

/** Orden FechaInicio ascendente: fecha menor arriba, mayor abajo. */
export function compararRemitosPorFechaAsc(a, b) {
  const fa = isoFecha(parseFechaRemito(a)) || "9999-99-99";
  const fb = isoFecha(parseFechaRemito(b)) || "9999-99-99";
  if (fa !== fb) return fa.localeCompare(fb);
  return String(a.created_at ?? "").localeCompare(String(b.created_at ?? ""));
}

/** Orden cronológico descendente por FechaInicio (más reciente primero). */
export function compararRemitosPorFechaDesc(a, b) {
  const fa = isoFecha(parseFechaRemito(a)) || "0000-00-00";
  const fb = isoFecha(parseFechaRemito(b)) || "0000-00-00";
  if (fa !== fb) return fb.localeCompare(fa);
  return String(b.created_at ?? "").localeCompare(String(a.created_at ?? ""));
}

function fechaEnRango(iso, { desde, hasta }) {
  if (!iso) return false;
  if (desde && iso < desde) return false;
  if (hasta && iso > hasta) return false;
  return true;
}

/**
 * Incluye el remito solo si la FechaInicio del papel (guía/remito) cae en el rango.
 * No usa created_at/updated_at: si no, al filtrar 9–11/8 entraban viajes del 7/8
 * solo porque se cargaron esos días.
 */
export function remitoEnRango(remito, { desde, hasta }) {
  if (!desde && !hasta) return true;
  const iso = isoFecha(fechaPapelRemito(remito));
  if (!iso) return false;
  return fechaEnRango(iso, { desde, hasta });
}

/** Clave de documento para detectar cargas duplicadas del mismo remito/guía. */
export function claveDocumentoRemito(remito) {
  const d = remito?.datos ?? {};
  const raw =
    remito?.tenant === "corina"
      ? d.nro_remito ?? d.nro_guia ?? ""
      : d.nro_guia ?? d.nro_remito ?? "";
  const digits = String(raw).replace(/\D/g, "");
  if (digits) return digits;
  const cliente = String(d.remito_cliente ?? "").replace(/\D/g, "");
  return cliente || null;
}

function esMasRecienteCarga(a, b) {
  const ca = a.created_at ?? "";
  const cb = b.created_at ?? "";
  if (ca !== cb) return ca > cb;
  const ua = a.updated_at ?? "";
  const ub = b.updated_at ?? "";
  return ua >= ub;
}

/**
 * En planilla: si el mismo nro de guía/remito está cargado varias veces,
 * se queda la última carga (criterio actual). Más adelante se rechazará al ingresar.
 */
export function dedupeRemitosPlanilla(remitos) {
  const porClave = new Map();
  const sinClave = [];
  for (const remito of remitos) {
    const clave = claveDocumentoRemito(remito);
    if (!clave) {
      sinClave.push(remito);
      continue;
    }
    const prev = porClave.get(clave);
    if (!prev || esMasRecienteCarga(remito, prev)) porClave.set(clave, remito);
  }
  return [...sinClave, ...porClave.values()];
}

export function formatoDecimalEs(n) {
  if (n == null || n === "") return "";
  const num = Number(n);
  if (!Number.isFinite(num) || num <= 0) return "";
  return num.toFixed(2).replace(".", ",");
}

export function patentePlanilla(raw) {
  return String(raw ?? "")
    .replace(/\s+/g, "")
    .toUpperCase();
}

export async function buildPlanillaFromRemitos({
  tenant,
  remitos,
  choferes,
  localidades,
  distancias = [],
  ctx,
  formato,
  mapRemito,
  columnas: columnasOverride,
}) {
  const esProforma = formato === "proforma";
  const columnas = columnasOverride ?? columnasParaFormato(formato);
  const filas = [];
  let nroViaje = 1;

  for (const remito of remitos) {
    const filasRemito = mapRemito(remito, nroViaje, { ...ctx, choferes, localidades, distancias, esProforma });
    filas.push(...filasRemito);
    nroViaje += 1;
  }

  return {
    tenant,
    formato,
    tipo_viaje: ctx.tipoViaje,
    columnas,
    filas,
  };
}
