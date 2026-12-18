"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";

type PortStop = {
  key: string;
  activity: "Loading" | "Discharging";
  port: string;
  arrivalDate: string;
  arrivalTime: string;
  arrivalBunker: { vlsfo: number; hfhsd: number; freshWater: number };
  berthingDate: string;
  berthingTime: string;
  products: {
    productId: string;
    productName: string;
    quantity: number;
  }[];
  hoseDisconnectionDate: string;
  hoseDisconnectionTime: string;
  sailingDate: string;
  sailingTime: string;
  departureBunker: { vlsfo: number; hfhsd: number; freshWater: number };
  nextPort: string;
  delay: { answer: "Yes" | "No"; duration: string; reason: string };
  offHire: { answer: "Yes" | "No"; duration: string; reason: string };
  vmsEntryDone: "Yes" | "No";
  sapEntryDone: "Yes" | "No";
};

type VoyageDetail = {
  voyageNumber: string;
  status: "Open" | "Closed";
};

type MapProps = {
  stops: PortStop[];
};

const VoyageMap = dynamic<MapProps>(() => import("./VoyageMap"), {
  ssr: false,
  loading: () => (
    <div className="grid h-[55vh] min-h-96 place-items-center bg-slate-100">
      Loading map...
    </div>
  ),
});

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isBunker(value: unknown): value is PortStop["arrivalBunker"] {
  return (
    isRecord(value) &&
    typeof value.vlsfo === "number" &&
    typeof value.hfhsd === "number" &&
    typeof value.freshWater === "number"
  );
}

function isStop(value: unknown): value is PortStop {
  return (
    isRecord(value) &&
    typeof value.activity === "string" &&
    (value.activity === "Loading" || value.activity === "Discharging") &&
    typeof value.port === "string" &&
    typeof value.arrivalDate === "string" &&
    typeof value.arrivalTime === "string" &&
    isBunker(value.arrivalBunker) &&
    typeof value.berthingDate === "string" &&
    typeof value.berthingTime === "string" &&
    Array.isArray(value.products) &&
    value.products.every(
      (product) =>
        isRecord(product) &&
        typeof product.productId === "string" &&
        typeof product.productName === "string" &&
        typeof product.quantity === "number" &&
        Number.isFinite(product.quantity) &&
        product.quantity > 0,
    ) &&
    typeof value.hoseDisconnectionDate === "string" &&
    typeof value.hoseDisconnectionTime === "string" &&
    typeof value.sailingDate === "string" &&
    typeof value.sailingTime === "string" &&
    isBunker(value.departureBunker) &&
    typeof value.nextPort === "string" &&
    isRecord(value.delay) &&
    isRecord(value.offHire) &&
    (value.vmsEntryDone === "Yes" || value.vmsEntryDone === "No") &&
    (value.sapEntryDone === "Yes" || value.sapEntryDone === "No")
  );
}

function formatDateTime(date: string, time: string) {
  const formattedDate = /^\d{4}-\d{2}-\d{2}$/.test(date)
    ? `${date.slice(8, 10)}-${date.slice(5, 7)}-${date.slice(0, 4)}`
    : date || "—";

  const formattedTime = time ? time.slice(0, 5) : "";

  return `${formattedDate}${formattedTime ? ` ${formattedTime}` : ""}`;
}

export default function VoyagePage() {
  const params = useParams<{ id: string }>();
  const voyageNumber = decodeURIComponent(params.id);

  const [voyage, setVoyage] = useState<VoyageDetail | null>(null);
  const [stops, setStops] = useState<PortStop[]>([]);
  const [selectedStop, setSelectedStop] = useState<PortStop | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showProductTracking, setShowProductTracking] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError("");

      try {
        const response = await fetch(
          `/api/adhbhut/voyage-details?voyageNumber=${encodeURIComponent(voyageNumber)}`,
          { cache: "no-store" },
        );
        const result: unknown = await response.json();

        if (!response.ok) {
          throw new Error(
            isRecord(result) && typeof result.error === "string"
              ? result.error
              : "Could not load voyage details.",
          );
        }

        if (
          !isRecord(result) ||
          !isRecord(result.voyage) ||
          !Array.isArray(result.entries)
        ) {
          throw new Error("The server returned invalid voyage details.");
        }

        const loadedVoyage: VoyageDetail = {
          voyageNumber:
            typeof result.voyage.voyageNumber === "string"
              ? result.voyage.voyageNumber
              : voyageNumber,
          status:
            result.voyage.status === "Closed" ? "Closed" : "Open",
        };

        const loadedStops: PortStop[] = [];

        for (const entry of result.entries) {
          if (!isRecord(entry) || !Array.isArray(entry.activities)) continue;

          for (const activity of entry.activities) {
            if (
              !isRecord(activity) ||
              !Array.isArray(activity.portDetails) ||
              (activity.activity !== "Loading" &&
                activity.activity !== "Discharging")
            ) {
              continue;
            }

            for (const port of activity.portDetails) {
              if (!isStop({ ...port, activity: activity.activity })) continue;

              loadedStops.push({
                ...port,
                activity: activity.activity,
                key: `${loadedStops.length}-${port.port}-${port.arrivalDate}`,
              });
            }
          }
        }

        loadedStops.sort((a, b) =>
          `${a.arrivalDate}T${a.arrivalTime}`.localeCompare(
            `${b.arrivalDate}T${b.arrivalTime}`,
          ),
        );

        if (!cancelled) {
          setVoyage(loadedVoyage);
          setStops(loadedStops);
          setSelectedStop(loadedStops[0] ?? null);
        }
      } catch (cause) {
        if (!cancelled) {
          setError(
            cause instanceof Error
              ? cause.message
              : "Could not load voyage details.",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [voyageNumber]);

  const products = useMemo(
    () => [...new Set(stops.flatMap((stop) => stop.products.map((item) => item.productName)))],
    [stops],
  );

  const productTracking = useMemo(() => {
    const balances = new Map<
      string,
      { productId: string; productName: string; quantity: number }
    >();

    return stops.map((stop) => {
      const movements = new Map<
        string,
        { productId: string; productName: string; change: number }
      >();

      for (const product of stop.products) {
        const change =
          stop.activity === "Loading" ? product.quantity : -product.quantity;
        const previous = movements.get(product.productId);

        movements.set(product.productId, {
          productId: product.productId,
          productName: product.productName,
          change: (previous?.change ?? 0) + change,
        });
      }

      for (const movement of movements.values()) {
        const previous = balances.get(movement.productId);

        const quantity = Math.max(
          0,
          Number(((previous?.quantity ?? 0) + movement.change).toFixed(3)),
        );

        balances.set(movement.productId, {
          productId: movement.productId,
          productName: movement.productName,
          quantity,
        });
      }

      return {
        stop,
        movements: [...movements.values()],
        onBoard: [...balances.values()],
      };
    });
  }, [stops]);

  return (
    <main className="min-h-svh bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white px-4 py-6 sm:px-8">
        <div className="mx-auto max-w-7xl">
          <Link
            href="/vessels/adhbhut/monthly-mis-data"
            className="text-sm font-semibold text-sky-800 hover:text-sky-600"
          >
            &larr; Monthly MIS and ACM Data
          </Link>
          <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-sm font-semibold uppercase text-slate-500">
                Voyage details
              </p>
              <h1 className="text-2xl font-bold sm:text-3xl">
                {voyage?.voyageNumber ?? voyageNumber}
              </h1>
            </div>
            {voyage && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  aria-expanded={showProductTracking}
                  aria-controls="product-tracking"
                  onClick={() => setShowProductTracking((visible) => !visible)}
                  className="min-h-10 bg-sky-800 px-4 font-semibold text-white hover:bg-sky-700"
                >
                  {showProductTracking ? "Hide product tracking" : "Track product"}
                </button>
                <span className="rounded-full bg-slate-100 px-4 py-2 text-sm font-semibold">
                  {voyage.status}
                </span>
              </div>
            )}
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl gap-5 px-4 py-6 sm:px-8">
        {error && (
          <p role="alert" className="border border-red-200 bg-red-50 p-4 text-red-800">
            {error}
          </p>
        )}

        {loading ? (
          <p role="status">Loading voyage map...</p>
        ) : stops.length === 0 ? (
          <p className="border border-slate-200 bg-white p-6 text-slate-600">
            No port details are recorded for this voyage.
          </p>
        ) : (
          <>
            <section className="overflow-hidden border border-slate-200 bg-white shadow-sm">
              <div className="flex flex-wrap gap-4 border-b border-slate-200 px-4 py-3 text-sm">
                <span><b className="text-emerald-700">●</b> Loading</span>
                <span><b className="text-orange-600">●</b> Discharging</span>
                <span className="text-slate-500">Route follows offshore sea corridors.</span>
              </div>
              <VoyageMap stops={stops} />
            </section>

            <section className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
              <div className="border border-slate-200 bg-white p-5">
                <h2 className="mb-4 text-lg font-bold">Voyage route</h2>
                <ol className="grid gap-3 sm:grid-cols-2">
                  {stops.map((stop, index) => (
                    <li key={stop.key}>
                      <button
                        type="button"
                        onClick={() => setSelectedStop(stop)}
                        className={`w-full border p-4 text-left ${
                          selectedStop?.key === stop.key
                            ? "border-sky-700 bg-sky-50"
                            : "border-slate-200 hover:bg-slate-50"
                        }`}
                      >
                        <span className="text-xs font-semibold uppercase text-slate-500">
                          Stop {index + 1} · {stop.activity}
                        </span>
                        <span className="mt-1 block font-bold">{stop.port}</span>
                        <span className="mt-1 block text-sm text-slate-600">
                          Arrival {formatDateTime(stop.arrivalDate, stop.arrivalTime)}
                        </span>
                      </button>
                    </li>
                  ))}
                </ol>
              </div>

              <aside className="border border-slate-200 bg-white p-5">
                <h2 className="text-lg font-bold">Products</h2>
                {products.length ? (
                  <ul className="mt-3 grid gap-2">
                    {products.map((product) => (
                      <li key={product} className="border-b border-slate-100 py-2">
                        {product}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-3 text-sm text-slate-600">No products recorded.</p>
                )}
              </aside>
            </section>

            {selectedStop && (
              <section className="border border-slate-200 bg-white p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold uppercase text-slate-500">
                      {selectedStop.activity}
                    </p>
                    <h2 className="text-xl font-bold">{selectedStop.port}</h2>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-sm font-semibold ${
                      selectedStop.activity === "Loading"
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-orange-100 text-orange-800"
                    }`}
                  >
                    {selectedStop.activity}
                  </span>
                </div>

                <dl className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <Detail label="Arrival" value={formatDateTime(selectedStop.arrivalDate, selectedStop.arrivalTime)} />
                  <Detail label="Arrival VLSFO" value={`${selectedStop.arrivalBunker.vlsfo} MT`} />
                  <Detail label="Arrival HFHSD" value={`${selectedStop.arrivalBunker.hfhsd} MT`} />
                  <Detail label="Berthing" value={formatDateTime(selectedStop.berthingDate, selectedStop.berthingTime)} />
                  <Detail label="Hose disconnection" value={formatDateTime(selectedStop.hoseDisconnectionDate, selectedStop.hoseDisconnectionTime)} />
                  <Detail label="Sailing" value={formatDateTime(selectedStop.sailingDate, selectedStop.sailingTime)} />
                  <Detail label="Sailing VLSFO" value={`${selectedStop.departureBunker.vlsfo} MT`} />
                  <Detail label="Sailing HFHSD" value={`${selectedStop.departureBunker.hfhsd} MT`} />
                  <Detail label="Next port" value={selectedStop.nextPort} />
                  <Detail
                    label="VMS Entry Status"
                    value={selectedStop.vmsEntryDone === "Yes" ? "Completed" : "Pending"}
                  />
                  <Detail
                    label="SAP Entry Status"
                    value={selectedStop.sapEntryDone === "Yes" ? "Completed" : "Pending"}
                  />
                </dl>

                <div className="mt-5 grid gap-5 md:grid-cols-2">
                  <div>
                    <h3 className="font-semibold">Products moved</h3>
                    <ul className="mt-2 grid gap-2">
                      {selectedStop.products.map((product, index) => (
                        <li key={`${product.productName}-${index}`} className="flex justify-between border-b py-2">
                          <span>{product.productName}</span>
                          <span className="font-semibold">{product.quantity.toFixed(3)} MT</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="grid gap-3">
                    {selectedStop.delay.answer === "Yes" && (
                      <div className="border border-amber-200 bg-amber-50 p-3">
                        <b>Delay:</b> {selectedStop.delay.duration} — {selectedStop.delay.reason}
                      </div>
                    )}
                    {selectedStop.offHire.answer === "Yes" && (
                      <div className="border border-red-200 bg-red-50 p-3">
                        <b>Off hire:</b> {selectedStop.offHire.duration} — {selectedStop.offHire.reason}
                      </div>
                    )}
                  </div>
                </div>
              </section>
            )}

            {showProductTracking && !loading && (
              <section
                id="product-tracking"
                className="border border-slate-200 bg-white p-5 sm:p-6"
              >
                <h2 className="text-xl font-bold">Product movement and onboard balance</h2>
                <p className="mt-1 text-sm text-slate-600">
                  Loading adds to the onboard quantity; discharging subtracts from it.
                </p>

                {productTracking.length === 0 ? (
                  <p className="mt-4 text-slate-600">
                    No port movements are recorded for this voyage.
                  </p>
                ) : (
                  <ol className="mt-4 grid gap-4">
                    {productTracking.map(({ stop, movements, onBoard }, index) => (
                      <li key={stop.key} className="border border-slate-200 p-4">
                        <h3 className="font-bold">
                          Stop {index + 1} · {stop.activity} · {stop.port}
                        </h3>
                        <p className="mt-1 text-sm text-slate-600">
                          {formatDateTime(stop.arrivalDate, stop.arrivalTime)}
                        </p>

                        <div className="mt-4 grid gap-4 md:grid-cols-2">
                          <div>
                            <h4 className="font-semibold">Movement at this port</h4>
                            <ul className="mt-2 grid gap-2">
                              {movements.map((movement) => (
                                <li
                                  key={movement.productId}
                                  className="flex justify-between border-b border-slate-100 py-2"
                                >
                                  <span>{movement.productName}</span>
                                  <span className="font-semibold">
                                    {movement.change > 0 ? "+" : ""}
                                    {movement.change} MT
                                  </span>
                                </li>
                              ))}
                            </ul>
                          </div>

                          <div>
                            <h4 className="font-semibold">On board after this port</h4>
                            <ul className="mt-2 grid gap-2">
                              {onBoard.map((product) => (
                                <li
                                  key={product.productId}
                                  className="flex justify-between border-b border-slate-100 py-2"
                                >
                                  <span>{product.productName}</span>
                                  <span className="font-semibold">{product.quantity} MT</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ol>
                )}
              </section>
            )}
          </>
        )}
      </div>
    </main>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="border-b border-slate-100 pb-2">
      <dt className="text-sm text-slate-500">{label}</dt>
      <dd className="mt-1 font-semibold">{value}</dd>
    </div>
  );
}