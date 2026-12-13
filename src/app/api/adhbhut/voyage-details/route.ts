import { NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { getSessionUsername } from "@/lib/session";

export const runtime = "nodejs";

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
    const entriesSnapshot = await voyageRef
      .collection("loading-discharging-data")
      .get();

    const entry = entriesSnapshot.docs[0];

    return NextResponse.json({
      voyage: {
        id: voyageId,
        voyageNumber: data.voyageNumber,
        status: data.status,
        lastChangedAt: data.lastChangedAt ?? null,
        lastChangedBy: data.lastChangedBy ?? null,
      },
      entries: entry
        ? [{ id: entry.id, ...entry.data() }]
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