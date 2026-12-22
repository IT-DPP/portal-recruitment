export const dynamic = "force-dynamic";

import React from "react";
import prisma from "@/lib/prisma";
import PipelineClient from "./PipelineClient";

import { ensureExtendedPipelineStages } from "@/app/actions/master-data";

export default async function PipelinePage() {
  try {
    await ensureExtendedPipelineStages();

    const allStages = await prisma.masterPipelineStage.findMany({
      orderBy: { orderIndex: 'asc' }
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

    const [jobs, applications, customers] = await Promise.all([
      prisma.jobOpening.findMany({
        where: { status: { in: ["ACTIVE", "OVERDUE"] }, deletedAt: null },
        include: {
          timeline: {
            include: {
              stage: true,
            },
            orderBy: {
              stage: { orderIndex: "asc" },
            },
          },
          position: true,
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.application.findMany({
        where: {
          deletedAt: null,
          job: {
            status: { in: ["ACTIVE", "OVERDUE"] },
            deletedAt: null,
          },
          OR: [
            { status: "ACTIVE" },
            { status: "HIRED", currentStageId: { in: postMcuStageIds } }
          ]
        },
        include: {
          candidateProfile: {
            include: {
              user: true,
              documents: true
            }
          },
          job: {
            include: {
              position: true,
            },
          },
        },
        orderBy: { applicationDate: "desc" },
      }),
      prisma.masterCustomer.findMany({
        orderBy: { name: "asc" },
      })
    ]);

    return (
      <PipelineClient
        initialJobs={jobs}
        initialApplications={applications}
        customers={customers}
        stages={allStages}
      />
    );
  } catch (err: any) {
    console.error("PipelinePage Server Component Error:", err);
    return (
      <PipelineClient
        initialJobs={[]}
        initialApplications={[]}
        customers={[]}
        stages={[]}
        errorMessage={`Gagal memuat data pipeline dari database: ${err?.message || String(err)}`}
      />
    );
  }
}
