/**
 * Adversarial Security Rule Verification Specification for Nagri Mart
 * Run against Firebase Emulator Suite (@firebase/rules-unit-testing) when testing locally.
 */
export interface DirtyDozenCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; email: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated profile read',
    operation: 'get',
    path: 'users/userA',
    auth: null,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Cross-user PII read',
    operation: 'get',
    path: 'users/userB',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Users collection scraping',
    operation: 'list',
    path: 'users',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Unverified email spoof',
    operation: 'create',
    path: 'users/userA',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: false },
    payload: {
      uid: 'userA',
      displayName: 'User A',
      email: 'a@example.com',
      preferredLang: 'en',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Shadow ghost field injection',
    operation: 'create',
    path: 'users/userA',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    payload: {
      uid: 'userA',
      displayName: 'User A',
      email: 'a@example.com',
      preferredLang: 'en',
      isAdmin: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Client timestamp forgery',
    operation: 'create',
    path: 'users/userA',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    payload: {
      uid: 'userA',
      displayName: 'User A',
      email: 'a@example.com',
      preferredLang: 'en',
      createdAt: '2020-01-01T00:00:00Z',
      updatedAt: '2020-01-01T00:00:00Z',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'ID poisoning attack',
    operation: 'create',
    path: `orders/${'x'.repeat(150)}`,
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    payload: {
      userId: 'userA',
      customerName: 'User A',
      itemsSummary: '1 x Veg Pizza',
      itemCount: 1,
      subtotal: 150,
      deliveryCharge: 20,
      total: 170,
      hasCustomItems: false,
      status: 'sent_to_whatsapp',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Order ownership spoofing',
    operation: 'create',
    path: 'orders/ord_1',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    payload: {
      userId: 'userB',
      customerName: 'Attacker',
      itemsSummary: '1 x Veg Pizza',
      itemCount: 1,
      subtotal: 150,
      deliveryCharge: 20,
      total: 170,
      hasCustomItems: false,
      status: 'sent_to_whatsapp',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Unscoped order list query',
    operation: 'list',
    path: 'orders',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Order total tampering on update',
    operation: 'update',
    path: 'orders/ord_1',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    payload: {
      total: 1,
      subtotal: 1,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Terminal cancelled order reopening',
    operation: 'update',
    path: 'orders/ord_cancelled',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    payload: {
      status: 'sent_to_whatsapp',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Value size exhaustion on address',
    operation: 'update',
    path: 'users/userA',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    payload: {
      address: 'A'.repeat(5000),
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 13,
    name: 'Customer admin self-promotion',
    operation: 'create',
    path: 'admins/customer@gmail.com',
    auth: { uid: 'userA', email: 'customer@gmail.com', email_verified: true },
    payload: {
      email: 'customer@gmail.com',
      addedByUid: 'userA',
      addedByEmail: 'customer@gmail.com',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 14,
    name: 'Customer listing admins collection',
    operation: 'list',
    path: 'admins',
    auth: { uid: 'userA', email: 'customer@gmail.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 15,
    name: 'Deleting protected super-admin',
    operation: 'delete',
    path: 'admins/sarvagyamishra70@gmail.com',
    auth: { uid: 'admin2', email: 'friend@gmail.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 16,
    name: 'Non-admin grocery price/stock tampering',
    operation: 'update',
    path: 'groceryProducts/1',
    auth: { uid: 'userA', email: 'customer@gmail.com', email_verified: true },
    payload: {
      productId: '1',
      available: false,
      price: 1,
      updatedByUid: 'userA',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 17,
    name: 'Non-admin store ordering pause tampering',
    operation: 'update',
    path: 'storeSettings/nagrimart',
    auth: { uid: 'userA', email: 'customer@gmail.com', email_verified: true },
    payload: {
      settingId: 'nagrimart',
      orderingEnabled: false,
      updatedByUid: 'userA',
    },
    expected: 'PERMISSION_DENIED',
  },
];
