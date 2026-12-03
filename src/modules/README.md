# Module implementation contract

Every future tenant-owned module must:
1. Store `tenantId` on each tenant-owned record (and `branchId` where branch scoped).
2. Derive tenant context from `req.auth`, never from an untrusted body/query value.
3. Include tenant scope in every find/update/delete filter.
4. Check branch assignment for branch-scoped staff.
5. Define Zod request schemas, service-layer business rules and permission keys.
6. Emit tenant-scoped Socket.IO events only after successful persistence.
7. Add cross-tenant negative tests.

Recommended module layout:
`<module>.model.ts`, `.routes.ts`, `.controller.ts`, `.service.ts`, `.validation.ts`, `.permissions.ts`, `.types.ts`.
