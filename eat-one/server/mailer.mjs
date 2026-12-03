import fs from "node:fs/promises";
import nodemailer from "nodemailer";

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
      <div style="font-size:28px;font-weight:700;letter-spacing:6px;padding:14px 18px;background:#f7f2eb;border-radius:10px;text-align:center;margin:0 0 16px">${otp}</div>
      <p style="margin:0;font-size:13px;color:#6e5c50">This code expires in 10 minutes. If you didn’t request this, you can safely ignore this email.</p>
    </div>
  `;

  if (process.env.RESEND_API_KEY) {
    const from =
      process.env.EMAIL_FROM || "EatOne <onboarding@resend.dev>";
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
    "Email OTP is not configured on the server yet. Set GMAIL_APP_PASSWORD (or RESEND_API_KEY) in environment variables.",
  );
  err.status = 503;
  throw err;
}
