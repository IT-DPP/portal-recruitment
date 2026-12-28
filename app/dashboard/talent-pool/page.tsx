import React from "react";
import TalentPoolClient from "./TalentPoolClient";
import { getPaginatedTalentPool } from "@/app/actions/job";
import prisma from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function TalentPoolPage() {
  const [result, rawActiveJobs] = await Promise.all([
    getPaginatedTalentPool({ page: 1, limit: 10 }),
    prisma.jobOpening.findMany({
      where: { status: { in: ["ACTIVE", "OVERDUE"] }, deletedAt: null },
      select: {
        id: true,
        positionName: true,
        noRegistrasi: true,
        position: { select: { name: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const activeJobs = rawActiveJobs.map((j) => ({
    id: j.id,
    positionName: j.positionName || j.position?.name || "Posisi Umum",
    noRegistrasi: j.noRegistrasi,
  }));

  return (
    <TalentPoolClient
      initialCandidates={result.success ? result.data : []}
      initialJobs={result.success ? result.allJobs : []}
      initialPositions={result.success ? result.allPositions : []}
      initialPagination={
        result.success
          ? result.pagination
          : { totalItems: 0, totalPages: 1, currentPage: 1, limit: 10 }
      }
      activeJobs={activeJobs}
    />
  );
}
