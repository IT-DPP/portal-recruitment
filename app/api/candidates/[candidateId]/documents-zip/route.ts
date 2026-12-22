import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { getS3ObjectBuffer, isS3Configured } from "@/lib/s3";
import { decryptField } from "@/lib/crypto";
import {
  generateDummyAvatarSvg,
  generateDummyPdfBuffer,
} from "@/lib/dummy-file-generator";
import {
  collectCandidateZipEntries,
  extractKeyFromApiUrl,
  sanitizeZipSegment,
  type ZipDocEntry,
} from "@/lib/candidate-zip-docs";
import JSZip from "jszip";

function getFileExtension(doc: {
  mimeType?: string | null;
  objectKey?: string | null;
  fileUrl?: string | null;
  originalName?: string | null;
}): string {
  const nameOrKey = doc.originalName || doc.objectKey || doc.fileUrl || "";
  const extMatch = nameOrKey.match(/\.([a-zA-Z0-9]{2,5})(?:\?.*)?$/);
  if (extMatch && extMatch[1]) {
    return `.${extMatch[1].toLowerCase()}`;
  }

  if (doc.mimeType) {
    const mime = doc.mimeType.toLowerCase();
    if (mime.includes("pdf")) return ".pdf";
    if (mime.includes("png")) return ".png";
    if (mime.includes("jpeg") || mime.includes("jpg")) return ".jpg";
    if (mime.includes("webp")) return ".webp";
    if (mime.includes("wordprocessingml")) return ".docx";
    if (mime.includes("msword")) return ".doc";
    if (mime.includes("spreadsheetml")) return ".xlsx";
    if (mime.includes("ms-excel")) return ".xls";
    if (mime.includes("presentationml")) return ".pptx";
    if (mime.includes("ms-powerpoint")) return ".ppt";
    if (mime.includes("csv")) return ".csv";
    if (mime.includes("text/plain")) return ".txt";
  }

  return ".pdf";
}

async function resolveFileBuffer(entry: ZipDocEntry): Promise<Buffer | null> {
  const effectiveKey =
    entry.objectKey ||
    extractKeyFromApiUrl(entry.fileUrl) ||
    extractKeyFromApiUrl(entry.base64);

  // 1. Remote S3 / Cloudflare R2 (when configured)
  if (effectiveKey && isS3Configured()) {
    try {
      const s3Res = await getS3ObjectBuffer(effectiveKey);
      if (s3Res?.buffer) {
        return s3Res.buffer;
      }
    } catch (s3Err) {
      console.warn(
        `[ZIP] Gagal ambil S3 buffer untuk key ${effectiveKey}:`,
        s3Err
      );
    }
  }

  // 2. Local disk storage fallback (public/uploads/<key>)
  if (effectiveKey && !effectiveKey.includes("..") && !effectiveKey.startsWith("/")) {
    const uploadsRoot = path.resolve(process.cwd(), "public", "uploads");
    const localFilePath = path.resolve(uploadsRoot, effectiveKey);
    if (
      localFilePath.startsWith(uploadsRoot + path.sep) &&
      fs.existsSync(localFilePath)
    ) {
      try {
        return await fs.promises.readFile(localFilePath);
      } catch (fsErr) {
        console.warn(`[ZIP] Gagal baca file lokal ${localFilePath}:`, fsErr);
      }
    }
  }

  // 3. Inline base64 data URI (from base64 or fileUrl)
  const dataUri =
    entry.base64?.startsWith("data:")
      ? entry.base64
      : entry.fileUrl?.startsWith("data:")
        ? entry.fileUrl
        : null;
  if (dataUri) {
    try {
      const base64Data = dataUri.split(",")[1];
      if (base64Data) {
        return Buffer.from(base64Data, "base64");
      }
    } catch (baseErr) {
      console.warn(`[ZIP] Gagal parsing base64 untuk ${entry.label}:`, baseErr);
    }
  }

  // 4. External HTTP(S) URL
  const httpUrl =
    entry.fileUrl &&
    (entry.fileUrl.startsWith("http://") || entry.fileUrl.startsWith("https://"))
      ? entry.fileUrl
      : null;
  if (httpUrl) {
    try {
      const response = await fetch(httpUrl);
      if (response.ok) {
        const arrBuffer = await response.arrayBuffer();
        return Buffer.from(arrBuffer);
      }
    } catch (fetchErr) {
      console.warn(`[ZIP] Gagal fetch fileUrl ${httpUrl}:`, fetchErr);
    }
  }

  // 5. Fallback for seeded dummy documents (documents/CAND-...)
  if (effectiveKey && /^documents\/CAND-/i.test(effectiveKey)) {
    const lowerKey = effectiveKey.toLowerCase();
    if (
      lowerKey.endsWith(".jpg") ||
      lowerKey.endsWith(".jpeg") ||
      lowerKey.endsWith(".png") ||
      lowerKey.endsWith(".webp")
    ) {
      return Buffer.from(generateDummyAvatarSvg(effectiveKey), "utf-8");
    }
    return generateDummyPdfBuffer(effectiveKey);
  }

  return null;
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ candidateId: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
      return NextResponse.json(
        { message: "Unauthorized. Harap login terlebih dahulu." },
        { status: 401 }
      );
    }

    const userRole = (session.user as { role?: string })?.role;
    if (userRole !== "ADMIN" && userRole !== "RECRUITER") {
      return NextResponse.json(
        {
          message:
            "Akses ditolak. Hanya recruiter atau admin yang dapat mengunduh dokumen kandidat.",
        },
        { status: 403 }
      );
    }

    const { candidateId } = await params;
    if (!candidateId) {
      return NextResponse.json(
        { message: "Candidate ID diperlukan." },
        { status: 400 }
      );
    }

    const applicationId = request.nextUrl.searchParams.get("applicationId");

    const includeSpec = {
      documents: true,
      user: true,
      applications: {
        where: {
          deletedAt: null,
          ...(applicationId ? { id: applicationId } : {}),
        },
        include: {
          offeringLetter: true,
          medicalCheckUp: true,
          assessments: true,
          job: {
            select: {
              noRegistrasi: true,
              positionName: true,
              position: { select: { name: true } },
            },
          },
        },
        orderBy: { applicationDate: "desc" as const },
      },
    };

    // Cari CandidateProfile berdasarkan id atau userId
    let profile = await prisma.candidateProfile.findUnique({
      where: { id: candidateId },
      include: includeSpec,
    });

    if (!profile) {
      profile = await prisma.candidateProfile.findUnique({
        where: { userId: candidateId },
        include: includeSpec,
      });
    }

    if (!profile) {
      return NextResponse.json(
        { message: "Profil kandidat tidak ditemukan." },
        { status: 404 }
      );
    }

    const entries = collectCandidateZipEntries({
      profileDocuments: profile.documents,
      applications: profile.applications,
    });

    if (entries.length === 0) {
      return NextResponse.json(
        {
          message:
            "Belum ada dokumen yang diunggah untuk kandidat ini (baik di profil maupun tahapan CV Screening hingga PKWT).",
        },
        { status: 404 }
      );
    }

    const candidateName = profile.user?.name || "Kandidat";
    const sanitizedName = sanitizeZipSegment(candidateName) || "Kandidat";
    const decryptedNik =
      (profile.nik ? decryptField(profile.nik) : null) || "NoNIK";
    const cleanNik = decryptedNik.replace(/[^a-zA-Z0-9]/g, "") || "NoNIK";
    const dateStr = new Date().toISOString().split("T")[0];
    const zipFileName = `Dokumen_Lengkap_${sanitizedName}_${cleanNik}_${dateStr}.zip`;

    const zip = new JSZip();
    const manifestLines: string[] = [
      "============================================================",
      "ARSIP LENGKAP DOKUMEN KANDIDAT (PROFIL & CV SCREENING - PKWT)",
      "============================================================",
      `Nama Kandidat : ${candidateName}`,
      `NIK           : ${decryptedNik}`,
      `Email         : ${profile.user?.email || "-"}`,
      `Waktu Ekspor  : ${new Date().toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })} WIB`,
      "============================================================",
      "DAFTAR BERKAS TERLAMPIR:",
    ];

    let validFilesCount = 0;
    const usedZipPaths = new Set<string>();

    for (const entry of entries) {
      const ext = getFileExtension(entry);
      const baseFileName = `${entry.prefix}_${entry.label}_${sanitizedName}`;
      let zipPath = `${entry.folder}/${baseFileName}${ext}`;
      let dupCounter = 2;
      while (usedZipPaths.has(zipPath.toLowerCase())) {
        zipPath = `${entry.folder}/${baseFileName}_${dupCounter}${ext}`;
        dupCounter++;
      }
      usedZipPaths.add(zipPath.toLowerCase());

      const fileBuffer = await resolveFileBuffer(entry);

      if (fileBuffer) {
        zip.file(zipPath, fileBuffer);
        validFilesCount++;
        manifestLines.push(
          `[OK] [${entry.stageLabel} | ${entry.uploadedBy}] ${zipPath} (${(fileBuffer.length / 1024).toFixed(1)} KB)`
        );
      } else {
        manifestLines.push(
          `[GAGAL] [${entry.stageLabel} | ${entry.uploadedBy}] ${zipPath} - Berkas tidak dapat ditemukan di penyimpanan.`
        );
      }
    }

    if (validFilesCount === 0) {
      return NextResponse.json(
        {
          message:
            "Semua berkas dokumen kandidat tidak dapat ditemukan di server penyimpanan.",
        },
        { status: 500 }
      );
    }

    zip.file("README_MANIFEST.txt", manifestLines.join("\n"));

    const zipBuffer = await zip.generateAsync({
      type: "nodebuffer",
      compression: "DEFLATE",
      compressionOptions: { level: 6 },
    });

    return new NextResponse(new Uint8Array(zipBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${zipFileName}"`,
        "Content-Length": zipBuffer.length.toString(),
      },
    });
  } catch (error: unknown) {
    console.error("Error generating candidate documents zip:", error);
    const errMessage = error instanceof Error ? error.message : String(error);
    return NextResponse.json(
      {
        message:
          "Terjadi kesalahan internal saat membuat arsip ZIP dokumen: " +
          errMessage,
      },
      { status: 500 }
    );
  }
}
