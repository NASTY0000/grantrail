const STYLES: Record<string, string> = {
  DRAFT: "bg-stone-200 text-stone-800",
  ACTIVE: "bg-emerald-100 text-emerald-900",
  PAUSED: "bg-amber-100 text-amber-900",
  COMPLETED: "bg-sky-100 text-sky-900",
  CLAWBACK: "bg-rose-100 text-rose-900",
  PENDING: "bg-stone-200 text-stone-800",
  SUBMITTED: "bg-amber-100 text-amber-900",
  APPROVED: "bg-teal-100 text-teal-900",
  REJECTED: "bg-rose-100 text-rose-900",
  DISBURSED: "bg-emerald-100 text-emerald-900",
  SENT: "bg-emerald-100 text-emerald-900",
  FAILED: "bg-rose-100 text-rose-900",
  BLOCKED_KYC: "bg-orange-100 text-orange-950",
  VERIFIED: "bg-emerald-100 text-emerald-900",
  ENDORSED: "bg-indigo-100 text-indigo-900",
  DELIVERED: "bg-emerald-100 text-emerald-900",
  FUNDER: "bg-rail-100 text-rail-800",
  RESEARCHER: "bg-copper-400/20 text-copper-600",
  ADMIN: "bg-ink-800 text-paper",
  INSTITUTION_OFFICE: "bg-sky-100 text-sky-900",
};

export function StatusBadge({ value }: { value: string }) {
  const key = value.toUpperCase().replace(/[.\s-]/g, "_");
  const cls = STYLES[key] ?? "bg-stone-200 text-stone-800";
  const label = value.replace(/_/g, " ").toLowerCase();
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${cls}`}
    >
      {label}
    </span>
  );
}
