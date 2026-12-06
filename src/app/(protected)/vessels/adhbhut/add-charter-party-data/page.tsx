"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";

type CharterPartyData = {
  vesselName: string;
  seaPassageSpeed: string;
  speedDetails: {
    guaranteed: string;
    economic: string;
    maximumSafe: string;
  };
  speedConsumption: {
    speedCondition: string;
    voyageCondition: string;
    vlsfo: number;
    hsfo: number | null;
    mgo: number;
  }[];
  operations: {
    item: string;
    operation: string;
    fo: number | "N/A";
    hfhsd: number | "N/A";
  }[];
  cargoHeating: string;
  cargoTemperature: string;
  maximumDischargeRate: string;
};

type FieldValue = string | number | null;

function updateAtPath<T>(source: T, path: string, value: FieldValue): T {
  const [head, ...rest] = path.split(".");

  if (Array.isArray(source)) {
    const copy = [...source];
    const index = Number(head);
    copy[index] = rest.length
      ? updateAtPath(copy[index], rest.join("."), value)
      : value;
    return copy as T;
  }

  if (typeof source === "object" && source !== null) {
    const copy = { ...(source as Record<string, unknown>) };
    copy[head] = rest.length
      ? updateAtPath(copy[head], rest.join("."), value)
      : value;
    return copy as T;
  }

  return source;
}

function EditableValue({
  label,
  value,
  editing,
  numeric = false,
  nullable = false,
  numberOrNA = false,
  onChange,
}: {
  label: string;
  value: FieldValue;
  editing: boolean;
  numeric?: boolean;
  nullable?: boolean;
  numberOrNA?: boolean;
  onChange: (value: FieldValue) => void;
}) {
  if (!editing) {
    return <>{value === null ? "—" : value}</>;
  }

  const inputValue = value === null ? "" : String(value);

  return (
    <input
      aria-label={label}
      type={numeric && !numberOrNA ? "number" : "text"}
      inputMode={numeric || numberOrNA ? "decimal" : undefined}
      step={numeric && !numberOrNA ? "any" : undefined}
      placeholder={numberOrNA ? "Number or N/A" : undefined}
      value={inputValue}
      onChange={(event) => {
        const raw = event.currentTarget.value;

        if (numberOrNA) {
          if (raw === "N/A") onChange("N/A");
          else if (raw === "") onChange(null);
          else onChange(Number(raw));
        } else if (numeric) {
          if (raw === "") onChange(nullable ? null : 0);
          else onChange(Number(raw));
        } else {
          onChange(raw);
        }
      }}
      className="min-h-10 w-full min-w-20 border border-sky-300 bg-white px-2 py-1 text-slate-900 outline-none focus:border-sky-700"
    />
  );
}

function DataTable({
  headers,
  rows,
}: {
  headers: string[];
  rows: { key: string; cells: ReactNode[] }[];
}) {
  return (
    <div className="overflow-x-auto border border-slate-300 bg-white">
      <table className="w-full min-w-160 border-collapse text-left text-sm">
        <thead>
          <tr>
            {headers.map((header) => (
              <th
                key={header}
                className="border border-slate-300 bg-slate-100 px-4 py-3 font-semibold text-slate-800"
              >
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key}>
              {row.cells.map((cell, index) => (
                <td
                  key={`${row.key}-${index}`}
                  className="border border-slate-300 px-4 py-3 align-top"
                >
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function AddCharterPartyDataPage() {
  const [data, setData] = useState<CharterPartyData | null>(null);
  const [originalData, setOriginalData] = useState<CharterPartyData | null>(null);
  const [lastChangedBy, setLastChangedBy] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadData() {
      try {
        const response = await fetch("/api/adhbhut/charter-party", {
          cache: "no-store",
        });
        const result = await response.json();

        if (!response.ok) {
          throw new Error(result.error || "Could not load charter-party data.");
        }

        if (!cancelled) {
          setData(result.data);
          setOriginalData(result.data);
          setLastChangedBy(result.lastChangedBy);
        }
      } catch (cause) {
        if (!cancelled) {
          setError(
            cause instanceof Error
              ? cause.message
              : "Could not load charter-party data.",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadData();
    return () => {
      cancelled = true;
    };
  }, []);

  function changeField(path: string, value: FieldValue) {
    setData((current) => (current ? updateAtPath(current, path, value) : current));
    setMessage("");
  }

  function field(
    label: string,
    path: string,
    value: FieldValue,
    options: { numeric?: boolean; nullable?: boolean; numberOrNA?: boolean } = {},
  ) {
    return (
      <EditableValue
        label={label}
        value={value}
        editing={editing}
        onChange={(nextValue) => changeField(path, nextValue)}
        {...options}
      />
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!data || !originalData) return;

    if (JSON.stringify(data) === JSON.stringify(originalData)) {
      setMessage("No changes to submit.");
      return;
    }

    if (!window.confirm("Do you want to submit these changes?")) return;

    setSaving(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch("/api/adhbhut/charter-party", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Could not save changes.");
      }

      setData(result.data);
      setOriginalData(result.data);
      setLastChangedBy(result.lastChangedBy);
      setEditing(false);
      setMessage(
        result.changed ? "Changes saved." : "No values had changed.",
      );
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not save changes.",
      );
    } finally {
      setSaving(false);
    }
  }

  function cancelEditing() {
    setData(originalData);
    setEditing(false);
    setError("");
    setMessage("");
  }

  const changed =
    data !== null &&
    originalData !== null &&
    JSON.stringify(data) !== JSON.stringify(originalData);

  if (loading) {
    return (
      <main className="min-h-svh bg-slate-50 p-8 text-slate-700" role="status">
        Loading charter-party data...
      </main>
    );
  }

  if (!data) {
    return (
      <main className="min-h-svh bg-slate-50 p-8 text-red-800" role="alert">
        {error || "Could not load charter-party data."}
      </main>
    );
  }

  return (
    <main className="min-h-svh bg-slate-50 text-slate-900">
      <form onSubmit={handleSubmit}>
        <header className="border-b border-slate-200 bg-white px-4 py-6 sm:px-8">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4">
            <div>
              <Link
                href="/vessels/adhbhut"
                className="text-sm font-semibold text-sky-800 hover:text-sky-600"
              >
                &larr; MT Adhbhut
              </Link>
              <p className="mt-5 text-sm font-semibold uppercase text-slate-500">
                Annexure-2 · Part I
              </p>
              <h1 className="mt-1 text-2xl font-bold sm:text-3xl">
                Technical Bid - Bunker Details
              </h1>
            </div>

            <div className="flex gap-2">
              {editing ? (
                <>
                  <button
                    type="button"
                    onClick={cancelEditing}
                    disabled={saving}
                    className="min-h-10 border border-slate-400 px-4 font-semibold hover:bg-slate-100 disabled:opacity-60"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving || !changed}
                    className="min-h-10 bg-sky-800 px-4 font-semibold text-white hover:bg-sky-700 disabled:opacity-50"
                  >
                    {saving ? "Submitting..." : "Submit"}
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setEditing(true);
                    setMessage("");
                    setError("");
                  }}
                  className="min-h-10 bg-sky-800 px-4 font-semibold text-white hover:bg-sky-700"
                >
                  Edit
                </button>
              )}
            </div>
          </div>
        </header>

        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-8 sm:px-8">
          {error && (
            <p role="alert" className="border border-red-200 bg-red-50 p-4 text-red-800">
              {error}
            </p>
          )}
          {message && (
            <p role="status" className="border border-emerald-200 bg-emerald-50 p-4 text-emerald-800">
              {message}
            </p>
          )}

          <section aria-labelledby="vessel-speed-heading">
            <h2 id="vessel-speed-heading" className="mb-3 text-lg font-bold">
              Vessel and speed details
            </h2>
            <DataTable
              headers={["Item", "Details", "Value"]}
              rows={[
                {
                  key: "vessel-name",
                  cells: [
                    "1",
                    "Name of the vessel",
                    field("Vessel name", "vesselName", data.vesselName),
                  ],
                },
                {
                  key: "sea-passage-speed",
                  cells: [
                    "2",
                    "Guaranteed speed in sea passage",
                    field("Sea passage speed", "seaPassageSpeed", data.seaPassageSpeed),
                  ],
                },
                {
                  key: "speed-guaranteed",
                  cells: [
                    "3A",
                    "Guaranteed speed",
                    field("Guaranteed speed", "speedDetails.guaranteed", data.speedDetails.guaranteed),
                  ],
                },
                {
                  key: "speed-economic",
                  cells: [
                    "3B",
                    "Economic speed of the vessel",
                    field("Economic speed", "speedDetails.economic", data.speedDetails.economic),
                  ],
                },
                {
                  key: "speed-maximum",
                  cells: [
                    "3C",
                    "Maximum safe speed of the vessel",
                    field("Maximum safe speed", "speedDetails.maximumSafe", data.speedDetails.maximumSafe),
                  ],
                },
              ]}
            />
          </section>

          <section aria-labelledby="speed-consumption-heading">
            <h2 id="speed-consumption-heading" className="mb-1 text-lg font-bold">
              Bunker consumption by speed
            </h2>
            <p className="mb-3 text-sm text-slate-600">
              Bunker consumption in MT/day. HSFO values are blank in the source.
            </p>
            <DataTable
              headers={[
                "Speed condition",
                "Voyage condition",
                "VLSFO (MT/day)",
                "HSFO (MT/day)",
                "MGO (MT/day)",
              ]}
              rows={data.speedConsumption.map((row, index) => ({
                key: `speed-${index}`,
                cells: [
                  field(
                    `Speed condition ${index + 1}`,
                    `speedConsumption.${index}.speedCondition`,
                    row.speedCondition,
                  ),
                  field(
                    `Voyage condition ${index + 1}`,
                    `speedConsumption.${index}.voyageCondition`,
                    row.voyageCondition,
                  ),
                  field(
                    `VLSFO consumption ${index + 1}`,
                    `speedConsumption.${index}.vlsfo`,
                    row.vlsfo,
                    { numeric: true },
                  ),
                  field(
                    `HSFO consumption ${index + 1}`,
                    `speedConsumption.${index}.hsfo`,
                    row.hsfo,
                    { numeric: true, nullable: true },
                  ),
                  field(
                    `MGO consumption ${index + 1}`,
                    `speedConsumption.${index}.mgo`,
                    row.mgo,
                    { numeric: true },
                  ),
                ],
              }))}
            />
          </section>

          <section aria-labelledby="operations-heading">
            <h2 id="operations-heading" className="mb-1 text-lg font-bold">
              Bunker consumption during operations
            </h2>
            <p className="mb-3 text-sm text-slate-600">All figures in MT/day.</p>
            <DataTable
              headers={["Item", "Operation", "FO", "HFHSD"]}
              rows={data.operations.map((row, index) => ({
                key: `operation-${index}`,
                cells: [
                  row.item,
                  field(
                    `Operation ${index + 1}`,
                    `operations.${index}.operation`,
                    row.operation,
                  ),
                  field(
                    `FO consumption ${index + 1}`,
                    `operations.${index}.fo`,
                    row.fo,
                    { numberOrNA: true },
                  ),
                  field(
                    `HFHSD consumption ${index + 1}`,
                    `operations.${index}.hfhsd`,
                    row.hfhsd,
                    { numberOrNA: true },
                  ),
                ],
              }))}
            />
          </section>

          <section aria-labelledby="cargo-heading">
            <h2 id="cargo-heading" className="mb-3 text-lg font-bold">
              Cargo heating and discharge
            </h2>
            <p className="mb-3 text-sm text-slate-600">All figures in MT/day.</p>
            <DataTable
              headers={["Item", "Details", "Value"]}
              rows={[
                {
                  key: "cargo-heating",
                  cells: [
                    "5",
                    "Bunker consumption for heating cargo",
                    field("Cargo heating", "cargoHeating", data.cargoHeating),
                  ],
                },
                {
                  key: "cargo-temperature",
                  cells: [
                    "6",
                    "Bunker consumption for maintaining loaded cargo temperature",
                    field("Cargo temperature", "cargoTemperature", data.cargoTemperature),
                  ],
                },
                {
                  key: "discharge-rate",
                  cells: [
                    "7",
                    "Maximum discharge rate",
                    field("Maximum discharge rate", "maximumDischargeRate", data.maximumDischargeRate),
                  ],
                },
              ]}
            />
          </section>

          <p className="border-t border-slate-300 pt-4 text-sm text-slate-600">
            Last changed by:{" "}
            <span className="font-semibold text-slate-900">
              {lastChangedBy || "Not recorded"}
            </span>
          </p>
        </div>
      </form>
    </main>
  );
}