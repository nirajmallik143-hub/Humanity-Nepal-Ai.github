# Security Specification — Sikshya Global AI

## 1. Data Invariants
1. **Default Deny**: All unmatched paths default to `allow read, write: if false;`.
2. **Email Verification Mandate**: Standard authenticated writes require `request.auth != null && request.auth.token.email_verified == true`.
3. **Owner Isolation (PII & Private Subcollections)**:
   - `/users/{userId}` and all subcollections (`progressLogs`, `flashcardDecks`, `studyAlarms`, `savedHubs`) may only be read or written when `request.auth.uid == userId` and `incoming().uid == request.auth.uid`.
   - On subcollection creates/writes, parent `/users/{userId}` document existence is verified synchronously (`exists(/databases/$(database)/documents/users/$(userId))`).
4. **Immutable Ownership & Temporal Integrity**:
   - `uid` / `authorUid` and `createdAt` cannot be modified after creation (`incoming().uid == existing().uid`, `incoming().createdAt == existing().createdAt`).
   - `createdAt == request.time` on create; `updatedAt == request.time` on update.
5. **Path Variable Hardening & Size Bounds**:
   - All single-document operations (`get`, `create`, `update`, `delete`) validate IDs with `isValidId(id)` (`^[a-zA-Z0-9_-]+$`, `<= 128` chars).
   - Every string and array enforces explicit `.size()` bounds.
6. **Strict Key & Action Allowlisting**:
   - `hasAll(...)` + `hasOnly(...)` on creates to reject ghost/shadow fields.
   - Action-scoped `affectedKeys().hasOnly(...)` on updates preceded by `isValid[Entity](incoming())`.
7. **Secure List Queries**:
   - No blanket `allow list: if isSignedIn()`. Every `allow list` inspects `resource.data` (`resource.data.uid == request.auth.uid` for user resources; `resource.data.isPublic == true` for videos; `resource.data.roomId == 'global-stem'` for group messages).

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unverified Email Write**: Authenticated user with `email_verified: false` attempts to create `/users/{uid}`.
2. **Identity Spoofing (Profile)**: User A attempts to create `/users/{userA}` with `uid: "userB"`.
3. **Cross-User PII Read**: User A attempts `get` on `/users/{userB}`.
4. **Shadow Field Injection**: User A adds `"isAdmin": true` or `"role": "superadmin"` when creating `/users/{userA}`.
5. **Immutable `createdAt` Tampering**: User A updates `/users/{userA}` with a backdated `createdAt` instead of keeping `existing().createdAt`.
6. **Future Timestamp Spoof**: User A creates a `progressLog` with a client-supplied `createdAt` != `request.time`.
7. **Orphaned Subcollection Write**: User A attempts to create `/users/{userA}/flashcardDecks/deck1` before `/users/{userA}` exists.
8. **ID Poisoning**: User A attempts to create `/users/{userA}/studyAlarms/${'x'.repeat(250)}` or invalid characters `alarm/../admin`.
9. **Oversized Array / String Exhaustion**: User A creates a `flashcardDeck` with `cards.size() == 100` (> 25) or a 10KB `title`.
10. **Unauthorized Cross-Owner Delete**: User A attempts to delete User B's `/communityVideos/{vidId}` or `/groupMessages/{msgId}`.
11. **Value Poisoning on Whitelisted Update**: User A updates `masteredCount` on `flashcardDecks` with a negative integer `-5` or string `"all"`.
12. **Blanket Query Scraping**: User A queries `/users` (`list` on `/users`) or `/communityVideos` without matching `isPublic == true`.
