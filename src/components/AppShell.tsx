"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { logoutAction } from "@/app/actions";
import type { SessionUser } from "@/lib/auth";

const NAV: Array<{
  href: string;
  label: string;
  roles?: SessionUser["role"][];
}> = [
  { href: "/dashboard", label: "Overview" },
  { href: "/grants", label: "Grants" },
  { href: "/payouts", label: "Payouts" },
  { href: "/ledger", label: "Ledger" },
  { href: "/researchers", label: "Researchers", roles: ["FUNDER", "ADMIN", "INSTITUTION_OFFICE"] },
  { href: "/audit", label: "Audit log", roles: ["FUNDER", "ADMIN"] },
  { href: "/admin", label: "Admin", roles: ["ADMIN"] },
  { href: "/admin/api-keys", label: "API keys", roles: ["ADMIN", "FUNDER"] },
  { href: "/integration", label: "Integration" },
  { href: "/webhooks", label: "Webhooks", roles: ["ADMIN", "FUNDER"] },
];

const roleLabel: Record<string, string> = {
  FUNDER: "Grant officer",
  RESEARCHER: "Researcher",
  INSTITUTION_OFFICE: "Research office",
  ADMIN: "Platform admin",
};

function SidebarBody({
  user,
  onNavigate,
}: {
  user: SessionUser;
  onNavigate?: () => void;
}) {
  return (
    <>
      <div className="border-b border-white/10 px-5 py-6">
        <Link href="/dashboard" onClick={onNavigate} className="block">
          <div className="font-display text-2xl tracking-tight">GrantRail</div>
          <div className="mt-1 text-[11px] uppercase tracking-[0.18em] text-rail-200">
            Funds, not files
          </div>
        </Link>
      </div>
      <nav className="flex-1 space-y-0.5 px-3 py-4">
        {NAV.filter((n) => !n.roles || n.roles.includes(user.role)).map((n) => (
          <Link
            key={n.href}
            href={n.href}
            onClick={onNavigate}
            className="block rounded-md px-3 py-2.5 text-base text-paper/80 hover:bg-white/5 hover:text-white md:py-2 md:text-sm"
          >
            {n.label}
          </Link>
        ))}
      </nav>
      <div className="border-t border-white/10 px-4 py-4">
        <div className="text-sm font-medium">{user.name}</div>
        <div className="text-xs text-paper/60">{roleLabel[user.role]}</div>
        <form action={logoutAction}>
          <button className="mt-3 py-2 text-sm text-rail-200 hover:text-white">
            Sign out
          </button>
        </form>
      </div>
    </>
  );
}

export function AppShell({
  user,
  children,
}: {
  user: SessionUser;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <div className="min-h-screen bg-paper">
      <header className="sticky top-0 z-30 flex items-center justify-between bg-ink-900 px-4 py-3 text-paper md:hidden">
        <Link href="/dashboard" className="font-display text-xl tracking-tight">
          GrantRail
        </Link>
        <button
          type="button"
          className="inline-flex h-11 w-11 items-center justify-center rounded-lg hover:bg-white/10"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2">
            {open ? (
              <path d="M6 6l12 12M18 6L6 18" />
            ) : (
              <>
                <path d="M4 7h16" />
                <path d="M4 12h16" />
                <path d="M4 17h16" />
              </>
            )}
          </svg>
        </button>
      </header>

      {open ? (
        <div className="fixed inset-0 z-40 md:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-black/60"
            aria-label="Close menu"
            onClick={() => setOpen(false)}
          />
          <aside className="absolute inset-y-0 left-0 flex w-[min(20rem,86vw)] flex-col bg-ink-900 text-paper shadow-2xl">
            <SidebarBody user={user} onNavigate={() => setOpen(false)} />
          </aside>
        </div>
      ) : null}

      <div className="flex min-h-[calc(100vh-3.5rem)] md:min-h-screen">
        <aside className="hidden w-60 shrink-0 flex-col bg-ink-900 text-paper md:flex">
          <SidebarBody user={user} />
        </aside>
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="border-b border-copper-500/40 bg-ink-800 px-4 py-2 text-center text-[11px] leading-snug text-paper/90 md:px-6 md:text-xs">
            DEMO payouts only — no live payment keys. Every disbursement still writes an immutable ledger row and a payout record.
          </div>
          <main className="flex-1 px-4 py-5 md:px-8 md:py-8">{children}</main>
        </div>
      </div>
    </div>
  );
}
