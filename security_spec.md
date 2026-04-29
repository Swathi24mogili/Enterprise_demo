# Security Spec: AppGenius Engine

## Data Invariants
1. Items in `entities/{entityName}/items` must follow the structure defined in the app configuration.
2. All writes must include a server-side timestamp `updatedAt`.
3. (Optional) In a multi-tenant setup, items would be scoped by `tenantId`. For this demo, they are global but protected by auth.

## The Dirty Dozen (Test Payloads)
1. Missing required field (e.g. `name` for inventory).
2. Wrong field type (e.g. `quantity` as string).
3. Oversized string (e.g. 1MB description).
4. Spoofed `updatedAt` (client-provided instead of server-side).
5. Unauthorized write (unauthenticated user).
6. Unauthorized delete (non-admin).
7. ID poisoning (junk characters in document ID).
8. Schema mismatch (extra fields not in config).
9. ... (etc)

## Rules Draft
(See DRAFT_firestore.rules)
