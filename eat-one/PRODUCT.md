# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

EatOne serves Indian customers shopping for premium, ingredient-forward snacks and laddoos on mobile or desktop. The primary job is to discover products, understand ingredients and practical product details, place an order, pay through the available checkout flow, and track fulfilment. A secondary protected audience is the EatOne owner and operations team, who maintain the catalog, inventory, orders, payments, policies, subscribers, and performance data.

## Product Purpose

The product is EatOne's direct-to-customer storefront and operating console. It combines a branded food-commerce experience with the practical workflows needed to publish products, reserve stock, accept orders, verify manual UPI payments, communicate fulfilment status, and learn from real sales data. Success means customers can confidently complete and track an order while the owner can operate the business without exposing private customer or payment evidence.

## Positioning

EatOne presents a small, curated catalog with a warm, personal food brand rather than a generic marketplace shell. Product communication is grounded in verified catalog and label evidence: ingredients, allergens, nutrition, pack size, storage, shelf life, price, stock, and fulfilment information are treated as operational facts, not decorative marketing claims.

## Operating Context

- Customers can check out and submit manual UPI evidence without an account. Their original browser can reopen the guest order. Order ID plus delivery phone also works for public tracking. Customer accounts remain available for wishlists, per-user database-backed shopping carts, saved delivery addresses, email OTP password resets, and account order history.
- Shipping charges are calculated at checkout only after the customer provides their delivery city, state, and 6-digit PIN code.
- The owner signs in through the non-public admin flow (`eatonebusiness@gmail.com` by default, with email OTP password reset) to manage products, stock, orders, payment verification, settings, policies, subscribers, and performance insights.
- Production runs on Vercel with MongoDB Atlas and private Vercel Blob storage. Local development uses the same Express/React application with an isolated SQLite database by default.
- The current launch payment method is manually verified UPI. A screenshot or customer-entered transaction ID is never proof by itself; the owner must reconcile it with the receiving account.

## Capabilities and Constraints

- React 19 and Vite provide the storefront and admin interface; Express 5 provides the API.
- Production data is stored in MongoDB Atlas. PostgreSQL compatibility and migrations remain in the repository, while local development defaults to SQLite.
- Catalog and payment-proof uploads are private where required; static catalog assets remain bundled.
- Server code owns price, coupon, shipping, inventory, authorization, payment-state, and order-state validation.
- Customer, admin, and public-tracking views expose different data. Do not broaden public order or payment data.
- Production must not run with test payments, SQLite, an insecure site origin, or temporary upload storage.
- Do not invent products, stock, ingredients, nutrition, reviews, health outcomes, licences, legal details, delivery promises, or payment success.
- FSSAI, tax, legal, policy, backup/restore, refund/dispute, and permanent-domain readiness depend on verified business inputs and operational sign-off.

## Brand Commitments

- Product and public brand name: EatOne / `eat.one1`.
- Canonical logo asset: `eat-one/public/images/eatone-logo.png`. Use this supplied artwork wherever the full brand logo is required; do not recreate it with live text or substitute a different wordmark.
- Official public channels currently used by the product: Instagram `@eat.one1`, WhatsApp `+91 861 840 1072`, and `eatonebusiness@gmail.com`.
- The tone is warm, clear, ingredient-aware, and cautious about health language. It may be playful in merchandising but must stay precise in checkout, payment, policy, and admin contexts.
- Self-hosted DM Serif Display and DM Sans are established identity assets. Current catalog photography and the supplied customer-review highlight are the visual evidence base.
- The visual system is an original EatOne expression informed by reference research; it must not copy another business's code, logo, or checkout implementation.

## Evidence on Hand

- Product and brand imagery: `eat-one/public/images/`.
- Current application and copy: `eat-one/src/`.
- Product catalog seed logic: `eat-one/server/import-eatone-products.mjs`.
- Design and implementation QA: `eat-one/design-qa.md` and `eat-one/tests/`.
- Research captures and findings: `research/`.
- Operating, deployment, and ownership facts: `eat-one/README.md` and `eat-one/docs/`.
- No verified FSSAI licence number is currently recorded in the repository; future work must not fabricate one.

## Product Principles

1. **Food truth before marketing flourish.** Product claims and operational details come from verified source material.
2. **The server is the commercial authority.** Prices, discounts, stock, access, and payment/order transitions are never trusted to the browser alone.
3. **Private by default.** Customer records and payment evidence are disclosed only to the authenticated role that needs them.
4. **A small catalog should feel considered.** Merchandising favors clarity, appetite, provenance, and useful product detail over marketplace density.
5. **Operational honesty is part of the experience.** Unconfigured, pending, test, and unverified states must be visible and accurately named.

## Accessibility & Inclusion

The interface supports keyboard focus visibility, semantic controls, responsive mobile use, reduced-motion preferences, and legible functional copy. Future work must preserve these behaviors and avoid encoding status by color alone.
