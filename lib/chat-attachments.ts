export interface ChatAttachment {
  name: string;
  url: string;
  objectKey: string;
  type: string;
  sizeBytes: number;
}

/**
 * 2 MB cap per chat attachment to protect Cloudflare R2 Free Tier (10 GB total storage)
 * shared with candidate profile documents, Offering Letters, MCU, and onboarding files.
 */
export const MAX_CHAT_ATTACHMENT_BYTES = 2 * 1024 * 1024; // 2 MB
export const MAX_CHAT_ATTACHMENT_LABEL = "2 MB";

export const CHAT_ATTACHMENT_ACCEPT =
  ".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.csv,.txt";

export const ALLOWED_CHAT_EXTENSIONS = new Set([
  "pdf",
  "jpg",
  "jpeg",
  "png",
  "webp",
  "doc",
  "docx",
  "xls",
  "xlsx",
  "ppt",
  "pptx",
  "csv",
  "txt",
]);

export const EXTENSION_TO_MIME: Record<string, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ppt: "application/vnd.ms-powerpoint",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  csv: "text/csv",
  txt: "text/plain",
};

export const ALLOWED_CHAT_MIME_TYPES = new Set<string>([
  ...Object.values(EXTENSION_TO_MIME),
  "image/jpg",
  "application/vnd.ms-office",
  "application/octet-stream",
]);

export function resolveChatMimeType(fileName: string, rawType?: string): string {
  const ext = fileName.split(".").pop()?.toLowerCase() || "";
  const normalizedRaw = (rawType || "").toLowerCase().trim();
  if (
    normalizedRaw &&
    normalizedRaw !== "application/octet-stream" &&
    ALLOWED_CHAT_MIME_TYPES.has(normalizedRaw)
  ) {
    return normalizedRaw;
  }
  return EXTENSION_TO_MIME[ext] || normalizedRaw || "application/octet-stream";
}

export function validateChatAttachmentMetadata(
  fileName: string,
  contentType: string,
  sizeBytes: number
):
  | { valid: true; extension: string; mimeType: string }
  | { valid: false; error: string } {
  if (!fileName || !fileName.trim()) {
    return { valid: false, error: "Nama file tidak valid." };
  }

  const ext = fileName.split(".").pop()?.toLowerCase() || "";
  if (!ALLOWED_CHAT_EXTENSIONS.has(ext)) {
    return {
      valid: false,
      error:
        "Format file tidak didukung. Gunakan PDF, JPG, PNG, WEBP, Word (DOC/DOCX), Excel (XLS/XLSX), PowerPoint (PPT/PPTX), CSV, atau TXT.",
    };
  }

  if (typeof sizeBytes !== "number" || sizeBytes <= 0) {
    return { valid: false, error: "File kosong atau tidak terbaca." };
  }

  if (sizeBytes > MAX_CHAT_ATTACHMENT_BYTES) {
    return {
      valid: false,
      error: `Ukuran file melebihi batas maksimal ${MAX_CHAT_ATTACHMENT_LABEL} (hemat kuota storage Cloudflare R2 10 GB).`,
    };
  }

  const mimeType = resolveChatMimeType(fileName, contentType);
  if (!ALLOWED_CHAT_MIME_TYPES.has(mimeType)) {
    return {
      valid: false,
      error: "Tipe file tidak diizinkan untuk lampiran chat.",
    };
  }

  return { valid: true, extension: ext, mimeType };
}

export function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function isImageAttachment(att: Pick<ChatAttachment, "name" | "type">): boolean {
  if (att.type?.toLowerCase().startsWith("image/")) return true;
  return /\.(jpg|jpeg|png|webp)$/i.test(att.name || "");
}
