import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import {
  requireRole,
  isObjectKeyOwnedByUser,
  isApplicationKeyOwnedByCandidate,
} from "@/lib/auth-guard";
import prisma from "@/lib/prisma";
import { isS3Configured, uploadBufferToS3 } from "@/lib/s3";
import { recordAuditLog } from "@/lib/audit-log";
import {
  ALLOWED_CHAT_MIME_TYPES,
  MAX_CHAT_ATTACHMENT_BYTES,
} from "@/lib/chat-attachments";

const ALLOWED_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
]);

const MAX_BYTES = 10 * 1024 * 1024; // 10 MB

export async function PUT(request: NextRequest) {
  const auth = await requireRole(["ADMIN", "RECRUITER", "CANDIDATE", "USER"]);
  if (!auth.authorized) {
    return new NextResponse(auth.error, { status: auth.status });
  }

  const key = request.nextUrl.searchParams.get("key");
  if (!key || key.includes("..") || key.startsWith("/")) {
    return new NextResponse("Invalid object key", { status: 400 });
  }

  // Candidates may only upload inside their own namespace or their own application folders
  if (
    (auth.user.role === "CANDIDATE" || auth.user.role === "USER") &&
    !isObjectKeyOwnedByUser(key, auth.user.id)
  ) {
    let isOwnedApplicationKey = false;
    if (key.startsWith("applications/")) {
      const candidateProfile = await prisma.candidateProfile.findUnique({
        where: { userId: auth.user.id },
        select: {
          id: true,
          applications: {
            where: { deletedAt: null },
            select: { id: true },
          },
        },
      });
      if (candidateProfile) {
        const appIds = candidateProfile.applications.map((a) => a.id);
        isOwnedApplicationKey = isApplicationKeyOwnedByCandidate(
          key,
          candidateProfile.id,
          appIds
        );
      }
    }
    if (!isOwnedApplicationKey) {
      return new NextResponse("Forbidden", { status: 403 });
    }
  }

  const contentType = (
    request.headers.get("content-type") ||
    request.nextUrl.searchParams.get("type") ||
    "application/octet-stream"
  )
    .split(";")[0]
    .trim()
    .toLowerCase();

  const isChatAttachment = key.startsWith("applications/") && key.includes("/chat/");
  const allowedSet = isChatAttachment ? ALLOWED_CHAT_MIME_TYPES : ALLOWED_TYPES;
  const maxLimit = isChatAttachment ? MAX_CHAT_ATTACHMENT_BYTES : MAX_BYTES;

  if (!allowedSet.has(contentType)) {
    return new NextResponse(`Unsupported content type: ${contentType}`, {
      status: 400,
    });
  }

  const arrayBuffer = await request.arrayBuffer();
  if (arrayBuffer.byteLength > maxLimit) {
    return new NextResponse(
      isChatAttachment
        ? "Ukuran file lampiran chat melebihi batas maksimal 2 MB"
        : "File size exceeds 10MB limit",
      { status: 413 }
    );
  }

  const buffer = Buffer.from(arrayBuffer);

  try {
    let storageBackend = "local";

    const saveToLocalDisk = async () => {
      const targetPath = path.resolve(process.cwd(), "public", "uploads", key);
      const uploadsRoot = path.resolve(process.cwd(), "public", "uploads");
      if (!targetPath.startsWith(uploadsRoot + path.sep)) {
        return false;
      }
      await fs.promises.mkdir(path.dirname(targetPath), { recursive: true });
      await fs.promises.writeFile(targetPath, buffer);
      return true;
    };

    if (isS3Configured()) {
      try {
        await uploadBufferToS3(key, buffer, contentType);
        storageBackend = "s3-r2";
      } catch (s3Error) {
        if (process.env.NODE_ENV !== "production") {
          console.warn(
            "[Upload] S3/R2 tidak dapat dijangkau di environment development, fallback ke local disk (public/uploads):",
            (s3Error as any)?.code || (s3Error as any)?.message || s3Error
          );
          const ok = await saveToLocalDisk();
          if (!ok) {
            return new NextResponse("Invalid file path", { status: 400 });
          }
          storageBackend = "local-fallback";
        } else {
          throw s3Error;
        }
      }
    } else {
      const ok = await saveToLocalDisk();
      if (!ok) {
        return new NextResponse("Invalid file path", { status: 400 });
      }
    }

    await recordAuditLog({
      actorId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "DOCUMENT_UPLOADED",
      entityType: "StorageObject",
      entityId: key,
      metadata: {
        contentType,
        sizeBytes: buffer.length,
        storage: storageBackend,
      },
    });

    return NextResponse.json({
      success: true,
      objectKey: key,
      storage: storageBackend,
    });
  } catch (error) {
    console.error("Failed to upload file:", error);
    return new NextResponse("Failed to store file", { status: 500 });
  }
}

