import { NextResponse } from "next/server";
import {
  SESSION_COOKIE,
  STATE_COOKIE,
  VERIFIER_COOKIE,
  encryptSession,
  isEmailAllowed,
  safeEqual,
  sessionCookieOptions,
  type Session,
} from "@/lib/session";
import {
  GOOGLE_TOKEN_URL,
  GOOGLE_USERINFO_URL,
  appOrigin,
  redirectUri,
  type GoogleTokenResponse,
  type GoogleUserInfo,
} from "@/lib/oauth";

export const dynamic = "force-dynamic";

function fail(request: Request, code: string) {
  return NextResponse.redirect(`${appOrigin(request)}/?error=${code}`);
}

/**
 * Step 2 of signing in: Google sends the user back here with a one-time code.
 * We trade that code for tokens, then store them in an encrypted cookie.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");

  // The user pressed "Cancel" on Google's consent screen, or Google objected.
  if (url.searchParams.get("error")) return fail(request, "declined");
  if (!code || !state) return fail(request, "missing_code");

  // --- CSRF check: does the returned state match the one we issued? ---
  const cookieHeader = request.headers.get("cookie") ?? "";
  const readCookie = (name: string) =>
    cookieHeader
      .split(";")
      .map((c) => c.trim())
      .find((c) => c.startsWith(`${name}=`))
      ?.slice(name.length + 1);

  const expectedState = readCookie(STATE_COOKIE);
  const verifier = readCookie(VERIFIER_COOKIE);

  if (!expectedState || !verifier) return fail(request, "session_expired");
  if (!safeEqual(decodeURIComponent(expectedState), state)) {
    return fail(request, "bad_state");
  }

  // --- Trade the code for access + refresh tokens ---
  let tokens: GoogleTokenResponse;
  try {
    const res = await fetch(GOOGLE_TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: process.env.GOOGLE_CLIENT_ID ?? "",
        client_secret: process.env.GOOGLE_CLIENT_SECRET ?? "",
        code,
        code_verifier: decodeURIComponent(verifier),
        grant_type: "authorization_code",
        redirect_uri: redirectUri(request),
      }),
      signal: AbortSignal.timeout(10_000),
    });
    tokens = (await res.json()) as GoogleTokenResponse;
    if (!res.ok || !tokens.access_token) return fail(request, "token_exchange");
  } catch {
    return fail(request, "token_exchange");
  }

  // --- Find out who just signed in ---
  let profile: GoogleUserInfo;
  try {
    const res = await fetch(GOOGLE_USERINFO_URL, {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return fail(request, "userinfo");
    profile = (await res.json()) as GoogleUserInfo;
  } catch {
    return fail(request, "userinfo");
  }

  if (!profile.email || profile.email_verified === false) {
    return fail(request, "no_email");
  }
  if (!isEmailAllowed(profile.email)) {
    return fail(request, "not_invited");
  }

  const session: Session = {
    email: profile.email,
    name: profile.name ?? profile.email,
    picture: profile.picture,
    accessToken: tokens.access_token,
    refreshToken: tokens.refresh_token,
    expiresAt: Math.floor(Date.now() / 1000) + (tokens.expires_in ?? 3600),
  };

  const response = NextResponse.redirect(appOrigin(request) + "/");
  response.cookies.set(
    SESSION_COOKIE,
    await encryptSession(session),
    sessionCookieOptions()
  );
  // The handshake is over; these are no longer needed.
  response.cookies.delete(STATE_COOKIE);
  response.cookies.delete(VERIFIER_COOKIE);

  return response;
}
