"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { formatDistanceToNowStrict } from "date-fns";
import { useSelector } from "react-redux";
import { MessageCirclePlus } from "lucide-react";
import { cn } from "@/lib/utils";
import { useSocket } from "@/context/SocketContextApi";
import { envConfig } from "@/config";
import { selectUser } from "@/redux/features/authSlice";
import ConversationSidebar from "./ConversationSidebar";
import ChatHeader from "./ChatHeader";
import ChatMessages from "./ChatMessages";
import MessageInput from "./MessageInput";
import type {
  ChatContact,
  ChatListItem,
  ChatMessage,
  Conversation,
  SelectedUser,
  SocketAck,
} from "./types";
import { initialsFromName } from "./Chatfileutils";
import { toast } from "sonner";
import { useGetUserByIdQuery } from "@/redux/api/profileApi";
import { useFileUploadMutation } from "@/redux/api/uploadApi";

function normalizeMessage(raw: any): ChatMessage {
  return {
    _id: raw._id,
    sender: raw.sender,
    text: raw.text ?? "",
    imageUrl: raw.imageUrl,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
    seen: raw.seen,
    chat: raw.chat,
    receiver: raw.receiver,
  };
}

// ── Local (optimistic) messages ─────────────────────────────────────────
// A sent message shows at once with a temporary id. The send's ack returns
// the saved message, which replaces exactly that entry; no ack in time marks
// it "failed" with a Retry button. The "new-message::<chatId>" echo can arrive
// before or after the ack, or not at all (a new conversation has no chatId
// yet), so it is matched by id or by content, never by position.
const LOCAL_ID_PREFIX = "tmp_";
const SOCKET_ACK_TIMEOUT_MS = 10_000;

const isLocalMessage = (m: ChatMessage) => m._id.startsWith(LOCAL_ID_PREFIX);

const sameContent = (a: ChatMessage, b: ChatMessage) =>
  a.text === b.text &&
  (a.imageUrl ?? []).join("|") === (b.imageUrl ?? []).join("|");

/** Swap the local entry `localId` for the saved message from the send's ack. */
function confirmLocal(
  prev: ChatMessage[],
  localId: string,
  saved: ChatMessage,
): ChatMessage[] {
  // The echo already put the saved message in the list.
  if (prev.some((m) => m._id === saved._id)) {
    return prev.filter((m) => m._id !== localId);
  }
  return prev.map((m) => (m._id === localId ? saved : m));
}

/** Add a message pushed by the server, replacing our own local copy of it. */
function addIncoming(
  prev: ChatMessage[],
  incoming: ChatMessage,
  userId?: string,
): ChatMessage[] {
  if (prev.some((m) => m._id === incoming._id)) return prev;
  if (incoming.sender === userId) {
    const local = prev.find(
      (m) => isLocalMessage(m) && sameContent(m, incoming),
    );
    if (local) return prev.map((m) => (m === local ? incoming : m));
  }
  return [...prev, incoming];
}

function toConversation(item: ChatListItem, userId?: string): Conversation {
  const other = item.chat.participants[0];
  const unread =
    !item.message?.seen &&
    item.message?.sender !== userId &&
    Boolean(item.message);

  return {
    id: item.chat._id,
    name: other?.name ?? "Unknown",
    initials: initialsFromName(other?.name),
    online: false,
    timestamp: item.message?.createdAt
      ? formatDistanceToNowStrict(new Date(item.message.createdAt), {
          addSuffix: true,
        })
      : "",
    lastMessage:
      item.message?.text ||
      (item.message?.imageUrl?.length ? "Sent an attachment" : ""),
    unread,
    profile: other?.profile,
  };
}

export default function MessagesPage() {
  const { socket } = useSocket();
  const userId = useSelector(selectUser)?.userId as string | undefined;
  const [fileUploadFn] = useFileUploadMutation();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [chatListLoading, setChatListLoading] = useState(false);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [isMsgSendLoading, setIsMsgSendLoading] = useState(false);

  const [chatList, setChatList] = useState<ChatListItem[]>([]);
  const [chatId, setChatId] = useState<string>("");
  const [activeUsers, setActiveUsers] = useState<string[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isReceiverTyping, setIsReceiverTyping] = useState(false);

  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // The open conversation, read by send acks that arrive after a switch.
  const selectedUserIdRef = useRef<string | undefined>(undefined);

  const [selectedUserId, setSelectedUserIdState] = useState<string | null>(
    () => searchParams.get("user"),
  );

  useEffect(() => {
    setSelectedUserIdState(searchParams.get("user"));
  }, [searchParams]);

  const setSelectedUserId = useCallback(
    (id: string | null) => {
      setSelectedUserIdState(id);

      const params = new URLSearchParams(searchParams.toString());
      if (id) {
        params.set("user", id);
      } else {
        params.delete("user");
      }
      const query = params.toString();
      router.push(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [router, pathname, searchParams],
  );

  const chatListMatch = useMemo(() => {
    if (!selectedUserId) return null;
    const item = chatList.find(
      (c) => c.chat.participants[0]?._id === selectedUserId,
    );
    if (!item) return null;
    const other = item.chat.participants[0];
    return { ...other, chatId: item.chat._id } as SelectedUser;
  }, [chatList, selectedUserId]);

  const { data: userRes, isLoading: isUserLoading } = useGetUserByIdQuery(
    selectedUserId,
    { skip: !selectedUserId || Boolean(chatListMatch) },
  );

  const selectedUser: SelectedUser | null = chatListMatch
    ? chatListMatch
    : selectedUserId && userRes?.data
      ? (userRes.data as SelectedUser)
      : null;

  // ── Chat list ──────────────────────────────────────────────────────────
  useEffect(() => {
    if (!socket || !userId) return;

    const fetchChatList = () => {
      setChatListLoading(true);
      socket.emit("my_chat_list", { page: 1, limit: 9999 });
    };

    const handleChatList = (res: { chats?: ChatListItem[] }) => {
      setChatList(res?.chats ?? []);
      setChatListLoading(false);
    };

    socket.on("chat_list", handleChatList);
    if (socket.connected) fetchChatList();
    socket.on("connect", fetchChatList);

    return () => {
      socket.off("chat_list", handleChatList);
      socket.off("connect", fetchChatList);
    };
  }, [socket, userId]);

  // ── Online users ───────────────────────────────────────────────────────
  useEffect(() => {
    if (!socket || !userId) return;
    const handleOnlineUsers = (res: string[]) => setActiveUsers(res);
    socket.on("onlineUser", handleOnlineUsers);
    return () => {
      socket.off("onlineUser", handleOnlineUsers);
    };
  }, [socket, userId]);

  // ── Messages for the active conversation ──────────────────────────────
  useEffect(() => {
    if (!socket || !userId || !selectedUser?._id) return;

    const fetchMessages = () => {
      setMessagesLoading(true);
      socket.emit("message_page", {
        userId: selectedUser._id,
        page: 1,
        limit: 9999,
      });
    };

    const handleMessages = (res: any) => {
      let raw: any[] = [];
      const outer = res?.data;
      if (Array.isArray(outer)) {
        raw = outer;
      } else if (
        outer &&
        typeof outer === "object" &&
        Array.isArray(outer.data)
      ) {
        raw = outer.data;
      }

      const normalized = raw.map(normalizeMessage);
      setMessages(normalized);
      setMessagesLoading(false);

      const derivedChatId =
        selectedUser?.chatId ||
        normalized.find((m) => m.chat)?.chat ||
        "";

      if (derivedChatId) {
        setChatId(derivedChatId);
        socket.emit("seen", { chatId: derivedChatId });
      }
    };

    socket.on("message", handleMessages);
    if (socket.connected) fetchMessages();
    socket.on("connect", fetchMessages);

    return () => {
      socket.off("message", handleMessages);
      socket.off("connect", fetchMessages);
    };
  }, [socket, userId, selectedUser?._id, selectedUser?.chatId]);

  // ── Reset thread when switching users; sync chatId when list resolves it ─
  // Must only run on a user switch: re-running when chatId resolves later
  // would wipe messages that are already loaded. The new user's chatId is
  // applied by the sync effect below, which runs after this one.
  useEffect(() => {
    selectedUserIdRef.current = selectedUser?._id;
    setMessages([]);
    setIsReceiverTyping(false);
    setChatId("");
  }, [selectedUser?._id]);

  useEffect(() => {
    if (selectedUser?.chatId) setChatId(selectedUser.chatId);
  }, [selectedUser?.chatId]);

  // ── Real-time new message ───────────────────────────────────────────────
  useEffect(() => {
    if (!socket || !chatId) return;
    const event = `new-message::${chatId}`;

    const handleNewMessage = (res: any) => {
      const normalized = normalizeMessage(res);
      setMessages((prev) => addIncoming(prev, normalized, userId));
      socket.emit("seen", { chatId });
      // Keep sidebar previews/unread in sync with marketplace reconnect behavior
      socket.emit("my_chat_list", { page: 1, limit: 9999 });
    };

    socket.on(event, handleNewMessage);
    return () => {
      socket.off(event, handleNewMessage);
    };
  }, [socket, chatId, userId]);

  // ── Typing indicator ────────────────────────────────────────────────────
  useEffect(() => {
    if (!socket || !chatId) return;

    const handleTyping = (res: { userId: string; isTyping: boolean }) => {
      if (res.userId !== userId) {
        setIsReceiverTyping(res.isTyping);
        if (res.isTyping) {
          if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
          typingTimeoutRef.current = setTimeout(
            () => setIsReceiverTyping(false),
            4000,
          );
        }
      }
    };

    socket.on(`typing::${chatId}`, handleTyping);
    return () => {
      socket.off(`typing::${chatId}`, handleTyping);
    };
  }, [socket, chatId, userId]);

  // ── Mark seen when chatId changes ──────────────────────────────────────
  useEffect(() => {
    if (socket && userId && chatId) socket.emit("seen", { chatId });
  }, [chatId, socket, userId]);

  const handleTyping = useCallback(() => {
    if (!socket || !chatId) return;
    socket.emit("typing", { chatId, isTyping: true });
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      socket.emit("typing", { chatId, isTyping: false });
    }, 2000);
  }, [socket, chatId]);

  // ── Send message ─────────────────────────────────────────────────────
  // Sends a local message and settles it from the ack: the saved message
  // replaces it, or it is marked "failed" with a Retry button.
  const emitSend = useCallback(
    (local: ChatMessage) => {
      if (!socket || !local.receiver) return;
      socket.timeout(SOCKET_ACK_TIMEOUT_MS).emit(
        "send_message",
        {
          receiver: local.receiver,
          text: local.text,
          imageUrl: local.imageUrl ?? [],
        },
        (err: Error | null, res?: SocketAck) => {
          if (err || !res?.success || !res.data) {
            setMessages((prev) =>
              prev.map((m) =>
                m._id === local._id
                  ? { ...m, _isPending: false, _status: "failed" }
                  : m,
              ),
            );
            toast.error(
              err
                ? "Message not sent: the chat server didn't respond."
                : res?.message || "Message not sent.",
            );
            return;
          }
          const saved = normalizeMessage(res.data);
          setMessages((prev) => confirmLocal(prev, local._id, saved));
          // A first message creates the chat; listen for its messages now
          // rather than waiting for the chat list to arrive.
          if (saved.chat && local.receiver === selectedUserIdRef.current) {
            setChatId((current) => current || String(saved.chat));
          }
        },
      );
    },
    [socket],
  );

  const handleRetry = useCallback(
    (messageId: string) => {
      const local = messages.find((m) => m._id === messageId);
      if (!local) return;
      setMessages((prev) =>
        prev.map((m) =>
          m._id === messageId
            ? { ...m, _isPending: true, _status: "sending" }
            : m,
        ),
      );
      emitSend(local);
    },
    [messages, emitSend],
  );

  const handleSend = async (content: string, files?: File[]) => {
    if (!userId || !selectedUser?._id) return;
    if (!socket) {
      // No token or no NEXT_PUBLIC_SOCKET_URL: there is nothing to send with.
      // The URL is built into the app, so a refresh can't fix a missing one.
      toast.error(
        envConfig.socketApi
          ? "Chat is not connected. Refresh the page and try again."
          : "Chat is unavailable: the chat server address isn't set up for this dashboard. Please contact support.",
      );
      return;
    }
    setIsMsgSendLoading(true);

    try {
      let imageUrl: string[] = [];
      if (files?.length) {
        const formData = new FormData();
        files.forEach((file) => formData.append("images", file));
        const res = await fileUploadFn(formData).unwrap();
        imageUrl = res?.data?.map((img: { url: string }) => img.url) ?? [];
      }

      const local: ChatMessage = {
        _id: `${LOCAL_ID_PREFIX}${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        sender: userId,
        receiver: selectedUser._id,
        text: content,
        imageUrl,
        createdAt: new Date().toISOString(),
        _isPending: true,
        _status: "sending",
      };

      setMessages((prev) => [...prev, local]);
      emitSend(local);
    } catch (error: any) {
      toast.error(error?.data?.message || "Failed to upload the attachment");
    } finally {
      setIsMsgSendLoading(false);
    }
  };

  // ── Derived view data ───────────────────────────────────────────────────
  const conversations: Conversation[] = useMemo(
    () =>
      chatList.map((item) => {
        const base = toConversation(item, userId);
        const other = item.chat.participants[0];
        return {
          ...base,
          online: other ? activeUsers.includes(other._id) : false,
        };
      }),
    [chatList, activeUsers, userId],
  );

  const activeContact: ChatContact | null = selectedUser
    ? {
        _id: selectedUser._id,
        name: selectedUser.name,
        initials: initialsFromName(selectedUser.name),
        profile: selectedUser.profile,
        online: activeUsers.includes(selectedUser._id),
      }
    : null;

  const handleSelectConversation = (id: string) => {
    const item = chatList.find((c) => c.chat._id === id);
    const other = item?.chat.participants[0];
    if (other) {
      setSelectedUserId(other._id);
    }
  };

  const handleBack = () => {
    setSelectedUserId(null);
  };

  return (
    <div className="flex h-[calc(100vh-8rem)] bg-white rounded-xl overflow-hidden border border-slate-200">
      <ConversationSidebar
        conversations={conversations}
        activeId={chatId || null}
        onSelect={handleSelectConversation}
        loading={chatListLoading}
        className={cn(
          "w-full md:w-[300px] lg:w-[340px] border-r border-slate-200 shrink-0",
          selectedUserId && "hidden md:flex",
        )}
      />

      <div
        className={cn(
          "flex-1 min-w-0 flex-col",
          selectedUserId ? "flex" : "hidden md:flex",
        )}
      >
        {activeContact ? (
          <>
            <ChatHeader contact={activeContact} onBack={handleBack} />
            <ChatMessages
              messages={messages}
              userId={userId}
              selectedUser={selectedUser as SelectedUser}
              loading={messagesLoading}
              isReceiverTyping={isReceiverTyping}
              onRetry={handleRetry}
            />
            <MessageInput
              onSend={handleSend}
              onTyping={handleTyping}
              disabled={isMsgSendLoading}
            />
          </>
        ) : selectedUserId && isUserLoading ? (
          <div className="flex-1 flex items-center justify-center text-sm text-slate-400">
            Loading conversation...
          </div>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center gap-2 text-sm text-slate-400">
            <MessageCirclePlus className="size-6" />
            Select a conversation
          </div>
        )}
      </div>
    </div>
  );
}
