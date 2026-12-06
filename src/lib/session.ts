import { cookies } from "next/headers";
import { jwtVerify, SignJWT } from "jose";

export const SESSION_COOKIE = "hpcl_session";

function getSigningKey(): Uint8Array {
  const secret = process.env.AUTH_SECRET;

  if (!secret) {
    throw new Error("AUTH_SECRET is not configured.");
  }

  const key = new TextEncoder().encode(secret);

  if (key.byteLength < 32) {
    throw new Error("AUTH_SECRET must be at least 32 bytes.");
  }

  return key;
}

export async function createSessionToken(username: string): Promise<string> {
  return new SignJWT({ username })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuer("hpcl-ds-logistics")
    .setAudience("hpcl-web")
    .setIssuedAt()
    .setExpirationTime("8h")
    .sign(getSigningKey());
}

export async function getSessionUsername(): Promise<string | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;

  if (!token) {
    return null;
  }

  try {
    const { payload } = await jwtVerify(token, getSigningKey(), {
      issuer: "hpcl-ds-logistics",
      audience: "hpcl-web",
    });

    return typeof payload.username === "string" ? payload.username : null;
  } catch {
    return null;
  }
}