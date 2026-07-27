"use client";

import { useEffect, useRef, useState } from "react";
import type { SearchHit, SearchSource } from "@/lib/google";

const DEBOUNCE_MS = 450;
const MIN_CHARS = 2;

const BADGES: Record<string, string> = {
  "Google Doc": "DOC",
  "Google Sheet": "SHEET",
  "Google Slides": "SLIDE",
  "Google Form": "FORM",
  "Google Drawing": "DRAW",
  Folder: "DIR",
  PDF: "PDF",
  Word: "DOC",
  Excel: "XLS",
  PowerPoint: "PPT",
  Text: "TXT",
  CSV: "CSV",
  Zip: "ZIP",
  Image: "IMG",
  Video: "VID",
  Audio: "AUD",
  Email: "MAIL",
};

function badgeFor(hit: SearchHit): string {
  return BADGES[hit.kind] ?? "FILE";
}

function timeAgo(iso?: string): string {
  if (!iso) return "";
  const then = Date.parse(iso);
  if (Number.isNaN(then)) return "";
  const days = Math.floor((Date.now() - then) / 86_400_000);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 30) return `${days} days ago`;
  if (days < 365) return `${Math.floor(days / 30)} months ago`;
  const years = Math.floor(days / 365);
  return years === 1 ? "a year ago" : `${years} years ago`;
}

function fileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return "";
  const units = ["B", "KB", "MB", "GB"];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value < 10 && unit > 0 ? value.toFixed(1) : Math.round(value)} ${
    units[unit]
  }`;
}

export default function SearchApp({
  name,
  email,
  picture,
}: {
  name: string;
  email: string;
  picture?: string;
}) {
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [expired, setExpired] = useState(false);
  const [failed, setFailed] = useState(false);
  const [useDrive, setUseDrive] = useState(true);
  const [useGmail, setUseGmail] = useState(true);
  const [allMail, setAllMail] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    const sources: SearchSource[] = [
      ...(useDrive ? (["drive"] as const) : []),
      ...(useGmail ? (["gmail"] as const) : []),
    ];

    if (trimmed.length < MIN_CHARS || sources.length === 0) {
      setHits([]);
      setLoading(false);
      setHasSearched(false);
      return;
    }

    setLoading(true);
    setFailed(false);
    const controller = new AbortController();

    // Wait for a pause in typing so we don't fire a request per keystroke.
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams({
          q: trimmed,
          sources: sources.join(","),
        });
        if (allMail) params.set("allMail", "1");

        const res = await fetch(`/api/search?${params}`, {
          signal: controller.signal,
        });

        if (res.status === 401) {
          setExpired(true);
          setLoading(false);
          return;
        }
        if (!res.ok) {
          setFailed(true);
          setHits([]);
          setLoading(false);
          setHasSearched(true);
          return;
        }

        const data = (await res.json()) as { hits: SearchHit[] };
        setHits(data.hits ?? []);
        setHasSearched(true);
        setLoading(false);
      } catch (error) {
        // AbortError just means the user kept typing — not a real failure.
        if ((error as Error)?.name === "AbortError") return;
        setFailed(true);
        setLoading(false);
        setHasSearched(true);
      }
    }, DEBOUNCE_MS);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, useDrive, useGmail, allMail]);

  if (expired) {
    return (
      <main className="shell">
        <div className="hero">
          <h1>Signed out</h1>
          <p>Your Google session ended. Sign in again to keep searching.</p>
          <a className="signin" href="/api/auth/login">
            Continue with Google
          </a>
        </div>
      </main>
    );
  }

  const trimmed = query.trim();

  return (
    <main className="shell">
      <header className="topbar">
        <div className="wordmark">
          <span className="mark" aria-hidden="true">
            ⌕
          </span>
          Findle
        </div>
        <div className="who">
          {picture && (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img className="avatar" src={picture} alt="" />
          )}
          <span title={email}>{name}</span>
          <form action="/api/auth/logout" method="post">
            <button className="linkbtn" type="submit">
              Sign out
            </button>
          </form>
        </div>
      </header>

      <div className="searchbox">
        <svg
          width="19"
          height="19"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.2-3.2" />
        </svg>
        <input
          ref={inputRef}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search everything…"
          aria-label="Search your files"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="search"
          type="search"
        />
        {loading && <div className="spinner" aria-label="Searching" />}
        {!loading && query && (
          <button
            className="clear"
            onClick={() => {
              setQuery("");
              inputRef.current?.focus();
            }}
            aria-label="Clear search"
            type="button"
          >
            ×
          </button>
        )}
      </div>

      <div className="filters">
        <button
          className="chip"
          data-on={useDrive}
          onClick={() => setUseDrive((on) => !on)}
          type="button"
        >
          Drive
        </button>
        <button
          className="chip"
          data-on={useGmail}
          onClick={() => setUseGmail((on) => !on)}
          type="button"
        >
          Gmail
        </button>
        {useGmail && (
          <button
            className="chip"
            data-on={allMail}
            onClick={() => setAllMail((on) => !on)}
            type="button"
            title="By default Findle only shows emails that carry an attachment"
          >
            Include emails without attachments
          </button>
        )}
      </div>

      {failed && (
        <div className="warn">
          Something went wrong talking to Google. Try again in a moment.
        </div>
      )}

      {hits.length > 0 && (
        <ul className="results">
          {hits.map((hit) => (
            <li key={hit.id}>
              <a
                className="hit"
                href={hit.url}
                target="_blank"
                rel="noopener noreferrer"
              >
                <span className="badge" data-source={hit.source}>
                  {badgeFor(hit)}
                </span>
                <span className="hit-body">
                  <span className="hit-title">{hit.title}</span>
                  <span className="hit-sub">{hit.subtitle}</span>
                  <span className="hit-meta">
                    <b>{hit.source === "drive" ? "Drive" : "Gmail"}</b>
                    {hit.modified && <span>· {timeAgo(hit.modified)}</span>}
                    {hit.size ? <span>· {fileSize(hit.size)}</span> : null}
                    {hit.attachments && hit.attachments.length > 1 && (
                      <span>· +{hit.attachments.length - 1} more attached</span>
                    )}
                  </span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}

      {!loading && hasSearched && hits.length === 0 && !failed && (
        <div className="note">
          Nothing matched <strong>{trimmed}</strong>. Try fewer words, or a
          phrase you know is inside the document.
        </div>
      )}

      {!hasSearched && trimmed.length < MIN_CHARS && (
        <p className="hint">
          Type at least {MIN_CHARS} characters. Searches filenames{" "}
          <em>and</em> the text inside your documents. Use{" "}
          <kbd>&quot;quotes&quot;</kbd> for an exact phrase.
        </p>
      )}
    </main>
  );
}
