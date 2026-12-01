"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft, LoaderCircle, Package, Store } from "lucide-react";
import { ErrorMessage, LoadingState } from "@/components/dashboard-ui";
import { apiRequest, formatPrice } from "@/lib/api";
import { authClient } from "@/lib/auth-client";

export default function CustomerProductPage() {
  const { shopId, productId } = useParams();
  const { data: session } = authClient.useSession();
  const [shop, setShop] = useState(null);
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [orderError, setOrderError] = useState("");
  const [orderConfirmation, setOrderConfirmation] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [selectedVariants, setSelectedVariants] = useState([]);

  useEffect(() => {
    if (session?.user?.name) setName((current) => current || session.user.name);
  }, [session?.user?.name]);

  useEffect(() => {
    let active = true;
    Promise.all([
      apiRequest(`/customer/shops/${shopId}`),
      apiRequest(`/customer/shops/${shopId}/products/${productId}`),
    ])
      .then(([shopResult, productResult]) => {
        if (active) {
          setShop(shopResult.shop);
          setProduct(productResult.product);
          setSelectedVariants((productResult.product.variants || []).map(({ name: variantName }) => ({
            name: variantName,
            option: "",
          })));
        }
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
  }, [productId, shopId]);

  async function submitOrder(event) {
    event.preventDefault();
    setOrderError("");
    setSubmittingOrder(true);
    try {
      const result = await apiRequest("/customer/orders", {
        method: "POST",
        body: {
          shopId,
          productId,
          quantity: Number(quantity),
          selectedVariants,
          name,
          phone,
          address,
          notes,
        },
      });
      setOrderConfirmation(result.order._id);
      setCheckoutOpen(false);
    } catch (requestError) {
      setOrderError(requestError.message);
    } finally {
      setSubmittingOrder(false);
    }
  }

  if (error) return <ErrorMessage>{error}</ErrorMessage>;
  if (loading) return <LoadingState label="Loading product…" />;
  if (!shop || !product) return <ErrorMessage>Product details could not be loaded.</ErrorMessage>;

  return (
    <div className="space-y-6">
      <Link href={`/customer/shops/${shopId}`} className="inline-flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-blue-700">
        <ArrowLeft size={16} /> Back to {shop.name}
      </Link>

      <article className="overflow-hidden rounded-3xl border border-slate-200 bg-white">
        <div className="grid lg:grid-cols-2">
          <div className="grid grid-cols-2 gap-2 bg-slate-100 p-2">
            {product.images?.length ? product.images.map((image, index) => (
              <img
                key={image.publicId}
                src={image.url}
                alt={`${product.name} image ${index + 1}`}
                className={`min-h-56 w-full rounded-2xl bg-white object-cover ${product.images.length === 1 ? "col-span-2 h-full" : "aspect-square"}`}
              />
            )) : (
              <div className="col-span-2 grid min-h-80 place-items-center text-slate-400"><Package size={44} /></div>
            )}
          </div>
          <div className="p-6 sm:p-10">
            <Link href={`/customer/shops/${shopId}`} className="inline-flex items-center gap-2 text-sm font-semibold text-blue-700 hover:text-blue-900">
              <Store size={16} /> {shop.name}
            </Link>
            <p className="mt-6 text-sm font-bold uppercase tracking-widest text-blue-700">{product.category}</p>
            <h1 className="mt-2 text-3xl font-black tracking-tight text-slate-950">{product.name}</h1>
            {product.brand && <p className="mt-2 text-slate-500">{product.brand}</p>}
            <p className="mt-5 text-2xl font-black text-slate-950">
              {formatPrice(product.discountPrice ?? product.price)}
              {product.discountPrice != null && <span className="ml-3 text-base font-medium text-slate-400 line-through">{formatPrice(product.price)}</span>}
            </p>
            <p className="mt-3 inline-flex rounded-full bg-emerald-50 px-3 py-1.5 text-sm font-semibold text-emerald-700">
              {product.availability === "preorder" ? "Available for pre-order" : "In stock"}
            </p>
            {product.description && <p className="mt-6 whitespace-pre-line leading-7 text-slate-600">{product.description}</p>}

            {product.variants?.length > 0 && (
              <div className="mt-7 space-y-4 border-t border-slate-100 pt-6">
                <h2 className="font-bold text-slate-950">Options</h2>
                {product.variants.map((variant) => (
                  <div key={variant.name}>
                    <p className="text-sm font-semibold text-slate-700">{variant.name}</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {variant.options.map((option) => (
                        <span key={option} className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm text-slate-600">{option}</span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-8 border-t border-slate-100 pt-6">
              {orderConfirmation ? (
                <div role="status" className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
                  <h2 className="font-bold text-emerald-900">Order request sent</h2>
                  <p className="mt-2 text-sm leading-6 text-emerald-800">
                    Your request was sent to {shop.name}. No payment has been taken; the shop will contact you to confirm the order.
                  </p>
                  <p className="mt-2 text-xs text-emerald-700">Request reference: {orderConfirmation}</p>
                </div>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setOrderError("");
                      setCheckoutOpen((open) => !open);
                    }}
                    className="w-full rounded-xl bg-orange-500 px-5 py-3.5 font-bold text-white transition hover:bg-orange-600"
                  >
                    {checkoutOpen ? "Close checkout" : "Checkout"}
                  </button>
                  {checkoutOpen && (
                    <form onSubmit={submitOrder} className="mt-5 space-y-4 rounded-2xl border border-slate-200 bg-slate-50 p-5">
                      <div>
                        <h2 className="text-lg font-bold text-slate-950">Send an order request</h2>
                        <p className="mt-1 text-sm leading-6 text-slate-600">
                          No payment is collected here. The shop will contact you to confirm availability and payment.
                        </p>
                      </div>
                      <label className="block text-sm font-semibold text-slate-700">
                        Quantity
                        <input
                          type="number"
                          min="1"
                          max={product.availability === "preorder" ? 100 : product.stockQuantity}
                          required
                          value={quantity}
                          onChange={(event) => setQuantity(event.target.value)}
                          className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 font-normal outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
                        />
                      </label>
                      {product.variants?.map((variant) => (
                        <label key={variant.name} className="block text-sm font-semibold text-slate-700">
                          {variant.name}
                          <select
                            required
                            value={selectedVariants.find(({ name: variantName }) => variantName === variant.name)?.option || ""}
                            onChange={(event) => setSelectedVariants((current) => current.map((selection) => (
                              selection.name === variant.name ? { ...selection, option: event.target.value } : selection
                            )))}
                            className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 font-normal outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
                          >
                            <option value="">Choose {variant.name.toLowerCase()}</option>
                            {variant.options.map((option) => <option key={option} value={option}>{option}</option>)}
                          </select>
                        </label>
                      ))}
                      <label className="block text-sm font-semibold text-slate-700">
                        Your name
                        <input required maxLength={120} value={name} onChange={(event) => setName(event.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 font-normal outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100" />
                      </label>
                      <label className="block text-sm font-semibold text-slate-700">
                        Phone number
                        <input required type="tel" maxLength={40} value={phone} onChange={(event) => setPhone(event.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 font-normal outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100" />
                      </label>
                      <label className="block text-sm font-semibold text-slate-700">
                        Delivery address
                        <textarea required minLength={5} maxLength={500} rows={3} value={address} onChange={(event) => setAddress(event.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 font-normal outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100" />
                      </label>
                      <label className="block text-sm font-semibold text-slate-700">
                        Note for the shop (optional)
                        <textarea maxLength={1000} rows={2} value={notes} onChange={(event) => setNotes(event.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 font-normal outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100" />
                      </label>
                      <p className="text-sm font-bold text-slate-900">
                        Estimated total: {formatPrice((product.discountPrice ?? product.price) * Number(quantity || 0))}
                      </p>
                      <ErrorMessage>{orderError}</ErrorMessage>
                      <button
                        type="submit"
                        disabled={submittingOrder}
                        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-3 font-bold text-white transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {submittingOrder && <LoaderCircle size={17} className="animate-spin" />}
                        {submittingOrder ? "Sending request…" : "Send order request"}
                      </button>
                    </form>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </article>
    </div>
  );
}
