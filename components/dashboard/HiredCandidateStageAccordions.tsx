"use client";

import React, { useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  CheckCircle,
  Calendar,
  Download,
  Eye,
  ShieldCheck,
  ExternalLink,
  AlertCircle,
} from "lucide-react";
import MultipleDocumentStoreWidget, { StoredDocument } from "./MultipleDocumentStoreWidget";
import {
  buildStageCompletionDateMap,
  evaluateStageSla,
  type HistoryLikeItem,
  type TimelineStageItem,
} from "@/lib/stage-sla";

interface StageFileItem {
  name?: string;
  base64?: string;
  fileUrl?: string;
  url?: string;
  objectKey?: string;
  type?: string;
}

interface TestSkillProofItem {
  title?: string;
  file?: StageFileItem | null;
}

interface ApplicationOfferingContext {
  offeringLetter?: {
    candidateResponse?: {
      status?: string;
      signedAt?: string;
      note?: string;
      signedFile?: StageFileItem | null;
    } | null;
  } | null;
  mcu?: {
    candidateProof?: {
      uploadedAt?: string;
      notes?: string;
      file?: StageFileItem | null;
    } | null;
  } | null;
}

interface HiredCandidateStageAccordionsProps {
  mode?: "hired" | "progress";
  maxVisibleStage?: number;
  currentStageLabel?: string;
  application?: ApplicationOfferingContext | null;
  jobTimeline?: TimelineStageItem[];
  history?: HistoryLikeItem[];
  currentStageId?: string;
  requiresBnsp?: boolean;
  requiresSkillTest?: boolean;
  // Stage 1: BNSP
  bnspData: {
    skema?: string;
    certNumber?: string;
    issueDate?: string;
    expiryDate?: string;
    isApproved?: boolean;
    file?: StageFileItem | null;
  };
  // Stage 2: HR Interview
  hrInterviewData: {
    result?: string;
    date?: string;
    feedback?: string;
    file?: StageFileItem | null;
    resultFile?: StageFileItem | null;
  };
  // Stage 3: Psikotes
  psikotesData: {
    result?: string;
    date?: string;
    file?: StageFileItem | null;
  };
  // Stage 4: Test Skill
  testSkillData: {
    date?: string;
    videoLink?: string;
    proofs?: TestSkillProofItem[];
    resultFile?: StageFileItem | null;
  };
  // Stage 5: User Interview
  userInterviewData: {
    result?: string;
    date?: string;
    feedback?: string;
    file?: StageFileItem | null;
  };
  // Stage 6: Offering Letter
  offeringData: {
    date?: string;
    file?: StageFileItem | null;
  };
  // Stage 7: MCU
  mcuData: {
    date?: string;
    pengantarFile?: StageFileItem | null;
    hasilFile?: StageFileItem | null;
    followUpFile?: StageFileItem | null;
  };
  // Stages 8 & 9 Schedule Info
  trainingData?: {
    date?: string;
    history?: {
      originalDate: string;
      revisedDate: string;
      status: string;
      reason: string;
    }[];
  };
  onTrainingDateSave?: (newDate: string) => void;
  inductionData?: {
    date?: string;
    history?: {
      originalDate: string;
      revisedDate: string;
      status: string;
      reason: string;
    }[];
  };
  onInductionDateSave?: (newDate: string) => void;
  // Stages 8, 9, 10 Document Stores
  trainingDocs?: StoredDocument[];
  onTrainingDocsChange?: (docs: StoredDocument[]) => void;
  inductionDocs?: StoredDocument[];
  onInductionDocsChange?: (docs: StoredDocument[]) => void;
  pkwtDocs?: StoredDocument[];
  onPkwtDocsChange?: (docs: StoredDocument[]) => void;
  onPreviewFile: (file: { name: string; url?: string; base64?: string; fileUrl?: string; type?: string }) => void;
}

export default function HiredCandidateStageAccordions({
  mode = "hired",
  maxVisibleStage,
  currentStageLabel,
  application,
  jobTimeline = [],
  history = [],
  currentStageId,
  requiresBnsp = false,
  requiresSkillTest = true,
  bnspData,
  hrInterviewData,
  psikotesData,
  testSkillData,
  userInterviewData,
  offeringData,
  mcuData,
  trainingData,
  onTrainingDateSave,
  inductionData,
  onInductionDateSave,
  trainingDocs = [],
  onTrainingDocsChange,
  inductionDocs = [],
  onInductionDocsChange,
  pkwtDocs = [],
  onPkwtDocsChange,
  onPreviewFile,
}: HiredCandidateStageAccordionsProps) {
  const isProgressMode = mode === "progress";
  const hasTestSkillData = Boolean(
    testSkillData?.date ||
      testSkillData?.videoLink ||
      testSkillData?.resultFile ||
      (testSkillData?.proofs && testSkillData.proofs.some((p) => p?.file || p?.title)),
  );
  const showSkillTestStage = requiresSkillTest || hasTestSkillData;
  const effectiveMaxStage = isProgressMode ? (maxVisibleStage ?? 0) : 10;

  const isStageVisible = (stageNum: number) => {
    if (stageNum > effectiveMaxStage) return false;
    if (stageNum === 4 && !showSkillTestStage) return false;
    return true;
  };

  const visibleStageNumbers = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].filter(isStageVisible);
  const getDisplayNumber = (stageNum: number) => {
    const idx = visibleStageNumbers.indexOf(stageNum);
    return idx === -1 ? stageNum : idx + 1;
  };

  const stageCompletionMap = buildStageCompletionDateMap(history);
  const getStageSlaBadge = (stageKey: string) => {
    const sla = evaluateStageSla({
      stageId: stageKey,
      timeline: jobTimeline,
      isCurrent: currentStageId === stageKey,
      completedAt: stageCompletionMap[stageKey] || null,
    });
    if (!sla.isOverdue) return null;
    return (
      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-red-50 text-red-700 border border-red-200 flex items-center gap-1">
        <AlertCircle className="w-3 h-3" /> Overdue
        {sla.overdueDays > 0 ? ` H+${sla.overdueDays}` : ""}
      </span>
    );
  };

  const [draftTrainingDate, setDraftTrainingDate] = useState<string | null>(null);
  const [draftInductionDate, setDraftInductionDate] = useState<string | null>(null);

  const editTrainingDate = draftTrainingDate ?? (trainingData?.date || "");
  const editInductionDate = draftInductionDate ?? (inductionData?.date || "");

  // Determine which accordion should be open by default
  const [openStages, setOpenStages] = useState<Record<string, boolean>>(() => {
    if (isProgressMode) {
      return {
        stage_1: false,
        stage_2: false,
        stage_3: false,
        stage_4: false,
        stage_5: false,
        stage_6: false,
        stage_7: false,
        stage_8: false,
        stage_9: false,
        stage_10: false,
      };
    }
    return {
      stage_1: false,
      stage_2: false,
      stage_3: false,
      stage_4: false,
      stage_5: false,
      stage_6: false,
      stage_7: false,
      stage_8: currentStageId === "stage_8",
      stage_9: currentStageId === "stage_9",
      stage_10: true, // PKWT open by default as Hired stage
    };
  });

  if (visibleStageNumbers.length === 0) {
    return null;
  }

  const toggleStage = (stageKey: string) => {
    setOpenStages(prev => ({
      ...prev,
      [stageKey]: !prev[stageKey]
    }));
  };

  const handleExpandAll = () => {
    setOpenStages({
      stage_1: true,
      stage_2: true,
      stage_3: true,
      stage_4: true,
      stage_5: true,
      stage_6: true,
      stage_7: true,
      stage_8: true,
      stage_9: true,
      stage_10: true,
    });
  };

  const handleCollapseAll = () => {
    setOpenStages({
      stage_1: false,
      stage_2: false,
      stage_3: false,
      stage_4: false,
      stage_5: false,
      stage_6: false,
      stage_7: false,
      stage_8: false,
      stage_9: false,
      stage_10: false,
    });
  };

  const renderFileActionButtons = (file: StageFileItem | null | undefined, label: string) => {
    if (!file) return <span className="text-xs text-slate-400 italic">Tidak ada berkas</span>;
    const fileSrc =
      file.base64 ||
      file.fileUrl ||
      file.url ||
      (file.objectKey ? `/api/file?key=${encodeURIComponent(file.objectKey)}` : undefined);
    return (
      <div className="flex items-center gap-2 mt-1">
        <button
          type="button"
          onClick={() =>
            onPreviewFile({
              name: file.name || label,
              url: fileSrc,
              base64: file.base64 || fileSrc,
              fileUrl: fileSrc,
              type: file.type,
            })
          }
          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 text-blue-700 hover:bg-blue-100 rounded-lg text-xs font-semibold transition-colors border border-blue-200 cursor-pointer"
        >
          <Eye className="w-3.5 h-3.5" /> Preview {label}
        </button>
        {fileSrc && (
          <a
            href={fileSrc}
            download={file.name || label}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-slate-100 text-slate-700 hover:bg-slate-200 rounded-lg text-xs font-semibold transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
          </a>
        )}
      </div>
    );
  };

  const candidateOfferingResponse = application?.offeringLetter?.candidateResponse;
  const candidateSignedOfferingFile = candidateOfferingResponse?.signedFile || null;
  const effectiveOfferingFile = candidateSignedOfferingFile || offeringData.file || null;
  const effectiveOfferingDate =
    offeringData.date ||
    (candidateOfferingResponse?.signedAt
      ? new Date(candidateOfferingResponse.signedAt).toLocaleDateString("id-ID", {
          day: "2-digit",
          month: "long",
          year: "numeric",
        })
      : "");

  return (
    <div className="space-y-4">
      {/* Top Banner & Accordion Controls */}
      <div className="bg-gradient-to-r from-emerald-50 via-teal-50 to-blue-50 border border-emerald-200/80 rounded-2xl p-5 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-sm shrink-0">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base font-bold text-slate-900">
                  {isProgressMode
                    ? "Track Record Tahapan Rekrutmen"
                    : "Rekapitulasi Seluruh Tahapan Rekrutmen"}
                </h3>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wide bg-emerald-100 text-emerald-800 border border-emerald-300">
                  {isProgressMode
                    ? `${visibleStageNumbers.length} Tahap Selesai`
                    : "Hired Employee"}
                </span>
              </div>
              <p className="text-xs text-slate-600 mt-0.5">
                {isProgressMode ? (
                  <>
                    Kandidat saat ini berada di tahap{" "}
                    <strong>{currentStageLabel || currentStageId || "Seleksi"}</strong>. Seluruh riwayat hasil &amp; berkas tahapan sebelumnya tersimpan di bawah ini.
                  </>
                ) : (
                  <>
                    Kandidat dinyatakan <strong>HIRED</strong> pada Stage PKWT. Seluruh riwayat data tahapan seleksi (stage 1–9) tersimpan permanen beserta rekap dokumentasi onboarding.
                  </>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleExpandAll}
              className="px-3 py-1.5 text-xs font-bold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl transition-all shadow-xs cursor-pointer"
            >
              Buka Semua
            </button>
            <button
              type="button"
              onClick={handleCollapseAll}
              className="px-3 py-1.5 text-xs font-bold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl transition-all shadow-xs cursor-pointer"
            >
              Tutup Semua
            </button>
          </div>
        </div>
      </div>

      {/* Accordion 1: CV Screening & BNSP */}
      {isStageVisible(1) && (
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden transition-all">
        <button
          type="button"
          onClick={() => toggleStage("stage_1")}
          className="w-full p-4 flex items-center justify-between bg-white hover:bg-slate-50/80 transition-colors text-left"
        >
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold text-xs shrink-0">
              {getDisplayNumber(1)}
            </div>
            <div>
              <h4 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                {requiresBnsp
                  ? "CV Screening & Validasi Sertifikat BNSP"
                  : "CV Screening & Verifikasi Administrasi"}
              </h4>
              <p className="text-[11px] text-slate-500">Tahap Administrasi & Kelayakan Dokumen</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {getStageSlaBadge("stage_1")}
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
              <CheckCircle className="w-3 h-3" /> Approved
            </span>
            {openStages.stage_1 ? <ChevronUp className="w-5 h-5 text-slate-400" /> : <ChevronDown className="w-5 h-5 text-slate-400" />}
          </div>
        </button>

        {openStages.stage_1 && (
          <div className="p-5 border-t border-slate-100 bg-slate-50/40 text-xs">
            {!requiresBnsp && !bnspData.certNumber && !bnspData.skema && !bnspData.file ? (
              <p className="text-slate-600">
                Sertifikasi BNSP tidak diwajibkan untuk lowongan ini. Kandidat telah lulus tahap <strong>CV Screening &amp; Administrasi</strong>.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <p className="font-bold text-slate-500 uppercase tracking-wider text-[10px]">Skema Sertifikasi</p>
                  <p className="font-semibold text-slate-900 mt-0.5">{bnspData.skema || "-"}</p>
                </div>
                <div>
                  <p className="font-bold text-slate-500 uppercase tracking-wider text-[10px]">Nomor Sertifikat</p>
                  <p className="font-semibold font-mono text-slate-900 mt-0.5">{bnspData.certNumber || "-"}</p>
                </div>
                <div>
                  <p className="font-bold text-slate-500 uppercase tracking-wider text-[10px]">Masa Berlaku</p>
                  <p className="font-semibold text-slate-900 mt-0.5">
                    {bnspData.issueDate || "-"} s/d {bnspData.expiryDate || "-"}
                  </p>
                </div>
                <div>
                  <p className="font-bold text-slate-500 uppercase tracking-wider text-[10px]">Berkas Bukti Validasi BNSP</p>
                  {renderFileActionButtons(bnspData.file, "Bukti BNSP")}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
      )}

      {/* Accordion 2: HR Interview */}
      {isStageVisible(2) && (
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden transition-all">
        <button
          type="button"
          onClick={() => toggleStage("stage_2")}
          className="w-full p-4 flex items-center justify-between bg-white hover:bg-slate-50/80 transition-colors text-left"
        >
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold text-xs shrink-0">
              {getDisplayNumber(2)}
            </div>
            <div>
              <h4 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                HR Interview
              </h4>
              <p className="text-[11px] text-slate-500">Wawancara Kompetensi & Budaya</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {getStageSlaBadge("stage_2")}
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
              <CheckCircle className="w-3 h-3" /> {hrInterviewData.result || "Lulus"}
            </span>
            {openStages.stage_2 ? <ChevronUp className="w-5 h-5 text-slate-400" /> : <ChevronDown className="w-5 h-5 text-slate-400" />}
          </div>
        </button>

        {openStages.stage_2 && (
          <div className="p-5 border-t border-slate-100 bg-slate-50/40 space-y-4 text-xs">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <p className="font-bold text-slate-500 uppercase tracking-wider text-[10px]">Hasil Keputusan HR</p>
                <p className="font-semibold text-slate-900 mt-0.5">{hrInterviewData.result || "-"}</p>
              </div>
              <div>
                <p className="font-bold text-slate-500 uppercase tracking-wider text-[10px]">Tanggal Wawancara</p>
                <p className="font-semibold text-slate-900 mt-0.5">{hrInterviewData.date || "-"}</p>
              </div>
            </div>
            <div>
              <p className="font-bold text-slate-500 uppercase tracking-wider text-[10px]">Feedback & Catatan HR</p>
              <p className="text-slate-800 bg-white p-3 rounded-xl border border-slate-200 mt-1 whitespace-pre-wrap">
                {hrInterviewData.feedback || "Tidak ada catatan."}
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              <div>
                <p className="font-bold text-slate-500 uppercase tracking-wider text-[10px]">Bukti Wawancara</p>
                {renderFileActionButtons(hrInterviewData.file, "Bukti Wawancara HR")}
              </div>
              <div>
                <p className="font-bold text-slate-500 uppercase tracking-wider text-[10px]">Form Hasil Wawancara</p>
                {renderFileActionButtons(hrInterviewData.resultFile, "Hasil Penilaian HR")}
              </div>
            </div>
          </div>
        )}
      </div>
      )}

      {/* Accordion 3: Psikotes */}
      {isStageVisible(3) && (
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden transition-all">
        <button
          type="button"
          onClick={() => toggleStage("stage_3")}
          className="w-full p-4 flex items-center justify-between bg-white hover:bg-slate-50/80 transition-colors text-left"
        >
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold text-xs shrink-0">
              {getDisplayNumber(3)}
            </div>
            <div>
              <h4 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                Psikotes
              </h4>
              <p className="text-[11px] text-slate-500">Evaluasi Psikologis & Kepribadian</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {getStageSlaBadge("stage_3")}
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
              <CheckCircle className="w-3 h-3" /> {psikotesData.result || "Disarankan"}
            </span>
            {openStages.stage_3 ? <ChevronUp className="w-5 h-5 text-slate-400" /> : <ChevronDown className="w-5 h-5 text-slate-400" />}
          </div>
        </button>

        {openStages.stage_3 && (
          <div className="p-5 border-t border-slate-100 bg-slate-50/40 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div>
              <p className="font-bold text-slate-500 uppercase tracking-wider text-[10px]">Hasil Psikotes</p>
              <p className="font-semibold text-slate-900 mt-0.5">{psikotesData.result || "-"}</p>
            </div>
            <div>
              <p className="font-bold text-slate-500 uppercase tracking-wider text-[10px]">Tanggal Tes</p>
              <p className="font-semibold text-slate-900 mt-0.5">{psikotesData.date || "-"}</p>
            </div>
            <div>
              <p className="font-bold text-slate-500 uppercase tracking-wider text-[10px]">Laporan Berkas Psikotes</p>
              {renderFileActionButtons(psikotesData.file, "Hasil Psikotes")}
            </div>
          </div>
        )}
      </div>
      )}

      {/* Accordion 4: Technical Test */}
      {isStageVisible(4) && (
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden transition-all">
        <button
          type="button"
          onClick={() => toggleStage("stage_4")}
          className="w-full p-4 flex items-center justify-between bg-white hover:bg-slate-50/80 transition-colors text-left"
        >
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold text-xs shrink-0">
              {getDisplayNumber(4)}
            </div>
            <div>
              <h4 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                Technical / Skill Test
              </h4>
              <p className="text-[11px] text-slate-500">Uji Keahlian & Praktik Lapangan</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {getStageSlaBadge("stage_4")}
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
              <CheckCircle className="w-3 h-3" /> Lulus
            </span>
            {openStages.stage_4 ? <ChevronUp className="w-5 h-5 text-slate-400" /> : <ChevronDown className="w-5 h-5 text-slate-400" />}
          </div>
        </button>

        {openStages.stage_4 && (
          <div className="p-5 border-t border-slate-100 bg-slate-50/40 space-y-4 text-xs">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <p className="font-bold text-slate-500 uppercase tracking-wider text-[10px]">Tanggal Ujian Praktik</p>
                <p className="font-semibold text-slate-900 mt-0.5">{testSkillData.date || "-"}</p>
              </div>
              <div>
                <p className="font-bold text-slate-500 uppercase tracking-wider text-[10px]">Link Rekaman Video Praktik</p>
                {testSkillData.videoLink ? (
                  <a
                    href={testSkillData.videoLink}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-primary hover:underline font-semibold mt-0.5"
                  >
                    Buka Video <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                ) : (
                  <p className="text-slate-400 mt-0.5">-</p>
                )}
              </div>
            </div>
            <div>
              <p className="font-bold text-slate-500 uppercase tracking-wider text-[10px] mb-1.5">Lembar Penilaian & Bukti Praktik</p>
              <div className="flex flex-wrap gap-2">
                {renderFileActionButtons(testSkillData.resultFile, "Lembar Penilaian Skill")}
                {testSkillData.proofs?.map((p, pIdx) => (
                  <React.Fragment key={pIdx}>
                    {renderFileActionButtons(p.file, p.title || `Bukti ${pIdx + 1}`)}
                  </React.Fragment>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
      )}

      {/* Accordion 5: User Interview */}
      {isStageVisible(5) && (
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden transition-all">
        <button
          type="button"
          onClick={() => toggleStage("stage_5")}
          className="w-full p-4 flex items-center justify-between bg-white hover:bg-slate-50/80 transition-colors text-left"
        >
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold text-xs shrink-0">
              {getDisplayNumber(5)}
            </div>
            <div>
              <h4 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                Interview User
              </h4>
              <p className="text-[11px] text-slate-500">Wawancara dengan User / Departemen Terkait</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {getStageSlaBadge("stage_5")}
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
              <CheckCircle className="w-3 h-3" /> {userInterviewData.result || "Lulus"}
            </span>
            {openStages.stage_5 ? <ChevronUp className="w-5 h-5 text-slate-400" /> : <ChevronDown className="w-5 h-5 text-slate-400" />}
          </div>
        </button>

        {openStages.stage_5 && (
          <div className="p-5 border-t border-slate-100 bg-slate-50/40 space-y-4 text-xs">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <p className="font-bold text-slate-500 uppercase tracking-wider text-[10px]">Hasil Rekomendasi User</p>
                <p className="font-semibold text-slate-900 mt-0.5">{userInterviewData.result || "-"}</p>
              </div>
              <div>
                <p className="font-bold text-slate-500 uppercase tracking-wider text-[10px]">Tanggal Wawancara</p>
                <p className="font-semibold text-slate-900 mt-0.5">{userInterviewData.date || "-"}</p>
              </div>
            </div>
            <div>
              <p className="font-bold text-slate-500 uppercase tracking-wider text-[10px]">Feedback & Catatan Teknis User</p>
              <p className="text-slate-800 bg-white p-3 rounded-xl border border-slate-200 mt-1 whitespace-pre-wrap">
                {userInterviewData.feedback || "Tidak ada catatan."}
              </p>
            </div>
            <div>
              <p className="font-bold text-slate-500 uppercase tracking-wider text-[10px]">Bukti Wawancara User</p>
              {renderFileActionButtons(userInterviewData.file, "Bukti Wawancara User")}
            </div>
          </div>
        )}
      </div>
      )}

      {/* Accordion 6: Offering Letter */}
      {isStageVisible(6) && (
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden transition-all">
        <button
          type="button"
          onClick={() => toggleStage("stage_6")}
          className="w-full p-4 flex items-center justify-between bg-white hover:bg-slate-50/80 transition-colors text-left"
        >
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold text-xs shrink-0">
              {getDisplayNumber(6)}
            </div>
            <div>
              <h4 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                Offering Letter
              </h4>
              <p className="text-[11px] text-slate-500">Penawaran Kontrak & Kompensasi</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {getStageSlaBadge("stage_6")}
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
              <CheckCircle className="w-3 h-3" /> Signed & Accepted
            </span>
            {openStages.stage_6 ? <ChevronUp className="w-5 h-5 text-slate-400" /> : <ChevronDown className="w-5 h-5 text-slate-400" />}
          </div>
        </button>

        {openStages.stage_6 && (
          <div className="p-5 border-t border-slate-100 bg-slate-50/40 space-y-4 text-xs">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <p className="font-bold text-slate-500 uppercase tracking-wider text-[10px]">Tanggal Penandatanganan Offering</p>
                <p className="font-semibold text-slate-900 mt-0.5">{effectiveOfferingDate || "-"}</p>
              </div>
              <div>
                <p className="font-bold text-slate-500 uppercase tracking-wider text-[10px]">
                  {candidateSignedOfferingFile
                    ? "Berkas Signed OL (Kandidat)"
                    : "Berkas Offering Letter"}
                </p>
                {renderFileActionButtons(effectiveOfferingFile, "Offering Letter Signed")}
              </div>
            </div>
            {candidateOfferingResponse?.note && (
              <div>
                <p className="font-bold text-slate-500 uppercase tracking-wider text-[10px]">Catatan Kandidat</p>
                <p className="text-slate-800 bg-white p-3 rounded-xl border border-slate-200 mt-1 whitespace-pre-wrap">
                  {candidateOfferingResponse.note}
                </p>
              </div>
            )}
          </div>
        )}
      </div>
      )}

      {/* Accordion 7: Medical Check-Up (MCU) */}
      {isStageVisible(7) && (
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden transition-all">
        <button
          type="button"
          onClick={() => toggleStage("stage_7")}
          className="w-full p-4 flex items-center justify-between bg-white hover:bg-slate-50/80 transition-colors text-left"
        >
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold text-xs shrink-0">
              {getDisplayNumber(7)}
            </div>
            <div>
              <h4 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                Medical Check-Up (MCU)
              </h4>
              <p className="text-[11px] text-slate-500">Pemeriksaan Kesehatan Fisik & Laboratorium</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {getStageSlaBadge("stage_7")}
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
              <CheckCircle className="w-3 h-3" /> FIT TO WORK
            </span>
            {openStages.stage_7 ? <ChevronUp className="w-5 h-5 text-slate-400" /> : <ChevronDown className="w-5 h-5 text-slate-400" />}
          </div>
        </button>

        {openStages.stage_7 && (
          <div className="p-5 border-t border-slate-100 bg-white space-y-4 text-xs">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <p className="font-bold text-slate-500 uppercase tracking-wider text-[10px]">Tanggal Pelaksanaan MCU</p>
                <p className="font-semibold text-slate-900 mt-0.5">{mcuData.date || "-"}</p>
              </div>
              <div>
                <p className="font-bold text-slate-500 uppercase tracking-wider text-[10px]">Hasil Pemeriksaan MCU</p>
                <p className="font-bold text-emerald-600 text-sm mt-0.5">FIT TO WORK (Lolos MCU)</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
              <div>
                <p className="font-bold text-slate-500 uppercase tracking-wider text-[10px]">Surat Pengantar MCU</p>
                {renderFileActionButtons(mcuData.pengantarFile, "Surat Pengantar")}
              </div>
              <div>
                <p className="font-bold text-slate-500 uppercase tracking-wider text-[10px]">Hasil Lab MCU</p>
                {renderFileActionButtons(
                  application?.mcu?.candidateProof?.file || mcuData.hasilFile,
                  "Hasil MCU",
                )}
              </div>
              <div>
                <p className="font-bold text-slate-500 uppercase tracking-wider text-[10px]">Follow-Up MCU (Jika Ada)</p>
                {renderFileActionButtons(mcuData.followUpFile, "Follow-Up MCU")}
              </div>
            </div>
          </div>
        )}
      </div>
      )}

      {/* Accordion 8: Training (Post-MCU Recap Store) */}
      {isStageVisible(8) && (
      <div className={`bg-white rounded-2xl border shadow-xs overflow-hidden transition-all ${currentStageId === "stage_8" ? "border-primary ring-2 ring-primary/20" : "border-slate-200"}`}>
        <button
          type="button"
          onClick={() => toggleStage("stage_8")}
          className="w-full p-4 flex items-center justify-between bg-white hover:bg-slate-50/80 transition-colors text-left"
        >
          <div className="flex items-center gap-3">
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs shrink-0 ${currentStageId === "stage_8" ? "bg-primary text-white" : isProgressMode ? "bg-emerald-100 text-emerald-700" : "bg-blue-100 text-blue-700"}`}>
              {getDisplayNumber(8)}
            </div>
            <div>
              <h4 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                Training
                {currentStageId === "stage_8" && (
                  <span className="px-2 py-0.5 bg-primary/10 text-primary border border-primary/20 text-[10px] font-bold rounded-md uppercase">
                    Stage Aktif
                  </span>
                )}
              </h4>
              <p className="text-[11px] text-slate-500">Rekapitulasi Dokumen Pelatihan & Sertifikasi Teknis</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {getStageSlaBadge("stage_8")}
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-blue-50 text-blue-700 border border-blue-200">
              {trainingDocs.length} Dokumen Tersimpan
            </span>
            {openStages.stage_8 ? <ChevronUp className="w-5 h-5 text-slate-400" /> : <ChevronDown className="w-5 h-5 text-slate-400" />}
          </div>
        </button>

        {openStages.stage_8 && (
          <div className="p-5 border-t border-slate-100 bg-white space-y-5">
            {/* Tanggal Pelaksanaan Training */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div className="flex-1">
                  <p className="font-bold text-slate-600 uppercase tracking-wider text-[10px] flex items-center gap-1.5 mb-1.5">
                    <Calendar className="w-3.5 h-3.5 text-primary" /> Tanggal Pelaksanaan Training
                  </p>
                  {onTrainingDateSave && !isProgressMode ? (
                    <div className="flex items-center gap-2">
                      <input
                        type="date"
                        value={editTrainingDate}
                        onChange={(e) => setDraftTrainingDate(e.target.value)}
                        className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          onTrainingDateSave(editTrainingDate);
                          setDraftTrainingDate(null);
                        }}
                        disabled={!editTrainingDate || editTrainingDate === (trainingData?.date || "")}
                        className="px-3.5 py-2 bg-primary hover:bg-primary-container text-white text-xs font-bold rounded-xl transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        Simpan Tanggal
                      </button>
                    </div>
                  ) : (
                    <p className="font-semibold text-slate-900 text-xs">{trainingData?.date || "-"}</p>
                  )}
                </div>
                {trainingData?.date && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold">
                    <CheckCircle className="w-3.5 h-3.5" /> Terjadwal: {trainingData.date}
                  </span>
                )}
              </div>

              {trainingData?.history && trainingData.history.length > 0 && (
                <div className="border border-slate-200 rounded-xl overflow-hidden bg-white">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-100/80 text-[10px] uppercase font-bold text-slate-500">
                      <tr>
                        <th className="px-3 py-2">Original Date</th>
                        <th className="px-3 py-2">Revised Date</th>
                        <th className="px-3 py-2">Status</th>
                        <th className="px-3 py-2">Alasan</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {trainingData.history.map((item, idx) => (
                        <tr key={idx}>
                          <td className="px-3 py-2 font-medium text-slate-800">{item.originalDate}</td>
                          <td className="px-3 py-2 text-slate-700">{item.revisedDate}</td>
                          <td className="px-3 py-2">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${item.status === "Scheduled" ? "bg-blue-50 text-blue-700" : "bg-amber-50 text-amber-700"}`}>
                              {item.status}
                            </span>
                          </td>
                          <td className="px-3 py-2 text-slate-500">{item.reason}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <MultipleDocumentStoreWidget
              stageNumber={8}
              stageName="Training"
              documents={trainingDocs}
              onDocumentsChange={onTrainingDocsChange || (() => {})}
              onPreviewFile={onPreviewFile}
              readOnly={isProgressMode || !onTrainingDocsChange}
            />
          </div>
        )}
      </div>
      )}

      {/* Accordion 9: Induction (Post-MCU Recap Store) */}
      {isStageVisible(9) && (
      <div className={`bg-white rounded-2xl border shadow-xs overflow-hidden transition-all ${currentStageId === "stage_9" ? "border-primary ring-2 ring-primary/20" : "border-slate-200"}`}>
        <button
          type="button"
          onClick={() => toggleStage("stage_9")}
          className="w-full p-4 flex items-center justify-between bg-white hover:bg-slate-50/80 transition-colors text-left"
        >
          <div className="flex items-center gap-3">
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs shrink-0 ${currentStageId === "stage_9" ? "bg-primary text-white" : isProgressMode ? "bg-emerald-100 text-emerald-700" : "bg-blue-100 text-blue-700"}`}>
              {getDisplayNumber(9)}
            </div>
            <div>
              <h4 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                Induction
                {currentStageId === "stage_9" && (
                  <span className="px-2 py-0.5 bg-primary/10 text-primary border border-primary/20 text-[10px] font-bold rounded-md uppercase">
                    Stage Aktif
                  </span>
                )}
              </h4>
              <p className="text-[11px] text-slate-500">Rekapitulasi Dokumen Induksi K3 & Orientasi Perusahaan</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {getStageSlaBadge("stage_9")}
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-blue-50 text-blue-700 border border-blue-200">
              {inductionDocs.length} Dokumen Tersimpan
            </span>
            {openStages.stage_9 ? <ChevronUp className="w-5 h-5 text-slate-400" /> : <ChevronDown className="w-5 h-5 text-slate-400" />}
          </div>
        </button>

        {openStages.stage_9 && (
          <div className="p-5 border-t border-slate-100 bg-white space-y-5">
            {/* Tanggal Pelaksanaan Induksi */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div className="flex-1">
                  <p className="font-bold text-slate-600 uppercase tracking-wider text-[10px] flex items-center gap-1.5 mb-1.5">
                    <Calendar className="w-3.5 h-3.5 text-primary" /> Tanggal Pelaksanaan Induksi
                  </p>
                  {onInductionDateSave && !isProgressMode ? (
                    <div className="flex items-center gap-2">
                      <input
                        type="date"
                        value={editInductionDate}
                        onChange={(e) => setDraftInductionDate(e.target.value)}
                        className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          onInductionDateSave(editInductionDate);
                          setDraftInductionDate(null);
                        }}
                        disabled={!editInductionDate || editInductionDate === (inductionData?.date || "")}
                        className="px-3.5 py-2 bg-primary hover:bg-primary-container text-white text-xs font-bold rounded-xl transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        Simpan Tanggal
                      </button>
                    </div>
                  ) : (
                    <p className="font-semibold text-slate-900 text-xs">{inductionData?.date || "-"}</p>
                  )}
                </div>
                {inductionData?.date && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold">
                    <CheckCircle className="w-3.5 h-3.5" /> Terjadwal: {inductionData.date}
                  </span>
                )}
              </div>

              {inductionData?.history && inductionData.history.length > 0 && (
                <div className="border border-slate-200 rounded-xl overflow-hidden bg-white">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-100/80 text-[10px] uppercase font-bold text-slate-500">
                      <tr>
                        <th className="px-3 py-2">Original Date</th>
                        <th className="px-3 py-2">Revised Date</th>
                        <th className="px-3 py-2">Status</th>
                        <th className="px-3 py-2">Alasan</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {inductionData.history.map((item, idx) => (
                        <tr key={idx}>
                          <td className="px-3 py-2 font-medium text-slate-800">{item.originalDate}</td>
                          <td className="px-3 py-2 text-slate-700">{item.revisedDate}</td>
                          <td className="px-3 py-2">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${item.status === "Scheduled" ? "bg-blue-50 text-blue-700" : "bg-amber-50 text-amber-700"}`}>
                              {item.status}
                            </span>
                          </td>
                          <td className="px-3 py-2 text-slate-500">{item.reason}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <MultipleDocumentStoreWidget
              stageNumber={9}
              stageName="Induction"
              documents={inductionDocs}
              onDocumentsChange={onInductionDocsChange || (() => {})}
              onPreviewFile={onPreviewFile}
              readOnly={isProgressMode || !onInductionDocsChange}
            />
          </div>
        )}
      </div>
      )}

      {/* Accordion 10: PKWT - THE HIRED GATE */}
      {isStageVisible(10) && (
      <div className="bg-white rounded-2xl border-2 border-emerald-300 shadow-sm overflow-hidden transition-all">
        <button
          type="button"
          onClick={() => toggleStage("stage_10")}
          className="w-full p-4 flex items-center justify-between bg-emerald-50/50 hover:bg-emerald-50 transition-colors text-left"
        >
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-xs">
              {getDisplayNumber(10)}
            </div>
            <div>
              <h4 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                PKWT (Perjanjian Kerja Waktu Tertentu)
                <span className="px-2 py-0.5 bg-emerald-600 text-white text-[10px] font-bold rounded-md uppercase tracking-wider">
                  Hired Decision Gate
                </span>
              </h4>
              <p className="text-[11px] text-emerald-700 font-medium">Penetapan Karyawan (Status HIRED), Kontrak Kerja, NEOP & Dokumen Onboarding</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {getStageSlaBadge("stage_10")}
            <span className="px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-emerald-600 text-white shadow-xs flex items-center gap-1.5">
              <CheckCircle className="w-3.5 h-3.5" /> HIRED
            </span>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-blue-50 text-blue-700 border border-blue-200">
              {pkwtDocs.length} Dokumen Tersimpan
            </span>
            {openStages.stage_10 ? <ChevronUp className="w-5 h-5 text-emerald-700" /> : <ChevronDown className="w-5 h-5 text-emerald-700" />}
          </div>
        </button>

        {openStages.stage_10 && (
          <div className="p-5 border-t border-slate-100 bg-white">
            <MultipleDocumentStoreWidget
              stageNumber={10}
              stageName="PKWT"
              documents={pkwtDocs}
              onDocumentsChange={onPkwtDocsChange || (() => {})}
              onPreviewFile={onPreviewFile}
              readOnly={isProgressMode || !onPkwtDocsChange}
            />
          </div>
        )}
      </div>
      )}
    </div>
  );
}
