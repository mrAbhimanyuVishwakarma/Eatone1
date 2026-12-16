import { test } from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

const exec = promisify(execFile);
const root = path.resolve(import.meta.dirname, "..");

test("catalog import preserves owner edits, sold stock and store settings", async () => {
  const temp = await mkdtemp(path.join(tmpdir(), "eatone-catalog-"));
  const file = path.join(temp, "catalog.sqlite");
  const env = { ...process.env, MONGODB_URI: "", DATABASE_URL: "", SQLITE_PATH: file };
  const seed = () =>
    exec(process.execPath, ["server/import-eatone-products.mjs"], {
      cwd: root,
      env,
      timeout: 20000,
    });
  let db;
  try {
    assert.match((await seed()).stdout, /added 9 products/);
    db = new DatabaseSync(file);
    assert.equal(
      db.prepare("SELECT COUNT(*) AS count FROM products").get().count,
      9,
    );
    const product = db
      .prepare("SELECT * FROM products ORDER BY slug LIMIT 1")
      .get();
    assert.equal(JSON.parse(product.images).length, 2);
    db.prepare(
      "UPDATE products SET stock=0,price=12345,name=?,status='archived',featured=0,image=? WHERE id=?",
    ).run("Owner's revised snack", "/uploads/owner.webp", product.id);
    const settings = JSON.stringify({
      businessName: "Owner's store",
      contactEmail: "owner@example.com",
      shippingFee: 99,
    });
    db.prepare("UPDATE settings SET value=? WHERE id='store'").run(settings);
    const before = db.prepare("SELECT * FROM products ORDER BY slug").all();
    assert.match((await seed()).stdout, /added 0 products; preserved 9/);
    assert.deepEqual(
      db.prepare("SELECT * FROM products ORDER BY slug").all(),
      before,
    );
    assert.equal(
      db.prepare("SELECT value FROM settings WHERE id='store'").get().value,
      settings,
    );
    const missing = before.find((p) => p.id !== product.id);
    db.prepare("DELETE FROM products WHERE id=?").run(missing.id);
    assert.match((await seed()).stdout, /added 1 products; preserved 8/);
    assert.deepEqual(
      db.prepare("SELECT * FROM products WHERE id=?").get(product.id),
      before.find((p) => p.id === product.id),
    );
    assert.equal(
      db.prepare("SELECT COUNT(*) AS count FROM products").get().count,
      9,
    );
  } finally {
    db?.close();
    await rm(temp, { recursive: true, force: true });
  }
});

test("a failed catalog import rolls back all newly inserted products", async () => {
  const temp = await mkdtemp(path.join(tmpdir(), "eatone-catalog-rollback-"));
  const file = path.join(temp, "catalog.sqlite");
  const env = { ...process.env, MONGODB_URI: "", DATABASE_URL: "", SQLITE_PATH: file };
  let db;
  try {
    await exec(
      process.execPath,
      [
        "--input-type=module",
        "-e",
        "const db = await import('./server/db.mjs'); await db.initDB(); await db.closeDB();",
      ],
      { cwd: root, env, timeout: 20000 },
    );
    db = new DatabaseSync(file);
    db.exec(
      "CREATE TRIGGER reject_second_product BEFORE INSERT ON products WHEN NEW.slug='wedding-glow-ladoos' BEGIN SELECT RAISE(ABORT, 'Simulated import failure'); END",
    );
    await assert.rejects(
      exec(process.execPath, ["server/import-eatone-products.mjs"], {
        cwd: root,
        env,
        timeout: 20000,
      }),
      /Simulated import failure/,
    );
    assert.equal(
      db.prepare("SELECT COUNT(*) AS count FROM products").get().count,
      0,
    );
  } finally {
    db?.close();
    await rm(temp, { recursive: true, force: true });
  }
});
