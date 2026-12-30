import * as XLSX from "xlsx";
import * as rendicionStore from "../db/rendicion-store.mjs";
import {
  GASTO_ESTADO_LABEL,
  GASTO_ESTADOS,
  gastoEnSapTest,
  gastoYaEnSap,
  labelCategoria,
  labelEstadoGasto,
  moneyAR,
  moneyCLP,
  RENDICION_CATEGORIA_LABEL,
  RENDICION_CATEGORIAS,
} from "../../../lib/rendicion.mjs";
import { obtenerCotizacionClpArs } from "../../../lib/tipo-cambio.mjs";
import {
  buildPlanillaRendicion,
  filasAoaRendicion,
} from "../../../lib/rendicion-export.mjs";
import { mensajeDecisionGasto, mensajeDecisionLoteAprobado } from "../../../lib/rendicion-wa.mjs";
import { getRendicionRules } from "../../../lib/rendicion-rules.mjs";
import { sugerirContextoViajeDesdeRemitos } from "../../../lib/rendicion-viaje-suggest.mjs";
import { hojaRutaHabilitada } from "../../../lib/hoja-ruta.mjs";
import * as hojaStore from "../db/hoja-ruta-store.mjs";
import { resumenAnticipoPorViaje } from "../services/rendicion-anticipo.mjs";
import { sendWhatsAppMessage } from "../../../lib/builderbot-send.mjs";
import * as convStore from "../db/conversations-store.mjs";
import * as master from "../db/master-data-store.mjs";
import { findChoferParaRendicionSap } from "../../../lib/maestros-match.mjs";
import { buildPurchaseInvoiceRendicion, isTestCompanyDb } from "../../../lib/sap-b1-rendicion.mjs";
import { postPurchaseInvoice, sapCredencialesOk } from "../../../lib/sap-b1-client.mjs";
import { infoDetalladaRendicion } from "../../../lib/rendicion-export.mjs";
import {
  periodoActual21a20,
  puedeCerrarPeriodoRendicion,
} from "../../../lib/rendicion-periodo.mjs";
import {
  listPeriodosCerrados,
  listViajesCerrados,
  cerrarPeriodo,
  cerrarViaje,
} from "../db/rendicion-periodo-store.mjs";

function mapGasto(row) {
  if (!row) return null;
  const monedaOrigen = row.moneda_origen || null;
  const montoOrigen = row.monto_origen ?? null;
  return {
    id: row.id,
    codigo: row.codigo,
    estado: row.estado,
    estadoLabel: labelEstadoGasto(row.estado),
    categoria: row.categoria,
    categoriaLabel: labelCategoria(row.categoria),
    monto: row.monto,
    montoLabel: row.monto != null ? moneyAR(row.monto) : "—",
    moneda: row.moneda || "ARS",
    monedaOrigen,
    montoOrigen,
    montoOrigenLabel:
      montoOrigen != null
        ? monedaOrigen === "CLP"
          ? moneyCLP(montoOrigen)
          : moneyAR(montoOrigen)
        : null,
    tcClpArs: row.tc_clp_ars ?? null,
    tcFecha: row.tc_fecha || null,
    tcFuente: row.tc_fuente || null,
    proveedor: row.proveedor,
    fechaComprobante: row.fecha_comprobante,
    descripcion: row.descripcion,
    viajeRef: row.viaje_ref,
    nroViajeDelfos: row.nro_viaje_delfos || null,
    viajeDocumento: row.viaje_documento || null,
    remitoRef: row.remito_ref || null,
    remitoId: row.remito_id || null,
    patente: row.patente || null,
    puntoVenta: row.punto_venta || null,
    nroT: row.nro_t || null,
    nroCorrelativo: row.nro_correlativo || null,
    ivaPct: row.iva_pct ?? null,
    rae: Boolean(row.rae),
    montoRae: row.monto_rae ?? null,
    cuitProveedor: row.cuit_proveedor || null,
    telefono: row.telefono,
    choferNombre: row.chofer_nombre,
    origenCarga: row.origen_carga || "chofer",
    cargadoPorNombre: row.cargado_por_nombre || null,
    cargadoPorTelefono: row.cargado_por_telefono || null,
    imagenUrl: row.imagen_url,
    notaChofer: row.nota_chofer,
    textoOcr: row.texto_ocr || null,
    notaAprobacion: row.nota_aprobacion,
    aprobadoPor: row.aprobado_por,
    sapDocentry: row.sap_docentry || null,
    sapDocnum: row.sap_docnum || null,
    sapCompany: row.sap_company || null,
    sapImportado: gastoYaEnSap(row),
    sapTest: gastoEnSapTest(row),
    sapImportadoAt: row.sap_importado_at || null,
    sapImportadoPor: row.sap_importado_por || null,
    historial: row.historial ?? [],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function mapGastos(rows) {
  const dups = await rendicionStore.posiblesDuplicados();
  return rows.map((r) => ({ ...mapGasto(r), posiblesDuplicados: dups.get(r.id) || [] }));
}

function mapHoja(row) {
  if (!row) return null;
  return {
    id: row.id,
    codigo: row.codigo,
    telefono: row.telefono,
    choferNombre: row.chofer_nombre,
    nroViajeDelfos: row.nro_viaje_delfos,
    nroViajeConfirmadoChofer: Boolean(row.nro_viaje_confirmado_chofer),
    patente: row.patente,
    patenteSemi: row.patente_semi,
    fechaSalida: row.fecha_salida,
    fechaLlegada: row.fecha_llegada,
    anticipoMonto: row.anticipo_monto,
    peajes: row.peajes ?? [],
    imagenUrl: row.imagen_url,
    estado: row.estado,
    createdAt: row.created_at,
  };
}

export default async function rendicionRoutes(fastify) {
  fastify.get("/meta", async () => {
    const rules = getRendicionRules();
    return {
      categorias: RENDICION_CATEGORIAS.map((c) => ({
        id: c,
        label: RENDICION_CATEGORIA_LABEL[c],
      })),
      estados: GASTO_ESTADOS.map((e) => ({ id: e, label: GASTO_ESTADO_LABEL[e] })),
      nota: "Gastos menores sujetos a verificación humana",
      rules: {
        productId: rules.productId,
        requireNroViajeDelfosOnApprove: rules.requireNroViajeDelfosOnApprove,
        suggestViajeFromRemitos: rules.suggestViajeFromRemitos,
        hojaRutaEnabled: hojaRutaHabilitada(),
        labelNroViaje: rules.labelNroViaje,
        hintNroViaje: rules.hintNroViaje,
      },
    };
  });

  fastify.get("/resumen", async () => rendicionStore.resumenGastos());

  /** Cotización CLP→ARS (DolarAPI). Antes de /:id */
  fastify.get("/cotizacion/clp", async (request, reply) => {
    try {
      const force = String(request.query?.force || "") === "1";
      const cot = await obtenerCotizacionClpArs({ force, log: request.log });
      return {
        moneda: "CLP",
        quote: "ARS",
        valor: cot.valor,
        compra: cot.compra,
        venta: cot.venta,
        fecha: cot.fecha,
        fuente: cot.fuente,
        label: `1 CLP = ${cot.valor} ARS`,
      };
    } catch (err) {
      return reply.code(502).send({ error: err.message || "No pude obtener cotización CLP" });
    }
  });

  /** Anticipo (hoja) vs boletas por Nº viaje Delfos — antes de /:id */
  fastify.get("/por-viaje", async (request) => {
    const limit = request.query?.limit ? parseInt(request.query.limit, 10) : 100;
    const rows = await resumenAnticipoPorViaje({ limit });
    const viajesCerrados = await listViajesCerrados();
    const set = new Set(viajesCerrados.map((v) => String(v.nro_viaje || "").trim()));
    const puedeCerrar = puedeCerrarPeriodoRendicion(request.user);
    return rows.map((r) => {
      const nro = String(r.nroViajeDelfos || "").trim();
      return {
        ...r,
        cerrado: set.has(nro),
        puedeCerrar: puedeCerrar && !set.has(nro),
      };
    });
  });

  fastify.get("/", async (request) => {
    const { limit, estado, telefono, q, desde, hasta, sap, duplicados } = request.query ?? {};
    const rows = await rendicionStore.listGastos({
      limit: limit ? parseInt(limit, 10) : 100,
      estado: estado || undefined,
      telefono: telefono || undefined,
      q: q || undefined,
      desde: desde || undefined,
      hasta: hasta || undefined,
      sap: sap === "si" || sap === "no" ? sap : undefined,
      duplicados: duplicados === "si",
    });
    return mapGastos(rows);
  });

  /** Export Excel — registrar antes de /:id */
  fastify.get("/export", async (request, reply) => {
    const q = request.query ?? {};
    const formato = q.formato === "erp" ? "erp" : "mesa";
    const sapQ = q.sap === "si" || q.sap === "no" ? q.sap : undefined;
    const rows = await rendicionStore.listGastos({
      limit: q.limit ? parseInt(q.limit, 10) : 5000,
      estado: q.estado || undefined,
      telefono: q.telefono || undefined,
      q: q.q || undefined,
      desde: q.desde || undefined,
      hasta: q.hasta || undefined,
      sap: formato === "erp" ? "no" : sapQ,
      duplicados: q.duplicados === "si",
    });
    const data = buildPlanillaRendicion(rows, {
      formato,
      duplicados: await rendicionStore.posiblesDuplicados(),
    });
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet(filasAoaRendicion(data.filas, data.columnas));
    const sheetName = formato === "erp" ? "Rendicion_ERP" : "Rendiciones";
    XLSX.utils.book_append_sheet(wb, ws, sheetName);
    const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
    const day = new Date().toISOString().slice(0, 10);
    const tag = q.estado ? `_${q.estado}` : "_todos";
    const fname = `Rendiciones_${formato}${tag}_${day}.xlsx`;
    return reply
      .header(
        "Content-Type",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      )
      .header("Content-Disposition", `attachment; filename="${fname}"`)
      .send(buf);
  });

  fastify.get("/periodo", async (request) => {
    const actual = periodoActual21a20();
    const cerrados = await listPeriodosCerrados();
    const viajesCerrados = await listViajesCerrados();
    return {
      actual,
      cerrados,
      viajesCerrados,
      puedeCerrar: puedeCerrarPeriodoRendicion(request.user),
    };
  });

  fastify.post("/periodo/cerrar", async (request, reply) => {
    if (!puedeCerrarPeriodoRendicion(request.user)) {
      return reply.code(403).send({ error: "Solo el perfil de cierre (Mayra) puede cerrar el período." });
    }
    try {
      const body = request.body ?? {};
      const actual = periodoActual21a20();
      const row = await cerrarPeriodo({
        id: body.id || actual?.id,
        desde: body.desde || actual?.desde,
        hasta: body.hasta || actual?.hasta,
        cerrado_por: request.user?.username || request.user?.nombre,
      });
      return { ok: true, periodo: row };
    } catch (err) {
      return reply.code(err.statusCode || 400).send({ error: err.message });
    }
  });

  fastify.post("/periodo/cerrar-viaje", async (request, reply) => {
    if (!puedeCerrarPeriodoRendicion(request.user)) {
      return reply.code(403).send({ error: "Solo el perfil de cierre (Mayra) puede cerrar un viaje." });
    }
    try {
      const body = request.body ?? {};
      const row = await cerrarViaje({
        nro_viaje: body.nro_viaje || body.nroViajeDelfos,
        cerrado_por: request.user?.username || request.user?.nombre,
      });
      return { ok: true, viaje: row };
    } catch (err) {
      return reply.code(err.statusCode || 400).send({ error: err.message });
    }
  });

  /**
   * Previsualiza el asiento SAP: cuenta del chofer + cuenta del concepto.
   * No postea a producción. confirmar=true solo contra CompanyDB TEST_*.
   */
  fastify.post("/enviar-erp", async (request) => {
    const body = request.body ?? {};
    const estado = body.estado || "aprobado";
    const confirmar = body.confirmar === true || body.confirmar === "true";
    const rows = await rendicionStore.listGastos({
      limit: body.limit && !confirmar ? parseInt(body.limit, 10) : 5000,
      estado,
      q: body.q || undefined,
      desde: body.desde || undefined,
      hasta: body.hasta || undefined,
    });
    const choferes = await master.listCollection("choferes", { activo: true });
    const asientos = [];
    for (const row of rows) {
      if (row.sap_docentry || gastoYaEnSap(row)) {
        asientos.push({
          ok: true,
          skip: true,
          preview: {
            codigo: row.codigo,
            motivo: row.sap_docentry
              ? `Ya está en SAP${gastoEnSapTest(row) ? " TEST" : ""} (${row.sap_docnum || row.sap_docentry}).`
              : "Ya está marcado como importado a SAP.",
          },
        });
        continue;
      }
      const hallado = findChoferParaRendicionSap(choferes, {
        nombre: row.chofer_nombre,
        telefono: row.telefono,
      });
      if (!hallado.chofer) {
        asientos.push({
          ok: false,
          error: hallado.error,
          preview: {
            codigo: row.codigo,
            chofer: row.chofer_nombre,
            motivo: hallado.error,
          },
        });
        continue;
      }
      asientos.push(buildPurchaseInvoiceRendicion({ gasto: row, chofer: hallado.chofer }));
    }
    const listos = asientos.filter((a) => a.ok && !a.skip);
    const errores = asientos.filter((a) => !a.ok);
    const jobId = `ERP-RND-${Date.now().toString(36).toUpperCase()}`;
    const montoTotal = rows.reduce((a, r) => a + (Number(r.monto) || 0), 0);

    const mapPrev = (a) => ({
      ...(a.preview || {}),
      motivo: a.preview?.motivo || a.error || null,
      ok: a.ok,
      skip: a.skip,
    });
    const previewMix = [
      ...errores.slice(0, 8).map(mapPrev),
      ...listos.slice(0, 4).map(mapPrev),
    ];

    if (!confirmar) {
      return {
        ok: true,
        modo: "preview",
        mensaje:
          rows.length === 0
            ? "No hay gastos para armar asiento."
            : `Control: ${listos.length} listos para SAP TEST (cuenta del chofer + concepto). ${errores.length} no se pueden armar (nombre/cuenta). Todavía no se postea.`,
        jobId,
        enviados: 0,
        listos: listos.length,
        erroresCount: errores.length,
        montoTotal,
        preview: previewMix,
        generadoEn: new Date().toISOString(),
      };
    }

    if (!sapCredencialesOk()) {
      return {
        ok: false,
        modo: "preview",
        mensaje: "Faltan SAP_B1_USER / SAP_B1_PASSWORD en el servidor. No se postea.",
        jobId,
        enviados: 0,
        listos: listos.length,
        erroresCount: errores.length,
        montoTotal,
        preview: previewMix,
        generadoEn: new Date().toISOString(),
      };
    }

    let enviados = 0;
    const postPreview = [];
    const indicesListos = [];
    for (let i = 0; i < rows.length; i += 1) {
      if (asientos[i]?.ok && !asientos[i].skip) indicesListos.push(i);
    }
    const lote = indicesListos.slice(0, Math.min(Number(body.limit) || 30, 30));
    for (const i of lote) {
      const row = rows[i];
      const built = asientos[i];
      if (!isTestCompanyDb(built.companyDb)) {
        postPreview.push({
          codigo: row.codigo,
          motivo: "CompanyDB no es TEST_* — no se postea.",
        });
        continue;
      }
      try {
        const posted = await postPurchaseInvoice({
          companyDb: built.companyDb,
          invoice: built.invoice,
        });
        await rendicionStore.actualizarGasto(row.id, {
          sap_docentry: posted.DocEntry,
          sap_docnum: posted.DocNum,
          sap_company: built.companyDb,
          sap_cuenta_chofer: built.preview?.cuentaChofer || null,
          sap_cuenta_concepto: built.preview?.cuentaConcepto || null,
          historial_push: `${new Date().toISOString()} · SAP TEST ${posted.DocNum || posted.DocEntry} · chofer ${built.preview?.cuentaChofer || "—"}`,
        });
        enviados += 1;
        postPreview.push({
          ...built.preview,
          sapDocnum: posted.DocNum,
          sapDocentry: posted.DocEntry,
        });
      } catch (err) {
        postPreview.push({
          codigo: row.codigo,
          chofer: row.chofer_nombre,
          motivo: err.message || "Error SAP",
        });
      }
    }

    const fallas = postPreview.filter((p) => p.motivo && !p.sapDocentry);
    const detalleFallas =
      enviados === 0 && fallas.length
        ? `\n${fallas
            .slice(0, 5)
            .map((p) => `· ${p.codigo || "—"} ${p.chofer || ""}: ${p.motivo}`)
            .join("\n")}`
        : "";
    return {
      ok: true,
      modo: "test-post",
      mensaje: `SAP TEST: ${enviados} enviados de ${lote.length} del lote (cuenta chofer + concepto). No es producción.${detalleFallas}`,
      jobId,
      enviados,
      listos: listos.length,
      erroresCount: errores.length,
      montoTotal,
      preview: postPreview.slice(0, 12),
      generadoEn: new Date().toISOString(),
    };
  });

  /** Liquidación al WhatsApp del chofer (viaje Chile + TC incluido). */
  fastify.post("/enviar-liquidacion", async (request, reply) => {
    const body = request.body ?? {};
    const nro = String(body.nro_viaje_delfos || body.nroViajeDelfos || "").trim();
    if (!nro) return reply.code(400).send({ error: "Indicá el Nº viaje Delfos" });
    const rows = (await rendicionStore.listGastosPorViaje(nro)).filter(
      (r) => r.estado !== "rechazado",
    );
    if (!rows.length) return reply.code(404).send({ error: "No hay gastos en ese viaje" });
    const telefono = rows.find((r) => r.telefono)?.telefono;
    if (!telefono) {
      return reply.code(400).send({ error: "Ese viaje no tiene teléfono de chofer" });
    }
    const chofer = rows.find((r) => r.chofer_nombre)?.chofer_nombre || "chofer";
    const lineas = rows.slice(0, 25).map((r) => {
      const chile = infoDetalladaRendicion(r);
      const extra = chile ? ` · ${chile}` : "";
      const nroT = r.nro_t ? ` Nº T ${r.nro_t}` : "";
      return `• ${r.codigo} ${labelCategoria(r.categoria)} ${r.monto != null ? moneyAR(r.monto) : "—"}${nroT}${extra}`;
    });
    const total = rows.reduce((a, r) => a + (Number(r.monto) || 0), 0);
    const msg =
      `Liquidación viaje *${nro}* · *${chofer}*\n\n` +
      `${lineas.join("\n")}` +
      (rows.length > 25 ? `\n• … y ${rows.length - 25} más` : "") +
      `\n\nTotal ${moneyAR(total)}\n\n` +
      `Si hay un viaje Chile, figura el tipo de cambio en la línea.`;
    await sendWhatsAppMessage({ number: telefono, message: msg }).catch(() => {});
    return { ok: true, nroViaje: nro, telefono, enviados: rows.length, mensaje: msg };
  });

  /** Sugerencias desde remitos + hojas de ruta del chofer. */
  fastify.get("/sugerencias-viaje", async (request) => {
    const q = request.query ?? {};
    return sugerirContextoViajeDesdeRemitos({
      telefono: q.telefono,
      fechaComprobante: q.fecha || q.fecha_comprobante,
      limit: q.limit ? parseInt(q.limit, 10) : 12,
    });
  });

  fastify.get("/hojas-ruta", async (request) => {
    const q = request.query ?? {};
    const rows = await hojaStore.listHojasRuta({
      limit: q.limit ? parseInt(q.limit, 10) : 50,
      telefono: q.telefono || undefined,
    });
    return rows.map(mapHoja);
  });

  fastify.post("/tc-lote", async (request, reply) => {
    const { ids, tc_clp_ars, editado_por } = request.body ?? {};
    try {
      const res = await rendicionStore.aplicarTcLote({
        ids,
        tc_clp_ars,
        editado_por: editado_por || request.user?.nombre || request.user?.username,
      });
      return {
        ok: true,
        tc: res.tc,
        aplicados: res.listos.length,
        omitidosCount: res.omitidos.length,
        listos: res.listos.map(mapGasto),
        omitidos: res.omitidos,
      };
    } catch (err) {
      return reply.code(err.statusCode || 400).send({ error: err.message });
    }
  });

  fastify.post("/decidir-lote", async (request, reply) => {
    const { ids, nota, aprobado_por, notificar = true } = request.body ?? {};
    if (!Array.isArray(ids) || ids.length === 0) {
      return reply.code(400).send({ error: "Indicá los gastos a aprobar" });
    }
    try {
      const { aprobados, errores } = await rendicionStore.decidirGastosLote(ids, {
        nota,
        aprobado_por,
      });

      if (notificar !== false) {
        const porTelefono = new Map();
        for (const row of aprobados) {
          if (!row.telefono) continue;
          const list = porTelefono.get(row.telefono) || [];
          list.push(row);
          porTelefono.set(row.telefono, list);
        }
        for (const [phone, list] of porTelefono) {
          const msg =
            list.length === 1 ? mensajeDecisionGasto(list[0]) : mensajeDecisionLoteAprobado(list);
          if (!msg) continue;
          await sendWhatsAppMessage({ number: phone, message: msg }).catch(() => {});
          await convStore
            .appendMensaje(
              phone,
              { texto: msg, tipo: "text", gasto_id: list[0]?.id ?? null },
              { dir: "out", from: "bot", agente: "rendicion" },
            )
            .catch(() => {});
        }
      }

      return {
        aprobados: aprobados.map(mapGasto),
        errores,
        aprobadosCount: aprobados.length,
        erroresCount: errores.length,
      };
    } catch (err) {
      return reply.code(err.statusCode || 400).send({ error: err.message });
    }
  });

  /** Marca o desmarca En SAP los gastos elegidos. Antes de /:id */
  fastify.post("/marcar-sap", async (request, reply) => {
    try {
      const body = request.body ?? {};
      const { marcados, omitidos } = await rendicionStore.marcarGastosSap({
        ids: body.ids,
        en_sap: body.en_sap !== false,
        marcado_por: request.user?.nombre || request.user?.username,
      });
      return { ok: true, marcadosCount: marcados.length, omitidos };
    } catch (err) {
      return reply.code(err.statusCode || 400).send({ error: err.message });
    }
  });

  fastify.get("/:id", async (request, reply) => {
    const row = await rendicionStore.getGasto(request.params.id);
    if (!row) return reply.code(404).send({ error: "Gasto no encontrado" });
    return (await mapGastos([row]))[0];
  });

  fastify.post("/", async (request, reply) => {
    try {
      const row = await rendicionStore.crearGasto(request.body ?? {});
      return reply.code(201).send(mapGasto(row));
    } catch (err) {
      return reply.code(err.statusCode || 400).send({ error: err.message });
    }
  });

  fastify.patch("/:id", async (request, reply) => {
    try {
      const body = request.body ?? {};
      const histParts = [];
      if (body.nro_viaje_delfos) {
        histParts.push(`Nº viaje Delfos → ${String(body.nro_viaje_delfos).trim()}`);
      }
      if (body.tc_clp_ars != null) {
        histParts.push(`TC CLP→ARS → ${Number(body.tc_clp_ars)}`);
      }
      if (body.moneda_origen !== undefined) {
        const m = String(body.moneda_origen || "").toUpperCase();
        histParts.push(m === "CLP" ? "Moneda → CLP" : "Moneda → ARG");
      }
      if (body.monto != null) {
        const quien = String(body.editado_por || "").trim();
        if (!quien) {
          return reply.code(400).send({ error: "Falta quién modifica el importe" });
        }
        const actual = await rendicionStore.getGasto(request.params.id);
        if (!actual) return reply.code(404).send({ error: "Gasto no encontrado" });
        if (actual.estado !== "pendiente_aprobacion") {
          return reply
            .code(400)
            .send({ error: "Solo se puede cambiar el importe de un gasto pendiente" });
        }
        const next = Number(body.monto);
        if (!Number.isFinite(next) || next < 0) {
          return reply.code(400).send({ error: "Importe inválido" });
        }
        const prev = Number(actual.monto);
        if (!Number.isFinite(prev) || Math.abs(prev - next) > 0.001) {
          histParts.push(`${quien} · importe ${prev} → ${next} ARS`);
        }
      }
      const row = await rendicionStore.actualizarGasto(request.params.id, {
        ...body,
        historial_push: histParts.length
          ? `${new Date().toISOString()} · ${histParts.join(" · ")}`
          : undefined,
      });
      if (!row) return reply.code(404).send({ error: "Gasto no encontrado" });
      return (await mapGastos([row]))[0];
    } catch (err) {
      return reply.code(err.statusCode || 400).send({ error: err.message });
    }
  });

  fastify.post("/:id/decidir", async (request, reply) => {
    const {
      estado,
      nota,
      aprobado_por,
      notificar = true,
      nro_viaje_delfos,
      remito_ref,
    } = request.body ?? {};
    try {
      const row = await rendicionStore.decidirGasto(request.params.id, {
        estado,
        nota,
        aprobado_por,
        nro_viaje_delfos,
        remito_ref,
      });
      if (!row) return reply.code(404).send({ error: "Gasto no encontrado" });

      if (notificar !== false && row.telefono) {
        const msg = mensajeDecisionGasto(row);
        if (msg) {
          await sendWhatsAppMessage({ number: row.telefono, message: msg }).catch(() => {});
          await convStore
            .appendMensaje(
              row.telefono,
              { texto: msg, tipo: "text", gasto_id: row.id },
              { dir: "out", from: "bot", agente: "rendicion" },
            )
            .catch(() => {});
        }
      }

      return mapGasto(row);
    } catch (err) {
      return reply.code(err.statusCode || 400).send({ error: err.message });
    }
  });
}
