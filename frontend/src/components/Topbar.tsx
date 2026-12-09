"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { Menu, Moon, Sun } from "lucide-react";
import { LiveClock } from "./LiveClock";
import { TopbarSearch } from "./TopbarSearch";
import { TopbarNotifications } from "./TopbarNotifications";

const THEME_KEY = "andreu-theme";

function readTheme(): "light" | "dark" {
  if (typeof window === "undefined") return "light";
  const stored = localStorage.getItem(THEME_KEY);
  if (stored === "dark" || stored === "light") return stored;
  return "light";
}

function applyTheme(theme: "light" | "dark") {
  document.documentElement.setAttribute("data-theme", theme === "dark" ? "dark" : "light");
  localStorage.setItem(THEME_KEY, theme);
}

export function Topbar({ onMenu }: { onMenu: () => void }) {
  const [theme, setTheme] = useState<"light" | "dark">("light");

  useEffect(() => {
    const t = readTheme();
    setTheme(t);
    applyTheme(t);
  }, []);

  function toggleTheme() {
    const next = theme === "light" ? "dark" : "light";
    setTheme(next);
    applyTheme(next);
  }

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-[var(--border)] bg-[var(--bg)]/90 px-4 backdrop-blur-xl lg:px-6">
      <button
        onClick={onMenu}
        className="rounded-lg p-2 text-[var(--text-dim)] hover:bg-[var(--overlay-strong)] lg:hidden"
      >
        <Menu size={20} />
      </button>

      <Suspense
        fallback={
          <div className="h-9 min-w-0 flex-1 max-w-md rounded-lg border border-[var(--border)] bg-[var(--panel)]" />
        }
      >
        <TopbarSearch />
      </Suspense>

      <div className="flex flex-1 items-center justify-end gap-3 sm:flex-none">
        <Link
          href="/monitor"
          className="hidden items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--panel)] px-3 py-1.5 hover:border-[var(--violet)]/50 sm:flex"
          title="Abrir monitor de servicios"
        >
          <span className="relative flex h-2 w-2">
            <span className="dot-pulse absolute inline-flex h-2 w-2 rounded-full bg-[var(--green)]" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-[var(--green)]" />
          </span>
          <span className="text-xs font-medium text-[var(--text-dim)]">Sistemas activos</span>
        </Link>

        <button
          type="button"
          onClick={toggleTheme}
          title={theme === "light" ? "Tema oscuro" : "Tema claro"}
          className="rounded-lg p-2 text-[var(--text-dim)] hover:bg-[var(--overlay-strong)] hover:text-[var(--text)]"
        >
          {theme === "light" ? <Moon size={18} /> : <Sun size={18} />}
        </button>

        <TopbarNotifications />

        <LiveClock />
      </div>
    </header>
  );
}
