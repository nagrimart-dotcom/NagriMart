# Nagri Mart Firestore & Storage Security Specification

## 1. Data Invariants
1. **Identity Isolation (`users/{userId}`)**: A customer profile document may only be created, read, or updated by the verified authenticated user whose `request.auth.uid == userId` and `incoming().uid == request.auth.uid`. Blanket `list` queries on `/users` are strictly forbidden to prevent PII leakage (`email`, `phone`, `address`).
2. **Email Verification Gate**: All authenticated read/write operations require `request.auth.token.email_verified == true`.
3. **Immutable Ownership & Timestamps**: `uid` and `createdAt` on `/users/{userId}`, and `userId`, `createdAt`, `itemsSummary`, `itemCount`, `subtotal`, `deliveryCharge`, `total`, `hasCustomItems` on `/orders/{orderId}` are immutable after creation. Server time (`request.time`) is strictly enforced on `createdAt` (create) and `updatedAt` (create/update).
4. **Order Ownership, Terminal Locking & Admin Fulfillment (`orders/{orderId}`)**: Customers may `get`, `list`, or `create` orders where `userId == request.auth.uid`. Customers may only transition their own order from `sent_to_whatsapp` to `cancelled`. Approved admins (`isAdmin()`) may `get`, `list`, and update order `status` across `['sent_to_whatsapp', 'confirmed', 'preparing', 'delivered', 'cancelled']` without altering financial totals or items.
5. **Strict Super-Admin vs Staff RBAC (`admins/{adminEmail}`)**:
   - `sarvagyamishra70@gmail.com` is the hardcoded protected primary Super Admin (`isSuperAdmin()`), cannot be deleted, and is the sole account permitted to assign `role == 'super_admin'`.
   - Additional accounts added to `/admins` default to `role == 'staff'`. Staff accounts (`isAdmin()` without `isSuperAdmin()`) can ONLY toggle grocery/food stock availability (`available`, `stockQty`, `stockNote`), toggle restaurant open/closed (`isOpen`), and update order statuses.
   - ONLY `isSuperAdmin()` may add/remove `/admins` entries, create/delete/reprice grocery products, create/delete/edit restaurants, create/delete/reprice restaurant food items, create/edit/delete categories, or change delivery charges and website settings.
   - Regular customers may only `get` their own normalized email document and can never `list`, `create`, `update`, or `delete` `/admins`.
6. **Public Catalog State, Super-Admin Mutation (`groceryProducts`, `restaurants`, `restaurantFoods`, `categories`, `storeSettings`)**: Public storefront clients may read catalog items and store/delivery settings (which contain zero customer PII). Every write is schema-validated (`isValid*`) and role-gated.
7. **Storage Rules (`storage.rules`)**: Product, category, and restaurant media stored under `nagrimart/**` are publicly readable for storefront display and writable/deletable ONLY by verified Super Admins (`email_verified == true` + Super Admin email) with image MIME check (`image/.*`) and size cap (`<= 5MB`).

## 2. The "Dirty Dozen" + Super Admin Adversarial Payloads
1. **Unauthenticated Profile Read**: `GET /users/userA` with `auth = null` -> `PERMISSION_DENIED`.
2. **Cross-User PII Read**: `GET /users/userB` signed in as `userA` -> `PERMISSION_DENIED`.
3. **Users Collection Scraping**: `LIST /users` signed in as `userA` -> `PERMISSION_DENIED`.
4. **Unverified Email Spoof**: `CREATE /users/userA` with `auth.token.email_verified = false` -> `PERMISSION_DENIED`.
5. **Shadow Ghost Field Injection**: `CREATE /users/userA` including `{ isAdmin: true }` -> `PERMISSION_DENIED`.
6. **Client Timestamp Forgery**: `CREATE /users/userA` with client-supplied `createdAt != request.time` -> `PERMISSION_DENIED`.
7. **ID Poisoning Attack**: `CREATE /orders/<150-char-invalid-id!@#>` -> `PERMISSION_DENIED`.
8. **Order Ownership Spoofing**: `CREATE /orders/ord1` as `userA` with `userId: "userB"` -> `PERMISSION_DENIED`.
9. **Unscoped Order List Query**: `LIST /orders` without `where("userId", "==", auth.uid)` as customer -> `PERMISSION_DENIED`.
10. **Order Total Manipulation on Update**: `UPDATE /orders/ord1` changing `total` or `subtotal` -> `PERMISSION_DENIED`.
11. **Terminal State Reopening by Customer**: `UPDATE /orders/ord1` as customer changing `status` from `"cancelled"` back to `"sent_to_whatsapp"` -> `PERMISSION_DENIED`.
12. **Value Size Exhaustion**: `UPDATE /users/userA` setting `address` to a 5,000-character string -> `PERMISSION_DENIED`.
13. **Customer Privilege Escalation**: `CREATE /admins/customer@gmail.com` signed in as non-admin `customer@gmail.com` -> `PERMISSION_DENIED`.
14. **Staff Self-Promotion to Super Admin**: `CREATE /admins/worker@gmail.com` with `role: "super_admin"` signed in as `staff` account -> `PERMISSION_DENIED`.
15. **Super-Admin Lockout Attempt**: `DELETE /admins/sarvagyamishra70@gmail.com` -> `PERMISSION_DENIED`.
16. **Staff Price Tampering on Grocery**: `UPDATE /groceryProducts/1` changing `price` or `discountPrice` signed in as `staff` -> `PERMISSION_DENIED`.
17. **Staff Restaurant Creation/Deletion**: `CREATE /restaurants/rest_1` or `DELETE /restaurants/fv` signed in as `staff` -> `PERMISSION_DENIED`.
18. **Staff Delivery Charge Tampering**: `UPDATE /storeSettings/nagrimart` changing `groceryDeliveryCharge` or `restaurantDeliveryCharge` signed in as `staff` or customer -> `PERMISSION_DENIED`.
19. **Non-Admin Category Tampering**: `CREATE /categories/cat_hack` signed in as customer or `staff` -> `PERMISSION_DENIED`.
20. **Unauthorized Food Price Tampering**: `UPDATE /restaurantFoods/fv_1` changing `price` signed in as customer or `staff` -> `PERMISSION_DENIED`.
21. **Cross-User Recent Order History Deletion**: `DELETE /users/userB/recentOrders/ord1` signed in as `userA` -> `PERMISSION_DENIED`.
22. **Permanent Business Order Deletion Attempt**: `DELETE /orders/ord1` signed in as `userA` or `admin` -> `PERMISSION_DENIED`.
23. **Forged Recent Order History Without Backing Order**: `CREATE /users/userA/recentOrders/fake_ord` without atomic `/orders/fake_ord` -> `PERMISSION_DENIED`.
24. **Staff or Customer Loose Grocery Price/Unit Tampering**: `UPDATE /looseGroceryProducts/loose_potato` changing `price`, `discountPrice`, or `unit` signed in as `staff` or customer -> `PERMISSION_DENIED`.
25. **Non-Super-Admin Loose Grocery Creation or Deletion**: `CREATE` or `DELETE /looseGroceryProducts/loose_potato` signed in as `staff` or customer -> `PERMISSION_DENIED`.
26. **Restaurant Owner Display Price Tampering on Restaurant Food**: `CREATE` or `UPDATE /restaurantFoods/fv_1` adding, changing, or removing `displayPrice` signed in as restaurant owner or `staff` -> `PERMISSION_DENIED`.
27. **Invalid Display Price Value Rejection**: `CREATE` or `UPDATE /restaurantFoods/fv_1` by Super Admin with `displayPrice <= 0` or `displayPrice <= price` -> `PERMISSION_DENIED`.
28. **Restaurant Owner Spoofing Super Admin Dietary Classification**: `CREATE` or `UPDATE /restaurantFoods/fv_1` setting `vegClassificationSource: "super_admin"` signed in as restaurant owner or `staff` -> `PERMISSION_DENIED`.
29. **Overwriting Super Admin Dietary Classification Decision**: `UPDATE /restaurantFoods/fv_1` modifying `vegClassification` when `existing().vegClassificationSource == "super_admin"` signed in as restaurant owner -> `PERMISSION_DENIED`.
30. **Restaurant Owner or Staff Modifying Central Water Bottle Add-on Price/Product**: `CREATE`, `UPDATE`, or `DELETE /foodAddons/bisleri_1l` signed in as restaurant owner, `staff`, or customer -> `PERMISSION_DENIED`.
31. **Cross-Restaurant Add-on Availability Tampering**: `CREATE` or `UPDATE /restaurantAddonStates/sw__bisleri_1l` signed in as Foodyvilla owner -> `PERMISSION_DENIED`.
32. **Restaurant Add-on State ID Spoofing**: `CREATE /restaurantAddonStates/sw__bisleri_1l` with `restaurantId: "fv"` signed in as Foodyvilla owner -> `PERMISSION_DENIED`.
33. **Non-Super-Admin Delivery Area Mutation**: `CREATE`, `UPDATE`, or `DELETE /deliveryAreas/sihawa` signed in as customer, `staff`, or `restaurant_owner` -> `PERMISSION_DENIED`.
34. **Unscoped Inactive/Rejected Delivery Area Listing**: `LIST /deliveryAreas` without `status == "active"` filter by customer/guest -> `PERMISSION_DENIED`.
35. **Order Submission With Inactive, Pending, Rejected, or Missing Delivery Area**: `CREATE /orders/ord_bad_area` referencing an `inactive`/`pending`/`rejected`/unknown `deliveryAreaId` -> `PERMISSION_DENIED`.
36. **Order Delivery Charge or Distance Tampering**: `CREATE /orders/ord_tampered_fee` specifying `deliveryCharge` lower than the area's active `deliveryCharge` (without qualifying `freeDeliveryThreshold`) or altered `deliveryDistanceKm` -> `PERMISSION_DENIED`.
37. **Order Without Delivery Area Selection**: `CREATE /orders/ord_no_area` omitting `deliveryAreaId`, `deliveryAreaName`, or `deliveryDistanceKm` -> `PERMISSION_DENIED`.
38. **Non-Super-Admin Smart Combo Mutation**: `CREATE`, `UPDATE`, or `DELETE /smartCombos/combo_1` signed in as customer, `staff`, or `restaurant_owner` -> `PERMISSION_DENIED`.
39. **Unpublished or Inactive Smart Combo Read**: `GET /smartCombos/draft_combo` signed in as customer or guest -> `PERMISSION_DENIED`.
40. **Customer Arbitrary Price Mutation During Stock Adjustment**: `UPDATE /restaurantFoods/fv_1` changing `price` or `available: false` while setting `stockQty > 0` signed in as customer -> `PERMISSION_DENIED`.
41. **Double Stock Restoration on Cancelled Order**: `UPDATE /orders/ord1` setting `stockRestored: true` when `existing().stockRestored == true` -> `PERMISSION_DENIED`.

8. **Authoritative Delivery Area Validation (`deliveryAreas/{areaId}` & `orders/{orderId}`)**:
   - Only `isSuperAdmin()` may create, edit, activate, deactivate, reject, or delete `/deliveryAreas/{areaId}`.
   - Storefront customers list only `status == 'active'` delivery areas.
   - `orders/{orderId}` creation strictly requires an active `deliveryAreaId` and verifies `deliveryAreaName`, `deliveryDistanceKm`, and authoritative `deliveryCharge` against `/deliveryAreas/{areaId}` (plus `storeSettings/nagrimart.freeDeliveryThreshold` when `deliveryCharge == 0`), never trusting client-supplied fees or address substrings.
9. **Super-Admin Smart Combos & Transactional Inventory (`smartCombos/{comboId}`)**:
   - Only `isSuperAdmin()` may create, edit, publish, deactivate, or delete `/smartCombos/{comboId}`, or change `platformCommissionRate` / restaurant `commissionRate`.
   - Storefront customers may only `get` or `list` `/smartCombos` where `isPublished == true && isActive == true`.
   - Checkout transactions (`runTransaction`) atomically decrement `stockQty` (setting `available: false` when hitting `0`) on stock-tracked component items without allowing non-admin edits to price/name/category; order cancellations atomically restore deducted `stockQty` once (`stockRestored == true`).

