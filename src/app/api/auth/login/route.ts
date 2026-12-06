import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { createSessionToken, SESSION_COOKIE } from "@/lib/session";
import { FieldValue } from "firebase-admin/firestore";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  if (
    !body ||
    typeof body !== "object" ||
    !("username" in body) ||
    !("password" in body) ||
    typeof body.username !== "string" ||
    typeof body.password !== "string"
  ) {
    return NextResponse.json({ error: "Enter your user ID and password." }, { status: 400 });
  }

  const username = body.username.trim().toLowerCase();
  const password = body.password;

  if (!username || !password) {
    return NextResponse.json({ error: "Enter your user ID and password." }, { status: 400 });
  }

  try {
    const matches = await adminDb
      .collection("users")
      .where("username", "==", username)
      .limit(2)
      .get();

    if (matches.size !== 1) {
      return NextResponse.json({ error: "Invalid user ID or password." }, { status: 401 });
    }

    const passwordHash = matches.docs[0].get("password");

    if (
      typeof passwordHash !== "string" ||
      !(await bcrypt.compare(password, passwordHash))
    ) {
      return NextResponse.json({ error: "Invalid user ID or password." }, { status: 401 });
    }

    const token = await createSessionToken(username);
    const cookieStore = await cookies();

    cookieStore.set(SESSION_COOKIE, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 8,
    });

    await adminDb.collection("users").doc(matches.docs[0].id).set({
      uploadedBy: username,
      lastChangedBy: username,
      uploadedAt: FieldValue.serverTimestamp(),
      lastChangedAt: FieldValue.serverTimestamp(),
    }, { merge: true });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Login failed:", error);
    return NextResponse.json({ error: "Unable to sign in right now." }, { status: 500 });
  }
}