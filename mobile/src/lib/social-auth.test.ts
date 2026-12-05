import { describe, expect, it } from 'vitest';
import {
  accountHasPassword,
  appleFullName,
  connectableProviders,
  isAppleRelayEmail,
  isCancellation,
  parseAuthRedirect,
  socialButtonOrder,
  socialErrorKey,
  toHex,
  usesNativeApple,
} from './social-auth';

describe('socialButtonOrder', () => {
  it('puts Apple first on iOS and Google first elsewhere', () => {
    expect(socialButtonOrder(['google', 'apple'], 'ios')).toEqual(['apple', 'google']);
    expect(socialButtonOrder(['apple', 'google'], 'android')).toEqual(['google', 'apple']);
  });

  it('never offers Google on iOS without Apple (App Store Review Guideline 4.8)', () => {
    expect(socialButtonOrder(['google'], 'ios')).toEqual([]);
    expect(socialButtonOrder(['google'], 'android')).toEqual(['google']);
  });

  it('shows Apple alone, and ignores unknown or missing providers', () => {
    expect(socialButtonOrder(['apple'], 'ios')).toEqual(['apple']);
    expect(socialButtonOrder(['facebook', 'apple'], 'android')).toEqual(['apple']);
    expect(socialButtonOrder([], 'ios')).toEqual([]);
  });
});

describe('connectableProviders', () => {
  it('offers only switched-on providers the login lacks', () => {
    expect(connectableProviders(['google', 'apple'], 'android', ['google'])).toEqual(['apple']);
    expect(connectableProviders(['google', 'apple'], 'ios', ['email'])).toEqual(['apple', 'google']);
  });

  it('applies the iOS Apple rule to connecting too', () => {
    expect(connectableProviders(['google'], 'ios', ['email'])).toEqual([]);
  });
});

describe('usesNativeApple', () => {
  it('is only Apple on iOS', () => {
    expect(usesNativeApple('apple', 'ios')).toBe(true);
    expect(usesNativeApple('apple', 'android')).toBe(false);
    expect(usesNativeApple('google', 'ios')).toBe(false);
  });
});

describe('parseAuthRedirect', () => {
  it('reads the PKCE code', () => {
    expect(parseAuthRedirect('servicecenter://auth-callback?code=abc')).toEqual({ code: 'abc', errorCode: null });
    expect(parseAuthRedirect('exp://127.0.0.1:8081/--/auth-callback?code=abc#')).toEqual({ code: 'abc', errorCode: null });
  });

  it('prefers Supabase’s error code over the OAuth error, in the query or the fragment', () => {
    expect(
      parseAuthRedirect('servicecenter://auth-callback#error=server_error&error_code=identity_already_exists&error_description=x'),
    ).toEqual({ code: null, errorCode: 'identity_already_exists' });
    expect(parseAuthRedirect('servicecenter://auth-callback?error=access_denied')).toEqual({ code: null, errorCode: 'access_denied' });
  });

  it('finds nothing in a bare callback', () => {
    expect(parseAuthRedirect('servicecenter://auth-callback')).toEqual({ code: null, errorCode: null });
  });
});

describe('socialErrorKey', () => {
  it('maps known codes and falls back to "didn’t finish"', () => {
    expect(socialErrorKey('identity_already_exists')).toBe('auth:callback.identityExists');
    expect(socialErrorKey('manual_linking_disabled')).toBe('auth:callback.linkingOff');
    expect(socialErrorKey('something_new')).toBe('auth:callback.failed');
    expect(socialErrorKey(null)).toBe('auth:callback.failed');
  });
});

describe('isCancellation', () => {
  it('treats a closed sheet or browser as no error', () => {
    expect(isCancellation('ERR_REQUEST_CANCELED')).toBe(true);
    expect(isCancellation('access_denied')).toBe(true);
    expect(isCancellation('identity_already_exists')).toBe(false);
  });
});

describe('toHex', () => {
  it('pads every byte', () => {
    expect(toHex(new Uint8Array([0, 15, 255]))).toBe('000fff');
  });
});

describe('appleFullName', () => {
  it('joins the parts Apple sent and skips empty ones', () => {
    expect(appleFullName({ givenName: ' Sam ', middleName: null, familyName: 'Lee' })).toBe('Sam Lee');
    expect(appleFullName({ givenName: '', familyName: null })).toBeNull();
    expect(appleFullName(null)).toBeNull();
  });
});

describe('isAppleRelayEmail', () => {
  it('spots Hide My Email addresses', () => {
    expect(isAppleRelayEmail('abc123@PrivateRelay.AppleID.com')).toBe(true);
    expect(isAppleRelayEmail('sam@example.test')).toBe(false);
    expect(isAppleRelayEmail(null)).toBe(false);
  });
});

describe('accountHasPassword', () => {
  it('counts an email identity or a password set later', () => {
    expect(accountHasPassword({ identities: [{ provider: 'email' }] })).toBe(true);
    expect(accountHasPassword({ identities: [{ provider: 'google' }], user_metadata: { password_set: true } })).toBe(true);
    expect(accountHasPassword({ identities: [{ provider: 'apple' }], user_metadata: {} })).toBe(false);
    expect(accountHasPassword(null)).toBe(false);
  });
});
