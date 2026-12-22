"use client";

import React from "react";
import { FileText, FileSpreadsheet, Download, ExternalLink } from "lucide-react";
import {
  type ChatAttachment,
  formatFileSize,
  isImageAttachment,
} from "@/lib/chat-attachments";

interface ChatAttachmentCardProps {
  attachment: ChatAttachment;
  isSelf: boolean;
}

function getFileBadge(name: string) {
  const ext = (name.split(".").pop() || "").toLowerCase();
  if (ext === "pdf") {
    return { label: "PDF", badgeClass: "bg-red-100 text-red-700", Icon: FileText };
  }
  if (ext === "doc" || ext === "docx") {
    return { label: "WORD", badgeClass: "bg-blue-100 text-blue-700", Icon: FileText };
  }
  if (ext === "xls" || ext === "xlsx" || ext === "csv") {
    return {
      label: ext.toUpperCase(),
      badgeClass: "bg-emerald-100 text-emerald-700",
      Icon: FileSpreadsheet,
    };
  }
  if (ext === "ppt" || ext === "pptx") {
    return { label: "PPT", badgeClass: "bg-amber-100 text-amber-700", Icon: FileText };
  }
  return {
    label: (ext || "FILE").toUpperCase(),
    badgeClass: "bg-slate-100 text-slate-700",
    Icon: FileText,
  };
}

export default function ChatAttachmentCard({
  attachment,
  isSelf,
}: ChatAttachmentCardProps) {
  const viewUrl = attachment.objectKey
    ? `/api/file?key=${encodeURIComponent(attachment.objectKey)}`
    : attachment.url;
  const downloadUrl = viewUrl.includes("?")
    ? `${viewUrl}&download=1`
    : `${viewUrl}?download=1`;

  if (isImageAttachment(attachment)) {
    return (
      <div className="space-y-1.5">
        <a
          href={viewUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="block rounded-lg overflow-hidden border border-black/10 bg-black/5"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={viewUrl}
            alt={attachment.name}
            className="max-h-44 max-w-full object-contain mx-auto"
          />
        </a>
        <div className="flex items-center justify-between gap-2 text-[10px]">
          <span
            className={`truncate max-w-[160px] font-medium ${
              isSelf ? "text-white/90" : "text-slate-600"
            }`}
            title={attachment.name}
          >
            {attachment.name}
          </span>
          <a
            href={downloadUrl}
            download={attachment.name}
            target="_blank"
            rel="noopener noreferrer"
            className={`inline-flex items-center gap-1 font-bold shrink-0 hover:underline ${
              isSelf ? "text-white" : "text-primary"
            }`}
          >
            <Download className="w-3 h-3" />
            <span>Unduh</span>
          </a>
        </div>
      </div>
    );
  }

  const { label, badgeClass, Icon } = getFileBadge(attachment.name);
  const sizeLabel = formatFileSize(attachment.sizeBytes);

  return (
    <div
      className={`flex items-center gap-2.5 p-2 rounded-lg border ${
        isSelf
          ? "bg-white/15 border-white/25 text-white"
          : "bg-slate-50 border-slate-200 text-slate-800"
      }`}
    >
      <div
        className={`w-8 h-8 rounded-md flex items-center justify-center shrink-0 ${
          isSelf ? "bg-white/20 text-white" : badgeClass
        }`}
      >
        <Icon className="w-4 h-4" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-bold truncate" title={attachment.name}>
          {attachment.name}
        </p>
        <p
          className={`text-[10px] ${
            isSelf ? "text-white/75" : "text-slate-500"
          }`}
        >
          {label}
          {sizeLabel ? ` • ${sizeLabel}` : ""}
        </p>
      </div>
      <div className="flex items-center gap-1 shrink-0">
        <a
          href={viewUrl}
          target="_blank"
          rel="noopener noreferrer"
          title="Buka file"
          className={`p-1.5 rounded-md transition-colors ${
            isSelf
              ? "hover:bg-white/20 text-white"
              : "hover:bg-slate-200 text-slate-600"
          }`}
        >
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
        <a
          href={downloadUrl}
          download={attachment.name}
          target="_blank"
          rel="noopener noreferrer"
          title="Unduh file"
          className={`p-1.5 rounded-md transition-colors ${
            isSelf
              ? "hover:bg-white/20 text-white"
              : "hover:bg-slate-200 text-slate-600"
          }`}
        >
          <Download className="w-3.5 h-3.5" />
        </a>
      </div>
    </div>
  );
}
