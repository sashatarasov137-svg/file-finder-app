import { createHash, randomBytes, createHmac } from "node:crypto";
import { EncryptJWT, jwtDecrypt } from "jose";
import { cookies } from "next/headers";

/**
 * Findle stores NOTHING in a database. There is no database.
 *
 * Your Google tokens live inside a single encrypted cookie in your own browser.
 * We can't read it without the SESSION_SECRET, and it never touches a server
 * disk. That is what makes this app free to run, and it's also the honest
 * answer when Google asks what we do with user data: we don't keep it.
 */

export const SESSION_COOKIE = "findle_session";
export const STATE_COOKIE = "findle_oauth_state";
export const VERIFIER_COOKIE = "findle_oauth_verifier";

/** 30 days, in seconds. How long you stay signed in. */
const SESSION_MAX_AGE = 60 * 60 * 24 * 30;

export type Session = {
  email: string;
  name: string;
  picture?: string;
  accessToken: string;
  refreshToken?: string;
  /** Unix seconds at which accessToken stops working. */
  expiresAt: number;
};

function secret(): Uint8Array {
  const raw = process.env.SESSION_SECRET;
  if (!raw || raw.length < 16) {
    throw new Error(
      "SESSION_SECRET is missing or too short. Set it in your Vercel environment variables."
    );
  }
  // AES-256-GCM needs exactly 32 bytes; hashing gives us that from any input.
  return new Uint8Array(createHash("sha256").update(raw).digest());
}

export async function encryptSession(session: Session): Promise<string> {
  return await new EncryptJWT({ ...session })
    .setProtectedHeader({ alg: "dir", enc: "A256GCM" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE}s`)
    .encrypt(secret());
}

export async function decryptSession(token: string): Promise<Session | null> {
  try {
    const { payload } = await jwtDecrypt(token, secret());
    if (!payload || typeof payload.email !== "string") return null;
    return {
      email: payload.email as string,
      name: (payload.name as string) ?? "",
      picture: payload.picture as string | undefined,
      accessToken: payload.accessToken as string,
      refreshToken: payload.refreshToken as string | undefined,
      expiresAt: (payload.expiresAt as number) ?? 0,
    };
  } catch {
    // Tampered, expired, or encrypted with an older SESSION_SECRET.
    return null;
  }
}

/** Reads the signed-in user from the request cookies, or null. */
export async function getSession(): Promise<Session | null> {
  const jar = await cookies();
  const raw = jar.get(SESSION_COOKIE)?.value;
  if (!raw) return null;
  return decryptSession(raw);
}

export function sessionCookieOptions(maxAge: number = SESSION_MAX_AGE) {
  return {
    httpOnly: true, // JavaScript on the page cannot read it
    secure: process.env.NODE_ENV === "production", // HTTPS only when live
    sameSite: "lax" as const, // blocks most cross-site request forgery
    path: "/",
    maxAge,
  };
}

/* -------------------------------------------------------------------------- */
/* PKCE + CSRF helpers for the OAuth handshake                                */
/* -------------------------------------------------------------------------- */

function base64url(input: Buffer): string {
  return input
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

export function randomUrlSafe(bytes = 32): string {
  return base64url(randomBytes(bytes));
}

/** PKCE: proves the app finishing login is the same one that started it. */
export function codeChallengeFor(verifier: string): string {
  return base64url(createHash("sha256").update(verifier).digest());
}

/** Constant-time compare so we don't leak the state value through timing. */
export function safeEqual(a: string, b: string): boolean {
  if (typeof a !== "string" || typeof b !== "string") return false;
  // HMAC both sides first: equal-length digests make timingSafeEqual usable
  // even when the inputs have different lengths.
  const key = randomBytes(32);
  const ha = createHmac("sha256", key).update(a).digest();
  const hb = createHmac("sha256", key).update(b).digest();
  return ha.equals(hb);
}

/* -------------------------------------------------------------------------- */
/* Access token refresh                                                        */
/* -------------------------------------------------------------------------- */

export type RefreshResult =
  | { ok: true; session: Session; changed: boolean }
  | { ok: false; reason: "expired" };

/**
 * Google access tokens die after about an hour. The refresh token lets us get
 * a new one silently. If that fails, the user simply signs in again.
 */
export async function withFreshAccessToken(
  session: Session
): Promise<RefreshResult> {
  const nowSeconds = Math.floor(Date.now() / 1000);
  // Refresh a minute early so a slow request doesn't expire mid-flight.
  if (session.expiresAt - 60 > nowSeconds) {
    return { ok: true, session, changed: false };
  }
  if (!session.refreshToken) {
    return { ok: false, reason: "expired" };
  }

  try {
    const res = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: process.env.GOOGLE_CLIENT_ID ?? "",
        client_secret: process.env.GOOGLE_CLIENT_SECRET ?? "",
        grant_type: "refresh_token",
        refresh_token: session.refreshToken,
      }),
      signal: AbortSignal.timeout(10_000),
    });

    if (!res.ok) return { ok: false, reason: "expired" };
    const data = (await res.json()) as {
      access_token?: string;
      expires_in?: number;
      refresh_token?: string;
    };
    if (!data.access_token) return { ok: false, reason: "expired" };

    return {
      ok: true,
      changed: true,
      session: {
        ...session,
        accessToken: data.access_token,
        expiresAt: nowSeconds + (data.expires_in ?? 3600),
        // Google usually omits refresh_token on refresh; keep the one we have.
        refreshToken: data.refresh_token ?? session.refreshToken,
      },
    };
  } catch {
    return { ok: false, reason: "expired" };
  }
}

/** Optional allowlist so you control who gets in, without touching Google. */
export function isEmailAllowed(email: string): boolean {
  const raw = process.env.ALLOWED_EMAILS?.trim();
  if (!raw) return true; // no list configured — Google's test users govern access
  const allowed = raw
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return allowed.includes(email.toLowerCase());
}
