"use client";

import { useRouter } from "next/navigation";
import {
  trips,
  TRIP_STATUS_COLOR,
  TRIP_STATUS_LABEL,
} from "@/lib/data";

export function DashboardViajesTable() {
  const router = useRouter();

  return (
    <div className="-mx-2 overflow-x-auto">
      <table className="w-full min-w-[760px] border-collapse text-sm">
        <thead>
          <tr className="text-left text-xs uppercase tracking-wider text-[var(--text-faint)]">
            <th className="px-3 py-2 font-medium">Viaje</th>
            <th className="px-3 py-2 font-medium">Cliente</th>
            <th className="px-3 py-2 font-medium">Ruta</th>
            <th className="px-3 py-2 font-medium">Chofer</th>
            <th className="px-3 py-2 font-medium">Estado</th>
            <th className="px-3 py-2 font-medium">Avance</th>
            <th className="px-3 py-2 font-medium">ETA</th>
          </tr>
        </thead>
        <tbody>
          {trips.map((t) => (
            <tr
              key={t.id}
              tabIndex={0}
              role="link"
              onClick={() => router.push(`/agentes/viajes?viaje=${encodeURIComponent(t.id)}`)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  router.push(`/agentes/viajes?viaje=${encodeURIComponent(t.id)}`);
                }
              }}
              className="cursor-pointer border-t border-[var(--border-soft)] transition-colors hover:bg-white/[0.03]"
            >
              <td className="px-3 py-3 font-medium text-white">{t.id}</td>
              <td className="px-3 py-3 text-[var(--text-dim)]">{t.cliente}</td>
              <td className="px-3 py-3 text-[var(--text-dim)]">
                {t.origen} → {t.destino}
              </td>
              <td className="px-3 py-3 text-[var(--text-dim)]">{t.chofer}</td>
              <td className="px-3 py-3">
                <span
                  className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium"
                  style={{
                    color: TRIP_STATUS_COLOR[t.estado],
                    background: `${TRIP_STATUS_COLOR[t.estado]}1a`,
                  }}
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ background: TRIP_STATUS_COLOR[t.estado] }}
                  />
                  {TRIP_STATUS_LABEL[t.estado]}
                </span>
              </td>
              <td className="px-3 py-3">
                <div className="flex items-center gap-2">
                  <div className="h-1.5 w-24 overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${t.progreso}%`,
                        background: "linear-gradient(90deg,#8b5cf6,#d946ef)",
                      }}
                    />
                  </div>
                  <span className="tabular text-xs text-[var(--text-faint)]">{t.progreso}%</span>
                </div>
              </td>
              <td className="tabular px-3 py-3 text-[var(--text-dim)]">{t.eta}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
