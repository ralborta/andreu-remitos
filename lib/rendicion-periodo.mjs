/**
 * Ciclo de rendición Andreu: del 21 al 20 del mes siguiente.
 * Ej. 21/12/2026 → 20/01/2027 (id 2026-12).
 */

function pad(n) {
  return String(n).padStart(2, "0");
}

function ymd(iso) {
  const s = String(iso || "").trim();
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return { y: Number(m[1]), mo: Number(m[2]), d: Number(m[3]) };
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return null;
  return { y: d.getFullYear(), mo: d.getMonth() + 1, d: d.getDate() };
}

function isoDay(y, mo, d) {
  return `${y}-${pad(mo)}-${pad(d)}`;
}

export function periodo21a20De(isoDate) {
  const p = ymd(isoDate);
  if (!p) return null;
  let startY = p.y;
  let startM = p.mo;
  if (p.d < 21) {
    startM -= 1;
    if (startM < 1) {
      startM = 12;
      startY -= 1;
    }
  }
  let endM = startM + 1;
  let endY = startY;
  if (endM > 12) {
    endM = 1;
    endY += 1;
  }
  return {
    id: `${startY}-${pad(startM)}`,
    desde: isoDay(startY, startM, 21),
    hasta: isoDay(endY, endM, 20),
  };
}

export function periodoActual21a20(ahora = new Date()) {
  const y = ahora.getFullYear();
  const mo = ahora.getMonth() + 1;
  const d = ahora.getDate();
  return periodo21a20De(`${y}-${pad(mo)}-${pad(d)}`);
}

function enRango(dia, desde, hasta) {
  return dia >= desde && dia <= hasta;
}

export function periodoCerradoContiene(cerrados, isoDate) {
  const p = ymd(isoDate);
  if (!p || !Array.isArray(cerrados) || !cerrados.length) return null;
  const dia = isoDay(p.y, p.mo, p.d);
  return cerrados.find((c) => c?.desde && c?.hasta && enRango(dia, c.desde, c.hasta)) || null;
}

/** Usernames que pueden cerrar el período (Mayra). Extra vía env. */
export function usernamesCierrePeriodo() {
  const extra = String(process.env.RENDICION_CIERRE_USERNAMES || "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return [...new Set(["mduarte", ...extra])];
}

export function puedeCerrarPeriodoRendicion(user) {
  const u = String(user?.username || "").trim().toLowerCase();
  if (!u) return false;
  return usernamesCierrePeriodo().includes(u);
}
