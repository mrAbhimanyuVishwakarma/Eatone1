import { randomUUID } from "node:crypto";
import { initDB, transaction, closeDB } from "./db.mjs";
import { catalogProducts, commonProductDefaults } from "./catalog-data.mjs";

try {
  await initDB();
  const fields = [
    "name",
    "slug",
    "description",
    "category",
    "genre",
    "price",
    "mrp",
    "weight",
    "variants",
    "stock",
    "image",
    "ingredients",
    "allergens",
    "nutrition",
    "benefits",
    "shelf_life",
    "storage",
    "status",
    "featured",
    "badge",
    "pieces",
    "highlights",
    "images",
  ];
  const inserted = await transaction(async (q) => {
    let count = 0;
    for (const item of catalogProducts) {
      const p = {
        ...commonProductDefaults,
        ...item,
        mrp: item.mrp || item.price,
        variants: JSON.stringify(item.variants || []),
        images: JSON.stringify(item.images || (item.image ? [item.image] : [])),
      };
      // Existing rows belong to the owner: preserve prices, stock and visibility.
      const rows = await q(
        `INSERT INTO products(id,${fields.join(",")},created_at) VALUES(${Array(
          fields.length + 2,
        )
          .fill("?")
          .join(",")}) ON CONFLICT(slug) DO NOTHING RETURNING id`,
        [randomUUID(), ...fields.map((f) => p[f]), new Date().toISOString()],
      );
      count += rows.length;
    }
    return count;
  });
  console.log(
    `Catalog: added ${inserted} products; preserved ${catalogProducts.length - inserted} existing products and store settings.`,
  );
} finally {
  await closeDB();
}
