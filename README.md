# Findle

One search box for files scattered across Google Drive and Gmail.

You know the file exists. You just can't remember whether it's in Drive, or
attached to an email from four months ago. Findle searches both at once — and
searches *inside* your documents, not just their filenames.

**→ To put this on the internet, follow [DEPLOY.md](./DEPLOY.md).** It's written
for someone who has never written code, and every step works from a browser.

---

## How it works

Findle has no database. That's the whole design.

When you type a search, Findle forwards it to Google's own search engines —
the Drive API and the Gmail API — waits for both answers, merges them, and shows
you the result. Then it forgets. Nothing about your files is ever written down.

```
you type "invoice"
        │
        ├──→ Google Drive API   (searches filenames AND document contents)
        └──→ Gmail API          (searches emails carrying attachments)
                │
        merged, newest first, shown to you
```

This has three consequences worth understanding:

- **It's free to run.** Nothing to store means no database bill. Vercel's free
  tier is genuinely enough.
- **Results are always current.** There's no index to fall out of date. A file
  you created a minute ago is findable a minute ago.
- **It's the honest answer to "what do you do with my data?"** Nothing. Findle
  asks for read-only access and keeps no copy. That matters a lot if you ever
  apply for Google verification.

The trade-off: Findle can only find what Google can find, and it can't do
meaning-based search ("that budget thing from spring"). See
[Where to take it next](#where-to-take-it-next).

## How sign-in works

Your Google tokens live in one encrypted cookie in your own browser — not on a
server. Signing out deletes the cookie, which genuinely destroys them.

- **PKCE + state** protect the login handshake against interception and CSRF.
- **`httpOnly`** means JavaScript on the page can't read your session.
- **`AES-256-GCM`** encrypts the cookie contents using your `SESSION_SECRET`.
- **Read-only scopes.** Findle physically cannot modify or delete anything in
  your Google account. It never asked for permission to.

You can revoke Findle's access at any time at
[myaccount.google.com/permissions](https://myaccount.google.com/permissions).

## Installing it on a phone or tablet

Findle is a PWA, so it goes on a home screen with its own icon and no address
bar — no app store involved. On iPhone/iPad: Safari → **Share** → **Add to Home
Screen**. On Android and desktop Chrome it offers to install itself.

Step-by-step instructions, including the iOS quirk where you have to sign in
again inside the installed app, are in [DEPLOY.md](./DEPLOY.md#part-45--put-it-on-your-home-screen-2-minutes).

The relevant pieces are `app/manifest.ts` (name, colours, icons),
`public/sw.js` (offline support), and `components/InstallPrompt.tsx` (the
install banner). Icons are generated from a single vector definition by
`node scripts/generate-icons.mjs` — only needed if you change the logo.

## The files

| Path | What it does |
| --- | --- |
| `app/page.tsx` | Landing page for signed-out visitors |
| `components/SearchApp.tsx` | The search screen — typing, filters, results |
| `app/api/search/route.ts` | Receives a query, returns merged results |
| `lib/google.ts` | Talks to Drive and Gmail. **The interesting file.** |
| `lib/session.ts` | Encrypted cookie sessions and token refresh |
| `lib/oauth.ts` | Google OAuth constants and the permissions requested |
| `app/api/auth/*` | Sign in, finish signing in, sign out |
| `app/globals.css` | All styling. No framework, just CSS. |
| `app/manifest.ts` | Makes it installable on a home screen |
| `components/InstallPrompt.tsx` | The "Add to Home Screen" banner |
| `components/ServiceWorker.tsx` | Registers `public/sw.js` |
| `public/sw.js` | Offline fallback. Deliberately caches no HTML. |

Built with Next.js 15 and React 19. The only non-framework dependency is `jose`,
for cookie encryption. Everything is on a stable release — nothing in beta — so
this keeps working without maintenance.

## Running it on your own computer

Only needed if you want to experiment locally. You can skip this entirely and
work straight on Vercel.

```bash
npm install
cp .env.example .env.local   # then fill in the values
npm run dev                  # open http://localhost:3000
```

For local sign-in to work, add `http://localhost:3000/api/auth/callback` as an
authorised redirect URI in your Google OAuth client.

## Where to take it next

Roughly in order of value-for-effort:

1. **Dropbox and OneDrive.** Both have search APIs that work like Drive's. Add a
   `searchDropbox()` alongside `searchDrive()` in `lib/google.ts` and it drops
   into the existing merge. This is the natural next step.
2. **Recent files with an empty search box.** Show the last 20 things you
   touched before anyone types. Cheap to build, makes the app feel alive.
3. **An iOS Shortcut** that shares a file from the iPhone Files app into Findle,
   which is the closest anyone can get to indexing iCloud Drive — Apple provides
   no API for it.
4. **Meaning-based search.** "That budget thing from spring." This one is a real
   project: it needs a stored index, embeddings, and an ongoing bill. Worth
   doing only once people are using the keyword version.

## Licence

MIT — do whatever you like with it.
