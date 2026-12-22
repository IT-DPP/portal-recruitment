export const dynamic = "force-dynamic";
import React from "react";
import prisma from "@/lib/prisma";
import JobCreateClient from "./JobCreateClient";
import { computeNextRegistrationSequence } from "@/lib/job-registration";

export default async function CreateJobPage() {
  const [customers, provinces, cities, sites, positions, departments, existingRegRows] = await Promise.all([
    prisma.masterCustomer.findMany({ orderBy: { name: 'asc' } }),
    prisma.masterProvince.findMany({ orderBy: { name: 'asc' } }),
    prisma.masterCity.findMany({ orderBy: { name: 'asc' } }),
    prisma.masterSite.findMany({
      include: {
        customer: true,
        province: true,
        city: true,
      },
      orderBy: { name: 'asc' }
    }),
    prisma.masterPosition.findMany({ orderBy: { name: 'asc' } }),
    prisma.masterDepartment.findMany({ orderBy: { name: 'asc' } }),
    prisma.jobOpening.findMany({
      where: {
        OR: [
          { noRegistrasi: { startsWith: "D1/", mode: "insensitive" } },
          { noRegistrasi: { startsWith: "D0/", mode: "insensitive" } },
        ],
      },
      select: { noRegistrasi: true },
    }),
  ]);

  const existingRegs = existingRegRows.map((r) => r.noRegistrasi);
  const initialNextSequences = {
    D1: computeNextRegistrationSequence(existingRegs, "D1"),
    D0: computeNextRegistrationSequence(existingRegs, "D0"),
  };

  return (
    <JobCreateClient
      customers={customers}
      provinces={provinces}
      cities={cities}
      sites={sites}
      positions={positions}
      departments={departments}
      initialNextSequences={initialNextSequences}
    />
  );
}
