import React from "react";
import prisma from "@/lib/prisma";
import JobClient from "./JobClient";
import { getPaginatedJobOpenings } from "@/app/actions/job";

export const dynamic = "force-dynamic";

export default async function JobOpeningsPage() {
  const [jobResult, customers, allRegistrationJobs] = await Promise.all([
    getPaginatedJobOpenings({ page: 1, limit: 10 }),
    prisma.masterCustomer.findMany({
      orderBy: { name: "asc" },
    }),
    prisma.jobOpening.findMany({
      where: { deletedAt: null },
      select: {
        noRegistrasi: true,
        noFormB1: true,
        positionName: true,
        position: { select: { name: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const registrationOptions = allRegistrationJobs
    .filter((j) => Boolean(j.noRegistrasi))
    .map((j) => ({
      noRegistrasi: j.noRegistrasi,
      positionName: j.positionName || j.position?.name || "",
    }));

  const noFormB1Options = allRegistrationJobs
    .filter((j) => Boolean(j.noFormB1 && j.noFormB1.trim()))
    .map((j) => ({
      noFormB1: j.noFormB1!.trim(),
      noRegistrasi: j.noRegistrasi,
      positionName: j.positionName || j.position?.name || "",
    }));

  return (
    <JobClient
      initialData={jobResult.success ? jobResult.data : []}
      initialPagination={
        jobResult.success
          ? jobResult.pagination
          : { totalItems: 0, totalPages: 1, currentPage: 1, limit: 10 }
      }
      customers={customers}
      registrationOptions={registrationOptions}
      noFormB1Options={noFormB1Options}
    />
  );
}
