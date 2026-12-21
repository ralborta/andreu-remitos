/**
 * Agente WhatsApp de Rendición de gastos (Empliados).
 * Lee texto/foto → clasifica → deja pendiente de aprobación humana.
 */
import {
  labelCategoria,
  moneyAR,
  RENDICION_CATEGORIAS,
} from "./rendicion.mjs";

function extraerJson(text) {
  const t = String(text ?? "").trim();
  try {
    return JSON.parse(t);
  } catch {
    const m = t.match(/\{[\s\S]*\}/);
    if (!m) return null;
    try {
      return JSON.parse(m[0]);
    } catch {
      return null;
    }
  }
}

/** Token que parece patente AR (AA123BB, ABC123, AH318WC, MEZ 624). */
const PATENTE_REMITO =
  /(?:[A-Za-z]{2}\s?\d{3}\s?[A-Za-z]{2}|[A-Za-z]{2,3}\s?\d{3}|[A-Za-z]{2}\d{3}[A-Za-z]{2}|[A-Za-z0-9+]{6,8})/;

/**
 * Correcciones de remito que mencionan "remolque" / patente / destino.
 * No deben caer en el flujo de rendición de gastos.
 * Ej: "Semi/ Remolque: AH318WC Destino: Tron 25 Laje"
 */
export function pareceCorreccionRemitoVsGasto(texto) {
  const raw = String(texto ?? "").trim();
  if (!raw) return false;
  if (/\bsemi\s*\/\s*remolque\b/i.test(raw)) return true;
  if (
    new RegExp(
      String.raw`\b(?:semi|acoplado|remolque|chasis|tractor|patente)\s*(?:es|:)?\s*${PATENTE_REMITO.source}\b`,
      "i",
    ).test(raw)
  ) {
    return true;
  }
  if (/\bdestino\s*:?\s*\S+/i.test(raw) && !/\b(gasto|rendici[oó]n|ticket|factura|peaje|nafta)\b/i.test(raw)) {
    return true;
  }
  if (/\borigen\s*:?\s*\S+/i.test(raw) && !/\b(gasto|rendici[oó]n|ticket|factura)\b/i.test(raw)) {
    return true;
  }
  return false;
}

function heuristicaGasto(texto) {
  const t = String(texto ?? "").toLowerCase();
  let categoria = "otro";
  if (/nafta|combustible|gasoil|diesel|ypf|shell|axion|puma/.test(t)) categoria = "combustible";
  else if (/peaje|telepase|autopista/.test(t)) categoria = "peaje";
  else if (/llanta|cubierta|neum[aá]tico/.test(t)) categoria = "llantas";
  else if (/aceite|lubricante/.test(t)) categoria = "aceite";
  else if (
    /(?:remolque|gr[uú]a)/.test(t) &&
    !pareceCorreccionRemitoVsGasto(texto)
  ) {
    categoria = "remolque";
  } else if (/auxilio|mec[aá]nico|auxilio\s*mec/.test(t)) categoria = "auxilio_mecanico";
  else if (/arreglo|reparaci[oó]n|taller|mecanica|mecánica/.test(t)) categoria = "arreglo_menor";

  const montoMatch =
    t.match(/\$\s*([\d.]+(?:,\d{2})?)/) ||
    t.match(/\b([\d.]+(?:,\d{2})?)\s*(?:pesos|ars)?\b/);
  let monto = null;
  if (montoMatch) {
    const raw = montoMatch[1].replace(/\./g, "").replace(",", ".");
    const n = Number(raw);
    if (Number.isFinite(n) && n > 0) monto = n;
  }

  return {
    categoria,
    monto,
    proveedor: null,
    fecha_comprobante: null,
    descripcion: String(texto ?? "").trim().slice(0, 200) || null,
    mensaje: null,
    fuente: "heuristica",
  };
}

/** Pedido de foto antes de registrar el gasto (categoría conocida o genérico). */
export function mensajePedirFotoComprobante(texto) {
  const { categoria } = heuristicaGasto(texto);
  if (categoria && categoria !== "otro") {
    const cat = labelCategoria(categoria);
    return (
      `Dale ✅ Mandame la *foto del ticket/factura* del *${cat}*.\n\n` +
      `Cuando la reciba la dejo pendiente de *aprobación humana*.`
    );
  }
  return (
    `Dale ✅ Mandame la *foto del ticket/factura* (nafta, peaje, llantas, aceite, remolque, auxilio o arreglo menor).\n\n` +
    `También podés escribir el monto y qué es. Queda sujeto a *aprobación humana*.`
  );
}

async function callOpenAiVisionOrText({ texto, imageBase64, mime, ocrTexto, log }) {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) return null;
  const model =
    process.env.OPENAI_RENDICION_MODEL?.trim() ||
    process.env.OPENAI_VIAJES_MODEL?.trim() ||
    "gpt-4o-mini";

  const cats = RENDICION_CATEGORIAS.join("|");
  const system =
    "Sos el agente de Rendición de gastos de una logística argentina. " +
    "Clasificás comprobantes menores del chofer (peajes, combustible, etc.). Respondé SOLO JSON válido. " +
    "Si hay un número de viaje en el papel, ponelo en viaje_documento — NO lo trates como viaje Delfos confirmado.";

  const userText = `Analizá el gasto/comprobante del chofer.

Categorías válidas: ${cats}
- combustible: nafta/gasoil
- peaje
- arreglo_menor: arreglos chicos del vehículo
- llantas, aceite
- remolque, auxilio_mecanico
- otro

Reglas:
- Son gastos MENORES del viaje.
- Extraé monto numérico si aparece.
- En peajes/tickets fiscales argentinos extraé: punto_venta (P.V.), nro_t (Nº T / Nro T), iva_pct, rae (impuesto fitosanitario ENTE), cuit_proveedor.
- es_hoja_ruta: true solo si el papel es una hoja de ruta. Un ticket de peaje, nafta o factura NO lo es.
- viaje_documento: el número de viaje impreso en la hoja de ruta. Si no se lee, null. No lo marques como viaje Delfos.
- Solo generá "mensaje" si hay imagen de comprobante y NO es hoja de ruta: respuesta corta rioplatense confirmando lo leído y avisando que queda pendiente de aprobación humana. Si es hoja de ruta, mensaje vacío: el sistema pregunta el número de viaje aparte.
- Sin imagen de comprobante no digas que quedó pendiente: el sistema pedirá la foto aparte.

Texto del chofer (si hay):
"""
${texto || "(sin texto)"}
"""

${ocrTexto ? `TEXTO_OCR_DOCUMENT_AI:\n"""\n${String(ocrTexto).slice(0, 6000)}\n"""` : ""}

JSON:
{
  "categoria": "${cats}",
  "monto": number|null,
  "proveedor": string|null,
  "fecha_comprobante": string|null,
  "descripcion": string|null,
  "punto_venta": string|null,
  "nro_t": string|null,
  "iva_pct": number|null,
  "rae": boolean,
  "monto_rae": number|null,
  "cuit_proveedor": string|null,
  "es_hoja_ruta": boolean,
  "viaje_documento": string|null,
  "mensaje": string,
  "confianza": number
}`;

  const content = imageBase64
    ? [
        { type: "text", text: userText },
        {
          type: "image_url",
          image_url: {
            url: `data:${mime || "image/jpeg"};base64,${imageBase64}`,
          },
        },
      ]
    : userText;

  try {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        max_tokens: 500,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: system },
          { role: "user", content },
        ],
      }),
      signal: AbortSignal.timeout(Number(process.env.RENDICION_IA_TIMEOUT_MS) || 25000),
    });
    if (!res.ok) throw new Error(`OpenAI ${res.status}`);
    const data = await res.json();
    return extraerJson(data.choices?.[0]?.message?.content ?? "");
  } catch (err) {
    log?.warn?.({ err: err.message }, "Rendición IA falló");
    return null;
  }
}

export async function interpretarGastoWhatsApp({
  texto,
  imageBuffer,
  mime,
  ocrTexto = null,
  log,
} = {}) {
  const heur = heuristicaGasto(texto);
  let imageBase64 = null;
  if (imageBuffer?.length) {
    imageBase64 = Buffer.from(imageBuffer).toString("base64");
  }

  const ia = await callOpenAiVisionOrText({
    texto,
    imageBase64,
    mime,
    ocrTexto,
    log,
  });

  if (!ia) return { ...heur, texto_ocr: ocrTexto || null };

  let categoria = String(ia.categoria || heur.categoria || "otro")
    .toLowerCase()
    .trim();
  if (!RENDICION_CATEGORIAS.includes(categoria)) categoria = heur.categoria || "otro";

  const monto =
    ia.monto != null && Number.isFinite(Number(ia.monto))
      ? Number(ia.monto)
      : heur.monto;

  return {
    categoria,
    monto,
    proveedor: ia.proveedor ? String(ia.proveedor).trim() : null,
    fecha_comprobante: ia.fecha_comprobante || null,
    descripcion: ia.descripcion || heur.descripcion,
    punto_venta: ia.punto_venta ? String(ia.punto_venta).trim() : null,
    nro_t: ia.nro_t ? String(ia.nro_t).trim() : null,
    iva_pct:
      ia.iva_pct != null && Number.isFinite(Number(ia.iva_pct))
        ? Number(ia.iva_pct)
        : null,
    rae: Boolean(ia.rae),
    monto_rae:
      ia.monto_rae != null && Number.isFinite(Number(ia.monto_rae))
        ? Number(ia.monto_rae)
        : null,
    cuit_proveedor: ia.cuit_proveedor ? String(ia.cuit_proveedor).trim() : null,
    es_hoja_ruta: Boolean(ia.es_hoja_ruta),
    viaje_documento: ia.viaje_documento ? String(ia.viaje_documento).trim() : null,
    mensaje: ia.mensaje ? String(ia.mensaje).trim() : null,
    fuente: "ia",
    confianza: Number(ia.confianza) || 0.7,
    texto_ocr: ocrTexto || null,
  };
}

export function mensajeConfirmacionGasto(gasto, interpretacion) {
  if (interpretacion?.mensaje) return interpretacion.mensaje;
  const cat = labelCategoria(gasto.categoria);
  const monto = gasto.monto != null ? moneyAR(gasto.monto) : "monto a confirmar";
  return (
    `Listo ✅ Registré tu gasto *${cat}* (${monto})` +
    (gasto.proveedor ? ` · ${gasto.proveedor}` : "") +
    `.\n\nCódigo *${gasto.codigo}*. Queda *pendiente de aprobación* del backoffice.`
  );
}

export function mensajeDecisionGasto(gasto) {
  const cat = labelCategoria(gasto.categoria);
  const monto = gasto.monto != null ? moneyAR(gasto.monto) : "";
  if (gasto.estado === "aprobado") {
    return (
      `✅ Tu gasto *${gasto.codigo}* (${cat}${monto ? ` ${monto}` : ""}) fue *aprobado*.` +
      (gasto.nota_aprobacion ? `\nNota: ${gasto.nota_aprobacion}` : "")
    );
  }
  if (gasto.estado === "rechazado") {
    return (
      `❌ Tu gasto *${gasto.codigo}* (${cat}) fue *rechazado*.` +
      (gasto.nota_aprobacion ? `\nMotivo: ${gasto.nota_aprobacion}` : "") +
      `\nSi querés, mandá otro comprobante o pedí a tráfico.`
    );
  }
  return null;
}

/** Foto o texto de hoja de ruta (no un ticket de gasto). */
export function pareceHojaRuta(texto) {
  return /hoja\s+de\s+ruta|hoja\s+ruta/i.test(String(texto ?? ""));
}

/** Primer número de viaje escrito por el chofer (no un teléfono). */
export function extraerNumeroViaje(texto) {
  const t = String(texto ?? "").toUpperCase();
  const prefijoRuido = /^(SI|NO|OK|ES|EL|LA|DE|DEL|UN|AL|POR|QUE|DAL)$/;
  for (const coded of t.matchAll(/\b([A-Z]{1,4})[-\s]?(\d{3,8})\b/g)) {
    if (!prefijoRuido.test(coded[1])) return `${coded[1]}-${coded[2]}`;
  }
  const nums = [...t.matchAll(/\b(\d{3,8})\b/g)].map((m) => m[1]);
  return nums[0] || null;
}

export function mensajeConfirmarViajeHoja(numero) {
  if (numero) {
    return (
      `En la hoja de ruta leí el número de viaje *${numero}*.\n\n` +
      `¿Es correcto? Respondé *SÍ* o *NO*.`
    );
  }
  return (
    `No pude leer el número de viaje en la hoja de ruta.\n\n` +
    `Escribime el número que figura.`
  );
}

export function mensajePedirNumeroViajeHoja() {
  return `Dale. Escribime el número de viaje correcto de la hoja de ruta.`;
}

export function mensajeViajeHojaConfirmado(numero) {
  return (
    `Listo ✅ Anoté el número de viaje *${numero}* de la hoja de ruta.\n\n` +
    `Queda pendiente de aprobación. La mesa confirma aparte el nº de Delfos.`
  );
}

/**
 * Respuesta del chofer sobre el número de la hoja.
 * fase: "confirmar" (hay un número leído) | "escribir" (hay que dictarlo).
 */
export function interpretarRespuestaViajeHoja(texto, fase) {
  const t = String(texto ?? "").trim();
  const plano = t.normalize("NFD").replace(/\p{M}/gu, "");
  const numero = extraerNumeroViaje(t);
  const no = /^(no|nop|nel|incorrecto|mal|equivocado)\b/i.test(plano);
  const si = /^(si|ok|dale|correcto|exacto|confirmo|bien)\b/i.test(plano);
  if (numero) return { accion: "guardar", numero };
  if (fase === "confirmar" && si && !no) return { accion: "aceptar" };
  if (no) return { accion: "pedir" };
  if (fase === "escribir") return { accion: "repedir" };
  return { accion: "repreguntar" };
}

/** ¿Parece gasto / rendición? (solo emergencia sin IA) */
export function pareceRendicionGasto(texto) {
  // "Semi/ Remolque: AH318WC" es corrección de remito, no gasto de remolque/grúa.
  if (pareceCorreccionRemitoVsGasto(texto)) return false;
  const t = String(texto ?? "").toLowerCase();
  return /\b(rendici[oó]n|gasto|nafta|combustible|peaje|ticket|factura|comprobante|llanta|aceite|remolque|auxilio|taller|arreglo)\b/i.test(
    t,
  );
}
