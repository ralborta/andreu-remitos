"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { RefreshCw, X } from "lucide-react";
import { listViajes, type Viaje } from "@/lib/api";
import {
  trips,
  TRIP_STATUS_COLOR,
  TRIP_STATUS_LABEL,
  type Trip,
  type TripStatus,
} from "@/lib/data";
import { Card, SectionTitle } from "./ui";
import { DataTable, type Column } from "./DataTable";

function mapEstadoViaje(estado: Viaje["estado"]): TripStatus {
  if (estado === "entregado") return "entregado";
  if (estado === "cerrado" || estado === "cancelado") return "cerrado";
  if (estado === "en_curso") return "en_curso";
  if (estado === "asignado" || estado === "confirmado") return "en_curso";
  return "pendiente";
}

function viajeToTrip(v: Viaje): Trip {
  return {
    id: v.codigo,
    cliente: v.cliente,
    origen: v.origen,
    destino: v.destino,
    chofer: v.chofer || "—",
    patente: v.tractor || "—",
    estado: mapEstadoViaje(v.estado),
    progreso: v.estado === "entregado" || v.estado === "cerrado" ? 100 : v.estado === "asignado" ? 15 : 5,
    eta: "—",
    carga: v.carga || "—",
    km: 0,
    x: 50,
    y: 50,
  };
}

function ViajesTableBody() {
  const searchParams = useSearchParams();
  const highlight = searchParams.get("viaje");
  const [apiRows, setApiRows] = useState<Viaje[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(highlight);

  const refrescar = useCallback(async () => {
    setLoading(true);
    try {
      const list = await listViajes({ limit: 20 });
      setApiRows(list);
    } catch {
      /* demo offline — se muestran datos estáticos */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refrescar();
    const t = setInterval(() => void refrescar(), 30_000);
    return () => clearInterval(t);
  }, [refrescar]);

  const rows = useMemo(() => {
    const apiTrips = apiRows.map(viajeToTrip);
    const codigosApi = new Set(apiTrips.map((t) => t.id));
    const demoRestantes = trips.filter((t) => !codigosApi.has(t.id));
    return [...apiTrips, ...demoRestantes];
  }, [apiRows]);

  useEffect(() => {
    if (highlight) setSelectedId(highlight);
  }, [highlight]);

  const selected = rows.find((t) => t.id === selectedId) ?? null;
  const detailRef = useRef<HTMLDivElement>(null);
  const scrolledForId = useRef<string | null>(null);
  const hasSelected = Boolean(selected);

  useEffect(() => {
    if (!selectedId) {
      scrolledForId.current = null;
      return;
    }
    if (!hasSelected) return;
    if (scrolledForId.current === selectedId) return;
    scrolledForId.current = selectedId;
    detailRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [selectedId, hasSelected]);

  const cols: Column<Trip>[] = [
    { key: "id", header: "Viaje", render: (t) => <span className="font-medium text-white">{t.id}</span> },
    { key: "cliente", header: "Cliente", className: "text-[var(--text-dim)]" },
    {
      key: "ruta",
      header: "Ruta",
      render: (t) => (
        <span className="text-[var(--text-dim)]">
          {t.origen} → {t.destino}
        </span>
      ),
    },
    { key: "carga", header: "Carga", className: "text-[var(--text-dim)]" },
    { key: "chofer", header: "Chofer", className: "text-[var(--text-dim)]" },
    { key: "patente", header: "Unidad", className: "text-[var(--text-dim)]" },
    {
      key: "estado",
      header: "Estado",
      render: (t) => (
        <span
          className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium"
          style={{ color: TRIP_STATUS_COLOR[t.estado], background: `${TRIP_STATUS_COLOR[t.estado]}1a` }}
        >
          <span className="h-1.5 w-1.5 rounded-full" style={{ background: TRIP_STATUS_COLOR[t.estado] }} />
          {TRIP_STATUS_LABEL[t.estado]}
        </span>
      ),
    },
  ];

  return (
    <Card>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <SectionTitle>Viajes coordinados</SectionTitle>
        <div className="flex items-center gap-2 text-xs text-[var(--text-faint)]">
          <span>Agente activo en background</span>
          <button
            type="button"
            onClick={() => void refrescar()}
            className="inline-flex items-center gap-1 hover:text-white"
            title="Actualizar"
          >
            <RefreshCw size={12} className={loading ? "animate-spin" : ""} />
          </button>
        </div>
      </div>
      <p className="mb-2 text-xs text-[var(--text-faint)]">Tocá una fila para ver el detalle del viaje</p>
      <DataTable
        columns={cols}
        rows={rows}
        minWidth={920}
        onRowClick={(t) => setSelectedId(t.id)}
        rowClassName={(t) => (t.id === selectedId ? "bg-[var(--violet)]/12" : "")}
      />
      {selected && (
        <div
          ref={detailRef}
          className="mt-4 rounded-xl border border-[var(--violet)]/40 bg-[var(--violet)]/8 p-4"
        >
          <div className="mb-3 flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-faint)]">
                Detalle del viaje
              </p>
              <p className="mt-0.5 font-semibold text-white">{selected.id}</p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedId(null)}
              className="rounded-lg p-1.5 text-[var(--text-faint)] hover:bg-white/10 hover:text-white"
              aria-label="Cerrar detalle"
            >
              <X size={16} />
            </button>
          </div>
          <dl className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <div>
              <dt className="text-[10px] font-semibold uppercase text-[var(--text-faint)]">Cliente</dt>
              <dd className="text-sm text-[var(--text)]">{selected.cliente}</dd>
            </div>
            <div>
              <dt className="text-[10px] font-semibold uppercase text-[var(--text-faint)]">Ruta</dt>
              <dd className="text-sm text-[var(--text)]">
                {selected.origen} → {selected.destino}
              </dd>
            </div>
            <div>
              <dt className="text-[10px] font-semibold uppercase text-[var(--text-faint)]">Chofer</dt>
              <dd className="text-sm text-[var(--text)]">{selected.chofer}</dd>
            </div>
            <div>
              <dt className="text-[10px] font-semibold uppercase text-[var(--text-faint)]">Unidad</dt>
              <dd className="text-sm text-[var(--text)]">{selected.patente}</dd>
            </div>
            <div>
              <dt className="text-[10px] font-semibold uppercase text-[var(--text-faint)]">Carga</dt>
              <dd className="text-sm text-[var(--text)]">{selected.carga}</dd>
            </div>
            <div>
              <dt className="text-[10px] font-semibold uppercase text-[var(--text-faint)]">Estado</dt>
              <dd className="text-sm text-[var(--text)]">{TRIP_STATUS_LABEL[selected.estado]}</dd>
            </div>
            <div>
              <dt className="text-[10px] font-semibold uppercase text-[var(--text-faint)]">Avance</dt>
              <dd className="text-sm text-[var(--text)]">{selected.progreso}%</dd>
            </div>
            <div>
              <dt className="text-[10px] font-semibold uppercase text-[var(--text-faint)]">ETA</dt>
              <dd className="text-sm text-[var(--text)]">{selected.eta}</dd>
            </div>
            <div>
              <dt className="text-[10px] font-semibold uppercase text-[var(--text-faint)]">Km</dt>
              <dd className="text-sm text-[var(--text)]">{selected.km || "—"}</dd>
            </div>
          </dl>
        </div>
      )}
    </Card>
  );
}

export function ViajesTable() {
  return (
    <Suspense fallback={<Card><p className="text-sm text-[var(--text-dim)]">Cargando viajes…</p></Card>}>
      <ViajesTableBody />
    </Suspense>
  );
}
