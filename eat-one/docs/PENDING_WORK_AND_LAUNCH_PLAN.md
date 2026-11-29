# EatOne — Pending Work and Production Launch Plan

Last audited: 3 November 2026  
Production website: <https://eatone1.vercel.app/>  
Production admin: <https://eatone1.vercel.app/admin>

## Purpose

The storefront, product catalogue, customer account area, wishlist, bag, order flow, owner dashboard, PostgreSQL persistence, product analytics, and service-status cards are implemented. Ten products and the supplied review image are visible on the live website.

This document records everything that is still required before EatOne should accept real payments or be advertised widely. A task is not complete merely because code exists; the external account must be configured and the stated verification evidence must be recorded.

## Safety rule

Keep `PAYMENTS_MODE=disabled` in production until every **Launch blocker** below is completed and a controlled live-order test has passed. Never put passwords, OTPs, recovery codes, database URLs, API secrets, webhook secrets, or bank credentials in this document, Git, screenshots, or chat.

## Current audited status

| Area | Current state | Meaning |
| --- | --- | --- |
| Vercel storefront and API | Green | Live and responding at the temporary Vercel domain. |
| Supabase PostgreSQL | Green | Production database is connected in the Mumbai region. |
| Product catalogue | Green | Ten products are visible with bundled high-resolution images. |
| Product and order administration | Green | Role-protected CRUD, order fulfilment, insights, and settings exist. |
| Customer authentication | Partial | Custom email/password authentication works; Google, email verification, password recovery, and MFA do not yet exist. |
| Production administrator | Partial | The placeholder account must be replaced by the owner account and a recovery process must be established. |
| Vercel Blob | Orange | Bundled images work; future admin uploads are not durably stored yet. |
| Razorpay | Orange | Integration code exists, but checkout is intentionally disabled until merchant setup and validation are complete. |
| Transactional email | Not configured | No verified sender, production SMTP, password-reset email, or order email workflow. |
| Compliance and policies | Not approved | FSSAI, tax/invoice details, product claims, labels, and policies require owner/professional sign-off. |
| Backups and monitoring | Partial | The platform is observable through the dashboard, but restore drills and production alerting are not complete. |
| Shipping operations | Manual | Admin tracking entry exists; courier booking and tracking synchronization are not automated. |

## Priority order

### Launch blockers — complete before accepting real orders

- [ ] Production owner/admin account created and placeholder retired.
- [ ] FSSAI, legal entity, tax, invoice, address, and product-label information approved.
- [ ] Ingredients, allergens, nutrition, shelf life, storage, and every health-related claim verified.
- [ ] Shipping, cancellation, returns, refunds, privacy, and terms approved and published.
- [ ] Razorpay KYC, production credentials, signed webhook, payment, refund, settlement, and reconciliation tested.
- [ ] Vercel Blob connected and a production admin upload verified.
- [ ] Pending-payment expiry and stock-release procedure implemented or formally documented for manual operation.
- [ ] Database backup created and restoration tested in an isolated environment.
- [ ] Controlled end-to-end live order completed and reconciled.

### High priority — complete before public advertising

- [ ] Migrate customer login to Supabase Auth.
- [ ] Make Google and email the primary customer sign-in methods.
- [ ] Add email verification, forgot-password, password reset, and safe account linking.
- [ ] Add administrator recovery and MFA.
- [ ] Configure transactional email and send order lifecycle emails.
- [ ] Add uptime/error alerts, dependency monitoring, and an incident contact.
- [ ] Run realistic load, browser, mobile, accessibility, and security checks.
- [ ] Purchase and connect a permanent domain.

### Later improvements — do not block a controlled launch

- [ ] Courier API integration and customer tracking page synchronization.
- [ ] Automated refund/dispute tooling in the owner dashboard.
- [ ] Marketing analytics and consent configuration.
- [ ] Search Console, sitemap/robots review, and structured product data.
- [ ] Automated low-stock and failed-payment notifications.
- [ ] Scheduled dependency and security scanning.

---

## 1. Replace the placeholder production administrator

**Owner action**

The app currently creates administrators from `ADMIN_EMAIL` and `ADMIN_PASSWORD` using `npm run admin`. Public registration always creates a customer and cannot create an administrator.

**Owner action**

1. Choose the permanent owner email; the current business choice is `eatonebusiness@gmail.com`.
2. Create a unique password of at least 16 characters in a password manager.
3. Do not email, commit, screenshot, or paste the password into documentation.

**Developer action**

1. Connect the one-time admin command to the production `DATABASE_URL` securely.
2. Set `ADMIN_EMAIL=eatonebusiness@gmail.com` and the one-time password only in the local protected environment.
3. Run `npm run admin` once against production.
4. Remove the secret variables after the account is created.
5. Sign in at `/admin` and confirm products, orders, subscribers, insights, settings, and service status load.
6. After the owner confirms access, invalidate the placeholder account and all of its sessions.
7. Record the recovery owner and recovery procedure without recording any secret.

**Proof of completion**

- Owner can sign in to production.
- A customer account receives HTTP 403 from an admin API.
- Placeholder account cannot sign in.
- Existing products and orders remain unchanged.

## 3. Migrate authentication to Supabase Auth

Current authentication is application-managed email/password with seven-day database sessions. Supabase is currently used as PostgreSQL, not as the identity provider.

Target state:

- Google is the most prominent customer sign-in option.
- Email/password is the primary alternative.
- Email ownership is verified.
- Forgot-password and reset-password flows work.
- Administrator authorization is stored in a server-controlled role table or trusted claim, never editable user metadata.
- Existing customers, orders, wishlists, and addresses remain attached to the correct account.

**Owner action**

1. Confirm the permanent domain and support email.
2. Create or select the EatOne Google Cloud project under the business account.
3. Configure the Google OAuth consent screen with the approved business name, domain, privacy policy, and terms URLs.
4. Add the Supabase callback URL shown in Supabase’s Google provider settings.
5. Provide confirmation that the OAuth client ID and secret are stored in Supabase; do not put the secret in this document.

**Developer action**

1. Design and migrate the identity mapping before enabling Google publicly.
2. Add Supabase Auth clients and secure server-side token verification.
3. Add Google and email/password controls to the login page.
4. Add email confirmation, forgot-password, reset-password, resend, sign-out-all-sessions, and expired-link screens.
5. Link identities only after verified email ownership; prevent duplicate customer profiles.
6. Map existing user IDs to new Auth identities without breaking order ownership.
7. Protect `/api/admin/*` with a server-controlled administrator role.
8. Add CAPTCHA/rate-limit protection to signup and recovery flows.
9. Test new signup, existing account migration, Google login, password reset, account linking, logout, expired sessions, and role denial.
10. Remove the legacy password/session implementation only after migration validation and rollback preparation.

**Proof of completion**

- Google and verified-email sign-in work on production.
- Password reset arrives at a non-team email and completes successfully.
- Existing customers see their original orders and wishlist.
- A customer cannot grant themselves administrator access.
- Administrator recovery and MFA have been tested.

Official references: [Supabase Google sign-in](https://supabase.com/docs/guides/auth/social-sign-in/auth-google), [password authentication](https://supabase.com/docs/guides/auth/passwords), and [custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp).

## 4. Configure transactional email

Supabase’s built-in mail sender is for testing, not normal production delivery. Order emails also need a transactional email provider.

**Owner action**

1. Approve a sending domain, ideally `auth.<permanent-domain>` for authentication and a separate subdomain for order/marketing email.
2. Choose a provider such as Resend, AWS SES, Postmark, SendGrid, ZeptoMail, or Brevo.
3. Approve sender names and addresses such as `EatOne <no-reply@...>` and `support@...`.
4. Add the provider’s DNS records for SPF, DKIM, and DMARC.

**Developer action**

1. Connect SMTP to Supabase Auth.
2. Configure allowed production redirect URLs.
3. Create branded verification, reset, and security-notification templates.
4. Add order-created, payment-confirmed, packed, shipped, delivered, cancelled, and refunded templates.
5. Add delivery failure logging without storing sensitive content in logs.
6. Separate transactional consent from marketing consent and provide unsubscribe handling for marketing.

**Proof of completion**

- Messages reach Gmail and another external provider without landing in spam during the test.
- Verification and reset links return to the correct permanent domain.
- Order emails contain the correct totals and no payment-card data.

## 5. Connect Vercel Blob

**Owner action**

1. Sign in to the Vercel team that owns `eatone1`.
2. Open the project, then **Storage**.
3. Create or connect a Blob store intended for public product images.
4. Confirm it is connected to Production, Preview, and Development only where intended.

**Developer action**

1. Verify that Vercel created `BLOB_READ_WRITE_TOKEN`; never copy it into Git.
2. Redeploy production.
3. Sign in at `/admin` and upload a JPG, PNG, and WebP within the 5 MB limit.
4. Publish a temporary test product and verify the image URL remains valid after a redeploy.
5. Delete or archive the test product and remove unused test blobs.
6. Confirm the dashboard storage card changes from orange to green.
7. Establish a deletion and backup policy for replaced product images.

**Proof of completion**

- Blob URL survives a redeployment and loads for a signed-out visitor.
- Invalid and oversized uploads are rejected.
- Service card is green.

Official reference: [Vercel Blob documentation](https://vercel.com/docs/vercel-blob).

## 6. Activate Razorpay safely

**Owner action**

1. Create or use the Razorpay account owned by the correct legal entity.
2. Complete KYC and verify business details, PAN/GST information where applicable, settlement bank account, website, policies, contact information, and product category.
3. Enable two-factor authentication and add only authorized team members.
4. Confirm the account can generate test and live API keys.

**Developer action — test mode first**

1. Store the test key ID and secret in Vercel environment variables; never in source control.
2. Generate a separate high-entropy webhook secret.
3. Register `/api/payments/webhook` and subscribe to `payment.captured`.
4. Confirm automatic capture is configured as intended.
5. Test successful payment, abandoned checkout, failed payment, retry, duplicate callback, delayed webhook, invalid signature, reconciliation, and refund from the Razorpay dashboard.
6. Verify amount, currency, order ID, payment status, signatures, inventory, and idempotency.

**Developer action — controlled live mode**

1. Add live credentials to Production only.
2. Keep `PAYMENTS_MODE=disabled` until the deployment containing all live variables is ready.
3. Set `PAYMENTS_MODE=razorpay`, redeploy, and place one small owner-controlled order.
4. Confirm the website order, Razorpay payment, webhook, settlement report, inventory, invoice, and owner dashboard agree.
5. Perform a controlled refund and confirm the customer communication and accounting record.
6. Re-disable checkout immediately if any value differs.

**Proof of completion**

- Signed webhook changes a pending order to paid exactly once.
- Invalid webhook signatures are rejected.
- Controlled refund and settlement are confirmed by the owner.
- Razorpay service card is green.

Official references: [Razorpay webhooks](https://razorpay.com/docs/webhooks/), [payments](https://razorpay.com/docs/payments/), and [refunds](https://razorpay.com/docs/payments/refunds/).

## 7. Implement payment expiry, stock release, refunds, and disputes

Current pending Razorpay orders reserve stock. Automated expiry/restocking, dashboard refunds, and dispute workflows are not implemented.

**Owner decisions required**

1. How long should unpaid stock remain reserved?
2. Can the owner extend a reservation?
3. Who may issue full or partial refunds?
4. What evidence is required for a damaged or incorrect item?
5. How are chargebacks and disputed deliveries recorded?

**Developer action**

1. Add explicit order states for expired, cancelled, refund-pending, partially-refunded, refunded, and disputed.
2. Add an idempotent scheduled expiry job that releases stock once.
3. Add webhook handling/reconciliation for the approved Razorpay events.
4. Add a protected refund operation with audit fields and permission checks.
5. Add an operations queue for orders needing manual reconciliation.
6. Ensure fulfilment cannot begin for unpaid or disputed orders.

**Proof of completion**

- An expired order restores stock exactly once.
- Replayed webhooks cannot duplicate stock or refunds.
- The owner can trace every status change and provider identifier.

## 8. Complete food, business, tax, and invoice compliance

This is an owner/legal/compliance task, not a design decision. Obtain professional advice for the applicable entity and location.

**Owner action**

1. Confirm the legal entity name, entity type, registered address, billing address, return address, PAN, GST registration/status, bank/settlement name, and invoice requirements.
2. Confirm the correct FSSAI registration/licence type and e-commerce/manufacturing/marketing activities with FoSCoS or a qualified professional.
3. Supply the valid 14-digit FSSAI number, licence holder, premises, categories, and validity date.
4. Ensure the FSSAI number appears where legally required, including appropriate website/product/invoice surfaces.
5. Confirm HSN and GST treatment for every product with an accountant.
6. Approve invoice numbering, place of supply, taxes, shipping tax treatment, and credit-note/refund handling.

**Product verification for every SKU**

1. Match the website against the final physical label.
2. Confirm product name, net quantity, MRP, selling price, ingredients in correct order, allergens/cross-contact, nutrition and basis, serving size, veg mark, batch/date declarations, shelf life, storage, manufacturer/packer/marketer, customer-care details, and FSSAI details.
3. Provide substantiation and approval for every benefit or health-related statement.
4. Remove or rewrite unsubstantiated disease, PCOD, weight-loss, dieting, hair-growth, beauty, or medical claims.
5. Confirm sufficient remaining shelf life at dispatch/delivery and a batch-recall procedure.

**Proof of completion**

- Signed product-information sheet for all ten current products.
- Professional approval or written owner acceptance for FSSAI, tax, invoices, and claims.
- Website values match physical labels and invoices.

Official references: [FoSCoS](https://foscos.fssai.gov.in/), [FSSAI labelling and display](https://www.fssai.gov.in/cms/food-safety-and-standards-regulations.php), and the [FSSAI e-commerce advisory](https://www.fssai.gov.in/upload/advisories/2024/12/674efa161d756Adobe%20Scan%203%20Dec%202024.pdf).

## 9. Finalize policies and customer operations

The current policy text is provisional and must not be treated as legal approval.

**Owner action**

1. Approve serviceable locations, dispatch days, delivery estimates, shipping fee, free-shipping threshold, failed-delivery handling, and courier responsibility.
2. Approve cancellation cut-off, perishable-food return rules, damaged/incorrect-item evidence, refund method, refund timing, and non-returnable situations.
3. Approve privacy data categories, purposes, processors, retention, deletion/contact process, children’s-data position, marketing consent, and cookies/analytics.
4. Approve terms covering eligibility, product information, stock, pricing errors, payments, fulfilment, risk, liability, prohibited use, governing law, and contact details.
5. Define support hours and escalation contacts for payment, delivery, food-safety, privacy, and legal complaints.

**Developer action**

1. Replace provisional settings through the admin dashboard.
2. Show policy versions/dates and preserve the version accepted at checkout where required.
3. Add the approved business/FSSAI/invoice details.
4. Test all policy and contact links on mobile and desktop.

**Proof of completion**

- Owner-approved final policy text is live and dated.
- Checkout links to the exact live policies.
- Support can answer a test cancellation, damage, refund, privacy, and delivery case.

## 10. Configure the permanent domain

**Owner action**

1. Purchase the domain in the business-controlled registrar account.
2. Enable registrar MFA, auto-renewal, renewal contact, and domain lock.
3. Decide the canonical host, for example `www.example.in` or the apex domain.

**Developer action**

1. Add the domain to Vercel and apply the required DNS records.
2. Confirm HTTPS and one canonical redirect.
3. Update `SITE_ORIGIN`, website settings, Supabase Auth site/redirect URLs, Google OAuth origins/callbacks, Razorpay webhook, email links, allowed origins, sitemap, canonical metadata, and Search Console.
4. Redeploy and test login, admin, checkout, webhook, images, policies, and shared product links.
5. Keep the Vercel URL as a controlled redirect/technical fallback, not the customer-facing brand URL.

**Proof of completion**

- HTTPS, canonical redirects, authentication callbacks, and webhooks work on the permanent domain.

## 11. Add order emails and shipping operations

**Owner action**

1. Choose manual shipping or a courier aggregator/provider.
2. Confirm pickup address, packaging, serviceable pincodes, weight/dimension rules, insurance, COD decision, return-to-origin handling, and tracking support.
3. Approve customer email and WhatsApp wording.

**Developer action**

1. Send transactional order emails after verified state changes, not only frontend events.
2. Add courier booking/tracking integration if selected.
3. Keep manual courier/tracking entry as a fallback.
4. Add delivery exception and return-to-origin handling.
5. Avoid sending promotional WhatsApp/email without the required consent.

**Proof of completion**

- A test order produces correct confirmation, dispatch, tracking, delivery, and exception communications.

## 12. Backups and disaster recovery

**Owner action**

1. Choose recovery targets: maximum acceptable data loss and maximum acceptable downtime.
2. Approve encrypted backup storage and who may restore it.

**Developer action**

1. Document Supabase plan backup capabilities and retention.
2. Create a database export before payment launch.
3. Back up uploaded product images or verify an export procedure.
4. Restore into an isolated non-production project.
5. Verify users, products, orders, settings, stock, sessions/identity mappings, and images.
6. Record date, duration, operator, issues, and next drill date.
7. Never test restoration by overwriting production.

**Proof of completion**

- A dated restore-drill record with row-count checks and owner sign-off.

Official reference: [Supabase backups](https://supabase.com/docs/guides/platform/backups).

## 13. Monitoring, logs, and incident response

The dashboard status cards are useful but do not notify anyone when the owner is offline.

**Owner action**

1. Choose the primary and backup incident contacts.
2. Approve alert channels and support hours.
3. Define which incidents require checkout shutdown.

**Developer action**

1. Add external uptime checks for storefront, API, and checkout readiness.
2. Add server error reporting with release/deployment context.
3. Alert on webhook failures, database errors/latency, login abuse, upload errors, low stock, and payment reconciliation problems.
4. Redact secrets and sensitive personal/payment information from logs.
5. Write an incident runbook for database outage, payment mismatch, leaked secret, compromised admin, bad deployment, and unsafe product recall.
6. Test alerts and rollback.

**Proof of completion**

- A forced safe test error reaches the correct contact and the runbook is usable.

## 14. Load, security, accessibility, and release testing

**Developer action**

1. Run `npm ci`, `npm test`, and `npm run build` from a clean checkout.
2. Run browser journeys for customer signup/login, Google login, password reset, wishlist, checkout, retry, payment, orders, admin CRUD, upload, fulfilment, and logout.
3. Test current Chrome, Edge, Firefox, and mobile Safari/Chrome at common viewport sizes.
4. Perform keyboard-only, focus, label, contrast, zoom, reduced-motion, and screen-reader smoke checks.
5. Load-test read traffic and checkout safely against an isolated environment with realistic concurrency; do not stress payment production endpoints.
6. Review dependencies, headers, rate limits, authorization, upload validation, origin checks, secret exposure, and database access.
7. Confirm no customer/admin data appears in static assets, source maps, client logs, or analytics.
8. Run a final release checklist after every infrastructure change.

**Proof of completion**

- Dated test report with commands, results, screenshots where useful, known limitations, and owner acceptance.

## 15. Ownership, billing, and account governance

**Owner action**

1. Put GitHub, Vercel, Supabase, Razorpay, domain, email, monitoring, and courier accounts under business control.
2. Enable MFA and save recovery codes in the approved password manager/offline recovery location.
3. Add at least one trusted backup owner where the service permits it.
4. Add business billing details, spending alerts, renewal dates, and account-recovery contacts.
5. Review team access quarterly and remove former collaborators promptly.

Use [ACCOUNT_TRANSFER_GUIDE.md](ACCOUNT_TRANSFER_GUIDE.md) for future transfer steps.

## Final go-live gate

The owner and developer should complete this together:

- [ ] Legal, FSSAI, tax, invoice, product, and policy information live and verified.
- [ ] Owner admin account and recovery/MFA tested; placeholder retired.
- [ ] Blob upload survives redeployment.
- [ ] Google/email auth, verification, and password recovery work.
- [ ] SMTP and order emails work.
- [ ] Razorpay payment, webhook, reconciliation, refund, and settlement pass.
- [ ] Expired/failed payments release stock correctly.
- [ ] Backup restoration passes.
- [ ] Monitoring alerts reach the owner.
- [ ] Shipping/support process passes a rehearsal.
- [ ] Build, API, browser, accessibility, security, and load checks pass.
- [ ] Permanent domain and all callbacks/webhooks are correct.
- [ ] Controlled live order is delivered and financially reconciled.
- [ ] Owner gives written approval to keep `PAYMENTS_MODE=razorpay`.

## Completion record

| Item | Completed by | Date | Evidence/location | Owner approved |
| --- | --- | --- | --- | --- |
| Production administrator |  |  |  |  |
| Authentication and recovery |  |  |  |  |
| Transactional email |  |  |  |  |
| Vercel Blob |  |  |  |  |
| Razorpay |  |  |  |  |
| Payment lifecycle |  |  |  |  |
| Compliance and product data |  |  |  |  |
| Policies |  |  |  |  |
| Domain |  |  |  |  |
| Shipping and communications |  |  |  |  |
| Backup/restore |  |  |  |  |
| Monitoring |  |  |  |  |
| Release testing |  |  |  |  |
| Controlled live order |  |  |  |  |

