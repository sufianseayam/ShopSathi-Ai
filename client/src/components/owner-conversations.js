"use client";

import { useEffect, useState } from "react";
import { LoaderCircle, Mail, MessageSquareText, RefreshCw } from "lucide-react";
import { EmptyState, ErrorMessage, LoadingState } from "@/components/dashboard-ui";
import { apiRequest } from "@/lib/api";

export function OwnerConversations({ shopId }) {
  const [conversations, setConversations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [summaryId, setSummaryId] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    apiRequest(`/dashboard/shops/${shopId}/conversations`)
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
  }, [shopId]);

  async function summarize(conversationId) {
    setSummaryId(conversationId);
    setError("");
    try {
      const { summary } = await apiRequest(
        `/dashboard/shops/${shopId}/conversations/${conversationId}/summary`,
        { method: "POST" },
      );
      setConversations((current) => current.map((conversation) => (
        conversation._id === conversationId ? { ...conversation, summary } : conversation
      )));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSummaryId("");
    }
  }

  return (
    <section className="space-y-4 border-t border-slate-200 pt-6">
      <header>
        <p className="text-sm font-bold uppercase tracking-widest text-blue-700">Customer support</p>
        <h2 className="mt-1 text-xl font-black text-slate-950">Customer conversations</h2>
      </header>
      <ErrorMessage>{error}</ErrorMessage>
      {loading ? <LoadingState label="Loading conversations…" /> : conversations.length ? (
        <div className="divide-y divide-slate-200 border-y border-slate-200">
          {conversations.map((conversation) => {
            const latestMessage = conversation.messages?.[0];
            const isSummarizing = summaryId === conversation._id;
            return (
              <article key={conversation._id} className="py-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="font-bold text-slate-950">{conversation.customer?.name || "Customer"}</h3>
                    {conversation.customer?.email && (
                      <a href={`mailto:${conversation.customer.email}`} className="mt-1 inline-flex items-center gap-1.5 text-sm text-blue-700 hover:text-blue-900">
                        <Mail size={14} /> {conversation.customer.email}
                      </a>
                    )}
                    <p className="mt-1 text-xs text-slate-500">Last active {new Date(conversation.updatedAt).toLocaleString()}</p>
                  </div>
                  {latestMessage && (
                    <p className="max-w-xl text-sm leading-6 text-slate-600">
                      <MessageSquareText size={15} className="mr-1 inline align-[-2px]" />
                      <span className="font-semibold">{latestMessage.role === "user" ? "Customer" : "Gemini"}:</span> {latestMessage.content}
                    </p>
                  )}
                </div>

                {conversation.summary?.text ? (
                  <div className="mt-4 border-l-2 border-emerald-500 pl-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-sm font-bold text-slate-800">What the customer wanted</h4>
                      {conversation.summary.stale && <span className="text-xs font-semibold text-amber-700">Needs refresh</span>}
                    </div>
                    <p className="mt-1 whitespace-pre-line text-sm leading-6 text-slate-600">{conversation.summary.text}</p>
                  </div>
                ) : (
                  <p className="mt-4 text-sm text-slate-500">No summary yet.</p>
                )}

                <button
                  type="button"
                  onClick={() => summarize(conversation._id)}
                  disabled={isSummarizing || !latestMessage}
                  className="mt-3 inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:border-blue-300 hover:text-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isSummarizing ? <LoaderCircle size={15} className="animate-spin" /> : <RefreshCw size={15} />}
                  {conversation.summary?.text ? "Refresh summary" : "Summarize conversation"}
                </button>
              </article>
            );
          })}
        </div>
      ) : (
        <EmptyState title="No customer conversations yet" description="Customer chats started from your shop page will appear here." />
      )}
    </section>
  );
}
