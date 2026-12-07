export const SUPER_ADMIN_EMAIL = 'sarvagyamishra70@gmail.com';

export type AdminRole = 'super_admin' | 'staff' | 'restaurant_owner' | 'restaurant';

export function isRestaurantOwnerRole(role?: unknown): boolean {
  return role === 'restaurant_owner' || role === 'restaurant';
}

// Protected baseline allowlist (normalized lowercase). Additional staff/admins are managed live in Firestore `/admins`.
export const ADMIN_ALLOWLIST: readonly string[] = [SUPER_ADMIN_EMAIL];

const ADMIN_EMAIL_REGEX = /^[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,}$/;

export function normalizeAdminEmail(email?: string | null): string {
  return (email || '').trim().toLowerCase();
}

export function isValidAdminEmail(email: string): boolean {
  const normalized = normalizeAdminEmail(email);
  return (
    normalized.length >= 5 &&
    normalized.length <= 160 &&
    ADMIN_EMAIL_REGEX.test(normalized)
  );
}

export function isSuperAdminEmail(email?: string | null): boolean {
  const normalized = normalizeAdminEmail(email);
  return Boolean(normalized && normalized === SUPER_ADMIN_EMAIL);
}

export function isStaticAdminEmail(email?: string | null): boolean {
  const normalized = normalizeAdminEmail(email);
  return Boolean(normalized && ADMIN_ALLOWLIST.includes(normalized));
}
