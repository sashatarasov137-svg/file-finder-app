import { getSession } from "@/lib/session";
import SearchApp from "@/components/SearchApp";

export const dynamic = "force-dynamic";

const ERRORS: Record<string, string> = {
  declined: "You cancelled the Google sign-in. Nothing was shared.",
  not_invited:
    "That account isn't on the invite list yet. Ask the owner to add you.",
  session_expired: "That took too long. Please try signing in again.",
  bad_state: "Sign-in couldn't be verified. Please try again.",
  missing_code: "Google didn't send back a sign-in code. Please try again.",
  token_exchange: "Google wouldn't complete the sign-in. Please try again.",
  userinfo: "Couldn't read your Google profile. Please try again.",
  no_email: "Your Google account needs a verified email address.",
};

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const [session, params] = await Promise.all([getSession(), searchParams]);
  const error = params.error ? ERRORS[params.error] ?? null : null;

  if (session) {
    return (
      <SearchApp
        name={session.name}
        email={session.email}
        picture={session.picture}
      />
    );
  }

  return (
    <main className="shell">
      <div className="topbar">
        <div className="wordmark">
          <span className="mark" aria-hidden="true">
            ⌕
          </span>
          Findle
        </div>
      </div>

      <section className="hero">
        <h1>Every file you own. One search box.</h1>
        <p>
          You know the file exists. You just can&apos;t remember whether it&apos;s
          in Drive, or buried in an email from four months ago. Findle searches
          both at the same time.
        </p>

        {error && <div className="warn">{error}</div>}

        <a className="signin" href="/api/auth/login">
          <svg width="19" height="19" viewBox="0 0 48 48" aria-hidden="true">
            <path
              fill="#EA4335"
              d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
            />
            <path
              fill="#4285F4"
              d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
            />
            <path
              fill="#FBBC05"
              d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
            />
            <path
              fill="#34A853"
              d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
            />
          </svg>
          Continue with Google
        </a>

        <div className="pitch">
          <div>
            <span className="emoji" aria-hidden="true">
              🔍
            </span>
            <span>
              <b>Searches inside your documents</b>
              Not just filenames. If the words are in the PDF, Findle finds it.
            </span>
          </div>
          <div>
            <span className="emoji" aria-hidden="true">
              📎
            </span>
            <span>
              <b>Digs out email attachments</b>
              The contract someone sent you in March, without scrolling Gmail.
            </span>
          </div>
          <div>
            <span className="emoji" aria-hidden="true">
              🔒
            </span>
            <span>
              <b>Keeps nothing</b>
              No database, no copies of your files. Findle asks Google for
              results the moment you type, then forgets. Read-only access — it
              can never change or delete anything.
            </span>
          </div>
        </div>

        <p className="footer">
          Findle only ever reads. Revoke its access any time at{" "}
          <a
            href="https://myaccount.google.com/permissions"
            style={{ textDecoration: "underline" }}
          >
            your Google account permissions
          </a>
          .
        </p>
      </section>
    </main>
  );
}
