import React, { useState } from "react";
import { api } from "./api";
import { useStore } from "./App";
let loader;
export function paymentScript() {
  if (window.Razorpay) return Promise.resolve();
  if (!loader)
    loader = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = "https://checkout.razorpay.com/v1/checkout.js";
      s.onload = resolve;
      s.onerror = () => {
        loader = null;
        reject(new Error("Could not open payment. Try again shortly."));
      };
      document.head.append(s);
    });
  return loader;
}
export default function ResumePayment({ order, reload }) {
  const { user, toast } = useStore();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      className="button"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          await paymentScript();
          const d = await api("/orders/" + order.id + "/payment-session", {
            method: "POST",
          });
          const checkout = new window.Razorpay({
            key: d.keyId,
            order_id: d.order.provider_order_id,
            amount: d.order.total,
            currency: "INR",
            name: "EatOne",
            description: d.order.id,
            prefill: {
              name: d.order.address?.name || "",
              email: user?.email || "",
              contact: d.order.address?.phone || "",
            },
            theme: { color: "#304b32" },
            handler: async (response) => {
              try {
                await api("/payments/verify", {
                  method: "POST",
                  body: response,
                });
                toast("Payment verified. Your snack order is confirmed.");
                reload();
              } catch (e) {
                toast(e.message + " Use Check payment status to reconcile.");
              } finally {
                setBusy(false);
              }
            },
            modal: { ondismiss: () => setBusy(false) },
          });
          checkout.open();
        } catch (e) {
          toast(e.message);
          setBusy(false);
        }
      }}
    >
      {busy ? "Opening payment…" : "Resume payment"}
    </button>
  );
}
