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
import JSZip from "jszip";

const TYPE_MAPPING: Record<string, { prefix: string; label: string }> = {
  ktp: { prefix: "01", label: "KTP" },
  kk: { prefix: "02", label: "Kartu_Keluarga" },
  "kartu keluarga": { prefix: "02", label: "Kartu_Keluarga" },
  cv: { prefix: "03", label: "Curriculum_Vitae" },
  ijazah: { prefix: "04", label: "Ijazah_Terakhir" },
  photo: { prefix: "05", label: "Pas_Foto" },
  "pas foto": { prefix: "05", label: "Pas_Foto" },
  sertifikat: { prefix: "06", label: "Sertifikat" },
  "sertifikat bnsp": { prefix: "06", label: "Sertifikat_BNSP" },
  bnsp: { prefix: "06", label: "Sertifikat_BNSP" },
};

interface ZipDocEntry {
  prefix: string;
  label: string;
  category: "Profil" | "Tahapan Seleksi";
  originalName?: string | null;
  objectKey?: string | null;
  fileUrl?: string | null;
  base64?: string | null;
  mimeType?: string | null;
}

function sanitizeSegment(str: string): string {
  return str
    .replace(/[^a-zA-Z0-9_\-]/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "");
}

function extractKeyFromApiUrl(url?: string | null): string | null {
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

interface StageFileLike {
  name?: string;
  objectKey?: string;
  url?: string;
  fileUrl?: string;
  base64?: string;
  type?: string;
  mimeType?: string;
}

interface StageDataShape {
  offeringLetter?: {
    candidateResponse?: {
      signedFile?: StageFileLike | null;
    } | null;
  } | null;
  mcu?: {
    candidateProof?: {
      file?: StageFileLike | null;
    } | null;
  } | null;
  messages?: Array<{
    sender?: string;
    attachment?: StageFileLike | null;
  }>;
}

function parseStageData(raw: unknown): StageDataShape {
  if (!raw) return {};
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? (parsed as StageDataShape) : {};
    } catch {
      return {};
    }
  }
  return typeof raw === "object" ? (raw as StageDataShape) : {};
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
    entry.fileUrl && (entry.fileUrl.startsWith("http://") || entry.fileUrl.startsWith("https://"))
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

    const includeSpec = {
      documents: true,
      user: true,
      applications: {
        where: { deletedAt: null },
        include: {
          offeringLetter: true,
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

    const entries: ZipDocEntry[] = [];
    const seenKeys = new Set<string>();

    const pushEntryIfUnique = (entry: ZipDocEntry) => {
      const dedupKey =
        entry.objectKey ||
        extractKeyFromApiUrl(entry.fileUrl) ||
        extractKeyFromApiUrl(entry.base64) ||
        (entry.base64 ? `b64:${entry.base64.slice(0, 80)}:${entry.base64.length}` : null) ||
        entry.fileUrl;
      if (!dedupKey) return;
      if (seenKeys.has(dedupKey)) return;
      seenKeys.add(dedupKey);
      entries.push(entry);
    };

    // A. Dokumen Pokok dari Profil Kandidat
    const profileDocs = profile.documents || [];
    for (let i = 0; i < profileDocs.length; i++) {
      const doc = profileDocs[i];
      const docTypeLower = (doc.documentType || "").toLowerCase().trim();
      const typeInfo = TYPE_MAPPING[docTypeLower] || {
        prefix: String(i + 1).padStart(2, "0"),
        label: sanitizeSegment(doc.documentType || "Dokumen_Profil"),
      };
      pushEntryIfUnique({
        prefix: typeInfo.prefix,
        label: typeInfo.label,
        category: "Profil",
        objectKey: doc.objectKey,
        fileUrl: doc.fileUrl,
        mimeType: doc.mimeType,
      });
    }

    // B. Dokumen yang Diunggah Kandidat pada Tahapan Seleksi (Signed OL, Bukti MCU, Lampiran Chat)
    let stageDocSeq = 7;
    const nextPrefix = () => String(stageDocSeq++).padStart(2, "0");

    for (const app of profile.applications || []) {
      const sd = parseStageData(app.stageData);
      const jobSuffix = app.job?.noRegistrasi
        ? `_${sanitizeSegment(app.job.noRegistrasi)}`
        : "";
      const includeJobSuffix = (profile.applications?.length || 0) > 1;
      const suffix = includeJobSuffix ? jobSuffix : "";

      // 1. Signed Offering Letter (from stageData.offeringLetter.candidateResponse.signedFile)
      const signedOlFile = sd.offeringLetter?.candidateResponse?.signedFile;
      if (signedOlFile && typeof signedOlFile === "object") {
        pushEntryIfUnique({
          prefix: nextPrefix(),
          label: `Signed_Offering_Letter${suffix}`,
          category: "Tahapan Seleksi",
          originalName: signedOlFile.name,
          objectKey: signedOlFile.objectKey,
          fileUrl: signedOlFile.url || signedOlFile.fileUrl,
          base64: signedOlFile.base64,
          mimeType: signedOlFile.type,
        });
      }

      // 1b. Relational OfferingLetter signedDocumentKey fallback
      if (app.offeringLetter?.signedDocumentKey || app.offeringLetter?.signedDocumentUrl) {
        pushEntryIfUnique({
          prefix: nextPrefix(),
          label: `Signed_Offering_Letter${suffix}`,
          category: "Tahapan Seleksi",
          objectKey: app.offeringLetter.signedDocumentKey,
          fileUrl: app.offeringLetter.signedDocumentUrl,
          mimeType: "application/pdf",
        });
      }

      // 2. Bukti Kehadiran / Kwitansi MCU dari Kandidat
      const mcuProofFile = sd.mcu?.candidateProof?.file;
      if (mcuProofFile && typeof mcuProofFile === "object") {
        pushEntryIfUnique({
          prefix: nextPrefix(),
          label: `Bukti_MCU_Kandidat${suffix}`,
          category: "Tahapan Seleksi",
          originalName: mcuProofFile.name,
          objectKey: mcuProofFile.objectKey,
          fileUrl: mcuProofFile.url || mcuProofFile.fileUrl,
          base64: mcuProofFile.base64,
          mimeType: mcuProofFile.type,
        });
      }

      // 3. Lampiran file yang dikirim oleh kandidat di Chat
      if (Array.isArray(sd.messages)) {
        let chatAttIdx = 1;
        for (const msg of sd.messages) {
          if (msg?.sender === "CANDIDATE" && msg?.attachment && typeof msg.attachment === "object") {
            const att = msg.attachment;
            const cleanBase = att.name
              ? sanitizeSegment(att.name.replace(/\.[^.]+$/, "")).slice(0, 40)
              : `File_${chatAttIdx}`;
            pushEntryIfUnique({
              prefix: nextPrefix(),
              label: `Lampiran_Chat_${chatAttIdx}_${cleanBase}${suffix}`,
              category: "Tahapan Seleksi",
              originalName: att.name,
              objectKey: att.objectKey,
              fileUrl: att.url || att.fileUrl,
              base64: att.base64,
              mimeType: att.mimeType || att.type,
            });
            chatAttIdx++;
          }
        }
      }
    }

    if (entries.length === 0) {
      return NextResponse.json(
        {
          message:
            "Kandidat ini belum memiliki dokumen yang diunggah (baik di profil maupun di tahapan seleksi).",
        },
        { status: 404 }
      );
    }

    const candidateName = profile.user?.name || "Kandidat";
    const sanitizedName = sanitizeSegment(candidateName) || "Kandidat";
    const decryptedNik =
      (profile.nik ? decryptField(profile.nik) : null) || "NoNIK";
    const cleanNik = decryptedNik.replace(/[^a-zA-Z0-9]/g, "") || "NoNIK";
    const dateStr = new Date().toISOString().split("T")[0];
    const zipFileName = `Dokumen_${sanitizedName}_${cleanNik}_${dateStr}.zip`;

    const zip = new JSZip();
    const manifestLines: string[] = [
      "============================================================",
      "ARSIP LENGKAP DOKUMEN KANDIDAT",
      "============================================================",
      `Nama Kandidat : ${candidateName}`,
      `NIK           : ${decryptedNik}`,
      `Email         : ${profile.user?.email || "-"}`,
      `Waktu Ekspor  : ${new Date().toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })} WIB`,
      "============================================================",
      "DAFTAR BERKAS TERLAMPIR:",
    ];

    let validFilesCount = 0;
    const usedFileNames = new Set<string>();

    for (const entry of entries) {
      const ext = getFileExtension(entry);
      const baseFileName = `${entry.prefix}_${entry.label}_${sanitizedName}`;
      let fileName = `${baseFileName}${ext}`;
      let dupCounter = 2;
      while (usedFileNames.has(fileName.toLowerCase())) {
        fileName = `${baseFileName}_${dupCounter}${ext}`;
        dupCounter++;
      }
      usedFileNames.add(fileName.toLowerCase());

      const fileBuffer = await resolveFileBuffer(entry);

      if (fileBuffer) {
        zip.file(fileName, fileBuffer);
        validFilesCount++;
        manifestLines.push(
          `[OK] [${entry.category}] ${fileName} (${(fileBuffer.length / 1024).toFixed(1)} KB)`
        );
      } else {
        manifestLines.push(
          `[GAGAL] [${entry.category}] ${fileName} - Berkas tidak dapat ditemukan di penyimpanan.`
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
