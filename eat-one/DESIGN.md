---
name: EatOne
description: A warm botanical food-commerce system balancing editorial appetite with operational clarity.
colors:
  botanical-green: "#304b32"
  botanical-text: "#304532"
  olive-action: "#81934f"
  olive-focus: "#778d47"
  warm-cream: "#fcf9f1"
  porcelain: "#fffdf7"
  muted-leaf: "#59624f"
  soft-line: "#dce0ce"
  pale-sage: "#e8edda"
  meadow: "#e3eacb"
  sun-yellow: "#f5df8b"
  soft-peach: "#f2dfcc"
typography:
  display:
    fontFamily: "DM Serif Display, Georgia, serif"
    fontSize: "clamp(38px, 4.5vw, 64px)"
    fontWeight: 400
    lineHeight: 1.08
    letterSpacing: "-0.023em"
  hero:
    fontFamily: "DM Serif Display, Georgia, serif"
    fontSize: "clamp(58px, 5.9vw, 88px)"
    fontWeight: 400
    lineHeight: 0.99
    letterSpacing: "-0.04em"
  title:
    fontFamily: "DM Serif Display, Georgia, serif"
    fontSize: "25px"
    fontWeight: 400
    lineHeight: 1.1
  body:
    fontFamily: "DM Sans, Arial, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.8
  label:
    fontFamily: "DM Sans, Arial, sans-serif"
    fontSize: "11px"
    fontWeight: 600
    lineHeight: 1.6
    letterSpacing: "0.16em"
rounded:
  xs: "3px"
  sm: "4px"
  md: "6px"
  lg: "8px"
  pill: "999px"
  circle: "50%"
spacing:
  xs: "8px"
  sm: "12px"
  md: "16px"
  lg: "24px"
  xl: "32px"
  section-mobile: "45px 22px"
  section-desktop: "78px 7%"
components:
  button-primary:
    backgroundColor: "{colors.botanical-green}"
    textColor: "{colors.porcelain}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    padding: "16px 24px"
    height: "48px"
  button-primary-hover:
    backgroundColor: "#49613a"
    textColor: "#ffffff"
    rounded: "{rounded.sm}"
    padding: "16px 24px"
  button-outline:
    backgroundColor: "transparent"
    textColor: "{colors.botanical-green}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    padding: "12px 17px"
    height: "44px"
  input:
    backgroundColor: "{colors.porcelain}"
    textColor: "{colors.botanical-text}"
    rounded: "{rounded.sm}"
    padding: "12px 13px"
  card:
    backgroundColor: "{colors.porcelain}"
    textColor: "{colors.botanical-text}"
    rounded: "{rounded.lg}"
    padding: "24px"
---

# Design System: EatOne

## Overview

**Creative North Star: "The Botanical Pantry"**

EatOne feels like a carefully arranged pantry photographed in soft daylight: warm rather than stark, ingredient-led rather than clinical, and composed without becoming precious. Editorial serif headlines create appetite and personality, while compact sans-serif labels keep commerce, account, checkout, and admin tasks precise.

The public storefront may use playful circular crops, orbit lines, lightly rotated seals, botanical greens, and sun-warmed accents. Operational surfaces reuse the same type and palette with flatter, denser structures. Decoration must step back wherever a customer is entering an address, paying, tracking an order, or where an owner is reconciling inventory and money.

**Key Characteristics:**

- Warm cream canvas with deep botanical green as the stable anchor.
- Food photography is the visual lead; ornament frames it rather than competing with it.
- The supplied EatOne logo is the canonical brand signature; preserve its artwork, proportions, colors, laddoo letterform, and tagline.
- Expressive serif display type paired with compact, highly legible sans-serif utility text.
- Soft geometry: small practical corners on controls and generous circles on food-led moments.
- Quiet borders and restrained shadows keep the experience tactile without looking like a generic card grid.
- Mobile layouts preserve hierarchy and tap clarity, using horizontal scroll only for deliberate browse rows.

## Colors

The palette moves from pantry cream through herbaceous greens, with small doses of peach and yellow that recall ingredients and packaging.

### Primary

- **Botanical Green:** The main brand anchor for navigation bars, primary actions, strong text, selected controls, and high-confidence states.
- **Olive Action:** A lighter interactive accent for hover cues, links, selected icons, and supporting marks.

### Secondary

- **Sun Yellow:** A rare, cheerful highlight for seals and small merchandising moments.
- **Soft Peach:** A category and editorial surface accent; it should not become a global page background.

### Neutral

- **Warm Cream:** The principal page canvas.
- **Porcelain:** Inputs, cards, drawers, and surfaces that need slight separation from the canvas.
- **Muted Leaf:** Supporting copy and metadata; the darker accessibility-adjusted value is normative.
- **Soft Line:** Dividers, quiet borders, table rules, and control outlines.
- **Pale Sage / Meadow:** Section fields, image wells, empty states, and botanical tonal layers.

**The Green Anchor Rule.** Every screen should retain a clear botanical-green anchor, but large green fills are reserved for primary action, announcements, and selected state.

**The Accent Ration Rule.** Yellow and peach are seasoning, not structure; do not use both as competing calls to action on one screen.

## Typography

**Display Font:** DM Serif Display (with Georgia and serif fallbacks)  
**Body Font:** DM Sans (with Arial and sans-serif fallbacks)

**Character:** The serif is generous, edible, and editorial; the sans serif is quiet and operational. Their contrast lets the same system move from persuasive storefront storytelling to dense admin work without changing identity.

### Hierarchy

- **Hero:** DM Serif Display at a fluid oversized scale, tightly tracked and nearly solid line height. Use only for the homepage's defining statement.
- **Display:** DM Serif Display at the responsive page-heading scale. Use for page banners and major section statements.
- **Title:** DM Serif Display around the product/card title scale. Use for product names, panel headings, and editorial card titles.
- **Body:** DM Sans at the established compact reading scale with generous leading. Keep long policy and help text near 70 characters per line.
- **Label:** DM Sans, semibold, compact, and widely tracked. Use uppercase sparingly for eyebrows, metadata, badges, and system labels; never for paragraphs.

**The Two-Voice Rule.** Serif names the thing and creates appetite; sans serif explains, prices, filters, validates, and operates it.

**The Legibility Floor Rule.** Functional copy, navigation, status, and form guidance must remain at least 11px in the shipped CSS and must pass contrast checks; decorative microtype may never carry essential meaning alone.

## Layout

Public sections use a centered canvas capped near 1600px with approximately 7% desktop gutters and 78px vertical section rhythm. The principal desktop grids are two-column storytelling layouts and three-column catalog/category layouts. Product detail, authentication, checkout, and admin screens favor balanced two-column task layouts until the available width no longer supports them.

At 800px, dense dashboard and review grids reduce their column count. At 640px, primary content stacks, page gutters contract to roughly 22–25px, the header becomes a menu, product cards remain a compact two-column grid, and complex forms become single-column. Category discovery intentionally becomes a horizontal, scroll-snapped row; the document itself must never overflow horizontally.

Spacing follows an 8px-biased rhythm with practical 12px, 16px, 24px, and 32px intervals. Use larger gaps to separate concepts, not to make individual controls feel detached. Task screens prioritize scanable grouping and preserve labels close to their fields.

**The Browse-versus-Task Rule.** Editorial browse surfaces may be spacious and asymmetric; checkout, account, tracking, payment, and admin surfaces must be linear, predictable, and easy to scan.

## Elevation & Depth

The system is flat by default. Depth comes first from tonal layering, borders, image wells, overlap, and circular crops. Shadows appear only where a surface genuinely floats: navigation dropdowns, the cart drawer, hero food imagery, review highlights, toasts, and hover feedback.

### Shadow Vocabulary

- **Quiet Float:** A low-opacity green-black shadow for dropdowns and ingredient tags; it separates without turning surfaces gray.
- **Editorial Lift:** A broader, soft green shadow for hero imagery and the review highlight.
- **Overlay:** A translucent deep green scrim behind drawers and modal task surfaces.

**The Flat-by-Default Rule.** A border or tonal shift should solve separation before a shadow is introduced.

## Shapes

Controls and operational containers use restrained 3–8px corners. Pills belong to filters, statuses, ingredient tags, and other short categorical objects. Circles are a brand signature for food crops, icon buttons, status dots, seals, and empty-state illustrations. Large story imagery may use an arched top, but arbitrary blob shapes are outside the system.

**The Meaningful Circle Rule.** Circles frame ingredients, products, compact actions, or status; they are not generic decoration scattered across empty space.

## Components

### Buttons

- **Shape:** Compact softened rectangle with a 4px radius and a 44–48px minimum target height.
- **Primary:** Botanical green with porcelain text, compact semibold sans-serif type, and balanced horizontal padding.
- **Hover / Focus:** Hover shifts to a lighter forest green and lifts by 2px. Keyboard focus uses a 2px olive ring with a 4px offset.
- **Secondary / Ghost:** A green outline for secondary actions; text links use a fine olive underline and remain visually quieter than filled actions.

### Chips

- **Style:** Fully rounded, compact sans-serif labels with a soft-line border.
- **State:** Unselected chips remain on the canvas; selected chips fill botanical green with white text. Status pills may use semantic color but must include a text label.

### Cards / Containers

- **Corner Style:** 6–8px for content panels and category cards; 4px for compact product/image wells on mobile.
- **Background:** Porcelain, pale sage, meadow, peach, or muted yellow according to semantic grouping.
- **Shadow Strategy:** Flat at rest. Editorial highlights may receive the documented soft lift.
- **Border:** One-pixel soft-line border where the background alone does not establish separation.
- **Internal Padding:** Usually 17–25px for operational cards and 24–40px for editorial cards.

### Inputs / Fields

- **Style:** Porcelain fill, soft-line border, 4px radius, and compact DM Sans text.
- **Focus:** A visible 2px olive outline with offset; focus must not rely on border color alone.
- **Error / Disabled:** Errors wrap safely and remain adjacent to the field. Disabled controls retain their label and use reduced opacity without becoming unreadable.

### Navigation

Desktop navigation is light and compact beneath a dark announcement bar, with the supplied EatOne logo as the dominant brand element. Never rebuild the logo from live text. Active and hover states use olive. Mobile navigation becomes a full-width, bordered disclosure below the header; actions remain icon-led with accessible names and adequate targets.

### Product Card

Product photography sits in a quiet tonal square with restrained rounding. Category and stock metadata stays small but legible, the product name uses the serif voice, and price plus add-to-bag action form the final scan line. Hover zoom is subtle and disabled when reduced motion is requested.

**The Complete Food Rule.** Editorial food images preserve the full supplied composition. Journal and story imagery use square or naturally proportional frames with `object-fit: contain`; forced zoom and arbitrary top/bottom cropping are not part of the system. Tight crops remain acceptable only for clearly compact thumbnails where the product itself stays identifiable.

### Easy Order Panel

The homepage hero may pair its editorial message with a live catalog selector. It shows only published, in-stock products and their current weight and price, exposes explicit minus/quantity/plus controls, and updates the real bag rather than maintaining a parallel mock order. The summary uses tabular numerals, names every selected product, and hands off to the standard checkout where delivery and shipping are calculated.

### Status and Service Health

Admin health cards pair an icon, written status, and explanation. Green, orange, and red communicate healthy, attention, and error states, but color never stands alone. Dense tables may scroll within their own container rather than forcing page-level overflow.

## Do's and Don'ts

### Do:

- **Do** let real food imagery carry the emotional weight of storefront screens.
- **Do** preserve the serif/sans division between expressive naming and operational explanation.
- **Do** use cream, porcelain, sage, borders, and spacing before adding a shadow.
- **Do** preserve visible focus, reduced-motion behavior, readable functional text, and non-color status labels.
- **Do** make checkout, UPI verification, order tracking, and admin states literal and unambiguous.
- **Do** verify customer-facing product and legal content against current business evidence.
- **Do** use `eat-one/public/images/eatone-logo.png` for the full brand signature and preserve its aspect ratio.

### Don't:

- **Don't** introduce cold white/blue SaaS styling, neon gradients, glass panels, or generic dashboard aesthetics.
- **Don't** turn every section into an elevated rounded card or every label into a pill.
- **Don't** add decorative circles, stickers, or handwritten notes to dense operational screens.
- **Don't** use unverified health, nutrition, customer, licence, delivery, or payment claims as design copy.
- **Don't** reduce essential text below the established legibility floor or remove keyboard focus treatment.
- **Don't** copy the visual identity, logo, code, or checkout patterns of the research references.
- **Don't** recolor, re-typeset, crop, stretch, or separate elements of the supplied EatOne logo.
