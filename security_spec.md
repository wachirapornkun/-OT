# Security Specification — Nursing Shift Roster & OT Reimbursement System

## 1. Data Invariants
1. **PII Isolation**: User email addresses reside exclusively in `/userAccounts/{uid}`. Only the owning UID or an Admin may read a `/userAccounts/{uid}` document. No public or department-wide read is permitted.
2. **Self-Assigned Privilege Prevention**: Users creating their own `/userAccounts/{uid}` document MUST set `role == 'staff'` and CANNOT modify `role` on update. Admin privileges are verified strictly via `/admins/{uid}` or the verified bootstrapped admin email (`email_verified == true`).
3. **Department Collaboration & Master Gate Integrity**: Authenticated department members can manage staff profiles, settings, months, and shift entries scoped to `visibility == 'department'`. A `/months/{monthId}/entries/{staffId}` document CANNOT be created unless both parent `/months/{monthId}` and referenced `/staff/{staffId}` exist, and parent month `status == 'open'`.
4. **Terminal State Locking**: Once `/months/{monthId}.status` is set to `'locked'`, shift entries for that month cannot be created or updated until unlocked.
5. **Temporal Integrity & Immutability**: All `createdAt` and `updatedAt` timestamps must match `request.time`. Fields `createdAt`, `monthId`, `staffId`, and `uid` are strictly immutable after creation.
6. **Strict Schema & Bounds**: All documents enforce `hasAll` + `hasOnly` on create, `affectedKeys().hasOnly(...)` on update, bounded string lengths, bounded map sizes (`<= 31`), and regex-validated IDs (`^[a-zA-Z0-9_\-]+$`).

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Shadow Field Injection on UserAccount**: Creating `/userAccounts/{uid}` with extra field `isAdmin: true`. -> Expect `PERMISSION_DENIED`.
2. **Self-Role Escalation**: Creating `/userAccounts/{uid}` with `role: "admin"` as a regular user. -> Expect `PERMISSION_DENIED`.
3. **PII Cross-Read**: Authenticated user B attempting `get` on `/userAccounts/{userA_uid}`. -> Expect `PERMISSION_DENIED`.
4. **Email Spoofing Attack**: Request with `token.email == 'wachirapornkun@gmail.com'` but `token.email_verified == false` attempting Admin write on `/admins/attacker`. -> Expect `PERMISSION_DENIED`.
5. **ID Poisoning Attack**: Creating `/staff/{200_char_invalid_id}` with oversize ID string. -> Expect `PERMISSION_DENIED`.
6. **Orphaned Shift Entry**: Creating `/months/2099-12/entries/staff_1` when `/months/2099-12` does not exist. -> Expect `PERMISSION_DENIED`.
7. **Unauthenticated Access**: Unauthenticated caller attempting to read or write `/staff`, `/months`, or `/settings`. -> Expect `PERMISSION_DENIED`.
8. **Locked Month Bypass**: Authenticated user attempting to update an entry under `/months/2026-10` when `status == 'locked'`. -> Expect `PERMISSION_DENIED`.
9. **Client Timestamp Forgery**: Creating a shift entry with `createdAt` set to a client-chosen past timestamp instead of `request.time`. -> Expect `PERMISSION_DENIED`.
10. **Immutable Field Mutation**: Attempting to modify `monthId`, `staffId`, `ownerUid`, or `createdAt` on an existing shift entry. -> Expect `PERMISSION_DENIED`.
11. **Value Poisoning on Shift Map Size**: Submitting `mainShifts` with 40 keys (> 31 days) or non-map payload. -> Expect `PERMISSION_DENIED`.
12. **Unauthorized Admin Record Creation**: Non-admin user attempting to create `/admins/{uid}`. -> Expect `PERMISSION_DENIED`.
