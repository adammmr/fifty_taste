# Phase 6 — Customer experience, promotions and reservations

Phase 6 adds customer accounts scoped to a restaurant, persistent carts, customer checkout, order history, customer payment handoff, loyalty balances, promotions and table reservations.

## Customer authentication

All paths below are prefixed with `/api/v1/customer-portal`.

- `POST /:slug/register` — create a customer account for a restaurant. The account uses the shared User identity and creates a tenant-scoped CustomerProfile. An email verification message is sent when SMTP is configured.
- `POST /:slug/login` — authenticate a customer for a restaurant and return a short-lived access token.
- Customer endpoints require `Authorization: Bearer <accessToken>`.
- `GET /me`, `PATCH /me` — customer profile.
- `GET /addresses`, `POST /addresses`, `PATCH /addresses/:addressId`, `DELETE /addresses/:addressId` — saved delivery addresses.

Customer access tokens carry the tenant and customer profile IDs. Customer routes verify that the profile belongs to the authenticated user and tenant. A customer token is not a staff membership token and cannot be used to access tenant administration routes.

The customer uses the existing `/api/v1/auth/verify-email` and `/api/v1/auth/forgot-password` / `/reset-password` flows. Online checkout honours `tenant.settings.requireEmailVerification`.

## Cart and checkout

- `GET /cart` — retrieve the customer's saved cart.
- `PUT /cart` — replace cart contents and select a branch.
- `POST /cart/promo` — validate and attach a promotion code.
- `DELETE /cart` — clear the cart.
- `POST /checkout` — server-price cart lines, validate modifiers, calculate eligible promotion discount, create an unpaid order, clear the cart and emit order events.
- `GET /orders`, `GET /orders/:orderId` — customer-owned order history and details.
- `POST /orders/:orderId/payments/initialize` — initialize Paystack checkout for an order owned by the customer.
- `POST /payments/verify/:reference` — verify the Paystack reference against the provider before marking the order paid.

Never trust client-supplied prices or totals. The API reads product prices and modifier prices from the menu. Delivery and tax charges are currently zero by default; configure a future pricing policy before enabling delivery fee or tax collection in production. Customer checkout currently supports takeaway and delivery; dine-in ordering remains a staff/POS flow.

## Promotions

Staff endpoints are prefixed with `/api/v1/promotions` and require a tenant staff access token plus permissions:

- `GET /` — `promotions.view`
- `POST /` — `promotions.manage`
- `PATCH /:promotionId` — `promotions.manage`
- `DELETE /:promotionId` — soft-deactivate; `promotions.manage`

Promotion types are `percentage` and `fixed`. Optional constraints include minimum order, maximum discount, total usage limit, per-customer usage limit, active dates and eligible branch IDs. Codes are normalized to uppercase.

## Loyalty

- `GET /api/v1/customer-portal/loyalty` — return current tier, points, lifetime spend and order count.
- When a customer-linked order is completed through the normal order status endpoint, the default earning rule credits 1 point per NGN 100 spent. The order has a `loyaltyCredited` guard to avoid duplicate crediting on repeat requests.

Restaurant managers can configure a reward catalogue under `/api/v1/loyalty/rewards` using `loyalty.view` and `loyalty.manage`. Customers browse `/api/v1/customer-portal/loyalty/rewards`, redeem through `POST /loyalty/rewards/:rewardId/redeem`, and view `/loyalty/redemptions`. A redemption deducts points and issues a unique customer-bound promotion code with a 30-day expiry. The code is restricted to the customer who redeemed it and can be applied during checkout. Reward stock is decremented when a limited-quantity reward is redeemed.

Point reversals for refunded orders and configurable earning rates/tier thresholds remain follow-on policy work; currently the default earning rate is fixed at 1 point per NGN 100 of completed order spend.

## Reservations

Customer endpoints:

- `POST /api/v1/customer-portal/reservations` — request a reservation.
- `GET /api/v1/customer-portal/reservations` — list own reservations.
- `PATCH /api/v1/customer-portal/reservations/:reservationId/cancel` — cancel a requested or confirmed reservation.

Staff endpoints under `/api/v1/reservations`:

- `GET /` — `reservations.view`, optional branch/status/date filters.
- `PATCH /:reservationId/status` — `reservations.manage`; allowed progression is requested → confirmed → seated → completed, with cancellation/rejection where appropriate.

Reservations are requests, not guaranteed table allocations. This version does not yet enforce table capacity or prevent overlapping reservations; staff confirmation remains required.

## Operational notes

- Customer registration and order checkout are rate-limited at the application edge only where explicitly configured; deploy an API gateway/WAF and tune rate limits for public traffic.
- Use HTTPS in production, configure strict `CORS_ORIGINS`, set real SMTP credentials and Paystack live credentials only after testing.
- The existing Paystack webhook remains the authoritative asynchronous notification path. The customer verification endpoint also verifies directly with Paystack.
- Configure the Paystack webhook URL to `/api/v1/payments/webhook`.
- Run migrations/index creation and test on a MongoDB replica set/Atlas deployment before production.

## Customer real-time updates

Customer access tokens can also authenticate Socket.IO connections. Customer sockets are joined only to `tenant:<tenantId>:customer:<customerId>` and are not joined to tenant-wide or branch-wide staff rooms. They receive their own `order:updated` and `payment:updated` events. Staff continue to receive tenant/branch events.

Customer order placement and staff status changes send email notifications when SMTP is configured. Customer sockets receive their own order/payment events. Email delivery failures are logged and do not roll back the order or payment.
