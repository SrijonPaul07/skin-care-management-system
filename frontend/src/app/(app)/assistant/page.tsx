"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { GlowwyMark } from "@/components/Brand";
import { SendIcon } from "@/components/Icons";
import { Button, ConfirmDialog, ErrorState, Loading } from "@/components/ui";
import { useToast } from "@/context/ToastContext";
import { api, errorMessage } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { useApi } from "@/lib/useApi";
import type { ChatData, ChatMessage } from "@/types";

/**
 * Turns the assistant's plain text into paragraphs and bullet lists,
 * and **bold** into <strong>. No HTML from the model is ever rendered.
 */
function MessageText({ text }: { text: string }) {
  const bullet = /^\s*([-*•]|\d+[.)])\s+/;
  const inline = (line: string) =>
    line.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
      part.startsWith("**") && part.endsWith("**") ? <strong key={i}>{part.slice(2, -2)}</strong> : part,
    );

  // Group the lines into paragraphs (split by blank lines) and bullet lists (runs of "- " lines).
  const groups: { list: boolean; lines: string[] }[] = [];
  for (const raw of text.split("\n")) {
    const line = raw.trimEnd();
    const last = groups[groups.length - 1];
    if (!line.trim()) {
      groups.push({ list: false, lines: [] }); // paragraph break
    } else if (bullet.test(line)) {
      if (last?.list) last.lines.push(line.replace(bullet, ""));
      else groups.push({ list: true, lines: [line.replace(bullet, "")] });
    } else if (last && !last.list) last.lines.push(line);
    else groups.push({ list: false, lines: [line] });
  }

  return (
    <>
      {groups
        .filter((g) => g.lines.length)
        .map((g, b) =>
          g.list ? (
            <ul key={b} className="my-1 list-disc space-y-1 pl-5">
              {g.lines.map((l, i) => (
                <li key={i}>{inline(l)}</li>
              ))}
            </ul>
          ) : (
            <p key={b} className="[&:not(:first-child)]:mt-2">
              {g.lines.map((l, i) => (
                <span key={i}>
                  {i > 0 && <br />}
                  {inline(l)}
                </span>
              ))}
            </p>
          ),
        )}
    </>
  );
}

export default function AssistantPage() {
  const { notify } = useToast();
  const { data, loading, error, reload, setData } = useApi(() => api.get<ChatData>("/assistant/messages"));
  const [text, setText] = useState("");
  const [sending, setSending] = useState<string | null>(null); // the question waiting for a reply
  const [sendError, setSendError] = useState<string | null>(null);
  const [clearing, setClearing] = useState(false);
  const [busy, setBusy] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const count = data?.messages.length ?? 0;
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [count, sending]);

  async function send(question: string) {
    const content = question.trim();
    if (!content || sending || !data) return;
    setSending(content);
    setSendError(null);
    setText("");
    try {
      const res = await api.post<{ question: ChatMessage; answer: ChatMessage; mode: ChatData["mode"] }>("/assistant/messages", {
        content,
      });
      setData({ ...data, messages: [...data.messages, res.question, res.answer], mode: res.mode });
    } catch (err) {
      setSendError(errorMessage(err));
      setText(content); // give the question back so it can be sent again
    } finally {
      setSending(null);
      inputRef.current?.focus();
    }
  }

  if (loading && !data) return <Loading />;
  if (error || !data) return <ErrorState message={error ?? "No data"} onRetry={reload} />;

  return (
    <div className="mx-auto flex max-w-3xl flex-col">
      <header className="flex items-center gap-3 rounded-t-[2rem] bg-white/90 p-4 ring-1 ring-white sm:p-5">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-blush-50">
          <GlowwyMark size={34} />
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-2xl leading-tight">Glowwy Assistant</h1>
          <p className="flex items-center gap-1.5 text-sm text-cream-600">
            Personal guidance ·{" "}
            <span className="inline-flex items-center gap-1 font-semibold text-leaf-700">
              <span aria-hidden="true" className="h-2 w-2 rounded-full bg-leaf-500" /> Online
            </span>
          </p>
        </div>
        {data.messages.length > 0 && (
          <Button variant="ghost" className="px-3" onClick={() => setClearing(true)}>
            Clear chat
          </Button>
        )}
      </header>

      <section
        aria-label="Conversation"
        className="min-h-[50vh] space-y-4 bg-white/60 p-4 ring-1 ring-white backdrop-blur sm:p-5"
      >
        <div className="flex gap-2">
          <GlowwyMark size={28} className="mt-1 shrink-0" />
          <div className="max-w-[85%] rounded-3xl rounded-tl-md bg-white px-4 py-3 text-cream-900 shadow-sm">
            Hi! I&apos;m Glowwy. Ask me about products, routines or ingredients. I know your skin profile, allergies and
            routines, so my answers are about <em>your</em> skin.
          </div>
        </div>

        <ol className="space-y-4" aria-live="polite">
          {data.messages.map((m) =>
            m.role === "USER" ? (
              <li key={m.id} className="flex justify-end">
                <div className="max-w-[85%] rounded-3xl rounded-tr-md bg-blush-700 px-4 py-3 text-white shadow-sm">
                  <span className="sr-only">You said: </span>
                  {m.content}
                </div>
              </li>
            ) : (
              <li key={m.id} className="flex gap-2">
                <GlowwyMark size={28} className="mt-1 shrink-0" />
                <div className="max-w-[85%] rounded-3xl rounded-tl-md bg-white px-4 py-3 text-cream-900 shadow-sm">
                  <span className="sr-only">Glowwy said: </span>
                  <MessageText text={m.content} />
                  <p className="mt-1 text-right text-[0.7rem] text-cream-500">{formatDateTime(m.created_at)}</p>
                </div>
              </li>
            ),
          )}
          {sending && (
            <>
              <li className="flex justify-end">
                <div className="max-w-[85%] rounded-3xl rounded-tr-md bg-blush-700 px-4 py-3 text-white opacity-80 shadow-sm">
                  {sending}
                </div>
              </li>
              <li className="flex gap-2">
                <GlowwyMark size={28} className="mt-1 shrink-0" />
                <div role="status" className="rounded-3xl rounded-tl-md bg-white px-4 py-4 shadow-sm">
                  <span className="sr-only">Glowwy is typing…</span>
                  <span aria-hidden="true" className="flex gap-1">
                    <span className="typing-dot h-2 w-2 rounded-full bg-blush-400" />
                    <span className="typing-dot h-2 w-2 rounded-full bg-blush-400" />
                    <span className="typing-dot h-2 w-2 rounded-full bg-blush-400" />
                  </span>
                </div>
              </li>
            </>
          )}
        </ol>
        <div ref={endRef} />
      </section>

      <div className="rounded-b-[2rem] bg-white/90 p-4 ring-1 ring-white sm:p-5">
        {data.suggestions.length > 0 && (
          <div>
            <p className="eyebrow">Try asking</p>
            <ul className="mt-2 flex flex-wrap gap-2">
              {data.suggestions.map((s) => (
                <li key={s}>
                  <button
                    type="button"
                    onClick={() => send(s)}
                    disabled={!!sending}
                    className="min-h-10 rounded-full border border-coral-300 bg-coral-50 px-4 text-sm font-semibold text-coral-700 hover:bg-coral-100 focus-visible:outline-2 focus-visible:outline-coral-600 disabled:opacity-50"
                  >
                    {s}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {sendError && (
          <p role="alert" className="mt-3 text-sm text-rose-700">
            {sendError}
          </p>
        )}

        <form
          className="mt-3 flex items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            send(text);
          }}
        >
          <label htmlFor="chat-input" className="sr-only">
            Message Glowwy
          </label>
          <textarea
            id="chat-input"
            ref={inputRef}
            rows={1}
            maxLength={1000}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send(text);
              }
            }}
            placeholder="Ask about your skin, products or routine…"
            className="block max-h-40 min-h-12 w-full resize-y rounded-3xl border border-cream-300 bg-white px-4 py-3 text-base focus:border-blush-600 focus:outline-2 focus:outline-blush-600/30"
          />
          <button
            type="submit"
            disabled={!text.trim() || !!sending}
            aria-label="Send message"
            className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-blush-700 text-white hover:bg-blush-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blush-700 disabled:opacity-50"
          >
            <SendIcon />
          </button>
        </form>
        <p className="mt-3 text-center text-xs text-cream-600">
          {data.disclaimer || "General skincare education only — not a diagnosis."}{" "}
          {data.mode === "builtin" && <span>(Running on Glowwy&apos;s built-in answers.)</span>}{" "}
          Need a professional?{" "}
          <Link href="/appointments" className="font-semibold text-blush-800 underline underline-offset-2">
            Book a consultation
          </Link>
        </p>
      </div>

      <ConfirmDialog
        open={clearing}
        title="Clear the chat?"
        message="All messages in this conversation will be deleted."
        confirmLabel="Clear chat"
        busy={busy}
        onCancel={() => setClearing(false)}
        onConfirm={async () => {
          setBusy(true);
          try {
            await api.del("/assistant/messages");
            setData({ ...data, messages: [] });
            setClearing(false);
            notify("Chat cleared");
          } catch (err) {
            notify(errorMessage(err), "error");
          } finally {
            setBusy(false);
          }
        }}
      />
    </div>
  );
}
