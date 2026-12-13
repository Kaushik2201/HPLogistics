import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase-admin";
import { getSessionUsername } from "@/lib/session";

export const runtime = "nodejs";

const collection = adminDb.collection("adhbhut-products");
const allowedFontSizes = new Set(["12px", "14px", "16px", "18px", "24px", "32px"]);

type RecordValue = Record<string, unknown>;

function isRecord(value: unknown): value is RecordValue {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function safeMark(value: unknown): boolean {
  if (!isRecord(value)) return false;
  if (value.type === "bold" || value.type === "italic") return true;

  return (
    value.type === "textStyle" &&
    isRecord(value.attrs) &&
    typeof value.attrs.fontSize === "string" &&
    allowedFontSizes.has(value.attrs.fontSize)
  );
}

function safeNode(value: unknown): boolean {
  if (!isRecord(value) || typeof value.type !== "string") return false;

  if (value.type === "text") {
    return (
      typeof value.text === "string" &&
      (value.marks === undefined ||
        (Array.isArray(value.marks) && value.marks.every(safeMark)))
    );
  }

  if (value.type === "hardBreak") return true;

  if (!Array.isArray(value.content)) return false;

  if (value.type === "doc" || value.type === "paragraph") {
    return value.content.every(safeNode);
  }

  if (value.type === "bulletList") {
    return value.content.every(
      (item) =>
        isRecord(item) &&
        item.type === "listItem" &&
        Array.isArray(item.content) &&
        item.content.every(
          (child) =>
            isRecord(child) &&
            (child.type === "paragraph" || child.type === "bulletList") &&
            safeNode(child),
        ),
    );
  }

  if (value.type === "listItem") {
    return value.content.every(
      (child) =>
        isRecord(child) &&
        (child.type === "paragraph" || child.type === "bulletList") &&
        safeNode(child),
    );
  }

  return false;
}

function validDescription(value: unknown): value is RecordValue {
  return (
    isRecord(value) &&
    value.type === "doc" &&
    Array.isArray(value.content) &&
    safeNode(value) &&
    JSON.stringify(value).length <= 100_000
  );
}

function hasDescriptionText(value: unknown): boolean {
  if (!isRecord(value)) return false;
  if (value.type === "text") {
    return typeof value.text === "string" && value.text.trim().length > 0;
  }
  return Array.isArray(value.content) && value.content.some(hasDescriptionText);
}

function normalizeName(value: string): string {
  return value.replace(/\s+/gu, "").toUpperCase();
}

function productRef(name: string) {
  const id = Buffer.from(name, "utf8").toString("base64url");
  return collection.doc(id);
}

export async function GET() {
  if (!(await getSessionUsername())) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  try {
    const snapshot = await collection.orderBy("name").get();
    const products = snapshot.docs.map((doc) => {
      const data = doc.data();
      if (typeof data.name !== "string" || !validDescription(data.description)) {
        throw new Error(`Invalid product document: ${doc.id}`);
      }
      return { id: doc.id, name: data.name, description: data.description };
    });

    return NextResponse.json({ products });
  } catch (error) {
    console.error("Could not load products:", error);
    return NextResponse.json({ error: "Could not load products." }, { status: 500 });
  }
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
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  if (!isRecord(body) || typeof body.name !== "string") {
    return NextResponse.json({ error: "Enter a product name." }, { status: 400 });
  }

  const name = normalizeName(body.name);
  if (!name || name.length > 100) {
    return NextResponse.json(
      { error: "Product name must be 1–100 characters." },
      { status: 400 },
    );
  }
  if (!validDescription(body.description) || !hasDescriptionText(body.description)) {
    return NextResponse.json({ error: "Enter a valid product description." }, { status: 400 });
  }

  try {
    const ref = productRef(name);
    const created = await adminDb.runTransaction(async (transaction) => {
      if ((await transaction.get(ref)).exists) return false;

      transaction.set(ref, {
        name,
        description: body.description,
        createdBy: username,
        createdAt: FieldValue.serverTimestamp(),
        lastChangedBy: username,
        lastChangedAt: FieldValue.serverTimestamp(),
      });
      return true;
    });

    if (!created) {
      return NextResponse.json(
        { error: "A product with this name already exists." },
        { status: 409 },
      );
    }

    return NextResponse.json({ ok: true, id: ref.id, name }, { status: 201 });
  } catch (error) {
    console.error("Could not add product:", error);
    return NextResponse.json({ error: "Could not add product." }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  const username = await getSessionUsername();
  if (!username) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const id = new URL(request.url).searchParams.get("id");
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  if (!id || !isRecord(body) || !validDescription(body.description) ||
      !hasDescriptionText(body.description)) {
    return NextResponse.json({ error: "Enter a valid product description." }, { status: 400 });
  }

  try {
    const ref = collection.doc(id);
    const updated = await adminDb.runTransaction(async (transaction) => {
      if (!(await transaction.get(ref)).exists) return false;
      transaction.update(ref, {
        description: body.description,
        lastChangedBy: username,
        lastChangedAt: FieldValue.serverTimestamp(),
      });
      return true;
    });

    if (!updated) {
      return NextResponse.json({ error: "Product not found." }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Could not update product:", error);
    return NextResponse.json({ error: "Could not update product." }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  if (!(await getSessionUsername())) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const id = new URL(request.url).searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Product ID is required." }, { status: 400 });
  }

  try {
    const ref = collection.doc(id);
    const deleted = await adminDb.runTransaction(async (transaction) => {
      if (!(await transaction.get(ref)).exists) return false;
      transaction.delete(ref);
      return true;
    });

    if (!deleted) {
      return NextResponse.json({ error: "Product not found." }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Could not delete product:", error);
    return NextResponse.json({ error: "Could not delete product." }, { status: 500 });
  }
}