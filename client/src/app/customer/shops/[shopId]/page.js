"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, Package, Search, Store } from "lucide-react";
import { EmptyState, ErrorMessage, LoadingState } from "@/components/dashboard-ui";
import { CustomerChat } from "@/components/customer-chat";
import { apiRequest, formatPrice } from "@/lib/api";

export default function CustomerShopPage() {
  const { shopId } = useParams();
  const [shop, setShop] = useState(null);
  const [result, setResult] = useState(null);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const shopRef = useRef(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1);
      setSearch(searchInput.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const cachedShop = shopRef.current?.shopId === shopId ? shopRef.current.shop : null;
      const [shopResult, productResult] = await Promise.all([
        cachedShop ? Promise.resolve({ shop: cachedShop }) : apiRequest(`/customer/shops/${shopId}`),
        apiRequest(`/customer/shops/${shopId}/products?${new URLSearchParams({
          page: String(page),
          limit: "12",
          ...(search ? { search } : {}),
          ...(category ? { category } : {}),
        })}`),
      ]);
      shopRef.current = { shopId, shop: shopResult.shop };
      setShop(shopResult.shop);
      setResult(productResult);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, [category, page, search, shopId]);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  return (
    <div className="space-y-8">
      <Link href="/customer" className="inline-flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-blue-700">
        <ArrowLeft size={16} /> All shops
      </Link>

      {shop && (
        <section className="flex flex-col gap-5 rounded-3xl border border-slate-200 bg-white p-6 sm:flex-row sm:items-center sm:p-8">
          {shop.logo?.url ? (
            <img src={shop.logo.url} alt={`${shop.name} logo`} className="size-24 rounded-2xl object-cover" />
          ) : (
            <span className="grid size-24 place-items-center rounded-2xl bg-blue-50 text-blue-700"><Store size={34} /></span>
          )}
          <div>
            <p className="text-sm font-bold uppercase tracking-widest text-blue-700">{shop.category}</p>
            <h1 className="mt-1 text-3xl font-black tracking-tight text-slate-950">{shop.name}</h1>
            {shop.description && <p className="mt-2 max-w-2xl leading-7 text-slate-600">{shop.description}</p>}
            {shop.address && <p className="mt-2 text-sm text-slate-500">{shop.address}</p>}
          </div>
        </section>
      )}

      <section className="space-y-5">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-sm font-bold uppercase tracking-widest text-blue-700">Shop catalog</p>
            <h2 className="mt-2 text-2xl font-black tracking-tight text-slate-950">Products</h2>
          </div>
          <div className="grid gap-3 sm:grid-cols-[minmax(220px,1fr)_200px]">
            <label className="relative block">
              <span className="sr-only">Search products</span>
              <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Search products"
                className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-10 pr-3 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
              />
            </label>
            <select
              value={category}
              onChange={(event) => {
                setCategory(event.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm text-slate-700 outline-none focus:border-blue-500"
            >
              <option value="">All categories</option>
              {(result?.categories || []).map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </div>
        </div>

        <ErrorMessage>{error}</ErrorMessage>
        {loading ? <LoadingState label="Loading products…" /> : result?.products?.length ? (
          <>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {result.products.map((product) => (
                <Link
                  key={product._id}
                  href={`/customer/shops/${shopId}/products/${product._id}`}
                  className="group overflow-hidden rounded-2xl border border-slate-200 bg-white transition hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-lg"
                >
                  {product.images?.[0]?.url ? (
                    <img src={product.images[0].url} alt={product.name} className="h-52 w-full bg-slate-100 object-cover" />
                  ) : (
                    <div className="grid h-52 place-items-center bg-slate-100 text-slate-400"><Package size={34} /></div>
                  )}
                  <div className="p-5">
                    <p className="text-xs font-bold uppercase tracking-wider text-blue-700">{product.category}</p>
                    <div className="mt-1 flex items-start justify-between gap-3">
                      <h3 className="font-bold text-slate-950">{product.name}</h3>
                      <ArrowRight size={18} className="mt-0.5 shrink-0 text-slate-400 transition group-hover:translate-x-1 group-hover:text-blue-700" />
                    </div>
                    <p className="mt-3 text-lg font-black text-slate-950">
                      {formatPrice(product.discountPrice ?? product.price)}
                      {product.discountPrice != null && <span className="ml-2 text-sm font-medium text-slate-400 line-through">{formatPrice(product.price)}</span>}
                    </p>
                    <p className="mt-2 text-sm font-semibold text-emerald-700">
                      {product.availability === "preorder" ? "Available for pre-order" : "In stock"}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
            {(result.pagination?.totalPages || 0) > 1 && (
              <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3">
                <p className="text-sm text-slate-500">Page {page} of {result.pagination.totalPages}</p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((value) => value - 1)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold disabled:opacity-40"
                  >
                    <ChevronLeft size={16} /> Previous
                  </button>
                  <button
                    type="button"
                    disabled={page >= result.pagination.totalPages}
                    onClick={() => setPage((value) => value + 1)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold disabled:opacity-40"
                  >
                    Next <ChevronRight size={16} />
                  </button>
                </div>
              </div>
            )}
          </>
        ) : (
          <EmptyState
            title={search || category ? "No matching products" : "No products available"}
            description={search || category ? "Try another search or category." : "This shop has no products to browse right now."}
          />
        )}
      </section>

      <CustomerChat shopId={shopId} />
    </div>
  );
}
