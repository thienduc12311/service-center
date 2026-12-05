# Social sign-in setup, release and rollback

Design: [`docs/specs/social-login.md`](../specs/social-login.md). Phase 1 is Google on the web; phase 2 adds Apple everywhere and Google and Apple on mobile (release 1.0.3).

Do every part once per environment: **local**, **QA** and **prod**. Each environment gets its own Google OAuth client and its own Apple Services ID, so a leaked or misconfigured secret affects only one environment.

| Name | Value |
|---|---|
| Supabase callback | `https://<project-ref>.supabase.co/auth/v1/callback` (local: `http://127.0.0.1:54321/auth/v1/callback`) |
| Web app | `APP_URL` of the environment, e.g. `http://localhost:5173` |
| Web callback | `<web app>/auth/callback` |
| iOS bundle ID | `com.servicecenter.app` |
| Mobile redirect | `servicecenter://auth-callback` |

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

Mobile Google sign-in uses the same web client through the in-app browser, so no iOS or Android OAuth client is needed.

## 2. Apple (phase 2)

You need the Apple Developer account that publishes the iOS app.

1. **Certificates, Identifiers & Profiles → Identifiers → App IDs → `com.servicecenter.app`** → turn on **Sign in with Apple** → save. Do this once; it applies to every environment. The next iOS build's provisioning profile must include it (EAS regenerates it).
2. **Identifiers → + → Services IDs**: an identifier like `com.servicecenter.signin.<env>` (`.local`, `.qa`, `.prod`). Turn on **Sign in with Apple** → **Configure**:
   - Primary App ID: `com.servicecenter.app`.
   - Domains: the Supabase project domain (`<project-ref>.supabase.co`) and the web app domain.
   - Return URLs: the Supabase callback.
3. **Keys → +**: name "Service Center Sign in with Apple", turn on **Sign in with Apple**, configure it with the primary App ID, register, and **download the `.p8` key**. Apple lets you download it only once. Note the **Key ID** and your **Team ID** (top right of the portal).
4. Generate the client secret JWT Supabase asks for. It expires after at most 6 months, so **put a calendar reminder 5 months out** to make a new one. Supabase's Apple provider page links a generator. Inputs: Team ID, Key ID, Services ID, `.p8` contents.
5. Supabase dashboard → **Authentication → Sign In / Providers → Apple** → enable.
   - **Client IDs**: the Services ID **and** the bundle ID, comma separated: `com.servicecenter.signin.prod,com.servicecenter.app`. Native iOS sign-in tokens are issued to the bundle ID. **Keep the Services ID first**: Supabase uses the first one for the web flow, and the API checks web tokens as the Services ID, so the other order makes every web token save fail with `apple_token_invalid`.
   - **Secret key**: the JWT from step 4.
   - Local: `SUPABASE_AUTH_EXTERNAL_APPLE_CLIENT_ID` and `SUPABASE_AUTH_EXTERNAL_APPLE_SECRET` in `supabase/.env`, and `enabled = true` under `[auth.external.apple]` in your working copy only.
6. Backend env, needed to revoke Apple's access when an account is deleted:

   ```bash
   APPLE_TEAM_ID=XXXXXXXXXX
   APPLE_KEY_ID=YYYYYYYYYY
   # The .p8 contents. Newlines may be written as \n.
   APPLE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----"
   APPLE_SERVICES_ID=com.servicecenter.signin.prod
   APPLE_BUNDLE_ID=com.servicecenter.app
   # Already set for webhooks; Apple refresh tokens are encrypted with it too.
   INTEGRATION_SECRET_KEY=...
   ```

   Without these, Apple sign-in still works, but tokens are not stored and can't be revoked, and the API logs a warning at start-up when `apple` is in `AUTH_SOCIAL_PROVIDERS`. **Prod must have them before Apple is switched on** (App Store Review Guideline 5.1.1(v)).
7. Apply the migration `20261205000000_apple_refresh_tokens.sql` (it only adds a table).

### Private Email Relay (Hide My Email)

**Certificates, Identifiers & Profiles → Services → Sign in with Apple for Email Communication → Configure.** Register every domain or address that emails users:

- the `MAIL_FROM_ADDRESS` domain used by the API (Resend), with SPF passing;
- the sender used by Supabase Auth emails (custom SMTP sender, or Supabase's default sender while you still use it).

Apple drops mail from senders that are not registered.

## 3. Supabase settings (dashboard, every hosted project)

- **Authentication → Sign In / Providers → "Allow manual linking"**: on. Needed for Connect Google and Connect Apple. Local: `enable_manual_linking = true` in `config.toml` (committed).
- **Authentication → URL Configuration → Redirect URLs**: add the web callback (`<web app>/auth/callback`) and the mobile redirect (`servicecenter://auth-callback`).
- **Authentication → Emails → Security notifications**: turn on **Identity linked** and **Identity unlinked**. Write the subject and body in English and Vietnamese (one template, both languages), like the other auth emails.
- **Authentication → Sign In / Providers → Email → "Secure password change"**: check whether it is on in prod and record the answer in the auth-settings memory. If it is on, "Add password" asks for an emailed code when the session is older than 24 hours. The web and mobile apps handle both cases.

## 4. Backend switch

```bash
# Which buttons the apps show: any of google, apple, comma separated. Empty = none.
AUTH_SOCIAL_PROVIDERS=google,apple
```

One switch serves web and mobile. The iOS app shows Google only while Apple is also listed (App Store Review Guideline 4.8), so `google` alone hides every social button on iOS.

## 5. Check on the QA stack before release

Use the throwaway QA Supabase stack, not the shared local database. Write down the result of each check in the PR.

1. **Unconfirmed account, then Google with the same email.** Create an invite for a Gmail address you control, accept it with a password (the account stays unconfirmed), then "Continue with Google" with that address. Expected: one account, now confirmed, which joins the church from the invite page. If Supabase errors instead, the invite page must show the "Forgot password" hint. Record which happened.
2. **Confirmed password account, then Google with the same email.** Expected: the same account, now with two identities.
3. **Connect Google with a different email** from Account settings. Expected: a second identity, and the "identity linked" email arrives.
4. **Connect a Google account that already has its own login.** Expected: `identity_already_exists` and the explanation.
5. **Google sign-up, then mobile.** Sign up with Google on the web, dismiss or follow the add-password prompt. On the live App Store build: password sign-in fails until a password is set, and "Forgot password" lets them set one.
6. **Old clients.** Run the live App Store build and the current prod web bundle against the new backend: password sign-in, sign-up, accept invite, open the church.

Phase 2 adds:

7. **Apple on the web, new account.** "Continue with Apple", hide the email. Expected: an account with the relay address, the "no church" screen, and a row in `apple_refresh_tokens`.
8. **Apple on iOS (native sheet) and Android (in-app browser).** Expected: signed in; on iOS the name from the sheet is saved on the first sign-in.
9. **Google on iOS and Android** through the in-app browser, including cancelling half-way (no error shown).
10. **Hide My Email delivery.** Send a church message to the relay address. Expected: it arrives through the relay.
11. **Connect and disconnect on mobile** (Sign-in methods), including `identity_already_exists`.
12. **Account deletion with Apple.** Delete an Apple account. Expected: the app disappears from Settings → Apple ID → Sign in with Apple on the test iPhone.
13. **Old mobile builds** (1.0.1 and 1.0.2) with `AUTH_SOCIAL_PROVIDERS=google,apple`: they show no social buttons; an Apple-only account uses "Forgot password" to set a password.

## 6. Release order

Phase 1 (done): backend with the switch empty, Google and Supabase settings in prod, the web part, then `AUTH_SOCIAL_PROVIDERS=google`.

Phase 2:

1. Configure Apple in prod (section 2, including the backend env and the relay domains) and apply the migration.
2. Deploy the backend and the web part. Nothing changes while the switch is `google`: Apple's buttons stay hidden, and iOS builds have no social buttons yet.
3. When the web part has passed QA, set `AUTH_SOCIAL_PROVIDERS=google,apple`. Apple now shows on the web.
4. Build and submit mobile 1.0.3 **with the switch already on**, so App Review sees the buttons (App Store Review Guideline 2.3.1).

## 7. Rollback

- **Something is wrong with the buttons or flows**: remove the provider from `AUTH_SOCIAL_PROVIDERS` (or empty it) and redeploy the API. The buttons disappear on web and mobile without a new build. **Leave the Supabase providers on**, so people who already signed up with Google or Apple can still sign in.
- **A provider itself must be turned off** (last resort): first email the accounts whose only identity is that provider to set a password with "Forgot password", wait, then disable the provider in Supabase. Anyone who hasn't set a password is locked out until it is turned back on.
