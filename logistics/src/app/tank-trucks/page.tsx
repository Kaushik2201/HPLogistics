import Link from "next/link";

export default function TankTrucksPage() {
  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 text-slate-900 sm:px-8">
      <div className="mx-auto w-full max-w-5xl">
        <Link
          href="/"
          className="font-medium text-red-700 hover:text-red-800"
        >
          &larr; Home
        </Link>
        <h1 className="mt-8 text-3xl font-bold">Tank Trucks</h1>
      </div>
    </main>
  );
}