import { describe, expect, it } from 'vitest';
import { outcomeAfterPreviewError, outcomeForExistingLogin, stageAfterPreview } from './invite-flow';

describe('stageAfterPreview', () => {
  it('asks a signed-out person (new or existing login) to continue on the invite screen', () => {
    expect(stageAfterPreview(null, 'new@example.test', false)).toBe('preview');
  });

  it('lets the invited login join with one tap', () => {
    expect(stageAfterPreview('Sam@Example.test', 'sam@example.test', true)).toBe('join');
  });

  it('offers to sign out when someone else is signed in', () => {
    expect(stageAfterPreview('other@example.test', 'sam@example.test', true)).toBe('signed-in-as-other');
  });
});

describe('outcomeAfterPreviewError', () => {
  it('goes into the app when a signed-in person reopens a link they already accepted', () => {
    expect(outcomeAfterPreviewError(true, 'invitation_used')).toBe('go-to-app');
  });

  it('explains a used link to a signed-out person', () => {
    expect(outcomeAfterPreviewError(false, 'invitation_used')).toBe('already-used');
  });

  it('maps expired and unknown failures', () => {
    expect(outcomeAfterPreviewError(false, 'invitation_expired')).toBe('expired');
    expect(outcomeAfterPreviewError(true, 'invitation_expired')).toBe('expired');
    expect(outcomeAfterPreviewError(false, undefined)).toBe('invalid');
    expect(outcomeAfterPreviewError(false, 'not_found')).toBe('invalid');
  });
});

describe('outcomeForExistingLogin', () => {
  it('is signed in when the typed password was the existing one', () => {
    expect(outcomeForExistingLogin(null)).toBe('signed-in');
  });

  it('asks to confirm the email for an unconfirmed login', () => {
    expect(outcomeForExistingLogin('email_not_confirmed')).toBe('confirm-email');
  });

  it('asks for the existing password otherwise', () => {
    expect(outcomeForExistingLogin('invalid_credentials')).toBe('ask-password');
  });
});
