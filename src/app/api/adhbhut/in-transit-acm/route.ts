import { Timestamp } from "firebase-admin/firestore";
import { NextResponse } from "next/server";
import { z } from "zod";
import { adminDb } from "@/lib/firebase-admin";
import { getSessionUsername } from "@/lib/session";

export const runtime = "nodejs";

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const timeSchema = z.string().regex(/^\d{2}:\d{2}$/);

const movementSchema = z.object({
  productId: z.string().min(1),
  productName: z.string().min(1),
  quantity: z.number().finite().positive(),
});

const entrySchema = z.object({
  activities: z.array(
    z.object({
      activity: z.enum(["Loading", "Discharging"]),
      portDetails: z.array(
        z.object({
          hoseDisconnectionDate: dateSchema,
          hoseDisconnectionTime: timeSchema,
          nextPort: z.string(),
          products: z.array(movementSchema),
        }),
      ),
    }),
  ),
});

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

function timestampMillis(value: unknown): number {
  return value instanceof Timestamp ? value.toMillis() : 0;
}

async function getCurrentEntry(
  voyageRef: FirebaseFirestore.DocumentReference,
) {
  const entries = voyageRef.collection("loading-discharging-data");
  const current = await entries.doc("current").get();

  if (current.exists) return current;

  const legacyEntries = await entries.get();
  const candidates = legacyEntries.docs.filter((doc) => doc.id !== "current");

  candidates.sort((a, b) => {
    const aTime =
      timestampMillis(a.get("lastChangedAt")) ||
      timestampMillis(a.get("createdAt"));
    const bTime =
      timestampMillis(b.get("lastChangedAt")) ||
      timestampMillis(b.get("createdAt"));
    return bTime - aTime;
  });

  return candidates[0] ?? null;
}

export async function GET(request: Request) {
  if (!(await getSessionUsername())) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const searchParams = new URL(request.url).searchParams;
  const month = Number(searchParams.get("month"));
  const year = Number(searchParams.get("year"));
  const currentYear = new Date().getFullYear();

  if (
    !Number.isInteger(month) ||
    month < 1 ||
    month > 12 ||
    !Number.isInteger(year) ||
    year < currentYear - 7 ||
    year > currentYear + 7
  ) {
    return NextResponse.json(
      { error: "Select a valid month and year." },
      { status: 400 },
    );
  }

  const cutoffDate = new Date(Date.UTC(year, month - 1, 0))
    .toISOString()
    .slice(0, 10);

  try {
    const openVoyages = await adminDb
      .collection("adhbhut-voyages")
      .where("status", "==", "Open")
      .get();

    const results = await Promise.all(
      openVoyages.docs.map(async (voyageDoc) => {
        const voyageData = voyageDoc.data();

        if (typeof voyageData.voyageNumber !== "string") {
          throw new Error(`Invalid voyage document: ${voyageDoc.id}`);
        }

        const entry = await getCurrentEntry(voyageDoc.ref);
        if (!entry?.exists) return null;

        const parsedEntry = entrySchema.safeParse(entry.data());
        if (!parsedEntry.success) {
          throw new Error(`Invalid loading/discharging data: ${voyageDoc.id}`);
        }

        const events = parsedEntry.data.activities
          .flatMap((activity) =>
            activity.portDetails.map((port) => ({
              activity: activity.activity,
              date: port.hoseDisconnectionDate,
              time: port.hoseDisconnectionTime,
              nextPort: port.nextPort,
              products: port.products,
            })),
          )
          .filter((event) => event.date <= cutoffDate)
          .sort((a, b) =>
            `${a.date}T${a.time}`.localeCompare(`${b.date}T${b.time}`),
          );

        const lastEvent = events.at(-1);
        if (!lastEvent) return null;

        const balances = new Map<string, ProductRob>();

        for (const event of events) {
          for (const movement of event.products) {
            const previous = balances.get(movement.productId);
            const change =
              event.activity === "Loading"
                ? movement.quantity
                : -movement.quantity;
            const quantity = Math.max(
              0,
              Number(((previous?.quantity ?? 0) + change).toFixed(3)),
            );

            balances.set(movement.productId, {
              productId: movement.productId,
              productName: movement.productName,
              quantity,
            });
          }
        }

        const products = [...balances.values()].filter(
          (product) => product.quantity > 0,
        );

        if (products.length === 0) return null;

        return {
          id: voyageDoc.id,
          voyageNumber: voyageData.voyageNumber,
          status: "Open" as const,
          vesselName: "MT Adhbhut",
          lastActivity: lastEvent.activity,
          lastActivityDate: lastEvent.date,
          npoc: lastEvent.nextPort,
          products,
        };
      }),
    );

    const voyages = results
      .filter((voyage): voyage is InTransitVoyage => voyage !== null)
      .sort((a, b) =>
        a.voyageNumber.localeCompare(b.voyageNumber, undefined, {
          numeric: true,
          sensitivity: "base",
        }),
      );

    return NextResponse.json({ cutoffDate, voyages });
  } catch (error) {
    console.error("Could not load in-transit ACM data:", error);
    return NextResponse.json(
      { error: "Could not load in-transit ACM data." },
      { status: 500 },
    );
  }
}