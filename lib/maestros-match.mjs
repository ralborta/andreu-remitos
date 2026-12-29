import { findLocalidad, norm, patentePlanilla } from "./planilla-common.mjs";
import { canonicalizarLocalidadesEnDatos } from "./validacion-maestros.mjs";
import { corregirPatenteMercosur, patenteParaMatch } from "./patente-ocr.mjs";

function claveNombre(s) {
  return norm(s).replace(/[^A-Z]/g, "");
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

function mejorCandidato(candidatos, minScore, minGap) {
  let best = null;
  let bestScore = 0;
  let second = 0;
  for (const { item, score } of candidatos) {
    if (score > bestScore) {
      second = bestScore;
      bestScore = score;
      best = item;
    } else if (score > second) {
      second = score;
    }
  }
  if (bestScore >= minScore && bestScore - second >= minGap) return { item: best, score: bestScore };
  return null;
}

/** Puntaje patente OCR ↔ unidad en maestros. */
export function puntajePatente(unidad, patenteOcr) {
  if (!unidad?.patente || !patenteOcr) return 0;
  const p = patentePlanilla(unidad.patente);
  const o = patenteParaMatch(patenteOcr);
  const oRaw = patentePlanilla(patenteOcr);
  if (!p || !o) return 0;
  if (p === o || p === oRaw) return 100;

  let score = 0;
  if (p.endsWith(o) && o.length >= 5) score = Math.max(score, 88 - (p.length - o.length) * 2);
  if (o.endsWith(p) && p.length >= 5) score = Math.max(score, 82 - (o.length - p.length) * 2);
  if (p.includes(o) || o.includes(p)) {
    score = Math.max(score, 70 - Math.abs(p.length - o.length) * 3);
  }

  // Mismo prefijo de letras (AH…) — típico OCR con dígitos mal leídos
  if (p.length >= 4 && o.length >= 4 && p.slice(0, 2) === o.slice(0, 2)) {
    score = Math.max(score, 68);
  }

  const dist = levenshtein(p, o);
  const sim = 1 - dist / Math.max(p.length, o.length);
  if (sim >= 0.65 && Math.max(p.length, o.length) >= 6) score = Math.max(score, sim * 85);

  // 1 solo dígito/letra distinto, misma longitud (típico 8↔0, 1↔7)
  if (dist === 1 && p.length === o.length && p.length >= 6) {
    score = Math.max(score, 94);
  }

  const distRaw = levenshtein(p, oRaw);
  const simRaw = 1 - distRaw / Math.max(p.length, oRaw.length);
  if (simRaw >= 0.65 && Math.max(p.length, oRaw.length) >= 6) {
    score = Math.max(score, simRaw * 80);
  }
  if (distRaw === 1 && p.length === oRaw.length && p.length >= 6) {
    score = Math.max(score, 92);
  }

  return score;
}

/**
 * Busca unidad por patente aproximada (ej. 931YR → AG931YR).
 * @param {object[]} unidades
 * @param {string} patente
 * @param {"tractor"|"acoplado"} [tipo]
 */
export function findUnidad(unidades, patente, tipo) {
  if (!patente || !unidades?.length) return null;
  const pool = tipo ? unidades.filter((u) => u.tipo === tipo && u.activo !== false) : unidades;
  if (!pool.length) return null;

  const exact = pool.find((u) => {
    const up = patentePlanilla(u.patente);
    return up === patentePlanilla(patente) || up === patenteParaMatch(patente);
  });
  if (exact) return exact;

  const ocrCorregida = corregirPatenteMercosur(patente);
  if (ocrCorregida && ocrCorregida !== patentePlanilla(patente)) {
    const porCorreccion = pool.find((u) => patentePlanilla(u.patente) === ocrCorregida);
    if (porCorreccion) return porCorreccion;
  }

  // Preferencia: un único candidato a distancia 1 (OCR 8↔0)
  const o = patenteParaMatch(patente);
  if (o && o.length >= 6) {
    const casi = pool.filter((u) => {
      const up = patentePlanilla(u.patente);
      return up.length === o.length && levenshtein(up, o) === 1;
    });
    if (casi.length === 1) return casi[0];
  }

  // Umbral alto: no “inventar” patentes por fuzzy flojo (ej. UN100AD → unidad cercana).
  const candidatos = pool.map((u) => ({ item: u, score: puntajePatente(u, patente) }));
  return mejorCandidato(candidatos, 82, 10)?.item ?? null;
}

/** Puntaje nombre chofer OCR ↔ maestro. */
export function puntajeChofer(chofer, nombreOcr) {
  if (!chofer?.nombre || !nombreOcr) return 0;
  const n = norm(nombreOcr);
  const cn = norm(chofer.nombre);
  if (!n || !cn) return 0;
  if (cn === n) return 100;

  let score = 0;
  const tokensIn = n.split(/[\s,]+/).filter((t) => t.length >= 3);
  const tokensC = cn.split(/[\s,]+/).filter((t) => t.length >= 2);
  for (const t of tokensIn) {
    if (tokensC.some((tc) => tc === t || tc.startsWith(t) || t.startsWith(tc))) score += 18;
  }

  const ki = claveNombre(nombreOcr);
  const kc = claveNombre(chofer.nombre);
  if (ki.length >= 4 && kc.length >= 4) {
    const dist = levenshtein(ki, kc);
    const sim = 1 - dist / Math.max(ki.length, kc.length);
    if (sim >= 0.65) score = Math.max(score, sim * 70);
  }

  if (cn.includes(n) || n.includes(cn)) {
    score = Math.max(score, 55 - Math.abs(cn.length - n.length) * 0.5);
  }

  return score;
}

/** Busca chofer por nombre aproximado (sin teléfono). */
export function findChoferPorNombre(choferes, nombre) {
  if (!nombre || !choferes?.length) return null;
  const candidatos = choferes
    .filter((c) => c.activo !== false)
    .map((c) => ({ item: c, score: puntajeChofer(c, nombre) }));
  return mejorCandidato(candidatos, 42, 12)?.item ?? null;
}

function tieneUnaCuentaChofer(c) {
  const fasa = String(c?.cuenta_fasa || "").trim();
  const tasa = String(c?.cuenta_tasa || "").trim();
  return Boolean(fasa) !== Boolean(tasa);
}

/** Maestro Andreu: "APELLIDO, NOMBRE". Mesa: "Lucas Azcurra" (sin coma). */
function apellidoMaestro(nombre) {
  const raw = String(nombre || "");
  if (!raw.includes(",")) return "";
  return claveNombre(raw.split(",")[0]);
}

function pilaTokensMaestro(nombre) {
  const raw = String(nombre || "");
  const resto = raw.includes(",") ? raw.split(",").slice(1).join(" ") : raw;
  return String(resto)
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toUpperCase()
    .split(/[^A-Z]+/)
    .filter((t) => t.length >= 4);
}

function apellidoEnQuery(queryClave, apellido) {
  if (!apellido || apellido.length < 4 || !queryClave) return false;
  if (queryClave.includes(apellido)) return true;
  const len = apellido.length;
  for (let i = 0; i <= queryClave.length - len; i += 1) {
    const slice = queryClave.slice(i, i + len);
    if (levenshtein(slice, apellido) <= 1) return true;
  }
  return false;
}

/** Un token extra tipo "Ricardo" vs maestro DAVID no debe colgarse de FRITES. */
function pilaContradice(query, maestroNombre) {
  const ap = apellidoMaestro(maestroNombre);
  const pilas = pilaTokensMaestro(maestroNombre);
  if (!pilas.length) return false;
  const tokens = String(query || "")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toUpperCase()
    .split(/[^A-Z]+/)
    .filter((t) => t.length >= 4 && t !== ap && !apellidoEnQuery(t, ap));
  for (const t of tokens) {
    const ok = pilas.some(
      (p) => p.includes(t) || t.includes(p) || levenshtein(t, p) <= 2,
    );
    if (!ok) return true;
  }
  return false;
}

function dedupeChoferesPorPersona(choferes) {
  const map = new Map();
  for (const c of choferes || []) {
    if (!c || c.activo === false) continue;
    const k = claveNombre(c.nombre);
    if (!k) continue;
    const prev = map.get(k);
    if (!prev) {
      map.set(k, c);
      continue;
    }
    if (tieneUnaCuentaChofer(c) && !tieneUnaCuentaChofer(prev)) map.set(k, c);
  }
  return [...map.values()];
}

/**
 * Cruce gasto ↔ maestro para el asiento SAP.
 * Colapsa fichas duplicadas (el match por nombre las rechazaba por empate)
 * y acepta apodo WhatsApp = apellido único (Genestal → GENESTAL, FERNANDO).
 * @returns {{ chofer: object|null, error?: string }}
 */
export function findChoferParaRendicionSap(choferes, { nombre, telefono } = {}) {
  const pool = dedupeChoferesPorPersona(choferes);
  const tel = String(telefono || "").replace(/\D/g, "");
  if (tel.length >= 8) {
    const byTel = pool.find((c) => {
      const ct = String(c.telefono || "").replace(/\D/g, "");
      const doc = String(c.documento || "").replace(/\D/g, "");
      const telOk =
        ct &&
        (ct === tel ||
          (ct.length >= 8 && tel.endsWith(ct.slice(-8))) ||
          (tel.length >= 8 && ct.endsWith(tel.slice(-8))));
      return telOk || (doc && doc === tel);
    });
    if (byTel) return { chofer: byTel };
  }

  const q = String(nombre || "").trim();
  if (!q) return { chofer: null, error: "El gasto no tiene chofer." };

  const qClave = claveNombre(q);
  const scored = pool
    .map((c) => ({ item: c, score: puntajeChofer(c, q) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);

  if (scored.length) {
    const best = scored[0];
    const second = scored[1] || null;
    const gap = second ? best.score - second.score : best.score;
    const apBest = apellidoMaestro(best.item.nombre);
    const apSecond = second ? apellidoMaestro(second.item.nombre) : "";
    const bestApEnQuery = apellidoEnQuery(qClave, apBest);
    const secondApEnQuery = apellidoEnQuery(qClave, apSecond);
    const acepta =
      best.score >= 42 &&
      !pilaContradice(q, best.item.nombre) &&
      (gap >= 8 || (bestApEnQuery && !secondApEnQuery) || !second);
    if (acepta) return { chofer: best.item };
    if (bestApEnQuery && secondApEnQuery && apBest && apBest === apSecond) {
      return {
        chofer: null,
        error: `Hay más de un ${apBest} en el maestro; hace falta nombre y apellido.`,
      };
    }
  }

  const porApellido = pool.filter((c) => {
    const ap = apellidoMaestro(c.nombre);
    return ap.length >= 4 && (ap === qClave || apellidoEnQuery(qClave, ap));
  });
  const personas = [...new Set(porApellido.map((c) => claveNombre(c.nombre)))];
  if (personas.size === 1 && !pilaContradice(q, porApellido[0].nombre)) {
    return { chofer: porApellido[0] };
  }
  if (personas.size > 1) {
    return {
      chofer: null,
      error: `Hay ${personas.size} choferes con ese apellido; hace falta el nombre.`,
    };
  }

  return { chofer: null, error: `No está en el maestro de choferes: ${q}` };
}

function canonLocalidad(texto, localidades) {
  if (texto == null || texto === "") return texto;
  return findLocalidad(localidades, texto)?.nombre ?? texto;
}

function aplicarPatente(d, campos, patente) {
  if (!patente) return;
  const p = patentePlanilla(patente);
  for (const k of campos) {
    if (k in d) d[k] = p;
  }
}

/**
 * Cruza datos OCR con maestros (localidades, unidades, choferes).
 * Solo reemplaza cuando la coincidencia es clara.
 */
export function canonicalizarConMaestros(datos, tenant, ctx = {}) {
  const {
    localidades = [],
    choferes = [],
    unidades = [],
    choferDesdeTelefono = false,
    /** Si true, no reemplaza patentes/chofer por fuzzy match (edición manual del operador). */
    respetarEdicionManual = false,
  } = ctx;

  if (!datos) return datos;

  let d = { ...datos };
  const respetarManual = respetarEdicionManual || d._editado_manual === true;

  if (localidades.length) {
    const canonLoc = (t) => canonLocalidad(t, localidades);
    d = canonicalizarLocalidadesEnDatos(d, tenant, localidades, canonLoc);
  }

  if (unidades.length && !respetarManual) {
    if (tenant === "tsb" || tenant === "mye") {
      const chasis = findUnidad(unidades, d.chasis ?? d.patente_chasis, "tractor");
      if (chasis) aplicarPatente(d, ["chasis", "patente_chasis"], chasis.patente);
      const semi = findUnidad(unidades, d.acoplado ?? d.semi ?? d.patente_acoplado, "acoplado");
      if (semi) aplicarPatente(d, ["acoplado", "patente_acoplado", "semi"], semi.patente);
    } else if (tenant === "beraldi") {
      const tractor = findUnidad(unidades, d.tractor ?? d.chasis ?? d.patente_chasis, "tractor");
      if (tractor) aplicarPatente(d, ["tractor", "chasis", "patente_chasis"], tractor.patente);
      const semi = findUnidad(unidades, d.semi ?? d.acoplado ?? d.patente_acoplado, "acoplado");
      if (semi) aplicarPatente(d, ["semi", "acoplado", "patente_acoplado"], semi.patente);
    } else if (tenant === "corina") {
      const tractor = findUnidad(unidades, d.tractor ?? d.patente_chasis, "tractor");
      if (tractor) aplicarPatente(d, ["tractor", "patente_chasis"], tractor.patente);
      const semi = findUnidad(unidades, d.semi ?? d.patente_acoplado, "acoplado");
      if (semi) aplicarPatente(d, ["semi", "patente_acoplado"], semi.patente);
    }
  }

  if (choferes.length && !choferDesdeTelefono && !respetarManual) {
    const nombreOcr = d.conductor ?? d.chofer;
    const chofer = findChoferPorNombre(choferes, nombreOcr);
    if (chofer?.nombre) {
      if (tenant === "tsb" || tenant === "mye" || tenant === "corina") d.conductor = chofer.nombre;
      else d.chofer = chofer.nombre;
    }
  }

  return d;
}
