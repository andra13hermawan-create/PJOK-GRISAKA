# PJOK Digital Security Specification & Data Invariants

## 1. Data Invariants
1. **Default Deny**: No unmatched document path permits reads or writes.
2. **RBAC Isolation**: Only verified Super Admin (`andra13hermawan@gmail.com` with `email_verified == true` or `/admins/{uid}` marker) can manage `siteSettings`, `admins`, and role promotions inside `userProfiles`.
3. **Self-Role Lock**: Students cannot create or update their own `role` to `guru` or `super_admin`.
4. **PII Separation**: Email, NIS, and phone live strictly in `/usersPrivate/{uid}` and `/extracurricularRegistrations/{regId}`, readable only by the owner or authorized Guru/Super Admin.
5. **Query Safety**: All `allow list` rules on user-owned collections (`quizAttempts`, `extracurricularRegistrations`, `trainingPlans`, `notifications`) enforce `resource.data` ownership/visibility server-side.
6. **Strict Schema & Bounds**: Every write validates required/allowed keys, string sizes, array limits, and document ID format (`^[a-zA-Z0-9_\-]+$`).
7. **Temporal Integrity**: `createdAt` and `updatedAt` are validated against `request.time` (server timestamps).
8. **Terminal Registration Status**: Once a registration is `accepted` or `rejected`, only Guru/Admin may update it.
