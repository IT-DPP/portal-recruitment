"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { User, Mail, BookOpen, FileCheck, Save, Loader2, CheckCircle2, ShieldCheck, ArrowRight } from "lucide-react";
import FileUpload from "@/components/FileUpload";
import { EDUCATION_TYPES, TRAINING_CENTER_TYPES } from "@/lib/masterData";
import { getProvinces, getCities, getInstitutes } from "@/app/actions/master-data";
import { getCandidateProfile, saveCandidateProfile, getUploadUrl, deleteCandidateDocument, getPreviewUrl } from "@/app/actions/candidate-profile";
import SearchableSelect from "@/components/ui/SearchableSelect";

type TabValue = "pribadi" | "kontak" | "pendidikan" | "dokumen";

export default function CandidateProfilePage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<TabValue>("pribadi");
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [isLoadingData, setIsLoadingData] = useState(true);

  // Master Data States
  const [provinces, setProvinces] = useState<any[]>([]);
  const [cities, setCities] = useState<any[]>([]);
  const [institutes, setInstitutes] = useState<any[]>([]);

  const [formData, setFormData] = useState({
    // Data Pribadi
    fullName: "",
    birthPlace: "",
    birthDate: "",
    gender: "",
    religion: "",
    maritalStatus: "",
    nik: "",
    kk: "",
    
    // Kontak
    email: "",
    whatsapp: "",
    emergencyContact: "",
    domicileAddress: "",
    currentAddress: "",
    province: "",
    city: "",
    
    // Pendidikan
    educationType: "",
    latestEducation: "",
    educationInstitution: "",
    trainingCenterType: "",
    trainingCenter: "",
    
    // Dokumen (store the FileUpload value object here)
    fileCv: null as any,
    fileIjazah: null as any,
    fileKtp: null as any,
    fileKk: null as any,
    fileSertifikat: null as any,
    filePhoto: null as any,
  });

  useEffect(() => {
    async function loadInitialData() {
      try {
        // 1. Fetch Master Data concurrently
        const [provRes, cityRes, instRes] = await Promise.all([
          getProvinces(),
          getCities(),
          getInstitutes(),
        ]);

        if (provRes.success) setProvinces(provRes.data || []);
        if (cityRes.success) setCities(cityRes.data || []);
        if (instRes.success) setInstitutes(instRes.data || []);

        // 2. Fetch User Profile
        const profRes = await getCandidateProfile();
        if (profRes.success && profRes.data) {
          const p = profRes.data as any;
          const u = p.user || {};

          const docs: any = {};
          const docTypeToFieldKey = (rawType?: string | null): string | null => {
            const t = (rawType || "").toLowerCase().trim();
            if (t === "cv" || t === "curriculum vitae") return "fileCv";
            if (t === "ijazah" || t === "ijazah terakhir") return "fileIjazah";
            if (t === "ktp" || t === "kartu tanda penduduk") return "fileKtp";
            if (t === "kk" || t === "kartu keluarga") return "fileKk";
            if (
              t === "sertifikat" ||
              t === "sertifikat bnsp" ||
              t === "sertifikat pendukung" ||
              t === "bnsp" ||
              t === "certificate"
            ) {
              return "fileSertifikat";
            }
            if (
              t === "photo" ||
              t === "pas foto" ||
              t === "pas photo" ||
              t === "foto"
            ) {
              return "filePhoto";
            }
            if (!t) return null;
            return `file${t.charAt(0).toUpperCase() + t.slice(1)}`;
          };

          if (Array.isArray(p.documents)) {
            const extractCleanDocName = (fileUrl?: string | null, objectKey?: string | null, fallbackType?: string) => {
              const rawKey = objectKey || (() => {
                if (!fileUrl) return "";
                if (fileUrl.includes("key=")) {
                  try {
                    const parsed = new URL(fileUrl, "http://localhost");
                    return decodeURIComponent(parsed.searchParams.get("key") || "");
                  } catch {
                    const m = fileUrl.match(/[?&]key=([^&]+)/);
                    return m ? decodeURIComponent(m[1]) : "";
                  }
                }
                return fileUrl;
              })();
              const base = (rawKey || "").split("/").pop() || "";
              if (!base || base.startsWith("file?")) {
                return fallbackType ? `Dokumen ${fallbackType.toUpperCase()}` : "Dokumen";
              }
              return base;
            };

            p.documents.forEach((d: any) => {
              const key = docTypeToFieldKey(d.documentType);
              if (!key) return;
              docs[key] = {
                url: d.fileUrl || "",
                fileUrl: d.fileUrl || "",
                name: extractCleanDocName(d.fileUrl, d.objectKey, d.documentType),
                type: d.mimeType || "application/pdf",
                objectKey: d.objectKey,
              };
            });
          }

          const parsedBirth = p.birthDate ? new Date(p.birthDate) : null;
          const safeBirthDate =
            parsedBirth && !Number.isNaN(parsedBirth.getTime())
              ? parsedBirth.toISOString().split("T")[0]
              : "";

          setFormData(prev => ({
            ...prev,
            email: u.email || "",
            fullName: u.name || "",
            nik: p.nik || "",
            kk: p.kk || "",
            birthPlace: p.birthPlace || "",
            birthDate: safeBirthDate,
            gender: p.gender || "",
            religion: p.religion || "",
            maritalStatus: p.maritalStatus || "",
            whatsapp: p.whatsapp || "",
            emergencyContact: p.emergencyContact || "",
            domicileAddress: p.domicileAddress || "",
            currentAddress: p.currentAddress || "",
            province: p.province?.name || (provRes.data || []).find((pr: any) => pr.id === p.provinceId)?.name || p.provinceId || "",
            city: p.city?.name || (cityRes.data || []).find((ci: any) => ci.id === p.cityId)?.name || p.cityId || "",
            educationType: p.educationType || "",
            latestEducation: p.latestEducation || "",
            educationInstitution: p.educationInstitution || "",
            trainingCenterType: p.trainingCenterType || "",
            trainingCenter: p.trainingCenterName || "",
            ...docs
          }));
        }
      } catch (err) {
        console.error("Gagal memuat profil kandidat:", err);
      } finally {
        setIsLoadingData(false);
      }
    }

    loadInitialData();
  }, []);

  const handleInputChange = (field: string, value: any) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const uploadFileToS3 = async (fileObj: any) => {
    if (!fileObj || !fileObj.file) return fileObj; // Already uploaded or empty
    
    try {
      const res = await getUploadUrl(fileObj.name, fileObj.type);
      if (!res.success || !res.uploadUrl) throw new Error("Failed to get upload URL");
      
      const uploadRes = await fetch(res.uploadUrl, {
        method: "PUT",
        body: fileObj.file,
        headers: {
          "Content-Type": fileObj.type,
        }
      });
      
      if (!uploadRes.ok) throw new Error("S3 Upload failed");

      return {
        url: res.publicUrl,
        objectKey: res.objectKey,
        name: fileObj.name,
        type: fileObj.type,
        sizeBytes: fileObj.file.size
      };
    } catch (e) {
      console.error(e);
      throw e;
    }
  }

  const handleDeleteDocument = async (field: string, type: string) => {
    const previousValue = (formData as any)[field];
    setFormData((prev) => ({ ...prev, [field]: null }));
    try {
      const res = await deleteCandidateDocument(type);
      if (!res.success) {
        setFormData((prev) => ({ ...prev, [field]: previousValue }));
        alert(res.error || "Gagal menghapus dokumen.");
      }
    } catch {
      setFormData((prev) => ({ ...prev, [field]: previousValue }));
      alert("Terjadi kesalahan saat menghapus dokumen.");
    }
  };

  const handlePreviewDocument = async (field: string) => {
    const docData = (formData as any)[field];
    if (!docData) return;
    
    // If it's a local unsaved file, let the component handle it natively via fallback
    if (docData.file) {
      const url = URL.createObjectURL(docData.file);
      window.open(url, '_blank');
      return;
    }
    
    // If it's stored in S3, get a fresh presigned URL
    if (docData.objectKey) {
      const res = await getPreviewUrl(docData.objectKey);
      if (res.success && res.url) {
        window.open(res.url, '_blank');
      } else {
        alert("Gagal memuat pratinjau dokumen.");
      }
    }
  };

  const tabs = [
    { id: "pribadi", label: "Data Pribadi", icon: User },
    { id: "kontak", label: "Kontak", icon: Mail },
    { id: "pendidikan", label: "Pendidikan", icon: BookOpen },
    { id: "dokumen", label: "Dokumen", icon: FileCheck },
  ] as const;

  const isLastStep = activeTab === "dokumen";

  const getTabMissingFields = (tabId: (typeof tabs)[number]["id"]): string[] => {
    const missing: string[] = [];
    const cleanNik = formData.nik.trim();
    const cleanKk = formData.kk.trim();
    const cleanWhatsapp = formData.whatsapp.trim();
    const cleanEmergency = formData.emergencyContact.trim();

    if (tabId === "pribadi") {
      if (!formData.fullName.trim()) missing.push("Nama Lengkap (Sesuai KTP)");
      if (!formData.birthPlace.trim()) missing.push("Tempat Lahir");
      if (!formData.birthDate.trim()) missing.push("Tanggal Lahir");
      if (!formData.gender.trim()) missing.push("Gender");
      if (!formData.religion.trim()) missing.push("Agama");
      if (!formData.maritalStatus.trim()) missing.push("Status Pernikahan");
      if (!cleanNik || !/^\d{16}$/.test(cleanNik)) {
        missing.push("No NIK (tepat 16 digit angka)");
      }
      if (!cleanKk || !/^\d{16}$/.test(cleanKk)) {
        missing.push("No KK (tepat 16 digit angka)");
      }
    } else if (tabId === "kontak") {
      if (!cleanWhatsapp || !/^\d{11,13}$/.test(cleanWhatsapp)) {
        missing.push("No Telepon (WhatsApp) (11–13 digit angka)");
      }
      if (!cleanEmergency || !/^\d{11,13}$/.test(cleanEmergency)) {
        missing.push("No Telepon Darurat (11–13 digit angka)");
      }
      if (!formData.domicileAddress.trim()) missing.push("Alamat Domisili (Sesuai KTP)");
      if (!formData.currentAddress.trim()) missing.push("Alamat Saat Ini");
      if (!formData.province.trim()) missing.push("Provinsi");
      if (!formData.city.trim()) missing.push("Kota / Kabupaten");
    } else if (tabId === "pendidikan") {
      if (!formData.educationType.trim()) missing.push("Jenis Pendidikan Terakhir");
      if (!formData.latestEducation.trim()) missing.push("Tingkat Pendidikan");
      if (!formData.educationInstitution.trim()) missing.push("Nama Institusi Pendidikan");
    } else if (tabId === "dokumen") {
      const hasFile = (f: any) =>
        Boolean(f && (f.file || f.objectKey || f.fileUrl || f.url || f.base64));
      if (!hasFile(formData.fileCv)) missing.push("Curriculum Vitae (CV)");
      if (!hasFile(formData.fileIjazah)) missing.push("Ijazah Terakhir");
      if (!hasFile(formData.fileKtp)) missing.push("Kartu Tanda Penduduk (KTP)");
      if (!hasFile(formData.fileKk)) missing.push("Kartu Keluarga (KK)");
      if (!hasFile(formData.filePhoto)) missing.push("Pas Photo");
    }

    return missing;
  };

  const handleSaveAction = async (isDraft: boolean): Promise<boolean> => {
    const cleanNik = formData.nik.trim();
    const cleanKk = formData.kk.trim();
    const cleanWhatsapp = formData.whatsapp.trim();
    const cleanEmergency = formData.emergencyContact.trim();

    if (!isDraft) {
      for (const tab of tabs) {
        const missing = getTabMissingFields(tab.id);
        if (missing.length > 0) {
          setActiveTab(tab.id);
          window.scrollTo({ top: 0, behavior: "smooth" });
          alert(
            `Harap lengkapi semua field wajib pada menu "${tab.label}" terlebih dahulu:\n- ${missing.join("\n- ")}`,
          );
          return false;
        }
      }
    } else {
      if (cleanNik.length > 0 && !/^\d{16}$/.test(cleanNik)) {
        alert("Nomor Induk Kependudukan (NIK) harus terdiri dari tepat 16 digit angka.");
        return false;
      }
      if (cleanKk.length > 0 && !/^\d{16}$/.test(cleanKk)) {
        alert("Nomor Kartu Keluarga (KK) harus terdiri dari tepat 16 digit angka.");
        return false;
      }
      if (cleanWhatsapp.length > 0 && !/^\d{11,13}$/.test(cleanWhatsapp)) {
        alert("No Telepon (WhatsApp) harus terdiri dari 11 hingga 13 digit angka.");
        return false;
      }
      if (cleanEmergency.length > 0 && !/^\d{11,13}$/.test(cleanEmergency)) {
        alert("No Telepon Darurat harus terdiri dari 11 hingga 13 digit angka.");
        return false;
      }
    }

    setIsSaving(true);
    setSaveSuccess(false);

    try {
      // 1. Upload new files if any
      const updatedFormData = { ...formData };
      const fileFields = ["fileCv", "fileIjazah", "fileKtp", "fileKk", "fileSertifikat", "filePhoto"];
      
      for (const field of fileFields) {
        const fileData = (updatedFormData as any)[field];
        if (fileData && fileData.file) {
           (updatedFormData as any)[field] = await uploadFileToS3(fileData);
        }
      }

      // 2. Save profile
      const res = await saveCandidateProfile(updatedFormData, isDraft);
      if (res.success) {
        setFormData(updatedFormData);
        setSaveSuccess(true);
        setTimeout(() => setSaveSuccess(false), 3000);
        return true;
      } else {
        alert(res.error || "Failed to save profile");
        return false;
      }
    } catch (e: any) {
      alert("Error saving profile: " + e.message);
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveDraft = (e: React.MouseEvent) => {
    e.preventDefault();
    handleSaveAction(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isLastStep) {
      const missingOnTab = getTabMissingFields(activeTab);
      if (missingOnTab.length > 0) {
        const currentTabLabel = tabs.find((t) => t.id === activeTab)?.label || "ini";
        alert(
          `Harap lengkapi semua field wajib pada tahap "${currentTabLabel}" sebelum melanjutkan:\n- ${missingOnTab.join("\n- ")}`,
        );
        return;
      }

      const saved = await handleSaveAction(true);
      if (saved) {
        const currentIndex = tabs.findIndex((t) => t.id === activeTab);
        if (currentIndex >= 0 && currentIndex < tabs.length - 1) {
          setActiveTab(tabs[currentIndex + 1].id);
          window.scrollTo({ top: 0, behavior: "smooth" });
        }
      }
      return;
    }

    const saved = await handleSaveAction(false);
    if (saved) {
      setTimeout(() => {
        router.push("/candidate/jobs");
      }, 800);
    }
  };

  if (isLoadingData) {
    return <div className="flex justify-center py-20 text-primary"><Loader2 className="w-8 h-8 animate-spin" /></div>;
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-20">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 tracking-tight">My Profile</h2>
        <p className="text-sm text-on-surface-variant mt-1">
          Complete your profile to apply for jobs.
        </p>
      </div>

      {/* Privacy Banner Widget */}
      <div className="bg-blue-50 border border-blue-100 rounded-2xl p-4 md:p-5 flex items-start gap-4 shadow-sm">
        <div className="w-12 h-12 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center shrink-0">
          <ShieldCheck className="w-6 h-6" />
        </div>
        <div>
          <h3 className="text-sm font-extrabold text-blue-900 mb-1 tracking-tight">Komitmen Keamanan Data</h3>
          <p className="text-xs md:text-sm text-blue-800 leading-relaxed">
            Seluruh informasi dan dokumen yang Anda lengkapi pada profil ini dijamin kerahasiaannya. Data Anda dilindungi oleh standar keamanan kami dan <strong>hanya digunakan secara eksklusif untuk keperluan proses rekrutmen</strong>.
          </p>
        </div>
      </div>

      <form onSubmit={handleSave} className="bg-white rounded-2xl shadow-sm border border-table-border overflow-hidden">
        {/* Tabs Navigation */}
        <div className="flex overflow-x-auto border-b border-table-border bg-surface-container-lowest scrollbar-hide">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`
                  flex items-center gap-2 px-6 py-4 text-sm font-bold border-b-2 transition-colors shrink-0
                  ${isActive 
                    ? "border-primary text-primary" 
                    : "border-transparent text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low"
                  }
                `}
              >
                <tab.icon className={`w-4 h-4 ${isActive ? "text-primary" : "text-on-surface-variant"}`} />
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="p-6 md:p-8">
          {/* Tab Content: Data Pribadi */}
          {activeTab === "pribadi" && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
              <div className="space-y-2 md:col-span-2">
                <label className="text-xs font-bold text-on-surface uppercase tracking-wider">Nama Lengkap (Sesuai KTP) <span className="text-status-error">*</span></label>
                <input
                  type="text"
                  value={formData.fullName}
                  onChange={(e) => handleInputChange("fullName", e.target.value)}
                  className="w-full px-4 py-2.5 bg-surface-bright border border-outline-variant rounded-xl text-sm font-bold text-black focus:border-primary focus:ring-1 focus:ring-primary outline-none"
                  placeholder="Masukkan nama lengkap"
                  required
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-on-surface uppercase tracking-wider">Tempat Lahir <span className="text-status-error">*</span></label>
                <input
                  type="text"
                  value={formData.birthPlace}
                  onChange={(e) => handleInputChange("birthPlace", e.target.value)}
                  className="w-full px-4 py-2.5 bg-surface-bright border border-outline-variant rounded-xl text-sm font-bold text-black focus:border-primary focus:ring-1 focus:ring-primary outline-none"
                  placeholder="Tempat lahir"
                  required
                />
              </div>
              <div className="space-y-2">
                <label className="text-xs font-bold text-on-surface uppercase tracking-wider">Tanggal Lahir <span className="text-status-error">*</span></label>
                <input
                  type="date"
                  max={new Date().toISOString().split("T")[0]}
                  value={formData.birthDate}
                  onChange={(e) => handleInputChange("birthDate", e.target.value)}
                  className="w-full px-4 py-2.5 bg-surface-bright border border-outline-variant rounded-xl text-sm font-bold text-black focus:border-primary focus:ring-1 focus:ring-primary outline-none"
                  required
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-on-surface uppercase tracking-wider">Gender <span className="text-status-error">*</span></label>
                <div className="flex gap-4">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="radio" name="gender" value="Pria" checked={formData.gender === "Pria"} onChange={(e) => handleInputChange("gender", e.target.value)} className="w-4 h-4 text-primary" required />
                    <span className="text-sm font-bold text-black">Pria</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="radio" name="gender" value="Wanita" checked={formData.gender === "Wanita"} onChange={(e) => handleInputChange("gender", e.target.value)} className="w-4 h-4 text-primary" required />
                    <span className="text-sm font-bold text-black">Wanita</span>
                  </label>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-on-surface uppercase tracking-wider">Agama <span className="text-status-error">*</span></label>
                <select
                  value={formData.religion}
                  onChange={(e) => handleInputChange("religion", e.target.value)}
                  className="w-full px-4 py-2.5 bg-surface-bright border border-outline-variant rounded-xl text-sm font-bold text-black focus:border-primary focus:ring-1 focus:ring-primary outline-none"
                  required
                >
                  <option value="">Pilih Agama</option>
                  <option value="Islam">Islam</option>
                  <option value="Kristen">Kristen Protestan</option>
                  <option value="Katolik">Katolik</option>
                  <option value="Hindu">Hindu</option>
                  <option value="Buddha">Buddha</option>
                  <option value="Konghucu">Konghucu</option>
                </select>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-on-surface uppercase tracking-wider">Status Pernikahan <span className="text-status-error">*</span></label>
                <div className="flex flex-wrap gap-4">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="radio" name="maritalStatus" value="Lajang" checked={formData.maritalStatus === "Lajang"} onChange={(e) => handleInputChange("maritalStatus", e.target.value)} className="w-4 h-4 text-primary" required />
                    <span className="text-sm font-bold text-black">Lajang</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="radio" name="maritalStatus" value="Menikah" checked={formData.maritalStatus === "Menikah"} onChange={(e) => handleInputChange("maritalStatus", e.target.value)} className="w-4 h-4 text-primary" required />
                    <span className="text-sm font-bold text-black">Menikah</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="radio" name="maritalStatus" value="Cerai" checked={formData.maritalStatus === "Cerai"} onChange={(e) => handleInputChange("maritalStatus", e.target.value)} className="w-4 h-4 text-primary" required />
                    <span className="text-sm font-bold text-black">Cerai</span>
                  </label>
                </div>
              </div>

              <div className="col-span-1 md:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-on-surface uppercase tracking-wider">No NIK <span className="text-status-error">*</span></label>
                    <span className={`text-[11px] font-mono font-medium ${formData.nik.length === 16 ? "text-emerald-600 font-bold" : formData.nik.length > 0 ? "text-amber-600" : "text-slate-400"}`}>
                      {formData.nik.length}/16 digit
                    </span>
                  </div>
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]{16}"
                    maxLength={16}
                    value={formData.nik}
                    onChange={(e) => handleInputChange("nik", e.target.value.replace(/\D/g, "").slice(0, 16))}
                    className={`w-full px-4 py-2.5 bg-surface-bright border rounded-xl text-sm font-bold text-black outline-none transition-colors ${
                      formData.nik && formData.nik.length !== 16
                        ? "border-amber-400 focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
                        : "border-outline-variant focus:border-primary focus:ring-1 focus:ring-primary"
                    }`}
                    placeholder="16 Digit NIK"
                    required
                  />
                  {formData.nik && formData.nik.length !== 16 && (
                    <p className="text-[11px] text-amber-600 font-medium">NIK harus pas 16 digit angka ({16 - formData.nik.length} digit lagi).</p>
                  )}
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-on-surface uppercase tracking-wider">No KK <span className="text-status-error">*</span></label>
                    <span className={`text-[11px] font-mono font-medium ${formData.kk.length === 16 ? "text-emerald-600 font-bold" : formData.kk.length > 0 ? "text-amber-600" : "text-slate-400"}`}>
                      {formData.kk.length}/16 digit
                    </span>
                  </div>
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]{16}"
                    maxLength={16}
                    value={formData.kk}
                    onChange={(e) => handleInputChange("kk", e.target.value.replace(/\D/g, "").slice(0, 16))}
                    className={`w-full px-4 py-2.5 bg-surface-bright border rounded-xl text-sm font-bold text-black outline-none transition-colors ${
                      formData.kk && formData.kk.length !== 16
                        ? "border-amber-400 focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
                        : "border-outline-variant focus:border-primary focus:ring-1 focus:ring-primary"
                    }`}
                    placeholder="16 Digit No KK"
                    required
                  />
                  {formData.kk && formData.kk.length !== 16 && (
                    <p className="text-[11px] text-amber-600 font-medium">No. KK harus pas 16 digit angka ({16 - formData.kk.length} digit lagi).</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Tab Content: Kontak */}
          {activeTab === "kontak" && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
              <div className="space-y-2 md:col-span-2">
                <label className="text-xs font-bold text-on-surface uppercase tracking-wider">Email (Read-only) <span className="text-status-error">*</span></label>
                <input
                  type="email"
                  value={formData.email}
                  readOnly
                  className="w-full px-4 py-2.5 bg-surface-container-low border border-table-border rounded-xl text-sm font-bold text-on-surface outline-none cursor-not-allowed"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-on-surface uppercase tracking-wider">No Telepon (WhatsApp) <span className="text-status-error">*</span></label>
                  <span className={`text-[11px] font-mono font-medium ${formData.whatsapp.length >= 11 && formData.whatsapp.length <= 13 ? "text-emerald-600 font-bold" : formData.whatsapp.length > 0 ? "text-amber-600" : "text-slate-400"}`}>
                    {formData.whatsapp.length}/11-13 digit
                  </span>
                </div>
                <input
                  type="tel"
                  inputMode="numeric"
                  pattern="[0-9]{11,13}"
                  minLength={11}
                  maxLength={13}
                  value={formData.whatsapp}
                  onChange={(e) => handleInputChange("whatsapp", e.target.value.replace(/\D/g, "").slice(0, 13))}
                  className={`w-full px-4 py-2.5 bg-surface-bright border rounded-xl text-sm font-bold text-black outline-none transition-colors ${
                    formData.whatsapp && (formData.whatsapp.length < 11 || formData.whatsapp.length > 13)
                      ? "border-amber-400 focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
                      : "border-outline-variant focus:border-primary focus:ring-1 focus:ring-primary"
                  }`}
                  placeholder="08xxxxxxxxxx (11-13 digit)"
                  required
                />
                {formData.whatsapp && (formData.whatsapp.length < 11 || formData.whatsapp.length > 13) && (
                  <p className="text-[11px] text-amber-600 font-medium">
                    No. Telepon harus 11–13 digit angka ({formData.whatsapp.length < 11 ? `kurang ${11 - formData.whatsapp.length} digit` : "maksimal 13 digit"}).
                  </p>
                )}
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-on-surface uppercase tracking-wider">No Telepon Darurat <span className="text-status-error">*</span></label>
                  <span className={`text-[11px] font-mono font-medium ${formData.emergencyContact.length >= 11 && formData.emergencyContact.length <= 13 ? "text-emerald-600 font-bold" : formData.emergencyContact.length > 0 ? "text-amber-600" : "text-slate-400"}`}>
                    {formData.emergencyContact.length}/11-13 digit
                  </span>
                </div>
                <input
                  type="tel"
                  inputMode="numeric"
                  pattern="[0-9]{11,13}"
                  minLength={11}
                  maxLength={13}
                  value={formData.emergencyContact}
                  onChange={(e) => handleInputChange("emergencyContact", e.target.value.replace(/\D/g, "").slice(0, 13))}
                  className={`w-full px-4 py-2.5 bg-surface-bright border rounded-xl text-sm font-bold text-black outline-none transition-colors ${
                    formData.emergencyContact && (formData.emergencyContact.length < 11 || formData.emergencyContact.length > 13)
                      ? "border-amber-400 focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
                      : "border-outline-variant focus:border-primary focus:ring-1 focus:ring-primary"
                  }`}
                  placeholder="08xxxxxxxxxx (11-13 digit)"
                  required
                />
                {formData.emergencyContact && (formData.emergencyContact.length < 11 || formData.emergencyContact.length > 13) && (
                  <p className="text-[11px] text-amber-600 font-medium">
                    No. Telepon Darurat harus 11–13 digit angka ({formData.emergencyContact.length < 11 ? `kurang ${11 - formData.emergencyContact.length} digit` : "maksimal 13 digit"}).
                  </p>
                )}
              </div>

              <div className="space-y-2 md:col-span-2">
                <label className="text-xs font-bold text-on-surface uppercase tracking-wider">Alamat Domisili (Sesuai KTP) <span className="text-status-error">*</span></label>
                <textarea
                  value={formData.domicileAddress}
                  onChange={(e) => handleInputChange("domicileAddress", e.target.value)}
                  rows={3}
                  className="w-full px-4 py-2.5 bg-surface-bright border border-outline-variant rounded-xl text-sm font-bold text-black focus:border-primary focus:ring-1 focus:ring-primary outline-none resize-none"
                  placeholder="Alamat lengkap sesuai KTP"
                  required
                />
              </div>

              <div className="space-y-2 md:col-span-2">
                <label className="text-xs font-bold text-on-surface uppercase tracking-wider">Alamat Saat Ini <span className="text-status-error">*</span></label>
                <textarea
                  value={formData.currentAddress}
                  onChange={(e) => handleInputChange("currentAddress", e.target.value)}
                  rows={3}
                  className="w-full px-4 py-2.5 bg-surface-bright border border-outline-variant rounded-xl text-sm font-bold text-black focus:border-primary focus:ring-1 focus:ring-primary outline-none resize-none"
                  placeholder="Alamat tempat tinggal saat ini"
                  required
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-on-surface uppercase tracking-wider">Provinsi <span className="text-status-error">*</span></label>
                <SearchableSelect
                  options={provinces.map(p => ({ label: p.name, value: p.name }))}
                  value={formData.province}
                  onChange={(val) => {
                    handleInputChange("province", val)
                    // Reset city when province changes to ensure consistency
                    handleInputChange("city", "")
                  }}
                  placeholder="Pilih Provinsi"
                />
              </div>
              <div className="space-y-2">
                <label className="text-xs font-bold text-on-surface uppercase tracking-wider">Kota / Kabupaten <span className="text-status-error">*</span></label>
                <SearchableSelect
                  // If province is selected, filter cities by province name or provinceId
                  options={cities
                    .filter(c => {
                      if (!formData.province) return true;
                      const selectedProv = provinces.find(p => p.name === formData.province || p.id === formData.province);
                      return c.province?.name === formData.province || c.provinceId === selectedProv?.id || c.province?.id === formData.province;
                    })
                    .map(c => ({ label: c.name, value: c.name }))}
                  value={formData.city}
                  onChange={(val) => handleInputChange("city", val)}
                  placeholder="Pilih Kota / Kabupaten"
                />
              </div>
            </div>
          )}

          {/* Tab Content: Pendidikan */}
          {activeTab === "pendidikan" && (
            <div className="grid grid-cols-1 gap-6 max-w-2xl animate-in fade-in slide-in-from-bottom-2 duration-300">
              <div className="space-y-2">
                <label className="text-xs font-bold text-on-surface uppercase tracking-wider">Jenis Pendidikan Terakhir <span className="text-status-error">*</span></label>
                <SearchableSelect
                  options={EDUCATION_TYPES.map(type => ({ label: type, value: type }))}
                  value={formData.educationType}
                  onChange={(val) => {
                    handleInputChange("educationType", val);
                    handleInputChange("latestEducation", "");
                    handleInputChange("educationInstitution", "");
                  }}
                  placeholder="Pilih Jenis Pendidikan"
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-on-surface uppercase tracking-wider">Tingkat Pendidikan <span className="text-status-error">*</span></label>
                <SearchableSelect
                  disabled={!formData.educationType}
                  options={[
                    ...(formData.educationType === "Perguruan Tinggi" ? [
                      { label: "Diploma 3 (D3)", value: "D3" },
                      { label: "Diploma 4 (D4)", value: "D4" },
                      { label: "Sarjana (S1)", value: "S1" },
                      { label: "Magister (S2)", value: "S2" },
                      { label: "Doktor (S3)", value: "S3" },
                    ] : []),
                    ...(formData.educationType === "SLTA" ? [{ label: "SMA/SMK/Sederajat", value: "SMA/SMK" }] : []),
                    ...(formData.educationType === "SLTP" ? [{ label: "SMP/Sederajat", value: "SMP" }] : []),
                    ...(formData.educationType === "SD" ? [{ label: "SD/Sederajat", value: "SD" }] : []),
                  ]}
                  value={formData.latestEducation}
                  onChange={(val) => handleInputChange("latestEducation", val)}
                  placeholder="Pilih Tingkat Pendidikan"
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-on-surface uppercase tracking-wider">Nama Institusi Pendidikan <span className="text-status-error">*</span></label>
                <SearchableSelect
                  disabled={!formData.educationType}
                  creatable={true}
                  options={institutes
                    .filter(i => i.type === formData.educationType)
                    .map(i => ({ label: i.name, value: i.name }))}
                  value={formData.educationInstitution}
                  onChange={(val) => handleInputChange("educationInstitution", val)}
                  placeholder="Pilih Nama Institusi (Atau ketik dan tekan Enter untuk Add Baru)"
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-on-surface uppercase tracking-wider">Jenis Training Center (Opsional)</label>
                <SearchableSelect
                  options={TRAINING_CENTER_TYPES.map(type => ({ label: type, value: type }))}
                  value={formData.trainingCenterType}
                  onChange={(val) => {
                    handleInputChange("trainingCenterType", val);
                    handleInputChange("trainingCenter", "");
                  }}
                  placeholder="Pilih Jenis Training Center"
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-on-surface uppercase tracking-wider">Nama Training Center</label>
                <SearchableSelect
                  disabled={!formData.trainingCenterType}
                  creatable={true}
                  options={institutes
                    .filter(i => i.type === formData.trainingCenterType)
                    .map(i => ({ label: i.name, value: i.name }))}
                  value={formData.trainingCenter}
                  onChange={(val) => handleInputChange("trainingCenter", val)}
                  placeholder="Pilih Training Center (Atau ketik dan tekan Enter untuk Add Baru)"
                />
              </div>
            </div>
          )}

          {/* Tab Content: Dokumen */}
          {activeTab === "dokumen" && (
            <div className="space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-300">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                <FileUpload
                  label="Curriculum Vitae (CV)"
                  value={formData.fileCv}
                  onChange={(file) => handleInputChange("fileCv", file)}
                  onDelete={() => handleDeleteDocument("fileCv", "cv")}
                  onPreview={() => handlePreviewDocument("fileCv")}
                />
                <FileUpload
                  label="Ijazah Terakhir"
                  value={formData.fileIjazah}
                  onChange={(file) => handleInputChange("fileIjazah", file)}
                  onDelete={() => handleDeleteDocument("fileIjazah", "ijazah")}
                  onPreview={() => handlePreviewDocument("fileIjazah")}
                />
                <FileUpload
                  label="Kartu Tanda Penduduk (KTP)"
                  value={formData.fileKtp}
                  onChange={(file) => handleInputChange("fileKtp", file)}
                  onDelete={() => handleDeleteDocument("fileKtp", "ktp")}
                  onPreview={() => handlePreviewDocument("fileKtp")}
                />
                <FileUpload
                  label="Kartu Keluarga (KK)"
                  value={formData.fileKk}
                  onChange={(file) => handleInputChange("fileKk", file)}
                  onDelete={() => handleDeleteDocument("fileKk", "kk")}
                  onPreview={() => handlePreviewDocument("fileKk")}
                />
                <FileUpload
                  label="Sertifikat / Dokumen Pendukung"
                  required={false}
                  value={formData.fileSertifikat}
                  onChange={(file) => handleInputChange("fileSertifikat", file)}
                  onDelete={() => handleDeleteDocument("fileSertifikat", "sertifikat")}
                  onPreview={() => handlePreviewDocument("fileSertifikat")}
                  helperText="Opsional. Contoh: Sertifikat BNSP, Pelatihan Kerja (BLK/LPK), Lisensi Keahlian, Sertifikat Bahasa, dan lain-lain. (Wajib diunggah jika Anda berencana melamar lowongan yang mensyaratkan sertifikasi BNSP)."
                />
                <FileUpload
                  label="Pas Photo"
                  value={formData.filePhoto}
                  onChange={(file) => handleInputChange("filePhoto", file)}
                  onDelete={() => handleDeleteDocument("filePhoto", "photo")}
                  onPreview={() => handlePreviewDocument("filePhoto")}
                  accept=".png,.jpg,.jpeg"
                />
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-5 bg-surface-container-lowest border-t border-table-border flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-2">
             {/* Progress Indicator Dots could go here, but simple text is fine */}
             <span className="text-xs font-semibold text-on-surface-variant uppercase tracking-wider hidden md:block">
               {activeTab === "pribadi" ? "Step 1 of 4" : activeTab === "kontak" ? "Step 2 of 4" : activeTab === "pendidikan" ? "Step 3 of 4" : "Step 4 of 4"}
             </span>
          </div>
          
          <div className="flex flex-wrap items-center gap-3">
            {saveSuccess && (
              <span className="text-sm font-bold text-status-success flex items-center gap-1.5 animate-in fade-in">
                <CheckCircle2 className="w-4 h-4" /> Saved successfully
              </span>
            )}
            
            <button
              type="button"
              onClick={handleSaveDraft}
              disabled={isSaving}
              className="px-6 py-2.5 bg-surface-container-high text-on-surface border border-outline-variant rounded-xl text-sm font-bold shadow-sm hover:bg-surface-container-highest transition-all active:scale-[0.98] disabled:opacity-70 flex items-center gap-2"
            >
              {isSaving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              Save as Draft
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-6 py-2.5 bg-primary text-white rounded-xl text-sm font-bold shadow-sm hover:bg-primary-container transition-all active:scale-[0.98] disabled:opacity-70 flex items-center gap-2"
            >
              {isSaving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> Saving...
                </>
              ) : isLastStep ? (
                <>
                  <Save className="w-4 h-4" /> Save Profile
                </>
              ) : (
                <>
                  Next <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
