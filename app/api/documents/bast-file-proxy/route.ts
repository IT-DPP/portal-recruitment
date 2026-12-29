import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { getS3ObjectBuffer, isS3Configured } from "@/lib/s3";
import { decryptField } from "@/lib/crypto";

function extractKeyFromUrl(url?: string | null): string | null {
  if (!url || !url.includes("/api/file")) return null;
  try {
    const parsed = new URL(url, "http://localhost");
    const key = parsed.searchParams.get("key");
    return key ? decodeURIComponent(key) : null;
  } catch {
    const match = url.match(/[?&]key=([^&]+)/);
    return match ? decodeURIComponent(match[1]) : null;
  }
}

async function resolveStorageBuffer(
  objectKey?: string | null,
  fileUrl?: string | null,
  fallbackMime = "application/pdf"
): Promise<{ buffer: Buffer; contentType: string } | null> {
  const effectiveKey = objectKey || extractKeyFromUrl(fileUrl);

  // 1. S3 / Cloudflare R2
  if (effectiveKey && isS3Configured()) {
    try {
      const s3Res = await getS3ObjectBuffer(effectiveKey);
      if (s3Res?.buffer) {
        return {
          buffer: s3Res.buffer,
          contentType: s3Res.contentType || fallbackMime,
        };
      }
    } catch (s3Err) {
      console.warn(`[BAST Proxy] Gagal ambil S3 buffer untuk ${effectiveKey}:`, s3Err);
    }
  }

  // 2. Local disk fallback (public/uploads/<key>)
  if (effectiveKey && !effectiveKey.includes("..") && !effectiveKey.startsWith("/")) {
    const uploadsRoot = path.resolve(process.cwd(), "public", "uploads");
    const localFilePath = path.resolve(uploadsRoot, effectiveKey);
    if (
      localFilePath.startsWith(uploadsRoot + path.sep) &&
      fs.existsSync(localFilePath)
    ) {
      try {
        const buffer = await fs.promises.readFile(localFilePath);
        return { buffer, contentType: fallbackMime };
      } catch (fsErr) {
        console.warn(`[BAST Proxy] Gagal baca file lokal ${localFilePath}:`, fsErr);
      }
    }
  }

  // 3. Base64 data URI
  if (fileUrl && fileUrl.startsWith("data:")) {
    const parts = fileUrl.split(",");
    const mimeMatch = parts[0].match(/:(.*?);/);
    const mime = mimeMatch ? mimeMatch[1] : fallbackMime;
    if (parts[1]) {
      return {
        buffer: Buffer.from(parts[1], "base64"),
        contentType: mime,
      };
    }
  }

  // 4. External HTTP(S) URL
  if (fileUrl && (fileUrl.startsWith("http://") || fileUrl.startsWith("https://"))) {
    try {
      const fetchRes = await fetch(fileUrl);
      if (fetchRes.ok) {
        const arrayBuffer = await fetchRes.arrayBuffer();
        const cType = fetchRes.headers.get("content-type") || fallbackMime;
        return {
          buffer: Buffer.from(arrayBuffer),
          contentType: cType,
        };
      }
    } catch (fetchErr) {
      console.warn(`[BAST Proxy] Gagal fetch URL ${fileUrl}:`, fetchErr);
    }
  }

  return null;
}

export async function GET(request: NextRequest) {
  const session = await getServerSession(authOptions);

  if (!session || !session.user) {
    return new NextResponse("Unauthorized", { status: 401 });
  }

  const userRole = (session.user as { role?: string })?.role;
  if (userRole !== "ADMIN" && userRole !== "RECRUITER") {
    return new NextResponse("Forbidden", { status: 403 });
  }

  const searchParams = request.nextUrl.searchParams;
  const appId = searchParams.get("appId");
  const docType = searchParams.get("docType"); // 'candidate_cert' | 'recruiter_validation'

  if (!appId || !docType) {
    return new NextResponse("Missing appId or docType", { status: 400 });
  }

  try {
    const application = await prisma.application.findUnique({
      where: { id: appId },
      include: {
        candidateProfile: {
          include: {
            user: {
              select: { id: true, name: true, email: true },
            },
            documents: true,
          },
        },
      },
    });

    if (!application) {
      return new NextResponse("Application not found", { status: 404 });
    }

    if (docType === "candidate_cert") {
      const docs = application.candidateProfile?.documents || [];
      const certDoc = docs.find((d) => {
        const t = (d.documentType || "").toLowerCase();
        return t.includes("sertifikat") || t.includes("bnsp");
      });

      if (!certDoc) {
        return new NextResponse(
          JSON.stringify({ error: "Sertifikat kandidat belum diunggah" }),
          { status: 404, headers: { "Content-Type": "application/json" } }
        );
      }

      const resolved = await resolveStorageBuffer(
        certDoc.objectKey,
        certDoc.fileUrl,
        certDoc.mimeType || "application/pdf"
      );

      if (resolved) {
        const rawNik = application.candidateProfile?.nik
          ? decryptField(application.candidateProfile.nik)
          : appId;
        const safeNik = (rawNik || appId).replace(/[^a-zA-Z0-9_\-]/g, "_");
        const extension = resolved.contentType.includes("pdf") ? "pdf" : "jpg";
        const rawName =
          certDoc.objectKey?.split("/").pop() || `sertifikat_${safeNik}.${extension}`;
        return new Response(new Uint8Array(resolved.buffer), {
          status: 200,
          headers: {
            "Content-Type": resolved.contentType,
            "Content-Disposition": `attachment; filename="${encodeURIComponent(rawName)}"`,
            "X-Original-Filename": encodeURIComponent(rawName),
          },
        });
      }

      return new NextResponse(
        JSON.stringify({ error: "File sertifikat tidak dapat diambil dari storage" }),
        { status: 404, headers: { "Content-Type": "application/json" } }
      );
    }

    if (docType === "recruiter_validation") {
      let stageData: Record<string, any> = {};
      try {
        stageData =
          typeof application.stageData === "string"
            ? JSON.parse(application.stageData)
            : (application.stageData as Record<string, any>) || {};
      } catch {
        stageData = {};
      }

      const bnspVal = stageData.bnspValidation;
      const fileObj = bnspVal?.file;

      if (!fileObj) {
        return new NextResponse(
          JSON.stringify({ error: "Bukti validasi sertifikat belum diunggah recruiter" }),
          { status: 404, headers: { "Content-Type": "application/json" } }
        );
      }

      const fileDataStr =
        typeof fileObj === "string"
          ? fileObj
          : fileObj.base64 || fileObj.fileUrl || fileObj.url || "";
      const objectKey = typeof fileObj === "object" ? fileObj.objectKey : null;
      const fallbackMime =
        (typeof fileObj === "object" ? fileObj.type : null) || "application/pdf";

      const resolved = await resolveStorageBuffer(objectKey, fileDataStr, fallbackMime);
      if (resolved) {
        const rawNik = application.candidateProfile?.nik
          ? decryptField(application.candidateProfile.nik)
          : appId;
        const safeNik = (rawNik || appId).replace(/[^a-zA-Z0-9_\-]/g, "_");
        const filename =
          (typeof fileObj === "object" ? fileObj.name : null) ||
          `validasi_${safeNik}.pdf`;

        return new Response(new Uint8Array(resolved.buffer), {
          status: 200,
          headers: {
            "Content-Type": resolved.contentType,
            "Content-Disposition": `attachment; filename="${encodeURIComponent(filename)}"`,
            "X-Original-Filename": encodeURIComponent(filename),
          },
        });
      }

      return new NextResponse(
        JSON.stringify({ error: "File bukti validasi tidak dapat diambil dari storage" }),
        { status: 404, headers: { "Content-Type": "application/json" } }
      );
    }

    return new NextResponse("Invalid docType", { status: 400 });
  } catch (error: unknown) {
    console.error("BAST File Proxy error:", error);
    const errMessage = error instanceof Error ? error.message : String(error);
    return new NextResponse("Internal Server Error: " + errMessage, { status: 500 });
  }
}
