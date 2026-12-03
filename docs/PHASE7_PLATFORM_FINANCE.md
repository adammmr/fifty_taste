# Phase 7 — SaaS administration, subscriptions and financial operations

This phase adds a separate platform-administrator identity and a first operational layer for SaaS billing, tenant support, restaurant finance, tax configuration and delivery zones.

## Platform administrator security

Platform administrators are stored in the separate `PlatformAdmin` collection. They do not use a restaurant membership or tenant context. Platform access tokens carry `kind: platform_admin` and are checked by `platformAuth`; normal tenant routes continue to require the existing staff/customer authentication and tenant middleware.

Create the first platform administrator from the API project root:

```bash
# Set these values in your local environment first
PLATFORM_ADMIN_EMAIL=admin@example.com
PLATFORM_ADMIN_PASSWORD='use-a-long-unique-password-at-least-12-chars'
PLATFORM_ADMIN_NAME='Fifty Taste Platform Admin'
npm run platform:admin:create
```

The script hashes the password with Argon2 and upserts the administrator. It does not expose a public administrator registration endpoint. Use a separate `PLATFORM_JWT_SECRET` (at least 32 characters) in production, store secrets in a secret manager, and rotate bootstrap credentials after provisioning. Platform login is rate-limited.

Login:

```http
POST /api/v1/platform/auth/login
Content-Type: application/json

{ "email": "admin@example.com", "password": "your-password" }
```

Use the returned bearer token only for `/api/v1/platform/*` and `/api/v1/support/platform/*` endpoints.

## Platform administration endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/platform/auth/login` | Platform administrator login |
| GET | `/platform/me` | Current platform administrator |
| GET | `/platform/overview` | Tenant, subscription, order and payment totals |
| GET | `/platform/tenants` | Search/filter tenants |
| GET | `/platform/tenants/:tenantId` | Tenant and latest subscription detail |
| PATCH | `/platform/tenants/:tenantId/status` | Activate, suspend or close a tenant |
| GET/POST | `/platform/plans` | List/create subscription plans |
| PATCH | `/platform/plans/:planId` | Update plan or deactivate it |
| POST | `/platform/subscriptions/:subscriptionId/status` | Administrative subscription status change |
| POST | `/platform/tenants/:tenantId/invoices` | Issue a platform invoice |
| GET | `/platform/audit-logs` | Platform administrator audit trail |

Every platform mutation is recorded in `PlatformAudit`, including actor, action, resource, IP and relevant metadata.

## Restaurant subscriptions and invoices

Tenant endpoints:

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/subscriptions/plans` | Public active plans |
| GET | `/subscriptions/current` | Current/latest restaurant subscription |
| POST | `/subscriptions/request` | Request a plan |
| GET | `/subscriptions/invoices` | List restaurant invoices |
| GET | `/subscriptions/invoices/:invoiceId` | Read a tenant-owned invoice |

A plan request creates a subscription record. A non-trial subscription starts as `past_due` until an administrator or a future verified billing workflow activates it. Trial plans are marked `trialing`. This release does not yet run recurring charges, automatic renewals, dunning, proration, or payment-provider subscription webhooks. Do not treat a subscription request as proof of payment.

Platform-issued invoices are stored as structured invoice records. PDF rendering, automated email delivery, invoice payment collection and credit-note workflows are follow-up work.

## Restaurant finance

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/finance/summary?from=YYYY-MM-DD&to=YYYY-MM-DD` | Completed-order sales, successful payment collections and recorded expenses |
| GET | `/finance/entries` | List manual ledger entries |
| POST | `/finance/entries` | Record expense, income, adjustment or refund entry |
| GET | `/finance/audit-logs` | Tenant audit entries |

The summary separates completed-order sales, successful payment collections and expense entries. These are different measures and should not be added together as if they were one balance. The current ledger accepts manual entries; it is not yet a double-entry accounting ledger and does not automatically post every payment/refund to accounting accounts. Reconcile against payment-provider statements before financial close.

## Tax configuration

Tax rules can be managed at `/api/v1/tax`:

- `GET /tax`
- `POST /tax`
- `PATCH /tax/:id`
- `DELETE /tax/:id`

Rules include rate, inclusive/exclusive calculation mode, application scope and optional branch assignments. This phase stores configuration; it does not yet automatically calculate and apply all rules during checkout or issue tax-compliant fiscal invoices. Tax requirements vary by jurisdiction and should be reviewed by a qualified local tax professional before production use.

## Delivery zones

Delivery zones are branch-specific and support named service areas, delivery fee, minimum order and estimated delivery time:

- `GET /delivery/zones`
- `POST /delivery/zones`
- `PATCH /delivery/zones/:id`
- `DELETE /delivery/zones/:id`

This release stores delivery-zone configuration. Automatic address-to-zone matching, geocoding, courier assignment, dispatch tracking and proof of delivery are not included yet.

## Support tickets

Restaurant endpoints:

- `POST /support`
- `GET /support/mine`
- `POST /support/:id/replies`

Platform endpoints:

- `GET /support/platform`
- `PATCH /support/platform/:id`

Support tickets are tenant-scoped for restaurant users. Platform replies and status changes are attributed to the platform administrator and audited.

## Permissions to add to restaurant roles

Add only the permissions appropriate for each role:

- `subscription.view`, `subscription.manage`
- `finance.view`, `finance.manage`, `reports.view`
- `tax.view`, `tax.manage`
- `delivery.view`, `delivery.manage`
- `audit.view`
- `support.create`

Owners/system administrators with the existing wildcard permission can access these modules. Custom roles should receive explicit permissions.

## Production rollout checklist

1. Provision the platform administrator using the one-time script; do not expose administrator creation publicly.
2. Use a distinct strong JWT secret and HTTPS in production.
3. Restrict platform-administrator access at the network/identity layer (VPN or trusted IP policy where feasible), enable MFA in a future identity iteration, and monitor platform audit events.
4. Configure subscription plans and test tenant status transitions in a staging database.
5. Define the accounting posting rules before relying on finance reports for statutory books.
6. Have local tax rules reviewed and implement checkout tax calculation before collecting tax in production.
7. Implement provider-backed recurring billing and invoice payment reconciliation before selling paid SaaS subscriptions automatically.
8. Back up MongoDB and test restore procedures before production migration.

## Known limitations in this release

- SaaS recurring billing is a subscription-record foundation, not an automated recurring payment engine.
- Subscription requests do not collect money or activate paid plans automatically.
- Finance entries are a simple operational ledger, not double-entry accounting.
- Tax rules are configurable but not yet wired into every order/checkout total.
- Delivery zones are configurable but do not yet perform geospatial matching or dispatch.
- Platform metrics are operational aggregates; production analytics should be further tuned with indexes, date windows and background aggregation for large tenants.
- Platform audit logs cover platform administrator actions and selected financial actions; extend audit coverage to all sensitive tenant mutations before production compliance sign-off.
