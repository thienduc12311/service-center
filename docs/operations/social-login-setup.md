# Social sign-in setup, release and rollback

Design: [`docs/specs/social-login.md`](../specs/social-login.md). This guide covers **phase 1: Google on the web**. Apple setup belongs to phase 2 and is kept on branch `feature/social-login-apple`.

Do every part once per environment: **local**, **QA** and **prod**. Each environment gets its own Google OAuth client, so a leaked or misconfigured secret affects only one environment.

| Name | Value |
|---|---|
| Supabase callback | `https://<project-ref>.supabase.co/auth/v1/callback` (local: `http://127.0.0.1:54321/auth/v1/callback`) |
| Web app | `APP_URL` of the environment, e.g. `http://localhost:5173` |
| Web callback | `<web app>/auth/callback` |

## 1. Google

1. Google Cloud Console → pick or create a project for the environment → **APIs & Services → OAuth consent screen**.
   - User type **External**. App name "Service Center", support email, logo, privacy policy and terms URLs.
   - Scopes: `openid`, `email`, `profile` only. Asking for nothing more avoids Google's verification review.
   - Publish the app (**In production**), or Google only lets listed test users sign in.
2. **Credentials → Create credentials → OAuth client ID → Web application.**
   - Authorized JavaScript origins: the web app origin.
   - Authorized redirect URIs: the Supabase callback.
3. Copy the **client ID** and **client secret**.
4. Supabase dashboard → **Authentication → Sign In / Providers → Google** → enable, paste both, save.
   - Local: put them in `supabase/.env` as `SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID` and `SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET`, set `enabled = true` under `[auth.external.google]` in `supabase/config.toml` **without committing that change**, and restart with `supabase stop && supabase start`.

## 2. Supabase settings (dashboard, every hosted project)

- **Authentication → Sign In / Providers → "Allow manual linking"**: on. Needed for Connect Google. Local: `enable_manual_linking = true` in `config.toml` (committed).
- **Authentication → URL Configuration → Redirect URLs**: add the web callback (`<web app>/auth/callback`).
- **Authentication → Emails → Security notifications**: turn on **Identity linked** and **Identity unlinked**. Write the subject and body in English and Vietnamese (one template, both languages), like the other auth emails.
- **Authentication → Sign In / Providers → Email → "Secure password change"**: check whether it is on in prod and record the answer in the auth-settings memory. If it is on, "Add password" asks for an emailed code when the session is older than 24 hours. The web handles both cases.

## 3. Backend switch

```bash
# Which buttons the apps show, comma separated. Phase 1: google. Empty = none.
AUTH_SOCIAL_PROVIDERS=google
```

## 4. Check on the QA stack before release

Use the throwaway QA Supabase stack, not the shared local database. Write down the result of each check in the PR.

1. **Unconfirmed account, then Google with the same email.** Create an invite for a Gmail address you control, accept it with a password (the account stays unconfirmed), then "Continue with Google" with that address. Expected: one account, now confirmed, which joins the church from the invite page. If Supabase errors instead, the invite page must show the "Forgot password" hint. Record which happened.
2. **Confirmed password account, then Google with the same email.** Expected: the same account, now with two identities.
3. **Connect Google with a different email** from Account settings. Expected: a second identity, and the "identity linked" email arrives.
4. **Connect a Google account that already has its own login.** Expected: `identity_already_exists` and the explanation.
5. **Google sign-up, then mobile.** Sign up with Google on the web, dismiss or follow the add-password prompt. On the live App Store build: password sign-in fails until a password is set, and "Forgot password" lets them set one.
6. **Old clients.** Run the live App Store build and the current prod web bundle against the new backend: password sign-in, sign-up, accept invite, open the church.

## 5. Release order

1. Deploy the backend with `AUTH_SOCIAL_PROVIDERS` **empty** in prod. Nothing changes for anyone.
2. Configure Google and the Supabase settings in prod (sections 1–2).
3. Ship the web part. The buttons stay hidden while the switch is empty.
4. When the web part has passed QA, set `AUTH_SOCIAL_PROVIDERS=google` in prod.
5. Mobile 1.0.2 (forced-update check and help text) ships on its own schedule. It doesn't depend on the switch.

## 6. Rollback

- **Something is wrong with the button or flows**: set `AUTH_SOCIAL_PROVIDERS=` (empty) and redeploy the API. The buttons disappear without a new build. **Leave the Supabase Google provider on**, so people who already signed up with Google can still sign in.
- **The provider itself must be turned off** (last resort): first email the Google-only accounts to set a password with "Forgot password", wait, then disable the provider in Supabase. Anyone who hasn't set a password is locked out until it is turned back on.
