import assert from "node:assert/strict";
import { test } from "node:test";
import { mongoWhere } from "../server/mongo-db.mjs";

test("Mongo session cleanup filters by expiry instead of matching every session", () => {
  const cutoff = "2026-12-02T00:00:00.000Z";
  assert.deepEqual(mongoWhere("DELETE FROM sessions WHERE expires_at<?", [cutoff]), {
    expires_at: { $lt: cutoff },
  });
});

test("Mongo filters reject clauses or parameters that cannot be enforced", () => {
  assert.throws(() => mongoWhere("DELETE FROM sessions WHERE expires_at IS NULL", []));
  assert.throws(() => mongoWhere("SELECT * FROM orders WHERE user_id=?", []));
  assert.throws(() => mongoWhere("SELECT * FROM orders WHERE user_id=? OR status='paid'", ["customer"]));
  assert.deepEqual(mongoWhere("SELECT * FROM orders WHERE user_id=? ORDER BY created_at DESC", ["customer"]), { user_id: "customer" });
});
