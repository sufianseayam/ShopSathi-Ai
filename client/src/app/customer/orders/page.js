"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, LoaderCircle, Pencil, Trash2 } from "lucide-react";
import { EmptyState, ErrorMessage, LoadingState } from "@/components/dashboard-ui";
import { apiRequest, formatPrice } from "@/lib/api";

export default function CustomerOrdersPage() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [editingId, setEditingId] = useState("");
  const [form, setForm] = useState({ name: "", phone: "", address: "", notes: "" });
  const [error, setError] = useState("");

  async function loadOrders() {
    setError("");
    try {
      const result = await apiRequest("/customer/orders");
      setOrders(result.orders || []);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadOrders();
  }, []);

  function beginEdit(order) {
    setEditingId(order._id);
    setForm({
      name: order.customer?.name || "",
      phone: order.customer?.phone || "",
      address: order.customer?.address || "",
      notes: order.customer?.notes || "",
    });
    setError("");
  }

  async function saveOrder(event) {
    event.preventDefault();
    setWorking(true);
    setError("");
    try {
      const result = await apiRequest(`/customer/orders/${editingId}`, { method: "PATCH", body: form });
      setOrders((current) => current.map((order) => order._id === editingId ? result.order : order));
      setEditingId("");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setWorking(false);
    }
  }

  async function cancelOrder(orderId) {
    if (!window.confirm("Cancel this pending order request?")) return;
    setWorking(true);
    setError("");
    try {
      await apiRequest(`/customer/orders/${orderId}`, { method: "DELETE" });
      setOrders((current) => current.filter((order) => order._id !== orderId));
      if (editingId === orderId) setEditingId("");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setWorking(false);
    }
  }

  if (loading) return <LoadingState label="Loading your orders…" />;

  return (
    <div className="space-y-6">
      <Link href="/customer" className="inline-flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-blue-700">
        <ArrowLeft size={16} /> Browse shops
      </Link>
      <header className="border-b border-slate-200 pb-5">
        <p className="text-sm font-bold uppercase tracking-widest text-blue-700">Customer account</p>
        <h1 className="mt-2 text-3xl font-black tracking-tight text-slate-950">Your orders</h1>
      </header>
      <ErrorMessage>{error}</ErrorMessage>

      {orders.length ? (
        <div className="divide-y divide-slate-200 border-y border-slate-200">
          {orders.map((order) => {
            const editable = Boolean(order.customerId && order.status === "pending");
            const productName = order.product?.name || order.productName || "Order";
            const total = order.subtotal ?? ((order.unitAmount || 0) * (order.quantity || 0) / 100);
            return (
              <article key={order._id} className="py-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{order.shopName || "Shop"}</p>
                    <h2 className="mt-1 text-lg font-bold text-slate-950">{productName}</h2>
                    <p className="mt-1 text-sm text-slate-600">
                      Quantity {order.quantity} · {formatPrice(total)} · {new Date(order.createdAt).toLocaleDateString()}
                    </p>
                    {order.selectedVariants?.length > 0 && (
                      <p className="mt-1 text-sm text-slate-500">{order.selectedVariants.map(({ name, option }) => `${name}: ${option}`).join(" · ")}</p>
                    )}
                    <p className="mt-2 text-sm font-semibold capitalize text-slate-700">{order.status?.replaceAll("_", " ")}</p>
                  </div>
                  {editable && editingId !== order._id && (
                    <div className="flex gap-2">
                      <button type="button" onClick={() => beginEdit(order)} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:border-blue-300 hover:text-blue-700">
                        <Pencil size={15} /> Edit request
                      </button>
                      <button type="button" onClick={() => cancelOrder(order._id)} disabled={working} title="Cancel order request" aria-label="Cancel order request" className="grid size-10 place-items-center rounded-lg border border-slate-200 text-slate-500 hover:border-red-200 hover:text-red-700 disabled:opacity-50">
                        <Trash2 size={16} />
                      </button>
                    </div>
                  )}
                </div>
                {order.customer && editingId !== order._id && (
                  <p className="mt-3 text-sm leading-6 text-slate-500">
                    {order.customer.name} · {order.customer.phone} · {order.customer.address}
                  </p>
                )}
                {editingId === order._id && (
                  <form onSubmit={saveOrder} className="mt-4 grid gap-3 border-l-2 border-blue-600 pl-4 sm:grid-cols-2">
                    <label className="text-sm font-semibold text-slate-700">Name
                      <input required maxLength={120} value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2 font-normal" />
                    </label>
                    <label className="text-sm font-semibold text-slate-700">Phone
                      <input required maxLength={40} value={form.phone} onChange={(event) => setForm((current) => ({ ...current, phone: event.target.value }))} className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2 font-normal" />
                    </label>
                    <label className="text-sm font-semibold text-slate-700 sm:col-span-2">Delivery address
                      <textarea required minLength={5} maxLength={500} rows={2} value={form.address} onChange={(event) => setForm((current) => ({ ...current, address: event.target.value }))} className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2 font-normal" />
                    </label>
                    <label className="text-sm font-semibold text-slate-700 sm:col-span-2">Notes
                      <textarea maxLength={1000} rows={2} value={form.notes} onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))} className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2 font-normal" />
                    </label>
                    <div className="flex gap-2 sm:col-span-2">
                      <button type="submit" disabled={working} className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-bold text-white disabled:opacity-50">
                        {working && <LoaderCircle size={15} className="animate-spin" />} Save changes
                      </button>
                      <button type="button" onClick={() => setEditingId("")} className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700">Cancel</button>
                    </div>
                  </form>
                )}
              </article>
            );
          })}
        </div>
      ) : (
        <EmptyState title="No orders yet" description="Your order requests and payments will appear here." />
      )}
    </div>
  );
}
