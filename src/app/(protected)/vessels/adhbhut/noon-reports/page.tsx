"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type Received = {
  quantity: string;
  port: string;
  date: string;
};

type NoonReport = {
  date: string;
  lpoc: string;
  operation: "Loading" | "Discharge" | "At Sea";
  npoc: string;
  vlsfoRob: number | null;
  vlsfoActual: number | null;
  heating: "Yes" | "No";
  vlsfoCp: number;
  extraVlsfo: number | null;
  vlsfoCritical: boolean;
  hfhsdRob: number | null;
  hfhsdActual: number | null;
  hfhsdCp: number;
  extraHfhsd: number | null;
  hfhsdCritical: boolean;
  freshWaterRob: number | null;
  freshWaterActual: number | null;
  freshWaterCp: number;
  extraFreshWater: number | null;
  freshWaterCritical: boolean;
  lastVlsfoReceived: Received;
  lastHfhsdReceived: Received;
  lastFreshWaterReceived: Received;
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

function display(value: string | number | null | undefined): string {
  return value === null || value === undefined || value === "" ? "—" : String(value);
}

function critical(value: boolean): string {
  return value ? "Critical" : "Normal";
}

export default function NoonReportsPage() {
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [reports, setReports] = useState<NoonReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [heatingDate, setHeatingDate] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [reload, setReload] = useState(0);
  const [lastChangedBy, setLastChangedBy] = useState<string | null>(null);
  const [savedHeating, setSavedHeating] = useState<
    Record<string, "Yes" | "No">
  >({});
  const [savingHeating, setSavingHeating] = useState(false);
  const [queryInitialized, setQueryInitialized] = useState(false);

  const years = Array.from(
    { length: 15 },
    (_, index) => now.getFullYear() - 7 + index,
  );

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const requestedMonth = Number(params.get("month"));
    const requestedYear = Number(params.get("year"));
    const currentYear = new Date().getFullYear();

    if (Number.isInteger(requestedMonth) && requestedMonth >= 1 && requestedMonth <= 12) {
      setMonth(requestedMonth);
    }

    if (
      Number.isInteger(requestedYear) &&
      requestedYear >= currentYear - 7 &&
      requestedYear <= currentYear + 7
    ) {
      setYear(requestedYear);
    }

    setQueryInitialized(true);
  }, []);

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

        if (!cancelled) {
          const loadedReports = result.reports as NoonReport[];
          setReports(loadedReports);
          setSavedHeating(
            Object.fromEntries(
              loadedReports.map((report) => [report.date, report.heating]),
            ),
          );
          setLastChangedBy(result.lastChangedBy ?? null);
        }
      } catch (cause) {
        if (!cancelled) {
          setReports([]);
          setError(
            cause instanceof Error ? cause.message : "Could not load reports.",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadReports();

    return () => {
      cancelled = true;
    };
  }, [month, year, reload, queryInitialized]);

  async function uploadCsv(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file) return;

    setUploading(true);
    setError("");
    setNotice("");

    try {
      const formData = new FormData();
      formData.set("file", file);

      const response = await fetch("/api/adhbhut/noon-reports", {
        method: "POST",
        body: formData,
      });
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Could not upload the CSV.");
      }

      setNotice(`Imported ${result.importedCount} report date(s).`);
      setFile(null);
      setReload((
        count) => count + 1);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not upload the CSV.",
      );
    } finally {
      setUploading(false);
    }
  }

  async function updateHeating(date: string, heating: "Yes" | "No") {
    setHeatingDate(date);
    setError("");

    try {
      const response = await fetch("/api/adhbhut/noon-reports", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date, heating }),
      });
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Could not update heating.");
      }

      setReports((current) =>
        current.map((report) =>
          report.date === date ? { ...report, heating } : report,
        ),
      );
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not update heating.",
      );
    } finally {
      setHeatingDate(null);
    }
  }

  const changedHeatingCount = reports.filter(
    (report) =>
      savedHeating[report.date] !== undefined &&
      savedHeating[report.date] !== report.heating,
  ).length;

  const hasHeatingChanges = changedHeatingCount > 0;

  async function saveHeatingChanges() {
    const updates = reports
      .filter(
        (report) =>
          savedHeating[report.date] !== undefined &&
          savedHeating[report.date] !== report.heating,
      )
      .map(({ date, heating }) => ({ date, heating }));

    if (updates.length === 0) return;

    setSavingHeating(true);
    setError("");
    setNotice("");

    try {
      const response = await fetch("/api/adhbhut/noon-reports", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ updates }),
      });
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Could not save Heating changes.");
      }

      const savedReports = result.reports as {
        date: string;
        heating: "Yes" | "No";
        vlsfoCp: number;
        extraVlsfo: number | null;
        vlsfoCritical: boolean;
      }[];
      const savedByDate = new Map(savedReports.map((report) => [report.date, report]));

      setReports((current) =>
        current.map((report) => {
          const saved = savedByDate.get(report.date);
          return saved ? { ...report, ...saved } : report;
        }),
      );
      setSavedHeating((current) => ({
        ...current,
        ...Object.fromEntries(savedReports.map((report) => [report.date, report.heating])),
      }));

      if (result.lastChangedBy) {
        setLastChangedBy(result.lastChangedBy);
      }

      setNotice(
        result.updatedCount === 0
          ? "No Heating changes to save."
          : "Heating changes saved.",
      );
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not save Heating changes.",
      );
    } finally {
      setSavingHeating(false);
    }
  }

  if (!queryInitialized) return;

  return (
    <main className="min-h-svh bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white px-4 py-6 sm:px-8">
        <div className="mx-auto max-w-[1600px]">
          <p className="text-sm font-semibold uppercase text-slate-500">
            MT Adhbhut
          </p>
          <h1 className="mt-1 text-2xl font-bold sm:text-3xl">Noon Reports</h1>
        </div>
      </header>

      <div className="mx-auto grid max-w-[1600px] gap-6 px-4 pb-28 pt-6 sm:px-8">
        <section className="flex flex-wrap items-end gap-4 border-b border-slate-200 pb-6">
          <div>
            <label htmlFor="report-month" className="mb-1 block text-sm font-semibold">
              Month
            </label>
            <select
              id="report-month"
              value={month}
              onChange={(event) => setMonth(Number(event.target.value))}
              className="min-h-11 min-w-40 border border-slate-300 bg-white px-3"
            >
              {months.map((label, index) => (
                <option key={label} value={index + 1}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="report-year" className="mb-1 block text-sm font-semibold">
              Year
            </label>
            <select
              id="report-year"
              value={year}
              onChange={(event) => setYear(Number(event.target.value))}
              className="min-h-11 min-w-28 border border-slate-300 bg-white px-3"
            >
              {years.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </div>

          <form onSubmit={uploadCsv} className="flex flex-wrap items-end gap-2">
            <div>
              <label htmlFor="noon-csv" className="mb-1 block text-sm font-semibold">
                Upload today&apos;s CSV
              </label>
              <input
                id="noon-csv"
                type="file"
                accept=".csv,text/csv"
                onChange={(event) => setFile(event.target.files?.[0] ?? null)}
                className="min-h-11 max-w-full border border-slate-300 bg-white p-2 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={!file || uploading}
              className="min-h-11 bg-sky-800 px-4 font-semibold text-white hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {uploading ? "Uploading..." : "Upload CSV"}
            </button>
          </form>
        <Link
          href={`/vessels/adhbhut/noon-reports/summary?month=${month}&year=${year}`}
          className="grid min-h-11 place-items-center bg-slate-800 px-4 font-semibold text-white hover:bg-slate-700"
        >
  Summary
</Link>
        </section>

        {error && (
          <p role="alert" className="border border-red-200 bg-red-50 p-3 text-red-800">
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className="border border-emerald-200 bg-emerald-50 p-3 text-emerald-800">
            {notice}
          </p>
        )}

        {loading ? (
          <p role="status" className="text-slate-600">Loading reports...</p>
        ) : reports.length === 0 ? (
          <p className="border border-slate-200 bg-white p-6 text-slate-600">
            No data found for {months[month - 1]} {year}.
          </p>
        ) : (
          <div className="overflow-x-auto border border-slate-300 bg-white">
            <table className="w-full min-w-[2500px] border-collapse text-left text-sm">
              <thead className="bg-slate-100">
                <tr>
                  {[
                    "Date",
                    "LPOC",
                    "Loading / Discharge",
                    "NPOC",
                    "VLSFO ROB",
                    "VLSFO Actual Consumed",
                    "Heating",
                    "VLSFO AS Per CP",
                    "Extra VLSFO",
                    "VLSFO Status",
                    "HFHSD ROB",
                    "HFHSD Actual Consumed",
                    "HFHSD AS Per CP",
                    "Extra HFHSD",
                    "HFHSD Status",
                    "Fresh Water ROB",
                    "Fresh Water Actual Consumed",
                    "Fresh Water AS Per CP",
                    "Extra Fresh Water",
                    "Fresh Water Status",
                    "VLSFO Received Qty",
                    "VLSFO Port",
                    "VLSFO Date",
                    "HFHSD Received Qty",
                    "HFHSD Port",
                    "HFHSD Date",
                    "Fresh Water Received Qty",
                    "Fresh Water Port",
                    "Fresh Water Date",
                  ].map((heading) => (
                    <th
                      key={heading}
                      className="whitespace-nowrap border border-slate-300 px-3 py-3 font-semibold"
                    >
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {reports.map((report) => (
                  <tr key={report.date} className="odd:bg-white even:bg-slate-50">
                    <td className="whitespace-nowrap border border-slate-200 px-3 py-2">{report.date}</td>
                    <td className="border border-slate-200 px-3 py-2">{display(report.lpoc)}</td>
                    <td className="border border-slate-200 px-3 py-2">{report.operation}</td>
                    <td className="border border-slate-200 px-3 py-2">{display(report.npoc)}</td>
                    <td className="border border-slate-200 px-3 py-2">{display(report.vlsfoRob)}</td>
                    <td className="border border-slate-200 px-3 py-2">{display(report.vlsfoActual)}</td>
                    <td className="border border-slate-200 px-3 py-2">
                      <select
                        aria-label={`Heating for ${report.date}`}
                        value={report.heating}
                        disabled={heatingDate === report.date}
                        onChange={(event) => {
                          const heating = event.target.value as "Yes" | "No";
                          setReports((current) =>
                            current.map((row) =>
                              row.date === report.date ? { ...row, heating } : row,
                            ),
                          );
                        }}
                        className="min-h-9 border border-slate-300 bg-white px-2"
                      >
                        <option value="No">No</option>
                        <option value="Yes">Yes</option>
                      </select>
                    </td>
                    <td className="border border-slate-200 px-3 py-2">{display(report.vlsfoCp)}</td>
                    <td className="border border-slate-200 px-3 py-2">{display(report.extraVlsfo)}</td>
                    <td className="border border-slate-200 px-3 py-2">{critical(report.vlsfoCritical)}</td>
                    <td className="border border-slate-200 px-3 py-2">{display(report.hfhsdRob)}</td>
                    <td className="border border-slate-200 px-3 py-2">{display(report.hfhsdActual)}</td>
                    <td className="border border-slate-200 px-3 py-2">{display(report.hfhsdCp)}</td>
                    <td className="border border-slate-200 px-3 py-2">{display(report.extraHfhsd)}</td>
                    <td className="border border-slate-200 px-3 py-2">{critical(report.hfhsdCritical)}</td>
                    <td className="border border-slate-200 px-3 py-2">{display(report.freshWaterRob)}</td>
                    <td className="border border-slate-200 px-3 py-2">{display(report.freshWaterActual)}</td>
                    <td className="border border-slate-200 px-3 py-2">{display(report.freshWaterCp)}</td>
                    <td className="border border-slate-200 px-3 py-2">
                      {display(report.extraFreshWater)}
                    </td>
                    <td className="border border-slate-200 px-3 py-2">{critical(report.freshWaterCritical)}</td>
                    <td className="border border-slate-200 px-3 py-2">{report.lastVlsfoReceived.quantity}</td>
                    <td className="border border-slate-200 px-3 py-2">{report.lastVlsfoReceived.port}</td>
                    <td className="border border-slate-200 px-3 py-2">{report.lastVlsfoReceived.date}</td>
                    <td className="border border-slate-200 px-3 py-2">{report.lastHfhsdReceived.quantity}</td>
                    <td className="border border-slate-200 px-3 py-2">{report.lastHfhsdReceived.port}</td>
                    <td className="border border-slate-200 px-3 py-2">{report.lastHfhsdReceived.date}</td>
                    <td className="border border-slate-200 px-3 py-2">{report.lastFreshWaterReceived.quantity}</td>
                    <td className="border border-slate-200 px-3 py-2">{report.lastFreshWaterReceived.port}</td>
                    <td className="border border-slate-200 px-3 py-2">{report.lastFreshWaterReceived.date}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <p className="border-t border-slate-200 pt-4 text-sm text-slate-600">
          Last changed by:{" "}
          <span className="font-semibold text-slate-900">
            {lastChangedBy || "—"}
          </span>
        </p>

        {hasHeatingChanges && (
          <div className="fixed inset-x-4 bottom-4 z-50 flex justify-center sm:inset-x-auto sm:right-6">
            <div
              role="region"
              aria-label="Unsaved Heating changes"
              className="flex items-center gap-4 border border-slate-300 bg-white p-3 shadow-xl"
            >
              <span aria-live="polite" className="text-sm text-slate-700">
                {changedHeatingCount} unsaved{" "}
                {changedHeatingCount === 1 ? "change" : "changes"}
              </span>
              <button
                type="button"
                onClick={saveHeatingChanges}
                disabled={savingHeating}
                className="min-h-11 bg-emerald-700 px-4 font-semibold text-white hover:bg-emerald-600 disabled:cursor-wait disabled:opacity-50"
              >
                {savingHeating ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}