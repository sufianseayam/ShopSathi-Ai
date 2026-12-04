"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, CreditCard, LoaderCircle, PackageSearch, Store } from "lucide-react";
import { ErrorMessage, LoadingState } from "@/components/dashboard-ui";
import { authClient } from "@/lib/auth-client";
import { apiRequest, formatPrice } from "@/lib/api";

export default function CustomerPage() {
  const router = useRouter();
  const { data: session, isPending } = authClient.useSession();
  const [shops, setShops] = useState([]);
  const [selectedShopId, setSelectedShopId] = useState("");
  const [products, setProducts] = useState([]);
  const [loadingShops, setLoadingShops] = useState(true);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [checkoutProductId, setCheckoutProductId] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (isPending) return;
    if (!session?.user) {
      router.replace("/login");
      return;
    }
    if (session.user.role !== "customer") {
      router.replace(session.user.role === "shop_owner" ? "/owner" : "/");
      return;
    }

    let active = true;
    apiRequest("/customer/shops")
      .then(({ shops: availableShops }) => {
        if (!active) return;
        setShops(availableShops);
        setSelectedShopId(availableShops[0]?._id || "");
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      })
      .finally(() => {
        if (active) setLoadingShops(false);
      });

    return () => { active = false; };
  }, [isPending, router, session]);

  useEffect(() => {
    if (!selectedShopId) {
      setProducts([]);
      return;
    }

    let active = true;
    setLoadingProducts(true);
    setError("");
    apiRequest(`/customer/shops/${selectedShopId}/products`)
      .then(({ products: availableProducts }) => {
        if (active) setProducts(availableProducts);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      })
      .finally(() => {
        if (active) setLoadingProducts(false);
      });

    return () => { active = false; };
  }, [selectedShopId]);

  async function beginCheckout(product) {
    setCheckoutProductId(product._id);
    setError("");
    try {
      const { url } = await apiRequest("/customer/checkout", {
        method: "POST",
        body: { shopId: selectedShopId, productId: product._id, quantity: 1 },
      });
      if (!url) throw new Error("Stripe did not return a checkout link.");
      window.location.assign(url);
    } catch (requestError) {
      setError(requestError.message);
      setCheckoutProductId("");
    }
  }

  if (isPending || !session?.user || session.user.role !== "customer") {
    return <main className="grid min-h-screen place-items-center bg-slate-50 px-5"><LoadingState label="Checking your account…" /></main>;
  }

  const selectedShop = shops.find((shop) => shop._id === selectedShopId);

  return (
    <main className="min-h-screen bg-slate-50 px-5 py-10 sm:px-8">
      <div className="mx-auto max-w-6xl">
        <header className="flex flex-col justify-between gap-5 border-b border-slate-200 pb-7 sm:flex-row sm:items-end">
          <div>
            <p className="text-sm font-bold uppercase tracking-widest text-orange-600">ShopSathi Marketplace</p>
            <h1 className="mt-2 text-3xl font-black tracking-tight text-slate-950">Find something good.</h1>
            <p className="mt-2 text-slate-600">Browse independent shops and check out securely.</p>
          </div>
          <p className="text-sm text-slate-500">Signed in as <span className="font-semibold text-slate-700">{session.user.name}</span></p>
        </header>

        <ErrorMessage>{error}</ErrorMessage>

        {loadingShops ? <LoadingState label="Loading shops…" /> : shops.length === 0 ? (
          <section className="py-16 text-center">
            <Store className="mx-auto text-slate-400" size={32} />
            <h2 className="mt-4 text-xl font-bold text-slate-900">No shops yet</h2>
            <p className="mt-2 text-slate-600">Shops will appear here when their catalogs are ready.</p>
          </section>
        ) : (
          <>
            <nav aria-label="Shops" className="flex gap-2 overflow-x-auto border-b border-slate-200 py-5">
              {shops.map((shop) => (
                <button
                  key={shop._id}
                  type="button"
                  aria-pressed={selectedShopId === shop._id}
                  onClick={() => setSelectedShopId(shop._id)}
                  className={`shrink-0 rounded-lg border px-4 py-2.5 text-sm font-semibold transition ${selectedShopId === shop._id ? "border-slate-900 bg-slate-900 text-white" : "border-slate-200 bg-white text-slate-700 hover:border-slate-400"}`}
                >
                  {shop.name}
                </button>
              ))}
            </nav>

            <div className="flex items-end justify-between gap-4 py-6">
              <div>
                <h2 className="text-2xl font-black text-slate-950">{selectedShop?.name}</h2>
                {selectedShop?.description && <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-600">{selectedShop.description}</p>}
              </div>
              <span className="hidden items-center gap-2 text-sm text-slate-500 sm:flex"><CreditCard size={16} /> Secure checkout</span>
            </div>

            {loadingProducts ? <LoadingState label="Loading products…" /> : products.length === 0 ? (
              <section className="border-t border-slate-200 py-14 text-center">
                <PackageSearch className="mx-auto text-slate-400" size={32} />
                <h3 className="mt-4 text-lg font-bold text-slate-900">Nothing available right now</h3>
                <p className="mt-2 text-sm text-slate-600">Check back later for products from this shop.</p>
              </section>
            ) : (
              <div className="grid gap-5 border-t border-slate-200 pt-6 sm:grid-cols-2 lg:grid-cols-3">
                {products.map((product) => (
                  <article key={product._id} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                    {product.images?.[0]?.url
                      ? <img src={product.images[0].url} alt={product.name} className="h-52 w-full bg-slate-100 object-cover" />
                      : <div className="grid h-52 place-items-center bg-slate-100 text-slate-400"><PackageSearch size={30} /></div>}
                    <div className="p-5">
                      <p className="text-xs font-bold uppercase tracking-wider text-blue-700">{product.category}</p>
                      <h3 className="mt-2 text-lg font-bold text-slate-950">{product.name}</h3>
                      {product.description && <p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-600">{product.description}</p>}
                      <div className="mt-5 flex items-center justify-between gap-3">
                        <div>
                          <p className="text-lg font-black text-slate-950">{formatPrice(product.discountPrice ?? product.price)}</p>
                          {product.discountPrice != null && <p className="text-sm text-slate-400 line-through">{formatPrice(product.price)}</p>}
                        </div>
                        <button
                          type="button"
                          disabled={Boolean(checkoutProductId)}
                          onClick={() => beginCheckout(product)}
                          className="inline-flex items-center gap-2 rounded-lg bg-orange-500 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-orange-600 disabled:cursor-wait disabled:opacity-60"
                        >
                          {checkoutProductId === product._id ? <LoaderCircle size={16} className="animate-spin" /> : <>Buy now <ArrowRight size={16} /></>}
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </main>
  );
}
