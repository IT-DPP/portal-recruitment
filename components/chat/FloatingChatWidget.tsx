"use client";

import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  MessageSquare,
  X,
  Send,
  Search,
  ChevronLeft,
  RefreshCw,
  Loader2,
  ExternalLink,
  AlertCircle,
  User,
  Shield,
  Paperclip,
  FileText,
} from "lucide-react";
import {
  getFloatingChatThreads,
  getChatAttachmentUploadUrl,
  sendFloatingChatMessage,
  type FloatingChatThread,
} from "@/app/actions/floating-chat";
import {
  type ChatAttachment,
  CHAT_ATTACHMENT_ACCEPT,
  MAX_CHAT_ATTACHMENT_LABEL,
  formatFileSize,
  validateChatAttachmentMetadata,
} from "@/lib/chat-attachments";
import {
  createChatSyncSourceId,
  emitChatMessageSent,
  emitChatThreadsSynced,
  mergeChatMessages,
  subscribeChatSync,
} from "@/lib/chat-sync";
import ChatAttachmentCard from "@/components/chat/ChatAttachmentCard";
import TopRightToastStack, {
  type PopupNotification,
} from "@/components/notifications/TopRightToastStack";

interface FloatingChatWidgetProps {
  mode: "staff" | "candidate";
}

function getInitials(name: string): string {
  const parts = (name || "?").trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ""}${parts[1][0] || ""}`.toUpperCase();
}

function formatShortTime(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const now = new Date();
  const isSameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();

  if (isSameDay) {
    return d.toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
    });
  }
  return d.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
  });
}

interface StoredAppSnapshot {
  status: string;
  currentStageId: string | null;
  stageName: string;
  moveProposalStatus: string | null;
}

interface StoredNotifSnapshot {
  knownAppIds: string[];
  knownMsgIds: string[];
  appStates: Record<string, StoredAppSnapshot>;
}

function readPersistedSnapshot(key: string): StoredNotifSnapshot | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed === "object" &&
      Array.isArray(parsed.knownAppIds) &&
      Array.isArray(parsed.knownMsgIds)
    ) {
      return {
        knownAppIds: parsed.knownAppIds,
        knownMsgIds: parsed.knownMsgIds,
        appStates:
          parsed.appStates && typeof parsed.appStates === "object"
            ? parsed.appStates
            : {},
      };
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

function writePersistedSnapshot(key: string, snapshot: StoredNotifSnapshot) {
  if (typeof window === "undefined") return;
  try {
    const trimmed: StoredNotifSnapshot = {
      knownAppIds: snapshot.knownAppIds.slice(-300),
      knownMsgIds: snapshot.knownMsgIds.slice(-1000),
      appStates: snapshot.appStates,
    };
    localStorage.setItem(key, JSON.stringify(trimmed));
  } catch {
    // ignore storage errors
  }
}

export default function FloatingChatWidget({ mode }: FloatingChatWidgetProps) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [threads, setThreads] = useState<FloatingChatThread[]>([]);
  const [selectedAppId, setSelectedAppId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [filterMode, setFilterMode] = useState<"all" | "unread">("all");
  const [messageInput, setMessageInput] = useState("");
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [notifications, setNotifications] = useState<PopupNotification[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const storageKey = `dpp_floating_chat_seen_${mode}`;
  const [seenCounts, setSeenCounts] = useState<Record<string, number>>(() => {
    if (typeof window === "undefined") return {};
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          return parsed as Record<string, number>;
        }
      }
    } catch {
      // ignore storage errors
    }
    return {};
  });

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const syncSourceIdRef = useRef<string>(createChatSyncSourceId(`floating-${mode}`));
  const selectedAppIdRef = useRef<string | null>(null);
  const isOpenRef = useRef<boolean>(false);
  const activeSnapshotKeyRef = useRef<string | null>(null);
  const knownAppIdsRef = useRef<Set<string>>(new Set());
  const knownMsgIdsRef = useRef<Set<string>>(new Set());
  const appStatesRef = useRef<Record<string, StoredAppSnapshot>>({});
  const lastFocusPollAtRef = useRef<number>(0);
  const toastTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(
    new Map()
  );

  useEffect(() => {
    selectedAppIdRef.current = selectedAppId;
  }, [selectedAppId]);

  useEffect(() => {
    isOpenRef.current = isOpen;
  }, [isOpen]);

  // Cleanup active toast auto-dismiss timers on unmount
  useEffect(() => {
    const timers = toastTimersRef.current;
    return () => {
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
    };
  }, []);

  const dismissNotification = useCallback((id: string) => {
    const existingTimer = toastTimersRef.current.get(id);
    if (existingTimer) {
      clearTimeout(existingTimer);
      toastTimersRef.current.delete(id);
    }
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  }, []);

  const pushNotification = useCallback(
    (notif: PopupNotification) => {
      setNotifications((prev) => {
        if (prev.some((n) => n.id === notif.id)) return prev;
        return [notif, ...prev].slice(0, 4);
      });
      const timer = setTimeout(() => {
        toastTimersRef.current.delete(notif.id);
        setNotifications((prev) => prev.filter((n) => n.id !== notif.id));
      }, 8000);
      toastTimersRef.current.set(notif.id, timer);
    },
    []
  );

  const markThreadSeen = useCallback(
    (appId: string, count: number) => {
      setSeenCounts((prev) => {
        if ((prev[appId] || 0) >= count) return prev;
        const next = { ...prev, [appId]: count };
        try {
          localStorage.setItem(storageKey, JSON.stringify(next));
        } catch {
          // ignore storage errors
        }
        return next;
      });
    },
    [storageKey]
  );

  const saveCurrentSnapshot = useCallback((snapshotKey: string) => {
    writePersistedSnapshot(snapshotKey, {
      knownAppIds: Array.from(knownAppIdsRef.current),
      knownMsgIds: Array.from(knownMsgIdsRef.current),
      appStates: appStatesRef.current,
    });
  }, []);

  const processThreadsUpdate = useCallback(
    (data: FloatingChatThread[], viewerUserId?: string) => {
      const snapshotKey = `dpp_notif_snapshot_${mode}_${viewerUserId || "default"}`;

      // Load persisted baseline from localStorage on first run for this user (survives refresh & logout/login)
      let hasBaseline = activeSnapshotKeyRef.current === snapshotKey;
      if (!hasBaseline) {
        const persisted = readPersistedSnapshot(snapshotKey);
        activeSnapshotKeyRef.current = snapshotKey;
        if (persisted) {
          knownAppIdsRef.current = new Set(persisted.knownAppIds);
          knownMsgIdsRef.current = new Set(persisted.knownMsgIds);
          appStatesRef.current = { ...persisted.appStates };
          hasBaseline = true;
        } else {
          knownAppIdsRef.current = new Set();
          knownMsgIdsRef.current = new Set();
          appStatesRef.current = {};
        }
      }

      if (!hasBaseline) {
        // Very first visit for this user on this browser — save baseline without spamming historical records
        for (const t of data) {
          knownAppIdsRef.current.add(t.applicationId);
          appStatesRef.current[t.applicationId] = {
            status: t.status,
            currentStageId: t.currentStageId,
            stageName: t.stageName,
            moveProposalStatus: t.moveProposalStatus,
          };
          for (const m of t.messages) {
            knownMsgIdsRef.current.add(m.id);
          }
        }
        saveCurrentSnapshot(snapshotKey);
      } else {
        for (const t of data) {
          const prevState = appStatesRef.current[t.applicationId];

          // 1. Staff notification: New candidate applied
          if (mode === "staff" && !knownAppIdsRef.current.has(t.applicationId)) {
            knownAppIdsRef.current.add(t.applicationId);
            pushNotification({
              id: `app-${t.applicationId}`,
              type: "new_applicant",
              title: t.candidateName,
              subtitle: `${t.jobTitle} (${t.jobRef})`,
              description: `Kandidat baru melamar di lokasi ${t.location} • Tahap: ${t.stageName}`,
              timeLabel: formatShortTime(t.updatedAt) || "Baru saja",
              applicationId: t.applicationId,
              jobId: t.jobId,
              candidateProfileId: t.candidateProfileId,
            });
          } else {
            knownAppIdsRef.current.add(t.applicationId);
          }

          // 2. Candidate notifications: Rejected, Hired, Stage Updated, or Move Proposal
          if (mode === "candidate" && prevState) {
            if (prevState.status !== "REJECTED" && t.status === "REJECTED") {
              pushNotification({
                id: `reject-${t.applicationId}-${t.latestHistoryDate || t.status}`,
                type: "status_rejected",
                title: t.jobTitle,
                subtitle: `Ref: ${t.jobRef} • ${t.location}`,
                description: t.latestHistoryNote
                  ? `Mohon maaf, lamaran Anda tidak dapat dilanjutkan. Alasan: ${t.latestHistoryNote}`
                  : "Mohon maaf, status lamaran Anda diperbarui menjadi Ditolak.",
                timeLabel: formatShortTime(t.latestHistoryDate) || "Baru saja",
                applicationId: t.applicationId,
                jobId: t.jobId,
                candidateProfileId: t.candidateProfileId,
              });
            } else if (prevState.status !== "HIRED" && t.status === "HIRED") {
              pushNotification({
                id: `hired-${t.applicationId}`,
                type: "status_hired",
                title: t.jobTitle,
                subtitle: `Ref: ${t.jobRef} • ${t.location}`,
                description: `Selamat! Anda dinyatakan diterima (Hired) pada posisi ${t.jobTitle}.`,
                timeLabel: formatShortTime(t.latestHistoryDate) || "Baru saja",
                applicationId: t.applicationId,
                jobId: t.jobId,
                candidateProfileId: t.candidateProfileId,
              });
            } else if (
              t.status === "ACTIVE" &&
              (prevState.currentStageId !== t.currentStageId ||
                prevState.stageName !== t.stageName)
            ) {
              pushNotification({
                id: `stage-${t.applicationId}-${t.currentStageId || t.stageName}`,
                type: "stage_updated",
                title: t.jobTitle,
                subtitle: `Ref: ${t.jobRef} • ${t.location}`,
                description: `Lamaran Anda berlanjut ke tahap: ${t.stageName}`,
                timeLabel: formatShortTime(t.latestHistoryDate) || "Baru saja",
                applicationId: t.applicationId,
                jobId: t.jobId,
                candidateProfileId: t.candidateProfileId,
              });
            }

            if (
              prevState.moveProposalStatus !== "PENDING" &&
              t.moveProposalStatus === "PENDING"
            ) {
              pushNotification({
                id: `move-${t.applicationId}-${t.moveProposalTargetJob || "pending"}`,
                type: "move_proposal",
                title: t.moveProposalTargetJob || "Lowongan Alternatif",
                subtitle: `Pengalihan dari: ${t.jobTitle}`,
                description:
                  "Tim rekrutmen menawarkan pemindahan posisi lamaran Anda. Klik untuk menerima atau menolak.",
                timeLabel: "Baru saja",
                applicationId: t.applicationId,
                jobId: t.jobId,
                candidateProfileId: t.candidateProfileId,
              });
            }
          }

          // Update stored application state
          appStatesRef.current[t.applicationId] = {
            status: t.status,
            currentStageId: t.currentStageId,
            stageName: t.stageName,
            moveProposalStatus: t.moveProposalStatus,
          };

          // 3. Detect newly arrived messages from the opposite party (Admin, Recruiter & Candidate)
          const isViewingThisThread =
            isOpenRef.current && selectedAppIdRef.current === t.applicationId;

          for (const m of t.messages) {
            if (!knownMsgIdsRef.current.has(m.id)) {
              knownMsgIdsRef.current.add(m.id);
              const isFromOther =
                mode === "staff"
                  ? m.sender === "CANDIDATE"
                  : m.sender !== "CANDIDATE";

              if (isFromOther && !isViewingThisThread) {
                const msgPreview =
                  m.text.trim() ||
                  (m.attachment ? `📎 Mengirim file: ${m.attachment.name}` : "Pesan baru");
                pushNotification({
                  id: `msg-${m.id}`,
                  type: "message",
                  title:
                    mode === "staff"
                      ? t.candidateName
                      : m.senderName || "Recruiter / HR Team",
                  subtitle: `${t.jobTitle} • ${t.stageName}`,
                  description: msgPreview,
                  timeLabel: formatShortTime(m.date) || "Baru saja",
                  applicationId: t.applicationId,
                  jobId: t.jobId,
                  candidateProfileId: t.candidateProfileId,
                });
              }
            }
          }
        }

        saveCurrentSnapshot(snapshotKey);
      }

      setThreads(data);
      emitChatThreadsSynced(
        data.map((t) => ({
          applicationId: t.applicationId,
          messages: t.messages,
        })),
        syncSourceIdRef.current
      );
      const activeId = selectedAppIdRef.current;
      if (isOpenRef.current && activeId) {
        const active = data.find((t) => t.applicationId === activeId);
        if (active) {
          markThreadSeen(active.applicationId, active.messages.length);
        }
      }
    },
    [mode, markThreadSeen, pushNotification, saveCurrentSnapshot]
  );

  const fetchThreadsAsync = useCallback(
    async (isSilent = false) => {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        setIsLoading(false);
        return;
      }
      try {
        const res = await getFloatingChatThreads(mode);
        if (res.roleMismatch) {
          return;
        }
        if (res.success) {
          processThreadsUpdate(res.data || [], res.viewerUserId);
        }
      } catch {
        // Ignore transient network / dev-server restart errors during background polling
        if (!isSilent) {
          setErrorMsg("Koneksi ke server terputus sementara. Coba muat ulang.");
        }
      } finally {
        setIsLoading(false);
      }
    },
    [mode, processThreadsUpdate]
  );

  const handleManualRefresh = useCallback(() => {
    setErrorMsg("");
    setIsLoading(true);
    void fetchThreadsAsync(false);
  }, [fetchThreadsAsync]);

  // Initial silent load to establish/compare persisted snapshot & unread count
  useEffect(() => {
    if (typeof navigator !== "undefined" && !navigator.onLine) return;
    let active = true;
    getFloatingChatThreads(mode)
      .then((res) => {
        if (!active || res.roleMismatch) return;
        if (res.success) {
          processThreadsUpdate(res.data || [], res.viewerUserId);
        }
      })
      .catch(() => {
        // Ignore transient initial fetch failure when dev server is restarting
      });
    return () => {
      active = false;
    };
  }, [mode, processThreadsUpdate]);

  // Poll every 5s for incoming messages, new applicants, and status updates
  useEffect(() => {
    const interval = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      void fetchThreadsAsync(true);
    }, 5000);
    return () => clearInterval(interval);
  }, [fetchThreadsAsync]);

  // Immediately check for new updates when user returns to this browser tab
  useEffect(() => {
    const triggerFocusPoll = () => {
      if (typeof document !== "undefined" && document.hidden) return;
      const now = Date.now();
      if (now - lastFocusPollAtRef.current < 1500) return;
      lastFocusPollAtRef.current = now;
      void fetchThreadsAsync(true);
    };

    window.addEventListener("focus", triggerFocusPoll);
    document.addEventListener("visibilitychange", triggerFocusPoll);
    return () => {
      window.removeEventListener("focus", triggerFocusPoll);
      document.removeEventListener("visibilitychange", triggerFocusPoll);
    };
  }, [fetchThreadsAsync]);

  // Listen for instant message sends from Room Chat / ApplicationMessageFeed or other browser tabs
  useEffect(() => {
    return subscribeChatSync((event) => {
      if (event.type !== "message_sent") return;
      const incoming = event.message;
      const incomingId = incoming.id || `sync-${Date.now()}`;
      knownMsgIdsRef.current.add(incomingId);
      if (activeSnapshotKeyRef.current) {
        saveCurrentSnapshot(activeSnapshotKeyRef.current);
      }

      const normalizedMsg = {
        id: incomingId,
        sender: incoming.sender || (mode === "staff" ? "RECRUITER" : "CANDIDATE"),
        senderName: incoming.senderName,
        stage: incoming.stage,
        text: incoming.text || "",
        date: incoming.date || new Date().toISOString(),
        attachment: incoming.attachment,
      };

      const isSelfSent =
        mode === "staff"
          ? normalizedMsg.sender !== "CANDIDATE"
          : normalizedMsg.sender === "CANDIDATE";

      setThreads((prev) =>
        prev.map((t) => {
          if (t.applicationId !== event.applicationId) return t;
          const nextMessages = mergeChatMessages(t.messages, [normalizedMsg]);
          if (nextMessages === t.messages) return t;
          if (isSelfSent || (isOpenRef.current && selectedAppIdRef.current === t.applicationId)) {
            markThreadSeen(t.applicationId, nextMessages.length);
          }
          const latest = nextMessages[nextMessages.length - 1];
          return {
            ...t,
            messages: nextMessages,
            lastMessageText:
              latest?.text?.trim() ||
              (latest?.attachment ? `📎 ${latest.attachment.name}` : t.lastMessageText),
            lastMessageSender: latest?.sender || t.lastMessageSender,
            lastMessageAt: latest?.date || t.lastMessageAt,
          };
        })
      );
    }, syncSourceIdRef.current);
  }, [mode, markThreadSeen, saveCurrentSnapshot]);

  const selectedThread = useMemo(
    () => threads.find((t) => t.applicationId === selectedAppId) || null,
    [threads, selectedAppId]
  );

  // Scroll to latest message when opening or receiving messages in selected thread
  useEffect(() => {
    if (isOpen && selectedThread) {
      requestAnimationFrame(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
      });
    }
  }, [isOpen, selectedThread]);

  const getUnreadCountForThread = useCallback(
    (thread: FloatingChatThread) => {
      const seen = seenCounts[thread.applicationId] ?? 0;
      if (thread.messages.length <= seen) return 0;
      return thread.messages
        .slice(seen)
        .filter((m) =>
          mode === "staff" ? m.sender === "CANDIDATE" : m.sender !== "CANDIDATE"
        ).length;
    },
    [seenCounts, mode]
  );

  const unreadTotal = useMemo(() => {
    let total = 0;
    for (const t of threads) {
      total += getUnreadCountForThread(t);
    }
    return total;
  }, [threads, getUnreadCountForThread]);

  const unreadThreadsCount = useMemo(
    () => threads.filter((t) => getUnreadCountForThread(t) > 0).length,
    [threads, getUnreadCountForThread]
  );

  const filteredThreads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return threads.filter((t) => {
      if (filterMode === "unread" && getUnreadCountForThread(t) === 0) {
        return false;
      }
      if (!q) return true;
      return (
        t.candidateName.toLowerCase().includes(q) ||
        t.jobTitle.toLowerCase().includes(q) ||
        t.jobRef.toLowerCase().includes(q) ||
        t.stageName.toLowerCase().includes(q) ||
        t.location.toLowerCase().includes(q)
      );
    });
  }, [threads, searchQuery, filterMode, getUnreadCountForThread]);

  const handleSelectThread = (thread: FloatingChatThread) => {
    setSelectedAppId(thread.applicationId);
    setPendingFile(null);
    setErrorMsg("");
    markThreadSeen(thread.applicationId, thread.messages.length);
  };

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const check = validateChatAttachmentMetadata(file.name, file.type, file.size);
    if (!check.valid) {
      setErrorMsg(check.error);
      return;
    }
    setErrorMsg("");
    setPendingFile(file);
  };

  const handleSend = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!selectedThread || (!messageInput.trim() && !pendingFile) || isSending) return;

    const textToSend = messageInput.trim();
    const fileToUpload = pendingFile;
    setIsSending(true);
    setErrorMsg("");

    try {
      let uploadedAttachment: ChatAttachment | undefined;

      if (fileToUpload) {
        const upMeta = await getChatAttachmentUploadUrl(
          selectedThread.applicationId,
          fileToUpload.name,
          fileToUpload.type,
          fileToUpload.size
        );
        if (!upMeta.success || !upMeta.uploadUrl || !upMeta.objectKey || !upMeta.publicUrl) {
          setErrorMsg(upMeta.error || "Gagal menyiapkan upload file.");
          return;
        }
        const putRes = await fetch(upMeta.uploadUrl, {
          method: "PUT",
          body: fileToUpload,
          headers: {
            "Content-Type": upMeta.mimeType || fileToUpload.type || "application/octet-stream",
          },
        });
        if (!putRes.ok) {
          const errText = await putRes.text().catch(() => "");
          setErrorMsg(errText || "Gagal mengunggah file lampiran.");
          return;
        }
        uploadedAttachment = {
          name: fileToUpload.name,
          objectKey: upMeta.objectKey,
          url: upMeta.publicUrl,
          type: upMeta.mimeType || fileToUpload.type || "application/octet-stream",
          sizeBytes: fileToUpload.size,
        };
      }

      const res = await sendFloatingChatMessage(
        selectedThread.applicationId,
        textToSend,
        uploadedAttachment
      );
      if (res.success && res.message) {
        const sentMsg = res.message;
        knownMsgIdsRef.current.add(sentMsg.id);
        if (activeSnapshotKeyRef.current) {
          saveCurrentSnapshot(activeSnapshotKeyRef.current);
        }
        const nextCount = selectedThread.messages.length + 1;
        setMessageInput("");
        setPendingFile(null);
        markThreadSeen(selectedThread.applicationId, nextCount);
        setThreads((prev) =>
          prev.map((t) => {
            if (t.applicationId !== selectedThread.applicationId) return t;
            const nextMessages = mergeChatMessages(t.messages, [sentMsg]);
            return {
              ...t,
              messages: nextMessages,
              lastMessageText:
                sentMsg.text.trim() ||
                (sentMsg.attachment ? `📎 ${sentMsg.attachment.name}` : null),
              lastMessageSender: sentMsg.sender,
              lastMessageAt: sentMsg.date,
            };
          })
        );
        emitChatMessageSent(
          selectedThread.applicationId,
          sentMsg,
          syncSourceIdRef.current
        );
      } else {
        setErrorMsg(res.error || "Gagal mengirim pesan.");
      }
    } catch {
      setErrorMsg("Gagal mengirim pesan. Periksa koneksi Anda.");
    } finally {
      setIsSending(false);
    }
  };

  const handleNotificationClick = (notif: PopupNotification) => {
    dismissNotification(notif.id);
    if (notif.type === "new_applicant" && notif.jobId && notif.candidateProfileId) {
      router.push(
        `/dashboard/job-openings/${encodeURIComponent(notif.jobId)}/verify/${encodeURIComponent(notif.candidateProfileId)}`
      );
      return;
    }

    if (notif.type === "status_rejected") {
      router.push("/candidate/past-applications");
      return;
    }

    if (
      notif.type === "status_hired" ||
      notif.type === "stage_updated" ||
      notif.type === "move_proposal"
    ) {
      router.push("/candidate/history");
      return;
    }

    const matchedThread = threads.find(
      (t) => t.applicationId === notif.applicationId
    );
    setIsOpen(true);
    setSelectedAppId(notif.applicationId);
    setErrorMsg("");
    if (matchedThread) {
      markThreadSeen(matchedThread.applicationId, matchedThread.messages.length);
    }
  };

  const toggleChatLabel =
    mode === "staff" ? "Chat Pelamar" : "Chat Recruiter";

  return (
    <>
      <TopRightToastStack
        notifications={notifications}
        onDismiss={dismissNotification}
        onClickNotification={handleNotificationClick}
      />

      <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end gap-3">
      {/* Floating Chat Panel */}
      {isOpen && (
        <div className="w-[360px] sm:w-[390px] max-w-[calc(100vw-2rem)] h-[520px] max-h-[calc(100vh-6rem)] bg-white rounded-2xl shadow-2xl border border-table-border flex flex-col overflow-hidden animate-in fade-in slide-in-from-bottom-3 duration-200">
          {/* Top Header */}
          <div className="px-4 py-3 bg-primary text-white flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              {selectedThread && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedAppId(null);
                    setErrorMsg("");
                  }}
                  aria-label="Kembali ke daftar percakapan"
                  className="p-1 -ml-1 rounded-lg hover:bg-white/15 transition-colors cursor-pointer shrink-0"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
              )}
              <div className="min-w-0">
                <h3 className="text-sm font-bold leading-tight truncate">
                  {selectedThread
                    ? mode === "staff"
                      ? selectedThread.candidateName
                      : selectedThread.jobTitle
                    : toggleChatLabel}
                </h3>
                <p className="text-[11px] text-white/80 truncate mt-0.5">
                  {selectedThread
                    ? mode === "staff"
                      ? `${selectedThread.jobTitle} • ${selectedThread.stageName}`
                      : `${selectedThread.location} • ${selectedThread.stageName}`
                    : mode === "staff"
                    ? "Komunikasi langsung dengan pelamar"
                    : "Komunikasi langsung dengan tim rekrutmen"}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {selectedThread && (() => {
                const isPastCandidateThread =
                  selectedThread.status === "REJECTED" ||
                  selectedThread.status === "WITHDRAWN" ||
                  (selectedThread.status === "HIRED" &&
                    (!selectedThread.currentStageId ||
                      selectedThread.currentStageId === "Hired"));
                const targetHref =
                  mode === "staff"
                    ? `/dashboard/job-openings/${encodeURIComponent(selectedThread.jobId)}/verify/${encodeURIComponent(selectedThread.candidateProfileId)}`
                    : isPastCandidateThread
                      ? "/candidate/past-applications"
                      : "/candidate/history";
                const targetTitle =
                  mode === "staff"
                    ? "Buka halaman Review Kandidat"
                    : isPastCandidateThread
                      ? "Buka halaman Riwayat Lamaran"
                      : "Buka halaman My Applications";
                return (
                  <Link
                    href={targetHref}
                    onClick={() => setIsOpen(false)}
                    title={targetTitle}
                    className="p-1.5 rounded-lg hover:bg-white/15 transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </Link>
                );
              })()}
              <button
                type="button"
                onClick={handleManualRefresh}
                disabled={isLoading}
                title="Muat ulang pesan"
                aria-label="Muat ulang pesan"
                className="p-1.5 rounded-lg hover:bg-white/15 transition-colors cursor-pointer disabled:opacity-60"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`}
                />
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                title="Tutup Chat"
                aria-label="Tutup Chat"
                className="p-1.5 rounded-lg hover:bg-white/15 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {errorMsg && (
            <div className="px-3.5 py-2 bg-red-50 border-b border-red-200 text-[11px] text-red-700 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{errorMsg}</span>
              </div>
              <button
                type="button"
                onClick={() => setErrorMsg("")}
                className="text-red-500 hover:text-red-700 font-bold cursor-pointer"
              >
                ×
              </button>
            </div>
          )}

          {/* VIEW 1: THREAD LIST */}
          {!selectedThread ? (
            <div className="flex-1 min-h-0 flex flex-col">
              {/* Search & Filter Controls */}
              <div className="p-3 border-b border-table-border bg-surface-container-low/60 space-y-2 shrink-0">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={
                      mode === "staff"
                        ? "Cari nama pelamar, posisi, atau ref..."
                        : "Cari posisi lamaran atau ref..."
                    }
                    className="w-full pl-8 pr-3 py-2 text-xs bg-surface-container-lowest border border-table-border rounded-xl focus:outline-none focus:border-primary text-slate-900"
                  />
                </div>

                {mode === "staff" && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setFilterMode("all")}
                      className={`flex-1 py-1.5 px-2.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                        filterMode === "all"
                          ? "bg-primary/10 text-primary"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      Semua ({threads.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setFilterMode("unread")}
                      className={`flex-1 py-1.5 px-2.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                        filterMode === "unread"
                          ? "bg-primary/10 text-primary"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      Pesan Baru ({unreadThreadsCount})
                    </button>
                  </div>
                )}
              </div>

              {/* Threads List Body */}
              <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-table-border/60">
                {isLoading && threads.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-on-surface-variant gap-2 py-12">
                    <Loader2 className="w-6 h-6 animate-spin text-primary" />
                    <p className="text-xs font-medium">Memuat percakapan...</p>
                  </div>
                ) : filteredThreads.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center px-6 py-12 text-slate-400">
                    <MessageSquare className="w-10 h-10 stroke-1 mb-2 text-slate-300" />
                    <p className="text-xs font-semibold text-slate-600">
                      {filterMode === "unread"
                        ? "Tidak ada pesan baru"
                        : "Belum ada percakapan"}
                    </p>
                    <p className="text-[11px] text-slate-400 mt-1">
                      {filterMode === "unread"
                        ? "Semua pesan masuk sudah dibaca. Buka tab Semua untuk melihat seluruh percakapan."
                        : mode === "staff"
                        ? "Percakapan akan muncul setelah ada pelamar yang mendaftar."
                        : "Lamar lowongan terlebih dahulu untuk memulai chat dengan tim rekrutmen."}
                    </p>
                  </div>
                ) : (
                  filteredThreads.map((thread) => {
                    const unreadCount = getUnreadCountForThread(thread);
                    const primaryTitle =
                      mode === "staff" ? thread.candidateName : thread.jobTitle;
                    const secondaryInfo =
                      mode === "staff"
                        ? `${thread.jobTitle} • ${thread.stageName}`
                        : `${thread.location} • ${thread.stageName}`;

                    return (
                      <button
                        key={thread.applicationId}
                        type="button"
                        onClick={() => handleSelectThread(thread)}
                        className="w-full text-left px-4 py-3 bg-white hover:bg-blue-50/50 transition-colors flex items-start gap-3 cursor-pointer"
                      >
                        <div className="w-9 h-9 rounded-full bg-primary/10 text-primary font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                          {getInitials(primaryTitle)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs font-bold text-slate-900 truncate">
                              {primaryTitle}
                            </p>
                            <span className="text-[10px] text-slate-400 font-mono shrink-0">
                              {formatShortTime(
                                thread.lastMessageAt || thread.updatedAt
                              )}
                            </span>
                          </div>
                          <p className="text-[11px] text-primary/80 font-medium truncate mt-0.5">
                            {secondaryInfo}
                          </p>
                          <div className="flex items-center justify-between gap-2 mt-1">
                            <p className="text-[11px] text-slate-500 truncate">
                              {thread.lastMessageText
                                ? thread.lastMessageText
                                : "Belum ada pesan — klik untuk mulai chat"}
                            </p>
                            {unreadCount > 0 && (
                              <span className="min-w-[18px] px-1.5 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-bold text-center shrink-0 leading-none">
                                {unreadCount > 99 ? "99+" : unreadCount}
                              </span>
                            )}
                          </div>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          ) : (
            /* VIEW 2: ACTIVE CONVERSATION */
            <div className="flex-1 min-h-0 flex flex-col">
              <div className="flex-1 min-h-0 overflow-y-auto p-3.5 space-y-3 bg-slate-50/70">
                {selectedThread.messages.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center px-6 text-slate-400">
                    <MessageSquare className="w-9 h-9 stroke-1 mb-2 text-slate-300" />
                    <p className="text-xs font-semibold text-slate-600">
                      Belum ada riwayat chat
                    </p>
                    <p className="text-[11px] text-slate-400 mt-1">
                      Kirim pesan pertama Anda di bawah ini. Pesan akan otomatis tersinkronisasi dengan halaman{" "}
                      {mode === "staff" ? "Reviewing Candidate" : "My Applications"}.
                    </p>
                  </div>
                ) : (
                  selectedThread.messages.map((msg) => {
                    const isSelf =
                      mode === "candidate"
                        ? msg.sender === "CANDIDATE"
                        : msg.sender !== "CANDIDATE";
                    const isCandidateSender = msg.sender === "CANDIDATE";

                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${
                          isSelf ? "items-end" : "items-start"
                        }`}
                      >
                        <div className="flex items-center gap-1 mb-1 px-1">
                          {isCandidateSender ? (
                            <User className="w-3 h-3 text-emerald-600" />
                          ) : (
                            <Shield className="w-3 h-3 text-blue-600" />
                          )}
                          <span className="text-[10px] font-bold text-slate-600">
                            {isSelf ? "Anda" : msg.senderName}
                          </span>
                          <span className="text-[10px] text-slate-400">•</span>
                          <span className="text-[10px] text-slate-400 font-mono">
                            {formatShortTime(msg.date)}
                          </span>
                        </div>
                        <div
                          className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed whitespace-pre-wrap break-words shadow-2xs space-y-2 ${
                            isSelf
                              ? "bg-primary text-white rounded-tr-sm"
                              : "bg-white text-slate-800 border border-table-border rounded-tl-sm"
                          }`}
                        >
                          {msg.attachment && (
                            <ChatAttachmentCard
                              attachment={msg.attachment}
                              isSelf={isSelf}
                            />
                          )}
                          {msg.text && <p>{msg.text}</p>}
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Message Composer */}
              <form
                onSubmit={handleSend}
                className="p-3 bg-white border-t border-table-border shrink-0 space-y-2"
              >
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

                <div className="flex items-end gap-2">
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
                    className="w-9 h-9 rounded-xl bg-surface-container-low hover:bg-surface-container-high border border-table-border text-on-surface-variant hover:text-primary flex items-center justify-center shrink-0 transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    <Paperclip className="w-4 h-4" />
                  </button>
                  <textarea
                    rows={1}
                    value={messageInput}
                    onChange={(e) => setMessageInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        void handleSend();
                      }
                    }}
                    placeholder={
                      pendingFile
                        ? "Tambahkan keterangan (opsional)..."
                        : `Tulis pesan... (Lampiran maks ${MAX_CHAT_ATTACHMENT_LABEL})`
                    }
                    disabled={isSending}
                    className="flex-1 px-3 py-2 text-xs bg-surface-container-low border border-table-border rounded-xl focus:outline-none focus:border-primary focus:bg-white text-slate-900 resize-none max-h-24"
                  />
                  <button
                    type="submit"
                    disabled={isSending || (!messageInput.trim() && !pendingFile)}
                    aria-label="Kirim pesan"
                    className="w-9 h-9 rounded-xl bg-primary hover:bg-primary-container text-white flex items-center justify-center shrink-0 transition-colors disabled:opacity-50 cursor-pointer shadow-xs"
                  >
                    {isSending ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Send className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      )}

      {/* Floating Toggle Button (Icon-only + Live Unread Notification Dot) */}
      <button
        type="button"
        onClick={() => {
          const next = !isOpen;
          setIsOpen(next);
          if (next) {
            setErrorMsg("");
            setIsLoading(true);
            void fetchThreadsAsync(false);
          }
        }}
        title={isOpen ? "Tutup Chat" : toggleChatLabel}
        aria-label={isOpen ? "Tutup Chat" : toggleChatLabel}
        className="relative w-12 h-12 rounded-full bg-primary hover:bg-primary-container text-white shadow-xl hover:shadow-2xl transition-all duration-200 flex items-center justify-center cursor-pointer active:scale-95"
      >
        {isOpen ? (
          <X className="w-5 h-5" />
        ) : (
          <MessageSquare className="w-5 h-5" />
        )}

        {!isOpen && unreadTotal > 0 && (
          <span
            aria-label={`${unreadTotal} pesan belum dibaca`}
            className="absolute -top-1 -right-1 flex items-center justify-center"
          >
            <span className="absolute inline-flex h-full w-full rounded-full bg-red-500 opacity-75 animate-ping" />
            <span className="relative min-w-[20px] h-5 px-1.5 rounded-full bg-red-600 text-white text-[10px] font-extrabold flex items-center justify-center shadow-md ring-2 ring-white leading-none">
              {unreadTotal > 99 ? "99+" : unreadTotal}
            </span>
          </span>
        )}
      </button>
      </div>
    </>
  );
}
