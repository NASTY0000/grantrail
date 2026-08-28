"use client";

import { useMemo, useState } from "react";
import { createGrantAction } from "@/app/actions";
import { formatMoney, toMinor } from "@/lib/money";

type Researcher = { id: string; name: string; email: string; kycStatus: string };

type Milestone = {
  title: string;
  description: string;
  amount: string;
  due: string;
};

function emptyMilestone(i: number): Milestone {
  const d = new Date();
  d.setMonth(d.getMonth() + i + 1);
  return {
    title: i === 0 ? "Inception / protocol" : i === 1 ? "Interim results" : "Final deliverable",
    description:
      i === 0
        ? "Approved protocol, ethics clearance, and kickoff report."
        : i === 1
          ? "Interim dataset and progress against the workplan."
          : "Final report, data deposit, and close-out.",
    amount: "",
    due: d.toISOString().slice(0, 10),
  };
}

export function GrantForm({ researchers }: { researchers: Researcher[] }) {
  const [currency, setCurrency] = useState<"NGN" | "USD">("USD");
  const [total, setTotal] = useState("15000");
  const [selected, setSelected] = useState<string[]>([]);
  const [milestones, setMilestones] = useState<Milestone[]>([
    emptyMilestone(0),
    emptyMilestone(1),
    emptyMilestone(2),
  ]);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const totalMinor = useMemo(() => {
    try {
      return toMinor(total || "0", currency);
    } catch {
      return 0n;
    }
  }, [total, currency]);

  const mSum = useMemo(() => {
    return milestones.reduce((acc, m) => {
      try {
        return acc + toMinor(m.amount || "0", currency);
      } catch {
        return acc;
      }
    }, 0n);
  }, [milestones, currency]);

  function setAmount(i: number, amount: string) {
    setMilestones((ms) => ms.map((m, idx) => (idx === i ? { ...m, amount } : m)));
  }

  function splitEven() {
    const n = milestones.length || 1;
    const major = Number(total.replace(/,/g, ""));
    if (!Number.isFinite(major)) return;
    const share = Math.floor((major * 100) / n) / 100;
    const last = Math.round((major - share * (n - 1)) * 100) / 100;
    setMilestones((ms) =>
      ms.map((m, i) => ({
        ...m,
        amount: (i === n - 1 ? last : share).toFixed(2),
      })),
    );
  }

  async function onSubmit(formData: FormData) {
    setPending(true);
    setError(null);
    formData.set("milestoneCount", String(milestones.length));
    const res = await createGrantAction(formData);
    if (res?.error) {
      setError(res.error);
      setPending(false);
    }
  }

  return (
    <form action={onSubmit} className="space-y-8">
      <section className="rounded-2xl border border-ink-900/10 bg-white p-6 shadow-card">
        <h2 className="font-display text-2xl">Grant</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <label className="block text-sm md:col-span-2">
            Title
            <input
              required
              name="title"
              className="mt-1 w-full rounded-lg border border-ink-900/15 bg-paper px-3 py-2"
              placeholder="e.g. Coastal mangrove carbon stock assessment"
            />
          </label>
          <label className="block text-sm md:col-span-2">
            Summary
            <textarea
              required
              name="summary"
              rows={3}
              className="mt-1 w-full rounded-lg border border-ink-900/15 bg-paper px-3 py-2"
              placeholder="What the award funds, in one paragraph."
            />
          </label>
          <label className="block text-sm">
            Currency
            <select
              name="currency"
              value={currency}
              onChange={(e) => setCurrency(e.target.value as "NGN" | "USD")}
              className="mt-1 w-full rounded-lg border border-ink-900/15 bg-paper px-3 py-2"
            >
              <option value="USD">USD</option>
              <option value="NGN">NGN</option>
            </select>
          </label>
          <label className="block text-sm">
            Total award
            <input
              required
              name="totalAmount"
              value={total}
              onChange={(e) => setTotal(e.target.value)}
              className="mt-1 w-full rounded-lg border border-ink-900/15 bg-paper px-3 py-2"
            />
          </label>
        </div>
      </section>

      <section className="rounded-2xl border border-ink-900/10 bg-white p-6 shadow-card">
        <h2 className="font-display text-2xl">Researchers</h2>
        <p className="mt-1 text-sm text-ink-600">
          Awarded investigators. KYC is checked only at first payout.
        </p>
        <div className="mt-4 grid gap-2 md:grid-cols-2">
          {researchers.map((r) => {
            const on = selected.includes(r.id);
            return (
              <label
                key={r.id}
                className={`flex cursor-pointer items-start gap-3 rounded-xl border px-3 py-3 ${
                  on ? "border-rail-500 bg-rail-50" : "border-ink-900/10"
                }`}
              >
                <input
                  type="checkbox"
                  name="researcherIds"
                  value={r.id}
                  checked={on}
                  onChange={() =>
                    setSelected((s) =>
                      on ? s.filter((id) => id !== r.id) : [...s, r.id],
                    )
                  }
                />
                <span>
                  <span className="block font-medium">{r.name}</span>
                  <span className="block text-xs text-ink-600">
                    {r.email} · KYC {r.kycStatus.toLowerCase()}
                  </span>
                </span>
              </label>
            );
          })}
        </div>
      </section>

      <section className="rounded-2xl border border-ink-900/10 bg-white p-6 shadow-card">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl">Milestones</h2>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={splitEven}
              className="rounded-full border border-ink-900/15 px-3 py-1 text-xs"
            >
              Split total evenly
            </button>
            <button
              type="button"
              onClick={() =>
                setMilestones((ms) => [...ms, emptyMilestone(ms.length)])
              }
              className="rounded-full border border-ink-900/15 px-3 py-1 text-xs"
            >
              Add milestone
            </button>
          </div>
        </div>
        <p className="mt-1 text-sm text-ink-600">
          Amounts must sum to {formatMoney(totalMinor, currency)}. Currently{" "}
          {formatMoney(mSum, currency)}.
        </p>
        <div className="mt-4 space-y-4">
          {milestones.map((m, i) => (
            <div key={i} className="rounded-xl border border-ink-900/10 p-4">
              <div className="text-xs uppercase tracking-widest text-ink-600">
                Milestone {i + 1}
              </div>
              <input type="hidden" name={`m_${i}_title`} value={m.title} />
              <input type="hidden" name={`m_${i}_description`} value={m.description} />
              <div className="mt-2 grid gap-3 md:grid-cols-2">
                <label className="block text-sm md:col-span-2">
                  Title
                  <input
                    required
                    value={m.title}
                    onChange={(e) =>
                      setMilestones((ms) =>
                        ms.map((x, idx) =>
                          idx === i ? { ...x, title: e.target.value } : x,
                        ),
                      )
                    }
                    className="mt-1 w-full rounded-lg border border-ink-900/15 bg-paper px-3 py-2"
                  />
                </label>
                <label className="block text-sm md:col-span-2">
                  Evidence expected
                  <textarea
                    required
                    value={m.description}
                    onChange={(e) =>
                      setMilestones((ms) =>
                        ms.map((x, idx) =>
                          idx === i ? { ...x, description: e.target.value } : x,
                        ),
                      )
                    }
                    rows={2}
                    className="mt-1 w-full rounded-lg border border-ink-900/15 bg-paper px-3 py-2"
                  />
                </label>
                <label className="block text-sm">
                  Amount ({currency})
                  <input
                    required
                    name={`m_${i}_amount`}
                    value={m.amount}
                    onChange={(e) => setAmount(i, e.target.value)}
                    className="mt-1 w-full rounded-lg border border-ink-900/15 bg-paper px-3 py-2"
                  />
                </label>
                <label className="block text-sm">
                  Due date
                  <input
                    required
                    type="date"
                    name={`m_${i}_due`}
                    value={m.due}
                    onChange={(e) =>
                      setMilestones((ms) =>
                        ms.map((x, idx) =>
                          idx === i ? { ...x, due: e.target.value } : x,
                        ),
                      )
                    }
                    className="mt-1 w-full rounded-lg border border-ink-900/15 bg-paper px-3 py-2"
                  />
                </label>
              </div>
              {milestones.length > 1 ? (
                <button
                  type="button"
                  className="mt-2 text-xs text-rose-700"
                  onClick={() =>
                    setMilestones((ms) => ms.filter((_, idx) => idx !== i))
                  }
                >
                  Remove
                </button>
              ) : null}
            </div>
          ))}
        </div>
      </section>

      {error ? (
        <p className="rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</p>
      ) : null}

      <div className="flex flex-wrap gap-3">
        <button
          name="activate"
          value="0"
          disabled={pending}
          className="rounded-full border border-ink-900/15 px-5 py-2 text-sm font-semibold"
        >
          Save draft
        </button>
        <button
          name="activate"
          value="1"
          disabled={pending}
          className="rounded-full bg-rail-600 px-5 py-2 text-sm font-semibold text-white hover:bg-rail-500"
        >
          {pending ? "Writing ledger…" : "Activate & hold funds"}
        </button>
      </div>
    </form>
  );
}
