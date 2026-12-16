import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { imageUploadMaxBytes, imageUploadSizeError } from "../src/upload-limits.js";
const cloudVerification = process.env.EATONE_CLOUD_VERIFY === "1";
const scratchDatabase = cloudVerification ? `eo_v_${randomUUID().replaceAll("-", "")}` : null;
const proofPaths = new Set();
let server, temp, adminCookie, userCookie, otherCookie, productId, orderId;
const base = "http://127.0.0.1:3099";
async function req(route, { method = "GET", body, cookie } = {}) {
  const r = await fetch(base + "/api" + route, {
    method,
    headers: {
      "Content-Type": "application/json",
      "X-Requested-With": "EatOne",
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  return {
    status: r.status,
    data: await r.json(),
    cookie: r.headers.get("set-cookie")?.split(";")[0],
  };
}
before(async () => {
  if (cloudVerification && (!process.env.MONGODB_URI || !process.env.BLOB_READ_WRITE_TOKEN)) {
    throw new Error("Cloud verification requires configured Atlas and Blob credentials.");
  }
  temp = await mkdtemp(path.join(tmpdir(), "eatone-test-"));
  const env = {
    ...process.env,
    NODE_ENV: "development",
    VERCEL: "",
    PORT: "3099",
    HOST: "127.0.0.1",
    DATABASE_URL: "",
    MONGODB_URI: cloudVerification ? process.env.MONGODB_URI : "",
    MONGODB_DATABASE: scratchDatabase || "",
    SQLITE_PATH: path.join(temp, "test.sqlite"),
    OTP_OUTBOX_FILE: path.join(temp, "otp-outbox.jsonl"),
    PAYMENTS_MODE: "upi_manual",
    BLOB_READ_WRITE_TOKEN: cloudVerification ? process.env.BLOB_READ_WRITE_TOKEN : "synthetic-test-token",
    ADMIN_EMAIL: "admin@test.example",
    ADMIN_PASSWORD: "AnAdminTestPassword!2026",
  };
  await new Promise((resolve, reject) => {
    const seed = spawn(process.execPath, ["server/create-admin.mjs"], {
      env,
      stdio: "ignore",
    });
    seed.on("exit", (code) =>
      code ? reject(new Error("Admin setup failed")) : resolve(),
    );
  });
  // Simulate a database created before coupons were available.
  if (!cloudVerification) {
    const legacy = new DatabaseSync(env.SQLITE_PATH);
    try {
      legacy.exec("ALTER TABLE orders DROP COLUMN coupon_code; ALTER TABLE orders DROP COLUMN discount;");
    } finally {
      legacy.close();
    }
  }
  const loaderArgs = cloudVerification ? [] : ["--experimental-loader", "./tests/helpers/blob-test-loader.mjs"];
  server = spawn(process.execPath, [...loaderArgs, "server/index.mjs"], {
    env,
    stdio: ["ignore", "pipe", "pipe"],
  });
  let output = "";
  server.stderr.on("data", (b) => (output += b));
  await new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error(output || "Server did not start")),
      20000,
    );
    server.stdout.on("data", (b) => {
      output += b;
      if (output.includes("EatOne is running")) {
        clearTimeout(timer);
        resolve();
      }
    });
    server.on("exit", () => {
      clearTimeout(timer);
      reject(new Error(output));
    });
  });
});
after(async () => {
  if (server && server.exitCode === null && server.signalCode === null) {
    server.kill();
    await new Promise((r) => server.once("exit", r));
  }
  if (temp) await rm(temp, { recursive: true, force: true });
  if (!scratchDatabase) return;
  try {
    if (proofPaths.size) {
      const { del } = await import("@vercel/blob");
      await del([...proofPaths]);
    }
  } finally {
    assert.match(scratchDatabase, /^eo_v_[a-f0-9]{32}$/);
    assert.notEqual(scratchDatabase, process.env.MONGODB_DATABASE);
    if (process.env.MONGODB_URI) {
      const { MongoClient } = await import("mongodb");
      const client = await new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 8000 }).connect();
      try {
        const db = client.db(scratchDatabase);
        const collections = await db.listCollections({}, { nameOnly: true }).toArray();
        await Promise.all(collections.map(({ name }) => db.collection(name).drop()));
      } finally {
        await client.close();
      }
    }
  }
});
test("accounts, inventory, manual UPI checkout, proof privacy and fulfilment", async () => {
  assert.equal((await req("/products")).data.products.length, 0);
  assert.equal((await req("/admin/products")).status, 401);
  let r = await req("/auth/login", {
    method: "POST",
    body: { email: "admin@test.example", password: "AnAdminTestPassword!2026" },
  });
  assert.equal(r.status, 200);
  adminCookie = r.cookie;
  assert.equal(
    (await req("/auth/me", { cookie: adminCookie })).data.user.role,
    "admin",
  );
  r = await req("/auth/register", {
    method: "POST",
    body: {
      name: "Snack Friend",
      email: "friend@test.example",
      password: "AStrongPassword!2026",
      role: "admin",
    },
  });
  assert.equal(r.status, 201);
  userCookie = r.cookie;
  assert.equal(r.data.user.role, "customer");
  r = await req("/auth/register", {
    method: "POST",
    body: {
      name: "Other Friend",
      email: "other@test.example",
      password: "AStrongPassword!2026",
    },
  });
  otherCookie = r.cookie;
  assert.equal(
    (await req("/admin/products", { cookie: userCookie })).status,
    403,
  );
  const p = {
    name: "Test Nut Laddoo",
    description: "A test snack made with nuts and dates.",
    category: "Nutrition laddoos",
    genre: "Everyday snacking",
    price: 25000,
    mrp: 28000,
    weight: "250 g",
    stock: 3,
    image: "/images/instagram-5.jpg",
    ingredients: "Dates, almonds, cashews",
    allergens: "Contains tree nuts",
    nutrition: { serving: "30 g", protein: "4 g" },
    benefits: "Test ingredients only",
    shelf_life: "30 days",
    storage: "Cool and dry",
    status: "draft",
    featured: true,
  };
  r = await req("/admin/products", {
    method: "POST",
    cookie: adminCookie,
    body: p,
  });
  assert.equal(r.status, 201);
  productId = r.data.product.id;
  assert.equal((await req("/products")).data.products.length, 0);
  r = await req("/admin/products/" + productId, {
    method: "PUT",
    cookie: adminCookie,
    body: { ...p, status: "live" },
  });
  assert.equal(r.status, 200);
  assert.equal((await req("/products")).data.products.length, 1);
  assert.equal(
    (await req(`/products/${productId}/view`, { method: "POST" })).status,
    200,
  );
  const insights = await req("/admin/insights", { cookie: adminCookie });
  assert.equal(insights.status, 200);
  assert.equal(insights.data.summary.views30, 1);
  assert.equal(insights.data.products[0].views30, 1);
  assert.ok(insights.data.services.some((service) => service.key === "database"));
  assert.equal(
    (await req("/wishlist/" + productId, { method: "PUT", cookie: userCookie }))
      .status,
    200,
  );
  assert.deepEqual((await req("/wishlist", { cookie: userCookie })).data.ids, [
    productId,
  ]);
  const address = {
    name: "Snack Friend",
    phone: "9876543210",
    line1: "123 Test Street",
    line2: "Apartment 1",
    city: "Bangalore",
    state: "Karnataka",
    pincode: "560001",
  };
  assert.equal(
    (
      await req("/address", {
        method: "PUT",
        cookie: userCookie,
        body: address,
      })
    ).status,
    200,
  );
  const couponSettings = await req("/admin/settings", {
    method: "PUT",
    cookie: adminCookie,
    body: { couponCode: "TEST10", couponPercent: "10", upiId: "test-recipient@fixture" },
  });
  assert.equal(couponSettings.status, 200);
  const guestSession = await req("/checkout/guest-session", { method: "POST" });
  assert.equal(guestSession.status, 200);
  const guestCookie = guestSession.cookie;
  assert.match(guestCookie, /^eatone_guest=/);
  assert.equal((await req("/auth/me", { cookie: guestCookie })).data.user, null);
  assert.equal((await req("/orders", { cookie: guestCookie })).status, 401);
  const otherGuest = (await req("/checkout/guest-session", { method: "POST" })).cookie;
  const body = {
    items: [{ id: productId, quantity: 2 }],
    address,
    idempotencyKey: randomUUID(),
    total: 1,
    couponCode: "test10",
  };
  r = await req("/checkout", { method: "POST", cookie: guestCookie, body });
  assert.equal(r.status, 200);
  orderId = r.data.order.id;
  assert.equal(r.data.order.total, 51500);
  assert.equal(r.data.order.discount, 5000);
  assert.equal(r.data.order.coupon_code, "TEST10");
  assert.equal(r.data.order.payment_status, "pending");
  r = await req("/checkout", { method: "POST", cookie: guestCookie, body });
  assert.equal(r.data.order.id, orderId);
  assert.equal((await req("/checkout", { method: "POST", cookie: otherGuest, body })).status, 409);
  assert.equal((await req("/guest/orders", { cookie: otherGuest })).data.orders.length, 0);
  assert.equal((await req("/guest/orders", { cookie: guestCookie })).data.orders.length, 0);
  const tracked = await req("/track-order", {
    method: "POST",
    body: { orderId, phone: address.phone },
  });
  assert.equal(tracked.status, 200);
  assert.equal(tracked.data.order.id, orderId);
  assert.equal(tracked.data.order.total, 51500);
  for (const field of ["address", "user_id", "payment_id", "provider_order_id", "idempotency_key"]) {
    assert.equal(Object.hasOwn(tracked.data.order, field), false);
  }
  assert.equal((await req("/products")).data.products[0].stock, 1);
  assert.equal(
    (await req("/orders", { cookie: otherCookie })).data.orders.length,
    0,
  );
  assert.equal(
    (
      await req("/checkout", {
        method: "POST",
        cookie: userCookie,
        body: {
          ...body,
          idempotencyKey: randomUUID(),
          items: [{ id: productId, quantity: 2 }],
        },
      })
    ).status,
    409,
  );
  assert.equal(
    (
      await req("/admin/orders/" + orderId, {
        method: "PUT",
        cookie: adminCookie,
        body: { status: "delivered" },
      })
    ).status,
    409,
  );
  const adminOrderRoute = `/admin/orders/${orderId}`;
  const fulfil = () => req(adminOrderRoute, {
    method: "PUT", cookie: adminCookie, body: { status: "packing" },
  });
  assert.equal((await fulfil()).status, 409);

  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jrZkAAAAASUVORK5CYII=", "base64");
  async function submitProof(cookie, reference, image = png) {
    const body = new FormData();
    body.append("reference", reference);
    body.append("image", new Blob([image], { type: "image/png" }), "proof.png");
    return fetch(`${base}/api/orders/${orderId}/payment-proof`, {
      method: "POST", headers: { Cookie: cookie, "X-Requested-With": "EatOne" }, body,
    });
  }
  const review = (action) => req(`${adminOrderRoute}/verify-payment`, {
    method: "POST", cookie: adminCookie, body: { action },
  });
  assert.equal((await submitProof(otherCookie, "TESTREF01")).status, 404);
  assert.equal((await submitProof(otherGuest, "TESTREF01")).status, 404);
  const oversized = await submitProof(guestCookie, "TESTREF01", Buffer.alloc(imageUploadMaxBytes + 1));
  assert.equal(oversized.status, 400);
  assert.equal((await oversized.json()).error, imageUploadSizeError);
  const firstProof = await submitProof(guestCookie, "TESTREF01");
  assert.equal(firstProof.status, 200);
  const firstSubmission = (await firstProof.json()).order;
  assert.match(firstSubmission.provider_order_id, /^payment-proofs\/[a-f0-9-]+\.png$/);
  proofPaths.add(firstSubmission.provider_order_id);
  assert.equal(firstSubmission.payment_status, "awaiting_verification");
  const imageUrl = `${base}/api${adminOrderRoute}/payment-proof-file`;
  assert.equal((await fetch(imageUrl, { headers: { Cookie: userCookie } })).status, 403);
  const proofImage = await fetch(imageUrl, { headers: { Cookie: adminCookie } });
  assert.equal(proofImage.status, 200);
  assert.equal(proofImage.headers.get("cache-control"), "private, no-store");
  assert.deepEqual(Buffer.from(await proofImage.arrayBuffer()), png);
  assert.equal((await fulfil()).status, 409);
  assert.equal((await review("reject")).status, 200);
  const retriedProof = await submitProof(guestCookie, "TESTREF02");
  assert.equal(retriedProof.status, 200);
  const retrySubmission = (await retriedProof.json()).order;
  assert.match(retrySubmission.provider_order_id, /^payment-proofs\/[a-f0-9-]+\.png$/);
  proofPaths.add(retrySubmission.provider_order_id);
  assert.equal((await review("verify")).status, 200);
  const guestOrdersRes = await req("/guest/orders", { cookie: guestCookie });
  const guestOrder = guestOrdersRes.data.orders[0];
  assert.equal(guestOrder.payment_status, "paid");
  assert.equal(guestOrder.address.line1, undefined);
  assert.match(guestOrder.address.phone, /^\*{6}\d{4}$/);
  assert.equal(guestOrder.user_id, undefined);
  assert.equal(guestOrder.idempotency_key, undefined);
  assert.equal((await fulfil()).status, 200);
  assert.equal(
    (
      await req("/admin/orders/" + orderId, {
        method: "PUT",
        cookie: adminCookie,
        body: { status: "shipped", tracking: "Test courier 123" },
      })
    ).status,
    200,
  );
  assert.equal(
    (
      await req("/admin/orders/" + orderId, {
        method: "PUT",
        cookie: adminCookie,
        body: { status: "delivered" },
      })
    ).status,
    200,
  );
  const responses = await Promise.all(
    [1, 2].map(() =>
      req("/checkout", {
        method: "POST",
        cookie: userCookie,
        body: {
          ...body,
          idempotencyKey: randomUUID(),
          items: [{ id: productId, quantity: 1 }],
        },
      }),
    ),
  );
  assert.deepEqual(responses.map((x) => x.status).sort(), [200, 409]);
  assert.equal((await req("/products")).data.products[0].stock, 0);
  assert.equal(
    (
      await req("/subscribe", {
        method: "POST",
        body: { email: "friend@test.example", consent: false },
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await req("/subscribe", {
        method: "POST",
        body: { email: "friend@test.example", consent: true },
      })
    ).status,
    200,
  );
  await req("/auth/logout", { method: "POST", cookie: userCookie });
  assert.equal((await req("/orders", { cookie: userCookie })).status, 401);
});
test("cross-origin mutations are rejected", async () => {
  const r = await fetch(base + "/api/auth/login", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: "https://untrusted.example",
    },
    body: JSON.stringify({
      email: "admin@test.example",
      password: "AnAdminTestPassword!2026",
    }),
  });
  assert.equal(r.status, 403);
});
test("carts are isolated per authenticated user and reject unauthenticated access", async () => {
  assert.equal((await req("/cart")).status, 401);
  assert.equal(
    (await req("/cart", { method: "PUT", body: { items: [{ id: "p1", quantity: 1 }] } })).status,
    401,
  );
  assert.equal((await req("/cart", { method: "DELETE" })).status, 401);

  const userA = await req("/auth/register", {
    method: "POST",
    body: {
      name: "Cart User A",
      email: "carta@test.example",
      password: "CartPasswordA!2026",
    },
  });
  assert.equal(userA.status, 201);
  const cookieA = userA.cookie;

  const userB = await req("/auth/register", {
    method: "POST",
    body: {
      name: "Cart User B",
      email: "cartb@test.example",
      password: "CartPasswordB!2026",
    },
  });
  assert.equal(userB.status, 201);
  const cookieB = userB.cookie;

  assert.deepEqual((await req("/cart", { cookie: cookieA })).data.items, []);
  assert.deepEqual((await req("/cart", { cookie: cookieB })).data.items, []);

  const putA = await req("/cart", {
    method: "PUT",
    cookie: cookieA,
    body: { items: [{ id: "makhana-1", weight: "100g", quantity: 2 }] },
  });
  assert.equal(putA.status, 200);
  assert.deepEqual(putA.data.items, [{ id: "makhana-1", weight: "100g", quantity: 2 }]);

  // User B still sees only their own empty cart
  assert.deepEqual((await req("/cart", { cookie: cookieB })).data.items, []);

  const putB = await req("/cart", {
    method: "PUT",
    cookie: cookieB,
    body: { items: [{ id: "brownie-1", weight: "250g", quantity: 1 }] },
  });
  assert.equal(putB.status, 200);

  // User A's cart is unaffected by User B's updates
  assert.deepEqual((await req("/cart", { cookie: cookieA })).data.items, [
    { id: "makhana-1", weight: "100g", quantity: 2 },
  ]);

  // Invalid cart payloads (including > 3 packs total per product) are rejected
  assert.equal(
    (
      await req("/cart", {
        method: "PUT",
        cookie: cookieA,
        body: { items: [{ id: "makhana-1", quantity: 25 }] },
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await req("/cart", {
        method: "PUT",
        cookie: cookieA,
        body: {
          items: [
            { id: "makhana-1", weight: "500 g", quantity: 3 },
            { id: "makhana-1", weight: "1 kg", quantity: 1 },
          ],
        },
      })
    ).status,
    400,
  );

  // Deleting User A's cart does not affect User B's cart
  assert.equal((await req("/cart", { method: "DELETE", cookie: cookieA })).status, 200);
  assert.deepEqual((await req("/cart", { cookie: cookieA })).data.items, []);
  assert.deepEqual((await req("/cart", { cookie: cookieB })).data.items, [
    { id: "brownie-1", weight: "250g", quantity: 1 },
  ]);
});
test("config hides coupon codes publicly, cancel restores stock, and Google OAuth validates state", async () => {
  await req("/admin/settings", {
    method: "PUT",
    cookie: adminCookie,
    body: { couponCode: "SAVE15", couponPercent: "15" },
  });
  const pubCfg = await req("/config");
  assert.equal(pubCfg.data.settings.hasActiveCoupon, true);
  assert.equal(pubCfg.data.settings.couponCode, undefined);
  assert.equal(pubCfg.data.settings.couponPercent, undefined);
  const custCfg = await req("/config", { cookie: otherCookie });
  assert.equal(custCfg.data.settings.couponCode, undefined);
  const adminCfg = await req("/config", { cookie: adminCookie });
  assert.equal(adminCfg.data.settings.couponCode, "SAVE15");

  const prod = (await req("/products")).data.products.find((p) => p.id === productId);
  await req(`/admin/products/${productId}`, {
    method: "PUT",
    cookie: adminCookie,
    body: { ...prod, stock: 5 },
  });
  const co = await req("/checkout", {
    method: "POST",
    cookie: otherCookie,
    body: {
      items: [{ id: productId, quantity: 1 }],
      address: {
        name: "Cancel Tester",
        phone: "9876543211",
        line1: "12 MG Road",
        line2: "",
        city: "Bangalore",
        state: "Karnataka",
        pincode: "560001",
      },
      idempotencyKey: randomUUID(),
    },
  });
  assert.equal(co.status, 200);
  const cancelOrderId = co.data.order.id;
  assert.equal((await req("/products")).data.products.find((p) => p.id === productId).stock, 4);
  const otherGuest = (await req("/checkout/guest-session", { method: "POST" })).cookie;
  assert.equal((await req(`/orders/${cancelOrderId}/cancel`, { method: "POST", cookie: otherGuest })).status, 404);
  const canceled = await req(`/orders/${cancelOrderId}/cancel`, { method: "POST", cookie: otherCookie });
  assert.equal(canceled.status, 200);
  assert.equal(canceled.data.order.status, "canceled");
  assert.equal(canceled.data.order.payment_status, "canceled");
  assert.equal((await req("/products")).data.products.find((p) => p.id === productId).stock, 5);

  await req("/admin/settings", {
    method: "PUT",
    cookie: adminCookie,
    body: { couponCode: "", couponPercent: "0" },
  });

  const gStart = await fetch(base + "/api/auth/google", { redirect: "manual" });
  assert.equal(gStart.status, 302);
  assert.match(gStart.headers.get("location") || "", /^\/login\?error=/);
  const gCb = await fetch(base + "/api/auth/google/callback?state=bad&code=abc", { redirect: "manual" });
  assert.equal(gCb.status, 302);
  assert.match(gCb.headers.get("location") || "", /^\/login\?error=/);
});
test("password reset via 6-digit email OTP enforces attempt limits and revokes old sessions", async () => {
  const outboxPath = path.join(temp, "otp-outbox.jsonl");
  const readOutbox = async () => {
    try {
      const raw = await readFile(outboxPath, "utf8");
      return raw
        .trim()
        .split("\n")
        .filter(Boolean)
        .map((line) => JSON.parse(line));
    } catch {
      return [];
    }
  };
  const email = "otpuser@test.example";
  const reg = await req("/auth/register", {
    method: "POST",
    body: { name: "OTP User", email, password: "InitialPassword!2026" },
  });
  assert.equal(reg.status, 201);
  const oldCookie = reg.cookie;

  // Unknown email returns generic 200 without sending OTP
  const unknown = await req("/auth/forgot-password", {
    method: "POST",
    body: { email: "nobody@test.example" },
  });
  assert.equal(unknown.status, 200);
  assert.equal((await readOutbox()).length, 0);

  // Known email triggers 6-digit OTP
  const forgot = await req("/auth/forgot-password", {
    method: "POST",
    body: { email },
  });
  assert.equal(forgot.status, 200);
  let sent = await readOutbox();
  assert.equal(sent.length, 1);
  assert.equal(sent[0].to, email);
  assert.match(sent[0].otp, /^\d{6}$/);

  // Wrong OTP increments attempts and locks out at 5
  const wrongOtp = sent[0].otp === "000000" ? "111111" : "000000";
  for (let i = 1; i <= 4; i++) {
    const bad = await req("/auth/reset-password", {
      method: "POST",
      body: { email, otp: wrongOtp, password: "UpdatedPassword!2026" },
    });
    assert.equal(bad.status, 400);
  }
  const locked = await req("/auth/reset-password", {
    method: "POST",
    body: { email, otp: wrongOtp, password: "UpdatedPassword!2026" },
  });
  assert.equal(locked.status, 429);

  // Request a fresh OTP and reset password
  assert.equal(
    (await req("/auth/forgot-password", { method: "POST", body: { email } })).status,
    200,
  );
  sent = await readOutbox();
  assert.equal(sent.length, 2);
  const reset = await req("/auth/reset-password", {
    method: "POST",
    body: { email, otp: sent[1].otp, password: "UpdatedPassword!2026" },
  });
  assert.equal(reset.status, 200);

  // Old session is revoked and old password fails
  assert.equal((await req("/cart", { cookie: oldCookie })).status, 401);
  assert.equal(
    (
      await req("/auth/login", {
        method: "POST",
        body: { email, password: "InitialPassword!2026" },
      })
    ).status,
    401,
  );

  // New password signs in cleanly
  assert.equal(
    (
      await req("/auth/login", {
        method: "POST",
        body: { email, password: "UpdatedPassword!2026" },
      })
    ).status,
    200,
  );

  // Admin account can also reset via OTP while preserving admin role
  const adminEmail = "admin@test.example";
  assert.equal(
    (
      await req("/auth/forgot-password", {
        method: "POST",
        body: { email: adminEmail },
      })
    ).status,
    200,
  );
  sent = await readOutbox();
  const adminOtp = sent.findLast((x) => x.to === adminEmail)?.otp;
  assert.match(adminOtp || "", /^\d{6}$/);
  assert.equal(
    (
      await req("/auth/reset-password", {
        method: "POST",
        body: {
          email: adminEmail,
          otp: adminOtp,
          password: "AdminResetPassword!2026",
        },
      })
    ).status,
    200,
  );
  const adminLogin = await req("/auth/login", {
    method: "POST",
    body: { email: adminEmail, password: "AdminResetPassword!2026" },
  });
  assert.equal(adminLogin.status, 200);
  assert.equal(adminLogin.data.user.role, "admin");
  assert.equal(
    (await req("/admin/orders", { cookie: adminLogin.cookie })).status,
    200,
  );
});
