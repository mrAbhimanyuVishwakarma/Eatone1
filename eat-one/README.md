# EatOne

Production-ready foundation for the **EatOne** snack storefront and its protected admin dashboard.

The application includes a responsive React storefront, ten high-resolution catalog products, customer accounts, wishlist and ordering flows, public order tracking, coupons, product administration, MongoDB Atlas persistence, sales insights, private uploads, manual UPI verification for launch, and a Razorpay integration retained for later growth.

## Links and contact

| Item         | Details                                                                       |
| ------------ | ----------------------------------------------------------------------------- |
| Live website | [https://eatone.store/](https://eatone.store/)                                         |
| Admin        | [https://eatone.store/admin](https://eatone.store/admin)                               |
| Instagram    | [@eat.one1](https://www.instagram.com/eat.one1/)                              |
| WhatsApp     | [+91 861 840 1072](https://wa.me/918618401072)                                |
| Email        | [eatonebusiness@gmail.com](mailto:eatonebusiness@gmail.com)                   |

## Project documentation

| Document | Purpose |
| --- | --- |
| [Account Transfer Guide](docs/ACCOUNT_TRANSFER_GUIDE.md) | Future transfer of GitHub, Vercel, Atlas, Vercel Blob, Razorpay, domain, secrets, and operations |

## Current production status

| Service                           | State          | Notes                                                                    |
| --------------------------------- | -------------- | ------------------------------------------------------------------------ |
| Vercel website and API            | Running        | Production deployment is live                                            |
| MongoDB Atlas                     | Running        | Free production resource connected through Vercel Marketplace             |
| Product catalog                   | Running        | Ten products with 1254×1254 images                                       |
| Customer and admin authentication | Running        | Server-managed sessions and role checks                                  |
| Product and payment-proof storage | Running        | Private Vercel Blob store in Mumbai                                      |
| Manual UPI checkout               | Ready in code  | Add the receiving UPI ID/QR in Admin settings before accepting orders     |

The admin dashboard displays these services using green, orange, and red status cards. Orange means configuration or attention is required; red means an error or incomplete live configuration.

## Features

### Storefront

- Responsive homepage, shop, category and occasion filters, search and sorting.
- Product pages with price, MRP, pack size, stock, ingredients, allergens, nutrition, storage and shelf life.
- Ten high-resolution EatOne catalog images plus the supplied customer-review highlight.
- Customer registration, sign-in, email OTP password reset, password changes and sign-out from the header, mobile menu, account sidebar and admin sidebar.
- Guest checkout with UPI proof and order history in the original browser. Order ID and delivery mobile number also work on the public tracking page.
- Wishlist, per-user database-backed shopping bag (cleared from the browser on sign-out), saved delivery address and order history.
- Server-calculated prices, shipping (computed once City, State and 6-digit PIN code are entered) and stock validation.
- Public order tracking, FAQ, contact, story, journal, newsletter, policies and official contact links.
- Server-validated coupons configured from the protected admin dashboard.

### Owner dashboard

- Protected `/admin` access; there is no public administrator registration.
- Add, edit, publish, draft, archive or delete products.
- Products used in historical orders are archived instead of permanently deleted.
- Upload product images, update stock and control homepage features.
- Manage orders, fulfilment status and tracking information.
- Edit business details, delivery fees, contact information and policies.
- View subscribers and product-level performance.
- Review 30-day views, units sold, product revenue, conversion indicators and sales trends.
- Receive cautious price-test, merchandising and restocking suggestions based on real store data.
- Monitor API, Atlas, image storage and payment status.

Test orders are excluded from paid revenue and sales recommendations.

## Technology

| Layer               | Technology                                            |
| ------------------- | ----------------------------------------------------- |
| Frontend            | React 19, Vite 7, Lucide icons                        |
| API                 | Express 5 running as a Vercel Function                |
| Production database | MongoDB Atlas                                          |
| Local database      | Node SQLite                                           |
| Image uploads       | Vercel Blob integration; bundled images remain static |
| Payments            | Manual UPI verification now; Razorpay available later |
| Hosting             | Vercel                                                |
| Tests               | Node test runner and Playwright Core                  |

## Project structure

```text
eat-one/
├── api/                    Vercel serverless entry point
├── docs/                   Operational and ownership documentation
├── public/                 Fonts, product photos and static assets
├── scripts/                Build orchestration
├── server/                 Express API, auth, database and catalog import
├── src/                    React storefront and admin dashboard
├── supabase/migrations/    Versioned production database schema
├── tests/                  API and browser journey tests
├── .env.example            Environment-variable template
├── vercel.json             Hosting and API rewrite configuration
└── README.md
```

## Local setup

Requirements:

- Node.js `22.13` or newer; Node 26 is currently tested.
- npm.

```powershell
git clone https://github.com/mrAbhimanyuVishwakarma/Eatone1.git
cd Eatone1\eat-one
npm ci
node server/local-setup.mjs
npm run admin
npm run seed:catalog
npm run dev
```

Open:

- Store: [http://localhost:3000](http://localhost:3000)
- Admin: [http://localhost:3000/admin](http://localhost:3000/admin)

`local-setup.mjs` creates or preserves an ignored `.env` file. Set a unique administrator email and a password of at least 12 characters before running `npm run admin`:

```dotenv
ADMIN_EMAIL=eatonebusiness@gmail.com
ADMIN_PASSWORD=replace-with-a-unique-long-password
```

Never commit `.env`, `.env.local`, database passwords, Razorpay secrets, recovery codes or administrator passwords.

## Environment variables

Copy [.env.example](.env.example) when configuring another environment.

| Variable                           | Purpose                                                   |
| ---------------------------------- | --------------------------------------------------------- |
| `NODE_ENV`                         | Use `production` only in the deployed environment         |
| `PORT`, `HOST`                     | Local/server bind configuration                           |
| `SITE_ORIGIN`                      | Exact public HTTPS origin used for mutation checks        |
| `MONGODB_URI`                      | MongoDB Atlas connection string (takes priority over `DATABASE_URL`) |
| `DATABASE_URL`                     | Pooled PostgreSQL connection; empty uses SQLite locally   |
| `DATABASE_SSL`                     | Enables encrypted PostgreSQL transport                    |
| `DATABASE_SSL_REJECT_UNAUTHORIZED` | Controls certificate-chain verification                   |
| `DATABASE_POOL_MAX`                | Per-instance database connection limit; use `1` on Vercel |
| `TRUST_PROXY_HOPS`                 | Trusted reverse-proxy count; Vercel uses `1`              |
| `PAYMENTS_MODE`                    | `upi_manual` (current), `disabled`, local `test`, or `razorpay` |
| `GMAIL_APP_PASSWORD`               | 16-character Gmail App Password for `eatonebusiness@gmail.com` OTP emails |
| `SMTP_USER`, `SMTP_PASS`           | Optional custom SMTP credentials for OTP emails           |
| `RESEND_API_KEY`, `EMAIL_FROM`     | Optional Resend API key and sender address for OTP emails |
| `RAZORPAY_KEY_ID`                  | Razorpay public merchant key ID                           |
| `RAZORPAY_KEY_SECRET`              | Razorpay server secret                                    |
| `RAZORPAY_WEBHOOK_SECRET`          | Independent webhook-signing secret                        |
| `BLOB_READ_WRITE_TOKEN`            | Durable Vercel Blob image uploads                         |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`    | Used only by `npm run admin` (defaults to `eatonebusiness@gmail.com`) |

Production refuses to start with SQLite, a non-HTTPS `SITE_ORIGIN`, or test payments.

## Database

Production uses MongoDB Atlas through the Vercel Marketplace integration. `MONGODB_URI` is injected into Vercel and must remain server-only. The application creates its required unique and expiry indexes at startup. Local development uses `data/eat-one.sqlite` unless `MONGODB_URI` or `DATABASE_URL` is supplied.

`npm run build` compiles the frontend without connecting to a database. Catalog setup is a separate, explicit `npm run seed:catalog` command, which reads `.env` and targets `DATABASE_URL` when configured or the local SQLite database otherwise. It inserts only missing catalog products in a transaction, preserving existing product IDs, owner edits, prices, stock, visibility and store settings. Review the selected database before seeding; update existing products through the admin dashboard.

## Product administration

1. Sign in at `/admin`.
2. Choose **Add a product**.
3. Enter verified product descriptions, ingredients, allergens, nutrition, price, stock, shelf life and storage instructions.
4. Upload JPG, PNG or WebP up to 5 MB.
5. Save as **Draft** or choose **Live** to publish.
6. Use **Feature this snack** for homepage promotion.

Avoid unverified medical, weight-loss, hair-growth or disease-treatment promises. Customer-facing nutrition and health information must match the current product label.

## Image storage

Bundled catalog images work without an external service. New images uploaded through the production admin dashboard require `BLOB_READ_WRITE_TOKEN` so they survive serverless restarts.

Until Vercel Blob is connected, the dashboard correctly reports image storage as orange. Do not rely on temporary serverless filesystem uploads in production.

## Payment setup

The current launch flow uses manual UPI verification:

```dotenv
PAYMENTS_MODE=upi_manual
```

In **Admin → Settings → UPI payment**, add the payee name, UPI ID, and QR image URL. A customer pays the exact order total, submits the UPI transaction/reference ID and a screenshot, and the order moves to **awaiting verification**. In **Admin → Orders**, open the screenshot and match the amount and transaction ID in the receiving UPI/bank account before selecting **Verify against UPI account**. Never accept a screenshot alone as proof.

Razorpay remains available for a later migration when order volume justifies automated confirmation.

### Razorpay (later)

Local test mode never moves funds:

```dotenv
PAYMENTS_MODE=test
```

Production configuration:

```dotenv
PAYMENTS_MODE=razorpay
RAZORPAY_KEY_ID=your_key_id
RAZORPAY_KEY_SECRET=your_key_secret
RAZORPAY_WEBHOOK_SECRET=your_independent_webhook_secret
```

Configure Razorpay automatic capture and register:

```text
https://eatone.store/api/payments/webhook
```

Subscribe it to `payment.captured` and use the same independent webhook secret in Vercel. Validate the complete flow with Razorpay test credentials before enabling live keys.

The server:

- Calculates totals from database prices.
- Reserves inventory transactionally.
- Uses checkout idempotency keys.
- Verifies amount, currency, provider order, payment status and signatures.
- Supports signed webhooks and payment reconciliation.

Pending payment orders retain their stock reservation. Automated expiry, automatic restocking, refunds, disputes and shipping-provider integration are not yet implemented.

Manual UPI verification is intentionally human-approved. Screenshots and user-entered transaction IDs are not treated as proof until an admin matches them against the receiving account.

## Vercel deployment

The Vercel project uses `eat-one/` as its Root Directory. Required production configuration currently includes:

```dotenv
NODE_ENV=production
SITE_ORIGIN=https://eatone.store
MONGODB_URI=mongodb+srv://...
TRUST_PROXY_HOPS=1
PAYMENTS_MODE=upi_manual
GMAIL_APP_PASSWORD=...
```

The connected private Vercel Blob store provides durable product and payment-proof uploads. Add Razorpay variables only when automated payments are activated later. Each push to `main` triggers a production deployment.

## Commands

| Command                           | Purpose                                              |
| --------------------------------- | ---------------------------------------------------- |
| `npm run dev`                     | Start the local storefront and API                   |
| `npm run admin`                   | Create or reset the configured administrator         |
| `npm run build`                   | Build the frontend without database writes           |
| `npm run seed:catalog`            | Add missing catalog products to the selected database |
| `npm start`                       | Start the application server                         |
| `npm test`                        | Run API, authorization, inventory and checkout tests |
| `node tests/browser-smoke.mjs`    | Run the browser smoke journey                        |
| `node tests/browser-purchase.mjs` | Run the browser purchase journey                     |
| `npm run test:browser`            | Run both isolated browser journeys against the build |
| `npm run verify`                  | Run API/catalog tests, build, and browser journeys    |

Browser tests use Playwright Core and an installed Chrome, Edge or Chromium. Set `CHROME_PATH` for a non-standard executable. They start and stop their own servers on ports 3100/3101 using temporary SQLite databases and test payments. Build first when running browser tests directly. Screenshots and tool reports are written to the ignored `test-results/` directory.

`npm run test:api` supports an opt-in cloud check with `EATONE_CLOUD_VERIFY=1`, `MONGODB_URI`, and `BLOB_READ_WRITE_TOKEN` supplied to the process. It creates a unique Atlas test database and uploads synthetic private proof images. It removes the test collections and images when it finishes. The test records simulate admin confirmation and neither initiate nor reconcile a UPI transfer.

## Security model

- Scrypt password hashing with unique salts.
- Random session tokens stored as hashes in the database.
- HttpOnly, SameSite cookies and Secure cookies in production.
- Customer/admin role enforcement on the server.
- Request-origin validation for mutations.
- Login, checkout and API rate limits.
- File size and image-signature checks.
- Helmet production security headers and content security policy.
- Server-side price, inventory and payment verification.
- Customer ownership checks for carts, addresses, wishlists and orders (signed-in carts are stored per user in the database and never left in browser storage after sign-out).
- 6-digit email OTP password reset (`scrypt`-hashed, 10-minute expiry, 5-attempt lockout, revokes all prior sessions on reset).

## Launch checklist

Before accepting real orders:

- [ ] Add the EatOne UPI ID and QR, then complete one controlled payment-verification test.
- [ ] Add and verify FSSAI, tax and legal business details.
- [ ] Confirm every label, ingredient, allergen, nutrition and shelf-life value.
- [ ] Finalize shipping, cancellation, return, refund, privacy and terms policies.
- [ ] Configure database backups and perform a restore drill.
- [ ] Define how pending payments, refunds, disputes and stock releases are reconciled.
- [ ] Test email, WhatsApp support and delivery operations.
- [ ] Load-test browsing and checkout with realistic concurrency before a large campaign.
- [ ] Replace the temporary Vercel address with the permanent business domain.

## Design and source evidence

The visual system is an original EatOne implementation informed by the warm, playful direction of Chak Now and the catalog hierarchy of Anand Sweets. It does not copy their code, logos or checkout implementation.

The storefront ships its high-resolution catalog assets in `public/images/`. Raw research captures and design references are kept locally outside the tracked application.

DM Sans and DM Serif Display are self-hosted under the SIL Open Font License.

## Ownership and maintenance

- Account-transfer procedure: [docs/ACCOUNT_TRANSFER_GUIDE.md](docs/ACCOUNT_TRANSFER_GUIDE.md)
- Production code: GitHub `main`
- Hosting: Vercel project `eatone1`
- Database: Vercel Marketplace MongoDB Atlas resource
- Primary contact: [eatonebusiness@gmail.com](mailto:eatonebusiness@gmail.com)

Keep infrastructure under an EatOne-controlled business email and enable two-factor authentication for GitHub, Vercel, MongoDB Atlas, Razorpay and the domain registrar.
