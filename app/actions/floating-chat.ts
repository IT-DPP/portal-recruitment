"use server";

import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import { v4 as uuidv4 } from "uuid";
import {
  type ChatAttachment,
  MAX_CHAT_ATTACHMENT_BYTES,
  validateChatAttachmentMetadata,
} from "@/lib/chat-attachments";

export interface FloatingChatMessage {
  id: string;
  sender: string;
  senderName: string;
  stage?: string;
  text: string;
  date: string;
  attachment?: ChatAttachment;
}

export interface FloatingChatThread {
  applicationId: string;
  jobId: string;
  candidateProfileId: string;
  candidateName: string;
  jobTitle: string;
  jobRef: string;
  location: string;
  currentStageId: string | null;
  stageName: string;
  status: string;
  latestHistoryNote: string | null;
  latestHistoryDate: string | null;
  moveProposalStatus: string | null;
  moveProposalTargetJob: string | null;
  updatedAt: string;
  lastMessageAt: string | null;
  lastMessageText: string | null;
  lastMessageSender: string | null;
  messages: FloatingChatMessage[];
}

function parseStageData(raw: unknown): Record<string, unknown> {
  if (!raw) return {};
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object"
        ? (parsed as Record<string, unknown>)
        : {};
    } catch {
      return {};
    }
  }
  if (typeof raw === "object") {
    return raw as Record<string, unknown>;
  }
  return {};
}

function normalizeAttachment(raw: unknown): ChatAttachment | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const obj = raw as Record<string, unknown>;
  const name = typeof obj.name === "string" ? obj.name : "";
  const objectKey = typeof obj.objectKey === "string" ? obj.objectKey : "";
  const url =
    typeof obj.url === "string" && obj.url
      ? obj.url
      : objectKey
      ? `/api/file?key=${encodeURIComponent(objectKey)}`
      : "";
  if (!name || !url) return undefined;
  return {
    name,
    url,
    objectKey,
    type: typeof obj.type === "string" ? obj.type : "application/octet-stream",
    sizeBytes: typeof obj.sizeBytes === "number" ? obj.sizeBytes : 0,
  };
}

function normalizeMessages(rawMessages: unknown): FloatingChatMessage[] {
  if (!Array.isArray(rawMessages)) return [];
  return rawMessages
    .filter((m): m is Record<string, unknown> => Boolean(m && typeof m === "object"))
    .map((m, idx) => ({
      id: typeof m.id === "string" && m.id ? m.id : `msg-${idx}-${String(m.date || "")}`,
      sender: typeof m.sender === "string" && m.sender ? m.sender : "RECRUITER",
      senderName:
        typeof m.senderName === "string" && m.senderName
          ? m.senderName
          : m.sender === "CANDIDATE"
          ? "Pelamar"
          : "Recruiter / HR Team",
      stage: typeof m.stage === "string" ? m.stage : undefined,
      text: typeof m.text === "string" ? m.text : "",
      date:
        typeof m.date === "string" && m.date
          ? m.date
          : new Date().toISOString(),
      attachment: normalizeAttachment(m.attachment),
    }))
    .filter((m) => m.text.trim().length > 0 || Boolean(m.attachment));
}

export async function getFloatingChatThreads(
  expectedMode?: "staff" | "candidate"
): Promise<{
  success: boolean;
  data?: FloatingChatThread[];
  viewerUserId?: string;
  viewerRole?: string;
  roleMismatch?: boolean;
  error?: string;
}> {
  const session = await getServerSession(authOptions);
  const user = session?.user as
    | { id?: string; role?: string; name?: string | null; email?: string | null }
    | undefined;

  if (!user?.id) {
    return { success: false, error: "Unauthorized" };
  }

  const role = (user.role || "").toUpperCase();
  const isStaff = role === "ADMIN" || role === "RECRUITER";
  const isCandidate = role === "CANDIDATE";

  if (!isStaff && !isCandidate) {
    return { success: false, error: "Forbidden" };
  }

  // Prevent cross-tab cookie overwrite from corrupting snapshots/threads
  if (expectedMode === "staff" && !isStaff) {
    return {
      success: false,
      roleMismatch: true,
      viewerUserId: user.id,
      viewerRole: role,
    };
  }
  if (expectedMode === "candidate" && !isCandidate) {
    return {
      success: false,
      roleMismatch: true,
      viewerUserId: user.id,
      viewerRole: role,
    };
  }

  try {
    let whereClause: Record<string, unknown> = { deletedAt: null };

    if (isCandidate) {
      const profile = await prisma.candidateProfile.findUnique({
        where: { userId: user.id },
        select: { id: true },
      });
      if (!profile) {
        return {
          success: true,
          data: [],
          viewerUserId: user.id,
          viewerRole: role,
        };
      }
      whereClause = {
        deletedAt: null,
        candidateProfileId: profile.id,
      };
    }

    const apps = await prisma.application.findMany({
      where: whereClause,
      include: {
        candidateProfile: {
          include: {
            user: {
              select: { name: true, email: true },
            },
          },
        },
        job: {
          include: {
            position: { select: { name: true } },
            site: { select: { name: true } },
            customer: { select: { name: true } },
            city: { select: { name: true } },
          },
        },
        currentStage: {
          select: { name: true },
        },
        history: {
          orderBy: { date: "desc" },
          take: 1,
          select: { note: true, date: true, stageName: true },
        },
      },
      orderBy: { applicationDate: "desc" },
      take: isStaff ? 300 : 50,
    });

    const threads: FloatingChatThread[] = apps.map((app) => {
      const stageData = parseStageData(app.stageData);
      const messages = normalizeMessages(stageData.messages);
      const lastMsg = messages.length > 0 ? messages[messages.length - 1] : null;
      const latestHist = app.history?.[0] || null;
      const moveProposal =
        stageData.moveProposal && typeof stageData.moveProposal === "object"
          ? (stageData.moveProposal as Record<string, unknown>)
          : null;

      const candidateName =
        app.candidateProfile?.user?.name ||
        app.candidateProfile?.user?.email ||
        "Kandidat";
      const jobTitle =
        app.job?.positionName || app.job?.position?.name || "Posisi Pekerjaan";
      const jobRef = app.job?.noRegistrasi || "-";
      const location =
        app.job?.site?.name ||
        app.job?.customer?.name ||
        app.job?.city?.name ||
        "Corporate";
      const stageName =
        app.currentStage?.name ||
        (app.status === "HIRED"
          ? "Hired"
          : app.status === "REJECTED"
          ? "Rejected"
          : "Administration");

      let cleanHistNote = latestHist?.note || null;
      if (cleanHistNote && cleanHistNote.startsWith("Reason: ")) {
        cleanHistNote = cleanHistNote.substring(8);
      }

      const lastPreview = lastMsg
        ? lastMsg.text.trim() ||
          (lastMsg.attachment ? `📎 ${lastMsg.attachment.name}` : null)
        : null;

      return {
        applicationId: app.id,
        jobId: app.jobId,
        candidateProfileId: app.candidateProfileId,
        candidateName,
        jobTitle,
        jobRef,
        location,
        currentStageId: app.currentStageId,
        stageName,
        status: app.status,
        latestHistoryNote: cleanHistNote,
        latestHistoryDate: latestHist?.date ? latestHist.date.toISOString() : null,
        moveProposalStatus:
          typeof moveProposal?.status === "string" ? moveProposal.status : null,
        moveProposalTargetJob:
          typeof moveProposal?.targetJobTitle === "string"
            ? moveProposal.targetJobTitle
            : null,
        updatedAt: app.applicationDate.toISOString(),
        lastMessageAt: lastMsg?.date || null,
        lastMessageText: lastPreview,
        lastMessageSender: lastMsg?.sender || null,
        messages,
      };
    });

    // Sort by latest message timestamp first, then applicationDate
    threads.sort((a, b) => {
      const aHasMsg = a.lastMessageAt ? 1 : 0;
      const bHasMsg = b.lastMessageAt ? 1 : 0;
      if (aHasMsg !== bHasMsg) return bHasMsg - aHasMsg;
      const aTime = new Date(a.lastMessageAt || a.updatedAt).getTime();
      const bTime = new Date(b.lastMessageAt || b.updatedAt).getTime();
      return bTime - aTime;
    });

    return {
      success: true,
      data: threads,
      viewerUserId: user.id,
      viewerRole: role,
    };
  } catch (error: unknown) {
    console.error("Error fetching floating chat threads:", error);
    return { success: false, error: "Gagal memuat daftar percakapan." };
  }
}

export async function getChatAttachmentUploadUrl(
  applicationId: string,
  fileName: string,
  contentType: string,
  sizeBytes: number
): Promise<{
  success: boolean;
  uploadUrl?: string;
  objectKey?: string;
  publicUrl?: string;
  mimeType?: string;
  error?: string;
}> {
  const session = await getServerSession(authOptions);
  const user = session?.user as
    | { id?: string; role?: string }
    | undefined;

  if (!user?.id) {
    return { success: false, error: "Unauthorized" };
  }

  const role = (user.role || "").toUpperCase();
  const isStaff = role === "ADMIN" || role === "RECRUITER";
  const isCandidate = role === "CANDIDATE";

  if (!isStaff && !isCandidate) {
    return { success: false, error: "Forbidden" };
  }

  const metaCheck = validateChatAttachmentMetadata(fileName, contentType, sizeBytes);
  if (!metaCheck.valid) {
    return { success: false, error: metaCheck.error };
  }

  try {
    const application = await prisma.application.findUnique({
      where: { id: applicationId },
      include: {
        candidateProfile: {
          select: { userId: true },
        },
      },
    });

    if (!application || application.deletedAt) {
      return { success: false, error: "Data lamaran tidak ditemukan." };
    }

    if (isCandidate && application.candidateProfile?.userId !== user.id) {
      return { success: false, error: "Forbidden" };
    }

    const baseName = fileName
      .replace(/\.[^/.]+$/, "")
      .replace(/[^a-zA-Z0-9_-]/g, "-")
      .replace(/-+/g, "-")
      .toLowerCase()
      .slice(0, 60) || "file";

    const objectKey = `applications/${application.jobId}/${application.id}/chat/${baseName}-${uuidv4()}.${metaCheck.extension}`;
    const uploadUrl = `/api/file/upload?key=${encodeURIComponent(objectKey)}&type=${encodeURIComponent(metaCheck.mimeType)}`;
    const publicUrl = `/api/file?key=${encodeURIComponent(objectKey)}`;

    return {
      success: true,
      uploadUrl,
      objectKey,
      publicUrl,
      mimeType: metaCheck.mimeType,
    };
  } catch (error: unknown) {
    console.error("Error generating chat attachment upload URL:", error);
    return { success: false, error: "Gagal menyiapkan upload file lampiran." };
  }
}

export async function sendFloatingChatMessage(
  applicationId: string,
  text: string,
  attachment?: ChatAttachment | null
): Promise<{
  success: boolean;
  message?: FloatingChatMessage;
  error?: string;
}> {
  const session = await getServerSession(authOptions);
  const user = session?.user as
    | { id?: string; role?: string; name?: string | null; email?: string | null }
    | undefined;

  if (!user?.id) {
    return { success: false, error: "Unauthorized" };
  }

  const cleanText = (text || "").trim();
  if (!cleanText && !attachment) {
    return { success: false, error: "Pesan atau lampiran file tidak boleh kosong." };
  }
  if (cleanText.length > 2000) {
    return { success: false, error: "Pesan terlalu panjang (maksimal 2000 karakter)." };
  }

  const role = (user.role || "").toUpperCase();
  const isStaff = role === "ADMIN" || role === "RECRUITER";
  const isCandidate = role === "CANDIDATE";

  if (!isStaff && !isCandidate) {
    return { success: false, error: "Forbidden" };
  }

  try {
    const application = await prisma.application.findUnique({
      where: { id: applicationId },
      include: {
        candidateProfile: {
          include: {
            user: { select: { id: true, name: true, email: true } },
          },
        },
      },
    });

    if (!application || application.deletedAt) {
      return { success: false, error: "Data lamaran tidak ditemukan." };
    }

    // Strict ownership check for candidates
    if (isCandidate && application.candidateProfile?.userId !== user.id) {
      return { success: false, error: "Forbidden" };
    }

    let validatedAttachment: ChatAttachment | undefined;
    if (attachment) {
      const expectedPrefix = `applications/${application.jobId}/${application.id}/chat/`;
      if (
        !attachment.objectKey ||
        attachment.objectKey.includes("..") ||
        !attachment.objectKey.startsWith(expectedPrefix)
      ) {
        return { success: false, error: "Lampiran file tidak valid." };
      }
      if (
        typeof attachment.sizeBytes !== "number" ||
        attachment.sizeBytes <= 0 ||
        attachment.sizeBytes > MAX_CHAT_ATTACHMENT_BYTES
      ) {
        return {
          success: false,
          error: "Ukuran file lampiran melebihi batas maksimal 2 MB.",
        };
      }
      validatedAttachment = {
        name: attachment.name.trim().slice(0, 180) || "lampiran",
        objectKey: attachment.objectKey,
        url: `/api/file?key=${encodeURIComponent(attachment.objectKey)}`,
        type: attachment.type || "application/octet-stream",
        sizeBytes: attachment.sizeBytes,
      };
    }

    const currentStageData = parseStageData(application.stageData);
    const existingMessages = Array.isArray(currentStageData.messages)
      ? [...currentStageData.messages]
      : [];

    const sender = isCandidate
      ? "CANDIDATE"
      : role === "ADMIN"
      ? "ADMIN"
      : "RECRUITER";
    const senderName =
      user.name ||
      (isCandidate
        ? application.candidateProfile?.user?.name || "Pelamar"
        : role === "ADMIN"
        ? "Admin Rekrutmen"
        : "Recruiter");

    const newMessage: FloatingChatMessage = {
      id: uuidv4(),
      sender,
      senderName,
      stage: application.currentStageId || undefined,
      text: cleanText,
      date: new Date().toISOString(),
      ...(validatedAttachment ? { attachment: validatedAttachment } : {}),
    };

    const updatedStageData = {
      ...currentStageData,
      messages: [...existingMessages, newMessage],
    };

    await prisma.application.update({
      where: { id: applicationId },
      data: {
        stageData: updatedStageData as object,
      },
    });

    revalidatePath("/candidate/history");
    revalidatePath("/candidate/past-applications");
    revalidatePath(
      `/dashboard/job-openings/${application.jobId}/verify/${application.candidateProfileId}`
    );
    revalidatePath("/dashboard/pipeline");

    return { success: true, message: newMessage };
  } catch (error: unknown) {
    console.error("Error sending floating chat message:", error);
    return { success: false, error: "Gagal mengirim pesan." };
  }
}
