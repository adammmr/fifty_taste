# Demo accounts — single restaurant

Run `npm run seed:demo` only against a development or staging database after setting `MONGODB_URI` and `DEMO_SEED_PASSWORD`. The seeder provisions one restaurant (configured by `RESTAURANT_SLUG`), one demo branch, owner/manager/staff roles and a customer profile. It does not create a platform administrator or subscription.

| Account | Default email | Access |
|---|---|---|
| Restaurant owner | `owner@tastegarden.test` | Full restaurant administration |
| Restaurant manager | `manager@tastegarden.test` | Daily operations |
| Restaurant staff | `staff@tastegarden.test` | Front-of-house and kitchen operations |
| Customer | `customer@tastegarden.test` | Customer ordering, profile and order history |

The password for newly created accounts is the value of `DEMO_SEED_PASSWORD`. Existing passwords are deliberately preserved when the seeder is rerun.

Staff sign in at `/login.html`; customers use `/customer-login.html` or create an account from the storefront. The restaurant slug is injected from `RESTAURANT_SLUG`, so customers do not need a restaurant query parameter.
