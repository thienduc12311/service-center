-- ============================================================================
-- Social sign-in: Apple refresh tokens, kept so deleting an account can revoke
-- the app's Sign in with Apple access (App Store Review Guideline 5.1.1(v)).
-- See docs/specs/social-login.md.
--
-- Only adds a table: nothing existing changes, so builds already released and
-- other worktrees on the shared database are unaffected.
--
-- The token is sealed by the API (AES-256-GCM, key only in the API's
-- environment) before it is stored, and only the service role can read or
-- write the table. One row per login: a newer Apple sign-in replaces it.
-- The row goes with the login (on delete cascade) after the API revoked it.
-- ============================================================================

create table public.apple_refresh_tokens (
  user_id       uuid primary key references auth.users (id) on delete cascade,
  -- Who Apple issued the token to: the iOS bundle ID (native) or the Services ID (web).
  client_id     text not null check (char_length(btrim(client_id)) between 1 and 255),
  sealed_token  text not null check (char_length(sealed_token) between 1 and 8192),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
comment on table public.apple_refresh_tokens is
  'Sign in with Apple refresh tokens, sealed by the API; revoked with Apple when the account is deleted. Service role only.';

alter table public.apple_refresh_tokens enable row level security;
revoke all on public.apple_refresh_tokens from public, anon, authenticated;
grant select, insert, update, delete on public.apple_refresh_tokens to service_role;
