# EatOne project instructions

## Product and design authorities

Read `PRODUCT.md` before making product, content, workflow, or UI decisions. Read `DESIGN.md` and `.impeccable/design.json` before adding or materially changing a user-facing surface.

Treat the implementation as evidence and these files as maintained project authorities. When an approved improvement changes durable product truth, audience, capabilities, constraints, brand commitments, tokens, breakpoints, reusable components, interaction patterns, or design rules, update the corresponding authority in the same change:

- `PRODUCT.md` for durable product facts and operating constraints.
- `DESIGN.md` for the portable visual system and normative tokens.
- `.impeccable/design.json` for token metadata, motion, shadows, breakpoints, component previews, and narrative extensions.

Do not update the design documents for a one-off layout exception unless it becomes a reusable pattern. Do not document an aspirational token or component before it exists in the shipped interface. Preserve verified business facts and never invent product, health, nutrition, customer, licence, legal, delivery, or payment claims.

After a material UI change, verify the affected desktop and mobile surfaces, keyboard focus, reduced motion, overflow, contrast, and relevant commerce journey. Regenerate the sidecar whenever `DESIGN.md` is regenerated.
