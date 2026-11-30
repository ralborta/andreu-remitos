/**
 * Pack Tracking Express — read-only.
 * Misma torre que la pantalla: estados de tracking + viajes asignados/en curso.
 */
import * as trackingStore from "../../../db/tracking-store.mjs";
import * as viajesStore from "../../../db/viajes-store.mjs";
import { isTrackingExpressEnabled } from "../../../../../lib/tracking/flags.mjs";
import { registerCapability } from "../capability-registry.mjs";
import { TZ, todayKey, norm, workingIds, compactEntityRefs } from "./_shared.mjs";

const TORRE_ESTADOS = new Set(["confirmado", "asignado", "en_curso"]);

function hasGps(state) {
  const pos = state?.last_position;
  return Boolean(pos && Number.isFinite(pos.latitude) && Number.isFinite(pos.longitude));
}

function toneOf(status, ageSec, accuracy) {
  const s = String(status || "NOT_STARTED");
  if (s === "COMPLETED" || s === "ARRIVED") return "blue";
  if (s === "CANCELLED" || s === "STOPPED_BY_DRIVER") return "gray";
  if (s === "NOT_STARTED" || s === "AWAITING_PERMISSION") return "gray";
  if (s === "PERMISSION_DENIED") return "red";
  if (ageSec != null && ageSec > 300) return "red";
  if (s === "STALE" || s === "BACKGROUND_SUSPECTED" || s === "OFFLINE") return "amber";
  if (s === "LOW_ACCURACY" || (accuracy != null && accuracy > 100)) return "amber";
  if (ageSec != null && ageSec > 120) return "amber";
  if (s === "ACTIVE" && (ageSec == null || ageSec <= 90)) return "green";
  return "amber";
}

function mapRow(viaje, state) {
  const tripId = viaje?.id || state?.trip_id;
  const status = state?.status || "NOT_STARTED";
  const ageSec =
    state?.position_age_seconds != null
      ? state.position_age_seconds
      : null;
  const gps = hasGps(state);
  return {
    id: tripId,
    tripId,
    codigo: viaje?.codigo || tripId,
    chofer: viaje?.chofer || null,
    telefonoChofer: viaje?.telefono_chofer || viaje?.telefonoChofer || null,
    tractor: viaje?.tractor || null,
    cliente: viaje?.cliente || null,
    origen: viaje?.origen || null,
    destino: viaje?.destino || null,
    viajeEstado: viaje?.estado || null,
    status,
    hasGps: gps,
    ageSec,
    accuracy: state?.accuracy ?? null,
    lastPositionAt: state?.last_position_at || null,
    tone: toneOf(status, ageSec, state?.accuracy),
    dataSource: "real",
  };
}

async function towerRows(ctx) {
  const tenant = ctx?.tenant || null;
  const viajes = await viajesStore.listViajes({
    limit: 400,
    tenant: tenant || undefined,
  });
  const byId = Object.fromEntries(viajes.map((v) => [v.id, v]));
  const states = trackingStore.listAllTripStates({ tenantId: tenant || undefined });
  const seen = new Set();
  const items = [];
  for (const st of states) {
    if (!st?.trip_id) continue;
    seen.add(st.trip_id);
    items.push(mapRow(byId[st.trip_id] || null, st));
  }
  for (const v of viajes) {
    if (!TORRE_ESTADOS.has(v.estado)) continue;
    if (seen.has(v.id)) continue;
    items.push(mapRow(v, trackingStore.getTripTrackingState(v.id)));
  }
  return items;
}

function countsOf(items) {
  return {
    total: items.length,
    withGps: items.filter((r) => r.hasGps).length,
    notStarted: items.filter((r) => r.status === "NOT_STARTED" || r.tone === "gray").length,
    alertaGps: items.filter((r) => r.tone === "red").length,
    enRuta: items.filter((r) => r.tone === "green").length,
    senalAntigua: items.filter((r) => r.tone === "amber").length,
  };
}

export function registerTrackingCapabilities() {
  registerCapability({
    name: "tracking.resumen",
    agentId: "tracking",
    domain: "tracking",
    description:
      "Resumen de Tracking Express: viajes en torre, con GPS, no iniciados, alerta GPS, señal reciente. No inventa coordenadas.",
    argsSchema: { type: "object", properties: {}, additionalProperties: false },
    resultSchema: { type: "object" },
    requiredPermissions: ["desk:read"],
    timeoutMs: 8000,
    readOnly: true,
    async execute(_args, ctx) {
      const enabled = isTrackingExpressEnabled();
      const items = await towerRows(ctx);
      const counts = countsOf(items);
      const refs = compactEntityRefs(items, (r) => ({
        id: r.id,
        codigo: r.codigo,
        chofer: r.chofer,
        status: r.status,
        hasGps: r.hasGps,
      }));
      return {
        today: todayKey(),
        timezone: TZ,
        asOf: new Date().toISOString(),
        enabled,
        ...counts,
        entityType: "tracking",
        entityIds: refs.map((r) => r.id),
        refs,
        dataSource: "real",
      };
    },
  });

  registerCapability({
    name: "tracking.list",
    agentId: "tracking",
    domain: "tracking",
    description:
      "Lista viajes de la torre Tracking. Filtros: q (chofer/código/ruta), status, sinGps, conGps, alerta, enRuta, ids, workingSetOnly, limit.",
    argsSchema: {
      type: "object",
      properties: {
        q: { type: "string", minLength: 1, maxLength: 80 },
        status: { type: "string", minLength: 2, maxLength: 40 },
        sinGps: { type: "boolean" },
        conGps: { type: "boolean" },
        alerta: { type: "boolean" },
        enRuta: { type: "boolean" },
        ids: { type: "array", items: { type: "string" } },
        workingSetOnly: { type: "boolean" },
        limit: { type: "integer", minimum: 1, maximum: 50 },
      },
      additionalProperties: false,
    },
    resultSchema: { type: "object" },
    requiredPermissions: ["desk:read"],
    timeoutMs: 10000,
    readOnly: true,
    async execute(args, ctx) {
      const enabled = isTrackingExpressEnabled();
      const limit = args.limit ?? 20;
      let rows = await towerRows(ctx);
      if (args.workingSetOnly) {
        const ids = new Set(workingIds(ctx));
        rows = rows.filter((r) => ids.has(r.id) || ids.has(String(r.tripId)));
      }
      if (Array.isArray(args.ids) && args.ids.length) {
        const want = new Set(args.ids.map(String));
        rows = rows.filter((r) => want.has(r.id) || want.has(String(r.tripId)) || want.has(String(r.codigo)));
      }
      if (args.status) {
        const st = String(args.status).toUpperCase();
        rows = rows.filter((r) => String(r.status).toUpperCase() === st);
      }
      if (args.sinGps === true) rows = rows.filter((r) => !r.hasGps);
      if (args.conGps === true) rows = rows.filter((r) => r.hasGps);
      if (args.alerta === true) rows = rows.filter((r) => r.tone === "red");
      if (args.enRuta === true) rows = rows.filter((r) => r.tone === "green");
      if (args.q) {
        const q = norm(args.q);
        rows = rows.filter((r) =>
          norm(
            [r.codigo, r.chofer, r.tractor, r.cliente, r.origen, r.destino, r.status, r.tripId]
              .filter(Boolean)
              .join(" "),
          ).includes(q),
        );
      }
      const totalMatched = rows.length;
      const items = rows.slice(0, limit);
      const refs = compactEntityRefs(items, (r) => ({
        id: r.id,
        codigo: r.codigo,
        chofer: r.chofer,
        status: r.status,
        hasGps: r.hasGps,
      }));
      return {
        today: todayKey(),
        timezone: TZ,
        enabled,
        count: items.length,
        totalMatched,
        items,
        entityType: "tracking",
        entityIds: refs.map((r) => r.id),
        refs,
        dataSource: "real",
      };
    },
  });
}
