import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";

const DATA_DIR = process.env.DATA_DIR || "./data";
const FILE = path.join(DATA_DIR, "finanzas-facturas.json");
const FILES_DIR = path.join(DATA_DIR, "finanzas", "facturas");

function readAll() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(FILE)) return [];
  try {
    const raw = JSON.parse(fs.readFileSync(FILE, "utf8"));
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

function writeAll(rows) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify(rows, null, 2));
}

function publicRow(row) {
  if (!row) return null;
  const { archivo_path, ...rest } = row;
  return rest;
}

export function finanzasFacturaId() {
  return `FAC-${randomUUID().slice(0, 8).toUpperCase()}`;
}

export function saveFacturaArchivo(id, buffer, filename = "factura.pdf") {
  fs.mkdirSync(FILES_DIR, { recursive: true });
  const ext = path.extname(filename || "").toLowerCase() || ".pdf";
  const dest = path.join(FILES_DIR, `${id}${ext}`);
  fs.writeFileSync(dest, buffer);
  return dest;
}

export async function insertFactura(row) {
  const rows = readAll();
  const now = new Date().toISOString();
  const saved = { ...row, created_at: now, updated_at: now };
  rows.unshift(saved);
  writeAll(rows);
  return publicRow(saved);
}

export async function listFacturas({ tipo, limit = 100 } = {}) {
  let rows = readAll();
  if (tipo === "pagar" || tipo === "cobrar") {
    rows = rows.filter((r) => r.tipo === tipo);
  }
  return rows.slice(0, limit).map(publicRow);
}

export async function getFactura(id) {
  return publicRow(readAll().find((r) => r.id === id) ?? null);
}

export async function getFacturaInterna(id) {
  return readAll().find((r) => r.id === id) ?? null;
}

export async function findFacturaPagarDuplicada({ cuit, numero, excludeId } = {}) {
  const cuitN = String(cuit || "").replace(/\D/g, "");
  const nro = String(numero || "").replace(/\s/g, "").toLowerCase();
  if (!cuitN || !nro) return null;
  return (
    readAll().find((r) => {
      if (excludeId && r.id === excludeId) return false;
      if (r.tipo !== "pagar") return false;
      const c = String(r.cuit_emisor || "").replace(/\D/g, "");
      const n = String(r.numero || "").replace(/\s/g, "").toLowerCase();
      return c === cuitN && n === nro;
    }) ?? null
  );
}

export async function updateFactura(id, patch) {
  const rows = readAll();
  const i = rows.findIndex((r) => r.id === id);
  if (i < 0) return null;
  rows[i] = { ...rows[i], ...patch, updated_at: new Date().toISOString() };
  writeAll(rows);
  return publicRow(rows[i]);
}

export async function appendPasoFactura(id, paso) {
  const rows = readAll();
  const i = rows.findIndex((r) => r.id === id);
  if (i < 0) return null;
  const pasos = Array.isArray(rows[i].pasos) ? [...rows[i].pasos, paso] : [paso];
  rows[i] = { ...rows[i], pasos, updated_at: new Date().toISOString() };
  writeAll(rows);
  return publicRow(rows[i]);
}

/**
 * Mensaje de cobro asociado a la factura (out = mesa → cliente, in = cliente → mesa).
 * { id, at, direction: "out"|"in", canal, texto, from, ok?, meta? }
 */
export async function appendMensajeFactura(id, mensaje) {
  const rows = readAll();
  const i = rows.findIndex((r) => r.id === id);
  if (i < 0) return null;
  const now = new Date().toISOString();
  const entry = {
    id: mensaje?.id || `msg_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    at: mensaje?.at || now,
    direction: mensaje?.direction === "in" ? "in" : "out",
    canal: mensaje?.canal || "whatsapp",
    texto: String(mensaje?.texto || "").trim(),
    from: mensaje?.from || (mensaje?.direction === "in" ? "cliente" : "mesa"),
    ok: mensaje?.ok,
    meta: mensaje?.meta || null,
  };
  if (!entry.texto) throw new Error("Mensaje vacío");
  const mensajes = Array.isArray(rows[i].mensajes) ? [...rows[i].mensajes, entry] : [entry];
  const programmedAt = entry.meta && entry.meta.programado_para;
  const label =
    entry.direction === "in"
      ? `Consulta del cliente (${entry.canal}): ${entry.texto.slice(0, 90)}`
      : programmedAt
        ? `Envío programado (${entry.canal}) para ${programmedAt}: ${entry.texto.slice(0, 80)}`
        : `Mensaje enviado (${entry.canal}): ${entry.texto.slice(0, 90)}`;
  const pasos = Array.isArray(rows[i].pasos)
    ? [...rows[i].pasos, { at: entry.at, agente: entry.direction === "in" ? "cliente" : "comunicacion", label, canal: entry.canal, ok: entry.ok, mensaje_id: entry.id }]
    : [{ at: entry.at, agente: entry.direction === "in" ? "cliente" : "comunicacion", label, canal: entry.canal, ok: entry.ok, mensaje_id: entry.id }];
  rows[i] = { ...rows[i], mensajes, pasos, updated_at: now };
  writeAll(rows);
  return publicRow(rows[i]);
}

export async function findFacturaCobrarDuplicada({ numero, excludeId } = {}) {
  const nro = String(numero || "").replace(/\s/g, "").toLowerCase();
  if (!nro) return null;
  return (
    readAll().find((r) => {
      if (excludeId && r.id === excludeId) return false;
      if (r.tipo !== "cobrar") return false;
      return String(r.numero || "").replace(/\s/g, "").toLowerCase() === nro;
    }) ?? null
  );
}

function isoDateOffset(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function isoAtOffset(days, hours = 10) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(hours, 0, 0, 0);
  return d.toISOString();
}

const DEMO_COBRAR_IDS = [
  "FAC-SYS-0001",
  "FAC-SYS-0002",
  "FAC-SYS-0003",
  "FAC-SYS-0004",
  "FAC-SYS-0005",
];

/**
 * Demo Empliados: misma historia en Facturas (a cobrar), Cobranzas, Conciliación y Comunicación.
 * No siembra facturas a pagar: esas solo entran por PDF real.
 */
export async function ensureSeedFacturasCobrar() {
  const now = new Date().toISOString();
  const emitida = isoAtOffset(-20, 9);
  const seed = [
    {
      id: "FAC-SYS-0001",
      tipo: "cobrar",
      origen: "sistema",
      estado: "abierta",
      tipo_comprobante: "A",
      punto_venta: "0003",
      numero: "A-0003-00018421",
      fecha: isoDateOffset(-20),
      fecha_vto: isoDateOffset(-5),
      cuit_emisor: "30-71111111-2",
      razon_social: "TSB Logística S.A.",
      cuit_receptor: "30-71757543-4",
      telefono: "5492615551001",
      email: "cobranzas@tsb.example",
      monto: 1482500,
      monto_aplicado: 0,
      moneda: "ARS",
      cae: null,
      confianza: 1,
      pasos: [
        { at: emitida, agente: "facturas", label: "Emitida por sistema · flete TSB Mendoza–CABA" },
        {
          at: isoAtOffset(-2, 11),
          agente: "comunicacion",
          label: "WhatsApp a TSB: recordatorio factura A-0003-00018421 vencida · saldo $1.482.500",
          canal: "whatsapp",
          ok: true,
          mensaje_id: "msg-tsb-out-1",
        },
        {
          at: isoAtOffset(-2, 14),
          agente: "cliente",
          label: "Consulta del cliente (whatsapp): ¿Pueden reenviar el POD y confirmar si aceptan transferencia parcial?",
          canal: "whatsapp",
          ok: true,
          mensaje_id: "msg-tsb-in-1",
        },
        {
          at: isoAtOffset(-2, 16),
          agente: "cobranzas",
          label: "Promesa de pago para hoy (mesa)",
        },
      ],
      mensajes: [
        {
          id: "msg-tsb-out-1",
          at: isoAtOffset(-2, 11),
          direction: "out",
          canal: "whatsapp",
          from: "mesa",
          ok: true,
          texto:
            "Hola TSB Logística S.A., te recordamos la factura A-0003-00018421 vencida. Saldo $1.482.500. ¿Me confirmás fecha de pago?",
        },
        {
          id: "msg-tsb-in-1",
          at: isoAtOffset(-2, 14),
          direction: "in",
          canal: "whatsapp",
          from: "cliente",
          ok: true,
          texto: "¿Pueden reenviar el POD y confirmar si aceptan transferencia parcial esta semana?",
        },
        {
          id: "msg-tsb-out-2",
          at: isoAtOffset(-2, 15),
          direction: "out",
          canal: "whatsapp",
          from: "mesa",
          ok: true,
          texto: "Sí, reenviamos POD y aceptamos parcial. ¿Qué monto y qué día acreditan?",
        },
      ],
      created_at: emitida,
      updated_at: now,
    },
    {
      id: "FAC-SYS-0002",
      tipo: "cobrar",
      origen: "sistema",
      estado: "abierta",
      tipo_comprobante: "A",
      punto_venta: "0001",
      numero: "A-0001-00009012",
      fecha: isoDateOffset(-8),
      fecha_vto: isoDateOffset(4),
      cuit_emisor: "30-72222222-9",
      razon_social: "Beraldi Transportes",
      cuit_receptor: "30-71757543-4",
      telefono: "5492615551002",
      email: "admin@beraldi.example",
      monto: 890000,
      monto_aplicado: 0,
      moneda: "ARS",
      cae: null,
      confianza: 1,
      pasos: [
        {
          at: isoAtOffset(-8, 9),
          agente: "facturas",
          label: "Emitida por sistema · flete Beraldi Cuyo",
        },
      ],
      created_at: isoAtOffset(-8, 9),
      updated_at: now,
    },
    {
      id: "FAC-SYS-0003",
      tipo: "cobrar",
      origen: "sistema",
      estado: "parcial",
      tipo_comprobante: "B",
      punto_venta: "0008",
      numero: "B-0008-00004410",
      fecha: isoDateOffset(-18),
      fecha_vto: isoDateOffset(-3),
      cuit_emisor: "30-73333333-5",
      razon_social: "MYE Cargas",
      cuit_receptor: "30-71757543-4",
      telefono: "5492615551003",
      email: "pagos@mye.example",
      monto: 312400,
      monto_aplicado: 120000,
      moneda: "ARS",
      cae: null,
      confianza: 1,
      pasos: [
        {
          at: isoAtOffset(-18, 9),
          agente: "facturas",
          label: "Emitida por sistema · flete MYE Rosario",
        },
        {
          at: isoAtOffset(-1, 14),
          agente: "conciliacion",
          label: "Cobro parcial $120.000 imputado · saldo $192.400",
          cobro_id: "COB-SYS-0001",
        },
      ],
      created_at: isoAtOffset(-18, 9),
      updated_at: now,
    },
    {
      id: "FAC-SYS-0004",
      tipo: "cobrar",
      origen: "sistema",
      estado: "saldada",
      tipo_comprobante: "A",
      punto_venta: "0002",
      numero: "A-0002-00005501",
      fecha: isoDateOffset(-45),
      fecha_vto: isoDateOffset(-15),
      cuit_emisor: "30-74444444-1",
      razon_social: "Andes Cargo SRL",
      cuit_receptor: "30-71757543-4",
      telefono: "5492615551004",
      email: "admin@andescargo.example",
      monto: 540000,
      monto_aplicado: 540000,
      moneda: "ARS",
      cae: null,
      confianza: 1,
      pasos: [
        {
          at: isoAtOffset(-45, 9),
          agente: "facturas",
          label: "Emitida por sistema · flete Andes",
        },
        {
          at: isoAtOffset(-14, 12),
          agente: "conciliacion",
          label: "Cobro total conciliado · factura al día",
        },
      ],
      created_at: isoAtOffset(-45, 9),
      updated_at: now,
    },
    {
      id: "FAC-SYS-0005",
      tipo: "cobrar",
      origen: "sistema",
      estado: "abierta",
      tipo_comprobante: "A",
      punto_venta: "0005",
      numero: "A-0005-00001220",
      fecha: isoDateOffset(-2),
      fecha_vto: isoDateOffset(12),
      cuit_emisor: "30-75555555-8",
      razon_social: "Cuyo Express",
      cuit_receptor: "30-71757543-4",
      telefono: "5492615551005",
      email: "cx@cuyoexpress.example",
      monto: 275000,
      monto_aplicado: 0,
      moneda: "ARS",
      cae: null,
      confianza: 1,
      pasos: [
        {
          at: isoAtOffset(-2, 10),
          agente: "facturas",
          label: "Emitida por sistema · flete Cuyo Express",
        },
      ],
      created_at: isoAtOffset(-2, 10),
      updated_at: now,
    },
  ];
  const rows = readAll();
  const demo = new Set(DEMO_COBRAR_IDS);
  const have = rows.filter((r) => demo.has(r.id));
  const tsb = have.find((r) => r.id === "FAC-SYS-0001");
  const mye = have.find((r) => r.id === "FAC-SYS-0003");
  const needsStory =
    have.length < 5 ||
    (tsb && (tsb.pasos || []).length < 2) ||
    (tsb && !(tsb.mensajes || []).some((m) => m.direction === "in")) ||
    (mye && Number(mye.monto_aplicado || 0) < 1);
  if (have.length === 5 && !needsStory) return false;
  const others = rows.filter((r) => !demo.has(r.id));
  writeAll([...seed, ...others]);
  return true;
}
