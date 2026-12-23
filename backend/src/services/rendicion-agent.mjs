import {
  interpretarGastoWhatsApp,
  mensajeConfirmacionGasto,
  mensajePedirFotoComprobante,
  mensajePedirViajeOHoja,
  mensajeRechazoNoComprobante,
  mensajeDuplicadoGasto,
  mensajeConfirmarAsociacionViaje,
  mensajeViajeAsignado,
  mensajeViajeAsociacionCancelada,
  mensajeForkRemitoGastos,
  mensajePedirMoneda,
  mensajePedirTipoCambio,
  mensajeTipoCambioListo,
  mensajePesosArgentinosListo,
  hintMonedaLote,
  normalizarComidaChile,
  mensajePedirFotoRemitoOperacion,
  pareceRendicionGasto,
  parseAsignacionViaje,
  parseForzarDuplicado,
  parseNroTicketRespuesta,
  necesitaNroT,
  mensajePedirNroT,
  motivoForzarDuplicadoValido,
  pareceAfirmacionCorta,
  pareceNegacionCorta,
  aplicarReglaCombustibleCtaCte,
  esComprobanteGastoAceptable,
  interpretarTipoOperacion,
  interpretarMoneda,
  extraerTipoCambio,
} from "../../../lib/rendicion-wa.mjs";
import { convertirClpAArs } from "../../../lib/tipo-cambio.mjs";
import { extraerNumeroViajeHoja, pareceDocumentoHojaRuta } from "../../../lib/hoja-ruta.mjs";
import * as rendicionStore from "../db/rendicion-store.mjs";
import * as hojaStore from "../db/hoja-ruta-store.mjs";
import { sendWhatsAppMessage } from "../../../lib/builderbot-send.mjs";
import { sanitizePhone } from "../../../lib/builderbot-webhook.mjs";
import * as convStore from "../db/conversations-store.mjs";
import * as master from "../db/master-data-store.mjs";
import { persistChatMedia } from "./chat-media.mjs";
import { findChoferPorNombre } from "../../../lib/maestros-match.mjs";
import { viajeBloqueadoPorCierre } from "../db/rendicion-periodo-store.mjs";

function esAdministracion(chofer) {
  return String(chofer?.observacion || "").toUpperCase() === "ADMINISTRACION";
}

/** Encargados / supervisores en Parámetros → Choferes → tipo Administración. */
export async function telefonoEsEncargadoRendicion(telefono) {
  const phone = sanitizePhone(telefono);
  if (!phone) return false;
  const row = await master.resolverChoferPorTelefono(phone);
  return Boolean(row && esAdministracion(row));
}

/** Choferes registrados en Parámetros / maestros (no Administración). */
export async function telefonoEsChoferRegistrado(telefono) {
  const phone = sanitizePhone(telefono);
  if (!phone) return false;
  const row = await master.resolverChoferPorTelefono(phone);
  if (row && esAdministracion(row)) return false;
  return Boolean(row);
}

export function mensajeRendicionSoloChoferes() {
  return (
    `La *rendición de gastos* es solo para *choferes registrados*.\n\n` +
    `Si necesitás un *viaje/flete* o abrir un *reclamo*, contame y te ayudo.`
  );
}

async function resolverChoferRendicion(telefono) {
  const phone = sanitizePhone(telefono);
  if (!phone) return null;
  const row = await master.resolverChoferPorTelefono(phone);
  if (row && esAdministracion(row)) return null;
  return row;
}

async function enviar(phone, mensaje, meta = {}) {
  const p = sanitizePhone(phone);
  if (!p || !mensaje?.trim()) return;
  await sendWhatsAppMessage({ number: p, message: mensaje });
  await convStore.appendMensaje(
    p,
    { texto: mensaje, tipo: "text", gasto_id: meta.gasto_id ?? null },
    { dir: "out", from: "bot", agente: "rendicion", nombre: meta.nombre ?? null },
  );
}

/** Viaje conocido → ¿REMITO o GASTOS? No crea gasto ni remito. */
export async function abrirForkRemitoGastos({
  telefono,
  nombre,
  nroViaje,
  hojaId = null,
  choferNombre = null,
  choferTelefono = null,
  esEncargado = false,
  log,
} = {}) {
  const phone = sanitizePhone(telefono);
  if (!phone || !nroViaje) return null;
  await convStore.setOperacionForkPendiente(phone, {
    nro_viaje: String(nroViaje).trim(),
    hoja_id: hojaId || null,
    chofer_nombre: choferNombre || null,
    chofer_telefono: choferTelefono || null,
    es_encargado: Boolean(esEncargado),
    fase: "tipo",
    moneda: null,
    tipo_cambio: null,
  });
  const msg = mensajeForkRemitoGastos({ chofer: choferNombre, viaje: nroViaje });
  await enviar(phone, msg, { nombre });
  log?.info?.({ nroViaje, esEncargado }, "Operación: fork REMITO/GASTOS");
  return { flow: "operacion_fork", mensaje: msg, message: msg, nro_viaje: nroViaje };
}

export async function continuarForkRemitoGastos({
  telefono,
  texto,
  nombre,
  log,
} = {}) {
  const phone = sanitizePhone(telefono);
  const pending = phone ? await convStore.getOperacionForkPendiente(phone) : null;
  if (!phone || !pending?.nro_viaje) return null;
  const t = String(texto ?? "").trim();

  if (pending.fase === "tipo" || !pending.fase) {
    const tipo = interpretarTipoOperacion(t);
    if (!tipo) {
      const msg = mensajeForkRemitoGastos({
        chofer: pending.chofer_nombre,
        viaje: pending.nro_viaje,
      });
      await enviar(phone, msg, { nombre });
      return { flow: "operacion_fork", mensaje: msg, message: msg };
    }
    if (tipo === "remito") {
      await convStore.setOperacionForkPendiente(phone, null);
      await convStore.clearEsperandoComprobantesRendicion(phone).catch(() => {});
      await convStore.setDocumentoTipoPreferido(phone, "remito").catch(() => {});
      const msg = mensajePedirFotoRemitoOperacion();
      await enviar(phone, msg, { nombre });
      return { flow: "operacion_remito_pedir_foto", mensaje: msg, message: msg, pasarARemito: true };
    }
    if (pending.es_encargado) {
      pending.tipo = "gastos";
      pending.fase = "moneda";
      await convStore.setOperacionForkPendiente(phone, pending);
      const msg = mensajePedirMoneda();
      await enviar(phone, msg, { nombre });
      return { flow: "operacion_moneda", mensaje: msg, message: msg };
    }
    await convStore.setOperacionForkPendiente(phone, null);
    await convStore.setEsperandoComprobantesRendicion(phone, true, {
      nroViajeDelfos: pending.nro_viaje,
      hojaRutaId: pending.hoja_id || null,
    });
    const msg =
      `Ok ✅ Viaje *${pending.nro_viaje}* activo para *gastos*.\n\n` +
      `Mandá las fotos de los tickets. Cuando termines, escribí *listo*.`;
    await enviar(phone, msg, { nombre });
    return { flow: "operacion_gastos_foto", mensaje: msg, message: msg };
  }

  if (pending.fase === "moneda") {
    const mon = interpretarMoneda(t);
    if (!mon) {
      const msg = mensajePedirMoneda();
      await enviar(phone, msg, { nombre });
      return { flow: "operacion_moneda", mensaje: msg, message: msg };
    }
    pending.moneda = mon;
    if (mon === "CLP") {
      pending.fase = "tipo_cambio";
      await convStore.setOperacionForkPendiente(phone, pending);
      const msg = mensajePedirTipoCambio({
        chofer: pending.chofer_nombre,
        viaje: pending.nro_viaje,
      });
      await enviar(phone, msg, { nombre });
      return { flow: "operacion_tipo_cambio", mensaje: msg, message: msg };
    }
    await convStore.setOperacionForkPendiente(phone, null);
    await convStore.setRendicionEncargadoPendiente(phone, {
      fase: "foto",
      nro_viaje: pending.nro_viaje,
      chofer_nombre: pending.chofer_nombre,
      chofer_telefono: pending.chofer_telefono || null,
      imagen_url: null,
      boletas_cargadas: 0,
      moneda: "ARS",
      tipo_cambio: null,
      tipo: "gastos",
    });
    const msg = `Dale, ahora mandame la *foto del ticket* para imputarlo a *${pending.chofer_nombre || "el chofer"}* · viaje *${pending.nro_viaje}*.`;
    await enviar(phone, msg, { nombre });
    return { flow: "operacion_foto", mensaje: msg, message: msg };
  }

  if (pending.fase === "tipo_cambio") {
    const tc = extraerTipoCambio(t);
    if (!tc) {
      const msg = mensajePedirTipoCambio({
        chofer: pending.chofer_nombre,
        viaje: pending.nro_viaje,
      });
      await enviar(phone, msg, { nombre });
      return { flow: "operacion_tipo_cambio", mensaje: msg, message: msg };
    }
    await convStore.setOperacionForkPendiente(phone, null);
    await convStore.setRendicionEncargadoPendiente(phone, {
      fase: "foto",
      nro_viaje: pending.nro_viaje,
      chofer_nombre: pending.chofer_nombre,
      chofer_telefono: pending.chofer_telefono || null,
      imagen_url: null,
      boletas_cargadas: 0,
      moneda: "CLP",
      tipo_cambio: tc,
      tipo: "gastos",
    });
    const aviso = mensajeTipoCambioListo(tc);
    const foto = `Dale, ahora mandame la *foto del ticket* para imputarlo a *${pending.chofer_nombre || "el chofer"}* · viaje *${pending.nro_viaje}*.`;
    const msg = `${aviso}\n${foto}`;
    await enviar(phone, msg, { nombre });
    return { flow: "operacion_foto", mensaje: msg, message: msg };
  }

  return null;
}

async function crearGastoDesdeInterp({
  phone,
  nombre,
  chofer,
  interp,
  nroViaje,
  hojaId,
  t,
  ocrTexto,
  imagenPersistida,
  extraNota = null,
}) {
  const notaParts = [
    t || null,
    interp.combustible_cta_cte ? "cta_cte" : null,
    interp.pago_chofer ? "pago_chofer" : null,
    extraNota,
  ].filter(Boolean);

  return rendicionStore.crearGasto({
    telefono: phone,
    chofer_nombre: nombre || chofer?.nombre || null,
    categoria: interp.categoria,
    monto: interp.monto,
    moneda: interp.moneda || "ARS",
    moneda_origen: interp.moneda_origen || null,
    monto_origen: interp.monto_origen ?? null,
    tc_clp_ars: interp.tc_clp_ars ?? null,
    tc_fecha: interp.tc_fecha || null,
    tc_fuente: interp.tc_fuente || null,
    proveedor: interp.proveedor,
    fecha_comprobante: interp.fecha_comprobante,
    descripcion: interp.descripcion,
    punto_venta: interp.punto_venta,
    nro_t: interp.nro_t,
    iva_pct: interp.iva_pct,
    rae: interp.rae,
    monto_rae: interp.monto_rae,
    cuit_proveedor: interp.cuit_proveedor,
    viaje_documento: interp.viaje_documento,
    nro_viaje_delfos: nroViaje,
    remito_ref: hojaId ? `hoja:${hojaId}` : null,
    nota_chofer: notaParts.length ? notaParts.join(" · ") : null,
    texto_ocr: ocrTexto || interp.texto_ocr || null,
    imagen_url: imagenPersistida || null,
    estado: "pendiente_aprobacion",
  });
}

/**
 * Respuestas cortas: confirmar viaje (sí/no) o forzar duplicado con motivo.
 */
export async function procesarPendientesRendicionWhatsApp({
  telefono,
  texto,
  nombre,
  log,
} = {}) {
  const phone = sanitizePhone(telefono);
  const t = String(texto ?? "").trim();
  if (!phone || !t) return null;

  const chofer = await resolverChoferRendicion(phone);
  if (!chofer) return null;

  const conv = await convStore.getConversacion(phone);

  const pendNroT = convStore.getPendienteNroTRendicion(conv);
  if (pendNroT?.payload) {
    const nroT = parseNroTicketRespuesta(t);
    if (!nroT) {
      const msg = mensajePedirNroT();
      await enviar(phone, msg, { nombre });
      return { flow: "rendicion_pedir_nro_t", mensaje: msg, message: msg };
    }
    await convStore.clearPendienteNroTRendicion(phone);
    const payload = { ...pendNroT.payload, nro_t: nroT };
    const dup = await rendicionStore.buscarDuplicadoGasto({
      nro_t: nroT,
      punto_venta: payload.punto_venta,
    });
    if (dup) {
      await convStore.setPendienteDuplicadoRendicion(phone, {
        dup_codigo: dup.codigo,
        dup_id: dup.id,
        payload,
      });
      const msg = mensajeDuplicadoGasto(dup);
      await enviar(phone, msg, { nombre });
      return { flow: "rendicion_duplicado", gasto: dup, mensaje: msg, message: msg };
    }
    const gasto = await rendicionStore.crearGasto({
      ...payload,
      estado: "pendiente_aprobacion",
    });
    await convStore.setEsperandoComprobantesRendicion(phone, true, {
      nroViajeDelfos: payload.nro_viaje_delfos || null,
    });
    const msg =
      `Listo. Ticket *${gasto.codigo}* · Nº T *${nroT}* pendiente de aprobación.\n\n` +
      `Si tenés *otro ticket*, mandá la foto. Si no, escribí *listo*.`;
    await enviar(phone, msg, { nombre, gasto_id: gasto.id });
    return { flow: "rendicion_nro_t_ok", gasto, mensaje: msg, message: msg };
  }

  // 1) Confirmar / cancelar asociación a viaje
  const pendViaje = convStore.getPendienteConfirmViajeRendicion(conv);
  if (pendViaje) {
    if (pareceAfirmacionCorta(t)) {
      await convStore.setEsperandoComprobantesRendicion(phone, true, {
        nroViajeDelfos: pendViaje.nroViajeDelfos,
        hojaRutaId: pendViaje.hojaRutaId || null,
      });
      await convStore.clearPendienteConfirmViajeRendicion(phone);
      const msg = mensajeViajeAsignado(pendViaje.nroViajeDelfos, {
        hojaCodigo: pendViaje.hojaCodigo,
      });
      await enviar(phone, msg, { nombre });
      log?.info?.(
        { nro: pendViaje.nroViajeDelfos, hojaId: pendViaje.hojaRutaId },
        "Rendición: viaje confirmado por chofer",
      );
      return {
        flow: "rendicion_viaje_confirmado",
        nro_viaje_delfos: pendViaje.nroViajeDelfos,
        mensaje: msg,
        message: msg,
      };
    }
    if (pareceNegacionCorta(t)) {
      await convStore.clearPendienteConfirmViajeRendicion(phone);
      const msg = mensajeViajeAsociacionCancelada();
      await enviar(phone, msg, { nombre });
      return {
        flow: "rendicion_viaje_cancelado",
        mensaje: msg,
        message: msg,
      };
    }
    // Si escribió otra cosa mientras espera sí/no, repreguntar
    if (!parseAsignacionViaje(t) && !parseForzarDuplicado(t)) {
      const msg = mensajeConfirmarAsociacionViaje({
        nroViaje: pendViaje.nroViajeDelfos,
        hojaCodigo: pendViaje.hojaCodigo,
      });
      await enviar(phone, msg, { nombre });
      return {
        flow: "rendicion_viaje_repreguntar",
        mensaje: msg,
        message: msg,
      };
    }
  }

  // 2) Forzar duplicado excepcional
  const forzar = parseForzarDuplicado(t);
  if (forzar) {
    const draft = convStore.getPendienteDuplicadoRendicion(conv);
    if (!draft?.payload) {
      const msg =
        `No hay un ticket duplicado pendiente de forzar.\n\n` +
        `Si mandás de nuevo un ticket repetido, te voy a indicar cómo forzar con motivo.`;
      await enviar(phone, msg, { nombre });
      return { flow: "rendicion_forzar_sin_pendiente", mensaje: msg, message: msg };
    }
    if (!motivoForzarDuplicadoValido(forzar.motivo)) {
      const msg =
        `Para forzar el duplicado necesitás un *motivo* (mín. autorización).\n\n` +
        `Ej: *forzar duplicado autorizado mesa*`;
      await enviar(phone, msg, { nombre });
      return { flow: "rendicion_forzar_sin_motivo", mensaje: msg, message: msg };
    }

    const payload = draft.payload;
    const gasto = await rendicionStore.crearGasto({
      ...payload,
      forzar_duplicado: true,
      nota_chofer: [
        payload.nota_chofer,
        `forzar_duplicado · ${forzar.motivo}`,
        draft.dup_codigo ? `orig ${draft.dup_codigo}` : null,
      ]
        .filter(Boolean)
        .join(" · "),
      estado: "pendiente_aprobacion",
    });
    await convStore.clearPendienteDuplicadoRendicion(phone);
    await convStore.setEsperandoComprobantesRendicion(phone, true, {
      nroViajeDelfos: payload.nro_viaje_delfos || null,
      hojaRutaId: payload.remito_ref?.startsWith("hoja:")
        ? payload.remito_ref.slice(5)
        : undefined,
    });

    const mensaje =
      `⚠️ Duplicado *forzado* (excepción).\n` +
      `Motivo: ${forzar.motivo}\n\n` +
      `Código *${gasto.codigo}* · queda *pendiente de aprobación*.\n\n` +
      `Si tenés *otro ticket*, mandá la foto. Si no, escribí *listo*.`;
    await enviar(phone, mensaje, { nombre, gasto_id: gasto.id });
    log?.info?.(
      { id: gasto.id, codigo: gasto.codigo, motivo: forzar.motivo, orig: draft.dup_codigo },
      "Rendición: duplicado forzado con motivo",
    );
    return {
      flow: "rendicion_duplicado_forzado",
      gasto,
      mensaje,
      message: mensaje,
    };
  }

  return null;
}

/**
 * Propone asociar gastos a un viaje Delfos (pide sí/no antes de activar).
 */
export async function asignarViajeRendicionWhatsApp({
  telefono,
  texto,
  nombre,
  log,
} = {}) {
  const phone = sanitizePhone(telefono);
  let nro = parseAsignacionViaje(texto);
  const t = String(texto ?? "").trim();
  if (!nro && /^\d{4,8}$/.test(t)) {
    const conocido = await rendicionStore.nroViajeConocidoPorChofer(phone, t);
    const hojaPrev = conocido
      ? true
      : Boolean(await hojaStore.findHojaPorNroViaje({ telefono: phone, nroViajeDelfos: t }));
    if (conocido || hojaPrev) nro = t;
  }
  if (!phone || !nro) return null;

  const chofer = await resolverChoferRendicion(phone);
  if (!chofer) {
    const msg = mensajeRendicionSoloChoferes();
    await enviar(phone, msg, { nombre });
    return { flow: "rendicion_solo_choferes", mensaje: msg, message: msg, bloqueado: true };
  }

  const cerrado = await viajeBloqueadoPorCierre(nro);
  if (cerrado) {
    await enviar(phone, cerrado.mensaje, { nombre });
    return { flow: "rendicion_viaje_periodo_cerrado", mensaje: cerrado.mensaje, message: cerrado.mensaje };
  }

  const hoja = await hojaStore.findHojaPorNroViaje({
    telefono: phone,
    nroViajeDelfos: nro,
  });
  await convStore.setPendienteConfirmViajeRendicion(phone, {
    nroViajeDelfos: nro,
    hojaRutaId: hoja?.id || null,
    hojaCodigo: hoja?.codigo || null,
  });

  const msg = mensajeConfirmarAsociacionViaje({
    nroViaje: nro,
    hojaCodigo: hoja?.codigo || null,
  });
  await enviar(phone, msg, { nombre });
  log?.info?.(
    { nro, hojaId: hoja?.id || null, foundHoja: Boolean(hoja) },
    "Rendición: pedida confirmación de viaje",
  );
  return {
    flow: "rendicion_viaje_pedir_confirmacion",
    nro_viaje_delfos: nro,
    hoja_id: hoja?.id || null,
    mensaje: msg,
    message: msg,
  };
}

/**
 * Procesa mensaje/foto de gasto del chofer → deja pendiente de aprobación.
 */
export async function procesarGastoWhatsApp({
  telefono,
  texto,
  nombre,
  imageBuffer,
  mime,
  imagenUrl,
  log,
  forzar = false,
} = {}) {
  const phone = sanitizePhone(telefono);
  const t = String(texto ?? "").trim();
  if (!phone) return null;
  if (!forzar && !imageBuffer && !pareceRendicionGasto(t)) return null;

  // Clientes / números no registrados: NUNCA crear gasto ni pedir comprobante de rendición.
  const chofer = await resolverChoferRendicion(phone);
  if (!chofer) {
    log?.info?.({ phone }, "Rendición bloqueada: teléfono no es chofer registrado");
    const msg = mensajeRendicionSoloChoferes();
    await enviar(phone, msg, { nombre });
    return {
      flow: "rendicion_solo_choferes",
      mensaje: msg,
      message: msg,
      bloqueado: true,
    };
  }

  let imagenPersistida = imagenUrl || null;
  if (imageBuffer?.length) {
    const saved = persistChatMedia(imageBuffer, mime || "image/jpeg");
    if (saved?.publicUrl) imagenPersistida = saved.publicUrl;
  }

  if (t || imagenPersistida || imageBuffer) {
    await convStore.appendMensaje(
      phone,
      {
        texto: t || "[Comprobante de gasto]",
        tipo: imageBuffer || imagenPersistida ? "image" : "text",
        imagen_url: imagenPersistida,
      },
      { dir: "in", from: "client", nombre, agente: "rendicion" },
    );
  }

  // Sin foto del comprobante NO se registra el gasto (aunque diga "peaje"/"nafta").
  const tieneFoto = !!(imageBuffer?.length || imagenPersistida);
  if (!tieneFoto) {
    await convStore.setEsperandoComprobantesRendicion(phone, true);
    const msg = mensajePedirFotoComprobante(t);
    await enviar(phone, msg, { nombre });
    return { flow: "rendicion_pedir_foto", mensaje: msg, message: msg };
  }

  let ocrTexto = null;
  if (imageBuffer?.length) {
    try {
      const { ocrDocumento } = await import("../../../lib/document-ai.mjs");
      const ocr = await ocrDocumento(imageBuffer, "gasto.jpg");
      ocrTexto = String(ocr?.texto || "").trim() || null;
      log?.info?.(
        { chars: ocrTexto?.length || 0, processor: ocr?.processor_id },
        "Rendición Document AI OCR",
      );
    } catch (err) {
      log?.warn?.({ err: err.message }, "Rendición Document AI falló");
    }
  }

  let interp = await interpretarGastoWhatsApp({
    texto: t,
    imageBuffer,
    mime,
    ocrTexto,
    log,
  });
  interp = aplicarReglaCombustibleCtaCte(interp, t);
  interp = normalizarComidaChile(interp);

  if (!esComprobanteGastoAceptable({ ocrTexto, interp })) {
    const msg = mensajeRechazoNoComprobante();
    await enviar(phone, msg, { nombre });
    log?.info?.(
      { categoria: interp.categoria, chars: ocrTexto?.length || 0 },
      "Rendición: foto rechazada (no parece comprobante)",
    );
    return { flow: "rendicion_rechazo_no_comprobante", mensaje: msg, message: msg };
  }

  // Nº viaje SOLO de la hoja/sesión activa (hasta "listo").
  const conv = await convStore.getConversacion(phone);
  const nroViaje = convStore.nroViajeDelfosActivo(conv);
  const hojaId = conv?.hoja_ruta_activa_id || null;
  if (nroViaje) {
    const cerrado = await viajeBloqueadoPorCierre(nroViaje);
    if (cerrado) {
      await convStore.clearEsperandoComprobantesRendicion(phone).catch(() => {});
      await enviar(phone, cerrado.mensaje, { nombre });
      return { flow: "rendicion_viaje_periodo_cerrado", mensaje: cerrado.mensaje, message: cerrado.mensaje };
    }
  }
  if (!nroViaje) {
    const msg = mensajePedirViajeOHoja();
    await enviar(phone, msg, { nombre });
    log?.info?.({ phone }, "Rendición: sin viaje activo tras LISTO / sin hoja");
    return { flow: "rendicion_pedir_viaje", mensaje: msg, message: msg };
  }

  if (necesitaNroT(interp)) {
    await convStore.setPendienteNroTRendicion(phone, {
      payload: {
        telefono: phone,
        chofer_nombre: nombre || chofer?.nombre || null,
        categoria: interp.categoria,
        monto: interp.monto,
        moneda: interp.moneda || "ARS",
        moneda_origen: interp.moneda_origen || null,
        monto_origen: interp.monto_origen ?? null,
        tc_clp_ars: interp.tc_clp_ars ?? null,
        tc_fecha: interp.tc_fecha || null,
        tc_fuente: interp.tc_fuente || null,
        proveedor: interp.proveedor,
        fecha_comprobante: interp.fecha_comprobante,
        descripcion: interp.descripcion,
        punto_venta: interp.punto_venta,
        nro_t: null,
        iva_pct: interp.iva_pct,
        rae: interp.rae,
        monto_rae: interp.monto_rae,
        cuit_proveedor: interp.cuit_proveedor,
        viaje_documento: interp.viaje_documento,
        nro_viaje_delfos: nroViaje,
        remito_ref: hojaId ? `hoja:${hojaId}` : null,
        nota_chofer: t || null,
        texto_ocr: ocrTexto || interp.texto_ocr || null,
        imagen_url: imagenPersistida || null,
      },
    });
    const msg = mensajePedirNroT();
    await enviar(phone, msg, { nombre });
    return { flow: "rendicion_pedir_nro_t", mensaje: msg, message: msg };
  }

  const dup = await rendicionStore.buscarDuplicadoGasto({
    nro_t: interp.nro_t,
    punto_venta: interp.punto_venta,
  });
  if (dup) {
    const notaParts = [
      t || null,
      interp.combustible_cta_cte ? "cta_cte" : null,
      interp.pago_chofer ? "pago_chofer" : null,
    ].filter(Boolean);
    await convStore.setPendienteDuplicadoRendicion(phone, {
      dup_codigo: dup.codigo,
      dup_id: dup.id,
      payload: {
        telefono: phone,
        chofer_nombre: nombre || chofer?.nombre || null,
        categoria: interp.categoria,
        monto: interp.monto,
        moneda: interp.moneda || "ARS",
        moneda_origen: interp.moneda_origen || null,
        monto_origen: interp.monto_origen ?? null,
        tc_clp_ars: interp.tc_clp_ars ?? null,
        tc_fecha: interp.tc_fecha || null,
        tc_fuente: interp.tc_fuente || null,
        proveedor: interp.proveedor,
        fecha_comprobante: interp.fecha_comprobante,
        descripcion: interp.descripcion,
        punto_venta: interp.punto_venta,
        nro_t: interp.nro_t,
        iva_pct: interp.iva_pct,
        rae: interp.rae,
        monto_rae: interp.monto_rae,
        cuit_proveedor: interp.cuit_proveedor,
        viaje_documento: interp.viaje_documento,
        nro_viaje_delfos: nroViaje,
        remito_ref: hojaId ? `hoja:${hojaId}` : null,
        nota_chofer: notaParts.length ? notaParts.join(" · ") : null,
        texto_ocr: ocrTexto || interp.texto_ocr || null,
        imagen_url: imagenPersistida || null,
      },
    });
    const msg = mensajeDuplicadoGasto(dup);
    await enviar(phone, msg, { nombre, gasto_id: dup.id });
    log?.info?.(
      { dup: dup.codigo, nro_t: interp.nro_t, monto: interp.monto },
      "Rendición: comprobante duplicado bloqueado (pendiente forzar)",
    );
    return {
      flow: "rendicion_duplicado",
      gasto: dup,
      mensaje: msg,
      message: msg,
    };
  }

  await convStore.setEsperandoComprobantesRendicion(phone, true, {
    nroViajeDelfos: nroViaje,
    hojaRutaId: hojaId,
  });
  await convStore.clearPendienteDuplicadoRendicion(phone);

  const gasto = await crearGastoDesdeInterp({
    phone,
    nombre,
    chofer,
    interp,
    nroViaje,
    hojaId,
    t,
    ocrTexto,
    imagenPersistida,
  });

  const mensaje = mensajeConfirmacionGasto(gasto, interp);
  await enviar(phone, mensaje, { nombre, gasto_id: gasto.id });

  log?.info?.(
    {
      id: gasto.id,
      codigo: gasto.codigo,
      categoria: gasto.categoria,
      monto: gasto.monto,
      nro_viaje_delfos: nroViaje,
      fuente: interp.fuente,
      combustible_cta_cte: Boolean(interp.combustible_cta_cte),
    },
    "Rendición: gasto pendiente aprobación",
  );

  return {
    flow: "rendicion_pendiente",
    gasto,
    mensaje,
    message: mensaje,
  };
}

const ENCARGADO_MAX_BOLETAS = 30;

function mensajeEncargadoInicio() {
  return (
    `Esta línea es de *administración*: el gasto no queda a tu nombre.\n\n` +
    `Mandame el *nº de viaje* (ej. PL-003515) o la foto de la *hoja de ruta*.\n` +
    `Después te pregunto si es *REMITO* o *GASTOS*.\n` +
    `Podés cargar *hasta ${ENCARGADO_MAX_BOLETAS} boletas* seguidas. No le avisamos al chofer.`
  );
}

function mensajeEncargadoPedirViaje() {
  return `¿Cuál es el *nº de viaje* de este gasto?`;
}

function mensajeEncargadoPedirChofer() {
  return `¿A *qué chofer* lo imputamos? (nombre, como en Parámetros)`;
}

function mensajeEncargadoListo(gasto, { nroEnLote, max } = {}) {
  const viaje = gasto.nro_viaje_delfos || gasto.viaje_ref || "—";
  const contador =
    nroEnLote != null
      ? `\n• En este lote: *${nroEnLote}* de hasta ${max || ENCARGADO_MAX_BOLETAS}`
      : "";
  const clp =
    gasto.moneda_origen === "CLP" && gasto.monto_origen != null
      ? ` (CLP ${gasto.monto_origen} → ARS` +
        (gasto.tc_clp_ars != null ? ` · TC ${Number(gasto.tc_clp_ars).toFixed(4)}` : "") +
        `)`
      : "";
  return (
    `Listo. Dejé el gasto *${gasto.codigo}* pendiente de aprobación:\n` +
    `• Chofer: *${gasto.chofer_nombre || "—"}*\n` +
    `• Viaje: *${viaje}*\n` +
    `• Importe: ${gasto.monto != null ? `$${gasto.monto}` : "a revisar"}${clp}` +
    `${contador}\n\n` +
    `El chofer *no* recibe aviso.`
  );
}

function mensajeEncargadoOtraBoleta({ nroEnLote, max, chofer, viaje, moneda }) {
  return (
    `¿Hay *otra boleta* para *${chofer || "este chofer"}* · viaje *${viaje || "—"}*?\n` +
    `Vas *${nroEnLote}* de hasta *${max}*.\n\n` +
    `Respondé *sí* / mandá la *foto*, o *no* / *cerramos* para terminar.` +
    hintMonedaLote(moneda)
  );
}

function mensajeEncargadoLoteCerrado({ nroEnLote }) {
  if (!nroEnLote) return `Ok, cerré la carga por administración.`;
  return (
    `Listo, cerré el lote: *${nroEnLote}* boleta${nroEnLote === 1 ? "" : "s"} pendiente${nroEnLote === 1 ? "" : "s"} de aprobación.\n` +
    `Cuando quieras cargar más, mandá otra foto con viaje y chofer.`
  );
}

function mensajeEncargadoTope({ max, chofer, viaje }) {
  return (
    `Llegaste al tope de *${max} boletas* en este lote (*${chofer}* · viaje *${viaje}*).\n` +
    `Cerré la carga. Para seguir, empezá de nuevo con otra foto.`
  );
}

function pareceCerrarLote(t) {
  return /^(no|nop|nah|cerrar|cerramos|cierro|listo|terminar|termine|terminé|fin|basta|alcanza|ya|ok)$/i.test(
    String(t || "").trim(),
  );
}

function pareceOtraBoleta(t) {
  return /^(si|sí|ok|dale|otra|mas|más|siguiente|continuar|seguimos)$/i.test(String(t || "").trim());
}

async function choferesParaImputar() {
  const rows = await master.listCollection("choferes", { activo: true });
  return rows.filter((c) => !esAdministracion(c));
}

async function persistirFotoEncargado({ imageBuffer, mime, imagenUrl }) {
  let url = imagenUrl || null;
  if (imageBuffer?.length) {
    const saved = persistChatMedia(imageBuffer, mime || "image/jpeg");
    if (saved?.publicUrl) url = saved.publicUrl;
  }
  return url;
}

/**
 * Carga de gasto por encargado (teléfono Administración).
 * Imputa a un chofer + nº de viaje. No notifica al chofer.
 * Permite hasta ENCARGADO_MAX_BOLETAS boletas seguidas (de a una).
 */
export async function procesarCargaEncargadoRendicion({
  telefono,
  texto,
  nombre,
  imageBuffer,
  mime,
  imagenUrl,
  log,
} = {}) {
  const phone = sanitizePhone(telefono);
  if (!phone) return null;
  const t = String(texto ?? "").trim();
  const pending = (await convStore.getRendicionEncargadoPendiente(phone)) || {
    fase: "recolectar",
    nro_viaje: null,
    chofer_nombre: null,
    chofer_telefono: null,
    imagen_url: null,
    boletas_cargadas: 0,
  };
  if (pending.boletas_cargadas == null) pending.boletas_cargadas = 0;

  if (t || imageBuffer || imagenUrl) {
    await convStore.appendMensaje(
      phone,
      {
        texto: t || "[Comprobante de gasto · administración]",
        tipo: imageBuffer || imagenUrl ? "image" : "text",
        imagen_url: imagenUrl || null,
      },
      { dir: "in", from: "client", nombre, agente: "rendicion" },
    );
  }

  const pareceCancelar = /^(cancel|cancelá|cancelar|olvidate)$/i.test(t);

  // Después de cada boleta: ¿otra, CLP o cerramos?
  if (pending.fase === "pedir_nro_t") {
    const nroT = parseNroTicketRespuesta(t);
    if (!nroT) {
      const msg = mensajePedirNroT();
      await convStore.setRendicionEncargadoPendiente(phone, pending);
      await enviar(phone, msg, { nombre });
      return { flow: "rendicion_encargado_pedir_nro_t", mensaje: msg, message: msg };
    }
    if (pending.interp_borrador && typeof pending.interp_borrador === "object") {
      pending.interp_borrador.nro_t = nroT;
    }
    pending.skip_ocr = true;
    pending.fase = "foto";
    await convStore.setRendicionEncargadoPendiente(phone, pending);
  }

  if (pending.fase === "pedir_tc") {
    const tc = extraerTipoCambio(t);
    if (!tc) {
      const msg = mensajePedirTipoCambio({
        chofer: pending.chofer_nombre,
        viaje: pending.nro_viaje,
      });
      await convStore.setRendicionEncargadoPendiente(phone, pending);
      await enviar(phone, msg, { nombre });
      return { flow: "rendicion_encargado_tipo_cambio", mensaje: msg, message: msg };
    }
    pending.moneda = "CLP";
    pending.tipo_cambio = tc;
    pending.fase = "mas";
    await convStore.setRendicionEncargadoPendiente(phone, pending);
    const aviso = mensajeTipoCambioListo(tc);
    const pregunta = mensajeEncargadoOtraBoleta({
      nroEnLote: pending.boletas_cargadas,
      max: ENCARGADO_MAX_BOLETAS,
      chofer: pending.chofer_nombre,
      viaje: pending.nro_viaje,
      moneda: pending.moneda,
    });
    const msg = `${aviso}\n\n${pregunta}`;
    await enviar(phone, msg, { nombre });
    return { flow: "rendicion_encargado_mas", mensaje: msg, message: msg };
  }

  if (pending.fase === "mas") {
    if (interpretarMoneda(t) === "CLP" && !(imageBuffer?.length || imagenUrl)) {
      pending.fase = "pedir_tc";
      await convStore.setRendicionEncargadoPendiente(phone, pending);
      const msg = mensajePedirTipoCambio({
        chofer: pending.chofer_nombre,
        viaje: pending.nro_viaje,
      });
      await enviar(phone, msg, { nombre });
      return { flow: "rendicion_encargado_tipo_cambio", mensaje: msg, message: msg };
    }
    if (interpretarMoneda(t) === "ARS" && !(imageBuffer?.length || imagenUrl)) {
      pending.moneda = "ARS";
      pending.tipo_cambio = null;
      pending.fase = "mas";
      await convStore.setRendicionEncargadoPendiente(phone, pending);
      const aviso = mensajePesosArgentinosListo();
      const pregunta = mensajeEncargadoOtraBoleta({
        nroEnLote: pending.boletas_cargadas,
        max: ENCARGADO_MAX_BOLETAS,
        chofer: pending.chofer_nombre,
        viaje: pending.nro_viaje,
        moneda: pending.moneda,
      });
      const msg = `${aviso}\n\n${pregunta}`;
      await enviar(phone, msg, { nombre });
      return { flow: "rendicion_encargado_mas", mensaje: msg, message: msg };
    }
    if (pareceCancelar || pareceCerrarLote(t)) {
      const nro = Number(pending.boletas_cargadas) || 0;
      await convStore.setRendicionEncargadoPendiente(phone, null);
      const msg = mensajeEncargadoLoteCerrado({ nroEnLote: nro });
      await enviar(phone, msg, { nombre });
      return { flow: "rendicion_encargado_lote_cerrado", mensaje: msg, message: msg, boletas: nro };
    }
    if (imageBuffer?.length || imagenUrl) {
      pending.imagen_url = await persistirFotoEncargado({ imageBuffer, mime, imagenUrl });
      pending.fase = "foto";
    } else if (pareceOtraBoleta(t) || !t) {
      pending.imagen_url = null;
      pending.fase = "foto";
      await convStore.setRendicionEncargadoPendiente(phone, pending);
      const msg = `Perfecto. Mandame la *foto de la siguiente boleta* (*${pending.chofer_nombre}* · viaje *${pending.nro_viaje}*).`;
      await enviar(phone, msg, { nombre });
      return { flow: "rendicion_encargado_otra_foto", mensaje: msg, message: msg };
    } else {
      await convStore.setRendicionEncargadoPendiente(phone, pending);
      const msg = mensajeEncargadoOtraBoleta({
        nroEnLote: pending.boletas_cargadas,
        max: ENCARGADO_MAX_BOLETAS,
        chofer: pending.chofer_nombre,
        viaje: pending.nro_viaje,
        moneda: pending.moneda,
      });
      await enviar(phone, msg, { nombre });
      return { flow: "rendicion_encargado_mas", mensaje: msg, message: msg };
    }
  }

  if (imageBuffer?.length || imagenUrl) {
    pending.imagen_url = await persistirFotoEncargado({ imageBuffer, mime, imagenUrl });
    if (!pending.nro_viaje && imageBuffer?.length) {
      try {
        const { ocrDocumento } = await import("../../../lib/document-ai.mjs");
        const ocr = await ocrDocumento(imageBuffer, "admin-hoja.jpg");
        const ocrTxt = String(ocr?.texto || "");
        if (pareceDocumentoHojaRuta(ocrTxt)) {
          const nroHoja = extraerNumeroViajeHoja(ocrTxt);
          if (nroHoja) pending.nro_viaje = nroHoja;
          pending.imagen_url = null;
        }
      } catch (err) {
        log?.warn?.({ err: err.message }, "Encargado: OCR hoja falló");
      }
    }
  }

  if (pareceCancelar || (pareceCerrarLote(t) && !(imageBuffer?.length || imagenUrl))) {
    const nro = Number(pending.boletas_cargadas) || 0;
    await convStore.setRendicionEncargadoPendiente(phone, null);
    const msg =
      nro > 0
        ? mensajeEncargadoLoteCerrado({ nroEnLote: nro })
        : `Ok, cancelé la carga por administración.`;
    await enviar(phone, msg, { nombre });
    return {
      flow: nro > 0 ? "rendicion_encargado_lote_cerrado" : "rendicion_encargado_cancelado",
      mensaje: msg,
      message: msg,
      boletas: nro,
    };
  }

  if (!pending.nro_viaje) {
    const nro = parseAsignacionViaje(t) || extraerNumeroViajeHoja(t);
    if (nro && !imageBuffer) {
      pending.nro_viaje = nro;
    } else if (!pending.imagen_url) {
      const msg = mensajeEncargadoInicio();
      await convStore.setRendicionEncargadoPendiente(phone, pending);
      await enviar(phone, msg, { nombre });
      return { flow: "rendicion_encargado_inicio", mensaje: msg, message: msg };
    } else if (!nro) {
      pending.fase = "viaje";
      await convStore.setRendicionEncargadoPendiente(phone, pending);
      const msg = mensajeEncargadoPedirViaje();
      await enviar(phone, msg, { nombre });
      return { flow: "rendicion_encargado_viaje", mensaje: msg, message: msg };
    } else {
      pending.nro_viaje = nro;
    }
  }

  if (!pending.chofer_nombre) {
    const candidatos = await choferesParaImputar();
    const match = t && !/^\d+$/.test(t) ? findChoferPorNombre(candidatos, t) : null;
    if (match) {
      pending.chofer_nombre = match.nombre;
      pending.chofer_telefono = match.telefono || match.documento || null;
    } else if (
      t &&
      t.length >= 3 &&
      !/^\d+$/.test(t) &&
      pending.nro_viaje &&
      t.replace(/[^\d]/g, "") !== String(pending.nro_viaje).replace(/[^\d]/g, "") &&
      !interpretarTipoOperacion(t) &&
      !interpretarMoneda(t)
    ) {
      pending.chofer_nombre = t;
    } else {
      pending.fase = "chofer";
      await convStore.setRendicionEncargadoPendiente(phone, pending);
      const msg = mensajeEncargadoPedirChofer();
      await enviar(phone, msg, { nombre });
      return { flow: "rendicion_encargado_chofer", mensaje: msg, message: msg };
    }
  }

  if (
    pending.nro_viaje &&
    pending.chofer_nombre &&
    !pending.tipo &&
    !pending.imagen_url &&
    !(Number(pending.boletas_cargadas) > 0)
  ) {
    await convStore.setRendicionEncargadoPendiente(phone, null);
    return abrirForkRemitoGastos({
      telefono: phone,
      nombre,
      nroViaje: pending.nro_viaje,
      choferNombre: pending.chofer_nombre,
      choferTelefono: pending.chofer_telefono,
      esEncargado: true,
      log,
    });
  }

  if (!pending.imagen_url) {
    pending.fase = "foto";
    await convStore.setRendicionEncargadoPendiente(phone, pending);
    const ya = Number(pending.boletas_cargadas) || 0;
    const msg =
      ya > 0
        ? `Dale, mandame la *foto de la boleta ${ya + 1}* (*${pending.chofer_nombre}* · viaje *${pending.nro_viaje}*).`
        : `Dale, ahora mandame la *foto del ticket* para imputarlo a *${pending.chofer_nombre}* · viaje *${pending.nro_viaje}*.`;
    await enviar(phone, msg, { nombre });
    return { flow: "rendicion_encargado_foto", mensaje: msg, message: msg };
  }

  let ocrTexto = null;
  let interp = {};
  if (pending.skip_ocr && pending.interp_borrador) {
    interp = pending.interp_borrador;
    ocrTexto = pending.ocr_texto || null;
    delete pending.skip_ocr;
    delete pending.interp_borrador;
    delete pending.ocr_texto;
  } else if (imageBuffer?.length) {
    try {
      const { ocrDocumento } = await import("../../../lib/document-ai.mjs");
      const ocr = await ocrDocumento(imageBuffer, "gasto.jpg");
      ocrTexto = String(ocr?.texto || "").trim() || null;
    } catch (err) {
      log?.warn?.({ err: err.message }, "Rendición encargado OCR falló");
    }
    interp =
      (await interpretarGastoWhatsApp({
        texto: t,
        imageBuffer,
        mime,
        ocrTexto,
        log,
      })) || {};
  }

  if (pending.moneda === "CLP") {
    interp.moneda_origen = interp.moneda_origen || "CLP";
  }
  interp = normalizarComidaChile(interp, { loteMoneda: pending.moneda });

  if (necesitaNroT(interp, { loteMoneda: pending.moneda }) && pending.imagen_url) {
    pending.fase = "pedir_nro_t";
    pending.interp_borrador = interp;
    pending.ocr_texto = ocrTexto;
    await convStore.setRendicionEncargadoPendiente(phone, pending);
    const msg = mensajePedirNroT();
    await enviar(phone, msg, { nombre });
    return { flow: "rendicion_encargado_pedir_nro_t", mensaje: msg, message: msg };
  }

  if (pending.nro_viaje) {
    const cerrado = await viajeBloqueadoPorCierre(pending.nro_viaje);
    if (cerrado) {
      await enviar(phone, cerrado.mensaje, { nombre });
      return { flow: "rendicion_viaje_periodo_cerrado", mensaje: cerrado.mensaje, message: cerrado.mensaje };
    }
  }

  const dupEnc = await rendicionStore.buscarDuplicadoGasto({
    nro_t: interp.nro_t,
    punto_venta: interp.punto_venta,
  });
  if (dupEnc) {
    const msg = mensajeDuplicadoGasto(dupEnc);
    await enviar(phone, msg, { nombre });
    return { flow: "rendicion_duplicado", gasto: dupEnc, mensaje: msg, message: msg };
  }

  if (pending.moneda === "CLP" && pending.tipo_cambio) {
    const origen = interp.monto_origen ?? interp.monto;
    if (origen != null && Number.isFinite(Number(origen))) {
      interp.moneda_origen = "CLP";
      interp.monto_origen = Number(origen);
      interp.tc_clp_ars = pending.tipo_cambio;
      interp.tc_fuente = "manual";
      interp.tc_fecha = new Date().toISOString();
      interp.monto = convertirClpAArs(origen, pending.tipo_cambio);
      interp.moneda = "ARS";
    }
  }

  const gasto = await rendicionStore.crearGasto({
    telefono: sanitizePhone(pending.chofer_telefono) || null,
    chofer_nombre: pending.chofer_nombre,
    nro_viaje_delfos: pending.nro_viaje,
    viaje_ref: pending.nro_viaje,
    categoria: interp.categoria,
    monto: interp.monto,
    moneda: interp.moneda || "ARS",
    moneda_origen: interp.moneda_origen || null,
    monto_origen: interp.monto_origen ?? null,
    tc_clp_ars: interp.tc_clp_ars ?? null,
    tc_fecha: interp.tc_fecha || null,
    tc_fuente: interp.tc_fuente || null,
    proveedor: interp.proveedor,
    fecha_comprobante: interp.fecha_comprobante,
    descripcion: interp.descripcion,
    punto_venta: interp.punto_venta,
    nro_t: interp.nro_t,
    iva_pct: interp.iva_pct,
    rae: interp.rae,
    monto_rae: interp.monto_rae,
    cuit_proveedor: interp.cuit_proveedor,
    nota_chofer: t || null,
    texto_ocr: ocrTexto || interp.texto_ocr || null,
    imagen_url: pending.imagen_url,
    estado: "pendiente_aprobacion",
    origen_carga: "administracion",
    cargado_por_telefono: phone,
    cargado_por_nombre: nombre || null,
  });

  pending.boletas_cargadas = (Number(pending.boletas_cargadas) || 0) + 1;
  pending.imagen_url = null;
  const nroEnLote = pending.boletas_cargadas;

  log?.info?.(
    {
      id: gasto.id,
      codigo: gasto.codigo,
      chofer: gasto.chofer_nombre,
      viaje: gasto.nro_viaje_delfos,
      por: phone,
      lote: nroEnLote,
    },
    "Rendición: gasto cargado por administración",
  );

  const resumen = mensajeEncargadoListo(gasto, { nroEnLote, max: ENCARGADO_MAX_BOLETAS });

  if (nroEnLote >= ENCARGADO_MAX_BOLETAS) {
    await convStore.setRendicionEncargadoPendiente(phone, null);
    const tope = mensajeEncargadoTope({
      max: ENCARGADO_MAX_BOLETAS,
      chofer: pending.chofer_nombre,
      viaje: pending.nro_viaje,
    });
    const mensaje = `${resumen}\n\n${tope}`;
    await enviar(phone, mensaje, { nombre, gasto_id: gasto.id });
    return {
      flow: "rendicion_encargado_lote_completo",
      gasto,
      mensaje,
      message: mensaje,
      boletas: nroEnLote,
    };
  }

  pending.fase = "mas";
  await convStore.setRendicionEncargadoPendiente(phone, pending);
  const pregunta = mensajeEncargadoOtraBoleta({
    nroEnLote,
    max: ENCARGADO_MAX_BOLETAS,
    chofer: pending.chofer_nombre,
    viaje: pending.nro_viaje,
    moneda: pending.moneda,
  });
  const mensaje = `${resumen}\n\n${pregunta}`;
  await enviar(phone, mensaje, { nombre, gasto_id: gasto.id });
  return {
    flow: "rendicion_encargado_pendiente_aprobacion",
    gasto,
    mensaje,
    message: mensaje,
    boletas: nroEnLote,
  };
}
