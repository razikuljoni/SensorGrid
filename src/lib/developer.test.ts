import { describe, expect, it } from 'vitest';
import {
  isPrivateIp,
  maskKey,
  parseScopes,
  parseWebhookEvents,
  retryDelayMs,
  validateWebhookUrl,
} from './developer';
import {
  canManageDeveloper,
  generateApiKey,
  generateWebhookSecret,
  sha256Hex,
  signWebhookPayload,
  verifyWebhookSignature,
} from './developer-server';

describe('canManageDeveloper (RBAC)', () => {
  it('allows OWNER and ADMIN only', () => {
    expect(canManageDeveloper('OWNER')).toBe(true);
    expect(canManageDeveloper('ADMIN')).toBe(true);
    expect(canManageDeveloper('ENGINEER')).toBe(false);
    expect(canManageDeveloper('OPERATOR')).toBe(false);
    expect(canManageDeveloper('VIEWER')).toBe(false);
  });
});

describe('API key generation', () => {
  it('mints prefixed keys and stores only the hash', () => {
    const live = generateApiKey('live');
    expect(live.plaintext).toMatch(/^sg_live_[A-Za-z0-9_-]{32}$/);
    expect(live.keyHash).toBe(sha256Hex(live.plaintext));
    expect(live.keyHash).not.toContain(live.plaintext);
    expect(live.lastFour).toBe(live.plaintext.slice(-4));
    expect(maskKey(live.prefix, live.lastFour)).toBe(`sg_live_••••••••${live.lastFour}`);
    expect(generateApiKey('test').plaintext).toMatch(/^sg_test_/);
  });

  it('never repeats a key', () => {
    const keys = new Set(Array.from({ length: 50 }, () => generateApiKey('live').plaintext));
    expect(keys.size).toBe(50);
  });
});

describe('scope / event parsing', () => {
  it('accepts known scopes and dedupes', () => {
    expect(parseScopes(['devices:read', 'devices:read'])).toEqual({ scopes: ['devices:read'] });
  });
  it('rejects empty and unknown scopes', () => {
    expect(parseScopes([])).toHaveProperty('error');
    expect(parseScopes(['admin:all'])).toHaveProperty('error');
    expect(parseScopes('devices:read')).toHaveProperty('error');
  });
  it('rejects the test event as a subscription', () => {
    expect(parseWebhookEvents(['alert.triggered'])).toEqual({ events: ['alert.triggered'] });
    expect(parseWebhookEvents(['scene.applied'])).toEqual({ events: ['scene.applied'] });
    expect(parseWebhookEvents(['webhook.test'])).toHaveProperty('error');
  });
});

describe('webhook signing', () => {
  it('verifies a signature made from the stored hash', () => {
    const secret = generateWebhookSecret();
    const body = JSON.stringify({ event: 'webhook.test' });
    const sig = signWebhookPayload(secret.secretHash, 1_700_000_000, body);
    expect(sig).toMatch(/^sha256=[0-9a-f]{64}$/);
    expect(verifyWebhookSignature(secret.plaintext, 1_700_000_000, body, sig)).toBe(true);
  });

  it('rejects tampered body, wrong secret, wrong timestamp, missing header', () => {
    const secret = generateWebhookSecret();
    const body = '{"event":"alert.triggered"}';
    const sig = signWebhookPayload(secret.secretHash, 100, body);
    expect(verifyWebhookSignature(secret.plaintext, 100, '{"event":"x"}', sig)).toBe(false);
    expect(verifyWebhookSignature('whsec_other', 100, body, sig)).toBe(false);
    expect(verifyWebhookSignature(secret.plaintext, 101, body, sig)).toBe(false);
    expect(verifyWebhookSignature(secret.plaintext, 100, body, null)).toBe(false);
    expect(verifyWebhookSignature(secret.plaintext, 100, body, 'sha256=short')).toBe(false);
  });
});

describe('isPrivateIp (SSRF ranges)', () => {
  it('blocks private / loopback / link-local / reserved IPv4', () => {
    for (const ip of [
      '127.0.0.1',
      '10.0.0.5',
      '172.16.0.1',
      '172.31.255.255',
      '192.168.1.1',
      '169.254.169.254', // cloud metadata
      '100.64.0.1', // CGNAT
      '0.0.0.0',
      '192.0.2.1', // TEST-NET-1
      '198.51.100.1',
      '203.0.113.1',
      '224.0.0.1', // multicast
      '255.255.255.255',
    ]) {
      expect(isPrivateIp(ip), ip).toBe(true);
    }
  });

  it('allows public IPv4', () => {
    for (const ip of ['8.8.8.8', '1.1.1.1', '172.32.0.1', '100.63.0.1', '93.184.216.34']) {
      expect(isPrivateIp(ip), ip).toBe(false);
    }
  });

  it('blocks private / loopback / mapped IPv6', () => {
    for (const ip of [
      '::1',
      '::',
      'fe80::1',
      'fc00::1',
      'fd12:3456::1',
      'ff02::1',
      '2001:db8::1',
      '::ffff:127.0.0.1',
      '::ffff:192.168.0.1',
      '64:ff9b::a9fe:a9fe', // NAT64 embedding metadata IP — outside 2000::/3
    ]) {
      expect(isPrivateIp(ip), ip).toBe(true);
    }
  });

  it('allows public IPv6 and fails closed on garbage', () => {
    expect(isPrivateIp('2606:4700:4700::1111')).toBe(false);
    expect(isPrivateIp('::ffff:8.8.8.8')).toBe(false);
    expect(isPrivateIp('not-an-ip')).toBe(true);
    expect(isPrivateIp('999.1.1.1')).toBe(true);
    expect(isPrivateIp('fe80::1%eth0')).toBe(true);
  });
});

describe('validateWebhookUrl', () => {
  it('accepts a public HTTPS endpoint', () => {
    expect(validateWebhookUrl('https://hooks.example.com/sensorgrid')).toEqual({
      url: 'https://hooks.example.com/sensorgrid',
    });
  });

  it('rejects http, credentials, localhost, and private literals', () => {
    for (const url of [
      'http://hooks.example.com/x',
      'https://user:pass@hooks.example.com/x',
      'https://localhost/x',
      'https://printer.local/x',
      'https://127.0.0.1/x',
      'https://[::1]/x',
      'https://169.254.169.254/latest/meta-data',
      'not a url',
      '',
    ]) {
      expect(validateWebhookUrl(url), url).toHaveProperty('error');
    }
  });

  it('allowPrivate escape hatch permits LAN http endpoints', () => {
    expect(validateWebhookUrl('http://192.168.1.50:8123/hook', { allowPrivate: true })).toEqual({
      url: 'http://192.168.1.50:8123/hook',
    });
  });
});

describe('retryDelayMs', () => {
  it('backs off 1m → 5m → 30m → 2h then gives up at 5 attempts', () => {
    expect(retryDelayMs(1)).toBe(60_000);
    expect(retryDelayMs(2)).toBe(5 * 60_000);
    expect(retryDelayMs(3)).toBe(30 * 60_000);
    expect(retryDelayMs(4)).toBe(2 * 60 * 60_000);
    expect(retryDelayMs(5)).toBeNull();
  });
});
