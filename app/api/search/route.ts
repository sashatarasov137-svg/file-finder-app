import { NextResponse } from "next/server";
import {
  SESSION_COOKIE,
  encryptSession,
  getSession,
  sessionCookieOptions,
  withFreshAccessToken,
} from "@/lib/session";
import {
  GoogleAuthError,
  searchEverything,
  type SearchSource,
} from "@/lib/google";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "signed_out" }, { status: 401 });
  }

  const url = new URL(request.url);
  const query = (url.searchParams.get("q") ?? "").trim();
  if (query.length < 2) {
    return NextResponse.json({ hits: [], errors: [] });
  }

  const requested = url.searchParams.get("sources");
  const sources: SearchSource[] = requested
    ? (requested.split(",").filter((s) => s === "drive" || s === "gmail") as
        | SearchSource[])
    : ["drive", "gmail"];
  const attachmentsOnly = url.searchParams.get("allMail") !== "1";

  // Silently swap in a new access token if the old one aged out.
  const refreshed = await withFreshAccessToken(session);
  if (!refreshed.ok) {
    const response = NextResponse.json({ error: "signed_out" }, { status: 401 });
    response.cookies.delete(SESSION_COOKIE);
    return response;
  }

  try {
    const outcome = await searchEverything(
      query,
      refreshed.session.accessToken,
      refreshed.session.email,
      { sources, attachmentsOnly }
    );

    const response = NextResponse.json(outcome);
    if (refreshed.changed) {
      response.cookies.set(
        SESSION_COOKIE,
        await encryptSession(refreshed.session),
        sessionCookieOptions()
      );
    }
    return response;
  } catch (error) {
    if (error instanceof GoogleAuthError) {
      const response = NextResponse.json(
        { error: "signed_out" },
        { status: 401 }
      );
      response.cookies.delete(SESSION_COOKIE);
      return response;
    }
    return NextResponse.json({ error: "search_failed" }, { status: 500 });
  }
}
