"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { X } from "lucide-react";
import { ADHBHUT_PORTS } from "@/lib/adhbhut-ports";

type EntryType = "VMS" | "SAP";
type EntryStatus = "Pending" | "Completed";
type VoyageStatus = "Open" | "Closed";
type ActivityType = "Loading" | "Discharging";

type EntryRow = {
  id: string;
  voyageId: string;
  voyageNumber: string;
  voyageStatus: VoyageStatus;
  vesselName: string;
  activityIndex: number;
  portIndex: number;
  activity: ActivityType;
  portCode: string;
  portName: string;
  arrivalDate: string;
  arrivalTime: string;
  berthingDate: string;
  berthingTime: string;
  hoseDisconnectionDate: string;
  hoseDisconnectionTime: string;
  sailingDate: string;
  sailingTime: string;
  cargoGrade: string;
  vmsStatus: EntryStatus;
  sapStatus: EntryStatus;
  vmsRemarks: string;
  sapRemarks: string;
};

const filters = [
  {
    key: "VMS:Pending",
    entryType: "VMS",
    status: "Pending",
    label: "Pending VMS Entry",
  },
  {
    key: "VMS:Completed",
    entryType: "VMS",
    status: "Completed",
    label: "Completed VMS Entry",
  },
  {
    key: "SAP:Pending",
    entryType: "SAP",
    status: "Pending",
    label: "Pending SAP Entry",
  },
  {
    key: "SAP:Completed",
    entryType: "SAP",
    status: "Completed",
    label: "Completed SAP Entry",
  },
] as const;

type FilterKey = (typeof filters)[number]["key"];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isEntryStatus(value: unknown): value is EntryStatus {
  return value === "Pending" || value === "Completed";
}

function isEntryRow(value: unknown): value is EntryRow {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.voyageId === "string" &&
    typeof value.voyageNumber === "string" &&
    (value.voyageStatus === "Open" || value.voyageStatus === "Closed") &&
    typeof value.vesselName === "string" &&
    typeof value.activityIndex === "number" &&
    typeof value.portIndex === "number" &&
    (value.activity === "Loading" || value.activity === "Discharging") &&
    typeof value.portCode === "string" &&
    typeof value.portName === "string" &&
    typeof value.arrivalDate === "string" &&
    typeof value.arrivalTime === "string" &&
    typeof value.berthingDate === "string" &&
    typeof value.berthingTime === "string" &&
    typeof value.hoseDisconnectionDate === "string" &&
    typeof value.hoseDisconnectionTime === "string" &&
    typeof value.sailingDate === "string" &&
    typeof value.sailingTime === "string" &&
    typeof value.cargoGrade === "string" &&
    isEntryStatus(value.vmsStatus) &&
    isEntryStatus(value.sapStatus) &&
    typeof value.vmsRemarks === "string" &&
    typeof value.sapRemarks === "string"
  );
}

function formatDateTime(date: string, time: string): string {
  if (!date) return "—";
  return `${date}${time ? ` · ${time}` : ""}`;
}

function getPortFilterLabel(port: string): string {
  return port === "SSPL" ? "Chennai (SSPL)" : port;
}

async function getErrorMessage(response: Response, fallback: string) {
  const result: unknown = await response.json().catch(() => null);

  return isRecord(result) && typeof result.error === "string"
    ? result.error
    : fallback;
}

export default function VmsSapEntryPage() {
  const [rows, setRows] = useState<EntryRow[]>([]);
  const [activeFilter, setActiveFilter] =
    useState<FilterKey>("VMS:Pending");
  const [selectedPort, setSelectedPort] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const [editRow, setEditRow] = useState<EntryRow | null>(null);
  const [editType, setEditType] = useState<EntryType>("VMS");
  const [editStatus, setEditStatus] = useState<EntryStatus>("Pending");
  const [editRemarks, setEditRemarks] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  const [exportOpen, setExportOpen] = useState(false);
  const [exportFilter, setExportFilter] = useState<FilterKey | "">("");
  const [exportPort, setExportPort] = useState("");
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState("");

  const [voyageSearch, setVoyageSearch] = useState("");

  const currentFilter = filters.find((filter) => filter.key === activeFilter)!;

  useEffect(() => {
    let cancelled = false;

    async function loadRows() {
      setLoading(true);
      setPageError("");

      try {
        const response = await fetch("/api/adhbhut/vms-sap-entry", {
          cache: "no-store",
        });

        if (!response.ok) {
          throw new Error(
            await getErrorMessage(response, "Could not load VMS/SAP entries."),
          );
        }

        const result: unknown = await response.json();

        if (
          !isRecord(result) ||
          !Array.isArray(result.rows) ||
          !result.rows.every(isEntryRow)
        ) {
          throw new Error("The server returned invalid VMS/SAP entry data.");
        }

        if (!cancelled) setRows(result.rows);
      } catch (cause) {
        if (!cancelled) {
          setPageError(
            cause instanceof Error
              ? cause.message
              : "Could not load VMS/SAP entries.",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadRows();

    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  useEffect(() => {
    if (!editRow) return;

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setEditRow(null);
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", closeOnEscape);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [editRow]);

  const visibleRows = useMemo(
    () =>
      rows.filter((row) => {
        const rowStatus =
          currentFilter.entryType === "VMS" ? row.vmsStatus : row.sapStatus;

        const searchTerm = voyageSearch.trim().toLowerCase();

        return (
          rowStatus === currentFilter.status &&
          (selectedPort === "ALL" || row.portCode === selectedPort) &&
          (!searchTerm || row.voyageNumber.toLowerCase().includes(searchTerm))
        );
      }),
    [rows, currentFilter, selectedPort, voyageSearch],
  );

  function openEditor(row: EntryRow) {
    const entryType = currentFilter.entryType;

    setEditType(entryType);
    setEditStatus(entryType === "VMS" ? row.vmsStatus : row.sapStatus);
    setEditRemarks(entryType === "VMS" ? row.vmsRemarks : row.sapRemarks);
    setSaveError("");
    setEditRow(row);
  }

  async function saveEntry() {
    if (!editRow) return;

    setSaving(true);
    setSaveError("");

    try {
      const response = await fetch("/api/adhbhut/vms-sap-entry", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          voyageId: editRow.voyageId,
          activityIndex: editRow.activityIndex,
          portIndex: editRow.portIndex,
          expectedActivity: editRow.activity,
          expectedPort: editRow.portCode,
          expectedArrivalDate: editRow.arrivalDate,
          entryType: editType,
          status: editStatus,
          remarks: editRemarks,
        }),
      });

      if (!response.ok) {
        throw new Error(
          await getErrorMessage(response, "Could not save this entry."),
        );
      }

      setEditRow(null);
      setReloadKey((key) => key + 1);
    } catch (cause) {
      setSaveError(
        cause instanceof Error ? cause.message : "Could not save this entry.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function exportExcel() {
    const selectedExport = filters.find(
      (filter) => filter.key === exportFilter,
    );

    if (!selectedExport || !exportPort) {
      setExportError("Select an entry type, status, and port.");
      return;
    }

    setExporting(true);
    setExportError("");

    try {
      const query = new URLSearchParams({
        export: "excel",
        type: selectedExport.entryType,
        status: selectedExport.status,
        port: exportPort,
      });

      const response = await fetch(
        `/api/adhbhut/vms-sap-entry?${query.toString()}`,
        { cache: "no-store" },
      );

      if (!response.ok) {
        throw new Error(
          await getErrorMessage(response, "Could not export the Excel file."),
        );
      }

      const file = await response.blob();
      const objectUrl = window.URL.createObjectURL(file);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = `VMS_SAP_${selectedExport.entryType}_${selectedExport.status}_${exportPort}.xlsx`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(objectUrl);
    } catch (cause) {
      setExportError(
        cause instanceof Error
          ? cause.message
          : "Could not export the Excel file.",
      );
    } finally {
      setExporting(false);
    }
  }

  function statusForRow(row: EntryRow): EntryStatus {
    return currentFilter.entryType === "VMS" ? row.vmsStatus : row.sapStatus;
  }

  function remarksForRow(row: EntryRow): string {
    return currentFilter.entryType === "VMS"
      ? row.vmsRemarks
      : row.sapRemarks;
  }

  function displayedStatus(row: EntryRow): EntryStatus {
    return currentFilter.entryType === "VMS" ? row.vmsStatus : row.sapStatus;
  }

  return (
    <main className="min-h-svh bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white px-4 py-6 sm:px-8">
        <div className="mx-auto max-w-[1600px]">
          <Link
            href="/vessels/adhbhut"
            className="text-sm font-semibold text-sky-800 hover:text-sky-600"
          >
            &larr; MT Adhbhut
          </Link>
          <h1 className="mt-4 text-2xl font-bold sm:text-3xl">
            VMS and SAP Entry
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Review voyage port activities, update entry status and remarks, or
            export the selected port entries.
          </p>
        </div>
      </header>

      <div className="mx-auto grid max-w-[1600px] gap-5 px-4 py-6 sm:px-8">
        <section
          aria-label="VMS and SAP entry status filters"
          className="grid grid-cols-2 gap-2 lg:grid-cols-4"
        >
          {filters.map((filter) => (
            <button
              key={filter.key}
              type="button"
              onClick={() => setActiveFilter(filter.key)}
              aria-pressed={activeFilter === filter.key}
              className={`min-h-12 border px-3 py-2 text-sm font-semibold ${
                activeFilter === filter.key
                  ? "border-sky-800 bg-sky-800 text-white"
                  : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
              }`}
            >
              {filter.label}
            </button>
          ))}
        </section>

        <section className="grid gap-4 border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-[minmax(12rem,1fr)_minmax(14rem,1fr)_auto] lg:items-end">
          <label className="grid gap-1 text-sm font-semibold text-slate-700">
            Filter by port
            <select
              value={selectedPort}
              onChange={(event) => setSelectedPort(event.target.value)}
              className="min-h-11 w-full border border-slate-300 bg-white px-3 text-base"
            >
              <option value="ALL">All ports</option>
              {ADHBHUT_PORTS.map((port) => (
                <option key={port} value={port}>
                  {getPortFilterLabel(port)}
                </option>
              ))}
            </select>
          </label>

          <label className="grid gap-1 text-sm font-semibold text-slate-700">
            Search by voyage number
            <input
              type="search"
              value={voyageSearch}
              onChange={(event) => setVoyageSearch(event.target.value)}
              placeholder="Enter voyage number"
              className="min-h-11 w-full border border-slate-300 bg-white px-3 text-base"
            />
          </label>

          <button
            type="button"
            onClick={() => {
              setExportOpen((open) => !open);
              setExportError("");
            }}
            aria-expanded={exportOpen}
            className="min-h-11 bg-emerald-700 px-5 font-semibold text-white hover:bg-emerald-800"
          >
            Export to Excel
          </button>
        </section>

        {exportOpen && (
          <section className="grid gap-4 border border-emerald-200 bg-emerald-50 p-4 sm:grid-cols-2 sm:p-5">
            <label className="grid gap-1 text-sm font-semibold text-slate-700">
              Entry status to export
              <select
                value={exportFilter}
                onChange={(event) => {
                  const value = event.target.value;
                  if (filters.some((filter) => filter.key === value)) {
                    setExportFilter(value as FilterKey);
                  } else {
                    setExportFilter("");
                  }
                  setExportPort("");
                  setExportError("");
                }}
                className="min-h-11 w-full border border-slate-300 bg-white px-3 text-base"
              >
                <option value="">Select an entry status</option>
                {filters.map((filter) => (
                  <option key={filter.key} value={filter.key}>
                    {filter.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="grid gap-1 text-sm font-semibold text-slate-700">
              Port
              <select
                value={exportPort}
                disabled={!exportFilter}
                onChange={(event) => setExportPort(event.target.value)}
                className="min-h-11 w-full border border-slate-300 bg-white px-3 text-base disabled:bg-slate-100"
              >
                <option value="">Select a port</option>
                {ADHBHUT_PORTS.map((port) => (
                  <option key={port} value={port}>
                    {getPortFilterLabel(port)}
                  </option>
                ))}
              </select>
            </label>

            {exportError && (
              <p
                role="alert"
                className="border border-red-200 bg-white p-3 text-red-800 sm:col-span-2"
              >
                {exportError}
              </p>
            )}

            <div className="flex flex-col gap-2 sm:col-span-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setExportOpen(false)}
                className="min-h-11 border border-slate-300 bg-white px-5 font-semibold text-slate-700 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void exportExcel()}
                disabled={!exportFilter || !exportPort || exporting}
                className="min-h-11 bg-emerald-700 px-5 font-semibold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {exporting ? "Generating..." : "Download Excel"}
              </button>
            </div>
          </section>
        )}

        {pageError && (
          <p
            role="alert"
            className="border border-red-200 bg-red-50 p-4 text-red-800"
          >
            {pageError}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold">{currentFilter.label}</h2>
          <span className="text-sm text-slate-600">
            {visibleRows.length} entr{visibleRows.length === 1 ? "y" : "ies"}
          </span>
        </div>

        {loading ? (
          <p role="status" className="py-5 text-slate-600">
            Loading entries...
          </p>
        ) : !pageError && visibleRows.length === 0 ? (
          <p className="border border-slate-200 bg-white p-6 text-slate-600">
            No {currentFilter.label.toLowerCase()} records found
            {selectedPort !== "ALL"
              ? ` for ${getPortFilterLabel(selectedPort)}`
              : ""}
            .
          </p>
        ) : (
          <>
            <div className="hidden overflow-x-auto border border-slate-200 bg-white md:block">
              <table className="w-full min-w-362.5 table-fixed border-collapse text-left text-sm">
                <thead className="bg-amber-200 text-slate-900">
                  <tr>
                    <th className="border border-slate-300 p-2">Sr. No.</th>
                    <th className="border border-slate-300 p-2">Vessel Name</th>
                    <th className="border border-slate-300 p-2">HPCL Voy No.</th>
                    <th className="border border-slate-300 p-2">Activity</th>
                    <th className="border border-slate-300 p-2">Port Name</th>
                    <th className="border border-slate-300 p-2">Arrival Date &amp; Time</th>
                    <th className="border border-slate-300 p-2">Berthing Date &amp; Time</th>
                    <th className="border border-slate-300 p-2">Hose Disconnection Date &amp; Time</th>
                    <th className="border border-slate-300 p-2">Sailing Date &amp; Time</th>
                    <th className="border border-slate-300 p-2">Cargo Grades</th>
                    <th className="border border-slate-300 p-2">Status</th>
                    <th className="border border-slate-300 p-2">Remarks</th>
                    <th className="border border-slate-300 p-2">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleRows.map((row, index) => (
                    <tr key={row.id} className="even:bg-amber-50/50">
                      <td className="border border-slate-200 p-2 text-center">
                        {index + 1}
                      </td>
                      <td className="border border-slate-200 p-2">{row.vesselName}</td>
                      <td className="border border-slate-200 p-2">{row.voyageNumber}</td>
                      <td className="border border-slate-200 p-2">
                        {row.activity === "Loading" ? "LOAD" : "DISCHARGE"}
                      </td>
                      <td className="border border-slate-200 p-2">{row.portName}</td>
                      <td className="border border-slate-200 p-2">
                        {formatDateTime(row.arrivalDate, row.arrivalTime)}
                      </td>
                      <td className="border border-slate-200 p-2">
                        {formatDateTime(row.berthingDate, row.berthingTime)}
                      </td>
                      <td className="border border-slate-200 p-2">
                        {formatDateTime(
                          row.hoseDisconnectionDate,
                          row.hoseDisconnectionTime,
                        )}
                      </td>
                      <td className="border border-slate-200 p-2">
                        {formatDateTime(row.sailingDate, row.sailingTime)}
                      </td>
                      <td className="border border-slate-200 p-2">
                        {row.cargoGrade || "—"}
                      </td>
                      <td className="border border-slate-200 p-2 font-semibold">
                        {displayedStatus(row)}
                      </td>
                      <td className="w-64 max-w-64 break-all whitespace-pre-wrap border border-slate-200 p-2 align-top">
                        {remarksForRow(row) || "—"}
                      </td>
                      <td className="border border-slate-200 p-2">
                        <button
                          type="button"
                          onClick={() => openEditor(row)}
                          className="min-h-9 border border-sky-800 px-3 font-semibold text-sky-800 hover:bg-sky-50"
                        >
                          Edit
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="grid gap-3 md:hidden">
              {visibleRows.map((row, index) => (
                <article
                  key={row.id}
                  className="border border-slate-200 bg-white p-4 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold uppercase text-slate-500">
                        Entry {index + 1} ·{" "}
                        {row.activity === "Loading" ? "LOAD" : "DISCHARGE"}
                      </p>
                      <h3 className="mt-1 break-all font-bold">
                        {row.voyageNumber}
                      </h3>
                    </div>
                    <span className="shrink-0 rounded-full bg-slate-100 px-2 py-1 text-xs font-semibold">
                      {displayedStatus(row)}
                    </span>
                  </div>

                  <dl className="mt-4 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
                    <div>
                      <dt className="text-slate-500">Vessel</dt>
                      <dd className="font-medium">{row.vesselName}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Port</dt>
                      <dd className="font-medium">{row.portName}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Arrival</dt>
                      <dd className="font-medium">
                        {formatDateTime(row.arrivalDate, row.arrivalTime)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Berthing</dt>
                      <dd className="font-medium">
                        {formatDateTime(row.berthingDate, row.berthingTime)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Hose Disconnection</dt>
                      <dd className="font-medium">
                        {formatDateTime(
                          row.hoseDisconnectionDate,
                          row.hoseDisconnectionTime,
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Sailing</dt>
                      <dd className="font-medium">
                        {formatDateTime(row.sailingDate, row.sailingTime)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Cargo Grades</dt>
                      <dd className="font-medium">
                        {row.cargoGrade || "—"}
                      </dd>
                    </div>
                    <div className="sm:col-span-2">
                      <dt className="text-slate-500">Remarks</dt>
                      <dd className="break-all whitespace-pre-wrap font-medium">
                        {remarksForRow(row) || "—"}
                      </dd>
                    </div>
                  </dl>

                  <button
                    type="button"
                    onClick={() => openEditor(row)}
                    className="mt-4 min-h-11 w-full bg-sky-800 px-4 font-semibold text-white hover:bg-sky-700"
                  >
                    Edit Status and Remarks
                  </button>
                </article>
              ))}
            </div>
          </>
        )}
      </div>

      {editRow && (
        <div className="fixed inset-0 z-100 flex items-center justify-center p-3 sm:p-6">
          <button
            type="button"
            aria-label="Close edit dialog"
            onClick={() => setEditRow(null)}
            className="absolute inset-0 bg-slate-950/60"
          />

          <section
            role="dialog"
            aria-modal="true"
            aria-label={`Edit ${editType} entry for ${editRow.voyageNumber}`}
            className="relative z-10 max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-xl bg-white p-5 shadow-2xl sm:p-7"
          >
            <header className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <p className="text-sm font-semibold uppercase text-slate-500">
                  {editType} Entry
                </p>
                <h2 className="mt-1 break-all text-xl font-bold">
                  {editRow.voyageNumber} · {editRow.portName}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setEditRow(null)}
                aria-label="Close edit dialog"
                className="grid size-10 shrink-0 place-items-center rounded-full border border-slate-300 hover:bg-slate-100"
              >
                <X size={20} />
              </button>
            </header>

            <div className="mt-5 grid gap-4">
              <p className="text-sm text-slate-600">
                {editType === "SAP"
                  ? `Voyage status: ${editRow.voyageStatus}`
                  : `Activity: ${
                      editRow.activity === "Loading" ? "Load" : "Discharge"
                    } · ${editRow.portName}`}
              </p>

              <label className="grid gap-1 text-sm font-semibold text-slate-700">
                {editType} Entry Status
                <select
                  value={editStatus}
                  onChange={(event) =>
                    setEditStatus(
                      event.target.value === "Completed"
                        ? "Completed"
                        : "Pending",
                    )
                  }
                  className="min-h-11 w-full border border-slate-300 bg-white px-3 text-base"
                >
                  <option value="Pending">Pending</option>
                  <option value="Completed">Completed</option>
                </select>
              </label>

              <label className="grid gap-1 text-sm font-semibold text-slate-700">
                {editType} Remarks
                <textarea
                  value={editRemarks}
                  onChange={(event) => setEditRemarks(event.target.value)}
                  maxLength={2000}
                  rows={5}
                  className="w-full resize-y border border-slate-300 bg-white p-3 text-base font-normal"
                  placeholder="Enter remarks"
                />
              </label>

              {saveError && (
                <p
                  role="alert"
                  className="border border-red-200 bg-red-50 p-3 text-red-800"
                >
                  {saveError}
                </p>
              )}

              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setEditRow(null)}
                  disabled={saving}
                  className="min-h-11 border border-slate-300 px-5 font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void saveEntry()}
                  disabled={saving}
                  className="min-h-11 bg-sky-800 px-5 font-semibold text-white hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {saving ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}