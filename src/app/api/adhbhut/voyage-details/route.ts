import { NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { getSessionUsername } from "@/lib/session";
import { Timestamp } from "firebase-admin/firestore";

export const runtime = "nodejs";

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

  const voyageNumber = new URL(request.url).searchParams.get("voyageNumber")?.trim();

  if (!voyageNumber) {
    return NextResponse.json(
      { error: "Voyage number is required." },
      { status: 400 },
    );
  }

  const voyageId = Buffer.from(voyageNumber, "utf8").toString("base64url");
  const voyageRef = adminDb.collection("adhbhut-voyages").doc(voyageId);

  try {
    const voyageSnapshot = await voyageRef.get();

    if (!voyageSnapshot.exists) {
      return NextResponse.json({ error: "Voyage not found." }, { status: 404 });
    }

    const data = voyageSnapshot.data() ?? {};
    const entry = await getCurrentEntry(voyageRef);

    return NextResponse.json({
      voyage: {
        id: voyageId,
        voyageNumber: data.voyageNumber,
        status: data.status,
        lastChangedAt: data.lastChangedAt ?? null,
        lastChangedBy: data.lastChangedBy ?? null,
      },
      entries: entry?.exists
        ? [{ id: entry.id, ...(entry.data() ?? {}) }]
        : [],
    });
  } catch (error) {
    console.error("Could not load voyage details:", error);
    return NextResponse.json(
      { error: "Could not load voyage details." },
      { status: 500 },
    );
  }
}