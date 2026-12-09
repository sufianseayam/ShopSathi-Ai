"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { ClipboardList, Store } from "lucide-react";
import { LoadingState } from "@/components/dashboard-ui";
import { authClient } from "@/lib/auth-client";

export default function CustomerLayout({ children }) {
  const router = useRouter();
  const { data: session, isPending } = authClient.useSession();
  const isCustomer = session?.user?.role === "customer";

  useEffect(() => {
    if (isPending) return;
    if (!session?.user) {
      router.replace("/login");
    } else if (!isCustomer) {
      router.replace("/owner");
    }
  }, [isCustomer, isPending, router, session]);

  if (isPending || !session?.user || !isCustomer) {
    return <LoadingState label="Checking your account…" />;
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-4">
          <Link href="/customer" className="flex items-center gap-2 font-extrabold text-slate-950">
            <span className="grid size-10 place-items-center rounded-xl bg-blue-700 text-white"><Store size={20} /></span>
            <span>ShopSathi <span className="text-blue-700">AI</span></span>
          </Link>
          <div className="flex items-center gap-3">
            <span className="hidden text-sm text-slate-500 sm:block">Hello, {session.user.name}</span>
            <Link
              href="/customer/orders"
              title="Your orders"
              aria-label="Your orders"
              className="grid size-10 place-items-center rounded-lg border border-slate-200 text-slate-600 hover:border-blue-200 hover:text-blue-700"
            >
              <ClipboardList size={18} />
            </Link>
            <button
              type="button"
              onClick={async () => {
                await authClient.signOut();
                router.replace("/login");
              }}
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:border-blue-200 hover:text-blue-700"
            >
              Sign out
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-5 py-8 sm:py-12">{children}</main>
    </div>
  );
}
