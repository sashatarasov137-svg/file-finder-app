import { NextResponse } from "next/server";
import {
  STATE_COOKIE,
  VERIFIER_COOKIE,
  codeChallengeFor,
  randomUrlSafe,
  sessionCookieOptions,
} from "@/lib/session";
import { GOOGLE_AUTH_URL, SCOPES, redirectUri } from "@/lib/oauth";

export const dynamic = "force-dynamic";

/**
 * Step 1 of signing in: send the user to Google.
 *
 * We generate two random values first:
 *  - state:    comes back unchanged, proving the reply is for our request
 *  - verifier: PKCE, proving the app redeeming the code is the one that asked
 */
export async function GET(request: Request) {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) {
    return NextResponse.json(
      { error: "GOOGLE_CLIENT_ID is not set. Check your Vercel settings." },
      { status: 500 }
    );
  }

  const state = randomUrlSafe();
  const verifier = randomUrlSafe();

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri(request),
    response_type: "code",
    scope: SCOPES,
    // offline + consent guarantees Google hands us a refresh token every time,
    // which is what keeps you signed in for 30 days.
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    state,
    code_challenge: codeChallengeFor(verifier),
    code_challenge_method: "S256",
  });

  const response = NextResponse.redirect(`${GOOGLE_AUTH_URL}?${params}`);

  // These two only need to survive the round trip to Google — 10 minutes.
  const opts = sessionCookieOptions(600);
  response.cookies.set(STATE_COOKIE, state, opts);
  response.cookies.set(VERIFIER_COOKIE, verifier, opts);

  return response;
}
