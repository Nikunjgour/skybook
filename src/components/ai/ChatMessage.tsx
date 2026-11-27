import type { AiChatRole, Flight } from "@/types";
import { cn } from "@/lib/utils";
import { ChatFlightCard } from "@/components/ai/ChatFlightCard";

export interface UiChatMessage {
  id: string;
  role: AiChatRole;
  text: string;
  flights?: Flight[];
}

interface ChatMessageProps {
  message: UiChatMessage;
}

// Ye ChatMessage component user ya assistant ka chat bubble aur agar assistant ne flights bheji hon to ChatFlightCard list render karta hai. Input: UiChatMessage object. Output: message bubble JSX.
export function ChatMessage({ message }: ChatMessageProps) {
  const isUser = message.role === "user";

  return (
    <div
      className={cn(
        "flex flex-col gap-2",
        isUser ? "items-end" : "items-start"
      )}
    >
      <div
        className={cn(
          "max-w-[88%] whitespace-pre-line rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed",
          isUser
            ? "rounded-br-sm bg-sky-600 text-white shadow-xs"
            : "rounded-bl-sm bg-slate-100 text-slate-800"
        )}
      >
        {message.text}
      </div>

      {!isUser && message.flights && message.flights.length > 0 && (
        <div className="w-full space-y-2 pr-2">
          {message.flights.map((flight) => (
            <ChatFlightCard
              key={`${flight.id}-${flight.displayDate ?? ""}`}
              flight={flight}
            />
          ))}
        </div>
      )}
    </div>
  );
}
