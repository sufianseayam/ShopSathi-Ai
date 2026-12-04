"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CheckCircle2, LoaderCircle } from "lucide-react";
import { apiRequest } from "@/lib/api";

export default function CheckoutSuccessPage() {
  const [status, setStatus] = useState("checking");

  useEffect(() => {
    const sessionId = new URLSearchParams(window.location.search).get("session_id");
    if (!sessionId) {
      setStatus("unverified");
      return;
    }

    apiRequest(`/customer/checkout/${encodeURIComponent(sessionId)}`)
      .then(({ paymentStatus }) => setStatus(paymentStatus === "paid" ? "paid" : "pending"))
      .catch(() => setStatus("unverified"));
  }, []);

  return (
    <main className="grid min-h-screen place-items-center bg-slate-50 px-5 py-10">
      <section className="w-full max-w-lg border-t-4 border-emerald-500 bg-white p-8 shadow-sm sm:p-10">
        {status === "checking" ? <LoaderCircle className="animate-spin text-slate-500" size={28} /> : <CheckCircle2 className="text-emerald-600" size={30} />}
        <h1 className="mt-5 text-2xl font-black text-slate-950">{status === "paid" ? "Payment confirmed" : status === "pending" ? "Payment processing" : "Checkout returned"}</h1>
        <p className="mt-3 leading-7 text-slate-600">
          {status === "paid" ? "Your payment was received. The shop will prepare your order." : status === "pending" ? "Your payment is still processing. Check back shortly for confirmation." : "We could not verify this checkout. If you completed payment, contact the shop with your receipt."}
        </p>
        <Link href="/customer" className="mt-7 inline-flex items-center rounded-lg bg-slate-900 px-5 py-3 text-sm font-bold text-white hover:bg-slate-800">Back to shops</Link>
      </section>
    </main>
  );
}