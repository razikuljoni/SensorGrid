import { describe, it, expect } from 'vitest';
import {
  canManageMembers,
  inviteRejection,
  isInvitationExpired,
  isValidEmail,
  memberRemovalRejection,
  normalizeEmail,
  roleChangeRejection,
  roleHasCapability,
  ROLE_MATRIX,
  type MemberGuardContext,
} from './roles';

const ctx = (over: Partial<MemberGuardContext>): MemberGuardContext => ({
  actorRole: 'OWNER',
  targetRole: 'VIEWER',
  isSelf: false,
  ownerCount: 1,
  ...over,
});

describe('canManageMembers', () => {
  it('allows OWNER and ADMIN only', () => {
    expect(canManageMembers('OWNER')).toBe(true);
    expect(canManageMembers('ADMIN')).toBe(true);
    expect(canManageMembers('ENGINEER')).toBe(false);
    expect(canManageMembers('OPERATOR')).toBe(false);
    expect(canManageMembers('VIEWER')).toBe(false);
  });
});

describe('roleChangeRejection', () => {
  it('lets an owner promote and demote non-owners freely', () => {
    expect(roleChangeRejection(ctx({ targetRole: 'VIEWER' }), 'ADMIN')).toBeNull();
    expect(roleChangeRejection(ctx({ targetRole: 'ADMIN' }), 'OWNER')).toBeNull();
    expect(roleChangeRejection(ctx({ targetRole: 'ENGINEER' }), 'VIEWER')).toBeNull();
  });

  it('blocks non-managers entirely', () => {
    expect(roleChangeRejection(ctx({ actorRole: 'ENGINEER' }), 'VIEWER')).toMatch(/cannot/);
    expect(roleChangeRejection(ctx({ actorRole: 'VIEWER' }), 'OPERATOR')).toMatch(/cannot/);
  });

  it('blocks changing your own role', () => {
    expect(
      roleChangeRejection(ctx({ targetRole: 'OWNER', isSelf: true, ownerCount: 2 }), 'ADMIN')
    ).toMatch(/own role/);
  });

  it('blocks admins from touching owners or granting ADMIN/OWNER', () => {
    expect(
      roleChangeRejection(ctx({ actorRole: 'ADMIN', targetRole: 'OWNER' }), 'VIEWER')
    ).toMatch(/Only an owner/);
    expect(roleChangeRejection(ctx({ actorRole: 'ADMIN' }), 'ADMIN')).toMatch(/cannot grant/);
    expect(roleChangeRejection(ctx({ actorRole: 'ADMIN' }), 'OWNER')).toMatch(/cannot grant/);
    expect(roleChangeRejection(ctx({ actorRole: 'ADMIN' }), 'ENGINEER')).toBeNull();
  });

  it('protects the last owner from demotion', () => {
    expect(
      roleChangeRejection(ctx({ targetRole: 'OWNER', ownerCount: 1 }), 'ADMIN')
    ).toMatch(/last owner/);
    expect(
      roleChangeRejection(ctx({ targetRole: 'OWNER', ownerCount: 2 }), 'ADMIN')
    ).toBeNull();
  });
});

describe('memberRemovalRejection', () => {
  it('lets owners and admins remove regular members', () => {
    expect(memberRemovalRejection(ctx({ targetRole: 'ENGINEER' }))).toBeNull();
    expect(memberRemovalRejection(ctx({ actorRole: 'ADMIN', targetRole: 'OPERATOR' }))).toBeNull();
  });

  it('blocks self-removal, non-managers, and owner removal by admins', () => {
    expect(memberRemovalRejection(ctx({ isSelf: true }))).toMatch(/yourself/);
    expect(memberRemovalRejection(ctx({ actorRole: 'OPERATOR' }))).toMatch(/cannot/);
    expect(
      memberRemovalRejection(ctx({ actorRole: 'ADMIN', targetRole: 'OWNER', ownerCount: 2 }))
    ).toMatch(/Only an owner/);
  });

  it('protects the last owner', () => {
    expect(memberRemovalRejection(ctx({ targetRole: 'OWNER', ownerCount: 1 }))).toMatch(
      /last owner/
    );
    expect(memberRemovalRejection(ctx({ targetRole: 'OWNER', ownerCount: 2 }))).toBeNull();
  });
});

describe('inviteRejection', () => {
  it('allows managers to invite within their grant limit', () => {
    expect(inviteRejection('OWNER', 'ADMIN')).toBeNull();
    expect(inviteRejection('OWNER', 'VIEWER')).toBeNull();
    expect(inviteRejection('ADMIN', 'ENGINEER')).toBeNull();
    expect(inviteRejection('ADMIN', 'OPERATOR')).toBeNull();
  });

  it('never allows inviting an OWNER', () => {
    expect(inviteRejection('OWNER', 'OWNER')).toMatch(/invitation/);
  });

  it('blocks admins inviting admins and non-managers inviting anyone', () => {
    expect(inviteRejection('ADMIN', 'ADMIN')).toMatch(/cannot invite/);
    expect(inviteRejection('ENGINEER', 'VIEWER')).toMatch(/cannot invite/);
    expect(inviteRejection('VIEWER', 'VIEWER')).toMatch(/cannot invite/);
  });
});

describe('invitation helpers', () => {
  it('normalizes and validates emails', () => {
    expect(normalizeEmail('  Farhana@SensorGrid.Demo ')).toBe('farhana@sensorgrid.demo');
    expect(isValidEmail('farhana@sensorgrid.demo')).toBe(true);
    expect(isValidEmail('not-an-email')).toBe(false);
    expect(isValidEmail('a@b')).toBe(false);
    expect(isValidEmail('')).toBe(false);
  });

  it('detects expired invitations', () => {
    const now = new Date('2027-01-01T12:00:00Z');
    expect(isInvitationExpired('2027-01-08T12:00:00Z', now)).toBe(false);
    expect(isInvitationExpired('2026-12-31T12:00:00Z', now)).toBe(true);
    expect(isInvitationExpired(now, now)).toBe(true);
  });
});

describe('ROLE_MATRIX', () => {
  it('matches the enforced minimum roles', () => {
    const byLabel = Object.fromEntries(ROLE_MATRIX.map((c) => [c.label, c]));
    expect(roleHasCapability('VIEWER', byLabel['View dashboards & telemetry'])).toBe(true);
    expect(roleHasCapability('OPERATOR', byLabel['Send device commands / apply twin'])).toBe(
      false
    );
    expect(roleHasCapability('ENGINEER', byLabel['Send device commands / apply twin'])).toBe(
      true
    );
    expect(roleHasCapability('OPERATOR', byLabel['Acknowledge alerts, run scenes'])).toBe(true);
    expect(roleHasCapability('ENGINEER', byLabel['Invite / remove members'])).toBe(false);
    expect(roleHasCapability('ADMIN', byLabel['Invite / remove members'])).toBe(true);
  });
});
