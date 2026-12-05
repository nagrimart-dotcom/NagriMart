# Nagri Mart Firestore Security Specification

## 1. Data Invariants
1. **Identity Isolation (`users/{userId}`)**: A customer profile document may only be created, read, or updated by the verified authenticated user whose `request.auth.uid == userId` and `incoming().uid == request.auth.uid`. Blanket `list` queries on `/users` are strictly forbidden to prevent PII leakage (`email`, `phone`, `address`).
2. **Email Verification Gate**: All authenticated read/write operations require `request.auth.token.email_verified == true`.
3. **Immutable Ownership & Timestamps**: `uid` and `createdAt` on `/users/{userId}`, and `userId`, `createdAt`, `itemsSummary`, `itemCount`, `subtotal`, `deliveryCharge`, `total`, `hasCustomItems` on `/orders/{orderId}` are immutable after creation. Server time (`request.time`) is strictly enforced on `createdAt` (create) and `updatedAt` (create/update).
4. **Order Ownership & Terminal Locking (`orders/{orderId}`)**: Customers may only `get`, `list`, or `create` orders where `userId == request.auth.uid`. Customers may only transition an order from `sent_to_whatsapp` to `cancelled` (a terminal state; cancelled orders cannot be modified).
5. **Protected Super-Admin & Admin Allowlist (`admins/{adminEmail}`)**: `sarvagyamishra70@gmail.com` is hardcoded as the protected super-admin (`isSuperAdmin()`), cannot lock themselves out, and cannot be deleted from `/admins`. Only approved admins (`isSuperAdmin()` or verified email existing in `/admins/{email}`) may list, add, or remove extra admin Gmail entries. Regular customers may only `get` their own normalized email document (to check admin status) and can never `list`, `create`, `update`, or `delete` `/admins`.
6. **Public Catalog State, Admin-Only Mutation (`groceryProducts/{productId}`, `storeSettings/{settingId}`)**: Public storefront clients may read live grocery stock/price overrides and store ordering status (`nagrimart`), which contain zero PII. Only approved admins with verified email may create, update, or delete grocery product overrides or update `storeSettings/nagrimart`.
7. **Strict Key & Size Enforcement**: Every document create enforces `hasAll` + `hasOnly`, every update enforces `affectedKeys().hasOnly(...)` + full `isValid*` validation, and every string/number has explicit upper and lower bounds.

## 2. The "Dirty Dozen" + Admin Adversarial Payloads
1. **Unauthenticated Profile Read**: `GET /users/userA` with `auth = null` -> `PERMISSION_DENIED`.
2. **Cross-User PII Read**: `GET /users/userB` signed in as `userA` -> `PERMISSION_DENIED`.
3. **Users Collection Scraping**: `LIST /users` signed in as `userA` -> `PERMISSION_DENIED`.
4. **Unverified Email Spoof**: `CREATE /users/userA` with `auth.token.email_verified = false` -> `PERMISSION_DENIED`.
5. **Shadow Ghost Field Injection**: `CREATE /users/userA` including `{ isAdmin: true }` -> `PERMISSION_DENIED`.
6. **Client Timestamp Forgery**: `CREATE /users/userA` with client-supplied `createdAt != request.time` -> `PERMISSION_DENIED`.
7. **ID Poisoning Attack**: `CREATE /orders/<150-char-invalid-id!@#>` -> `PERMISSION_DENIED`.
8. **Order Ownership Spoofing**: `CREATE /orders/ord1` as `userA` with `userId: "userB"` -> `PERMISSION_DENIED`.
9. **Unscoped Order List Query**: `LIST /orders` without `where("userId", "==", auth.uid)` -> `PERMISSION_DENIED`.
10. **Order Total Manipulation on Update**: `UPDATE /orders/ord1` changing `total` or `subtotal` -> `PERMISSION_DENIED`.
11. **Terminal State Reopening**: `UPDATE /orders/ord1` changing `status` from `"cancelled"` back to `"sent_to_whatsapp"` -> `PERMISSION_DENIED`.
12. **Value Size Exhaustion**: `UPDATE /users/userA` setting `address` to a 5,000-character string -> `PERMISSION_DENIED`.
13. **Customer Privilege Escalation**: `CREATE /admins/customer@gmail.com` signed in as non-admin `customer@gmail.com` -> `PERMISSION_DENIED`.
14. **Admin Email Scraping by Customer**: `LIST /admins` signed in as regular customer -> `PERMISSION_DENIED`.
15. **Super-Admin Lockout Attempt**: `DELETE /admins/sarvagyamishra70@gmail.com` even by another admin -> `PERMISSION_DENIED`.
16. **Unauthorized Product Price/Stock Tampering**: `CREATE` or `UPDATE /groceryProducts/1` signed in as regular customer -> `PERMISSION_DENIED`.
17. **Unauthorized Store Pause Tampering**: `UPDATE /storeSettings/nagrimart` signed in as regular customer -> `PERMISSION_DENIED`.
