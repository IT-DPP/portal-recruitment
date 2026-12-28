"use client";

import React, { useState, useEffect, useRef, use } from "react";
import { useRouter } from "next/navigation";
import {
  ChevronRight,
  FileText,
  Download,
  Printer,
  Search,
  AlertCircle,
  Save,
  CheckCircle,
  Ban,
  ArrowRight,
  ArrowLeft,
  XCircle,
  UploadCloud,
  MessageSquare,
  Send,
  ChevronDown,
  UserX,
  Clock,
  Lock,
  ArrowRightLeft,
  Building2,
  MapPin,
  Loader2,
  Eye,
  Paperclip,
  X,
} from "lucide-react";
import ChatAttachmentCard from "@/components/chat/ChatAttachmentCard";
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
  createChatSyncSourceId,
  emitChatMessageSent,
  mergeChatMessages,
  subscribeChatSync,
} from "@/lib/chat-sync";
import {
  MASTER_SKEMA_SERTIFIKASI,
  MASTER_REJECTION_MESSAGE,
} from "@/lib/masterData";
import HiredCandidateStageAccordions from "@/components/dashboard/HiredCandidateStageAccordions";
import MultipleDocumentStoreWidget from "@/components/dashboard/MultipleDocumentStoreWidget";
import SearchableSelect from "@/components/ui/SearchableSelect";
import { evaluateStageSla } from "@/lib/stage-sla";

export default function AdvancedDocumentVerificationPage({
  params,
}: {
  params: Promise<{ id: string; candidateId: string }>;
}) {
  const router = useRouter();
  const unwrappedParams = use(params);

  const [job, setJob] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  const [application, setApplication] = useState<any>(null);

  // BNSP Form State
  const [skema, setSkema] = useState("");
  const [issueDate, setIssueDate] = useState("");
  const [expiryDate, setExpiryDate] = useState("");
  const [certNumber, setCertNumber] = useState("");
  const [isApproved, setIsApproved] = useState(false);
  const [masterSkema, setMasterSkema] = useState<any[]>([]);
  const [bnspFile, setBnspFile] = useState<{
    name: string;
    base64: string;
    type: string;
  } | null>(null);

  // HR Interview Form State
  const [interviewResult, setInterviewResult] = useState("");
  const [interviewDate, setInterviewDate] = useState("");
  const [interviewFeedback, setInterviewFeedback] = useState("");
  const [interviewFile, setInterviewFile] = useState<{
    name: string;
    base64: string;
    type: string;
  } | null>(null);
  const [interviewResultFile, setInterviewResultFile] = useState<{
    name: string;
    base64: string;
    type: string;
  } | null>(null);

  // Psikotes Form State
  const [psikotesResult, setPsikotesResult] = useState("");
  const [psikotesDate, setPsikotesDate] = useState("");
  const [psikotesFile, setPsikotesFile] = useState<{
    name: string;
    base64: string;
    type: string;
  } | null>(null);

  // Test Skill Form State
  const [testSkillDate, setTestSkillDate] = useState("");
  const [testSkillVideoLink, setTestSkillVideoLink] = useState("");
  const [testSkillProofs, setTestSkillProofs] = useState<
    {
      title: string;
      file: { name: string; base64: string; type: string } | null;
    }[]
  >([{ title: "", file: null }]);
  const [testSkillResultFile, setTestSkillResultFile] = useState<{
    name: string;
    base64: string;
    type: string;
  } | null>(null);

  // User Interview Form State
  const [userInterviewResult, setUserInterviewResult] = useState("");
  const [userInterviewDate, setUserInterviewDate] = useState("");
  const [userInterviewFeedback, setUserInterviewFeedback] = useState("");
  const [userInterviewFile, setUserInterviewFile] = useState<{
    name: string;
    base64: string;
    type: string;
  } | null>(null);

  // Offering Letter Form State
  const [offeringDate, setOfferingDate] = useState("");
  const [offeringFile, setOfferingFile] = useState<{
    name: string;
    base64: string;
    type: string;
  } | null>(null);
  const [isSendingOl, setIsSendingOl] = useState(false);

  // MCU Form State
  const [mcuDate, setMcuDate] = useState("");
  const [mcuPengantarFile, setMcuPengantarFile] = useState<{
    name: string;
    base64: string;
    type: string;
  } | null>(null);
  const [mcuHasilFile, setMcuHasilFile] = useState<{
    name: string;
    base64: string;
    type: string;
  } | null>(null);
  const [mcuFollowUpFile, setMcuFollowUpFile] = useState<{
    name: string;
    base64: string;
    type: string;
  } | null>(null);
  const [isSendingMcuLetter, setIsSendingMcuLetter] = useState(false);

  // Training User Form State
  const [trainingDate, setTrainingDate] = useState("");
  const [trainingFile, setTrainingFile] = useState<{
    name: string;
    base64: string;
    type: string;
  } | null>(null);
  const [trainingHistory, setTrainingHistory] = useState<
    {
      originalDate: string;
      revisedDate: string;
      status: string;
      reason: string;
    }[]
  >([]);
  const [trainingReason, setTrainingReason] = useState("");

  // Induction Form State
  const [inductionDate, setInductionDate] = useState("");
  const [inductionFile, setInductionFile] = useState<{
    name: string;
    base64: string;
    type: string;
  } | null>(null);
  const [inductionHistory, setInductionHistory] = useState<
    {
      originalDate: string;
      revisedDate: string;
      status: string;
      reason: string;
    }[]
  >([]);
  const [inductionReason, setInductionReason] = useState("");

  // PKWT Form State
  const [pkwtStartDate, setPkwtStartDate] = useState("");
  const [pkwtEndDate, setPkwtEndDate] = useState("");
  const [pkwtFile, setPkwtFile] = useState<{
    name: string;
    base64: string;
    type: string;
  } | null>(null);
  const [pkwtSafetyFile, setPkwtSafetyFile] = useState<{
    name: string;
    base64: string;
    type: string;
  } | null>(null);
  const [pkwtNeopFile, setPkwtNeopFile] = useState<{
    name: string;
    base64: string;
    type: string;
  } | null>(null);
  const [pkwtMcuFile, setPkwtMcuFile] = useState<{
    name: string;
    base64: string;
    type: string;
  } | null>(null);

  // Post-MCU Document Stores (Training, Induction, PKWT)
  const [trainingDocs, setTrainingDocs] = useState<any[]>([]);
  const [inductionDocs, setInductionDocs] = useState<any[]>([]);
  const [pkwtDocs, setPkwtDocs] = useState<any[]>([]);
  const [customPreviewFile, setCustomPreviewFile] = useState<{
    name: string;
    url?: string;
    base64?: string;
    type?: string;
  } | null>(null);
  const previewPanelRef = React.useRef<HTMLDivElement>(null);

  const handleOpenDocumentPreview = (fileObj: {
    name: string;
    url?: string;
    base64?: string;
    fileUrl?: string;
    type?: string;
  }) => {
    setCustomPreviewFile({
      name: fileObj.name,
      url: fileObj.url || fileObj.fileUrl,
      base64: fileObj.base64,
      type: fileObj.type,
    });
    requestAnimationFrame(() => {
      if (window.innerWidth >= 1024) {
        const scrollContainer = previewPanelRef.current?.closest("main");
        if (scrollContainer) {
          scrollContainer.scrollTo({ top: 0, behavior: "smooth" });
        }
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else {
        previewPanelRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      }
    });
  };

  const [activeDocTab, setActiveDocTab] = useState("KTP");
  const [activeTimelineTab, setActiveTimelineTab] = useState<
    "chat" | "history"
  >("chat");
  const [failureReason, setFailureReason] = useState("");
  const [customFailureReason, setCustomFailureReason] = useState("");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [showMessageModal, setShowMessageModal] = useState(false);
  const [messageText, setMessageText] = useState("");
  const [modalMessageText, setModalMessageText] = useState("");
  const [chatPendingFile, setChatPendingFile] = useState<File | null>(null);
  const [isSendingChat, setIsSendingChat] = useState(false);
  const [chatAttachmentError, setChatAttachmentError] = useState("");
  const chatFileInputRef = React.useRef<HTMLInputElement>(null);
  const roomChatListRef = useRef<HTMLDivElement>(null);
  const roomChatSyncSourceIdRef = useRef<string>(
    createChatSyncSourceId("verify-room-chat"),
  );
  const [masterRejection, setMasterRejection] = useState<any[]>([]);
  const [showActionModal, setShowActionModal] = useState(false);
  const [isDownloadingZip, setIsDownloadingZip] = useState(false);
  const [showBlacklistModal, setShowBlacklistModal] = useState(false);
  const [blacklistNote, setBlacklistNote] = useState("");
  const [showMoveJobModal, setShowMoveJobModal] = useState(false);
  const [selectedMoveJobId, setSelectedMoveJobId] = useState("");
  const [moveReason, setMoveReason] = useState("");
  const [isSubmittingMove, setIsSubmittingMove] = useState(false);
  const [activeJobs, setActiveJobs] = useState<any[]>([]);
  const [activePreviewUrl, setActivePreviewUrl] = useState<string | null>(null);
  const [isPreviewLoading, setIsPreviewLoading] = useState(false);

  const moveJobOptions = React.useMemo(() => {
    return activeJobs.map((j: any) => ({
      value: j.id,
      label: `${j.positionName || j.position?.name || "Posisi"} (${j.noRegistrasi || "-"})`,
      subLabel: `${j.customerName || j.customer?.name || "Customer Umum"} • ${j.siteName || j.site?.name || "Site"} • Kuota: ${j.openPositions || "-"}`,
      badge: j.departmentName || j.department?.name || undefined,
      badgeColor: "blue" as const,
    }));
  }, [activeJobs]);

  useEffect(() => {
    // Load Active Jobs for Move using Server Action
    const loadActiveJobs = async () => {
      try {
        const { getActiveJobOpeningsForMove } =
          await import("@/app/actions/candidate-application");
        const res = await getActiveJobOpeningsForMove(unwrappedParams.id);
        if (res.success && res.data) {
          setActiveJobs(res.data);
        }
      } catch (err) {
        console.error("Failed to load active jobs for move:", err);
      }
    };
    loadActiveJobs();

    // Load Application from Database (no prototype localStorage reads)
    let foundApp: any = null;

    const fetchDbApp = async () => {
      try {
        setLoadError(null);
        const { getApplicationForVerify } = await import("@/app/actions/job");
        const res = await getApplicationForVerify(
          unwrappedParams.id,
          unwrappedParams.candidateId,
        );
        if (!res.success || !res.data) {
          setLoadError(res.error || "Data verifikasi kandidat tidak ditemukan.");
          return;
        }
        if (res.success && res.data) {
        foundApp = res.data;
        if (res.data.stageData) {
          foundApp = { ...foundApp, ...(res.data.stageData as any) };
        }
        // Use real DB data instead of local storage
        if (res.data.job) setJob(res.data.job);
        if (res.data.candidateProfile) {
          const dbProfile: any = { ...res.data.candidateProfile };
          if (dbProfile.user) {
            dbProfile.fullName = dbProfile.user.name;
            dbProfile.email = dbProfile.user.email;
          }
          if (dbProfile.trainingCenterName) {
            dbProfile.trainingCenter = `${dbProfile.trainingCenterType ? dbProfile.trainingCenterType + " - " : ""}${dbProfile.trainingCenterName}`;
          }
          if (dbProfile.documents && Array.isArray(dbProfile.documents)) {
            dbProfile.documents.forEach((doc: any) => {
              const fileObj = {
                base64: `/api/file?key=${encodeURIComponent(doc.objectKey)}`,
                name: doc.documentType,
                type: doc.mimeType || "application/pdf",
                objectKey: doc.objectKey,
              };
              const t = (doc.documentType || "").toLowerCase();
              if (t === "ktp") dbProfile.fileKtp = fileObj;
              else if (t === "cv") dbProfile.fileCv = fileObj;
              else if (t === "ijazah") dbProfile.fileIjazah = fileObj;
              else if (t === "kk" || t === "kartu keluarga")
                dbProfile.fileKk = fileObj;
              else if (t === "pas foto" || t === "photo")
                dbProfile.filePhoto = fileObj;
              else if (
                t === "sertifikat bnsp" ||
                t === "sertifikat" ||
                t === "bnsp"
              )
                dbProfile.fileSertifikat = fileObj;
            });
          }
          setProfile(dbProfile);
        }
      }

      if (foundApp) {
        setApplication(foundApp);
        const getSecureUrl = (fileObj: any) => {
          if (!fileObj) return null;
          if (
            fileObj.base64?.includes(
              process.env.NEXT_PUBLIC_S3_ENDPOINT || "9000",
            )
          ) {
            if (fileObj.objectKey)
              return {
                ...fileObj,
                base64: `/api/file?key=${encodeURIComponent(fileObj.objectKey)}`,
              };
          }
          return fileObj;
        };

        if (foundApp.bnspValidation) {
          setSkema(foundApp.bnspValidation.skema || "");
          setIssueDate(foundApp.bnspValidation.issueDate || "");
          setExpiryDate(foundApp.bnspValidation.expiryDate || "");
          setCertNumber(foundApp.bnspValidation.certNumber || "");
          setIsApproved(foundApp.bnspValidation.isApproved || false);
          setBnspFile(getSecureUrl(foundApp.bnspValidation.file) || null);
        }
        if (foundApp.hrInterview) {
          setInterviewResult(foundApp.hrInterview.result || "");
          setInterviewDate(foundApp.hrInterview.date || "");
          setInterviewFeedback(foundApp.hrInterview.feedback || "");
          setInterviewFile(getSecureUrl(foundApp.hrInterview.file) || null);
          setInterviewResultFile(
            getSecureUrl(foundApp.hrInterview.resultFile) || null,
          );
        }
        if (foundApp.psikotes) {
          setPsikotesResult(foundApp.psikotes.result || "");
          setPsikotesDate(foundApp.psikotes.date || "");
          setPsikotesFile(getSecureUrl(foundApp.psikotes.file) || null);
        }
        if (foundApp.testSkill) {
          setTestSkillDate(foundApp.testSkill.date || "");
          setTestSkillVideoLink(foundApp.testSkill.videoLink || "");
          setTestSkillProofs(
            (foundApp.testSkill.proofs || [{ title: "", file: null }]).map(
              (p: any) => ({ ...p, file: getSecureUrl(p.file) }),
            ),
          );
          setTestSkillResultFile(
            getSecureUrl(foundApp.testSkill.resultFile) || null,
          );
        }
        if (foundApp.userInterview) {
          setUserInterviewResult(foundApp.userInterview.result || "");
          setUserInterviewDate(foundApp.userInterview.date || "");
          setUserInterviewFeedback(foundApp.userInterview.feedback || "");
          setUserInterviewFile(
            getSecureUrl(foundApp.userInterview.file) || null,
          );
        }
        if (foundApp.offeringLetter) {
          setOfferingDate(foundApp.offeringLetter.date || "");
          setOfferingFile(getSecureUrl(foundApp.offeringLetter.file) || null);
        }
        if (foundApp.mcu) {
          setMcuDate(foundApp.mcu.date || "");
          setMcuPengantarFile(getSecureUrl(foundApp.mcu.pengantarFile) || null);
          setMcuHasilFile(getSecureUrl(foundApp.mcu.hasilFile) || null);
          setMcuFollowUpFile(getSecureUrl(foundApp.mcu.followUpFile) || null);
        }
        const resolveFileUrl = (fileObj: any): string | undefined => {
          if (!fileObj) return undefined;
          if (typeof fileObj === "string") return fileObj;
          const rawUrl =
            (typeof fileObj.base64 === "string" ? fileObj.base64 : undefined) ||
            (typeof fileObj.fileUrl === "string" ? fileObj.fileUrl : undefined);
          if (
            fileObj.objectKey &&
            (!rawUrl ||
              rawUrl.includes(process.env.NEXT_PUBLIC_S3_ENDPOINT || "9000") ||
              rawUrl.startsWith("blob:"))
          ) {
            return `/api/file?key=${encodeURIComponent(fileObj.objectKey)}`;
          }
          return rawUrl;
        };

        const normalizeStoredDoc = (
          d: any,
          fallbackTitle: string,
          idx: number,
          fallbackDate?: string,
        ) => {
          const nested =
            d?.file && typeof d.file === "object" && !(d.file instanceof File)
              ? d.file
              : null;
          const objectKey = d?.objectKey || nested?.objectKey;
          const url = resolveFileUrl({
            objectKey,
            base64: typeof d?.base64 === "string" ? d.base64 : nested?.base64,
            fileUrl:
              typeof d?.fileUrl === "string" ? d.fileUrl : nested?.fileUrl,
          });
          return {
            id:
              d?.id ||
              `doc-${fallbackTitle.toLowerCase().replace(/\s+/g, "-")}-${idx}`,
            title: d?.title || d?.name || nested?.name || fallbackTitle,
            name: d?.name || nested?.name || d?.title || fallbackTitle,
            base64: url,
            fileUrl: url,
            type: d?.type || nested?.type || "application/pdf",
            objectKey,
            createdAt: d?.createdAt || fallbackDate || new Date().toISOString(),
          };
        };

        // Hydrate Training schedule & documents (merged cleanly with legacy trainingUser.file)
        if (foundApp.trainingUser) {
          setTrainingDate(foundApp.trainingUser.date || "");
          setTrainingFile(getSecureUrl(foundApp.trainingUser.file) || null);
          setTrainingHistory(
            Array.isArray(foundApp.trainingUser.history)
              ? foundApp.trainingUser.history
              : [],
          );
        }
        {
          const loadedTrainingDocs = Array.isArray(foundApp.trainingDocs)
            ? foundApp.trainingDocs.map((d: any, idx: number) =>
                normalizeStoredDoc(
                  d,
                  "Dokumen Training",
                  idx,
                  foundApp.trainingUser?.date,
                ),
              )
            : [];
          if (foundApp.trainingUser?.file) {
            const legacyDoc = normalizeStoredDoc(
              {
                id: "legacy-train",
                title:
                  foundApp.trainingUser.file.title ||
                  "Bukti Pelaksanaan Training",
                ...foundApp.trainingUser.file,
              },
              "Bukti Pelaksanaan Training",
              0,
              foundApp.trainingUser.date,
            );
            const alreadyIncluded = loadedTrainingDocs.some(
              (doc: any) =>
                (legacyDoc.objectKey && doc.objectKey === legacyDoc.objectKey) ||
                (doc.name === legacyDoc.name && doc.base64 === legacyDoc.base64),
            );
            if (!alreadyIncluded) {
              loadedTrainingDocs.push(legacyDoc);
            }
          }
          setTrainingDocs(loadedTrainingDocs);
          if (!foundApp.trainingUser?.file && loadedTrainingDocs.length > 0) {
            setTrainingFile(loadedTrainingDocs[loadedTrainingDocs.length - 1]);
          }
        }

        // Hydrate Induction schedule & documents (merged cleanly with legacy induction.file)
        if (foundApp.induction) {
          setInductionDate(foundApp.induction.date || "");
          setInductionFile(getSecureUrl(foundApp.induction.file) || null);
          setInductionHistory(
            Array.isArray(foundApp.induction.history)
              ? foundApp.induction.history
              : [],
          );
        }
        {
          const loadedInductionDocs = Array.isArray(foundApp.inductionDocs)
            ? foundApp.inductionDocs.map((d: any, idx: number) =>
                normalizeStoredDoc(
                  d,
                  "Dokumen Induksi",
                  idx,
                  foundApp.induction?.date,
                ),
              )
            : [];
          if (foundApp.induction?.file) {
            const legacyDoc = normalizeStoredDoc(
              {
                id: "legacy-ind",
                title:
                  foundApp.induction.file.title || "Bukti Pelaksanaan Induksi",
                ...foundApp.induction.file,
              },
              "Bukti Pelaksanaan Induksi",
              0,
              foundApp.induction.date,
            );
            const alreadyIncluded = loadedInductionDocs.some(
              (doc: any) =>
                (legacyDoc.objectKey && doc.objectKey === legacyDoc.objectKey) ||
                (doc.name === legacyDoc.name && doc.base64 === legacyDoc.base64),
            );
            if (!alreadyIncluded) {
              loadedInductionDocs.push(legacyDoc);
            }
          }
          setInductionDocs(loadedInductionDocs);
          if (!foundApp.induction?.file && loadedInductionDocs.length > 0) {
            setInductionFile(
              loadedInductionDocs[loadedInductionDocs.length - 1],
            );
          }
        }

        // Hydrate PKWT fields so Save Draft/Approve never overwrites existing PKWT metadata with empty defaults
        if (foundApp.pkwt) {
          setPkwtStartDate(foundApp.pkwt.startDate || "");
          setPkwtEndDate(foundApp.pkwt.endDate || "");
          setPkwtFile(getSecureUrl(foundApp.pkwt.file) || null);
          setPkwtSafetyFile(getSecureUrl(foundApp.pkwt.safetyFile) || null);
          setPkwtNeopFile(getSecureUrl(foundApp.pkwt.neopFile) || null);
          setPkwtMcuFile(getSecureUrl(foundApp.pkwt.mcuFile) || null);
        }

        // PKWT Docs
        if (
          foundApp.pkwtDocs &&
          Array.isArray(foundApp.pkwtDocs) &&
          foundApp.pkwtDocs.length > 0
        ) {
          setPkwtDocs(
            foundApp.pkwtDocs.map((d: any, idx: number) =>
              normalizeStoredDoc(d, "Dokumen PKWT", idx, foundApp.pkwt?.startDate),
            ),
          );
        } else if (foundApp.pkwt?.file) {
          const legacyDocs = [
            normalizeStoredDoc(
              {
                id: "legacy-pkwt-1",
                title: "Berkas PKWT Signed",
                ...foundApp.pkwt.file,
              },
              "Berkas PKWT Signed",
              0,
              foundApp.pkwt.startDate,
            ),
            ...(foundApp.pkwt.safetyFile
              ? [
                  normalizeStoredDoc(
                    {
                      id: "legacy-pkwt-2",
                      title: "Safety Induction",
                      ...foundApp.pkwt.safetyFile,
                    },
                    "Safety Induction",
                    1,
                  ),
                ]
              : []),
            ...(foundApp.pkwt.neopFile
              ? [
                  normalizeStoredDoc(
                    {
                      id: "legacy-pkwt-3",
                      title: "Berkas NEOP",
                      ...foundApp.pkwt.neopFile,
                    },
                    "Berkas NEOP",
                    2,
                  ),
                ]
              : []),
            ...(foundApp.pkwt.mcuFile
              ? [
                  normalizeStoredDoc(
                    {
                      id: "legacy-pkwt-4",
                      title: "Berkas MCU Akhir",
                      ...foundApp.pkwt.mcuFile,
                    },
                    "Berkas MCU Akhir",
                    3,
                  ),
                ]
              : []),
          ];
          setPkwtDocs(legacyDocs);
        }
      }
      } catch (err) {
        console.error("Failed to fetch application for verify:", err);
        setLoadError("Terjadi kesalahan saat memuat data verifikasi kandidat.");
      }
    };

    fetchDbApp();

    // Load Master Skema & Master Rejection from DB (with safe static fallback)
    const loadMasterData = async () => {
      try {
        const { getCertificationSchemas, getRejectionMessages } = await import(
          "@/app/actions/master-data"
        );
        const [skemaRes, rejectionRes] = await Promise.all([
          getCertificationSchemas(),
          getRejectionMessages(),
        ]);
        if (skemaRes.success && Array.isArray(skemaRes.data) && skemaRes.data.length > 0) {
          setMasterSkema(skemaRes.data);
        } else {
          setMasterSkema(MASTER_SKEMA_SERTIFIKASI);
        }
        if (
          rejectionRes.success &&
          Array.isArray(rejectionRes.data) &&
          rejectionRes.data.length > 0
        ) {
          setMasterRejection(rejectionRes.data);
        } else {
          setMasterRejection(MASTER_REJECTION_MESSAGE);
        }
      } catch {
        setMasterSkema(MASTER_SKEMA_SERTIFIKASI);
        setMasterRejection(MASTER_REJECTION_MESSAGE);
      }
    };
    loadMasterData();
  }, [unwrappedParams.id, unwrappedParams.candidateId]);

  // Realtime chat sync between FloatingChatWidget, Room Chat, and other open browser tabs
  const activeApplicationId = application?.id as string | undefined;
  const roomChatMessagesCount = Array.isArray(application?.messages)
    ? application.messages.length
    : 0;

  useEffect(() => {
    if (!activeApplicationId) return;
    return subscribeChatSync((event) => {
      if (
        event.type === "message_sent" &&
        event.applicationId === activeApplicationId
      ) {
        setApplication((prev: any) => {
          if (!prev || prev.id !== activeApplicationId) return prev;
          const prevMsgs = Array.isArray(prev.messages) ? prev.messages : [];
          const nextMsgs = mergeChatMessages(prevMsgs, [event.message]);
          if (nextMsgs === prevMsgs) return prev;
          return { ...prev, messages: nextMsgs };
        });
      } else if (event.type === "threads_synced") {
        const matched = event.threads.find(
          (t) => t.applicationId === activeApplicationId,
        );
        if (!matched || matched.messages.length === 0) return;
        setApplication((prev: any) => {
          if (!prev || prev.id !== activeApplicationId) return prev;
          const prevMsgs = Array.isArray(prev.messages) ? prev.messages : [];
          const nextMsgs = mergeChatMessages(prevMsgs, matched.messages);
          if (nextMsgs === prevMsgs) return prev;
          return { ...prev, messages: nextMsgs };
        });
      }
    }, roomChatSyncSourceIdRef.current);
  }, [activeApplicationId]);

  useEffect(() => {
    if (activeTimelineTab === "chat" && roomChatListRef.current) {
      roomChatListRef.current.scrollTop = roomChatListRef.current.scrollHeight;
    }
  }, [activeTimelineTab, roomChatMessagesCount]);

  useEffect(() => {
    if (!profile) return;
    let fileData = null;
    switch (activeDocTab) {
      case "KTP":
        fileData = profile.fileKtp;
        break;
      case "CV":
        fileData = profile.fileCv;
        break;
      case "Ijazah":
        fileData = profile.fileIjazah;
        break;
      case "KK":
        fileData = profile.fileKk;
        break;
      case "Pas Foto":
        fileData = profile.filePhoto;
        break;
      case "Sertifikat BNSP":
        fileData = profile.fileSertifikat;
        break;
    }

    if (fileData?.objectKey) {
      setIsPreviewLoading(true);
      setActivePreviewUrl(null);
      import("@/app/actions/candidate-profile").then(({ getPreviewUrl }) => {
        getPreviewUrl(fileData.objectKey)
          .then((res) => {
            if (res.success && res.url) {
              setActivePreviewUrl(res.url);
            } else {
              setActivePreviewUrl(fileData.base64);
            }
            setIsPreviewLoading(false);
          })
          .catch(() => {
            setActivePreviewUrl(fileData.base64);
            setIsPreviewLoading(false);
          });
      });
    } else if (fileData?.base64) {
      setActivePreviewUrl(fileData.base64);
    } else {
      setActivePreviewUrl(null);
    }
  }, [activeDocTab, profile]);

  if (loadError) {
    return (
      <div className="max-w-lg mx-auto my-16 p-6 bg-white rounded-2xl border border-red-200 shadow-sm text-center space-y-4">
        <AlertCircle className="w-10 h-10 text-red-500 mx-auto" />
        <h3 className="text-base font-bold text-slate-900">Gagal Memuat Data Verifikasi</h3>
        <p className="text-xs text-slate-600">{loadError}</p>
        <div className="flex items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => router.push("/dashboard/job-openings")}
            className="px-4 py-2 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors"
          >
            Kembali ke Lowongan
          </button>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-4 py-2 text-xs font-bold text-white bg-primary hover:bg-primary-container rounded-xl transition-colors"
          >
            Muat Ulang
          </button>
        </div>
      </div>
    );
  }

  if (!job || !profile || !application) {
    return <div className="p-8 text-center">Loading verification data...</div>;
  }

  const currentStageName =
    job.timeline?.find((t: any) => t.stageId === application.currentStageId)
      ?.stage?.name ||
    (application.status === "HIRED" && !application.currentStageId
      ? "Hired (Active Employee)"
      : application.currentStageId || "");
  const jobRequiresBnsp = Boolean(job?.requiresBnsp);
  const isJobClosed =
    (job?.status || job?.globalStatus || "").toUpperCase() === "CLOSED";
  const isArchived =
    application.status === "REJECTED" ||
    (isJobClosed && application.status !== "HIRED");
  const rejectionHistory = application.history?.find(
    (h: any) => h.stageId === "Rejected" || h.stageName === "Rejected"
  );
  let rejectionReason =
    rejectionHistory?.note ||
    (isJobClosed
      ? "Lowongan telah ditutup sehingga lamaran kandidat non-hired otomatis diarsipkan."
      : "Kandidat telah ditolak pada proses rekrutmen.");
  if (rejectionReason.startsWith("Reason: ")) {
    rejectionReason = rejectionReason.substring(8);
  }
  const rejectionDate = rejectionHistory?.date || rejectionHistory?.createdAt || application.updatedAt;

  const isCandidateHired =
    application.status === "HIRED" ||
    application.currentStageId === "Hired" ||
    application.currentStageId === "stage_10" ||
    currentStageName.toLowerCase().includes("pkwt");
  const isAdministration =
    application.currentStageId === "stage_1" ||
    currentStageName.toLowerCase().includes("administration") ||
    currentStageName.toLowerCase().includes("cv screener");
  const isHrInterview =
    application.currentStageId === "stage_2" ||
    currentStageName.toLowerCase().includes("hr interview") ||
    currentStageName.toLowerCase().includes("interview hr");
  const isPsikotes =
    application.currentStageId === "stage_3" ||
    currentStageName.toLowerCase().includes("psikotes") ||
    currentStageName.toLowerCase().includes("psychotest") ||
    currentStageName.toLowerCase().includes("psychological");
  const isTestSkill =
    application.currentStageId === "stage_4" ||
    currentStageName.toLowerCase().includes("test skill") ||
    currentStageName.toLowerCase().includes("technical");
  const isUserInterview =
    application.currentStageId === "stage_5" ||
    currentStageName.toLowerCase().includes("user interview") ||
    currentStageName.toLowerCase().includes("interview user");
  const isOfferingLetter =
    application.currentStageId === "stage_6" ||
    currentStageName.toLowerCase().includes("offering");
  const isMcu =
    application.currentStageId === "stage_7" ||
    currentStageName.toLowerCase().includes("mcu") ||
    currentStageName.toLowerCase().includes("medical");
  const isTrainingUser =
    application.currentStageId === "stage_8" ||
    currentStageName.toLowerCase().includes("training");
  const isInduction =
    application.currentStageId === "stage_9" ||
    currentStageName.toLowerCase().includes("induction");
  const isPkwt =
    application.currentStageId === "stage_10" ||
    currentStageName.toLowerCase().includes("pkwt") ||
    application.currentStageId === "Hired";

  const currentStageOrder = isPkwt
    ? 10
    : isInduction
      ? 9
      : isTrainingUser
        ? 8
        : isMcu
          ? 7
          : isOfferingLetter
            ? 6
            : isUserInterview
              ? 5
              : isTestSkill
                ? 4
                : isPsikotes
                  ? 3
                  : isHrInterview
                    ? 2
                    : isAdministration
                      ? 1
                      : 0;

  const hasSkillStageInTimeline = Array.isArray(job?.timeline)
    ? job.timeline.some(
        (t: any) =>
          t.stageId === "stage_4" ||
          (t.stage?.name || "").toLowerCase().includes("skill") ||
          (t.stage?.name || "").toLowerCase().includes("technical"),
      )
    : false;
  const jobRequiresSkillTest =
    job?.requiresSkillTest !== undefined
      ? Boolean(job.requiresSkillTest)
      : hasSkillStageInTimeline || true;

  const effectiveTimeline = (Array.isArray(job?.timeline) ? job.timeline : [])
    .filter((t: any) => {
      if (job?.requiresSkillTest === false) {
        const isSkillStage =
          t.stageId === "stage_4" ||
          (t.stage?.name || "").toLowerCase().includes("skill") ||
          (t.stage?.name || "").toLowerCase().includes("technical");
        return !isSkillStage;
      }
      return true;
    })
    .slice()
    .sort(
      (a: any, b: any) =>
        (a.stage?.orderIndex ?? 0) - (b.stage?.orderIndex ?? 0),
    );

  const currentIndex = effectiveTimeline.findIndex(
    (t: any) => t.stageId === application.currentStageId,
  );
  const isLastStage =
    currentIndex !== -1 && currentIndex + 1 >= effectiveTimeline.length;
  const currentStageSla = evaluateStageSla({
    stageId: application.currentStageId,
    timeline: effectiveTimeline,
    isCurrent: !isArchived && !isCandidateHired,
  });

  const uploadPendingFile = async (fileObj: any) => {
    if (fileObj && fileObj.file instanceof File && !fileObj.objectKey) {
      const { file: rawFile, ...restMeta } = fileObj;
      try {
        const { getUploadUrl } =
          await import("@/app/actions/candidate-profile");
        const folderPath = `applications/${job.id}/${profile.id}/${application.currentStageId}`;
        const { uploadUrl, objectKey, publicUrl } = await getUploadUrl(
          rawFile.name,
          rawFile.type,
          folderPath,
        );
        if (uploadUrl) {
          const res = await fetch(uploadUrl, {
            method: "PUT",
            body: rawFile,
            headers: { "Content-Type": rawFile.type },
          });
          if (res.ok) {
            return {
              ...restMeta,
              name: rawFile.name,
              base64: publicUrl,
              fileUrl: publicUrl,
              type: rawFile.type,
              objectKey: objectKey,
            };
          }
        }
      } catch (err) {
        console.error("Upload error", err);
      }

      // Fallback if S3 fails, convert to base64
      return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = (e) =>
          resolve({
            ...restMeta,
            name: rawFile.name || fileObj.name,
            base64: e.target?.result,
            fileUrl: e.target?.result,
            type: rawFile.type || fileObj.type,
          });
        reader.readAsDataURL(rawFile);
      });
    }
    return fileObj;
  };

  const uploadAllPendingFiles = async (
    obj: any,
    uploadedCache: Map<File, Promise<any>> = new Map(),
  ): Promise<any> => {
    if (!obj) return obj;
    if (obj instanceof File || obj instanceof Date) return obj; // preserve File & Date instances

    if (Array.isArray(obj)) {
      return Promise.all(
        obj.map((item) => uploadAllPendingFiles(item, uploadedCache)),
      );
    }

    const dedupedUpload = async (fileObj: any) => {
      const rawFile: File = fileObj.file;
      let pending = uploadedCache.get(rawFile);
      if (!pending) {
        pending = uploadPendingFile(fileObj);
        uploadedCache.set(rawFile, pending);
      }
      const uploaded = await pending;
      const { file: _ignored, ...restMeta } = fileObj;
      return {
        ...restMeta,
        ...uploaded,
      };
    };

    if (typeof obj === "object") {
      if (obj.file instanceof File) {
        return await dedupedUpload(obj);
      }
      const newObj: any = {};
      for (const key in obj) {
        if (obj[key] && obj[key].file instanceof File) {
          newObj[key] = await dedupedUpload(obj[key]);
        } else {
          newObj[key] = await uploadAllPendingFiles(obj[key], uploadedCache);
        }
      }
      return newObj;
    }

    return obj;
  };

  const safeSaveApplications = async (appData: any, silent = false) => {
    if (isArchived) {
      if (!silent) {
        window.alert(
          "Lamaran ini berstatus Terarsip / lowongan telah ditutup. Dokumen dan data tahapan tidak dapat ditambahkan atau diubah.",
        );
      }
      return false;
    }
    try {
      // 1. Process all pending uploads in appData before saving to database
      const uploadedAppData = await uploadAllPendingFiles(appData);

      // Sync to Database for fullstack integration
      const { updateApplicationStageData } = await import("@/app/actions/job");
      // Extract stage data to save, wrapping in JSON.parse/stringify to strip raw File objects and their prototypes
      const stageDataToSave = JSON.parse(
        JSON.stringify({
          bnspValidation: uploadedAppData.bnspValidation,
          hrInterview: uploadedAppData.hrInterview,
          psikotes: uploadedAppData.psikotes,
          testSkill: uploadedAppData.testSkill,
          userInterview: uploadedAppData.userInterview,
          offeringLetter: uploadedAppData.offeringLetter,
          mcu: uploadedAppData.mcu,
          trainingDocs: uploadedAppData.trainingDocs,
          inductionDocs: uploadedAppData.inductionDocs,
          pkwtDocs: uploadedAppData.pkwtDocs,
          trainingUser: uploadedAppData.trainingUser,
          induction: uploadedAppData.induction,
          pkwt: uploadedAppData.pkwt,
          messages: uploadedAppData.messages,
          moveProposal: uploadedAppData.moveProposal,
        }),
      );

      const res = await updateApplicationStageData(
        uploadedAppData.id,
        stageDataToSave,
      );

      if (res.success) {
        setApplication(uploadedAppData);
        if (Array.isArray(uploadedAppData.trainingDocs)) {
          setTrainingDocs(uploadedAppData.trainingDocs);
          setTrainingFile(
            uploadedAppData.trainingDocs[uploadedAppData.trainingDocs.length - 1] ||
              uploadedAppData.trainingUser?.file ||
              null,
          );
        }
        if (Array.isArray(uploadedAppData.inductionDocs)) {
          setInductionDocs(uploadedAppData.inductionDocs);
          setInductionFile(
            uploadedAppData.inductionDocs[uploadedAppData.inductionDocs.length - 1] ||
              uploadedAppData.induction?.file ||
              null,
          );
        }
        if (Array.isArray(uploadedAppData.pkwtDocs)) {
          setPkwtDocs(uploadedAppData.pkwtDocs);
        }
      } else {
        throw new Error(res.error || "Gagal menyimpan ke database");
      }

      return true;
    } catch (e: any) {
      console.error("Save Error:", e);
      if (!silent) {
        window.alert(
          e.message || "Gagal menyimpan perubahan. Harap coba lagi.",
        );
      }
      return false;
    }
  };

  const handleSaveDraftSilent = async () => {
    let updatedApp = { ...application };
    updatedApp.trainingDocs = trainingDocs;
    updatedApp.inductionDocs = inductionDocs;
    updatedApp.pkwtDocs = pkwtDocs;

    if (isAdministration) {
      let finalBnspFile = bnspFile;
      // File is already uploaded via processUploadedFile
      updatedApp.bnspValidation = {
        skema,
        issueDate,
        expiryDate,
        certNumber,
        isApproved,
        file: finalBnspFile,
      };
    } else if (isHrInterview) {
      updatedApp.hrInterview = {
        result: interviewResult,
        date: interviewDate,
        feedback: interviewFeedback,
        file: interviewFile,
        resultFile: interviewResultFile,
      };
    } else if (isPsikotes) {
      updatedApp.psikotes = {
        result: psikotesResult,
        date: psikotesDate,
        file: psikotesFile,
      };
    } else if (isTestSkill) {
      updatedApp.testSkill = {
        date: testSkillDate,
        videoLink: testSkillVideoLink,
        proofs: testSkillProofs,
        resultFile: testSkillResultFile,
      };
    } else if (isUserInterview) {
      updatedApp.userInterview = {
        result: userInterviewResult,
        date: userInterviewDate,
        feedback: userInterviewFeedback,
        file: userInterviewFile,
      };
    } else if (isOfferingLetter) {
      updatedApp.offeringLetter = {
        ...(application?.offeringLetter || {}),
        date: offeringDate,
        file: offeringFile,
        sentToCandidate: Boolean(application?.offeringLetter?.sentToCandidate),
      };
    } else if (isMcu) {
      updatedApp.mcu = {
        ...(application?.mcu || {}),
        date: mcuDate,
        pengantarFile: mcuPengantarFile,
        hasilFile: mcuHasilFile,
        followUpFile: mcuFollowUpFile,
        sentToCandidate: Boolean(application?.mcu?.sentToCandidate),
      };
    } else if (isTrainingUser) {
      const latestTrainingFile =
        trainingDocs[trainingDocs.length - 1] || trainingFile || null;
      updatedApp.trainingDocs = trainingDocs;
      updatedApp.trainingUser = {
        date: trainingDate,
        file: latestTrainingFile,
        history: trainingHistory,
      };
    } else if (isInduction) {
      const latestInductionFile =
        inductionDocs[inductionDocs.length - 1] || inductionFile || null;
      updatedApp.inductionDocs = inductionDocs;
      updatedApp.induction = {
        date: inductionDate,
        file: latestInductionFile,
        history: inductionHistory,
      };
    } else if (isPkwt) {
      updatedApp.pkwtDocs = pkwtDocs;
      updatedApp.pkwt = {
        startDate: pkwtStartDate,
        endDate: pkwtEndDate,
        file: pkwtFile,
        safetyFile: pkwtSafetyFile,
        neopFile: pkwtNeopFile,
        mcuFile: pkwtMcuFile,
      };
    }

    await safeSaveApplications(updatedApp, true);
  };

  const handleToggleApprove = async () => {
    const newIsApproved = !isApproved;
    setIsApproved(newIsApproved);

    let updatedApp = { ...application };
    if (isAdministration) {
      updatedApp.bnspValidation = {
        skema,
        issueDate,
        expiryDate,
        certNumber,
        isApproved: newIsApproved,
        file: bnspFile,
      };
    }
    await safeSaveApplications(updatedApp);
  };

  const handleDraftMark = async () => {
    let updatedApp = { ...application };
    if (isAdministration) {
      updatedApp.bnspValidation = {
        skema,
        issueDate,
        expiryDate,
        certNumber,
        isApproved,
        file: bnspFile,
      };
    } else if (isHrInterview) {
      updatedApp.hrInterview = {
        result: interviewResult,
        date: interviewDate,
        feedback: interviewFeedback,
        file: interviewFile,
        resultFile: interviewResultFile,
      };
    } else if (isPsikotes) {
      updatedApp.psikotes = {
        result: psikotesResult,
        date: psikotesDate,
        file: psikotesFile,
      };
    } else if (isTestSkill) {
      updatedApp.testSkill = {
        date: testSkillDate,
        videoLink: testSkillVideoLink,
        proofs: testSkillProofs,
        resultFile: testSkillResultFile,
      };
    } else if (isUserInterview) {
      updatedApp.userInterview = {
        result: userInterviewResult,
        date: userInterviewDate,
        feedback: userInterviewFeedback,
        file: userInterviewFile,
      };
    } else if (isOfferingLetter) {
      updatedApp.offeringLetter = {
        ...(application?.offeringLetter || {}),
        date: offeringDate,
        file: offeringFile,
        sentToCandidate: Boolean(application?.offeringLetter?.sentToCandidate),
      };
    } else if (isMcu) {
      updatedApp.mcu = {
        ...(application?.mcu || {}),
        date: mcuDate,
        pengantarFile: mcuPengantarFile,
        hasilFile: mcuHasilFile,
        followUpFile: mcuFollowUpFile,
        sentToCandidate: Boolean(application?.mcu?.sentToCandidate),
      };
    } else if (isTrainingUser) {
      const latestTrainingFile =
        trainingDocs[trainingDocs.length - 1] || trainingFile || null;
      updatedApp.trainingDocs = trainingDocs;
      updatedApp.trainingUser = {
        date: trainingDate,
        file: latestTrainingFile,
        history: trainingHistory,
      };
    } else if (isInduction) {
      const latestInductionFile =
        inductionDocs[inductionDocs.length - 1] || inductionFile || null;
      updatedApp.inductionDocs = inductionDocs;
      updatedApp.induction = {
        date: inductionDate,
        file: latestInductionFile,
        history: inductionHistory,
      };
    } else if (isPkwt) {
      updatedApp.pkwtDocs = pkwtDocs;
      updatedApp.pkwt = {
        startDate: pkwtStartDate,
        endDate: pkwtEndDate,
        file: pkwtFile,
        safetyFile: pkwtSafetyFile,
        neopFile: pkwtNeopFile,
        mcuFile: pkwtMcuFile,
      };
    }
    updatedApp.isDraft = true;

    const success = await safeSaveApplications(updatedApp);
    if (success) {
      window.alert("Saved as Draft successfully.");
      router.push(`/dashboard/job-openings/${job.id}?tab=pipeline`);
    }
  };

  const hasCandidateMcuResult = Boolean(application?.mcu?.candidateProof?.file);
  const isMcuLetterSent = Boolean(
    application?.mcu?.sentToCandidate === true ||
      application?.mcu?.sentAt ||
      hasCandidateMcuResult ||
      (application?.mcu?.sentToCandidate !== false &&
        Boolean(application?.mcu?.pengantarFile)),
  );

  const handleSendMcuLetter = async () => {
    if (!mcuDate) {
      window.alert(
        "Harap isi Tanggal Pelaksanaan MCU terlebih dahulu sebelum mengirim surat ke pelamar.",
      );
      return;
    }
    if (!mcuPengantarFile) {
      window.alert(
        "Harap unggah Surat Pengantar MCU terlebih dahulu sebelum mengirim ke pelamar.",
      );
      return;
    }

    setIsSendingMcuLetter(true);
    try {
      const sentAt = new Date().toISOString();
      const updatedApp = {
        ...application,
        mcu: {
          ...(application?.mcu || {}),
          date: mcuDate,
          pengantarFile: mcuPengantarFile,
          hasilFile: mcuHasilFile,
          followUpFile: mcuFollowUpFile,
          sentToCandidate: true,
          sentAt,
        },
      };

      const success = await safeSaveApplications(updatedApp, false);
      if (success) {
        window.alert(
          "Surat Pengantar MCU berhasil dikirim kepada pelamar. Menunggu pelamar mengunggah Hasil MCU.",
        );
      }
    } finally {
      setIsSendingMcuLetter(false);
    }
  };

  const isOfferingSentToCandidate = Boolean(
    application?.offeringLetter?.sentToCandidate === true ||
      application?.offeringLetter?.sentAt ||
      (application?.offeringLetter?.sentToCandidate !== false &&
        Boolean(application?.offeringLetter?.file)),
  );

  const handleSendOfferingLetter = async () => {
    if (!offeringDate) {
      window.alert(
        "Harap isi Tanggal Offering Letter terlebih dahulu sebelum mengirim ke pelamar.",
      );
      return;
    }
    if (!offeringFile) {
      window.alert(
        "Harap unggah Dokumen Offering Letter terlebih dahulu sebelum mengirim ke pelamar.",
      );
      return;
    }

    setIsSendingOl(true);
    try {
      const sentAt = new Date().toISOString();
      const existingResponse = application?.offeringLetter?.candidateResponse;
      const nextResponse =
        existingResponse?.status === "ACCEPTED"
          ? existingResponse
          : { status: "PENDING" };

      const updatedApp = {
        ...application,
        offeringLetter: {
          ...(application?.offeringLetter || {}),
          date: offeringDate,
          file: offeringFile,
          sentToCandidate: true,
          sentAt,
          candidateResponse: nextResponse,
        },
      };

      const success = await safeSaveApplications(updatedApp, false);
      if (success) {
        window.alert(
          "Dokumen Offering Letter berhasil dikirim kepada pelamar. Menunggu konfirmasi & tanda tangan kandidat.",
        );
      }
    } finally {
      setIsSendingOl(false);
    }
  };

  const getActorInfo = () => {
    let actor = "System";
    let actorEmail = "";
    try {
      const str = localStorage.getItem("nexus_logged_user");
      if (str) {
        const userObj = JSON.parse(str);
        actor = userObj.fullName || userObj.username || "System";
        actorEmail = userObj.email || "";
      }
    } catch (e) {}
    return { actor, actorEmail };
  };

  const handleDownloadZip = async () => {
    try {
      setIsDownloadingZip(true);
      const zipEndpoint = application?.id
        ? `/api/candidates/${unwrappedParams.candidateId}/documents-zip?applicationId=${encodeURIComponent(application.id)}`
        : `/api/candidates/${unwrappedParams.candidateId}/documents-zip`;
      const res = await fetch(zipEndpoint);
      if (!res.ok) {
        const errorData = await res.json().catch(() => null);
        window.alert(
          errorData?.message || "Gagal mengunduh berkas ZIP dokumen.",
        );
        return;
      }

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const contentDisposition = res.headers.get("content-disposition");
      let fileName = `Dokumen_${(profile?.fullName || "Kandidat").replace(/[^a-zA-Z0-9_\-]/g, "_")}.zip`;
      if (contentDisposition && contentDisposition.includes("filename=")) {
        const match = contentDisposition.match(/filename="?([^";]+)"?/);
        if (match && match[1]) fileName = match[1];
      }
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      setShowActionModal(false);
    } catch (err: unknown) {
      console.error("Download ZIP error:", err);
      const msg =
        err instanceof Error
          ? err.message
          : "Terjadi kesalahan saat mengunduh dokumen ZIP.";
      window.alert(msg);
    } finally {
      setIsDownloadingZip(false);
    }
  };

  const handleApproveNextStage = async () => {
    if (isAdministration) {
      if (jobRequiresBnsp) {
        if (
          !skema ||
          !issueDate ||
          !expiryDate ||
          !certNumber.trim() ||
          !bnspFile
        ) {
          window.alert(
            "Lowongan ini mewajibkan Sertifikat BNSP. Harap lengkapi Skema Sertifikasi, Tanggal Keluar/Habis, Nomor Sertifikat, dan unggah Bukti Validasi BNSP terlebih dahulu.",
          );
          return;
        }
        if (!isApproved) {
          window.alert(
            "Anda harus menandai validasi sertifikat BNSP sebagai 'Approved' sebelum melanjutkan ke tahap berikutnya.",
          );
          return;
        }
      } else if (!isApproved) {
        window.alert(
          "Anda harus menyetujui hasil CV Screening (klik 'Setujui Lolos CV Screening') sebelum melanjutkan ke tahap berikutnya.",
        );
        return;
      }
    }

    if (isHrInterview) {
      if (
        !interviewResult ||
        !interviewDate ||
        !interviewFeedback ||
        !interviewFile ||
        !interviewResultFile
      ) {
        window.alert(
          "Anda harus melengkapi seluruh form pada stage Interview HR (Hasil, Tanggal, Feedback, Bukti Wawancara, dan Hasil Wawancara) sebelum melanjutkan ke tahap berikutnya.",
        );
        return;
      }
    }

    if (isPsikotes) {
      if (!psikotesResult || !psikotesDate || !psikotesFile) {
        window.alert(
          "Anda harus melengkapi seluruh form pada stage Psikotes (Hasil, Tanggal, dan Bukti Psikotes) sebelum melanjutkan ke tahap berikutnya.",
        );
        return;
      }
    }

    if (isTestSkill) {
      if (
        !testSkillDate ||
        !testSkillVideoLink ||
        testSkillProofs.length === 0 ||
        !testSkillProofs.every((p) => p.title && p.file) ||
        !testSkillResultFile
      ) {
        window.alert(
          "Anda harus melengkapi seluruh form pada stage Test Skill (Tanggal, Link Video, Bukti, dan Hasil Penilaian) sebelum melanjutkan ke tahap berikutnya.",
        );
        return;
      }
    }

    if (isUserInterview) {
      if (
        !userInterviewResult ||
        !userInterviewDate ||
        !userInterviewFeedback ||
        !userInterviewFile
      ) {
        window.alert(
          "Anda harus melengkapi seluruh form pada stage Interview User (Hasil, Tanggal, Feedback, dan Bukti Wawancara) sebelum melanjutkan ke tahap berikutnya.",
        );
        return;
      }
    }

    if (isOfferingLetter) {
      const candidateResp =
        application?.offeringLetter?.candidateResponse ||
        (application?.stageData
          ? typeof application.stageData === "string"
            ? JSON.parse(application.stageData).offeringLetter
                ?.candidateResponse
            : application.stageData.offeringLetter?.candidateResponse
          : null);
      const hasSignedOl =
        candidateResp?.status === "ACCEPTED" && Boolean(candidateResp?.signedFile);

      if (!hasSignedOl && (!offeringDate || !offeringFile)) {
        window.alert(
          "Anda harus melengkapi seluruh form pada stage Offering Letter (Tanggal dan File Offering) sebelum melanjutkan ke tahap berikutnya.",
        );
        return;
      }
      if (candidateResp?.status !== "ACCEPTED") {
        window.alert(
          "Kandidat belum menyetujui dan menandatangani Offering Letter. Anda tidak dapat memindahkan kandidat ke tahap berikutnya sebelum ada konfirmasi resmi dari kandidat.",
        );
        return;
      }
    }

    if (isMcu) {
      const hasCandidateResult = Boolean(application?.mcu?.candidateProof?.file);
      if (!hasCandidateResult && (!mcuDate || !mcuPengantarFile)) {
        window.alert(
          "Harap lengkapi Tanggal Pelaksanaan MCU dan kirim Surat Pengantar MCU kepada pelamar terlebih dahulu.",
        );
        return;
      }
      if (!hasCandidateResult && !mcuHasilFile) {
        window.alert(
          "Kandidat belum mengunggah Hasil MCU. Pemindahan ke tahap Training dikunci hingga kandidat mengirimkan Hasil MCU.",
        );
        return;
      }
    }

    if (isTrainingUser) {
      const hasDocs = (trainingDocs && trainingDocs.length > 0) || Boolean(trainingFile);
      if (!trainingDate || !hasDocs) {
        window.alert(
          "Anda harus melengkapi seluruh form pada stage Training (Tanggal Pelaksanaan dan minimal 1 Dokumen Training) sebelum melanjutkan ke tahap berikutnya.",
        );
        return;
      }
    }

    if (isInduction) {
      const hasDocs = (inductionDocs && inductionDocs.length > 0) || Boolean(inductionFile);
      if (!inductionDate || !hasDocs) {
        window.alert(
          "Anda harus melengkapi seluruh form pada stage Induksi (Tanggal Pelaksanaan dan minimal 1 Dokumen Induksi) sebelum melanjutkan ke tahap berikutnya.",
        );
        return;
      }
    }

    if (isPkwt) {
      const hasDocs = pkwtDocs && pkwtDocs.length > 0;
      const hasDetails = pkwtStartDate && pkwtEndDate && pkwtFile;
      if (!hasDocs && !hasDetails) {
        window.alert(
          "Anda harus melengkapi seluruh form pada stage PKWT (Tanggal Awal & Akhir Kontrak, serta Berkas PKWT bertandatangan) sebelum menyelesaikan tahapan onboarding.",
        );
        return;
      }
    }

    await handleSaveDraftSilent();
    const activeIdx = effectiveTimeline.findIndex(
      (t: any) => t.stageId === application.currentStageId,
    );
    if (activeIdx !== -1 && activeIdx + 1 < effectiveTimeline.length) {
      const nextStage = effectiveTimeline[activeIdx + 1];
      const { updateApplicationStage } = await import("@/app/actions/job");
      const res = await updateApplicationStage(
        application.id,
        nextStage.stageId,
        isMcu
          ? "Lolos MCU - Lanjut ke tahap Training."
          : isInduction
            ? "Lolos Induksi - Masuk tahap PKWT (Status Hired)."
            : "Approved to next stage",
      );
      if (res.success) {
        if (isMcu) {
          window.alert(
            "Kandidat dinyatakan FIT TO WORK dan lolos MCU! Melanjutkan ke tahapan Training.",
          );
        } else if (isInduction) {
          window.alert(
            "Kandidat lolos tahap Induksi dan resmi berstatus HIRED pada tahap PKWT!",
          );
        } else {
          window.alert(
            `Candidate approved and moved to ${nextStage.stage?.name || nextStage.stageId}.`,
          );
        }
        window.location.reload();
      } else {
        window.alert(res.error || "Gagal menyetujui kandidat.");
      }
    } else {
      const { updateApplicationStage } = await import("@/app/actions/job");
      const res = await updateApplicationStage(
        application.id,
        "Hired",
        "Seluruh tahapan seleksi & onboarding selesai. Resmi Active Employee.",
      );
      if (res.success) {
        window.alert(
          "Seluruh tahapan seleksi dan onboarding selesai! Kandidat resmi menjadi Active Employee.",
        );
        router.push(`/dashboard/job-openings/${job.id}?tab=hired`);
      } else {
        window.alert(res.error || "Gagal menyetujui kandidat.");
      }
    }
  };

  const handleRejectCandidate = async () => {
    const effectiveReason =
      failureReason === "Lainnya" ? customFailureReason.trim() : failureReason;
    if (!effectiveReason) return;

    try {
      const { updateApplicationStage } = await import("@/app/actions/job");
      const res = await updateApplicationStage(
        application.id,
        "Rejected",
        `Reason: ${effectiveReason}`,
      );
      if (res.success) {
        window.alert("Kandidat berhasil ditolak (Rejected) dan diarsipkan.");
        setShowRejectModal(false);
        setFailureReason("");
        setCustomFailureReason("");
        router.push(`/dashboard/job-openings/${job.id}?tab=pipeline`);
      } else {
        window.alert(res.error || "Gagal menolak kandidat.");
      }
    } catch {
      window.alert("Terjadi kesalahan saat menolak kandidat.");
    }
  };

  const handleBlacklistCandidate = async () => {
    if (!blacklistNote.trim()) {
      window.alert("Harap isi alasan untuk memasukkan kandidat ke daftar blacklist.");
      return;
    }

    try {
      const { blacklistCandidate, updateApplicationStage } =
        await import("@/app/actions/job");
      const res = await blacklistCandidate(profile.id, blacklistNote);

      if (res.success) {
        const stageRes = await updateApplicationStage(
          application.id,
          "Rejected",
          `Blacklisted: ${blacklistNote}`,
        );
        if (!stageRes.success) {
          window.alert(
            stageRes.error ||
              "Kandidat telah dimasukkan ke Blacklist, namun gagal memperbarui status lamaran.",
          );
        }
        setShowBlacklistModal(false);
        window.alert("Kandidat berhasil dimasukkan ke daftar Blacklist.");
        router.push(`/dashboard/job-openings/${job.id}?tab=pipeline`);
      } else {
        window.alert(res.error || "Gagal mem-blacklist kandidat.");
      }
    } catch {
      window.alert("Terjadi kesalahan saat memproses blacklist kandidat.");
    }
  };

  const handleMoveCandidateRequest = async () => {
    if (!selectedMoveJobId) {
      window.alert("Silakan pilih lowongan tujuan terlebih dahulu.");
      return;
    }

    const currentProposalStatus =
      application?.stageData?.moveProposal?.status ||
      application?.moveProposal?.status;
    if (currentProposalStatus === "PENDING") {
      if (
        !window.confirm(
          "Sudah ada proposal pemindahan lowongan yang menunggu konfirmasi kandidat. Apakah Anda yakin ingin memperbarui/mengirim ulang proposal ini?",
        )
      ) {
        return;
      }
    }

    setIsSubmittingMove(true);
    try {
      const { resolveOfferDeclined } =
        await import("@/app/actions/candidate-application");
      const res = await resolveOfferDeclined(application.id, "MOVE_JOB", {
        targetJobId: selectedMoveJobId,
        reason: moveReason.trim() || undefined,
      });

      if (res.success) {
        window.alert(
          "Tawaran pemindahan lowongan berhasil dikirim ke kandidat. Menunggu konfirmasi kandidat di dashboard My Applications.",
        );
        setShowMoveJobModal(false);
        setSelectedMoveJobId("");
        setMoveReason("");
        setShowActionModal(false);
        window.location.reload();
      } else {
        window.alert(
          res.error || "Gagal mengirim tawaran pemindahan lowongan.",
        );
      }
    } catch (err: any) {
      console.error(err);
      window.alert("Terjadi kesalahan: " + (err.message || String(err)));
    } finally {
      setIsSubmittingMove(false);
    }
  };

  const handleChatFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const check = validateChatAttachmentMetadata(file.name, file.type, file.size);
    if (!check.valid) {
      setChatAttachmentError(check.error);
      return;
    }
    setChatAttachmentError("");
    setChatPendingFile(file);
  };

  const handleSendMessage = async (
    overrideText?: string,
    fromModal = false,
  ) => {
    const rawText = fromModal ? overrideText ?? modalMessageText : messageText;
    const activePendingFile = fromModal ? null : chatPendingFile;
    if ((!rawText.trim() && !activePendingFile) || isSendingChat || !application?.id)
      return;

    setIsSendingChat(true);
    setChatAttachmentError("");

    try {
      let uploadedAttachment: ChatAttachment | undefined;

      if (activePendingFile) {
        const upMeta = await getChatAttachmentUploadUrl(
          application.id,
          activePendingFile.name,
          activePendingFile.type,
          activePendingFile.size
        );
        if (!upMeta.success || !upMeta.uploadUrl || !upMeta.objectKey || !upMeta.publicUrl) {
          setChatAttachmentError(upMeta.error || "Gagal menyiapkan upload file.");
          return;
        }
        const putRes = await fetch(upMeta.uploadUrl, {
          method: "PUT",
          body: activePendingFile,
          headers: {
            "Content-Type": upMeta.mimeType || activePendingFile.type || "application/octet-stream",
          },
        });
        if (!putRes.ok) {
          const errText = await putRes.text().catch(() => "");
          setChatAttachmentError(errText || "Gagal mengunggah file lampiran.");
          return;
        }
        uploadedAttachment = {
          name: activePendingFile.name,
          objectKey: upMeta.objectKey,
          url: upMeta.publicUrl,
          type: upMeta.mimeType || activePendingFile.type || "application/octet-stream",
          sizeBytes: activePendingFile.size,
        };
      }

      const res = await sendFloatingChatMessage(
        application.id,
        rawText.trim(),
        uploadedAttachment
      );
      if (res.success && res.message) {
        const sentMsg = res.message;
        setApplication((prev: any) =>
          prev
            ? {
                ...prev,
                messages: mergeChatMessages(prev.messages || [], [sentMsg]),
              }
            : prev
        );
        emitChatMessageSent(
          application.id,
          sentMsg,
          roomChatSyncSourceIdRef.current
        );
        if (fromModal) {
          setShowMessageModal(false);
          setModalMessageText("");
        } else {
          setMessageText("");
          setChatPendingFile(null);
        }
      } else {
        setChatAttachmentError(res.error || "Gagal mengirim pesan.");
      }
    } catch (err: any) {
      setChatAttachmentError(err?.message || "Terjadi kesalahan saat mengirim pesan.");
    } finally {
      setIsSendingChat(false);
    }
  };

  const handleAcceptDecline = async () => {
    if (
      !window.confirm(
        "Apakah Anda yakin ingin menerima penolakan penawaran ini? Status lamaran kandidat akan diubah menjadi REJECTED.",
      )
    ) {
      return;
    }
    const { resolveOfferDeclined } =
      await import("@/app/actions/candidate-application");
    const res = await resolveOfferDeclined(application.id, "ACCEPT_DECLINE");
    if (res.success) {
      window.alert(
        "Penolakan kandidat telah diterima. Lamaran berstatus REJECTED.",
      );
      router.push(`/dashboard/job-openings/${job.id}?tab=pipeline`);
    } else {
      window.alert(res.error || "Gagal memproses penolakan.");
    }
  };

  const handleInterviewFileUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (file) {
      processUploadedFile(file, (data) => setInterviewFile(data));
    }
  };

  const handleInterviewFileDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processUploadedFile(file, (data) => setInterviewFile(data));
    }
  };

  const handleInterviewResultFileUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (file) {
      processUploadedFile(file, (data) => setInterviewResultFile(data));
    }
  };

  const handleInterviewResultFileDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processUploadedFile(file, (data) => setInterviewResultFile(data));
    }
  };

  const handleBnspFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processUploadedFile(file, (data) => setBnspFile(data));
    }
  };

  const handleBnspFileDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processUploadedFile(file, (data) => setBnspFile(data));
    }
  };

  const handlePsikotesFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processUploadedFile(file, (data) => setPsikotesFile(data));
    }
  };

  const handlePsikotesFileDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processUploadedFile(file, (data) => setPsikotesFile(data));
    }
  };

  const processUploadedFile = (
    file: File,
    callback: (data: {
      name: string;
      base64: string;
      type: string;
      file?: any;
      objectKey?: string;
    }) => void,
  ) => {
    const validTypes = [
      "application/pdf",
      "image/png",
      "image/jpeg",
      "image/jpg",
    ];
    if (!validTypes.includes(file.type)) {
      window.alert(
        "Format file tidak didukung. Harap unggah PDF, PNG, atau JPG.",
      );
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      window.alert("Ukuran file melebihi batas 5MB.");
      return;
    }

    const localPreviewUrl = URL.createObjectURL(file);
    callback({
      name: file.name,
      base64: localPreviewUrl,
      type: file.type,
      file: file,
    });
  };

  const handleTestSkillResultFileUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (file) {
      processUploadedFile(file, (data) => setTestSkillResultFile(data));
    }
  };

  const handleTestSkillResultFileDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processUploadedFile(file, (data) => setTestSkillResultFile(data));
    }
  };

  const handleTestSkillProofUpload = (
    index: number,
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (file) {
      processUploadedFile(file, (data) => {
        const newProofs = [...testSkillProofs];
        newProofs[index].file = data;
        setTestSkillProofs(newProofs);
      });
    }
  };

  const handleTestSkillProofDrop = (index: number, e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processUploadedFile(file, (data) => {
        const newProofs = [...testSkillProofs];
        newProofs[index].file = data;
        setTestSkillProofs(newProofs);
      });
    }
  };

  const handleUserInterviewFileUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (file) {
      processUploadedFile(file, (data) => setUserInterviewFile(data));
    }
  };

  const handleUserInterviewFileDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processUploadedFile(file, (data) => setUserInterviewFile(data));
    }
  };

  const handleOfferingFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processUploadedFile(file, (data) => setOfferingFile(data));
    }
  };

  const handleOfferingFileDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processUploadedFile(file, (data) => setOfferingFile(data));
    }
  };

  const handleMcuPengantarFileUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (file) {
      processUploadedFile(file, (data) => setMcuPengantarFile(data));
    }
  };

  const handleMcuPengantarFileDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processUploadedFile(file, (data) => setMcuPengantarFile(data));
    }
  };

  const handleMcuHasilFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processUploadedFile(file, (data) => setMcuHasilFile(data));
    }
  };

  const handleMcuHasilFileDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processUploadedFile(file, (data) => setMcuHasilFile(data));
    }
  };

  const handleMcuFollowUpFileUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (file) {
      processUploadedFile(file, (data) => setMcuFollowUpFile(data));
    }
  };

  const handleMcuFollowUpFileDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processUploadedFile(file, (data) => setMcuFollowUpFile(data));
    }
  };

  const handleUpdateTrainingSchedule = async () => {
    if (!trainingDate) {
      window.alert("Silakan pilih tanggal training terlebih dahulu.");
      return;
    }
    let nextHistory = trainingHistory;
    if (trainingHistory.length === 0) {
      nextHistory = [
        {
          originalDate: trainingDate,
          revisedDate: "-",
          status: "Scheduled",
          reason: "-",
        },
      ];
    } else {
      if (!trainingReason) {
        window.alert("Please provide a reason for changing the schedule.");
        return;
      }
      const newHistory = [...trainingHistory];
      const lastHistory = newHistory[newHistory.length - 1];
      newHistory[newHistory.length - 1] = {
        ...lastHistory,
        revisedDate: trainingDate,
        status: "Rescheduled",
      };
      newHistory.push({
        originalDate: trainingDate,
        revisedDate: "-",
        status: "Scheduled",
        reason: trainingReason,
      });
      nextHistory = newHistory;
      setTrainingReason("");
    }
    setTrainingHistory(nextHistory);
    const latestFile =
      trainingDocs[trainingDocs.length - 1] || trainingFile || null;
    await safeSaveApplications(
      {
        ...application,
        trainingDocs,
        trainingUser: {
          date: trainingDate,
          file: latestFile,
          history: nextHistory,
        },
      },
      true,
    );
  };

  const handleTrainingDocsUpdate = async (newDocs: any[]) => {
    setTrainingDocs(newDocs);
    const latestFile = newDocs[newDocs.length - 1] || null;
    setTrainingFile(latestFile);
    await safeSaveApplications(
      {
        ...application,
        trainingDocs: newDocs,
        trainingUser: {
          date: trainingDate,
          file: latestFile,
          history: trainingHistory,
        },
      },
      false,
    );
  };

  const handleUpdateInductionSchedule = async () => {
    if (!inductionDate) {
      window.alert("Silakan pilih tanggal induksi terlebih dahulu.");
      return;
    }
    let nextHistory = inductionHistory;
    if (inductionHistory.length === 0) {
      nextHistory = [
        {
          originalDate: inductionDate,
          revisedDate: "-",
          status: "Scheduled",
          reason: "-",
        },
      ];
    } else {
      if (!inductionReason) {
        window.alert("Please provide a reason for changing the schedule.");
        return;
      }
      const newHistory = [...inductionHistory];
      const lastHistory = newHistory[newHistory.length - 1];
      newHistory[newHistory.length - 1] = {
        ...lastHistory,
        revisedDate: inductionDate,
        status: "Rescheduled",
      };
      newHistory.push({
        originalDate: inductionDate,
        revisedDate: "-",
        status: "Scheduled",
        reason: inductionReason,
      });
      nextHistory = newHistory;
      setInductionReason("");
    }
    setInductionHistory(nextHistory);
    const latestFile =
      inductionDocs[inductionDocs.length - 1] || inductionFile || null;
    await safeSaveApplications(
      {
        ...application,
        inductionDocs,
        induction: {
          date: inductionDate,
          file: latestFile,
          history: nextHistory,
        },
      },
      true,
    );
  };

  const handleInductionDocsUpdate = async (newDocs: any[]) => {
    setInductionDocs(newDocs);
    const latestFile = newDocs[newDocs.length - 1] || null;
    setInductionFile(latestFile);
    await safeSaveApplications(
      {
        ...application,
        inductionDocs: newDocs,
        induction: {
          date: inductionDate,
          file: latestFile,
          history: inductionHistory,
        },
      },
      false,
    );
  };

  const handlePkwtFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processUploadedFile(file, (data) => setPkwtFile(data));
  };
  const handlePkwtFileDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const file = e.dataTransfer.files?.[0];
    if (file) processUploadedFile(file, (data) => setPkwtFile(data));
  };

  const handlePkwtSafetyFileUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (file) processUploadedFile(file, (data) => setPkwtSafetyFile(data));
  };
  const handlePkwtSafetyFileDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const file = e.dataTransfer.files?.[0];
    if (file) processUploadedFile(file, (data) => setPkwtSafetyFile(data));
  };

  const handlePkwtNeopFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processUploadedFile(file, (data) => setPkwtNeopFile(data));
  };
  const handlePkwtNeopFileDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const file = e.dataTransfer.files?.[0];
    if (file) processUploadedFile(file, (data) => setPkwtNeopFile(data));
  };

  const handlePkwtMcuFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processUploadedFile(file, (data) => setPkwtMcuFile(data));
  };
  const handlePkwtMcuFileDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const file = e.dataTransfer.files?.[0];
    if (file) processUploadedFile(file, (data) => setPkwtMcuFile(data));
  };

  const handleTestSkillTitleChange = (index: number, title: string) => {
    const newProofs = [...testSkillProofs];
    newProofs[index].title = title;
    setTestSkillProofs(newProofs);
  };

  const addTestSkillProof = () => {
    setTestSkillProofs([...testSkillProofs, { title: "", file: null }]);
  };

  const removeTestSkillProof = (index: number) => {
    const newProofs = [...testSkillProofs];
    newProofs.splice(index, 1);
    if (newProofs.length === 0) {
      newProofs.push({ title: "", file: null });
    }
    setTestSkillProofs(newProofs);
  };

  const renderDocumentPreview = () => {
    if (customPreviewFile) {
      const previewSrc = customPreviewFile.url || customPreviewFile.base64;
      const fileName = customPreviewFile.name;
      const isPdf =
        previewSrc?.startsWith("data:application/pdf") ||
        customPreviewFile.type === "application/pdf" ||
        previewSrc?.toLowerCase().includes(".pdf");
      const isImage =
        previewSrc?.startsWith("data:image/") ||
        customPreviewFile.type?.startsWith("image/") ||
        previewSrc?.match(/\.(jpeg|jpg|gif|png)/i) != null;

      return (
        <div className="mt-4 border border-table-border rounded-xl bg-surface-container-lowest overflow-hidden h-[500px] flex flex-col relative">
          <div className="absolute top-4 left-4 z-10 bg-primary text-white text-[10px] font-bold px-3 py-1 rounded-lg shadow-sm flex items-center gap-2">
            <span>Berkas Stage: {fileName}</span>
            <button
              onClick={() => setCustomPreviewFile(null)}
              className="ml-2 hover:bg-white/20 rounded px-1 font-bold text-white"
              title="Kembali ke profil kandidat"
            >
              ×
            </button>
          </div>
          <div className="absolute top-4 right-4 flex gap-2 z-10 bg-white/80 p-1.5 rounded-lg backdrop-blur-sm border border-outline-variant/30 shadow-sm">
            {previewSrc && (
              <a
                href={previewSrc}
                download={fileName}
                target="_blank"
                rel="noreferrer"
                className="p-1.5 hover:bg-surface-container-low rounded inline-block"
                title="Download"
              >
                <Download className="w-4 h-4 text-black" />
              </a>
            )}
          </div>

          {isPdf && previewSrc ? (
            <iframe
              src={previewSrc}
              className="w-full h-full border-none bg-white pt-10"
              title={fileName}
            />
          ) : isImage && previewSrc ? (
            <div className="w-full h-full flex items-center justify-center bg-surface-container-lowest p-4 pt-10">
              <img
                src={previewSrc}
                alt={fileName}
                className="max-w-full max-h-full object-contain shadow-sm border border-outline-variant/30 rounded"
              />
            </div>
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-surface-container-lowest p-4">
              <p className="text-sm text-on-surface-variant font-medium">
                Format file tidak didukung untuk pratinjau langsung.
              </p>
            </div>
          )}
        </div>
      );
    }

    let fileData = null;
    let fileName = "";

    switch (activeDocTab) {
      case "KTP":
        fileData = profile.fileKtp;
        fileName = "KTP";
        break;
      case "CV":
        fileData = profile.fileCv;
        fileName = "CV";
        break;
      case "Ijazah":
        fileData = profile.fileIjazah;
        fileName = "Ijazah";
        break;
      case "KK":
        fileData = profile.fileKk;
        fileName = "Kartu Keluarga";
        break;
      case "Pas Foto":
        fileData = profile.filePhoto;
        fileName = "Pas Foto";
        break;
      case "Sertifikat BNSP":
        fileData = profile.fileSertifikat;
        fileName = "Sertifikat";
        break;
    }

    if (!fileData || (!fileData.base64 && !fileData.objectKey)) {
      return (
        <div className="h-64 flex flex-col items-center justify-center text-on-surface-variant bg-surface-container-lowest rounded-xl border-2 border-dashed border-outline-variant mt-4">
          <AlertCircle className="w-8 h-8 mb-2 opacity-50" />
          <p className="text-sm font-medium">
            Dokumen {fileName} tidak diunggah oleh kandidat.
          </p>
        </div>
      );
    }

    if (isPreviewLoading) {
      return (
        <div className="mt-4 border border-table-border rounded-xl bg-surface-container-lowest overflow-hidden h-[500px] flex items-center justify-center">
          <p className="text-sm font-medium text-on-surface-variant animate-pulse">
            Memuat pratinjau dokumen...
          </p>
        </div>
      );
    }

    const previewSrc =
      activePreviewUrl ||
      (fileData.objectKey
        ? `/api/file?key=${encodeURIComponent(fileData.objectKey)}`
        : fileData.base64) ||
      "";
    if (!previewSrc) {
      return (
        <div className="h-64 flex flex-col items-center justify-center text-on-surface-variant bg-surface-container-lowest rounded-xl border-2 border-dashed border-outline-variant mt-4">
          <AlertCircle className="w-8 h-8 mb-2 opacity-50" />
          <p className="text-sm font-medium">
            Pratinjau dokumen {fileName} tidak tersedia.
          </p>
        </div>
      );
    }
    const isPdf =
      previewSrc.startsWith("data:application/pdf") ||
      fileData.type === "application/pdf" ||
      previewSrc.toLowerCase().includes(".pdf");
    const isImage =
      previewSrc.startsWith("data:image/") ||
      fileData.type?.startsWith("image/") ||
      previewSrc.match(/\.(jpeg|jpg|gif|png)/i) != null;

    return (
      <div className="mt-4 border border-table-border rounded-xl bg-surface-container-lowest overflow-hidden h-[500px] flex flex-col relative">
        <div className="absolute top-4 right-4 flex gap-2 z-10 bg-white/80 p-1.5 rounded-lg backdrop-blur-sm border border-outline-variant/30 shadow-sm">
          <a
            href={previewSrc}
            target="_blank"
            rel="noreferrer"
            title="Buka ukuran penuh di tab baru"
            className="p-1.5 hover:bg-surface-container-low rounded inline-block"
          >
            <Search className="w-4 h-4 text-black" />
          </a>
          <a
            href={
              previewSrc.startsWith("/api/file?") && !previewSrc.includes("download=")
                ? `${previewSrc}&download=1`
                : previewSrc
            }
            download={fileName}
            target="_blank"
            rel="noreferrer"
            title="Unduh dokumen"
            className="p-1.5 hover:bg-surface-container-low rounded inline-block"
          >
            <Download className="w-4 h-4 text-black" />
          </a>
          <button
            type="button"
            title="Cetak dokumen"
            onClick={() => {
              const win = window.open(previewSrc, "_blank", "noopener,noreferrer");
              if (win) {
                win.addEventListener("load", () => win.print());
              }
            }}
            className="p-1.5 hover:bg-surface-container-low rounded cursor-pointer"
          >
            <Printer className="w-4 h-4 text-black" />
          </button>
        </div>

        {isPdf ? (
          <iframe
            src={previewSrc}
            className="w-full h-full border-none bg-white"
            title={fileName}
          />
        ) : isImage ? (
          <div className="w-full h-full flex items-center justify-center bg-surface-container-lowest p-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewSrc}
              alt={fileName}
              className="max-w-full max-h-full object-contain shadow-sm border border-outline-variant/30 rounded"
            />
          </div>
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-surface-container-lowest p-4">
            <p className="text-sm text-on-surface-variant font-medium">
              Format file tidak didukung untuk preview langsung.
            </p>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA] -m-8 p-8 font-sans text-black">
      {/* Top Navigation Bar */}
      <div className="flex justify-between items-center mb-8 border-b border-table-border pb-4">
        <div className="flex items-center gap-4">
          <button
            onClick={() => router.push(`/dashboard/job-openings/${job.id}?tab=pipeline`)}
            className="p-2 bg-white border border-table-border rounded-lg hover:bg-surface-container-low transition-colors"
            title="Back to Pipeline"
          >
            <ArrowLeft className="w-5 h-5 text-on-surface-variant" />
          </button>
          <div>
            <p className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider mb-1">
              Reviewing Candidate
            </p>
            <h2 className="text-xl font-bold text-black flex items-center gap-2">
              {profile.fullName}{" "}
              <span className="text-on-surface-variant font-normal">—</span>{" "}
              {job.positionName || job.position?.name}
              {isArchived ? (
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700 border border-rose-200 uppercase tracking-wide">
                  Archived (Ditolak)
                </span>
              ) : application.currentStageId === "Hired" ||
              (application.status === "HIRED" &&
                !application.currentStageId) ? (
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-green-100 text-green-700 border border-green-200 uppercase tracking-wide">
                  Active Employee
                </span>
              ) : application.status === "HIRED" ? (
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-700 border border-blue-200 uppercase tracking-wide">
                  Hired (Onboarding)
                </span>
              ) : currentStageSla.isOverdue ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-red-700 border border-red-200 uppercase tracking-wide">
                  <AlertCircle className="w-3 h-3" /> SLA Overdue
                  {currentStageSla.overdueDays > 0
                    ? ` H+${currentStageSla.overdueDays}`
                    : ""}
                </span>
              ) : null}
              {profile?.isBlacklisted && (
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-800 text-white uppercase tracking-wide">
                  Blacklisted
                </span>
              )}
            </h2>
          </div>
        </div>

        <div className="flex gap-3 items-center">
          {!isArchived && (
            <button
              onClick={handleDraftMark}
              className="px-5 py-2 border border-outline-variant bg-white text-on-surface hover:bg-surface-container-low font-semibold rounded-lg text-sm transition-colors flex items-center gap-1.5 shadow-sm"
            >
              <Save className="w-4 h-4" /> Save as Draft
            </button>
          )}

          <button
            onClick={() => setShowActionModal(true)}
            className="px-5 py-2 bg-primary hover:bg-primary-container text-white font-semibold rounded-lg text-sm transition-colors flex items-center gap-1.5 shadow-sm"
          >
            Action <ChevronDown className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Archived Candidate Alert Banner */}
      {isArchived && (
        <div className="mb-6 p-4 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-3.5 text-rose-900 shadow-xs">
          <Ban className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <div className="flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h4 className="font-bold text-sm text-rose-900">
                Kandidat Berstatus Terarsip (Ditolak)
              </h4>
              {rejectionDate && (
                <span className="text-xs text-rose-700 font-medium">
                  • Ditolak pada:{" "}
                  {new Date(rejectionDate).toLocaleDateString("id-ID", {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })}
                </span>
              )}
            </div>
            <p className="text-xs text-rose-800 mt-1">
              <span className="font-semibold">Alasan Penolakan:</span> {rejectionReason}
            </p>
            <p className="text-[11px] text-rose-700 mt-1 italic">
              Seluruh aksi pemindahan status dan pemajuan tahapan seleksi dinonaktifkan demi menjaga integritas pipeline rekrutmen dan audit trail.
            </p>
          </div>
        </div>
      )}

      {/* Breadcrumbs & Title */}
      <div className="mb-6">
        <div className="flex items-center text-sm text-on-surface-variant mb-2">
          <button
            onClick={() => router.push(`/dashboard/job-openings/${job.id}?tab=pipeline`)}
            className="hover:text-primary transition-colors"
          >
            Verification
          </button>
          <ChevronRight className="w-4 h-4 mx-1" />
          <span className="text-black font-semibold">
            {currentStageName} Workflow
          </span>
        </div>
        <h1 className="text-3xl font-extrabold text-black tracking-tight">
          {isAdministration
            ? "Advanced Document Verification"
            : `${currentStageName} Verification`}
        </h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left Column */}
        <div className="space-y-6 flex flex-col">
          {/* Progressive Track Record Accordions for Active (Pre-Hired) Stages */}
          {!isCandidateHired && currentStageOrder > 1 && (
            <HiredCandidateStageAccordions
              key={`progress-${application.currentStageId}`}
              mode="progress"
              maxVisibleStage={currentStageOrder - 1}
              currentStageId={application.currentStageId}
              currentStageLabel={currentStageName}
              application={application}
              jobTimeline={effectiveTimeline}
              history={application.history || []}
              requiresBnsp={jobRequiresBnsp}
              requiresSkillTest={jobRequiresSkillTest}
              bnspData={{
                skema,
                certNumber,
                issueDate,
                expiryDate,
                isApproved,
                file: bnspFile,
              }}
              hrInterviewData={{
                result: interviewResult,
                date: interviewDate,
                feedback: interviewFeedback,
                file: interviewFile,
                resultFile: interviewResultFile,
              }}
              psikotesData={{
                result: psikotesResult,
                date: psikotesDate,
                file: psikotesFile,
              }}
              testSkillData={{
                date: testSkillDate,
                videoLink: testSkillVideoLink,
                proofs: testSkillProofs,
                resultFile: testSkillResultFile,
              }}
              userInterviewData={{
                result: userInterviewResult,
                date: userInterviewDate,
                feedback: userInterviewFeedback,
                file: userInterviewFile,
              }}
              offeringData={{
                date: offeringDate,
                file: offeringFile,
              }}
              mcuData={{
                date: mcuDate,
                pengantarFile: mcuPengantarFile,
                hasilFile: mcuHasilFile,
                followUpFile: mcuFollowUpFile,
              }}
              trainingData={{
                date: trainingDate,
                history: trainingHistory,
              }}
              inductionData={{
                date: inductionDate,
                history: inductionHistory,
              }}
              trainingDocs={trainingDocs}
              inductionDocs={inductionDocs}
              pkwtDocs={pkwtDocs}
              onPreviewFile={handleOpenDocumentPreview}
            />
          )}

          {/* Section 1: Full Accordion for Hired Candidates OR Dynamic based on Stage */}
          <fieldset
            disabled={isArchived}
            className={isArchived ? "opacity-75 pointer-events-none select-none min-w-0" : "min-w-0"}
          >
          {isCandidateHired ? (
            <HiredCandidateStageAccordions
              application={application}
              jobTimeline={effectiveTimeline}
              history={application.history || []}
              currentStageId={application.currentStageId}
              requiresBnsp={jobRequiresBnsp}
              requiresSkillTest={jobRequiresSkillTest}
              bnspData={{
                skema,
                certNumber,
                issueDate,
                expiryDate,
                isApproved,
                file: bnspFile,
              }}
              hrInterviewData={{
                result: interviewResult,
                date: interviewDate,
                feedback: interviewFeedback,
                file: interviewFile,
                resultFile: interviewResultFile,
              }}
              psikotesData={{
                result: psikotesResult,
                date: psikotesDate,
                file: psikotesFile,
              }}
              testSkillData={{
                date: testSkillDate,
                videoLink: testSkillVideoLink,
                proofs: testSkillProofs,
                resultFile: testSkillResultFile,
              }}
              userInterviewData={{
                result: userInterviewResult,
                date: userInterviewDate,
                feedback: userInterviewFeedback,
                file: userInterviewFile,
              }}
              offeringData={{
                date: offeringDate,
                file: offeringFile,
              }}
              mcuData={{
                date: mcuDate,
                pengantarFile: mcuPengantarFile,
                hasilFile: mcuHasilFile,
                followUpFile: mcuFollowUpFile,
              }}
              trainingData={{
                date: trainingDate,
                history: trainingHistory,
              }}
              onTrainingDateSave={async (newDate) => {
                setTrainingDate(newDate);
                const nextHistory =
                  trainingHistory.length === 0
                    ? [
                        {
                          originalDate: newDate,
                          revisedDate: "-",
                          status: "Scheduled",
                          reason: "-",
                        },
                      ]
                    : [
                        ...trainingHistory.slice(0, -1),
                        {
                          ...trainingHistory[trainingHistory.length - 1],
                          revisedDate: newDate,
                          status: "Rescheduled",
                        },
                        {
                          originalDate: newDate,
                          revisedDate: "-",
                          status: "Scheduled",
                          reason: "Diperbarui dari Rekapitulasi",
                        },
                      ];
                setTrainingHistory(nextHistory);
                await safeSaveApplications(
                  {
                    ...application,
                    trainingDocs,
                    trainingUser: {
                      date: newDate,
                      file: trainingDocs[trainingDocs.length - 1] || trainingFile || null,
                      history: nextHistory,
                    },
                  },
                  false,
                );
              }}
              inductionData={{
                date: inductionDate,
                history: inductionHistory,
              }}
              onInductionDateSave={async (newDate) => {
                setInductionDate(newDate);
                const nextHistory =
                  inductionHistory.length === 0
                    ? [
                        {
                          originalDate: newDate,
                          revisedDate: "-",
                          status: "Scheduled",
                          reason: "-",
                        },
                      ]
                    : [
                        ...inductionHistory.slice(0, -1),
                        {
                          ...inductionHistory[inductionHistory.length - 1],
                          revisedDate: newDate,
                          status: "Rescheduled",
                        },
                        {
                          originalDate: newDate,
                          revisedDate: "-",
                          status: "Scheduled",
                          reason: "Diperbarui dari Rekapitulasi",
                        },
                      ];
                setInductionHistory(nextHistory);
                await safeSaveApplications(
                  {
                    ...application,
                    inductionDocs,
                    induction: {
                      date: newDate,
                      file: inductionDocs[inductionDocs.length - 1] || inductionFile || null,
                      history: nextHistory,
                    },
                  },
                  false,
                );
              }}
              trainingDocs={trainingDocs}
              onTrainingDocsChange={handleTrainingDocsUpdate}
              inductionDocs={inductionDocs}
              onInductionDocsChange={handleInductionDocsUpdate}
              pkwtDocs={pkwtDocs}
              onPkwtDocsChange={(newDocs) => {
                setPkwtDocs(newDocs);
                safeSaveApplications(
                  { ...application, pkwtDocs: newDocs },
                  false,
                );
              }}
              onPreviewFile={handleOpenDocumentPreview}
            />
          ) : isAdministration ? (
            <div className="bg-white rounded-2xl shadow-sm border border-table-border p-6 flex-1">
              <h3 className="text-lg font-bold text-black flex items-center gap-2 mb-6">
                <CheckCircle className="w-5 h-5 text-blue-600" />{" "}
                {jobRequiresBnsp
                  ? "1. Sertifikat BNSP Validation"
                  : "1. CV Screening & Verifikasi Administrasi"}
              </h3>

              {!jobRequiresBnsp ? (
                <div className="space-y-5">
                  <div className="p-4 rounded-xl bg-blue-50/80 border border-blue-200 text-xs text-blue-900 leading-relaxed">
                    <p className="font-bold text-sm text-blue-950 mb-1">
                      Sertifikasi BNSP Tidak Diwajibkan untuk Lowongan Ini
                    </p>
                    <p>
                      Lowongan ini dibuat tanpa mewajibkan Sertifikat BNSP. Silakan tinjau kelengkapan dokumen administrasi kandidat (KTP, CV, Ijazah, KK, Pas Foto) pada panel <strong>Document Preview</strong> di sebelah kanan, kemudian klik tombol di bawah untuk menyetujui kandidat lolos tahap CV Screening.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleToggleApprove}
                    className={`w-full py-3.5 rounded-xl text-sm font-bold flex justify-center items-center gap-2 transition-colors border ${
                      isApproved
                        ? "bg-green-50 text-green-700 border-green-200"
                        : "bg-surface-container-low text-on-surface-variant border-outline-variant hover:bg-surface-container"
                    }`}
                  >
                    {isApproved && <CheckCircle className="w-5 h-5" />}
                    {isApproved
                      ? "CV Screening Lolos (Approved)"
                      : "Setujui Lolos CV Screening"}
                  </button>
                </div>
              ) : (
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
                {/* Upload Bukti File Validasi BNSP */}
                <div className="space-y-4">
                  <label className="block text-sm font-bold text-black mb-3">
                    Upload Bukti File Validasi BNSP{" "}
                    <span className="text-red-500">*</span>
                  </label>
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                    }}
                    onDrop={handleBnspFileDrop}
                    className="relative border-2 border-dashed border-outline-variant hover:border-primary/50 hover:bg-surface-container-low transition-colors rounded-xl p-8 flex flex-col items-center justify-center text-center bg-surface-container-lowest"
                  >
                    <input
                      type="file"
                      className="absolute inset-0 opacity-0 cursor-pointer"
                      accept=".pdf, .png, .jpg, .jpeg"
                      onChange={handleBnspFileUpload}
                    />
                    <UploadCloud className="w-10 h-10 text-on-surface-variant mb-3" />
                    <p className="text-base font-semibold text-black mb-1">
                      Drag & Drop file bukti validasi BNSP
                    </p>
                    <p className="text-sm text-on-surface-variant">
                      atau klik area ini untuk menelusuri komputer Anda
                    </p>
                    <p className="text-xs text-on-surface-variant mt-2 font-mono">
                      PDF, PNG, JPG, JPEG (Max 5MB)
                    </p>
                  </div>

                  {bnspFile && (
                    <div className="mt-4 border border-outline-variant rounded-xl overflow-hidden h-[300px] relative group">
                      {bnspFile.type === "application/pdf" ? (
                        <iframe
                          src={bnspFile.base64}
                          className="w-full h-full border-none bg-white"
                          title="Bukti BNSP"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center bg-surface-container-lowest p-2">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={bnspFile.base64}
                            alt="Bukti BNSP"
                            className="max-w-full max-h-full object-contain"
                          />
                        </div>
                      )}
                      <div className="absolute bottom-0 left-0 right-0 bg-black/60 text-white text-xs px-3 py-2 truncate backdrop-blur-sm">
                        {bnspFile.name}
                      </div>
                    </div>
                  )}
                </div>

                {/* BNSP Form */}
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-on-surface-variant uppercase tracking-wider mb-1.5">
                      Skema Sertifikasi (Certification Scheme){" "}
                      <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={skema}
                      onChange={(e) => setSkema(e.target.value)}
                      className="w-full px-4 py-2.5 border border-outline-variant rounded-xl text-sm focus:ring-1 focus:ring-primary focus:border-primary outline-none bg-white"
                    >
                      <option value="">Pilih Skema Sertifikasi...</option>
                      {masterSkema.map((s) => (
                        <option key={s.id} value={s.name}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-on-surface-variant uppercase tracking-wider mb-1.5">
                        Issue Date (Tanggal Keluar){" "}
                        <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="date"
                        value={issueDate}
                        onChange={(e) => setIssueDate(e.target.value)}
                        className="w-full px-4 py-2.5 border border-outline-variant rounded-xl text-sm focus:ring-1 focus:ring-primary focus:border-primary outline-none text-black"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-on-surface-variant uppercase tracking-wider mb-1.5">
                        Expiry Date (Tanggal Habis){" "}
                        <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="date"
                        value={expiryDate}
                        onChange={(e) => setExpiryDate(e.target.value)}
                        className="w-full px-4 py-2.5 border border-outline-variant rounded-xl text-sm focus:ring-1 focus:ring-primary focus:border-primary outline-none text-black"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-on-surface-variant uppercase tracking-wider mb-1.5">
                      Certificate Number <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={certNumber}
                      onChange={(e) => setCertNumber(e.target.value)}
                      placeholder="e.g. CERT-BNSP-88291-ME"
                      className="w-full px-4 py-2.5 border border-outline-variant rounded-xl text-sm font-mono focus:ring-1 focus:ring-primary focus:border-primary outline-none"
                    />
                  </div>

                  <div className="pt-2 flex items-center justify-between text-xs font-bold text-blue-600">
                    <div className="flex-1 h-1.5 bg-surface-container rounded-full overflow-hidden mr-4">
                      <div
                        className="h-full bg-blue-600 rounded-full"
                        style={{
                          width:
                            skema && issueDate && expiryDate && certNumber
                              ? "100%"
                              : skema || certNumber
                                ? "50%"
                                : "0%",
                        }}
                      ></div>
                    </div>
                    {skema && issueDate && expiryDate && certNumber
                      ? "100% Verified"
                      : "Pending Verification"}
                  </div>

                  <button
                    type="button"
                    onClick={handleToggleApprove}
                    className={`w-full mt-2 py-3 rounded-xl text-sm font-bold flex justify-center items-center gap-2 transition-colors border ${
                      isApproved
                        ? "bg-green-50 text-green-700 border-green-200"
                        : "bg-surface-container-low text-on-surface-variant border-outline-variant hover:bg-surface-container"
                    }`}
                  >
                    {isApproved && <CheckCircle className="w-5 h-5" />}
                    {isApproved ? "BNSP Valid (Approved)" : "Mark as Approved"}
                  </button>
                </div>
              </div>
              )}
            </div>
          ) : isHrInterview ? (
            <div className="bg-white rounded-2xl shadow-sm border border-table-border p-6 flex-1">
              <h3 className="text-lg font-bold text-black flex items-center gap-2 mb-6">
                <CheckCircle className="w-5 h-5 text-blue-600" /> 1. Interview
                Assessment (HR)
              </h3>

              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-on-surface-variant uppercase tracking-wider mb-1.5">
                      Result Status <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={interviewResult}
                      onChange={(e) => setInterviewResult(e.target.value)}
                      className="w-full px-4 py-2.5 border border-outline-variant rounded-xl text-sm focus:ring-1 focus:ring-primary focus:border-primary outline-none bg-white"
                    >
                      <option value="">Pilih Status...</option>
                      <option value="Competent">Competent</option>
                      <option value="Not Interest">Not Interest</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-on-surface-variant uppercase tracking-wider mb-1.5">
                      Tanggal Interview <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="date"
                      value={interviewDate}
                      onChange={(e) => setInterviewDate(e.target.value)}
                      className="w-full px-4 py-2.5 border border-outline-variant rounded-xl text-sm focus:ring-1 focus:ring-primary focus:border-primary outline-none text-black"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-on-surface-variant uppercase tracking-wider mb-1.5">
                    Interviewer Feedback <span className="text-red-500">*</span>
                  </label>
                  <textarea
                    value={interviewFeedback}
                    onChange={(e) => setInterviewFeedback(e.target.value)}
                    rows={4}
                    placeholder="Tuliskan catatan atau feedback dari proses interview..."
                    className="w-full px-4 py-2.5 border border-outline-variant rounded-xl text-sm focus:ring-1 focus:ring-primary focus:border-primary outline-none text-black"
                  />
                </div>

                <div className="border-t border-table-border pt-4 mt-4">
                  <label className="block text-sm font-bold text-black mb-3">
                    Upload Bukti Interview HR{" "}
                    <span className="text-red-500">*</span>
                  </label>
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                    }}
                    onDrop={handleInterviewFileDrop}
                    className="relative border-2 border-dashed border-outline-variant hover:border-primary/50 hover:bg-surface-container-low transition-colors rounded-xl p-8 flex flex-col items-center justify-center text-center bg-surface-container-lowest"
                  >
                    <input
                      type="file"
                      className="absolute inset-0 opacity-0 cursor-pointer"
                      accept=".pdf, .png, .jpg, .jpeg"
                      onChange={handleInterviewFileUpload}
                    />
                    <UploadCloud className="w-10 h-10 text-on-surface-variant mb-3" />
                    <p className="text-base font-semibold text-black mb-1">
                      Drag & Drop file bukti interview
                    </p>
                    <p className="text-sm text-on-surface-variant">
                      atau klik area ini untuk menelusuri komputer Anda
                    </p>
                    <p className="text-xs text-on-surface-variant mt-2 font-mono">
                      PDF, PNG, JPG, JPEG (Max 5MB)
                    </p>
                  </div>

                  {interviewFile && (
                    <div className="mt-4 border border-outline-variant rounded-xl overflow-hidden h-[300px] relative group">
                      {interviewFile.type === "application/pdf" ? (
                        <iframe
                          src={interviewFile.base64}
                          className="w-full h-full border-none bg-white"
                          title="Bukti Interview"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center bg-surface-container-lowest p-2">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={interviewFile.base64}
                            alt="Bukti"
                            className="max-w-full max-h-full object-contain"
                          />
                        </div>
                      )}
                      <div className="absolute bottom-0 left-0 right-0 bg-black/60 text-white text-xs px-3 py-2 truncate backdrop-blur-sm">
                        {interviewFile.name}
                      </div>
                    </div>
                  )}
                </div>

                <div className="border-t border-table-border pt-4 mt-4">
                  <label className="block text-sm font-bold text-black mb-3">
                    Upload Hasil Penilaian Interview{" "}
                    <span className="text-red-500">*</span>
                  </label>
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                    }}
                    onDrop={handleInterviewResultFileDrop}
                    className="relative border-2 border-dashed border-outline-variant hover:border-primary/50 hover:bg-surface-container-low transition-colors rounded-xl p-8 flex flex-col items-center justify-center text-center bg-surface-container-lowest"
                  >
                    <input
                      type="file"
                      className="absolute inset-0 opacity-0 cursor-pointer"
                      accept=".pdf, .png, .jpg, .jpeg"
                      onChange={handleInterviewResultFileUpload}
                    />
                    <UploadCloud className="w-10 h-10 text-on-surface-variant mb-3" />
                    <p className="text-base font-semibold text-black mb-1">
                      Drag & Drop dokumen hasil penilaian interview
                    </p>
                    <p className="text-sm text-on-surface-variant">
                      atau klik area ini untuk menelusuri komputer Anda
                    </p>
                    <p className="text-xs text-on-surface-variant mt-2 font-mono">
                      PDF, PNG, JPG, JPEG (Max 5MB)
                    </p>
                  </div>

                  {interviewResultFile && (
                    <div className="mt-4 border border-outline-variant rounded-xl overflow-hidden h-[300px] relative group">
                      {interviewResultFile.type === "application/pdf" ? (
                        <iframe
                          src={interviewResultFile.base64}
                          className="w-full h-full border-none bg-white"
                          title="Hasil Penilaian Interview"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center bg-surface-container-lowest p-2">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={interviewResultFile.base64}
                            alt="Hasil Penilaian"
                            className="max-w-full max-h-full object-contain"
                          />
                        </div>
                      )}
                      <div className="absolute bottom-0 left-0 right-0 bg-black/60 text-white text-xs px-3 py-2 truncate backdrop-blur-sm">
                        {interviewResultFile.name}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : isPsikotes ? (
            <div className="bg-white rounded-2xl shadow-sm border border-table-border p-6 flex-1">
              <h3 className="text-lg font-bold text-black flex items-center gap-2 mb-6">
                <CheckCircle className="w-5 h-5 text-blue-600" /> 1. Psikotes
                Detail
              </h3>

              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-on-surface-variant uppercase tracking-wider mb-1.5">
                      Hasil Psikotes <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={psikotesResult}
                      onChange={(e) => setPsikotesResult(e.target.value)}
                      className="w-full px-4 py-2.5 border border-outline-variant rounded-xl text-sm focus:ring-1 focus:ring-primary focus:border-primary outline-none bg-white"
                    >
                      <option value="">Pilih Hasil...</option>
                      <option value="Approve">Approve</option>
                      <option value="Not Interest">Not Interest</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-on-surface-variant uppercase tracking-wider mb-1.5">
                      Tanggal Psikotes <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="date"
                      value={psikotesDate}
                      onChange={(e) => setPsikotesDate(e.target.value)}
                      className="w-full px-4 py-2.5 border border-outline-variant rounded-xl text-sm focus:ring-1 focus:ring-primary focus:border-primary outline-none text-black"
                    />
                  </div>
                </div>

                <div className="border-t border-table-border pt-4 mt-4">
                  <label className="block text-sm font-bold text-black mb-3">
                    Upload Bukti Hasil Psikotes{" "}
                    <span className="text-red-500">*</span>
                  </label>
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                    }}
                    onDrop={handlePsikotesFileDrop}
                    className="relative border-2 border-dashed border-outline-variant hover:border-primary/50 hover:bg-surface-container-low transition-colors rounded-xl p-8 flex flex-col items-center justify-center text-center bg-surface-container-lowest"
                  >
                    <input
                      type="file"
                      className="absolute inset-0 opacity-0 cursor-pointer"
                      accept=".pdf, .png, .jpg, .jpeg"
                      onChange={handlePsikotesFileUpload}
                    />
                    <UploadCloud className="w-10 h-10 text-on-surface-variant mb-3" />
                    <p className="text-base font-semibold text-black mb-1">
                      Drag & Drop dokumen hasil psikotes
                    </p>
                    <p className="text-sm text-on-surface-variant">
                      atau klik area ini untuk menelusuri komputer Anda
                    </p>
                    <p className="text-xs text-on-surface-variant mt-2 font-mono">
                      PDF, PNG, JPG, JPEG (Max 5MB)
                    </p>
                  </div>

                  {psikotesFile && (
                    <div className="mt-4 border border-outline-variant rounded-xl overflow-hidden h-[300px] relative group">
                      {psikotesFile.type === "application/pdf" ? (
                        <iframe
                          src={psikotesFile.base64}
                          className="w-full h-full border-none bg-white"
                          title="Bukti Psikotes"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center bg-surface-container-lowest p-2">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={psikotesFile.base64}
                            alt="Bukti"
                            className="max-w-full max-h-full object-contain"
                          />
                        </div>
                      )}
                      <div className="absolute bottom-0 left-0 right-0 bg-black/60 text-white text-xs px-3 py-2 truncate backdrop-blur-sm">
                        {psikotesFile.name}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : isTestSkill ? (
            <div className="bg-white rounded-2xl shadow-sm border border-table-border p-6 flex-1">
              <h3 className="text-lg font-bold text-black flex items-center gap-2 mb-6">
                <CheckCircle className="w-5 h-5 text-blue-600" /> 1. Technical
                Assessment Data
              </h3>

              <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-on-surface-variant uppercase tracking-wider mb-1.5">
                      Tanggal Test Skill <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="date"
                      value={testSkillDate}
                      onChange={(e) => setTestSkillDate(e.target.value)}
                      className="w-full px-4 py-2.5 border border-outline-variant rounded-xl text-sm focus:ring-1 focus:ring-primary focus:border-primary outline-none text-black"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-on-surface-variant uppercase tracking-wider mb-1.5">
                      Link Video Test Skill
                    </label>
                    <input
                      type="text"
                      value={testSkillVideoLink}
                      onChange={(e) => setTestSkillVideoLink(e.target.value)}
                      placeholder="https://..."
                      className="w-full px-4 py-2.5 border border-outline-variant rounded-xl text-sm focus:ring-1 focus:ring-primary focus:border-primary outline-none text-black"
                    />
                  </div>
                </div>

                <div className="border-t border-table-border pt-6">
                  <div className="flex justify-between items-center mb-4">
                    <label className="block text-sm font-bold text-black">
                      Bukti Test Skill
                    </label>
                    <button
                      onClick={addTestSkillProof}
                      className="text-xs font-bold text-blue-600 hover:underline flex items-center gap-1"
                    >
                      + Tambah Bukti
                    </button>
                  </div>

                  <div className="space-y-4">
                    {testSkillProofs.map((proof, index) => (
                      <div
                        key={index}
                        className="flex flex-col gap-3 p-4 bg-surface-container-lowest border border-outline-variant rounded-xl relative"
                      >
                        {testSkillProofs.length > 1 && (
                          <button
                            onClick={() => removeTestSkillProof(index)}
                            className="absolute top-3 right-3 text-red-500 hover:text-red-700 transition-colors"
                          >
                            <XCircle className="w-4 h-4" />
                          </button>
                        )}
                        <div>
                          <label className="block text-xs font-bold text-on-surface-variant uppercase tracking-wider mb-1.5">
                            Title (Nama Bukti)
                          </label>
                          <input
                            type="text"
                            value={proof.title}
                            onChange={(e) =>
                              handleTestSkillTitleChange(index, e.target.value)
                            }
                            placeholder="e.g., Hasil Koding, Screenshot Desain..."
                            className="w-full px-4 py-2.5 border border-outline-variant rounded-xl text-sm focus:ring-1 focus:ring-primary focus:border-primary outline-none text-black bg-white"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-on-surface-variant uppercase tracking-wider mb-1.5">
                            File Bukti
                          </label>
                          <div
                            onDragOver={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                            }}
                            onDrop={(e) => handleTestSkillProofDrop(index, e)}
                            className="relative border-2 border-dashed border-outline-variant hover:border-primary/50 hover:bg-surface-container-low transition-colors rounded-xl p-6 flex flex-col items-center justify-center text-center bg-white"
                          >
                            <input
                              type="file"
                              className="absolute inset-0 opacity-0 cursor-pointer"
                              accept=".pdf, .png, .jpg, .jpeg"
                              onChange={(e) =>
                                handleTestSkillProofUpload(index, e)
                              }
                            />
                            <UploadCloud className="w-8 h-8 text-on-surface-variant mb-2" />
                            <p className="text-sm font-semibold text-black mb-1">
                              Drag & Drop file di sini
                            </p>
                            <p className="text-xs text-on-surface-variant">
                              atau klik untuk memilih file (PDF, PNG, JPG)
                            </p>
                          </div>

                          {proof.file && (
                            <div className="mt-4 border border-outline-variant rounded-xl overflow-hidden h-[250px] relative group">
                              {proof.file.type === "application/pdf" ? (
                                <iframe
                                  src={proof.file.base64}
                                  className="w-full h-full border-none bg-white"
                                  title={proof.title || "Bukti"}
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center bg-surface-container-lowest p-2">
                                  {/* eslint-disable-next-line @next/next/no-img-element */}
                                  <img
                                    src={proof.file.base64}
                                    alt={proof.title || "Bukti"}
                                    className="max-w-full max-h-full object-contain"
                                  />
                                </div>
                              )}
                              <div className="absolute bottom-0 left-0 right-0 bg-black/60 text-white text-xs px-3 py-2 truncate backdrop-blur-sm">
                                {proof.file.name}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="border-t border-table-border pt-6">
                  <label className="block text-sm font-bold text-black mb-3">
                    Upload File Hasil Penilaian Test Skill
                  </label>
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                    }}
                    onDrop={handleTestSkillResultFileDrop}
                    className="relative border-2 border-dashed border-outline-variant hover:border-primary/50 hover:bg-surface-container-low transition-colors rounded-xl p-8 flex flex-col items-center justify-center text-center bg-surface-container-lowest"
                  >
                    <input
                      type="file"
                      className="absolute inset-0 opacity-0 cursor-pointer"
                      accept=".pdf, .png, .jpg, .jpeg"
                      onChange={handleTestSkillResultFileUpload}
                    />
                    <UploadCloud className="w-10 h-10 text-on-surface-variant mb-3" />
                    <p className="text-base font-semibold text-black mb-1">
                      Drag & Drop dokumen hasil penilaian
                    </p>
                    <p className="text-sm text-on-surface-variant">
                      atau klik area ini untuk menelusuri komputer Anda
                    </p>
                    <p className="text-xs text-on-surface-variant mt-2 font-mono">
                      PDF, PNG, JPG (Max 5MB)
                    </p>
                  </div>

                  {testSkillResultFile && (
                    <div className="mt-4 border border-outline-variant rounded-xl overflow-hidden h-[300px]">
                      {testSkillResultFile.type === "application/pdf" ? (
                        <iframe
                          src={testSkillResultFile.base64}
                          className="w-full h-full border-none"
                          title="Bukti Hasil Penilaian"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center bg-surface-container-lowest p-2">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={testSkillResultFile.base64}
                            alt="Bukti Hasil Penilaian"
                            className="max-w-full max-h-full object-contain"
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : isUserInterview ? (
            <div className="bg-white rounded-2xl shadow-sm border border-table-border p-6 flex-1">
              <h3 className="text-lg font-bold text-black flex items-center gap-2 mb-6">
                <CheckCircle className="w-5 h-5 text-blue-600" /> 1. Interview
                Assessment (User)
              </h3>

              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-on-surface-variant uppercase tracking-wider mb-1.5">
                      Result Status <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={userInterviewResult}
                      onChange={(e) => setUserInterviewResult(e.target.value)}
                      className="w-full px-4 py-2.5 border border-outline-variant rounded-xl text-sm focus:ring-1 focus:ring-primary focus:border-primary outline-none bg-white"
                    >
                      <option value="">Pilih Status...</option>
                      <option value="Approve">Approve</option>
                      <option value="Not Interest">Not Interest</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-on-surface-variant uppercase tracking-wider mb-1.5">
                      Tanggal Interview <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="date"
                      value={userInterviewDate}
                      onChange={(e) => setUserInterviewDate(e.target.value)}
                      className="w-full px-4 py-2.5 border border-outline-variant rounded-xl text-sm focus:ring-1 focus:ring-primary focus:border-primary outline-none text-black"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-on-surface-variant uppercase tracking-wider mb-1.5">
                    Interviewer Notes <span className="text-red-500">*</span>
                  </label>
                  <textarea
                    value={userInterviewFeedback}
                    onChange={(e) => setUserInterviewFeedback(e.target.value)}
                    rows={4}
                    placeholder="Tuliskan catatan atau feedback dari proses interview user..."
                    className="w-full px-4 py-2.5 border border-outline-variant rounded-xl text-sm focus:ring-1 focus:ring-primary focus:border-primary outline-none text-black"
                  />
                </div>

                <div className="border-t border-table-border pt-4 mt-4">
                  <label className="block text-sm font-bold text-black mb-3">
                    Upload File Hasil Penilaian Interview{" "}
                    <span className="text-red-500">*</span>
                  </label>
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                    }}
                    onDrop={handleUserInterviewFileDrop}
                    className="relative border-2 border-dashed border-outline-variant hover:border-primary/50 hover:bg-surface-container-low transition-colors rounded-xl p-8 flex flex-col items-center justify-center text-center bg-surface-container-lowest"
                  >
                    <input
                      type="file"
                      className="absolute inset-0 opacity-0 cursor-pointer"
                      accept=".pdf, .png, .jpg, .jpeg"
                      onChange={handleUserInterviewFileUpload}
                    />
                    <UploadCloud className="w-10 h-10 text-on-surface-variant mb-3" />
                    <p className="text-base font-semibold text-black mb-1">
                      Drag & Drop file penilaian user
                    </p>
                    <p className="text-sm text-on-surface-variant">
                      atau klik area ini untuk menelusuri komputer Anda
                    </p>
                    <p className="text-xs text-on-surface-variant mt-2 font-mono">
                      PDF, PNG, JPG, JPEG (Max 5MB)
                    </p>
                  </div>

                  {userInterviewFile && (
                    <div className="mt-4 border border-outline-variant rounded-xl overflow-hidden h-[300px] relative group">
                      {userInterviewFile.type === "application/pdf" ? (
                        <iframe
                          src={userInterviewFile.base64}
                          className="w-full h-full border-none bg-white"
                          title="Bukti Interview User"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center bg-surface-container-lowest p-2">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={userInterviewFile.base64}
                            alt="Bukti"
                            className="max-w-full max-h-full object-contain"
                          />
                        </div>
                      )}
                      <div className="absolute bottom-0 left-0 right-0 bg-black/60 text-white text-xs px-3 py-2 truncate backdrop-blur-sm">
                        {userInterviewFile.name}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : isOfferingLetter ? (
            <div className="bg-white rounded-2xl shadow-sm border border-table-border p-6 flex-1">
              <h3 className="text-lg font-bold text-black flex items-center gap-2 mb-6">
                <CheckCircle className="w-5 h-5 text-blue-600" /> 1. Offering
                Letter Assessment
              </h3>

              {/* Candidate Response Status Banner — hanya tampil setelah OL dikirim ke pelamar */}
              {isOfferingSentToCandidate &&
                (!application?.offeringLetter?.candidateResponse ||
                  application?.offeringLetter?.candidateResponse?.status ===
                    "PENDING") && (
                  <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 mb-4">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2 text-amber-900 font-bold text-sm">
                        <Lock className="w-5 h-5 text-amber-600 shrink-0" />
                        <span>
                          Menunggu Konfirmasi & Tanda Tangan Offering Letter dari
                          Kandidat
                        </span>
                      </div>
                      {application?.offeringLetter?.sentAt && (
                        <span className="text-xs text-amber-700 font-mono">
                          Dikirim:{" "}
                          {new Date(
                            application.offeringLetter.sentAt,
                          ).toLocaleString("id-ID")}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-amber-800 mt-1 leading-relaxed">
                      Kandidat belum menyetujui atau menandatangani dokumen
                      Offering Letter. Pemindahan ke tahap seleksi berikutnya
                      dikunci sampai kandidat mengirimkan persetujuan resmi.
                    </p>
                  </div>
                )}

              {application?.offeringLetter?.candidateResponse && (
                <div className="mb-4">
                  {application.offeringLetter.candidateResponse.status ===
                    "ACCEPTED" && (
                    <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 text-emerald-800 font-bold text-sm">
                          <CheckCircle className="w-5 h-5 text-emerald-600" />
                          <span>
                            Kandidat Menyetujui Offering Letter (Signed OL Telah
                            Diunggah)
                          </span>
                        </div>
                        <span className="text-xs text-emerald-600 font-mono">
                          {new Date(
                            application.offeringLetter.candidateResponse
                              .signedAt,
                          ).toLocaleString("id-ID")}
                        </span>
                      </div>
                      {application.offeringLetter.candidateResponse.note && (
                        <p className="text-xs text-emerald-700 mt-2 bg-white/70 p-2.5 rounded-lg border border-emerald-100">
                          <strong>Catatan Kandidat:</strong>{" "}
                          {application.offeringLetter.candidateResponse.note}
                        </p>
                      )}
                      {application.offeringLetter.candidateResponse
                        .signedFile && (
                        <div className="mt-3 flex items-center justify-between gap-3 bg-white p-3 rounded-lg border border-emerald-200">
                          <div className="flex items-center gap-2 min-w-0">
                            <FileText className="w-4 h-4 text-emerald-600 shrink-0" />
                            <span className="text-xs font-bold text-gray-900 truncate">
                              {
                                application.offeringLetter.candidateResponse
                                  .signedFile.name
                              }
                            </span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                const signedFile =
                                  application.offeringLetter.candidateResponse
                                    .signedFile;
                                const resolvedUrl = signedFile.objectKey
                                  ? `/api/file?key=${encodeURIComponent(signedFile.objectKey)}`
                                  : signedFile.url || signedFile.base64;
                                handleOpenDocumentPreview({
                                  name:
                                    signedFile.name ||
                                    "Signed_Offering_Letter.pdf",
                                  url: resolvedUrl,
                                  base64: signedFile.base64,
                                  type: signedFile.type,
                                });
                              }}
                              className="px-3 py-1.5 bg-blue-600 text-white text-xs font-bold rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-1.5 shrink-0 shadow-sm cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" /> Preview
                            </button>
                            <a
                              href={
                                application.offeringLetter.candidateResponse
                                  .signedFile.objectKey
                                  ? `/api/file?key=${encodeURIComponent(application.offeringLetter.candidateResponse.signedFile.objectKey)}&download=1`
                                  : application.offeringLetter.candidateResponse
                                      .signedFile.url ||
                                    application.offeringLetter.candidateResponse
                                      .signedFile.base64 ||
                                    "#"
                              }
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-3 py-1.5 bg-emerald-600 text-white text-xs font-bold rounded-lg hover:bg-emerald-700 transition-colors flex items-center gap-1.5 shrink-0 shadow-sm"
                            >
                              <Download className="w-3.5 h-3.5" /> Unduh Signed
                              OL
                            </a>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {application.offeringLetter.candidateResponse.status ===
                    "DECLINED_REVIEW_REQUIRED" && (
                    <div className="bg-red-50 border-2 border-red-300 rounded-xl p-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 text-red-900 font-bold text-sm">
                          <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />
                          <span>
                            PERHATIAN: Kandidat Menolak Penawaran Kerja (Offer
                            Declined)
                          </span>
                        </div>
                        <span className="text-xs text-red-600 font-mono">
                          {new Date(
                            application.offeringLetter.candidateResponse
                              .declinedAt,
                          ).toLocaleString("id-ID")}
                        </span>
                      </div>
                      <div className="mt-2.5 bg-white p-3 rounded-lg border border-red-200 text-xs">
                        <span className="font-bold text-red-800">
                          Alasan Penolakan dari Kandidat:
                        </span>
                        <p className="mt-1 text-sm text-gray-900 font-medium whitespace-pre-wrap">
                          "{application.offeringLetter.candidateResponse.note}"
                        </p>
                      </div>

                      {/* Move Proposal Status Display */}
                      {(application.stageData?.moveProposal?.status ===
                        "PENDING" ||
                        application.moveProposal?.status === "PENDING") && (
                        <div className="mt-3 bg-amber-50 border border-amber-300 rounded-lg p-3 text-xs text-amber-900">
                          <div className="flex items-center justify-between">
                            <span className="font-bold flex items-center gap-1.5 text-amber-800">
                              <Clock className="w-4 h-4 text-amber-600 animate-pulse" />
                              Tawaran Pemindahan Lowongan Terkirim (Menunggu
                              Konfirmasi Kandidat)
                            </span>
                            <span className="text-[11px] font-mono text-amber-700">
                              Ref:{" "}
                              {
                                (
                                  application.stageData?.moveProposal ||
                                  application.moveProposal
                                )?.targetJobRegistrationNo
                              }
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-gray-800">
                            Lowongan Tujuan:{" "}
                            <strong>
                              {
                                (
                                  application.stageData?.moveProposal ||
                                  application.moveProposal
                                )?.targetJobTitle
                              }
                            </strong>
                          </p>
                          {(
                            application.stageData?.moveProposal ||
                            application.moveProposal
                          )?.note && (
                            <p className="mt-0.5 text-xs text-gray-600 italic">
                              Catatan Recruiter: "
                              {
                                (
                                  application.stageData?.moveProposal ||
                                  application.moveProposal
                                )?.note
                              }
                              "
                            </p>
                          )}
                          <p className="mt-1.5 text-[11px] text-amber-700">
                            * Kandidat sedang diminta konfirmasi melalui portal
                            kandidat untuk menerima atau menolak tawaran ini.
                          </p>
                        </div>
                      )}

                      {(application.stageData?.moveProposal?.status ===
                        "DECLINED" ||
                        application.moveProposal?.status === "DECLINED") && (
                        <div className="mt-3 bg-red-100/70 border border-red-300 rounded-lg p-3 text-xs text-red-900">
                          <span className="font-bold flex items-center gap-1.5 text-red-800">
                            <AlertCircle className="w-4 h-4 text-red-600" />
                            Kandidat Menolak Pemindahan Lowongan ke:{" "}
                            {
                              (
                                application.stageData?.moveProposal ||
                                application.moveProposal
                              )?.targetJobTitle
                            }
                          </span>
                          <p className="mt-1 text-xs text-red-700">
                            Alasan Penolakan Kandidat: "
                            {(
                              application.stageData?.moveProposal ||
                              application.moveProposal
                            )?.candidateDeclineReason ||
                              "Kandidat tidak berminat"}
                            "
                          </p>
                        </div>
                      )}

                      {(application.stageData?.moveProposal?.status ===
                        "ACCEPTED" ||
                        application.moveProposal?.status === "ACCEPTED") && (
                        <div className="mt-3 bg-emerald-50 border border-emerald-300 rounded-lg p-3 text-xs text-emerald-900">
                          <span className="font-bold flex items-center gap-1.5 text-emerald-800">
                            <CheckCircle className="w-4 h-4 text-emerald-600" />
                            Kandidat Telah Menyetujui Pemindahan ke Lowongan:{" "}
                            {
                              (
                                application.stageData?.moveProposal ||
                                application.moveProposal
                              )?.targetJobTitle
                            }
                          </span>
                          <p className="mt-1 text-xs text-emerald-700">
                            Lamaran ini telah dialihkan dan lamaran baru
                            berstatus ACTIVE telah dibuat di lowongan tujuan.
                          </p>
                        </div>
                      )}

                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={handleAcceptDecline}
                          className="px-3.5 py-2 bg-red-600 text-white text-xs font-bold rounded-lg hover:bg-red-700 transition-colors flex items-center gap-1.5 shadow-sm"
                        >
                          <Ban className="w-3.5 h-3.5" /> Terima Penolakan
                          (Tolak Kandidat)
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowMoveJobModal(true)}
                          className="px-3.5 py-2 bg-primary text-white text-xs font-bold rounded-lg hover:bg-primary-container transition-colors flex items-center gap-1.5 shadow-sm"
                        >
                          <ArrowRight className="w-3.5 h-3.5" />
                          {application.stageData?.moveProposal?.status ===
                            "PENDING" ||
                          application.moveProposal?.status === "PENDING"
                            ? "Kirim Ulang / Ganti Pilihan Lowongan"
                            : "Pindahkan ke Lowongan Lain"}
                        </button>
                      </div>
                    </div>
                  )}

                  {application.offeringLetter.candidateResponse.status ===
                    "REJECTED_FINAL" && (
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-700">
                      <span className="font-bold">Status Penolakan:</span> Telah
                      disetujui recruiter.{" "}
                      {application.offeringLetter.candidateResponse
                        .resolutionNote || ""}
                    </div>
                  )}
                </div>
              )}

              {!(
                application?.offeringLetter?.candidateResponse?.status ===
                  "ACCEPTED" &&
                application?.offeringLetter?.candidateResponse?.signedFile
              ) && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-on-surface-variant uppercase tracking-wider mb-1.5">
                      Tanggal Offering Letter{" "}
                      <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="date"
                      value={offeringDate}
                      onChange={(e) => setOfferingDate(e.target.value)}
                      className="w-full px-4 py-2.5 border border-outline-variant rounded-xl text-sm focus:ring-1 focus:ring-primary focus:border-primary outline-none text-black"
                    />
                  </div>

                  <div className="border-t border-table-border pt-4 mt-4">
                    <label className="block text-sm font-bold text-black mb-3">
                      Upload Dokumen Offering Letter{" "}
                      <span className="text-red-500">*</span>
                    </label>
                    <div
                      onDragOver={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                      }}
                      onDrop={handleOfferingFileDrop}
                      className="relative border-2 border-dashed border-outline-variant hover:border-primary/50 hover:bg-surface-container-low transition-colors rounded-xl p-8 flex flex-col items-center justify-center text-center bg-surface-container-lowest"
                    >
                      <input
                        type="file"
                        className="absolute inset-0 opacity-0 cursor-pointer"
                        accept=".pdf, .png, .jpg, .jpeg"
                        onChange={handleOfferingFileUpload}
                      />
                      <UploadCloud className="w-10 h-10 text-on-surface-variant mb-3" />
                      <p className="text-base font-semibold text-black mb-1">
                        Drag & Drop file offering letter
                      </p>
                      <p className="text-sm text-on-surface-variant">
                        atau klik area ini untuk menelusuri komputer Anda
                      </p>
                      <p className="text-xs text-on-surface-variant mt-2 font-mono">
                        PDF, PNG, JPG, JPEG (Max 5MB)
                      </p>
                    </div>

                    {offeringFile && (
                      <div className="mt-4 border border-outline-variant rounded-xl overflow-hidden h-[300px] relative group">
                        {offeringFile.type === "application/pdf" ? (
                          <iframe
                            src={offeringFile.base64}
                            className="w-full h-full border-none bg-white"
                            title="Dokumen Offering Letter"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center bg-surface-container-lowest p-2">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={offeringFile.base64}
                              alt="Offering Letter"
                              className="max-w-full max-h-full object-contain"
                            />
                          </div>
                        )}
                        <div className="absolute bottom-0 left-0 right-0 bg-black/60 text-white text-xs px-3 py-2 truncate backdrop-blur-sm">
                          {offeringFile.name}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="pt-4 mt-4 border-t border-table-border flex flex-wrap items-center justify-between gap-3">
                    <p className="text-xs text-on-surface-variant flex-1 min-w-[200px]">
                      {isOfferingSentToCandidate
                        ? application?.offeringLetter?.sentAt
                          ? `Offering Letter telah dikirim kepada pelamar pada ${new Date(application.offeringLetter.sentAt).toLocaleString("id-ID")}. Anda dapat mengganti file lalu klik Kirim Ulang OL jika diperlukan.`
                          : "Offering Letter telah dikirim kepada pelamar."
                        : "Setelah mengisi tanggal dan mengunggah dokumen, klik tombol Kirim OL untuk mengirimkan Offering Letter kepada pelamar."}
                    </p>
                    <button
                      type="button"
                      onClick={handleSendOfferingLetter}
                      disabled={isSendingOl || isArchived}
                      className="px-5 py-2.5 bg-primary hover:bg-primary-container text-white font-bold rounded-xl text-sm transition-colors flex items-center gap-2 shadow-sm disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer shrink-0"
                    >
                      {isSendingOl ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" /> Mengirim
                          OL...
                        </>
                      ) : (
                        <>
                          <Send className="w-4 h-4" />{" "}
                          {isOfferingSentToCandidate
                            ? "Kirim Ulang OL"
                            : "Kirim OL"}
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : isMcu ? (
            <div className="bg-white rounded-2xl shadow-sm border border-table-border p-6 flex-1">
              <h3 className="text-lg font-bold text-black flex items-center gap-2 mb-6">
                <CheckCircle className="w-5 h-5 text-blue-600" /> 1. MCU
                Verification Details
              </h3>

              {/* Waiting Notification Banner — hanya tampil setelah Surat Pengantar MCU dikirim & pelamar belum unggah Hasil MCU */}
              {isMcuLetterSent && !hasCandidateMcuResult && (
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 mb-4">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 text-amber-900 font-bold text-sm">
                      <Lock className="w-5 h-5 text-amber-600 shrink-0" />
                      <span>
                        Menunggu Hasil Medical Check-Up (MCU) dari Kandidat
                      </span>
                    </div>
                    {application?.mcu?.sentAt && (
                      <span className="text-xs text-amber-700 font-mono">
                        Dikirim:{" "}
                        {new Date(application.mcu.sentAt).toLocaleString(
                          "id-ID",
                        )}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-amber-800 mt-1 leading-relaxed">
                    Surat Pengantar MCU telah dikirim kepada kandidat. Pemindahan
                    ke tahap seleksi berikutnya dikunci sampai kandidat
                    mengunggah berkas Hasil MCU melalui portal pelamar.
                  </p>
                </div>
              )}

              {/* Candidate MCU Result Banner — persis seperti Offering Letter saat kandidat sudah mengunggah Hasil MCU */}
              {hasCandidateMcuResult && (
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 mb-5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 text-emerald-800 font-bold text-sm">
                      <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0" />
                      <span>
                        Kandidat Mengunggah Hasil MCU (Hasil MCU Telah Diterima)
                      </span>
                    </div>
                    {application?.mcu?.candidateProof?.uploadedAt && (
                      <span className="text-xs text-emerald-600 font-mono">
                        {new Date(
                          application.mcu.candidateProof.uploadedAt,
                        ).toLocaleString("id-ID")}
                      </span>
                    )}
                  </div>
                  {application?.mcu?.candidateProof?.notes && (
                    <p className="text-xs text-emerald-700 mt-2 bg-white/70 p-2.5 rounded-lg border border-emerald-100">
                      <strong>Catatan Kandidat:</strong>{" "}
                      {application.mcu.candidateProof.notes}
                    </p>
                  )}
                  <div className="mt-3 flex items-center justify-between gap-3 bg-white p-3 rounded-lg border border-emerald-200">
                    <div className="flex items-center gap-2 min-w-0">
                      <FileText className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span className="text-xs font-bold text-gray-900 truncate">
                        {application.mcu.candidateProof.file.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          const mcuFile = application.mcu.candidateProof.file;
                          const resolvedUrl = mcuFile.objectKey
                            ? `/api/file?key=${encodeURIComponent(mcuFile.objectKey)}`
                            : mcuFile.url || mcuFile.base64;
                          handleOpenDocumentPreview({
                            name: mcuFile.name || "Hasil_MCU.pdf",
                            url: resolvedUrl,
                            base64: mcuFile.base64,
                            type: mcuFile.type,
                          });
                        }}
                        className="px-3 py-1.5 bg-blue-600 text-white text-xs font-bold rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-1.5 shrink-0 shadow-sm cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" /> Preview MCU
                      </button>
                      <a
                        href={
                          application.mcu.candidateProof.file.objectKey
                            ? `/api/file?key=${encodeURIComponent(application.mcu.candidateProof.file.objectKey)}&download=1`
                            : application.mcu.candidateProof.file.url ||
                              application.mcu.candidateProof.file.base64 ||
                              "#"
                        }
                        download={
                          application.mcu.candidateProof.file.name ||
                          "Hasil_MCU.pdf"
                        }
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 bg-emerald-600 text-white text-xs font-bold rounded-lg hover:bg-emerald-700 transition-colors flex items-center gap-1.5 shrink-0 shadow-sm"
                      >
                        <Download className="w-3.5 h-3.5" /> Unduh MCU
                      </a>
                    </div>
                  </div>
                </div>
              )}

              <div className="space-y-4">
                {!hasCandidateMcuResult && (
                  <>
                    <div>
                      <label className="block text-xs font-bold text-on-surface-variant uppercase tracking-wider mb-1.5">
                        Tanggal Pelaksanaan MCU{" "}
                        <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="date"
                        value={mcuDate}
                        onChange={(e) => setMcuDate(e.target.value)}
                        className="w-full px-4 py-2.5 border border-outline-variant rounded-xl text-sm focus:ring-1 focus:ring-primary focus:border-primary outline-none text-black"
                      />
                    </div>

                    <div className="border-t border-table-border pt-4 mt-4">
                      {/* Pengantar MCU */}
                      <div>
                        <label className="block text-sm font-bold text-black mb-3">
                          Surat Pengantar MCU{" "}
                          <span className="text-red-500">*</span>
                        </label>
                        <div
                          onDragOver={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                          }}
                          onDrop={handleMcuPengantarFileDrop}
                          className="relative border-2 border-dashed border-outline-variant hover:border-primary/50 hover:bg-surface-container-low transition-colors rounded-xl p-8 flex flex-col items-center justify-center text-center bg-surface-container-lowest"
                        >
                          <input
                            type="file"
                            className="absolute inset-0 opacity-0 cursor-pointer"
                            accept=".pdf, .png, .jpg, .jpeg"
                            onChange={handleMcuPengantarFileUpload}
                          />
                          <UploadCloud className="w-10 h-10 text-on-surface-variant mb-3" />
                          <p className="text-base font-semibold text-black mb-1">
                            Drag & Drop surat pengantar MCU
                          </p>
                          <p className="text-sm text-on-surface-variant">
                            atau klik area ini untuk menelusuri komputer Anda
                          </p>
                          <p className="text-xs text-on-surface-variant mt-2 font-mono">
                            PDF, PNG, JPG, JPEG (Max 5MB)
                          </p>
                        </div>

                        {mcuPengantarFile && (
                          <div className="mt-4 border border-outline-variant rounded-xl overflow-hidden h-[300px] relative group">
                            {mcuPengantarFile.type === "application/pdf" ? (
                              <iframe
                                src={mcuPengantarFile.base64}
                                className="w-full h-full border-none bg-white"
                                title="Surat Pengantar MCU"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center bg-surface-container-lowest p-2">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={mcuPengantarFile.base64}
                                  alt="Pengantar MCU"
                                  className="max-w-full max-h-full object-contain"
                                />
                              </div>
                            )}
                            <div className="absolute bottom-0 left-0 right-0 bg-black/60 text-white text-xs px-3 py-2 truncate backdrop-blur-sm">
                              {mcuPengantarFile.name}
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="pt-4 mt-4 border-t border-table-border flex flex-wrap items-center justify-between gap-3">
                        <p className="text-xs text-on-surface-variant flex-1 min-w-[200px]">
                          {isMcuLetterSent
                            ? application?.mcu?.sentAt
                              ? `Surat Pengantar MCU telah dikirim kepada pelamar pada ${new Date(application.mcu.sentAt).toLocaleString("id-ID")}. Anda dapat mengganti file lalu klik Kirim Ulang Surat jika diperlukan.`
                              : "Surat Pengantar MCU telah dikirim kepada pelamar."
                            : "Setelah mengisi tanggal dan mengunggah Surat Pengantar MCU, klik tombol Kirim Surat untuk mengirimkannya kepada pelamar."}
                        </p>
                        <button
                          type="button"
                          onClick={handleSendMcuLetter}
                          disabled={isSendingMcuLetter || isArchived}
                          className="px-5 py-2.5 bg-primary hover:bg-primary-container text-white font-bold rounded-xl text-sm transition-colors flex items-center gap-2 shadow-sm disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer shrink-0"
                        >
                          {isSendingMcuLetter ? (
                            <>
                              <Loader2 className="w-4 h-4 animate-spin" />{" "}
                              Mengirim Surat...
                            </>
                          ) : (
                            <>
                              <Send className="w-4 h-4" />{" "}
                              {isMcuLetterSent
                                ? "Kirim Ulang Surat"
                                : "Kirim Surat"}
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </>
                )}

                <div className="border-t border-table-border pt-4 mt-4 flex flex-col gap-6">
                  {/* Hasil Follow Up MCU */}
                  <div>
                    <label className="block text-xs font-bold text-black mb-3">
                      Hasil Follow-Up MCU
                    </label>
                    <div
                      onDragOver={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                      }}
                      onDrop={handleMcuFollowUpFileDrop}
                      className="relative border-2 border-dashed border-outline-variant hover:border-primary/50 hover:bg-surface-container-low transition-colors rounded-xl p-4 flex flex-col items-center justify-center text-center bg-surface-container-lowest"
                    >
                      <input
                        type="file"
                        className="absolute inset-0 opacity-0 cursor-pointer"
                        accept=".pdf, .png, .jpg, .jpeg"
                        onChange={handleMcuFollowUpFileUpload}
                      />
                      <UploadCloud className="w-6 h-6 text-on-surface-variant mb-2" />
                      <p className="text-xs font-semibold text-black">
                        Upload / Drop File
                      </p>
                      <p className="text-[10px] text-on-surface-variant mt-1 font-mono">
                        Max 5MB
                      </p>
                    </div>

                    {mcuFollowUpFile && (
                      <div className="mt-2 border border-outline-variant rounded-xl overflow-hidden h-[250px] relative group">
                        {mcuFollowUpFile.type === "application/pdf" ? (
                          <iframe
                            src={mcuFollowUpFile.base64}
                            className="w-full h-full border-none bg-white"
                            title="Hasil Follow-Up MCU"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center bg-surface-container-lowest p-1">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={mcuFollowUpFile.base64}
                              alt="Follow-Up MCU"
                              className="max-w-full max-h-full object-contain"
                            />
                          </div>
                        )}
                        <div className="absolute bottom-0 left-0 right-0 bg-black/60 text-white text-[10px] px-2 py-1 truncate backdrop-blur-sm">
                          {mcuFollowUpFile.name}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ) : isTrainingUser ? (
            <div className="bg-white rounded-2xl shadow-sm border border-table-border p-6 flex-1">
              <h3 className="text-lg font-bold text-black flex items-center gap-2 mb-6">
                <CheckCircle className="w-5 h-5 text-blue-600" /> 1. Training
                Verification & Schedule
              </h3>

              <div className="space-y-6">
                <div>
                  <label className="block text-xs font-bold text-on-surface-variant uppercase tracking-wider mb-1.5">
                    Tanggal Pelaksanaan Training{" "}
                    <span className="text-red-500">*</span>
                  </label>
                  <div className="flex gap-3 items-end">
                    <div className="flex-1">
                      <input
                        type="date"
                        value={trainingDate}
                        onChange={(e) => setTrainingDate(e.target.value)}
                        className="w-full px-4 py-2.5 border border-outline-variant rounded-xl text-sm focus:ring-1 focus:ring-primary focus:border-primary outline-none text-black"
                      />
                    </div>
                    {trainingHistory.length > 0 && (
                      <div className="flex-1">
                        <input
                          type="text"
                          value={trainingReason}
                          onChange={(e) => setTrainingReason(e.target.value)}
                          placeholder="Reason for change..."
                          className="w-full px-4 py-2.5 border border-outline-variant rounded-xl text-sm focus:ring-1 focus:ring-primary focus:border-primary outline-none text-black"
                        />
                      </div>
                    )}
                    <button
                      onClick={handleUpdateTrainingSchedule}
                      className="px-4 py-2.5 bg-primary hover:bg-primary-container text-white font-semibold rounded-xl text-sm transition-colors whitespace-nowrap"
                    >
                      {trainingHistory.length > 0
                        ? "Update Schedule"
                        : "Save Schedule"}
                    </button>
                  </div>
                </div>

                {trainingHistory.length > 0 && (
                  <div className="border border-table-border rounded-xl overflow-hidden mt-4">
                    <table className="w-full text-sm text-left">
                      <thead className="bg-surface-container-lowest text-xs uppercase font-bold text-on-surface-variant">
                        <tr>
                          <th className="px-4 py-3">Original Date</th>
                          <th className="px-4 py-3">Revised Date</th>
                          <th className="px-4 py-3">Status</th>
                          <th className="px-4 py-3">Reason for Change</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-table-border">
                        {trainingHistory.map((item, idx) => (
                          <tr key={idx} className="bg-white">
                            <td className="px-4 py-3">{item.originalDate}</td>
                            <td className="px-4 py-3">{item.revisedDate}</td>
                            <td className="px-4 py-3">
                              <span
                                className={`px-2 py-1 rounded-full text-[10px] font-bold ${item.status === "Scheduled" ? "bg-blue-50 text-blue-700" : "bg-amber-50 text-amber-700"}`}
                              >
                                {item.status}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-on-surface-variant">
                              {item.reason}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                <div className="border-t border-table-border pt-6 mt-4">
                  <MultipleDocumentStoreWidget
                    stageNumber={8}
                    stageName="Training"
                    documents={trainingDocs}
                    onDocumentsChange={handleTrainingDocsUpdate}
                    onPreviewFile={handleOpenDocumentPreview}
                    readOnly={isArchived}
                  />
                </div>
              </div>
            </div>
          ) : isInduction ? (
            <div className="bg-white rounded-2xl shadow-sm border border-table-border p-6 flex-1">
              <h3 className="text-lg font-bold text-black flex items-center gap-2 mb-6">
                <CheckCircle className="w-5 h-5 text-blue-600" /> 1.
                Verification Submission
              </h3>

              <div className="space-y-6">
                <div>
                  <label className="block text-xs font-bold text-on-surface-variant uppercase tracking-wider mb-1.5">
                    Tanggal Pelaksanaan Induksi{" "}
                    <span className="text-red-500">*</span>
                  </label>
                  <div className="flex gap-3 items-end">
                    <div className="flex-1">
                      <input
                        type="date"
                        value={inductionDate}
                        onChange={(e) => setInductionDate(e.target.value)}
                        className="w-full px-4 py-2.5 border border-outline-variant rounded-xl text-sm focus:ring-1 focus:ring-primary focus:border-primary outline-none text-black"
                      />
                    </div>
                    {inductionHistory.length > 0 && (
                      <div className="flex-1">
                        <input
                          type="text"
                          value={inductionReason}
                          onChange={(e) => setInductionReason(e.target.value)}
                          placeholder="Reason for change..."
                          className="w-full px-4 py-2.5 border border-outline-variant rounded-xl text-sm focus:ring-1 focus:ring-primary focus:border-primary outline-none text-black"
                        />
                      </div>
                    )}
                    <button
                      onClick={handleUpdateInductionSchedule}
                      className="px-4 py-2.5 bg-primary hover:bg-primary-container text-white font-semibold rounded-xl text-sm transition-colors whitespace-nowrap"
                    >
                      {inductionHistory.length > 0
                        ? "Update Schedule"
                        : "Save Schedule"}
                    </button>
                  </div>
                </div>

                {inductionHistory.length > 0 && (
                  <div className="border border-table-border rounded-xl overflow-hidden mt-4">
                    <table className="w-full text-sm text-left">
                      <thead className="bg-surface-container-lowest text-xs uppercase font-bold text-on-surface-variant">
                        <tr>
                          <th className="px-4 py-3">Original Date</th>
                          <th className="px-4 py-3">Revised Date</th>
                          <th className="px-4 py-3">Status</th>
                          <th className="px-4 py-3">Reason for Change</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-table-border">
                        {inductionHistory.map((item, idx) => (
                          <tr key={idx} className="bg-white">
                            <td className="px-4 py-3">{item.originalDate}</td>
                            <td className="px-4 py-3">{item.revisedDate}</td>
                            <td className="px-4 py-3">
                              <span
                                className={`px-2 py-1 rounded-full text-[10px] font-bold ${item.status === "Scheduled" ? "bg-blue-50 text-blue-700" : "bg-amber-50 text-amber-700"}`}
                              >
                                {item.status}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-on-surface-variant">
                              {item.reason}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                <div className="border-t border-table-border pt-6 mt-4">
                  <MultipleDocumentStoreWidget
                    stageNumber={9}
                    stageName="Induction"
                    documents={inductionDocs}
                    onDocumentsChange={handleInductionDocsUpdate}
                    onPreviewFile={handleOpenDocumentPreview}
                    readOnly={isArchived}
                  />
                </div>
              </div>
            </div>
          ) : isPkwt ? (
            <div className="bg-white rounded-2xl shadow-sm border border-table-border p-6 flex-1">
              <h3 className="text-lg font-bold text-black flex items-center gap-2 mb-6">
                <CheckCircle className="w-5 h-5 text-blue-600" /> 1. Contract
                Duration
              </h3>

              <div className="space-y-6">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-on-surface-variant uppercase tracking-wider mb-1.5">
                      Tanggal Awal Kontrak{" "}
                      <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="date"
                      value={pkwtStartDate}
                      onChange={(e) => setPkwtStartDate(e.target.value)}
                      className="w-full px-4 py-2.5 border border-outline-variant rounded-xl text-sm focus:ring-1 focus:ring-primary focus:border-primary outline-none text-black"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-on-surface-variant uppercase tracking-wider mb-1.5">
                      Tanggal Akhir Kontrak{" "}
                      <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="date"
                      value={pkwtEndDate}
                      onChange={(e) => setPkwtEndDate(e.target.value)}
                      className="w-full px-4 py-2.5 border border-outline-variant rounded-xl text-sm focus:ring-1 focus:ring-primary focus:border-primary outline-none text-black"
                    />
                  </div>
                </div>

                <div className="border-t border-table-border pt-6 mt-4">
                  <h3 className="text-sm font-bold text-black flex items-center gap-2 mb-4">
                    Mandatory Onboarding Documents
                  </h3>

                  <div className="grid grid-cols-2 gap-6">
                    {/* Berkas PKWT */}
                    <div>
                      <label className="block text-xs font-bold text-black mb-2">
                        Berkas PKWT (Signed){" "}
                        <span className="text-red-500">*</span>
                      </label>
                      <div
                        onDragOver={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                        }}
                        onDrop={handlePkwtFileDrop}
                        className="relative border-2 border-dashed border-outline-variant hover:border-primary/50 hover:bg-surface-container-low transition-colors rounded-xl p-4 flex flex-col items-center justify-center text-center bg-surface-container-lowest"
                      >
                        <input
                          type="file"
                          className="absolute inset-0 opacity-0 cursor-pointer"
                          accept=".pdf, .png, .jpg, .jpeg"
                          onChange={handlePkwtFileUpload}
                        />
                        <UploadCloud className="w-6 h-6 text-on-surface-variant mb-1" />
                        <p className="text-[10px] text-on-surface-variant mt-1 font-mono">
                          Max 5MB
                        </p>
                      </div>
                      {pkwtFile && (
                        <div className="mt-2 border border-outline-variant rounded-lg overflow-hidden h-32 relative group">
                          {pkwtFile.type === "application/pdf" ? (
                            <iframe
                              src={pkwtFile.base64}
                              className="w-full h-full border-none bg-white"
                              title="PKWT Signed"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center bg-surface-container-lowest p-1">
                              <img
                                src={pkwtFile.base64}
                                alt="PKWT Signed"
                                className="max-w-full max-h-full object-contain"
                              />
                            </div>
                          )}
                          <div className="absolute bottom-0 left-0 right-0 bg-black/60 text-white text-[9px] px-1.5 py-1 truncate">
                            {pkwtFile.name}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Safety Induction */}
                    <div>
                      <label className="block text-xs font-bold text-black mb-2">
                        Hasil Safety Induction
                      </label>
                      <div
                        onDragOver={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                        }}
                        onDrop={handlePkwtSafetyFileDrop}
                        className="relative border-2 border-dashed border-outline-variant hover:border-primary/50 hover:bg-surface-container-low transition-colors rounded-xl p-4 flex flex-col items-center justify-center text-center bg-surface-container-lowest"
                      >
                        <input
                          type="file"
                          className="absolute inset-0 opacity-0 cursor-pointer"
                          accept=".pdf, .png, .jpg, .jpeg"
                          onChange={handlePkwtSafetyFileUpload}
                        />
                        <UploadCloud className="w-6 h-6 text-on-surface-variant mb-1" />
                        <p className="text-[10px] text-on-surface-variant mt-1 font-mono">
                          Max 5MB
                        </p>
                      </div>
                      {pkwtSafetyFile && (
                        <div className="mt-2 border border-outline-variant rounded-lg overflow-hidden h-32 relative group">
                          {pkwtSafetyFile.type === "application/pdf" ? (
                            <iframe
                              src={pkwtSafetyFile.base64}
                              className="w-full h-full border-none bg-white"
                              title="Safety Induction"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center bg-surface-container-lowest p-1">
                              <img
                                src={pkwtSafetyFile.base64}
                                alt="Safety Induction"
                                className="max-w-full max-h-full object-contain"
                              />
                            </div>
                          )}
                          <div className="absolute bottom-0 left-0 right-0 bg-black/60 text-white text-[9px] px-1.5 py-1 truncate">
                            {pkwtSafetyFile.name}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* NEOP */}
                    <div>
                      <label className="block text-xs font-bold text-black mb-2">
                        Berkas NEOP
                      </label>
                      <div
                        onDragOver={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                        }}
                        onDrop={handlePkwtNeopFileDrop}
                        className="relative border-2 border-dashed border-outline-variant hover:border-primary/50 hover:bg-surface-container-low transition-colors rounded-xl p-4 flex flex-col items-center justify-center text-center bg-surface-container-lowest"
                      >
                        <input
                          type="file"
                          className="absolute inset-0 opacity-0 cursor-pointer"
                          accept=".pdf, .png, .jpg, .jpeg"
                          onChange={handlePkwtNeopFileUpload}
                        />
                        <UploadCloud className="w-6 h-6 text-on-surface-variant mb-1" />
                        <p className="text-[10px] text-on-surface-variant mt-1 font-mono">
                          Max 5MB
                        </p>
                      </div>
                      {pkwtNeopFile && (
                        <div className="mt-2 border border-outline-variant rounded-lg overflow-hidden h-32 relative group">
                          {pkwtNeopFile.type === "application/pdf" ? (
                            <iframe
                              src={pkwtNeopFile.base64}
                              className="w-full h-full border-none bg-white"
                              title="NEOP"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center bg-surface-container-lowest p-1">
                              <img
                                src={pkwtNeopFile.base64}
                                alt="NEOP"
                                className="max-w-full max-h-full object-contain"
                              />
                            </div>
                          )}
                          <div className="absolute bottom-0 left-0 right-0 bg-black/60 text-white text-[9px] px-1.5 py-1 truncate">
                            {pkwtNeopFile.name}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* MCU */}
                    <div>
                      <label className="block text-xs font-bold text-black mb-2">
                        Berkas MCU Akhir
                      </label>
                      <div
                        onDragOver={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                        }}
                        onDrop={handlePkwtMcuFileDrop}
                        className="relative border-2 border-dashed border-outline-variant hover:border-primary/50 hover:bg-surface-container-low transition-colors rounded-xl p-4 flex flex-col items-center justify-center text-center bg-surface-container-lowest"
                      >
                        <input
                          type="file"
                          className="absolute inset-0 opacity-0 cursor-pointer"
                          accept=".pdf, .png, .jpg, .jpeg"
                          onChange={handlePkwtMcuFileUpload}
                        />
                        <UploadCloud className="w-6 h-6 text-on-surface-variant mb-1" />
                        <p className="text-[10px] text-on-surface-variant mt-1 font-mono">
                          Max 5MB
                        </p>
                      </div>
                      {pkwtMcuFile && (
                        <div className="mt-2 border border-outline-variant rounded-lg overflow-hidden h-32 relative group">
                          {pkwtMcuFile.type === "application/pdf" ? (
                            <iframe
                              src={pkwtMcuFile.base64}
                              className="w-full h-full border-none bg-white"
                              title="MCU Akhir"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center bg-surface-container-lowest p-1">
                              <img
                                src={pkwtMcuFile.base64}
                                alt="MCU Akhir"
                                className="max-w-full max-h-full object-contain"
                              />
                            </div>
                          )}
                          <div className="absolute bottom-0 left-0 right-0 bg-black/60 text-white text-[9px] px-1.5 py-1 truncate">
                            {pkwtMcuFile.name}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-white rounded-2xl shadow-sm border border-table-border p-6 flex-1 flex items-center justify-center">
              <p className="text-on-surface-variant text-sm">
                Widget penilaian untuk tahap <strong>{currentStageName}</strong>{" "}
                belum tersedia.
              </p>
            </div>
          )}
          </fieldset>

          {/* Section 2: Candidate Personal Data */}
          <div className="bg-white rounded-2xl shadow-sm border border-table-border p-6 flex-1">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-lg font-bold text-black flex items-center gap-2">
                <UserIcon className="w-5 h-5 text-blue-600" /> 2. Candidate
                Personal Data
              </h3>
            </div>

            <div className="grid grid-cols-2 gap-y-6 gap-x-8">
              <div>
                <p className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider mb-1">
                  Full Name (KTP)
                </p>
                <p className="text-sm font-semibold text-black">
                  {profile.fullName || "-"}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider mb-1">
                  POB / DOB
                </p>
                <p className="text-sm font-semibold text-black">
                  {profile.birthPlace || "-"},{" "}
                  {profile.birthDate
                    ? new Date(profile.birthDate).toLocaleDateString("id-ID", {
                        day: "numeric",
                        month: "long",
                        year: "numeric",
                      })
                    : "-"}
                </p>
              </div>
              <div className="col-span-2">
                <p className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider mb-1">
                  Domicile Address
                </p>
                <p className="text-sm font-semibold text-black">
                  {profile.domicileAddress || "-"}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider mb-1">
                  Email Address
                </p>
                <p className="text-sm font-semibold text-black">
                  {profile.email || "-"}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider mb-1">
                  WhatsApp / Phone
                </p>
                <p className="text-sm font-semibold text-black">
                  {profile.whatsapp || "-"}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider mb-1">
                  NIK (ID Number)
                </p>
                <p className="text-sm font-semibold font-mono text-black">
                  {profile.nik || "-"}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider mb-1">
                  KK (Family Card)
                </p>
                <p className="text-sm font-semibold font-mono text-black">
                  {profile.kk || "-"}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider mb-1">
                  Gender / Religion
                </p>
                <p className="text-sm font-semibold text-black">
                  {profile.gender || "-"} / {profile.religion || "-"}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider mb-1">
                  Status
                </p>
                <p className="text-sm font-semibold text-black">
                  {profile.maritalStatus || "-"}
                </p>
              </div>
              <div className="col-span-2">
                <p className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider mb-1">
                  Last Education
                </p>
                <p className="text-sm font-semibold text-black">
                  {profile.latestEducation || "-"} -{" "}
                  {profile.educationInstitution || "-"}
                </p>
              </div>
              <div className="col-span-2">
                <p className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider mb-1">
                  Training Center (BLK/LPK)
                </p>
                <p className="text-sm font-semibold text-black">
                  {profile.trainingCenter || "-"}
                </p>
              </div>
            </div>
          </div>

          {/* Section 3: Recruitment History & Room Chat (Dual Tab) */}
          <div className="bg-white rounded-2xl shadow-sm border border-table-border p-6 flex-1 flex flex-col">
            {/* Tab Selector Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-table-border pb-4 mb-5 gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTimelineTab("chat")}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
                    activeTimelineTab === "chat"
                      ? "bg-primary text-white shadow-xs"
                      : "bg-surface-container-low text-on-surface hover:bg-surface-container"
                  }`}
                >
                  <MessageSquare className="w-4 h-4" />
                  <span>Room Chat</span>
                  {application.messages?.length > 0 && (
                    <span
                      className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                        activeTimelineTab === "chat"
                          ? "bg-white/20 text-white"
                          : "bg-primary/10 text-primary"
                      }`}
                    >
                      {application.messages.length}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTimelineTab("history")}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
                    activeTimelineTab === "history"
                      ? "bg-primary text-white shadow-xs"
                      : "bg-surface-container-low text-on-surface hover:bg-surface-container"
                  }`}
                >
                  <Clock className="w-4 h-4" />
                  <span>Riwayat Tahapan</span>
                  {application.history?.length > 0 && (
                    <span
                      className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                        activeTimelineTab === "history"
                          ? "bg-white/20 text-white"
                          : "bg-primary/10 text-primary"
                      }`}
                    >
                      {application.history.length}
                    </span>
                  )}
                </button>
              </div>

              {profile?.whatsapp && (
                <a
                  href={`https://wa.me/${profile.whatsapp.replace(/\D/g, "")}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 bg-green-50 text-green-700 hover:bg-green-100 border border-green-200 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors self-start sm:self-auto"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>WhatsApp</span>
                </a>
              )}
            </div>

            {/* TAB 1: Room Chat (Pusat Komunikasi Recruiter & Kandidat) */}
            {activeTimelineTab === "chat" && (
              <div className="flex flex-col flex-1 min-h-[380px]">
                <div
                  ref={roomChatListRef}
                  className="flex-1 space-y-3 overflow-y-auto max-h-[400px] p-4 bg-surface-container-lowest rounded-xl border border-table-border custom-scrollbar mb-4"
                >
                  {!application.messages ||
                  application.messages.length === 0 ? (
                    <div className="text-center py-12 text-on-surface-variant text-xs">
                      <MessageSquare className="w-8 h-8 mx-auto mb-2 opacity-30 text-primary" />
                      <p className="font-semibold text-slate-800">
                        Belum ada percakapan
                      </p>
                      <p className="text-[11px] text-slate-500 mt-1">
                        Kirim pesan pertama kepada kandidat melalui form input
                        di bawah.
                      </p>
                    </div>
                  ) : (
                    application.messages.map((m: any, idx: number) => {
                      const isRecruiter = m.sender !== "CANDIDATE";
                      return (
                        <div
                          key={m.id || idx}
                          className={`flex flex-col ${isRecruiter ? "items-end" : "items-start"}`}
                        >
                          <div className="flex items-center gap-1.5 mb-1 px-1">
                            <span className="text-[10px] font-bold text-slate-700">
                              {isRecruiter
                                ? m.senderName || "Recruiter"
                                : m.senderName ||
                                  profile?.fullName ||
                                  "Kandidat"}
                            </span>
                            <span className="text-[9px] text-on-surface-variant font-mono">
                              {m.date
                                ? new Date(m.date).toLocaleTimeString("id-ID", {
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  })
                                : ""}
                            </span>
                          </div>
                          <div
                            className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-xs leading-relaxed shadow-2xs space-y-2 ${
                              isRecruiter
                                ? "bg-primary text-white rounded-br-xs"
                                : "bg-white border border-outline-variant text-slate-900 rounded-bl-xs"
                            }`}
                          >
                            {m.attachment && (
                              <ChatAttachmentCard
                                attachment={m.attachment}
                                isSelf={isRecruiter}
                              />
                            )}
                            {m.text && <p className="whitespace-pre-wrap">{m.text}</p>}
                          </div>
                          <span className="text-[9px] text-slate-400 mt-0.5 px-1 font-mono">
                            {m.date
                              ? new Date(m.date).toLocaleDateString("id-ID", {
                                  day: "numeric",
                                  month: "short",
                                  year: "numeric",
                                })
                              : ""}
                          </span>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Inline Chat Input */}
                <div className="border border-outline-variant rounded-xl p-2.5 bg-white flex flex-col gap-2 shadow-2xs">
                  {chatAttachmentError && (
                    <div className="px-2.5 py-1.5 bg-red-50 border border-red-200 rounded-lg text-[11px] text-red-700 flex items-center justify-between gap-2">
                      <span>{chatAttachmentError}</span>
                      <button
                        type="button"
                        onClick={() => setChatAttachmentError("")}
                        className="font-bold text-red-500 hover:text-red-700 cursor-pointer"
                      >
                        ×
                      </button>
                    </div>
                  )}
                  {chatPendingFile && (
                    <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 bg-blue-50 border border-blue-200 rounded-lg text-[11px] text-blue-900">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <FileText className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                        <span className="font-semibold truncate">{chatPendingFile.name}</span>
                        <span className="text-[10px] text-blue-600 shrink-0">
                          ({formatFileSize(chatPendingFile.size)})
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setChatPendingFile(null)}
                        disabled={isSendingChat}
                        aria-label="Hapus lampiran"
                        className="p-0.5 rounded hover:bg-blue-100 text-blue-700 cursor-pointer shrink-0"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                  <textarea
                    value={messageText}
                    onChange={(e) => setMessageText(e.target.value)}
                    placeholder={
                      chatPendingFile
                        ? "Tambahkan keterangan untuk file ini (opsional)..."
                        : `Tulis pesan atau instruksi untuk kandidat... (Lampiran maks ${MAX_CHAT_ATTACHMENT_LABEL})`
                    }
                    rows={2}
                    disabled={isSendingChat}
                    className="w-full px-2 py-1 text-xs text-slate-900 placeholder:text-slate-400 outline-none resize-none"
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        handleSendMessage();
                      }
                    }}
                  />
                  <div className="flex items-center justify-between pt-1.5 border-t border-slate-100 gap-2">
                    <div className="flex items-center gap-2">
                      <input
                        ref={chatFileInputRef}
                        type="file"
                        accept={CHAT_ATTACHMENT_ACCEPT}
                        onChange={handleChatFilePick}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => chatFileInputRef.current?.click()}
                        disabled={isSendingChat}
                        title={`Lampirkan file (PDF, Gambar, Word, Excel, PPT, TXT — Maks ${MAX_CHAT_ATTACHMENT_LABEL})`}
                        className="px-2.5 py-1 bg-surface-container-low hover:bg-surface-container-high border border-outline-variant text-slate-700 hover:text-primary rounded-lg text-[11px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <Paperclip className="w-3.5 h-3.5" />
                        <span>Lampirkan File (Maks {MAX_CHAT_ATTACHMENT_LABEL})</span>
                      </button>
                      <span className="text-[10px] text-slate-400 hidden sm:inline">
                        Enter untuk kirim
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSendMessage()}
                      disabled={isSendingChat || (!messageText.trim() && !chatPendingFile)}
                      className="px-3.5 py-1.5 bg-primary text-white text-xs font-bold rounded-lg hover:bg-primary-container transition-colors disabled:opacity-40 flex items-center gap-1.5 shadow-2xs cursor-pointer"
                    >
                      {isSendingChat ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Send className="w-3.5 h-3.5" />
                      )}
                      {isSendingChat ? "Mengirim..." : "Kirim"}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: Riwayat Tahapan (History & Milestones) */}
            {activeTimelineTab === "history" && (
              <div className="space-y-6 relative before:absolute before:inset-0 before:ml-5 before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-0.5 before:bg-gradient-to-b before:from-transparent before:via-outline-variant before:to-transparent py-2">
                {application.history && application.history.length > 0 ? (
                  application.history.map((hist: any, index: number) => (
                    <div
                      key={index}
                      className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active"
                    >
                      <div className="flex items-center justify-center w-10 h-10 rounded-full border-4 border-white shadow shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2 z-10 bg-blue-100 text-blue-600">
                        <CheckCircle className="w-4 h-4" />
                      </div>
                      <div className="w-[calc(100%-4rem)] md:w-[calc(50%-2.5rem)] p-4 rounded-xl border border-outline-variant bg-surface-container-lowest shadow-sm hover:border-primary/50 transition-colors">
                        <div className="flex items-center justify-between mb-1">
                          <h4 className="font-bold text-black text-sm">
                            {hist.stageName}
                          </h4>
                          <time className="text-[10px] font-bold text-primary bg-primary/10 px-2 py-0.5 rounded-md text-right">
                            {new Date(hist.date).toLocaleDateString("id-ID", {
                              day: "2-digit",
                              month: "short",
                              year: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </time>
                        </div>
                        <p className="text-sm text-on-surface-variant mt-2">
                          {hist.note || "Memasuki tahapan ini."}
                        </p>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-center py-8 text-sm text-on-surface-variant relative z-10 bg-white border border-outline-variant rounded-xl mx-10">
                    Belum ada riwayat terekam.
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Document Preview */}
        <div
          ref={previewPanelRef}
          className="bg-white rounded-2xl shadow-sm border border-table-border p-6 flex flex-col h-full min-h-[600px] scroll-mt-6"
        >
          <h3 className="text-lg font-bold text-black flex items-center gap-2 mb-4 shrink-0">
            <FileText className="w-5 h-5 text-blue-600" /> Document Preview
          </h3>

          {/* Custom Tabs */}
          <div className="flex border-b border-table-border overflow-x-auto scrollbar-hide shrink-0">
            {["KTP", "CV", "Ijazah", "KK", "Pas Foto", "Sertifikat BNSP"].map(
              (tab) => (
                <button
                  key={tab}
                  onClick={() => {
                    setActiveDocTab(tab);
                    setCustomPreviewFile(null);
                  }}
                  className={`px-4 py-2.5 text-sm font-bold whitespace-nowrap transition-colors border-b-2 ${
                    !customPreviewFile && activeDocTab === tab
                      ? "border-blue-600 text-blue-600"
                      : "border-transparent text-on-surface-variant hover:text-black hover:bg-surface-container-lowest"
                  }`}
                >
                  {tab}
                </button>
              ),
            )}
            {customPreviewFile && (
              <div className="px-4 py-2.5 text-sm font-bold whitespace-nowrap border-b-2 border-primary text-primary bg-primary/5 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5" />
                <span className="max-w-[120px] truncate">
                  {customPreviewFile.name}
                </span>
                <button
                  type="button"
                  onClick={() => setCustomPreviewFile(null)}
                  className="hover:text-red-500 font-bold ml-1 text-slate-400 hover:bg-slate-200 rounded px-1"
                  title="Tutup pratinjau berkas stage"
                >
                  ×
                </button>
              </div>
            )}
          </div>

          {/* Viewer */}
          <div className="flex-1 flex flex-col min-h-0">
            {renderDocumentPreview()}
          </div>
        </div>
      </div>

      {/* Reject Modal */}
      {showRejectModal && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-lg w-full max-w-md overflow-hidden">
            <div className="p-4 border-b border-table-border bg-surface-container-lowest flex items-center justify-between">
              <h3 className="font-bold text-status-error flex items-center gap-2">
                <Ban className="w-5 h-5" /> Reject Candidate
              </h3>
            </div>
            <div className="p-6">
              <p className="text-sm text-black mb-4">
                Pilih alasan penolakan (Rejection Reason) untuk kandidat ini.
              </p>
              <label className="block text-xs font-bold text-on-surface-variant uppercase tracking-wider mb-2">
                Rejection Reason
              </label>
              <select
                value={failureReason}
                onChange={(e) => {
                  setFailureReason(e.target.value);
                  if (e.target.value !== "Lainnya") setCustomFailureReason("");
                }}
                className="w-full px-3 py-2 border border-outline-variant rounded focus:border-red-500 focus:outline-none focus:ring-1 focus:ring-red-500 text-sm text-black bg-white"
              >
                <option value="">-- Pilih Alasan Penolakan --</option>
                {masterRejection
                  .filter(
                    (r) => !r.stageId || r.stageId === application.currentStageId,
                  )
                  .map((r) => (
                    <option key={r.id} value={r.message}>
                      {r.message}
                    </option>
                  ))}
                <option value="Lainnya">Lainnya...</option>
              </select>
              {failureReason === "Lainnya" && (
                <div className="mt-3">
                  <label className="block text-xs font-bold text-on-surface-variant uppercase tracking-wider mb-1.5">
                    Alasan Penolakan Kustom <span className="text-red-500">*</span>
                  </label>
                  <textarea
                    rows={3}
                    value={customFailureReason}
                    onChange={(e) => setCustomFailureReason(e.target.value)}
                    placeholder="Tuliskan alasan penolakan secara jelas..."
                    className="w-full px-3 py-2 border border-outline-variant rounded focus:border-red-500 focus:outline-none focus:ring-1 focus:ring-red-500 text-sm text-black bg-white"
                  />
                </div>
              )}
            </div>
            <div className="p-4 bg-surface-container-lowest border-t border-table-border flex justify-end gap-3">
              <button
                onClick={() => {
                  setShowRejectModal(false);
                  setFailureReason("");
                  setCustomFailureReason("");
                }}
                className="px-4 py-2 text-sm font-semibold text-on-surface-variant hover:bg-surface-container-low rounded transition-colors"
              >
                Batal
              </button>
              <button
                onClick={handleRejectCandidate}
                disabled={
                  !failureReason ||
                  (failureReason === "Lainnya" && !customFailureReason.trim())
                }
                className="px-4 py-2 bg-status-error text-white text-sm font-semibold rounded hover:bg-red-700 transition-colors disabled:opacity-50 flex items-center gap-2"
              >
                Reject Candidate
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Message Modal */}
      {showMessageModal && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-lg w-full max-w-md overflow-hidden">
            <div className="p-4 border-b border-table-border bg-surface-container-lowest flex items-center justify-between">
              <h3 className="font-bold text-blue-700 flex items-center gap-2">
                <MessageSquare className="w-5 h-5" /> Send Message to Candidate
              </h3>
            </div>
            <div className="p-6">
              <p className="text-sm text-black mb-4">
                Tuliskan pesan atau catatan yang ingin disampaikan kepada
                kandidat pada tahap ini.
              </p>
              <label className="block text-xs font-bold text-on-surface-variant uppercase tracking-wider mb-2">
                Message
              </label>
              <textarea
                value={modalMessageText}
                onChange={(e) => setModalMessageText(e.target.value)}
                rows={4}
                placeholder="Tulis pesan..."
                disabled={isSendingChat}
                className="w-full px-3 py-2 border border-outline-variant rounded focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 text-sm text-black bg-white disabled:opacity-60"
              />
            </div>
            <div className="p-4 bg-surface-container-lowest border-t border-table-border flex justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setShowMessageModal(false);
                  setModalMessageText("");
                }}
                disabled={isSendingChat}
                className="px-4 py-2 text-sm font-semibold text-on-surface-variant hover:bg-surface-container-low rounded transition-colors disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => handleSendMessage(modalMessageText, true)}
                disabled={!modalMessageText.trim() || isSendingChat}
                className="px-4 py-2 bg-primary text-white text-sm font-semibold rounded hover:bg-primary-container transition-colors disabled:opacity-50 flex items-center gap-2"
              >
                {isSendingChat ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" /> Mengirim...
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" /> Kirim Pesan
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Action Modal */}
      {showActionModal && (
        <div className="fixed inset-0 bg-black/60 z-[100] flex justify-center items-center p-4 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden flex flex-col">
            <div className="p-5 border-b border-table-border bg-surface-container-lowest flex justify-between items-center">
              <h3 className="text-lg font-bold text-black flex items-center gap-2">
                Candidate Actions
              </h3>
              <button
                onClick={() => setShowActionModal(false)}
                className="p-1.5 text-on-surface-variant hover:bg-surface-container hover:text-black rounded-lg transition-colors"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 flex flex-col gap-4">
              {isArchived ? (
                <div className="w-full px-4 py-3 bg-rose-50 border border-rose-200 text-rose-900 font-medium rounded-lg text-xs flex items-start gap-2.5 shadow-sm">
                  <Ban className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold block text-rose-950">
                      Kandidat Terarsip (Status Ditolak)
                    </span>
                    Kandidat ini telah ditolak. Aksi pemindahan tahapan pipeline seleksi dinonaktifkan demi integritas data dan audit trail.
                  </div>
                </div>
              ) : application.status === "HIRED" && !application.currentStageId ? (
                <div className="w-full px-5 py-3 bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold rounded-lg text-sm flex items-center justify-between shadow-sm">
                  <span className="flex items-center gap-2">
                    <CheckCircle className="w-5 h-5 text-emerald-600" /> Seluruh
                    Onboarding Selesai (Resmi Active Employee)
                  </span>
                </div>
              ) : isOfferingLetter &&
                application?.offeringLetter?.candidateResponse?.status !==
                  "ACCEPTED" ? (
                <div className="w-full px-4 py-3 bg-amber-50 border border-amber-300 text-amber-900 font-medium rounded-lg text-xs flex items-center gap-2.5 shadow-sm">
                  <Lock className="w-5 h-5 text-amber-600 shrink-0" />
                  <span>
                    Kandidat belum menyetujui Offering Letter. Aksi memajukan
                    tahapan dikunci.
                  </span>
                </div>
              ) : (
                <button
                  onClick={() => {
                    setShowActionModal(false);
                    handleApproveNextStage();
                  }}
                  className="w-full px-5 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-lg text-sm transition-colors flex items-center justify-between shadow-sm"
                >
                  <span className="flex items-center gap-2">
                    <CheckCircle className="w-5 h-5" />{" "}
                    {isMcu
                      ? "Loloskan MCU & Lanjut ke Training"
                      : isInduction
                        ? "Loloskan Induksi & Tetapkan Hired (PKWT)"
                        : isLastStage || isPkwt
                          ? "Selesaikan Onboarding PKWT (Hired Selesai)"
                          : "Approve to Next Stage"}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={handleDownloadZip}
                disabled={isDownloadingZip}
                className="w-full px-5 py-3 border border-blue-500 text-blue-700 bg-blue-50 hover:bg-blue-100 font-semibold rounded-lg text-sm transition-colors flex items-center justify-between shadow-sm disabled:opacity-50"
              >
                <span className="flex items-center gap-2 whitespace-nowrap">
                  <Download
                    className={`w-5 h-5 text-blue-600 shrink-0 ${isDownloadingZip ? "animate-bounce" : ""}`}
                  />
                  {isDownloadingZip
                    ? "Mengunduh Berkas ZIP..."
                    : "Unduh Dokumen (.ZIP)"}
                </span>
                <span className="text-[11px] font-medium text-blue-600/90 bg-white/80 border border-blue-200 px-2 py-0.5 rounded shadow-2xs whitespace-nowrap">
                  Profil – PKWT
                </span>
              </button>
              <button
                onClick={() => {
                  setShowActionModal(false);
                  setShowMessageModal(true);
                }}
                className="w-full px-5 py-3 border border-blue-200 text-blue-600 bg-blue-50 hover:bg-blue-100 font-semibold rounded-lg text-sm transition-colors flex items-center gap-2 shadow-sm"
              >
                <MessageSquare className="w-5 h-5" /> Send Message
              </button>
              <a
                href={`https://wa.me/${profile?.whatsapp?.replace(/\D/g, "") || ""}`}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setShowActionModal(false)}
                className="w-full px-5 py-3 border border-green-200 text-green-700 bg-green-50 hover:bg-green-100 font-semibold rounded-lg text-sm transition-colors flex items-center gap-2 shadow-sm"
              >
                <MessageSquare className="w-5 h-5" /> Message in WhatsApp
              </a>
              <div className="h-px bg-outline-variant my-1"></div>
              {!isArchived && (
                <button
                  onClick={() => {
                    setShowActionModal(false);
                    setShowRejectModal(true);
                  }}
                  className="w-full px-5 py-3 border border-red-200 text-red-600 bg-red-50 hover:bg-red-100 font-semibold rounded-lg text-sm transition-colors flex items-center gap-2 shadow-sm"
                >
                  <Ban className="w-5 h-5" /> Reject Candidate
                </button>
              )}
              <button
                onClick={() => {
                  setShowActionModal(false);
                  setShowBlacklistModal(true);
                }}
                className="w-full px-5 py-3 border border-slate-700 text-slate-800 bg-slate-100 hover:bg-slate-200 font-semibold rounded-lg text-sm transition-colors flex items-center gap-2 shadow-sm"
              >
                <UserX className="w-5 h-5" /> Blacklist Candidate
              </button>
              {!isArchived && (
                <button
                  onClick={() => {
                    setShowActionModal(false);
                    setShowMoveJobModal(true);
                  }}
                  className="w-full px-5 py-3 border border-amber-500 text-amber-700 bg-amber-50 hover:bg-amber-100 font-semibold rounded-lg text-sm transition-colors flex items-center gap-2 shadow-sm"
                >
                  <ArrowRight className="w-5 h-5" /> Move Candidate to Other Job
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Blacklist Modal */}
      {showBlacklistModal && (
        <div className="fixed inset-0 bg-black/60 z-[100] flex justify-center items-center p-4 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden flex flex-col">
            <div className="p-5 border-b border-table-border bg-slate-800 flex justify-between items-center">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <UserX className="w-5 h-5" /> Blacklist Candidate
              </h3>
              <button
                onClick={() => setShowBlacklistModal(false)}
                className="p-1.5 text-slate-300 hover:bg-slate-700 hover:text-white rounded-lg transition-colors"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6">
              <p className="text-sm text-black mb-4">
                Are you sure you want to blacklist{" "}
                <strong>{profile?.fullName}</strong>? This will reject their
                current application and mark them as blacklisted across the
                system.
              </p>
              <label className="block text-xs font-bold text-on-surface-variant uppercase tracking-wider mb-2">
                Blacklist Note / Reason
              </label>
              <textarea
                value={blacklistNote}
                onChange={(e) => setBlacklistNote(e.target.value)}
                rows={4}
                placeholder="Enter reason for blacklisting..."
                className="w-full px-3 py-2 border border-outline-variant rounded focus:border-slate-800 focus:outline-none focus:ring-1 focus:ring-slate-800 text-sm text-black bg-white"
              />
            </div>
            <div className="p-4 bg-surface-container-lowest border-t border-table-border flex justify-end gap-3">
              <button
                onClick={() => {
                  setShowBlacklistModal(false);
                  setBlacklistNote("");
                }}
                className="px-4 py-2 text-sm font-semibold text-on-surface-variant hover:bg-surface-container-low rounded transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleBlacklistCandidate}
                disabled={!blacklistNote.trim()}
                className="px-4 py-2 bg-slate-800 text-white text-sm font-semibold rounded hover:bg-slate-900 transition-colors disabled:opacity-50 flex items-center gap-2"
              >
                <UserX className="w-4 h-4" /> Confirm Blacklist
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Move Job Modal */}
      {showMoveJobModal && (
        <div className="fixed inset-0 bg-black/60 z-[100] flex justify-center items-center p-4 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden flex flex-col">
            <div className="p-5 border-b border-table-border bg-gradient-to-r from-amber-500 to-amber-600 flex justify-between items-center">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <ArrowRight className="w-5 h-5" /> Tawarkan Pemindahan ke
                Lowongan Lain
              </h3>
              <button
                onClick={() => {
                  setShowMoveJobModal(false);
                  setSelectedMoveJobId("");
                  setMoveReason("");
                }}
                className="p-1.5 text-white/80 hover:bg-amber-600 hover:text-white rounded-lg transition-colors"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <p className="text-xs text-gray-700 leading-relaxed">
                Pilih lowongan pekerjaan aktif untuk menawarkan pengalihan
                kandidat <strong>{profile?.fullName}</strong>. Kandidat akan
                menerima tawaran ini dan diminta persetujuan pada dashboard My
                Applications mereka.
              </p>
              <div>
                <label className="block text-xs font-bold text-on-surface-variant uppercase tracking-wider mb-1.5">
                  Lowongan Tujuan Aktif <span className="text-red-500">*</span>
                </label>
                <SearchableSelect
                  options={moveJobOptions}
                  value={selectedMoveJobId}
                  onChange={(val) => setSelectedMoveJobId(val)}
                  placeholder="-- Cari nama posisi, ref registrasi, customer, atau site --"
                  searchPlaceholder="Ketik untuk mencari lowongan aktif..."
                  debounceMs={250}
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-on-surface-variant uppercase tracking-wider mb-1.5">
                  Catatan / Alasan Rekomendasi Recruiter
                </label>
                <textarea
                  rows={3}
                  value={moveReason}
                  onChange={(e) => setMoveReason(e.target.value)}
                  placeholder="Contoh: Mengingat kualifikasi Anda cocok untuk unit kerja di Site B, kami menawarkan pengalihan ke lowongan ini..."
                  className="w-full px-3.5 py-2.5 border border-table-border rounded-xl focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500 text-xs text-black bg-white"
                />
              </div>
            </div>
            <div className="p-4 bg-surface-container-lowest border-t border-table-border flex justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setShowMoveJobModal(false);
                  setSelectedMoveJobId("");
                  setMoveReason("");
                }}
                disabled={isSubmittingMove}
                className="px-4 py-2 text-xs font-bold text-on-surface-variant hover:bg-surface-container-low rounded-xl transition-colors"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleMoveCandidateRequest}
                disabled={!selectedMoveJobId || isSubmittingMove}
                className="px-5 py-2.5 bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white text-xs font-bold rounded-xl shadow-sm transition-all flex items-center gap-2"
              >
                {isSubmittingMove ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Mengirim Proposal...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>Kirim Proposal ke Kandidat</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Ensure UserIcon is imported since it's used
import { User as UserIcon } from "lucide-react";
