import React, { useState, useEffect, useRef } from "react";
import {
  ArrowUpRight,
  ArrowRight,
  Leaf,
  Package,
  MapPin,
  LogOut,
  Heart,
  LayoutDashboard,
  ShieldCheck,
  Check,
  QrCode,
  LockKeyhole,
  UserRound,
} from "lucide-react";
import { useStore, Link, Empty, resolveVariant, cartItemKey } from "./App";
import { api, money } from "./api";
import { imageUploadMaxBytes, imageUploadMaxMB, imageUploadSizeError } from "./upload-limits.js";
import ResumePayment, { paymentScript as loadRazorpay } from "./ResumePayment";
import { calculateShipping } from "./shipping";
const navigate = (to) => {
  history.pushState({}, "", to);
  dispatchEvent(new PopStateEvent("popstate"));
  window.scrollTo(0, 0);
};
export function Login({ admin = false }) {
  const { user, setUser, route, config, toast } = useStore();
  const [mode, setMode] = useState("login"),
    [resetEmail, setResetEmail] = useState(""),
    [info, setInfo] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const register = mode === "register";
  const forgot = mode === "forgot";
  const reset = mode === "reset";
  const params = new URLSearchParams(route.split("?")[1]);
  const oauthError = params.get("error") || "";
  const rawNext = params.get("next");
  const next =
    rawNext?.startsWith("/") && !rawNext.startsWith("//")
      ? rawNext
      : admin || user?.role === "admin"
        ? "/admin"
        : "/account";
  if (user && (!admin || user.role === "admin"))
    return (
      <Empty
        icon={UserRound}
        title={"Hello, " + user.name.split(" ")[0]}
        description="You’re already signed in. Your little snack corner is waiting."
        action={admin ? "Open dashboard" : "Go to your account"}
        to={next}
      />
    );
  return (
    <section className="auth-layout">
      <div className="auth-aside">
        <span className="eyebrow">YOUR HAPPY LITTLE CORNER</span>
        <h1>
          Good snacks.
          <br />
          Great to have
          <br />
          <em>you here.</em>
        </h1>
        <Leaf size={70} strokeWidth={0.8} />
        <p>
          A little account for all your
          <br />
          favourite little things.
        </p>
      </div>
      <form
        className="auth-form"
        onSubmit={async (e) => {
          e.preventDefault();
          setError("");
          setInfo("");
          setBusy(true);
          const values = Object.fromEntries(new FormData(e.currentTarget));
          try {
            if (forgot) {
              const targetEmail = String(values.email || "").trim().toLowerCase();
              const d = await api("/auth/forgot-password", {
                method: "POST",
                body: { email: targetEmail },
              });
              setResetEmail(targetEmail);
              setInfo(d.message || "Check your email for a 6-digit OTP.");
              setMode("reset");
              return;
            }
            if (reset) {
              const d = await api("/auth/reset-password", {
                method: "POST",
                body: {
                  email: resetEmail || values.email,
                  otp: values.otp,
                  password: values.password,
                },
              });
              toast(d.message || "Password updated. You can sign in now.");
              setInfo(d.message || "Password updated. You can sign in now.");
              setMode("login");
              return;
            }
            const d = await api(register ? "/auth/register" : "/auth/login", {
              method: "POST",
              body: values,
            });
            if (admin && d.user.role !== "admin")
              throw new Error(
                "This account does not have administrator access.",
              );
            setUser(d.user);
            navigate(
              rawNext?.startsWith("/") && !rawNext.startsWith("//")
                ? rawNext
                : d.user.role === "admin"
                  ? "/admin"
                  : "/account",
            );
          } catch (e) {
            setError(e.message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <span className="eyebrow">
          {forgot || reset
            ? "RESET PASSWORD"
            : admin
              ? "EATONE ADMIN"
              : register
                ? "JOIN THE SNACK CIRCLE"
                : "WELCOME BACK"}
        </span>
        <h2>
          {forgot
            ? "Forgot your password?"
            : reset
              ? "Enter your email OTP."
              : register
                ? "Make yourself at home."
                : admin
                  ? "Your store starts here."
                  : "Hello, snack friend."}
        </h2>
        <p>
          {forgot
            ? "We’ll send a 6-digit verification code to your email."
            : reset
              ? "Enter the 6-digit code from your email and choose a new password."
              : register
                ? "Save favourites, follow orders, and find your happy snack."
                : "Sign in for your favourites, orders, and little everyday joys."}
        </p>
        {register && (
          <label>
            Full name
            <input
              name="name"
              autoComplete="name"
              required
              minLength={2}
              maxLength={80}
              placeholder="What should we call you?"
            />
          </label>
        )}
        <label>
          Email address
          <input
            name="email"
            type="email"
            autoComplete="email"
            defaultValue={reset ? resetEmail : ""}
            readOnly={reset && !!resetEmail}
            required
            placeholder={admin ? "admin@eatone.store" : "you@example.com"}
          />
        </label>
        {reset && (
          <label>
            6-digit OTP
            <input
              name="otp"
              inputMode="numeric"
              pattern="[0-9]{6}"
              maxLength={6}
              required
              placeholder="123456"
            />
          </label>
        )}
        {!forgot && (
          <label>
            {reset ? "New password" : "Password"}
            <input
              name="password"
              type="password"
              autoComplete={register || reset ? "new-password" : "current-password"}
              minLength={register || reset ? 12 : 1}
              maxLength={128}
              required
              placeholder={register || reset ? "At least 12 characters" : "Your password"}
            />
          </label>
        )}
        {info && <p className="coupon-success">{info}</p>}
        {(error || oauthError) && (
          <p role="alert" className="form-error">
            {error || oauthError}
          </p>
        )}
        <button className="button" disabled={busy}>
          {busy
            ? "One little moment…"
            : forgot
              ? "Send OTP"
              : reset
                ? "Reset password"
                : register
                  ? "Create my account"
                  : "Sign in"}
          <ArrowUpRight size={18} />
        </button>
        {!admin && !forgot && !reset && config?.googleLoginEnabled && (
          <a
            className="outline-button"
            href={`/api/auth/google?next=${encodeURIComponent(next)}`}
            style={{ width: "100%", justifyContent: "center" }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
              <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
              <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z" />
              <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
              <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
            </svg>
            Continue with Google
          </a>
        )}
        <p className="auth-switch">
          {forgot || reset ? (
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setError("");
                setInfo("");
              }}
            >
              Back to sign in
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setMode("forgot");
                setError("");
                setInfo("");
              }}
            >
              Forgot password? Reset with email OTP
            </button>
          )}
        </p>
        {!admin && !forgot && !reset && (
          <p className="auth-switch">
            {register ? "Already in the circle?" : "New around here?"}{" "}
            <button
              type="button"
              onClick={() => {
                setMode(register ? "login" : "register");
                setError("");
                setInfo("");
              }}
            >
              {register ? "Sign in" : "Create an account"}
            </button>
          </p>
        )}
        <small>
          By continuing, you agree to our{" "}
          <Link to="/policies/terms">terms</Link> and{" "}
          <Link to="/policies/privacy">privacy policy</Link>.
        </small>
        <a
          href={
            "https://wa.me/" + (config?.settings?.whatsapp || "918618401072")
          }
          className="text-link"
        >
          Need help signing in? Chat with us <ArrowUpRight size={14} />
        </a>
      </form>
    </section>
  );
}
export const blankAddress = {
  name: "",
  phone: "",
  line1: "",
  line2: "",
  city: "",
  state: "",
  pincode: "",
};
export function AddressFields({ address, setAddress }) {
  return (
    <div className="form-grid">
      {[
        ["name", "Full name", "name"],
        ["phone", "Mobile number", "tel"],
        ["line1", "Street address", "address-line1"],
        ["line2", "Apartment / landmark", "address-line2"],
        ["city", "City", "address-level2"],
        ["state", "State", "address-level1"],
        ["pincode", "PIN code", "postal-code"],
      ].map(([key, label, auto]) => (
        <label
          className={key === "line1" || key === "line2" ? "full" : ""}
          key={key}
        >
          {label}
          <input
            name={key}
            value={address[key] ?? ""}
            onChange={(e) => setAddress({ ...address, [key]: e.target.value })}
            autoComplete={auto}
            required={key !== "line2"}
            pattern={
              key === "pincode"
                ? "[1-9][0-9]{5}"
                : key === "phone"
                  ? "[6-9][0-9]{9}"
                  : undefined
            }
            maxLength={key === "phone" ? 10 : key === "pincode" ? 6 : 200}
            inputMode={
              key === "pincode" || key === "phone" ? "numeric" : undefined
            }
          />
        </label>
      ))}
    </div>
  );
}
export function Account() {
  const { user, setUser, route, toast, wishlist } = useStore();
  const [orders, setOrders] = useState([]),
    [address, setAddress] = useState(blankAddress),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true),
    [busy, setBusy] = useState(false);
  const tab = route.split("/")[2] || "overview";
  async function load() {
    setLoading(true);
    try {
      const [o, a] = await Promise.all([api("/orders"), api("/address")]);
      setOrders(o.orders);
      setAddress(a.address || blankAddress);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    if (user) load();
  }, [user]);
  if (!user) return <Login />;
  return (
    <section className="section account-layout">
      <aside className="account-sidebar">
        <span className="eyebrow">YOUR LITTLE CORNER</span>
        <h2>Hi, {user.name.split(" ")[0]}.</h2>
        <p>Make yourself at home.</p>
        {[
          [LayoutDashboard, "Overview", "/account"],
          [Package, "My orders", "/account/orders"],
          [MapPin, "Delivery address", "/account/address"],
          [LockKeyhole, "Security", "/account/security"],
          [Heart, "My wishlist", "/wishlist"],
        ].map(([I, title, to]) => (
          <Link className={route === to ? "active" : ""} to={to} key={to}>
            <I size={18} />
            {title}
          </Link>
        ))}
        <button
          onClick={async () => {
            await api("/auth/logout", { method: "POST" });
            setUser(null);
            navigate("/");
          }}
        >
          <LogOut size={18} />
          Sign out
        </button>
      </aside>
      <div className="account-content">
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        {loading ? (
          <p>Loading your little corner…</p>
        ) : tab === "orders" ? (
          <>
            <span className="eyebrow">FROM OUR KITCHEN TO YOU</span>
            <h1>Track your orders.</h1>
            {orders.length ? (
              orders.map((o) => (
                <OrderCard key={o.id} order={o} reload={load} />
              ))
            ) : (
              <Empty
                icon={Package}
                title="Your first snack story starts here"
                description="Your orders and delivery updates will appear here."
              />
            )}
          </>
        ) : tab === "address" ? (
          <>
            <span className="eyebrow">WHERE THE GOOD STUFF GOES</span>
            <h1>Delivery address.</h1>
            <form
              className="panel"
              onSubmit={async (e) => {
                e.preventDefault();
                setBusy(true);
                setError("");
                try {
                  await api("/address", { method: "PUT", body: address });
                  toast("Your address is saved.");
                } catch (e) {
                  setError(e.message);
                } finally {
                  setBusy(false);
                }
              }}
            >
              <AddressFields address={address} setAddress={setAddress} />
              <button className="button" disabled={busy}>
                Save address <Check size={17} />
              </button>
            </form>
          </>
        ) : tab === "security" ? (
          <>
            <span className="eyebrow">KEEP YOUR CORNER SAFE</span>
            <h1>Account security.</h1>
            <form
              className="panel"
              onSubmit={async (e) => {
                e.preventDefault();
                setBusy(true);
                setError("");
                const form = e.currentTarget;
                try {
                  await api("/auth/password", {
                    method: "PUT",
                    body: Object.fromEntries(new FormData(form)),
                  });
                  form.reset();
                  toast(
                    "Password updated. Other sessions have been signed out.",
                  );
                } catch (e) {
                  setError(e.message);
                } finally {
                  setBusy(false);
                }
              }}
            >
              <label>
                Current password
                <input
                  type="password"
                  name="currentPassword"
                  autoComplete="current-password"
                  required
                />
              </label>
              <label>
                New password
                <input
                  type="password"
                  name="password"
                  autoComplete="new-password"
                  required
                  minLength={12}
                  maxLength={128}
                />
              </label>
              <button className="button" disabled={busy}>
                Update password <Check size={17} />
              </button>
            </form>
          </>
        ) : (
          <>
            <span className="eyebrow">WELCOME TO YOUR SNACK SPACE</span>
            <h1>A little overview.</h1>
            <div className="stats-grid">
              <Link to="/account/orders">
                <Package />
                <strong>{orders.length}</strong>
                <span>Snack orders</span>
              </Link>
              <Link to="/wishlist">
                <Heart />
                <strong>{wishlist.length}</strong>
                <span>Saved favourites</span>
              </Link>
              <Link to="/account/address">
                <MapPin />
                <strong>{address.city || "Add"}</strong>
                <span>Delivery address</span>
              </Link>
            </div>
            <h2>Your latest order</h2>
            {orders.length ? (
              <OrderCard order={orders[0]} reload={load} />
            ) : (
              <Empty
                icon={Package}
                title="Ready for your first little delivery?"
                description="Browse our pantry and find your happy snack."
              />
            )}
          </>
        )}
      </div>
    </section>
  );
}
const COURIER_PARTNERS = [
  { name: "Delhivery", build: (id) => (id ? `https://www.delhivery.com/track/package/${encodeURIComponent(id)}` : "") },
  { name: "Shiprocket", build: (id) => (id ? `https://shiprocket.co/tracking/${encodeURIComponent(id)}` : "") },
  { name: "DTDC", build: (id) => (id ? `https://www.dtdc.in/tracking/shipment-tracking.asp?strCnno=${encodeURIComponent(id)}` : "") },
  { name: "Blue Dart", build: (id) => (id ? `https://www.bluedart.com/tracking?trackFor=0&trackNo=${encodeURIComponent(id)}` : "") },
  { name: "India Post", build: () => "https://www.indiapost.gov.in/_layouts/15/dop.portal.tracking/trackconsignment.aspx" },
  { name: "Porter", build: () => "https://porter.in/" },
  { name: "Custom / Other", build: () => "" },
];
function extractTrackingId(tracking) {
  const s = String(tracking || "").trim();
  if (!s) return "";
  const parts = s.split("·").map((p) => p.trim()).filter(Boolean);
  return parts.length > 1 ? parts[parts.length - 1] : s;
}
function resolveTrackingUrl(o) {
  if (o?.tracking_url) return o.tracking_url;
  const m = String(o?.tracking || "").match(/https?:\/\/\S+/i);
  return m ? m[0] : "";
}
function buildCourierUrl(courierName, trackingText) {
  const partner = COURIER_PARTNERS.find((p) => p.name === courierName);
  if (!partner) return "";
  return partner.build(extractTrackingId(trackingText));
}
export function TrackOrder() {
  const { config, toast, user } = useStore();
  const [order, setOrder] = useState(null), [error, setError] = useState(""), [busy, setBusy] = useState(false);
  const [guestOrders, setGuestOrders] = useState([]);
  const [guestError, setGuestError] = useState("");
  async function loadGuestOrders() {
    if (user) {
      setGuestOrders([]);
      return;
    }
    try {
      setGuestOrders((await api("/guest/orders")).orders);
      setGuestError("");
    } catch (e) {
      setGuestError(e.message);
    }
  }
  useEffect(() => { loadGuestOrders(); }, [user]);
  const steps = ["confirmed", "packing", "shipped", "delivered"];
  return <section className="section policy track-order-page">
    <span className="eyebrow">FROM OUR KITCHEN TO YOU</span>
    <h1>Track your order.</h1>
    {guestOrders.length > 0 && <section aria-label="Guest orders">
      <h2>Orders from this browser</h2>
      {guestOrders.map((guestOrder) => <OrderCard key={guestOrder.id} order={guestOrder} reload={loadGuestOrders} />)}
    </section>}
    {guestError && <p className="form-error" role="alert">{guestError}</p>}
    <p>Enter the order ID from your confirmation and the delivery mobile number.</p>
    <form className="panel form-grid" onSubmit={async (e) => {
      e.preventDefault(); setBusy(true); setError(""); setOrder(null);
      try { setOrder((await api("/track-order", { method: "POST", body: Object.fromEntries(new FormData(e.currentTarget)) })).order); }
      catch (e) { setError(e.message); } finally { setBusy(false); }
    }}>
      <label>Order ID<input name="orderId" required minLength={5} maxLength={30} placeholder="EO-12345678" /></label>
      <label>Mobile number<input name="phone" required inputMode="numeric" pattern="[6-9][0-9]{9}" maxLength={10} placeholder="10-digit mobile number" /></label>
      <button className="button" disabled={busy}>{busy ? "Checking…" : "Track order"}<Package size={17}/></button>
    </form>
    {error && <p className="form-error" role="alert">{error}</p>}
    {order && <article className="order-card">
      <div className="order-heading"><div><strong>{order.id}</strong><small>{new Date(order.created_at).toLocaleDateString("en-IN", { dateStyle: "medium" })}</small></div><span className={`status ${order.status}`}>{order.status}</span><strong>{money(order.total)}</strong></div>
      {["canceled", "expired"].includes(order.status) ? (
        <p className="test-note">This order was {order.status}.</p>
      ) : order.status === "pending" ? (
        <p className="payment-pending">Awaiting payment verification.</p>
      ) : (
        <div className="order-progress">{steps.map((step, index) => <div className={steps.indexOf(order.status) >= index ? "done" : ""} key={step}><span>{steps.indexOf(order.status) >= index ? <Check size={12}/> : index + 1}</span>{step}</div>)}</div>
      )}
      {order.tracking && (
        <div className="tracking-box">
          <p><strong>Courier tracking:</strong> {order.tracking}</p>
          <div className="tracking-actions">
            <button
              type="button"
              className="outline-button"
              onClick={() => {
                navigator.clipboard?.writeText(extractTrackingId(order.tracking));
                toast("Tracking ID copied.");
              }}
            >
              Copy ID
            </button>
            {resolveTrackingUrl(order) && (
              <a
                className="button"
                href={resolveTrackingUrl(order)}
                target="_blank"
                rel="noreferrer"
              >
                Track on courier site <ArrowUpRight size={15} />
              </a>
            )}
          </div>
        </div>
      )}
      <a
        className="text-link"
        href={`https://wa.me/${config?.settings?.whatsapp || "918618401072"}?text=${encodeURIComponent(`Hi EatOne! Need help with order ${order.id}.`)}`}
        target="_blank"
        rel="noreferrer"
      >
        Need help? WhatsApp <ArrowUpRight size={14} />
      </a>
      <div className="order-items">{order.items.map((item) => <div key={`${item.id}-${item.weight}`}><img src={item.image} alt={item.name}/><span>{item.name}<small>{item.quantity} × {item.weight}</small></span><strong>{money(item.quantity * item.price)}</strong></div>)}</div>
    </article>}
  </section>;
}
export function OrderCard({ order: o, reload, admin = false }) {
  const { toast, config } = useStore();
  const [status, setStatus] = useState(o.status),
    [courier, setCourier] = useState(() => {
      const matched = COURIER_PARTNERS.find((p) =>
        String(o.tracking || "").toLowerCase().startsWith(p.name.toLowerCase()),
      );
      return matched ? matched.name : "Custom / Other";
    }),
    [tracking, setTracking] = useState(o.tracking || ""),
    [trackingUrl, setTrackingUrl] = useState(o.tracking_url || ""),
    [busy, setBusy] = useState(false),
    [showUpiForm, setShowUpiForm] = useState(false);
  useEffect(() => {
    setStatus(o.status);
    setTracking(o.tracking || "");
    setTrackingUrl(o.tracking_url || "");
  }, [o.id, o.status, o.tracking, o.tracking_url]);
  const steps = ["confirmed", "packing", "shipped", "delivered"];
  return (
    <article className="order-card">
      <div className="order-heading">
        <div>
          <strong>{o.id}</strong>
          <small>
            {new Date(o.created_at).toLocaleDateString("en-IN", {
              dateStyle: "medium",
            })}
            {admin && " · " + (o.email?.endsWith("@guest.eatone.invalid") ? "Guest checkout" : o.email)}
          </small>
        </div>
        <span className={"status " + o.status}>{o.status}</span>
        <strong>{money(o.total)}</strong>
      </div>
      {o.payment_mode === "test" && (
        <p className="test-note">
          TEST ORDER — no money was charged. Do not dispatch.
        </p>
      )}
      {o.payment_mode === "upi_manual" && ["pending", "rejected"].includes(o.payment_status) ? (
        <div className="payment-pending">
          <p>{o.payment_status === "rejected" ? "The payment details did not match. Please submit the correct UPI transaction details." : "Pay by UPI and submit the transaction ID and screenshot for verification."}</p>
          {!admin && (
            <>
              <div className="form-actions">
                <button
                  type="button"
                  className={showUpiForm ? "outline-button" : "button"}
                  onClick={() => setShowUpiForm((v) => !v)}
                >
                  {showUpiForm
                    ? "Hide UPI payment details"
                    : o.payment_status === "rejected"
                      ? "Resubmit UPI payment proof"
                      : "Pay by UPI & upload proof"}
                </button>
                <button
                  type="button"
                  className="outline-button"
                  disabled={busy}
                  onClick={async () => {
                    if (!confirm(`Cancel order ${o.id}?`)) return;
                    setBusy(true);
                    try {
                      await api(`/orders/${o.id}/cancel`, { method: "POST" });
                      toast("Order canceled.");
                      reload();
                    } catch (e) {
                      toast(e.message);
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  Cancel order
                </button>
              </div>
              {showUpiForm && (
                <UpiPaymentProof
                  order={o}
                  reload={reload}
                  onSubmitted={() => setShowUpiForm(false)}
                />
              )}
            </>
          )}
        </div>
      ) : o.payment_status === "awaiting_verification" ? (
        <div className="payment-pending">
          <p>Payment proof submitted. EatOne will confirm the order after matching it with the UPI account.</p>
          {admin && (
            <div className="form-actions">
              <a className="outline-button" href={`/api/admin/orders/${o.id}/payment-proof-file`} target="_blank" rel="noreferrer">View screenshot</a>
              <button className="button" disabled={busy} onClick={async () => { setBusy(true); try { await api("/admin/orders/" + o.id + "/verify-payment", { method: "POST", body: { action: "verify" } }); toast("Payment verified and order confirmed."); reload(); } catch (e) { toast(e.message); } finally { setBusy(false); } }}>Verify against UPI account</button>
              <button className="outline-button" disabled={busy} onClick={async () => { setBusy(true); try { await api("/admin/orders/" + o.id + "/verify-payment", { method: "POST", body: { action: "reject" } }); toast("Payment proof rejected."); reload(); } catch (e) { toast(e.message); } finally { setBusy(false); } }}>Reject</button>
            </div>
          )}
        </div>
      ) : o.payment_status === "pending" ? (
        <div className="payment-pending">
          <p>Payment pending. Your items are reserved.</p>
          {!admin && <ResumePayment order={o} reload={reload} />}
          <button
            className="outline-button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await api("/orders/" + o.id + "/reconcile", { method: "POST" });
                toast("Payment verified.");
                reload();
              } catch (e) {
                toast(e.message);
              } finally {
                setBusy(false);
              }
            }}
          >
            Check payment status
          </button>
        </div>
      ) : o.status === "canceled" || o.payment_status === "expired" ? (
        <div className="payment-pending">
          <p>This order was {o.status === "canceled" ? "canceled" : "expired"}.</p>
        </div>
      ) : (
        <div className="order-progress">
          {steps.map((s, i) => (
            <div className={steps.indexOf(o.status) >= i ? "done" : ""} key={s}>
              <span>
                {steps.indexOf(o.status) >= i ? <Check size={12} /> : i + 1}
              </span>
              {s}
            </div>
          ))}
        </div>
      )}
      <div className="order-items">
        {o.items.map((i) => (
          <div key={`${i.id}-${i.weight}`}>
            <img src={i.image} alt={i.name} />
            <span>
              {i.name}
              <small>
                {i.quantity} × {i.weight}
              </small>
            </span>
            <strong>{money(i.quantity * i.price)}</strong>
          </div>
        ))}
      </div>
      <details>
        <summary>Delivery & payment details</summary>
        {!admin && o.email?.endsWith("@guest.eatone.invalid") ? (
          <p>
            {o.address.name} · ******{String(o.address.phone || "").slice(-4)}
            <br />
            {o.address.city}, {o.address.state} {o.address.pincode}
          </p>
        ) : (
          <p>
            {o.address.name} · {o.address.phone}
            <br />
            {o.address.line1} {o.address.line2}
            <br />
            {o.address.city}, {o.address.state} {o.address.pincode}
          </p>
        )}
        <p>
          Shipping: {money(o.shipping)} · Payment: {o.payment_status}
        </p>
        {o.payment_mode === "upi_manual" && o.payment_id && <p>UPI transaction ID: {o.payment_id}</p>}
        {o.tracking && (
          <div className="tracking-box">
            <p>Tracking: {o.tracking}</p>
            {!admin && (
              <div className="tracking-actions">
                <button
                  type="button"
                  className="outline-button"
                  onClick={() => {
                    navigator.clipboard?.writeText(extractTrackingId(o.tracking));
                    toast("Tracking ID copied.");
                  }}
                >
                  Copy ID
                </button>
                {resolveTrackingUrl(o) && (
                  <a
                    className="button"
                    href={resolveTrackingUrl(o)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Track on courier site <ArrowUpRight size={15} />
                  </a>
                )}
                <a
                  className="text-link"
                  href={`https://wa.me/${config?.settings?.whatsapp || "918618401072"}?text=${encodeURIComponent(`Hi EatOne! Need help with order ${o.id}.`)}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  Need help? WhatsApp <ArrowUpRight size={14} />
                </a>
              </div>
            )}
          </div>
        )}
      </details>
      {admin && ["paid", "test_paid"].includes(o.payment_status) && (
        <form
          className="order-admin"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            try {
              await api("/admin/orders/" + o.id, {
                method: "PUT",
                body: { status, tracking, trackingUrl },
              });
              toast("Order updated.");
              reload();
            } catch (e) {
              toast(e.message);
            } finally {
              setBusy(false);
            }
          }}
        >
          <label>
            Status
            <select value={status} onChange={(e) => setStatus(e.target.value)}>
              {[...steps, "canceled"].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label>
            Courier partner
            <select
              value={courier}
              onChange={(e) => {
                const nextCourier = e.target.value;
                setCourier(nextCourier);
                const idOnly = extractTrackingId(tracking);
                const nextTracking =
                  nextCourier === "Custom / Other"
                    ? idOnly
                    : idOnly
                      ? `${nextCourier} · ${idOnly}`
                      : nextCourier;
                setTracking(nextTracking);
                const autoUrl = buildCourierUrl(nextCourier, idOnly);
                setTrackingUrl(autoUrl);
              }}
            >
              {COURIER_PARTNERS.map((p) => (
                <option key={p.name} value={p.name}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Courier and tracking
            <input
              value={tracking}
              onChange={(e) => {
                const val = e.target.value;
                setTracking(val);
                const autoUrl = buildCourierUrl(courier, val);
                if (autoUrl) setTrackingUrl(autoUrl);
              }}
              placeholder="Courier · Tracking ID"
              maxLength={300}
            />
          </label>
          <label className="full">
            Tracking link (auto-filled or paste custom URL)
            <input
              type="url"
              value={trackingUrl}
              onChange={(e) => setTrackingUrl(e.target.value)}
              placeholder="https://www.delhivery.com/track/package/..."
              maxLength={500}
            />
          </label>
          <button className="button" disabled={busy}>
            Update order
          </button>
        </form>
      )}
    </article>
  );
}
function UpiPaymentProof({ order, reload, onSubmitted }) {
  const { config, toast } = useStore();
  const [reference, setReference] = useState("");
  const [image, setImage] = useState(null);
  const [busy, setBusy] = useState(false);
  const settings = config?.settings || {};
  return (
    <form className="panel payment-proof" onSubmit={async (e) => {
      e.preventDefault();
      setBusy(true);
      try {
        const body = new FormData();
        body.append("reference", reference);
        body.append("image", image);
        const result = await api("/orders/" + order.id + "/payment-proof", { method: "POST", body });
        toast("Payment proof submitted for verification.");
        onSubmitted?.(result.order);
        await reload?.();
      } catch (e) { toast(e.message); } finally { setBusy(false); }
    }}>
      <h2>Pay securely with UPI</h2>
      <div className="upi-amount-box">
        <small>AMOUNT TO PAY</small>
        <strong>{money(order.total)}</strong>
        <span>To: <b>{settings.upiPayeeName || "EatOne"}</b></span>
      </div>
      {settings.upiQrImage && <img className="upi-qr" src={settings.upiQrImage} alt="EatOne UPI payment QR code" />}
      {settings.upiId && (
        <div className="upi-id-row">
          <span>UPI ID: <strong>{settings.upiId}</strong></span>
          <button
            type="button"
            className="outline-button"
            onClick={() => {
              navigator.clipboard?.writeText(settings.upiId);
              toast("UPI ID copied.");
            }}
          >
            Copy UPI ID
          </button>
        </div>
      )}
      {!settings.upiQrImage && !settings.upiId && <p className="form-error">UPI details have not been added by the store yet. Please contact EatOne before paying.</p>}
      <div className="upi-guide" aria-label="How to pay with UPI">
        <div className="upi-step-block">
          <strong>Step 1 — Pay {money(order.total)} (pick any 1 way)</strong>
          <ol>
            {settings.upiQrImage && (
              <li>
                <b>Scan QR code (easiest):</b> Open Google Pay, PhonePe, Paytm or BHIM. Tap <b>Scan QR</b> and point at the big box above. Pay <b>{money(order.total)}</b>.
              </li>
            )}
            {settings.upiId && (
              <li>
                <b>Use UPI ID:</b> Open your app, tap <b>Pay to UPI ID</b>, type <b>{settings.upiId}</b> (check name <b>{settings.upiPayeeName || "EatOne"}</b>), and pay <b>{money(order.total)}</b>.
              </li>
            )}
            <li>
              <b>Ask for help:</b> Ask someone at home to scan the QR code from their phone, or message us on WhatsApp{settings.whatsapp ? ` (+${settings.whatsapp})` : ""}.
            </li>
          </ol>
        </div>
        <div className="upi-step-block">
          <strong>Step 2 — Confirm your payment (below)</strong>
          <ol>
            <li>Take a <b>screenshot</b> of the “Payment Successful” screen.</li>
            <li>Type the <b>UPI / UTR number</b> in the first box below.</li>
            <li>Upload that <b>screenshot</b> below and tap <b>Submit payment proof</b>.</li>
          </ol>
        </div>
      </div>
      <label>UPI transaction / reference ID<input value={reference} onChange={(e) => setReference(e.target.value)} minLength={6} maxLength={100} required /></label>
      <label>
        Payment screenshot <small>JPG, PNG or WebP under {imageUploadMaxMB} MB</small>
        <input type="file" accept="image/jpeg,image/png,image/webp" required onChange={(e) => {
          const file = e.target.files[0];
          if (file?.size >= imageUploadMaxBytes) {
            e.target.value = "";
            setImage(null);
            toast(imageUploadSizeError);
            return;
          }
          setImage(file);
        }} />
      </label>
      <p className="fine-print">Submission does not confirm payment. EatOne will match the amount and transaction ID in the UPI account before accepting the order.</p>
      <button className="button" disabled={busy || (!settings.upiQrImage && !settings.upiId)}>{busy ? "Submitting…" : "Submit payment proof"}</button>
    </form>
  );
}
export function Checkout() {
  const { user, cart, setCart, products, config, reload, toast } = useStore();
  const [address, setAddress] = useState(blankAddress),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [complete, setComplete] = useState(null),
    [accepted, setAccepted] = useState(false),
    [couponInput, setCouponInput] = useState(""),
    [coupon, setCoupon] = useState(null),
    [couponMessage, setCouponMessage] = useState("");
  const key = useRef(crypto.randomUUID());
  const checkoutFingerprint = JSON.stringify({ cart, address, coupon: coupon?.code || "" });
  useEffect(() => {
    key.current = crypto.randomUUID();
  }, [checkoutFingerprint]);
  useEffect(() => {
    if (!user) {
      setAddress(blankAddress);
      return;
    }
    api("/address")
      .then((d) => {
        if (d.address) setAddress(d.address);
      })
      .catch((e) => setError(e.message));
  }, [user]);
  if (complete) {
    const awaitingUpi =
      complete.payment_mode === "upi_manual" &&
      complete.payment_status !== "awaiting_verification";
    return (
      <section className="section checkout-complete">
        <span className={awaitingUpi ? "success-circle awaiting" : "success-circle"}>
          {awaitingUpi ? <QrCode size={38} /> : <Check size={40} />}
        </span>
        <span className="eyebrow">{complete.payment_mode === "upi_manual" ? "COMPLETE YOUR UPI PAYMENT" : "A LITTLE HAPPY IS ON ITS WAY"}</span>
        <h1>
          {complete.payment_mode === "upi_manual"
            ? complete.payment_status === "awaiting_verification" ? "Payment submitted for verification." : "Your order is awaiting payment."
            : complete.payment_mode === "test"
              ? "Your test order is placed."
              : "Thank you, snack friend."}
        </h1>
        <p>
          Order <strong>{complete.id}</strong> · {money(complete.total)}
        </p>
        {complete.payment_mode === "test" && (
          <p className="test-note">
            This was a test checkout. No payment was taken and nothing will be
            dispatched.
          </p>
        )}
        {complete.payment_mode === "upi_manual" && complete.payment_status !== "awaiting_verification" && (
          <UpiPaymentProof
            order={complete}
            reload={reload}
            onSubmitted={(order) => {
              setComplete(order);
              setCart([]);
            }}
          />
        )}
        <Link className="button" to={user ? "/account/orders" : "/track-order"}>
          View your order <ArrowUpRight size={17} />
        </Link>
      </section>
    );
  }
  if (!cart.length)
    return (
      <Empty
        title="Let’s add a little goodness first"
        description="Your bag is empty. Browse the pantry before checking out."
      />
    );
  const rows = cart.map((i) => {
    const p = products.find((prod) => prod.id === i.id);
    const v = p ? resolveVariant(p, i.weight) : null;
    return { ...i, p, v, key: cartItemKey(i) };
  });
  const totalByProduct = rows.reduce((map, i) => {
    if (i.p) map.set(i.id, (map.get(i.id) || 0) + i.quantity);
    return map;
  }, new Map());
  const invalid = rows.some((i) => !i.p || i.p.stock < (totalByProduct.get(i.id) || i.quantity));
  const subtotal = rows.reduce((a, i) => a + (i.v?.price || 0) * i.quantity, 0);
  const hasShippingDestination = Boolean(
    address.city?.trim() &&
      address.state?.trim() &&
      /^[1-9]\d{5}$/.test(String(address.pincode || "").trim()),
  );
  let shipping = 0;
  let shippingError = "";
  try {
    const calculated = calculateShipping(
      rows
        .filter((item) => item.p && item.v)
        .map((item) => ({ ...item, ...item.p, weight: item.v.weight, price: item.v.price })),
      address,
    ).fee;
    if (hasShippingDestination) shipping = calculated;
  } catch (e) {
    shippingError = e.message;
  }
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (invalid)
        throw new Error(
          "Some items are unavailable. Update your bag before continuing.",
        );
      if (config.paymentMode === "razorpay") await loadRazorpay();
      if (!user) await api("/checkout/guest-session", { method: "POST" });
      const d = await api("/checkout", {
        method: "POST",
        body: { items: cart, address, idempotencyKey: key.current, couponCode: coupon?.code || "" },
      });
      if (user) await api("/address", { method: "PUT", body: address }).catch(() => {});
      if (
        d.order.payment_status === "test_paid" ||
        d.order.payment_status === "paid" ||
        d.order.payment_mode === "upi_manual"
      ) {
        setComplete(d.order);
        if (
          d.order.payment_status === "test_paid" ||
          d.order.payment_status === "paid" ||
          d.order.payment_status === "awaiting_verification"
        ) {
          setCart([]);
        }
        await reload();
        setBusy(false);
        return;
      }
      const checkout = new window.Razorpay({
        key: d.keyId,
        amount: d.order.total,
        currency: "INR",
        name: "EatOne",
        description: "A little snack joy · " + d.order.id,
        order_id: d.order.provider_order_id,
        prefill: {
          name: address.name,
          email: user?.email,
          contact: address.phone,
        },
        theme: { color: "#304a32" },
        handler: async (response) => {
          try {
            const result = await api("/payments/verify", {
              method: "POST",
              body: response,
            });
            setComplete(result.order);
            setCart([]);
            await reload();
          } catch (e) {
            setError(
              e.message +
                " Check payment status from your order page.",
            );
          } finally {
            setBusy(false);
          }
        },
        modal: {
          ondismiss: () => {
            setBusy(false);
            setError(
              "Payment was not completed. Retry checkout to continue the same payment.",
            );
          },
        },
      });
      checkout.on("payment.failed", (resp) => {
        setBusy(false);
        setError(
          resp?.error?.description ||
            "Payment did not complete. You can retry in the payment window.",
        );
      });
      checkout.open();
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }
  return (
    <section className="section checkout-page">
      <span className="eyebrow">ONE STEP CLOSER TO YOUR HAPPY SNACK</span>
      <h1>
        A little delivery of <em>joy.</em>
      </h1>
      {!user && <p>Checking out as a guest. <Link className="text-link" to="/login?next=/checkout">Sign in to use a saved address</Link></p>}
      {config?.paymentMode === "test" && (
        <div className="test-note">
          LOCAL TEST CHECKOUT · No money will be charged. No real order will be
          dispatched.
        </div>
      )}
      <div className="checkout-layout">
        <form id="checkout-form" className="panel" onSubmit={submit}>
          <h2>
            <MapPin size={20} /> Where should we send the good stuff?
          </h2>
          <AddressFields address={address} setAddress={setAddress} />
          <label className="check-label">
            <input
              type="checkbox"
              required
              checked={accepted}
              onChange={(e) => setAccepted(e.target.checked)}
            />
            I’ve reviewed my address and agree to the{" "}
            <Link to="/policies/terms">terms</Link> and{" "}
            <Link to="/policies/refunds">refund policy</Link>.
          </label>
          {error && (
            <p role="alert" className="form-error">
              {error}
            </p>
          )}
          <button
            className="button"
            disabled={busy || invalid || !!shippingError || !config?.paymentReady}
          >
            {busy
              ? "Opening your checkout…"
              : config?.paymentMode === "test"
                ? "Place test order"
                : config?.paymentReady
                  ? config?.paymentMode === "upi_manual" ? "Place order & pay by UPI" : "Continue to secure payment"
                  : "Checkout opens soon"}
            <LockKeyhole size={17} />
          </button>
          {shippingError && <p role="alert" className="form-error">{shippingError}</p>}
          <p className="fine-print">
            {config?.paymentMode === "test"
              ? "Test mode is for local development only."
              : "Payment is verified on our server before your order is confirmed."}
          </p>
        </form>
        <aside className="panel order-summary">
          <h2>Your snack bag</h2>
          {rows.map((i) => (
            <div className="summary-item" key={i.key}>
              {i.p ? (
                <>
                  <img src={i.p.image} alt={i.p.name} />
                  <span>
                    {i.p.name}
                    <small>
                      {i.quantity} × {i.v.weight}
                    </small>
                  </span>
                  <b>{money(i.v.price * i.quantity)}</b>
                </>
              ) : (
                <span>Unavailable item — remove it from your bag.</span>
              )}
            </div>
          ))}
          <div className="summary-line">
            <span>Subtotal</span>
            <span>{money(subtotal)}</span>
          </div>
          <div className="summary-line">
            <span>Shipping</span>
            <span>
              {hasShippingDestination
                ? shipping
                  ? money(shipping)
                  : "Free"
                : "Calculated from address"}
            </span>
          </div>
          <div className="coupon-box">
            <label>Coupon code
              <span className="coupon-entry">
                <input value={couponInput} onChange={(e) => { setCouponInput(e.target.value.toUpperCase()); setCoupon(null); setCouponMessage(""); }} maxLength={40} placeholder="Enter coupon" />
                <button type="button" className="outline-button" onClick={async () => {
                  setCouponMessage("");
                  try { const result = await api("/coupons/validate", { method: "POST", body: { code: couponInput } }); setCoupon(result); setCouponMessage(`${result.percent}% discount applied.`); }
                  catch (e) { setCoupon(null); setCouponMessage(e.message); }
                }}>Apply</button>
              </span>
            </label>
            {couponMessage && <p className={coupon ? "coupon-success" : "form-error"}>{couponMessage}</p>}
          </div>
          {coupon && <div className="summary-line"><span>Coupon ({coupon.code})</span><span>−{money(Math.floor(subtotal * coupon.percent / 100))}</span></div>}
          <div className="summary-line total">
            <strong>Total</strong>
            <strong>{money(subtotal - (coupon ? Math.floor(subtotal * coupon.percent / 100) : 0) + shipping)}</strong>
          </div>
          <p className="fine-print">Inclusive of applicable taxes.</p>
          <span className="safe-note">
            <ShieldCheck size={18} /> A little care, every step of the way.
          </span>
        </aside>
      </div>
    </section>
  );
}
