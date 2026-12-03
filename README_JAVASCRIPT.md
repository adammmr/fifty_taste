# Fifty Taste API – JavaScript Edition

This is the JavaScript (CommonJS) edition of the complete recovered project. It does not require TypeScript, `tsx`, or a compilation/type-check step. It retains the same API routes, schemas, middleware, integrations and documentation as the TypeScript edition.

## Requirements
- Node.js 20+
- MongoDB replica set or MongoDB Atlas (transactions are used by parts of the API)
- Optional Redis
- SMTP credentials for email
- Paystack test/live credentials for payment workflows

## Setup
1. Copy `.env.example` to `.env` and fill in the required values.
2. Install dependencies: `npm install`
3. Start development: `npm run dev`
4. Run tests: `npm test`
5. Build deployment copy: `npm run build`
6. Start production: `npm start`

## Utilities
- `npm run platform:admin:create`
- `npm run email:check`
- `npm run billing:maintain`

The billing maintenance command should be scheduled hourly by the host's scheduler. It reconciles trial/period/invoice statuses; it does not perform a recurring Paystack charge.

See `README.md`, `docs/`, and `docs/PHASE8_COMMERCIAL_READINESS.md` for the complete configuration and API reference.
