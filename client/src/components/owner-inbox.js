"use client";

import { useEffect, useState } from "react";
import { ChevronDown, ChevronUp, LoaderCircle, Mail, MessageSquareText, RefreshCw } from "lucide-react";
import { EmptyState, ErrorMessage, LoadingState } from "@/components/dashboard-ui";
import { apiRequest } from "@/lib/api";

export function OwnerInbox() {
  const [conversations, setConversations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [historyId, setHistoryId] = useState("");
  const [historyLoadingId, setHistoryLoadingId] = useState("");
  const [summaryLoadingId, setSummaryLoadingId] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    apiRequest("/dashboard/conversations")
      .then(({ conversations: results }) => {
        if (active) setConversations(results || []);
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

  async function toggleHistory(item) {
    if (historyId === item._id) {
      setHistoryId("");
      return;
    }
    if (item.fullConversation) {
      setHistoryId(item._id);
      return;
    }

    setHistoryLoadingId(item._id);
    setError("");
    try {
      const { conversation } = await apiRequest(
        `/dashboard/shops/${item.shopId}/conversations/${item._id}`,
      );
      setConversations((current) => current.map((entry) => (
        entry._id === item._id ? { ...entry, fullConversation: conversation } : entry
      )));
      setHistoryId(item._id);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setHistoryLoadingId("");
    }
  }

  async function refreshSummary(item) {
    setSummaryLoadingId(item._id);
    setError("");
    try {
      const { summary } = await apiRequest(
        `/dashboard/shops/${item.shopId}/conversations/${item._id}/summary`,
        { method: "POST" },
      );
      setConversations((current) => current.map((entry) => (
        entry._id === item._id
          ? {
            ...entry,
            summary,
            ...(entry.fullConversation ? { fullConversation: { ...entry.fullConversation, summary } } : {}),
          }
          : entry
      )));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSummaryLoadingId("");
    }
  }

  return (
    <section className="space-y-5 border-t border-slate-200 pt-7">
      <header>
        <p className="text-sm font-bold uppercase tracking-widest text-blue-700">Customer support</p>
        <h2 className="mt-1 text-xl font-black text-slate-950">Customer conversations</h2>
        <p className="mt-1 text-sm text-slate-500">Chats across all your shops, with customer contact and Gemini summaries.</p>
      </header>
      <ErrorMessage>{error}</ErrorMessage>
      {loading ? <LoadingState label="Loading customer conversations…" /> : conversations.length ? (
        <div className="divide-y divide-slate-200 border-y border-slate-200">
          {conversations.map((item) => {
            const latestMessage = item.messages?.[0];
            const fullConversation = item.fullConversation;
            const expanded = historyId === item._id;
            const historyBusy = historyLoadingId === item._id;
            const summaryBusy = summaryLoadingId === item._id;
            return (
              <article key={item._id} className="py-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-xs font-bold uppercase tracking-wide text-blue-700">{item.shopName}</p>
                    <h3 className="mt-1 font-bold text-slate-950">{item.customer?.name || "Customer"}</h3>
                    {item.customer?.email && (
                      <a href={`mailto:${item.customer.email}`} className="mt-1 inline-flex items-center gap-1.5 break-all text-sm text-blue-700 hover:text-blue-900">
                        <Mail size={14} className="shrink-0" /> {item.customer.email}
                      </a>
                    )}
                    <p className="mt-1 text-xs text-slate-500">Last active {new Date(item.updatedAt).toLocaleString()}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => toggleHistory(item)}
                      disabled={historyBusy}
                      className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:border-blue-300 hover:text-blue-700 disabled:opacity-50"
                    >
                      {historyBusy ? <LoaderCircle size={15} className="animate-spin" /> : <MessageSquareText size={15} />}
                      {expanded ? "Hide chat history" : "View chat history"}
                      {expanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                    </button>
                    <button
                      type="button"
                      onClick={() => refreshSummary(item)}
                      disabled={summaryBusy || !latestMessage}
                      className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:border-emerald-300 hover:text-emerald-800 disabled:opacity-50"
                    >
                      {summaryBusy ? <LoaderCircle size={15} className="animate-spin" /> : <RefreshCw size={15} />}
                      {item.summary?.text ? "Refresh summary" : "Summarize chat"}
                    </button>
                  </div>
                </div>

                {latestMessage && (
                  <p className="mt-3 text-sm leading-6 text-slate-600">
                    <span className="font-semibold">Latest from {latestMessage.role === "user" ? "customer" : "Gemini"}:</span> {latestMessage.content}
                  </p>
                )}

                {item.summary?.text ? (
                  <div className="mt-4 border-l-2 border-emerald-500 pl-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-sm font-bold text-slate-800">What the customer wanted</h4>
                      {item.summary.stale && <span className="text-xs font-semibold text-amber-700">Needs refresh</span>}
                    </div>
                    <p className="mt-1 whitespace-pre-line text-sm leading-6 text-slate-600">{item.summary.text}</p>
                  </div>
                ) : <p className="mt-3 text-sm text-slate-500">No summary yet.</p>}

                {expanded && fullConversation && (
                  <div className="mt-4 max-h-96 space-y-3 overflow-y-auto rounded-lg bg-slate-50 p-4">
                    {fullConversation.messages?.length ? fullConversation.messages.map((message, index) => (
                      <div key={`${message.createdAt || "message"}-${index}`} className={`max-w-[90%] ${message.role === "user" ? "ml-auto" : ""}`}>
                        <p className="mb-1 text-xs font-semibold text-slate-500">{message.role === "user" ? item.customer?.name || "Customer" : "Gemini assistant"}</p>
                        <p className={`whitespace-pre-wrap rounded-lg px-3 py-2 text-sm leading-6 ${message.role === "user" ? "bg-blue-700 text-white" : "bg-white text-slate-700 ring-1 ring-slate-200"}`}>{message.content}</p>
                      </div>
                    )) : <p className="text-sm text-slate-500">No messages in this chat yet.</p>}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      ) : (
        <EmptyState title="No customer chats yet" description="Customer messages from any of your shop pages will appear here." />
      )}
    </section>
  );
}
