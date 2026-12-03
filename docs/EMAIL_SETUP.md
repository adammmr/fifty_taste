# SMTP email setup

The API uses Nodemailer and SMTP. It currently sends three transactional email types:

- Email verification after restaurant-owner registration.
- Password recovery links.
- Staff invitations.

## Environment variables

Copy the following values into `.env` and replace the examples:

```env
FRONTEND_URL=https://your-frontend.example
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-mailbox@gmail.com
SMTP_PASSWORD=your-provider-app-password
SMTP_FROM_NAME=Fifty Taste
SMTP_FROM_EMAIL=your-mailbox@gmail.com
```

For SMTP port 587, use `SMTP_SECURE=false` (STARTTLS is negotiated by Nodemailer). For port 465, use `SMTP_SECURE=true`. Your provider may require an app-specific password or SMTP credential; do not use a personal mailbox password if the provider requires app passwords.

## Verify the connection

```bash
npm run email:check
```

This checks SMTP authentication without sending an email. The application logs a warning and continues if SMTP is not configured. If a configured SMTP server rejects a send, the API logs the delivery failure and does not expose the token in its response.

## Frontend routes expected by email links

The frontend should implement these routes and submit the token to the API:

- `/verify-email?token=...` → `POST /api/v1/auth/verify-email` with `{ "token": "..." }`
- `/reset-password?token=...` → `POST /api/v1/auth/reset-password` with `{ "token": "...", "password": "..." }`
- `/accept-invitation?token=...` → user signs in with the invited email, then `POST /api/v1/memberships/invitations/accept` with `{ "token": "..." }` and their bearer token.

## Security

- Tokens are generated from cryptographically secure random bytes.
- Only SHA-256 token hashes are stored in MongoDB.
- Verification and reset tokens expire and are single-use.
- Password reset invalidates all active refresh sessions for the user.
- Staff invitations are bound to the invited email and tenant, expire after seven days and can be revoked by issuing a replacement invitation.
- Always use HTTPS in production and keep SMTP credentials in a secret manager.
