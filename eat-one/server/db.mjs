import { DatabaseSync } from "node:sqlite";
import pg from "pg";
import fs from "node:fs";
import path from "node:path";
import {
  initMongo,
  mongoQuery,
  mongoTransaction,
  closeMongo,
} from "./mongo-db.mjs";
const schema = `
CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, name TEXT NOT NULL, password TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'customer', created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS products (id TEXT PRIMARY KEY, name TEXT NOT NULL, slug TEXT UNIQUE NOT NULL, description TEXT NOT NULL, category TEXT NOT NULL, genre TEXT NOT NULL, price INTEGER NOT NULL CHECK(price>0), mrp INTEGER NOT NULL, weight TEXT NOT NULL, variants TEXT NOT NULL DEFAULT '[]', stock INTEGER NOT NULL CHECK(stock>=0), image TEXT NOT NULL, images TEXT NOT NULL DEFAULT '[]', ingredients TEXT NOT NULL, allergens TEXT NOT NULL, nutrition TEXT NOT NULL, benefits TEXT NOT NULL, shelf_life TEXT NOT NULL, storage TEXT NOT NULL, status TEXT NOT NULL, featured INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS wishlist (user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE, PRIMARY KEY(user_id,product_id));
CREATE TABLE IF NOT EXISTS orders (id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), items TEXT NOT NULL, address TEXT NOT NULL, total INTEGER NOT NULL, shipping INTEGER NOT NULL, coupon_code TEXT NOT NULL DEFAULT '', discount INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL, payment_status TEXT NOT NULL, payment_mode TEXT NOT NULL, provider_order_id TEXT UNIQUE, payment_id TEXT UNIQUE, idempotency_key TEXT UNIQUE NOT NULL, tracking TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS addresses (user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, address TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS carts (user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, items TEXT NOT NULL DEFAULT '[]', updated_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS password_resets (email TEXT PRIMARY KEY, otp_hash TEXT NOT NULL, expires_at TEXT NOT NULL, attempts INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS settings (id TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS subscribers (email TEXT PRIMARY KEY, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS product_views (id TEXT PRIMARY KEY, product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE, viewed_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id);
CREATE INDEX IF NOT EXISTS idx_products_status ON products(status);
CREATE INDEX IF NOT EXISTS idx_sessions_expiry ON sessions(expires_at);
CREATE INDEX IF NOT EXISTS idx_product_views_product_date ON product_views(product_id,viewed_at);
`;
export const mongo = !!process.env.MONGODB_URI;
export const postgres = !mongo && !!process.env.DATABASE_URL;
let pool, sqlite;
if (mongo) {
  // The Vercel Marketplace Atlas integration supplies MONGODB_URI.
} else if (postgres) {
  const ssl =
    process.env.DATABASE_SSL === "false"
      ? false
      : {
          rejectUnauthorized:
            process.env.DATABASE_SSL_REJECT_UNAUTHORIZED !== "false",
        };
  const configuredMax = Number.parseInt(
    process.env.DATABASE_POOL_MAX || "",
    10,
  );
  const max =
    Number.isFinite(configuredMax) && configuredMax > 0
      ? configuredMax
      : process.env.VERCEL
        ? 1
        : 10;
  pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max, ssl });
  pool.on("error", (err) => console.error("Postgres pool error:", err));
} else {
  const file = process.env.SQLITE_PATH || "data/eat-one.sqlite";
  fs.mkdirSync(path.dirname(file), { recursive: true });
  sqlite = new DatabaseSync(file);
  sqlite.exec(
    "PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;",
  );
}
function adapter(client) {
  return async (sql, params = []) => {
    if (postgres) {
      let i = 0;
      return (
        await client.query(
          sql.replace(/\?/g, () => `$${++i}`),
          params,
        )
      ).rows;
    }
    const s = sqlite.prepare(sql);
    if (/^\s*(SELECT|WITH)/i.test(sql) || /RETURNING/i.test(sql))
      return s.all(...params);
    s.run(...params);
    return [];
  };
}
const rawQuery = adapter(pool);
let queue = Promise.resolve();
async function exclusive(fn) {
  const prev = queue;
  let release;
  queue = new Promise((r) => (release = r));
  await prev;
  try {
    return await fn();
  } finally {
    release();
  }
}
export async function query(sql, params = []) {
  if (mongo) return mongoQuery(sql, params);
  return postgres
    ? rawQuery(sql, params)
    : exclusive(() => rawQuery(sql, params));
}
export async function transaction(fn) {
  if (mongo) return mongoTransaction(fn);
  if (postgres) {
    const c = await pool.connect();
    try {
      await c.query("BEGIN");
      const result = await fn(adapter(c));
      await c.query("COMMIT");
      return result;
    } catch (e) {
      await c.query("ROLLBACK");
      throw e;
    } finally {
      c.release();
    }
  }
  return exclusive(async () => {
    let began = false;
    try {
      sqlite.exec("BEGIN IMMEDIATE");
      began = true;
      const result = await fn(rawQuery);
      sqlite.exec("COMMIT");
      return result;
    } catch (e) {
      if (began) {
        try { sqlite.exec("ROLLBACK"); } catch {}
      }
      throw e;
    }
  });
}
export async function initDB() {
  if (mongo) await initMongo();
  else if (postgres) {
    await pool.query(schema);
    await pool.query(`
      ALTER TABLE products
        ADD COLUMN IF NOT EXISTS variants TEXT NOT NULL DEFAULT '[]',
        ADD COLUMN IF NOT EXISTS badge TEXT NOT NULL DEFAULT '',
        ADD COLUMN IF NOT EXISTS pieces TEXT NOT NULL DEFAULT '',
        ADD COLUMN IF NOT EXISTS highlights TEXT NOT NULL DEFAULT '',
        ADD COLUMN IF NOT EXISTS images TEXT NOT NULL DEFAULT '[]'
    `);
    await pool.query(`
      ALTER TABLE orders
        ADD COLUMN IF NOT EXISTS coupon_code TEXT NOT NULL DEFAULT '',
        ADD COLUMN IF NOT EXISTS discount INTEGER NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS tracking_url TEXT NOT NULL DEFAULT ''
    `);
  } else {
    sqlite.exec(schema);
    await transaction(async () => {
      const productColumns = new Set(sqlite.prepare("PRAGMA table_info(products)").all().map(({ name }) => name));
      if (!productColumns.has("variants"))
        sqlite.exec("ALTER TABLE products ADD COLUMN variants TEXT NOT NULL DEFAULT '[]'");
      if (!productColumns.has("badge"))
        sqlite.exec("ALTER TABLE products ADD COLUMN badge TEXT NOT NULL DEFAULT ''");
      if (!productColumns.has("pieces"))
        sqlite.exec("ALTER TABLE products ADD COLUMN pieces TEXT NOT NULL DEFAULT ''");
      if (!productColumns.has("highlights"))
        sqlite.exec("ALTER TABLE products ADD COLUMN highlights TEXT NOT NULL DEFAULT ''");
      if (!productColumns.has("images"))
        sqlite.exec("ALTER TABLE products ADD COLUMN images TEXT NOT NULL DEFAULT '[]'");
      const columns = new Set(sqlite.prepare("PRAGMA table_info(orders)").all().map(({ name }) => name));
      if (!columns.has("coupon_code"))
        sqlite.exec("ALTER TABLE orders ADD COLUMN coupon_code TEXT NOT NULL DEFAULT ''");
      if (!columns.has("discount"))
        sqlite.exec("ALTER TABLE orders ADD COLUMN discount INTEGER NOT NULL DEFAULT 0");
      if (!columns.has("tracking_url"))
        sqlite.exec("ALTER TABLE orders ADD COLUMN tracking_url TEXT NOT NULL DEFAULT ''");
    });
  }
  await query(
    "INSERT INTO settings(id,value) VALUES(?,?) ON CONFLICT(id) DO NOTHING",
    [
      "store",
      JSON.stringify({
        announcement:
          "Little bites. Thoughtful ingredients. Made with love in Bangalore.",
        upiId: "",
        upiPayeeName: "EatOne",
        upiQrImage: "",
        instagram: "https://www.instagram.com/eat.one1/",
        whatsapp: "918618401072",
        contactEmail: "eatonebusiness@gmail.com",
        website: process.env.SITE_ORIGIN
          ? `${process.env.SITE_ORIGIN.split(",")[0].trim().replace(/\/+$/, "")}/`
          : process.env.VERCEL_PROJECT_PRODUCTION_URL
            ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}/`
            : "https://eatone.store/",
        businessName: "EatOne",
        businessAddress: "Bangalore, India",
        fssai: "",
        couponCode: "",
        couponPercent: "0",
        shippingPolicy:
          "Shipping is calculated by packed weight and destination using the supplied courier rate card. The first slab covers up to 500 g; published slabs apply through 10 kg. Orders above 10 kg need a custom quote. Online payment only.",
        refundPolicy:
          "Please contact us on WhatsApp with your order number and photos if an item arrives damaged or incorrect. Refund eligibility and timelines will be confirmed by our team.",
        privacyPolicy:
          "We use your account, delivery information, UPI transaction reference and submitted payment screenshot to fulfil orders and verify payment. Contact us to request access to or deletion of your data.",
        terms:
          "Product availability is subject to stock. Please review ingredients and allergens before ordering. Nutrition information relates to the stated serving size; snacks are not a substitute for medical advice.",
      }),
    ],
  );
}
export async function closeDB() {
  if (mongo) await closeMongo();
  else if (pool) await pool.end();
  else sqlite.close();
}
