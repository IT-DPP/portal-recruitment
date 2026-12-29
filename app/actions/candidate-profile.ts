"use server"

import prisma from "@/lib/prisma"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { revalidatePath } from "next/cache"
import { getPresignedUploadUrl, deleteS3Object, getPresignedDownloadUrl } from "@/lib/s3"
import { v4 as uuidv4 } from "uuid"
import { isObjectKeyOwnedByUser, validateUploadMetadata } from "@/lib/auth-guard"
import { encryptField, decryptField, hashField } from "@/lib/crypto"

export async function getCandidateProfile() {
  const session = await getServerSession(authOptions)
  if (!session || !session.user || !(session.user as any).id) {
    return { success: false, error: "Unauthorized" }
  }

  try {
    const profile = await prisma.candidateProfile.findUnique({
      where: { userId: (session.user as any).id },
      include: {
        documents: true,
        user: {
          select: { id: true, name: true, email: true, role: true, image: true },
        },
        province: true,
        city: true,
        applications: {
          where: { deletedAt: null },
          include: {
            currentStage: true,
            job: {
              include: {
                timeline: {
                  include: { stage: true },
                  orderBy: { stage: { orderIndex: "asc" } },
                },
                position: true,
                department: true,
                customer: true,
                site: true,
                city: true,
                province: true,
              }
            },
            history: {
              orderBy: { date: "asc" }
            }
          }
        },
      }
    })

    if (!profile) {
      return { success: true, data: { user: session.user } } // return just user data if no profile yet
    }

    // Dekripsi data PII sensitif kandidat (UU PDP)
    if (profile.nik) {
      profile.nik = decryptField(profile.nik);
    }
    if (profile.kk) {
      profile.kk = decryptField(profile.kk);
    }

    return { success: true, data: profile }
  } catch (error) {
    console.error("Error fetching profile:", error)
    return { success: false, error: "Gagal mengambil data profil" }
  }
}

export async function saveCandidateProfile(data: any, isDraft: boolean) {
  const session = await getServerSession(authOptions)
  if (!session || !session.user || !(session.user as any).id) {
    return { success: false, error: "Unauthorized" }
  }

  const userId = (session.user as any).id;

  try {
    // Basic validation
    if (!isDraft) {
      const required = [
        "fullName", "birthPlace", "birthDate", "gender", "religion", 
        "maritalStatus", "nik", "kk", "whatsapp", "emergencyContact", 
        "domicileAddress", "currentAddress", "province", "city", 
        "educationType", "latestEducation", "educationInstitution"
      ]
      for (const field of required) {
        if (!data[field]) return { success: false, error: `Field ${field} wajib diisi` }
      }
    }

    // Update User table for fullName
    if (data.fullName) {
      await prisma.user.update({
        where: { id: userId },
        data: { name: data.fullName }
      })
    }

    // Lookup provinceId and cityId
    let provinceId: string | null = null
    let cityId: string | null = null

    if (data.province) {
      const prov = await prisma.masterProvince.findFirst({
        where: {
          OR: [
            { id: data.province },
            { name: { equals: data.province, mode: "insensitive" } },
            { code: { equals: data.province, mode: "insensitive" } }
          ]
        }
      })
      if (prov) provinceId = prov.id
    }

    if (data.city) {
      const c = await prisma.masterCity.findFirst({
        where: {
          OR: [
            { id: data.city },
            { name: { equals: data.city, mode: "insensitive" } },
            { code: { equals: data.city, mode: "insensitive" } }
          ],
          ...(provinceId ? { provinceId } : {})
        }
      })
      if (c) cityId = c.id
    }

    // Enkripsi PII dan hitung Blind Index untuk NIK (UU PDP)
    let encryptedNik: string | null = null
    let nikHash: string | null = null
    let encryptedKk: string | null = null

    if (data.nik && data.nik.trim().length > 0) {
      const cleanNik = data.nik.trim()
      if (!/^\d{16}$/.test(cleanNik)) {
        return { success: false, error: "Nomor Induk Kependudukan (NIK) harus terdiri dari tepat 16 digit angka." }
      }
      nikHash = hashField(cleanNik)

      // Cek apakah NIK ini sudah digunakan oleh akun lain
      if (nikHash) {
        const duplicate = await prisma.candidateProfile.findFirst({
          where: {
            nikHash,
            userId: { not: userId },
          },
          select: { id: true },
        })
        if (duplicate) {
          return { success: false, error: "Nomor Induk Kependudukan (NIK) sudah terdaftar pada akun lain." }
        }
      }

      encryptedNik = encryptField(cleanNik)
    } else if (!isDraft) {
      return { success: false, error: "Nomor Induk Kependudukan (NIK) wajib diisi dengan tepat 16 digit angka." }
    }

    if (data.kk && data.kk.trim().length > 0) {
      const cleanKk = data.kk.trim()
      if (!/^\d{16}$/.test(cleanKk)) {
        return { success: false, error: "Nomor Kartu Keluarga (KK) harus terdiri dari tepat 16 digit angka." }
      }
      encryptedKk = encryptField(cleanKk)
    } else if (!isDraft) {
      return { success: false, error: "Nomor Kartu Keluarga (KK) wajib diisi dengan tepat 16 digit angka." }
    }

    // Validasi No Telepon (WhatsApp) & No Telepon Darurat: 11-13 digit angka
    const cleanWhatsapp = typeof data.whatsapp === "string" ? data.whatsapp.trim() : ""
    const cleanEmergency = typeof data.emergencyContact === "string" ? data.emergencyContact.trim() : ""

    if (cleanWhatsapp.length > 0) {
      if (!/^\d{11,13}$/.test(cleanWhatsapp)) {
        return { success: false, error: "No Telepon (WhatsApp) harus terdiri dari 11 hingga 13 digit angka." }
      }
    } else if (!isDraft) {
      return { success: false, error: "No Telepon (WhatsApp) wajib diisi dengan 11 hingga 13 digit angka." }
    }

    if (cleanEmergency.length > 0) {
      if (!/^\d{11,13}$/.test(cleanEmergency)) {
        return { success: false, error: "No Telepon Darurat harus terdiri dari 11 hingga 13 digit angka." }
      }
    } else if (!isDraft) {
      return { success: false, error: "No Telepon Darurat wajib diisi dengan 11 hingga 13 digit angka." }
    }

    if (!isDraft) {
      const missingFields: string[] = []
      if (!data.fullName || !String(data.fullName).trim()) missingFields.push("Nama Lengkap")
      if (!data.birthPlace || !String(data.birthPlace).trim()) missingFields.push("Tempat Lahir")
      if (!data.birthDate) missingFields.push("Tanggal Lahir")
      if (!data.gender || !String(data.gender).trim()) missingFields.push("Gender")
      if (!data.religion || !String(data.religion).trim()) missingFields.push("Agama")
      if (!data.maritalStatus || !String(data.maritalStatus).trim()) missingFields.push("Status Pernikahan")
      if (!data.domicileAddress || !String(data.domicileAddress).trim()) missingFields.push("Alamat Domisili")
      if (!data.currentAddress || !String(data.currentAddress).trim()) missingFields.push("Alamat Saat Ini")
      if (!provinceId) missingFields.push("Provinsi")
      if (!cityId) missingFields.push("Kota / Kabupaten")
      if (!data.educationType || !String(data.educationType).trim()) missingFields.push("Jenis Pendidikan Terakhir")
      if (!data.latestEducation || !String(data.latestEducation).trim()) missingFields.push("Tingkat Pendidikan")
      if (!data.educationInstitution || !String(data.educationInstitution).trim()) missingFields.push("Nama Institusi Pendidikan")

      const existingProfileDocs = await prisma.candidateDocument.findMany({
        where: { candidateProfile: { userId } },
        select: { documentType: true, fileUrl: true, objectKey: true },
      })

      const requiredDocs: Array<{ key: string; label: string; aliases: string[] }> = [
        { key: "fileCv", label: "Curriculum Vitae (CV)", aliases: ["cv"] },
        { key: "fileIjazah", label: "Ijazah Terakhir", aliases: ["ijazah"] },
        { key: "fileKtp", label: "Kartu Tanda Penduduk (KTP)", aliases: ["ktp"] },
        { key: "fileKk", label: "Kartu Keluarga (KK)", aliases: ["kk", "kartu keluarga"] },
        { key: "filePhoto", label: "Pas Photo", aliases: ["photo", "pas foto"] },
      ]

      for (const reqDoc of requiredDocs) {
        const incoming = data[reqDoc.key]
        const hasIncoming = Boolean(
          incoming && (incoming.objectKey || incoming.fileUrl || incoming.base64)
        )
        const hasExisting = existingProfileDocs.some(
          (d) =>
            reqDoc.aliases.includes((d.documentType || "").toLowerCase()) &&
            Boolean(d.objectKey || d.fileUrl)
        )
        if (!hasIncoming && !hasExisting) {
          missingFields.push(reqDoc.label)
        }
      }

      if (missingFields.length > 0) {
        return {
          success: false,
          error: `Harap lengkapi seluruh data dan dokumen wajib terlebih dahulu: ${missingFields.join(", ")}.`,
        }
      }
    }

    // Upsert CandidateProfile
    const profile = await prisma.candidateProfile.upsert({
      where: { userId },
      update: {
        nik: encryptedNik,
        nikHash,
        kk: encryptedKk,
        birthPlace: data.birthPlace || null,
        birthDate: data.birthDate ? new Date(data.birthDate) : null,
        gender: data.gender || null,
        religion: data.religion || null,
        maritalStatus: data.maritalStatus || null,
        whatsapp: data.whatsapp || null,
        emergencyContact: data.emergencyContact || null,
        domicileAddress: data.domicileAddress || null,
        currentAddress: data.currentAddress || null,
        educationType: data.educationType || null,
        latestEducation: data.latestEducation || null,
        educationInstitution: data.educationInstitution || null,
        trainingCenterType: data.trainingCenterType || null,
        trainingCenterName: data.trainingCenter || null,
        provinceId: provinceId || null,
        cityId: cityId || null,
        ...(isDraft ? {} : { isProfileCompleted: true }),
      },
      create: {
        userId,
        nik: encryptedNik,
        nikHash,
        kk: encryptedKk,
        birthPlace: data.birthPlace || null,
        birthDate: data.birthDate ? new Date(data.birthDate) : null,
        gender: data.gender || null,
        religion: data.religion || null,
        maritalStatus: data.maritalStatus || null,
        whatsapp: data.whatsapp || null,
        emergencyContact: data.emergencyContact || null,
        domicileAddress: data.domicileAddress || null,
        currentAddress: data.currentAddress || null,
        educationType: data.educationType || null,
        latestEducation: data.latestEducation || null,
        educationInstitution: data.educationInstitution || null,
        trainingCenterType: data.trainingCenterType || null,
        trainingCenterName: data.trainingCenter || null,
        provinceId: provinceId || null,
        cityId: cityId || null,
        isProfileCompleted: !isDraft,
      }
    })

    // Kembalikan NIK & KK dalam bentuk plaintext untuk respons client
    if (profile.nik) profile.nik = decryptField(profile.nik);
    if (profile.kk) profile.kk = decryptField(profile.kk);

    // Upsert Documents if provided (save documents metadata)
    const docTypes = ["cv", "ijazah", "ktp", "kk", "sertifikat", "photo"]
    for (const type of docTypes) {
      const docData = data[`file${type.charAt(0).toUpperCase() + type.slice(1)}`]
      if (docData && docData.objectKey) { // we expect { objectKey, fileUrl, name, type }
        const existingDoc = await prisma.candidateDocument.findFirst({
          where: { candidateProfileId: profile.id, documentType: type }
        })
        if (existingDoc) {
          if (existingDoc.objectKey && existingDoc.objectKey !== docData.objectKey) {
            try {
              await deleteS3Object(existingDoc.objectKey)
            } catch (e) {
              console.error("Failed to delete old S3 object:", e)
            }
          }
          await prisma.candidateDocument.update({
            where: { id: existingDoc.id },
            data: {
              fileUrl: docData.url || docData.fileUrl || docData.publicUrl || "",
              objectKey: docData.objectKey,
              mimeType: docData.type,
              sizeBytes: docData.sizeBytes,
            }
          })
        } else {
          await prisma.candidateDocument.create({
            data: {
              candidateProfileId: profile.id,
              documentType: type,
              fileUrl: docData.url || docData.fileUrl || docData.publicUrl || "",
              objectKey: docData.objectKey,
              mimeType: docData.type,
              sizeBytes: docData.sizeBytes,
            }
          })
        }
      }
    }

    revalidatePath("/candidate/profile")
    return { success: true, data: profile }
  } catch (error: any) {
    console.error("Error saving profile:", error)
    return { success: false, error: "Gagal menyimpan data profil: " + error.message }
  }
}

export async function getUploadUrl(fileName: string, contentType: string, folderPath?: string) {
  const session = await getServerSession(authOptions)
  const userId = (session?.user as any)?.id as string | undefined;
  const userRole = (session?.user as any)?.role as string | undefined;
  if (!session || !session.user || !userId) {
    return { success: false, error: "Unauthorized" }
  }

  const metaCheck = validateUploadMetadata(fileName, contentType);
  if (!metaCheck.valid) {
    return { success: false, error: metaCheck.error };
  }

  const extension = metaCheck.extension;
  const sanitizedFileName = fileName.replace(/\.[^/.]+$/, "").replace(/[^a-zA-Z0-9]/g, "-").toLowerCase();
  
  let basePath = `candidates/${userId}/profile`;
  if (folderPath) {
    const cleanFolder = folderPath.replace(/^\/+|\/+$/g, "");
    if (cleanFolder.includes("..")) {
      return { success: false, error: "Folder path tidak valid" };
    }
    // Candidates can only upload inside their own namespace or application stage folder
    if (
      userRole === "CANDIDATE" &&
      !cleanFolder.startsWith(`candidates/${userId}`) &&
      !cleanFolder.startsWith("applications/")
    ) {
      return { success: false, error: "Forbidden folder path" };
    }
    basePath = cleanFolder;
  }
  
  const objectKey = `${basePath}/${sanitizedFileName}-${uuidv4()}.${extension}`;

  try {
    const uploadUrl = `/api/file/upload?key=${encodeURIComponent(objectKey)}&type=${encodeURIComponent(contentType)}`;
    const publicUrl = `/api/file?key=${encodeURIComponent(objectKey)}`;
    return { success: true, uploadUrl, objectKey, publicUrl };
  } catch (error) {
    console.error("Error generating upload URL:", error);
    return { success: false, error: "Gagal generate upload URL" };
  }
}

export async function getPreviewUrl(objectKey: string) {
  const session = await getServerSession(authOptions)
  const userId = (session?.user as any)?.id as string | undefined;
  const userRole = (session?.user as any)?.role as string | undefined;
  if (!session || !session.user || !userId) {
    return { success: false, error: "Unauthorized" }
  }

  if (!objectKey || objectKey.includes("..")) {
    return { success: false, error: "Object key tidak valid" };
  }

  if (userRole === "CANDIDATE" && !isObjectKeyOwnedByUser(objectKey, userId)) {
    const docRecord = await prisma.candidateDocument.findFirst({
      where: {
        objectKey,
        candidateProfile: { userId },
      },
      select: { id: true },
    });
    if (!docRecord) {
      return { success: false, error: "Forbidden" };
    }
  }

  const url = `/api/file?key=${encodeURIComponent(objectKey)}`;
  return { success: true, url };
}

export async function deleteCandidateDocument(documentType: string) {
  const session = await getServerSession(authOptions)
  if (!session || !session.user || !(session.user as any).id) {
    return { success: false, error: "Unauthorized" }
  }

  try {
    const profile = await prisma.candidateProfile.findUnique({
      where: { userId: (session.user as any).id },
      include: { documents: true }
    })
    
    if (!profile) return { success: false, error: "Profile not found" }

    const aliasGroups: Record<string, string[]> = {
      cv: ["cv", "curriculum vitae"],
      ijazah: ["ijazah", "ijazah terakhir"],
      ktp: ["ktp", "kartu tanda penduduk"],
      kk: ["kk", "kartu keluarga"],
      sertifikat: ["sertifikat", "sertifikat bnsp", "sertifikat pendukung", "bnsp", "certificate"],
      photo: ["photo", "pas foto", "pas photo", "foto"],
    };
    const requestedLower = (documentType || "").toLowerCase().trim();
    const matchingAliases = aliasGroups[requestedLower] || [requestedLower];

    const matchingDocs = profile.documents.filter((d) =>
      matchingAliases.includes((d.documentType || "").toLowerCase().trim())
    );
    for (const existingDoc of matchingDocs) {
      if (existingDoc.objectKey) {
        try {
          await deleteS3Object(existingDoc.objectKey)
        } catch (e) {
          console.error("Failed to delete S3 object:", e)
        }
      }
      
      await prisma.candidateDocument.delete({
        where: { id: existingDoc.id }
      })
    }

    if (matchingDocs.length > 0) {
      revalidatePath("/candidate/profile")
      return { success: true }
    }
    
    return { success: true } // Already deleted/doesn't exist
  } catch (error) {
    console.error("Error deleting document:", error)
    return { success: false, error: "Gagal menghapus dokumen" }
  }
}
