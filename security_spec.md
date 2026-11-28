# Security Specification — Catatan Roko

## 1. Data Invariants
1. Every document under `/users/{userId}` belongs strictly to the authenticated, email-verified user whose `request.auth.uid == userId`.
2. Subcollections `/users/{userId}/brands/{brandId}` and `/users/{userId}/sales/{saleId}` require the parent `/users/{userId}` document to exist on single-document operations (`get`, `create`, `update`, `delete`) and require `ownerId == request.auth.uid`.
3. `createdAt` is immutable and must equal `request.time` on creation; `updatedAt` must equal `request.time` on both creation and updates.
4. All IDs (`userId`, `brandId`, `saleId`, `ownerId`) must match `^[a-zA-Z0-9_\\-]+$` and have length `<= 128` (or `<= 64` for sub-entity IDs).
5. All strings enforce explicit `.size()` bounds and all numeric fields (`nomor`, `defaultPrice`, `costPrice`, `stock`, `qty`, `unitPrice`, `total`, `profit`) enforce type and range checks.
6. No blanket reads or client-delegated list queries: `allow list` on subcollections explicitly validates `resource.data.ownerId == request.auth.uid`.
7. No extra/shadow fields are allowed (`keys().hasOnly(...)` on create and `affectedKeys().hasOnly(...)` on update).

## 2. The "Dirty Dozen" Attack Payloads (Must All Return PERMISSION_DENIED)
1. **Unauthenticated Read**: Read `/users/userA/sales/sale1` with `auth = null`.
2. **Unverified Email Write**: Create `/users/userA` with `auth = { uid: 'userA', token: { email_verified: false } }`.
3. **Cross-Tenant Read/Write**: `userB` attempts to read or write `/users/userA/brands/brand1`.
4. **Owner Spoofing**: `userB` attempts to create `/users/userB/sales/sale1` with `ownerId: 'userA'`.
5. **Shadow Field Injection**: `userA` attempts to create `/users/userA/brands/brand1` with extra key `isAdmin: true`.
6. **Immutable Field Mutation**: `userA` attempts to update `/users/userA/sales/sale1` changing `createdAt` or `ownerId` or `id`.
7. **Forged Timestamp**: `userA` attempts to create `/users/userA/sales/sale1` with `createdAt` set to a client-chosen timestamp instead of `request.time`.
8. **Orphan Subcollection Write**: `userA` attempts to create `/users/userA/sales/sale1` when `/users/userA` parent doc does not exist.
9. **Path ID Poisoning**: `userA` attempts to write `/users/userA/brands/bad$id!with.invalid.chars`.
10. **String Overflow (DoW)**: `userA` attempts to write a `customName` string longer than 100 characters.
11. **Negative / Invalid Numerics**: `userA` attempts to write `unitPrice: -500` or `qty: 0` on a `SaleRecord`, or `stock: -10` on a `BrandConfig`.
12. **PII / User List Scraping**: `userA` attempts `list` on `/users` collection.
