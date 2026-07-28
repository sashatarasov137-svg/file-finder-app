# Getting Findle live on the internet

Written for someone who has never written code. Every step happens in a web
browser — no terminal, no installing anything. It works fine from a Chromebook,
an iPad, or a phone (though a bigger screen makes step 2 much less fiddly).

**Total time: about 45 minutes**, most of it waiting on Google's forms.

Do the parts in order. Part 2 needs a web address that doesn't exist until
Part 1 is finished.

---

## Before you start

You need three free accounts:

- **GitHub** — you already have this; the code is in your repository.
- **Vercel** — sign up at [vercel.com](https://vercel.com) using "Continue with
  GitHub". This runs the website.
- **Google Cloud** — sign in at
  [console.cloud.google.com](https://console.cloud.google.com) with your normal
  Google account. Free. It will ask you to accept terms the first time.

You will **not** be asked for a credit card at any point.

---

## Part 1 — Put the site online (10 minutes)

At the end of this part the website will exist but signing in won't work yet.
That's expected — we need the site's address before we can set up Google.

### 1.1 Get the code onto your main branch

The code is currently on a branch called
`claude/system-wide-file-search-79eugu`. Vercel deploys your `main` branch by
default, so merge it:

1. Go to your repository on GitHub.
2. You should see a banner about the recent branch, with a **Compare & pull
   request** button. Click it. (No banner? Click **Pull requests** → **New pull
   request**, and set "compare" to `claude/system-wide-file-search-79eugu`.)
3. Click **Create pull request**, then **Merge pull request**, then **Confirm
   merge**.

### 1.2 Deploy it

1. Go to [vercel.com/new](https://vercel.com/new).
2. Find your `file-finder-app` repository and click **Import**.
3. Change nothing. Vercel detects Next.js on its own.
4. Click **Deploy**.
5. Wait about a minute for confetti.

### 1.3 Write down your web address

Vercel gives you something like `file-finder-app-abc123.vercel.app`.

**Copy it somewhere you can find it. You need it three times below.**

Open it. You should see the Findle landing page. If you click "Continue with
Google" right now it will show an error — correct, we haven't done Part 2.

> **Want a nicer address?** In Vercel: **Settings → Domains**. You can rename
> the free `.vercel.app` address to anything unused (e.g. `findle.vercel.app`)
> at no cost. **Do this now if you're going to** — changing it after Part 2
> means redoing step 2.5.

---

## Part 2 — Set up Google (25 minutes)

This is the tedious part. It's forms, not code. Go slowly.

Google renamed these screens recently, so you may see either the old or new
labels. I've given both.

> ### Jump straight to any screen
>
> The menus move around and are hard to find, especially on a small screen.
> These links go directly to each step. Sign in first, and check that the
> project dropdown at the top says **Findle**.
>
> | Step | Direct link |
> | --- | --- |
> | Consent screen (2.3) | <https://console.cloud.google.com/auth/overview> |
> | Permissions (2.4) | <https://console.cloud.google.com/auth/scopes> |
> | Test users (2.5) | <https://console.cloud.google.com/auth/audience> |
> | Client ID (2.6) | <https://console.cloud.google.com/auth/clients> |
>
> **On an iPad?** The Cloud Console is a desktop tool and hides its buttons on
> tablets. Tap **aA** in Safari's address bar → **Request Desktop Website**.
> A laptop or Chromebook is much easier for Part 2 if you have one — this is the
> only part that needs it.
>
> **Using a work or school Google account?** Many organisations block creating
> API projects, which shows up as a greyed-out button or "access denied". Check
> the account in the top-right corner and switch to a personal `@gmail.com` one.

### 2.1 Create a project

1. Go to [console.cloud.google.com](https://console.cloud.google.com).
2. Click the project dropdown in the top bar → **New Project**.
3. Name it `Findle`. Click **Create**.
4. **Wait for the notification, then make sure the project dropdown says
   "Findle".** Every step below has to happen inside this project. Getting this
   wrong is the single most common way to lose an hour.

### 2.2 Turn on the two APIs

Findle can't talk to Drive or Gmail until you switch them on.

1. In the search bar at the top, type **Google Drive API**. Open it. Click
   **Enable**.
2. Search for **Gmail API**. Open it. Click **Enable**.

### 2.3 Fill in the consent screen

This is the "Findle wants access to your Google Account" screen users will see.

Go to **APIs & Services → OAuth consent screen** (newer console: **Google Auth
Platform → Branding**).

- **User type:** External. Click **Create**.
- **App name:** `Findle`
- **User support email:** your email
- **Developer contact email:** your email
- Leave logo and everything else blank for now.
- **Save and continue.**

### 2.4 Add the permissions

On the **Scopes** step (newer console: **Data access**), click **Add or remove
scopes**. The list is long, so use the filter box and tick these four:

| Search for | Tick the one that says |
| --- | --- |
| `drive.readonly` | `.../auth/drive.readonly` — See and download all your Google Drive files |
| `gmail.readonly` | `.../auth/gmail.readonly` — Read all resources and their metadata |
| `userinfo.email` | `.../auth/userinfo.email` |
| `userinfo.profile` | `.../auth/userinfo.profile` |

Click **Update**, then **Save and continue**.

> Google will flag the first two as **restricted** and warn you that they need
> verification. That's expected and fine. Verification only matters for letting
> strangers in — see [Part 5](#part-5--the-100-user-limit-and-what-comes-after).

### 2.5 Add yourself as a test user

On the **Test users** step (newer console: **Audience**), click **Add users**
and enter your own Gmail address. **Save and continue.**

**Nobody can sign in unless their email is on this list.** You can add up to
100 addresses. Come back here whenever you want to invite someone.

### 2.6 Create the credentials

Go to **APIs & Services → Credentials** (newer console: **Google Auth Platform
→ Clients**, or straight to
<https://console.cloud.google.com/auth/clients>).

> **"You must configure your consent screen first"?** That's the usual reason
> this step won't open. Steps 2.3 to 2.5 have to be finished and saved before
> Google will issue a Client ID. Go back and complete them, then return here.

1. Click **Create client** (older console: **Create credentials → OAuth client
   ID**).
2. **Application type:** Web application.
3. **Name:** `Findle Web`.
4. Under **Authorised redirect URIs**, click **Add URI** and paste your Vercel
   address from step 1.3 with `/api/auth/callback` on the end:

   ```
   https://YOUR-ADDRESS.vercel.app/api/auth/callback
   ```

   This must match **character for character**: `https://` at the front, no
   trailing slash, no `www`. A typo here produces
   `Error 400: redirect_uri_mismatch`, which is by far the most common problem
   people hit. If you get it, the error message shows the URI Findle sent —
   compare it to what you typed here.

   *(Optional: if you also want to run Findle on your own computer, add
   `http://localhost:3000/api/auth/callback` as a second URI.)*

5. Click **Create**.
6. A box appears with **Client ID** and **Client secret**. **Leave this box
   open** — you need both values in the next step.

   **Closed it by accident?** Nothing is lost. Go back to the Clients list and
   click your client's name; both values are shown on that page, and you can
   generate a fresh secret there if you need one.

---

## Part 3 — Connect the two halves (5 minutes)

### 3.1 Make a session password

Findle needs a long random password to encrypt the login cookie. It's never
shown to anyone; you don't need to memorise it.

**Easiest way on any device:** open a password manager (1Password, Bitwarden,
Apple Passwords, Chrome's built-in generator), generate a password, set the
length to 40 characters or more, and copy it.

**On a Chromebook or laptop:** press `F12` to open developer tools, click the
**Console** tab, paste this, and press Enter:

```js
crypto.randomUUID() + crypto.randomUUID()
```

Copy the result, without the surrounding quote marks.

Don't reuse a password you use anywhere else, and don't put it in a file.

### 3.2 Give Vercel the three values

In Vercel, open your project → **Settings** → **Environment Variables**.

Add these three, one at a time. The name must be typed exactly:

| Name | Value |
| --- | --- |
| `GOOGLE_CLIENT_ID` | The Client ID from step 2.6 (ends in `.apps.googleusercontent.com`) |
| `GOOGLE_CLIENT_SECRET` | The Client secret from step 2.6 (starts with `GOCSPX-`) |
| `SESSION_SECRET` | The random password from step 3.1 |

Make sure each is applied to **Production**. Click **Save** after each one.

### 3.3 Redeploy

Environment variables only take effect on a new deployment.

Go to the **Deployments** tab → click the **⋯** menu on the newest one →
**Redeploy** → **Redeploy**.

---

## Part 4 — Try it (2 minutes)

1. Open your Vercel address.
2. Click **Continue with Google**.
3. You'll see **"Google hasn't verified this app"**. This is normal for an app
   in testing. Click **Advanced** → **Go to Findle (unsafe)**.

   That wording is alarming but accurate in general: it means Google hasn't
   reviewed the app. You wrote this one, and it's read-only.
4. Approve the permissions.
5. Search for something you know exists.

**It works.** You built a working piece of software.

### To invite someone

Google Cloud Console → **OAuth consent screen** → **Test users** (or **Google
Auth Platform → Audience**) → **Add users** → their Gmail address. They can sign
in immediately. Up to 100 people.

---

## Part 4.5 — Put it on your home screen (2 minutes)

Findle is a **PWA**, so it installs onto a phone or tablet like a normal app:
its own icon, no address bar, its own window in the app switcher. Nothing to
submit to an app store, and no extra cost.

This only works on your real `https://` address, not on a computer at
`localhost`.

### iPhone and iPad

1. Open your Findle address **in Safari**. (Chrome on iOS can do this too, but
   Safari is the reliable one.)
2. Tap the **Share** button — the square with an arrow coming out of it. It's at
   the bottom on an iPhone, top-right on an iPad.
3. Scroll down the list and tap **Add to Home Screen**.
4. Tap **Add**.

> **You'll have to sign in again inside the app.** Apple gives an installed web
> app its own separate storage from Safari, so your Safari sign-in doesn't carry
> over. It's a one-time thing, and it's Apple's behaviour, not a bug in Findle.

### Android

Findle will offer to install itself — a small **Install** banner appears at the
bottom of the screen. Tap it.

If you dismissed it, use the browser menu (**⋮**) → **Install app** or **Add to
Home screen**.

### Desktop (Chrome or Edge)

Click the small install icon at the right-hand end of the address bar, or the
**⋮** menu → **Cast, save and share** → **Install page as app**.

### If it doesn't offer to install

- The address must start with `https://`. Vercel does this automatically.
- On Android, fully close and reopen the browser tab — Chrome checks the app's
  credentials on load.
- If you already installed it, the option disappears. That's the intended
  behaviour.

---

## Part 5 — The 100-user limit, and what comes after

Two things to know now that it's live.

### You'll get signed out every 7 days

While your app's publishing status is **Testing**, Google expires the
credential that keeps you signed in after 7 days. You'll just have to click
"Continue with Google" again. Slightly annoying, entirely harmless.

To stop that, go to the OAuth consent screen and click **Publish app**, moving
the status to *In production*. You'll stay signed in for much longer. You'll
still see the "hasn't verified this app" warning, and you're still capped at
100 users until you're verified — but the weekly sign-out goes away.

### Letting in more than 100 people

To remove the cap and the warning screen, Google requires **app verification**.
Because Findle uses restricted scopes (Drive and Gmail), that means:

- A privacy policy and terms of service on your own domain
- A YouTube video demonstrating what your app does with the data
- A written justification for each permission
- An annual third-party security assessment (CASA)

The security assessment costs real money — budget hundreds to low thousands per
year, and check current pricing yourself, as it changes. Expect several weeks
end to end.

**My honest advice: don't start this yet.** Get twenty of those hundred slots
filled with people who use Findle weekly. If that happens, verification is
clearly worth it. If it doesn't, you've saved yourself a month of paperwork and
a bill — and you still have a tool you use every day.

One thing genuinely helps when that day comes: Findle stores nothing. "We hold
no user data" is the easiest possible security review to pass, and it's true
because of how the app was built, not because of anything you'd have to claim.

---

## When something goes wrong

| What you see | What it means |
| --- | --- |
| `{"error":"GOOGLE_CLIENT_ID is not set"}` | Part 3 isn't done. Add the three environment variables in Vercel, **then redeploy**. |
| Can't create the Client ID at all | The consent screen (2.3–2.5) isn't finished, or you're on a work/school account. See the box at the top of Part 2. |
| `Error 400: redirect_uri_mismatch` | The URI in step 2.6 doesn't exactly match your site's address. Check `https://`, spelling, and no trailing slash. |
| `Error 403: access_denied` | Your email isn't in **Test users** (step 2.5). Add it. |
| "That account isn't on the invite list" | Findle's own `ALLOWED_EMAILS` setting is blocking you. Remove that variable, or add the address to it. |
| Sign-in loops back to the landing page | `SESSION_SECRET` is missing or under 16 characters in Vercel. Set it, then redeploy. |
| Searches return nothing at all | The Drive and Gmail APIs aren't enabled (step 2.2), or you enabled them in the wrong Google project. |
| Everything breaks after a change | Vercel → **Deployments** → find a working one → **⋯** → **Promote to Production**. This instantly reverts. |

If you change any environment variable, **you must redeploy** for it to apply.
This catches everyone once.

---

## What it costs to run

Nothing, at this size.

Vercel's free tier covers a personal app comfortably, and Findle stores no data,
so there's no database to pay for. The Drive and Gmail APIs are free at this
volume — Google's quotas are far above what 100 people can generate by typing.

The only thing worth paying for later is a real domain name, around $15 a year,
which you'd want anyway before applying for verification.
