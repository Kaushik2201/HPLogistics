import Link from "next/link";

export default function InTransitAcmPage() {
  return (
    <main className="min-h-svh bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white px-4 py-6 sm:px-8">
        <div className="mx-auto max-w-6xl">
          <Link
            href="/vessels/adhbhut/monthly-mis-data"
            className="text-sm font-semibold text-sky-800 hover:text-sky-600"
          >
            &larr; Monthly MIS and ACM Data
          </Link>
          <h1 className="mt-4 text-2xl font-bold sm:text-3xl">
            In Transit ACM
          </h1>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-8">
        <p className="border border-slate-200 bg-white p-6 text-slate-600">
          In Transit ACM will be implemented later.
        </p>
      </div>
    </main>
  );
}