import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";
import { z } from "zod";
import { adminDb } from "@/lib/firebase-admin";
import { getSessionUsername } from "@/lib/session";
import { ADHBHUT_PORTS } from "@/lib/adhbhut-ports";

export const runtime = "nodejs";

const nonNegativeNumber = z.number().finite().min(0);

const portDataSchema = z.object({
  portName: z.enum(ADHBHUT_PORTS),
  gstRate: nonNegativeNumber.max(100),
  berthHireCharges: nonNegativeNumber,
  pilotageCharges: nonNegativeNumber,
  portDues: nonNegativeNumber,
  warphageCharges: nonNegativeNumber,
  anchorageCharges: nonNegativeNumber,
});

const portDataCollection = adminDb.collection("adhbhut-port-data");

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

  const parsed = portDataSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Enter a valid port and non-negative numeric values." },
      { status: 400 },
    );
  }

  const id = Buffer.from(parsed.data.portName, "utf8").toString("base64url");
  const portRef = portDataCollection.doc(id);

  try {
    const created = await adminDb.runTransaction(async (transaction) => {
      if ((await transaction.get(portRef)).exists) return false;

      transaction.create(portRef, {
        ...parsed.data,
        createdBy: username,
        createdAt: FieldValue.serverTimestamp(),
      });

      return true;
    });

    if (!created) {
      return NextResponse.json(
        { error: "Port data already exists for this port." },
        { status: 409 },
      );
    }

    return NextResponse.json(
      { ok: true, portName: parsed.data.portName },
      { status: 201 },
    );
  } catch (error) {
    console.error("Could not save port data:", error);
    return NextResponse.json(
      { error: "Could not save port data." },
      { status: 500 },
    );
  }
}

export async function GET() {
  if (!(await getSessionUsername())) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  try {
    const snapshot = await portDataCollection.orderBy("portName", "asc").get();

    const ports = snapshot.docs.map((doc) => {
      const parsed = portDataSchema.safeParse(doc.data());

      if (!parsed.success) {
        throw new Error(`Invalid port data document: ${doc.id}`);
      }

      return { id: doc.id, ...parsed.data };
    });

    return NextResponse.json({ ports });
  } catch (error) {
    console.error("Could not load port data:", error);
    return NextResponse.json(
      { error: "Could not load port data." },
      { status: 500 },
    );
  }
}