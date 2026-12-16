import { randomUUID } from "node:crypto";
import { initDB, transaction, closeDB } from "./db.mjs";
import {
  archivedSlugs,
  catalogProducts,
  commonProductDefaults,
} from "./catalog-data.mjs";

try {
  await initDB();
  const syncFields = [
    "name",
    "description",
    "category",
    "genre",
    "price",
    "mrp",
    "weight",
    "variants",
    "image",
    "images",
    "ingredients",
    "allergens",
    "benefits",
    "status",
    "featured",
  ];
  const allFields = [
    "slug",
    "stock",
    "nutrition",
    "shelf_life",
    "storage",
    ...syncFields,
  ];
  const summary = await transaction(async (q) => {
    let added = 0;
    let updated = 0;
    let archived = 0;
    for (const item of catalogProducts) {
      const p = {
        ...commonProductDefaults,
        ...item,
        mrp: item.mrp || item.price,
        variants: JSON.stringify(item.variants || []),
        images: JSON.stringify(item.images || (item.image ? [item.image] : [])),
      };
      const [existing] = await q("SELECT id FROM products WHERE slug=?", [
        p.slug,
      ]);
      if (existing) {
        await q(
          `UPDATE products SET ${syncFields.map((f) => `${f}=?`).join(",")} WHERE id=?`,
          [...syncFields.map((f) => p[f]), existing.id],
        );
        updated++;
      } else {
        await q(
          `INSERT INTO products(id,${allFields.join(",")},created_at) VALUES(${Array(
            allFields.length + 2,
          )
            .fill("?")
            .join(",")})`,
          [
            randomUUID(),
            ...allFields.map((f) => p[f]),
            new Date().toISOString(),
          ],
        );
        added++;
      }
    }
    for (const slug of archivedSlugs) {
      const [existing] = await q(
        "SELECT id, status FROM products WHERE slug=?",
        [slug],
      );
      if (existing && existing.status !== "archived") {
        await q("UPDATE products SET status='archived', featured=? WHERE id=?", [
          0,
          existing.id,
        ]);
        archived++;
      }
    }
    return { added, updated, archived };
  });
  console.log(
    `Catalog sync complete: added ${summary.added}, updated ${summary.updated}, archived ${summary.archived}.`,
  );
} finally {
  await closeDB();
}
