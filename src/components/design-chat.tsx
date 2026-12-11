"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { Check, FileImage, LoaderCircle, Send, Upload } from "lucide-react";

type Mockup = {
  id: string;
  version: number;
  fileName: string;
  mimeType: string;
  status: "PENDING_APPROVAL" | "APPROVED" | "REVISION_REQUESTED";
  reviewNote: string | null;
  createdAt: string;
  reviewedAt: string | null;
};

export type ChatMessage = {
  id: string;
  body: string;
  createdAt: string;
  author: { id: string; name: string; role: string };
  mockupVersion: Mockup | null;
};

type Props = {
  conversationId: string;
  currentUserId: string;
  isAdmin: boolean;
  messages: ChatMessage[];
};

function formatTime(value: string) {
  return new Date(value).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
}

export function DesignChat({ conversationId, currentUserId, isAdmin, messages: initialMessages }: Props) {
  const [messages, setMessages] = useState(initialMessages);
  const [body, setBody] = useState("");
  const [revisionNote, setRevisionNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  const refresh = useCallback(async () => {
    try {
      const response = await fetch(`/api/conversations/${conversationId}/messages`, { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not load messages.");
      setMessages(result.messages as ChatMessage[]);
      setError("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not refresh the conversation.");
    }
  }, [conversationId]);

  useEffect(() => {
    const timer = window.setInterval(refresh, 5000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = body.trim();
    if (!trimmed) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/conversations/${conversationId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: trimmed }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not send this message.");
      setBody("");
      await refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not send this message.");
    } finally {
      setBusy(false);
    }
  }

  async function sendMockup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const file = (new FormData(form).get("mockup"));
    if (!(file instanceof File) || file.size === 0) {
      setError("Choose a PNG, JPEG, or PDF mockup first.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/conversations/${conversationId}/mockups`, {
        method: "POST",
        body: new FormData(form),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not upload the mockup.");
      form.reset();
      await refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not upload the mockup.");
    } finally {
      setBusy(false);
    }
  }

  async function reviewMockup(mockupId: string, action: "approve" | "request_revision") {
    if (action === "request_revision" && !revisionNote.trim()) {
      setError("Please describe the changes you want before requesting a revision.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/mockups/${mockupId}/review`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          note: action === "request_revision" ? revisionNote.trim() : undefined,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not submit the mockup review.");
      setRevisionNote("");
      await refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not submit the mockup review.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <header className="border-b border-slate-200 px-5 py-4">
        <h2 className="font-black">Jersey design conversation</h2>
        <p className="mt-1 text-sm text-slate-500">
          Describe your team’s jersey needs. Your design and mockup approval stay in this private thread.
        </p>
      </header>

      <div className="max-h-[560px] min-h-72 space-y-4 overflow-y-auto bg-slate-50 p-5" aria-live="polite">
        {messages.length === 0 && (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center">
            <FileImage className="mx-auto text-orange-500" size={28} />
            <p className="mt-3 font-bold">Start your jersey brief</p>
            <p className="mt-1 text-sm text-slate-500">Share the sport, colors, team name, quantities, sizes, and any design ideas.</p>
          </div>
        )}
        {messages.map((message) => {
          const mine = message.author.id === currentUserId;
          const mockup = message.mockupVersion;
          return (
            <article key={message.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[88%] rounded-2xl px-4 py-3 ${mine ? "bg-slate-900 text-white" : "border border-slate-200 bg-white text-slate-900"}`}>
                <div className="mb-1 flex items-center gap-2 text-xs opacity-70">
                  <span className="font-bold">{mine ? "You" : message.author.name}</span>
                  <time>{formatTime(message.createdAt)}</time>
                </div>
                <p className="whitespace-pre-wrap break-words text-sm leading-6">{message.body}</p>
                {mockup && (
                  <div className={`mt-3 rounded-xl p-3 ${mine ? "bg-white/10" : "bg-slate-50"}`}>
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-bold">Mockup v{mockup.version}</p>
                        <a className="text-xs underline" href={`/api/mockups/${mockup.id}/file`} target="_blank" rel="noreferrer">
                          {mockup.fileName}
                        </a>
                      </div>
                      <span className={`rounded-full px-2.5 py-1 text-[11px] font-black ${
                        mockup.status === "APPROVED" ? "bg-emerald-100 text-emerald-800" :
                        mockup.status === "REVISION_REQUESTED" ? "bg-amber-100 text-amber-800" :
                        "bg-orange-100 text-orange-800"
                      }`}>
                        {mockup.status === "PENDING_APPROVAL" ? "Needs your approval" :
                          mockup.status === "APPROVED" ? "Approved" : "Revision requested"}
                      </span>
                    </div>
                    {mockup.mimeType.startsWith("image/") && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={`/api/mockups/${mockup.id}/file`}
                        alt={`Jersey mockup version ${mockup.version}`}
                        className="mt-3 max-h-72 max-w-full rounded-lg object-contain"
                      />
                    )}
                    {mockup.reviewNote && <p className="mt-2 text-xs">Customer note: {mockup.reviewNote}</p>}
                    {!isAdmin && mockup.status === "PENDING_APPROVAL" && (
                      <div className="mt-3 space-y-2">
                        <textarea
                          value={revisionNote}
                          onChange={(event) => setRevisionNote(event.target.value)}
                          maxLength={500}
                          placeholder="If requesting a revision, describe what to change..."
                          className="w-full rounded-lg border border-slate-200 bg-white p-2 text-sm text-slate-900 outline-none focus:border-orange-500"
                          rows={2}
                        />
                        <div className="flex flex-wrap gap-2">
                          <button disabled={busy} onClick={() => reviewMockup(mockup.id, "approve")} className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-50">
                            <Check size={14} /> Approve mockup
                          </button>
                          <button disabled={busy} onClick={() => reviewMockup(mockup.id, "request_revision")} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-bold text-slate-700 disabled:opacity-50">
                            Request revision
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </article>
          );
        })}
        <div ref={bottomRef} />
      </div>

      <div className="border-t border-slate-200 p-4">
        {error && <p role="alert" className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{error}</p>}
        <form onSubmit={sendMessage} className="flex items-end gap-2">
          <textarea
            value={body}
            onChange={(event) => setBody(event.target.value)}
            maxLength={3000}
            rows={2}
            placeholder={isAdmin ? "Reply to the customer..." : "Describe the jersey you need..."}
            className="min-h-12 flex-1 resize-y rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none focus:border-orange-500"
          />
          <button type="submit" disabled={busy || !body.trim()} aria-label="Send message" className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-orange-500 text-white hover:bg-orange-400 disabled:opacity-50">
            {busy ? <LoaderCircle className="animate-spin" size={19} /> : <Send size={19} />}
          </button>
        </form>
        {isAdmin && (
          <form onSubmit={sendMockup} className="mt-3 flex flex-wrap items-center gap-3">
            <label className="flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-3 text-sm font-semibold text-slate-600 hover:border-orange-300">
              <Upload size={16} />
              Attach mockup
              <input name="mockup" type="file" accept=".png,.jpg,.jpeg,.pdf,image/png,image/jpeg,application/pdf" className="sr-only" />
            </label>
            <button type="submit" disabled={busy} className="rounded-lg border border-orange-200 px-3 py-2 text-sm font-bold text-orange-700 hover:bg-orange-50 disabled:opacity-50">
              Send for approval
            </button>
            <span className="text-xs text-slate-400">PNG, JPEG or PDF · 12 MB max</span>
          </form>
        )}
      </div>
    </section>
  );
}
