# Phase 8 – Commercial readiness and accounting controls

This phase is rebuilt from the recovered Phase 7 TypeScript project. It adds tenant-scoped accounting primitives and a reusable subscription entitlement engine.

## Accounting API

All endpoints require restaurant authentication, an active tenant membership and the relevant finance permission.

- `GET /api/v1/accounting/accounts`
- `POST /api/v1/accounting/accounts`
- `POST /api/v1/accounting/accounts/seed` – idempotently creates a starter chart of accounts.
- `POST /api/v1/accounting/journals` – posts a balanced journal; debit and credit totals must match. Supports an idempotency key.
- `GET /api/v1/accounting/journals`
- `GET /api/v1/accounting/trial-balance`
- `GET /api/v1/accounting/periods`
- `POST /api/v1/accounting/periods`
- `POST /api/v1/accounting/periods/:periodId/close`

Closed periods block new journal posting dated in the current time window. Journal posting validates that all ledger accounts belong to the same tenant. Journal entries are immutable through this API; corrections should be posted as reversing/adjusting entries rather than editing history.

## Subscription entitlements

`GET /api/v1/entitlements` returns the active plan, included features, configured limits and current usage. The service exports `requireFeature(feature)` and `requireUsageCapacity(resource)` middleware for use on additional routes.

Usage limits are enforced at branch creation, staff invitation and order creation. Existing tenants without an active subscription will need an active/trial subscription assigned before those create operations are enabled. Plan limit values are enforced from the plan document.

## Billing maintenance

Run `npm run billing:maintain` (TypeScript development) or `npm run billing:maintain:prod` (compiled deployment) from an hourly scheduler. It expires elapsed trials, marks expired active periods as past due, and marks unpaid issued invoices overdue. It is a reconciliation task, **not** a recurring card charge. Paystack recurring charges require a valid reusable authorisation and explicit customer consent; this project does not silently charge customers or invent a reusable authorisation.

## Important production integration work still required

- Connect source events (orders, payments, refunds, procurement, stock valuation and subscription receipts) to the journal posting service using an outbox/idempotency pattern.
- Add a verified Paystack subscription authorisation workflow and renewal charge/retry orchestration with customer consent and provider webhook reconciliation.
- Add an approval workflow for manual journals and period reopening with elevated audited permissions.
- Configure a scheduler/worker in the hosting environment; the maintenance task is not started automatically by the API process.
- Run migration/backfill and verify every tenant has a chart of accounts and an assigned subscription before enabling hard limits in production.

## Operational notes

MongoDB transactions require a replica set or MongoDB Atlas. Back up the database before applying migrations or enabling accounting automation. Use a test Paystack key in non-production environments and never expose secret keys to the browser.
