"use server";

import prisma from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { JobOpeningInput, JobOpeningSchema } from "@/lib/validations/job";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { requireStaffSession } from "@/lib/auth-guard";
import { recordAuditLog } from "@/lib/audit-log";
import { encryptField, decryptField, hashField, normalizeCandidateProfile } from "@/lib/crypto";
import { validateStageGateTransition } from "@/lib/stage-gate-validation";
import { isJobQuotaFulfilled, getJobRequiredQuota, isApplicationLockedByClosedJob } from "@/lib/job-fulfillment";
import {
  normalizeAllowedEducations,
  isCandidateEducationEligible,
  formatAllowedEducations,
} from "@/lib/education-qualification";
import {
  buildStageCompletionDateMap,
  evaluateStageSla,
} from "@/lib/stage-sla";
import { archiveActiveApplicationsForClosedJob } from "@/lib/application-archive";

const CLOSED_JOB_QUOTA_FULFILLED_REASON =
  "Lowongan telah ditutup karena kebutuhan kandidat (kuota) telah terpenuhi.";
const CLOSED_JOB_MANUAL_REASON =
  "Lowongan telah ditutup oleh perusahaan.";

/**
 * Sinkronisasi headcountFulfilled & headcountOnSite pada sebuah JobOpening,
 * serta otomatis menutup lowongan (status: CLOSED) jika kebutuhan kandidat sudah terpenuhi.
 */
async function syncJobHeadcountAndStatus(
  jobId: string,
  actor?: { id?: string; email?: string | null; role?: string }
) {
  const job = await prisma.jobOpening.findUnique({
    where: { id: jobId },
    select: {
      id: true,
      noRegistrasi: true,
      status: true,
      jumlahPermintaan: true,
      headcountTarget: true,
    },
  });
  if (!job) return { hiredCount: 0, onSiteCount: 0, autoClosed: false, isFulfilled: false };

  const [hiredCount, onSiteCount] = await Promise.all([
    prisma.application.count({ where: { jobId, status: "HIRED", deletedAt: null } }),
    prisma.application.count({
      where: {
        jobId,
        deletedAt: null,
        OR: [
          { currentStageId: "stage_10" },
          { contractMobilization: { mobilizationStatus: { in: ["ARRIVED_ON_SITE", "COMPLETED"] } } },
        ],
      },
    }),
  ]);

  const requiredQuota = getJobRequiredQuota(job.jumlahPermintaan, job.headcountTarget);
  const isFulfilled = isJobQuotaFulfilled(hiredCount, job.jumlahPermintaan, job.headcountTarget);
  const shouldAutoClose = isFulfilled && job.status !== "CLOSED";

  await prisma.jobOpening.update({
    where: { id: jobId },
    data: {
      headcountFulfilled: hiredCount,
      headcountOnSite: onSiteCount,
      ...(shouldAutoClose ? { status: "CLOSED" } : {}),
    },
  });

  if (shouldAutoClose) {
    await archiveActiveApplicationsForClosedJob(
      jobId,
      CLOSED_JOB_QUOTA_FULFILLED_REASON
    );
    await recordAuditLog({
      actorId: actor?.id,
      actorEmail: actor?.email,
      actorRole: actor?.role || "SYSTEM",
      action: "JOB_AUTO_CLOSED_FULFILLED",
      entityType: "JobOpening",
      entityId: jobId,
      metadata: {
        noRegistrasi: job.noRegistrasi,
        hiredCount,
        requiredQuota,
        previousStatus: job.status,
        newStatus: "CLOSED",
      },
    });
    revalidatePath("/dashboard/job-openings");
    revalidatePath(`/dashboard/job-openings/${jobId}`);
    revalidatePath("/dashboard/pipeline");
    revalidatePath("/dashboard/archived-candidates");
    revalidatePath("/dashboard/talent-pool");
    revalidatePath("/jobs");
    revalidatePath("/candidate/jobs");
    revalidatePath("/candidate/history");
    revalidatePath("/candidate/past-applications");
  } else if (job.status === "CLOSED") {
    await archiveActiveApplicationsForClosedJob(
      jobId,
      isFulfilled ? CLOSED_JOB_QUOTA_FULFILLED_REASON : CLOSED_JOB_MANUAL_REASON
    );
  }

  return { hiredCount, onSiteCount, autoClosed: shouldAutoClose, isFulfilled };
}

/**
 * Memastikan tidak ada lowongan ACTIVE/OVERDUE yang kebutuhannya sudah terpenuhi.
 * Lowongan yang kuotanya sudah penuh akan otomatis diubah statusnya menjadi CLOSED.
 */
async function syncFulfilledOpenJobs() {
  const openJobs = await prisma.jobOpening.findMany({
    where: {
      status: { in: ["ACTIVE", "OVERDUE"] },
      deletedAt: null,
    },
    select: {
      id: true,
      jumlahPermintaan: true,
      headcountTarget: true,
      headcountFulfilled: true,
      _count: {
        select: {
          applications: {
            where: { status: "HIRED", deletedAt: null },
          },
        },
      },
    },
  });

  const fulfilledJobIds: string[] = [];
  for (const job of openJobs) {
    const hiredCount = job._count.applications;
    if (isJobQuotaFulfilled(hiredCount, job.jumlahPermintaan, job.headcountTarget)) {
      fulfilledJobIds.push(job.id);
      await prisma.jobOpening.update({
        where: { id: job.id },
        data: {
          status: "CLOSED",
          headcountFulfilled: hiredCount,
        },
      });
      await archiveActiveApplicationsForClosedJob(
        job.id,
        CLOSED_JOB_QUOTA_FULFILLED_REASON
      );
    } else if (job.headcountFulfilled !== hiredCount) {
      await prisma.jobOpening.update({
        where: { id: job.id },
        data: { headcountFulfilled: hiredCount },
      });
    }
  }

  // Pastikan tidak ada lamaran ACTIVE tersisa pada lowongan yang sudah CLOSED
  const closedJobsWithActiveApps = await prisma.jobOpening.findMany({
    where: {
      status: "CLOSED",
      deletedAt: null,
      applications: {
        some: { status: "ACTIVE", deletedAt: null },
      },
    },
    select: {
      id: true,
      jumlahPermintaan: true,
      headcountTarget: true,
      _count: {
        select: {
          applications: { where: { status: "HIRED", deletedAt: null } },
        },
      },
    },
  });
  for (const closedJob of closedJobsWithActiveApps) {
    const fulfilled = isJobQuotaFulfilled(
      closedJob._count.applications,
      closedJob.jumlahPermintaan,
      closedJob.headcountTarget
    );
    await archiveActiveApplicationsForClosedJob(
      closedJob.id,
      fulfilled ? CLOSED_JOB_QUOTA_FULFILLED_REASON : CLOSED_JOB_MANUAL_REASON
    );
  }

  return fulfilledJobIds;
}
import bcrypt from "bcryptjs";
import {
  ApplicationStatus,
  AssessmentStage,
  AssessmentResult,
  McuFitnessStatus,
  OfferingLetterStatus,
  MobilizationStatus,
} from "@prisma/client";
import { generateJobSlug } from "@/lib/slug";

export async function getJobOpenings() {
  try {
    const auth = await requireStaffSession();
    if (!auth.authorized) return { success: false, error: auth.error };
    const data = await prisma.jobOpening.findMany({
      where: { deletedAt: null },
      include: {
        position: true,
        department: true,
        customer: true,
        city: true,
        province: true,
      },
      orderBy: { createdAt: "desc" },
    });
    return { success: true, data };
  } catch (error) {
    console.error("getJobOpenings Error:", error);
    return { success: false, error: "Gagal mengambil data lowongan pekerjaan" };
  }
}

export async function getCalendarData() {
  try {
    const auth = await requireStaffSession();
    if (!auth.authorized) return { success: false, error: auth.error };

    const [jobs, masterStages, apps, customers] = await Promise.all([
      prisma.jobOpening.findMany({
        where: { deletedAt: null },
        select: {
          id: true,
          noRegistrasi: true,
          noFormB1: true,
          customerId: true,
          customer: { select: { id: true, name: true, code: true } },
          positionName: true,
          position: { select: { name: true } },
          status: true,
          requiresSkillTest: true,
          createdAt: true,
          timeline: {
            select: {
              stageId: true,
              status: true,
              startDate: true,
              deadlineDate: true,
              stage: {
                select: {
                  id: true,
                  name: true,
                  orderIndex: true,
                  slaDays: true,
                },
              },
            },
            orderBy: { stage: { orderIndex: "asc" } },
          },
        }
      }),
      prisma.masterPipelineStage.findMany({
        orderBy: { orderIndex: "asc" }
      }),
      prisma.application.findMany({
        where: { deletedAt: null },
        include: {
          currentStage: {
            select: {
              id: true,
              name: true,
              orderIndex: true,
            }
          },
          candidateProfile: {
            include: {
              user: { select: { name: true, email: true } },
              city: { select: { name: true } }
            }
          },
          history: {
            orderBy: { date: "asc" }
          },
          interviews: {
            orderBy: { scheduledAt: "desc" }
          }
        }
      }),
      prisma.masterCustomer.findMany({
        select: { id: true, name: true, code: true },
        orderBy: { name: "asc" }
      })
    ]);

    const jobTimelineMap = new Map(jobs.map((j) => [j.id, j.timeline || []]));

    const mappedJobs = jobs.map((j) => ({
      id: j.id,
      noRegistrasi: j.noRegistrasi,
      noFormB1: j.noFormB1 || null,
      customerId: j.customerId,
      customerName: j.customer?.name || "-",
      posisi: j.positionName || j.position?.name || "-",
      globalStatus: j.status === 'ACTIVE' ? 'Active' : j.status === 'CLOSED' ? 'Closed' : j.status,
      publishedDate: j.createdAt.toISOString(),
      timeline: (j.timeline || []).map((t) => ({
        stageId: t.stageId,
        status: t.status,
        startDate: t.startDate.toISOString(),
        deadlineDate: t.deadlineDate.toISOString(),
        stage: t.stage,
      })),
    }));

    const stageMap = new Map(masterStages.map((s) => [s.id, s]));
    const nowDate = new Date();

    const mappedApps = apps.map((a) => {
      let sd: any = {};
      if (a.stageData) {
        try {
          sd = typeof a.stageData === "string" ? JSON.parse(a.stageData) : a.stageData;
        } catch {
          sd = {};
        }
      }

      const jobTimeline = jobTimelineMap.get(a.jobId) || [];
      const currentStageId = a.currentStageId || "stage_1";
      const completionMap = buildStageCompletionDateMap(a.history);

      // Map history entries with their stage orderIndex & SLA overdue evaluation
      const historyEvents = a.history.map((h) => {
        const stageObj = h.stageId ? stageMap.get(h.stageId) : null;
        const isCurrentStage = Boolean(
          h.stageId && h.stageId === currentStageId && a.status === "ACTIVE",
        );
        const sla = evaluateStageSla({
          stageId: h.stageId,
          timeline: jobTimeline,
          isCurrent: isCurrentStage,
          completedAt: h.stageId ? completionMap[h.stageId] : null,
          now: nowDate,
        });
        return {
          stageId: h.stageId,
          stageName: h.stageName,
          date: h.date.toISOString(),
          note: h.note,
          orderIndex: stageObj?.orderIndex ?? 999,
          isOverdue: sla.isOverdue,
          deadlineDate: sla.deadlineDate,
          overdueDays: sla.overdueDays,
        };
      });

      // Helper to find date from history for a given stageId
      const getHistoryDate = (sId: string) => {
        const h = a.history.slice().reverse().find((hist) => hist.stageId === sId);
        return h ? h.date.toISOString() : null;
      };
      const latestHistoryDate = a.history.length > 0 
        ? a.history[a.history.length - 1].date.toISOString() 
        : a.applicationDate.toISOString();

      // Extract current active schedule strictly for candidate's current stage
      let currentSchedule: {
        stageId: string;
        stageName: string;
        type: 'hr' | 'user' | 'skill' | 'psikotes' | 'mcu' | 'offering' | 'administration' | 'other';
        date: string;
        note?: string;
        isOverdue?: boolean;
        deadlineDate?: string | null;
        overdueDays?: number;
      } | null = null;

      const currentStageObj = stageMap.get(currentStageId) || a.currentStage;
      const currentStageSla = evaluateStageSla({
        stageId: currentStageId,
        timeline: jobTimeline,
        isCurrent: a.status === "ACTIVE",
        completedAt: completionMap[currentStageId] || null,
        now: nowDate,
      });
      const stageNameLower = (currentStageObj?.name || "").toLowerCase();

      if (currentStageId === "stage_2" || stageNameLower.includes("interview hr")) {
        const date = sd.hrInterview?.date 
          || a.interviews?.find(i => i.type.toUpperCase() === "HR")?.scheduledAt?.toISOString() 
          || getHistoryDate("stage_2") 
          || latestHistoryDate;
        currentSchedule = {
          stageId: currentStageId,
          stageName: currentStageObj?.name || "Interview HR",
          type: "hr",
          date,
          note: sd.hrInterview?.feedback || sd.hrInterview?.note || "Jadwal Interview HR"
        };
      } else if (currentStageId === "stage_3" || stageNameLower.includes("psikotes")) {
        const date = sd.psikotes?.date 
          || sd.psikotesData?.date 
          || getHistoryDate("stage_3") 
          || latestHistoryDate;
        currentSchedule = {
          stageId: currentStageId,
          stageName: currentStageObj?.name || "Psikotes",
          type: "psikotes",
          date,
          note: sd.psikotes?.notes || "Jadwal Psikotes"
        };
      } else if (currentStageId === "stage_4" || stageNameLower.includes("skill") || stageNameLower.includes("technical")) {
        const date = sd.testSkill?.date 
          || sd.testSkillData?.date 
          || getHistoryDate("stage_4") 
          || latestHistoryDate;
        currentSchedule = {
          stageId: currentStageId,
          stageName: currentStageObj?.name || "Technical Test",
          type: "skill",
          date,
          note: sd.testSkill?.note || "Jadwal Test Skill / Technical"
        };
      } else if (currentStageId === "stage_5" || stageNameLower.includes("interview user")) {
        const date = sd.userInterview?.date 
          || a.interviews?.find(i => i.type.toUpperCase() === "USER")?.scheduledAt?.toISOString() 
          || getHistoryDate("stage_5") 
          || latestHistoryDate;
        currentSchedule = {
          stageId: currentStageId,
          stageName: currentStageObj?.name || "Interview User",
          type: "user",
          date,
          note: sd.userInterview?.feedback || sd.userInterview?.note || "Jadwal Interview User"
        };
      } else if (currentStageId === "stage_6" || stageNameLower.includes("offering")) {
        const date = sd.offeringLetter?.date 
          || sd.offering?.date 
          || sd.offeringData?.date 
          || getHistoryDate("stage_6") 
          || latestHistoryDate;
        currentSchedule = {
          stageId: currentStageId,
          stageName: currentStageObj?.name || "Offering Letter",
          type: "offering",
          date,
          note: sd.offeringLetter?.note || "Jadwal Offering Letter"
        };
      } else if (currentStageId === "stage_7" || stageNameLower.includes("mcu")) {
        const date = sd.mcu?.date 
          || sd.mcuData?.date 
          || getHistoryDate("stage_7") 
          || latestHistoryDate;
        currentSchedule = {
          stageId: currentStageId,
          stageName: currentStageObj?.name || "MCU",
          type: "mcu",
          date,
          note: sd.mcu?.note || "Jadwal Pelaksanaan MCU"
        };
      } else if (currentStageId === "stage_1" || stageNameLower.includes("screening") || stageNameLower.includes("administrasi")) {
        const date = a.applicationDate.toISOString();
        currentSchedule = {
          stageId: currentStageId,
          stageName: currentStageObj?.name || "Administrasi",
          type: "administration",
          date,
          note: "Pengajuan Berkas Administrasi"
        };
      } else {
        // Stages 8 (Training), 9 (Induction), 10 (PKWT), etc.
        currentSchedule = {
          stageId: currentStageId,
          stageName: currentStageObj?.name || "Tahap Seleksi",
          type: "other",
          date: latestHistoryDate,
          note: currentStageObj?.name || "Tahap Lanjutan"
        };
      }

      if (currentSchedule) {
        currentSchedule = {
          ...currentSchedule,
          isOverdue: currentStageSla.isOverdue,
          deadlineDate: currentStageSla.deadlineDate,
          overdueDays: currentStageSla.overdueDays,
        };
      }

      return {
        id: a.id,
        jobId: a.jobId,
        candidateId: a.candidateProfileId,
        applicationDate: a.applicationDate.toISOString(),
        status: a.status,
        currentStageId: a.currentStageId,
        currentStage: currentStageObj ? {
          id: currentStageObj.id,
          name: currentStageObj.name,
          orderIndex: currentStageObj.orderIndex
        } : null,
        currentSchedule,
        isCurrentStageOverdue: currentStageSla.isOverdue,
        hasOverdueStage:
          currentStageSla.isOverdue || historyEvents.some((h) => h.isOverdue),
        history: historyEvents
      };
    });

    const mappedCandidates: Record<string, any> = {};
    apps.forEach((a) => {
      if (a.candidateProfile && !mappedCandidates[a.candidateProfileId]) {
        mappedCandidates[a.candidateProfileId] = {
          id: a.candidateProfile.id,
          nik: decryptField(a.candidateProfile.nik) || "-",
          fullName: a.candidateProfile.user?.name || "Unknown",
          email: a.candidateProfile.user?.email || "-",
          whatsapp: a.candidateProfile.whatsapp || "-",
          latestEducation: a.candidateProfile.latestEducation || "-",
          city: a.candidateProfile.city?.name || a.candidateProfile.currentAddress || "-"
        };
      }
    });

    return {
      success: true,
      jobs: mappedJobs,
      applications: mappedApps,
      candidates: mappedCandidates,
      customers: customers.map((c) => ({ id: c.id, name: c.name, code: c.code })),
      stages: masterStages.map((s) => ({ id: s.id, name: s.name, orderIndex: s.orderIndex }))
    };
  } catch (error: any) {
    console.error("getCalendarData Error:", error);
    return { success: false, error: "Gagal mengambil data kalender: " + (error?.message || String(error)) };
  }
}

export async function createJobOpening(data: JobOpeningInput) {
  try {
    const auth = await requireStaffSession();
    if (!auth.authorized) return { success: false, error: auth.error };
    const parsed = JobOpeningSchema.safeParse(data);
    if (!parsed.success) {
      const errorMessages = parsed.error.issues.map((i) => i.message).join(", ");
      return { success: false, error: "Validasi gagal: " + errorMessages };
    }

    let { positionId, departmentId, positionName, departmentName, ...restData } = parsed.data;

    if (positionId === "0" || !positionId) {
      positionId = null;
    }

    if (departmentId === "0" || !departmentId) {
      departmentId = null;
    }

    // Generate unique slug
    let resolvedPos = positionName;
    if (!resolvedPos && positionId) {
      const pos = await prisma.masterPosition.findUnique({ where: { id: positionId } });
      resolvedPos = pos?.name;
    }
    const cust = await prisma.masterCustomer.findUnique({ where: { id: restData.customerId } });
    const baseSlug = generateJobSlug(resolvedPos || "posisi", cust?.name || "dpp");
    let slug = baseSlug;
    let counter = 2;
    while (await prisma.jobOpening.findUnique({ where: { slug } })) {
      slug = `${baseSlug}-${counter}`;
      counter++;
    }

    const result = await prisma.jobOpening.create({
      data: {
        ...restData,
        allowedEducations: normalizeAllowedEducations(restData.allowedEducations),
        positionId,
        departmentId,
        positionName,
        departmentName,
        slug,
      },
    });

    await recordAuditLog({
      actorId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "JOB_CREATED",
      entityType: "JobOpening",
      entityId: result.id,
      metadata: {
        noRegistrasi: result.noRegistrasi,
        positionName: result.positionName,
        jumlahPermintaan: result.jumlahPermintaan,
      },
    });

    revalidatePath("/dashboard/job-openings");
    return { success: true, data: result };
  } catch (error: any) {
    console.error("createJobOpening Error:", error);
    if (error?.code === "P2002") {
      return {
        success: false,
        error: "No. Registrasi sudah digunakan pada lowongan lain. Silakan muat ulang halaman atau gunakan nomor registrasi berbeda.",
      };
    }
    return { success: false, error: "Gagal membuat lowongan pekerjaan" };
  }
}

export async function getJobById(id: string) {
  try {
    const auth = await requireStaffSession();
    if (!auth.authorized) return { success: false, error: auth.error };
    const job = await prisma.jobOpening.findUnique({
      where: { id },
      include: {
        position: true,
        department: true,
        customer: true,
        city: true,
        province: true,
        site: true,
        timeline: {
          include: {
            stage: true
          },
          orderBy: {
            stage: { orderIndex: "asc" }
          }
        }
      },
    });
    if (!job) return { success: false, error: "Job tidak ditemukan" };
    const cleanTimeline =
      job.requiresSkillTest === false
        ? (job.timeline || []).filter(
            (t) =>
              t.stageId !== "stage_4" &&
              !(t.stage?.name || "").toLowerCase().includes("skill") &&
              !(t.stage?.name || "").toLowerCase().includes("technical"),
          )
        : job.timeline;
    return { success: true, data: { ...job, timeline: cleanTimeline } };
  } catch (error) {
    console.error("getJobById Error:", error);
    return { success: false, error: "Gagal mengambil data lowongan pekerjaan" };
  }
}

export async function updateJobOpening(id: string, data: Partial<JobOpeningInput>) {
  try {
    const auth = await requireStaffSession();
    if (!auth.authorized) return { success: false, error: auth.error };
    const existingJob = await prisma.jobOpening.findUnique({ where: { id } });
    if (!existingJob) {
      return { success: false, error: "Lowongan tidak ditemukan" };
    }

    if (existingJob.status !== "DRAFT") {
      // If it's already active/published, only allow editing noFormB1
      const updatedJob = await prisma.jobOpening.update({
        where: { id },
        data: {
          noFormB1: data.noFormB1
        }
      });
      revalidatePath("/dashboard/job-openings");
      revalidatePath(`/dashboard/job-openings/${id}`);
      return { success: true, data: updatedJob };
    }

    if (data.jumlahPermintaan !== undefined) {
      const parsedQty = Number(data.jumlahPermintaan);
      if (isNaN(parsedQty) || parsedQty <= 0 || !Number.isInteger(parsedQty)) {
        return { success: false, error: "Jumlah permintaan kandidat harus berupa bilangan bulat lebih dari 0." };
      }
      data.jumlahPermintaan = parsedQty;
    }

    const { positionId: rawPositionId, departmentId: rawDepartmentId, positionName, departmentName, ...restData } = data;

    const updatePayload: Record<string, any> = {
      ...restData,
      ...(restData.allowedEducations !== undefined
        ? { allowedEducations: normalizeAllowedEducations(restData.allowedEducations) }
        : {}),
    };

    if (rawPositionId !== undefined) {
      updatePayload.positionId = rawPositionId === "0" || !rawPositionId ? null : rawPositionId;
    }
    if (rawDepartmentId !== undefined) {
      updatePayload.departmentId = rawDepartmentId === "0" || !rawDepartmentId ? null : rawDepartmentId;
    }
    if (positionName !== undefined) {
      updatePayload.positionName = positionName;
    }
    if (departmentName !== undefined) {
      updatePayload.departmentName = departmentName;
    }

    // If DRAFT, allow editing provided fields without wiping omitted relations
    const updatedJob = await prisma.jobOpening.update({
      where: { id },
      data: updatePayload,
    });

    if (restData.requiresSkillTest === false) {
      await prisma.jobTimeline.deleteMany({
        where: {
          jobId: id,
          OR: [
            { stageId: "stage_4" },
            { stage: { name: { contains: "skill", mode: "insensitive" } } },
            { stage: { name: { contains: "technical", mode: "insensitive" } } },
          ]
        }
      });
    }
    revalidatePath("/dashboard/job-openings");
    revalidatePath(`/dashboard/job-openings/${id}`);
    return { success: true, data: updatedJob };
  } catch (error) {
    console.error("updateJobOpening Error:", error);
    return { success: false, error: "Gagal mengubah data lowongan pekerjaan" };
  }
}

export async function markJobTimelineOverdue(
  jobId: string,
  timelineOrStageId: string,
  overdueNote: string
) {
  try {
    const auth = await requireStaffSession();
    if (!auth.authorized) return { success: false, error: auth.error };

    const cleanedNote = overdueNote.trim();
    if (!cleanedNote) {
      return { success: false, error: "Catatan keterlambatan wajib diisi." };
    }

    const timeline = await prisma.jobTimeline.findFirst({
      where: {
        jobId,
        OR: [{ id: timelineOrStageId }, { stageId: timelineOrStageId }],
      },
    });

    if (!timeline) {
      return { success: false, error: "Tahapan timeline tidak ditemukan." };
    }

    await prisma.$transaction([
      prisma.jobTimeline.update({
        where: { id: timeline.id },
        data: { status: "Overdue", overdueNotes: cleanedNote },
      }),
      prisma.jobOpening.update({
        where: { id: jobId },
        data: { status: "OVERDUE" },
      }),
    ]);

    await recordAuditLog({
      actorId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "JOB_TIMELINE_MARKED_OVERDUE",
      entityType: "JobOpening",
      entityId: jobId,
      metadata: {
        timelineId: timeline.id,
        stageId: timeline.stageId,
        note: cleanedNote,
      },
    });

    revalidatePath("/dashboard/job-openings");
    revalidatePath(`/dashboard/job-openings/${jobId}`);
    revalidatePath("/dashboard/pipeline");
    return { success: true };
  } catch (error) {
    console.error("markJobTimelineOverdue Error:", error);
    return { success: false, error: "Gagal menyimpan status overdue ke database." };
  }
}

export async function publishJobOpening(id: string) {
  try {
    const auth = await requireStaffSession();
    if (!auth.authorized) return { success: false, error: auth.error };
    const job = await prisma.jobOpening.findUnique({
      where: { id },
      include: { site: true },
    });
    if (!job) return { success: false, error: "Lowongan tidak ditemukan" };
    if (job.status !== "DRAFT") return { success: false, error: "Hanya lowongan Draft yang bisa dipublish" };

    const existingHiredCount = await prisma.application.count({
      where: { jobId: id, status: "HIRED", deletedAt: null },
    });
    if (isJobQuotaFulfilled(existingHiredCount, job.jumlahPermintaan, job.headcountTarget)) {
      await prisma.jobOpening.update({
        where: { id },
        data: { status: "CLOSED", headcountFulfilled: existingHiredCount },
      });
      return {
        success: false,
        error: "Kebutuhan kandidat pada lowongan ini sudah terpenuhi sehingga lowongan harus berstatus CLOSED dan tidak dapat dibuka.",
      };
    }

    const stages = await prisma.masterPipelineStage.findMany({ orderBy: { orderIndex: 'asc' } });
    
    // Filter out skill test stage if not required by this job
    const isSkillStage = (s: any) => 
      s.id === "stage_4" || 
      (s.name || "").toLowerCase().includes("skill") || 
      (s.name || "").toLowerCase().includes("technical");

    const applicableStages = job.requiresSkillTest
      ? stages
      : stages.filter(s => !isSkillStage(s));

    // Determine which SLA to use
    let useSiteSla = false;
    if (job.site && job.site.useSpecificSla) {
      useSiteSla = true;
    }

    let siteSlas: any[] = [];
    if (useSiteSla) {
      siteSlas = await prisma.siteSla.findMany({ where: { siteId: job.siteId } });
    }

    const today = new Date();
    let currentStartDate = new Date(today);

    const DEFAULT_STAGE_SLA_DAYS: Record<string, number> = {
      stage_1: 3,
      stage_2: 5,
      stage_3: 7,
      stage_4: 5,
      stage_5: 5,
      stage_6: 3,
      stage_7: 5,
      stage_8: 30,
      stage_9: 3,
      stage_10: 1,
    };

    const timelineData = applicableStages.map((stage, idx) => {
      let slaDays = stage.slaDays;
      if (useSiteSla) {
        const specificSla = siteSlas.find(s => s.stageId === stage.id);
        if (specificSla && specificSla.slaDays > 0) {
          slaDays = specificSla.slaDays;
        }
      }

      if (!slaDays || slaDays <= 0) {
        slaDays = DEFAULT_STAGE_SLA_DAYS[stage.id] ?? 3;
      }

      const stageStartDate = new Date(currentStartDate);
      const deadlineDate = new Date(stageStartDate);
      deadlineDate.setDate(deadlineDate.getDate() + slaDays);
      currentStartDate = new Date(deadlineDate); // next stage starts when this one ends

      return {
        stageId: stage.id,
        status: idx === 0 ? "In Progress" : "Pending",
        startDate: stageStartDate,
        deadlineDate,
      };
    });

    const updatedJob = await prisma.jobOpening.update({
      where: { id },
      data: {
        status: "ACTIVE",
        publishedDate: today,
        timeline: {
          create: timelineData
        }
      },
      include: {
        timeline: {
          include: { stage: true },
          orderBy: { stage: { orderIndex: "asc" } }
        }
      }
    });

    revalidatePath("/dashboard/job-openings");
    revalidatePath(`/dashboard/job-openings/${id}`);
    return { success: true, data: updatedJob };
  } catch (error) {
    console.error("publishJobOpening Error:", error);
    return { success: false, error: "Gagal publish lowongan pekerjaan" };
  }
}

export async function closeJobOpening(id: string) {
  try {
    const auth = await requireStaffSession();
    if (!auth.authorized) return { success: false, error: auth.error };

    const job = await prisma.jobOpening.findUnique({ where: { id } });
    if (!job) return { success: false, error: "Lowongan tidak ditemukan" };

    const updated = await prisma.jobOpening.update({
      where: { id },
      data: { status: "CLOSED" },
    });

    await archiveActiveApplicationsForClosedJob(id, CLOSED_JOB_MANUAL_REASON);

    await recordAuditLog({
      actorId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "JOB_CLOSED",
      entityType: "JobOpening",
      entityId: id,
      metadata: {
        noRegistrasi: job.noRegistrasi,
        previousStatus: job.status,
      },
    });

    revalidatePath("/dashboard/job-openings");
    revalidatePath(`/dashboard/job-openings/${id}`);
    revalidatePath("/dashboard/pipeline");
    revalidatePath("/dashboard/talent-pool");
    revalidatePath("/jobs");
    revalidatePath("/candidate/jobs");
    revalidatePath("/candidate/history");
    revalidatePath("/candidate/past-applications");

    return { success: true, data: updated };
  } catch (error) {
    console.error("closeJobOpening Error:", error);
    return { success: false, error: "Gagal menutup lowongan pekerjaan" };
  }
}

export async function deleteJobOpening(id: string) {
  try {
    const auth = await requireStaffSession();
    if (!auth.authorized) return { success: false, error: auth.error };

    const job = await prisma.jobOpening.findUnique({
      where: { id },
      include: {
        _count: {
          select: { applications: true },
        },
      },
    });

    if (!job || job.deletedAt) {
      return { success: false, error: "Lowongan tidak ditemukan atau sudah dihapus." };
    }

    if (job.status !== "DRAFT" && job.status !== "CLOSED") {
      return {
        success: false,
        error: "Hanya lowongan berstatus DRAFT atau CLOSED yang dapat dihapus. Tutup lowongan terlebih dahulu jika ingin menghapusnya.",
      };
    }

    if (job._count.applications === 0) {
      await prisma.jobOpening.delete({ where: { id } });
    } else {
      await prisma.jobOpening.update({
        where: { id },
        data: { deletedAt: new Date() },
      });
    }

    await recordAuditLog({
      actorId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "JOB_DELETED",
      entityType: "JobOpening",
      entityId: id,
      metadata: {
        noRegistrasi: job.noRegistrasi,
        positionName: job.positionName,
        status: job.status,
        hardDeleted: job._count.applications === 0,
      },
    });

    revalidatePath("/dashboard/job-openings");
    revalidatePath(`/dashboard/job-openings/${id}`);
    revalidatePath("/dashboard/pipeline");
    revalidatePath("/dashboard/calendar");
    revalidatePath("/dashboard/executive");
    revalidatePath("/jobs");
    revalidatePath("/candidate/jobs");

    return { success: true };
  } catch (error) {
    console.error("deleteJobOpening Error:", error);
    return { success: false, error: "Gagal menghapus lowongan pekerjaan." };
  }
}

export async function getPublicJobs(search?: string, provinceId?: string, cityId?: string, departmentId?: string) {
  try {
    await syncFulfilledOpenJobs();

    const whereClause: any = {
      status: "ACTIVE",
      deletedAt: null,
    };

    if (search) {
      whereClause.OR = [
        { positionName: { contains: search, mode: "insensitive" } },
        { position: { name: { contains: search, mode: "insensitive" } } },
        { departmentName: { contains: search, mode: "insensitive" } },
        { department: { name: { contains: search, mode: "insensitive" } } },
        { city: { name: { contains: search, mode: "insensitive" } } },
        { province: { name: { contains: search, mode: "insensitive" } } },
        { site: { name: { contains: search, mode: "insensitive" } } }
      ];
    }

    if (provinceId) whereClause.provinceId = provinceId;
    if (cityId) whereClause.cityId = cityId;
    if (departmentId) whereClause.departmentId = departmentId;

    const data = await prisma.jobOpening.findMany({
      where: whereClause,
      include: {
        position: true,
        department: true,
        city: true,
        province: true,
        site: true,
        customer: true,
      },
      orderBy: { publishedDate: "desc" },
    });
    return { success: true, data };
  } catch (error) {
    console.error("getPublicJobs Error:", error);
    return { success: false, error: "Gagal mengambil data lowongan" };
  }
}

export async function getPublicJobById(idOrSlug: string) {
  try {
    const job = await prisma.jobOpening.findFirst({
      where: {
        OR: [
          { slug: idOrSlug },
          { id: idOrSlug },
        ],
        status: "ACTIVE",
        deletedAt: null,
      },
      include: {
        position: true,
        department: true,
        customer: true,
        city: true,
        province: true,
        site: true,
      },
    });
    if (!job) return { success: false, error: "Lowongan tidak ditemukan atau sudah ditutup" };

    const hiredCount = await prisma.application.count({
      where: { jobId: job.id, status: "HIRED", deletedAt: null },
    });
    if (isJobQuotaFulfilled(hiredCount, job.jumlahPermintaan, job.headcountTarget)) {
      await syncJobHeadcountAndStatus(job.id);
      return { success: false, error: "Lowongan ini sudah terpenuhi kebutuhannya dan telah ditutup" };
    }

    return { success: true, data: job };
  } catch (error) {
    console.error("getPublicJobById Error:", error);
    return { success: false, error: "Gagal mengambil data lowongan" };
  }
}

export async function publishJob(jobId: string, timelines: any[]) {
  try {
    const auth = await requireStaffSession();
    if (!auth.authorized) return { success: false, error: auth.error };
    const job = await prisma.jobOpening.update({
      where: { id: jobId },
      data: {
        status: "ACTIVE",
        publishedDate: new Date(),
      }
    });

    if (timelines && timelines.length > 0) {
      // Filter out skill test stage if job does not require it
      let filteredTimelines = timelines;
      if (!job.requiresSkillTest) {
        filteredTimelines = timelines.filter(
          (t: any) =>
            t.id !== "stage_4" &&
            !t.title?.toLowerCase().includes("skill") &&
            !t.title?.toLowerCase().includes("technical")
        );
      }

      // Clear existing timelines if any (to be safe)
      await prisma.jobTimeline.deleteMany({
        where: { jobId }
      });

      await prisma.jobTimeline.createMany({
        data: filteredTimelines.map(t => ({
          jobId,
          stageId: t.id,
          status: t.status,
          startDate: new Date(t.startDate),
          deadlineDate: new Date(t.deadlineDate),
        }))
      });
    }

    revalidatePath("/dashboard/job-openings");
    revalidatePath(`/dashboard/job-openings/${jobId}`);
    revalidatePath("/");
    revalidatePath("/jobs");
    revalidatePath("/candidate/jobs");
    return { success: true, data: job };
  } catch (error) {
    console.error("publishJob Error:", error);
    return { success: false, error: "Gagal mempublish job" };
  }
}

/**
 * Validasi ketat persyaratan form & berkas sebelum memindahkan kandidat ke tahap selanjutnya (Stage Gate Validation).
 */
export async function updateApplicationStage(appId: string, targetStageId: string, note?: string) {
  const auth = await requireStaffSession();
  if (!auth.authorized) {
    return { success: false, error: auth.error };
  }

  try {
    const app = await prisma.application.findUnique({
      where: { id: appId },
      include: { job: true }
    });

    if (!app) {
      return { success: false, error: "Application not found" };
    }

    // Backend Guard: Recruiter cannot advance or resurrect candidate whose application is already REJECTED (Archived)
    if (app.status === "REJECTED") {
      return {
        success: false,
        error: "Lamaran kandidat ini telah ditolak (Archived). Kandidat yang telah ditolak tidak dapat dipindahkan kembali ke pipeline rekrutmen aktif."
      };
    }

    // Backend Guard: Non-hired candidate on a CLOSED job cannot be advanced; archive automatically
    if (isApplicationLockedByClosedJob(app.status, app.job?.status)) {
      const hiredCount = await prisma.application.count({
        where: { jobId: app.jobId, status: "HIRED", deletedAt: null },
      });
      const fulfilled = isJobQuotaFulfilled(
        hiredCount,
        app.job?.jumlahPermintaan,
        app.job?.headcountTarget
      );
      await archiveActiveApplicationsForClosedJob(
        app.jobId,
        fulfilled ? CLOSED_JOB_QUOTA_FULFILLED_REASON : CLOSED_JOB_MANUAL_REASON
      );
      return {
        success: false,
        error:
          "Lowongan untuk kandidat ini telah ditutup. Kandidat non-hired otomatis masuk ke Archived Candidates dan tidak dapat dilanjutkan ke tahap berikutnya.",
      };
    }

    // Stage Gate Validation: Enforce sequential progression and mandatory forms & proofs before advancing
    const masterStages = await prisma.masterPipelineStage.findMany({
      orderBy: { orderIndex: "asc" }
    });
    const activeStagesForJob = masterStages.filter((s) => {
      if (app.job?.requiresSkillTest === false) {
        const isSkillStage =
          s.id === "stage_4" ||
          (s.name || "").toLowerCase().includes("skill") ||
          (s.name || "").toLowerCase().includes("technical");
        return !isSkillStage;
      }
      return true;
    });

    const currentStageIdNormalized = app.currentStageId || "stage_1";
    const currentStageObj = masterStages.find((s) => s.id === currentStageIdNormalized);
    const targetStageObj = masterStages.find((s) => s.id === targetStageId);

    const currentActiveIdx = activeStagesForJob.findIndex((s) => s.id === currentStageIdNormalized);
    const allowedNextStageId =
      currentActiveIdx !== -1
        ? activeStagesForJob[currentActiveIdx + 1]?.id ?? "Hired"
        : null;

    const currentOrder = currentStageObj?.orderIndex ?? 1;
    const targetOrder =
      targetStageId === "Hired"
        ? 999
        : targetStageId === "Rejected"
        ? -1
        : (targetStageObj?.orderIndex ?? currentOrder + 1);

    const gateValidation = validateStageGateTransition(
      currentStageIdNormalized,
      targetStageId,
      currentOrder,
      targetOrder,
      app.stageData,
      {
        requiresSkillTest: app.job?.requiresSkillTest ?? true,
        requiresBnsp: Boolean(app.job?.requiresBnsp),
        allowedNextStageId,
      }
    );

    if (!gateValidation.valid) {
      return {
        success: false,
        error: gateValidation.error || "Validasi tahap rekrutmen belum terpenuhi."
      };
    }

    let targetStageName = targetStageId;
    if (targetStageId !== "Rejected" && targetStageId !== "Hired") {
      const stage = await prisma.masterPipelineStage.findUnique({
        where: { id: targetStageId }
      });
      targetStageName = stage?.name || targetStageId;
    }

    let newStatus: ApplicationStatus = app.status;
    let newCurrentStageId: string | null = targetStageId;

    if (targetStageId === "Rejected") {
      newStatus = "REJECTED";
      newCurrentStageId = app.currentStageId;
    } else if (targetStageId === "Hired") {
      newStatus = "HIRED";
      newCurrentStageId = null;
    } else if (
      targetStageId === "stage_10" ||
      (targetStageName && targetStageName.toLowerCase().includes("pkwt"))
    ) {
      // Hired indicator is formed when candidate reaches PKWT stage
      newStatus = "HIRED";
      newCurrentStageId = targetStageId;
    } else {
      newStatus = "ACTIVE";
      newCurrentStageId = targetStageId;
    }

    const updatedApp = await prisma.application.update({
      where: { id: appId },
      data: {
        currentStageId: newCurrentStageId,
        status: newStatus,
        history: {
          create: {
            stageId: targetStageId === "Rejected" || targetStageId === "Hired" ? undefined : targetStageId,
            stageName: targetStageId === "Rejected" ? "Rejected" : targetStageId === "Hired" ? "Hired" : targetStageName,
            note: note || `Moved to ${targetStageName}`,
          }
        }
      }
    });

    // Update live headcount fulfilled, on-site count, and auto-close job if quota is fulfilled
    try {
      await syncJobHeadcountAndStatus(app.jobId, auth.user);
    } catch (e) {
      console.warn("Headcount sync warning:", e);
    }

    revalidatePath(`/dashboard/pipeline`);
    revalidatePath(`/dashboard/job-openings`);
    revalidatePath(`/dashboard/job-openings/${app.jobId}`);
    revalidatePath(`/candidate/jobs`);
    revalidatePath(`/candidate/history`);
    revalidatePath(`/candidate/past-applications`);

    await recordAuditLog({
      actorId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "STAGE_MOVED",
      entityType: "Application",
      entityId: appId,
      metadata: {
        jobId: app.jobId,
        targetStageId,
        targetStageName,
        newStatus,
        note: note || null,
      },
    });

    return { success: true, data: updatedApp };
  } catch (error) {
    console.error("updateApplicationStage Error:", error);
    return { success: false, error: "Gagal memindahkan kandidat" };
  }
}

/**
 * Sinkronisasi data stage kandidat ke tabel relasional formal & enkripsi data PDP (Fase 2)
 */
async function syncStageDataToRelational(appId: string, stageData: any) {
  if (!stageData || typeof stageData !== "object") return;
  const sd = typeof stageData === "string" ? JSON.parse(stageData) : stageData;

  try {
    // 1. HR Interview
    if (sd.hrInterview) {
      const hr = sd.hrInterview;
      const conductedDate = hr.date ? new Date(hr.date) : null;
      let result: AssessmentResult = AssessmentResult.PENDING;
      if (hr.result === "Lulus") result = AssessmentResult.PASSED;
      else if (hr.result === "Gagal") result = AssessmentResult.FAILED;

      const existing = await prisma.applicationAssessment.findFirst({
        where: { applicationId: appId, stageType: AssessmentStage.HR_INTERVIEW },
      });
      if (existing) {
        await prisma.applicationAssessment.update({
          where: { id: existing.id },
          data: {
            conductedDate: conductedDate && !isNaN(conductedDate.getTime()) ? conductedDate : undefined,
            result,
            feedback: hr.feedback || null,
            metadata: hr,
          },
        });
      } else {
        await prisma.applicationAssessment.create({
          data: {
            applicationId: appId,
            stageType: AssessmentStage.HR_INTERVIEW,
            conductedDate: conductedDate && !isNaN(conductedDate.getTime()) ? conductedDate : null,
            result,
            feedback: hr.feedback || null,
            metadata: hr,
          },
        });
      }
    }

    // 2. User Interview
    if (sd.userInterview) {
      const ui = sd.userInterview;
      const conductedDate = ui.date ? new Date(ui.date) : null;
      let result: AssessmentResult = AssessmentResult.PENDING;
      if (ui.result === "Lulus") result = AssessmentResult.PASSED;
      else if (ui.result === "Gagal") result = AssessmentResult.FAILED;

      const existing = await prisma.applicationAssessment.findFirst({
        where: { applicationId: appId, stageType: AssessmentStage.USER_INTERVIEW },
      });
      if (existing) {
        await prisma.applicationAssessment.update({
          where: { id: existing.id },
          data: {
            conductedDate: conductedDate && !isNaN(conductedDate.getTime()) ? conductedDate : undefined,
            result,
            feedback: ui.feedback || null,
            metadata: ui,
          },
        });
      } else {
        await prisma.applicationAssessment.create({
          data: {
            applicationId: appId,
            stageType: AssessmentStage.USER_INTERVIEW,
            conductedDate: conductedDate && !isNaN(conductedDate.getTime()) ? conductedDate : null,
            result,
            feedback: ui.feedback || null,
            metadata: ui,
          },
        });
      }
    }

    // 3. Psikotes
    if (sd.psikotes) {
      const psi = sd.psikotes;
      const conductedDate = psi.date ? new Date(psi.date) : null;
      let result: AssessmentResult = AssessmentResult.CONSIDERED;
      if (psi.result?.includes("Disarankan")) result = AssessmentResult.RECOMMENDED;
      else if (psi.result?.includes("Tidak")) result = AssessmentResult.NOT_RECOMMENDED;

      const existing = await prisma.applicationAssessment.findFirst({
        where: { applicationId: appId, stageType: AssessmentStage.PSIKOTES },
      });
      if (existing) {
        await prisma.applicationAssessment.update({
          where: { id: existing.id },
          data: {
            conductedDate: conductedDate && !isNaN(conductedDate.getTime()) ? conductedDate : undefined,
            result,
            metadata: psi,
          },
        });
      } else {
        await prisma.applicationAssessment.create({
          data: {
            applicationId: appId,
            stageType: AssessmentStage.PSIKOTES,
            conductedDate: conductedDate && !isNaN(conductedDate.getTime()) ? conductedDate : null,
            result,
            metadata: psi,
          },
        });
      }
    }

    // 4. Test Skill
    if (sd.testSkill) {
      const ts = sd.testSkill;
      const conductedDate = ts.date ? new Date(ts.date) : null;
      const existing = await prisma.applicationAssessment.findFirst({
        where: { applicationId: appId, stageType: AssessmentStage.SKILL_TEST },
      });
      if (existing) {
        await prisma.applicationAssessment.update({
          where: { id: existing.id },
          data: {
            conductedDate: conductedDate && !isNaN(conductedDate.getTime()) ? conductedDate : undefined,
            attachmentUrl: ts.resultFile || null,
            metadata: ts,
          },
        });
      } else {
        await prisma.applicationAssessment.create({
          data: {
            applicationId: appId,
            stageType: AssessmentStage.SKILL_TEST,
            conductedDate: conductedDate && !isNaN(conductedDate.getTime()) ? conductedDate : null,
            attachmentUrl: ts.resultFile || null,
            metadata: ts,
          },
        });
      }
    }

    // 5. BNSP Validation
    if (sd.bnspValidation) {
      const bnsp = sd.bnspValidation;
      const existing = await prisma.applicationAssessment.findFirst({
        where: { applicationId: appId, stageType: AssessmentStage.BNSP_VALIDATION },
      });
      const result = bnsp.isApproved ? AssessmentResult.PASSED : AssessmentResult.PENDING;
      if (existing) {
        await prisma.applicationAssessment.update({
          where: { id: existing.id },
          data: { result, metadata: bnsp },
        });
      } else {
        await prisma.applicationAssessment.create({
          data: { applicationId: appId, stageType: AssessmentStage.BNSP_VALIDATION, result, metadata: bnsp },
        });
      }
    }

    // 6. Medical Check-Up (MCU) with AES-256-GCM encryption (UU PDP Pasal 4)
    if (sd.mcu) {
      const mcu = sd.mcu;
      let fitnessStatus: McuFitnessStatus = McuFitnessStatus.PENDING;
      const raw = (mcu.resultStatus || "").toUpperCase();
      if (raw.includes("FIT TO WORK") || (raw.includes("FIT") && !raw.includes("UNFIT"))) {
        fitnessStatus = raw.includes("RESTRICTION") ? McuFitnessStatus.FIT_WITH_RESTRICTION : McuFitnessStatus.FIT;
      } else if (raw.includes("TEMPORARY")) {
        fitnessStatus = McuFitnessStatus.TEMPORARY_UNFIT;
      } else if (raw.includes("UNFIT")) {
        fitnessStatus = McuFitnessStatus.UNFIT;
      }

      const completedDate = mcu.date ? new Date(mcu.date) : null;
      const notesToEncrypt = mcu.doctorNotes || mcu.resultStatus || "";
      const doctorNotesEncrypted = notesToEncrypt ? encryptField(notesToEncrypt) : null;

      await prisma.medicalCheckUp.upsert({
        where: { applicationId: appId },
        create: {
          applicationId: appId,
          fitnessStatus,
          clinicName: mcu.clinicName || null,
          completedDate: completedDate && !isNaN(completedDate.getTime()) ? completedDate : null,
          packageMcu: mcu.package || "Standar Tambang",
          doctorNotesEncrypted,
          candidateProofUrl: mcu.candidateProof?.file?.url || mcu.candidateProof?.file?.objectKey || null,
        },
        update: {
          fitnessStatus,
          clinicName: mcu.clinicName || undefined,
          completedDate: completedDate && !isNaN(completedDate.getTime()) ? completedDate : undefined,
          doctorNotesEncrypted: doctorNotesEncrypted || undefined,
          candidateProofUrl: mcu.candidateProof?.file?.url || mcu.candidateProof?.file?.objectKey || undefined,
        },
      });
    }

    // 7. Offering Letter Record
    if (sd.offeringLetter) {
      const ol = sd.offeringLetter;
      let status: OfferingLetterStatus = OfferingLetterStatus.DRAFT;
      const candStatus = ol.candidateResponse?.status;
      if (candStatus === "ACCEPTED") status = OfferingLetterStatus.ACCEPTED;
      else if (candStatus === "DECLINED") status = OfferingLetterStatus.DECLINED;
      else if (candStatus === "REJECTED_FINAL") status = OfferingLetterStatus.REJECTED_FINAL;
      else if (ol.file || ol.date) status = OfferingLetterStatus.SENT;

      const issuedDate = ol.date ? new Date(ol.date) : null;
      const signedAt = ol.candidateResponse?.signedAt ? new Date(ol.candidateResponse.signedAt) : null;

      await prisma.offeringLetterRecord.upsert({
        where: { applicationId: appId },
        create: {
          applicationId: appId,
          status,
          issuedDate: issuedDate && !isNaN(issuedDate.getTime()) ? issuedDate : null,
          signedAt: signedAt && !isNaN(signedAt.getTime()) ? signedAt : null,
          documentUrl: typeof ol.file === "string" ? ol.file : (ol.file?.base64 || ol.file?.url || null),
          documentKey: typeof ol.file === "object" ? (ol.file?.objectKey || null) : null,
          signedDocumentUrl: ol.candidateResponse?.signedFile?.url || ol.candidateResponse?.signedFile?.base64 || null,
          signedDocumentKey: ol.candidateResponse?.signedFile?.objectKey || null,
          candidateNote: ol.candidateResponse?.note || null,
          baseSalaryEncrypted: ol.salary ? encryptField(String(ol.salary)) : null,
          siteAllowanceEncrypted: ol.siteAllowance ? encryptField(String(ol.siteAllowance)) : null,
        },
        update: {
          status,
          issuedDate: issuedDate && !isNaN(issuedDate.getTime()) ? issuedDate : undefined,
          signedAt: signedAt && !isNaN(signedAt.getTime()) ? signedAt : undefined,
          documentUrl: typeof ol.file === "string" ? ol.file : (ol.file?.base64 || ol.file?.url || undefined),
          documentKey: typeof ol.file === "object" ? (ol.file?.objectKey || undefined) : undefined,
          signedDocumentUrl: ol.candidateResponse?.signedFile?.url || ol.candidateResponse?.signedFile?.base64 || undefined,
          signedDocumentKey: ol.candidateResponse?.signedFile?.objectKey || undefined,
          candidateNote: ol.candidateResponse?.note || undefined,
        },
      });
    }

    // 8. BAST & Contract Mobilization
    if (sd.bast) {
      const b = sd.bast;
      const start = b.start ? new Date(b.start) : null;
      const end = b.end ? new Date(b.end) : null;

      await prisma.contractMobilization.upsert({
        where: { applicationId: appId },
        create: {
          applicationId: appId,
          nrp: b.nrp || null,
          bastStatus: b.status || null,
          bastValidationLink: b.link || null,
          pkwtStartDate: start && !isNaN(start.getTime()) ? start : null,
          pkwtEndDate: end && !isNaN(end.getTime()) ? end : null,
          mobilizationStatus: MobilizationStatus.ARRIVED_ON_SITE,
        },
        update: {
          nrp: b.nrp || undefined,
          bastStatus: b.status || undefined,
          bastValidationLink: b.link || undefined,
          pkwtStartDate: start && !isNaN(start.getTime()) ? start : undefined,
          pkwtEndDate: end && !isNaN(end.getTime()) ? end : undefined,
        },
      });
    }
  } catch (error) {
    console.error("syncStageDataToRelational Error:", error);
  }
}

export async function updateApplicationStageData(appId: string, stageData: any) {
  const auth = await requireStaffSession();
  if (!auth.authorized) {
    return { success: false, error: auth.error };
  }

  try {
    const existingApp = await prisma.application.findUnique({
      where: { id: appId },
      select: {
        id: true,
        jobId: true,
        status: true,
        job: {
          select: {
            status: true,
            jumlahPermintaan: true,
            headcountTarget: true,
          },
        },
      },
    });

    if (!existingApp) {
      return { success: false, error: "Lamaran kandidat tidak ditemukan." };
    }

    if (isApplicationLockedByClosedJob(existingApp.status, existingApp.job?.status)) {
      if (existingApp.status === "ACTIVE" && existingApp.job?.status === "CLOSED") {
        const hiredCount = await prisma.application.count({
          where: { jobId: existingApp.jobId, status: "HIRED", deletedAt: null },
        });
        const fulfilled = isJobQuotaFulfilled(
          hiredCount,
          existingApp.job.jumlahPermintaan,
          existingApp.job.headcountTarget
        );
        await archiveActiveApplicationsForClosedJob(
          existingApp.jobId,
          fulfilled ? CLOSED_JOB_QUOTA_FULFILLED_REASON : CLOSED_JOB_MANUAL_REASON
        );
      }
      return {
        success: false,
        error:
          "Lamaran ini berstatus Terarsip / lowongan telah ditutup. Dokumen dan data tahapan tidak dapat ditambahkan atau diubah.",
      };
    }

    const updatedApp = await prisma.application.update({
      where: { id: appId },
      data: {
        stageData
      }
    });

    // Sinkronisasi data stage ke model relasional ternormalisasi (Fase 2)
    await syncStageDataToRelational(appId, stageData);

    revalidatePath(`/dashboard/pipeline`);
    revalidatePath(`/dashboard/job-openings/${updatedApp.jobId}`);

    return { success: true, data: updatedApp };
  } catch (error) {
    console.error("updateApplicationStageData Error:", error);
    return { success: false, error: "Gagal menyimpan data stage kandidat" };
  }
}

export async function getApplicationForVerify(jobId: string, candidateProfileId: string) {
  try {
    const auth = await requireStaffSession();
    if (!auth.authorized) return { success: false, error: auth.error };
    const app = await prisma.application.findFirst({
      where: {
        jobId,
        candidateProfileId,
      },
      include: {
        job: {
          include: {
            timeline: {
              include: {
                stage: true
              },
              orderBy: {
                stage: { orderIndex: "asc" }
              }
            },
            position: true
          }
        },
        candidateProfile: {
          include: {
            documents: true,
            user: true,
          }
        },
        history: true
      }
    });

    if (!app) return { success: false, error: "Application not found" };

    // Jika lowongan sudah CLOSED namun kandidat masih ACTIVE (data lama sebelum auto-archive),
    // arsipkan otomatis dengan alasan yang sesuai agar langsung tampil sebagai Archived.
    let finalApp = app;
    if (app.status === "ACTIVE" && app.job?.status === "CLOSED") {
      const hiredCount = await prisma.application.count({
        where: { jobId: app.jobId, status: "HIRED", deletedAt: null },
      });
      const fulfilled = isJobQuotaFulfilled(
        hiredCount,
        app.job.jumlahPermintaan,
        app.job.headcountTarget
      );
      await archiveActiveApplicationsForClosedJob(
        app.jobId,
        fulfilled ? CLOSED_JOB_QUOTA_FULFILLED_REASON : CLOSED_JOB_MANUAL_REASON
      );
      const refreshed = await prisma.application.findUnique({
        where: { id: app.id },
        include: {
          job: {
            include: {
              timeline: {
                include: { stage: true },
                orderBy: { stage: { orderIndex: "asc" } },
              },
              position: true,
            },
          },
          candidateProfile: {
            include: { documents: true, user: true },
          },
          history: true,
        },
      });
      if (refreshed) {
        finalApp = refreshed;
      }
    }

    // Dekripsi data PII kandidat (UU PDP) untuk tampilan recruiter
    if (finalApp.candidateProfile) {
      if (finalApp.candidateProfile.nik) {
        finalApp.candidateProfile.nik = decryptField(finalApp.candidateProfile.nik);
      }
      if (finalApp.candidateProfile.kk) {
        finalApp.candidateProfile.kk = decryptField(finalApp.candidateProfile.kk);
      }
    }

    if (finalApp.job?.requiresSkillTest === false && Array.isArray(finalApp.job.timeline)) {
      finalApp = {
        ...finalApp,
        job: {
          ...finalApp.job,
          timeline: finalApp.job.timeline.filter(
            (t) =>
              t.stageId !== "stage_4" &&
              !(t.stage?.name || "").toLowerCase().includes("skill") &&
              !(t.stage?.name || "").toLowerCase().includes("technical"),
          ),
        },
      };
    }

    return { success: true, data: finalApp };
  } catch (error) {
    console.error("getApplicationForVerify Error:", error);
    return { success: false, error: "Failed to fetch application" };
  }
}

export async function applyToJob(jobId: string) {
  const session = await getServerSession(authOptions);
  if (!session || !session.user || !(session.user as any).id) {
    return { success: false, error: "Unauthorized" };
  }

  try {
    const profile = await prisma.candidateProfile.findUnique({
      where: { userId: (session.user as any).id },
      include: { applications: true, documents: true }
    });

    if (!profile) {
      return { success: false, error: "Profil tidak ditemukan. Harap lengkapi profil Anda." };
    }

    if (!profile.isProfileCompleted) {
      return { success: false, error: "Harap lengkapi profil dan dokumen Anda sebelum melamar." };
    }

    if (profile.isBlacklisted) {
      return {
        success: false,
        error: "Akun Anda saat ini masuk dalam daftar blacklist sehingga tidak dapat melamar lowongan pekerjaan.",
      };
    }

    // Pastikan semua lowongan yang kuotanya sudah terpenuhi langsung ditutup (CLOSED)
    // agar kandidat yang belum diterima pada lowongan tersebut dapat melamar lowongan lain.
    await syncFulfilledOpenJobs();

    const rawCandidateNik = profile.nik?.trim();
    const candidateNik = decryptField(rawCandidateNik) || "";
    if (!candidateNik) {
      return {
        success: false,
        error: "Nomor Induk Kependudukan (NIK) belum terdaftar pada profil Anda. Harap lengkapi NIK Anda pada menu profil terlebih dahulu."
      };
    }
    const candidateNikHash = hashField(candidateNik);

    // Aturan Seleksi Perusahaan: 1 kandidat hanya boleh memiliki 1 lamaran aktif pada lowongan yang masih terbuka
    // (lamaran REJECTED, WITHDRAWN, dihapus, atau pada lowongan CLOSED/kuota terpenuhi TIDAK memblokir)
    const nikMatchConditions = [
      ...(candidateNikHash ? [{ nikHash: candidateNikHash }] : []),
      ...(rawCandidateNik ? [{ nik: rawCandidateNik }] : []),
      { nik: candidateNik },
    ];

    const existingActiveApp = await prisma.application.findFirst({
      where: {
        deletedAt: null,
        AND: [
          {
            OR: [
              { candidateProfileId: profile.id },
              { candidateProfile: { OR: nikMatchConditions } },
            ],
          },
          {
            OR: [
              {
                status: "ACTIVE",
                job: {
                  status: { in: ["ACTIVE", "OVERDUE"] },
                  deletedAt: null,
                },
              },
              {
                status: "HIRED",
                job: {
                  deletedAt: null,
                },
              },
            ],
          },
        ],
      },
      include: {
        job: {
          include: {
            position: true,
          },
        },
      },
    });

    if (existingActiveApp) {
      const activeJobTitle =
        existingActiveApp.job?.positionName ||
        existingActiveApp.job?.position?.name ||
        "Lowongan Pekerjaan";
      const activeJobRef = existingActiveApp.job?.noRegistrasi || "-";

      return {
        success: false,
        error:
          existingActiveApp.status === "HIRED"
            ? `Anda saat ini berstatus diterima (Hired) untuk posisi "${activeJobTitle}" (No. Registrasi: ${activeJobRef}), sehingga tidak dapat melamar ke lowongan lain.`
            : `Sesuai aturan rekrutmen perusahaan, setiap kandidat hanya dapat melamar pada 1 lowongan pekerjaan yang sedang aktif. Anda saat ini masih terdaftar dalam proses seleksi aktif untuk posisi "${activeJobTitle}" (No. Registrasi: ${activeJobRef}).`,
      };
    }

    // Check if already applied to this specific job
    const alreadyAppliedThisJob = await prisma.application.findFirst({
      where: {
        jobId,
        deletedAt: null,
        candidateProfile: {
          OR: nikMatchConditions,
        },
      },
    });

    if (alreadyAppliedThisJob) {
      return { success: false, error: "Anda sudah pernah melamar ke lowongan ini sebelumnya." };
    }

    // Check if job is still active & quota not fulfilled
    const job = await prisma.jobOpening.findUnique({ where: { id: jobId } });
    if (!job || job.status !== "ACTIVE") {
      return { success: false, error: "Lowongan sudah tidak aktif atau ditutup." };
    }

    const currentHiredCount = await prisma.application.count({
      where: { jobId, status: "HIRED", deletedAt: null },
    });
    if (isJobQuotaFulfilled(currentHiredCount, job.jumlahPermintaan, job.headcountTarget)) {
      await syncJobHeadcountAndStatus(jobId);
      return { success: false, error: "Kebutuhan kandidat untuk lowongan ini sudah terpenuhi dan lowongan telah ditutup." };
    }

    // Check Education Qualification requirement
    const eduCheck = isCandidateEducationEligible(
      job.allowedEducations,
      profile.latestEducation,
    );
    if (!eduCheck.eligible) {
      const allowedLabel = formatAllowedEducations(eduCheck.allowedList);
      const candidateEduLabel = eduCheck.normalizedCandidateEducation
        ? `Pendidikan terakhir Anda saat ini adalah ${eduCheck.normalizedCandidateEducation}.`
        : "Anda belum melengkapi data Pendidikan Terakhir pada menu My Profile.";
      return {
        success: false,
        error: `Kualifikasi pendidikan tidak sesuai. Lowongan ini hanya menerima lulusan: ${allowedLabel}. ${candidateEduLabel}`,
      };
    }

    // Check BNSP requirement
    if (job.requiresBnsp) {
      const hasBnsp = profile.documents?.some(doc => {
        const type = (doc.documentType || "").toLowerCase();
        const hasValidFile = Boolean(doc.fileUrl || doc.objectKey);
        return (type.includes("bnsp") || type.includes("sertifikat")) && hasValidFile;
      });
      if (!hasBnsp) {
        return {
          success: false,
          error: "Lowongan ini mewajibkan sertifikasi kompetensi BNSP resmi. Proses pelamaran digagalkan karena Anda belum mengunggah sertifikat BNSP di menu My Profile."
        };
      }
    }

    // Get the first stage (Screening/Administration)
    const firstStage = await prisma.masterPipelineStage.findFirst({
      orderBy: { orderIndex: "asc" }
    });

    // Create the application
    await prisma.application.create({
      data: {
        jobId,
        candidateProfileId: profile.id,
        currentStageId: firstStage?.id,
        status: "ACTIVE",
        history: {
          create: {
            stageId: firstStage?.id,
            stageName: firstStage?.name || "Administration",
            note: "Application Submitted"
          }
        }
      }
    });

    revalidatePath("/candidate/jobs");
    revalidatePath("/candidate/history");
    return { success: true };
  } catch (error: any) {
    console.error("applyToJob Error:", error);
    return { success: false, error: "Gagal mengirim lamaran. Silakan coba lagi." };
  }
}

export async function blacklistCandidate(candidateProfileId: string, note: string) {
  const auth = await requireStaffSession();
  if (!auth.authorized) {
    return { success: false, error: auth.error };
  }

  try {
    const updatedProfile = await prisma.candidateProfile.update({
      where: { id: candidateProfileId },
      data: {
        isBlacklisted: true,
        blacklistReason: note,
        blacklistedAt: new Date(),
      }
    });

    revalidatePath(`/dashboard/blacklist`);
    revalidatePath(`/dashboard/pipeline`);
    revalidatePath(`/dashboard/archived-candidates`);

    await recordAuditLog({
      actorId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "CANDIDATE_BLACKLISTED",
      entityType: "CandidateProfile",
      entityId: candidateProfileId,
      metadata: {
        reason: note,
      },
    });

    return { success: true, data: updatedProfile };
  } catch (error) {
    console.error("blacklistCandidate Error:", error);
    return { success: false, error: "Gagal mem-blacklist kandidat" };
  }
}

export async function getBlacklistedCandidates() {
  try {
    const auth = await requireStaffSession();
    if (!auth.authorized) return { success: false, error: auth.error };
    const profiles = await prisma.candidateProfile.findMany({
      where: { isBlacklisted: true },
      include: {
        user: true,
        documents: true,
        applications: {
          orderBy: { applicationDate: "desc" },
          take: 1,
          include: {
            job: {
              include: {
                position: true
              }
            },
            currentStage: true,
            history: {
              orderBy: { date: "desc" }
            }
          }
        }
      },
      orderBy: { blacklistedAt: "desc" }
    });

    const mapped = profiles.map(p => {
      const photoDoc = p.documents?.find(d => {
        const dt = (d.documentType || "").toLowerCase();
        return dt === "photo" || dt === "pas foto" || dt.includes("photo") || dt.includes("pas foto");
      });

      const photoUrl = photoDoc?.objectKey
        ? `/api/file?key=${encodeURIComponent(photoDoc.objectKey)}`
        : photoDoc?.fileUrl || p.user?.image || null;

      const lastApp = p.applications?.[0];
      const lastJobApplied = lastApp?.job?.positionName || lastApp?.job?.position?.name || "-";
      const lastStage = lastApp?.currentStage?.name || lastApp?.history?.find(h => h.stageName !== "Rejected")?.stageName || lastApp?.history?.[0]?.stageName || "-";

      return {
        id: p.id,
        fullName: p.user?.name || "Unknown",
        nik: decryptField(p.nik) || "-",
        email: p.user?.email || "-",
        phone: p.whatsapp || "-",
        lastJobApplied,
        lastStage,
        blacklistedDate: p.blacklistedAt ? p.blacklistedAt.toISOString() : p.updatedAt.toISOString(),
        blacklistNote: p.blacklistReason || "Tidak ada catatan.",
        filePhoto: photoUrl ? { base64: photoUrl } : null
      };
    });

    return { success: true, data: mapped };
  } catch (error: any) {
    console.error("getBlacklistedCandidates Error:", error);
    return { success: false, error: "Gagal mengambil data blacklist" };
  }
}

export async function getInterviewsDashboardData() {
  try {
    const auth = await requireStaffSession();
    if (!auth.authorized) return { success: false, error: auth.error };
    const stages = await prisma.masterPipelineStage.findMany({
      orderBy: { orderIndex: "asc" }
    });

    const interviewStages = stages.filter(s =>
      s.name.toLowerCase().includes("interview") || s.id === "stage_2" || s.id === "stage_5"
    );
    const interviewStageIds = interviewStages.map(s => s.id);

    const [applications, customers] = await Promise.all([
      prisma.application.findMany({
        where: {
          status: "ACTIVE",
          currentStageId: {
            in: interviewStageIds
          }
        },
        include: {
          job: {
            include: {
              customer: true,
              site: true,
              position: true,
              timeline: {
                include: { stage: true },
                orderBy: { stage: { orderIndex: "asc" } }
              }
            }
          },
          candidateProfile: {
            include: {
              user: true,
              documents: true
            }
          },
          currentStage: true,
          interviews: {
            orderBy: { scheduledAt: "desc" }
          }
        },
        orderBy: {
          applicationDate: "desc"
        }
      }),
      prisma.masterCustomer.findMany({
        orderBy: { name: "asc" }
      })
    ]);

    const positionsSet = new Set<string>();
    const interviewList = applications.map(app => {
      const job = app.job;
      const jobPosition = job.positionName || job.position?.name || "General";
      if (jobPosition) positionsSet.add(jobPosition);

      const customerName = job.customer?.name || "-";
      const siteName = job.site?.name || "-";
      const candidateName = app.candidateProfile.user?.name || "Unknown";
      const stageTitle = app.currentStage?.name || "Interview";

      const timelineStage = job.timeline?.find(t => t.stageId === app.currentStageId);
      const deadlineDate = timelineStage ? timelineStage.deadlineDate.toISOString() : app.applicationDate.toISOString();

      const deadline = new Date(deadlineDate);
      const now = new Date();
      const diffTime = deadline.getTime() - now.getTime();
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

      let slaStatus = "On Track";
      if (diffDays < 0) slaStatus = "Overdue";
      else if (diffDays <= 2) slaStatus = "Reminder";

      const sd = app.stageData ? (typeof app.stageData === "string" ? JSON.parse(app.stageData) : app.stageData) : {};
      const scheduledDate = sd.hrInterview?.date || sd.userInterview?.date || (app.interviews?.[0]?.scheduledAt ? app.interviews[0].scheduledAt.toISOString() : null);

      const photoDoc = app.candidateProfile.documents?.find(d => {
        const dt = (d.documentType || "").toLowerCase();
        return dt === "photo" || dt === "pas foto" || dt.includes("photo") || dt.includes("pas foto");
      });
      const photoUrl = photoDoc?.objectKey
        ? `/api/file?key=${encodeURIComponent(photoDoc.objectKey)}`
        : photoDoc?.fileUrl || app.candidateProfile.user?.image || null;

      return {
        id: `${app.jobId}-${app.candidateProfileId}`,
        applicationId: app.id,
        jobId: app.jobId,
        candidateId: app.candidateProfileId,
        jobPosition,
        customerId: job.customerId,
        customerName,
        siteName,
        candidateName,
        stageTitle,
        scheduledDate,
        deadlineDate,
        slaStatus,
        diffDays,
        filePhoto: photoUrl ? { base64: photoUrl } : null
      };
    });

    interviewList.sort((a, b) => new Date(a.deadlineDate).getTime() - new Date(b.deadlineDate).getTime());

    return {
      success: true,
      data: {
        interviews: interviewList,
        customers: customers.map(c => ({ id: c.id, name: c.name })),
        allPositions: Array.from(positionsSet).sort()
      }
    };
  } catch (error: any) {
    console.error("getInterviewsDashboardData Error:", error);
    return { success: false, error: "Gagal mengambil jadwal interview dari database" };
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// PAGINATED SERVER ACTIONS FOR AUDIT IMPROVEMENTS
// ─────────────────────────────────────────────────────────────────────────────

function getLocalDayBounds(dateStr: string): { start: Date; end: Date } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec((dateStr || "").trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  return {
    start: new Date(year, month, day, 0, 0, 0, 0),
    end: new Date(year, month, day, 23, 59, 59, 999),
  };
}

export interface PaginatedTalentPoolParams {
  page?: number;
  limit?: number;
  search?: string;
  education?: string;
  noRegistrasi?: string;
  position?: string;
  noFormB1?: string;
}

export async function getPaginatedTalentPool({
  page = 1,
  limit = 10,
  search = "",
  education = "",
  noRegistrasi = "",
  position = "",
  noFormB1 = "",
}: PaginatedTalentPoolParams = {}) {
  try {
    const auth = await requireStaffSession();
    if (!auth.authorized) return { success: false, error: auth.error };

    const andConditions: any[] = [];

    if (education) {
      if (education === "SMA/SMK") {
        andConditions.push({
          OR: [
            { latestEducation: { contains: "SMA", mode: "insensitive" } },
            { latestEducation: { contains: "SMK", mode: "insensitive" } },
            { latestEducation: { contains: "SLTA", mode: "insensitive" } },
          ],
        });
      } else {
        andConditions.push({
          latestEducation: { contains: education, mode: "insensitive" },
        });
      }
    }

    const jobWhere: any = {};
    if (noRegistrasi && noRegistrasi.trim()) {
      jobWhere.noRegistrasi = noRegistrasi.trim();
    }
    if (noFormB1 && noFormB1.trim()) {
      jobWhere.noFormB1 = { contains: noFormB1.trim(), mode: "insensitive" };
    }
    if (position) {
      jobWhere.OR = [
        { positionName: position },
        { position: { name: position } },
      ];
    }
    if (Object.keys(jobWhere).length > 0) {
      andConditions.push({
        applications: {
          some: {
            job: jobWhere,
          },
        },
      });
    }

    if (search && search.trim()) {
      const q = search.trim();
      const blindHash = hashField(q);
      const searchConditions: any[] = [
        { nik: { contains: q, mode: "insensitive" } },
        { whatsapp: { contains: q, mode: "insensitive" } },
        { user: { name: { contains: q, mode: "insensitive" } } },
        { user: { email: { contains: q, mode: "insensitive" } } },
        {
          applications: {
            some: {
              job: {
                OR: [
                  { positionName: { contains: q, mode: "insensitive" } },
                  { position: { name: { contains: q, mode: "insensitive" } } },
                ]
              }
            }
          }
        }
      ];
      if (blindHash) {
        searchConditions.push({ nikHash: blindHash });
      }
      andConditions.push({ OR: searchConditions });
    }

    const where: any = andConditions.length > 0 ? { AND: andConditions } : {};

    const [totalItems, candidates, distinctJobs] = await Promise.all([
      prisma.candidateProfile.count({ where }),
      prisma.candidateProfile.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        include: {
          user: true,
          documents: true,
          applications: {
            orderBy: { applicationDate: "desc" },
            take: 1,
            include: {
              job: {
                include: {
                  position: true,
                }
              },
              currentStage: true,
              history: {
                orderBy: { date: "desc" },
                take: 1
              }
            }
          }
        },
        orderBy: { createdAt: "desc" }
      }),
      prisma.jobOpening.findMany({
        where: { deletedAt: null },
        select: {
          id: true,
          noRegistrasi: true,
          noFormB1: true,
          positionName: true,
          position: { select: { name: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    const formatted = candidates.map(c => {
      const photoDoc = c.documents?.find(d => {
        const dt = (d.documentType || "").toLowerCase();
        return dt === "photo" || dt === "pas foto" || dt.includes("photo") || dt.includes("pas foto");
      });
      const photoUrl = photoDoc?.objectKey 
        ? `/api/file?key=${encodeURIComponent(photoDoc.objectKey)}`
        : photoDoc?.fileUrl || c.user?.image || null;

      const lastApp = c.applications?.[0];
      const lastJobApplied = lastApp?.job?.positionName || lastApp?.job?.position?.name || null;
      let lastStage = null;
      if (lastApp) {
        if (lastApp.status === "HIRED") {
          lastStage = "Hired";
        } else if (lastApp.status === "REJECTED") {
          lastStage = `Ditolak (${lastApp.currentStage?.name || "Seleksi"})`;
        } else {
          lastStage = lastApp.currentStage?.name || "Active Screening";
        }
      }

      const isComplete = Boolean(
        c.isProfileCompleted ||
        (c.user?.name &&
          (c.nik ? decryptField(c.nik) : "")?.replace(/\D/g, "").length === 16 &&
          c.whatsapp &&
          c.birthDate &&
          (c.domicileAddress || c.currentAddress) &&
          c.latestEducation)
      );

      return {
        ...c,
        nik: decryptField(c.nik) || c.nik,
        kk: decryptField(c.kk) || c.kk,
        fullName: c.user?.name || "Unknown",
        email: c.user?.email || "-",
        whatsapp: c.whatsapp || "-",
        city: c.domicileAddress || "-",
        lastJobApplied: lastJobApplied || "Belum Ada Lamaran",
        lastStage: lastStage || "Belum Melamar",
        hasApplied: !!lastApp,
        filePhoto: photoUrl ? { base64: photoUrl } : null,
        isProfileCompleted: isComplete,
      };
    });

    const totalPages = Math.max(1, Math.ceil(totalItems / limit));
    const allJobs = distinctJobs.map((j) => ({
      id: j.id,
      noRegistrasi: j.noRegistrasi,
      noFormB1: j.noFormB1 || "",
      positionName: j.positionName || j.position?.name || "",
    }));
    const allPositions = Array.from(
      new Set(allJobs.map((j) => j.positionName).filter(Boolean) as string[])
    ).sort();

    return {
      success: true,
      data: formatted,
      allJobs,
      allPositions,
      pagination: {
        totalItems,
        totalPages,
        currentPage: page,
        limit,
      }
    };
  } catch (error: any) {
    console.error("getPaginatedTalentPool Error:", error);
    return { success: false, error: "Gagal mengambil data talent pool" };
  }
}

export interface PaginatedArchivedCandidatesParams {
  page?: number;
  limit?: number;
  search?: string;
  noRegistrasi?: string;
  noFormB1?: string;
  position?: string;
  rejectedDate?: string;
}

export async function getPaginatedArchivedCandidates({
  page = 1,
  limit = 10,
  search = "",
  noRegistrasi = "",
  noFormB1 = "",
  position = "",
  rejectedDate = "",
}: PaginatedArchivedCandidatesParams = {}) {
  try {
    const auth = await requireStaffSession();
    if (!auth.authorized) return { success: false, error: auth.error };

    const where: any = {
      status: "REJECTED",
      candidateProfile: {
        isBlacklisted: false,
      }
    };

    const jobWhere: any = {};
    if (noRegistrasi && noRegistrasi.trim()) {
      jobWhere.noRegistrasi = noRegistrasi.trim();
    }
    if (noFormB1 && noFormB1.trim()) {
      jobWhere.noFormB1 = { contains: noFormB1.trim(), mode: "insensitive" };
    }
    if (position) {
      jobWhere.OR = [
        { positionName: position },
        { position: { name: position } }
      ];
    }
    if (Object.keys(jobWhere).length > 0) {
      where.job = jobWhere;
    }

    const rejectedBounds = rejectedDate ? getLocalDayBounds(rejectedDate) : null;
    if (rejectedBounds) {
      where.OR = [
        {
          history: {
            some: {
              OR: [{ stageId: "Rejected" }, { stageName: "Rejected" }],
              date: { gte: rejectedBounds.start, lte: rejectedBounds.end },
            },
          },
        },
        {
          AND: [
            {
              history: {
                none: {
                  OR: [{ stageId: "Rejected" }, { stageName: "Rejected" }],
                },
              },
            },
            {
              applicationDate: { gte: rejectedBounds.start, lte: rejectedBounds.end },
            },
          ],
        },
      ];
    }

    if (search && search.trim()) {
      const q = search.trim();
      const blindHash = hashField(q);
      const searchConditions: any[] = [
        { nik: { contains: q, mode: "insensitive" } },
        { whatsapp: { contains: q, mode: "insensitive" } },
        { user: { name: { contains: q, mode: "insensitive" } } },
        { user: { email: { contains: q, mode: "insensitive" } } },
      ];
      if (blindHash) {
        searchConditions.push({ nikHash: blindHash });
      }
      where.candidateProfile = {
        ...where.candidateProfile,
        OR: searchConditions,
      };
    }

    const [totalItems, applications, distinctJobs] = await Promise.all([
      prisma.application.count({ where }),
      prisma.application.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        include: {
          job: {
            include: {
              position: true,
            }
          },
          currentStage: true,
          candidateProfile: {
            include: {
              user: true,
              documents: true,
            }
          },
          history: {
            orderBy: { date: "desc" }
          }
        },
        orderBy: {
          applicationDate: "desc"
        }
      }),
      prisma.jobOpening.findMany({
        where: { deletedAt: null },
        select: {
          id: true,
          noRegistrasi: true,
          noFormB1: true,
          positionName: true,
          position: { select: { name: true } }
        },
        orderBy: { createdAt: "desc" }
      })
    ]);

    const totalPages = Math.max(1, Math.ceil(totalItems / limit));
    const allJobs = distinctJobs.map((j) => ({
      id: j.id,
      noRegistrasi: j.noRegistrasi,
      noFormB1: j.noFormB1 || "",
      positionName: j.positionName || j.position?.name || "",
    }));
    const allPositions = Array.from(
      new Set(allJobs.map((j) => j.positionName).filter(Boolean) as string[])
    ).sort();

    return {
      success: true,
      data: applications.map((app) => ({
        ...app,
        candidateProfile: normalizeCandidateProfile(app.candidateProfile),
      })),
      allPositions,
      allJobs,
      pagination: {
        totalItems,
        totalPages,
        currentPage: page,
        limit,
      }
    };
  } catch (error: any) {
    console.error("getPaginatedArchivedCandidates Error:", error);
    return { success: false, error: "Gagal mengambil data kandidat terarsip" };
  }
}

export interface PaginatedBlacklistParams {
  page?: number;
  limit?: number;
  search?: string;
  noRegistrasi?: string;
  position?: string;
  noFormB1?: string;
  blacklistDate?: string;
}

export async function getPaginatedBlacklistedCandidates({
  page = 1,
  limit = 10,
  search = "",
  noRegistrasi = "",
  position = "",
  noFormB1 = "",
  blacklistDate = "",
}: PaginatedBlacklistParams = {}) {
  try {
    const auth = await requireStaffSession();
    if (!auth.authorized) return { success: false, error: auth.error };

    const andConditions: any[] = [{ isBlacklisted: true }];

    const jobWhere: any = {};
    if (noRegistrasi && noRegistrasi.trim()) {
      jobWhere.noRegistrasi = noRegistrasi.trim();
    }
    if (noFormB1 && noFormB1.trim()) {
      jobWhere.noFormB1 = { contains: noFormB1.trim(), mode: "insensitive" };
    }
    if (position) {
      jobWhere.OR = [
        { positionName: position },
        { position: { name: position } },
      ];
    }
    if (Object.keys(jobWhere).length > 0) {
      andConditions.push({
        applications: {
          some: {
            job: jobWhere,
          },
        },
      });
    }

    const blacklistBounds = blacklistDate ? getLocalDayBounds(blacklistDate) : null;
    if (blacklistBounds) {
      andConditions.push({
        OR: [
          {
            blacklistedAt: {
              gte: blacklistBounds.start,
              lte: blacklistBounds.end,
            },
          },
          {
            AND: [
              { blacklistedAt: null },
              {
                updatedAt: {
                  gte: blacklistBounds.start,
                  lte: blacklistBounds.end,
                },
              },
            ],
          },
        ],
      });
    }

    if (search && search.trim()) {
      const q = search.trim();
      const blindHash = hashField(q);
      const searchConditions: any[] = [
        { nik: { contains: q, mode: "insensitive" } },
        { whatsapp: { contains: q, mode: "insensitive" } },
        { user: { name: { contains: q, mode: "insensitive" } } },
        { user: { email: { contains: q, mode: "insensitive" } } },
      ];
      if (blindHash) {
        searchConditions.push({ nikHash: blindHash });
      }
      andConditions.push({ OR: searchConditions });
    }

    const where: any = { AND: andConditions };

    const [totalItems, profiles, distinctJobs] = await Promise.all([
      prisma.candidateProfile.count({ where }),
      prisma.candidateProfile.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        include: {
          user: true,
          documents: true,
          applications: {
            orderBy: { applicationDate: "desc" },
            take: 1,
            include: {
              job: {
                include: { position: true }
              },
              currentStage: true,
              history: {
                orderBy: { date: "desc" },
                take: 1
              }
            }
          }
        },
        orderBy: { blacklistedAt: "desc" }
      }),
      prisma.jobOpening.findMany({
        where: { deletedAt: null },
        select: {
          id: true,
          noRegistrasi: true,
          noFormB1: true,
          positionName: true,
          position: { select: { name: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    const mapped = profiles.map(p => {
      const photoDoc = p.documents?.find(d => {
        const dt = (d.documentType || "").toLowerCase();
        return dt === "photo" || dt === "pas foto" || dt.includes("photo") || dt.includes("pas foto");
      });
      const photoUrl = photoDoc?.objectKey
        ? `/api/file?key=${encodeURIComponent(photoDoc.objectKey)}`
        : photoDoc?.fileUrl || p.user?.image || null;

      const lastApp = p.applications?.[0];
      const lastJobApplied = lastApp?.job?.positionName || lastApp?.job?.position?.name || "-";
      const lastStage = lastApp?.currentStage?.name || lastApp?.history?.[0]?.stageName || "-";

      return {
        id: p.id,
        fullName: p.user?.name || "Unknown",
        nik: decryptField(p.nik) || "-",
        email: p.user?.email || "-",
        phone: p.whatsapp || "-",
        lastJobApplied,
        lastStage,
        blacklistedDate: p.blacklistedAt ? p.blacklistedAt.toISOString() : p.updatedAt.toISOString(),
        blacklistNote: p.blacklistReason || "Tidak ada catatan.",
        filePhoto: photoUrl ? { base64: photoUrl } : null
      };
    });

    const totalPages = Math.max(1, Math.ceil(totalItems / limit));
    const allJobs = distinctJobs.map((j) => ({
      id: j.id,
      noRegistrasi: j.noRegistrasi,
      noFormB1: j.noFormB1 || "",
      positionName: j.positionName || j.position?.name || "",
    }));
    const allPositions = Array.from(
      new Set(allJobs.map((j) => j.positionName).filter(Boolean) as string[])
    ).sort();

    return {
      success: true,
      data: mapped,
      allJobs,
      allPositions,
      pagination: {
        totalItems,
        totalPages,
        currentPage: page,
        limit,
      }
    };
  } catch (error: any) {
    console.error("getPaginatedBlacklistedCandidates Error:", error);
    return { success: false, error: "Gagal mengambil data blacklist" };
  }
}

export interface PaginatedInterviewsParams {
  page?: number;
  limit?: number;
  search?: string;
  noRegistrasi?: string;
  position?: string;
  noFormB1?: string;
  customerId?: string;
  slaDeadlineDate?: string;
}

export async function getPaginatedInterviewsDashboardData({
  page = 1,
  limit = 10,
  search = "",
  noRegistrasi = "",
  position = "",
  noFormB1 = "",
  customerId = "",
  slaDeadlineDate = "",
}: PaginatedInterviewsParams = {}) {
  try {
    const auth = await requireStaffSession();
    if (!auth.authorized) return { success: false, error: auth.error };

    const stages = await prisma.masterPipelineStage.findMany({
      orderBy: { orderIndex: "asc" }
    });

    const interviewStages = stages.filter(s => 
      s.name.toLowerCase().includes("interview") || s.id === "stage_2" || s.id === "stage_5"
    );
    const interviewStageIds = interviewStages.map(s => s.id);

    const where: any = {
      status: "ACTIVE",
      currentStageId: {
        in: interviewStageIds
      }
    };

    const jobWhere: any = {};
    if (customerId) {
      jobWhere.customerId = customerId;
    }
    if (noRegistrasi && noRegistrasi.trim()) {
      jobWhere.noRegistrasi = noRegistrasi.trim();
    }
    if (noFormB1 && noFormB1.trim()) {
      jobWhere.noFormB1 = { contains: noFormB1.trim(), mode: "insensitive" };
    }
    if (position) {
      jobWhere.OR = [
        { positionName: position },
        { position: { name: position } }
      ];
    }
    if (Object.keys(jobWhere).length > 0) {
      where.job = jobWhere;
    }

    if (search && search.trim()) {
      const q = search.trim();
      const blindHash = hashField(q);
      const searchConditions: any[] = [
        { nik: { contains: q, mode: "insensitive" } },
        { user: { name: { contains: q, mode: "insensitive" } } },
      ];
      if (blindHash) {
        searchConditions.push({ nikHash: blindHash });
      }
      where.candidateProfile = {
        OR: searchConditions,
      };
    }

    const slaBounds = slaDeadlineDate ? getLocalDayBounds(slaDeadlineDate) : null;

    const [rawTotalItems, rawApplications, customers, jobsWithPositions] = await Promise.all([
      slaBounds ? Promise.resolve(0) : prisma.application.count({ where }),
      prisma.application.findMany({
        where,
        ...(slaBounds ? {} : { skip: (page - 1) * limit, take: limit }),
        include: {
          job: {
            include: {
              customer: true,
              site: true,
              position: true,
              timeline: {
                include: { stage: true },
                orderBy: { stage: { orderIndex: "asc" } }
              }
            }
          },
          candidateProfile: {
            include: {
              user: true,
              documents: true
            }
          },
          currentStage: true,
          interviews: {
            orderBy: { scheduledAt: "desc" }
          }
        },
        orderBy: {
          applicationDate: "desc"
        }
      }),
      prisma.masterCustomer.findMany({
        orderBy: { name: "asc" }
      }),
      prisma.jobOpening.findMany({
        where: { deletedAt: null },
        select: {
          id: true,
          noRegistrasi: true,
          noFormB1: true,
          positionName: true,
          position: { select: { name: true } }
        },
        orderBy: { createdAt: "desc" }
      })
    ]);

    let applications = rawApplications;
    let totalItems = rawTotalItems;
    if (slaBounds) {
      const matchedApps = rawApplications.filter((app) => {
        const timelineStage = app.job.timeline?.find((t) => t.stageId === app.currentStageId);
        const effectiveDeadline = timelineStage ? timelineStage.deadlineDate : app.applicationDate;
        return effectiveDeadline >= slaBounds.start && effectiveDeadline <= slaBounds.end;
      });
      totalItems = matchedApps.length;
      applications = matchedApps.slice((page - 1) * limit, page * limit);
    }

    const allJobs = jobsWithPositions.map((j) => ({
      id: j.id,
      noRegistrasi: j.noRegistrasi,
      noFormB1: j.noFormB1 || "",
      positionName: j.positionName || j.position?.name || "",
    }));
    const positionsSet = new Set<string>();
    allJobs.forEach((j) => {
      if (j.positionName) positionsSet.add(j.positionName);
    });

    const interviewList = applications.map(app => {
      const job = app.job;
      const jobPosition = job.positionName || job.position?.name || "General";
      const customerName = job.customer?.name || "-";
      const siteName = job.site?.name || "-";
      const candidateName = app.candidateProfile?.user?.name || "Unknown";
      const stageTitle = app.currentStage?.name || "Interview";

      const timelineStage = job.timeline?.find(t => t.stageId === app.currentStageId);
      const deadlineDate = timelineStage ? timelineStage.deadlineDate.toISOString() : app.applicationDate.toISOString();

      const deadline = new Date(deadlineDate);
      const now = new Date();
      const diffTime = deadline.getTime() - now.getTime();
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

      let slaStatus = "On Track";
      if (diffDays < 0) slaStatus = "Overdue";
      else if (diffDays <= 2) slaStatus = "Reminder";

      const sd = app.stageData ? (typeof app.stageData === "string" ? JSON.parse(app.stageData) : app.stageData) : {};
      const scheduledDate = sd.hrInterview?.date || sd.userInterview?.date || (app.interviews?.[0]?.scheduledAt ? app.interviews[0].scheduledAt.toISOString() : null);

      const photoDoc = app.candidateProfile?.documents?.find(d => {
        const dt = (d.documentType || "").toLowerCase();
        return dt === "photo" || dt === "pas foto" || dt.includes("photo") || dt.includes("pas foto");
      });
      const photoUrl = photoDoc?.objectKey 
        ? `/api/file?key=${encodeURIComponent(photoDoc.objectKey)}`
        : photoDoc?.fileUrl || app.candidateProfile?.user?.image || null;

      return {
        id: `${app.jobId}-${app.candidateProfileId}`,
        applicationId: app.id,
        jobId: app.jobId,
        candidateId: app.candidateProfileId,
        jobPosition,
        customerId: job.customerId,
        customerName,
        siteName,
        candidateName,
        stageTitle,
        scheduledDate,
        deadlineDate,
        slaStatus,
        diffDays,
        filePhoto: photoUrl ? { base64: photoUrl } : null
      };
    });

    const totalPages = Math.max(1, Math.ceil(totalItems / limit));

    return {
      success: true,
      data: {
        interviews: interviewList,
        customers: customers.map(c => ({ id: c.id, name: c.name, code: c.code })),
        allPositions: Array.from(positionsSet).sort(),
        allJobs,
        pagination: {
          totalItems,
          totalPages,
          currentPage: page,
          limit,
        }
      }
    };
  } catch (error: any) {
    console.error("getPaginatedInterviewsDashboardData Error:", error);
    return { success: false, error: "Gagal mengambil data interview dari database" };
  }
}

export interface PaginatedJobOpeningsParams {
  page?: number;
  limit?: number;
  search?: string;
  noRegistrasi?: string;
  noFormB1?: string;
  status?: string;
  customerId?: string;
  startDate?: string;
  endDate?: string;
}

export async function getPaginatedJobOpenings({
  page = 1,
  limit = 10,
  search = "",
  noRegistrasi = "",
  noFormB1 = "",
  status = "",
  customerId = "",
  startDate = "",
  endDate = "",
}: PaginatedJobOpeningsParams = {}) {
  try {
    const auth = await requireStaffSession();
    if (!auth.authorized) return { success: false, error: auth.error };

    await syncFulfilledOpenJobs();

    const where: any = { deletedAt: null };

    if (noRegistrasi && noRegistrasi.trim()) {
      where.noRegistrasi = noRegistrasi.trim();
    }

    if (noFormB1 && noFormB1.trim()) {
      where.noFormB1 = { contains: noFormB1.trim(), mode: "insensitive" };
    }

    if (status) {
      where.status = status.toUpperCase();
    }

    if (customerId) {
      where.customerId = customerId;
    }

    if (startDate || endDate) {
      where.tanggalMasuk = {};
      if (startDate) {
        const s = new Date(startDate);
        s.setHours(0, 0, 0, 0);
        where.tanggalMasuk.gte = s;
      }
      if (endDate) {
        const e = new Date(endDate);
        e.setHours(23, 59, 59, 999);
        where.tanggalMasuk.lte = e;
      }
    }

    if (search && search.trim()) {
      const q = search.trim();
      where.OR = [
        { noRegistrasi: { contains: q, mode: "insensitive" } },
        { positionName: { contains: q, mode: "insensitive" } },
        { departmentName: { contains: q, mode: "insensitive" } },
        { position: { name: { contains: q, mode: "insensitive" } } },
        { department: { name: { contains: q, mode: "insensitive" } } },
      ];
    }

    const [totalItems, jobs] = await Promise.all([
      prisma.jobOpening.count({ where }),
      prisma.jobOpening.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        include: {
          position: true,
          department: true,
          customer: true,
          city: true,
          province: true,
          site: true,
        },
        orderBy: { createdAt: "desc" },
      })
    ]);

    const totalPages = Math.max(1, Math.ceil(totalItems / limit));

    return {
      success: true,
      data: jobs,
      pagination: {
        totalItems,
        totalPages,
        currentPage: page,
        limit,
      }
    };
  } catch (error: any) {
    console.error("getPaginatedJobOpenings Error:", error);
    return { success: false, error: "Gagal mengambil data lowongan pekerjaan" };
  }
}

export interface PipelineFilterParams {
  search?: string;
  noRegistrasi?: string;
  position?: string;
  customerId?: string;
  noFormB1?: string;
  startDate?: string;
  endDate?: string;
}

export async function getFilteredPipelineData({
  search = "",
  noRegistrasi = "",
  position = "",
  customerId = "",
  noFormB1 = "",
  startDate = "",
  endDate = "",
}: PipelineFilterParams = {}) {
  try {
    const auth = await requireStaffSession();
    if (!auth.authorized) return { success: false, error: auth.error };

    const jobWhere: any = { status: { in: ["ACTIVE", "OVERDUE"] }, deletedAt: null };
    if (noRegistrasi && noRegistrasi.trim()) {
      jobWhere.noRegistrasi = noRegistrasi.trim();
    }
    if (customerId) jobWhere.customerId = customerId;
    if (noFormB1 && noFormB1.trim()) {
      jobWhere.noFormB1 = { contains: noFormB1.trim(), mode: "insensitive" };
    }
    if (position) {
      jobWhere.OR = [
        { positionName: { contains: position, mode: "insensitive" } },
        { position: { name: { contains: position, mode: "insensitive" } } }
      ];
    }
    if (startDate || endDate) {
      jobWhere.tanggalMasuk = {};
      if (startDate) {
        const s = new Date(startDate);
        s.setHours(0, 0, 0, 0);
        jobWhere.tanggalMasuk.gte = s;
      }
      if (endDate) {
        const e = new Date(endDate);
        e.setHours(23, 59, 59, 999);
        jobWhere.tanggalMasuk.lte = e;
      }
    }

    const allStages = await prisma.masterPipelineStage.findMany({
      orderBy: { orderIndex: "asc" }
    });

    const postMcuStageIds = Array.from(
      new Set([
        "stage_8",
        "stage_9",
        "stage_10",
        ...allStages
          .filter((s) => ["training", "induction", "pkwt"].some((n) => s.name.toLowerCase().includes(n)))
          .map((s) => s.id)
      ])
    );

    const appWhere: any = {
      deletedAt: null,
      OR: [
        { status: "ACTIVE" },
        { status: "HIRED", currentStageId: { in: postMcuStageIds } }
      ],
      job: jobWhere
    };

    if (search && search.trim()) {
      const q = search.trim();
      const blindHash = hashField(q);
      const searchConditions: any[] = [
        { nik: { contains: q, mode: "insensitive" } },
        { user: { name: { contains: q, mode: "insensitive" } } }
      ];
      if (blindHash) {
        searchConditions.push({ nikHash: blindHash });
      }
      appWhere.candidateProfile = {
        OR: searchConditions
      };
    }

    const [jobs, applications, customers] = await Promise.all([
      prisma.jobOpening.findMany({
        where: jobWhere,
        include: {
          timeline: {
            include: {
              stage: true,
            },
            orderBy: {
              stage: { orderIndex: "asc" },
            },
          },
          position: true
        }
      }),
      prisma.application.findMany({
        where: appWhere,
        include: {
          candidateProfile: {
            include: {
              user: true,
              documents: true
            }
          },
          job: {
            include: {
              position: true
            }
          }
        },
        orderBy: { applicationDate: "desc" }
      }),
      prisma.masterCustomer.findMany({
        orderBy: { name: "asc" }
      })
    ]);

    return {
      success: true,
      data: {
        jobs,
        applications: applications.map((app) => ({
          ...app,
          candidateProfile: normalizeCandidateProfile(app.candidateProfile),
        })),
        customers,
        stages: allStages
      }
    };
  } catch (error: any) {
    console.error("getFilteredPipelineData Error:", error);
    return { success: false, error: "Gagal mengambil data pipeline" };
  }
}

/**
 * ==============================================================================
 * FASE 3: BULK ACTIONS & RECRUITER EFFICIENCY
 * ==============================================================================
 */

/**
 * Memindahkan banyak aplikasi kandidat sekaligus ke stage tertentu (Bulk Advance Stage).
 */
export async function bulkAdvanceApplicationStage(
  appIds: string[],
  targetStageId: string,
  note?: string
) {
  const auth = await requireStaffSession();
  if (!auth.authorized) {
    return { success: false, error: auth.error };
  }

  if (!Array.isArray(appIds) || appIds.length === 0) {
    return { success: false, error: "Pilih minimal 1 kandidat untuk dipindahkan." };
  }

  try {
    const apps = await prisma.application.findMany({
      where: { id: { in: appIds }, deletedAt: null },
      include: { job: true },
    });

    if (apps.length === 0) {
      return { success: false, error: "Tidak ada aplikasi kandidat yang ditemukan." };
    }

    const masterStages = await prisma.masterPipelineStage.findMany({
      orderBy: { orderIndex: "asc" },
    });

    let targetStageName = targetStageId;
    if (targetStageId !== "Rejected" && targetStageId !== "Hired") {
      const stage = masterStages.find((s) => s.id === targetStageId);
      targetStageName = stage?.name || targetStageId;
    }

    let updatedCount = 0;
    const skippedErrors: string[] = [];
    const affectedJobIds = new Set<string>();

    for (const app of apps) {
      affectedJobIds.add(app.jobId);

      // Guard: Kandidat yang sudah ditolak (REJECTED/Archived) atau lowongannya sudah CLOSED (non-hired) tidak boleh dimajukan
      if (app.status === "REJECTED") {
        skippedErrors.push(`Kandidat ID ${app.id.slice(0, 8)}: Lamaran telah ditolak (Archived) dan tidak dapat dimajukan.`);
        continue;
      }
      if (isApplicationLockedByClosedJob(app.status, app.job?.status)) {
        skippedErrors.push(`Kandidat ID ${app.id.slice(0, 8)}: Lowongan telah ditutup sehingga kandidat non-hired tidak dapat dimajukan.`);
        continue;
      }

      const currentStageId = app.currentStageId || "stage_1";
      const activeStagesForJob = masterStages.filter((s) => {
        if (app.job?.requiresSkillTest === false) {
          const isSkillStage =
            s.id === "stage_4" ||
            (s.name || "").toLowerCase().includes("skill") ||
            (s.name || "").toLowerCase().includes("technical");
          return !isSkillStage;
        }
        return true;
      });

      const currentStageObj = masterStages.find((s) => s.id === currentStageId);
      const targetStageObj = masterStages.find((s) => s.id === targetStageId);
      const currentActiveIdx = activeStagesForJob.findIndex((s) => s.id === currentStageId);
      const allowedNextStageId =
        currentActiveIdx !== -1
          ? activeStagesForJob[currentActiveIdx + 1]?.id ?? "Hired"
          : null;

      const currentOrder = currentStageObj?.orderIndex ?? 1;
      const targetOrder =
        targetStageId === "Hired"
          ? 999
          : targetStageId === "Rejected"
          ? -1
          : (targetStageObj?.orderIndex ?? currentOrder + 1);

      const gateValidation = validateStageGateTransition(
        currentStageId,
        targetStageId,
        currentOrder,
        targetOrder,
        app.stageData,
        {
          requiresSkillTest: app.job?.requiresSkillTest ?? true,
          requiresBnsp: Boolean(app.job?.requiresBnsp),
          allowedNextStageId,
        }
      );

      if (!gateValidation.valid) {
        skippedErrors.push(
          `Kandidat ID ${app.id.slice(0, 8)}: ${gateValidation.error || "Validasi tahap rekrutmen belum terpenuhi."}`
        );
        continue;
      }

      let newStatus: ApplicationStatus = app.status;
      let newCurrentStageId: string | null = targetStageId;

      if (targetStageId === "Rejected") {
        newStatus = "REJECTED";
        newCurrentStageId = app.currentStageId;
      } else if (targetStageId === "Hired") {
        newStatus = "HIRED";
        newCurrentStageId = null;
      } else if (
        targetStageId === "stage_10" ||
        (targetStageName && targetStageName.toLowerCase().includes("pkwt"))
      ) {
        newStatus = "HIRED";
        newCurrentStageId = targetStageId;
      } else {
        newStatus = "ACTIVE";
        newCurrentStageId = targetStageId;
      }

      await prisma.application.update({
        where: { id: app.id },
        data: {
          currentStageId: newCurrentStageId,
          status: newStatus,
          history: {
            create: {
              stageId: targetStageId === "Rejected" || targetStageId === "Hired" ? undefined : targetStageId,
              stageName: targetStageId === "Rejected" ? "Rejected" : targetStageId === "Hired" ? "Hired" : targetStageName,
              note: note || `Lolos massal ke ${targetStageName}`,
            },
          },
        },
      });

      updatedCount++;
    }

    // Update headcount sync & auto-close pada job yang terdampak
    for (const jId of Array.from(affectedJobIds)) {
      try {
        await syncJobHeadcountAndStatus(jId, auth.user);
      } catch (e) {
        console.warn("Headcount sync warning for job", jId, e);
      }
    }

    revalidatePath("/dashboard/pipeline");
    for (const jId of Array.from(affectedJobIds)) {
      revalidatePath(`/dashboard/job-openings/${jId}`);
    }
    revalidatePath("/candidate/jobs");
    revalidatePath("/candidate/history");
    revalidatePath("/candidate/past-applications");

    await recordAuditLog({
      actorId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "BULK_STAGE_MOVED",
      entityType: "Application",
      metadata: {
        totalRequested: appIds.length,
        updatedCount,
        targetStageId,
        targetStageName,
        note: note || null,
        skippedCount: skippedErrors.length,
      },
    });

    return {
      success: true,
      data: {
        updatedCount,
        skippedCount: skippedErrors.length,
        errors: skippedErrors,
      },
    };
  } catch (error: any) {
    console.error("bulkAdvanceApplicationStage Error:", error);
    return { success: false, error: "Gagal memindahkan kandidat secara massal" };
  }
}

/**
 * Menolak banyak aplikasi kandidat sekaligus dengan alasan standar (Bulk Reject).
 */
export async function bulkRejectApplications(
  appIds: string[],
  rejectionReason: string
) {
  const auth = await requireStaffSession();
  if (!auth.authorized) {
    return { success: false, error: auth.error };
  }

  if (!Array.isArray(appIds) || appIds.length === 0) {
    return { success: false, error: "Pilih minimal 1 kandidat untuk ditolak." };
  }

  const reason = (rejectionReason || "").trim() || "Kualifikasi belum sesuai kebutuhan";

  try {
    const apps = await prisma.application.findMany({
      where: { id: { in: appIds }, deletedAt: null },
      select: { id: true, jobId: true, candidateProfileId: true },
    });

    if (apps.length === 0) {
      return { success: false, error: "Tidak ada aplikasi kandidat yang ditemukan." };
    }

    const affectedJobIds = new Set<string>();

    for (const app of apps) {
      affectedJobIds.add(app.jobId);
      await prisma.application.update({
        where: { id: app.id },
        data: {
          status: "REJECTED",
          history: {
            create: {
              stageName: "Rejected",
              note: `Ditolak massal: ${reason}`,
            },
          },
        },
      });
    }

    // Sync headcount & auto-close pada job terdampak
    for (const jId of Array.from(affectedJobIds)) {
      try {
        await syncJobHeadcountAndStatus(jId, auth.user);
      } catch (e) {
        console.warn("Headcount sync warning on reject:", e);
      }
    }

    revalidatePath("/dashboard/pipeline");
    for (const jId of Array.from(affectedJobIds)) {
      revalidatePath(`/dashboard/job-openings/${jId}`);
    }
    revalidatePath("/candidate/jobs");
    revalidatePath("/candidate/history");
    revalidatePath("/candidate/past-applications");

    await recordAuditLog({
      actorId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "BULK_REJECTED",
      entityType: "Application",
      metadata: {
        count: apps.length,
        reason,
        appIds,
      },
    });

    return { success: true, count: apps.length };
  } catch (error: any) {
    console.error("bulkRejectApplications Error:", error);
    return { success: false, error: "Gagal menolak kandidat secara massal" };
  }
}

/**
 * Menandai banyak profil kandidat sebagai Talent Pool (Bulk Add to Talent Pool).
 */
export async function bulkAddToTalentPool(candidateProfileIds: string[]) {
  const auth = await requireStaffSession();
  if (!auth.authorized) {
    return { success: false, error: auth.error };
  }

  if (!Array.isArray(candidateProfileIds) || candidateProfileIds.length === 0) {
    return { success: false, error: "Pilih minimal 1 kandidat." };
  }

  try {
    const res = await prisma.candidateProfile.updateMany({
      where: { id: { in: candidateProfileIds } },
      data: { isTalentPool: true },
    });

    revalidatePath("/dashboard/talent-pool");

    await recordAuditLog({
      actorId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "BULK_TALENT_POOL_ADDED",
      entityType: "CandidateProfile",
      metadata: {
        count: res.count,
        candidateProfileIds,
      },
    });

    return { success: true, count: res.count };
  } catch (error: any) {
    console.error("bulkAddToTalentPool Error:", error);
    return { success: false, error: "Gagal memindahkan kandidat ke Talent Pool" };
  }
}

/**
 * Menugaskan banyak kandidat dari Talent Pool ke lowongan kerja aktif (Bulk Assign to Job).
 */
export async function bulkAssignCandidatesToJob(
  candidateProfileIds: string[],
  targetJobId: string
) {
  const auth = await requireStaffSession();
  if (!auth.authorized) {
    return { success: false, error: auth.error };
  }

  if (!Array.isArray(candidateProfileIds) || candidateProfileIds.length === 0) {
    return { success: false, error: "Pilih minimal 1 kandidat." };
  }

  if (!targetJobId) {
    return { success: false, error: "Lowongan tujuan wajib dipilih." };
  }

  try {
    const job = await prisma.jobOpening.findUnique({
      where: { id: targetJobId },
    });
    if (!job) {
      return { success: false, error: "Lowongan tujuan tidak ditemukan." };
    }

    if (job.status === "CLOSED") {
      return {
        success: false,
        error: "Lowongan tujuan sudah ditutup (CLOSED) dan tidak dapat menerima kandidat baru.",
      };
    }

    const currentHiredCount = await prisma.application.count({
      where: { jobId: targetJobId, status: "HIRED", deletedAt: null },
    });
    if (isJobQuotaFulfilled(currentHiredCount, job.jumlahPermintaan, job.headcountTarget)) {
      await syncJobHeadcountAndStatus(targetJobId, auth.user);
      return {
        success: false,
        error: "Kebutuhan kandidat pada lowongan tujuan sudah terpenuhi sehingga lowongan telah ditutup (CLOSED) dan tidak dapat menerima kandidat baru.",
      };
    }

    // Guard: Kandidat yang datanya belum lengkap TIDAK BOLEH ditugaskan/diapply ke lowongan
    const candidateProfiles = await prisma.candidateProfile.findMany({
      where: { id: { in: candidateProfileIds } },
      include: { user: true },
    });

    const incompleteCandidates = candidateProfiles.filter((p) => {
      if (p.isProfileCompleted) return false;
      const cleanNik = (p.nik ? decryptField(p.nik) : "")?.replace(/\D/g, "") || "";
      const isComplete = Boolean(
        p.user?.name &&
        cleanNik.length === 16 &&
        p.whatsapp &&
        p.birthDate &&
        (p.domicileAddress || p.currentAddress) &&
        p.latestEducation
      );
      return !isComplete;
    });

    if (incompleteCandidates.length > 0) {
      const names = incompleteCandidates.map((p) => p.user?.name || "Kandidat").join(", ");
      return {
        success: false,
        error: `Kandidat "${names}" belum dapat ditugaskan ke lowongan karena data profil belum lengkap. Silakan lengkapi data profil kandidat (NIK 16 digit, Kontak WA, Tanggal Lahir, Domisili, dan Pendidikan) di menu Talent Pool terlebih dahulu.`,
      };
    }

    let assignedCount = 0;
    let skippedCount = 0;

    for (const profileId of candidateProfileIds) {
      const existingApp = await prisma.application.findFirst({
        where: {
          jobId: targetJobId,
          candidateProfileId: profileId,
          deletedAt: null,
        },
      });

      if (existingApp) {
        skippedCount++;
        continue;
      }

      await prisma.application.create({
        data: {
          jobId: targetJobId,
          candidateProfileId: profileId,
          currentStageId: "stage_1",
          status: "ACTIVE",
          stageData: {
            bnspValidation: {
              isApproved: false,
              notes: "Ditugaskan dari Talent Pool oleh recruiter — menunggu verifikasi CV Screening",
            },
          },
          history: {
            create: {
              stageId: "stage_1",
              stageName: "CV Screening",
              note: `Ditugaskan dari Talent Pool oleh ${auth.user.name || auth.user.email}`,
            },
          },
        },
      });

      assignedCount++;
    }

    revalidatePath("/dashboard/pipeline");
    revalidatePath(`/dashboard/job-openings/${targetJobId}`);
    revalidatePath("/dashboard/talent-pool");

    await recordAuditLog({
      actorId: auth.user.id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "BULK_ASSIGNED_TO_JOB",
      entityType: "JobOpening",
      entityId: targetJobId,
      metadata: {
        assignedCount,
        skippedCount,
        targetJobId,
      },
    });

    return { success: true, assignedCount, skippedCount };
  } catch (error: any) {
    console.error("bulkAssignCandidatesToJob Error:", error);
    return { success: false, error: "Gagal menugaskan kandidat ke lowongan." };
  }
}
