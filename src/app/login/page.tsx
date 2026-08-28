"use client";

import { useState } from "react";
import { loginAction } from "@/app/actions";

const DEMOS = [
  { email: "funder.alpha@grantrail.demo", password: "Funder123!", role: "Grant officer · Alpha Foundation" },
  { email: "funder.beta@grantrail.demo", password: "Funder123!", role: "Grant officer · Beta Science Trust" },
  { email: "researcher.ada@grantrail.demo", password: "Research123!", role: "Researcher · KYC verified" },
  { email: "researcher.fatima@grantrail.demo", password: "Research123!", role: "Researcher · KYC pending" },
  { email: "office.unilag@grantrail.demo", password: "Office123!", role: "Institution research office" },
  { email: "admin@grantrail.demo", password: "Admin123!", role: "Platform admin" },
];

export default function LoginPage() {
  const [email, setEmail] = useState(DEMOS[0].email);
  const [password, setPassword] = useState(DEMOS[0].password);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(formData: FormData) {
    setPending(true);
    setError(null);
    const res = await loginAction(formData);
    if (res?.error) {
      setError(res.error);
      setPending(false);
    }
  }

  return (
    <div className="min-h-screen bg-ink-950 text-paper">
      <div className="mx-auto grid min-h-screen max-w-6xl md:grid-cols-2">
        <div className="hidden flex-col justify-between border-r border-white/10 p-12 md:flex">
          <div>
            <div className="font-display text-3xl">GrantRail</div>
            <p className="mt-6 max-w-sm text-paper/70">
              Sign in as a funder to create a three-milestone grant, approve one,
              and watch the researcher receive a DEMO payout on the ledger.
            </p>
          </div>
          <p className="text-xs text-paper/40">Demo mode · SQLite · no live rails</p>
        </div>
        <div className="flex items-center p-8 md:p-12">
          <div className="w-full max-w-md">
            <h1 className="font-display text-3xl">Sign in</h1>
            <form action={onSubmit} className="mt-8 space-y-4">
              <label className="block text-sm">
                Email
                <input
                  name="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-white/15 bg-ink-900 px-3 py-2 text-paper"
                />
              </label>
              <label className="block text-sm">
                Password
                <input
                  name="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-white/15 bg-ink-900 px-3 py-2 text-paper"
                />
              </label>
              {error ? (
                <p className="rounded-md bg-rose-500/20 px-3 py-2 text-sm text-rose-100">
                  {error}
                </p>
              ) : null}
              <button
                disabled={pending}
                className="w-full rounded-lg bg-rail-500 py-2.5 text-sm font-semibold text-white hover:bg-rail-400 disabled:opacity-60"
              >
                {pending ? "Signing in…" : "Continue"}
              </button>
            </form>
            <div className="mt-8">
              <div className="text-[11px] uppercase tracking-widest text-paper/40">
                Seeded demo accounts
              </div>
              <ul className="mt-3 space-y-2">
                {DEMOS.map((d) => (
                  <li key={d.email}>
                    <button
                      type="button"
                      onClick={() => {
                        setEmail(d.email);
                        setPassword(d.password);
                      }}
                      className="w-full rounded-lg border border-white/10 px-3 py-2 text-left text-sm hover:bg-white/5"
                    >
                      <div className="font-medium">{d.email}</div>
                      <div className="text-xs text-paper/50">{d.role}</div>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
