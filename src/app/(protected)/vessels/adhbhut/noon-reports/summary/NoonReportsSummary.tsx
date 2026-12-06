"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

type Received = {
  quantity: string;
  port: string;
  date: string;
};

type Report = {
  date: string;
  vlsfoActual: number | null;
  vlsfoCp: number;
  extraVlsfo: number | null;
  hfhsdActual: number | null;
  hfhsdCp: number;
  extraHfhsd: number | null;
  freshWaterActual: number | null;
  freshWaterCp: number;
  extraFreshWater: number | null;
  lastVlsfoReceived: Received;
  lastHfhsdReceived: Received;
  lastFreshWaterReceived: Received;
};

type Supply = {
  quantity: number;
  port: string;
  date: string;
};

const monthNames = [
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

const chartLines = [
  {
    title: "VLSFO Summary",
    lines: [
      { name: "Actual Consumed", key: "vlsfoActual", color: "#147D64" },
      { name: "Consumption as per CP", key: "vlsfoCp", color: "#D47721" },
      { name: "Extra VLSFO", key: "extraVlsfo", color: "#3867A6" },
    ],
  },
  {
    title: "HFHSD Summary",
    lines: [
      { name: "Actual Consumed", key: "hfhsdActual", color: "#147D64" },
      { name: "Consumption as per CP", key: "hfhsdCp", color: "#D47721" },
      { name: "Extra HFHSD", key: "extraHfhsd", color: "#3867A6" },
    ],
  },
  {
    title: "Fresh Water Summary",
    lines: [
      { name: "Actual Consumed", key: "freshWaterActual", color: "#147D64" },
      { name: "Consumption as per CP", key: "freshWaterCp", color: "#D47721" },
      { name: "Extra Fresh Water", key: "extraFreshWater", color: "#3867A6" },
    ],
  },
] as const;

function average(
  reports: Report[],
  field: keyof Pick<
    Report,
    | "vlsfoActual"
    | "vlsfoCp"
    | "extraVlsfo"
    | "hfhsdActual"
    | "hfhsdCp"
    | "extraHfhsd"
    | "freshWaterActual"
    | "freshWaterCp"
    | "extraFreshWater"
  >,
): number | null {
  if (reports.length === 0) return null;

  const total = reports.reduce((sum, report) => {
    const value = report[field];
    return sum + (typeof value === "number" ? value : 0);
  }, 0);

  return total / reports.length;
}

function getSupplies(reports: Report[], field: keyof Report): Supply[] {
  const unique = new Map<string, Supply>();

  for (const report of reports) {
    const received = report[field] as Received;
    const quantity = Number(received.quantity?.replaceAll(",", ""));

    if (!Number.isFinite(quantity) || quantity <= 0) continue;

    const supply = {
      quantity,
      port: received.port || "-",
      date: received.date || "-",
    };

    unique.set(`${supply.date}|${supply.port}|${supply.quantity}`, supply);
  }

  return [...unique.values()];
}

function formatNumber(value: number | null): string {
  return value === null ? "—" : value.toFixed(3);
}

function SupplySummary({
  title,
  supplies,
}: {
  title: string;
  supplies: Supply[];
}) {
  const total = supplies.reduce((sum, supply) => sum + supply.quantity, 0);

  return (
    <section className="border-t border-slate-200 py-5">
      <h2 className="text-lg font-bold">{title}</h2>
      <p className="mt-1 text-sm text-slate-700">
        Supplied {supplies.length} {supplies.length === 1 ? "time" : "times"}
        {" · "}Total quantity: {total.toFixed(3)}
      </p>
      {supplies.length > 0 && (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-105 border-collapse text-left text-sm">
            <thead>
              <tr>
                {["Quantity", "Port", "Date"].map((heading) => (
                  <th key={heading} className="border border-slate-300 bg-slate-100 px-3 py-2">
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {supplies.map((supply, index) => (
                <tr key={`${supply.date}-${supply.port}-${index}`}>
                  <td className="border border-slate-200 px-3 py-2">{supply.quantity}</td>
                  <td className="border border-slate-200 px-3 py-2">{supply.port}</td>
                  <td className="border border-slate-200 px-3 py-2">{supply.date}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export default function NoonReportsSummary({
  month,
  year,
}: {
  month: number;
  year: number;
}) {
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadReports() {
      setLoading(true);
      setError("");

      try {
        const response = await fetch(
          `/api/adhbhut/noon-reports?month=${month}&year=${year}`,
          { cache: "no-store" },
        );
        const result = await response.json();

        if (!response.ok) {
          throw new Error(result.error || "Could not load reports.");
        }

        if (!cancelled) setReports(result.reports as Report[]);
      } catch (cause) {
        if (!cancelled) {
          setReports([]);
          setError(cause instanceof Error ? cause.message : "Could not load reports.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadReports();
    return () => {
      cancelled = true;
    };
  }, [month, year]);

  const metrics = [
    ["Average Monthly VLSFO Consumed In MT", average(reports, "vlsfoActual")],
    ["Average Monthly VLSFO Consumption as per CP In MT", average(reports, "vlsfoCp")],
    ["Average Extra VLSFO Consumed In MT", average(reports, "extraVlsfo")],
    ["Average Monthly HFHSD Consumed In MT", average(reports, "hfhsdActual")],
    ["Average Monthly HFHSD Consumption as per CP In MT", average(reports, "hfhsdCp")],
    ["Average Extra HFHSD Consumed In MT", average(reports, "extraHfhsd")],
    ["Average Monthly Fresh Water Consumed In MT", average(reports, "freshWaterActual")],
    ["Average Monthly Fresh Water Consumption as per CP In MT", average(reports, "freshWaterCp")],
    ["Average Extra Fresh Water Consumed In MT", average(reports, "extraFreshWater")],
  ] as const;

  const vlsfoSupplies = getSupplies(reports, "lastVlsfoReceived");
  const hfhsdSupplies = getSupplies(reports, "lastHfhsdReceived");
  const freshWaterSupplies = getSupplies(reports, "lastFreshWaterReceived");

  return (
    <main className="min-h-svh bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white px-4 py-6 sm:px-8">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase text-slate-500">MT Adhbhut</p>
            <h1 className="mt-1 text-2xl font-bold sm:text-3xl">
              {monthNames[month - 1]} {year} Summary
            </h1>
          </div>
          <Link
            href={`/vessels/adhbhut/noon-reports?month=${month}&year=${year}`}
            className="grid min-h-11 place-items-center border border-slate-300 px-4 font-semibold hover:bg-slate-100"
          >
            Back to reports
          </Link>
        </div>
      </header>

      <div className="mx-auto max-w-[1600px] px-4 py-6 sm:px-8">
        {error && <p role="alert" className="border border-red-200 bg-red-50 p-4 text-red-800">{error}</p>}

        {loading ? (
          <p role="status" className="py-8 text-slate-600">Loading summary...</p>
        ) : reports.length === 0 ? (
          <p className="border border-slate-200 bg-white p-6 text-slate-600">
            No data found for {monthNames[month - 1]} {year}.
          </p>
        ) : (
          <>
            <section className="grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
              {metrics.map(([label, value]) => (
                <div key={label} className="border-b border-slate-200 py-4">
                  <h2 className="text-sm font-medium text-slate-600">{label}</h2>
                  <p className="mt-1 text-2xl font-semibold">{formatNumber(value)}</p>
                </div>
              ))}
            </section>

            <section className="mt-8">
              <div className="grid gap-8">
                {chartLines.map((chart) => (
                  <section key={chart.title} className="border-t border-slate-200 pt-5">
                    <h3 className="mb-3 text-lg font-semibold">{chart.title}</h3>
                    <div className="h-75 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={reports} margin={{ top: 8, right: 24, bottom: 8, left: 8 }}>
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis dataKey="date" tickFormatter={(date: string) => date.slice(8)} />
                          <YAxis />
                          <Tooltip />
                          <Legend />
                          {chart.lines.map((line) => (
                            <Line
                              key={line.key}
                              type="monotone"
                              dataKey={line.key}
                              name={line.name}
                              stroke={line.color}
                              strokeWidth={2}
                              dot={false}
                              connectNulls
                            />
                          ))}
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </section>
                ))}
              </div>
            </section>

            <section className="mt-8">
              <h2 className="mb-2 text-xl font-bold">Supplies received</h2>
              <SupplySummary title="VLSFO" supplies={vlsfoSupplies} />
              <SupplySummary title="HFHSD" supplies={hfhsdSupplies} />
              <SupplySummary title="Fresh Water" supplies={freshWaterSupplies} />
            </section>
          </>
        )}
      </div>
    </main>
  );
}