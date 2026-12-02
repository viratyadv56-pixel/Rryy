# Zevrn Security Specification & Payload TDD

## Data Invariants
1. Customer PII (`orders/{orderId}`) is strictly admin-only for `get`, `list`, `update`, and `delete`. Unauthenticated shoppers can only `create` an order with `status == 'placed'`, `codStatus == 'pending'`, `paymentMethod == 'COD'`, and `createdAt == request.time`, paired atomically with `orderTracking/{orderId}`.
2. Public order tracking (`orderTracking/{orderId}` and `phoneTrackings/{phoneHash}`) never stores full names, phone numbers, or street addresses, and forbids `list` queries by non-admins so orders cannot be enumerated.
3. Catalog mutations (`products`, `coupons`, `storeConfig`, `customerNotes`, `admins`) require verified `isAdmin()`.
4. All document IDs match `^[a-zA-Z0-9_\-]+$` (<= 128 chars), all strings enforce explicit `.size()` bounds, and all timestamps enforce `request.time`.

## The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Product Creation**: Guest attempts `create` on `/products/fake-suit` -> `PERMISSION_DENIED`.
2. **PII Order Read**: Guest attempts `get` on `/orders/ZEV-10401` -> `PERMISSION_DENIED`.
3. **PII Order List Scraping**: Guest attempts `list` on `/orders` -> `PERMISSION_DENIED`.
4. **Order Tracking Enumeration**: Guest attempts `list` on `/orderTracking` -> `PERMISSION_DENIED`.
5. **Order Status Bypass on Create**: Guest creates `/orders/ZEV-99999` with `status: 'delivered'` and `codStatus: 'collected'` -> `PERMISSION_DENIED`.
6. **Shadow Ghost Field on Order Create**: Guest creates `/orders/ZEV-99998` with extra field `isAdminOverride: true` -> `PERMISSION_DENIED`.
7. **Orphaned Order Without Tracking Projection**: Guest creates `/orders/ZEV-99997` without atomic `/orderTracking/ZEV-99997` write -> `PERMISSION_DENIED`.
8. **Timestamp Spoofing**: Guest creates `/orders/ZEV-99996` with backdated `createdAt` instead of `request.time` -> `PERMISSION_DENIED`.
9. **ID Poisoning**: Guest attempts `get` on `/orderTracking/` with 200-char invalid ID containing spaces -> `PERMISSION_DENIED`.
10. **Self-Assigned Admin Escalation**: Signed-in non-admin writes `/admins/{uid}` with `role: 'admin'` -> `PERMISSION_DENIED`.
11. **Coupon Enumeration**: Guest attempts `list` on `/coupons` -> `PERMISSION_DENIED`.
12. **Unverified Admin Email Spoof**: User with matching admin email but `email_verified: false` attempts `/products` write -> `PERMISSION_DENIED`.
