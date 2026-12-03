# Fifty Taste frontend integration

The `public/` directory contains the connected admin workspace. The Express API serves it from the same origin as the API, so the normal development URL is `http://localhost:7001/`.

## Start

1. Configure `.env` (MongoDB replica set/Atlas is required for transactional flows).
2. Set `WEB_ORIGINS=http://localhost:7001,http://127.0.0.1:7001` and `FRONTEND_URL=http://localhost:7001`.
3. Run `npm install` once, then `npm run dev`.
4. Open `http://localhost:7001/login.html`.
5. Create the restaurant owner/workspace at `register.html`, or sign in with an existing owner/staff account.

The registration page creates the owner account, restaurant tenant and first branch. Existing owner accounts without a branch are prompted to create one at first sign-in. Staff accounts must have an active membership and branch assignment.

## Connected modules

- Authentication: registration, login, tenant-context selection, refresh, logout and password recovery request.
- Workspace: tenant settings and branch selection.
- Menu: categories and products, create/edit/archive, availability and featured flags.
- Orders: server-calculated order totals, create, list, status changes, payment status and order details.
- Kitchen: API queue, kitchen transitions and Socket.IO live refresh events.
- Payments: server-side payment ledger, Paystack initialization handoff and manual cash/transfer receipt marking.
- Customers: tenant customer profiles created by customer portal registration, searchable and exportable.
- Staff: roles, membership directory, invitations and membership suspension/reactivation.
- Promotions: create, list and deactivate discount promotions.
- Reports: summaries calculated from persisted order data (not the former demo figures).

## Important behaviour and limitations

- The browser no longer seeds demo orders or menu records. A newly registered restaurant starts with empty live records.
- Customer profiles are created when a customer registers through the restaurant customer portal; the admin add-customer form explains this rather than creating an incomplete user record.
- Completing an order requires it to be marked paid. The manual payment action is for cash/bank-transfer receipts that staff have independently confirmed; it is not Paystack verification.
- Paystack checkout requires `PAYSTACK_SECRET_KEY`, a valid customer email and callback URL. Payment status becomes paid only after server-side verification or a verified webhook.
- Email verification, password recovery and staff invitation delivery require SMTP configuration.
- The reports page uses saved order data; some secondary descriptive copy in the original visual template remains illustrative until a dedicated analytics API is added.
- The API's existing customer portal endpoints are available under `/api/v1/customer-portal`; the uploaded admin suite did not contain the customer-facing storefront pages.
- API and UI are connected through the JavaScript API edition. The TypeScript edition contains the same static-hosting integration and frontend assets if you choose to run that edition instead.

## API docs

`http://localhost:7001/api/docs`


New and existing tenants without a subscription receive an automatically provisioned 14-day Starter Trial entitlement on API startup. The trial includes one branch, five staff memberships and 500 monthly orders.
