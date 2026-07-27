/**
 * Everything specific to Google's OAuth handshake lives here.
 */

export const GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
export const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
export const GOOGLE_USERINFO_URL =
  "https://www.googleapis.com/oauth2/v3/userinfo";

/**
 * The permissions we ask Google for.
 *
 * drive.readonly and gmail.readonly are what Google calls "restricted" scopes.
 * They are the reason an unverified app is limited to 100 test users. We ask
 * for read-only access and nothing else — Findle can never modify or delete
 * anything in your account.
 */
export const SCOPES = [
  "openid",
  "email",
  "profile",
  "https://www.googleapis.com/auth/drive.readonly",
  "https://www.googleapis.com/auth/gmail.readonly",
].join(" ");

/**
 * Works out the public address of this app (e.g. https://findle.vercel.app).
 *
 * Vercel puts the real hostname in x-forwarded-host. Set APP_URL if you want to
 * pin it to one exact address instead.
 */
export function appOrigin(request: Request): string {
  const configured = process.env.APP_URL?.trim();
  if (configured) return configured.replace(/\/+$/, "");

  const host =
    request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  const proto = request.headers.get("x-forwarded-proto") ?? "https";
  if (host) return `${proto}://${host}`;
  return new URL(request.url).origin;
}

export function redirectUri(request: Request): string {
  return `${appOrigin(request)}/api/auth/callback`;
}

export type GoogleTokenResponse = {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  scope?: string;
  token_type?: string;
  error?: string;
  error_description?: string;
};

export type GoogleUserInfo = {
  sub: string;
  email?: string;
  email_verified?: boolean;
  name?: string;
  picture?: string;
};
