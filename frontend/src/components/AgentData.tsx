import Link from "next/link";
import { DestinosPanel } from "./DestinosPanel";
import { ViajesTable } from "./ViajesTable";
import { Card, SectionTitle } from "./ui";
import { RemitosPanel } from "./RemitosPanel";
import { RendicionPanel } from "./RendicionPanel";
import { IncidenciasTable, ReclamosTable, EtasTable } from "./DemoRecordPanel";
import { EtaLine, ViajesArea, SlaBars, IncidenciasDonut } from "./Charts";
import {
  incidencias,
  reclamos,
  etas,
  viajesPorDia,
  slaPorZona,
  incidenciasPorTipo,
} from "@/lib/data";

export function AgentData({ slug }: { slug: string }) {
  if (slug === "remitos") {
    return <RemitosPanel />;
  }

  if (slug === "viajes") {
    return <ViajesTable />;
  }

  if (slug === "destinos") {
    return <DestinosPanel />;
  }

  if (slug === "incidencias") {
    return <IncidenciasTable rows={incidencias} />;
  }

  if (slug === "rendicion") {
    return <RendicionPanel />;
  }

  if (slug === "eta") {
    return (
      <div className="space-y-6">
        <Card>
          <SectionTitle>Precisión de ETA (hoy)</SectionTitle>
          <EtaLine data={[
            { h: "06h", precision: 88 },
            { h: "08h", precision: 90 },
            { h: "10h", precision: 92 },
            { h: "12h", precision: 91 },
            { h: "14h", precision: 93 },
            { h: "16h", precision: 90 },
            { h: "18h", precision: 92 },
          ]} />
        </Card>
        <EtasTable rows={etas} />
      </div>
    );
  }

  if (slug === "reclamos") {
    return <ReclamosTable rows={reclamos} />;
  }

  if (slug === "analitica") {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card>
            <SectionTitle>Viajes y entregas (7 días)</SectionTitle>
            <ViajesArea data={viajesPorDia} />
          </Card>
          <Card>
            <SectionTitle>SLA por zona</SectionTitle>
            <SlaBars data={slaPorZona} />
          </Card>
        </div>
        <Card>
          <SectionTitle
            right={
              <Link href="/agentes/incidencias" className="text-xs font-medium text-[var(--violet-2)] hover:underline">
                Ver incidencias
              </Link>
            }
          >
            Incidencias por tipo
          </SectionTitle>
          <div className="mx-auto max-w-md">
            <IncidenciasDonut data={incidenciasPorTipo} />
          </div>
        </Card>
      </div>
    );
  }

  return null;
}
