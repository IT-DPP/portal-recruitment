import React from "react";
import prisma from "@/lib/prisma";
import { notFound } from "next/navigation";
import { normalizeCandidateProfile } from "@/lib/crypto";
import { isJobQuotaFulfilled } from "@/lib/job-fulfillment";
import JobDetailClient from "./JobDetailClient";

export const dynamic = "force-dynamic";

export default async function JobDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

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
      },
      applications: {
        include: {
          history: true,
          candidateProfile: {
            include: {
              user: true,
              documents: true
            }
          }
        }
      }
    },
  });

  if (!job || job.deletedAt) {
    notFound();
  }

  // Auto-close job if hired headcount already fulfills jumlahPermintaan
  const hiredCount = (job.applications || []).filter(
    (a) => a.status === "HIRED" && !a.deletedAt
  ).length;
  if (
    job.status !== "CLOSED" &&
    isJobQuotaFulfilled(hiredCount, job.jumlahPermintaan, job.headcountTarget)
  ) {
    await prisma.jobOpening.update({
      where: { id: job.id },
      data: {
        status: "CLOSED",
        headcountFulfilled: hiredCount,
      },
    });
    job.status = "CLOSED";
    job.headcountFulfilled = hiredCount;
  }

  const [sites, customers, provinces, cities, pipelineStages, siteSlas] = await Promise.all([
    prisma.masterSite.findMany({ orderBy: { name: "asc" } }),
    prisma.masterCustomer.findMany({ orderBy: { name: "asc" } }),
    prisma.masterProvince.findMany({ orderBy: { name: "asc" } }),
    prisma.masterCity.findMany({ orderBy: { name: "asc" } }),
    prisma.masterPipelineStage.findMany({ orderBy: { orderIndex: "asc" } }),
    prisma.siteSla.findMany({ where: { siteId: job.siteId } })
  ]);

  const enrichedJob = {
    ...job,
    applications: (job.applications || []).map((app) => ({
      ...app,
      candidateProfile: normalizeCandidateProfile(app.candidateProfile),
    })),
  };

  return (
    <JobDetailClient
      initialJob={enrichedJob}
      sites={sites}
      customers={customers}
      provinces={provinces}
      cities={cities}
      pipelineStages={pipelineStages}
      siteSlas={siteSlas}
    />
  );
}
