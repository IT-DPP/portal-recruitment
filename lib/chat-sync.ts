import type { ChatAttachment } from "@/lib/chat-attachments";

export interface SyncedChatMessage {
  id?: string;
  sender?: string;
  senderName?: string;
  stage?: string;
  text: string;
  date: string;
  attachment?: ChatAttachment;
}

export interface ChatThreadMessagesPayload {
  applicationId: string;
  messages: SyncedChatMessage[];
}

export type ChatSyncEvent =
  | {
      type: "message_sent";
      applicationId: string;
      message: SyncedChatMessage;
      sourceId: string;
    }
  | {
      type: "threads_synced";
      threads: ChatThreadMessagesPayload[];
      sourceId: string;
    };

const WINDOW_EVENT_NAME = "dpp:chat-sync";
const BROADCAST_CHANNEL_NAME = "dpp_chat_sync_v1";

let sharedChannel: BroadcastChannel | null = null;

function getBroadcastChannel(): BroadcastChannel | null {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") {
    return null;
  }
  if (!sharedChannel) {
    try {
      sharedChannel = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
    } catch {
      return null;
    }
  }
  return sharedChannel;
}

function getMessageKey(msg: SyncedChatMessage): string {
  if (msg.id && msg.id.trim()) return `id:${msg.id.trim()}`;
  const attKey = msg.attachment?.objectKey || msg.attachment?.url || msg.attachment?.name || "";
  return `fb:${msg.sender || ""}|${msg.date || ""}|${msg.text || ""}|${attKey}`;
}

function getMessageTimestamp(dateStr?: string): number {
  if (!dateStr) return 0;
  const parsed = Date.parse(dateStr);
  return Number.isNaN(parsed) ? 0 : parsed;
}

/**
 * Merges incoming chat messages with an existing list, deduplicating by `id`
 * (or fallback composite key) and preserving chronological order.
 * Returns the original `existing` array reference if no new or updated items exist
 * so React can safely skip redundant re-renders.
 */
export function mergeChatMessages<T extends SyncedChatMessage>(
  existing: T[],
  incoming: SyncedChatMessage[],
): T[] {
  if (!Array.isArray(incoming) || incoming.length === 0) {
    return existing;
  }

  const byKey = new Map<string, SyncedChatMessage>();
  const existingKeys = new Set<string>();

  for (const msg of existing) {
    const key = getMessageKey(msg);
    byKey.set(key, msg);
    existingKeys.add(key);
  }

  let changed = false;
  for (const msg of incoming) {
    const key = getMessageKey(msg);
    if (!existingKeys.has(key)) {
      byKey.set(key, msg);
      changed = true;
    } else {
      const prev = byKey.get(key);
      // Update if incoming fills missing fields (e.g., attachment or senderName)
      if (
        prev &&
        ((!prev.attachment && msg.attachment) ||
          (!prev.senderName && msg.senderName) ||
          (!prev.id && msg.id))
      ) {
        byKey.set(key, { ...prev, ...msg });
        changed = true;
      }
    }
  }

  if (!changed) {
    return existing;
  }

  const merged = Array.from(byKey.values());
  merged.sort((a, b) => getMessageTimestamp(a.date) - getMessageTimestamp(b.date));
  return merged as T[];
}

export function createChatSyncSourceId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}

function dispatchSyncEvent(event: ChatSyncEvent): void {
  if (typeof window === "undefined") return;

  try {
    window.dispatchEvent(new CustomEvent<ChatSyncEvent>(WINDOW_EVENT_NAME, { detail: event }));
  } catch {
    // ignore browser event dispatch errors
  }

  const ch = getBroadcastChannel();
  if (ch) {
    try {
      ch.postMessage(event);
    } catch {
      // ignore closed/unavailable channel errors
    }
  }
}

export function emitChatMessageSent(
  applicationId: string,
  message: SyncedChatMessage,
  sourceId: string,
): void {
  if (!applicationId || !message) return;
  dispatchSyncEvent({
    type: "message_sent",
    applicationId,
    message,
    sourceId,
  });
}

export function emitChatThreadsSynced(
  threads: ChatThreadMessagesPayload[],
  sourceId: string,
): void {
  if (!Array.isArray(threads) || threads.length === 0) return;
  dispatchSyncEvent({
    type: "threads_synced",
    threads,
    sourceId,
  });
}

export function subscribeChatSync(
  listener: (event: ChatSyncEvent) => void,
  ignoreSourceId?: string,
): () => void {
  if (typeof window === "undefined") return () => {};

  const handlePayload = (payload: ChatSyncEvent | null | undefined) => {
    if (!payload || typeof payload !== "object") return;
    if (ignoreSourceId && payload.sourceId === ignoreSourceId) return;
    listener(payload);
  };

  const onWindowEvent = (evt: Event) => {
    const customEvt = evt as CustomEvent<ChatSyncEvent>;
    handlePayload(customEvt.detail);
  };

  window.addEventListener(WINDOW_EVENT_NAME, onWindowEvent);

  const ch = getBroadcastChannel();
  const onChannelMessage = (evt: MessageEvent<ChatSyncEvent>) => {
    handlePayload(evt.data);
  };
  if (ch) {
    ch.addEventListener("message", onChannelMessage);
  }

  return () => {
    window.removeEventListener(WINDOW_EVENT_NAME, onWindowEvent);
    if (ch) {
      ch.removeEventListener("message", onChannelMessage);
    }
  };
}
