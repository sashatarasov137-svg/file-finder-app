/**
 * Live, federated search.
 *
 * We do not keep a copy of your files. When you type a query we forward it to
 * Google's own search engines and merge what comes back. Google Drive already
 * searches *inside* your documents and PDFs, so we get full-text search for
 * free, with no index to build, no storage to pay for, and nothing of yours
 * sitting on our server.
 */

export type SearchSource = "drive" | "gmail";

export type SearchHit = {
  id: string;
  source: SearchSource;
  title: string;
  subtitle: string;
  url: string;
  kind: string;
  mimeType?: string;
  modified?: string;
  size?: number;
  attachments?: { filename: string; mimeType: string }[];
};

/** Thrown when Google says the token is no longer good. */
export class GoogleAuthError extends Error {
  constructor(message = "Google sign-in expired") {
    super(message);
    this.name = "GoogleAuthError";
  }
}

const TIMEOUT_MS = 15_000;

/* -------------------------------------------------------------------------- */
/* Query helpers                                                              */
/* -------------------------------------------------------------------------- */

/** Escapes a value going inside single quotes in a Drive query. */
function escapeDriveLiteral(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
}

/**
 * Splits `budget "q3 plan" notes` into ["budget", "q3 plan", "notes"] so we can
 * require every term, which finds far more than matching the whole string as
 * one phrase.
 */
export function tokenize(query: string): string[] {
  const tokens: string[] = [];
  const pattern = /"([^"]+)"|(\S+)/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(query)) !== null) {
    const value = (match[1] ?? match[2] ?? "").trim();
    if (value) tokens.push(value);
  }
  return tokens.slice(0, 6); // more than 6 makes Google's query unwieldy
}

function driveQuery(query: string): string {
  const clauses = tokenize(query).map(
    (term) => `fullText contains '${escapeDriveLiteral(term)}'`
  );
  clauses.push("trashed = false");
  return clauses.join(" and ");
}

/** Adds ?authuser=you@gmail.com so links open in the right Google account. */
function withAuthUser(link: string, email: string): string {
  if (!link) return link;
  const separator = link.includes("?") ? "&" : "?";
  return `${link}${separator}authuser=${encodeURIComponent(email)}`;
}

/** Turns a MIME type into something a human wants to read. */
export function describeKind(mimeType?: string): string {
  if (!mimeType) return "File";
  const map: Record<string, string> = {
    "application/vnd.google-apps.document": "Google Doc",
    "application/vnd.google-apps.spreadsheet": "Google Sheet",
    "application/vnd.google-apps.presentation": "Google Slides",
    "application/vnd.google-apps.form": "Google Form",
    "application/vnd.google-apps.drawing": "Google Drawing",
    "application/vnd.google-apps.folder": "Folder",
    "application/pdf": "PDF",
    "text/plain": "Text",
    "text/csv": "CSV",
    "application/zip": "Zip",
    "application/msword": "Word",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
      "Word",
    "application/vnd.ms-excel": "Excel",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "Excel",
    "application/vnd.ms-powerpoint": "PowerPoint",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation":
      "PowerPoint",
  };
  if (map[mimeType]) return map[mimeType];
  if (mimeType.startsWith("image/")) return "Image";
  if (mimeType.startsWith("video/")) return "Video";
  if (mimeType.startsWith("audio/")) return "Audio";
  return "File";
}

async function googleFetch(url: string, accessToken: string): Promise<Response> {
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
    signal: AbortSignal.timeout(TIMEOUT_MS),
    cache: "no-store",
  });
  if (res.status === 401) throw new GoogleAuthError();
  return res;
}

/* -------------------------------------------------------------------------- */
/* Google Drive                                                               */
/* -------------------------------------------------------------------------- */

type DriveFile = {
  id: string;
  name: string;
  mimeType?: string;
  modifiedTime?: string;
  webViewLink?: string;
  size?: string;
  owners?: { displayName?: string; emailAddress?: string }[];
};

export async function searchDrive(
  query: string,
  accessToken: string,
  email: string,
  limit = 25
): Promise<SearchHit[]> {
  const fields =
    "files(id,name,mimeType,modifiedTime,webViewLink,size,owners(displayName,emailAddress))";

  const build = (includeSharedDrives: boolean) => {
    const params = new URLSearchParams({
      q: driveQuery(query),
      fields,
      pageSize: String(limit),
      supportsAllDrives: "true",
    });
    if (includeSharedDrives) {
      params.set("includeItemsFromAllDrives", "true");
      params.set("corpora", "allDrives");
    }
    return `https://www.googleapis.com/drive/v3/files?${params}`;
  };

  // Try including shared drives; if this account can't do that, fall back to
  // a plain personal-Drive search rather than showing the user an error.
  let res = await googleFetch(build(true), accessToken);
  if (res.status === 400 || res.status === 403) {
    res = await googleFetch(build(false), accessToken);
  }
  if (!res.ok) return [];

  const data = (await res.json()) as { files?: DriveFile[] };
  return (data.files ?? []).map((file) => {
    const owner = file.owners?.[0];
    const ownedByMe =
      !owner?.emailAddress ||
      owner.emailAddress.toLowerCase() === email.toLowerCase();
    return {
      id: `drive:${file.id}`,
      source: "drive" as const,
      title: file.name,
      subtitle: ownedByMe
        ? "Google Drive"
        : `Shared by ${owner?.displayName ?? owner?.emailAddress}`,
      url: withAuthUser(
        file.webViewLink ?? `https://drive.google.com/file/d/${file.id}/view`,
        email
      ),
      kind: describeKind(file.mimeType),
      mimeType: file.mimeType,
      modified: file.modifiedTime,
      size: file.size ? Number(file.size) : undefined,
    };
  });
}

/* -------------------------------------------------------------------------- */
/* Gmail                                                                      */
/* -------------------------------------------------------------------------- */

type GmailPart = {
  filename?: string;
  mimeType?: string;
  parts?: GmailPart[];
};

type GmailMessage = {
  id: string;
  threadId?: string;
  internalDate?: string;
  snippet?: string;
  payload?: GmailPart & { headers?: { name: string; value: string }[] };
};

function collectAttachments(
  part: GmailPart | undefined,
  found: { filename: string; mimeType: string }[] = []
): { filename: string; mimeType: string }[] {
  if (!part) return found;
  if (part.filename) {
    found.push({ filename: part.filename, mimeType: part.mimeType ?? "" });
  }
  for (const child of part.parts ?? []) collectAttachments(child, found);
  return found;
}

function header(message: GmailMessage, name: string): string {
  const match = message.payload?.headers?.find(
    (h) => h.name.toLowerCase() === name.toLowerCase()
  );
  return match?.value ?? "";
}

export async function searchGmail(
  query: string,
  accessToken: string,
  email: string,
  attachmentsOnly = true,
  limit = 10
): Promise<SearchHit[]> {
  const gmailQuery = attachmentsOnly ? `${query} has:attachment` : query;
  const listParams = new URLSearchParams({
    q: gmailQuery,
    maxResults: String(limit),
  });

  const listRes = await googleFetch(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages?${listParams}`,
    accessToken
  );
  if (!listRes.ok) return [];

  const list = (await listRes.json()) as { messages?: { id: string }[] };
  const ids = (list.messages ?? []).map((m) => m.id);
  if (ids.length === 0) return [];

  // Gmail's list call only returns IDs, so fetch the details in parallel.
  const details = await Promise.all(
    ids.map(async (id) => {
      try {
        const res = await googleFetch(
          `https://gmail.googleapis.com/gmail/v1/users/me/messages/${id}?format=full`,
          accessToken
        );
        if (!res.ok) return null;
        return (await res.json()) as GmailMessage;
      } catch (error) {
        if (error instanceof GoogleAuthError) throw error;
        return null;
      }
    })
  );

  return details.filter(Boolean).map((message) => {
    const msg = message as GmailMessage;
    const attachments = collectAttachments(msg.payload);
    const subject = header(msg, "Subject") || "(no subject)";
    const from = header(msg, "From");
    const primary = attachments[0];

    return {
      id: `gmail:${msg.id}`,
      source: "gmail" as const,
      // The attachment is what the user is hunting for, so lead with it.
      title: primary ? primary.filename : subject,
      subtitle: primary
        ? `Email: ${subject}${from ? ` — ${from.replace(/<.*>/, "").trim()}` : ""}`
        : `Email${from ? ` from ${from.replace(/<.*>/, "").trim()}` : ""}`,
      url: `https://mail.google.com/mail/u/${encodeURIComponent(
        email
      )}/#all/${msg.threadId ?? msg.id}`,
      kind: primary ? describeKind(primary.mimeType) : "Email",
      mimeType: primary?.mimeType,
      modified: msg.internalDate
        ? new Date(Number(msg.internalDate)).toISOString()
        : undefined,
      attachments,
    };
  });
}

/* -------------------------------------------------------------------------- */
/* Combined                                                                   */
/* -------------------------------------------------------------------------- */

export type SearchOutcome = {
  hits: SearchHit[];
  errors: { source: SearchSource; message: string }[];
};

export async function searchEverything(
  query: string,
  accessToken: string,
  email: string,
  options: { sources?: SearchSource[]; attachmentsOnly?: boolean } = {}
): Promise<SearchOutcome> {
  const sources = options.sources ?? ["drive", "gmail"];
  const errors: { source: SearchSource; message: string }[] = [];

  const tasks: Promise<SearchHit[]>[] = [];
  if (sources.includes("drive")) {
    tasks.push(
      searchDrive(query, accessToken, email).catch((error) => {
        if (error instanceof GoogleAuthError) throw error;
        errors.push({ source: "drive", message: "Drive search failed" });
        return [];
      })
    );
  }
  if (sources.includes("gmail")) {
    tasks.push(
      searchGmail(
        query,
        accessToken,
        email,
        options.attachmentsOnly ?? true
      ).catch((error) => {
        if (error instanceof GoogleAuthError) throw error;
        errors.push({ source: "gmail", message: "Gmail search failed" });
        return [];
      })
    );
  }

  const results = await Promise.all(tasks);
  const hits = results.flat();

  // Google ranks each source by its own relevance; we can't compare those
  // scores across services, so newest-first is the fairest merge.
  hits.sort((a, b) => {
    const aTime = a.modified ? Date.parse(a.modified) : 0;
    const bTime = b.modified ? Date.parse(b.modified) : 0;
    return bTime - aTime;
  });

  return { hits, errors };
}
