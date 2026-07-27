import { NextResponse } from "next/server";
import { SESSION_COOKIE } from "@/lib/session";
import { appOrigin } from "@/lib/oauth";

export const dynamic = "force-dynamic";

/**
 * Signing out just deletes the cookie. Since the cookie was the only place the
 * Google tokens lived, signing out genuinely removes them.
 */
export async function POST(request: Request) {
  const response = NextResponse.redirect(appOrigin(request) + "/", {
    status: 303,
  });
  response.cookies.delete(SESSION_COOKIE);
  return response;
}
