import { describe, expect, it } from 'vitest';
import { appUpdateRequired, compareAppVersions } from './app-version.js';

describe('compareAppVersions', () => {
  it('compares each part as a number', () => {
    expect(compareAppVersions('1.0.10', '1.0.9')).toBeGreaterThan(0);
    expect(compareAppVersions('1.0.2', '1.0.2')).toBe(0);
    expect(compareAppVersions('0.1.2', '1.0.1')).toBeLessThan(0);
    expect(compareAppVersions('1.0', '1.0.0')).toBe(0);
  });
});

describe('appUpdateRequired', () => {
  it('blocks only an installed version older than the minimum', () => {
    expect(appUpdateRequired('1.0.1', '1.0.2')).toBe(true);
    expect(appUpdateRequired('1.0.2', '1.0.2')).toBe(false);
    expect(appUpdateRequired('1.1.0', '1.0.2')).toBe(false);
  });

  it('never blocks when either version is unknown or malformed', () => {
    expect(appUpdateRequired(null, '1.0.2')).toBe(false);
    expect(appUpdateRequired('1.0.1', null)).toBe(false);
    expect(appUpdateRequired('1.0.1', 'latest')).toBe(false);
    expect(appUpdateRequired('dev', '1.0.2')).toBe(false);
  });
});
