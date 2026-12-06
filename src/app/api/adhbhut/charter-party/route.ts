import { NextResponse } from "next/server";
import { z } from "zod";
import { adminDb } from "@/lib/firebase-admin";
import { getSessionUsername } from "@/lib/session";

export const runtime = "nodejs";

const charterPartySchema = z.object({
  vesselName: z.string(),
  seaPassageSpeed: z.string(),
  speedDetails: z.object({
    guaranteed: z.string(),
    economic: z.string(),
    maximumSafe: z.string(),
  }),
  speedConsumption: z.array(
    z.object({
      speedCondition: z.string(),
      voyageCondition: z.string(),
      vlsfo: z.number(),
      hsfo: z.number().nullable(),
      mgo: z.number(),
    }),
  ),
  operations: z.array(
    z.object({
      item: z.string(),
      operation: z.string(),
      fo: z.union([z.number(), z.literal("N/A")]),
      hfhsd: z.union([z.number(), z.literal("N/A")]),
    }),
  ),
  cargoHeating: z.string(),
  cargoTemperature: z.string(),
  maximumDischargeRate: z.string(),
});

class MissingDocumentError extends Error {}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function collectChanges(
  previous: unknown,
  next: unknown,
  path: string,
  changes: Record<string, unknown>,
): void {
  if (
    isRecord(next) &&
    (isRecord(previous) || previous === undefined || previous === null)
  ) {
    const previousRecord = isRecord(previous) ? previous : {};

    for (const [key, value] of Object.entries(next)) {
      collectChanges(
        previousRecord[key],
        value,
        path ? `${path}.${key}` : key,
        changes,
      );
    }
    return;
  }

  if (JSON.stringify(previous) !== JSON.stringify(next)) {
    changes[path] = next;
  }
}

const documentRef = () =>
  adminDb.collection("adhbhut").doc("charter-party-data");

export async function GET() {
  const username = await getSessionUsername();

  if (!username) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  try {
    const snapshot = await documentRef().get();

    if (!snapshot.exists) {
      return NextResponse.json(
        { error: "Charter-party data was not found." },
        { status: 404 },
      );
    }

    const raw = snapshot.data() ?? {};
    const parsed = charterPartySchema.safeParse(raw);

    if (!parsed.success) {
      console.error("Invalid charter-party document:", parsed.error.flatten());
      return NextResponse.json(
        { error: "The stored charter-party data is invalid." },
        { status: 500 },
      );
    }

    return NextResponse.json({
      data: parsed.data,
      lastChangedBy:
        typeof raw.lastChangedBy === "string" ? raw.lastChangedBy : null,
    });
  } catch (error) {
    console.error("Could not load charter-party data:", error);
    return NextResponse.json(
      { error: "Could not load charter-party data." },
      { status: 500 },
    );
  }
}

export async function PUT(request: Request) {
  const username = await getSessionUsername();

  if (!username) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = charterPartySchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Some submitted values are invalid." },
      { status: 400 },
    );
  }

  try {
    const result = await adminDb.runTransaction(async (transaction) => {
      const snapshot = await transaction.get(documentRef());

      if (!snapshot.exists) {
        throw new MissingDocumentError();
      }

      const raw = snapshot.data() ?? {};
      const current = charterPartySchema.safeParse(raw);

      if (!current.success) {
        throw new Error("The stored charter-party data is invalid.");
      }

      const changes: Record<string, unknown> = {};
      collectChanges(current.data, parsed.data, "", changes);

      if (Object.keys(changes).length === 0) {
        return {
          changed: false,
          lastChangedBy:
            typeof raw.lastChangedBy === "string" ? raw.lastChangedBy : null,
        };
      }

      transaction.update(documentRef(), {
        ...changes,
        lastChangedBy: username,
      });

      return { changed: true, lastChangedBy: username };
    });

    return NextResponse.json({
      ok: true,
      changed: result.changed,
      data: parsed.data,
      lastChangedBy: result.lastChangedBy,
    });
  } catch (error) {
    if (error instanceof MissingDocumentError) {
      return NextResponse.json(
        { error: "Charter-party data was not found." },
        { status: 404 },
      );
    }

    console.error("Could not save charter-party data:", error);
    return NextResponse.json(
      { error: "Could not save charter-party data." },
      { status: 500 },
    );
  }
}