# Social sign-in

Status: agreed 2026-12-05, in two phases. Setup, release and rollback: [`docs/operations/social-login-setup.md`](../operations/social-login-setup.md).

| Phase | What ships |
|---|---|
| **1** | **Google sign-in on the web app.** Mobile gets only a help line in its release 1.0.2 (which also brings main's forced-update check). |
| **2** (mobile 1.0.3) | Apple everywhere (web and mobile), Google on mobile, and Sign-in methods on mobile. |

Email-and-password sign-in stays on every app. The super-admin app (`admin`) stays password-only in both phases.

## Goals

- People can sign in and sign up with Google on the web.
- Someone who already has an email-and-password account can connect Google to it and keep one account.
- Nothing that works today breaks. Old mobile builds stay installed for a long time, because there is no forced update and no over-the-air update.

Non-goals: merging two existing accounts, removing a password from an account, and providers other than Google and Apple.

## Phase 1

### Web: buttons and callback

- **"Continue with Google"** goes on the sign-in / sign-up page and on the invite page, below the email form after an "or" divider. It follows Google's button guidelines. It is not offered on the reset-password page.
- Every redirect returns to **`/auth/callback`**. The web client keeps Supabase's implicit flow, because the email links that already go out (confirmation, reset) depend on it. What to do after the callback (sign in or connect, where to go next, which invitation) is kept in `sessionStorage` for the tab.
- **A first sign-up with Google** creates an account and goes to the "no church" screen, exactly like an email sign-up. Owner approval still decides who joins a church.
- **Name and photo** come from Google only when the account is created (`public.handle_new_user`). Connecting Google later never overwrites the profile.

### Accounts and linking

- **Automatic linking**: Supabase attaches a Google identity to the existing account that holds the same **confirmed** email. Our own code still never links to an unconfirmed account by email (`findConfirmedUserIdByEmail`).
- **Google proving an unconfirmed account's email**: when an invite created an unconfirmed account and the person then signs in with Google on that same address, Supabase confirms the email and keeps one account. This is the same proof "Forgot password" gives today. The exact Supabase behaviour must be checked on the throwaway QA stack before release (setup guide, step 5.1).
- **Manual linking**: Account settings → **Sign-in methods** lists the account's identities and offers "Connect Google" (`supabase.auth.linkIdentity`) and "Disconnect" (`unlinkIdentity`). The Google email does not have to match. Needs Supabase's *manual linking* setting on.
- **At least one method always remains.** Disconnect is hidden on the last identity.
- **Adding a password**: a Google-only account can add one with the new-password and confirm fields. When Supabase's *secure password change* rule requires it, the person enters a one-time code that Supabase emails them. There is no "remove password".
- **Already used elsewhere**: connecting a Google account that already signs in to another Service Center account fails with `identity_already_exists`. The app explains: "This Google account already signs in to another Service Center account. Sign in with it to use that account, or disconnect it there first." Accounts are never merged.
- **Security emails**: Supabase's "identity linked" and "identity unlinked" notification emails are on, so a hijacked session cannot quietly add an attacker's Google account.
- **Add-password prompt**: after signing up with Google on the web, a dismissible prompt says "Add a password to also use the mobile app", and links to Add password in Account settings. Phase 1 mobile has no Google button.

### Invitations

The invite page offers "Continue with Google" below "set a password". The Google email **must match** the invite email:

- **Match**: after the round trip, the page is signed in as the invited email, so the existing "signed in as the invitee → join" button joins with `POST /invitations/:token/accept {}`. The backend links the confirmed login from its own session, as it does today.
- **Mismatch**: the page explains and offers to use a different Google account, or to ask the church admin to change the email on the invite and send it again. The backend answers `409 invitation_email_mismatch` when a signed-in caller, with no password, tries to accept an invite for another email. Released clients never send that request (they only post without a password when already signed in as the invitee), so their answers don't change.

The token alone never attaches an account, as before. Otherwise anyone who saw the link could claim the Person with their own Google account.

### Mobile 1.0.2 (bug-fix release)

- **Forced update**: already on `main` (`GET /api/v1/app-version`, `IOS_MIN_APP_VERSION` / `ANDROID_MIN_APP_VERSION`, the mobile "Update required" screen). Social login adds no gate of its own.
- **Help text** on the sign-in screen: "Signed up with Google on the web? Tap Forgot password to set one."
- No social buttons and no Sign-in methods on mobile until phase 2.

### Feature switch

`AUTH_SOCIAL_PROVIDERS` (backend env, comma list; phase 1 knows only `google`; empty by default) controls which buttons the apps show. The apps read it from the public `GET /api/v1/auth-config`. Turning Google off hides the buttons without a new build, and leaves Supabase's provider **on**, so people who already signed up with Google can still sign in.

### Compatibility with live versions

- **API changes only add things.** New endpoints and new optional fields only. `POST /invitations/:token/accept` still takes `{ password }`, and its existing answers are unchanged. Tests send the old request shapes.
- **Database migrations only add things.** Phase 1 needs none. Any later migration only adds; if something existing must change, the new version is added alongside the old one, and the old one is removed in a later release. Migrations are tried first on the throwaway QA Supabase stack.
- **Forced update.** If a phase needs old builds gone, raise `IOS_MIN_APP_VERSION` / `ANDROID_MIN_APP_VERSION` (main's client-side check from 1.0.2 on). Builds before 1.0.2 don't check, so nothing may depend on them updating.
- **Social-only accounts on mobile** use "Forgot password", which lets any account set a password, and then sign in with it. The mobile help text and the web prompt both point there.
- **QA covers old clients**: the live App Store build and the current prod web bundle run against the new backend (sign-in, sign-up, accept invite, open church, and what a Google-only account sees on mobile).

### Delivery

1. **Backend**: Google config, the on/off setting and `GET /auth-config`, `invitation_email_mismatch`, this spec and the setup guide.
2. **Web**: the Google button on the sign-in, sign-up and invite pages, the auth callback, Sign-in methods (connect/disconnect Google, add password), and the add-password prompt.
3. **Mobile 1.0.2**: the help text only (the forced-update check is already on main).

Web social sign-in can be switched on in prod once the web part passes QA. Each part gets the Sonnet screenshot QA pass before its PR.

## Phase 2 (later, 1.0.3 or later)

Picked up from `feature/social-login-apple`: Apple token storage and revocation on account deletion (App Store Review Guideline 5.1.1(v)), the `[auth.external.apple]` config and the Apple settings. `POST /api/v1/me/apple-token` takes the native authorization code (iOS) or the session's provider refresh token (web flow); it is best effort, and a server without the Apple key answers `stored: false`. The API stores a token only if Apple issued it to the caller's own Apple identity (the `sub` in Apple's id_token), keeping one per login (the latest). Deleting the account, by the person or by a super admin, reads the token first and revokes it once the login is gone, so a failed deletion keeps it for the retry. Disconnecting Apple does not revoke it; deleting the account still does. Phase 2 adds:

- **Apple on every platform**: the native sheet on iOS (`expo-apple-authentication` → `signInWithIdToken`), Apple's web flow on web and Android. Offering Google on iOS requires offering Apple (App Store Review Guideline 4.8). Apple first on iOS, Google first elsewhere.
- **Google on mobile** through the in-app browser with PKCE via `servicecenter://auth-callback`. The PKCE exchange uses a separate, non-persisting Supabase client; the app's main client stays on the implicit flow, because password-reset emails sent from mobile open the web app, which can't exchange a PKCE code. Connecting providers on mobile also uses the in-app browser.
- **One switch, Guideline 4.8.** `AUTH_SOCIAL_PROVIDERS` serves web and mobile. The iOS app shows Google only while Apple is also on, so prod's phase-1 value (`google`) shows no social buttons on iOS.
- **Sign-in methods on mobile**, matching the web.
- **Apple "Hide My Email"**: relay addresses are allowed and become the email the church sees. Register the sending domains with Apple's Private Email Relay. On an invite mismatch, suggest "Share My Email".
- **Apple name**: saved from the first native sign-in, because Apple never sends it again.
- **Release**: submit with the mobile switch already on in prod, so App Review sees the buttons (App Store Review Guideline 2.3.1, no hidden features).
