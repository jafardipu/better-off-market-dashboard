import { CheckCheck } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import AttachmentGrid from "./AttachmentGrid";
import type { ChatMessage } from "./types";

type Props = {
  message: ChatMessage;
  userId?: string;
  showTimestamp: boolean;
  /** Resend a message that failed to send. */
  onRetry?: (messageId: string) => void;
};

export default function MessageBubble({
  message,
  userId,
  showTimestamp,
  onRetry,
}: Props) {
  const isMe = message.sender === userId;
  const failed = message._status === "failed";
  const hasImages = (message.imageUrl?.length ?? 0) > 0;
  const time = message.createdAt
    ? format(new Date(message.createdAt), "h:mm a")
    : "";

  return (
    <div className={cn("flex flex-col", isMe ? "items-end" : "items-start")}>
      {showTimestamp && (
        <span className="mb-1 px-1 text-xs text-slate-400">{time}</span>
      )}

      {hasImages && (
        <AttachmentGrid
          urls={message.imageUrl ?? []}
          align={isMe ? "end" : "start"}
        />
      )}

      {message.text && (
        <div className="relative">
          <div
            className={cn(
              "rounded-2xl px-4 py-2.5 text-sm leading-relaxed",
              isMe
                ? "bg-main-color text-white rounded-br-md"
                : "bg-[#ECEEF0] text-[#191C1E] rounded-bl-md",
              isMe && message.seen && "pr-7",
              message._isPending && "opacity-60",
            )}
          >
            {message.text}
          </div>

          {isMe && message.seen && (
            <CheckCheck className="absolute bottom-2 right-2 size-3 text-emerald-300" />
          )}
        </div>
      )}

      {isMe && failed && (
        <p className="mt-1 flex items-center gap-2 px-1 text-xs text-red-500">
          Not sent.
          {onRetry && (
            <button
              type="button"
              onClick={() => onRetry(message._id)}
              className="cursor-pointer font-semibold underline-offset-2 hover:underline"
            >
              Retry
            </button>
          )}
        </p>
      )}
    </div>
  );
}
