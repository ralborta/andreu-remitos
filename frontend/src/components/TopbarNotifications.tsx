"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bell, Activity } from "lucide-react";
import { baseActivity } from "@/lib/data";

export function TopbarNotifications() {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const unread = baseActivity.filter((e) => e.level === "alert" || e.level === "warn").length;

  useEffect(() => {
    if (!open) return;
    function onDoc(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="relative" ref={wrapRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="dialog"
        title="Notificaciones"
        className="relative rounded-lg p-2 text-[var(--text-dim)] hover:bg-[var(--overlay-strong)] hover:text-[var(--text)]"
      >
        <Bell size={18} />
        {unread > 0 && (
          <span className="absolute right-1.5 top-1.5 flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--magenta)] opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-[var(--magenta)]" />
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Notificaciones"
          className="absolute right-0 top-full z-50 mt-2 w-[min(360px,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--bg-2)] shadow-2xl"
        >
          <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-2.5">
            <p className="text-sm font-semibold text-white">Actividad reciente</p>
            <span className="text-[10px] uppercase tracking-wider text-[var(--text-faint)]">
              {unread} alertas
            </span>
          </div>
          <ul className="max-h-80 overflow-y-auto scroll-thin">
            {baseActivity.slice(0, 8).map((e) => (
              <li key={e.id} className="border-b border-[var(--border-soft)]">
                <Link
                  href={`/agentes/${e.agentSlug}`}
                  onClick={() => setOpen(false)}
                  className="block px-4 py-2.5 hover:bg-white/[0.04]"
                >
                  <p className="text-sm leading-snug text-[var(--text)]">{e.text}</p>
                  <p className="mt-0.5 text-[11px] text-[var(--text-faint)]">
                    {e.agent} · {e.time}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
          <div className="flex items-center justify-between gap-2 border-t border-[var(--border)] px-3 py-2">
            <Link
              href="/"
              onClick={() => setOpen(false)}
              className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium text-[var(--text-dim)] hover:bg-white/5 hover:text-white"
            >
              <Activity size={12} />
              Torre de Control
            </Link>
            <Link
              href="/monitor"
              onClick={() => setOpen(false)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--violet)]/20 px-2.5 py-1.5 text-xs font-semibold text-[var(--violet-2)] hover:bg-[var(--violet)]/30"
            >
              Alertas de servicios
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
