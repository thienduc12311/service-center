import { beforeEach, describe, expect, it } from 'vitest';
import {
  clearPendingSocialAuth,
  readAuthRedirectError,
  readPendingSocialAuth,
  rememberPendingSocialAuth,
  safeReturnPath,
  appleTokenToSave,
  isAppleRelayEmail,
} from './social-auth';
import { accountHasPassword, isSocialOnlyAccount } from './account-password';

describe('safeReturnPath', () => {
  it('keeps in-app paths', () => {
    expect(safeReturnPath('/accept-invite?token=abc')).toBe('/accept-invite?token=abc');
    expect(safeReturnPath('/settings?section=account')).toBe('/settings?section=account');
  });

  it('refuses anything that could leave the app', () => {
    expect(safeReturnPath('//evil.example/x')).toBe('/');
    expect(safeReturnPath('/\\evil.example')).toBe('/');
    expect(safeReturnPath('https://evil.example')).toBe('/');
    expect(safeReturnPath(null, '/login')).toBe('/login');
  });
});

describe('pending social sign-in', () => {
  beforeEach(() => sessionStorage.clear());

  it('survives the round trip through the provider', () => {
    rememberPendingSocialAuth({ provider: 'google', intent: 'sign-in', returnTo: '/accept-invite?token=t', inviteToken: 't' });
    expect(readPendingSocialAuth()).toEqual({ provider: 'google', intent: 'sign-in', returnTo: '/accept-invite?token=t', inviteToken: 't' });
    clearPendingSocialAuth();
    expect(readPendingSocialAuth()).toBeNull();
  });

  it('ignores tampered or unknown values', () => {
    sessionStorage.setItem('service-center.social-auth', JSON.stringify({ provider: 'myspace', intent: 'sign-in', returnTo: '/' }));
    expect(readPendingSocialAuth()).toBeNull();
    sessionStorage.setItem('service-center.social-auth', JSON.stringify({ provider: 'google', intent: 'link', returnTo: '//evil.example' }));
    expect(readPendingSocialAuth()?.returnTo).toBe('/');
    sessionStorage.setItem('service-center.social-auth', '{not json');
    expect(readPendingSocialAuth()).toBeNull();
  });
});

describe('readAuthRedirectError', () => {
  it('prefers Supabase error codes, from the query or the hash', () => {
    expect(readAuthRedirectError('https://app.test/auth/callback?error=server_error&error_code=identity_already_exists')).toEqual({
      code: 'identity_already_exists',
    });
    expect(readAuthRedirectError('https://app.test/auth/callback#error=access_denied&error_description=cancelled')).toEqual({
      code: 'access_denied',
    });
  });

  it('is null for a successful redirect', () => {
    expect(readAuthRedirectError('https://app.test/auth/callback#access_token=a&refresh_token=b')).toBeNull();
  });
});

describe('accountHasPassword', () => {
  const identity = (provider: string) => ({ provider }) as never;

  it('counts an email identity or a password set later', () => {
    expect(accountHasPassword({ identities: [identity('email')], user_metadata: {} })).toBe(true);
    expect(accountHasPassword({ identities: [identity('google')], user_metadata: { password_set: true } })).toBe(true);
    expect(accountHasPassword({ identities: [identity('google')], user_metadata: {} })).toBe(false);
  });

  it('calls a Google-only login social-only', () => {
    expect(isSocialOnlyAccount({ identities: [identity('google')], user_metadata: {} })).toBe(true);
    expect(isSocialOnlyAccount({ identities: [identity('google'), identity('email')], user_metadata: {} })).toBe(false);
    expect(isSocialOnlyAccount({ identities: [], user_metadata: {} })).toBe(false);
  });
});

describe('appleTokenToSave', () => {
  it('saves Apple\'s refresh token after an Apple round trip', () => {
    expect(appleTokenToSave({ provider: 'apple' }, { provider_refresh_token: 'r-1' })).toEqual({ refresh_token: 'r-1' });
  });

  it('saves nothing for another provider, an unknown start or a missing token', () => {
    expect(appleTokenToSave({ provider: 'google' }, { provider_refresh_token: 'r-1' })).toBeNull();
    expect(appleTokenToSave(null, { provider_refresh_token: 'r-1' })).toBeNull();
    expect(appleTokenToSave({ provider: 'apple' }, { provider_refresh_token: null })).toBeNull();
    expect(appleTokenToSave({ provider: 'apple' }, { provider_refresh_token: '  ' })).toBeNull();
    expect(appleTokenToSave({ provider: 'apple' }, null)).toBeNull();
  });
});

describe('isAppleRelayEmail', () => {
  it('spots Hide My Email addresses', () => {
    expect(isAppleRelayEmail('abc123@privaterelay.appleid.com')).toBe(true);
    expect(isAppleRelayEmail('ABC@PrivateRelay.AppleID.com')).toBe(true);
    expect(isAppleRelayEmail('me@icloud.com')).toBe(false);
    expect(isAppleRelayEmail(null)).toBe(false);
  });
});
