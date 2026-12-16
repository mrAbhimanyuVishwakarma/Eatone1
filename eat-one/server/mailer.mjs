import fs from "node:fs/promises";
import nodemailer from "nodemailer";

export function isEmailConfigured() {
  return Boolean(
    process.env.RESEND_API_KEY ||
      process.env.SMTP_PASS ||
      process.env.GMAIL_APP_PASSWORD,
  );
}

const formatInr = (paise) => `₹${(Number(paise || 0) / 100).toLocaleString("en-IN")}`;
const esc = (s) =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

async function sendMail({ to, subject, text, html }) {
  if (process.env.RESEND_API_KEY) {
    const from = process.env.EMAIL_FROM || "EatOne <onboarding@resend.dev>";
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from, to: [to], subject, text, html }),
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      throw new Error(`Email delivery failed (${response.status}): ${detail}`);
    }
    return;
  }

  const smtpUser =
    process.env.SMTP_USER ||
    (process.env.GMAIL_APP_PASSWORD ? "eatonebusiness@gmail.com" : "");
  const smtpPass =
    process.env.SMTP_PASS || process.env.GMAIL_APP_PASSWORD || "";

  if (smtpUser && smtpPass) {
    const transporter = process.env.SMTP_HOST
      ? nodemailer.createTransport({
          host: process.env.SMTP_HOST,
          port: Number(process.env.SMTP_PORT || 587),
          secure: process.env.SMTP_SECURE === "true",
          auth: { user: smtpUser, pass: smtpPass },
        })
      : nodemailer.createTransport({
          service: "gmail",
          auth: { user: smtpUser, pass: smtpPass },
        });

    await transporter.sendMail({
      from: process.env.EMAIL_FROM || `EatOne <${smtpUser}>`,
      to,
      subject,
      text,
      html,
    });
    return;
  }

  const err = new Error(
    "Email delivery is not configured on the server yet. Set GMAIL_APP_PASSWORD (or RESEND_API_KEY) in environment variables.",
  );
  err.status = 503;
  throw err;
}

export async function sendOtpEmail(to, otp) {
  if (
    process.env.OTP_OUTBOX_FILE &&
    process.env.NODE_ENV !== "production" &&
    !process.env.VERCEL
  ) {
    await fs.appendFile(
      process.env.OTP_OUTBOX_FILE,
      JSON.stringify({ to, otp }) + "\n",
      "utf8",
    );
    return;
  }

  const subject = "Your EatOne password reset code";
  const text = `Your EatOne password reset OTP is: ${otp}\n\nThis code expires in 10 minutes. If you did not request a password reset, you can ignore this email.`;
  const html = `
    <div style="font-family:system-ui,-apple-system,sans-serif;max-width:480px;margin:0 auto;padding:24px;color:#2b1f18">
      <h2 style="margin:0 0 12px">EatOne Password Reset</h2>
      <p style="margin:0 0 16px;line-height:1.5">Use the 6-digit verification code below to reset your password:</p>
      <div style="font-size:28px;font-weight:700;letter-spacing:6px;padding:14px 18px;background:#f7f2eb;border-radius:10px;text-align:center;margin:0 0 16px">${esc(otp)}</div>
      <p style="margin:0;font-size:13px;color:#6e5c50">This code expires in 10 minutes. If you didn’t request this, you can safely ignore this email.</p>
    </div>
  `;

  await sendMail({ to, subject, text, html });
}

export async function sendOrderEmailSafe(payload) {
  if (!isEmailConfigured() || !payload?.to || String(payload.to).endsWith("@guest.eatone.invalid")) {
    return;
  }
  try {
    await sendMail(payload);
  } catch (err) {
    console.error("Transactional email error:", err?.message || err);
  }
}

export async function sendOrderPlacedEmail({ to, order }) {
  const itemsText = (order.items || [])
    .map((i) => `- ${i.name} (${i.weight}) × ${i.quantity}: ${formatInr(i.price * i.quantity)}`)
    .join("\n");
  const awaiting = order.payment_status === "awaiting_verification";
  const subject = awaiting
    ? `EatOne order ${order.id} — UPI proof received`
    : `EatOne order ${order.id} confirmed`;
  const intro = awaiting
    ? "We received your UPI payment screenshot and transaction reference. Our team will verify it against our receiving account shortly."
    : "Thank you for your order! We're getting your snacks ready.";
  const text = `Hi ${order.address?.name || "friend"},\n\n${intro}\n\nOrder ID: ${order.id}\nTotal: ${formatInr(order.total)}\n\nItems:\n${itemsText}\n\nTrack your order anytime at https://eatone.store/track-order`;
  const html = `
    <div style="font-family:system-ui,-apple-system,sans-serif;max-width:520px;margin:0 auto;padding:24px;color:#2b1f18">
      <h2 style="margin:0 0 8px;color:#304b32">EatOne — ${esc(order.id)}</h2>
      <p style="margin:0 0 16px;line-height:1.5">${esc(intro)}</p>
      <div style="background:#f7f2eb;border-radius:10px;padding:14px 16px;margin:0 0 16px">
        <p style="margin:0 0 6px"><strong>Order ID:</strong> ${esc(order.id)}</p>
        <p style="margin:0"><strong>Total:</strong> ${esc(formatInr(order.total))}</p>
      </div>
      <ul style="padding-left:18px;margin:0 0 16px;line-height:1.6">
        ${(order.items || []).map((i) => `<li>${esc(i.name)} (${esc(i.weight)}) × ${Number(i.quantity)} — ${esc(formatInr(i.price * i.quantity))}</li>`).join("")}
      </ul>
      <p style="margin:0;font-size:13px;color:#6e5c50">Questions? Reply to this email or message us on WhatsApp (+91 861 840 1072).</p>
    </div>
  `;
  await sendOrderEmailSafe({ to, subject, text, html });
}

export async function sendPaymentStatusEmail({ to, order, verified }) {
  const subject = verified
    ? `EatOne order ${order.id} — Payment verified`
    : `EatOne order ${order.id} — Payment details did not match`;
  const body = verified
    ? `Good news! Your payment for order ${order.id} (${formatInr(order.total)}) has been verified and your order is now confirmed for packing.`
    : `We could not match the submitted UPI details for order ${order.id}. Please open your order on eatone.store and resubmit the correct transaction ID and screenshot.`;
  const text = `Hi ${order.address?.name || "friend"},\n\n${body}\n\nTrack order: https://eatone.store/track-order`;
  const html = `
    <div style="font-family:system-ui,-apple-system,sans-serif;max-width:520px;margin:0 auto;padding:24px;color:#2b1f18">
      <h2 style="margin:0 0 10px;color:#304b32">${verified ? "Payment verified" : "Action needed for your payment"}</h2>
      <p style="margin:0 0 16px;line-height:1.5">${esc(body)}</p>
      <p style="margin:0;font-size:13px;color:#6e5c50">Order ID: <strong>${esc(order.id)}</strong></p>
    </div>
  `;
  await sendOrderEmailSafe({ to, subject, text, html });
}

export async function sendOrderShippedEmail({ to, order }) {
  const subject = `EatOne order ${order.id} has shipped!`;
  const trackingLine = order.tracking ? `Tracking: ${order.tracking}` : "";
  const linkLine = order.tracking_url ? `Track here: ${order.tracking_url}` : "";
  const text = `Hi ${order.address?.name || "friend"},\n\nYour EatOne order ${order.id} is on its way!\n${trackingLine}\n${linkLine}`.trim();
  const html = `
    <div style="font-family:system-ui,-apple-system,sans-serif;max-width:520px;margin:0 auto;padding:24px;color:#2b1f18">
      <h2 style="margin:0 0 10px;color:#304b32">Your snacks are on the way!</h2>
      <p style="margin:0 0 12px;line-height:1.5">Order <strong>${esc(order.id)}</strong> has been shipped.</p>
      ${order.tracking ? `<p style="margin:0 0 8px"><strong>Tracking:</strong> ${esc(order.tracking)}</p>` : ""}
      ${order.tracking_url ? `<p style="margin:0 0 16px"><a href="${esc(order.tracking_url)}" style="color:#304b32">Track your shipment</a></p>` : ""}
    </div>
  `;
  await sendOrderEmailSafe({ to, subject, text, html });
}

export async function sendAdminOrderAlertEmail({ to, order, event }) {
  if (!to || !isEmailConfigured()) return;
  const subject = `[EatOne Admin] ${event} — ${order.id} (${formatInr(order.total)})`;
  const text = `${event}\nOrder ID: ${order.id}\nTotal: ${formatInr(order.total)}\nCustomer: ${order.address?.name || ""} (${order.address?.phone || ""})\nCity: ${order.address?.city || ""}, ${order.address?.state || ""}\n\nReview in https://eatone.store/admin`;
  const html = `
    <div style="font-family:system-ui,-apple-system,sans-serif;max-width:520px;margin:0 auto;padding:24px;color:#2b1f18">
      <h2 style="margin:0 0 10px;color:#304b32">${esc(event)}</h2>
      <p style="margin:0 0 6px"><strong>Order:</strong> ${esc(order.id)} · ${esc(formatInr(order.total))}</p>
      <p style="margin:0 0 6px"><strong>Customer:</strong> ${esc(order.address?.name || "")} (${esc(order.address?.phone || "")})</p>
      <p style="margin:0 0 16px"><strong>Destination:</strong> ${esc(order.address?.city || "")}, ${esc(order.address?.state || "")} ${esc(order.address?.pincode || "")}</p>
      <a href="https://eatone.store/admin" style="color:#304b32">Open EatOne Admin</a>
    </div>
  `;
  await sendOrderEmailSafe({ to, subject, text, html });
}
