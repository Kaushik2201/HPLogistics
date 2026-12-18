"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { ADHBHUT_PORTS } from "@/lib/adhbhut-ports";

type ChargeField =
  | "gstRate"
  | "berthHireCharges"
  | "pilotageCharges"
  | "portDues"
  | "warphageCharges"
  | "anchorageCharges";

type FormValues = Record<ChargeField, string>;

const emptyValues: FormValues = {
  gstRate: "",
  berthHireCharges: "",
  pilotageCharges: "",
  portDues: "",
  warphageCharges: "",
  anchorageCharges: "",
};

const chargeFields: { name: ChargeField; label: string; max?: number }[] = [
  { name: "gstRate", label: "GST Rate (%)", max: 100 },
  { name: "berthHireCharges", label: "Berth Hire Charges" },
  { name: "pilotageCharges", label: "Pilotage Charges" },
  { name: "portDues", label: "Port Dues" },
  { name: "warphageCharges", label: "Warphage Charges" },
  { name: "anchorageCharges", label: "Anchorage Charges" },
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function readResponse(response: Response): Promise<unknown> {
  const result: unknown = await response.json();

  if (!response.ok) {
    throw new Error(
      isRecord(result) && typeof result.error === "string"
        ? result.error
        : "Could not save port data.",
    );
  }

  return result;
}

export default function AddPortDataPage() {
  const [portName, setPortName] = useState<string>(ADHBHUT_PORTS[0]);
  const [values, setValues] = useState<FormValues>(emptyValues);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  function updateValue(name: ChargeField, value: string) {
    setValues((current) => ({ ...current, [name]: value }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");

    const numbers = Object.values(values).map((value) => Number(value));

    if (
      Object.values(values).some((value) => !value.trim()) ||
      numbers.some((value) => !Number.isFinite(value) || value < 0)
    ) {
      setError("Enter a valid, non-negative number for every charge.");
      return;
    }

    if (Number(values.gstRate) > 100) {
      setError("GST Rate must be between 0 and 100.");
      return;
    }

    setSaving(true);

    try {
      const response = await fetch("/api/adhbhut/port-data", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          portName,
          gstRate: Number(values.gstRate),
          berthHireCharges: Number(values.berthHireCharges),
          pilotageCharges: Number(values.pilotageCharges),
          portDues: Number(values.portDues),
          warphageCharges: Number(values.warphageCharges),
          anchorageCharges: Number(values.anchorageCharges),
        }),
      });

      await readResponse(response);
      setValues({ ...emptyValues });
      setNotice(`Port data saved for ${portName}.`);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not save port data.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="min-h-svh bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white px-4 py-6 sm:px-8">
        <div className="mx-auto max-w-4xl">
          <Link
            href="/vessels/adhbhut/monthly-mis-data"
            className="text-sm font-semibold text-sky-800 hover:text-sky-600"
          >
            &larr; Monthly MIS and ACM Data
          </Link>
          <h1 className="mt-4 text-2xl font-bold sm:text-3xl">
            Add Port Data
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Enter port charges and GST rate. Each port can be added once.
          </p>
        </div>
      </header>

      <div className="mx-auto max-w-4xl px-4 py-6 sm:px-8">
        <form
          onSubmit={submit}
          className="grid gap-5 border border-slate-200 bg-white p-4 shadow-sm sm:p-6"
        >
          <label className="grid gap-1 text-sm font-medium text-slate-700">
            Port Name
            <select
              value={portName}
              onChange={(event) => setPortName(event.target.value)}
              className="min-h-11 w-full border border-slate-300 bg-white px-3 text-base text-slate-900"
            >
              {ADHBHUT_PORTS.map((port) => (
                <option key={port} value={port}>
                  {port}
                </option>
              ))}
            </select>
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            {chargeFields.map((field) => (
              <label
                key={field.name}
                className="grid gap-1 text-sm font-medium text-slate-700"
              >
                {field.label}
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  max={field.max}
                  step="any"
                  required
                  value={values[field.name]}
                  onChange={(event) =>
                    updateValue(field.name, event.target.value)
                  }
                  className="min-h-11 w-full border border-slate-300 bg-white px-3 text-base text-slate-900"
                />
              </label>
            ))}
          </div>

          {error && (
            <p
              role="alert"
              className="border border-red-200 bg-red-50 p-3 text-red-800"
            >
              {error}
            </p>
          )}

          {notice && (
            <p
              role="status"
              className="border border-emerald-200 bg-emerald-50 p-3 text-emerald-800"
            >
              {notice}
            </p>
          )}

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <Link
              href="/vessels/adhbhut/monthly-mis-data/port-data"
              className="inline-grid min-h-11 place-items-center border border-sky-800 px-5 text-center font-semibold text-sky-800 hover:bg-sky-50"
            >
              Display Port Data
            </Link>

            <button
              type="submit"
              disabled={saving}
              className="min-h-11 w-full bg-sky-800 px-5 font-semibold text-white hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
            >
              {saving ? "Saving..." : "Save Port Data"}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}