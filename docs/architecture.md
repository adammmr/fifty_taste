# Architecture decisions

## Identity model
`User` is the global login identity. `Membership` is a user's staff/administrative relationship with a tenant. `CustomerProfile` (to be implemented with the customer module) is a tenant-specific customer relationship. These concepts are intentionally not collapsed into one role field.

## Tenant isolation
Shared MongoDB database and shared collections. Tenant-owned documents include `tenantId`; branch-owned documents also include `branchId`. Every repository query must include tenant scope. Use compound indexes beginning with `tenantId`.

## Tenant context
Fifty Taste runs in single-restaurant mode. Staff login automatically binds the session to the restaurant configured by `RESTAURANT_SLUG`; no restaurant selector or tenant-switch endpoint is exposed. Internal tenant identifiers remain in the database for backward-compatible record scoping, and the API verifies that every staff membership belongs to the configured restaurant. Do not accept a client-supplied tenant header as authorization.

## Financial records
Orders should snapshot item names, quantities and prices. Payments, refunds, invoice issuance and loyalty changes should be append-only ledger/event records where practical. Do not overwrite historic financial facts.

## Deployment
Use MongoDB replica set transactions for tenant signup and other multi-document atomic workflows. Redis is optional in this foundation and should be enabled only after Redis is provisioned.
