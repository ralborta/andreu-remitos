/**
 * Pack Finanzas — read-only desk chat (CxP / CxC / gestión / conciliación).
 */
import { listFacturas } from "../../../db/finanzas-facturas-store.mjs";
import { listCobros } from "../../../db/finanzas-cobros-store.mjs";
import { ensureFinanzasDemo, resumenFinanzas } from "../../finanzas-gestion.mjs";
import { registerCapability } from "../capability-registry.mjs";
import { TZ, todayKey, norm, compactEntityRefs } from "./_shared.mjs";

function money(n) {
  const v = Number(n);
  if (!Number.isFinite(v)) return null;
  return Math.round(v);
}

function saldoDe(f) {
  return Math.max(0, Number(f.monto || 0) - Number(f.monto_aplicado || 0));
}

function compactFactura(r) {
  return {
    id: r.id,
    tipo: r.tipo,
    numero: r.numero,
    razon_social: r.razon_social,
    cuit: r.cuit_emisor || r.cuit,
    monto: money(r.monto),
    saldo: money(saldoDe(r)),
    estado: r.estado,
    fecha: r.fecha,
    fecha_vto: r.fecha_vto,
    origen: r.origen,
  };
}

function gestionDe(r) {
  const pasos = Array.isArray(r.pasos) ? r.pasos : [];
  const mensajes = Array.isArray(r.mensajes) ? r.mensajes : [];
  const blob = pasos.map((p) => String(p.label || "")).join(" ").toLowerCase();
  const agentes = new Set(pasos.map((p) => String(p.agente || "")));
  const ultimoPaso = pasos.length ? pasos[pasos.length - 1] : null;
  const ultimoMsg = mensajes.length ? mensajes[mensajes.length - 1] : null;
  return {
    promesa: /promesa/.test(blob) || agentes.has("cobranzas"),
    whatsapp: pasos.some((p) => p.canal === "whatsapp") || /whatsapp/.test(blob),
    reclamo: /reclamo/.test(blob),
    ultimo_paso: ultimoPaso
      ? { at: ultimoPaso.at, agente: ultimoPaso.agente, label: ultimoPaso.label }
      : null,
    ultimo_mensaje: ultimoMsg
      ? {
          at: ultimoMsg.at,
          direction: ultimoMsg.direction,
          canal: ultimoMsg.canal,
          texto: String(ultimoMsg.texto || "").slice(0, 160),
        }
      : null,
  };
}

function compactCobranza(r) {
  const g = gestionDe(r);
  return {
    ...compactFactura(r),
    telefono: r.telefono || null,
    promesa: g.promesa,
    whatsapp: g.whatsapp,
    reclamo: g.reclamo,
    ultimo_paso: g.ultimo_paso,
    ultimo_mensaje: g.ultimo_mensaje,
  };
}

function matchCobranzaQ(r, q) {
  if (!q) return true;
  const n = norm(q);
  return norm(
    [r.numero, r.razon_social, r.cuit_emisor, r.id, r.telefono]
      .filter(Boolean)
      .join(" "),
  ).includes(n);
}

export function registerFinanzasCapabilities() {
  registerCapability({
    name: "finanzas.resumen",
    agentId: "finanzas",
    domain: "finanzas",
    description: "Resumen del dashboard de Finanzas: cartera, vencidas, cobrado, conteos CxP/CxC.",
    argsSchema: { type: "object", properties: {}, additionalProperties: false },
    resultSchema: { type: "object" },
    requiredPermissions: ["desk:read"],
    timeoutMs: 8000,
    readOnly: true,
    async execute() {
      await ensureFinanzasDemo();
      const resumen = await resumenFinanzas();
      return {
        today: todayKey(),
        timezone: TZ,
        asOf: new Date().toISOString(),
        ...resumen,
        dataSource: "real",
      };
    },
  });

  registerCapability({
    name: "facturas.resumen_pagar",
    agentId: "facturas",
    domain: "facturas",
    description:
      "Resumen de Facturas de pago (CxP): totales, pendientes de confirmar, confirmadas. Flujo: email/WA/repo/upload → OCR → sistema → ERP.",
    argsSchema: { type: "object", properties: {}, additionalProperties: false },
    resultSchema: { type: "object" },
    requiredPermissions: ["desk:read"],
    timeoutMs: 8000,
    readOnly: true,
    async execute() {
      await ensureFinanzasDemo();
      const rows = await listFacturas({ tipo: "pagar", limit: 500 });
      const pendientes = rows.filter((r) => String(r.estado || "") !== "confirmada");
      const confirmadas = rows.filter((r) => String(r.estado || "") === "confirmada");
      return {
        today: todayKey(),
        timezone: TZ,
        asOf: new Date().toISOString(),
        total: rows.length,
        pendientes: pendientes.length,
        confirmadas: confirmadas.length,
        monto_total: money(rows.reduce((s, r) => s + Number(r.monto || 0), 0)),
        flujo: "email/WhatsApp/repo/upload → OCR → sistema → ERP",
        entityType: "facturas_pagar",
        entityIds: rows.slice(0, 40).map((r) => r.id),
        dataSource: "real",
      };
    },
  });

  registerCapability({
    name: "facturas.list_pagar",
    agentId: "facturas",
    domain: "facturas",
    description: "Lista facturas a pagar (CxP). Filtros: estado, q, limit.",
    argsSchema: {
      type: "object",
      properties: {
        estado: { type: "string", minLength: 2, maxLength: 40 },
        q: { type: "string", minLength: 1, maxLength: 80 },
        limit: { type: "integer", minimum: 1, maximum: 50 },
      },
      additionalProperties: false,
    },
    resultSchema: { type: "object" },
    requiredPermissions: ["desk:read"],
    timeoutMs: 10000,
    readOnly: true,
    async execute(args) {
      await ensureFinanzasDemo();
      const limit = args.limit ?? 20;
      let rows = await listFacturas({ tipo: "pagar", limit: 300 });
      if (args.estado) {
        const e = norm(args.estado);
        rows = rows.filter((r) => norm(r.estado).includes(e));
      }
      if (args.q) {
        const q = norm(args.q);
        rows = rows.filter((r) =>
          norm([r.numero, r.razon_social, r.cuit_emisor, r.id].filter(Boolean).join(" ")).includes(q),
        );
      }
      rows = rows.slice(0, limit);
      const refs = compactEntityRefs(rows, compactFactura);
      return {
        count: rows.length,
        items: refs,
        entityType: "facturas_pagar",
        entityIds: refs.map((r) => r.id),
        refs,
        dataSource: "real",
      };
    },
  });

  registerCapability({
    name: "facturas.resumen_cobrar",
    agentId: "facturas-cobro",
    domain: "facturas-cobro",
    description:
      "Resumen de Facturas de cobranza (CxC): cartera, vencidas, saldos. Entrada ERP/Excel. Distinto de Gestión de cobranza.",
    argsSchema: { type: "object", properties: {}, additionalProperties: false },
    resultSchema: { type: "object" },
    requiredPermissions: ["desk:read"],
    timeoutMs: 8000,
    readOnly: true,
    async execute() {
      await ensureFinanzasDemo();
      const rows = await listFacturas({ tipo: "cobrar", limit: 500 });
      const today = todayKey();
      const abiertas = rows.filter((r) => saldoDe(r) > 0);
      const vencidas = abiertas.filter((r) => r.fecha_vto && r.fecha_vto < today);
      return {
        today,
        timezone: TZ,
        asOf: new Date().toISOString(),
        total: rows.length,
        abiertas: abiertas.length,
        vencidas: vencidas.length,
        cartera: money(abiertas.reduce((s, r) => s + saldoDe(r), 0)),
        entityType: "facturas_cobrar",
        entityIds: rows.slice(0, 40).map((r) => r.id),
        dataSource: "real",
      };
    },
  });

  registerCapability({
    name: "facturas.list_cobrar",
    agentId: "facturas-cobro",
    domain: "facturas-cobro",
    description: "Lista facturas a cobrar (CxC) con saldo/historial básico. Filtros: q, vencidasOnly, limit.",
    argsSchema: {
      type: "object",
      properties: {
        q: { type: "string", minLength: 1, maxLength: 80 },
        vencidasOnly: { type: "boolean" },
        limit: { type: "integer", minimum: 1, maximum: 50 },
      },
      additionalProperties: false,
    },
    resultSchema: { type: "object" },
    requiredPermissions: ["desk:read"],
    timeoutMs: 10000,
    readOnly: true,
    async execute(args) {
      await ensureFinanzasDemo();
      const limit = args.limit ?? 20;
      const today = todayKey();
      let rows = await listFacturas({ tipo: "cobrar", limit: 300 });
      if (args.vencidasOnly) {
        rows = rows.filter((r) => saldoDe(r) > 0 && r.fecha_vto && r.fecha_vto < today);
      }
      if (args.q) {
        const q = norm(args.q);
        rows = rows.filter((r) =>
          norm([r.numero, r.razon_social, r.cuit_emisor, r.id].filter(Boolean).join(" ")).includes(q),
        );
      }
      rows = rows.slice(0, limit);
      const refs = compactEntityRefs(rows, (r) => ({
        ...compactFactura(r),
        pasos: Array.isArray(r.pasos) ? r.pasos.slice(-3) : [],
      }));
      return {
        count: rows.length,
        items: refs,
        entityType: "facturas_cobrar",
        entityIds: refs.map((r) => r.id),
        refs,
        dataSource: "real",
      };
    },
  });

  registerCapability({
    name: "cobranzas.resumen",
    agentId: "cobranzas",
    domain: "cobranzas",
    description:
      "Gestión de cobranza operativa con hechos: cartera en seguimiento, promesas, WhatsApp, reclamos, vencidas y top de casos (cliente, factura, saldo, último paso). Distinto de Facturas de cobranza (solo cartera).",
    argsSchema: { type: "object", properties: {}, additionalProperties: false },
    resultSchema: { type: "object" },
    requiredPermissions: ["desk:read"],
    timeoutMs: 8000,
    readOnly: true,
    async execute() {
      await ensureFinanzasDemo();
      const today = todayKey();
      const rows = await listFacturas({ tipo: "cobrar", limit: 500 });
      const abiertas = rows.filter((r) => saldoDe(r) > 0);
      const mapped = abiertas.map(compactCobranza);
      const conPromesa = mapped.filter((r) => r.promesa);
      const conWa = mapped.filter((r) => r.whatsapp);
      const conReclamo = mapped.filter((r) => r.reclamo);
      const vencidas = mapped.filter((r) => r.fecha_vto && r.fecha_vto < today);
      const refs = mapped.slice(0, 20);
      return {
        today,
        timezone: TZ,
        asOf: new Date().toISOString(),
        en_seguimiento: mapped.length,
        con_promesa: conPromesa.length,
        con_whatsapp: conWa.length,
        con_reclamo: conReclamo.length,
        vencidas_en_seguimiento: vencidas.length,
        cartera_en_seguimiento: money(abiertas.reduce((s, r) => s + saldoDe(r), 0)),
        items: refs,
        entityType: "cobranzas",
        entityIds: refs.map((r) => r.id),
        refs,
        nota: "Operativa de cobro (promesas/WhatsApp/reclamos) sobre la cartera CxC.",
        dataSource: "real",
      };
    },
  });

  registerCapability({
    name: "cobranzas.list",
    agentId: "cobranzas",
    domain: "cobranzas",
    description:
      "Lista casos de Gestión de cobranza (cliente, factura, saldo, promesa, WhatsApp, reclamo, último paso). Filtros: q (TSB/MYE/Beraldi/número), soloPromesas, soloWhatsapp, vencidasOnly, limit.",
    argsSchema: {
      type: "object",
      properties: {
        q: { type: "string", minLength: 1, maxLength: 80 },
        soloPromesas: { type: "boolean" },
        soloWhatsapp: { type: "boolean" },
        vencidasOnly: { type: "boolean" },
        limit: { type: "integer", minimum: 1, maximum: 50 },
      },
      additionalProperties: false,
    },
    resultSchema: { type: "object" },
    requiredPermissions: ["desk:read"],
    timeoutMs: 10000,
    readOnly: true,
    async execute(args) {
      await ensureFinanzasDemo();
      const limit = args.limit ?? 20;
      const today = todayKey();
      let rows = (await listFacturas({ tipo: "cobrar", limit: 500 })).filter(
        (r) => saldoDe(r) > 0,
      );
      if (args.q) rows = rows.filter((r) => matchCobranzaQ(r, args.q));
      if (args.vencidasOnly) {
        rows = rows.filter((r) => r.fecha_vto && r.fecha_vto < today);
      }
      let items = rows.map(compactCobranza);
      if (args.soloPromesas) items = items.filter((r) => r.promesa);
      if (args.soloWhatsapp) items = items.filter((r) => r.whatsapp);
      items = items.slice(0, limit);
      return {
        today,
        timezone: TZ,
        asOf: new Date().toISOString(),
        count: items.length,
        items,
        entityType: "cobranzas",
        entityIds: items.map((r) => r.id),
        refs: items,
        dataSource: "real",
      };
    },
  });

  registerCapability({
    name: "conciliacion.resumen",
    agentId: "conciliacion",
    domain: "conciliacion",
    description: "Resumen de conciliación: cobros de pasarela pendientes vs aplicados.",
    argsSchema: { type: "object", properties: {}, additionalProperties: false },
    resultSchema: { type: "object" },
    requiredPermissions: ["desk:read"],
    timeoutMs: 8000,
    readOnly: true,
    async execute() {
      await ensureFinanzasDemo();
      const cobros = await listCobros({ limit: 500 });
      const pendientes = cobros.filter((c) => c.estado !== "aplicado");
      const aplicados = cobros.filter((c) => c.estado === "aplicado");
      return {
        today: todayKey(),
        timezone: TZ,
        asOf: new Date().toISOString(),
        total: cobros.length,
        pendientes: pendientes.length,
        aplicados: aplicados.length,
        monto_pendiente: money(pendientes.reduce((s, c) => s + Number(c.monto || 0), 0)),
        monto_aplicado: money(aplicados.reduce((s, c) => s + Number(c.monto || 0), 0)),
        dataSource: "real",
      };
    },
  });

  registerCapability({
    name: "comunicacion.resumen",
    agentId: "comunicacion",
    domain: "comunicacion",
    description:
      "Orientación sobre envío de recordatorios de cobranza. No envía WhatsApp desde el chat; usa datos de cartera CxC.",
    argsSchema: { type: "object", properties: {}, additionalProperties: false },
    resultSchema: { type: "object" },
    requiredPermissions: ["desk:read"],
    timeoutMs: 8000,
    readOnly: true,
    async execute() {
      await ensureFinanzasDemo();
      const rows = await listFacturas({ tipo: "cobrar", limit: 500 });
      const conTel = rows.filter((r) => r.telefono && saldoDe(r) > 0);
      return {
        today: todayKey(),
        timezone: TZ,
        asOf: new Date().toISOString(),
        candidatos_mensaje: conTel.length,
        nota: "El envío se hace desde la pantalla de Comunicación, no desde este chat.",
        dataSource: "real",
      };
    },
  });

  registerCapability({
    name: "clientes.resumen_finanzas",
    agentId: "clientes",
    domain: "clientes",
    description: "Clientes con saldo en cartera CxC (top deudores).",
    argsSchema: {
      type: "object",
      properties: { limit: { type: "integer", minimum: 1, maximum: 30 } },
      additionalProperties: false,
    },
    resultSchema: { type: "object" },
    requiredPermissions: ["desk:read"],
    timeoutMs: 10000,
    readOnly: true,
    async execute(args) {
      await ensureFinanzasDemo();
      const limit = args.limit ?? 10;
      const rows = await listFacturas({ tipo: "cobrar", limit: 500 });
      const by = new Map();
      for (const r of rows) {
        const key = String(r.razon_social || r.cuit_emisor || "Sin nombre");
        const cur = by.get(key) || { cliente: key, saldo: 0, facturas: 0 };
        cur.saldo += saldoDe(r);
        cur.facturas += 1;
        by.set(key, cur);
      }
      const top = [...by.values()]
        .filter((c) => c.saldo > 0)
        .sort((a, b) => b.saldo - a.saldo)
        .slice(0, limit)
        .map((c) => ({ ...c, saldo: money(c.saldo) }));
      return {
        today: todayKey(),
        timezone: TZ,
        asOf: new Date().toISOString(),
        clientes_con_saldo: top.length,
        top,
        dataSource: "real",
      };
    },
  });
}
