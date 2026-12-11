# Jersey Ops

A custom jersey order and production management platform built with Next.js, React, Tailwind CSS, Prisma, PostgreSQL, and Auth.js.

The customer, staff, and admin portals include a light/dark theme selector. The choice is saved in browser storage and follows the operating-system preference until changed.

## Feature highlights

- Manage multiple customer orders, itemized quotes, currencies, and player rosters with CSV import.
- Share design conversations, mockup revisions, and customer approval in one place.
- Track all seven production stages, assign staff, and follow due dates and notifications.
- Enforce verified 50% deposits before printing and full payment before fulfillment.
- Review payment receipts and manage Zelle, Venmo, GCash, and Maya instructions.
- Coordinate pickup or delivery, with separate customer, staff, and admin workspaces.

## Screenshots

### Homepage

![Jersey Ops homepage with jersey preview, production status, and feature highlights](docs/screenshots/homepage.png)

### Production workflow

![How It Works page intro to the seven-stage production journey](docs/screenshots/how-it-works.png)

## Windows 11 setup

1. Install Node.js LTS, npm, Git, and VS Code.
2. Open this folder in VS Code.
3. Copy `.env.example` to `.env`.
4. Set `DATABASE_URL` to a direct PostgreSQL connection string, `DATABASE_URL_POOLED` to a pooled connection string, and `AUTH_SECRET` to a long random value. For local PostgreSQL, the same URL can be used for both.
5. Install dependencies:
   ```powershell
   npm install
   ```
6. Generate the Prisma client and apply the database migrations:
   ```powershell
   npx prisma generate
   npx prisma migrate dev
   ```
7. Optionally bootstrap a super administrator:
   Set `ADMIN_BOOTSTRAP_NAME`, `ADMIN_BOOTSTRAP_EMAIL`, and `ADMIN_BOOTSTRAP_PASSWORD` in `.env`.
   Use a password of at least 12 characters, then run:
   ```powershell
   npm run prisma:seed
   ```
8. Start the application:
   ```powershell
   npm run dev
   ```

Open `http://localhost:3000`.

## Accounts and roles

Public registration creates `CUSTOMER` accounts. `SUPER_ADMIN` and `ADMIN` accounts are created through the secure bootstrap seed or database administration. There are no hardcoded production credentials.

- `/customer` - customer dashboard
- `/staff` - assigned production staff task queue
- `/admin` - administrator and super-administrator dashboard
- `/admin/staff` - create staff accounts and assign departments
- `/dashboard` - role-based redirect

## Phase 1 status

Phase 1 includes project initialization, Prisma/PostgreSQL configuration, role definitions, secure password registration, Auth.js credentials sessions, role-aware route protection, an administrator bootstrap seed, and responsive customer/admin/staff dashboard foundations.

## Orders, quotes, and rosters

- Each customer can create multiple orders. Each order has its own design conversation, production workflow, quote, roster, payments, and fulfillment request.
- Administrators create itemized quotes in the order conversation, select a three-letter currency, and may enter tax or delivery as manual line items. Customers must approve a quote before submitting payment.
- Customers can maintain a player roster manually or import a CSV with `playerName`, `jerseyNumber`, and `size` columns. Imports are limited to 500 players; jersey numbers must be unique.
- Customers can edit the roster until quote approval. After approval, contact the admin to request roster changes.

## Payment proof and fulfillment

- Customers submit a receipt (PNG, JPEG, or PDF, up to 8 MB) for the quote-derived 50% deposit and remaining balance. An admin reviews each receipt; approval is recorded in the workflow payment audit trail.
- Receipt files are stored locally under the private, git-ignored `storage/payment-proofs` directory during development. Vercel deployments use a private Vercel Blob store and serve files only to the order's customer and administrators.
- Customers can request pickup or delivery and provide a delivery address and preferred date. Admins schedule and update fulfillment status; the balance must be verified before scheduling or delivery/pickup proceeds.

## Production assignments and notifications

- Administrators create staff accounts at `/admin/staff`, select a production department, and assign stages and due dates from an order conversation.
- Staff see their assigned tasks, due dates, and overdue indicators at `/staff`, and can update the status of stages assigned to them.
- In-app notifications cover new orders/messages, quotes, mockups, payment reviews, production updates, fulfillment, assignments, and upcoming/overdue task dates. Email notifications are not configured.

## Jersey design chat and mockup review

- Customers open `/customer/messages` to describe their team jersey and communicate with the design team.
- Administrators review conversations at `/admin/messages`, reply, and upload PNG, JPEG, or PDF mockups (12 MB maximum).
- Mockup files are stored locally under the private, git-ignored `storage/mockups` directory during development. Vercel deployments use private Blob storage and an authenticated, ownership-checked endpoint.
- Customers can approve a mockup or request changes. An approved mockup is locked; revisions require the customer to request changes first.
- The conversation refreshes every five seconds while open.

## Production workflow

- The customer dashboard displays seven production stages and refreshes the status from the server every five seconds.
- Administrators update stage status from the corresponding conversation detail page.
- Printing is locked until the quote is customer-approved, the mockup is customer-approved, and an administrator verifies the 50% deposit.
- Packaging / Delivery is locked until Quality Check is completed and the administrator records the verified remaining balance.
- Payments use external providers and are never processed automatically by Jersey Ops. Administrators must verify receipt after confirming funds.

## Third-party payment options

- Administrators manage customer payment methods at `/admin/payments` and can add multiple Zelle, Venmo, GCash, or Maya options.
- Each option can include a secure HTTPS payment link, a PNG/JPEG QR image (5 MB maximum), or both. QR images are stored privately and served only to signed-in customers and administrators.
- Customer dashboards refresh the available options every five seconds. Customers are directed to the selected provider, but payments are not processed or automatically verified by Jersey Ops; administrators must confirm receipt manually.

## Development

```powershell
npm run lint
npm run build
```

## Vercel demo deployment

The production database is PostgreSQL. Vercel builds run `prisma migrate deploy` before building the app. Existing local SQLite data is not automatically transferred; create a fresh database for the demo and use synthetic data only.

1. Import this GitHub repository into Vercel.
2. Add the **Prisma Postgres** integration on its Free plan. It supplies `DATABASE_URL` (direct, used for migrations) and `DATABASE_URL_POOLED` (pooled, used by the app). The Free plan requires no credit card, is capped at $0, and includes 200,000 operations and 2 GB; queries stop at the free limit rather than incurring overage billing.
3. Create a **private** Vercel Blob store and connect it to the project’s Production and Preview environments. Vercel manages the Blob credentials through OIDC. Hobby Blob usage is free within its included limits; if the limits are exceeded, Blob access is paused until the next usage period rather than billed.
4. Add these Vercel environment variables:
   - `AUTH_SECRET`: generate a strong random secret (for example, `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`).
   - `AUTH_TRUST_HOST`: `true`.
   - `DEMO_MODE`: `true` to display the synthetic-data notice and disable data-changing requests.
   - `ADMIN_BOOTSTRAP_NAME`, `ADMIN_BOOTSTRAP_EMAIL`, and `ADMIN_BOOTSTRAP_PASSWORD`: one-time super-admin bootstrap credentials. Keep these out of the repository.
5. After setting the bootstrap variables, run `npx vercel env run -e production -- npm run prisma:seed` from the linked project directory to initialize departments, settings, and the super-admin account. The seed also creates a synthetic sample-customer account (`sample.customer@jerseyops.local` / `SampleCustomer2026!`); do not use that account for real customer data.
6. Redeploy after environment changes. Confirm the production deployment is using the intended database region and the private Blob store.

This deployment is for a synthetic-data demo only. Keep `DEMO_MODE=true`. Privacy/terms, verified email, retention/deletion, and access-request workflows have not been implemented; do not enter real customer information or payment receipts.
