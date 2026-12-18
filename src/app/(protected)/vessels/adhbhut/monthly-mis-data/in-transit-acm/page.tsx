"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { X } from "lucide-react";

type ProductRob = {
  productId: string;
  productName: string;
  quantity: number;
};

type InTransitVoyage = {
  id: string;
  voyageNumber: string;
  status: "Open";
  vesselName: string;
  lastActivity: "Loading" | "Discharging";
  lastActivityDate: string;
  npoc: string;
  products: ProductRob[];
};

const months = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isProductRob(value: unknown): value is ProductRob {
  return (
    isRecord(value) &&
    typeof value.productId === "string" &&
    typeof value.productName === "string" &&
    typeof value.quantity === "number" &&
    Number.isFinite(value.quantity) &&
    value.quantity > 0
  );
}

function isVoyage(value: unknown): value is InTransitVoyage {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.voyageNumber === "string" &&
    value.status === "Open" &&
    typeof value.vesselName === "string" &&
    (value.lastActivity === "Loading" ||
      value.lastActivity === "Discharging") &&
    typeof value.lastActivityDate === "string" &&
    typeof value.npoc === "string" &&
    Array.isArray(value.products) &&
    value.products.every(isProductRob)
  );
}

function formatQuantity(quantity: number): string {
  return new Intl.NumberFormat(undefined, {
    maximumFractionDigits: 3,
  }).format(quantity);
}

export default function InTransitAcmPage() {
  const [selectedMonth, setSelectedMonth] = useState("");
  const [selectedYear, setSelectedYear] = useState("");
  const [currentYear, setCurrentYear] = useState<number | null>(null);
  const [cutoffDate, setCutoffDate] = useState("");
  const [voyages, setVoyages] = useState<InTransitVoyage[]>([]);
  const [selectedVoyage, setSelectedVoyage] =
    useState<InTransitVoyage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const now = new Date();
    setCurrentYear(now.getFullYear());
    setSelectedMonth(String(now.getMonth() + 1));
    setSelectedYear(String(now.getFullYear()));
  }, []);

  useEffect(() => {
    if (!selectedMonth || !selectedYear) return;

    let cancelled = false;

    async function loadVoyages() {
      setLoading(true);
      setError("");
      setSelectedVoyage(null);

      try {
        const query = new URLSearchParams({
          month: selectedMonth,
          year: selectedYear,
        });
        const response = await fetch(
          `/api/adhbhut/in-transit-acm?${query.toString()}`,
          { cache: "no-store" },
        );
        const result: unknown = await response.json();

        if (!response.ok) {
          throw new Error(
            isRecord(result) && typeof result.error === "string"
              ? result.error
              : "Could not load in-transit voyages.",
          );
        }

        if (
          !isRecord(result) ||
          typeof result.cutoffDate !== "string" ||
          !Array.isArray(result.voyages) ||
          !result.voyages.every(isVoyage)
        ) {
          throw new Error("The server returned invalid in-transit data.");
        }

        if (!cancelled) {
          setCutoffDate(result.cutoffDate);
          setVoyages(result.voyages);
        }
      } catch (cause) {
        if (!cancelled) {
          setError(
            cause instanceof Error
              ? cause.message
              : "Could not load in-transit voyages.",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadVoyages();

    return () => {
      cancelled = true;
    };
  }, [selectedMonth, selectedYear]);

  useEffect(() => {
    if (!selectedVoyage) return;

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSelectedVoyage(null);
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", closeOnEscape);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [selectedVoyage]);

  const years =
    currentYear === null
      ? []
      : Array.from({ length: 15 }, (_, index) => currentYear - 7 + index);

  const monthLabel =
    months[Number(selectedMonth) - 1] ?? "";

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
          <p className="mt-2 text-sm text-slate-600">
            Open voyages with onboard product remaining at the end of the
            previous month.
          </p>
        </div>
      </header>

      <div className="mx-auto grid max-w-6xl gap-5 px-4 py-6 sm:px-8">
        <section className="grid gap-4 border border-slate-200 bg-white p-4 sm:grid-cols-2 sm:p-5">
          <label className="grid gap-1 text-sm font-semibold text-slate-700">
            Month
            <select
              value={selectedMonth}
              onChange={(event) => setSelectedMonth(event.target.value)}
              className="min-h-11 w-full border border-slate-300 bg-white px-3 text-base"
            >
              {months.map((month, index) => (
                <option key={month} value={index + 1}>
                  {month}
                </option>
              ))}
            </select>
          </label>

          <label className="grid gap-1 text-sm font-semibold text-slate-700">
            Year
            <select
              value={selectedYear}
              onChange={(event) => setSelectedYear(event.target.value)}
              className="min-h-11 w-full border border-slate-300 bg-white px-3 text-base"
            >
              {years.map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </select>
          </label>
        </section>

        {cutoffDate && (
          <p className="text-sm text-slate-600">
            Showing ROB as of {cutoffDate}
            {monthLabel ? ` for ${monthLabel} ${selectedYear}` : ""}.
          </p>
        )}

        {error && (
          <p
            role="alert"
            className="border border-red-200 bg-red-50 p-4 text-red-800"
          >
            {error}
          </p>
        )}

        {loading ? (
          <p role="status" className="py-4 text-slate-600">
            Loading in-transit voyages...
          </p>
        ) : !error && voyages.length === 0 ? (
          <p className="border border-slate-200 bg-white p-6 text-slate-600">
            No in-transit voyages found.
          </p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {voyages.map((voyage) => (
              <article
                key={voyage.id}
                className="border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex items-start justify-between gap-3">
                  <h2 className="break-all text-lg font-bold">
                    {voyage.voyageNumber}
                  </h2>
                  <span className="shrink-0 rounded-full bg-emerald-100 px-3 py-1 text-sm font-semibold text-emerald-800">
                    {voyage.status}
                  </span>
                </div>

                <p className="mt-2 text-sm text-slate-600">
                  {voyage.products.length} product
                  {voyage.products.length === 1 ? "" : "s"} on board
                </p>

                <button
                  type="button"
                  onClick={() => setSelectedVoyage(voyage)}
                  className="mt-4 min-h-10 w-full bg-sky-800 px-4 font-semibold text-white hover:bg-sky-700"
                >
                  Know More
                </button>
              </article>
            ))}
          </div>
        )}
      </div>

      {selectedVoyage && (
        <div className="fixed inset-0 z-100 flex items-center justify-center p-3 sm:p-6">
          <button
            type="button"
            aria-label="Close voyage details"
            onClick={() => setSelectedVoyage(null)}
            className="absolute inset-0 bg-slate-950/65 backdrop-blur-sm"
          />

          <section
            role="dialog"
            aria-modal="true"
            aria-label={`In-transit details for ${selectedVoyage.voyageNumber}`}
            className="relative z-10 max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white p-5 shadow-2xl sm:p-7"
          >
            <header className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <p className="text-sm font-semibold uppercase text-slate-500">
                  In-transit voyage
                </p>
                <h2 className="mt-1 break-all text-xl font-bold sm:text-2xl">
                  {selectedVoyage.voyageNumber}
                </h2>
              </div>

              <button
                type="button"
                aria-label="Close voyage details"
                onClick={() => setSelectedVoyage(null)}
                className="grid size-10 shrink-0 place-items-center rounded-full border border-slate-300 hover:bg-slate-100"
              >
                <X size={20} />
              </button>
            </header>

            <dl className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="border-b border-slate-100 pb-3">
                <dt className="text-sm text-slate-500">Vessel Name</dt>
                <dd className="mt-1 font-semibold">
                  {selectedVoyage.vesselName}
                </dd>
              </div>

              <div className="border-b border-slate-100 pb-3">
                <dt className="text-sm text-slate-500">Status</dt>
                <dd className="mt-1 font-semibold">{selectedVoyage.status}</dd>
              </div>

              <div className="border-b border-slate-100 pb-3">
                <dt className="text-sm text-slate-500">Last Activity</dt>
                <dd className="mt-1 font-semibold">
                  {selectedVoyage.lastActivity} ·{" "}
                  {selectedVoyage.lastActivityDate}
                </dd>
              </div>

              <div className="border-b border-slate-100 pb-3">
                <dt className="text-sm text-slate-500">NPOC</dt>
                <dd className="mt-1 font-semibold">{selectedVoyage.npoc}</dd>
              </div>
            </dl>

            <section className="mt-6">
              <h3 className="font-bold">Products on board</h3>

              <ul className="mt-3 divide-y divide-slate-100">
                {selectedVoyage.products.map((product) => (
                  <li
                    key={product.productId}
                    className="flex flex-wrap justify-between gap-2 py-3"
                  >
                    <span>{product.productName}</span>
                    <span className="font-semibold">
                      {formatQuantity(product.quantity)} MT
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          </section>
        </div>
      )}
    </main>
  );
}