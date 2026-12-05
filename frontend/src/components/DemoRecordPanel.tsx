"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { X } from "lucide-react";
import { Card, SectionTitle, Pill, CritBadge } from "./ui";
import { DataTable, type Column } from "./DataTable";

function estadoPill(estado: string) {
  const map: Record<string, string> = {
    Validado: "#22c55e",
    Leído: "#38bdf8",
    "En revisión": "#f59e0b",
    Pendiente: "#a79fc9",
    Aprobada: "#22c55e",
    Liquidada: "#a78bfa",
    "En aprobación": "#f59e0b",
    Borrador: "#a79fc9",
    Resuelto: "#22c55e",
    Resuelta: "#22c55e",
    "En proceso": "#38bdf8",
    "En gestión": "#38bdf8",
    Escalado: "#f59e0b",
    Nuevo: "#d946ef",
    Abierta: "#ef4444",
    "En horario": "#22c55e",
    "Demora leve": "#f59e0b",
    Demora: "#ef4444",
    Adelantado: "#38bdf8",
  };
  return <Pill color={map[estado] ?? "#a79fc9"}>{estado}</Pill>;
}

export type DemoField = { label: string; value: string };

function DetailDrawer({
  title,
  fields,
  href,
  hrefLabel,
  onClose,
}: {
  title: string;
  fields: DemoField[];
  href?: string;
  hrefLabel?: string;
  onClose: () => void;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    panelRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [title]);

  return (
    <div
      ref={panelRef}
      className="mt-4 rounded-xl border border-[var(--violet)]/40 bg-[var(--violet)]/8 p-4"
    >
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-faint)]">
            Detalle
          </p>
          <p className="mt-0.5 font-semibold text-white">{title}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1.5 text-[var(--text-faint)] hover:bg-white/10 hover:text-white"
          aria-label="Cerrar detalle"
        >
          <X size={16} />
        </button>
      </div>
      <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {fields.map((f) => (
          <div key={f.label}>
            <dt className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-faint)]">
              {f.label}
            </dt>
            <dd className="text-sm text-[var(--text)]">{f.value}</dd>
          </div>
        ))}
      </dl>
      {href && hrefLabel && (
        <Link
          href={href}
          className="mt-3 inline-flex text-xs font-medium text-[var(--violet-2)] hover:underline"
        >
          {hrefLabel}
        </Link>
      )}
    </div>
  );
}

type IncidenciaRow = {
  id: string;
  viaje: string;
  tipo: string;
  criticidad: string;
  causa: string;
  estado: string;
  hora: string;
  chofer?: string;
};

export function IncidenciasTable({ rows }: { rows: IncidenciaRow[] }) {
  const [selected, setSelected] = useState<IncidenciaRow | null>(null);
  const cols: Column<IncidenciaRow>[] = [
    { key: "id", header: "Incidencia", render: (r) => <span className="font-medium text-white">{r.id}</span> },
    { key: "viaje", header: "Viaje", className: "text-[var(--text-dim)]" },
    { key: "tipo", header: "Tipo", className: "text-[var(--text-dim)]" },
    { key: "criticidad", header: "Criticidad", render: (r) => <CritBadge level={r.criticidad} /> },
    { key: "causa", header: "Causa declarada", className: "text-[var(--text-dim)] max-w-[280px]" },
    { key: "estado", header: "Estado", render: (r) => estadoPill(r.estado) },
    { key: "hora", header: "Hora", className: "tabular text-[var(--text-dim)]" },
  ];
  return (
    <Card>
      <SectionTitle>Incidencias del día</SectionTitle>
      <p className="mb-2 text-xs text-[var(--text-faint)]">Tocá una fila para ver el detalle</p>
      <DataTable
        columns={cols}
        rows={rows}
        minWidth={900}
        onRowClick={setSelected}
        rowClassName={(r) => (selected?.id === r.id ? "bg-[var(--violet)]/12" : "")}
      />
      {selected && (
        <DetailDrawer
          title={selected.id}
          fields={[
            { label: "Viaje", value: selected.viaje },
            { label: "Chofer", value: selected.chofer || "—" },
            { label: "Tipo", value: selected.tipo },
            { label: "Criticidad", value: selected.criticidad },
            { label: "Estado", value: selected.estado },
            { label: "Hora", value: selected.hora },
            { label: "Causa", value: selected.causa },
          ]}
          href={`/agentes/viajes?viaje=${encodeURIComponent(selected.viaje)}`}
          hrefLabel={`Ver viaje ${selected.viaje}`}
          onClose={() => setSelected(null)}
        />
      )}
    </Card>
  );
}

type ReclamoRow = {
  id: string;
  cliente: string;
  viaje: string;
  motivo: string;
  canal: string;
  criticidad: string;
  estado: string;
  sla: string;
  abierto?: string;
};

export function ReclamosTable({ rows }: { rows: ReclamoRow[] }) {
  const [selected, setSelected] = useState<ReclamoRow | null>(null);
  const cols: Column<ReclamoRow>[] = [
    { key: "id", header: "Reclamo", render: (r) => <span className="font-medium text-white">{r.id}</span> },
    { key: "cliente", header: "Cliente", className: "text-[var(--text-dim)]" },
    { key: "viaje", header: "Viaje", className: "text-[var(--text-dim)]" },
    { key: "motivo", header: "Motivo", className: "text-[var(--text-dim)]" },
    {
      key: "canal",
      header: "Canal",
      render: (r) => (
        <Pill
          color={r.canal === "WhatsApp" ? "#25d366" : r.canal === "Email" ? "#38bdf8" : "#a78bfa"}
        >
          {r.canal}
        </Pill>
      ),
    },
    { key: "criticidad", header: "Criticidad", render: (r) => <CritBadge level={r.criticidad} /> },
    { key: "estado", header: "Estado", render: (r) => estadoPill(r.estado) },
    {
      key: "sla",
      header: "SLA",
      render: (r) => (
        <span className={r.sla === "Por vencer" ? "text-[var(--amber)]" : "text-[var(--text-dim)]"}>
          {r.sla}
        </span>
      ),
    },
  ];
  return (
    <Card>
      <SectionTitle>Reclamos en gestión</SectionTitle>
      <p className="mb-2 text-xs text-[var(--text-faint)]">Tocá una fila para ver el detalle</p>
      <DataTable
        columns={cols}
        rows={rows}
        minWidth={920}
        onRowClick={setSelected}
        rowClassName={(r) => (selected?.id === r.id ? "bg-[var(--violet)]/12" : "")}
      />
      {selected && (
        <DetailDrawer
          title={selected.id}
          fields={[
            { label: "Cliente", value: selected.cliente },
            { label: "Viaje", value: selected.viaje },
            { label: "Motivo", value: selected.motivo },
            { label: "Canal", value: selected.canal },
            { label: "Criticidad", value: selected.criticidad },
            { label: "Estado", value: selected.estado },
            { label: "SLA", value: selected.sla },
            { label: "Abierto", value: selected.abierto || "—" },
          ]}
          href={`/agentes/viajes?viaje=${encodeURIComponent(selected.viaje)}`}
          hrefLabel={`Ver viaje ${selected.viaje}`}
          onClose={() => setSelected(null)}
        />
      )}
    </Card>
  );
}

type EtaRow = {
  viaje: string;
  cliente: string;
  destino: string;
  eta: string;
  ventana: string;
  estado: string;
  notificado: boolean;
};

export function EtasTable({ rows }: { rows: EtaRow[] }) {
  const [selected, setSelected] = useState<EtaRow | null>(null);
  const cols: Column<EtaRow>[] = [
    { key: "viaje", header: "Viaje", render: (r) => <span className="font-medium text-white">{r.viaje}</span> },
    { key: "cliente", header: "Cliente", className: "text-[var(--text-dim)]" },
    { key: "destino", header: "Destino", className: "text-[var(--text-dim)]" },
    { key: "eta", header: "ETA", className: "tabular text-white" },
    { key: "ventana", header: "Ventana", className: "tabular text-[var(--text-dim)]" },
    { key: "estado", header: "Estado", render: (r) => estadoPill(r.estado) },
    {
      key: "notificado",
      header: "Notificado",
      render: (r) =>
        r.notificado ? <Pill color="#22c55e">Sí</Pill> : <Pill color="#a79fc9">Pendiente</Pill>,
    },
  ];
  return (
    <Card>
      <SectionTitle>Próximas llegadas</SectionTitle>
      <p className="mb-2 text-xs text-[var(--text-faint)]">Tocá una fila para ver el detalle</p>
      <DataTable
        columns={cols}
        rows={rows}
        minWidth={840}
        onRowClick={setSelected}
        rowClassName={(r) => (selected?.viaje === r.viaje ? "bg-[var(--violet)]/12" : "")}
      />
      {selected && (
        <DetailDrawer
          title={selected.viaje}
          fields={[
            { label: "Cliente", value: selected.cliente },
            { label: "Destino", value: selected.destino },
            { label: "ETA", value: selected.eta },
            { label: "Ventana", value: selected.ventana },
            { label: "Estado", value: selected.estado },
            { label: "Notificado", value: selected.notificado ? "Sí" : "Pendiente" },
          ]}
          href={`/agentes/viajes?viaje=${encodeURIComponent(selected.viaje)}`}
          hrefLabel={`Ver viaje ${selected.viaje}`}
          onClose={() => setSelected(null)}
        />
      )}
    </Card>
  );
}
