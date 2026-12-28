"use client";

import React, { useState, useRef, useEffect, useMemo } from "react";
import {
  MessageSquare,
  Send,
  User,
  Shield,
  Loader2,
  AlertCircle,
  Paperclip,
  FileText,
  X,
} from "lucide-react";
import {
  getChatAttachmentUploadUrl,
  sendFloatingChatMessage,
} from "@/app/actions/floating-chat";
import {
  type ChatAttachment,
  CHAT_ATTACHMENT_ACCEPT,
  MAX_CHAT_ATTACHMENT_LABEL,
  formatFileSize,
  validateChatAttachmentMetadata,
} from "@/lib/chat-attachments";
import {
  type SyncedChatMessage,
  createChatSyncSourceId,
  emitChatMessageSent,
  mergeChatMessages,
  subscribeChatSync,
} from "@/lib/chat-sync";
import ChatAttachmentCard from "@/components/chat/ChatAttachmentCard";

interface ApplicationMessageFeedProps {
  applicationId: string;
  messages: SyncedChatMessage[];
  onRefresh?: () => void;
  className?: string;
}

export default function ApplicationMessageFeed({
  applicationId,
  messages = [],
  onRefresh,
  className,
}: ApplicationMessageFeedProps) {
  const [text, setText] = useState("");
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [syncedMessages, setSyncedMessages] = useState<SyncedChatMessage[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const syncSourceIdRef = useRef<string>(
    createChatSyncSourceId(`candidate-feed-${applicationId}`)
  );

  // Subscribe to realtime chat updates from FloatingChatWidget or other tabs
  useEffect(() => {
    return subscribeChatSync((event) => {
      if (event.type === "message_sent" && event.applicationId === applicationId) {
        setSyncedMessages((prev) => mergeChatMessages(prev, [event.message]));
      } else if (event.type === "threads_synced") {
        const matched = event.threads.find((t) => t.applicationId === applicationId);
        if (matched && matched.messages.length > 0) {
          setSyncedMessages((prev) => mergeChatMessages(prev, matched.messages));
        }
      }
    }, syncSourceIdRef.current);
  }, [applicationId]);

  const displayedMessages = useMemo(
    () => mergeChatMessages(messages, syncedMessages),
    [messages, syncedMessages]
  );

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [displayedMessages.length]);

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const check = validateChatAttachmentMetadata(file.name, file.type, file.size);
    if (!check.valid) {
      setErrorMessage(check.error);
      return;
    }
    setErrorMessage("");
    setPendingFile(file);
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() && !pendingFile) return;

    setIsSending(true);
    setErrorMessage("");

    try {
      let uploadedAttachment: ChatAttachment | undefined;

      if (pendingFile) {
        const upMeta = await getChatAttachmentUploadUrl(
          applicationId,
          pendingFile.name,
          pendingFile.type,
          pendingFile.size
        );
        if (!upMeta.success || !upMeta.uploadUrl || !upMeta.objectKey || !upMeta.publicUrl) {
          setErrorMessage(upMeta.error || "Gagal menyiapkan upload file.");
          return;
        }
        const putRes = await fetch(upMeta.uploadUrl, {
          method: "PUT",
          body: pendingFile,
          headers: {
            "Content-Type": upMeta.mimeType || pendingFile.type || "application/octet-stream",
          },
        });
        if (!putRes.ok) {
          const errText = await putRes.text().catch(() => "");
          setErrorMessage(errText || "Gagal mengunggah file lampiran.");
          return;
        }
        uploadedAttachment = {
          name: pendingFile.name,
          objectKey: upMeta.objectKey,
          url: upMeta.publicUrl,
          type: upMeta.mimeType || pendingFile.type || "application/octet-stream",
          sizeBytes: pendingFile.size,
        };
      }

      const res = await sendFloatingChatMessage(
        applicationId,
        text.trim(),
        uploadedAttachment
      );
      if (res.success && res.message) {
        const sentMsg = res.message;
        setText("");
        setPendingFile(null);
        setSyncedMessages((prev) => mergeChatMessages(prev, [sentMsg]));
        emitChatMessageSent(applicationId, sentMsg, syncSourceIdRef.current);
        if (onRefresh) onRefresh();
      } else {
        setErrorMessage(res.error || "Gagal mengirim pesan.");
      }
    } catch (e: unknown) {
      setErrorMessage(e instanceof Error ? e.message : "Terjadi kesalahan.");
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div
      className={`bg-white rounded-2xl border border-table-border shadow-sm overflow-hidden flex flex-col ${
        className || "h-[480px]"
      }`}
    >
      {/* Header */}
      <div className="p-4 border-b border-table-border bg-surface-container-lowest flex items-center justify-between">
        <div className="flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-primary" />
          <h4 className="font-bold text-sm text-gray-900">
            Komunikasi & Catatan Recruiter
          </h4>
        </div>
        <span className="text-[11px] font-semibold text-gray-500 bg-surface-container-low px-2.5 py-0.5 rounded-full">
          {displayedMessages.length} Pesan
        </span>
      </div>

      {/* Message List */}
      <div
        ref={listRef}
        className="flex-1 overflow-y-auto p-4 space-y-4 bg-gray-50/50"
      >
        {displayedMessages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-6 text-gray-400">
            <MessageSquare className="w-10 h-10 stroke-1 mb-2 text-gray-300" />
            <p className="text-xs font-semibold text-gray-600">Belum Ada Riwayat Pesan</p>
            <p className="text-[11px] text-gray-400 max-w-xs mt-0.5">
              Pesan dan instruksi khusus dari tim HR/Recruiter mengenai lamaran ini akan muncul di sini. Anda juga dapat mengirimkan pertanyaan atau file lampiran (maks {MAX_CHAT_ATTACHMENT_LABEL}).
            </p>
          </div>
        ) : (
          displayedMessages.map((msg, idx) => {
            const isCandidate = msg.sender === "CANDIDATE";
            return (
              <div
                key={msg.id || idx}
                className={`flex flex-col ${isCandidate ? "items-end" : "items-start"}`}
              >
                <div className="flex items-center gap-1.5 mb-1 px-1">
                  {isCandidate ? (
                    <>
                      <span className="text-[10px] font-bold text-gray-700">Anda</span>
                      <User className="w-3 h-3 text-emerald-600" />
                    </>
                  ) : (
                    <>
                      <Shield className="w-3 h-3 text-blue-600" />
                      <span className="text-[10px] font-bold text-blue-800">
                        {msg.senderName || "Recruiter / HR Team"}
                      </span>
                    </>
                  )}
                  <span className="text-[10px] text-gray-400">•</span>
                  <span className="text-[10px] text-gray-400">
                    {new Date(msg.date).toLocaleTimeString("id-ID", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>

                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-xs shadow-sm leading-relaxed space-y-2 ${
                    isCandidate
                      ? "bg-emerald-600 text-white rounded-tr-none"
                      : "bg-white text-gray-800 border border-gray-200 rounded-tl-none"
                  }`}
                >
                  {msg.attachment && (
                    <ChatAttachmentCard
                      attachment={msg.attachment}
                      isSelf={isCandidate}
                    />
                  )}
                  {msg.text && <p className="whitespace-pre-wrap">{msg.text}</p>}
                </div>

                <span className="text-[9px] text-gray-400 mt-1 px-1">
                  {new Date(msg.date).toLocaleDateString("id-ID", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </span>
              </div>
            );
          })
        )}
      </div>

      {/* Input Form */}
      <form onSubmit={handleSend} className="p-3 border-t border-table-border bg-white space-y-2">
        {errorMessage && (
          <div className="p-2 bg-red-50 text-red-600 rounded-lg text-[11px] flex items-center gap-1">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {pendingFile && (
          <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 bg-blue-50 border border-blue-200 rounded-lg text-[11px] text-blue-900">
            <div className="flex items-center gap-1.5 min-w-0">
              <FileText className="w-3.5 h-3.5 text-blue-600 shrink-0" />
              <span className="font-semibold truncate">{pendingFile.name}</span>
              <span className="text-[10px] text-blue-600 shrink-0">
                ({formatFileSize(pendingFile.size)})
              </span>
            </div>
            <button
              type="button"
              onClick={() => setPendingFile(null)}
              disabled={isSending}
              aria-label="Hapus lampiran"
              className="p-0.5 rounded hover:bg-blue-100 text-blue-700 cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <div className="flex items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept={CHAT_ATTACHMENT_ACCEPT}
            onChange={handleFilePick}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isSending}
            title={`Lampirkan file (PDF, Gambar, Word, Excel, PPT, TXT — Maks ${MAX_CHAT_ATTACHMENT_LABEL})`}
            aria-label="Lampirkan file"
            className="p-2 bg-surface-container-low hover:bg-surface-container-high border border-gray-200 text-gray-600 hover:text-primary rounded-xl transition-colors disabled:opacity-50 cursor-pointer shrink-0"
          >
            <Paperclip className="w-4 h-4" />
          </button>
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={
              pendingFile
                ? "Tambahkan keterangan (opsional)..."
                : `Tulis pesan... (Lampiran maks ${MAX_CHAT_ATTACHMENT_LABEL})`
            }
            className="flex-1 px-3.5 py-2 text-xs border border-gray-200 rounded-xl focus:ring-1 focus:ring-primary focus:border-primary outline-none text-gray-900"
            disabled={isSending}
          />
          <button
            type="submit"
            disabled={isSending || (!text.trim() && !pendingFile)}
            className="px-3.5 py-2 bg-primary hover:bg-primary-container disabled:opacity-50 text-white rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            {isSending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <>
                <Send className="w-3.5 h-3.5" />
                <span>Kirim</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
