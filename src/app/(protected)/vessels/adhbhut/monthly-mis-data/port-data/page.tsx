"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type PortData = {
  id: string;
  portName: string;
  gstRate: number;
  berthHireCharges: number;
  pilotageCharges: number;
  portDues: number;
  warphageCharges: number;
  anchorageCharges: number;
};

const chargeFields: {
  key: keyof Omit<PortData, "id" | "portName">;
  label: string;
  suffix?: string;
}[] = [
  { key: "gstRate", label: "GST Rate", suffix: "%" },
  { key: "berthHireCharges", label: "Berth Hire Charges" },
  { key: "pilotageCharges", label: "Pilotage Charges" },
  { key: "portDues", label: "Port Dues" },
  { key: "warphageCharges", label: "Warphage Charges" },
  { key: "anchorageCharges", label: "Anchorage Charges" },
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isPortData(value: unknown): value is PortData {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.portName === "string" &&
    typeof value.gstRate === "number" &&
    Number.isFinite(value.gstRate) &&
    typeof value.berthHireCharges === "number" &&
    Number.isFinite(value.berthHireCharges) &&
    typeof value.pilotageCharges === "number" &&
    Number.isFinite(value.pilotageCharges) &&
    typeof value.portDues === "number" &&
    Number.isFinite(value.portDues) &&
    typeof value.warphageCharges === "number" &&
    Number.isFinite(value.warphageCharges) &&
    typeof value.anchorageCharges === "number" &&
    Number.isFinite(value.anchorageCharges)
  );
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat(undefined, {
    maximumFractionDigits: 3,
  }).format(value);
}

export default function PortDataPage() {
  const [ports, setPorts] = useState<PortData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadPortData() {
      setLoading(true);
      setError("");

      try {
        const response = await fetch("/api/adhbhut/port-data", {
          cache: "no-store",
        });
        const result: unknown = await response.json();

        if (!response.ok) {
          throw new Error(
            isRecord(result) && typeof result.error === "string"
              ? result.error
              : "Could not load port data.",
          );
        }

        if (
          !isRecord(result) ||
          !Array.isArray(result.ports) ||
          !result.ports.every(isPortData)
        ) {
          throw new Error("The server returned invalid port data.");
        }

        if (!cancelled) {
          setPorts(result.ports);
        }
      } catch (cause) {
        if (!cancelled) {
          setError(
            cause instanceof Error
              ? cause.message
              : "Could not load port data.",
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadPortData();

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <main className="min-h-svh bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white px-4 py-6 sm:px-8">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold sm:text-3xl">Port Data</h1>
            <p className="mt-2 text-sm text-slate-600">
              Saved GST rates and charges for each port.
            </p>
          </div>

          <Link
            href="/vessels/adhbhut/monthly-mis-data/add-port-data"
            className="inline-grid min-h-11 place-items-center border border-sky-800 px-5 text-center font-semibold text-sky-800 hover:bg-sky-50"
          >
            Go Back
          </Link>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-8">
        {error && (
          <p
            role="alert"
            className="border border-red-200 bg-red-50 p-4 text-red-800"
          >
            {error}
          </p>
        )}

        {loading ? (
          <p role="status" className="py-6 text-slate-600">
            Loading port data...
          </p>
        ) : !error && ports.length === 0 ? (
          <p className="border border-slate-200 bg-white p-6 text-slate-600">
            No port data has been added yet.
          </p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {ports.map((port) => (
              <article
                key={port.id}
                className="border border-slate-200 bg-white p-5 shadow-sm"
              >
                <h2 className="text-xl font-bold">{port.portName}</h2>

                <dl className="mt-4 grid gap-3">
                  {chargeFields.map((field) => (
                    <div
                      key={field.key}
                      className="flex items-start justify-between gap-4 border-b border-slate-100 pb-2"
                    >
                      <dt className="text-sm text-slate-600">{field.label}</dt>
                      <dd className="text-right font-semibold">
                        {formatNumber(port[field.key])}
                        {field.suffix ?? ""}
                      </dd>
                    </div>
                  ))}
                </dl>
              </article>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}