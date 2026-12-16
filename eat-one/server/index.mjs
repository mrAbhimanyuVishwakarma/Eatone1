import express from "express";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import multer from "multer";
import { del, get, put } from "@vercel/blob";
import { Readable } from "node:stream";
import { randomUUID, randomInt, randomBytes, scryptSync, createHmac, timingSafeEqual } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { calculateShipping, productWeightGrams } from "../src/shipping.js";
import { imageUploadMaxBytes, imageUploadSizeError } from "../src/upload-limits.js";
import { fileURLToPath } from "node:url";
import { query, transaction, initDB, postgres, mongo } from "./db.mjs";
import { catalogGalleryBySlug } from "./catalog-data.mjs";
import {
  sendOtpEmail,
  sendOrderPlacedEmail,
  sendPaymentStatusEmail,
  sendOrderShippedEmail,
  sendAdminOrderAlertEmail,
} from "./mailer.mjs";
import {
  auth,
  authenticateGuest,
  createSession,
  hashPassword,
  checkPassword,
  requireUser,
  requireOrderOwnerSession,
  requireAdmin,
} from "./auth.mjs";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const uploadRoot = process.env.VERCEL
  ? path.join("/tmp", "eat-one-uploads")
  : path.join(root, "uploads");
const production = process.env.NODE_ENV === "production";
const paymentMode = process.env.PAYMENTS_MODE || "upi_manual";
const privateBlobConfigured = Boolean(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
if (production && paymentMode === "test")
  throw new Error(
    "Test payments are disabled in production. Set PAYMENTS_MODE=upi_manual, razorpay, or disabled.",
  );
if (production && !postgres && !mongo)
  throw new Error("Production requires a durable database connection.");
if (production && !process.env.SITE_ORIGIN?.startsWith("https://"))
  throw new Error("Production requires an HTTPS SITE_ORIGIN.");
await initDB();
await fs.mkdir(uploadRoot, { recursive: true });
export const app = express();
app.disable("x-powered-by");
const proxyHops = Number(process.env.TRUST_PROXY_HOPS || 0);
if (!Number.isInteger(proxyHops) || proxyHops < 0 || proxyHops > 10)
  throw new Error("TRUST_PROXY_HOPS must be an integer between 0 and 10.");
if (proxyHops) app.set("trust proxy", proxyHops);
app.use(
  helmet({
    contentSecurityPolicy: production
      ? {
          directives: {
            defaultSrc: ["'self'"],
            scriptSrc: [
              "'self'",
              "https://checkout.razorpay.com",
              "https://va.vercel-scripts.com",
            ],
            styleSrc: ["'self'", "'unsafe-inline'"],
            imgSrc: ["'self'", "data:", "https:"],
            connectSrc: [
              "'self'",
              "https://api.razorpay.com",
              "https://vitals.vercel-insights.com",
            ],
            frameSrc: [
              "https://api.razorpay.com",
              "https://checkout.razorpay.com",
            ],
          },
        }
      : false,
    crossOriginEmbedderPolicy: false,
    strictTransportSecurity: production ? undefined : false,
  }),
);
app.use(
  "/api",
  rateLimit({
    windowMs: 60000,
    limit: 240,
    standardHeaders: "draft-8",
    legacyHeaders: false,
  }),
);
const loginLimit = rateLimit({
  windowMs: 15 * 60000,
  limit: 20,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "Too many attempts. Please try again in 15 minutes." },
});
const publicActionLimit = rateLimit({
  windowMs: 15 * 60000,
  limit: 30,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "Too many requests. Please try again shortly." },
});
const paymentActionLimit = rateLimit({
  windowMs: 15 * 60000,
  limit: 20,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "Too many payment attempts. Please try again shortly." },
});
const otpLimit = rateLimit({
  windowMs: 15 * 60000,
  limit: 15,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "Too many OTP attempts. Please wait a few minutes." },
});
const checkoutLimit = rateLimit({
  windowMs: 15 * 60000,
  limit: 15,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "Too many checkout attempts. Please try again shortly." },
});
app.post(
  "/api/payments/webhook",
  express.raw({ type: "application/json", limit: "1mb" }),
  async (req, res) => {
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
    if (!secret)
      return res.status(503).json({ error: "Webhook not configured" });
    if (!verifyHmac(req.body, secret, req.headers["x-razorpay-signature"]))
      return res.status(400).json({ error: "Invalid signature" });
    let event;
    try {
      event = JSON.parse(req.body);
    } catch {
      return res.status(400).json({ error: "Invalid webhook payload" });
    }
    if (event?.event === "payment.captured" && event?.payload?.payment?.entity) {
      const p = event.payload.payment.entity;
      await markPaid(p.order_id, p);
    }
    res.json({ ok: true });
  },
);
app.use(express.json({ limit: "1mb" }));
app.use("/api", (req, res, next) => {
  res.set("Cache-Control", "no-store");
  if (!["GET", "HEAD", "OPTIONS"].includes(req.method)) {
    const origin = req.headers.origin;
    const configuredOrigins = String(
      process.env.SITE_ORIGIN || `http://localhost:${process.env.PORT || 3000}`,
    )
      .split(",")
      .map((v) => v.trim().replace(/\/+$/, ""))
      .filter(Boolean);
    if (process.env.VERCEL_PROJECT_PRODUCTION_URL)
      configuredOrigins.push(`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`);
    if (process.env.VERCEL_URL)
      configuredOrigins.push(`https://${process.env.VERCEL_URL}`);
    const requestHost = String(req.headers["x-forwarded-host"] || req.headers.host || "")
      .split(",")[0]
      .trim();
    const sameVercelHost = Boolean(
      process.env.VERCEL && requestHost && origin === `https://${requestHost}`,
    );
    if (
      origin &&
      !configuredOrigins.includes(origin) &&
      !sameVercelHost &&
      !(
        !production &&
        [
          "http://localhost:" + (process.env.PORT || 3000),
          "http://127.0.0.1:" + (process.env.PORT || 3000),
        ].includes(origin)
      )
    )
      return res.status(403).json({ error: "Request origin not allowed." });
    if (!origin && req.headers["x-requested-with"] !== "EatOne")
      return res
        .status(403)
        .json({ error: "Missing request verification header." });
  }
  next();
});
app.use("/api", auth);
const fail = (message, status = 400) =>
  Object.assign(new Error(message), { status });
function str(value, label, min = 1, max = 200) {
  if (
    typeof value !== "string" ||
    value.trim().length < min ||
    value.trim().length > max
  )
    throw fail(`${label} must be ${min}–${max} characters.`);
  return value.trim();
}
function int(value, label, min = 0, max = 10000000) {
  const n = Number(value);
  if (!Number.isSafeInteger(n) || n < min || n > max)
    throw fail(`${label} is invalid.`);
  return n;
}
const emailValue = (v) => {
  const e = str(v, "Email", 3, 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e))
    throw fail("Enter a valid email address.");
  return e;
};
const now = () => new Date().toISOString();
const settings = async (read = query) => {
  const rows = await read("SELECT value FROM settings WHERE id=?", ["store"]);
  let parsed = {};
  try {
    parsed = JSON.parse(rows[0]?.value || "{}");
  } catch {
    parsed = {};
  }
  return {
    upiId: "",
    upiPayeeName: "EatOne",
    upiQrImage: "",
    ...parsed,
  };
};
const parseVariants = (raw) => {
  if (Array.isArray(raw)) return raw;
  try {
    const parsed = JSON.parse(raw || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};
const parseImages = (raw, primaryImage, slug) => {
  let list = [];
  if (Array.isArray(raw)) list = raw;
  else {
    try {
      const parsed = JSON.parse(raw || "[]");
      if (Array.isArray(parsed)) list = parsed;
    } catch {
      list = [];
    }
  }
  const clean = list.map((u) => String(u || "").trim()).filter(Boolean);
  if (!clean.length && slug && catalogGalleryBySlug.has(slug)) {
    return [...new Set([primaryImage, ...catalogGalleryBySlug.get(slug)].filter(Boolean))];
  }
  return [...new Set([primaryImage, ...clean].filter(Boolean))];
};
const normWeight = (w) => String(w || "").trim().toLowerCase().replace(/\s+/g, "");
const parseProduct = (p) => ({
  ...p,
  price: Number(p.price),
  mrp: Number(p.mrp),
  stock: Number(p.stock),
  featured: !!p.featured,
  badge: p.badge || "",
  pieces: p.pieces || "",
  highlights: p.highlights || "",
  images: parseImages(p.images, p.image, p.slug),
  nutrition: JSON.parse(p.nutrition),
  variants: parseVariants(p.variants),
});
const parseOrder = (o) => ({
  ...o,
  tracking_url: o.tracking_url || "",
  total: Number(o.total),
  shipping: Number(o.shipping),
  discount: Number(o.discount || 0),
  items: JSON.parse(o.items),
  address: JSON.parse(o.address),
});
const sanitizeCustomerOrder = (order, { maskGuestAddress = false } = {}) => {
  const clean = { ...order };
  delete clean.user_id;
  delete clean.idempotency_key;
  if (maskGuestAddress && clean.address) {
    clean.address = {
      name: clean.address.name || "",
      phone: clean.address.phone ? `******${String(clean.address.phone).slice(-4)}` : "",
      city: clean.address.city || "",
      state: clean.address.state || "",
      pincode: clean.address.pincode || "",
    };
  }
  return clean;
};
async function expireAbandonedOrders() {
  const cutoff = Date.now() - 24 * 60 * 60 * 1000;
  return transaction(async (q) => {
    const rows = await q("SELECT * FROM orders WHERE status='pending'" + (postgres ? " FOR UPDATE" : ""));
    let expired = 0;
    for (const order of rows) {
      if (!['pending', 'rejected'].includes(order.payment_status) || Date.parse(order.created_at) >= cutoff) continue;
      await q("UPDATE orders SET status='canceled',payment_status='expired' WHERE id=?", [order.id]);
      let items = [];
      try { items = JSON.parse(order.items); } catch { items = []; }
      for (const item of items) await q("UPDATE products SET stock=stock-? WHERE id=?", [-Number(item.quantity || 0), item.id]);
      expired++;
    }
    return expired;
  });
}
app.get("/api/config", async (req, res) => {
  const storeSettings = await settings();
  const activeCoupon = String(storeSettings.couponCode || "").trim();
  const couponPercent = Number(storeSettings.couponPercent || 0);
  const publicSettings = { ...storeSettings };
  if (req.user?.role !== "admin") {
    delete publicSettings.couponCode;
    delete publicSettings.couponPercent;
    publicSettings.hasActiveCoupon = Boolean(
      activeCoupon && Number.isInteger(couponPercent) && couponPercent >= 1 && couponPercent <= 90,
    );
  }
  res.json({
    settings: publicSettings,
    paymentMode,
    googleLoginEnabled: Boolean(
      process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET,
    ),
    paymentReady:
      paymentMode === "test" ||
      (paymentMode === "upi_manual" && privateBlobConfigured && !!(storeSettings.upiId || storeSettings.upiQrImage)) ||
      (paymentMode === "razorpay" &&
        !!process.env.RAZORPAY_KEY_ID &&
        !!process.env.RAZORPAY_KEY_SECRET),
    database: production
      ? undefined
      : mongo
        ? "MongoDB Atlas"
        : postgres
          ? "PostgreSQL"
        : "SQLite (local)",
  });
});
app.get("/api/auth/me", (req, res) => res.json({ user: req.user || null }));
function oauthOrigin(req) {
  const configured = String(process.env.SITE_ORIGIN || "")
    .split(",")[0]
    .trim()
    .replace(/\/+$/, "");
  if (configured) return configured;
  const host = String(req.headers["x-forwarded-host"] || req.headers.host || "").split(",")[0].trim();
  const proto = String(req.headers["x-forwarded-proto"] || (production ? "https" : "http")).split(",")[0].trim();
  return host ? `${proto}://${host}` : `http://localhost:${process.env.PORT || 3000}`;
}
function safeNextPath(raw) {
  const s = String(raw || "");
  if (s.startsWith("/") && !s.startsWith("//") && !s.startsWith("/admin")) return s;
  return "/account";
}
app.get("/api/auth/google", loginLimit, (req, res) => {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const nextPath = safeNextPath(req.query.next);
  if (!clientId || !clientSecret) {
    return res.redirect(`/login?error=${encodeURIComponent("Google sign-in is not configured yet.")}`);
  }
  const state = randomBytes(24).toString("hex");
  res.cookie("eatone_oauth_state", JSON.stringify({ state, next: nextPath }), {
    httpOnly: true,
    sameSite: "lax",
    secure: production,
    maxAge: 10 * 60 * 1000,
    path: "/api/auth/google",
  });
  const redirectUri = `${oauthOrigin(req)}/api/auth/google/callback`;
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state,
    prompt: "select_account",
  });
  res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
});
app.get("/api/auth/google/callback", loginLimit, async (req, res) => {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const rawCookie = (req.headers.cookie || "")
    .split(";")
    .map((v) => v.trim())
    .find((v) => v.startsWith("eatone_oauth_state="))
    ?.slice("eatone_oauth_state=".length);
  res.clearCookie("eatone_oauth_state", {
    httpOnly: true,
    sameSite: "lax",
    secure: production,
    path: "/api/auth/google",
  });
  let saved = null;
  try {
    saved = rawCookie ? JSON.parse(decodeURIComponent(rawCookie)) : null;
  } catch {
    saved = null;
  }
  const state = String(req.query.state || "");
  const code = String(req.query.code || "");
  const expectedState = String(saved?.state || "");
  const stateMatches =
    Boolean(state) &&
    state.length === expectedState.length &&
    timingSafeEqual(Buffer.from(state), Buffer.from(expectedState));
  if (!clientId || !clientSecret || !code || !stateMatches) {
    return res.redirect(`/login?error=${encodeURIComponent("Google sign-in could not be verified. Please try again.")}`);
  }
  const redirectUri = `${oauthOrigin(req)}/api/auth/google/callback`;
  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
      signal: AbortSignal.timeout(10000),
    });
    const tokenData = await tokenRes.json().catch(() => ({}));
    if (!tokenRes.ok || !tokenData.access_token) {
      return res.redirect(`/login?error=${encodeURIComponent("Google sign-in failed. Please try again.")}`);
    }
    const userRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
      signal: AbortSignal.timeout(10000),
    });
    const profile = await userRes.json().catch(() => ({}));
    const email = String(profile.email || "").trim().toLowerCase();
    if (!userRes.ok || !email || !profile.email_verified) {
      return res.redirect(`/login?error=${encodeURIComponent("Please use a verified Google email address.")}`);
    }
    const [existing] = await query("SELECT id, role FROM users WHERE email=?", [email]);
    let userId;
    if (existing) {
      if (existing.role !== "customer") {
        return res.redirect(`/login?error=${encodeURIComponent("Admin accounts must sign in with password at /admin.")}`);
      }
      userId = existing.id;
    } else {
      userId = randomUUID();
      const name = String(profile.name || email.split("@")[0] || "EatOne Friend").trim().slice(0, 80) || "EatOne Friend";
      const randomSecret = await hashPassword(randomBytes(32).toString("hex"));
      await query(
        "INSERT INTO users(id,email,name,password,role,created_at) VALUES(?,?,?,?,?,?)",
        [userId, email, name, randomSecret, "customer", now()],
      );
    }
    await createSession(res, userId);
    res.redirect(safeNextPath(saved?.next));
  } catch {
    res.redirect(`/login?error=${encodeURIComponent("Google sign-in is temporarily unavailable.")}`);
  }
});
app.post("/api/track-order", publicActionLimit, async (req, res) => {
  const id = str(req.body.orderId, "Order ID", 5, 30).toUpperCase();
  const phone = str(req.body.phone, "Phone", 10, 15);
  if (!/^[6-9]\d{9}$/.test(phone)) throw fail("Enter a valid 10-digit Indian mobile number.");
  const [row] = await query("SELECT * FROM orders WHERE id=?", [id]);
  if (!row) throw fail("No order matched those details.", 404);
  const order = parseOrder(row);
  if (order.address.phone !== phone) throw fail("No order matched those details.", 404);
  delete order.address;
  delete order.user_id;
  delete order.payment_id;
  delete order.provider_order_id;
  delete order.idempotency_key;
  res.json({ order });
});
app.post("/api/coupons/validate", publicActionLimit, async (req, res) => {
  const code = str(req.body.code, "Coupon code", 2, 40).toUpperCase();
  const store = await settings();
  const active = String(store.couponCode || "").trim().toUpperCase();
  const percent = Number(store.couponPercent || 0);
  if (!active || code !== active || !Number.isInteger(percent) || percent < 1 || percent > 90)
    throw fail("That coupon is not active.", 404);
  res.json({ code: active, percent });
});
app.post("/api/auth/register", loginLimit, async (req, res) => {
  const email = emailValue(req.body.email);
  const name = str(req.body.name, "Name", 2, 80);
  const password = str(req.body.password, "Password", 12, 128);
  const id = randomUUID();
  const hash = await hashPassword(password);
  try {
    await transaction((q) =>
      q(
        "INSERT INTO users(id,email,name,password,role,created_at) VALUES(?,?,?,?,?,?)",
        [id, email, name, hash, "customer", now()],
      ),
    );
  } catch (e) {
    if (e.code === "23505" || e.code === "ERR_SQLITE_ERROR")
      throw fail(
        "An account with this email may already exist. Please sign in.",
      );
    throw e;
  }
  await createSession(res, id);
  res.clearCookie("eatone_guest", { httpOnly: true, sameSite: "lax", secure: production, path: "/api" });
  res.status(201).json({ user: { id, email, name, role: "customer" } });
});
app.post("/api/auth/login", loginLimit, async (req, res) => {
  const email = emailValue(req.body.email);
  const password = str(req.body.password, "Password", 1, 128);
  const [u] = await query("SELECT * FROM users WHERE email=?", [email]);
  const dummy = "a".repeat(32) + ":" + "0".repeat(128);
  const valid = await checkPassword(password, u?.password || dummy);
  if (!u || u.role === "guest" || !valid) throw fail("Email or password is incorrect.", 401);
  await createSession(res, u.id);
  res.clearCookie("eatone_guest", { httpOnly: true, sameSite: "lax", secure: production, path: "/api" });
  res.json({ user: { id: u.id, email: u.email, name: u.name, role: u.role } });
});
app.post("/api/auth/logout", async (req, res) => {
  if (req.sessionDigest)
    await query("DELETE FROM sessions WHERE token=?", [req.sessionDigest]);
  res.clearCookie("eatone_session", {
    httpOnly: true,
    sameSite: "lax",
    secure: production,
    path: "/",
  });
  res.clearCookie("eatone_guest", {
    httpOnly: true,
    sameSite: "lax",
    secure: production,
    path: "/api",
  });
  res.json({ ok: true });
});
app.put("/api/auth/password", requireUser, loginLimit, async (req, res) => {
  const old = str(req.body.currentPassword, "Current password", 1, 128);
  const next = str(req.body.password, "New password", 12, 128);
  const [u] = await query("SELECT password FROM users WHERE id=?", [
    req.user.id,
  ]);
  if (!(await checkPassword(old, u.password)))
    throw fail("Current password is incorrect.", 401);
  const hash = await hashPassword(next);
  await transaction(async (q) => {
    await q("UPDATE users SET password=? WHERE id=?", [hash, req.user.id]);
    await q("DELETE FROM sessions WHERE user_id=?", [req.user.id]);
  });
  await createSession(res, req.user.id);
  res.json({ ok: true });
});
function hashOtp(otp) {
  const salt = randomBytes(16).toString("hex");
  const digest = scryptSync(otp, salt, 32).toString("hex");
  return `${salt}:${digest}`;
}
function checkOtp(otp, stored) {
  const [salt, expectedHex] = String(stored || "").split(":");
  if (!salt || !expectedHex) return false;
  const actual = scryptSync(otp, salt, 32);
  const expected = Buffer.from(expectedHex, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
app.post("/api/auth/forgot-password", otpLimit, async (req, res) => {
  const email = emailValue(req.body?.email);
  const [u] = await query(
    "SELECT id,role FROM users WHERE email=?",
    [email],
  );
  if (u && u.role !== "guest") {
    const otp = String(randomInt(100000, 1000000));
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
    await query(
      "INSERT INTO password_resets(email,otp_hash,expires_at,attempts,created_at) VALUES(?,?,?,0,?) ON CONFLICT(email) DO UPDATE SET otp_hash=excluded.otp_hash, expires_at=excluded.expires_at, attempts=0, created_at=excluded.created_at",
      [email, hashOtp(otp), expiresAt, now()],
    );
    await sendOtpEmail(email, otp);
  }
  res.json({
    ok: true,
    message:
      "If an account exists for that email, a 6-digit reset code has been sent.",
  });
});
app.post("/api/auth/reset-password", otpLimit, async (req, res) => {
  const email = emailValue(req.body?.email);
  const otp = str(req.body?.otp, "OTP", 6, 6);
  if (!/^\d{6}$/.test(otp)) throw fail("Enter the 6-digit OTP sent to your email.");
  const nextPassword = str(req.body?.password, "New password", 12, 128);
  const [record] = await query(
    "SELECT * FROM password_resets WHERE email=?",
    [email],
  );
  if (!record || record.expires_at <= now()) {
    if (record) await query("DELETE FROM password_resets WHERE email=?", [email]);
    throw fail("That OTP has expired or is invalid. Request a new code.", 400);
  }
  if (Number(record.attempts) >= 5) {
    await query("DELETE FROM password_resets WHERE email=?", [email]);
    throw fail("Too many incorrect OTP attempts. Request a new code.", 429);
  }
  if (!checkOtp(otp, record.otp_hash)) {
    const nextAttempts = Number(record.attempts) + 1;
    if (nextAttempts >= 5) {
      await query("DELETE FROM password_resets WHERE email=?", [email]);
      throw fail("Too many incorrect OTP attempts. Request a new code.", 429);
    }
    await query("UPDATE password_resets SET attempts=? WHERE email=?", [
      nextAttempts,
      email,
    ]);
    throw fail("Incorrect OTP. Please check your email and try again.", 400);
  }
  const [u] = await query("SELECT id,role FROM users WHERE email=?", [email]);
  if (!u || u.role === "guest") throw fail("Account not found.", 404);
  const hash = await hashPassword(nextPassword);
  await transaction(async (q) => {
    await q("UPDATE users SET password=? WHERE id=?", [hash, u.id]);
    await q("DELETE FROM sessions WHERE user_id=?", [u.id]);
    await q("DELETE FROM password_resets WHERE email=?", [email]);
  });
  res.json({ ok: true, message: "Password updated. You can sign in now." });
});
app.get("/api/products", async (req, res) => {
  const rows = await query(
    "SELECT * FROM products WHERE status='live' ORDER BY featured DESC,created_at DESC",
  );
  res.json({ products: rows.map(parseProduct) });
});
app.get("/api/media/products/:filename", async (req, res) => {
  if (!/^[a-f0-9-]+\.(jpg|png|webp)$/.test(req.params.filename))
    throw fail("Image not found.", 404);
  const result = await get(`products/${req.params.filename}`, { access: "private" });
  if (!result) throw fail("Image not found.", 404);
  if (result.statusCode !== 200) return res.status(304).end();
  res.set({ "Content-Type": result.blob.contentType, "Content-Length": String(result.blob.size), "Cache-Control": "public, max-age=86400", "X-Content-Type-Options": "nosniff" });
  Readable.fromWeb(result.stream).pipe(res);
});
app.post("/api/products/:id/view", async (req, res) => {
  const [product] = await query(
    "SELECT id FROM products WHERE id=? AND status='live'",
    [req.params.id],
  );
  if (!product) throw fail("Product not found.", 404);
  await query(
    "INSERT INTO product_views(id,product_id,viewed_at) VALUES(?,?,?)",
    [randomUUID(), product.id, now()],
  );
  res.json({ ok: true });
});
app.get("/api/wishlist", requireUser, async (req, res) =>
  res.json({
    ids: (
      await query("SELECT product_id FROM wishlist WHERE user_id=?", [
        req.user.id,
      ])
    ).map((x) => x.product_id),
  }),
);
app.put("/api/wishlist/:id", requireUser, async (req, res) => {
  const [p] = await query(
    "SELECT id FROM products WHERE id=? AND status='live'",
    [req.params.id],
  );
  if (!p) throw fail("Product not found.", 404);
  await query(
    "INSERT INTO wishlist(user_id,product_id) VALUES(?,?) ON CONFLICT DO NOTHING",
    [req.user.id, p.id],
  );
  res.json({ ok: true });
});
app.delete("/api/wishlist/:id", requireUser, async (req, res) => {
  await query("DELETE FROM wishlist WHERE user_id=? AND product_id=?", [
    req.user.id,
    req.params.id,
  ]);
  res.json({ ok: true });
});
function addressValue(a) {
  if (!a || typeof a !== "object") throw fail("Delivery address is required.");
  const address = {
    name: str(a.name, "Full name", 2, 80),
    phone: str(a.phone, "Phone", 10, 15),
    line1: str(a.line1, "Address", 5, 200),
    line2: str(a.line2 || "", "Apartment / landmark", 0, 200),
    city: str(a.city, "City", 2, 80),
    state: str(a.state, "State", 2, 80),
    pincode: str(a.pincode, "PIN code", 6, 6),
  };
  if (!/^[6-9]\d{9}$/.test(address.phone))
    throw fail("Enter a valid 10-digit Indian mobile number.");
  if (!/^[1-9]\d{5}$/.test(address.pincode))
    throw fail("Enter a valid Indian PIN code.");
  return address;
}
app.get("/api/address", requireUser, async (req, res) => {
  const [a] = await query("SELECT address FROM addresses WHERE user_id=?", [
    req.user.id,
  ]);
  res.json({ address: a ? JSON.parse(a.address) : null });
});
app.put("/api/address", requireUser, async (req, res) => {
  const a = addressValue(req.body);
  await query(
    "INSERT INTO addresses(user_id,address) VALUES(?,?) ON CONFLICT(user_id) DO UPDATE SET address=excluded.address",
    [req.user.id, JSON.stringify(a)],
  );
  res.json({ address: a });
});
const MAX_PACKS_PER_PRODUCT = 3;
function cartItemsValue(raw) {
  if (!Array.isArray(raw)) throw fail("Cart items must be an array.");
  if (raw.length > 30) throw fail("Cart cannot exceed 30 items.");
  const seen = new Map();
  const perProduct = new Map();
  for (const x of raw) {
    if (!x || typeof x !== "object") throw fail("Invalid cart item.");
    const id = str(x.id, "Product", 1, 80);
    const weight = x.weight ? str(x.weight, "Pack size", 1, 50) : "";
    const quantity = int(x.quantity, "Quantity", 1, MAX_PACKS_PER_PRODUCT);
    const nextProductTotal = (perProduct.get(id) || 0) + quantity;
    if (nextProductTotal > MAX_PACKS_PER_PRODUCT) {
      throw fail(`Maximum ${MAX_PACKS_PER_PRODUCT} packs per product. Contact us on WhatsApp for bulk orders.`);
    }
    perProduct.set(id, nextProductTotal);
    const key = `${id}::${normWeight(weight)}`;
    const prev = seen.get(key);
    seen.set(key, {
      id,
      ...(weight ? { weight } : {}),
      quantity: (prev ? prev.quantity : 0) + quantity,
    });
  }
  return [...seen.values()];
}
app.get("/api/cart", requireUser, async (req, res) => {
  const [row] = await query("SELECT items FROM carts WHERE user_id=?", [
    req.user.id,
  ]);
  let items = [];
  if (row?.items) {
    try {
      const parsed = JSON.parse(row.items);
      if (Array.isArray(parsed)) items = parsed;
    } catch {
      items = [];
    }
  }
  res.json({ items });
});
app.put("/api/cart", requireUser, async (req, res) => {
  const items = cartItemsValue(req.body?.items);
  await query(
    "INSERT INTO carts(user_id,items,updated_at) VALUES(?,?,?) ON CONFLICT(user_id) DO UPDATE SET items=excluded.items, updated_at=excluded.updated_at",
    [req.user.id, JSON.stringify(items), now()],
  );
  res.json({ items });
});
app.delete("/api/cart", requireUser, async (req, res) => {
  await query("DELETE FROM carts WHERE user_id=?", [req.user.id]);
  res.json({ ok: true });
});
async function orderHistory(ownerId, { maskGuestAddress = false } = {}) {
  await expireAbandonedOrders();
  return (await query(
    "SELECT * FROM orders WHERE user_id=? AND payment_status NOT IN ('pending', 'failed', 'expired') ORDER BY created_at DESC",
    [ownerId],
  )).map((row) => sanitizeCustomerOrder(parseOrder(row), { maskGuestAddress }));
}
app.get("/api/orders", requireUser, async (req, res) => {
  res.json({ orders: await orderHistory(req.user.id) });
});
app.get("/api/guest/orders", async (req, res) => {
  if (req.user) return res.json({ orders: [] });
  const guest = await authenticateGuest(req);
  res.json({ orders: guest ? await orderHistory(guest.id, { maskGuestAddress: true }) : [] });
});
async function razorpay(route, body) {
  const key = process.env.RAZORPAY_KEY_ID,
    secret = process.env.RAZORPAY_KEY_SECRET;
  if (!key || !secret)
    throw fail("Online payments are not configured yet.", 503);
  const response = await fetch("https://api.razorpay.com/v1/" + route, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization:
        "Basic " + Buffer.from(`${key}:${secret}`).toString("base64"),
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15000),
  });
  const data = await response.json();
  if (!response.ok)
    throw fail("Payment provider is unavailable. Please try again.", 502);
  return data;
}
function verifyHmac(body, secret, signature) {
  if (typeof signature !== "string" || !/^[a-f0-9]{64}$/i.test(signature))
    return false;
  const expected = createHmac("sha256", secret).update(body).digest();
  return timingSafeEqual(expected, Buffer.from(signature, "hex"));
}
async function markPaid(providerId, payment) {
  return transaction(async (q) => {
    const [o] = await q(
      "SELECT * FROM orders WHERE provider_order_id=?" +
        (postgres ? " FOR UPDATE" : ""),
      [providerId],
    );
    if (!o) throw fail("Order not found.", 404);
    if (
      payment.status !== "captured" ||
      payment.currency !== "INR" ||
      Number(payment.amount) !== Number(o.total) ||
      payment.order_id !== providerId
    )
      throw fail("Payment amount or status could not be verified.", 400);
    if (o.payment_status === "paid") return parseOrder(o);
    if (o.status !== "pending")
      throw fail("Order requires payment reconciliation.", 409);
    await q(
      "UPDATE orders SET payment_status='paid',status='confirmed',payment_id=? WHERE id=?",
      [payment.id, o.id],
    );
    return parseOrder({
      ...o,
      payment_status: "paid",
      status: "confirmed",
      payment_id: payment.id,
    });
  });
}
app.post("/api/checkout/guest-session", loginLimit, async (req, res) => {
  if (!req.user && !(await authenticateGuest(req))) {
    const id = randomUUID();
    await query("INSERT INTO users(id,email,name,password,role,created_at) VALUES(?,?,?,?,?,?)", [
      id, `${id}@guest.eatone.invalid`, "Guest checkout", await hashPassword(randomUUID()), "guest", now(),
    ]);
    await createSession(res, id, { guest: true });
  }
  res.json({ ok: true });
});

const ownsOrder = (req, order) =>
  order && (order.user_id === req.user?.id || order.user_id === req.guest?.id);

app.post("/api/checkout", checkoutLimit, requireOrderOwnerSession, async (req, res) => {
  const owner = req.user || req.guest;
  await expireAbandonedOrders();
  if (
    paymentMode === "disabled" ||
    (paymentMode !== "test" && paymentMode !== "razorpay" && paymentMode !== "upi_manual")
  )
    throw fail("Checkout opens soon. Please contact us on WhatsApp.", 503);
  if (
    paymentMode === "razorpay" &&
    (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET)
  )
    throw fail("Online payments are not configured yet.", 503);
  if (paymentMode === "upi_manual") {
    const storeSettings = await settings();
    if (!storeSettings.upiId && !storeSettings.upiQrImage)
      throw fail("UPI payment details are not configured yet.", 503);
    if (!privateBlobConfigured)
      throw fail("Checkout is temporarily unavailable. Please contact EatOne.", 503);
  }
  const address = addressValue(req.body.address);
  const key = str(req.body.idempotencyKey, "Checkout key", 16, 100);
  if (
    !Array.isArray(req.body.items) ||
    !req.body.items.length ||
    req.body.items.length > 30
  )
    throw fail("Add between 1 and 30 items.");
  const cart = new Map();
  const perProduct = new Map();
  for (const x of req.body.items) {
    const id = str(x.id, "Product", 1, 80);
    const weight = x.weight ? str(x.weight, "Pack size", 1, 50) : "";
    const cartKey = `${id}::${normWeight(weight)}`;
    if (cart.has(cartKey)) throw fail("Duplicate cart item.");
    const quantity = int(x.quantity, "Quantity", 1, MAX_PACKS_PER_PRODUCT);
    const nextTotal = (perProduct.get(id) || 0) + quantity;
    if (nextTotal > MAX_PACKS_PER_PRODUCT) {
      throw fail(`Maximum ${MAX_PACKS_PER_PRODUCT} packs per product. Contact us on WhatsApp for bulk orders.`);
    }
    perProduct.set(id, nextTotal);
    cart.set(cartKey, { id, weight, quantity });
  }
  let order = await transaction(async (q) => {
    const [existing] = await q("SELECT * FROM orders WHERE idempotency_key=?", [
      key,
    ]);
    if (existing) {
      if (existing.user_id !== owner.id)
        throw fail("Invalid checkout key.", 409);
      return parseOrder(existing);
    }
    if (paymentMode === "razorpay" || paymentMode === "upi_manual") {
      const priorPending = await q(
        "SELECT id, items FROM orders WHERE user_id=? AND status='pending' AND payment_status='pending' ORDER BY created_at ASC" +
          (postgres ? " FOR UPDATE" : ""),
        [owner.id],
      );
      if (priorPending.length >= 3) {
        for (const old of priorPending.slice(0, priorPending.length - 2)) {
          await q(
            "UPDATE orders SET status='canceled', payment_status='expired' WHERE id=?",
            [old.id],
          );
          let oldItems = [];
          try {
            oldItems = JSON.parse(old.items);
          } catch {
            oldItems = [];
          }
          for (const item of oldItems) {
            await q("UPDATE products SET stock=stock-? WHERE id=?", [
              -Number(item.quantity || 0),
              item.id,
            ]);
          }
        }
      }
    }
    const items = [];
    let subtotal = 0;
    const productCache = new Map();
    const qtyByProduct = new Map();
    for (const entry of [...cart.values()].sort((a, b) => a.id.localeCompare(b.id) || a.weight.localeCompare(b.weight))) {
      let p = productCache.get(entry.id);
      if (!p) {
        [p] = await q(
          "SELECT * FROM products WHERE id=?" + (postgres ? " FOR UPDATE" : ""),
          [entry.id],
        );
        productCache.set(entry.id, p || null);
      }
      if (!p || p.status !== "live")
        throw fail("An item is no longer available.", 409);
      const nextTotalQty = (qtyByProduct.get(entry.id) || 0) + entry.quantity;
      if (p.stock < nextTotalQty)
        throw fail(`${p.name}: only ${p.stock} available.`, 409);
      qtyByProduct.set(entry.id, nextTotalQty);

      const variants = parseVariants(p.variants);
      let unitPrice = Number(p.price);
      let unitWeight = p.weight;
      if (entry.weight) {
        const match = variants.find((v) => normWeight(v.weight) === normWeight(entry.weight));
        if (match) {
          unitPrice = Number(match.price);
          unitWeight = match.weight;
        } else if (normWeight(p.weight) !== normWeight(entry.weight)) {
          throw fail("Selected pack size is unavailable.", 409);
        }
      }
      items.push({
        id: entry.id,
        name: p.name,
        quantity: entry.quantity,
        price: unitPrice,
        weight: unitWeight,
        image: p.image,
      });
      subtotal += unitPrice * entry.quantity;
    }
    let shipping;
    try {
      shipping = calculateShipping(items, address).fee;
    } catch (error) {
      throw fail(error.message);
    }
    let couponCode = "";
    let discount = 0;
    if (req.body.couponCode) {
      const requested = str(req.body.couponCode, "Coupon code", 2, 40).toUpperCase();
      const store = await settings(q);
      const active = String(store.couponCode || "").trim().toUpperCase();
      const percent = Number(store.couponPercent || 0);
      if (!active || requested !== active || !Number.isInteger(percent) || percent < 1 || percent > 90)
        throw fail("That coupon is not active.", 409);
      couponCode = active;
      discount = Math.floor((subtotal * percent) / 100);
    }
    const id = "EO-" + randomUUID().slice(0, 8).toUpperCase();
    for (const [productId, quantity] of qtyByProduct.entries())
      await q("UPDATE products SET stock=stock-? WHERE id=?", [
        quantity,
        productId,
      ]);
    const o = {
      id,
      user_id: owner.id,
      items: JSON.stringify(items),
      address: JSON.stringify(address),
      total: subtotal - discount + shipping,
      shipping,
      coupon_code: couponCode,
      discount,
      status: paymentMode === "test" ? "confirmed" : "pending",
      payment_status: paymentMode === "test" ? "test_paid" : "pending",
      payment_mode: paymentMode,
      idempotency_key: key,
      provider_order_id: null,
      payment_id: null,
      tracking: "",
      created_at: now(),
    };
    await q(
      "INSERT INTO orders(id,user_id,items,address,total,shipping,coupon_code,discount,status,payment_status,payment_mode,idempotency_key,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)",
      [
        id,
        owner.id,
        o.items,
        o.address,
        o.total,
        shipping,
        couponCode,
        discount,
        o.status,
        o.payment_status,
        paymentMode,
        key,
        o.created_at,
      ],
    );
    return parseOrder(o);
  });
  if (order.payment_mode === "razorpay" && order.payment_status === "pending") {
    // Lock the row across the provider call so concurrent retries create one provider order.
    order = await transaction(async (q) => {
      const [o] = await q(
        "SELECT * FROM orders WHERE id=?" + (postgres ? " FOR UPDATE" : ""),
        [order.id],
      );
      if (!o.provider_order_id) {
        const p = await razorpay("orders", {
          amount: Number(o.total),
          currency: "INR",
          receipt: o.id,
        });
        await q("UPDATE orders SET provider_order_id=? WHERE id=?", [
          p.id,
          o.id,
        ]);
        o.provider_order_id = p.id;
      }
      return parseOrder(o);
    });
  }
  res.json({
    order,
    keyId: paymentMode === "razorpay" ? process.env.RAZORPAY_KEY_ID : undefined,
  });
});
const proofUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: imageUploadMaxBytes, files: 1 },
});
app.post(
  "/api/orders/:id/payment-proof",
  requireOrderOwnerSession,
  paymentActionLimit,
  proofUpload.single("image"),
  async (req, res) => {
    const reference = str(req.body.reference, "UPI transaction ID", 6, 100);
    if (!/^[a-zA-Z0-9_-]+$/.test(reference))
      throw fail("Enter a valid UPI transaction/reference ID.");
    const b = req.file?.buffer;
    if (!b) throw fail("Add the payment screenshot.");
    let ext;
    if (b.subarray(0, 3).equals(Buffer.from([255, 216, 255]))) ext = "jpg";
    else if (b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) ext = "png";
    else if (b.subarray(0, 4).toString() === "RIFF" && b.subarray(8, 12).toString() === "WEBP") ext = "webp";
    else throw fail("Use a JPG, PNG, or WebP screenshot.");
    const [order] = await query("SELECT * FROM orders WHERE id=?", [req.params.id]);
    if (!ownsOrder(req, order)) throw fail("Order not found.", 404);
    if (order.status !== "pending" || order.payment_mode !== "upi_manual" || !["pending", "rejected"].includes(order.payment_status))
      throw fail("This order is not waiting for UPI proof.", 409);
    const duplicate = await query("SELECT id FROM orders WHERE payment_id=? AND id<>?", [reference, order.id]);
    if (duplicate.length) throw fail("That transaction ID was already submitted.", 409);
    const filename = randomUUID() + "." + ext;
    if (!privateBlobConfigured)
      throw fail("Payment proof storage is temporarily unavailable. Please contact EatOne.", 503);
    const blob = await put(`payment-proofs/${filename}`, b, {
      access: "private",
      addRandomSuffix: false,
      contentType: ext === "jpg" ? "image/jpeg" : `image/${ext}`,
    });
    let updated;
    try {
      updated = await transaction(async (q) => {
        const [current] = await q(
          "SELECT * FROM orders WHERE id=?" + (postgres ? " FOR UPDATE" : ""),
          [order.id],
        );
        if (current?.status !== "pending" || !["pending", "rejected"].includes(current.payment_status))
          throw fail("This order is no longer waiting for UPI proof. Contact EatOne if you already paid.", 409);
        await q(
          "UPDATE orders SET payment_status='awaiting_verification',payment_id=?,provider_order_id=? WHERE id=?",
          [reference, blob.pathname, order.id],
        );
        return { ...current, payment_status: "awaiting_verification", payment_id: reference, provider_order_id: blob.pathname };
      });
    } catch (error) {
      await del(blob.pathname).catch(() => console.error("Unused payment proof cleanup failed."));
      throw error;
    }
    const parsedOrder = parseOrder(updated);
    const storeSettings = await settings().catch(() => ({}));
    if (req.user?.email) {
      await sendOrderPlacedEmail({ to: req.user.email, order: parsedOrder });
    }
    await sendAdminOrderAlertEmail({
      to: storeSettings.contactEmail || process.env.ADMIN_EMAIL,
      order: parsedOrder,
      event: "UPI payment proof submitted",
    });
    res.json({
      order: sanitizeCustomerOrder(parsedOrder, { maskGuestAddress: !req.user }),
    });
  },
);
app.post("/api/orders/:id/cancel", requireOrderOwnerSession, async (req, res) => {
  const cancelled = await transaction(async (q) => {
    const [o] = await q(
      "SELECT * FROM orders WHERE id=?" + (postgres ? " FOR UPDATE" : ""),
      [req.params.id],
    );
    if (!ownsOrder(req, o)) throw fail("Order not found.", 404);
    if (o.status !== "pending" || !["pending", "rejected"].includes(o.payment_status)) {
      throw fail("Only unpaid pending orders can be canceled.", 409);
    }
    await q("UPDATE orders SET status='canceled',payment_status='canceled' WHERE id=?", [o.id]);
    let items = [];
    try { items = JSON.parse(o.items); } catch { items = []; }
    for (const item of items) {
      await q("UPDATE products SET stock=stock-? WHERE id=?", [-Number(item.quantity || 0), item.id]);
    }
    return parseOrder({ ...o, status: "canceled", payment_status: "canceled" });
  });
  res.json({
    order: sanitizeCustomerOrder(cancelled, { maskGuestAddress: !req.user }),
  });
});
app.post("/api/payments/verify", requireOrderOwnerSession, async (req, res) => {
  if (paymentMode !== "razorpay" || !process.env.RAZORPAY_KEY_SECRET)
    throw fail("Online payments are unavailable.", 503);
  const id = str(req.body.razorpay_order_id, "Payment order", 5, 100),
    pid = str(req.body.razorpay_payment_id, "Payment", 5, 100);
  const [o] = await query(
    "SELECT * FROM orders WHERE provider_order_id=?",
    [id],
  );
  if (!ownsOrder(req, o)) throw fail("Order not found.", 404);
  if (
    !verifyHmac(
      `${id}|${pid}`,
      process.env.RAZORPAY_KEY_SECRET,
      req.body.razorpay_signature,
    )
  )
    throw fail("Payment signature could not be verified.");
  const p = await razorpay(`payments/${encodeURIComponent(pid)}`);
  const paidOrder = await markPaid(id, p);
  const storeSettings = await settings().catch(() => ({}));
  if (req.user?.email) {
    await sendOrderPlacedEmail({ to: req.user.email, order: paidOrder });
  }
  await sendAdminOrderAlertEmail({
    to: storeSettings.contactEmail || process.env.ADMIN_EMAIL,
    order: paidOrder,
    event: "New paid order (Razorpay)",
  });
  res.json({
    order: sanitizeCustomerOrder(paidOrder, { maskGuestAddress: !req.user }),
  });
});
app.post(
  "/api/orders/:id/payment-session",
  requireOrderOwnerSession,
  paymentActionLimit,
  async (req, res) => {
    if (paymentMode !== "razorpay")
      throw fail("Online payments are unavailable.", 503);
    const order = await transaction(async (q) => {
      const [o] = await q(
        "SELECT * FROM orders WHERE id=?" + (postgres ? " FOR UPDATE" : ""),
        [req.params.id],
      );
      if (!ownsOrder(req, o)) throw fail("Order not found.", 404);
      if (
        o.payment_mode !== "razorpay" ||
        o.payment_status !== "pending" ||
        o.status !== "pending"
      )
        throw fail("This order does not need a payment.", 409);
      if (!o.provider_order_id) {
        const p = await razorpay("orders", {
          amount: Number(o.total),
          currency: "INR",
          receipt: o.id,
        });
        await q("UPDATE orders SET provider_order_id=? WHERE id=?", [
          p.id,
          o.id,
        ]);
        o.provider_order_id = p.id;
      }
      return parseOrder(o);
    });
    res.json({ order, keyId: process.env.RAZORPAY_KEY_ID });
  },
);
app.post("/api/orders/:id/reconcile", requireOrderOwnerSession, async (req, res) => {
  const [o] = await query("SELECT * FROM orders WHERE id=?", [req.params.id]);
  if (!o || (!ownsOrder(req, o) && req.user?.role !== "admin"))
    throw fail("Order not found.", 404);
  if (o.payment_mode !== "razorpay" || !o.provider_order_id)
    throw fail("No provider payment to check.");
  const data = await razorpay(
    `orders/${encodeURIComponent(o.provider_order_id)}/payments`,
  );
  const captured = data.items.find((p) => p.status === "captured");
  if (!captured)
    throw fail(
      "No captured payment yet. Stock stays reserved for this order.",
      409,
    );
  res.json({ order: await markPaid(o.provider_order_id, captured) });
});
app.post("/api/subscribe", publicActionLimit, async (req, res) => {
  const email = emailValue(req.body.email);
  if (req.body.consent !== true) throw fail("Please agree to receive updates.");
  await query(
    "INSERT INTO subscribers(email,created_at) VALUES(?,?) ON CONFLICT DO NOTHING",
    [email, now()],
  );
  res.json({ ok: true });
});
app.use("/api/admin", requireUser, requireAdmin);
app.get("/api/admin/orders/:id/payment-proof-file", async (req, res) => {
  const [order] = await query("SELECT * FROM orders WHERE id=?", [req.params.id]);
  if (!order || !order.provider_order_id?.startsWith("payment-proofs/"))
    throw fail("Payment proof not found.", 404);
  const result = await get(order.provider_order_id, { access: "private" });
  if (!result) throw fail("Payment proof not found.", 404);
  if (result.statusCode !== 200) return res.status(304).end();
  res.set({ "Content-Type": result.blob.contentType, "Content-Length": String(result.blob.size), "Cache-Control": "private, no-store", "Content-Disposition": "inline", "X-Content-Type-Options": "nosniff" });
  Readable.fromWeb(result.stream).pipe(res);
});
app.get("/api/admin/products", async (req, res) =>
  res.json({
    products: (
      await query("SELECT * FROM products ORDER BY created_at DESC")
    ).map(parseProduct),
  }),
);
app.get("/api/admin/orders", async (req, res) => {
  await expireAbandonedOrders();
  res.json({
    orders: (
      await query(
        "SELECT o.*,u.email FROM orders o JOIN users u ON u.id=o.user_id ORDER BY o.created_at DESC",
      )
    ).map(parseOrder),
  });
});
app.get("/api/admin/insights", async (req, res) => {
  const databaseStarted = Date.now();
  const currentStart = Date.now() - 30 * 86400000;
  const previousStart = Date.now() - 60 * 86400000;
  const [products, orderRows, viewRows] = await Promise.all([
    query("SELECT * FROM products ORDER BY created_at DESC"),
    query(
      "SELECT items,created_at FROM orders WHERE payment_status='paid' AND created_at>=?",
      [new Date(previousStart).toISOString()],
    ),
    query("SELECT product_id,viewed_at FROM product_views WHERE viewed_at>=?", [
      new Date(currentStart).toISOString(),
    ]),
  ]);
  const databaseLatencyMs = Date.now() - databaseStarted;
  const stats = new Map(
    products.map((p) => [
      p.id,
      {
        id: p.id,
        name: p.name,
        category: p.category,
        status: p.status,
        price: Number(p.price),
        mrp: Number(p.mrp),
        stock: Number(p.stock),
        image: p.image,
        views30: 0,
        units30: 0,
        previousUnits30: 0,
        revenue30: 0,
        paidOrders30: 0,
      },
    ]),
  );
  for (const view of viewRows) {
    const product = stats.get(view.product_id);
    if (product && Date.parse(view.viewed_at) >= currentStart)
      product.views30++;
  }
  for (const order of orderRows) {
    const created = Date.parse(order.created_at);
    let items;
    try {
      items = JSON.parse(order.items);
    } catch {
      continue;
    }
    for (const item of items) {
      const product = stats.get(item.id);
      if (!product) continue;
      const quantity = Number(item.quantity) || 0;
      if (created >= currentStart) {
        product.units30 += quantity;
        product.revenue30 += quantity * (Number(item.price) || product.price);
        product.paidOrders30++;
      } else if (created >= previousStart) product.previousUnits30 += quantity;
    }
  }
  const categoryPrices = new Map();
  for (const product of stats.values()) {
    if (product.status !== "live") continue;
    const prices = categoryPrices.get(product.category) || [];
    prices.push(product.price);
    categoryPrices.set(product.category, prices);
  }
  const median = (values) => {
    const sorted = [...values].sort((a, b) => a - b);
    const middle = Math.floor(sorted.length / 2);
    return sorted.length % 2
      ? sorted[middle]
      : Math.round((sorted[middle - 1] + sorted[middle]) / 2);
  };
  const performance = [...stats.values()]
    .map((product) => {
      const categoryMedian = median(
        categoryPrices.get(product.category) || [product.price],
      );
      const conversionRate = product.views30
        ? (product.paidOrders30 / product.views30) * 100
        : null;
      const change = product.previousUnits30
        ? ((product.units30 - product.previousUnits30) /
            product.previousUnits30) *
          100
        : product.units30
          ? 100
          : 0;
      let priceDirection = "hold";
      let suggestion = "Keep the price steady while more sales data builds.";
      if (product.status !== "live") {
        suggestion =
          "Publish only after the product details and stock are ready.";
      } else if (product.stock === 0) {
        suggestion =
          "Restock before promotion so demand does not lead to lost sales.";
      } else if (product.stock < 10 && product.units30 > 0) {
        suggestion =
          "Restock soon; this product is selling and inventory is low.";
      } else if (product.views30 >= 20 && product.paidOrders30 === 0) {
        if (product.price > categoryMedian * 1.12) {
          priceDirection = "down";
          suggestion =
            "Consider a small 5–8% price test; views are not becoming paid orders and this price is above the category median.";
        } else {
          suggestion =
            "Keep the price for now; improve the first photo, description, trust details, or offer before testing a discount.";
        }
      } else if (
        product.units30 >= 5 &&
        conversionRate !== null &&
        conversionRate >= 5 &&
        product.price < categoryMedian * 0.88
      ) {
        priceDirection = "up";
        suggestion =
          "Demand is healthy and the price is below the category median; test a small 3–5% increase on new traffic.";
      } else if (product.views30 < 20) {
        suggestion =
          "Not enough product-page traffic yet. Feature it, share its direct link, and collect more data before changing price.";
      }
      return {
        ...product,
        conversionRate:
          conversionRate === null ? null : Number(conversionRate.toFixed(1)),
        salesChangePercent: Number(change.toFixed(1)),
        categoryMedian,
        priceDirection,
        suggestion,
      };
    })
    .sort((a, b) => b.revenue30 - a.revenue30 || b.views30 - a.views30);
  const razorpayParts = [
    process.env.RAZORPAY_KEY_ID,
    process.env.RAZORPAY_KEY_SECRET,
    process.env.RAZORPAY_WEBHOOK_SECRET,
  ].filter(Boolean).length;
  const storeSettings = await settings().catch(() => ({}));
  const upiReady =
    privateBlobConfigured &&
    Boolean(storeSettings.upiId || storeSettings.upiQrImage);
  const services = [
    {
      key: "api",
      name: "Application server",
      status: "green",
      detail: "Admin API responded successfully.",
    },
    {
      key: "database",
      name: mongo
        ? "MongoDB Atlas database"
        : postgres
          ? "PostgreSQL database"
          : "SQLite (local) database",
      status: databaseLatencyMs < 800 ? "green" : "orange",
      detail: `Connected in ${databaseLatencyMs} ms.`,
    },
    {
      key: "storage",
      name: "Product image storage",
      status: privateBlobConfigured ? "green" : "orange",
      detail: privateBlobConfigured
        ? "Permanent cloud uploads are configured."
        : "Bundled images work; permanent admin uploads still need Vercel Blob.",
    },
    {
      key: "payments",
      name: paymentMode === "upi_manual" ? "Manual UPI verification" : "Razorpay payments",
      status:
        (paymentMode === "upi_manual" && upiReady) || (paymentMode === "razorpay" && razorpayParts === 3)
          ? "green"
          : paymentMode === "razorpay" && razorpayParts > 0
            ? "red"
            : "orange",
      detail:
        paymentMode === "upi_manual"
          ? upiReady
            ? "Customers submit a UPI transaction ID and screenshot; an admin must match each payment before fulfilment."
            : "Add your UPI ID or QR image in Store settings and ensure Vercel Blob is configured."
          : paymentMode === "razorpay" && razorpayParts === 3
          ? "Payment keys and webhook secret are configured."
          : paymentMode === "razorpay" && razorpayParts > 0
            ? "Payment configuration is incomplete."
            : "Checkout is safely disabled until Razorpay is configured.",
    },
  ];
  res.json({
    periodDays: 30,
    generatedAt: now(),
    summary: {
      views30: performance.reduce((sum, p) => sum + p.views30, 0),
      units30: performance.reduce((sum, p) => sum + p.units30, 0),
      revenue30: performance.reduce((sum, p) => sum + p.revenue30, 0),
      lowStock: performance.filter((p) => p.status === "live" && p.stock < 10)
        .length,
    },
    services,
    products: performance,
  });
});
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
  "images",
  "ingredients",
  "allergens",
  "nutrition",
  "benefits",
  "badge",
  "pieces",
  "highlights",
  "shelf_life",
  "storage",
  "status",
  "featured",
];
function isAllowedImageUrl(image) {
  return (
    /^\/uploads\/[a-f0-9-]+\.(jpg|png|webp)$/.test(image) ||
    /^\/api\/media\/products\/[a-f0-9-]+\.(jpg|png|webp)$/.test(image) ||
    /^\/images\/[a-zA-Z0-9._\/-]+$/.test(image) ||
    /^https:\/\/[a-zA-Z0-9.-]+\.public\.blob\.vercel-storage\.com\/[a-zA-Z0-9._\/-]+$/.test(
      image,
    )
  );
}
function productValue(b) {
  const name = str(b.name, "Product name", 2, 100);
  const price = int(b.price, "Price in paise", 100, 10000000);
  const mrp = int(b.mrp || price, "MRP", price, 10000000);
  const status = str(b.status, "Status");
  if (!["draft", "live", "archived"].includes(status))
    throw fail("Invalid product status.");
  const image = str(b.image || "", "Image", 0, 1000);
  if (image && !isAllowedImageUrl(image))
    throw fail("Please upload a product image.");
  if (status === "live" && !image)
    throw fail("Upload a product image before publishing.");
  const images = [];
  if (image) images.push(image);
  if (Array.isArray(b.images)) {
    for (const extra of b.images.slice(0, 6)) {
      const url = str(extra || "", "Gallery image", 0, 1000);
      if (!url) continue;
      if (!isAllowedImageUrl(url)) throw fail("Invalid gallery image URL.");
      if (!images.includes(url)) images.push(url);
    }
  }
  const nutrition = {};
  for (const key of [
    "serving",
    "energy",
    "protein",
    "carbohydrates",
    "sugar",
    "fat",
    "fibre",
  ])
    nutrition[key] = str(b.nutrition?.[key] || "", "Nutrition " + key, 0, 80);
  const variants = [];
  if (Array.isArray(b.variants)) {
    const seenWeights = new Set();
    for (const v of b.variants.slice(0, 10)) {
      const vWeight = str(v.weight, "Variant pack size", 1, 50);
      if (!productWeightGrams(vWeight))
        throw fail(`Invalid pack weight: ${vWeight}`);
      const key = normWeight(vWeight);
      if (seenWeights.has(key))
        throw fail(`Duplicate pack size: ${vWeight}`);
      seenWeights.add(key);
      const vPrice = int(v.price, "Variant price in paise", 100, 10000000);
      const vMrp = int(v.mrp || vPrice, "Variant MRP", vPrice, 10000000);
      const vPieces = str(v.pieces || "", "Variant pieces", 0, 60);
      variants.push({ weight: vWeight, price: vPrice, mrp: vMrp, ...(vPieces ? { pieces: vPieces } : {}) });
    }
  }
  return {
    name,
    slug: (b.slug || name.toLowerCase().replace(/[^a-z0-9]+/g, "-")).slice(
      0,
      120,
    ),
    description: str(b.description, "Description", 10, 5000),
    category: str(b.category, "Category", 2, 80),
    genre: str(b.genre || "Everyday snacking", "Genre", 2, 80),
    price,
    mrp,
    weight: str(b.weight, "Weight", 1, 50),
    variants: JSON.stringify(variants),
    stock: int(b.stock, "Stock", 0, 1000000),
    image,
    images: JSON.stringify(images),
    ingredients: str(b.ingredients, "Ingredients", 1, 3000),
    allergens: str(b.allergens, "Allergens", 1, 1000),
    nutrition: JSON.stringify(nutrition),
    benefits: str(b.benefits || "", "Product highlights", 0, 2000),
    badge: str(b.badge || "", "Badge label", 0, 40),
    pieces: str(b.pieces || "", "Piece count", 0, 40),
    highlights: str(b.highlights || "", "Product promises", 0, 1000),
    shelf_life: str(b.shelf_life, "Shelf life", 1, 200),
    storage: str(b.storage, "Storage", 1, 500),
    status,
    featured: b.featured ? 1 : 0,
  };
}
app.post("/api/admin/products", async (req, res) => {
  const p = productValue(req.body),
    id = randomUUID();
  await transaction((q) =>
    q(
      `INSERT INTO products(id,${fields.join(",")},created_at) VALUES(${Array(
        fields.length + 2,
      )
        .fill("?")
        .join(",")})`,
      [id, ...fields.map((k) => p[k]), now()],
    ),
  );
  res
    .status(201)
    .json({ product: parseProduct({ ...p, id, created_at: now() }) });
});
app.put("/api/admin/products/:id", async (req, res) => {
  const p = productValue(req.body);
  await transaction(async (q) => {
    const [exists] = await q("SELECT id FROM products WHERE id=?", [
      req.params.id,
    ]);
    if (!exists) throw fail("Product not found.", 404);
    await q(
      `UPDATE products SET ${fields.map((k) => k + "=?").join(",")} WHERE id=?`,
      [...fields.map((k) => p[k]), req.params.id],
    );
  });
  res.json({ product: parseProduct({ ...p, id: req.params.id }) });
});
app.delete("/api/admin/products/:id", async (req, res) => {
  const result = await transaction(async (q) => {
    const [product] = await q("SELECT id FROM products WHERE id=?", [
      req.params.id,
    ]);
    if (!product) throw fail("Product not found.", 404);
    const orders = await q("SELECT items FROM orders");
    const wasOrdered = orders.some((order) => {
      try {
        return JSON.parse(order.items).some((item) => item.id === product.id);
      } catch {
        return false;
      }
    });
    if (wasOrdered) {
      await q("UPDATE products SET status='archived' WHERE id=?", [product.id]);
      return { deleted: false, archived: true };
    }
    await q("DELETE FROM products WHERE id=?", [product.id]);
    return { deleted: true, archived: false };
  });
  res.json({ ok: true, ...result });
});
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: imageUploadMaxBytes, files: 1 },
});
app.post("/api/admin/upload", upload.single("image"), async (req, res) => {
  const b = req.file?.buffer;
  if (!b) throw fail("Choose a product image.");
  let ext;
  if (b.subarray(0, 3).equals(Buffer.from([255, 216, 255]))) ext = "jpg";
  else if (
    b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
  )
    ext = "png";
  else if (
    b.subarray(0, 4).toString() === "RIFF" &&
    b.subarray(8, 12).toString() === "WEBP"
  )
    ext = "webp";
  else throw fail("Use a JPG, PNG, or WebP image.");
  const filename = randomUUID() + "." + ext;
  if (privateBlobConfigured) {
    const blob = await put("products/" + filename, b, {
      access: "private",
      addRandomSuffix: false,
      contentType: ext === "jpg" ? "image/jpeg" : `image/${ext}`,
    });
    return res.json({ url: "/api/media/" + blob.pathname });
  }
  await fs.writeFile(path.join(uploadRoot, filename), b, { flag: "wx" });
  res.json({ url: "/uploads/" + filename });
});
app.put("/api/admin/orders/:id", async (req, res) => {
  const status = str(req.body.status, "Order status");
  const allowed = {
    confirmed: ["packing", "canceled"],
    packing: ["shipped", "canceled"],
    shipped: ["delivered"],
    delivered: [],
    canceled: [],
  };
  const tracking = str(req.body.tracking || "", "Tracking", 0, 300);
  const trackingUrl = str(req.body.trackingUrl || "", "Tracking link", 0, 500);
  if (trackingUrl && !/^https?:\/\//i.test(trackingUrl)) {
    throw fail("Tracking link must start with https:// or http://.");
  }
  const updated = await transaction(async (q) => {
    const [o] = await q(
      "SELECT * FROM orders WHERE id=?" + (postgres ? " FOR UPDATE" : ""),
      [req.params.id],
    );
    if (!o) throw fail("Order not found.", 404);
    if (!["paid", "test_paid"].includes(o.payment_status))
      throw fail("Verify payment before fulfilment.", 409);
    if (status !== o.status && !allowed[o.status]?.includes(status))
      throw fail("Invalid order status transition.", 409);
    if (status === "shipped" && !tracking)
      throw fail("Add courier and tracking details before shipping.");
    if (status === "canceled" && o.status !== "canceled") {
      let items = [];
      try { items = JSON.parse(o.items); } catch { items = []; }
      for (const item of items) {
        await q("UPDATE products SET stock=stock-? WHERE id=?", [-Number(item.quantity || 0), item.id]);
      }
    }
    await q("UPDATE orders SET status=?,tracking=?,tracking_url=? WHERE id=?", [
      status,
      tracking,
      trackingUrl,
      o.id,
    ]);
    return { ...o, status, tracking, tracking_url: trackingUrl };
  });
  if (status === "shipped") {
    const [owner] = await query("SELECT email FROM users WHERE id=?", [updated.user_id]);
    if (owner?.email) {
      await sendOrderShippedEmail({ to: owner.email, order: parseOrder(updated) });
    }
  }
  res.json({ ok: true });
});
app.post("/api/admin/orders/:id/verify-payment", async (req, res) => {
  const action = str(req.body.action, "Action");
  if (!["verify", "reject"].includes(action)) throw fail("Invalid payment action.");
  const verifiedOrder = await transaction(async (q) => {
    const [o] = await q("SELECT * FROM orders WHERE id=?" + (postgres ? " FOR UPDATE" : ""), [req.params.id]);
    if (!o) throw fail("Order not found.", 404);
    if (o.status !== "pending" || o.payment_mode !== "upi_manual" || o.payment_status !== "awaiting_verification")
      throw fail("This payment is not awaiting verification.", 409);
    if (action === "verify") {
      await q("UPDATE orders SET payment_status='paid',status='confirmed' WHERE id=?", [o.id]);
      return { ...o, payment_status: "paid", status: "confirmed" };
    }
    await q("UPDATE orders SET payment_status='rejected',payment_id=NULL,provider_order_id=NULL WHERE id=?", [o.id]);
    return { ...o, payment_status: "rejected" };
  });
  if (action === "reject" && verifiedOrder.provider_order_id && privateBlobConfigured) {
    await del(verifiedOrder.provider_order_id).catch(() => {});
  }
  const [owner] = await query("SELECT email FROM users WHERE id=?", [verifiedOrder.user_id]);
  if (owner?.email) {
    await sendPaymentStatusEmail({
      to: owner.email,
      order: parseOrder(verifiedOrder),
      verified: action === "verify",
    });
  }
  res.json({ ok: true });
});
app.get("/api/admin/subscribers", async (req, res) =>
  res.json({
    subscribers: await query(
      "SELECT * FROM subscribers ORDER BY created_at DESC",
    ),
  }),
);
app.put("/api/admin/settings", async (req, res) => {
  const old = await settings();
  const b = req.body;
  for (const k of [
    "announcement",
    "contactEmail",
    "instagram",
    "website",
    "businessName",
    "businessAddress",
    "upiId",
    "upiPayeeName",
    "upiQrImage",
    "fssai",
    "shippingPolicy",
    "refundPolicy",
    "privacyPolicy",
    "terms",
    "couponCode",
    "couponPercent",
  ])
    if (k in b) old[k] = str(b[k], k, 0, 5000);
  if ("whatsapp" in b) {
    const w = str(b.whatsapp, "WhatsApp", 10, 15);
    if (!/^\d+$/.test(w))
      throw fail("WhatsApp number must contain digits only.");
    old.whatsapp = w;
  }
  if ("couponPercent" in b) {
    const pct = Number(b.couponPercent || 0);
    if (!Number.isInteger(pct) || pct < 0 || pct > 90)
      throw fail("Coupon discount must be a whole percentage between 0 and 90.");
    old.couponPercent = String(pct);
  }
  if ("instagramReels" in b) {
    let raw;
    try {
      raw = Array.isArray(b.instagramReels)
        ? b.instagramReels
        : JSON.parse(str(b.instagramReels || "[]", "Instagram Reels", 0, 20000));
    } catch {
      throw fail("Invalid Instagram Reels JSON.");
    }
    if (!Array.isArray(raw)) throw fail("Invalid Instagram Reels list.");
    old.instagramReels = raw.slice(0, 8).map((r) => ({
      url: str(r.url || "https://www.instagram.com/eat.one1/reels/", "Reel URL", 0, 500),
      thumbnail: str(r.thumbnail || "", "Reel thumbnail", 0, 500),
      caption: str(r.caption || "", "Reel caption", 0, 200),
      views: str(r.views || "", "Views label", 0, 40),
    }));
  }
  if ("customerReviews" in b) {
    let raw;
    try {
      raw = Array.isArray(b.customerReviews)
        ? b.customerReviews
        : JSON.parse(str(b.customerReviews || "[]", "Customer reviews", 0, 20000));
    } catch {
      throw fail("Invalid customer reviews JSON.");
    }
    if (!Array.isArray(raw)) throw fail("Invalid customer reviews list.");
    old.customerReviews = raw.slice(0, 8).map((r) => ({
      quote: str(r.quote || "", "Review quote", 4, 400),
      author: str(r.author || "", "Author", 1, 80),
      role: str(r.role || "", "Role or city", 0, 80),
    }));
  }
  if ("productCategories" in b) {
    const raw = Array.isArray(b.productCategories)
      ? b.productCategories
      : String(b.productCategories || "").split(/\r?\n|,/);
    old.productCategories = [...new Set(
      raw
        .map((c) => str(c, "Category", 0, 40))
        .filter((c) => c && c.toLowerCase() !== "all snacks"),
    )].slice(0, 12);
  }
  if ("productOccasions" in b) {
    const raw = Array.isArray(b.productOccasions)
      ? b.productOccasions
      : String(b.productOccasions || "").split(/\r?\n|,/);
    old.productOccasions = [...new Set(
      raw
        .map((o) => str(o, "Occasion", 0, 40))
        .filter((o) => o && o.toLowerCase() !== "all occasions"),
    )].slice(0, 12);
  }
  if ("crunchCards" in b) {
    let raw;
    try {
      raw = Array.isArray(b.crunchCards)
        ? b.crunchCards
        : JSON.parse(str(b.crunchCards || "[]", "Crunch cards", 0, 20000));
    } catch {
      throw fail("Invalid crunch cards JSON.");
    }
    if (!Array.isArray(raw)) throw fail("Invalid crunch cards list.");
    old.crunchCards = raw.slice(0, 6).map((c) => ({
      name: str(c.name || "", "Card category", 1, 60),
      sub: str(c.sub || "", "Card subtitle", 0, 120),
      image: str(c.image || "", "Card image", 0, 500),
      cls: ["peach", "green", "yellow"].includes(c.cls) ? c.cls : "peach",
    }));
  }
  if ("featuredBadgeText" in b) {
    old.featuredBadgeText = str(b.featuredBadgeText || "THE GOOD STUFF", "Featured badge", 0, 40) || "THE GOOD STUFF";
  }
  if ("heroOrder" in b) {
    const raw = Array.isArray(b.heroOrder)
      ? b.heroOrder
      : String(b.heroOrder || "").split(/\r?\n|,/);
    old.heroOrder = [...new Set(raw.map((s) => str(s, "Hero slug", 0, 120)).filter(Boolean))].slice(0, 20);
  }
  await query("UPDATE settings SET value=? WHERE id=?", [
    JSON.stringify(old),
    "store",
  ]);
  res.json({ settings: old });
});
app.post("/api/admin/credentials", async (req, res) => {
  const currentPassword = str(req.body?.currentPassword, "Current password", 1, 128);
  const [u] = await query("SELECT * FROM users WHERE id=?", [req.user.id]);
  if (!u || !(await checkPassword(currentPassword, u.password))) {
    throw fail("Current password is incorrect.", 401);
  }
  const nextEmail = req.body?.email ? emailValue(req.body.email) : u.email;
  if (nextEmail !== u.email) {
    const [taken] = await query("SELECT id FROM users WHERE email=? AND id<>?", [
      nextEmail,
      u.id,
    ]);
    if (taken) throw fail("That email address is already in use.", 409);
  }
  const nextPassword = req.body?.newPassword
    ? await hashPassword(str(req.body.newPassword, "New password", 12, 128))
    : u.password;
  await query("UPDATE users SET email=?, password=? WHERE id=?", [
    nextEmail,
    nextPassword,
    u.id,
  ]);
  if (req.body?.newPassword) {
    await query("DELETE FROM sessions WHERE user_id=?", [u.id]);
    await createSession(res, u.id);
  }
  res.json({
    ok: true,
    user: { id: u.id, email: nextEmail, name: u.name, role: u.role },
  });
});
app.use("/api", (req, res) => {
  if (
    req.method === "GET" &&
    String(req.headers.accept || "").includes("text/html") &&
    !req.xhr
  ) {
    const file = production || process.env.SERVE_BUILT === "true"
      ? path.join(root, "dist/404.html")
      : path.join(root, "public/404.html");
    return res.status(404).sendFile(file, (err) => {
      if (err && !res.headersSent) {
        res.status(404).json({ error: "API route not found." });
      }
    });
  }
  return res.status(404).json({ error: "API route not found." });
});
app.use(
  "/uploads",
  express.static(uploadRoot, {
    maxAge: "1d",
    setHeaders: (res) => res.set("X-Content-Type-Options", "nosniff"),
  }),
);
if (production || process.env.SERVE_BUILT === "true") {
  app.use(express.static(path.join(root, "dist")));
  app.get("/{*path}", (req, res) =>
    res.sendFile(path.join(root, "dist/index.html")),
  );
} else {
  const { createServer } = await import("vite");
  const vite = await createServer({
    root,
    server: {
      middlewareMode: true,
      hmr: { port: Number(process.env.PORT || 3000) + 10000 },
    },
    appType: "spa",
  });
  app.use(vite.middlewares);
}
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  const isDbConflict = !err.status && (err.code === "23505" || err.code === "ERR_SQLITE_ERROR");
  const status =
    err.status ||
    (isDbConflict
      ? 409
      : err instanceof multer.MulterError
        ? 400
        : 500);
  if (status >= 500 || isDbConflict) console.error(err.message);
  const clientError =
    status >= 500
      ? "Something went wrong. Please try again."
      : isDbConflict
        ? "This record already exists or conflicts with an existing entry."
        : err.code === "LIMIT_FILE_SIZE"
          ? imageUploadSizeError
          : err.message;
  if (
    req.method === "GET" &&
    String(req.headers.accept || "").includes("text/html") &&
    !req.xhr
  ) {
    const file = production || process.env.SERVE_BUILT === "true"
      ? path.join(root, "dist/500.html")
      : path.join(root, "public/500.html");
    return res.status(status).sendFile(file, (sendErr) => {
      if (sendErr && !res.headersSent) {
        res.status(status).json({ error: clientError });
      }
    });
  }
  res.status(status).json({ error: clientError });
});
if (!process.env.VERCEL) {
  const port = Number(process.env.PORT) || 3000;
  const server = app.listen(port, process.env.HOST || "127.0.0.1", () =>
    console.log(
      `EatOne is running at http://localhost:${port} (${paymentMode} payments)`,
    ),
  );
  server.on("error", (e) => {
    console.error(e.message);
    process.exit(1);
  });
  setInterval(
    () =>
      query("DELETE FROM sessions WHERE expires_at<?", [now()]).catch((e) =>
        console.error("Session cleanup failed:", e.message),
      ),
    3600000,
  ).unref();
}
export default app;
