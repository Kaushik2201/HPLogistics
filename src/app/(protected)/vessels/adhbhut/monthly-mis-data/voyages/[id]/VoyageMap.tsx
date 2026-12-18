"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import {
  CircleMarker,
  MapContainer,
  Polyline,
  Popup,
  TileLayer,
} from "react-leaflet";

type PortStop = {
  key: string;
  activity: "Loading" | "Discharging";
  port: string;
  arrivalDate: string;
  arrivalTime: string;
  arrivalBunker: { vlsfo: number; hfhsd: number; freshWater: number };
  berthingDate: string;
  berthingTime: string;
  products: { productName: string; quantity: number }[];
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

const coordinates: Record<string, [number, number]> = {
  Mundra: [22.74, 69.7],
  Mumbai: [18.94, 72.84],
  Mangalore: [12.91, 74.85],
  Kochi: [9.97, 76.27],
  Parisons: [9.97, 76.27],
  Ennore: [13.25, 80.34],
  SSPL: [13.08, 80.3],
  Cassimode: [13.08, 80.3],
  Vizag: [17.69, 83.29],
  Haldia: [22.02, 88.06],
  Paradeep: [20.26, 86.7],
};

function offshorePoint([lat, lon]: [number, number]): [number, number] {
  return [lat, lon < 80 ? lon - 0.65 : lon + 0.55];
}

function seaRoute(from: [number, number], to: [number, number]) {
  const fromOffshore = offshorePoint(from);
  const toOffshore = offshorePoint(to);
  const fromWest = from[1] < 80;
  const toWest = to[1] < 80;

  if (fromWest === toWest) {
    return [from, fromOffshore, toOffshore, to];
  }

  const southOfSriLanka: [number, number][] = [
    [7.3, 74.8],
    [5.6, 77.8],
    [5.2, 81.2],
    [7.2, 84.0],
  ];

  return fromWest
    ? [from, fromOffshore, ...southOfSriLanka, toOffshore, to]
    : [from, fromOffshore, ...southOfSriLanka.slice().reverse(), toOffshore, to];
}

function formatDateTime(date: string, time: string) {
  const formattedDate = /^\d{4}-\d{2}-\d{2}$/.test(date)
    ? `${date.slice(8, 10)}-${date.slice(5, 7)}-${date.slice(0, 4)}`
    : date || "—";

  const formattedTime = time ? time.slice(0, 5) : "";

  return `${formattedDate}${formattedTime ? ` ${formattedTime}` : ""}`;
}

function Detail({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="border-b border-slate-100 pb-3">
      <dt className="text-sm text-slate-500">{label}</dt>
      <dd className="mt-1 font-medium text-slate-900">{children}</dd>
    </div>
  );
}

type LocatedStop = {
  stop: PortStop;
  point: [number, number];
  sequence: number;
};

type LocationGroup = {
  point: [number, number];
  visits: LocatedStop[];
};

export default function VoyageMap({ stops }: { stops: PortStop[] }) {
  const [selectedStop, setSelectedStop] = useState<PortStop | null>(null);

  useEffect(() => {
    if (!selectedStop) return;

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSelectedStop(null);
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", closeOnEscape);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [selectedStop]);

  const locatedStops: LocatedStop[] = stops.flatMap((stop, index) => {
    const point = coordinates[stop.port];
    return point ? [{ stop, point, sequence: index + 1 }] : [];
  });

  const locationGroups = new Map<string, LocationGroup>();

  for (const visit of locatedStops) {
  
    const locationKey = `${visit.point[0]},${visit.point[1]}`;
    const group = locationGroups.get(locationKey);

    if (group) {
      group.visits.push(visit);
    } else {
      locationGroups.set(locationKey, {
        point: visit.point,
        visits: [visit],
      });
    }
  }

  return (
    <>
      <MapContainer
        center={[17.5, 79]}
        zoom={4}
        minZoom={4}
        maxZoom={9}
        scrollWheelZoom={false}
        className="h-[55vh] min-h-96 w-full"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {locatedStops.slice(0, -1).map((current, index) => {
          const next = locatedStops[index + 1];

          return (
            <Polyline
              key={`route-${current.stop.key}-${next.stop.key}`}
              positions={seaRoute(current.point, next.point)}
              pathOptions={{
                color:
                  current.stop.activity === "Loading"
                    ? "#059669"
                    : "#ea580c",
                weight: 4,
                opacity: 0.9,
              }}
            />
          );
        })}

        {[...locationGroups.entries()].map(([locationKey, group]) => {
          const latestVisit = group.visits[group.visits.length - 1];
          const color =
            latestVisit.stop.activity === "Loading" ? "#059669" : "#ea580c";

          return (
            <CircleMarker
              key={locationKey}
              center={group.point}
              radius={8}
              eventHandlers={{
                click: () => setSelectedStop(latestVisit.stop),
                mouseover: (event) => {
                  event.target.openPopup();
                },
              }}
              pathOptions={{
                color: "#fff",
                weight: 2,
                fillColor: color,
                fillOpacity: 1,
              }}
            >
              <Popup minWidth={220} maxWidth={300}>
                <div className="grid gap-1">
                  <p className="px-2 py-1 text-xs font-semibold text-slate-600">
                    Select an operation to view
                  </p>

                  {group.visits.map(({ stop, sequence }) => (
                    <button
                      key={stop.key}
                      type="button"
                      onClick={(event) => {
                        event.preventDefault();
                        event.stopPropagation();
                        setSelectedStop(stop);
                      }}
                      className="min-h-10 w-full rounded px-2 py-1 text-left hover:bg-slate-100"
                    >
                      {sequence}. {stop.port} · {stop.activity}
                    </button>
                  ))}
                </div>
              </Popup>
            </CircleMarker>
          );
        })}
      </MapContainer>

      {selectedStop &&
        typeof document !== "undefined" &&
        createPortal(
          <div className="fixed inset-0 z-10000 flex items-center justify-center p-3 sm:p-6">
            <button
              type="button"
              aria-label="Close port details"
              onClick={() => setSelectedStop(null)}
              className="absolute inset-0 bg-slate-950/65 backdrop-blur-md"
            />

            <section
              role="dialog"
              aria-modal="true"
              aria-label={`${selectedStop.port} port details`}
              className="relative z-10 max-h-[92dvh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white text-slate-900 opacity-100 shadow-2xl"
            >
              <header className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-slate-200 bg-white/95 p-5 backdrop-blur sm:p-7">
                <div>
                  <span
                    className={`inline-flex rounded-full px-3 py-1 text-sm font-semibold ${
                      selectedStop.activity === "Loading"
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-orange-100 text-orange-800"
                    }`}
                  >
                    {selectedStop.activity}
                  </span>
                  <h2 className="mt-3 text-2xl font-bold text-slate-900">
                    {selectedStop.port}
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedStop(null)}
                  aria-label="Close port details"
                  className="grid size-11 shrink-0 place-items-center rounded-full border border-slate-300 text-slate-700 hover:bg-slate-100"
                >
                  <X size={22} />
                </button>
              </header>

              <div className="grid gap-6 p-5 sm:p-7">
                <dl className="grid gap-4 sm:grid-cols-2">
                  <Detail label="Arrival">
                    {formatDateTime(selectedStop.arrivalDate, selectedStop.arrivalTime)}
                  </Detail>
                  <Detail label="Arrival VLSFO">
                    {selectedStop.arrivalBunker.vlsfo} MT
                  </Detail>
                  <Detail label="Arrival HFHSD">
                    {selectedStop.arrivalBunker.hfhsd} MT
                  </Detail>
                  <Detail label="Berthing">
                    {formatDateTime(selectedStop.berthingDate, selectedStop.berthingTime)}
                  </Detail>
                  <Detail label="Hose disconnection">
                    {formatDateTime(
                      selectedStop.hoseDisconnectionDate,
                      selectedStop.hoseDisconnectionTime,
                    )}
                  </Detail>
                  <Detail label="Sailing">
                    {formatDateTime(selectedStop.sailingDate, selectedStop.sailingTime)}
                  </Detail>
                  <Detail label="Sailing VLSFO">
                    {selectedStop.departureBunker.vlsfo} MT
                  </Detail>
                  <Detail label="Sailing HFHSD">
                    {selectedStop.departureBunker.hfhsd} MT
                  </Detail>
                  <Detail label="Next port">{selectedStop.nextPort}</Detail>
                  <Detail label="VMS / SAP entry">
                    VMS: {selectedStop.vmsEntryDone} · SAP: {selectedStop.sapEntryDone}
                  </Detail>
                </dl>

                <section>
                  <h3 className="font-bold text-slate-900">Products moved</h3>
                  <ul className="mt-3 divide-y divide-slate-100">
                    {selectedStop.products.map((product, index) => (
                      <li
                        key={`${product.productName}-${index}`}
                        className="flex flex-wrap justify-between gap-2 py-3"
                      >
                        <span>{product.productName}</span>
                        <span className="font-semibold">{product.quantity} MT</span>
                      </li>
                    ))}
                  </ul>
                </section>

                {selectedStop.delay.answer === "Yes" && (
                  <section className="border border-amber-200 bg-amber-50 p-4">
                    <h3 className="font-bold text-amber-900">Delay</h3>
                    <p className="mt-1">
                      {selectedStop.delay.duration} — {selectedStop.delay.reason}
                    </p>
                  </section>
                )}

                {selectedStop.offHire.answer === "Yes" && (
                  <section className="border border-red-200 bg-red-50 p-4">
                    <h3 className="font-bold text-red-900">Off hire</h3>
                    <p className="mt-1">
                      {selectedStop.offHire.duration} — {selectedStop.offHire.reason}
                    </p>
                  </section>
                )}
              </div>
            </section>
          </div>,
          document.body,
        )}
    </>
  );
}