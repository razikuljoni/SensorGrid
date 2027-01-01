// ─── Developer API: shared constants & pure validation ──────────────────────
// Client-safe (no node:crypto, no db): the Developer screen renders scopes
// and events from here, and the API enforces the same lists, so UI and
// server can never drift. Hashing/signing/delivery live in
// src/lib/developer-server.ts.

export const API_SCOPES = [
  'devices:read',
  'telemetry:read',
  'alerts:read',
  'commands:write',
  'automations:execute',
] as const;
export type ApiScope = (typeof API_SCOPES)[number];

export const API_SCOPE_LABEL: Record<ApiScope, string> = {
  'devices:read': 'List and inspect devices',
  'telemetry:read': 'Read telemetry series',
  'alerts:read': 'Read alert rules and events',
  'commands:write': 'Send device commands',
  'automations:execute': 'Trigger automations',
};

export function isApiScope(value: unknown): value is ApiScope {
  return typeof value === 'string' && (API_SCOPES as readonly string[]).includes(value);
}

/** Validates a client-supplied scope list. Returns deduped scopes or an error. */
export function parseScopes(value: unknown): { scopes: ApiScope[] } | { error: string } {
  if (!Array.isArray(value) || value.length === 0) {
    return { error: 'Select at least one scope' };
  }
  const scopes: ApiScope[] = [];
  for (const item of value) {
    if (!isApiScope(item)) return { error: `Unknown scope: ${String(item)}` };
    if (!scopes.includes(item)) scopes.push(item);
  }
  return { scopes };
}

export const WEBHOOK_EVENTS = [
  'alert.triggered',
  'alert.resolved',
  'device.online',
  'device.offline',
  'automation.executed',
  'scene.applied',
] as const;
export type WebhookEventName = (typeof WEBHOOK_EVENTS)[number];

/** Sent only by the Test ping button; never subscribable. */
export const WEBHOOK_TEST_EVENT = 'webhook.test';

export function isWebhookEvent(value: unknown): value is WebhookEventName {
  return typeof value === 'string' && (WEBHOOK_EVENTS as readonly string[]).includes(value);
}

export function parseWebhookEvents(
  value: unknown
): { events: WebhookEventName[] } | { error: string } {
  if (!Array.isArray(value) || value.length === 0) {
    return { error: 'Select at least one event' };
  }
  const events: WebhookEventName[] = [];
  for (const item of value) {
    if (!isWebhookEvent(item)) return { error: `Unknown event: ${String(item)}` };
    if (!events.includes(item)) events.push(item);
  }
  return { events };
}

export type KeyEnvironment = 'live' | 'test';

export function keyPrefix(env: KeyEnvironment): string {
  return env === 'test' ? 'sg_test' : 'sg_live';
}

/** Display form of a key: sg_live_••••••••4f2a — prefix + last four only. */
export function maskKey(prefix: string, lastFour: string): string {
  return `${prefix}_••••••••${lastFour}`;
}

// ─── Webhook URL / SSRF validation (synchronous part) ───────────────────────
// The DNS-resolution half lives in developer-server.ts (assertPublicHost).
// This half rejects malformed URLs, non-HTTPS, embedded credentials, and
// literal private IPs / localhost names before any lookup happens.

export interface WebhookUrlOptions {
  /** Self-host escape hatch: allow private IPs and plain HTTP (LAN hooks). */
  allowPrivate?: boolean;
}

export function validateWebhookUrl(
  raw: unknown,
  opts: WebhookUrlOptions = {}
): { url: string } | { error: string } {
  if (typeof raw !== 'string' || raw.trim().length === 0) {
    return { error: 'Endpoint URL is required' };
  }
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return { error: 'Endpoint URL is not a valid URL' };
  }
  if (url.protocol !== 'https:' && !(opts.allowPrivate && url.protocol === 'http:')) {
    return { error: 'Endpoint URL must use HTTPS' };
  }
  if (url.username || url.password) {
    return { error: 'Endpoint URL must not contain credentials' };
  }
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) return { error: 'Endpoint URL must have a host' };
  if (!opts.allowPrivate) {
    if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local')) {
      return { error: 'Endpoint URL must not point at a local host' };
    }
    if (isIpLiteral(host) && isPrivateIp(host)) {
      return { error: 'Endpoint URL must not point at a private or reserved IP address' };
    }
  }
  return { url: url.toString() };
}

export function isIpLiteral(host: string): boolean {
  return parseIpv4(host) !== null || host.includes(':');
}

/**
 * True for loopback, private, link-local, CGNAT, multicast, documentation,
 * and otherwise reserved addresses — anything a webhook must never reach.
 * Unparseable input returns true (fail closed).
 */
export function isPrivateIp(ip: string): boolean {
  const v4 = parseIpv4(ip);
  if (v4) return isPrivateIpv4(v4);
  const v6 = parseIpv6(ip);
  if (v6) return isPrivateIpv6(v6);
  return true;
}

function parseIpv4(ip: string): [number, number, number, number] | null {
  const parts = ip.split('.');
  if (parts.length !== 4) return null;
  const nums: number[] = [];
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const n = Number(part);
    if (n > 255) return null;
    // Reject leading zeros ("010.0.0.1") — some resolvers read them as octal.
    if (part.length > 1 && part.startsWith('0')) return null;
    nums.push(n);
  }
  return nums as [number, number, number, number];
}

function isPrivateIpv4([a, b]: [number, number, number, number]): boolean {
  if (a === 0) return true; // "this network" / unspecified
  if (a === 10) return true; // private
  if (a === 127) return true; // loopback
  if (a === 169 && b === 254) return true; // link-local (cloud metadata)
  if (a === 172 && b >= 16 && b <= 31) return true; // private
  if (a === 192 && b === 168) return true; // private
  if (a === 192 && b === 0) return true; // IETF special registry / TEST-NET-1 is 192.0.2
  if (a === 192 && b === 88) return true; // 6to4 relay anycast (deprecated)
  if (a === 198 && (b === 18 || b === 19)) return true; // benchmarking
  if (a === 198 && b === 51) return true; // TEST-NET-2
  if (a === 203 && b === 0) return true; // TEST-NET-3
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT shared address space
  if (a >= 224) return true; // multicast + reserved + broadcast
  return false;
}

/** Expands an IPv6 literal to 8 groups, or null if unparseable. */
function parseIpv6(ip: string): number[] | null {
  let addr = ip.toLowerCase();
  if (addr.includes('%')) return null; // zone ids are never public endpoints
  // Embedded IPv4 tail, e.g. ::ffff:192.168.0.1
  const lastColon = addr.lastIndexOf(':');
  if (lastColon >= 0 && addr.slice(lastColon + 1).includes('.')) {
    const v4 = parseIpv4(addr.slice(lastColon + 1));
    if (!v4) return null;
    const hi = ((v4[0] << 8) | v4[1]).toString(16);
    const lo = ((v4[2] << 8) | v4[3]).toString(16);
    addr = `${addr.slice(0, lastColon)}:${hi}:${lo}`;
  }
  const halves = addr.split('::');
  if (halves.length > 2) return null;
  const parseGroups = (s: string): number[] | null => {
    if (s === '') return [];
    const groups: number[] = [];
    for (const part of s.split(':')) {
      if (!/^[0-9a-f]{1,4}$/.test(part)) return null;
      groups.push(parseInt(part, 16));
    }
    return groups;
  };
  const head = parseGroups(halves[0]);
  if (!head) return null;
  if (halves.length === 1) return head.length === 8 ? head : null;
  const tail = parseGroups(halves[1]);
  if (!tail) return null;
  const missing = 8 - head.length - tail.length;
  if (missing < 1) return null;
  return [...head, ...Array(missing).fill(0), ...tail];
}

function isPrivateIpv6(g: number[]): boolean {
  const isUnspecified = g.every((x) => x === 0); // ::
  if (isUnspecified) return true;
  const isLoopback = g.slice(0, 7).every((x) => x === 0) && g[7] === 1; // ::1
  if (isLoopback) return true;
  // IPv4-mapped ::ffff:a.b.c.d — judge by the embedded IPv4.
  if (g.slice(0, 5).every((x) => x === 0) && g[5] === 0xffff) {
    return isPrivateIpv4([g[6] >> 8, g[6] & 0xff, g[7] >> 8, g[7] & 0xff]);
  }
  if ((g[0] & 0xfe00) === 0xfc00) return true; // fc00::/7 unique local
  if ((g[0] & 0xffc0) === 0xfe80) return true; // fe80::/10 link-local
  if ((g[0] & 0xff00) === 0xff00) return true; // ff00::/8 multicast
  if (g[0] === 0x2001 && g[1] === 0x0db8) return true; // documentation
  if (g[0] === 0x0100) return true; // 100::/64 discard-only (first group 0x0100)
  if ((g[0] & 0xe000) !== 0x2000) return true; // outside global unicast 2000::/3
  return false;
}

// ─── Retry backoff ───────────────────────────────────────────────────────────

export const WEBHOOK_MAX_ATTEMPTS = 5;
/** Delay before attempt N+1, indexed by attempts already made (1-based). */
const RETRY_DELAYS_MS = [60_000, 5 * 60_000, 30 * 60_000, 2 * 60 * 60_000];

export function retryDelayMs(attemptsMade: number): number | null {
  if (attemptsMade < 1 || attemptsMade >= WEBHOOK_MAX_ATTEMPTS) return null;
  return RETRY_DELAYS_MS[attemptsMade - 1] ?? null;
}
