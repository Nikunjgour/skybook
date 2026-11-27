"use client";

import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import {
  AlertCircle,
  Loader2,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import { ApiError, sendAiChatApi } from "@/lib/api-client";
import type { AiChatHistoryItem } from "@/types";
import { ChatMessage, type UiChatMessage } from "@/components/ai/ChatMessage";

const SUGGESTION_CHIPS = [
  "Flights from Delhi to Mumbai",
  "Cheapest flight to Goa",
  "How do I cancel a booking?",
];

const WELCOME_MESSAGE: UiChatMessage = {
  id: "welcome",
  role: "assistant",
  text: "Hi! I am SkyBook Assistant. Ask me about flight routes, cheapest fares, travel tips, or how booking and cancellation work on SkyBook.",
};

// Ye AiChatWidget component Home page ke bottom-right me floating AI button aur accessible English travel chat window render karta hai. Input: koi nahi. Output: floating chat widget JSX.
export function AiChatWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<UiChatMessage[]>([WELCOME_MESSAGE]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const msgCounterRef = useRef(0);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  const hasUserMessages = messages.some((item) => item.role === "user");

  // Chat window khulne par input focus aur Escape key se band karne ka handler lagate hain
  useEffect(() => {
    if (!isOpen) return;

    inputRef.current?.focus();

    function handleKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen]);

  // Naya message aane ya Thinking state change hone par messages list ko bottom par scroll karte hain
  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isLoading, isOpen]);

  // Ye helper user ka message state me add karke POST /api/ai/chat ko last 6 history turns ke saath bhejta hai. Input: text string. Output: Promise<void>.
  async function sendMessageText(rawText: string): Promise<void> {
    const trimmed = rawText.trim();
    if (!trimmed || isLoading) {
      return;
    }

    setError(null);

    // Welcome bubble ko chhodkar sirf real conversation ke last 6 turns backend ko bhejte hain
    const historyPayload: AiChatHistoryItem[] = messages
      .filter((item) => item.id !== "welcome")
      .slice(-6)
      .map((item) => ({
        role: item.role,
        text: item.text.slice(0, 1000),
      }));

    msgCounterRef.current += 1;
    const userMessage: UiChatMessage = {
      id: `user-${msgCounterRef.current}`,
      role: "user",
      text: trimmed,
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setIsLoading(true);

    try {
      const response = await sendAiChatApi({
        message: trimmed,
        history: historyPayload,
      });

      msgCounterRef.current += 1;
      const assistantMessage: UiChatMessage = {
        id: `assistant-${msgCounterRef.current}`,
        role: "assistant",
        text: response.reply,
        flights: response.flights,
      };
      setMessages((prev) => [...prev, assistantMessage]);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError("Unable to reach the assistant right now. Please try again.");
      }
    } finally {
      setIsLoading(false);
    }
  }

  // Ye form submit handler send button click par message bhejta hai. Input: FormEvent. Output: void.
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void sendMessageText(input);
  }

  // Ye keyboard handler Enter dabane par send aur Shift+Enter par nayi line allow karta hai. Input: KeyboardEvent. Output: void.
  function handleTextareaKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void sendMessageText(input);
    }
  }

  return (
    <>
      {!isOpen && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label="Open SkyBook AI Assistant"
          className="fixed bottom-5 right-5 z-40 inline-flex h-14 cursor-pointer items-center gap-2.5 rounded-full bg-gradient-to-r from-sky-600 to-blue-600 px-5 text-sm font-semibold text-white shadow-lg shadow-sky-600/30 transition-transform hover:scale-[1.03] hover:from-sky-700 hover:to-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-2"
        >
          <Sparkles className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span className="hidden sm:inline">AI Assistant</span>
        </button>
      )}

      {isOpen && (
        <section
          role="dialog"
          aria-modal="false"
          aria-label="SkyBook Assistant"
          className="fixed inset-3 z-50 flex flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xl sm:inset-auto sm:bottom-5 sm:right-5 sm:h-[560px] sm:w-[400px]"
        >
          <header className="flex items-center justify-between gap-3 bg-gradient-to-r from-sky-700 to-blue-700 px-4 py-3.5 text-white">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15 backdrop-blur-xs">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-sm font-bold leading-tight">
                  SkyBook Assistant
                </h2>
                <p className="text-[11px] text-sky-100">
                  Flights, fares &amp; travel help
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Close SkyBook Assistant"
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-sky-100 transition-colors hover:bg-white/15 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </header>

          <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
            {messages.map((msg) => (
              <ChatMessage key={msg.id} message={msg} />
            ))}

            {!hasUserMessages && (
              <div className="space-y-1.5 pt-1">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                  Try asking
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {SUGGESTION_CHIPS.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      disabled={isLoading}
                      onClick={() => void sendMessageText(chip)}
                      className="cursor-pointer rounded-full border border-sky-200 bg-sky-50 px-3 py-1.5 text-left text-xs font-medium text-sky-800 transition-colors hover:border-sky-300 hover:bg-sky-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {chip}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {isLoading && (
              <div
                role="status"
                aria-label="Assistant is thinking"
                className="inline-flex items-center gap-2 rounded-2xl rounded-bl-sm bg-slate-100 px-3.5 py-2.5 text-xs font-medium text-slate-600"
              >
                <Loader2
                  className="h-3.5 w-3.5 animate-spin text-sky-600"
                  aria-hidden="true"
                />
                <span>Thinking...</span>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-medium text-rose-700"
              >
                <AlertCircle
                  className="mt-0.5 h-3.5 w-3.5 shrink-0"
                  aria-hidden="true"
                />
                <span>{error}</span>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          <form
            onSubmit={handleSubmit}
            className="border-t border-slate-100 bg-slate-50/70 p-3"
          >
            <div className="flex items-end gap-2">
              <textarea
                ref={inputRef}
                rows={1}
                maxLength={500}
                value={input}
                disabled={isLoading}
                onChange={(e) => {
                  setInput(e.target.value);
                  if (error) setError(null);
                }}
                onKeyDown={handleTextareaKeyDown}
                placeholder="Ask about flights, fares, or travel..."
                aria-label="Message SkyBook Assistant"
                className="max-h-24 min-h-10 flex-1 resize-none rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20 disabled:cursor-not-allowed disabled:bg-slate-100"
              />
              <button
                type="submit"
                disabled={isLoading || !input.trim()}
                aria-label="Send message"
                className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-sky-600 text-white shadow-xs transition-colors hover:bg-sky-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <p className="mt-1.5 text-right text-[10px] text-slate-400">
              Press Enter to send · Shift+Enter for new line
            </p>
          </form>
        </section>
      )}
    </>
  );
}
