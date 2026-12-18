"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { ADHBHUT_PORTS } from "@/lib/adhbhut-ports";

const PORTS = ADHBHUT_PORTS;

type YesNo = "Yes" | "No";

type ActivityType = "Loading" | "Discharging";

type Voyage = {
  id: string;
  voyageNumber: string;
  status: "Open" | "Closed";
};

type Product = {
  id: string;
  name: string;
};

type Bunker = {
  vlsfo: string;
  hfhsd: string;
  freshWater: string;
};

type ProductMovement = {
  key: string;
  productId: string;
  quantity: string;
};

type ConditionalDetail = {
  answer: YesNo;
  duration: string;
  reason: string;
};

type PortDetail = {
  key: string;
  port: string;
  arrivalDate: string;
  arrivalTime: string;
  arrivalBunker: Bunker;
  berthingDate: string;
  berthingTime: string;
  products: ProductMovement[];
  hoseDisconnectionDate: string;
  hoseDisconnectionTime: string;
  sailingDate: string;
  sailingTime: string;
  departureBunker: Bunker;
  nextPort: string;
  delay: ConditionalDetail;
  offHire: ConditionalDetail;
  vmsEntryDone: YesNo;
  sapEntryDone: YesNo;
  vmsRemarks: string;
  sapRemarks: string;
};

type ActivityRow = {
  key: string;
  activity: ActivityType;
  portDetails: PortDetail[];
};

function newBunker(): Bunker {
  return { vlsfo: "", hfhsd: "", freshWater: "" };
}

function newConditionalDetail(): ConditionalDetail {
  return { answer: "No", duration: "", reason: "" };
}

function newProductMovement(): ProductMovement {
  return { key: crypto.randomUUID(), productId: "", quantity: "" };
}

function newPortDetail(): PortDetail {
  return {
    key: crypto.randomUUID(),
    port: PORTS[0],
    arrivalDate: "",
    arrivalTime: "",
    arrivalBunker: newBunker(),
    berthingDate: "",
    berthingTime: "",
    products: [newProductMovement()],
    hoseDisconnectionDate: "",
    hoseDisconnectionTime: "",
    sailingDate: "",
    sailingTime: "",
    departureBunker: newBunker(),
    nextPort: PORTS[0],
    delay: newConditionalDetail(),
    offHire: newConditionalDetail(),
    vmsEntryDone: "No",
    sapEntryDone: "No",
    vmsRemarks: "",
    sapRemarks: "",
  };
}

function newActivity(): ActivityRow {
  return {
    key: crypto.randomUUID(),
    activity: "Loading",
    portDetails: [newPortDetail()],
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function parseResponse(response: Response): Promise<unknown> {
  const result: unknown = await response.json();

  if (!response.ok) {
    throw new Error(
      isRecord(result) && typeof result.error === "string"
        ? result.error
        : "The request could not be completed.",
    );
  }

  return result;
}

function TextField({
  label,
  value,
  onChange,
  type = "text",
  required = true,
  min,
  step,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: "text" | "date" | "time" | "number";
  required?: boolean;
  min?: string;
  step?: string;
}) {
  const inputType = type === "date" || type === "time" ? "text" : type;
  const inputValue = type === "date" ? formatDateForInput(value) : value;

  return (
    <label className="grid gap-1 text-sm font-medium text-slate-700">
      {label}
      <input
        type={inputType}
        inputMode={type === "date" || type === "time" ? "text" : undefined}
        value={inputValue}
        onChange={(event) => {
          const nextValue = event.target.value;
          onChange(type === "date" ? parseDateFromInput(nextValue) : nextValue);
        }}
        required={required}
        min={type === "number" ? min : undefined}
        step={type === "number" ? step : undefined}
        maxLength={type === "date" ? 10 : type === "time" ? 5 : undefined}
        pattern={
          type === "date"
            ? "\\d{2}-\\d{2}-\\d{4}"
            : type === "time"
              ? "(?:[01]\\d|2[0-3]):[0-5]\\d"
              : undefined
        }
        placeholder={
          type === "date"
            ? "DD-MM-YYYY"
            : type === "time"
              ? "HH:mm"
              : undefined
        }
        className="min-h-10 w-full border border-slate-300 bg-white px-3 text-slate-900"
      />
    </label>
  );
}

function SelectField({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: readonly string[];
  onChange: (value: string) => void;
}) {
  return (
    <label className="grid gap-1 text-sm font-medium text-slate-700">
      {label}
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="min-h-10 w-full border border-slate-300 bg-white px-3 text-slate-900"
      >
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </label>
  );
}

function BunkerFields({
  title,
  value,
  onChange,
}: {
  title: string;
  value: Bunker;
  onChange: (value: Bunker) => void;
}) {
  return (
    <fieldset className="grid gap-3 border border-slate-200 p-4">
      <legend className="px-1 font-semibold text-slate-800">{title}</legend>
      <div className="grid gap-3 sm:grid-cols-3">
        <TextField
          label="VLSFO (MT)"
          type="number"
          min="0"
          step="any"
          value={value.vlsfo}
          onChange={(vlsfo) => onChange({ ...value, vlsfo })}
        />
        <TextField
          label="HFHSD (MT)"
          type="number"
          min="0"
          step="any"
          value={value.hfhsd}
          onChange={(hfhsd) => onChange({ ...value, hfhsd })}
        />
        <TextField
          label="Fresh Water (MT)"
          type="number"
          min="0"
          step="any"
          value={value.freshWater}
          onChange={(freshWater) => onChange({ ...value, freshWater })}
        />
      </div>
    </fieldset>
  );
}

function inputText(value: unknown, fallback = ""): string {
  if (typeof value === "string") return value;
  if (typeof value === "number" && Number.isFinite(value)) {
    return String(value);
  }
  return fallback;
}

function hydrateBunker(value: unknown): Bunker {
  const bunker = isRecord(value) ? value : {};

  return {
    vlsfo: inputText(bunker.vlsfo),
    hfhsd: inputText(bunker.hfhsd),
    freshWater: inputText(bunker.freshWater),
  };
}

function hydrateConditional(value: unknown): ConditionalDetail {
  const detail = isRecord(value) ? value : {};

  return {
    answer: detail.answer === "Yes" ? "Yes" : "No",
    duration: inputText(detail.duration),
    reason: inputText(detail.reason),
  };
}

function hydrateActivities(value: unknown): ActivityRow[] {
  if (!Array.isArray(value)) return [newActivity()];

  const hydrated = value.flatMap((activityValue): ActivityRow[] => {
    if (
      !isRecord(activityValue) ||
      (activityValue.activity !== "Loading" &&
        activityValue.activity !== "Discharging") ||
      !Array.isArray(activityValue.portDetails)
    ) {
      return [];
    }

    const portDetails = activityValue.portDetails.flatMap(
      (portValue): PortDetail[] => {
        if (!isRecord(portValue)) return [];

        const products = Array.isArray(portValue.products)
          ? portValue.products.flatMap(
              (productValue): ProductMovement[] => {
                if (!isRecord(productValue)) return [];

                return [
                  {
                    key: crypto.randomUUID(),
                    productId: inputText(productValue.productId),
                    quantity: inputText(productValue.quantity),
                  },
                ];
              },
            )
          : [];

        return [
          {
            key: crypto.randomUUID(),
            port: inputText(portValue.port, PORTS[0]),
            arrivalDate: inputText(portValue.arrivalDate),
            arrivalTime: inputText(portValue.arrivalTime),
            arrivalBunker: hydrateBunker(portValue.arrivalBunker),
            berthingDate: inputText(portValue.berthingDate),
            berthingTime: inputText(portValue.berthingTime),
            products: products.length ? products : [newProductMovement()],
            hoseDisconnectionDate: inputText(
              portValue.hoseDisconnectionDate,
            ),
            hoseDisconnectionTime: inputText(
              portValue.hoseDisconnectionTime,
            ),
            sailingDate: inputText(portValue.sailingDate),
            sailingTime: inputText(portValue.sailingTime),
            departureBunker: hydrateBunker(portValue.departureBunker),
            nextPort: inputText(portValue.nextPort, PORTS[0]),
            delay: hydrateConditional(portValue.delay),
            offHire: hydrateConditional(portValue.offHire),
            vmsEntryDone: portValue.vmsEntryDone === "Yes" ? "Yes" : "No",
            sapEntryDone: portValue.sapEntryDone === "Yes" ? "Yes" : "No",
            vmsRemarks: inputText(portValue.vmsRemarks),
            sapRemarks: inputText(portValue.sapRemarks),
          },
        ];
      },
    );

    return [
      {
        key: crypto.randomUUID(),
        activity: activityValue.activity,
        portDetails: portDetails.length ? portDetails : [newPortDetail()],
      },
    ];
  });

  return hydrated.length ? hydrated : [newActivity()];
}

export default function LoadingDischargingDataPage() {
  const [voyages, setVoyages] = useState<Voyage[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [voyageId, setVoyageId] = useState("");
  const [activities, setActivities] = useState<ActivityRow[]>([newActivity()]);
  const [voyageStatus, setVoyageStatus] = useState<"Open" | "Closed">("Open");
  const [loadingOptions, setLoadingOptions] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [mode, setMode] = useState<"add" | "edit">("add");
  const [entryId, setEntryId] = useState("");
  const [loadingEntry, setLoadingEntry] = useState(false);
  const [voyageNumberSearch, setVoyageNumberSearch] = useState("");
  const statusRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setMode(params.get("mode") === "edit" ? "edit" : "add");
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadOptions() {
      setLoadingOptions(true);
      setError("");

      try {
        const statuses: ("Open" | "Closed")[] =
          mode === "edit" ? ["Open", "Closed"] : ["Open"];

        const voyageResponses = await Promise.all(
          statuses.map((status) =>
            fetch(`/api/adhbhut/voyages?status=${status}`, { cache: "no-store" }),
          ),
        );

        const voyageResults = await Promise.all(
          voyageResponses.map(parseResponse),
        );

        const productResponse = await fetch("/api/adhbhut/products", {
          cache: "no-store",
        });
        const productResult = await parseResponse(productResponse);

        if (
          !isRecord(voyageResults[0]) ||
          !Array.isArray(voyageResults[0].voyages) ||
          !voyageResults[0].voyages.every(
            (item) =>
              isRecord(item) &&
              typeof item.id === "string" &&
              typeof item.voyageNumber === "string" &&
              item.status === "Open",
          )
        ) {
          throw new Error("The server returned an invalid open voyages list.");
        }

        if (
          !isRecord(productResult) ||
          !Array.isArray(productResult.products) ||
          !productResult.products.every(
            (item) =>
              isRecord(item) &&
              typeof item.id === "string" &&
              typeof item.name === "string",
          )
        ) {
          throw new Error("The server returned an invalid products list.");
        }

        if (!cancelled) {
          const loadedVoyages = voyageResults.flatMap((result) => {
            if (!isRecord(result) || !Array.isArray(result.voyages)) return [];

            return result.voyages.filter(
              (item): item is Voyage =>
                isRecord(item) &&
                typeof item.id === "string" &&
                typeof item.voyageNumber === "string" &&
                (item.status === "Open" || item.status === "Closed"),
            );
          });

          setVoyages(loadedVoyages);
          setProducts(productResult.products as Product[]);
          setVoyageId(mode === "add" ? loadedVoyages[0]?.id ?? "" : "");
        }
      } catch (cause) {
        if (!cancelled) {
          setError(
            cause instanceof Error ? cause.message : "Could not load form options.",
          );
        }
      } finally {
        if (!cancelled) setLoadingOptions(false);
      }
    }

    void loadOptions();
    return () => {
      cancelled = true;
    };
  }, [mode]);

  useEffect(() => {
    if (mode !== "edit" || !voyageId || loadingOptions) return;

    let cancelled = false;

    async function loadEntry() {
      setLoadingEntry(true);
      setError("");

      try {
        const response = await fetch(
          `/api/adhbhut/voyages/${encodeURIComponent(voyageId)}/loading-discharging-data`,
          { cache: "no-store" },
        );
        const result = await parseResponse(response);

        if (
          !isRecord(result) ||
          typeof result.entryId !== "string" ||
          !isRecord(result.entry) ||
          !Array.isArray(result.entry.activities)
        ) {
          throw new Error("The server returned invalid voyage data.");
        }

        if (cancelled) return;

        setEntryId(result.entryId);
        setVoyageStatus(
          result.entry.voyageStatus === "Closed" ? "Closed" : "Open",
        );
        setActivities(hydrateActivities(result.entry.activities));
      } catch (cause) {
        const message =
          cause instanceof Error ? cause.message : "Could not load voyage data.";

        setError(
          message.includes("No loading/discharging data exists")
            ? "No loading or discharging data is added."
            : message.includes("Voyage not found")
              ? "No voyage found."
              : message,
        );
      } finally {
        if (!cancelled) setLoadingEntry(false);
      }
    }

    void loadEntry();
    return () => {
      cancelled = true;
    };
  }, [mode, voyageId, loadingOptions]);

  function updatePort(
    activityKey: string,
    portKey: string,
    update: (port: PortDetail) => PortDetail,
  ) {
    setActivities((current) =>
      current.map((activity) => {
        if (activity.key !== activityKey) return activity;

        return {
          ...activity,
          portDetails: activity.portDetails.map((port) =>
            port.key === portKey ? update(port) : port,
          ),
        };
      }),
    );
  }

  function updateConditional(
    activityKey: string,
    portKey: string,
    field: "delay" | "offHire",
    update: (value: ConditionalDetail) => ConditionalDetail,
  ) {
    updatePort(activityKey, portKey, (port) => ({
      ...port,
      [field]: update(port[field]),
    }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!voyageId) {
      setError("Select an open voyage.");
      return;
    }

    if (!window.confirm("Do you really want to submit this data?")) return;

    setSaving(true);
    setError("");
    setNotice("");

    const payload = {
      voyageStatus,
      activities: activities.map((activity) => ({
        activity: activity.activity,
        portDetails: activity.portDetails.map((port) => ({
          port: port.port,
          arrivalDate: port.arrivalDate,
          arrivalTime: port.arrivalTime,
          arrivalBunker: {
            vlsfo: Number(port.arrivalBunker.vlsfo),
            hfhsd: Number(port.arrivalBunker.hfhsd),
            freshWater: Number(port.arrivalBunker.freshWater),
          },
          berthingDate: port.berthingDate,
          berthingTime: port.berthingTime,
          products: port.products.map((movement) => {
            const product = products.find((item) => item.id === movement.productId);
            return {
              productId: movement.productId,
              productName: product?.name ?? "",
              quantity: Number(movement.quantity),
            };
          }),
          hoseDisconnectionDate: port.hoseDisconnectionDate,
          hoseDisconnectionTime: port.hoseDisconnectionTime,
          sailingDate: port.sailingDate,
          sailingTime: port.sailingTime,
          departureBunker: {
            vlsfo: Number(port.departureBunker.vlsfo),
            hfhsd: Number(port.departureBunker.hfhsd),
            freshWater: Number(port.departureBunker.freshWater),
          },
          nextPort: port.nextPort,
          delay: port.delay,
          offHire: port.offHire,
          vmsEntryDone: port.vmsEntryDone,
          sapEntryDone: port.sapEntryDone,
          vmsRemarks: port.vmsRemarks,
          sapRemarks: port.sapRemarks,
        })),
      })),
    };

    try {
      const url =
        `/api/adhbhut/voyages/${encodeURIComponent(voyageId)}/loading-discharging-data` +
        (mode === "edit" ? `?entryId=${encodeURIComponent(entryId)}` : "");

      const response = await fetch(url, {
        method: mode === "edit" ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      await parseResponse(response);
      setNotice("Loading/Discharging data saved.");
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not save Loading/Discharging data.",
      );
    } finally {
      setSaving(false);
    }
  }

  function searchVoyage() {
    const query = voyageNumberSearch.trim();

    setError("");
    setNotice("");
    setEntryId("");
    setVoyageId("");
    setActivities([newActivity()]);
    setVoyageStatus("Open");

    if (!query) {
      setError("Enter a voyage number.");
      return;
    }

    const match = voyages.find(
      (voyage) =>
        voyage.voyageNumber.trim().toLowerCase() === query.toLowerCase(),
    );

    if (!match) {
      setError("No voyage found.");
      return;
    }

    setVoyageNumberSearch(match.voyageNumber);
    setVoyageId(match.id);
  }

  useEffect(() => {
    if (!error && !notice) return;

    statusRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
  }, [error, notice]);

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
            Loading/Discharging Data
          </h1>
        </div>
      </header>

      <form onSubmit={submit} className="mx-auto grid max-w-6xl gap-6 px-4 py-6 sm:px-8">
        <div ref={statusRef} className="grid gap-2" aria-live="polite">
          {error && (
            <p role="alert" className="border border-red-200 bg-red-50 p-3 text-red-800">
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

          {loadingEntry && (
            <p role="status" className="text-slate-600">
              Searching voyage data...
            </p>
          )}
        </div>

        {loadingOptions ? (
          <p role="status">Loading voyages and products...</p>
        ) : (
          <>
            <section className="grid gap-4 border border-slate-200 bg-white p-5 sm:grid-cols-2">
              {mode === "edit" ? (
                <div className="grid gap-2 sm:grid-cols-[1fr_auto] sm:items-end">
                  <label className="grid gap-1 text-sm font-semibold">
                    Voyage Number
                    <input
                      value={voyageNumberSearch}
                      onChange={(event) => setVoyageNumberSearch(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") {
                          event.preventDefault();
                          searchVoyage();
                        }
                      }}
                      placeholder="Enter voyage number"
                      className="min-h-11 border border-slate-300 bg-white px-3"
                    />
                  </label>

                  <button
                    type="button"
                    onClick={searchVoyage}
                    disabled={loadingEntry}
                    className="min-h-11 bg-sky-800 px-5 font-semibold text-white hover:bg-sky-700 disabled:opacity-50"
                  >
                    {loadingEntry ? "Searching..." : "Search Voyage"}
                  </button>
                </div>
              ) : (
                <label className="grid gap-1 text-sm font-semibold">
                  Voyage Number
                  <select
                    value={voyageId}
                    onChange={(event) => setVoyageId(event.target.value)}
                    required
                    className="min-h-11 border border-slate-300 bg-white px-3"
                  >
                    <option value="">Select an open voyage</option>
                    {voyages.map((voyage) => (
                      <option key={voyage.id} value={voyage.id}>
                        {voyage.voyageNumber}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              {(mode === "add" || entryId) && (
                <label className="grid gap-1 text-sm font-semibold">
                  Voyage Status
                  <select
                    value={voyageStatus}
                    onChange={(event) =>
                      setVoyageStatus(event.target.value as "Open" | "Closed")
                    }
                    className="min-h-11 border border-slate-300 bg-white px-3"
                  >
                    <option value="Open">Open</option>
                    <option value="Closed">Closed</option>
                  </select>
                </label>
              )}

              {voyages.length === 0 && (
                <p className="text-sm text-amber-800 sm:col-span-2">
                  There are no open voyages. Create a voyage before entering this data.
                </p>
              )}
            </section>

            {activities.map((activity, activityIndex) => (
              <section
                key={activity.key}
                className="grid gap-5 border border-slate-300 bg-white p-4 sm:p-6"
              >
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <label className="grid min-w-56 gap-1 text-sm font-semibold">
                    Activity {activityIndex + 1}
                    <select
                      value={activity.activity}
                      onChange={(event) =>
                        setActivities((current) =>
                          current.map((item) =>
                            item.key === activity.key
                              ? {
                                  ...item,
                                  activity: event.target.value as ActivityType,
                                }
                              : item,
                          ),
                        )
                      }
                      className="min-h-10 border border-slate-300 bg-white px-3"
                    >
                      <option value="Loading">Loading</option>
                      <option value="Discharging">Discharging</option>
                    </select>
                  </label>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setActivities((current) =>
                          current.length <= 1
                            ? current
                            : current.filter((item) => item.key !== activity.key),
                        )
                      }
                      disabled={activities.length <= 1}
                      className="min-h-10 border border-red-300 px-3 font-semibold text-red-700 disabled:opacity-40"
                    >
                      − Remove Activity
                    </button>
                    <button
                      type="button"
                      onClick={() => setActivities((current) => [...current, newActivity()])}
                      className="min-h-10 border border-sky-300 px-3 font-semibold text-sky-800"
                    >
                      + Add Activity
                    </button>
                  </div>
                </div>

                {activity.portDetails.map((port, portIndex) => (
                  <fieldset
                    key={port.key}
                    className="grid gap-5 border border-slate-200 p-4 sm:p-5"
                  >
                    <legend className="px-2 font-semibold">
                      Port Details {portIndex + 1}
                    </legend>

                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      <SelectField
                        label="Port"
                        value={port.port}
                        options={PORTS}
                        onChange={(value) =>
                          updatePort(activity.key, port.key, (item) => ({
                            ...item,
                            port: value,
                          }))
                        }
                      />
                      <TextField
                        label="Arrival Date"
                        type="date"
                        value={port.arrivalDate}
                        onChange={(value) =>
                          updatePort(activity.key, port.key, (item) => ({
                            ...item,
                            arrivalDate: value,
                          }))
                        }
                      />
                      <TextField
                        label="Arrival Time"
                        type="time"
                        value={port.arrivalTime}
                        onChange={(value) =>
                          updatePort(activity.key, port.key, (item) => ({
                            ...item,
                            arrivalTime: value,
                          }))
                        }
                      />
                    </div>

                    <BunkerFields
                      title="Arrival Bunker"
                      value={port.arrivalBunker}
                      onChange={(arrivalBunker) =>
                        updatePort(activity.key, port.key, (item) => ({
                          ...item,
                          arrivalBunker,
                        }))
                      }
                    />

                    <div className="grid gap-3 sm:grid-cols-2">
                      <TextField
                        label="Berthing Date"
                        type="date"
                        value={port.berthingDate}
                        onChange={(value) =>
                          updatePort(activity.key, port.key, (item) => ({
                            ...item,
                            berthingDate: value,
                          }))
                        }
                      />
                      <TextField
                        label="Berthing Time"
                        type="time"
                        value={port.berthingTime}
                        onChange={(value) =>
                          updatePort(activity.key, port.key, (item) => ({
                            ...item,
                            berthingTime: value,
                          }))
                        }
                      />
                    </div>

                    <fieldset className="grid gap-3 border border-slate-200 p-4">
                      <legend className="px-1 font-semibold">
                        Product Movement
                      </legend>
                      {port.products.map((movement, movementIndex) => (
                        <div
                          key={movement.key}
                          className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto]"
                        >
                          <label className="grid gap-1 text-sm font-medium">
                            Product {movementIndex + 1}
                            <select
                              value={movement.productId}
                              required
                              onChange={(event) =>
                                updatePort(activity.key, port.key, (item) => ({
                                  ...item,
                                  products: item.products.map((row) =>
                                    row.key === movement.key
                                      ? { ...row, productId: event.target.value }
                                      : row,
                                  ),
                                }))
                              }
                              className="min-h-10 border border-slate-300 bg-white px-3"
                            >
                              <option value="">Select product</option>
                              {products.map((product) => (
                                <option key={product.id} value={product.id}>
                                  {product.name}
                                </option>
                              ))}
                            </select>
                          </label>

                          <TextField
                            label="Quantity Movement (MT)"
                            type="number"
                            min="0.001"
                            step="any"
                            value={movement.quantity}
                            onChange={(quantity) =>
                              updatePort(activity.key, port.key, (item) => ({
                                ...item,
                                products: item.products.map((row) =>
                                  row.key === movement.key
                                    ? { ...row, quantity }
                                    : row,
                                ),
                              }))
                            }
                          />

                          <button
                            type="button"
                            disabled={port.products.length <= 1}
                            onClick={() =>
                              updatePort(activity.key, port.key, (item) => ({
                                ...item,
                                products: item.products.filter(
                                  (row) => row.key !== movement.key,
                                ),
                              }))
                            }
                            className="min-h-10 border border-red-300 px-3 text-red-700 disabled:opacity-40"
                          >
                            − Remove
                          </button>
                        </div>
                      ))}

                      <button
                        type="button"
                        onClick={() =>
                          updatePort(activity.key, port.key, (item) => ({
                            ...item,
                            products: [...item.products, newProductMovement()],
                          }))
                        }
                        className="min-h-10 justify-self-start border border-sky-300 px-3 font-semibold text-sky-800"
                      >
                        + Add Product
                      </button>
                    </fieldset>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <TextField
                        label="Hose Disconnection Date"
                        type="date"
                        value={port.hoseDisconnectionDate}
                        onChange={(value) =>
                          updatePort(activity.key, port.key, (item) => ({
                            ...item,
                            hoseDisconnectionDate: value,
                          }))
                        }
                      />
                      <TextField
                        label="Hose Disconnection Time"
                        type="time"
                        value={port.hoseDisconnectionTime}
                        onChange={(value) =>
                          updatePort(activity.key, port.key, (item) => ({
                            ...item,
                            hoseDisconnectionTime: value,
                          }))
                        }
                      />
                      <TextField
                        label="Sailing Date"
                        type="date"
                        value={port.sailingDate}
                        onChange={(value) =>
                          updatePort(activity.key, port.key, (item) => ({
                            ...item,
                            sailingDate: value,
                          }))
                        }
                      />
                      <TextField
                        label="Sailing Time"
                        type="time"
                        value={port.sailingTime}
                        onChange={(value) =>
                          updatePort(activity.key, port.key, (item) => ({
                            ...item,
                            sailingTime: value,
                          }))
                        }
                      />
                    </div>

                    <BunkerFields
                      title="Departure Bunker"
                      value={port.departureBunker}
                      onChange={(departureBunker) =>
                        updatePort(activity.key, port.key, (item) => ({
                          ...item,
                          departureBunker,
                        }))
                      }
                    />

                    <SelectField
                      label="Next Port of Call"
                      value={port.nextPort}
                      options={PORTS}
                      onChange={(value) =>
                        updatePort(activity.key, port.key, (item) => ({
                          ...item,
                          nextPort: value,
                        }))
                      }
                    />

                    {(["delay", "offHire"] as const).map((field) => (
                      <fieldset
                        key={field}
                        className="grid gap-3 border border-slate-200 p-4 sm:grid-cols-3"
                      >
                        <legend className="px-1 font-semibold">
                          {field === "delay" ? "Delay" : "Off Hire"}
                        </legend>

                        <SelectField
                          label={field === "delay" ? "Delay?" : "Off Hire?"}
                          value={port[field].answer}
                          options={["Yes", "No"]}
                          onChange={(answer) =>
                            updateConditional(
                              activity.key,
                              port.key,
                              field,
                              (value) => ({
                                ...value,
                                answer: answer as YesNo,
                              }),
                            )
                          }
                        />

                        {port[field].answer === "Yes" && (
                          <>
                            <TextField
                              label="Duration (e.g. 230 hrs 17 mins)"
                              type="text"
                              value={port[field].duration}
                              onChange={(duration) =>
                                updateConditional(activity.key, port.key, field, (value) => ({
                                  ...value,
                                  duration,
                                }))
                              }
                            />
                            <TextField
                              label="Reason"
                              value={port[field].reason}
                              onChange={(reason) =>
                                updateConditional(
                                  activity.key,
                                  port.key,
                                  field,
                                  (value) => ({ ...value, reason }),
                                )
                              }
                            />
                          </>
                        )}
                      </fieldset>
                    ))}

                    <div className="grid gap-3 sm:grid-cols-2">
                      <SelectField
                        label="VMS Entry Done"
                        value={port.vmsEntryDone}
                        options={["Yes", "No"]}
                        onChange={(value) =>
                          updatePort(activity.key, port.key, (item) => ({
                            ...item,
                            vmsEntryDone: value as YesNo,
                          }))
                        }
                      />
                      <SelectField
                        label="SAP Entry Done"
                        value={port.sapEntryDone}
                        options={["Yes", "No"]}
                        onChange={(value) =>
                          updatePort(activity.key, port.key, (item) => ({
                            ...item,
                            sapEntryDone: value as YesNo,
                          }))
                        }
                      />
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={activity.portDetails.length <= 1}
                        onClick={() =>
                          setActivities((current) =>
                            current.map((row) =>
                              row.key !== activity.key
                                ? row
                                : {
                                    ...row,
                                    portDetails: row.portDetails.filter(
                                      (detail) => detail.key !== port.key,
                                    ),
                                  },
                            ),
                          )
                        }
                        className="min-h-10 border border-red-300 px-3 font-semibold text-red-700 disabled:opacity-40"
                      >
                        − Remove Port Details
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setActivities((current) =>
                            current.map((row) =>
                              row.key !== activity.key
                                ? row
                                : {
                                    ...row,
                                    portDetails: [
                                      ...row.portDetails,
                                      newPortDetail(),
                                    ],
                                  },
                            ),
                          )
                        }
                        className="min-h-10 border border-sky-300 px-3 font-semibold text-sky-800"
                      >
                        + Add Port Details
                      </button>
                    </div>
                  </fieldset>
                ))}
              </section>
            ))}

            {(mode === "add" || Boolean(entryId)) && (
              <>
                <button
                  type="submit"
                  disabled={
                    saving ||
                    loadingEntry ||
                    !voyageId ||
                    (mode === "edit" && !entryId) ||
                    products.length === 0
                  }
                  className="min-h-12 justify-self-start bg-sky-800 px-6 font-semibold text-white hover:bg-sky-700 disabled:opacity-50"
                >
                  {saving
                    ? mode === "edit"
                      ? "Saving Changes..."
                      : "Submitting..."
                    : mode === "edit"
                      ? "Save Changes"
                      : "Submit"}
                </button>
              </>
            )}
          </>
        )}
      </form>
    </main>
  );
}

function formatDateForInput(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  return match ? `${match[3]}-${match[2]}-${match[1]}` : value;
}

function parseDateFromInput(value: string): string {
  const match = /^(\d{2})-(\d{2})-(\d{4})$/.exec(value);
  if (!match) return value;

  const [, day, month, year] = match;
  const parsed = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));

  if (
    parsed.getUTCFullYear() !== Number(year) ||
    parsed.getUTCMonth() !== Number(month) - 1 ||
    parsed.getUTCDate() !== Number(day)
  ) {
    return value;
  }

  return `${year}-${month}-${day}`;
}