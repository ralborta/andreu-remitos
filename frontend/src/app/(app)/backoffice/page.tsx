import Link from "next/link";
import { Database } from "lucide-react";
import { PageHeader, Card, SectionTitle, KpiCard } from "@/components/ui";
import { ViajesArea, SlaBars, IncidenciasDonut } from "@/components/Charts";
import { AgentData } from "@/components/AgentData";
import { AdminGate } from "@/components/AdminGate";
import { viajesPorDia, slaPorZona, incidenciasPorTipo } from "@/lib/data";

const categorias = [
  {
    titulo: "Estados de viaje",
    valor: "26",
    sub: "en gestión",
    href: "/agentes/viajes",
    chips: ["pendiente", "en curso", "detenido", "entregado", "cerrado"],
  },
  {
    titulo: "Documentación",
    valor: "412",
    sub: "remitos hoy",
    href: "/remitos",
    chips: ["recibidos", "legibilidad", "diferencias", "faltantes"],
  },
  {
    titulo: "Incidencias",
    valor: "52",
    sub: "eventos",
    href: "/agentes/incidencias",
    chips: ["paradas", "desvíos", "demoras", "criticidad", "causa"],
  },
  {
    titulo: "Rendición",
    valor: "486",
    sub: "del mes",
    href: "/agentes/rendicion",
    chips: ["gastos", "comprobantes", "aprobación", "liquidación"],
  },
  {
    titulo: "Experiencia",
    valor: "618",
    sub: "notificaciones",
    href: "/agentes/reclamos",
    chips: ["reclamos", "respuesta", "resolución"],
  },
  {
    titulo: "Performance",
    valor: "95,1%",
    sub: "SLA",
    href: "/agentes/analitica",
    chips: ["cumplimiento", "productividad", "alertas", "reportes"],
  },
];

export default function BackofficePage() {
  return (
    <AdminGate>
    <div className="space-y-6">
      <PageHeader
        title="Backoffice y métricas operativas"
        subtitle="Cada agente deja evidencia, estados y datos medibles para la operación"
        icon={<Database size={24} />}
      />

      {/* categorías */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {categorias.map((c) => (
          <Link key={c.titulo} href={c.href} className="panel panel-hover block p-4">
            <div className="flex items-baseline justify-between">
              <h3 className="font-semibold text-[var(--violet-2)]">{c.titulo}</h3>
              <span className="tabular font-[var(--font-display)] text-xl font-bold text-white">
                {c.valor}
                <span className="ml-1 text-xs font-normal text-[var(--text-faint)]">
                  {c.sub}
                </span>
              </span>
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {c.chips.map((chip) => (
                <span
                  key={chip}
                  className="rounded-md bg-white/5 px-2 py-0.5 text-xs text-[var(--text-dim)]"
                >
                  {chip}
                </span>
              ))}
            </div>
          </Link>
        ))}
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard label="Productividad operativa" value="+41%" trend="+41%" hint="vs. base manual" href="/agentes/analitica" />
        <KpiCard label="Carga manual evitada" value="-68%" trend="-68%" href="/agentes/analitica" />
        <KpiCard label="Tiempo de resolución" value="5,8 h" trend="-42%" href="/agentes/reclamos" />
        <KpiCard label="Cumplimiento documental" value="98,7%" trend="+4,6%" href="/remitos" />
      </div>

      {/* charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card>
          <SectionTitle>Viajes por día</SectionTitle>
          <ViajesArea data={viajesPorDia} />
        </Card>
        <Card>
          <SectionTitle>SLA por zona</SectionTitle>
          <SlaBars data={slaPorZona} />
        </Card>
        <Card>
          <SectionTitle>Incidencias por tipo</SectionTitle>
          <IncidenciasDonut data={incidenciasPorTipo} />
        </Card>
      </div>

      {/* tablas consolidadas */}
      <AgentData slug="viajes" />
      <AgentData slug="incidencias" />
      <AgentData slug="reclamos" />
    </div>
    </AdminGate>
  );
}
