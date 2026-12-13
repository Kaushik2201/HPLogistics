import { NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { getSessionUsername } from "@/lib/session";
import { FieldValue } from "firebase-admin/firestore";

export const runtime = "nodejs";

const voyages = adminDb.collection("adhbhut-voyages");

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function POST(request: Request) {
  const username = await getSessionUsername();
  if (!username) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid request body." },
      { status: 400 },
    );
  }

  if (!isRecord(body) || typeof body.voyageNumber !== "string") {
    return NextResponse.json(
      { error: "Enter a voyage number." },
      { status: 400 },
    );
  }

  const voyageNumber = body.voyageNumber.trim();

  if (!voyageNumber || voyageNumber.length > 100) {
    return NextResponse.json(
      { error: "Voyage number must be between 1 and 100 characters." },
      { status: 400 },
    );
  }

  // A deterministic ID prevents the same trimmed voyage number being added twice.
  const id = Buffer.from(voyageNumber, "utf8").toString("base64url");
  const ref = voyages.doc(id);

  try {
    const created = await adminDb.runTransaction(async (transaction) => {
      if ((await transaction.get(ref)).exists) return false;

      transaction.create(ref, {
        voyageNumber,
        status: "Open",
        createdAt: FieldValue.serverTimestamp(),
        createdBy: username,
        lastChangedAt: FieldValue.serverTimestamp(),
        lastChangedBy: username,
      });
      return true;
    });

    if (!created) {
      return NextResponse.json(
        { error: "This voyage number already exists." },
        { status: 409 },
      );
    }

    return NextResponse.json(
      { ok: true, voyageNumber, status: "Open" },
      { status: 201 },
    );
  } catch (error) {
    console.error("Could not save voyage number:", error);
    return NextResponse.json(
      { error: "Could not save voyage number." },
      { status: 500 },
    );
  }
}

export async function GET(request: Request) {
  const username = await getSessionUsername();
  if (!username) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const status = new URL(request.url).searchParams.get("status");

  if (status !== "Open" && status !== "Closed") {
    return NextResponse.json(
      { error: "Status must be Open or Closed." },
      { status: 400 },
    );
  }

  try {
    const snapshot = await voyages.where("status", "==", status).get();

    const results = await Promise.all(
      snapshot.docs.map(async (doc) => {
        const data = doc.data();

        if (
          typeof data.voyageNumber !== "string" ||
          (data.status !== "Open" && data.status !== "Closed")
        ) {
          throw new Error(`Invalid voyage document: ${doc.id}`);
        }

        const voyage = {
          id: doc.id,
          voyageNumber: data.voyageNumber,
          status: data.status,
        };

        if (status !== "Closed") return voyage;

        const entries = await doc.ref
          .collection("loading-discharging-data")
          .get();

        const stops: {
          port: string;
          arrivalDate: string;
          arrivalTime: string;
          hoseDisconnectionDate: string;
          products: string[];
        }[] = [];

        for (const entry of entries.docs) {
          const entryData = entry.data();
          if (!Array.isArray(entryData.activities)) continue;

          for (const activity of entryData.activities) {
            if (!isRecord(activity) || !Array.isArray(activity.portDetails)) {
              continue;
            }

            for (const port of activity.portDetails) {
              if (
                !isRecord(port) ||
                typeof port.port !== "string" ||
                typeof port.arrivalDate !== "string" ||
                typeof port.arrivalTime !== "string" ||
                typeof port.hoseDisconnectionDate !== "string"
              ) {
                continue;
              }

              const productNames = Array.isArray(port.products)
                ? port.products.flatMap((product) =>
                    isRecord(product) && typeof product.productName === "string"
                      ? [product.productName]
                      : [],
                  )
                : [];

              stops.push({
                port: port.port,
                arrivalDate: port.arrivalDate,
                arrivalTime: port.arrivalTime,
                hoseDisconnectionDate: port.hoseDisconnectionDate,
                products: productNames,
              });
            }
          }
        }

        stops.sort((a, b) =>
          `${a.arrivalDate}T${a.arrivalTime}`.localeCompare(
            `${b.arrivalDate}T${b.arrivalTime}`,
          ),
        );

        return {
          ...voyage,
          summary: {
            ports: stops.map((stop) => stop.port),
            products: [...new Set(stops.flatMap((stop) => stop.products))],
            startDate: stops[0]?.arrivalDate ?? null,
            endDate: stops.at(-1)?.hoseDisconnectionDate ?? null,
          },
        };
      }),
    );

    results.sort((a, b) =>
      a.voyageNumber.localeCompare(b.voyageNumber, undefined, {
        numeric: true,
        sensitivity: "base",
      }),
    );

    return NextResponse.json({ voyages: results });
  } catch (error) {
    console.error("Could not load voyages:", error);
    return NextResponse.json(
      { error: "Could not load voyages." },
      { status: 500 },
    );
  }
}

export async function DELETE(request: Request) {
  const username = await getSessionUsername();
  if (!username) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const id = new URL(request.url).searchParams.get("id");

  if (!id) {
    return NextResponse.json(
      { error: "Voyage ID is required." },
      { status: 400 },
    );
  }

  try {
    const ref = voyages.doc(id);
    const deleted = await adminDb.runTransaction(async (transaction) => {
      if (!(await transaction.get(ref)).exists) return false;

      transaction.delete(ref);
      return true;
    });

    if (!deleted) {
      return NextResponse.json({ error: "Voyage not found." }, { status: 404 });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Could not delete voyage:", error);
    return NextResponse.json(
      { error: "Could not delete voyage." },
      { status: 500 },
    );
  }
}