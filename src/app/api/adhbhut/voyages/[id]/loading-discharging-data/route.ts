import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { NextResponse } from "next/server";
import { z } from "zod";
import { adminDb } from "@/lib/firebase-admin";
import { getSessionUsername } from "@/lib/session";

export const runtime = "nodejs";

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid date.");
const timeSchema = z.string().regex(/^\d{2}:\d{2}$/, "Enter a valid time.");
const durationSchema = z
  .string()
  .regex(/^\d{1,3}:[0-5]\d$/, "Duration must be HH:MM.");

const bunkerSchema = z.object({
  vlsfo: z.number().finite().min(0),
  hfhsd: z.number().finite().min(0),
  freshWater: z.number().finite().min(0),
});

const yesNoSchema = z.enum(["Yes", "No"]);

const productMovementSchema = z.object({
  productId: z.string().min(1),
  productName: z.string().min(1).max(100),
  quantity: z.number().finite().positive(),
});

const conditionalDetailSchema = z
  .object({
    answer: yesNoSchema,
    duration: z.string().max(100),
    reason: z.string().max(1000),
  })
  .superRefine((value, context) => {
    if (value.answer === "Yes") {
      if (!value.duration.trim()) {
        context.addIssue({
          code: "custom",
          path: ["duration"],
          message: "Enter the duration.",
        });
      }
      if (!value.reason.trim()) {
        context.addIssue({
          code: "custom",
          path: ["reason"],
          message: "Enter a reason.",
        });
      }
    }
  });

const portDetailSchema = z.object({
  port: z.string().min(1).max(100),
  arrivalDate: dateSchema,
  arrivalTime: timeSchema,
  arrivalBunker: bunkerSchema,
  berthingDate: dateSchema,
  berthingTime: timeSchema,
  products: z.array(productMovementSchema).min(1).max(50),
  hoseDisconnectionDate: dateSchema,
  hoseDisconnectionTime: timeSchema,
  sailingDate: dateSchema,
  sailingTime: timeSchema,
  departureBunker: bunkerSchema,
  nextPort: z.string().min(1).max(100),
  delay: conditionalDetailSchema,
  offHire: conditionalDetailSchema,
  vmsEntryDone: yesNoSchema,
  sapEntryDone: yesNoSchema,
  vmsRemarks: z.string().max(2000).default(""),
  sapRemarks: z.string().max(2000).default(""),
});

const bodySchema = z.object({
  voyageStatus: z.enum(["Open", "Closed"]),
  activities: z
    .array(
      z.object({
        activity: z.enum(["Loading", "Discharging"]),
        portDetails: z.array(portDetailSchema).min(1).max(50),
      }),
    )
    .min(1)
    .max(50),
});

function timestampMillis(value: unknown): number {
  return value instanceof Timestamp ? value.toMillis() : 0;
}

async function getCurrentEntry(voyageRef: FirebaseFirestore.DocumentReference) {
  const entries = voyageRef.collection("loading-discharging-data");
  const current = await entries.doc("current").get();

  if (current.exists) return current;

  const legacyEntries = await entries.get();
  const candidates = legacyEntries.docs.filter((doc) => doc.id !== "current");

  candidates.sort((a, b) => {
    const aTime = timestampMillis(a.get("lastChangedAt")) ||
      timestampMillis(a.get("createdAt"));
    const bTime = timestampMillis(b.get("lastChangedAt")) ||
      timestampMillis(b.get("createdAt"));
    return bTime - aTime;
  });

  return candidates[0] ?? null;
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const username = await getSessionUsername();

  if (!username) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const { id } = await params;
  if (!id || id.includes("/")) {
    return NextResponse.json({ error: "Invalid voyage ID." }, { status: 400 });
  }

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Some submitted voyage details are invalid." },
      { status: 400 },
    );
  }

  if (JSON.stringify(parsed.data).length > 900_000) {
    return NextResponse.json(
      { error: "The submitted voyage details are too large." },
      { status: 413 },
    );
  }

  try {
    const voyageRef = adminDb.collection("adhbhut-voyages").doc(id);
    const entryRef = voyageRef.collection("loading-discharging-data").doc("current");

    const result = await adminDb.runTransaction(async (transaction) => {
      const voyageSnapshot = await transaction.get(voyageRef);

      if (!voyageSnapshot.exists) return "not-found";
      if (voyageSnapshot.get("status") !== "Open") return "not-open";

      transaction.create(entryRef, {
        ...parsed.data,
        createdBy: username,
        createdAt: FieldValue.serverTimestamp(),
        lastChangedBy: username,
        lastChangedAt: FieldValue.serverTimestamp(),
      });

      transaction.update(voyageRef, {
        status: parsed.data.voyageStatus,
        lastChangedBy: username,
        lastChangedAt: FieldValue.serverTimestamp(),
      });

      return "saved";
    });

    if (result === "not-found") {
      return NextResponse.json({ error: "Voyage not found." }, { status: 404 });
    }

    if (result === "not-open") {
      return NextResponse.json(
        { error: "This voyage is no longer open." },
        { status: 409 },
      );
    }

    return NextResponse.json({ ok: true, status: parsed.data.voyageStatus });
  } catch (error) {
    console.error("Could not save loading/discharging data:", error);
    return NextResponse.json(
      { error: "Could not save loading/discharging data." },
      { status: 500 },
    );
  }
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!(await getSessionUsername())) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const { id } = await params;
  if (!id || id.includes("/")) {
    return NextResponse.json({ error: "Invalid voyage ID." }, { status: 400 });
  }

  try {
    const voyageRef = adminDb.collection("adhbhut-voyages").doc(id);
    const voyage = await voyageRef.get();

    if (!voyage.exists) {
      return NextResponse.json({ error: "Voyage not found." }, { status: 404 });
    }

    const entry = await getCurrentEntry(voyageRef);
    if (!entry?.exists) {
      return NextResponse.json(
        { error: "No loading/discharging data exists for this voyage." },
        { status: 404 },
      );
    }

    return NextResponse.json({
      entryId: entry.id,
      entry: entry.data(),
    });
  } catch (error) {
    console.error("Could not load loading/discharging data:", error);
    return NextResponse.json(
      { error: "Could not load loading/discharging data." },
      { status: 500 },
    );
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const username = await getSessionUsername();
  if (!username) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const { id } = await params;
  const entryId = new URL(request.url).searchParams.get("entryId");

  if (!id || id.includes("/") || !entryId || entryId.includes("/")) {
    return NextResponse.json(
      { error: "Invalid voyage or entry ID." },
      { status: 400 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Some submitted voyage details are invalid." },
      { status: 400 },
    );
  }

  if (JSON.stringify(parsed.data).length > 900_000) {
    return NextResponse.json(
      { error: "The submitted voyage details are too large." },
      { status: 413 },
    );
  }

  try {
    const voyageRef = adminDb.collection("adhbhut-voyages").doc(id);
    const entryRef = voyageRef.collection("loading-discharging-data").doc(entryId);

    const result = await adminDb.runTransaction(async (transaction) => {
      const [voyageSnapshot, entrySnapshot] = await Promise.all([
        transaction.get(voyageRef),
        transaction.get(entryRef),
      ]);

      if (!voyageSnapshot.exists) return "voyage-not-found";
      if (!entrySnapshot.exists) return "entry-not-found";

      transaction.update(entryRef, {
        ...parsed.data,
        lastChangedBy: username,
        lastChangedAt: FieldValue.serverTimestamp(),
      });

      transaction.update(voyageRef, {
        status: parsed.data.voyageStatus,
        lastChangedBy: username,
        lastChangedAt: FieldValue.serverTimestamp(),
      });

      return "saved";
    });

    if (result === "voyage-not-found") {
      return NextResponse.json({ error: "Voyage not found." }, { status: 404 });
    }
    if (result === "entry-not-found") {
      return NextResponse.json(
        { error: "Loading/discharging data not found." },
        { status: 404 },
      );
    }

    return NextResponse.json({ ok: true, status: parsed.data.voyageStatus });
  } catch (error) {
    console.error("Could not update loading/discharging data:", error);
    return NextResponse.json(
      { error: "Could not update loading/discharging data." },
      { status: 500 },
    );
  }
}