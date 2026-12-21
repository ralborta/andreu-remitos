/**
 * Lectura de env con nombre nuevo (EMPLIADOS_*) y fallback legacy (SOL_*)
 * para no romper despliegues en Easypanel antes de migrar variables.
 * Nunca exponer la marca antigua "SOL" en UI / mensajes al usuario.
 */

/** Primero la clave nueva; si falta, la legacy. */
export function envGet(newKey, legacyKey, fallback = undefined) {
  const neo = process.env[newKey];
  if (neo != null && neo !== "") return neo;
  if (legacyKey) {
    const legacy = process.env[legacyKey];
    if (legacy != null && legacy !== "") return legacy;
  }
  return fallback;
}

export function envFlag(newKey, legacyKey, defaultFalse = true) {
  const raw = envGet(newKey, legacyKey, defaultFalse ? "" : "false");
  return String(raw ?? "").toLowerCase() === "true";
}

export function envInt(newKey, legacyKey, fallback) {
  const n = parseInt(envGet(newKey, legacyKey, String(fallback)) ?? "", 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}
