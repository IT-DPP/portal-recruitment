"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import {
  generateOfferingLetterDocx,
  generatePdfFromElement,
  generatePdfPreviewUrlFromElement,
  printDocument,
  generateMcuDocx,
  generateMcuBatchDocx,
  generateBastExcel,
  generateBastZipPackage,
  generateBastStatementLetterPDF,
  BastZipProgress,
  getBase64FromUrl,
  McuLetterData,
  McuBatchDocumentData,
  OfferingLetterDataV2,
} from "@/lib/document-generator";
import {
  getDocumentGenerationData,
} from "@/app/actions/document";
import McuDocumentTemplate from "@/components/dashboard/documents/McuDocumentTemplate";
import {
  MCU_CLINICS,
  McuClinic,
  McuCandidateRow,
  DEFAULT_MCU_CONTACT,
} from "@/lib/mcu-clinics";
import {
  FileText,
  FileSpreadsheet,
  HeartPulse,
  Download,
  Printer,
  Eye,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  X,
  Search,
  Plus,
  Trash2,
  Loader2,
  Building2,
  MapPin,
  Users,
  Filter,
  CheckSquare,
  Square,
  Info,
  Sparkles,
  Building,
  Briefcase,
  ExternalLink,
  FolderArchive,
  Archive,
  Clock,
  FileCheck,
} from "lucide-react";
import SearchableSelect from "@/components/ui/SearchableSelect";

// -------------------------------------------------------------------------
// Reusable Repeatable Field Component
// -------------------------------------------------------------------------
const RepeatableField = ({
  label,
  items,
  onChange,
  addLabel,
  placeholder,
}: {
  label: string;
  items: string[];
  onChange: (items: string[]) => void;
  addLabel: string;
  placeholder?: string;
}) => {
  const handleAdd = () => onChange([...items, ""]);
  const handleRemove = (idx: number) =>
    onChange(items.filter((_, i) => i !== idx));
  const handleChange = (idx: number, val: string) =>
    onChange(items.map((item, i) => (i === idx ? val : item)));

  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <label className="block text-xs font-semibold text-on-surface uppercase">
          {label}
        </label>
        {items.length > 0 && (
          <span className="text-[11px] text-on-surface-variant font-medium">
            {items.length} butir
          </span>
        )}
      </div>

      {items.length === 0 ? (
        <div className="p-3 bg-surface-container-low rounded-lg border border-dashed border-table-border text-center mb-2">
          <p className="text-xs text-on-surface-variant italic">
            Belum ada {label.toLowerCase()} yang ditambahkan. Klik tombol di
            bawah untuk menambah.
          </p>
        </div>
      ) : (
        <div className="space-y-2 mb-2">
          {items.map((item, idx) => (
            <div key={idx} className="flex items-start gap-2">
              <span className="text-xs font-semibold text-on-surface-variant mt-2.5 min-w-[24px] text-right">
                {idx + 1}.
              </span>
              <textarea
                rows={2}
                value={item}
                onChange={(e) => handleChange(idx, e.target.value)}
                placeholder={
                  placeholder || `Isi ${label.toLowerCase()} ke-${idx + 1}`
                }
                className="flex-1 bg-surface-container-lowest border border-table-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 text-on-surface resize-none"
              />
              <button
                type="button"
                onClick={() => handleRemove(idx)}
                className="mt-1.5 p-2 rounded-lg text-red-500 hover:text-red-700 hover:bg-red-50 border border-transparent hover:border-red-200 transition-colors cursor-pointer"
                title={`Hapus butir ${label.toLowerCase()} ke-${idx + 1}`}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      <button
        type="button"
        onClick={handleAdd}
        className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-primary hover:bg-primary/5 border border-dashed border-primary/30 rounded-lg transition-colors cursor-pointer"
      >
        <Plus className="w-3.5 h-3.5" />
        <span>{addLabel}</span>
      </button>
    </div>
  );
};

interface Props {
  initialData: {
    jobs: any[];
    applications: any[];
    customers: any[];
    sites: any[];
    stages: any[];
    clinics?: any[];
    provinces?: any[];
  };
  initialError?: string;
}

export default function GenerateDocumentsClient({
  initialData,
  initialError,
}: Props) {
  // Database States
  const [jobs, setJobs] = useState<any[]>(initialData?.jobs || []);
  const [applications, setApplications] = useState<any[]>(
    initialData?.applications || [],
  );
  const [customers, setCustomers] = useState<any[]>(
    initialData?.customers || [],
  );
  const [sites, setSites] = useState<any[]>(initialData?.sites || []);
  const [clinics, setClinics] = useState<any[]>(initialData?.clinics || []);
  const [provinces, setProvinces] = useState<any[]>(
    initialData?.provinces || [],
  );

  const [isRefreshing, setIsRefreshing] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(initialError ? { type: "error", text: initialError } : null);

  // Active Document Tab
  const [documentType, setDocumentType] = useState<"offering" | "bast" | "mcu">(
    "offering",
  );

  // Document generation export states
  const [isDownloading, setIsDownloading] = useState(false);
  const [isGeneratingPreview, setIsGeneratingPreview] = useState(false);
  const [pdfPreviewState, setPdfPreviewState] = useState<{
    docType: "offering" | "mcu";
    url: string;
    sizeKb: number;
    generatedAt: string;
  } | null>(null);
  const pdfPreviewRef = useRef<HTMLDivElement | null>(null);
  const pdfPreviewUrlRef = useRef<string | null>(null);

  const handleClosePdfPreview = () => {
    if (pdfPreviewUrlRef.current) {
      URL.revokeObjectURL(pdfPreviewUrlRef.current);
      pdfPreviewUrlRef.current = null;
    }
    setPdfPreviewState(null);
  };

  useEffect(() => {
    return () => {
      if (pdfPreviewUrlRef.current) {
        URL.revokeObjectURL(pdfPreviewUrlRef.current);
        pdfPreviewUrlRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (pdfPreviewState && pdfPreviewState.docType !== documentType) {
      handleClosePdfPreview();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [documentType]);
  const [logoBase64, setLogoBase64] = useState<string>("/logo_company.png");

  // -------------------------------------------------------------------------
  // 1. OFFERING LETTER STATES
  // -------------------------------------------------------------------------
  const [olType, setOlType] = useState<"employee" | "internship">("employee");
  const [nomorSurat, setNomorSurat] = useState("");
  const [selectedJobId, setSelectedJobId] = useState("");
  const [selectedAppId, setSelectedAppId] = useState("");
  const [pointOfHire, setPointOfHire] = useState("Lokal");
  const [masaKontrak, setMasaKontrak] = useState("1 Tahun");
  const [rosterJamKerja, setRosterJamKerja] = useState(
    "Mengikuti sistem roster & jam kerja yang berlaku pada area atau lokasi penempatan sesuai dengan kebutuhan operasional/customer dan kebijakan PT Dian Pandu Pratama.",
  );

  // Repeatable fields initialized with Employee template defaults
  const [tanggungJawab, setTanggungJawab] = useState<string[]>([
    "Melaksanakan pekerjaan sesuai dengan jabatan dan uraian pekerjaan yang diberikan oleh perusahaan.",
    "Mematuhi seluruh peraturan, prosedur kerja, standar keselamatan kerja, serta kebijakan perusahaan.",
    "Menunjukkan sikap profesional, disiplin, bertanggung jawab, serta menjaga etika kerja selama menjalankan tugas.",
  ]);
  const [hak, setHak] = useState<string[]>([
    "Upah : Rp 6.033.000 (UMSK Kab. Bekasi 2026)",
    "Tunjangan Lembur : Dibayarkan sesuai jam lembur actual",
    "Kompensasi PKWT : Dibayarkan sesuai kontrak kerja",
    "Tunjangan Hari Raya",
  ]);
  const [benefit, setBenefit] = useState<string[]>([]);

  // Function to apply standard templates matching official documents
  const applyDefaultTemplate = (
    type: "employee" | "internship",
    jobPosisi?: string,
  ) => {
    const pos = jobPosisi || selectedJob?.posisi || "";
    if (type === "employee") {
      setPointOfHire("Lokal");
      setMasaKontrak("1 Tahun");
      setRosterJamKerja(
        "Mengikuti sistem roster & jam kerja yang berlaku pada area atau lokasi penempatan sesuai dengan kebutuhan operasional/customer dan kebijakan PT Dian Pandu Pratama.",
      );
      setTanggungJawab([
        pos
          ? `Melaksanakan pekerjaan sesuai dengan jabatan ${pos} dan uraian pekerjaan yang diberikan oleh perusahaan.`
          : "Melaksanakan pekerjaan sesuai dengan jabatan dan uraian pekerjaan yang diberikan oleh perusahaan.",
        "Mematuhi seluruh peraturan, prosedur kerja, standar keselamatan kerja, serta kebijakan perusahaan.",
        "Menunjukkan sikap profesional, disiplin, bertanggung jawab, serta menjaga etika kerja selama menjalankan tugas.",
      ]);
      setHak([
        "Upah : Rp 6.033.000 (UMSK Kab. Bekasi 2026)",
        "Tunjangan Lembur : Dibayarkan sesuai jam lembur actual",
        "Kompensasi PKWT : Dibayarkan sesuai kontrak kerja",
        "Tunjangan Hari Raya",
      ]);
      setBenefit([]);
    } else {
      setPointOfHire("");
      setMasaKontrak("3 (Tiga) Bulan");
      setRosterJamKerja("");
      setTanggungJawab([
        pos
          ? `Bertanggung jawab dan menjalani tugas sebagai ${pos}`
          : "Bertanggung jawab dan menjalani tugas sebagai posisi magang yang ditugaskan",
      ]);
      setHak(["Uang Saku : Rp. 1.250.000,00."]);
      setBenefit([
        "BPJS Ketenagakerjaan (selama Magang)",
        "Makan Siang (Natura)",
      ]);
    }
  };

  const handleSelectOlType = (type: "employee" | "internship") => {
    setOlType(type);
    applyDefaultTemplate(type, selectedJob?.posisi);
  };

  // -------------------------------------------------------------------------
  // 2. BAST STATES
  // -------------------------------------------------------------------------
  const [bastNomorSurat, setBastNomorSurat] = useState("");
  const [bastMonth, setBastMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  });
  const [bastCustomerId, setBastCustomerId] = useState("");
  const [bastSelectedAreas, setBastSelectedAreas] = useState<string[]>([]);
  const [bastSelectedJobs, setBastSelectedJobs] = useState<string[]>([]);
  const [bastSelectedApps, setBastSelectedApps] = useState<string[]>([]);
  const [bastSearchQuery, setBastSearchQuery] = useState("");
  const [bastInputs, setBastInputs] = useState<Record<string, any>>({});
  const [isGeneratingBastExcel, setIsGeneratingBastExcel] = useState(false);
  const [isGeneratingBastZip, setIsGeneratingBastZip] = useState(false);
  const [bastZipProgress, setBastZipProgress] =
    useState<BastZipProgress | null>(null);
  const [isGeneratingStatementPdf, setIsGeneratingStatementPdf] =
    useState(false);

  // -------------------------------------------------------------------------
  // 3. MCU STATES (Prototype Surat Pengantar MCU Batch)
  // -------------------------------------------------------------------------
  const [mcuNomorSurat, setMcuNomorSurat] = useState("");
  const [mcuProvinceId, setMcuProvinceId] = useState<string>("");
  const [mcuClinicId, setMcuClinicId] = useState<string>("");
  const [mcuFilterPosisi, setMcuFilterPosisi] = useState<string>("");
  const [mcuFilterSite, setMcuFilterSite] = useState<string>("");
  const [mcuFilterCustomer, setMcuFilterCustomer] = useState<string>("");
  const [mcuSearchQuery, setMcuSearchQuery] = useState<string>("");
  const [mcuSelectedCandIds, setMcuSelectedCandIds] = useState<string[]>([]);
  const [mcuCandidateOverrides, setMcuCandidateOverrides] = useState<
    Record<string, { kategori?: string; paketMcu?: string }>
  >({});

  // Auto-select initial clinic and province when clinics load
  useEffect(() => {
    if (clinics.length > 0 && !mcuClinicId) {
      const firstClinic = clinics[0];
      if (firstClinic.provinceId) {
        setMcuProvinceId(firstClinic.provinceId);
      }
      setMcuClinicId(firstClinic.id);
    }
  }, [clinics, mcuClinicId]);

  const handleProvinceChange = (provId: string) => {
    setMcuProvinceId(provId);
    const matching = provId
      ? clinics.filter((c) => c.provinceId === provId)
      : clinics;
    if (matching.length > 0) {
      setMcuClinicId(matching[0].id);
    } else {
      setMcuClinicId("");
    }
  };

  // Auto-generate surat numbers on load
  useEffect(() => {
    const year = new Date().getFullYear();
    const month = new Date().getMonth() + 1;
    const romanMonths = [
      "I",
      "II",
      "III",
      "IV",
      "V",
      "VI",
      "VII",
      "VIII",
      "IX",
      "X",
      "XI",
      "XII",
    ];
    const rMonth = romanMonths[month - 1] || "X";

    if (!nomorSurat) {
      setNomorSurat(`DPP/750/OL/${rMonth}/${year}`);
    }
    if (!mcuNomorSurat) {
      setMcuNomorSurat(`DPP/807/SKE/${rMonth}/${year}`);
    }
    if (!bastNomorSurat) {
      setBastNomorSurat(`DPP/247/BASTMP/${rMonth}/${year}`);
    }

    if (typeof window !== "undefined") {
      getBase64FromUrl("/logo_company.png").then((b64) => {
        if (b64) setLogoBase64(b64);
      });
    }
  }, []);

  // Refresh DB data handler
  const handleRefreshData = async () => {
    setIsRefreshing(true);
    try {
      const res = await getDocumentGenerationData();
      if (res.success && res.jobs) {
        setJobs(res.jobs);
        setApplications(res.applications || []);
        setCustomers(res.customers || []);
        setSites(res.sites || []);
        if (res.clinics) setClinics(res.clinics);
        if (res.provinces) setProvinces(res.provinces);
        setFeedbackMsg({
          type: "success",
          text: "Data database berhasil dimuat ulang.",
        });
      } else {
        setFeedbackMsg({
          type: "error",
          text: res.error || "Gagal memuat data.",
        });
      }
    } catch (err: any) {
      setFeedbackMsg({
        type: "error",
        text: err?.message || "Koneksi database bermasalah.",
      });
    } finally {
      setIsRefreshing(false);
      setTimeout(() => setFeedbackMsg(null), 4000);
    }
  };

  // -------------------------------------------------------------------------
  // OFFERING DERIVED DATA
  // -------------------------------------------------------------------------
  // Perihal is auto-derived from OL type
  const perihal = useMemo(() => {
    return olType === "internship"
      ? "Surat Penawaran Magang"
      : "Surat Penawaran Kerja";
  }, [olType]);

  const selectedJob = useMemo(() => {
    return jobs.find((j) => j.id === selectedJobId);
  }, [jobs, selectedJobId]);

  // Helper to determine if candidate is at offering stage or above (excluding rejected/withdrawn)
  const isOfferingOrAbove = (app: any) => {
    if (app.status === "REJECTED" || app.status === "WITHDRAWN") return false;
    const stageId = (app.currentStageId || "").toLowerCase();
    const stageName = (app.currentStage?.name || "").toLowerCase();
    const orderIndex = app.currentStage?.orderIndex;
    return (
      app.status === "HIRED" ||
      stageId === "stage_6" ||
      stageId === "stage_7" ||
      (typeof orderIndex === "number" && orderIndex >= 6) ||
      stageName.includes("offering") ||
      stageName.includes("mcu") ||
      stageName.includes("hired")
    );
  };

  // Only show jobs that have at least one candidate at offering letter stage or above
  const eligibleJobs = useMemo(() => {
    return jobs.filter((job) => {
      const jobApps = applications.filter((app) => app.jobId === job.id);
      return jobApps.some(isOfferingOrAbove);
    });
  }, [jobs, applications]);

  const jobApplications = useMemo(() => {
    if (!selectedJobId) return [];
    return applications.filter((app) => app.jobId === selectedJobId);
  }, [applications, selectedJobId]);

  // Filter only candidates at offering letter stage or above
  const eligibleCandidates = useMemo(() => {
    return jobApplications.filter(isOfferingOrAbove);
  }, [jobApplications]);

  const jobOptions = useMemo(() => {
    return eligibleJobs.map((job) => ({
      value: job.id,
      label: `${job.noRegistrasi || "LOWONGAN"} - ${job.posisi}`,
      subLabel: `${job.customerName || "Customer"} • Site: ${job.location || "-"}${job.noB1 && job.noB1 !== "-" ? ` • No B1: ${job.noB1}` : ""
        }`,
      badge: job.customerName || undefined,
      badgeColor: "blue" as const,
    }));
  }, [eligibleJobs]);

  const candidateOptions = useMemo(() => {
    return eligibleCandidates.map((app) => {
      const name = app.candidateProfile?.user?.name || "Kandidat";
      const stageName = app.currentStage?.name || app.status || "Offering";
      const nik = app.candidateProfile?.nik
        ? `NIK: ${app.candidateProfile.nik}`
        : "";
      const phone = app.candidateProfile?.user?.phone
        ? `Telp: ${app.candidateProfile.user.phone}`
        : "";
      const meta = [nik, phone].filter(Boolean).join(" • ");
      return {
        value: app.id,
        label: name,
        subLabel: meta || `Posisi: ${selectedJob?.posisi || "-"}`,
        badge: stageName,
        badgeColor: "green" as const,
      };
    });
  }, [eligibleCandidates, selectedJob]);

  const selectedApp = useMemo(() => {
    return applications.find((a) => a.id === selectedAppId);
  }, [applications, selectedAppId]);

  const selectedCandidateProfile = selectedApp?.candidateProfile;
  const candidateFullName =
    selectedCandidateProfile?.user?.name ||
    selectedCandidateProfile?.nik ||
    "Kandidat Terpilih";

  // Area auto-derived from selected job's site
  const selectedArea = useMemo(() => {
    if (!selectedJob) return "";
    return selectedJob.site?.name || selectedJob.location || "";
  }, [selectedJob]);

  // Fixed BPJS values for employee OL type
  const bpjsPerusahaan = useMemo(
    () => [
      { label: "BPJS Ketenagakerjaan / JHT", value: "3,7%" },
      { label: "BPJS Ketenagakerjaan / JKK", value: "0,89%" },
      { label: "BPJS Ketenagakerjaan / JKM", value: "0,3%" },
      { label: "BPJS Ketenagakerjaan / JP", value: "2%" },
      { label: "BPJS Kesehatan", value: "4%" },
    ],
    [],
  );

  const bpjsKaryawan = useMemo(
    () => [
      { label: "BPJS Ketenagakerjaan / JHT", value: "2%" },
      { label: "BPJS Ketenagakerjaan / JP", value: "1%" },
      { label: "BPJS Kesehatan", value: "1%" },
      { label: "PPH21", value: "" },
      { label: "Potongan koperasi karyawan", value: "" },
    ],
    [],
  );

  // Offering Letter form data assembled
  const olFormData = useMemo((): OfferingLetterDataV2 | null => {
    if (!selectedJob || !selectedCandidateProfile) return null;
    return {
      type: olType,
      nomorSurat,
      perihal,
      nama: candidateFullName,
      posisi: selectedJob.posisi,
      pointOfHire: olType === "employee" ? pointOfHire : "",
      area: selectedArea,
      masaKontrak,
      rosterJamKerja: olType === "employee" ? rosterJamKerja : "",
      tanggungJawab: tanggungJawab.filter((t) => t.trim() !== ""),
      hak: hak.filter((h) => h.trim() !== ""),
      benefit: benefit.filter((b) => b.trim() !== ""),
      bpjsPerusahaan,
      bpjsKaryawan,
    };
  }, [
    olType,
    nomorSurat,
    perihal,
    candidateFullName,
    selectedJob,
    selectedCandidateProfile,
    pointOfHire,
    selectedArea,
    masaKontrak,
    rosterJamKerja,
    tanggungJawab,
    hak,
    benefit,
    bpjsPerusahaan,
    bpjsKaryawan,
  ]);

  // -------------------------------------------------------------------------
  // BAST LOGIC
  // -------------------------------------------------------------------------
  const customerOptions = useMemo(() => {
    return customers.map((c) => ({
      value: c.id,
      label: c.name,
      subLabel: c.code ? `Kode Perusahaan: ${c.code}` : undefined,
      badge: c.code || "Mitra",
      badgeColor: "blue" as const,
    }));
  }, [customers]);
  const availableBastJobs = useMemo(() => {
    if (!bastCustomerId) return [];

    return jobs.filter((j) => {
      if (j.customerId !== bastCustomerId) return false;

      if (bastMonth && j.tanggalMasuk) {
        const dateStr =
          typeof j.tanggalMasuk === "string"
            ? j.tanggalMasuk.substring(0, 7)
            : new Date(j.tanggalMasuk).toISOString().substring(0, 7);
        if (dateStr !== bastMonth) return false;
      }

      if (bastSelectedAreas.length > 0) {
        if (!bastSelectedAreas.includes(j.siteId)) return false;
      }

      return true;
    });
  }, [jobs, bastCustomerId, bastMonth, bastSelectedAreas]);

  const availableBastCandidates = useMemo(() => {
    if (bastSelectedJobs.length === 0) return [];

    return applications.filter((app) => {
      if (!bastSelectedJobs.includes(app.jobId)) return false;
      if (app.status === "REJECTED" || app.status === "WITHDRAWN") return false;
      const orderIndex = app.currentStage?.orderIndex;
      return (
        app.status === "HIRED" ||
        app.currentStageId === "stage_6" ||
        app.currentStageId === "stage_7" ||
        (typeof orderIndex === "number" && orderIndex >= 6)
      );
    });
  }, [applications, bastSelectedJobs]);

  const filteredBastCandidates = useMemo(() => {
    if (!bastSearchQuery) return availableBastCandidates;
    const q = bastSearchQuery.toLowerCase();
    return availableBastCandidates.filter((app) => {
      const name = app.candidateProfile?.user?.name?.toLowerCase() || "";
      const nik = app.candidateProfile?.nik || "";
      const job = jobs.find((j) => j.id === app.jobId);
      const pos = (job?.posisi || "").toLowerCase();
      return name.includes(q) || nik.includes(q) || pos.includes(q);
    });
  }, [availableBastCandidates, bastSearchQuery, jobs]);

  useEffect(() => {
    const newInputs: Record<string, any> = { ...bastInputs };
    availableBastCandidates.forEach((app) => {
      if (!newInputs[app.id]) {
        let initialData: any = {};
        if (app.stageData) {
          try {
            const sd =
              typeof app.stageData === "string"
                ? JSON.parse(app.stageData)
                : app.stageData;
            if (sd.bast) initialData = sd.bast;
          } catch (e) { }
        }
        newInputs[app.id] = {
          status: initialData.status || "LOKAL",
          nrp: initialData.nrp || "",
          start: initialData.start || "",
          end: initialData.end || "",
          link: initialData.link || "",
          validasi: initialData.validasi || "Valid",
        };
      }
    });
    setBastInputs(newInputs);
  }, [availableBastCandidates]);

  const handleToggleArea = (siteId: string) => {
    setBastSelectedAreas((prev) =>
      prev.includes(siteId)
        ? prev.filter((id) => id !== siteId)
        : [...prev, siteId],
    );
  };

  const handleToggleJob = (jobId: string) => {
    setBastSelectedJobs((prev) =>
      prev.includes(jobId)
        ? prev.filter((id) => id !== jobId)
        : [...prev, jobId],
    );
  };

  const handleToggleSelectAllJobs = () => {
    if (bastSelectedJobs.length === availableBastJobs.length) {
      setBastSelectedJobs([]);
    } else {
      setBastSelectedJobs(availableBastJobs.map((j) => j.id));
    }
  };

  const handleToggleCandidate = (appId: string) => {
    setBastSelectedApps((prev) =>
      prev.includes(appId)
        ? prev.filter((id) => id !== appId)
        : [...prev, appId],
    );
  };

  const handleToggleSelectAllCandidates = () => {
    if (bastSelectedApps.length === filteredBastCandidates.length) {
      setBastSelectedApps([]);
    } else {
      setBastSelectedApps(filteredBastCandidates.map((a) => a.id));
    }
  };

  const handleBastInputChange = (
    appId: string,
    field: string,
    value: string,
  ) => {
    setBastInputs((prev) => ({
      ...prev,
      [appId]: {
        ...(prev[appId] || {}),
        [field]: value,
      },
    }));
  };

  const getCandidateDocStatus = (app: any) => {
    const docs = app?.candidateProfile?.documents || [];
    const certDoc = docs.find((d: any) => {
      const t = (d.documentType || "").toLowerCase();
      return t.includes("sertifikat") || t.includes("bnsp");
    });

    let stageData: any = {};
    try {
      stageData =
        typeof app?.stageData === "string"
          ? JSON.parse(app.stageData)
          : app?.stageData || {};
    } catch (e) {
      stageData = {};
    }

    const bnspVal = stageData?.bnspValidation;
    const hasValidationFile = !!bnspVal?.file;
    const isValidationApproved = bnspVal?.isApproved;

    return {
      hasCert: !!certDoc,
      hasValidation: hasValidationFile,
      isApproved: isValidationApproved,
    };
  };

  const getBastRowsData = () => {
    return bastSelectedApps
      .map((appId, index) => {
        const app = applications.find((a) => a.id === appId);
        if (!app) return null;
        const job = jobs.find((j) => j.id === app.jobId);
        const cand = app.candidateProfile;
        const inputs = bastInputs[appId] || {};
        const site = sites.find((s) => s.id === job?.siteId);

        return {
          no: index + 1,
          noRequest: job?.noRegistrasi || "-",
          noB1: job?.noB1 || "-",
          tanggalTerimaB1: job?.tanggalMasuk || "-",
          nama: cand?.user?.name || cand?.nik || "-",
          nik: cand?.nik || "-",
          posisi: job?.posisi || "-",
          status: inputs.status || "LOKAL",
          nrpDpp: inputs.nrp || "-",
          areaKerja: site?.name || job?.location || "-",
          awalKontrak: inputs.start || "-",
          akhirKontrak: inputs.end || "-",
          linkSertifikat: inputs.link || "-",
          validasi: inputs.validasi || "Valid",
        };
      })
      .filter(Boolean);
  };

  const handleDownloadExcelBAST = async () => {
    if (bastSelectedApps.length === 0) {
      alert("Pilih minimal satu kandidat yang ingin disertakan dalam BAST.");
      return;
    }

    setIsGeneratingBastExcel(true);
    try {
      const currentCustomer = customers.find((c) => c.id === bastCustomerId);
      const rows = getBastRowsData();

      await generateBastExcel(rows, {
        customerName: currentCustomer?.name || "Customer",
        month: bastMonth,
        nomorBast: bastNomorSurat,
        logoUrl: "/logo_company.png",
      });
    } catch (err) {
      console.error("Error generating Excel BAST:", err);
      alert("Terjadi kesalahan saat memproses file Excel BAST.");
    } finally {
      setIsGeneratingBastExcel(false);
    }
  };

  const handleDownloadStatementPdfBAST = async () => {
    if (bastSelectedApps.length === 0) {
      alert(
        "Pilih minimal satu kandidat yang ingin disertakan dalam Surat Pernyataan BAST.",
      );
      return;
    }

    setIsGeneratingStatementPdf(true);
    try {
      const currentCustomer = customers.find((c) => c.id === bastCustomerId);
      const rows = getBastRowsData();

      await generateBastStatementLetterPDF(rows, {
        customerName: currentCustomer?.name || "Customer",
        month: bastMonth,
        nomorBast: bastNomorSurat,
        logoUrl: "/logo_company.png",
      });
    } catch (err: any) {
      console.error("Error generating Surat Pernyataan BAST PDF:", err);
      alert(
        "Terjadi kesalahan saat memproses Surat Pernyataan BAST PDF: " +
        (err?.message || err),
      );
    } finally {
      setIsGeneratingStatementPdf(false);
    }
  };

  const handleDownloadZipBAST = async () => {
    if (bastSelectedApps.length === 0) {
      alert(
        "Pilih minimal satu kandidat yang ingin disertakan dalam paket BAST.",
      );
      return;
    }

    setIsGeneratingBastZip(true);
    setBastZipProgress({
      step: 1,
      totalSteps: 5,
      message: "Menginisialisasi paket BAST...",
      percent: 5,
    });

    try {
      const currentCustomer = customers.find((c) => c.id === bastCustomerId);
      const rows = getBastRowsData();

      const candidateItems = bastSelectedApps
        .map((appId) => {
          const app = applications.find((a) => a.id === appId);
          if (!app) return null;
          const cand = app.candidateProfile;
          const inputs = bastInputs[appId] || {};
          const job = jobs.find((j) => j.id === app.jobId);
          const site = sites.find((s) => s.id === job?.siteId);

          return {
            appId: app.id,
            nama: cand?.user?.name || cand?.nik || "Kandidat",
            nik: cand?.nik || "-",
            nrp: inputs.nrp || "",
            posisi: job?.posisi || "-",
            areaKerja: site?.name || job?.location || "-",
          };
        })
        .filter(Boolean) as any[];

      const res = await generateBastZipPackage(
        rows,
        candidateItems,
        {
          customerName: currentCustomer?.name || "Customer",
          month: bastMonth,
          nomorBast: bastNomorSurat,
          logoUrl: "/logo_company.png",
        },
        (progress) => {
          setBastZipProgress(progress);
        },
      );

      setFeedbackMsg({
        type: "success",
        text: `Paket BAST (.zip) berhasil diunduh (${res.totalCandidates} kandidat).`,
      });
    } catch (err: any) {
      console.error("Error generating ZIP BAST:", err);
      alert(
        "Terjadi kesalahan saat membuat paket BAST: " + (err?.message || err),
      );
    } finally {
      setIsGeneratingBastZip(false);
      setBastZipProgress(null);
    }
  };

  // -------------------------------------------------------------------------
  // MCU LOGIC (Prototype Surat Pengantar MCU Batch)
  // -------------------------------------------------------------------------
  // Clinics filtered by selected province
  const availableMcuClinics = useMemo(() => {
    if (!mcuProvinceId) return clinics;
    return clinics.filter((c) => c.provinceId === mcuProvinceId);
  }, [clinics, mcuProvinceId]);

  const selectedClinic: McuClinic = useMemo(() => {
    const found = clinics.find((c) => c.id === mcuClinicId);
    if (found) {
      return {
        id: found.id,
        code: found.code,
        name: found.name,
        nama: found.name,
        address: found.address,
        alamat: found.address,
        provinceId: found.provinceId,
        province: found.province,
        wilayah: found.province?.name || "-",
        site: "-",
      };
    }
    if (clinics.length > 0) {
      const first = clinics[0];
      return {
        id: first.id,
        code: first.code,
        name: first.name,
        nama: first.name,
        address: first.address,
        alamat: first.address,
        provinceId: first.provinceId,
        province: first.province,
        wilayah: first.province?.name || "-",
        site: "-",
      };
    }
    return MCU_CLINICS.find((c) => c.id === mcuClinicId) || MCU_CLINICS[0];
  }, [clinics, mcuClinicId]);

  // Helper to determine if an application reached MCU stage (excluding rejected/withdrawn)
  const isCandidateAtMcuStage = (app: any) => {
    if (app.status === "REJECTED" || app.status === "WITHDRAWN") return false;
    const stageId = (app.currentStageId || "").toLowerCase();
    const stageName = (app.currentStage?.name || "").toLowerCase();
    const orderIndex = app.currentStage?.orderIndex;
    const inHistory = app.history?.some(
      (h: any) =>
        (h.stageId || "").toLowerCase() === "stage_7" ||
        (h.stage?.name || "").toLowerCase().includes("mcu"),
    );
    return (
      stageId === "stage_7" ||
      stageName.includes("mcu") ||
      (typeof orderIndex === "number" && orderIndex >= 7) ||
      inHistory ||
      app.status === "HIRED"
    );
  };

  // Build full pool of candidates at MCU stage (combining active DB applications + mock prototype candidates)
  const allMcuCandidates = useMemo(() => {
    const dbCandidates: McuCandidateRow[] = applications
      .filter(isCandidateAtMcuStage)
      .map((app) => {
        const job = jobs.find((j) => j.id === app.jobId);
        const cand = app.candidateProfile;
        const site = sites.find((s) => s.id === job?.siteId);
        const customer = customers.find((c) => c.id === job?.customerId);
        return {
          id: app.id,
          nama: (cand?.user?.name || cand?.nik || "Kandidat").toUpperCase(),
          nik: cand?.nik || "-",
          posisi: (job?.posisi || "WELDER").toUpperCase(),
          kategori: "PRE EMPLOYEE",
          paketMcu:
            site?.mcuPackage || "Paket Standar OHS Tambang - Fit to Work",
          site: site?.name || job?.location || "Head Office / Cikarang",
          customer:
            customer?.name || job?.customerName || "PT. Dian Pandu Pratama",
          jobOpeningId: job?.id,
          applicationId: app.id,
        };
      });

    return dbCandidates;
  }, [applications, jobs, sites, customers]);

  // Unique Filter Options
  const mcuPositions = useMemo(() => {
    const pos = Array.from(
      new Set(allMcuCandidates.map((c) => c.posisi)),
    ).filter(Boolean);
    return pos.sort();
  }, [allMcuCandidates]);

  const mcuSites = useMemo(() => {
    const sts = Array.from(new Set(allMcuCandidates.map((c) => c.site))).filter(
      Boolean,
    );
    return sts.sort();
  }, [allMcuCandidates]);

  const mcuCustomers = useMemo(() => {
    const custs = Array.from(
      new Set(allMcuCandidates.map((c) => c.customer)),
    ).filter(Boolean);
    return custs.sort();
  }, [allMcuCandidates]);

  const provinceOptions = useMemo(() => {
    return provinces.map((prov) => ({
      value: prov.id,
      label: prov.name,
      subLabel: prov.code ? `Kode Wilayah: ${prov.code}` : undefined,
      badge: prov.code || undefined,
      badgeColor: "purple" as const,
    }));
  }, [provinces]);

  const clinicOptions = useMemo(() => {
    return availableMcuClinics.map((clinic) => {
      const name = clinic.name || clinic.nama || "Klinik";
      const provName = clinic.province?.name || clinic.wilayah || "";
      const addr = clinic.address || clinic.alamat || "";
      return {
        value: clinic.id,
        label: name,
        subLabel: `${addr ? `${addr} • ` : ""}Wilayah: ${provName || "-"}`,
        badge: clinic.code || "Klinik",
        badgeColor: "green" as const,
      };
    });
  }, [availableMcuClinics]);

  const mcuPosisiOptions = useMemo(() => {
    return mcuPositions.map((pos) => ({
      value: pos,
      label: pos,
    }));
  }, [mcuPositions]);

  const mcuSiteOptions = useMemo(() => {
    return mcuSites.map((site) => ({
      value: site,
      label: site,
    }));
  }, [mcuSites]);

  const mcuCustomerOptions = useMemo(() => {
    return mcuCustomers.map((cust) => ({
      value: cust,
      label: cust,
    }));
  }, [mcuCustomers]);

  // Filtered Candidate List
  const filteredMcuCandidates = useMemo(() => {
    return allMcuCandidates.filter((cand) => {
      if (mcuFilterPosisi && cand.posisi !== mcuFilterPosisi) return false;
      if (mcuFilterSite && cand.site !== mcuFilterSite) return false;
      if (mcuFilterCustomer && cand.customer !== mcuFilterCustomer)
        return false;
      if (mcuSearchQuery) {
        const q = mcuSearchQuery.toLowerCase();
        const matchName = cand.nama.toLowerCase().includes(q);
        const matchNik = cand.nik.toLowerCase().includes(q);
        const matchPos = cand.posisi.toLowerCase().includes(q);
        if (!matchName && !matchNik && !matchPos) return false;
      }
      return true;
    });
  }, [
    allMcuCandidates,
    mcuFilterPosisi,
    mcuFilterSite,
    mcuFilterCustomer,
    mcuSearchQuery,
  ]);

  // Selected candidates prepared for document rendering
  const selectedMcuCandidatesList = useMemo(() => {
    return mcuSelectedCandIds
      .map((id) => allMcuCandidates.find((c) => c.id === id))
      .filter((c): c is McuCandidateRow => Boolean(c))
      .map((cand, idx) => {
        const overrides = mcuCandidateOverrides[cand.id] || {};
        return {
          id: cand.id,
          no: idx + 1,
          nama: cand.nama,
          nik: cand.nik,
          posisi: cand.posisi,
          kategori: overrides.kategori || cand.kategori || "PRE EMPLOYEE",
          paketMcu:
            overrides.paketMcu ||
            cand.paketMcu ||
            "Paket Standar OHS Tambang - Fit to Work",
          site: cand.site,
          customer: cand.customer,
        };
      });
  }, [mcuSelectedCandIds, allMcuCandidates, mcuCandidateOverrides]);

  const handleToggleSelectCandidate = (id: string) => {
    setMcuSelectedCandIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleSelectAllFiltered = () => {
    const filteredIds = filteredMcuCandidates.map((c) => c.id);
    setMcuSelectedCandIds((prev) =>
      Array.from(new Set([...prev, ...filteredIds])),
    );
  };

  const handleDeselectAllFiltered = () => {
    const filteredIdSet = new Set(filteredMcuCandidates.map((c) => c.id));
    setMcuSelectedCandIds((prev) =>
      prev.filter((id) => !filteredIdSet.has(id)),
    );
  };

  const handleUpdateCandidateOverride = (
    id: string,
    field: "kategori" | "paketMcu",
    value: string,
  ) => {
    setMcuCandidateOverrides((prev) => ({
      ...prev,
      [id]: {
        ...prev[id],
        [field]: value,
      },
    }));
  };

  // -------------------------------------------------------------------------
  // DATABASE PERSISTENCE & GENERATION HANDLERS
  // -------------------------------------------------------------------------
  // DOCUMENT GENERATION & EXPORT HANDLERS
  // -------------------------------------------------------------------------
  const handleDownloadOfferingDocx = async () => {
    if (!olFormData) {
      alert("Harap lengkapi Nomor Surat, Lowongan, dan Kandidat.");
      return;
    }
    try {
      setIsDownloading(true);
      await generateOfferingLetterDocx(olFormData, "/logo_company.png");
    } catch (err) {
      console.error("Error generating Offering DOCX:", err);
      alert("Gagal mengunduh dokumen Offering Letter (.docx).");
    } finally {
      setIsDownloading(false);
    }
  };

  const handleDownloadOfferingPdf = async () => {
    if (!olFormData) {
      alert("Harap lengkapi form dengan benar.");
      return;
    }
    setIsDownloading(true);
    try {
      await generatePdfFromElement(
        "offering-pdf-template",
        `Offering_Letter_${candidateFullName.replace(/\s+/g, "_")}`,
        "/logo_company.png",
      );
    } catch (err) {
      console.error("Error generating Offering PDF:", err);
      alert("Gagal mengunduh dokumen Offering Letter (.pdf).");
    } finally {
      setIsDownloading(false);
    }
  };

  const handlePreviewOfferingPdf = async () => {
    if (!olFormData) {
      alert("Harap lengkapi Nomor Surat, Lowongan, dan Kandidat.");
      return;
    }
    setIsGeneratingPreview(true);
    try {
      const result = await generatePdfPreviewUrlFromElement(
        "offering-pdf-template",
        "/logo_company.png",
      );
      if (!result) return;

      if (pdfPreviewUrlRef.current) {
        URL.revokeObjectURL(pdfPreviewUrlRef.current);
      }
      pdfPreviewUrlRef.current = result.url;
      setPdfPreviewState({
        docType: "offering",
        url: result.url,
        sizeKb: result.sizeKb,
        generatedAt: new Date().toLocaleTimeString("id-ID", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        }),
      });
      setTimeout(() => {
        pdfPreviewRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      }, 100);
    } catch (err) {
      console.error("Error previewing Offering PDF:", err);
      alert("Gagal membuat pratinjau PDF Offering Letter.");
    } finally {
      setIsGeneratingPreview(false);
    }
  };

  const handleDownloadMcuDocx = async () => {
    if (!mcuNomorSurat) {
      alert("Harap isi Nomor Surat terlebih dahulu.");
      return;
    }
    if (selectedMcuCandidatesList.length === 0) {
      alert("Pilih minimal satu kandidat yang sudah mencapai tahap MCU.");
      return;
    }
    const batchData: McuBatchDocumentData = {
      nomorSurat: mcuNomorSurat,
      perihal: "Surat Pengantar MCU",
      klinikNama:
        selectedClinic.name || selectedClinic.nama || "Klinik Rekanan MCU",
      klinikAlamat: selectedClinic.address || selectedClinic.alamat || "-",
      candidates: selectedMcuCandidatesList.map((c, i) => ({
        no: i + 1,
        nama: c.nama,
        nik: c.nik,
        posisi: c.posisi,
        kategori: c.kategori,
        paketMcu: c.paketMcu,
      })),
      picNama: DEFAULT_MCU_CONTACT.picName,
      picJabatan: DEFAULT_MCU_CONTACT.picJabatan,
      picTelepon: DEFAULT_MCU_CONTACT.picPhone,
      emails: DEFAULT_MCU_CONTACT.resultEmails,
      billingPerusahaan: DEFAULT_MCU_CONTACT.billing.company,
      billingUp: DEFAULT_MCU_CONTACT.billing.up,
      billingAlamat: DEFAULT_MCU_CONTACT.billing.address,
      kota: DEFAULT_MCU_CONTACT.signee.city,
      tanggalSurat: formattedDate,
      signeeNama: DEFAULT_MCU_CONTACT.signee.name,
      signeeJabatan: DEFAULT_MCU_CONTACT.signee.title,
    };
    try {
      setIsDownloading(true);
      await generateMcuBatchDocx(batchData, "/logo_company.png");
    } catch (err) {
      console.error("Error generating MCU DOCX:", err);
      alert("Gagal mengunduh Surat Pengantar MCU (.docx).");
    } finally {
      setIsDownloading(false);
    }
  };

  const handleDownloadMcuPdf = async () => {
    if (!mcuNomorSurat) {
      alert("Harap isi Nomor Surat terlebih dahulu.");
      return;
    }
    if (selectedMcuCandidatesList.length === 0) {
      alert("Pilih minimal satu kandidat yang sudah mencapai tahap MCU.");
      return;
    }
    setIsDownloading(true);
    try {
      const cleanSurat = mcuNomorSurat.replace(/[\/\\]/g, "_");
      await generatePdfFromElement(
        "mcu-pdf-template",
        `Surat_Pengantar_MCU_${cleanSurat}`,
        "/logo_company.png",
      );
    } catch (err) {
      console.error("Error generating MCU PDF:", err);
      alert("Gagal mengunduh Surat Pengantar MCU (.pdf).");
    } finally {
      setIsDownloading(false);
    }
  };

  const handlePreviewMcuPdf = async () => {
    if (!mcuNomorSurat) {
      alert("Harap isi Nomor Surat terlebih dahulu.");
      return;
    }
    if (selectedMcuCandidatesList.length === 0) {
      alert("Pilih minimal satu kandidat yang sudah mencapai tahap MCU.");
      return;
    }
    setIsGeneratingPreview(true);
    try {
      const result = await generatePdfPreviewUrlFromElement(
        "mcu-pdf-template",
        "/logo_company.png",
      );
      if (!result) return;

      if (pdfPreviewUrlRef.current) {
        URL.revokeObjectURL(pdfPreviewUrlRef.current);
      }
      pdfPreviewUrlRef.current = result.url;
      setPdfPreviewState({
        docType: "mcu",
        url: result.url,
        sizeKb: result.sizeKb,
        generatedAt: new Date().toLocaleTimeString("id-ID", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        }),
      });
      setTimeout(() => {
        pdfPreviewRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      }, 100);
    } catch (err) {
      console.error("Error previewing MCU PDF:", err);
      alert("Gagal membuat pratinjau PDF Surat Pengantar MCU.");
    } finally {
      setIsGeneratingPreview(false);
    }
  };

  // Current formatted date
  const formattedDate = new Date().toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  // Compute document title for the OL type
  const olDocTitle =
    olType === "internship"
      ? "SURAT PENAWARAN MAGANG"
      : "SURAT PENAWARAN KERJA";

  const olDocSubtitle = "(OFFERING LETTER)";

  return (
    <div className="flex-1 h-full overflow-y-auto bg-surface-container-lowest p-6">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header & Controls */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-table-border">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold text-on-surface">
                Generate Documents
              </h1>
            </div>
            <p className="text-sm text-on-surface-variant mt-0.5">
              Kelola dan terbitkan Offering Letter, Berita Acara Serah Terima
              (BAST), dan Surat Pengantar MCU secara otomatis dari database.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={handleRefreshData}
              disabled={isRefreshing}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-surface border border-table-border hover:bg-surface-container-low text-on-surface rounded-xl transition-colors shadow-xs"
              title="Perbarui data langsung dari database"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin text-primary" : ""}`}
              />
              <span>{isRefreshing ? "Menyinkronkan..." : "Sync DB"}</span>
            </button>
          </div>
        </div>

        {/* Feedback Alert */}
        {feedbackMsg && (
          <div
            className={`p-4 rounded-xl border flex items-center justify-between text-sm transition-all animate-fadeIn ${feedbackMsg.type === "success"
                ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                : "bg-red-50 text-red-800 border-red-200"
              }`}
          >
            <div className="flex items-center gap-2">
              {feedbackMsg.type === "success" ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              ) : (
                <AlertCircle className="w-4 h-4 text-red-600" />
              )}
              <span className="font-medium">{feedbackMsg.text}</span>
            </div>
            <button
              onClick={() => setFeedbackMsg(null)}
              className="text-xs hover:opacity-75"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Tab Selection */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <button
            onClick={() => setDocumentType("offering")}
            className={`flex items-center justify-center gap-2.5 p-3.5 rounded-xl border font-semibold text-sm transition-all cursor-pointer ${documentType === "offering"
                ? "bg-primary text-white border-primary shadow-sm"
                : "bg-surface text-on-surface border-table-border hover:bg-surface-container-low"
              }`}
          >
            <FileText className="w-4 h-4" />
            <span>Offering Letter</span>
          </button>

          <button
            onClick={() => setDocumentType("bast")}
            className={`flex items-center justify-center gap-2.5 p-3.5 rounded-xl border font-semibold text-sm transition-all cursor-pointer ${documentType === "bast"
                ? "bg-primary text-white border-primary shadow-sm"
                : "bg-surface text-on-surface border-table-border hover:bg-surface-container-low"
              }`}
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>BAST Serah Terima (Excel)</span>
          </button>

          <button
            onClick={() => setDocumentType("mcu")}
            className={`flex items-center justify-center gap-2.5 p-3.5 rounded-xl border font-semibold text-sm transition-all cursor-pointer ${documentType === "mcu"
                ? "bg-primary text-white border-primary shadow-sm"
                : "bg-surface text-on-surface border-table-border hover:bg-surface-container-low"
              }`}
          >
            <HeartPulse className="w-4 h-4" />
            <span>Surat Pengantar MCU</span>
          </button>
        </div>

        {/* Main Content Area */}
        <div className="bg-surface p-6 rounded-2xl border border-table-border shadow-xs space-y-6">
          {/* ========================================================================= */}
          {/* 1. OFFERING LETTER TAB */}
          {/* ========================================================================= */}
          {documentType === "offering" && (
            <div className="space-y-6">
              <div className="flex items-center justify-between pb-3 border-b border-table-border">
                <div>
                  <h2 className="text-base font-semibold text-on-surface">
                    Form Offering Letter
                  </h2>
                  <p className="text-xs text-on-surface-variant">
                    Pilih tipe OL, lowongan, dan kandidat yang telah mencapai
                    tahap offering letter atau di atasnya.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-1 text-[11px] font-semibold bg-primary/10 text-primary rounded-md border border-primary/20">
                    Format Resmi DPP
                  </span>
                </div>
              </div>

              {/* OL Type Selector */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-xs font-semibold text-on-surface uppercase">
                    Tipe Offering Letter
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      applyDefaultTemplate(olType, selectedJob?.posisi)
                    }
                    className="text-xs text-primary hover:underline font-medium cursor-pointer"
                    title="Muat ulang teks template resmi sesuai dokumen acuan"
                  >
                    Muat Ulang Teks Template Standar
                  </button>
                </div>
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => handleSelectOlType("employee")}
                    className={`flex-1 p-3 rounded-xl border-2 text-sm font-semibold transition-all cursor-pointer ${olType === "employee"
                        ? "border-primary bg-primary/5 text-primary"
                        : "border-table-border bg-surface text-on-surface-variant hover:border-primary/30"
                      }`}
                  >
                    <div className="flex items-center justify-center gap-2">
                      <div
                        className={`w-3 h-3 rounded-full border-2 ${olType === "employee" ? "border-primary bg-primary" : "border-gray-300"}`}
                      />
                      <span>Employee (Karyawan)</span>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectOlType("internship")}
                    className={`flex-1 p-3 rounded-xl border-2 text-sm font-semibold transition-all cursor-pointer ${olType === "internship"
                        ? "border-primary bg-primary/5 text-primary"
                        : "border-table-border bg-surface text-on-surface-variant hover:border-primary/30"
                      }`}
                  >
                    <div className="flex items-center justify-center gap-2">
                      <div
                        className={`w-3 h-3 rounded-full border-2 ${olType === "internship" ? "border-primary bg-primary" : "border-gray-300"}`}
                      />
                      <span>Internship (Magang)</span>
                    </div>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {/* Nomor Surat */}
                <div>
                  <label className="block text-xs font-semibold text-on-surface uppercase mb-1.5">
                    No. Surat <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={nomorSurat}
                    onChange={(e) => setNomorSurat(e.target.value)}
                    placeholder="Contoh: DPP/750/OL/IX/2026"
                    className="w-full bg-surface-container-lowest border border-table-border rounded-lg px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 text-on-surface"
                  />
                </div>

                {/* Perihal (auto-derived) */}
                <div>
                  <label className="block text-xs font-semibold text-on-surface uppercase mb-1.5">
                    Perihal (Otomatis)
                  </label>
                  <input
                    type="text"
                    value={perihal}
                    readOnly
                    className="w-full bg-surface-container border border-table-border rounded-lg px-3.5 py-2 text-sm text-on-surface-variant cursor-not-allowed outline-none"
                  />
                </div>

                {/* Pilih Lowongan */}
                <div>
                  <label className="block text-xs font-semibold text-on-surface uppercase mb-1.5">
                    Lowongan Pekerjaan <span className="text-red-500">*</span>
                  </label>
                  <SearchableSelect
                    options={jobOptions}
                    value={selectedJobId}
                    onChange={(val) => {
                      setSelectedJobId(val);
                      setSelectedAppId("");
                    }}
                    placeholder="-- Pilih Lowongan Pekerjaan --"
                    searchPlaceholder="Cari registrasi, posisi, customer, site..."
                  />
                  {eligibleJobs.length === 0 && (
                    <p className="text-[11px] text-amber-600 mt-1">
                      Belum ada lowongan dengan kandidat di tahap Offering
                      Letter atau di atasnya.
                    </p>
                  )}
                </div>

                {/* Pilih Kandidat */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-semibold text-on-surface uppercase">
                      Kandidat <span className="text-red-500">*</span>
                    </label>
                    {selectedJobId && (
                      <span className="text-[11px] text-on-surface-variant font-medium">
                        {eligibleCandidates.length} kandidat eligible
                      </span>
                    )}
                  </div>
                  <SearchableSelect
                    options={candidateOptions}
                    value={selectedAppId}
                    onChange={(val) => setSelectedAppId(val)}
                    disabled={!selectedJobId || eligibleCandidates.length === 0}
                    placeholder={
                      !selectedJobId
                        ? "-- Pilih Lowongan Terlebih Dahulu --"
                        : eligibleCandidates.length === 0
                          ? "-- Tidak ada kandidat eligible --"
                          : "-- Pilih Kandidat --"
                    }
                    searchPlaceholder="Cari nama kandidat, NIK, stage..."
                  />
                </div>

                {/* Nama (autofill, disabled) */}
                <div>
                  <label className="block text-xs font-semibold text-on-surface uppercase mb-1.5">
                    Nama (Otomatis)
                  </label>
                  <input
                    type="text"
                    value={selectedCandidateProfile ? candidateFullName : ""}
                    readOnly
                    placeholder="Pilih kandidat untuk mengisi otomatis"
                    className="w-full bg-surface-container border border-table-border rounded-lg px-3.5 py-2 text-sm text-on-surface-variant cursor-not-allowed outline-none"
                  />
                </div>

                {/* Posisi (autofill, disabled) */}
                <div>
                  <label className="block text-xs font-semibold text-on-surface uppercase mb-1.5">
                    Posisi (Otomatis)
                  </label>
                  <input
                    type="text"
                    value={selectedJob ? selectedJob.posisi : ""}
                    readOnly
                    placeholder="Pilih lowongan untuk mengisi otomatis"
                    className="w-full bg-surface-container border border-table-border rounded-lg px-3.5 py-2 text-sm text-on-surface-variant cursor-not-allowed outline-none"
                  />
                </div>

                {/* Point of Hire - only for employee */}
                {olType === "employee" && (
                  <div>
                    <label className="block text-xs font-semibold text-on-surface uppercase mb-1.5">
                      Point of Hire
                    </label>
                    <input
                      type="text"
                      value={pointOfHire}
                      onChange={(e) => setPointOfHire(e.target.value)}
                      placeholder="Contoh: Lokal"
                      className="w-full bg-surface-container-lowest border border-table-border rounded-lg px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 text-on-surface"
                    />
                  </div>
                )}

                {/* Area (autofill, disabled) */}
                <div>
                  <label className="block text-xs font-semibold text-on-surface uppercase mb-1.5">
                    Area (Otomatis)
                  </label>
                  <input
                    type="text"
                    value={selectedArea}
                    readOnly
                    placeholder="Terisi otomatis dari area lowongan"
                    className="w-full bg-surface-container border border-table-border rounded-lg px-3.5 py-2 text-sm text-on-surface-variant cursor-not-allowed outline-none"
                  />
                </div>

                {/* Masa Kontrak */}
                <div className={olType === "employee" ? "" : "md:col-span-2"}>
                  <label className="block text-xs font-semibold text-on-surface uppercase mb-1.5">
                    Masa Kontrak <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={masaKontrak}
                    onChange={(e) => setMasaKontrak(e.target.value)}
                    placeholder={
                      olType === "internship"
                        ? "Contoh: 3 (Tiga) Bulan"
                        : "Contoh: 1 Tahun"
                    }
                    className="w-full bg-surface-container-lowest border border-table-border rounded-lg px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 text-on-surface"
                  />
                </div>
              </div>

              {/* Roster & Jam Kerja - only for employee */}
              {olType === "employee" && (
                <div>
                  <label className="block text-xs font-semibold text-on-surface uppercase mb-1.5">
                    Roster & Jam Kerja (Otomatis)
                  </label>
                  <textarea
                    rows={3}
                    value={rosterJamKerja}
                    readOnly
                    className="w-full bg-surface-container border border-table-border rounded-lg p-3 text-sm text-on-surface-variant cursor-not-allowed outline-none resize-none"
                  />
                </div>
              )}

              {/* Repeatable: Tanggung Jawab */}
              <RepeatableField
                label="Tanggung Jawab"
                items={tanggungJawab}
                onChange={setTanggungJawab}
                addLabel="Tambah Tanggung Jawab"
                placeholder={
                  olType === "internship"
                    ? `Contoh: Bertanggung jawab dan menjalani tugas sebagai ${selectedJob?.posisi || "Internship"}`
                    : `Contoh: Melaksanakan pekerjaan sesuai dengan jabatan ${selectedJob?.posisi || "posisi"} dan uraian pekerjaan yang diberikan oleh perusahaan.`
                }
              />

              {/* Repeatable: Hak */}
              <RepeatableField
                label="Hak"
                items={hak}
                onChange={setHak}
                addLabel="Tambah Hak"
                placeholder={
                  olType === "internship"
                    ? "Contoh: Uang Saku : Rp. 1.250.000,00"
                    : "Contoh: Upah : Rp 6.033.000 (UMSK Kab. Bekasi 2026)"
                }
              />

              {/* Repeatable: Benefit */}
              <RepeatableField
                label="Benefit"
                items={benefit}
                onChange={setBenefit}
                addLabel="Tambah Benefit"
                placeholder={
                  olType === "internship"
                    ? "Contoh: BPJS Ketenagakerjaan (selama Magang)"
                    : "Contoh: Tunjangan Lembur : Dibayarkan sesuai jam lembur actual"
                }
              />

              {/* Fixed BPJS Section - Only for Employee */}
              {olType === "employee" && (
                <div className="p-4 bg-surface-container-lowest rounded-xl border border-table-border space-y-4">
                  <h3 className="text-xs font-semibold text-on-surface uppercase">
                    Potongan BPJS & Pajak (Nilai Tetap)
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Ditanggung Perusahaan */}
                    <div className="p-3 bg-emerald-50/50 rounded-lg border border-emerald-200">
                      <p className="text-xs font-bold text-emerald-800 mb-2">
                        Ditanggung Perusahaan:
                      </p>
                      <div className="space-y-1">
                        {bpjsPerusahaan.map((item, idx) => (
                          <div
                            key={idx}
                            className="flex justify-between text-xs text-emerald-700"
                          >
                            <span>
                              {idx + 1}. {item.label}
                            </span>
                            <span className="font-semibold">
                              : {item.value}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                    {/* Ditanggung Karyawan */}
                    <div className="p-3 bg-amber-50/50 rounded-lg border border-amber-200">
                      <p className="text-xs font-bold text-amber-800 mb-2">
                        Ditanggung Karyawan:
                      </p>
                      <div className="space-y-1">
                        {bpjsKaryawan.map((item, idx) => (
                          <div
                            key={idx}
                            className="flex justify-between text-xs text-amber-700"
                          >
                            <span>
                              {idx + 1}. {item.label}
                            </span>
                            {item.value && (
                              <span className="font-semibold">
                                : {item.value}
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              <div className="pt-4 border-t border-table-border flex flex-wrap justify-end gap-3">
                <button
                  type="button"
                  onClick={handlePreviewOfferingPdf}
                  disabled={
                    !selectedJob ||
                    !selectedCandidateProfile ||
                    isGeneratingPreview ||
                    isDownloading
                  }
                  className="px-5 py-2.5 bg-surface border border-primary/40 hover:bg-primary/5 text-primary rounded-md font-semibold text-sm transition-colors flex items-center gap-2 cursor-pointer disabled:opacity-40"
                >
                  {isGeneratingPreview && documentType === "offering" ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Menyiapkan Preview...</span>
                    </>
                  ) : (
                    <>
                      <Eye className="w-4 h-4" />
                      <span>
                        {pdfPreviewState?.docType === "offering"
                          ? "Refresh Preview PDF"
                          : "Preview PDF"}
                      </span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadOfferingPdf}
                  disabled={
                    !selectedJob || !selectedCandidateProfile || isDownloading
                  }
                  className="px-5 py-2.5 bg-surface border border-table-border hover:bg-surface-container-low text-on-surface rounded-md font-semibold text-sm transition-colors flex items-center gap-2 cursor-pointer disabled:opacity-40"
                >
                  <Download className="w-4 h-4 text-red-600" />
                  <span>
                    {isDownloading ? "Memproses PDF..." : "Download PDF"}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadOfferingDocx}
                  disabled={!selectedJob || !selectedCandidateProfile}
                  className="px-6 py-2.5 text-white bg-primary hover:bg-primary/90 text-on-primary rounded-md font-semibold text-sm transition-colors shadow-sm flex items-center gap-2 cursor-pointer disabled:opacity-40"
                >
                  <Download className="w-4 h-4 text-blue-200" />
                  <span>Download DOCX (Word)</span>
                </button>
              </div>

              {/* Inline Real PDF Preview Panel for Offering Letter */}
              {pdfPreviewState?.docType === "offering" && (
                <div
                  ref={pdfPreviewRef}
                  className="mt-4 rounded-xl border border-table-border bg-surface-container-lowest overflow-hidden shadow-sm"
                >
                  <div className="px-4 py-3 bg-surface-container-low border-b border-table-border flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <FileText className="w-4 h-4 text-red-600" />
                      <span className="text-sm font-semibold text-on-surface">
                        Preview Hasil PDF — Offering Letter
                      </span>
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                        {pdfPreviewState.sizeKb} KB · Diperbarui{" "}
                        {pdfPreviewState.generatedAt}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handlePreviewOfferingPdf}
                        disabled={isGeneratingPreview}
                        className="px-3 py-1.5 text-xs font-semibold rounded-md border border-table-border bg-surface hover:bg-surface-container text-on-surface flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <RefreshCw
                          className={`w-3.5 h-3.5 ${isGeneratingPreview ? "animate-spin" : ""
                            }`}
                        />
                        <span>Refresh</span>
                      </button>
                      <a
                        href={pdfPreviewState.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 text-xs font-semibold rounded-md border border-table-border bg-surface hover:bg-surface-container text-on-surface flex items-center gap-1.5"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Tab Baru</span>
                      </a>
                      <button
                        type="button"
                        onClick={handleClosePdfPreview}
                        className="p-1.5 text-on-surface-variant hover:text-on-surface hover:bg-surface-container rounded-md cursor-pointer"
                        title="Tutup Preview"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <iframe
                    key={pdfPreviewState.url}
                    src={pdfPreviewState.url}
                    title="Preview Hasil PDF Offering Letter"
                    className="w-full h-[860px] bg-neutral-100 border-0 block"
                  />
                </div>
              )}
            </div>
          )}

          {/* ========================================================================= */}
          {/* 2. BAST TAB */}
          {/* ========================================================================= */}
          {documentType === "bast" && (
            <div className="space-y-6">
              <div className="flex items-center justify-between pb-3 border-b border-table-border">
                <div>
                  <h2 className="text-base font-semibold text-on-surface">
                    Filter & Export Berita Acara Serah Terima (BAST)
                  </h2>
                  <p className="text-xs text-on-surface-variant">
                    Saring data lowongan berdasarkan periode, customer, dan area
                    kerja untuk mengunduh dokumen serah terima kandidat dalam
                    format Excel.
                  </p>
                </div>
              </div>

              {/* Form & Filter Grid */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <div>
                  <label className="block text-xs font-semibold text-on-surface uppercase mb-1.5">
                    Nomor Dokumen BAST
                  </label>
                  <input
                    type="text"
                    value={bastNomorSurat}
                    onChange={(e) => setBastNomorSurat(e.target.value)}
                    placeholder="Contoh: DPP/247/BASTMP/IX/2026"
                    className="w-full bg-surface-container-lowest border border-table-border rounded-lg px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 text-on-surface font-mono"
                  />
                  <p className="text-[11px] text-on-surface-variant mt-1">
                    Nomor surat resmi lampiran BAST yang dicantumkan pada judul
                    Excel.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-on-surface uppercase mb-1.5">
                    Periode Bulan & Tahun (Tanggal Masuk)
                  </label>
                  <input
                    type="month"
                    value={bastMonth}
                    onChange={(e) => {
                      setBastMonth(e.target.value);
                      setBastSelectedJobs([]);
                      setBastSelectedApps([]);
                    }}
                    className="w-full bg-surface-container-lowest border border-table-border rounded-lg px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 text-on-surface"
                  />
                  <p className="text-[11px] text-on-surface-variant mt-1">
                    Filter lowongan berdasarkan bulan masuk.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-on-surface uppercase mb-1.5">
                    Customer / Perusahaan Mitra
                  </label>
                  <SearchableSelect
                    options={customerOptions}
                    value={bastCustomerId}
                    onChange={(val) => {
                      setBastCustomerId(val);
                      setBastSelectedAreas([]);
                      setBastSelectedJobs([]);
                      setBastSelectedApps([]);
                    }}
                    placeholder="-- Pilih Customer / Perusahaan Mitra --"
                    searchPlaceholder="Cari nama atau kode perusahaan mitra..."
                  />
                  <p className="text-[11px] text-on-surface-variant mt-1">
                    Perusahaan mitra penerima serah terima.
                  </p>
                </div>
              </div>

              {/* Area / Sites Filter Chips */}
              {bastCustomerId && (
                <div>
                  <label className="block text-xs font-semibold text-on-surface uppercase mb-2">
                    Filter Area / Site Operasional (
                    {
                      sites.filter((s) => s.customerId === bastCustomerId)
                        .length
                    }{" "}
                    Site)
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {sites
                      .filter((s) => s.customerId === bastCustomerId)
                      .map((site) => {
                        const isChecked = bastSelectedAreas.includes(site.id);
                        return (
                          <button
                            type="button"
                            key={site.id}
                            onClick={() => handleToggleArea(site.id)}
                            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${isChecked
                                ? "bg-primary text-white border-primary"
                                : "bg-surface-container hover:bg-surface-container-high text-on-surface border-table-border"
                              }`}
                          >
                            <span>{site.name}</span>
                          </button>
                        );
                      })}
                  </div>
                </div>
              )}

              {/* Jobs Checklist */}
              {bastCustomerId && (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="block text-xs font-semibold text-on-surface uppercase">
                      Pilih Lowongan ({availableBastJobs.length} Lowongan
                      Ditemukan)
                    </label>
                    {availableBastJobs.length > 0 && (
                      <button
                        type="button"
                        onClick={handleToggleSelectAllJobs}
                        className="text-xs text-primary font-semibold hover:underline"
                      >
                        {bastSelectedJobs.length === availableBastJobs.length
                          ? "Batal Pilih Semua"
                          : "Pilih Semua Lowongan"}
                      </button>
                    )}
                  </div>

                  {availableBastJobs.length === 0 ? (
                    <div className="p-4 rounded-xl border border-dashed border-table-border text-center text-xs text-on-surface-variant">
                      Tidak ada lowongan untuk customer dan periode{" "}
                      {bastMonth || "-"}.
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-48 overflow-y-auto border border-table-border rounded-xl p-3 bg-surface-container-lowest">
                      {availableBastJobs.map((job) => (
                        <label
                          key={job.id}
                          className="flex items-center justify-between p-2 rounded-lg hover:bg-surface-container-low transition-colors cursor-pointer group"
                        >
                          <div className="flex items-center gap-3">
                            <input
                              type="checkbox"
                              checked={bastSelectedJobs.includes(job.id)}
                              onChange={() => handleToggleJob(job.id)}
                              className="w-4 h-4 rounded text-primary focus:ring-primary/40 bg-surface border-table-border"
                            />
                            <div>
                              <p className="text-xs font-semibold text-on-surface group-hover:text-primary transition-colors">
                                {job.noRegistrasi} — {job.posisi}
                              </p>
                              <p className="text-[11px] text-on-surface-variant">
                                Site: {job.location} | Form B1: {job.noB1}
                              </p>
                            </div>
                          </div>
                          <span className="text-[11px] text-on-surface-variant font-mono">
                            {job.tanggalMasuk
                              ? new Date(job.tanggalMasuk).toLocaleDateString(
                                "id-ID",
                              )
                              : "-"}
                          </span>
                        </label>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Candidates Table */}
              {bastSelectedJobs.length > 0 && (
                <div className="space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <label className="text-xs font-semibold text-on-surface uppercase">
                        Kandidat Lolos / Hired ({availableBastCandidates.length}{" "}
                        Orang)
                      </label>
                      <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-100 text-emerald-800">
                        {bastSelectedApps.length} Terpilih
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-on-surface-variant" />
                        <input
                          type="text"
                          value={bastSearchQuery}
                          onChange={(e) => setBastSearchQuery(e.target.value)}
                          placeholder="Cari nama / NIK..."
                          className="pl-8 pr-3 py-1 bg-surface-container-lowest border border-table-border rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-primary text-on-surface w-44"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="overflow-x-auto border border-table-border rounded-xl shadow-2xs">
                    <table className="w-full text-xs text-left">
                      <thead className="text-[11px] text-on-surface-variant uppercase bg-surface-container-low border-b border-table-border whitespace-nowrap">
                        <tr>
                          <th className="px-3 py-3 w-8">
                            <input
                              type="checkbox"
                              checked={
                                bastSelectedApps.length ===
                                filteredBastCandidates.length &&
                                filteredBastCandidates.length > 0
                              }
                              onChange={handleToggleSelectAllCandidates}
                              className="w-4 h-4 rounded text-primary focus:ring-primary/40 cursor-pointer"
                            />
                          </th>
                          <th className="px-3 py-3 font-semibold">
                            Lowongan & No. B1
                          </th>
                          <th className="px-3 py-3 font-semibold">
                            Nama Kandidat
                          </th>
                          <th className="px-3 py-3 font-semibold">NIK</th>
                          <th className="px-3 py-3 font-semibold">Posisi</th>
                          <th className="px-3 py-3 font-semibold text-center">
                            Sertifikat
                          </th>
                          <th className="px-3 py-3 font-semibold text-center">
                            Validasi Recruiter
                          </th>
                          <th className="px-3 py-3 font-semibold">Status</th>
                          <th className="px-3 py-3 font-semibold min-w-[120px]">
                            NRP DPP
                          </th>
                          <th className="px-3 py-3 font-semibold min-w-[130px]">
                            Awal Kontrak
                          </th>
                          <th className="px-3 py-3 font-semibold min-w-[130px]">
                            Akhir Kontrak
                          </th>
                          <th className="px-3 py-3 font-semibold min-w-[150px]">
                            Link Sertifikat
                          </th>
                          <th className="px-3 py-3 font-semibold min-w-[100px]">
                            Validasi
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-table-border">
                        {filteredBastCandidates.length === 0 ? (
                          <tr>
                            <td
                              colSpan={13}
                              className="px-4 py-8 text-center text-on-surface-variant italic"
                            >
                              Tidak ada kandidat lolos pada lowongan yang
                              dipilih.
                            </td>
                          </tr>
                        ) : (
                          filteredBastCandidates.map((app) => {
                            const job = jobs.find((j) => j.id === app.jobId);
                            const cand = app.candidateProfile;
                            const inputs = bastInputs[app.id] || {};
                            const isSelected = bastSelectedApps.includes(
                              app.id,
                            );
                            const docStatus = getCandidateDocStatus(app);

                            return (
                              <tr
                                key={app.id}
                                className={`hover:bg-surface-container-low/60 transition-colors ${isSelected
                                    ? "bg-primary/5"
                                    : "bg-surface-container-lowest"
                                  }`}
                              >
                                <td className="px-3 py-2.5">
                                  <input
                                    type="checkbox"
                                    checked={isSelected}
                                    onChange={() =>
                                      handleToggleCandidate(app.id)
                                    }
                                    className="w-4 h-4 rounded text-primary focus:ring-primary/40 cursor-pointer"
                                  />
                                </td>
                                <td className="px-3 py-2.5 whitespace-nowrap font-medium text-on-surface">
                                  <div>{job?.noRegistrasi}</div>
                                  <div className="text-[10px] text-on-surface-variant">
                                    B1: {job?.noB1}
                                  </div>
                                </td>
                                <td className="px-3 py-2.5 whitespace-nowrap font-semibold text-on-surface">
                                  {cand?.user?.name || cand?.nik || "-"}
                                </td>
                                <td className="px-3 py-2.5 whitespace-nowrap font-mono text-on-surface-variant">
                                  {cand?.nik || "-"}
                                </td>
                                <td className="px-3 py-2.5 whitespace-nowrap text-on-surface">
                                  {job?.posisi || "-"}
                                </td>
                                <td className="px-3 py-2.5 whitespace-nowrap text-center">
                                  {docStatus.hasCert ? (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                      <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                      Tersedia
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 text-slate-500 border border-slate-200">
                                      <Clock className="w-3 h-3 text-slate-400" />
                                      Belum Ada
                                    </span>
                                  )}
                                </td>
                                <td className="px-3 py-2.5 whitespace-nowrap text-center">
                                  {docStatus.hasValidation ? (
                                    <span
                                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${docStatus.isApproved
                                          ? "bg-blue-50 text-blue-700 border-blue-200"
                                          : "bg-amber-50 text-amber-700 border-amber-200"
                                        }`}
                                    >
                                      <CheckCircle2 className="w-3 h-3" />
                                      {docStatus.isApproved
                                        ? "Approved"
                                        : "Terlampir"}
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 text-slate-500 border border-slate-200">
                                      <Clock className="w-3 h-3 text-slate-400" />
                                      Belum Ada
                                    </span>
                                  )}
                                </td>
                                <td className="px-3 py-2.5">
                                  <input
                                    type="text"
                                    value={inputs.status || ""}
                                    onChange={(e) =>
                                      handleBastInputChange(
                                        app.id,
                                        "status",
                                        e.target.value,
                                      )
                                    }
                                    className="w-28 bg-surface border border-table-border rounded px-2 py-1 text-xs focus:outline-none focus:border-primary"
                                    placeholder="Status"
                                  />
                                </td>
                                <td className="px-3 py-2.5">
                                  <input
                                    type="text"
                                    value={inputs.nrp || ""}
                                    onChange={(e) =>
                                      handleBastInputChange(
                                        app.id,
                                        "nrp",
                                        e.target.value,
                                      )
                                    }
                                    className="w-28 bg-surface border border-table-border rounded px-2 py-1 text-xs font-mono focus:outline-none focus:border-primary"
                                    placeholder="NRP Pegawai"
                                  />
                                </td>
                                <td className="px-3 py-2.5">
                                  <input
                                    type="date"
                                    value={inputs.start || ""}
                                    onChange={(e) =>
                                      handleBastInputChange(
                                        app.id,
                                        "start",
                                        e.target.value,
                                      )
                                    }
                                    className="w-32 bg-surface border border-table-border rounded px-2 py-1 text-xs focus:outline-none focus:border-primary"
                                  />
                                </td>
                                <td className="px-3 py-2.5">
                                  <input
                                    type="date"
                                    value={inputs.end || ""}
                                    onChange={(e) =>
                                      handleBastInputChange(
                                        app.id,
                                        "end",
                                        e.target.value,
                                      )
                                    }
                                    className="w-32 bg-surface border border-table-border rounded px-2 py-1 text-xs focus:outline-none focus:border-primary"
                                  />
                                </td>
                                <td className="px-3 py-2.5">
                                  <input
                                    type="text"
                                    value={inputs.link || ""}
                                    onChange={(e) =>
                                      handleBastInputChange(
                                        app.id,
                                        "link",
                                        e.target.value,
                                      )
                                    }
                                    className="w-36 bg-surface border border-table-border rounded px-2 py-1 text-xs focus:outline-none focus:border-primary"
                                    placeholder="https://..."
                                  />
                                </td>
                                <td className="px-3 py-2.5">
                                  <select
                                    value={inputs.validasi || "Valid"}
                                    onChange={(e) =>
                                      handleBastInputChange(
                                        app.id,
                                        "validasi",
                                        e.target.value,
                                      )
                                    }
                                    className="w-24 bg-surface border border-table-border rounded px-2 py-1 text-xs focus:outline-none focus:border-primary font-medium"
                                  >
                                    <option value="Valid">Valid</option>
                                    <option value="Invalid">Invalid</option>
                                    <option value="-">-</option>
                                  </select>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Action Buttons for BAST */}
              <div className="pt-4 border-t border-table-border flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-on-surface">
                      {bastSelectedApps.length} kandidat siap diserahterimakan
                    </span>
                    {bastSelectedApps.length > 0 && (
                      <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-primary/10 text-primary">
                        Periode: {bastMonth || "-"}
                      </span>
                    )}
                  </div>
                  {bastSelectedApps.length > 0 &&
                    (() => {
                      const statuses = bastSelectedApps.map((id) => {
                        const a = applications.find((x) => x.id === id);
                        return a ? getCandidateDocStatus(a) : null;
                      });
                      const missingCert = statuses.filter(
                        (s) => !s?.hasCert,
                      ).length;
                      const missingVal = statuses.filter(
                        (s) => !s?.hasValidation,
                      ).length;

                      if (missingCert > 0 || missingVal > 0) {
                        return (
                          <p className="text-[11px] text-amber-700 flex items-center gap-1.5 font-medium">
                            <AlertCircle className="w-3.5 h-3.5 shrink-0 text-amber-600" />
                            <span>
                              Audit Alert: {missingCert} sertifikat &{" "}
                              {missingVal} bukti validasi belum lengkap. File
                              catatan audit otomatis akan disertakan dalam ZIP.
                            </span>
                          </p>
                        );
                      }
                      return (
                        <p className="text-[11px] text-emerald-700 flex items-center gap-1.5 font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-600" />
                          <span>
                            Seluruh berkas sertifikat dan bukti validasi
                            kandidat terpilih lengkap.
                          </span>
                        </p>
                      );
                    })()}
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    onClick={handleDownloadStatementPdfBAST}
                    disabled={
                      bastSelectedApps.length === 0 || isGeneratingStatementPdf
                    }
                    className="px-3.5 py-2 bg-surface border border-table-border hover:bg-surface-container text-on-surface rounded-xl font-semibold text-xs transition-colors flex items-center gap-1.5 disabled:opacity-40 cursor-pointer shadow-2xs"
                    title="Unduh Surat Pernyataan Serah Terima Resmi (PDF)"
                  >
                    {isGeneratingStatementPdf ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <FileText className="w-3.5 h-3.5 text-rose-600" />
                    )}
                    <span>Surat Pernyataan (.pdf)</span>
                  </button>

                  <button
                    onClick={handleDownloadExcelBAST}
                    disabled={
                      bastSelectedApps.length === 0 || isGeneratingBastExcel
                    }
                    className="px-3.5 py-2 bg-surface border border-emerald-300 hover:bg-emerald-50 text-emerald-800 rounded-xl font-semibold text-xs transition-colors flex items-center gap-1.5 disabled:opacity-40 cursor-pointer shadow-2xs"
                    title="Unduh Lembar Kerja Excel Rekapitulasi BAST"
                  >
                    {isGeneratingBastExcel ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-600" />
                    ) : (
                      <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                    )}
                    <span>Excel BAST (.xlsx)</span>
                  </button>

                  <button
                    onClick={handleDownloadZipBAST}
                    disabled={
                      bastSelectedApps.length === 0 || isGeneratingBastZip
                    }
                    className="px-5 py-2.5 text-white bg-primary hover:bg-primary-container rounded-xl font-bold text-xs transition-all shadow-sm flex items-center gap-2 cursor-pointer disabled:opacity-40"
                    title="Unduh 1 Bundel ZIP: Excel BAST, Surat Pernyataan PDF, Folder Sertifikat, dan Folder Validasi"
                  >
                    {isGeneratingBastZip ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Menyiapkan ZIP...</span>
                      </>
                    ) : (
                      <>
                        <FolderArchive className="w-4 h-4" />
                        <span>Download Paket Lengkap BAST (.zip)</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* 3. SURAT PENGANTAR MCU TAB (Prototype DPP Site Operations) */}
          {/* ========================================================================= */}
          {documentType === "mcu" && (
            <div className="space-y-6">
              {/* Header Info */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-table-border">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-semibold text-on-surface">
                      Form Surat Pengantar Medical Check-Up (MCU)
                    </h2>
                    <span className="px-2 py-0.5 text-[11px] font-semibold bg-emerald-100 text-emerald-800 rounded-full border border-emerald-300">
                      Multi-Candidate
                    </span>
                  </div>
                  <p className="text-xs text-on-surface-variant mt-0.5">
                    Pilih klinik rujukan site operations dan centang kandidat
                    yang telah mencapai tahap seleksi MCU untuk diterbitkan
                    dokumen pengantar resmi.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-1 text-[11px] font-semibold bg-emerald-50 text-emerald-700 rounded-md border border-emerald-200">
                    {selectedMcuCandidatesList.length} Kandidat Terpilih
                  </span>
                </div>
              </div>

              {/* Form Input: No. Surat & Cascading Filter Provinsi -> Klinik */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {/* 1. No Surat */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-semibold text-on-surface uppercase">
                      No. Surat Pengantar{" "}
                      <span className="text-red-500">*</span>
                    </label>
                    <span className="text-[11px] text-on-surface-variant font-medium">
                      Free Text
                    </span>
                  </div>
                  <input
                    type="text"
                    value={mcuNomorSurat}
                    onChange={(e) => setMcuNomorSurat(e.target.value)}
                    placeholder="Contoh: DPP/807/SKE/X/2026"
                    className="w-full bg-surface-container-lowest border border-table-border rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 text-on-surface font-mono"
                  />
                  <p className="text-[11px] text-on-surface-variant mt-1">
                    Format penomoran dokumen resmi Head Office / Site.
                  </p>
                </div>

                {/* 2. Dropdown Provinsi Klinik (Master Data) */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-semibold text-on-surface uppercase">
                      Provinsi Klinik <span className="text-red-500">*</span>
                    </label>
                    <span className="text-[11px] text-on-surface-variant font-medium">
                      Master Wilayah ({provinces.length})
                    </span>
                  </div>
                  <SearchableSelect
                    options={provinceOptions}
                    value={mcuProvinceId}
                    onChange={(val) => handleProvinceChange(val)}
                    placeholder="-- Semua Provinsi --"
                    searchPlaceholder="Cari nama provinsi atau kode wilayah..."
                  />
                  <p className="text-[11px] text-on-surface-variant mt-1">
                    Pilih provinsi untuk memfilter daftar klinik rujukan.
                  </p>
                </div>

                {/* 3. Dropdown Opsi Klinik berdasarkan Provinsi */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-semibold text-on-surface uppercase">
                      Pilihan Klinik MCU <span className="text-red-500">*</span>
                    </label>
                    <span className="text-[11px] text-on-surface-variant font-medium">
                      {availableMcuClinics.length} klinik tersedia
                    </span>
                  </div>
                  <SearchableSelect
                    options={clinicOptions}
                    value={mcuClinicId}
                    onChange={(val) => setMcuClinicId(val)}
                    disabled={availableMcuClinics.length === 0}
                    placeholder={
                      availableMcuClinics.length === 0
                        ? "-- Belum ada klinik di provinsi terpilih --"
                        : "-- Pilih Klinik MCU --"
                    }
                    searchPlaceholder="Cari nama klinik, kode, atau alamat..."
                  />
                  <p className="text-[11px] text-on-surface-variant mt-1">
                    Klinik tujuan pelaksanaan pemeriksaan kesehatan kandidat.
                  </p>
                </div>
              </div>

              {/* Detail Info Card Klinik Terpilih */}
              <div className="bg-surface-container-low border border-table-border rounded-xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-primary" />
                    <span className="text-sm font-bold text-on-surface">
                      {selectedClinic.name || selectedClinic.nama}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                      <MapPin className="w-3 h-3" />
                      Provinsi:{" "}
                      {selectedClinic.province?.name ||
                        selectedClinic.wilayah ||
                        "-"}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                      <Sparkles className="w-3 h-3" />
                      Paket MCU: Dari Site Operations
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-3 text-xs pt-1 border-t border-table-border/60">
                  <div className="md:col-span-8">
                    <span className="font-semibold text-on-surface-variant block mb-0.5">
                      Alamat Lengkap Klinik (Dicetak pada Surat Pengantar):
                    </span>
                    <p className="text-on-surface leading-relaxed">
                      {selectedClinic.address || selectedClinic.alamat}
                    </p>
                  </div>
                  <div className="md:col-span-4">
                    <span className="font-semibold text-on-surface-variant block mb-0.5">
                      Ketentuan Paket Pemeriksaan:
                    </span>
                    <div className="p-2 bg-surface-container-lowest rounded border border-table-border/80 text-on-surface text-[11px] leading-relaxed">
                      <p className="text-on-surface-variant text-[11px]">
                        Standar paket MCU masing-masing kandidat terkonfigurasi
                        secara dinamis sesuai ketentuan penempatan{" "}
                        <strong>Site Operations</strong>.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* ===================================================================== */}
              {/* SECTION: SELEKSI KANDIDAT STAGE MCU */}
              {/* ===================================================================== */}
              <div className="space-y-3 pt-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <Users className="w-4 h-4 text-primary" />
                      <h3 className="text-sm font-bold text-on-surface">
                        Pilih Kandidat (Khusus Stage: MCU)
                      </h3>
                      <span className="px-2 py-0.5 text-xs font-semibold bg-primary/10 text-primary rounded-full">
                        {allMcuCandidates.length} Kandidat Tersedia
                      </span>
                    </div>
                    <p className="text-xs text-on-surface-variant mt-0.5">
                      Dapat memilih kandidat dari berbagai area, posisi, dan
                      customer asalkan telah mencapai tahap seleksi MCU.
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleSelectAllFiltered}
                      className="px-2.5 py-1.5 text-xs font-semibold bg-surface border border-table-border text-on-surface hover:bg-surface-container rounded-lg transition-colors cursor-pointer"
                    >
                      Pilih Semua ({filteredMcuCandidates.length})
                    </button>
                    <button
                      type="button"
                      onClick={handleDeselectAllFiltered}
                      className="px-2.5 py-1.5 text-xs font-semibold bg-surface border border-table-border text-on-surface-variant hover:bg-surface-container rounded-lg transition-colors cursor-pointer"
                    >
                      Batal Pilih
                    </button>
                  </div>
                </div>

                {/* Filter Bar (Posisi, Site Operations, Customer, & Search) */}
                <div className="bg-surface-container-low p-3 rounded-xl border border-table-border grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  {/* Filter Posisi */}
                  <div>
                    <label className="block text-[11px] font-semibold text-on-surface-variant uppercase mb-1">
                      Filter Posisi / Job
                    </label>
                    <SearchableSelect
                      options={mcuPosisiOptions}
                      value={mcuFilterPosisi}
                      onChange={(val) => setMcuFilterPosisi(val)}
                      placeholder={`Semua Posisi (${mcuPositions.length})`}
                      searchPlaceholder="Cari posisi pekerjaan..."
                      className="text-xs"
                    />
                  </div>

                  {/* Filter Site Operations */}
                  <div>
                    <label className="block text-[11px] font-semibold text-on-surface-variant uppercase mb-1">
                      Filter Site Operations
                    </label>
                    <SearchableSelect
                      options={mcuSiteOptions}
                      value={mcuFilterSite}
                      onChange={(val) => setMcuFilterSite(val)}
                      placeholder={`Semua Site (${mcuSites.length})`}
                      searchPlaceholder="Cari site operasional..."
                      className="text-xs"
                    />
                  </div>

                  {/* Filter Customer */}
                  <div>
                    <label className="block text-[11px] font-semibold text-on-surface-variant uppercase mb-1">
                      Filter Customer
                    </label>
                    <SearchableSelect
                      options={mcuCustomerOptions}
                      value={mcuFilterCustomer}
                      onChange={(val) => setMcuFilterCustomer(val)}
                      placeholder={`Semua Customer (${mcuCustomers.length})`}
                      searchPlaceholder="Cari customer / mitra..."
                      className="text-xs"
                    />
                  </div>

                  {/* Search Query */}
                  <div>
                    <label className="block text-[11px] font-semibold text-on-surface-variant uppercase mb-1">
                      Cari Nama / NIK
                    </label>
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-on-surface-variant absolute left-2.5 top-2.5" />
                      <input
                        type="text"
                        value={mcuSearchQuery}
                        onChange={(e) => setMcuSearchQuery(e.target.value)}
                        placeholder="Ketik nama atau NIK..."
                        className="w-full bg-surface-container-lowest border border-table-border rounded-lg pl-8 pr-2.5 py-1.5 text-xs text-on-surface focus:outline-none focus:ring-1 focus:ring-primary"
                      />
                    </div>
                  </div>
                </div>

                {/* Candidate Selection Table */}
                <div className="border border-table-border rounded-xl overflow-hidden bg-surface">
                  <div className="overflow-x-auto max-h-[380px]">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-surface-container-low text-on-surface-variant uppercase font-semibold sticky top-0 border-b border-table-border z-10">
                        <tr>
                          <th className="p-3 w-10 text-center">
                            <input
                              type="checkbox"
                              checked={
                                filteredMcuCandidates.length > 0 &&
                                filteredMcuCandidates.every((c) =>
                                  mcuSelectedCandIds.includes(c.id),
                                )
                              }
                              onChange={(e) => {
                                if (e.target.checked) {
                                  handleSelectAllFiltered();
                                } else {
                                  handleDeselectAllFiltered();
                                }
                              }}
                              className="rounded border-gray-300 text-primary focus:ring-primary w-4 h-4 cursor-pointer"
                              title="Pilih semua yang sedang difilter"
                            />
                          </th>
                          <th className="p-3 w-12 text-center">NO</th>
                          <th className="p-3 min-w-[200px]">NAMA & NIK</th>
                          <th className="p-3 min-w-[150px]">POSISI</th>
                          <th className="p-3 min-w-[160px]">SITE & CUSTOMER</th>
                          <th className="p-3 min-w-[130px]">KATEGORI</th>
                          <th className="p-3 min-w-[240px]">PAKET MCU</th>
                          <th className="p-3 w-24 text-center">STATUS</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-table-border/60">
                        {filteredMcuCandidates.length === 0 ? (
                          <tr>
                            <td
                              colSpan={8}
                              className="p-8 text-center text-on-surface-variant italic"
                            >
                              Tidak ada kandidat di stage MCU yang sesuai dengan
                              kriteria filter saat ini.
                            </td>
                          </tr>
                        ) : (
                          filteredMcuCandidates.map((cand, idx) => {
                            const isSelected = mcuSelectedCandIds.includes(
                              cand.id,
                            );
                            const overrides =
                              mcuCandidateOverrides[cand.id] || {};
                            const currentKategori =
                              overrides.kategori ||
                              cand.kategori ||
                              "PRE EMPLOYEE";
                            const currentPaket =
                              overrides.paketMcu ||
                              cand.paketMcu ||
                              "Paket Standar OHS Tambang - Fit to Work";

                            return (
                              <tr
                                key={cand.id}
                                className={`transition-colors hover:bg-surface-container-low/60 ${isSelected ? "bg-primary/5" : ""
                                  }`}
                              >
                                <td className="p-3 text-center">
                                  <input
                                    type="checkbox"
                                    checked={isSelected}
                                    onChange={() =>
                                      handleToggleSelectCandidate(cand.id)
                                    }
                                    className="rounded border-gray-300 text-primary focus:ring-primary w-4 h-4 cursor-pointer"
                                  />
                                </td>
                                <td className="p-3 text-center font-medium text-on-surface-variant">
                                  {idx + 1}
                                </td>
                                <td className="p-3">
                                  <div className="font-bold text-on-surface">
                                    {cand.nama}
                                  </div>
                                  <div className="text-[11px] font-mono text-on-surface-variant">
                                    NIK: {cand.nik}
                                  </div>
                                </td>
                                <td className="p-3">
                                  <span className="inline-block px-2 py-0.5 font-semibold text-[11px] rounded bg-surface-container border border-table-border text-on-surface">
                                    {cand.posisi}
                                  </span>
                                </td>
                                <td className="p-3">
                                  <div className="font-semibold text-on-surface">
                                    {cand.site}
                                  </div>
                                  <div className="text-[11px] text-on-surface-variant">
                                    {cand.customer}
                                  </div>
                                </td>
                                <td className="p-3">
                                  <select
                                    value={currentKategori}
                                    onChange={(e) =>
                                      handleUpdateCandidateOverride(
                                        cand.id,
                                        "kategori",
                                        e.target.value,
                                      )
                                    }
                                    className="bg-surface-container-lowest border border-table-border rounded px-2 py-1 text-xs text-on-surface font-semibold focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer w-full"
                                  >
                                    <option value="PRE EMPLOYEE">
                                      PRE EMPLOYEE
                                    </option>
                                    <option value="EMPLOYEE">EMPLOYEE</option>
                                    <option value="INTERNSHIP">
                                      INTERNSHIP
                                    </option>
                                  </select>
                                </td>
                                <td className="p-3">
                                  <input
                                    type="text"
                                    value={currentPaket}
                                    onChange={(e) =>
                                      handleUpdateCandidateOverride(
                                        cand.id,
                                        "paketMcu",
                                        e.target.value,
                                      )
                                    }
                                    className="w-full bg-surface-container-lowest border border-table-border rounded px-2 py-1 text-[11px] text-on-surface focus:outline-none focus:ring-1 focus:ring-primary"
                                    placeholder="Paket MCU kandidat..."
                                  />
                                </td>
                                <td className="p-3 text-center">
                                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                                    MCU Stage
                                  </span>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Candidate Selection Summary */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 bg-surface-container-low rounded-xl border border-table-border">
                  <div className="flex items-center gap-2">
                    <CheckSquare className="w-4 h-4 text-emerald-600" />
                    <span className="text-xs font-semibold text-on-surface">
                      {selectedMcuCandidatesList.length} dari{" "}
                      {allMcuCandidates.length} kandidat dipilih untuk dicetak
                      pada Surat Pengantar MCU
                    </span>
                  </div>

                  {selectedMcuCandidatesList.length === 0 && (
                    <span className="text-xs text-red-600 font-medium flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5" />
                      Centang minimal 1 kandidat di atas untuk mengaktifkan
                      download.
                    </span>
                  )}
                </div>
              </div>

              {/* Action Buttons for MCU */}
              <div className="pt-4 border-t border-table-border flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs text-on-surface-variant font-medium">
                  <Sparkles className="w-4 h-4 text-amber-500" />
                  <span>
                    Template resmi PT Dian Pandu Pratama — Sesuai format layout
                    aktual site.
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={handlePreviewMcuPdf}
                    disabled={
                      selectedMcuCandidatesList.length === 0 ||
                      isGeneratingPreview ||
                      isDownloading
                    }
                    className="px-5 py-2.5 bg-surface border border-primary/40 hover:bg-primary/5 text-primary rounded-md font-semibold text-sm transition-colors shadow-sm flex items-center gap-2 cursor-pointer disabled:opacity-40"
                  >
                    {isGeneratingPreview && documentType === "mcu" ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Menyiapkan Preview...</span>
                      </>
                    ) : (
                      <>
                        <Eye className="w-4 h-4" />
                        <span>
                          {pdfPreviewState?.docType === "mcu"
                            ? "Refresh Preview PDF"
                            : "Preview PDF"}
                        </span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleDownloadMcuPdf}
                    disabled={
                      selectedMcuCandidatesList.length === 0 || isDownloading
                    }
                    className="px-5 py-2.5 text-white bg-red-600 hover:bg-red-700 rounded-md font-semibold text-sm transition-colors shadow-sm flex items-center gap-2 cursor-pointer disabled:opacity-40"
                  >
                    {isDownloading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Membuat PDF...</span>
                      </>
                    ) : (
                      <>
                        <Download className="w-4 h-4" />
                        <span>Download Dokumen PDF</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleDownloadMcuDocx}
                    disabled={selectedMcuCandidatesList.length === 0}
                    className="px-5 py-2.5 text-white bg-primary hover:bg-primary/90 rounded-md font-semibold text-sm transition-colors shadow-sm flex items-center gap-2 cursor-pointer disabled:opacity-40"
                  >
                    <Download className="w-4 h-4 text-blue-200" />
                    <span>Download DOCX (Word)</span>
                  </button>
                </div>
              </div>

              {/* Inline Real PDF Preview Panel for MCU */}
              {pdfPreviewState?.docType === "mcu" && (
                <div
                  ref={pdfPreviewRef}
                  className="mt-4 rounded-xl border border-table-border bg-surface-container-lowest overflow-hidden shadow-sm"
                >
                  <div className="px-4 py-3 bg-surface-container-low border-b border-table-border flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <FileText className="w-4 h-4 text-red-600" />
                      <span className="text-sm font-semibold text-on-surface">
                        Preview Hasil PDF — Surat Pengantar MCU
                      </span>
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                        {pdfPreviewState.sizeKb} KB · Diperbarui{" "}
                        {pdfPreviewState.generatedAt}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handlePreviewMcuPdf}
                        disabled={isGeneratingPreview}
                        className="px-3 py-1.5 text-xs font-semibold rounded-md border border-table-border bg-surface hover:bg-surface-container text-on-surface flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <RefreshCw
                          className={`w-3.5 h-3.5 ${isGeneratingPreview ? "animate-spin" : ""
                            }`}
                        />
                        <span>Refresh</span>
                      </button>
                      <a
                        href={pdfPreviewState.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 text-xs font-semibold rounded-md border border-table-border bg-surface hover:bg-surface-container text-on-surface flex items-center gap-1.5"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Tab Baru</span>
                      </a>
                      <button
                        type="button"
                        onClick={handleClosePdfPreview}
                        className="p-1.5 text-on-surface-variant hover:text-on-surface hover:bg-surface-container rounded-md cursor-pointer"
                        title="Tutup Preview"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <iframe
                    key={pdfPreviewState.url}
                    src={pdfPreviewState.url}
                    title="Preview Hasil PDF Surat Pengantar MCU"
                    className="w-full h-[860px] bg-neutral-100 border-0 block"
                  />
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* HIDDEN TEMPLATES FOR PDF CONVERSION */}
      {/* ========================================================================= */}
      <div
        style={{
          position: "fixed",
          left: 0,
          top: 0,
          width: "794px",
          zIndex: -9999,
          opacity: 0.01,
          pointerEvents: "none",
        }}
      >
        {/* Offering Letter HTML Template for PDF */}
        <div
          id="offering-pdf-template"
          style={{
            width: "794px",
            minHeight: "1118px",
            backgroundColor: "#ffffff",
            padding: "28px 46px 24px 46px",
            fontFamily: "'Times New Roman', Times, serif",
            color: "#000000",
            fontSize: "13px",
            lineHeight: "1.45",
            boxSizing: "border-box",
            position: "relative",
          }}
        >
          {/* Subtle Corporate Watermark */}
          <div
            style={{
              position: "absolute",
              top: "42%",
              left: "50%",
              transform: "translate(-50%, -50%)",
              opacity: 0.035,
              pointerEvents: "none",
              textAlign: "center",
              zIndex: 0,
            }}
          >
            <img
              src={logoBase64 || "/logo_company.png"}
              alt=""
              style={{
                width: "300px",
                height: "129px",
                margin: "0 auto",
                display: "block",
                objectFit: "contain",
              }}
            />
          </div>

          {/* Outer A4 Table Layout guarantees Footer stays pinned at true bottom-right in Browser & html2canvas */}
          <table
            style={{
              position: "relative",
              zIndex: 1,
              width: "100%",
              height: "1066px",
              borderCollapse: "collapse",
            }}
          >
            <tbody>
              <tr>
                <td style={{ verticalAlign: "top", padding: 0 }}>
                  {/* Header: No. & Perihal sejajar dengan Logo Company (Top Right) */}
                  <table
                    style={{
                      width: "100%",
                      marginBottom: "10px",
                      borderCollapse: "collapse",
                    }}
                  >
                    <tbody>
                      <tr>
                        <td style={{ verticalAlign: "middle", padding: 0 }}>
                          <table style={{ borderCollapse: "collapse", fontSize: "13px" }}>
                            <tbody>
                              <tr>
                                <td
                                  style={{
                                    width: "70px",
                                    padding: "1px 0",
                                    verticalAlign: "top",
                                  }}
                                >
                                  No.
                                </td>
                                <td
                                  style={{
                                    width: "15px",
                                    padding: "1px 0",
                                    verticalAlign: "top",
                                  }}
                                >
                                  :
                                </td>
                                <td style={{ padding: "1px 0", fontWeight: "bold" }}>
                                  {nomorSurat || "......"}
                                </td>
                              </tr>
                              <tr>
                                <td style={{ padding: "1px 0", verticalAlign: "top" }}>
                                  Perihal
                                </td>
                                <td style={{ padding: "1px 0", verticalAlign: "top" }}>:</td>
                                <td style={{ padding: "1px 0", fontWeight: "bold" }}>
                                  {perihal}
                                </td>
                              </tr>
                            </tbody>
                          </table>
                        </td>
                        <td style={{ textAlign: "right", verticalAlign: "middle", padding: 0, width: "145px" }}>
                          <img
                            src={logoBase64 || "/logo_company.png"}
                            alt="Logo PT Dian Pandu Pratama"
                            style={{
                              width: "134px",
                              height: "58px",
                              marginLeft: "auto",
                              display: "block",
                              objectFit: "contain",
                            }}
                          />
                        </td>
                      </tr>
                    </tbody>
                  </table>

                  {/* Title (Only for internship OL) */}
                  {olType === "internship" && (
                    <div style={{ textAlign: "center", marginBottom: "12px" }}>
                      <h1
                        style={{
                          fontSize: "15px",
                          fontWeight: "bold",
                          textTransform: "uppercase",
                          margin: "0 0 2px 0",
                        }}
                      >
                        SURAT PENAWARAN MAGANG
                      </h1>
                      <p style={{ fontSize: "12px", fontWeight: "bold", margin: 0 }}>
                        (OFFERING LETTER)
                      </p>
                    </div>
                  )}

                  {/* Body Text */}
                  <p style={{ marginBottom: "10px", textAlign: "justify" }}>
                    {olType === "employee"
                      ? "Sebagai tindak lanjut proses rekrutmen di PT Dian Pandu Pratama, berikut kami informasikan perincian hak dan benefit serta tugas dan tanggung jawab calon karyawan sebagaimana yang tercantum dalam kontrak kerja sebagai berikut:"
                      : "Sebagai tindak lanjut proses rekrutmen program magang di PT Dian Pandu Pratama, berikut kami informasikan perincian hak dan benefit serta tugas dan tanggung jawab calon peserta magang sebagaimana yang tercantum dalam perjanjian magang sebagai berikut:"}
                  </p>

                  {/* Detail Fields Table */}
                  <table style={{ width: "100%", marginBottom: "10px" }}>
                    <tbody>
                      <tr>
                        <td
                          style={{
                            width: "140px",
                            padding: "2px 0",
                            verticalAlign: "top",
                          }}
                        >
                          Nama
                        </td>
                        <td
                          style={{
                            width: "15px",
                            padding: "2px 0",
                            verticalAlign: "top",
                          }}
                        >
                          :
                        </td>
                        <td style={{ padding: "2px 0" }}>{candidateFullName}</td>
                      </tr>
                      <tr>
                        <td style={{ padding: "2px 0", verticalAlign: "top" }}>
                          Posisi
                        </td>
                        <td style={{ padding: "2px 0", verticalAlign: "top" }}>:</td>
                        <td style={{ padding: "2px 0" }}>
                          {selectedJob?.posisi || "-"}
                        </td>
                      </tr>
                      {olType === "employee" && (
                        <>
                          <tr>
                            <td style={{ padding: "2px 0", verticalAlign: "top" }}>
                              Masa Kontrak
                            </td>
                            <td style={{ padding: "2px 0", verticalAlign: "top" }}>
                              :
                            </td>
                            <td style={{ padding: "2px 0" }}>{masaKontrak || "-"}</td>
                          </tr>
                          <tr>
                            <td style={{ padding: "2px 0", verticalAlign: "top" }}>
                              Point Of Hire
                            </td>
                            <td style={{ padding: "2px 0", verticalAlign: "top" }}>
                              :
                            </td>
                            <td style={{ padding: "2px 0" }}>{pointOfHire || "-"}</td>
                          </tr>
                          <tr>
                            <td style={{ padding: "2px 0", verticalAlign: "top" }}>
                              Area
                            </td>
                            <td style={{ padding: "2px 0", verticalAlign: "top" }}>
                              :
                            </td>
                            <td style={{ padding: "2px 0" }}>{selectedArea || "-"}</td>
                          </tr>
                          <tr>
                            <td style={{ padding: "2px 0", verticalAlign: "top" }}>
                              Roster & Jam Kerja
                            </td>
                            <td style={{ padding: "2px 0", verticalAlign: "top" }}>
                              :
                            </td>
                            <td style={{ padding: "2px 0", textAlign: "justify" }}>
                              {rosterJamKerja}
                            </td>
                          </tr>
                        </>
                      )}
                      {olType === "internship" && (
                        <>
                          <tr>
                            <td style={{ padding: "2px 0", verticalAlign: "top" }}>
                              Area
                            </td>
                            <td style={{ padding: "2px 0", verticalAlign: "top" }}>
                              :
                            </td>
                            <td style={{ padding: "2px 0" }}>{selectedArea || "-"}</td>
                          </tr>
                          <tr>
                            <td style={{ padding: "2px 0", verticalAlign: "top" }}>
                              Masa Kontrak
                            </td>
                            <td style={{ padding: "2px 0", verticalAlign: "top" }}>
                              :
                            </td>
                            <td style={{ padding: "2px 0" }}>{masaKontrak || "-"}</td>
                          </tr>
                        </>
                      )}
                    </tbody>
                  </table>

                  {/* Tanggung Jawab */}
                  <p style={{ marginBottom: "4px", fontWeight: "normal" }}>
                    {olType === "employee"
                      ? "Kepada calon karyawan tersebut akan diberikan tanggung jawab dan memiliki Hak sebagai berikut:"
                      : "Kepada calon Magang tersebut akan diberikan hak serta tugas dan tanggung jawab sebagai berikut:"}
                  </p>

                  <p style={{ fontWeight: "bold", margin: "6px 0 2px 0" }}>
                    {olType === "employee"
                      ? "Tanggung Jawab:"
                      : "Tugas dan Tanggung Jawab:"}
                  </p>
                  <div style={{ paddingLeft: "0", marginBottom: "6px" }}>
                    {tanggungJawab
                      .filter((t) => t.trim() !== "")
                      .map((item, idx) => (
                        <p key={idx} style={{ margin: "1px 0" }}>
                          {idx + 1}. &nbsp;{item}
                        </p>
                      ))}
                  </div>

                  {/* Hak */}
                  <p style={{ fontWeight: "bold", margin: "6px 0 2px 0" }}>Hak:</p>
                  <table
                    style={{
                      width: "100%",
                      borderCollapse: "collapse",
                      marginBottom: "6px",
                      fontSize: "13px",
                    }}
                  >
                    <tbody>
                      {hak
                        .filter((h) => h.trim() !== "")
                        .map((item, idx) => {
                          const colonIdx = item.indexOf(":");
                          if (colonIdx !== -1) {
                            const labelPart = item.slice(0, colonIdx).trim();
                            const valuePart = item.slice(colonIdx + 1).trim();
                            return (
                              <tr key={idx}>
                                <td
                                  style={{
                                    width: "50%",
                                    verticalAlign: "top",
                                    padding: "1px 4px 1px 0",
                                  }}
                                >
                                  {idx + 1}. &nbsp;{labelPart}
                                </td>
                                <td
                                  style={{
                                    width: "50%",
                                    verticalAlign: "top",
                                    padding: "1px 0 1px 4px",
                                  }}
                                >
                                  : {valuePart}
                                </td>
                              </tr>
                            );
                          }
                          return (
                            <tr key={idx}>
                              <td
                                colSpan={2}
                                style={{
                                  verticalAlign: "top",
                                  padding: "1px 0",
                                }}
                              >
                                {idx + 1}. &nbsp;{item}
                              </td>
                            </tr>
                          );
                        })}
                    </tbody>
                  </table>

                  {/* Benefit - for internship */}
                  {olType === "internship" &&
                    benefit.filter((b) => b.trim() !== "").length > 0 && (
                      <>
                        <p style={{ fontWeight: "bold", margin: "6px 0 2px 0" }}>
                          Benefit:
                        </p>
                        <div style={{ paddingLeft: "0", marginBottom: "6px" }}>
                          {benefit
                            .filter((b) => b.trim() !== "")
                            .map((item, idx) => (
                              <p key={idx} style={{ margin: "1px 0" }}>
                                {idx + 1}. &nbsp;{item}
                              </p>
                            ))}
                        </div>
                      </>
                    )}

                  {/* BPJS Section - Employee only */}
                  {olType === "employee" && (
                    <div style={{ marginBottom: "6px" }}>
                      {benefit.filter((b) => b.trim() !== "").length > 0 && (
                        <>
                          <p style={{ fontWeight: "bold", margin: "6px 0 2px 0" }}>
                            Benefit:
                          </p>
                          <div style={{ paddingLeft: "0", marginBottom: "6px" }}>
                            {benefit
                              .filter((b) => b.trim() !== "")
                              .map((item, idx) => (
                                <p key={idx} style={{ margin: "1px 0" }}>
                                  {idx + 1}. &nbsp;{item}
                                </p>
                              ))}
                          </div>
                        </>
                      )}

                      <table
                        data-pdf-keep-together="true"
                        style={{ width: "100%", marginTop: "4px", marginBottom: "4px" }}
                      >
                        <tbody>
                          <tr>
                            <td
                              style={{
                                width: "50%",
                                verticalAlign: "top",
                                padding: "2px 4px 2px 0",
                              }}
                            >
                              <p style={{ fontWeight: "bold", margin: "0 0 2px 0" }}>
                                Ditanggung Perusahaan:
                              </p>
                              {bpjsPerusahaan.map((item, idx) => (
                                <p
                                  key={idx}
                                  style={{ margin: "1px 0", fontSize: "12px" }}
                                >
                                  {idx + 1}. {item.label} : {item.value}
                                </p>
                              ))}
                            </td>
                            <td
                              style={{
                                width: "50%",
                                verticalAlign: "top",
                                padding: "2px 4px",
                              }}
                            >
                              <p style={{ fontWeight: "bold", margin: "0 0 2px 0" }}>
                                Ditanggung Karyawan:
                              </p>
                              {bpjsKaryawan.map((item, idx) => (
                                <p
                                  key={idx}
                                  style={{ margin: "1px 0", fontSize: "12px" }}
                                >
                                  {idx + 1}. {item.label}
                                  {item.value ? ` : ${item.value}` : ""}
                                </p>
                              ))}
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* Closing & Signatures (Keep Together so never split across PDF pages) */}
                  <div data-pdf-keep-together="true">
                    <p style={{ marginBottom: "6px", textAlign: "justify" }}>
                      {olType === "employee"
                        ? "Demikian Surat Penawaran Kerja ini kami sampaikan."
                        : `Demikian Offering Letter ini kami sampaikan. Apabila Anda setuju dengan penawaran yang diberikan, silakan tanda tangani offering letter ini di tempat yang sudah disediakan. Apabila masih ada hal-hal yang ingin ditanyakan seputar penawaran kerja ini, silakan menghubungi tim recruitment untuk pertanyaan lebih lanjut. Atas perhatian dan kerja sama kami ucapkan terima kasih.`}
                    </p>

                    {olType === "employee" && (
                      <p style={{ marginBottom: "14px", textAlign: "justify" }}>
                        Atas perhatian dan kesediaan Saudara untuk bergabung bersama PT
                        Dian Pandu Pratama, kami ucapkan terima kasih.
                      </p>
                    )}

                    {/* Signatures */}
                    <p style={{ marginBottom: "8px" }}>Cikarang, {formattedDate}</p>
                    <table style={{ width: "100%", marginTop: "4px", borderCollapse: "collapse" }}>
                      <tbody>
                        <tr>
                          <td style={{ width: "50%", verticalAlign: "top", padding: "0 0 8px 0" }}>
                            <p style={{ margin: "0 0 8px 0" }}>Mengetahui,</p>
                            {/* Placeholder Logo DPP (Watermark) sama seperti surat MCU */}
                            <div
                              style={{
                                margin: "6px 0 8px 0",
                                minHeight: "48px",
                                display: "flex",
                                alignItems: "center",
                                opacity: 0.22,
                              }}
                            >
                              <img
                                src={logoBase64 || "/logo_company.png"}
                                alt="Logo PT Dian Pandu Pratama"
                                style={{
                                  width: "96px",
                                  height: "41px",
                                  display: "block",
                                  objectFit: "contain",
                                }}
                              />
                            </div>
                          </td>
                          <td
                            style={{
                              width: "50%",
                              verticalAlign: "top",
                              textAlign: "right",
                              padding: "0 0 8px 0",
                            }}
                          >
                            <p style={{ margin: 0 }}>Menyetujui,</p>
                          </td>
                        </tr>
                        <tr>
                          <td style={{ padding: 0 }}>
                            <p style={{ fontWeight: "bold", margin: "0 0 2px 0" }}>
                              {olType === "employee" ? "Mursidi" : "Felix Deo Gratias"}
                            </p>
                            <p style={{ fontSize: "11px", color: "#555", margin: 0 }}>
                              {olType === "employee"
                                ? "Recruitment & People Development Dept. Head"
                                : "Koordinator Recruitment HO"}
                            </p>
                          </td>
                          <td style={{ textAlign: "right", padding: 0 }}>
                            <p style={{ fontWeight: "bold", margin: "0 0 2px 0" }}>
                              {candidateFullName}
                            </p>
                            <p style={{ fontSize: "11px", color: "#555", margin: 0 }}>
                              {olType === "employee"
                                ? "Calon Karyawan"
                                : "Calon Karyawan Magang"}
                            </p>
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </td>
              </tr>

              {/* Footer Address Row (Pinned cleanly to bottom-right of A4 page) */}
              <tr>
                <td style={{ verticalAlign: "bottom", padding: "24px 0 0 0" }}>
                  <table
                    data-pdf-keep-together="true"
                    style={{
                      width: "100%",
                      borderCollapse: "collapse",
                      fontSize: "10px",
                      color: "#333333",
                    }}
                  >
                    <tbody>
                      <tr>
                        <td
                          style={{
                            verticalAlign: "middle",
                            textAlign: "right",
                            padding: "0 8px 3px 0",
                            lineHeight: "1.25",
                          }}
                        >
                          <div style={{ margin: 0 }}>
                            Jl. Jababeka XII Blok I Kawasan Industri
                          </div>
                          <div style={{ margin: 0 }}>
                            Jababeka Cikarang 17530 – Indonesia
                          </div>
                        </td>
                        <td style={{ width: "2px", verticalAlign: "middle", padding: 0 }}>
                          <div
                            style={{
                              width: "1.5px",
                              height: "22px",
                              backgroundColor: "#dc2626",
                              display: "block",
                            }}
                          />
                        </td>
                        <td
                          style={{
                            width: "23px",
                            verticalAlign: "middle",
                            padding: "0 0 0 8px",
                          }}
                        >
                          <svg
                            width="15"
                            height="20"
                            viewBox="0 0 24 32"
                            fill="none"
                            xmlns="http://www.w3.org/2000/svg"
                            style={{ display: "block" }}
                          >
                            <path
                              d="M12 0C5.373 0 0 5.373 0 12C0 20.25 12 32 12 32C12 32 24 20.25 24 12C24 5.373 18.627 0 12 0Z"
                              fill="#A3A3A3"
                            />
                            <circle cx="12" cy="11.5" r="4.5" fill="#FFFFFF" />
                          </svg>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* MCU HTML Template (Batch Candidates Official DPP Letterhead) */}
        <McuDocumentTemplate
          id="mcu-pdf-template"
          nomorSurat={mcuNomorSurat}
          perihal="Surat Pengantar MCU"
          klinik={selectedClinic}
          candidates={selectedMcuCandidatesList}
          tanggalSurat={formattedDate}
          logoSrc={logoBase64 || "/logo_company.png"}
          showSignature={false}
        />
      </div>

      {/* BAST ZIP Package Generation Progress Modal */}
      {isGeneratingBastZip && bastZipProgress && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-surface-container-lowest border border-table-border rounded-2xl shadow-xl max-w-md w-full p-6 space-y-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                <FolderArchive className="w-5 h-5 animate-pulse" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-on-surface">
                  Menyiapkan Paket Dokumen BAST (.zip)
                </h3>
                <p className="text-xs text-on-surface-variant font-mono">
                  {bastNomorSurat || "DPP/247/BASTMP/IX/2026"}
                </p>
              </div>
            </div>

            {/* Progress Bar */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-on-surface">
                  Langkah {bastZipProgress.step} dari{" "}
                  {bastZipProgress.totalSteps}
                </span>
                <span className="font-bold text-primary">
                  {bastZipProgress.percent}%
                </span>
              </div>
              <div className="w-full h-2.5 bg-surface-container-high rounded-full overflow-hidden">
                <div
                  className="h-full bg-primary rounded-full transition-all duration-300 ease-out"
                  style={{ width: `${bastZipProgress.percent}%` }}
                />
              </div>
            </div>

            {/* Status Steps */}
            <div className="space-y-2.5 bg-surface-container-low p-3.5 rounded-xl border border-table-border text-xs">
              <div className="flex items-center gap-2">
                {bastZipProgress.step > 1 ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                ) : bastZipProgress.step === 1 ? (
                  <Loader2 className="w-4 h-4 text-primary animate-spin shrink-0" />
                ) : (
                  <div className="w-4 h-4 rounded-full border border-slate-300 shrink-0" />
                )}
                <span
                  className={
                    bastZipProgress.step === 1
                      ? "font-bold text-on-surface"
                      : "text-on-surface-variant"
                  }
                >
                  1. Format Spreadsheet Excel BAST
                </span>
              </div>

              <div className="flex items-center gap-2">
                {bastZipProgress.step > 2 ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                ) : bastZipProgress.step === 2 ? (
                  <Loader2 className="w-4 h-4 text-primary animate-spin shrink-0" />
                ) : (
                  <div className="w-4 h-4 rounded-full border border-slate-300 shrink-0" />
                )}
                <span
                  className={
                    bastZipProgress.step === 2
                      ? "font-bold text-on-surface"
                      : "text-on-surface-variant"
                  }
                >
                  2. Surat Pernyataan Serah Terima Manpower (PDF)
                </span>
              </div>

              <div className="flex items-center gap-2">
                {bastZipProgress.step > 3 ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                ) : bastZipProgress.step === 3 ? (
                  <Loader2 className="w-4 h-4 text-primary animate-spin shrink-0" />
                ) : (
                  <div className="w-4 h-4 rounded-full border border-slate-300 shrink-0" />
                )}
                <span
                  className={
                    bastZipProgress.step === 3
                      ? "font-bold text-on-surface"
                      : "text-on-surface-variant"
                  }
                >
                  3. Mengumpulkan Berkas Sertifikat Kandidat
                </span>
              </div>

              <div className="flex items-center gap-2">
                {bastZipProgress.step > 4 ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                ) : bastZipProgress.step === 4 ? (
                  <Loader2 className="w-4 h-4 text-primary animate-spin shrink-0" />
                ) : (
                  <div className="w-4 h-4 rounded-full border border-slate-300 shrink-0" />
                )}
                <span
                  className={
                    bastZipProgress.step === 4
                      ? "font-bold text-on-surface"
                      : "text-on-surface-variant"
                  }
                >
                  4. Mengumpulkan Berkas Bukti Validasi Recruiter
                </span>
              </div>

              <div className="flex items-center gap-2">
                {bastZipProgress.step >= 5 &&
                  bastZipProgress.percent === 100 ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                ) : bastZipProgress.step === 5 ? (
                  <Loader2 className="w-4 h-4 text-primary animate-spin shrink-0" />
                ) : (
                  <div className="w-4 h-4 rounded-full border border-slate-300 shrink-0" />
                )}
                <span
                  className={
                    bastZipProgress.step === 5
                      ? "font-bold text-on-surface"
                      : "text-on-surface-variant"
                  }
                >
                  5. Mengompresi dan Mengunduh Bundel ZIP
                </span>
              </div>
            </div>

            <p className="text-[11px] text-center text-on-surface-variant italic">
              {bastZipProgress.message ||
                "Mohon menunggu hingga seluruh berkas terkumpul..."}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
