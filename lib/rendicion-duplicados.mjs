/**
 * Posibles duplicados para la mesa y la planilla ERP.
 * El bot frena el mismo Nº T + P.V.; acá se avisa lo que se le escapa cuando
 * la foto se leyó sin Nº T o con otro punto de venta. Avisa, no bloquea.
 */
function digitos(raw) {
  return String(raw || "").replace(/\D/g, "").replace(/^0+/, "");
}

function normNombre(raw) {
  return String(raw || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Día y mes "DD-MM"; el año del OCR no es confiable. */
export function diaMes(raw) {
  const s = String(raw || "").trim();
  let m = s.match(/^\d{4}-(\d{1,2})-(\d{1,2})/);
  if (m) return `${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  m = s.match(/^(\d{1,2})[/-](\d{1,2})(?!\d)/);
  return m ? `${m[1].padStart(2, "0")}-${m[2].padStart(2, "0")}` : null;
}

export function sonPosibleDuplicado(a, b) {
  const nroA = digitos(a.nro_t);
  const nroB = digitos(b.nro_t);
  const mismoMonto = Number(a.monto) > 0 && Number(a.monto) === Number(b.monto);
  const chofer = normNombre(a.chofer_nombre);
  const mismoChofer = Boolean(chofer) && chofer === normNombre(b.chofer_nombre);

  if (nroA && nroB) {
    // Menos de 4 dígitos suele ser la vía del peaje ("Via 5B"), no el ticket.
    return nroA === nroB && nroA.length >= 4 && (mismoMonto || mismoChofer);
  }
  if (!mismoMonto || !mismoChofer) return false;
  const diaA = diaMes(a.fecha_comprobante);
  const diaB = diaMes(b.fecha_comprobante);
  return !diaA || !diaB || diaA === diaB;
}

/** Map id → códigos con los que podría estar repetido. Ignora rechazados. */
export function mapaPosiblesDuplicados(rows = []) {
  const vivos = rows.filter((r) => r.estado !== "rechazado");
  const mapa = new Map();
  const sumar = (id, codigo) => mapa.set(id, [...(mapa.get(id) || []), codigo]);
  for (let i = 0; i < vivos.length; i += 1) {
    for (let j = i + 1; j < vivos.length; j += 1) {
      if (!sonPosibleDuplicado(vivos[i], vivos[j])) continue;
      sumar(vivos[i].id, vivos[j].codigo);
      sumar(vivos[j].id, vivos[i].codigo);
    }
  }
  return mapa;
}
