# Fifty Taste — JavaScript Backend (Single Restaurant)

Fifty Taste is configured as one restaurant's complete web system. The public app has no restaurant-workspace registration, tenant switching, platform administrator console, SaaS subscriptions or usage entitlements.

## Run

1. Copy `.env.example` to `.env`.
2. Set `MONGODB_URI`, strong `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET`, plus SMTP and Paystack credentials as required.
3. Set `PORT=7001`. Keep `RESTAURANT_SLUG=taste-garden-demo` if you are using the previously seeded Taste Garden record.
4. Run `npm install`.
5. Start with `npm run dev`.
6. Visit `http://localhost:7001/` for the public restaurant website, or `http://localhost:7001/login.html` for the staff workspace.

Public landing page: `http://localhost:7001/`
Menu: `http://localhost:7001/our-menu.html`
Online ordering: `http://localhost:7001/order-online.html`
Customer account: `http://localhost:7001/my-account.html`
Customer orders: `http://localhost:7001/my-orders.html`
Reservations: `http://localhost:7001/reservations.html`
Kitchen display: `http://localhost:7001/kitchen.html`
Health: `http://localhost:7001/health`
API docs: `http://localhost:7001/api/docs`

## Accounts

Use the existing seeded owner, manager and staff accounts. They are automatically bound to the restaurant identified by `RESTAURANT_SLUG`; no restaurant selection is required. Customer accounts use the customer portal. Existing passwords are unchanged. Staff accounts are invited by the restaurant owner/administrator.

## Database compatibility

For safety, the existing MongoDB collections retain internal `tenantId` fields. They are private record-scoping keys and are not exposed as a multi-restaurant product feature. The staff authentication middleware checks that the membership belongs to the one configured restaurant. Do not delete tenant or membership collections; that would break existing records and seeded logins.

Use MongoDB Atlas or a local replica set because transactional order and inventory operations require replica-set support.

## Seed demo accounts

In a non-production database, configure `DEMO_SEED_PASSWORD` and run `npm run seed:demo`. The script creates or updates the single configured restaurant, one demo branch, owner/manager/staff roles and a customer profile. Existing account passwords are not reset by rerunning the script.
