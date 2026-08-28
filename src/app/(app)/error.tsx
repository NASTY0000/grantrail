"use client";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error;
  reset: () => void;
}) {
  return (
    <div className="rounded-2xl border border-rose-200 bg-white p-8">
      <h1 className="font-display text-3xl">Something stopped the rail</h1>
      <p className="mt-2 text-sm text-ink-600">{error.message}</p>
      <button
        onClick={reset}
        className="mt-4 rounded-full bg-ink-800 px-4 py-2 text-sm text-paper"
      >
        Try again
      </button>
    </div>
  );
}
