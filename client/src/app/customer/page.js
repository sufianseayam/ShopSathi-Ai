"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Search, Store } from "lucide-react";
import { EmptyState, ErrorMessage, LoadingState } from "@/components/dashboard-ui";
import { apiRequest } from "@/lib/api";

export default function CustomerPage() {
  const [shops, setShops] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    apiRequest("/customer/shops")
      .then((result) => setShops(result.shops))
      .catch((requestError) => setError(requestError.message))
      .finally(() => setLoading(false));
  }, []);

  const visibleShops = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return shops;
    return shops.filter((shop) =>
      [shop.name, shop.category, shop.description].some((value) =>
        value?.toLowerCase().includes(term),
      ),
    );
  }, [search, shops]);

  return (
    <div className="space-y-8">
      <section className="rounded-3xl bg-gradient-to-br from-blue-950 to-blue-800 px-6 py-10 text-white sm:px-10 sm:py-14">
        <p className="text-sm font-bold uppercase tracking-[0.18em] text-orange-300">Customer marketplace</p>
        <h1 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl">Find a shop and explore its products.</h1>
        <p className="mt-3 max-w-2xl leading-7 text-blue-100">
          Browse active ShopSathi stores and view products that are in stock or available for pre-order.
        </p>
      </section>

      <section className="space-y-5">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-sm font-bold uppercase tracking-widest text-blue-700">Browse shops</p>
            <h2 className="mt-2 text-2xl font-black tracking-tight text-slate-950">Shops for you</h2>
          </div>
          <label className="relative block w-full sm:max-w-sm">
            <span className="sr-only">Search shops</span>
            <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search shops or categories"
              className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-10 pr-3 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
            />
          </label>
        </div>

        <ErrorMessage>{error}</ErrorMessage>
        {loading ? <LoadingState label="Loading shops…" /> : visibleShops.length === 0 ? (
          <EmptyState
            title={search ? "No shops match your search" : "No shops are available yet"}
            description={search ? "Try another shop name or category." : "Check back soon to discover products from local shops."}
          />
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {visibleShops.map((shop) => (
              <Link
                key={shop._id}
                href={`/customer/shops/${shop._id}`}
                className="group overflow-hidden rounded-2xl border border-slate-200 bg-white transition hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-lg"
              >
                {shop.logo?.url ? (
                  <img src={shop.logo.url} alt={`${shop.name} logo`} className="h-44 w-full bg-slate-100 object-cover" />
                ) : (
                  <div className="grid h-44 place-items-center bg-blue-50 text-blue-700"><Store size={36} /></div>
                )}
                <div className="p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="truncate text-lg font-bold text-slate-950">{shop.name}</h3>
                      <p className="mt-1 text-sm text-slate-500">{shop.category}</p>
                    </div>
                    <ArrowRight size={19} className="mt-1 shrink-0 text-slate-400 transition group-hover:translate-x-1 group-hover:text-blue-700" />
                  </div>
                  {shop.description && <p className="mt-3 line-clamp-2 text-sm leading-6 text-slate-600">{shop.description}</p>}
                  <p className="mt-4 text-sm font-semibold text-blue-700">{shop.productCount} products</p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
