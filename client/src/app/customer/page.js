"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Search, Store } from "lucide-react";
import { EmptyState, ErrorMessage, LoadingState } from "@/components/dashboard-ui";
import { apiRequest } from "@/lib/api";

export default function CustomerPage() {
  const [shops, setShops] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    apiRequest("/customer/shops")
      .then(({ shops: results }) => {
        if (active) setShops(results || []);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const normalizedSearch = search.trim().toLowerCase();
  const filteredShops = shops.filter((shop) => (
    !normalizedSearch || [shop.name, shop.category, shop.description]
      .some((value) => value?.toLowerCase().includes(normalizedSearch))
  ));

  return (
    <div className="space-y-8">
      <header className="flex flex-col justify-between gap-5 border-b border-slate-200 pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-bold uppercase tracking-widest text-blue-700">Customer space</p>
          <h1 className="mt-2 text-3xl font-black tracking-tight text-slate-950">Browse shops</h1>
          <p className="mt-2 max-w-xl leading-7 text-slate-600">Explore shops, compare products, and ask a shop assistant when you need help.</p>
        </div>
        <label className="relative block w-full sm:max-w-xs">
          <span className="sr-only">Search shops</span>
          <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search shops"
            className="w-full rounded-lg border border-slate-200 bg-white py-3 pl-10 pr-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          />
        </label>
      </header>

      <ErrorMessage>{error}</ErrorMessage>
      {loading ? <LoadingState label="Loading shops…" /> : filteredShops.length ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredShops.map((shop) => (
            <Link
              key={shop._id}
              href={`/customer/shops/${shop._id}`}
              className="group flex min-h-44 gap-4 rounded-lg border border-slate-200 bg-white p-5 transition hover:border-blue-300 hover:shadow-sm"
            >
              {shop.logo?.url ? (
                <img src={shop.logo.url} alt={`${shop.name} logo`} className="size-14 shrink-0 rounded-lg object-cover" />
              ) : (
                <span className="grid size-14 shrink-0 place-items-center rounded-lg bg-blue-50 text-blue-700"><Store size={23} /></span>
              )}
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-bold uppercase tracking-wide text-blue-700">{shop.category || "Shop"}</span>
                <span className="mt-1 block text-lg font-bold text-slate-950">{shop.name}</span>
                <span className="mt-2 line-clamp-2 block text-sm leading-6 text-slate-600">{shop.description || "Browse this shop’s catalog."}</span>
              </span>
              <ArrowRight size={18} className="mt-1 shrink-0 text-slate-400 transition group-hover:translate-x-1 group-hover:text-blue-700" />
            </Link>
          ))}
        </div>
      ) : (
        <EmptyState
          title={search ? "No shops match your search" : "No shops to browse yet"}
          description={search ? "Try a different shop name or category." : "New shops will appear here when they open."}
        />
      )}
    </div>
  );
}
