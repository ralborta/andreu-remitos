import fs from "node:fs";
import path from "node:path";
import { sanitizePhone } from "../../../lib/builderbot-webhook.mjs";
import { esContactoOculto } from "../../../lib/contactos-ocultos.mjs";
import * as remitoStore from "./file-store.mjs";

const DATA_DIR = process.env.DATA_DIR || "./data";
const FILE = path.join(DATA_DIR, "conversaciones.json");

/** Tras pausar manualmente, el bot vuelve solo si no hay mensajes en este lapso. */
export const BOT_PAUSA_INACTIVIDAD_MS = 5 * 60 * 1000;

export function inactividadSuperaUmbralReactivacion(conv) {
  if (!conv?.bot_pausado || !conv.updated_at) return false;
  const elapsed = Date.now() - new Date(conv.updated_at).getTime();
  return elapsed >= BOT_PAUSA_INACTIVIDAD_MS;
}

export async function reactivarBotSiInactivo(telefono) {
  const phone = sanitizePhone(telefono);
  if (!phone) return { conv: null, reactivated: false };

  const rows = readAll();
  const conv = rows.find((c) => c.telefono === phone);
  if (!conv?.bot_pausado) return { conv: conv ?? null, reactivated: false };
  if (!inactividadSuperaUmbralReactivacion(conv)) return { conv, reactivated: false };

  conv.bot_pausado = false;
  writeAll(rows);
  return { conv, reactivated: true };
}

function readAll() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(FILE)) return [];
  return JSON.parse(fs.readFileSync(FILE, "utf8"));
}

function writeAll(rows) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify(rows, null, 2));
}

function findOrCreate(rows, telefono, tenant) {
  const phone = sanitizePhone(telefono);
  let conv = rows.find((c) => c.telefono === phone);
  if (!conv) {
    conv = {
      id: phone,
      telefono: phone,
      tenant: tenant ?? null,
      nombre: null,
      mensajes: [],
      ultimo_remito_id: null,
      bot_pausado: false,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    rows.unshift(conv);
  }
  if (tenant && !conv.tenant) conv.tenant = tenant;
  if (conv.bot_pausado == null) conv.bot_pausado = false;
  return conv;
}

function actorFromOpts(opts) {
  if (opts.from === "human" || opts.from === "HUMAN") return "human";
  if (opts.from === "bot" || opts.from === "BOT") return "bot";
  if (opts.dir === "out") return opts.from === "human" ? "human" : "bot";
  return "customer";
}

export async function appendMensaje(telefono, msg, opts = {}) {
  if (!telefono) return null;
  if (esContactoOculto(telefono, opts.nombre)) return null;
  const actor = actorFromOpts(opts);
  if (actor === "bot") {
    const { agentePuedeEscribir } = await import("../../../lib/whatsapp-audiencia.mjs");
    if (!(await agentePuedeEscribir(telefono))) return null;
  }
  const rows = readAll();
  const conv = findOrCreate(rows, telefono, opts.tenant);
  const entry = {
    id: `${Date.now()}-${conv.mensajes.length}`,
    dir: opts.dir ?? (actor === "customer" ? "in" : "out"),
    from: actor,
    texto: msg.texto ?? null,
    tipo: msg.tipo ?? "text",
    remito_id: msg.remito_id ?? null,
    imagen_url: msg.imagen_url ?? null,
    transcripcion: msg.transcripcion ?? null,
    at: new Date().toISOString(),
  };
  conv.mensajes.push(entry);
  if (conv.mensajes.length > 300) conv.mensajes = conv.mensajes.slice(-300);
  if (opts.remito_id) conv.ultimo_remito_id = opts.remito_id;
  if (opts.nombre) conv.nombre = opts.nombre;
  conv.updated_at = new Date().toISOString();
  writeAll(rows);
  return conv;
}

export async function setBotPausado(telefono, pausado) {
  const phone = sanitizePhone(telefono);
  const rows = readAll();
  const conv = findOrCreate(rows, phone, null);
  conv.bot_pausado = !!pausado;
  conv.updated_at = new Date().toISOString();
  writeAll(rows);
  return conv;
}

export async function isBotPausado(telefono) {
  const conv = await getConversacion(telefono);
  return !!conv?.bot_pausado;
}

export async function syncTenantDesdeRemito(conv) {
  if (!conv?.ultimo_remito_id) return conv;
  const rem = await remitoStore.getRemito(conv.ultimo_remito_id);
  if (!rem?.tenant || rem.tenant === conv.tenant) return conv;
  return updateTenantConversacion(conv.telefono, rem.tenant);
}

/** Elimina conversación (p.ej. contactos ocultos). */
export async function deleteConversacion(telefono) {
  const phone = sanitizePhone(telefono);
  if (!phone) return false;
  const rows = readAll();
  const next = rows.filter((c) => c.telefono !== phone);
  if (next.length === rows.length) return false;
  writeAll(next);
  return true;
}

/** Limpia del store cualquier contacto marcado como oculto. */
export async function purgeContactosOcultos() {
  const rows = readAll();
  const next = rows.filter((c) => !esContactoOculto(c.telefono, c.nombre));
  const removed = rows.length - next.length;
  if (removed > 0) writeAll(next);
  return removed;
}

export async function listConversaciones({ tenant, limit = 50 } = {}) {
  // No purge ni sync de remito acá: eso relee/escribe de más y frena la bandeja.
  let rows = readAll().filter((c) => !esContactoOculto(c.telefono, c.nombre));
  rows.sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at));

  const enriched = [];
  for (const row of rows) {
    if (tenant && row.tenant !== tenant) continue;
    const mensajes = Array.isArray(row.mensajes) ? row.mensajes : [];
    const last = mensajes.at(-1) ?? null;
    enriched.push({
      id: row.id ?? row.telefono,
      telefono: row.telefono,
      tenant: row.tenant ?? null,
      nombre: row.nombre ?? null,
      ultimo_remito_id: row.ultimo_remito_id ?? null,
      bot_pausado: Boolean(row.bot_pausado),
      created_at: row.created_at,
      updated_at: row.updated_at,
      ultimo_mensaje: last
        ? {
            id: last.id,
            dir: last.dir,
            from: last.from,
            texto: last.texto != null ? String(last.texto).slice(0, 160) : null,
            tipo: last.tipo ?? "text",
            at: last.at,
          }
        : null,
      total_mensajes: mensajes.length,
    });
    if (enriched.length >= limit) break;
  }
  return enriched;
}

export async function getConversacion(telefono, { mensajesLimit = null } = {}) {
  const phone = sanitizePhone(telefono);
  if (esContactoOculto(phone)) return null;
  const conv = readAll().find((c) => c.telefono === phone) ?? null;
  if (!conv) return null;
  if (esContactoOculto(conv.telefono, conv.nombre)) return null;
  const synced = (await syncTenantDesdeRemito(conv)) ?? conv;
  const lim = mensajesLimit != null ? Number(mensajesLimit) : null;
  if (lim && Number.isFinite(lim) && lim > 0 && Array.isArray(synced.mensajes) && synced.mensajes.length > lim) {
    return { ...synced, mensajes: synced.mensajes.slice(-lim) };
  }
  return synced;
}

/** Vincula el remito recién ingestado aunque falle el envío por WhatsApp. */
export async function setUltimoRemito(telefono, remito_id, tenant) {
  if (!telefono || !remito_id) return null;
  const rows = readAll();
  const conv = findOrCreate(rows, telefono, tenant ?? null);
  conv.ultimo_remito_id = remito_id;
  conv.remito_en_revision_id = remito_id;
  // No pisar tenant de conversación (ej. corina) si el OCR clasificó mal
  if (tenant && !conv.tenant) conv.tenant = tenant;
  conv.updated_at = new Date().toISOString();
  writeAll(rows);
  return conv;
}

/** Cierra el flujo interactivo (OK del chofer) — mantiene ultimo_remito_id para /contactos. */
export async function clearRemitoEnRevision(telefono) {
  if (!telefono) return null;
  const rows = readAll();
  const conv = rows.find((c) => c.telefono === sanitizePhone(telefono));
  if (!conv) return null;
  const cerrado = conv.remito_en_revision_id ?? conv.ultimo_remito_id;
  if (cerrado) conv.remito_cerrado_id = cerrado;
  delete conv.remito_en_revision_id;
  conv.updated_at = new Date().toISOString();
  writeAll(rows);
  return conv;
}

export async function updateTenantConversacion(telefono, tenant) {
  if (!telefono || !tenant) return null;
  const rows = readAll();
  const conv = rows.find((c) => c.telefono === sanitizePhone(telefono));
  if (!conv) return null;
  conv.tenant = tenant;
  conv.updated_at = new Date().toISOString();
  writeAll(rows);
  return conv;
}

/** Correcciones detectadas pendientes de confirmación OK del chofer. */
export async function setCorreccionesPendientes(telefono, correcciones) {
  if (!telefono) return null;
  const rows = readAll();
  const conv = findOrCreate(rows, telefono, null);
  conv.correcciones_pendientes = Array.isArray(correcciones) ? correcciones : [];
  conv.updated_at = new Date().toISOString();
  writeAll(rows);
  return conv;
}

export async function clearCorreccionesPendientes(telefono) {
  if (!telefono) return null;
  const rows = readAll();
  const conv = rows.find((c) => c.telefono === sanitizePhone(telefono));
  if (!conv) return null;
  delete conv.correcciones_pendientes;
  conv.updated_at = new Date().toISOString();
  writeAll(rows);
  return conv;
}

/** Carga de gasto por encargado (Parámetros → Choferes → Administración). */
export async function setRendicionEncargadoPendiente(telefono, payload) {
  if (!telefono) return null;
  const rows = readAll();
  const conv = findOrCreate(rows, telefono, null);
  if (payload) conv.rendicion_encargado_pendiente = payload;
  else delete conv.rendicion_encargado_pendiente;
  conv.updated_at = new Date().toISOString();
  writeAll(rows);
  return conv;
}

export async function getRendicionEncargadoPendiente(telefono) {
  const conv = await getConversacion(telefono);
  return conv?.rendicion_encargado_pendiente ?? null;
}

/**
 * Tras identificar el viaje: ¿REMITO o GASTOS? (y en admin, ARG/CLP).
 */
export async function setOperacionForkPendiente(telefono, payload) {
  if (!telefono) return null;
  const rows = readAll();
  const conv = findOrCreate(rows, telefono, null);
  if (payload) conv.operacion_fork_pendiente = payload;
  else delete conv.operacion_fork_pendiente;
  conv.updated_at = new Date().toISOString();
  writeAll(rows);
  return conv;
}

export async function getOperacionForkPendiente(telefono) {
  const conv = await getConversacion(telefono);
  return conv?.operacion_fork_pendiente ?? null;
}

/** Cliente Corina elegido por el chofer (Cervecería | Eco de los Andes). */
export async function setCorinaClienteMarca(telefono, marca) {
  if (!telefono) return null;
  const rows = readAll();
  const conv = findOrCreate(rows, telefono, "corina");
  if (marca) conv.corina_cliente_marca = String(marca).trim();
  else delete conv.corina_cliente_marca;
  conv.tenant = conv.tenant || "corina";
  conv.updated_at = new Date().toISOString();
  writeAll(rows);
  return conv;
}

/**
 * Cambia el servicio/tenant de la conversación (ej. salió de Corina → Beraldi)
 * y limpia la marca Cervecería/Eco.
 */
export async function setTenantServicioConversacion(telefono, tenant) {
  if (!telefono || !tenant) return null;
  const rows = readAll();
  const conv = findOrCreate(rows, telefono, tenant);
  conv.tenant = tenant;
  delete conv.corina_cliente_marca;
  conv.updated_at = new Date().toISOString();
  writeAll(rows);
  return conv;
}

/** Saca el tenant pegado (ej. Corina de baja) para que Hola/rendición no queden bloqueados. */
export async function clearTenantServicioConversacion(telefono) {
  if (!telefono) return null;
  const rows = readAll();
  const conv = findOrCreate(rows, telefono, null);
  delete conv.tenant;
  delete conv.corina_cliente_marca;
  conv.updated_at = new Date().toISOString();
  writeAll(rows);
  return conv;
}

/** Esperando que el chofer confirme el nº de viaje leído en la hoja de ruta. */
export async function setHojaNumeroPendiente(telefono, payload) {
  if (!telefono) return null;
  const rows = readAll();
  const conv = findOrCreate(rows, telefono, null);
  if (payload) conv.hoja_numero_pendiente = payload;
  else delete conv.hoja_numero_pendiente;
  conv.updated_at = new Date().toISOString();
  writeAll(rows);
  return conv;
}

export async function getHojaNumeroPendiente(telefono) {
  const conv = await getConversacion(telefono);
  return conv?.hoja_numero_pendiente ?? null;
}

/**
 * Preferencia explícita del chofer tras foto dudosa: "remito" | "gasto".
 * Sirve para la próxima foto aunque el OCR siga flojo (foto de costado).
 */
export async function setDocumentoTipoPreferido(telefono, tipo) {
  if (!telefono) return null;
  const rows = readAll();
  const conv = findOrCreate(rows, telefono, null);
  if (tipo === "remito" || tipo === "gasto" || tipo === "hoja") {
    conv.documento_tipo_preferido = tipo;
    delete conv.documento_tipo_preguntado;
  } else {
    delete conv.documento_tipo_preferido;
    delete conv.documento_tipo_preguntado;
  }
  conv.updated_at = new Date().toISOString();
  writeAll(rows);
  return conv;
}

export function getDocumentoTipoPreferido(conv) {
  const t = conv?.documento_tipo_preferido;
  return t === "remito" || t === "gasto" || t === "hoja" ? t : null;
}

export async function setDocumentoTipoPreguntado(telefono, preguntado = true) {
  if (!telefono) return null;
  const rows = readAll();
  const conv = findOrCreate(rows, telefono, null);
  if (preguntado) conv.documento_tipo_preguntado = true;
  else delete conv.documento_tipo_preguntado;
  conv.updated_at = new Date().toISOString();
  writeAll(rows);
  return conv;
}

export function convDocumentoTipoPreguntado(conv) {
  return Boolean(conv?.documento_tipo_preguntado);
}

/**
 * Foto dudosa pendiente de clasificar (URL del bot/BB).
 * Al responder remito/hoja/ticket se puede reprocesar sin reenviar.
 */
export async function setDocumentoFotoPendiente(telefono, payload) {
  if (!telefono) return null;
  const rows = readAll();
  const conv = findOrCreate(rows, telefono, null);
  if (payload?.url) {
    conv.documento_foto_pendiente = {
      url: String(payload.url),
      filename: payload.filename || null,
      mime: payload.mime || null,
      at: new Date().toISOString(),
    };
  } else {
    delete conv.documento_foto_pendiente;
  }
  conv.updated_at = new Date().toISOString();
  writeAll(rows);
  return conv;
}

export function getDocumentoFotoPendiente(conv) {
  const p = conv?.documento_foto_pendiente;
  if (!p?.url) return null;
  // TTL 2h — después pedimos foto nueva
  const at = Date.parse(p.at || "");
  if (Number.isFinite(at) && Date.now() - at > 2 * 60 * 60 * 1000) return null;
  return p;
}

/** Esperando foto de hoja de ruta (no debe caer en flujo remito/Corina). */
export async function setEsperandoHojaRuta(telefono, esperando = true) {
  if (!telefono) return null;
  const rows = readAll();
  const conv = findOrCreate(rows, telefono, null);
  if (esperando) conv.esperando_hoja_ruta = true;
  else delete conv.esperando_hoja_ruta;
  conv.updated_at = new Date().toISOString();
  writeAll(rows);
  return conv;
}

export async function clearEsperandoHojaRuta(telefono) {
  return setEsperandoHojaRuta(telefono, false);
}

export function convEsperaHojaRuta(conv) {
  return Boolean(conv?.esperando_hoja_ruta);
}

/** Esperando una o más boletas/tickets de rendición (de a una). */
export async function setEsperandoComprobantesRendicion(
  telefono,
  esperando = true,
  { nroViajeDelfos = undefined, hojaRutaId = undefined } = {},
) {
  if (!telefono) return null;
  const rows = readAll();
  const conv = findOrCreate(rows, telefono, null);
  if (esperando) {
    conv.esperando_comprobantes_rendicion = true;
    delete conv.esperando_hoja_ruta;
    if (nroViajeDelfos !== undefined) {
      const v = nroViajeDelfos ? String(nroViajeDelfos).trim() : null;
      if (v) conv.nro_viaje_delfos_activo = v;
      else delete conv.nro_viaje_delfos_activo;
    }
    if (hojaRutaId !== undefined) {
      if (hojaRutaId) conv.hoja_ruta_activa_id = String(hojaRutaId);
      else delete conv.hoja_ruta_activa_id;
    }
  } else {
    delete conv.esperando_comprobantes_rendicion;
    delete conv.nro_viaje_delfos_activo;
    delete conv.hoja_ruta_activa_id;
  }
  conv.updated_at = new Date().toISOString();
  writeAll(rows);
  return conv;
}

export async function clearEsperandoComprobantesRendicion(telefono) {
  const conv = await setEsperandoComprobantesRendicion(telefono, false);
  await clearPendienteConfirmViajeRendicion(telefono);
  await clearPendienteDuplicadoRendicion(telefono);
  await clearPendienteNroTRendicion(telefono);
  return conv;
}

export function convEsperaComprobantesRendicion(conv) {
  return Boolean(conv?.esperando_comprobantes_rendicion);
}

export function nroViajeDelfosActivo(conv) {
  const v = conv?.nro_viaje_delfos_activo;
  return v ? String(v).trim() : null;
}

export function pareceCierreComprobantesRendicion(texto) {
  const t = String(texto ?? "").toLowerCase().trim();
  return /^(listo|ya est[aá]|no hay m[aá]s|termine|termin[eé]|fin|nada m[aá]s|eso es todo)\b/i.test(
    t,
  );
}

/** Pendiente de confirmar asociación a viaje/hoja (sí/no). */
export async function setPendienteConfirmViajeRendicion(
  telefono,
  pendiente = null,
) {
  if (!telefono) return null;
  const rows = readAll();
  const conv = findOrCreate(rows, telefono, null);
  if (pendiente?.nroViajeDelfos) {
    conv.rendicion_viaje_pendiente_confirm = {
      nroViajeDelfos: String(pendiente.nroViajeDelfos).trim(),
      hojaRutaId: pendiente.hojaRutaId ? String(pendiente.hojaRutaId) : null,
      hojaCodigo: pendiente.hojaCodigo ? String(pendiente.hojaCodigo) : null,
      at: new Date().toISOString(),
    };
  } else {
    delete conv.rendicion_viaje_pendiente_confirm;
  }
  conv.updated_at = new Date().toISOString();
  writeAll(rows);
  return conv;
}

export async function clearPendienteConfirmViajeRendicion(telefono) {
  return setPendienteConfirmViajeRendicion(telefono, null);
}

export function getPendienteConfirmViajeRendicion(conv) {
  const p = conv?.rendicion_viaje_pendiente_confirm;
  if (!p?.nroViajeDelfos) return null;
  return p;
}

/** Borrador de gasto duplicado a forzar con motivo. */
export async function setPendienteDuplicadoRendicion(telefono, draft = null) {
  if (!telefono) return null;
  const rows = readAll();
  const conv = findOrCreate(rows, telefono, null);
  if (draft && typeof draft === "object") {
    conv.rendicion_dup_pendiente = {
      ...draft,
      at: new Date().toISOString(),
    };
  } else {
    delete conv.rendicion_dup_pendiente;
  }
  conv.updated_at = new Date().toISOString();
  writeAll(rows);
  return conv;
}

export async function clearPendienteDuplicadoRendicion(telefono) {
  return setPendienteDuplicadoRendicion(telefono, null);
}

export function getPendienteDuplicadoRendicion(conv) {
  const d = conv?.rendicion_dup_pendiente;
  if (!d || typeof d !== "object") return null;
  return d;
}

/** Ticket leído sin Nº T: esperamos el número para controlar duplicados. */
export async function setPendienteNroTRendicion(telefono, draft = null) {
  if (!telefono) return null;
  const rows = readAll();
  const conv = findOrCreate(rows, telefono, null);
  if (draft && typeof draft === "object") {
    conv.rendicion_nro_t_pendiente = { ...draft, at: new Date().toISOString() };
  } else {
    delete conv.rendicion_nro_t_pendiente;
  }
  conv.updated_at = new Date().toISOString();
  writeAll(rows);
  return conv;
}

export async function clearPendienteNroTRendicion(telefono) {
  return setPendienteNroTRendicion(telefono, null);
}

export function getPendienteNroTRendicion(conv) {
  const d = conv?.rendicion_nro_t_pendiente;
  if (!d || typeof d !== "object") return null;
  return d;
}
