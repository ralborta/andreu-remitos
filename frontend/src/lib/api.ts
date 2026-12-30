import type { PlanillaTsbResponse, PlanillaFormato } from "./planilla-types";
import type { TenantSlug } from "./tenants";
import type { RemitoRow } from "./types";
import type { Conversacion, ConversacionListItem } from "./conversaciones-types";
import type { Chofer, Distancia, Localidad, Unidad } from "./parametros-types";
import type { RolUsuario, SessionUser } from "./auth-types";
import type { MonitorStatus, MonitorWhatsappQr } from "./monitor-types";

const PLACEHOLDER_RE =
  /CAMBIAR|url-publica|tu-api|ejemplo|placeholder|localhost:3001/i;

function isUsableApiUrl(url: string | undefined): url is string {
  if (!url?.startsWith("http")) return false;
  if (PLACEHOLDER_RE.test(url)) return false;
  return true;
}

/** En el navegador siempre same-origin (/backend) para evitar CORS en errores del proxy. */
export function apiBase() {
  if (typeof window !== "undefined") return "/backend";
  const internal = process.env.API_INTERNAL_URL;
  if (internal) return internal.replace(/\/$/, "");
  const pub = process.env.NEXT_PUBLIC_API_URL;
  if (isUsableApiUrl(pub)) return pub.replace(/\/$/, "");
  return "http://localhost:3001";
}

export function apiBaseLabel() {
  return apiBase();
}

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  const hasBody = init?.body != null && init.body !== "";
  try {
    res = await fetch(`${apiBase()}${path}`, {
      ...init,
      credentials: "include",
      headers: {
        ...(hasBody && !(init.body instanceof FormData)
          ? { "Content-Type": "application/json" }
          : {}),
        ...init?.headers,
      },
      cache: "no-store",
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Error de red";
    throw new Error(
      msg === "Failed to fetch"
        ? "No se pudo contactar la API. Revisá conexión o que el servicio esté en línea."
        : msg,
    );
  }
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    const detail = (err as { error?: string; message?: string }).error ?? (err as { message?: string }).message;
    throw new Error(detail || `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export function imagenUrl(id: string) {
  return `${apiBase()}/api/remitos/${id}/imagen`;
}

export function listRemitos(params?: {
  tenant?: string;
  estado?: string;
  pendientes?: boolean;
  desde?: string;
  hasta?: string;
  limit?: number;
}) {
  const q = new URLSearchParams();
  if (params?.tenant) q.set("tenant", params.tenant);
  if (params?.estado) q.set("estado", params.estado);
  if (params?.pendientes) q.set("pendientes", "true");
  if (params?.desde) q.set("desde", params.desde);
  if (params?.hasta) q.set("hasta", params.hasta);
  if (params?.limit) q.set("limit", String(params.limit));
  const qs = q.toString();
  return api<RemitoRow[]>(`/api/remitos${qs ? `?${qs}` : ""}`);
}

export function getRemito(id: string) {
  return api<RemitoRow>(`/api/remitos/${id}`);
}

export function patchRemitoCampos(id: string, body: Record<string, unknown>) {
  return api<RemitoRow>(`/api/remitos/${id}/campos`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export type ProcesarRemitosResult = {
  procesados: { id: string; nro: string; tenant: string; estado: string }[];
  errores: { id: string; nro?: string; motivos: string[] }[];
  total: number;
};

export function procesarRemitos(ids: string[], tenant?: string) {
  return api<ProcesarRemitosResult>("/api/remitos/procesar", {
    method: "POST",
    body: JSON.stringify({ ids, tenant }),
  });
}

export function patchRemitoTenant(id: string, tenant: string) {
  return api<RemitoRow>(`/api/remitos/${id}/tenant`, {
    method: "PATCH",
    body: JSON.stringify({ tenant }),
  });
}

export function deleteRemito(id: string) {
  return api<{ id: string; eliminado: boolean }>(`/api/remitos/${id}`, { method: "DELETE" });
}

export async function ingestRemito(file: File, tenant: string, telefono?: string) {
  const fd = new FormData();
  fd.append("tenant", tenant);
  fd.append("file", file);
  if (telefono) fd.append("telefono", telefono);
  return api<RemitoRow & { lectura?: unknown }>("/api/remitos/ingest", {
    method: "POST",
    body: fd,
  });
}

export function healthCheck() {
  return api<{ ok: boolean; service: string }>("/health");
}

export function fetchMonitorStatus() {
  return api<MonitorStatus>("/api/monitor/status");
}

export function fetchMonitorWhatsappQr() {
  return api<MonitorWhatsappQr>("/api/monitor/whatsapp/qr");
}

export function listConversaciones(params?: { tenant?: string; limit?: number }) {
  const q = new URLSearchParams();
  if (params?.tenant) q.set("tenant", params.tenant);
  if (params?.limit) q.set("limit", String(params.limit));
  const qs = q.toString();
  return api<ConversacionListItem[]>(`/api/conversaciones${qs ? `?${qs}` : ""}`);
}

export function getConversacion(
  telefono: string,
  params?: { mensajesLimit?: number },
) {
  const q = new URLSearchParams();
  if (params?.mensajesLimit) q.set("mensajes_limit", String(params.mensajesLimit));
  const qs = q.toString();
  return api<Conversacion>(
    `/api/conversaciones/${telefono}${qs ? `?${qs}` : ""}`,
  );
}

export function enviarMensajeConversacion(
  telefono: string,
  body: { texto: string; nota_interna?: boolean },
) {
  return api<{ ok: boolean; sent: boolean; conversacion: Conversacion }>(
    `/api/conversaciones/${telefono}/mensajes`,
    { method: "POST", body: JSON.stringify(body) },
  );
}

/** Aviso "escribiendo…" al chofer en WhatsApp (fire-and-forget). */
export function enviarTypingConversacion(telefono: string) {
  void fetch(`${apiBase()}/api/conversaciones/${telefono}/typing`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: "{}",
  }).catch(() => {});
}

export function setBotPausado(telefono: string, pausado: boolean) {
  return api<Conversacion>(`/api/conversaciones/${telefono}/bot-pausado`, {
    method: "PATCH",
    body: JSON.stringify({ pausado }),
  });
}

export function listUsuarios() {
  return api<{ users: SessionUser[] }>("/api/auth/users");
}

export function createUsuario(body: {
  username: string;
  password: string;
  nombre?: string;
  rol?: RolUsuario;
}) {
  return api<{ user: SessionUser }>("/api/auth/users", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function patchUsuario(
  id: string,
  body: { rol?: RolUsuario; nombre?: string; activo?: boolean },
) {
  return api<{ user: SessionUser }>(`/api/auth/users/${id}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

function qParametros(tenant?: string, extra?: Record<string, string>) {
  const q = new URLSearchParams();
  if (tenant) q.set("tenant", tenant);
  if (extra) for (const [k, v] of Object.entries(extra)) if (v) q.set(k, v);
  const qs = q.toString();
  return qs ? `?${qs}` : "";
}

export function listChoferes(tenant?: string) {
  return api<Chofer[]>(`/api/parametros/choferes${qParametros(tenant)}`);
}

export function createChofer(body: Omit<Chofer, "id" | "created_at" | "updated_at">) {
  return api<Chofer>("/api/parametros/choferes", { method: "POST", body: JSON.stringify(body) });
}

export function updateChofer(id: string, body: Partial<Chofer>) {
  return api<Chofer>(`/api/parametros/choferes/${id}`, { method: "PATCH", body: JSON.stringify(body) });
}

export function deleteChofer(id: string) {
  return api<{ ok: boolean }>(`/api/parametros/choferes/${id}`, { method: "DELETE" });
}

export function listUnidades(tenant?: string, tipo?: string) {
  return api<Unidad[]>(`/api/parametros/unidades${qParametros(tenant, tipo ? { tipo } : undefined)}`);
}

export function createUnidad(body: Omit<Unidad, "id" | "created_at" | "updated_at">) {
  return api<Unidad>("/api/parametros/unidades", { method: "POST", body: JSON.stringify(body) });
}

export function updateUnidad(id: string, body: Partial<Unidad>) {
  return api<Unidad>(`/api/parametros/unidades/${id}`, { method: "PATCH", body: JSON.stringify(body) });
}

export function deleteUnidad(id: string) {
  return api<{ ok: boolean }>(`/api/parametros/unidades/${id}`, { method: "DELETE" });
}

export function listLocalidades(tenant?: string) {
  return api<Localidad[]>(`/api/parametros/localidades${qParametros(tenant)}`);
}

export function createLocalidad(body: Omit<Localidad, "id" | "created_at" | "updated_at">) {
  return api<Localidad>("/api/parametros/localidades", { method: "POST", body: JSON.stringify(body) });
}

export function updateLocalidad(id: string, body: Partial<Localidad>) {
  return api<Localidad>(`/api/parametros/localidades/${id}`, { method: "PATCH", body: JSON.stringify(body) });
}

export function deleteLocalidad(id: string) {
  return api<{ ok: boolean }>(`/api/parametros/localidades/${id}`, { method: "DELETE" });
}

export function listDistancias(tenant?: string) {
  return api<Distancia[]>(`/api/parametros/distancias${qParametros(tenant)}`);
}

export function createDistancia(body: Omit<Distancia, "id" | "created_at" | "updated_at" | "origen_nombre" | "destino_nombre">) {
  return api<Distancia>("/api/parametros/distancias", { method: "POST", body: JSON.stringify(body) });
}

export function updateDistancia(id: string, body: Partial<Distancia>) {
  return api<Distancia>(`/api/parametros/distancias/${id}`, { method: "PATCH", body: JSON.stringify(body) });
}

export function deleteDistancia(id: string) {
  return api<{ ok: boolean }>(`/api/parametros/distancias/${id}`, { method: "DELETE" });
}

export function getPlanilla(
  tenant: TenantSlug,
  params?: {
    formato?: PlanillaFormato;
    tipoViaje?: string;
    desde?: string;
    hasta?: string;
    estados?: string;
    limit?: number;
  },
) {
  const q = new URLSearchParams();
  if (params?.formato) q.set("formato", params.formato);
  if (params?.tipoViaje) q.set("tipoViaje", params.tipoViaje);
  if (params?.desde) q.set("desde", params.desde);
  if (params?.hasta) q.set("hasta", params.hasta);
  if (params?.estados) q.set("estados", params.estados);
  if (params?.limit) q.set("limit", String(params.limit));
  const qs = q.toString();
  return api<PlanillaTsbResponse>(`/api/planillas/${tenant}${qs ? `?${qs}` : ""}`);
}

/** @deprecated use getPlanilla('tsb', ...) */
export function getPlanillaTsb(params?: Parameters<typeof getPlanilla>[1]) {
  return getPlanilla("tsb", params);
}

export function planillaExportUrl(
  tenant: TenantSlug,
  params?: {
    tipoViaje?: string;
    desde?: string;
    hasta?: string;
    formato?: PlanillaFormato;
  },
) {
  const q = new URLSearchParams();
  if (params?.tipoViaje) q.set("tipoViaje", params.tipoViaje);
  if (params?.desde) q.set("desde", params.desde);
  if (params?.hasta) q.set("hasta", params.hasta);
  if (params?.formato) q.set("formato", params.formato);
  const qs = q.toString();
  return `${apiBase()}/api/planillas/${tenant}/export${qs ? `?${qs}` : ""}`;
}

/** @deprecated use planillaExportUrl('tsb', ...) */
export function planillaTsbExportUrl(params?: Parameters<typeof planillaExportUrl>[1]) {
  return planillaExportUrl("tsb", params);
}

export interface GeocodeResult {
  formattedAddress: string;
  lat: number;
  lng: number;
  placeId: string | null;
  locationType?: string;
  partial?: boolean;
  inputRaw?: string;
  mode?: string;
}

export interface AutocompleteSuggestion {
  placeId: string;
  description: string;
  mainText: string;
  secondaryText: string;
}

export function autocompleteDestino(input: string) {
  const q = encodeURIComponent(input.trim());
  if (!q) return Promise.resolve([] as AutocompleteSuggestion[]);
  return api<AutocompleteSuggestion[]>(`/api/destinos/autocomplete?input=${q}`);
}

export function geocodeDestino(body: {
  query: string;
  mode: "direccion" | "coordenadas";
  placeId?: string;
}) {
  return api<GeocodeResult>("/api/destinos/geocode", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export interface DestinoValidacion {
  id: string;
  estado: string;
  cliente: string | null;
  telefonoCliente: string;
  telefonoChofer: string | null;
  formattedAddress: string;
  lat: number;
  lng: number;
  partial?: boolean;
  correccion?: string;
  ultimaRespuestaCliente?: string | null;
  historial: string[];
  whatsappSent?: boolean;
  mensajeCliente?: string;
  createdAt?: string;
  updatedAt?: string;
}

export function validarDestino(body: {
  query: string;
  mode: "direccion" | "coordenadas";
  placeId?: string;
  cliente?: string;
  telefonoCliente: string;
  telefonoChofer?: string;
}) {
  return api<DestinoValidacion>("/api/destinos/validar", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function getDestino(id: string) {
  return api<DestinoValidacion>(`/api/destinos/${id}`);
}

export function listDestinos(params?: { limit?: number; estado?: string }) {
  const q = new URLSearchParams();
  if (params?.limit) q.set("limit", String(params.limit));
  if (params?.estado) q.set("estado", params.estado);
  const qs = q.toString();
  return api<DestinoValidacion[]>(`/api/destinos${qs ? `?${qs}` : ""}`);
}

export type ViajeEstado =
  | "solicitado"
  | "confirmado"
  | "asignado"
  | "en_curso"
  | "entregado"
  | "cerrado"
  | "cancelado";

export interface Viaje {
  id: string;
  codigo: string;
  estado: ViajeEstado;
  estadoLabel: string;
  tenant: "tsb" | "beraldi" | "corina" | "mye" | null;
  cliente: string;
  origen: string;
  destino: string;
  carga: string | null;
  fecha: string | null;
  chofer: string | null;
  telefonoChofer: string | null;
  tractor: string | null;
  semi: string | null;
  notas: string | null;
  remitoIds: string[];
  destinoValidacionId: string | null;
  tmsId: string | null;
  tmsSyncStatus: string;
  tmsSyncedAt: string | null;
  historial: string[];
  transiciones: ViajeEstado[];
  createdAt?: string;
  updatedAt?: string;
}

export function listViajes(params?: { limit?: number; estado?: string; tenant?: string }) {
  const q = new URLSearchParams();
  if (params?.limit) q.set("limit", String(params.limit));
  if (params?.estado) q.set("estado", params.estado);
  if (params?.tenant) q.set("tenant", params.tenant);
  const qs = q.toString();
  return api<Viaje[]>(`/api/viajes${qs ? `?${qs}` : ""}`);
}

export function createViaje(body: {
  cliente: string;
  origen: string;
  destino: string;
  carga?: string;
  fecha?: string;
  tenant?: string;
  chofer?: string;
  telefonoChofer?: string;
  tractor?: string;
  semi?: string;
  notas?: string;
}) {
  return api<Viaje>("/api/viajes", { method: "POST", body: JSON.stringify(body) });
}

export function patchViaje(
  id: string,
  body: Partial<{
    cliente: string;
    origen: string;
    destino: string;
    carga: string | null;
    fecha: string | null;
    tenant: string | null;
    chofer: string | null;
    telefonoChofer: string | null;
    tractor: string | null;
    semi: string | null;
    notas: string | null;
  }>,
) {
  return api<Viaje>(`/api/viajes/${id}`, { method: "PATCH", body: JSON.stringify(body) });
}

export function cambiarEstadoViaje(id: string, estado: ViajeEstado) {
  return api<Viaje>(`/api/viajes/${id}/estado`, {
    method: "POST",
    body: JSON.stringify({ estado }),
  });
}

export function deleteViaje(id: string) {
  return api<{ ok: boolean }>(`/api/viajes/${id}`, { method: "DELETE" });
}

export type GastoRendicionEstado =
  | "borrador"
  | "pendiente_aprobacion"
  | "aprobado"
  | "rechazado";

export interface GastoRendicion {
  id: string;
  codigo: string;
  estado: GastoRendicionEstado;
  estadoLabel: string;
  categoria: string;
  categoriaLabel: string;
  monto: number | null;
  montoLabel: string;
  moneda: string;
  /** Ticket original (ej. CLP). */
  monedaOrigen?: string | null;
  montoOrigen?: number | null;
  montoOrigenLabel?: string | null;
  /** 1 CLP = tcClpArs ARS */
  tcClpArs?: number | null;
  tcFecha?: string | null;
  tcFuente?: string | null;
  proveedor: string | null;
  fechaComprobante: string | null;
  descripcion: string | null;
  viajeRef: string | null;
  nroViajeDelfos?: string | null;
  viajeDocumento?: string | null;
  remitoRef?: string | null;
  remitoId?: string | null;
  patente?: string | null;
  puntoVenta?: string | null;
  nroT?: string | null;
  nroCorrelativo?: string | null;
  ivaPct?: number | null;
  rae?: boolean;
  montoRae?: number | null;
  cuitProveedor?: string | null;
  telefono: string | null;
  choferNombre: string | null;
  origenCarga?: "chofer" | "administracion" | string | null;
  cargadoPorNombre?: string | null;
  cargadoPorTelefono?: string | null;
  imagenUrl: string | null;
  notaChofer: string | null;
  textoOcr?: string | null;
  notaAprobacion: string | null;
  aprobadoPor: string | null;
  historial: string[];
  sapDocentry?: string | number | null;
  sapDocnum?: string | number | null;
  sapCompany?: string | null;
  /** En el SAP real (no TEST). */
  sapImportado?: boolean;
  sapTest?: boolean;
  posiblesDuplicados?: string[];
  sapImportadoAt?: string | null;
  sapImportadoPor?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface RendicionRules {
  productId: string;
  requireNroViajeDelfosOnApprove: boolean;
  suggestViajeFromRemitos: boolean;
  hojaRutaEnabled?: boolean;
  labelNroViaje: string;
  hintNroViaje: string;
}

export interface RendicionMeta {
  categorias: { id: string; label: string }[];
  estados: { id: string; label: string }[];
  nota?: string;
  rules: RendicionRules;
}

export interface SugerenciaViajeRemito {
  tipo?: "remito" | "hoja_ruta" | string;
  remitoId: string;
  nroRemito: string | null;
  patente: string | null;
  fecha: string | null;
  choferNombre: string | null;
  tenant: string | null;
  viajeDocumento: string | null;
  nroViajeDelfos?: string | null;
  anticipoMonto?: number | null;
  createdAt: string | null;
  score?: number;
}

export interface ResumenRendicion {
  total: number;
  pendientes: number;
  aprobados: number;
  rechazados: number;
  en_sap?: number;
  aprobados_sin_sap?: number;
  posibles_duplicados?: number;
  monto_pendiente: number;
  monto_aprobado: number;
}

export interface ViajeAnticipoRendicion {
  nroViajeDelfos: string;
  choferNombre: string | null;
  telefono: string | null;
  patente: string | null;
  hojaId: string | null;
  hojaCodigo: string | null;
  anticipoMonto: number;
  anticipoLabel: string;
  cantidadGastos: number;
  cantidadPendientes: number;
  cantidadAprobados: number;
  cantidadRechazados: number;
  montoPendiente: number;
  montoPendienteLabel: string;
  montoAprobado: number;
  montoAprobadoLabel: string;
  montoRendido: number;
  montoRendidoLabel: string;
  saldoVsAprobado: number;
  saldoVsAprobadoLabel: string;
  saldoVsRendido: number;
  saldoVsRendidoLabel: string;
  cerrado?: boolean;
  puedeCerrar?: boolean;
}

export function metaRendicion() {
  return api<RendicionMeta>("/api/rendicion/meta");
}

export function listViajesAnticipoRendicion(params?: { limit?: number }) {
  const q = new URLSearchParams();
  if (params?.limit) q.set("limit", String(params.limit));
  const qs = q.toString();
  return api<ViajeAnticipoRendicion[]>(
    `/api/rendicion/por-viaje${qs ? `?${qs}` : ""}`,
  );
}

export function sugerenciasViajeRendicion(params: {
  telefono?: string | null;
  fecha?: string | null;
  limit?: number;
}) {
  const q = new URLSearchParams();
  if (params.telefono) q.set("telefono", params.telefono);
  if (params.fecha) q.set("fecha", params.fecha);
  if (params.limit) q.set("limit", String(params.limit));
  const qs = q.toString();
  return api<{ sugerencias: SugerenciaViajeRemito[]; nota: string }>(
    `/api/rendicion/sugerencias-viaje${qs ? `?${qs}` : ""}`,
  );
}

export function listGastosRendicion(params?: {
  limit?: number;
  estado?: string;
  telefono?: string;
  q?: string;
  desde?: string;
  hasta?: string;
  sap?: "si" | "no";
  duplicados?: "si";
}) {
  const q = new URLSearchParams();
  if (params?.limit) q.set("limit", String(params.limit));
  if (params?.estado) q.set("estado", params.estado);
  if (params?.telefono) q.set("telefono", params.telefono);
  if (params?.q) q.set("q", params.q);
  if (params?.desde) q.set("desde", params.desde);
  if (params?.hasta) q.set("hasta", params.hasta);
  if (params?.sap) q.set("sap", params.sap);
  if (params?.duplicados) q.set("duplicados", params.duplicados);
  const qs = q.toString();
  return api<GastoRendicion[]>(`/api/rendicion${qs ? `?${qs}` : ""}`);
}

/** Descarga Excel de rendiciones (mesa u ERP). Respeta filtros actuales. */
export function rendicionExportUrl(params?: {
  formato?: "mesa" | "erp";
  estado?: string;
  q?: string;
  desde?: string;
  hasta?: string;
  limit?: number;
  sap?: "si" | "no";
  duplicados?: "si";
}) {
  const q = new URLSearchParams();
  if (params?.formato) q.set("formato", params.formato);
  if (params?.estado) q.set("estado", params.estado);
  if (params?.q) q.set("q", params.q);
  if (params?.desde) q.set("desde", params.desde);
  if (params?.hasta) q.set("hasta", params.hasta);
  if (params?.limit) q.set("limit", String(params.limit));
  if (params?.sap) q.set("sap", params.sap);
  if (params?.duplicados) q.set("duplicados", params.duplicados);
  const qs = q.toString();
  // Same-origin obligatorio (cookie de sesión del front).
  return `/backend/api/rendicion/export${qs ? `?${qs}` : ""}`;
}

/** Descarga autenticada de un export (evita navegación directa al API sin cookie). */
export async function downloadAuthenticatedFile(url: string, fallbackName: string) {
  const res = await fetch(url, { credentials: "include", cache: "no-store" });
  if (!res.ok) {
    let msg = `Error al descargar (${res.status})`;
    try {
      const data = (await res.json()) as { error?: string; message?: string };
      msg = data.error || data.message || msg;
    } catch {
      /* ignore */
    }
    throw new Error(msg);
  }
  const blob = await res.blob();
  const cd = res.headers.get("Content-Disposition") || "";
  const match = cd.match(/filename\*?=(?:UTF-8''|")?([^\";]+)"?/i);
  const name = match?.[1] ? decodeURIComponent(match[1]) : fallbackName;
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = objectUrl;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(objectUrl);
}

/** Preview asiento SAP (cuenta chofer + concepto). No postea. */
export function enviarRendicionErp(body?: {
  estado?: string;
  q?: string;
  desde?: string;
  hasta?: string;
  limit?: number;
  confirmar?: boolean;
}) {
  return api<{
    ok: boolean;
    modo: string;
    mensaje: string;
    jobId: string;
    enviados: number;
    listos?: number;
    erroresCount?: number;
    montoTotal: number;
    preview: Array<Record<string, unknown>>;
    generadoEn: string;
  }>("/api/rendicion/enviar-erp", {
    method: "POST",
    body: JSON.stringify(body ?? {}),
  });
}

export function periodoRendicion() {
  return api<{
    actual: { id: string; desde: string; hasta: string } | null;
    cerrados: Array<{
      id: string;
      desde: string;
      hasta: string;
      cerrado_por?: string | null;
      cerrado_at?: string;
    }>;
    puedeCerrar: boolean;
  }>("/api/rendicion/periodo");
}

export function enviarLiquidacionChofer(nroViajeDelfos: string) {
  return api<{ ok: boolean; nroViaje: string; telefono: string; enviados: number }>(
    "/api/rendicion/enviar-liquidacion",
    { method: "POST", body: JSON.stringify({ nro_viaje_delfos: nroViajeDelfos }) },
  );
}

export function cerrarPeriodoRendicion(body?: { id?: string; desde?: string; hasta?: string }) {
  return api<{ ok: boolean; periodo: { id: string; desde: string; hasta: string } }>(
    "/api/rendicion/periodo/cerrar",
    { method: "POST", body: JSON.stringify(body ?? {}) },
  );
}

export function cerrarViajeRendicion(nroViajeDelfos: string) {
  return api<{ ok: boolean; viaje: { nro_viaje: string } }>(
    "/api/rendicion/periodo/cerrar-viaje",
    { method: "POST", body: JSON.stringify({ nro_viaje: nroViajeDelfos }) },
  );
}

export function resumenRendicion() {
  return api<ResumenRendicion>("/api/rendicion/resumen");
}

export function aplicarTcLoteRendicion(ids: string[], tc: number, editadoPor?: string) {
  return api<{
    ok: boolean;
    tc: number;
    aplicados: number;
    omitidosCount: number;
    listos: GastoRendicion[];
    omitidos: Array<{ id: string; codigo?: string; error: string }>;
  }>("/api/rendicion/tc-lote", {
    method: "POST",
    body: JSON.stringify({ ids, tc_clp_ars: tc, editado_por: editadoPor }),
  });
}

export function decidirGastosRendicionLote(ids: string[]) {
  return api<{
    aprobados: GastoRendicion[];
    errores: Array<{ id: string; error: string }>;
    aprobadosCount: number;
    erroresCount: number;
  }>("/api/rendicion/decidir-lote", {
    method: "POST",
    body: JSON.stringify({ ids }),
  });
}

/** Marca (o desmarca) En SAP los gastos elegidos. */
export function marcarGastosSapRendicion(ids: string[], enSap = true) {
  return api<{ ok: boolean; marcadosCount: number; omitidos: string[] }>(
    "/api/rendicion/marcar-sap",
    { method: "POST", body: JSON.stringify({ ids, en_sap: enSap }) },
  );
}

export function decidirGastoRendicion(
  id: string,
  body: {
    estado: "aprobado" | "rechazado";
    nota?: string;
    aprobado_por?: string;
    nro_viaje_delfos?: string;
    remito_ref?: string;
  },
) {
  return api<GastoRendicion>(`/api/rendicion/${id}/decidir`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function patchGastoRendicion(
  id: string,
  body: {
    nro_viaje_delfos?: string | null;
    remito_ref?: string | null;
    remito_id?: string | null;
    viaje_ref?: string | null;
    monto?: number | null;
    monto_origen?: number | null;
    tc_clp_ars?: number | null;
    tc_fecha?: string | null;
    tc_fuente?: string | null;
    moneda_origen?: string | null;
    editado_por?: string | null;
  },
) {
  return api<GastoRendicion>(`/api/rendicion/${id}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export interface CotizacionClp {
  moneda: string;
  quote: string;
  valor: number;
  compra?: number;
  venta?: number;
  fecha: string | null;
  fuente: string;
  label: string;
}

export function cotizacionClpRendicion(force = false) {
  return api<CotizacionClp>(
    `/api/rendicion/cotizacion/clp${force ? "?force=1" : ""}`,
  );
}

