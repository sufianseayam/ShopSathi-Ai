import Link from "next/link";
import { ArrowLeft, CircleX } from "lucide-react";

export default function CheckoutCancelPage() {
  return (
    <main className="grid min-h-screen place-items-center bg-slate-50 px-5 py-10">
      <section className="w-full max-w-lg border-t-4 border-amber-500 bg-white p-8 shadow-sm sm:p-10">
        <CircleX className="text-amber-600" size={30} />
        <h1 className="mt-5 text-2xl font-black text-slate-950">Checkout cancelled</h1>
        <p className="mt-3 leading-7 text-slate-600">No payment was submitted. Your reserved stock will return to the catalog when this checkout expires.</p>
        <Link href="/customer" className="mt-7 inline-flex items-center gap-2 rounded-lg bg-slate-900 px-5 py-3 text-sm font-bold text-white hover:bg-slate-800"><ArrowLeft size={16} /> Back to shops</Link>
      </section>
    </main>
  );
}