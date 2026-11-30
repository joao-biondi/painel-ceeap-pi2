import { describe, expect, it } from 'vitest';
import { callableRuntimeOptions, portalRateLimitsFromEnvironment } from './runtime-options';

describe('callable runtime security options', () => {
  it('enforces App Check outside the Functions Emulator', () => {
    expect(callableRuntimeOptions(false)).toMatchObject({
      enforceAppCheck: true,
      maxInstances: 10,
    });
  });

  it('bypasses App Check only inside the Functions Emulator', () => {
    expect(callableRuntimeOptions(true)).toMatchObject({
      enforceAppCheck: false,
      maxInstances: 10,
    });
  });

  it('uses configured per-token submission quotas and keeps secure defaults', () => {
    expect(portalRateLimitsFromEnvironment({})).toEqual({ perHour: 20, perDay: 100 });
    expect(portalRateLimitsFromEnvironment({ PORTAL_MAX_PER_HOUR: '8', PORTAL_MAX_PER_DAY: '50' }))
      .toEqual({ perHour: 8, perDay: 50 });
  });

  it('rejects malformed quota configuration instead of silently disabling limits', () => {
    expect(() => portalRateLimitsFromEnvironment({ PORTAL_MAX_PER_HOUR: '0' })).toThrow(/PORTAL_MAX_PER_HOUR/);
    expect(() => portalRateLimitsFromEnvironment({ PORTAL_MAX_PER_DAY: 'unlimited' })).toThrow(/PORTAL_MAX_PER_DAY/);
  });
});
