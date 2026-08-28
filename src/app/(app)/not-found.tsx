import Link from "next/link";

export default function NotFound() {
  return (
    <div className="rounded-2xl border border-ink-900/10 bg-white p-8 shadow-card">
      <h1 className="font-display text-3xl">Not on this rail</h1>
      <p className="mt-2 text-sm text-ink-600">
        That record is missing, or your role cannot see it.
      </p>
      <Link href="/dashboard" className="mt-4 inline-block text-sm text-rail-700">
        Back to overview
      </Link>
    </div>
  );
}
