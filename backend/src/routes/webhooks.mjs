import {
  downloadMedia,
  mensajeEsperandoCorreccion,
  mensajeAudioSoloConfirmacion,
  mensajeAudioFallidoConfirmacion,
  mensajeAudioSinCorreccion,
  mensajeProcesandoRemito,
  mensajeSaludo,
  mensajeCorinaListoParaFoto,
  mensajeCorinaFaltaCliente,
  mensajeCorinaRepedirCliente,
  mensajeCorinaFueraConAlternativas,
  corinaFueraDeServicio,
  esSaludoSimple,
  pareceIntentoRemitoCorina,
  parseClienteMarcaCorina,
  parseTenantServicioAlternativo,
  etiquetaTenantRemito,
  mensajeWhatsApp,
  normalizeBuilderBotPayload,
  resolveTenant,
  esEventoAudio,
} from "../../../lib/builderbot-webhook.mjs";
import {
  mensajeCorreccionesAplicadas,
  buildPatchFromCorrecciones,
  resolveCorreccionesChofer,
} from "../../../lib/correcciones-chofer.mjs";
import { transcribirAudio } from "../../../lib/transcribe-audio.mjs";
import { sendWhatsAppMessage } from "../../../lib/builderbot-send.mjs";
import { syncBotPausa } from "../../../lib/bot-pausa.mjs";
import * as convStore from "../db/conversations-store.mjs";
import { ingestarRemito, obtenerRemito, actualizarCampos } from "../services/remitos.mjs";
import { procesarRespuestaDestinoCliente } from "../services/destinos.mjs";
import { procesarSolicitudViaje } from "../services/viajes-agent.mjs";
import { pareceSolicitudViaje } from "../../../lib/viajes-solicitud.mjs";
import { esContactoOculto } from "../../../lib/contactos-ocultos.mjs";
import * as destinosStore from "../db/destinos-store.mjs";
import * as master from "../db/master-data-store.mjs";
import {
  procesarGastoWhatsApp,
  asignarViajeRendicionWhatsApp,
  procesarPendientesRendicionWhatsApp,
  procesarCargaEncargadoRendicion,
  continuarForkRemitoGastos,
  telefonoEsChoferRegistrado,
  telefonoEsEncargadoRendicion,
  mensajeRendicionSoloChoferes,
} from "../services/rendicion-agent.mjs";
import {
  pareceRendicionGasto,
  parseAsignacionViaje,
  parseForzarDuplicado,
  parseNroTicketRespuesta,
  pareceAfirmacionCorta,
  pareceNegacionCorta,
  mensajeCierreComprobantesRendicion,
} from "../../../lib/rendicion-wa.mjs";
import {
  clasificarDocumentoAndreu,
  captionVagoDocumento,
  mensajePreguntarTipoDocumento,
  interpretarRespuestaTipoDocumento,
} from "../../../lib/documento-andreu.mjs";
import {
  procesarHojaRutaWhatsApp,
  continuarConfirmacionNumeroHoja,
  pareceHojaRuta,
  hojaRutaHabilitada,
} from "../services/hoja-ruta-agent.mjs";
import { extraerNumeroViajeHoja } from "../../../lib/hoja-ruta.mjs";

/**
 * Con Baileys self-hosted el envío confiable es POST /v1/messages.
 * fallBack del bot falla seguido con contactos nuevos (sesión Signal).
 * Si hay BAILEYS_BOT_URL: enviamos por API y no devolvemos `message` al bot
 * (evita doble envío y el canal frágil).
 */
const baileysBotUrl = process.env.BAILEYS_BOT_URL?.trim() || "";
const webhookSilent =
  Boolean(baileysBotUrl) || process.env.BUILDERBOT_WEBHOOK_SILENT !== "false";

/** Solo +54 y un chofer o encargado registrado. El resto no recibe ningún mensaje. */
async function debeContestarWhatsApp(telefono) {
  const { agentePuedeEscribir } = await import("../../../lib/whatsapp-audiencia.mjs");
  if (!(await agentePuedeEscribir(telefono))) return { ok: false, motivo: "no_habilitado" };
  return { ok: true, motivo: "contacto" };
}

function respuestaWebhook({ message = "", ...rest } = {}) {
  if (webhookSilent) return { received: true, ...rest };
  return { message, ...rest };
}

/** Tras OCR: avisa al chofer por WhatsApp y guarda en /contactos. */
async function notificarChofer(phone, message, { tenant, remito_id, log } = {}) {
  if (!phone || !message?.trim()) return false;
  try {
    // silent (o Baileys): enviar por API. Si no, el bot manda vía fallBack.
    if (webhookSilent) {
      await sendWhatsAppMessage({ number: phone, message });
    }
    await convStore.appendMensaje(
      phone,
      { texto: message, tipo: "text", remito_id: remito_id ?? null },
      { tenant, remito_id, dir: "out", from: "bot" },
    );
    return true;
  } catch (err) {
    log?.warn?.({ err: err.message, phone }, "No se pudo enviar WhatsApp al chofer");
    // Igual persistimos para que Contactos muestre lo que el agente “dijo”.
    try {
      await convStore.appendMensaje(
        phone,
        { texto: message, tipo: "text", remito_id: remito_id ?? null },
        { tenant, remito_id, dir: "out", from: "bot" },
      );
    } catch {
      /* ignore */
    }
    return false;
  }
}


async function resolverRemitoCorreccion(phone, conv, tenantCfg) {
  void tenantCfg;
  void phone;
  let activoId = conv?.remito_en_revision_id ?? null;
  if (
    !activoId &&
    conv?.ultimo_remito_id &&
    conv.ultimo_remito_id !== conv.remito_cerrado_id
  ) {
    activoId = conv.ultimo_remito_id;
  }
  if (!activoId) return null;
  return obtenerRemito(activoId);
}

function flujoRemitoAbierto(conv) {
  if (conv?.remito_en_revision_id) return true;
  return Boolean(
    conv?.ultimo_remito_id && conv.ultimo_remito_id !== conv.remito_cerrado_id,
  );
}

function esConfirmacionOk(texto) {
  const raw = String(texto ?? "").trim();
  if (!raw) return false;
  const t = raw
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    // "0k" (cero + k) es OK tipográfico frecuente en WhatsApp
    .replace(/\b0k\b/g, "ok")
    .replace(/[.!?,¿¡]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (/^(ok|okey|okay|dale|listo|correcto|confirmo|confirmado|perfecto|si|todo bien|esta bien|de acuerdo|claro|joya|genial)$/.test(t)) {
    return true;
  }
  if (/^(si|sí)\s+(dale|listo|ok|esta bien|correcto)?$/.test(t)) return true;
  if (/^(ok|listo|dale|correcto|confirmo|todo bien)(\s+(ok|listo|dale|perfecto|gracias))?$/.test(t)) return true;
  if (/\b(ok|listo|correcto|confirmo|todo bien|esta bien)\b/.test(t) && t.split(" ").length <= 5) return true;
  return false;
}

function esNegacion(texto) {
  return /^(no|nop|nope|incorrecto|mal|est[aá]\s*mal|no\s+est[aá]|negativo|modificar|corregir|cambiar)$/i.test(
    String(texto ?? "").trim(),
  );
}

function dedupeCorrecciones(lista) {
  const seen = new Set();
  const out = [];
  for (const c of lista) {
    if (!c || c.campo === "_confirmacion" || seen.has(c.campo)) continue;
    seen.add(c.campo);
    out.push(c);
  }
  return out;
}

async function aplicarCorreccionesChofer({ phone, conv, tenantCfg, correcciones, pausado, log }) {
  const remito = await resolverRemitoCorreccion(phone, conv, tenantCfg);
  if (!remito) {
    log?.warn?.({ phone, n: correcciones.length }, "Correcciones detectadas pero sin remito vinculado");
    return null;
  }

  const patch = buildPatchFromCorrecciones(remito.tenant, correcciones, remito.datos);
  const updated = await actualizarCampos(remito.id, patch);
  if (!updated) {
    log?.warn?.({ remito_id: remito.id, patch }, "No se pudo persistir correcciones en remito");
    return null;
  }

  await convStore.setUltimoRemito(phone, remito.id, remito.tenant);
  await convStore.clearCorreccionesPendientes(phone);

  const msg = mensajeCorreccionesAplicadas(correcciones, updated.datos);
  log?.info?.(
    { remito_id: remito.id, campos: correcciones.map((c) => c.campo), patch, pausado },
    "Correcciones WhatsApp persistidas en remito",
  );

  if (phone && !pausado) {
    await notificarChofer(phone, msg, { tenant: remito.tenant, remito_id: remito.id, log });
  }

  return { message: msg, flow: "correccion", remito_id: remito.id, persisted: true, campos: correcciones.length };
}

async function aplicarConfirmacionChofer({ phone, conv, tenantCfg, pausado, log }) {
  const remito = await resolverRemitoCorreccion(phone, conv, tenantCfg);
  if (!remito) return null;

  // Solo correcciones pendientes (las ya enviadas se aplicaron al recibirlas).
  const pendientes = dedupeCorrecciones(conv?.correcciones_pendientes ?? []);
  if (pendientes.length > 0) {
    log?.info?.(
      { remito_id: remito.id, campos: pendientes.map((c) => c.campo) },
      "OK del chofer — aplicando correcciones pendientes",
    );
    return aplicarCorreccionesChofer({ phone, conv, tenantCfg, correcciones: pendientes, pausado, log });
  }

  // No cerrar revisión si el remito sigue con errores/faltantes (reclamo Antonela).
  const val = remito.validacion;
  const tieneProblemas =
    remito.estado === "bloqueado" ||
    remito.estado === "incompleto" ||
    remito.estado === "error_lectura" ||
    (val && (val.valido === false || (val.errores?.length ?? 0) > 0 || (val.faltantes?.length ?? 0) > 0));

  if (tieneProblemas) {
    const msg = mensajeWhatsApp({
      ...remito,
      lectura: remito.datos,
      estado: remito.estado === "pendiente_revision" ? "bloqueado" : remito.estado,
      validacion: val,
    });
    log?.info?.(
      { remito_id: remito.id, estado: remito.estado, errores: val?.errores, faltantes: val?.faltantes },
      "OK del chofer rechazado — remito con datos inválidos",
    );
    if (phone && !pausado) {
      await notificarChofer(phone, msg, { tenant: remito.tenant ?? tenantCfg, remito_id: remito.id, log });
    }
    return { message: msg, flow: "confirmacion_rechazada_validacion", remito_id: remito.id };
  }

  const msg = "✅ Perfecto, queda registrado. ¡Buen viaje!";
  if (phone && !pausado) {
    await notificarChofer(phone, msg, { tenant: tenantCfg, remito_id: remito.id, log });
  }
  await convStore.clearCorreccionesPendientes(phone);
  await convStore.clearRemitoEnRevision(phone);
  return { message: msg, flow: "confirmado", remito_id: remito.id };
}

async function procesarTextoChofer(ev, tenantCfg, texto, log, { remitoCtx: remitoCtxIn = null } = {}) {
  const phone = ev.from;
  if (phone) await syncBotPausa(phone);

  if (phone && texto) {
    await convStore.appendMensaje(
      phone,
      { texto, tipo: "text" },
      { tenant: tenantCfg, nombre: ev.nombre },
    );
  }

  const conv = phone ? await convStore.getConversacion(phone) : null;
  const pausado = conv?.bot_pausado;
  let remitoCtx = remitoCtxIn ?? (await resolverRemitoCorreccion(phone, conv, tenantCfg));
  let tenantEfectivo = remitoCtx?.tenant ?? tenantCfg ?? conv?.tenant;

  // Corina de baja: no traba Hola ni rendición. Solo avisa si piden Corina.
  if (tenantEfectivo === "corina" && phone && corinaFueraDeServicio()) {
    const tenantAlt = parseTenantServicioAlternativo(texto);
    if (tenantAlt) {
      await convStore.setTenantServicioConversacion(phone, tenantAlt);
      const label = etiquetaTenantRemito(tenantAlt);
      const msg =
        `Perfecto — servicio *${label}*.\n\n` +
        `Ahora mandame una *foto clara* del remito ${label}.`;
      if (!pausado) await notificarChofer(phone, msg, { tenant: tenantAlt, log });
      return respuestaWebhook({ message: msg, flow: "servicio_alternativo_ok", tenant: tenantAlt });
    }
    if (pareceIntentoRemitoCorina(texto)) {
      const msg = mensajeCorinaFueraConAlternativas();
      if (!pausado) await notificarChofer(phone, msg, { tenant: null, log });
      return respuestaWebhook({ message: msg, flow: "corina_fuera_de_servicio" });
    }
    await convStore.clearTenantServicioConversacion(phone);
    if (conv) {
      delete conv.tenant;
      delete conv.corina_cliente_marca;
    }
    remitoCtx = remitoCtx?.tenant === "corina" ? null : remitoCtx;
    tenantEfectivo = tenantCfg && tenantCfg !== "corina" ? tenantCfg : null;
  }

  // Corina: elegir Cervecería vs Eco antes de la foto / sin remito abierto
  if (tenantEfectivo === "corina" && phone && !flujoRemitoAbierto(conv)) {
    const marcaParseada = parseClienteMarcaCorina(texto);
    if (marcaParseada) {
      await convStore.setCorinaClienteMarca(phone, marcaParseada);
      const msg = mensajeCorinaListoParaFoto(marcaParseada);
      if (!pausado) await notificarChofer(phone, msg, { tenant: "corina", log });
      return respuestaWebhook({ message: msg, flow: "corina_cliente_ok", cliente_marca: marcaParseada });
    }
    // Chofer pegado en Corina pero el viaje es Beraldi/TSB/MYE (ej. respondió "Beraldi")
    const tenantAlt = parseTenantServicioAlternativo(texto);
    if (tenantAlt) {
      await convStore.setTenantServicioConversacion(phone, tenantAlt);
      const label = etiquetaTenantRemito(tenantAlt);
      const msg =
        `Perfecto — servicio *${label}*.\n\n` +
        `Ahora mandame una *foto clara* del remito ${label}.`;
      if (!pausado) await notificarChofer(phone, msg, { tenant: tenantAlt, log });
      return respuestaWebhook({ message: msg, flow: "servicio_alternativo_ok", tenant: tenantAlt });
    }
    if (!conv?.corina_cliente_marca) {
      const chofer = await master.resolverChoferPorTelefono(phone);
      const rawTxt = String(texto ?? "").trim();
      const msg = !rawTxt
        ? mensajeSaludo("corina", chofer?.nombre)
        : esSaludoSimple(rawTxt)
          ? mensajeCorinaRepedirCliente()
          : mensajeCorinaRepedirCliente({ noEntendido: true });
      if (!pausado) await notificarChofer(phone, msg, { tenant: "corina", log });
      return respuestaWebhook({ message: msg, flow: "corina_esperando_cliente" });
    }
  }

  if (esConfirmacionOk(texto)) {
    const out = await aplicarConfirmacionChofer({ phone, conv, tenantCfg, pausado, log });
    if (out) {
      return respuestaWebhook({ ...out, bot_pausado: pausado });
    }
    const msg = "✅ Ya quedó registrado. ¡Buen viaje!";
    if (phone && !pausado) {
      await notificarChofer(phone, msg, { tenant: tenantCfg, log });
    }
    return respuestaWebhook({ message: msg, flow: "confirmado_repetido" });
  }

  if (esNegacion(texto) && remitoCtx && flujoRemitoAbierto(conv)) {
    const msg = mensajeEsperandoCorreccion(remitoCtx);
    if (phone && !pausado) {
      await notificarChofer(phone, msg, {
        tenant: remitoCtx.tenant,
        remito_id: remitoCtx.id,
        log,
      });
    }
    return respuestaWebhook({ message: msg, flow: "esperando_correccion", remito_id: remitoCtx.id });
  }

  const correcciones = await resolveCorreccionesChofer(texto, {
    tenant: remitoCtx?.tenant ?? tenantCfg,
    datos: remitoCtx?.datos,
    remitoVinculado: Boolean(remitoCtx),
    log,
  });

  if (correcciones.length > 0) {
    if (phone) await convStore.setCorreccionesPendientes(phone, correcciones);
    const out = await aplicarCorreccionesChofer({ phone, conv, tenantCfg, correcciones, pausado, log });
    if (out) {
      return respuestaWebhook({
        ...out,
        bot_pausado: pausado,
        hint: pausado ? "Corrección guardada en remito (bot pausado — sin respuesta automática)" : undefined,
      });
    }
  }

  if (pausado) {
    return respuestaWebhook({
      flow: "bot_pausado",
      hint: "Bot pausado — operador responde desde Contactos",
    });
  }

  const ayuda =
    ev.message?.toLowerCase().includes("remito") ||
    texto.toLowerCase().includes("remito") ||
    texto.toLowerCase().includes("guia") ||
    texto.toLowerCase().includes("guía")
      ? "Enviame una *foto clara del remito* con la corrección (ej: km finales 71221)."
      : flujoRemitoAbierto(conv) && remitoCtx
        ? mensajeEsperandoCorreccion(remitoCtx)
        : await (async () => {
              const chofer = phone ? await master.resolverChoferPorTelefono(phone) : null;
              const t = remitoCtx?.tenant ?? tenantCfg ?? conv?.tenant;
              if (t === "corina" && conv?.corina_cliente_marca && !flujoRemitoAbierto(conv)) {
                return mensajeCorinaListoParaFoto(conv.corina_cliente_marca);
              }
              return mensajeSaludo(t, chofer?.nombre);
            })();

  if (phone && !pausado) {
    await notificarChofer(phone, ayuda, { tenant: tenantCfg, log });
  }

  return respuestaWebhook({
    message: ayuda,
    flow: conv?.ultimo_remito_id ? "esperando_correccion_o_foto" : "esperando_foto",
  });
}

async function tryProcesarViajes(ev, { texto, log, conv } = {}) {
  if (!ev.from || !texto?.trim()) return null;
  if (flujoRemitoAbierto(conv)) return null;
  if (!pareceSolicitudViaje(texto)) return null;

  const chofer = await master.resolverChoferPorTelefono(ev.from);
  if (chofer && !/\b(necesitamos|solicitamos|pedimos|transporte para|flete)\b/i.test(texto)) {
    return null;
  }

  try {
    const out = await procesarSolicitudViaje({
      texto,
      canal: "whatsapp",
      remitente: ev.nombre || chofer?.nombre || "Cliente WhatsApp",
      telefono: ev.from,
      log,
    });
    const msg =
      out.mensajes.find((m) => m.destino === "cliente")?.texto ??
      `Viaje ${out.viaje.codigo} confirmado y asignado a ${out.viaje.chofer}.`;
    return { flow: "viajes_asignado", codigo: out.viaje.codigo, message: msg, viaje: out.viaje };
  } catch (err) {
    log?.warn?.({ err: err.message, from: ev.from }, "viajes webhook no pudo asignar");
    const msg =
      `Recibí su solicitud pero no pude completar la asignación automática.\n` +
      `${err.message}\n\nUn coordinador la revisará en breve.`;
    if (ev.from) {
      await notificarChofer(ev.from, msg, { log, tenant: null }).catch(() => {});
    }
    return { flow: "viajes_error", error: err.message, message: msg };
  }
}

async function tryProcesarDestinos(ev, { texto, log } = {}) {
  if (!ev.from) return null;
  const pending = await destinosStore.getDestinoPendientePorTelefono(ev.from);
  if (!pending) return null;
  if (!ev.location && !String(texto ?? "").trim()) {
    return { flow: "destinos_sin_contenido", destino: pending };
  }

  try {
    return await procesarRespuestaDestinoCliente(ev.from, {
      texto,
      lat: ev.location?.lat,
      lng: ev.location?.lng,
      nombre: ev.nombre,
      log,
    });
  } catch (err) {
    log?.error?.({ err: err.message, from: ev.from }, "destinos webhook error");
    const msg =
      `No pude ubicar esa dirección.\n\n` +
      `Escribí *calle, número y ciudad* (ej: Echeverría 1200, Pacheco) o enviá tu ubicación 📌`;
    if (ev.from) {
      await notificarChofer(ev.from, msg, { log, tenant: null }).catch(() => {});
    }
    return {
      flow: "destinos_error",
      error: err.message,
      destino: pending,
      message: msg,
    };
  }
}

async function tryProcesarHojaRuta(ev, { texto, log, imageBuffer, mime, forzar = false } = {}) {
  if (!hojaRutaHabilitada()) return null;
  if (!ev.from) return null;
  const t = String(texto ?? "").trim();
  if (!forzar && !imageBuffer && !pareceHojaRuta(t)) return null;
  if (!forzar && imageBuffer && !pareceHojaRuta(t)) return null;

  try {
    const out = await procesarHojaRutaWhatsApp({
      telefono: ev.from,
      texto: t,
      nombre: ev.nombre,
      imageBuffer,
      mime,
      imagenUrl: ev.media?.url || null,
      log,
      forzar: Boolean(forzar || imageBuffer),
    });
    if (!out) return null;
    return { ...out, message: out.message ?? out.mensaje ?? "", received: true };
  } catch (err) {
    log?.warn?.({ err: err.message, from: ev.from }, "hoja ruta webhook error");
    const msg = `Recibí la hoja de ruta pero tuve un problema: ${err.message}. Probá de nuevo.`;
    if (ev.from) await notificarChofer(ev.from, msg, { log, tenant: null }).catch(() => {});
    return { flow: "hoja_ruta_error", error: err.message, message: msg };
  }
}

async function tryProcesarRendicion(ev, { texto, log, imageBuffer, mime, forzar = false } = {}) {
  if (!ev.from) return null;
  const t = String(texto ?? "").trim();
  if (!forzar && !imageBuffer && !pareceRendicionGasto(t)) return null;
  if (!forzar && imageBuffer && !pareceRendicionGasto(t)) return null;

  const esEncargado = await telefonoEsEncargadoRendicion(ev.from);
  const pendingEncargado = await convStore.getRendicionEncargadoPendiente(ev.from);
  if (esEncargado || pendingEncargado) {
    try {
      const out = await procesarCargaEncargadoRendicion({
        telefono: ev.from,
        texto: t,
        nombre: ev.nombre,
        imageBuffer,
        mime,
        imagenUrl: ev.media?.url || null,
        log,
      });
      if (!out) return null;
      return { ...out, message: out.message ?? out.mensaje ?? "", received: true };
    } catch (err) {
      log?.warn?.({ err: err.message, from: ev.from }, "rendicion encargado webhook error");
      const msg = `Recibí el gasto de administración pero tuve un problema: ${err.message}. Probá de nuevo.`;
      if (ev.from) await notificarChofer(ev.from, msg, { log, tenant: null }).catch(() => {});
      return { flow: "rendicion_encargado_error", error: err.message, message: msg, received: true };
    }
  }

  if (!(await telefonoEsChoferRegistrado(ev.from))) {
    log?.info?.({ from: ev.from }, "Rendición omitida: no es chofer registrado");
    const msg = mensajeRendicionSoloChoferes();
    await notificarChofer(ev.from, msg, { log, tenant: null }).catch(() => {});
    await convStore
      .appendMensaje(
        ev.from,
        { texto: msg, tipo: "text" },
        { dir: "out", from: "bot", agente: "rendicion", nombre: ev.nombre },
      )
      .catch(() => {});
    return { flow: "rendicion_solo_choferes", message: msg, received: true, bloqueado: true };
  }

  try {
    const out = await procesarGastoWhatsApp({
      telefono: ev.from,
      texto: t,
      nombre: ev.nombre,
      imageBuffer,
      mime,
      imagenUrl: ev.media?.url || null,
      log,
      forzar: Boolean(forzar || imageBuffer),
    });
    if (!out) return null;
    return { ...out, message: out.message ?? out.mensaje ?? "", received: true };
  } catch (err) {
    log?.warn?.({ err: err.message, from: ev.from }, "rendicion webhook error");
    const msg = `Recibí tu gasto pero tuve un problema: ${err.message}. Probá de nuevo.`;
    if (ev.from) await notificarChofer(ev.from, msg, { log, tenant: null }).catch(() => {});
    return { flow: "rendicion_error", error: err.message, message: msg };
  }
}

/** OCR + clasificar: remito / gasto / hoja. El papel manda sobre sticky/caption. */
async function clasificarFotoAndreu(buffer, filename, log) {
  if (!buffer?.length) return { tipo: null, ocrTxt: "" };
  // Sin hoja de ruta habilitada igual clasificamos remito vs gasto (Andreu prod).
  try {
    const { ocrDocumento } = await import("../../../lib/document-ai.mjs");
    const ocr = await ocrDocumento(buffer, filename || "doc.jpg");
    const ocrTxt = String(ocr?.texto || "");
    let tipo = clasificarDocumentoAndreu(ocrTxt);

    // OCR corto: un segundo pase con extractor Beraldi (DocAI o OpenAI fallback)
    if (!tipo && ocrTxt.length < 80 && process.env.DOCUMENT_AI_CUSTOM_BERALDI_ID) {
      try {
        const { procesarBeraldiFoundation } = await import("../../../lib/document-ai.mjs");
        const b = await procesarBeraldiFoundation(buffer, filename || "doc.jpg");
        const txtB = String(b?.texto || ocrTxt);
        tipo = clasificarDocumentoAndreu(txtB) || (b?.entidades?.length ? "remito" : null);
        if (tipo) {
          log?.info?.(
            { tipo, chars: txtB.length, motor: b?.motor },
            "Clasificación Andreu vía Beraldi",
          );
          return { tipo, ocrTxt: txtB };
        }
      } catch (err2) {
        log?.warn?.({ err: err2.message }, "Clasificación Beraldi secundario falló");
      }
    }

    log?.info?.(
      { tipo, chars: ocrTxt.length, preview: ocrTxt.slice(0, 100).replace(/\n/g, " ") },
      "Clasificación Andreu OCR",
    );
    return { tipo, ocrTxt };
  } catch (err) {
    log?.warn?.({ err: err.message }, "Clasificación Andreu OCR falló");
    return { tipo: null, ocrTxt: "" };
  }
}

/** Ingest remito desde buffer ya descargado (foto nueva o pendiente). */
async function procesarBufferComoRemito(ev, buffer, filename, tenantCfg, log) {
  const telefono = ev.from || null;
  if (telefono) {
    await syncBotPausa(telefono);
    await convStore.appendMensaje(
      telefono,
      { texto: ev.message || "envía imagen", tipo: "image", imagen_url: ev.media?.url || null },
      { tenant: tenantCfg, nombre: ev.nombre },
    );
  }

  const convFoto = telefono ? await convStore.getConversacion(telefono) : null;
  const pausado = !!convFoto?.bot_pausado;
  const tenantFoto = tenantCfg ?? convFoto?.tenant;

  // Solo forzar Corina si el chofer ya eligió Cervecería/Eco.
  // Si quedó pegado en Corina pero manda papel Beraldi/TSB/MYE, el OCR manda.
  const forzarCorina =
          !corinaFueraDeServicio() &&
          tenantFoto === "corina" &&
          Boolean(convFoto?.corina_cliente_marca);

  if (telefono && !pausado) {
    await notificarChofer(telefono, mensajeProcesandoRemito(), {
      tenant: tenantCfg,
      log,
    });
  }

  const sugerido = tenantFoto ?? tenantCfg ?? undefined;

  const resultado = await ingestarRemito(buffer, {
    filename,
    telefono,
    tenantForzado: forzarCorina ? "corina" : undefined,
    tenantSugerido: sugerido,
    corinaClienteMarca: forzarCorina ? convFoto.corina_cliente_marca : undefined,
  });

  if (telefono) {
    await convStore.setDocumentoTipoPreferido(telefono, null);
    await convStore.setDocumentoFotoPendiente(telefono, null);
  }

  if (telefono && resultado.id) {
    await convStore.setUltimoRemito(telefono, resultado.id, resultado.tenant);
    if (resultado.tenant && resultado.tenant !== "corina") {
      await convStore.setTenantServicioConversacion(telefono, resultado.tenant);
    } else if (resultado.tenant === "corina" &&
          !corinaFueraDeServicio() &&
          !convFoto?.corina_cliente_marca &&
          !pausado) {
      const hint = mensajeCorinaFaltaCliente();
      await notificarChofer(telefono, hint, { tenant: "corina", log });
    }
  }

  const message =
          resultado.tenant === "corina" && corinaFueraDeServicio()
            ? mensajeCorinaFueraConAlternativas()
            : mensajeWhatsApp(resultado);
  if (telefono && resultado.tenant === "corina" && corinaFueraDeServicio()) {
    await convStore.clearTenantServicioConversacion(telefono).catch(() => {});
  }

  if (telefono && !pausado) {
    await notificarChofer(telefono, message, {
      tenant: resultado.tenant,
      remito_id: resultado.id,
      log,
    });
  } else if (telefono && resultado.id) {
    await convStore.appendMensaje(
      telefono,
      { texto: message, tipo: "text", remito_id: resultado.id },
      { tenant: resultado.tenant, remito_id: resultado.id, dir: "out", from: "bot" },
    );
  }

  return respuestaWebhook({
    message,
    remito_id: resultado.id,
    tenant: resultado.tenant,
    estado: resultado.estado,
    guia: resultado.lectura?.nro_guia ?? resultado.lectura?.nro_remito ?? null,
    flow: resultado.estado === "bloqueado" ? "revision" : "ok",
    bot_pausado: pausado,
  });
}

export default async function webhooksRoutes(fastify) {
  fastify.get("/builderbot/health", async () => ({
    ok: true,
    channel: "whatsapp-builderbot",
    endpoint: "POST /api/webhooks/builderbot",
    features: ["foto", "audio", "correcciones", "correcciones-ia", "destinos", "viajes", "rendicion", "tenant-ia"],
  }));

  fastify.post("/builderbot", async (request, reply) => {
    const ev = normalizeBuilderBotPayload(request.body);
    request.log.info({ event: ev.event, eventName: ev.eventName, from: ev.from, hasMedia: !!ev.media?.url }, "webhook BB");

    // Contactos ocultos (ej. Turko): no persistir ni mostrar en UI
    if (ev.from && esContactoOculto(ev.from, ev.nombre)) {
      request.log.info({ from: ev.from, nombre: ev.nombre }, "Contacto oculto — ignorado");
      return respuestaWebhook({ ok: true, flow: "contacto_oculto", ignored: true });
    }

    if (ev.from && ev.event !== "status" && ev.event !== "outgoing") {
      const gate = await debeContestarWhatsApp(ev.from);
      if (!gate.ok) {
        request.log.info({ from: ev.from, motivo: gate.motivo }, "WhatsApp sin respuesta");
        return respuestaWebhook({ ok: true, flow: "ignorado", ignored: true, motivo: gate.motivo });
      }
    }

    const tenantCfg = resolveTenant(ev.from, ev.tenant);

    try {
      if (ev.event === "status") {
        return { received: true, event: ev.event };
      }

      // Respuestas del agente IA (message.outgoing) — solo historial para /contactos
      if (ev.event === "outgoing") {
        if (ev.from && (ev.message || ev.media?.url)) {
          await convStore.appendMensaje(
            ev.from,
            {
              texto: ev.message || (ev.media?.name ? `[${ev.media.name}]` : "[Archivo adjunto]"),
              tipo: ev.media?.url && /audio/i.test(ev.media.mime_type ?? "") ? "audio" : ev.media?.url ? "image" : "text",
              imagen_url: ev.media?.url ?? null,
            },
            { tenant: tenantCfg, nombre: ev.nombre, dir: "out", from: "bot" },
          );
        }
        return respuestaWebhook({ ok: true, event: "outgoing" });
      }

      const texto = ev.message?.trim() || "";
      const convEarly = ev.from ? await convStore.getConversacion(ev.from) : null;

      const encargadoPendiente = convEarly?.rendicion_encargado_pendiente ?? null;
      const tieneFotoEncargado = Boolean(ev.media?.url) && !esEventoAudio(ev);
      if (ev.from && encargadoPendiente && (texto || tieneFotoEncargado)) {
        let imageBufferEnc = null;
        let mimeEnc = ev.media?.mimetype || ev.media?.mime_type || "image/jpeg";
        if (tieneFotoEncargado && ev.media?.url) {
          try {
            const dl = await downloadMedia(ev.media.url);
            imageBufferEnc = dl?.buffer || null;
            mimeEnc = dl?.mime || mimeEnc;
          } catch (err) {
            request.log.warn({ err: err.message }, "Rendición encargado: no pude bajar foto");
          }
        }
        const encOut = await procesarCargaEncargadoRendicion({
          telefono: ev.from,
          texto,
          nombre: ev.nombre,
          imageBuffer: imageBufferEnc,
          mime: mimeEnc,
          imagenUrl: ev.media?.url || null,
          log: request.log,
        });
        if (encOut) {
          return respuestaWebhook({ ...encOut, received: true });
        }
      }

      const forkPendiente = convEarly?.operacion_fork_pendiente ?? null;
      if (ev.from && forkPendiente && texto && !ev.media?.url && !ev.location) {
        try {
          const forkOut = await continuarForkRemitoGastos({
            telefono: ev.from,
            texto,
            nombre: ev.nombre,
            log: request.log,
          });
          if (forkOut) {
            return respuestaWebhook({ ...forkOut, received: true });
          }
        } catch (err) {
          request.log.warn({ err: err.message, from: ev.from }, "operacion fork error");
        }
      }

      if (
        ev.from &&
        !encargadoPendiente &&
        !forkPendiente &&
        texto &&
        !ev.media?.url &&
        (parseAsignacionViaje(texto) ||
          (/^(?:[A-Za-z]{1,4}[-\s])?\d{4,8}$/.test(String(texto).trim()) &&
            extraerNumeroViajeHoja(texto))) &&
        (await telefonoEsEncargadoRendicion(ev.from))
      ) {
        const encInicio = await procesarCargaEncargadoRendicion({
          telefono: ev.from,
          texto,
          nombre: ev.nombre,
          log: request.log,
        });
        if (encInicio) {
          return respuestaWebhook({ ...encInicio, received: true });
        }
      }

      // El "sí", el "no" o el número de la hoja no pueden caer en destinos ni en peajes.
      // Una foto nueva no es la respuesta: vuelve a entrar como otra hoja.
      if (ev.from && convEarly?.hoja_numero_pendiente && texto && !ev.media?.url && !ev.location) {
        const numOut = await continuarConfirmacionNumeroHoja({
          telefono: ev.from,
          texto,
          nombre: ev.nombre,
          log: request.log,
        });
        if (numOut) {
          return respuestaWebhook({ ...numOut, received: true });
        }
      }

      // Preferencia remito/ticket solo si el bot preguntó (foto dudosa)
      if (
        ev.from &&
        texto &&
        !ev.media?.url &&
        !ev.location &&
        convStore.convDocumentoTipoPreguntado(convEarly)
      ) {
        const tipoResp = interpretarRespuestaTipoDocumento(texto);
        if (tipoResp) {
          await convStore.setDocumentoTipoPreferido(ev.from, tipoResp);
          await convStore
            .appendMensaje(
              ev.from,
              { texto, tipo: "text" },
              { dir: "in", from: "client", nombre: ev.nombre, agente: "router" },
            )
            .catch(() => {});

          const fotoPend = convStore.getDocumentoFotoPendiente(convEarly);
          // Remito + foto ya guardada → procesar ya (sin pedir reenvío)
          if (tipoResp === "remito" && fotoPend?.url) {
            try {
              const { buffer, mime, filename } = await downloadMedia(fotoPend.url);
              const evPend = {
                ...ev,
                media: {
                  url: fotoPend.url,
                  mime_type: mime || fotoPend.mime,
                  name: filename || fotoPend.filename || "remito.jpg",
                },
                message: "foto pendiente",
              };
              return await procesarBufferComoRemito(
                evPend,
                buffer,
                filename || fotoPend.filename || "remito.jpg",
                tenantCfg,
                request.log,
              );
            } catch (err) {
              request.log.warn({ err: err.message }, "Foto pendiente no se pudo reprocesar");
            }
          }

          if (tipoResp === "hoja" && fotoPend?.url) {
            try {
              const { buffer, mime, filename } = await downloadMedia(fotoPend.url);
              const hojaOut = await tryProcesarHojaRuta(
                {
                  ...ev,
                  media: {
                    url: fotoPend.url,
                    mime_type: mime || fotoPend.mime,
                    name: filename || fotoPend.filename,
                  },
                },
                {
                  texto: "hoja de ruta",
                  log: request.log,
                  imageBuffer: buffer,
                  mime,
                  forzar: true,
                },
              );
              if (hojaOut) {
                await convStore.setDocumentoTipoPreferido(ev.from, null);
                await convStore.setDocumentoFotoPendiente(ev.from, null);
                return respuestaWebhook({ ...hojaOut, received: true, routed_by: "preferido_hoja" });
              }
            } catch (err) {
              request.log.warn({ err: err.message }, "Foto pendiente hoja falló");
            }
          }

          const msg =
            tipoResp === "remito"
              ? `Dale ✅ Mandame de nuevo la *foto del remito* (si está de costado, mejor enderezada).`
              : tipoResp === "hoja"
                ? `Dale ✅ Mandame de nuevo la *foto de la hoja de ruta* (si está de costado, mejor enderezada).`
                : `Dale ✅ Mandame de nuevo la *foto del ticket* (peaje / nafta).`;
          await notificarChofer(ev.from, msg, { log: request.log, tenant: null }).catch(() => {});
          return respuestaWebhook({
            flow: "documento_tipo_preferido",
            preferido: tipoResp,
            message: msg,
            received: true,
          });
        }
      }

      // Destinos primero — cliente en validación no debe caer en flujo de remitos
      const destinoOut = await tryProcesarDestinos(ev, { texto, log: request.log });
      if (destinoOut) {
        return respuestaWebhook({ ...destinoOut, received: true });
      }

      // Gestión de viajes — solicitudes de transporte por WhatsApp (background)
      const viajeOut = await tryProcesarViajes(ev, { texto, log: request.log, conv: convEarly });
      if (viajeOut) {
        return respuestaWebhook({ ...viajeOut, received: true });
      }

      // Cierre de carga de boletas (LISTO = cierre real; no reengancha última hoja)
      if (
        convEarly &&
        convStore.convEsperaComprobantesRendicion(convEarly) &&
        convStore.pareceCierreComprobantesRendicion(texto)
      ) {
        await convStore.clearEsperandoComprobantesRendicion(ev.from);
        const msg = mensajeCierreComprobantesRendicion();
        await notificarChofer(ev.from, msg, { log: request.log, tenant: null }).catch(() => {});
        return respuestaWebhook({ flow: "rendicion_comprobantes_cerrado", message: msg, received: true });
      }

      // Confirmación sí/no de viaje + forzar duplicado con motivo
      if (
        texto &&
        (pareceAfirmacionCorta(texto) ||
          pareceNegacionCorta(texto) ||
          parseForzarDuplicado(texto) ||
          parseNroTicketRespuesta(texto) ||
          convStore.getPendienteConfirmViajeRendicion(convEarly) ||
          convStore.getPendienteDuplicadoRendicion(convEarly) ||
          convStore.getPendienteNroTRendicion(convEarly))
      ) {
        try {
          const pend = await procesarPendientesRendicionWhatsApp({
            telefono: ev.from,
            texto,
            nombre: ev.nombre,
            log: request.log,
          });
          if (pend) {
            return respuestaWebhook({ ...pend, received: true });
          }
        } catch (err) {
          request.log.warn({ err: err.message, from: ev.from }, "rendicion pendientes error");
        }
      }

      // Asociar gastos a viaje anterior: "viaje 79042" → pide confirmación sí/no
      if (parseAsignacionViaje(texto) || /^\d{4,8}$/.test(String(texto || "").trim())) {
        try {
          const asig = await asignarViajeRendicionWhatsApp({
            telefono: ev.from,
            texto,
            nombre: ev.nombre,
            log: request.log,
          });
          if (asig) {
            return respuestaWebhook({ ...asig, received: true });
          }
        } catch (err) {
          request.log.warn({ err: err.message, from: ev.from }, "rendicion asignar viaje error");
        }
      }

      // Hoja de ruta (Andreu) — antes que peajes sueltos
      const hojaTextoOut = await tryProcesarHojaRuta(ev, {
        texto,
        log: request.log,
        forzar: false,
      });
      if (hojaTextoOut) {
        return respuestaWebhook({ ...hojaTextoOut, received: true });
      }

      // Rendición de gastos (peaje/nafta/…)
      const gastoTextoOut = await tryProcesarRendicion(ev, {
        texto,
        log: request.log,
        forzar: false,
      });
      if (gastoTextoOut) {
        return respuestaWebhook({ ...gastoTextoOut, received: true });
      }

      // Media adjunto — audio (nota de voz) o foto
      if (ev.media?.url) {
        const { buffer, mime, filename } = await downloadMedia(ev.media.url);
        const evMedia = {
          ...ev,
          media: { ...ev.media, mime_type: mime, name: filename || ev.media.name },
        };

        if (!esEventoAudio(evMedia, buffer)) {
          const convMedia = ev.from ? await convStore.getConversacion(ev.from) : null;
          const esperaHoja =
            convStore.convEsperaHojaRuta(convMedia) || pareceHojaRuta(texto);
          const nroViajeActivo = convStore.nroViajeDelfosActivo(convMedia);
          const esperaBoletas =
            (convStore.convEsperaComprobantesRendicion(convMedia) && Boolean(nroViajeActivo)) ||
            pareceRendicionGasto(texto);
          const preferido = convStore.getDocumentoTipoPreferido(convMedia);

          // El papel manda: OCR antes de forzar rendición/hoja por sticky o caption
          let { tipo: tipoDoc } = await clasificarFotoAndreu(buffer, filename, request.log);

          // Preferencia explícita del chofer gana solo si el OCR no decide
          if (!tipoDoc && preferido === "remito") tipoDoc = "remito";
          if (!tipoDoc && preferido === "gasto") tipoDoc = "gasto";
          if (!tipoDoc && preferido === "hoja") tipoDoc = "hoja";

          if (tipoDoc === "hoja" || (esperaHoja && !tipoDoc)) {
            const hojaImgOut = await tryProcesarHojaRuta(evMedia, {
              texto: texto || "hoja de ruta",
              log: request.log,
              imageBuffer: buffer,
              mime,
              forzar: true,
            });
            if (hojaImgOut) {
              if (ev.from) await convStore.setDocumentoTipoPreferido(ev.from, null);
              return respuestaWebhook({ ...hojaImgOut, received: true, routed_by: tipoDoc || "sticky_hoja" });
            }
          }

          const esEncargadoMedia = ev.from ? await telefonoEsEncargadoRendicion(ev.from) : false;
          const forkPendienteMedia = convMedia?.operacion_fork_pendiente ?? null;
          const adminQuiereRemito = esEncargadoMedia && preferido === "remito";

          // Remito claro → no meter en rendición aunque digan "comprobante" o haya sticky
          // Encargados de Administración sí cargan factura/boleta por este canal,
          // salvo que hayan elegido REMITO en el fork.
          if (tipoDoc === "remito" && (!esEncargadoMedia || adminQuiereRemito)) {
            if (ev.from) {
              await convStore.setDocumentoTipoPreferido(ev.from, null);
              if (forkPendienteMedia) {
                await convStore.setOperacionForkPendiente(ev.from, null);
              }
            }
            // cae al flujo de remito más abajo
          } else if (forkPendienteMedia && esEncargadoMedia && tipoDoc !== "gasto") {
            const forkMsg = await continuarForkRemitoGastos({
              telefono: ev.from,
              texto: "?",
              nombre: ev.nombre,
              log: request.log,
            });
            if (forkMsg) {
              return respuestaWebhook({ ...forkMsg, received: true, routed_by: "fork_repregunta" });
            }
          } else if (tipoDoc === "gasto" || (esperaBoletas && !tipoDoc) || esEncargadoMedia) {
            if (forkPendienteMedia && ev.from && !esEncargadoMedia) {
              await convStore.setOperacionForkPendiente(ev.from, null);
              await convStore.setEsperandoComprobantesRendicion(ev.from, true, {
                nroViajeDelfos: forkPendienteMedia.nro_viaje,
                hojaRutaId: forkPendienteMedia.hoja_id || null,
              });
            }
            const gastoImgOut = await tryProcesarRendicion(evMedia, {
              texto: texto || "comprobante",
              log: request.log,
              imageBuffer: buffer,
              mime,
              forzar: true,
            });
            if (gastoImgOut) {
              if (ev.from) await convStore.setDocumentoTipoPreferido(ev.from, null);
              return respuestaWebhook({
                ...gastoImgOut,
                received: true,
                routed_by: tipoDoc || "sticky_gasto",
              });
            }
          } else if (!tipoDoc && !esperaBoletas && captionVagoDocumento(texto)) {
            // Foto dudosa sin viaje activo: no inventar rendición (caso remito Beraldi + YPF)
            if (ev.from) {
              await convStore.setDocumentoTipoPreguntado(ev.from, true);
              await convStore.setDocumentoFotoPendiente(ev.from, {
                url: ev.media?.url || null,
                filename,
                mime,
              });
              await convStore
                .appendMensaje(
                  ev.from,
                  {
                    texto: texto || "[Foto]",
                    tipo: "image",
                    imagen_url: ev.media?.url || null,
                  },
                  { dir: "in", from: "client", nombre: ev.nombre, agente: "router" },
                )
                .catch(() => {});
            }
            const msg = mensajePreguntarTipoDocumento({
              tieneFotoPendiente: Boolean(ev.media?.url),
            });
            if (ev.from) {
              await notificarChofer(ev.from, msg, { log: request.log, tenant: null }).catch(() => {});
            }
            return respuestaWebhook({
              flow: "documento_tipo_dudoso",
              message: msg,
              received: true,
            });
          }
        }

        if (esEventoAudio(evMedia, buffer)) {
          const convAudio = ev.from ? await convStore.getConversacion(ev.from) : null;
          const remitoAudio = await resolverRemitoCorreccion(ev.from, convAudio, tenantCfg);
          const pausadoAudio = convAudio?.bot_pausado;

          if (!flujoRemitoAbierto(convAudio) || !remitoAudio) {
            const msg =
              "Mandame una *foto del remito* para empezar.\n" +
              "Después podés *dictar* correcciones por audio o escribirlas, y confirmar con *OK*.";
            if (ev.from && !pausadoAudio) {
              await notificarChofer(ev.from, msg, { tenant: tenantCfg, log: request.log });
            }
            return respuestaWebhook({ message: msg, flow: "audio_sin_remito" });
          }

          let transcripcion;
          try {
            transcripcion = await transcribirAudio(buffer, {
              mimeType: mime,
              filename,
              log: request.log,
            });
          } catch (err) {
            request.log.warn({ err: err.message }, "Transcripción audio falló");
            const msg = mensajeAudioFallidoConfirmacion();
            if (ev.from && !pausadoAudio) {
              await notificarChofer(ev.from, msg, { tenant: tenantCfg, remito_id: remitoAudio.id, log: request.log });
            }
            return respuestaWebhook({ message: msg, flow: "audio_no_entendido" });
          }

          if (ev.from) {
            await convStore.appendMensaje(
              ev.from,
              {
                texto: transcripcion,
                tipo: "audio",
                imagen_url: ev.media.url,
                transcripcion,
              },
              { tenant: tenantCfg, nombre: ev.nombre },
            );
          }

          if (esConfirmacionOk(transcripcion)) {
            const out = await aplicarConfirmacionChofer({
              phone: ev.from,
              conv: convAudio,
              tenantCfg,
              pausado: pausadoAudio,
              log: request.log,
            });
            if (out) {
              return respuestaWebhook({ ...out, transcripcion, flow: out.flow ?? "audio_ok" });
            }
            const msg = "✅ Ya quedó registrado. ¡Buen viaje!";
            if (ev.from && !pausadoAudio) {
              await notificarChofer(ev.from, msg, { tenant: tenantCfg, log: request.log });
            }
            return respuestaWebhook({ message: msg, transcripcion, flow: "confirmado_repetido" });
          }

          // Correcciones por audio: misma IA/heurística que el texto
          const correccionesAudio = await resolveCorreccionesChofer(transcripcion, {
            tenant: remitoAudio?.tenant ?? tenantCfg,
            datos: remitoAudio?.datos,
            remitoVinculado: Boolean(remitoAudio),
            log: request.log,
          });
          if (correccionesAudio.length > 0) {
            if (ev.from) {
              await convStore.setCorreccionesPendientes(ev.from, correccionesAudio);
            }
            const out = await aplicarCorreccionesChofer({
              phone: ev.from,
              conv: convAudio,
              tenantCfg,
              correcciones: correccionesAudio,
              pausado: pausadoAudio,
              log: request.log,
            });
            if (out) {
              return respuestaWebhook({
                ...out,
                transcripcion,
                flow: out.flow ?? "audio_correccion",
              });
            }
          }

          const msg =
            correccionesAudio.length === 0
              ? mensajeAudioSinCorreccion(transcripcion)
              : mensajeAudioSoloConfirmacion();
          if (ev.from && !pausadoAudio) {
            await notificarChofer(ev.from, msg, {
              tenant: remitoAudio.tenant,
              remito_id: remitoAudio.id,
              log: request.log,
            });
          }
          return respuestaWebhook({
            message: msg,
            transcripcion,
            flow: "audio_sin_correccion",
          });
        }

        // Foto — solo remitos si NO hay destino pendiente para este número
        const destinoPendiente = ev.from
          ? await destinosStore.getDestinoPendientePorTelefono(ev.from)
          : null;
        if (destinoPendiente) {
          const hint =
            "Recibí una imagen, pero estoy esperando que confirmes el *destino*.\n" +
            "Respondé *SÍ*, escribí la dirección corregida, o enviá tu ubicación 📌";
          if (ev.from) {
            await notificarChofer(ev.from, hint, { log: request.log }).catch(() => {});
          }
          return respuestaWebhook({ message: hint, flow: "destinos_esperando_texto", destino_id: destinoPendiente.id });
        }
        // Sticky hoja/gasto + OCR ya se resolvieron arriba. Acá: remito (o sin clasificación).
        return await procesarBufferComoRemito(ev, buffer, filename, tenantCfg, request.log);
      }

      if (!texto && !ev.media?.url && !ev.location) {
        return respuestaWebhook({ ok: true, message: "Mensaje vacío, ignorado" });
      }
      if (!texto) {
        return respuestaWebhook({ flow: ev.location ? "ubicacion_sin_pendiente" : "esperando_foto" });
      }

      return procesarTextoChofer(ev, tenantCfg, texto, request.log);
    } catch (err) {
      request.log.error({ err: err.message, stack: err.stack }, "webhook builderbot error");
      const destinoPendiente = ev.from
        ? await destinosStore.getDestinoPendientePorTelefono(ev.from)
        : null;
      const billingDown = /PERMISSION_DENIED|billing/i.test(String(err?.message ?? ""));
      const errMsg = destinoPendiente
        ? "Hubo un problema al procesar tu respuesta sobre el destino. Probá de nuevo con calle, número y ciudad."
        : esEventoAudio(ev)
          ? mensajeAudioFallidoConfirmacion()
          : billingDown
            ? "Estamos con un problema técnico leyendo documentos. Reintentá en unos minutos o avisá a mesa de control."
            : "No pude leer el remito. Probá con mejor luz, sin sombras, y que se vea la guía completa.";

      if (ev.from) await syncBotPausa(ev.from);
      const pausadoErr = ev.from ? !!(await convStore.getConversacion(ev.from))?.bot_pausado : false;
      if (ev.from && !pausadoErr) {
        await notificarChofer(ev.from, errMsg, { tenant: tenantCfg, log: request.log });
      } else if (ev.from) {
        await convStore.appendMensaje(ev.from, { texto: errMsg, tipo: "text" }, { tenant: tenantCfg, dir: "out", from: "bot" });
      }

      return reply.code(200).send(
        respuestaWebhook({
          message: errMsg,
          error: err.message,
          flow: "error",
        }),
      );
    }
  });
}
