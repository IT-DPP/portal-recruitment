export interface ZipDocEntry {
  folder: string;
  prefix: string;
  label: string;
  stageLabel: string;
  uploadedBy: "Kandidat" | "Admin/Recruiter";
  originalName?: string | null;
  objectKey?: string | null;
  fileUrl?: string | null;
  base64?: string | null;
  mimeType?: string | null;
}

export interface ProfileDocLike {
  documentType?: string | null;
  objectKey?: string | null;
  fileUrl?: string | null;
  mimeType?: string | null;
}

export interface ApplicationForZipLike {
  id?: string;
  stageData?: unknown;
  job?: {
    noRegistrasi?: string | null;
    positionName?: string | null;
    position?: { name?: string | null } | null;
  } | null;
  offeringLetter?: {
    documentUrl?: string | null;
    documentKey?: string | null;
    signedDocumentUrl?: string | null;
    signedDocumentKey?: string | null;
  } | null;
  medicalCheckUp?: {
    candidateProofUrl?: string | null;
  } | null;
  assessments?: Array<{
    stageType?: string | null;
    attachmentUrl?: string | null;
  }> | null;
}

const PROFILE_TYPE_MAPPING: Record<string, { prefix: string; label: string }> = {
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

export function sanitizeZipSegment(str: string): string {
  return str
    .replace(/[^a-zA-Z0-9_\-]/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "");
}

export function extractKeyFromApiUrl(url?: string | null): string | null {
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

interface ExtractedFileFields {
  originalName?: string | null;
  title?: string | null;
  objectKey?: string | null;
  fileUrl?: string | null;
  base64?: string | null;
  mimeType?: string | null;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function asNonEmptyString(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : null;
}

export function extractStageFileFields(rawFile: unknown): ExtractedFileFields | null {
  if (!rawFile) return null;

  if (typeof rawFile === "string") {
    const trimmed = rawFile.trim();
    if (!trimmed || trimmed.startsWith("blob:")) return null;
    if (trimmed.startsWith("data:")) {
      return { base64: trimmed };
    }
    const extractedKey = extractKeyFromApiUrl(trimmed);
    if (extractedKey) {
      return { objectKey: extractedKey, fileUrl: trimmed };
    }
    if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
      return { fileUrl: trimmed };
    }
    // Raw S3/local storage object key (e.g. "applications/..." or "candidates/...")
    return { objectKey: trimmed };
  }

  if (!isPlainRecord(rawFile)) return null;

  const nested = isPlainRecord(rawFile.file) ? rawFile.file : null;
  const nestedFromString =
    typeof rawFile.file === "string" ? extractStageFileFields(rawFile.file) : null;

  const rawUrl =
    asNonEmptyString(rawFile.url) ||
    asNonEmptyString(rawFile.fileUrl) ||
    asNonEmptyString(nested?.url) ||
    asNonEmptyString(nested?.fileUrl) ||
    nestedFromString?.fileUrl ||
    null;

  const rawBase64 =
    asNonEmptyString(rawFile.base64) ||
    asNonEmptyString(nested?.base64) ||
    nestedFromString?.base64 ||
    null;

  const cleanUrl = rawUrl && !rawUrl.startsWith("blob:") ? rawUrl : null;
  const cleanBase64 = rawBase64 && !rawBase64.startsWith("blob:") ? rawBase64 : null;

  const objectKey =
    asNonEmptyString(rawFile.objectKey) ||
    asNonEmptyString(nested?.objectKey) ||
    nestedFromString?.objectKey ||
    extractKeyFromApiUrl(cleanUrl) ||
    extractKeyFromApiUrl(cleanBase64) ||
    null;

  if (!objectKey && !cleanUrl && !cleanBase64) {
    return null;
  }

  return {
    title: asNonEmptyString(rawFile.title) || asNonEmptyString(nested?.title),
    originalName:
      asNonEmptyString(rawFile.name) ||
      asNonEmptyString(nested?.name) ||
      asNonEmptyString(rawFile.title),
    objectKey,
    fileUrl: cleanUrl,
    base64: cleanBase64,
    mimeType:
      asNonEmptyString(rawFile.mimeType) ||
      asNonEmptyString(rawFile.type) ||
      asNonEmptyString(nested?.mimeType) ||
      asNonEmptyString(nested?.type),
  };
}

function parseStageDataRecord(raw: unknown): Record<string, unknown> {
  if (!raw) return {};
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      return isPlainRecord(parsed) ? parsed : {};
    } catch {
      return {};
    }
  }
  return isPlainRecord(raw) ? raw : {};
}

export function collectCandidateZipEntries(params: {
  profileDocuments?: ProfileDocLike[] | null;
  applications?: ApplicationForZipLike[] | null;
}): ZipDocEntry[] {
  const { profileDocuments = [], applications = [] } = params;

  const entries: ZipDocEntry[] = [];
  const seenKeys = new Set<string>();

  const pushEntryIfUnique = (entry: ZipDocEntry) => {
    const dedupKey =
      entry.objectKey ||
      extractKeyFromApiUrl(entry.fileUrl) ||
      extractKeyFromApiUrl(entry.base64) ||
      (entry.base64
        ? `b64:${entry.base64.slice(0, 80)}:${entry.base64.length}`
        : null) ||
      entry.fileUrl;
    if (!dedupKey) return;
    if (seenKeys.has(dedupKey)) return;
    seenKeys.add(dedupKey);
    entries.push(entry);
  };

  // A. Dokumen Pokok dari Profil Kandidat
  const docsList = Array.isArray(profileDocuments) ? profileDocuments : [];
  for (let i = 0; i < docsList.length; i++) {
    const doc = docsList[i];
    const docTypeLower = (doc.documentType || "").toLowerCase().trim();
    const typeInfo = PROFILE_TYPE_MAPPING[docTypeLower] || {
      prefix: String(i + 1).padStart(2, "0"),
      label: sanitizeZipSegment(doc.documentType || "Dokumen_Profil"),
    };
    pushEntryIfUnique({
      folder: "00_Dokumen_Profil",
      prefix: typeInfo.prefix,
      label: typeInfo.label,
      stageLabel: "Profil Kandidat",
      uploadedBy: "Kandidat",
      objectKey: doc.objectKey,
      fileUrl: doc.fileUrl,
      mimeType: doc.mimeType,
    });
  }

  // B. Seluruh Dokumen Tahapan Seleksi (CV Screening - PKWT + Lampiran Chat)
  // Mencakup berkas yang diunggah oleh Kandidat maupun Admin/Recruiter
  const appsList = Array.isArray(applications) ? applications : [];
  const includeJobSuffix = appsList.length > 1;

  for (const app of appsList) {
    const sd = parseStageDataRecord(app.stageData);
    const jobSuffix = app.job?.noRegistrasi
      ? `_${sanitizeZipSegment(app.job.noRegistrasi)}`
      : "";
    const suffix = includeJobSuffix ? jobSuffix : "";

    const pushStageFile = (opts: {
      rawFile: unknown;
      folder: string;
      prefix: string;
      label: string;
      stageLabel: string;
      uploadedBy: "Kandidat" | "Admin/Recruiter";
      fallbackMimeType?: string;
    }) => {
      const extracted = extractStageFileFields(opts.rawFile);
      if (!extracted) return;
      pushEntryIfUnique({
        folder: opts.folder,
        prefix: opts.prefix,
        label: `${opts.label}${suffix}`,
        stageLabel: opts.stageLabel,
        uploadedBy: opts.uploadedBy,
        originalName: extracted.originalName,
        objectKey: extracted.objectKey,
        fileUrl: extracted.fileUrl,
        base64: extracted.base64,
        mimeType: extracted.mimeType || opts.fallbackMimeType,
      });
    };

    // 1. CV Screening (Validasi Sertifikat BNSP - Admin/Recruiter)
    const bnspValidation = isPlainRecord(sd.bnspValidation) ? sd.bnspValidation : null;
    if (bnspValidation) {
      pushStageFile({
        rawFile: bnspValidation.file,
        folder: "01_CV_Screening",
        prefix: "01",
        label: "Validasi_BNSP",
        stageLabel: "CV Screening",
        uploadedBy: "Admin/Recruiter",
      });
    }

    // 2. Interview HR (Admin/Recruiter)
    const hrInterview = isPlainRecord(sd.hrInterview) ? sd.hrInterview : null;
    if (hrInterview) {
      pushStageFile({
        rawFile: hrInterview.file,
        folder: "02_Interview_HR",
        prefix: "01",
        label: "Berkas_Interview_HR",
        stageLabel: "Interview HR",
        uploadedBy: "Admin/Recruiter",
      });
      pushStageFile({
        rawFile: hrInterview.resultFile,
        folder: "02_Interview_HR",
        prefix: "02",
        label: "Hasil_Interview_HR",
        stageLabel: "Interview HR",
        uploadedBy: "Admin/Recruiter",
      });
    }

    // 3. Psikotes (Admin/Recruiter)
    const psikotes = isPlainRecord(sd.psikotes) ? sd.psikotes : null;
    if (psikotes) {
      pushStageFile({
        rawFile: psikotes.file,
        folder: "03_Psikotes",
        prefix: "01",
        label: "Hasil_Psikotes",
        stageLabel: "Psikotes",
        uploadedBy: "Admin/Recruiter",
      });
    }

    // 4. Test Skill / Technical Test (Admin/Recruiter)
    const testSkill = isPlainRecord(sd.testSkill) ? sd.testSkill : null;
    let skillSeq = 1;
    if (testSkill) {
      if (Array.isArray(testSkill.proofs)) {
        for (const proof of testSkill.proofs) {
          if (!isPlainRecord(proof)) continue;
          const proofTitle = asNonEmptyString(proof.title);
          const cleanTitle = proofTitle
            ? `_${sanitizeZipSegment(proofTitle).slice(0, 40)}`
            : "";
          pushStageFile({
            rawFile: proof.file ?? proof,
            folder: "04_Test_Skill",
            prefix: String(skillSeq).padStart(2, "0"),
            label: `Bukti_Test_Skill_${skillSeq}${cleanTitle}`,
            stageLabel: "Test Skill",
            uploadedBy: "Admin/Recruiter",
          });
          skillSeq++;
        }
      }
      pushStageFile({
        rawFile: testSkill.resultFile,
        folder: "04_Test_Skill",
        prefix: String(skillSeq).padStart(2, "0"),
        label: "Hasil_Test_Skill",
        stageLabel: "Test Skill",
        uploadedBy: "Admin/Recruiter",
      });
    }
    // Fallback relational assessment attachments (jika ada di tabel ApplicationAssessment)
    if (Array.isArray(app.assessments)) {
      for (const assess of app.assessments) {
        if (!assess?.attachmentUrl) continue;
        const stageType = (assess.stageType || "").toUpperCase();
        const mapped =
          stageType === "SKILL_TEST"
            ? { folder: "04_Test_Skill", label: "Hasil_Test_Skill", stageLabel: "Test Skill" }
            : stageType === "HR_INTERVIEW"
              ? { folder: "02_Interview_HR", label: "Hasil_Interview_HR", stageLabel: "Interview HR" }
              : stageType === "USER_INTERVIEW"
                ? { folder: "05_Interview_User", label: "Hasil_Interview_User", stageLabel: "Interview User" }
                : stageType === "PSIKOTES"
                  ? { folder: "03_Psikotes", label: "Hasil_Psikotes", stageLabel: "Psikotes" }
                  : null;
        if (mapped) {
          pushStageFile({
            rawFile: assess.attachmentUrl,
            folder: mapped.folder,
            prefix: "09",
            label: mapped.label,
            stageLabel: mapped.stageLabel,
            uploadedBy: "Admin/Recruiter",
          });
        }
      }
    }

    // 5. Interview User (Admin/Recruiter)
    const userInterview = isPlainRecord(sd.userInterview) ? sd.userInterview : null;
    if (userInterview) {
      pushStageFile({
        rawFile: userInterview.file,
        folder: "05_Interview_User",
        prefix: "01",
        label: "Hasil_Interview_User",
        stageLabel: "Interview User",
        uploadedBy: "Admin/Recruiter",
      });
    }

    // 6. Offering Letter (Admin/Recruiter + Signed OL dari Kandidat)
    const offeringLetter = isPlainRecord(sd.offeringLetter) ? sd.offeringLetter : null;
    if (offeringLetter) {
      pushStageFile({
        rawFile: offeringLetter.file,
        folder: "06_Offering_Letter",
        prefix: "01",
        label: "Offering_Letter_Recruiter",
        stageLabel: "Offering Letter",
        uploadedBy: "Admin/Recruiter",
      });

      const candResp = isPlainRecord(offeringLetter.candidateResponse)
        ? offeringLetter.candidateResponse
        : null;
      if (candResp) {
        pushStageFile({
          rawFile: candResp.signedFile,
          folder: "06_Offering_Letter",
          prefix: "02",
          label: "Signed_Offering_Letter_Kandidat",
          stageLabel: "Offering Letter",
          uploadedBy: "Kandidat",
        });
      }
    }
    // Relational OfferingLetter fallback
    if (app.offeringLetter?.documentKey || app.offeringLetter?.documentUrl) {
      pushEntryIfUnique({
        folder: "06_Offering_Letter",
        prefix: "01",
        label: `Offering_Letter_Recruiter${suffix}`,
        stageLabel: "Offering Letter",
        uploadedBy: "Admin/Recruiter",
        objectKey: app.offeringLetter.documentKey,
        fileUrl: app.offeringLetter.documentUrl,
        mimeType: "application/pdf",
      });
    }
    if (app.offeringLetter?.signedDocumentKey || app.offeringLetter?.signedDocumentUrl) {
      pushEntryIfUnique({
        folder: "06_Offering_Letter",
        prefix: "02",
        label: `Signed_Offering_Letter_Kandidat${suffix}`,
        stageLabel: "Offering Letter",
        uploadedBy: "Kandidat",
        objectKey: app.offeringLetter.signedDocumentKey,
        fileUrl: app.offeringLetter.signedDocumentUrl,
        mimeType: "application/pdf",
      });
    }

    // 7. MCU (Surat Pengantar & Follow-Up dari Admin/Recruiter + Hasil MCU dari Kandidat)
    const mcu = isPlainRecord(sd.mcu) ? sd.mcu : null;
    if (mcu) {
      pushStageFile({
        rawFile: mcu.pengantarFile,
        folder: "07_MCU",
        prefix: "01",
        label: "Surat_Pengantar_MCU",
        stageLabel: "MCU",
        uploadedBy: "Admin/Recruiter",
      });
      pushStageFile({
        rawFile: mcu.hasilFile,
        folder: "07_MCU",
        prefix: "02",
        label: "Hasil_MCU_Recruiter",
        stageLabel: "MCU",
        uploadedBy: "Admin/Recruiter",
      });
      const candProof = isPlainRecord(mcu.candidateProof) ? mcu.candidateProof : null;
      if (candProof) {
        pushStageFile({
          rawFile: candProof.file,
          folder: "07_MCU",
          prefix: "03",
          label: "Hasil_MCU_Kandidat",
          stageLabel: "MCU",
          uploadedBy: "Kandidat",
        });
      }
      pushStageFile({
        rawFile: mcu.followUpFile,
        folder: "07_MCU",
        prefix: "04",
        label: "Follow_Up_MCU",
        stageLabel: "MCU",
        uploadedBy: "Admin/Recruiter",
      });
    }
    // Relational MedicalCheckUp fallback
    if (app.medicalCheckUp?.candidateProofUrl) {
      pushStageFile({
        rawFile: app.medicalCheckUp.candidateProofUrl,
        folder: "07_MCU",
        prefix: "03",
        label: "Hasil_MCU_Kandidat",
        stageLabel: "MCU",
        uploadedBy: "Kandidat",
      });
    }

    // 8. Training (Multiple docs + legacy single file - Admin/Recruiter)
    let trainSeq = 1;
    if (Array.isArray(sd.trainingDocs)) {
      for (const doc of sd.trainingDocs) {
        const extracted = extractStageFileFields(doc);
        if (!extracted) continue;
        const cleanTitle = extracted.title
          ? `_${sanitizeZipSegment(extracted.title).slice(0, 40)}`
          : "";
        pushEntryIfUnique({
          folder: "08_Training",
          prefix: String(trainSeq).padStart(2, "0"),
          label: `Training${cleanTitle}${suffix}`,
          stageLabel: "Training",
          uploadedBy: "Admin/Recruiter",
          originalName: extracted.originalName,
          objectKey: extracted.objectKey,
          fileUrl: extracted.fileUrl,
          base64: extracted.base64,
          mimeType: extracted.mimeType,
        });
        trainSeq++;
      }
    }
    const trainingUser = isPlainRecord(sd.trainingUser) ? sd.trainingUser : null;
    if (trainingUser) {
      pushStageFile({
        rawFile: trainingUser.file,
        folder: "08_Training",
        prefix: String(trainSeq).padStart(2, "0"),
        label: "Bukti_Training",
        stageLabel: "Training",
        uploadedBy: "Admin/Recruiter",
      });
    }

    // 9. Induction (Multiple docs + legacy single file - Admin/Recruiter)
    let indSeq = 1;
    if (Array.isArray(sd.inductionDocs)) {
      for (const doc of sd.inductionDocs) {
        const extracted = extractStageFileFields(doc);
        if (!extracted) continue;
        const cleanTitle = extracted.title
          ? `_${sanitizeZipSegment(extracted.title).slice(0, 40)}`
          : "";
        pushEntryIfUnique({
          folder: "09_Induction",
          prefix: String(indSeq).padStart(2, "0"),
          label: `Induction${cleanTitle}${suffix}`,
          stageLabel: "Induction",
          uploadedBy: "Admin/Recruiter",
          originalName: extracted.originalName,
          objectKey: extracted.objectKey,
          fileUrl: extracted.fileUrl,
          base64: extracted.base64,
          mimeType: extracted.mimeType,
        });
        indSeq++;
      }
    }
    const induction = isPlainRecord(sd.induction) ? sd.induction : null;
    if (induction) {
      pushStageFile({
        rawFile: induction.file,
        folder: "09_Induction",
        prefix: String(indSeq).padStart(2, "0"),
        label: "Bukti_Induction",
        stageLabel: "Induction",
        uploadedBy: "Admin/Recruiter",
      });
    }

    // 10. PKWT (Multiple docs + legacy PKWT fields - Admin/Recruiter)
    let pkwtSeq = 1;
    if (Array.isArray(sd.pkwtDocs)) {
      for (const doc of sd.pkwtDocs) {
        const extracted = extractStageFileFields(doc);
        if (!extracted) continue;
        const cleanTitle = extracted.title
          ? `_${sanitizeZipSegment(extracted.title).slice(0, 40)}`
          : "";
        pushEntryIfUnique({
          folder: "10_PKWT",
          prefix: String(pkwtSeq).padStart(2, "0"),
          label: `PKWT${cleanTitle}${suffix}`,
          stageLabel: "PKWT",
          uploadedBy: "Admin/Recruiter",
          originalName: extracted.originalName,
          objectKey: extracted.objectKey,
          fileUrl: extracted.fileUrl,
          base64: extracted.base64,
          mimeType: extracted.mimeType,
        });
        pkwtSeq++;
      }
    }
    const pkwt = isPlainRecord(sd.pkwt) ? sd.pkwt : null;
    if (pkwt) {
      pushStageFile({
        rawFile: pkwt.file,
        folder: "10_PKWT",
        prefix: String(pkwtSeq++).padStart(2, "0"),
        label: "Berkas_PKWT_Signed",
        stageLabel: "PKWT",
        uploadedBy: "Admin/Recruiter",
      });
      pushStageFile({
        rawFile: pkwt.safetyFile,
        folder: "10_PKWT",
        prefix: String(pkwtSeq++).padStart(2, "0"),
        label: "PKWT_Safety_Induction",
        stageLabel: "PKWT",
        uploadedBy: "Admin/Recruiter",
      });
      pushStageFile({
        rawFile: pkwt.neopFile,
        folder: "10_PKWT",
        prefix: String(pkwtSeq++).padStart(2, "0"),
        label: "PKWT_NEOP",
        stageLabel: "PKWT",
        uploadedBy: "Admin/Recruiter",
      });
      pushStageFile({
        rawFile: pkwt.mcuFile,
        folder: "10_PKWT",
        prefix: String(pkwtSeq++).padStart(2, "0"),
        label: "PKWT_MCU_Akhir",
        stageLabel: "PKWT",
        uploadedBy: "Admin/Recruiter",
      });
    }

    // 11. Lampiran Chat (Kandidat maupun Admin/Recruiter)
    if (Array.isArray(sd.messages)) {
      let chatSeq = 1;
      for (const msg of sd.messages) {
        if (!isPlainRecord(msg) || !msg.attachment) continue;
        const extracted = extractStageFileFields(msg.attachment);
        if (!extracted) continue;
        const isCandidate = msg.sender === "CANDIDATE";
        const roleTag = isCandidate ? "Kandidat" : "Recruiter";
        const cleanBase = extracted.originalName
          ? sanitizeZipSegment(extracted.originalName.replace(/\.[^.]+$/, "")).slice(0, 40)
          : `File_${chatSeq}`;
        pushEntryIfUnique({
          folder: "11_Lampiran_Chat",
          prefix: String(chatSeq).padStart(2, "0"),
          label: `Chat_${roleTag}_${cleanBase}${suffix}`,
          stageLabel: "Lampiran Chat",
          uploadedBy: isCandidate ? "Kandidat" : "Admin/Recruiter",
          originalName: extracted.originalName,
          objectKey: extracted.objectKey,
          fileUrl: extracted.fileUrl,
          base64: extracted.base64,
          mimeType: extracted.mimeType,
        });
        chatSeq++;
      }
    }
  }

  return entries;
}
