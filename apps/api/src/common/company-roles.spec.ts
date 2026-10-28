import { StockRole } from '@prisma/client';
import {
  isAdmin,
  isLogistics,
  isOwner,
  OWNER_ROLE,
  RoleUser,
} from './company-roles';

const user = (stockRole: StockRole, role: string | null): RoleUser => ({
  stockRole,
  employee: role === null ? null : { role },
});

describe('company roles', () => {
  it('uses the owner title written in Company structure', () => {
    expect(OWNER_ROLE).toBe('Pronar');
  });

  it('isAdmin: only the ADMIN stock role', () => {
    expect(isAdmin(user(StockRole.ADMIN, null))).toBe(true);
    expect(isAdmin(user(StockRole.MANAGER, OWNER_ROLE))).toBe(false);
    expect(isAdmin(null)).toBe(false);
  });

  it('isOwner: linked to an owner, whatever the stock role', () => {
    expect(isOwner(user(StockRole.VIEWER, OWNER_ROLE))).toBe(true);
    expect(isOwner(user(StockRole.ADMIN, OWNER_ROLE))).toBe(true);
    expect(isOwner(user(StockRole.ADMIN, null))).toBe(false);
    expect(isOwner(user(StockRole.VIEWER, 'Inxhinier'))).toBe(false);
    expect(isOwner(undefined)).toBe(false);
  });

  it('isLogistics: the stock manager role, whatever the title', () => {
    expect(isLogistics(user(StockRole.MANAGER, null))).toBe(true);
    expect(isLogistics(user(StockRole.MANAGER, 'Inxhinier'))).toBe(true);
    expect(isLogistics(user(StockRole.ADMIN, null))).toBe(false);
    expect(isLogistics(user(StockRole.REQUESTER, null))).toBe(false);
    expect(isLogistics(null)).toBe(false);
  });
});
