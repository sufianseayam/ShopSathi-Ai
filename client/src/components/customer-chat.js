"use client";

import { useEffect, useRef, useState } from "react";
import { Bot, LoaderCircle, MessageCircle, Send } from "lucide-react";
import { ErrorMessage } from "@/components/dashboard-ui";
import { apiRequest } from "@/lib/api";

export function CustomerChat({ shopId }) {
  const [conversationId, setConversationId] = useState("");
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const messagesElement = useRef(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    apiRequest(`/customer/shops/${shopId}/conversations`, { method: "POST" })
      .then(({ conversation }) => {
        if (!active) return;
        setConversationId(conversation._id);
        setMessages(conversation.messages || []);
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

  useEffect(() => {
    if (messagesElement.current) {
      messagesElement.current.scrollTop = messagesElement.current.scrollHeight;
    }
  }, [messages]);

  async function sendMessage(event) {
    event.preventDefault();
    const message = draft.trim();
    if (!message || !conversationId || sending) return;

    setError("");
    setDraft("");
    setMessages((current) => [...current, { role: "user", content: message }]);
    setSending(true);
    try {
      const result = await apiRequest(
        `/customer/shops/${shopId}/conversations/${conversationId}/messages`,
        { method: "POST", body: { message } },
      );
      setMessages((current) => [...current, result.message]);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <header className="flex items-center gap-3 border-b border-slate-200 px-5 py-4">
        <span className="grid size-10 place-items-center rounded-lg bg-emerald-100 text-emerald-800">
          <Bot size={20} />
        </span>
        <div>
          <h2 className="font-bold text-slate-950">Ask this shop</h2>
          <p className="text-sm text-slate-500">Product questions and shop support</p>
        </div>
        <MessageCircle className="ml-auto text-slate-400" size={19} />
      </header>

      <div ref={messagesElement} className="max-h-96 min-h-48 space-y-3 overflow-y-auto bg-slate-50 p-4" aria-live="polite">
        {loading ? (
          <div className="flex items-center gap-2 py-4 text-sm text-slate-500"><LoaderCircle size={16} className="animate-spin" /> Opening conversation…</div>
        ) : messages.length ? messages.map((message, index) => (
          <p
            key={`${message.createdAt || "message"}-${index}`}
            className={`max-w-[85%] whitespace-pre-wrap rounded-xl px-3.5 py-2.5 text-sm leading-6 ${message.role === "user" ? "ml-auto bg-blue-700 text-white" : "bg-white text-slate-700 shadow-sm ring-1 ring-slate-200"}`}
          >
            {message.content}
          </p>
        )) : (
          <p className="max-w-lg py-3 text-sm leading-6 text-slate-500">Ask about products, availability, delivery, or anything else this shop can help with.</p>
        )}
        {sending && <p className="flex items-center gap-2 text-sm text-slate-500"><LoaderCircle size={15} className="animate-spin" /> Getting a reply…</p>}
      </div>

      <div className="border-t border-slate-200 p-4">
        <ErrorMessage>{error}</ErrorMessage>
        <form onSubmit={sendMessage} className="mt-2 flex items-end gap-2">
          <label className="sr-only" htmlFor={`chat-message-${shopId}`}>Message the shop assistant</label>
          <textarea
            id={`chat-message-${shopId}`}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            maxLength={2000}
            rows={2}
            placeholder="Ask a question…"
            disabled={loading || !conversationId || sending}
            className="min-h-12 flex-1 resize-y rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-100"
          />
          <button
            type="submit"
            title="Send message"
            aria-label="Send message"
            disabled={loading || !conversationId || sending || !draft.trim()}
            className="grid size-11 shrink-0 place-items-center rounded-lg bg-blue-700 text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {sending ? <LoaderCircle size={18} className="animate-spin" /> : <Send size={18} />}
          </button>
        </form>
      </div>
    </section>
  );
}
