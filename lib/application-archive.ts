import prisma from "@/lib/prisma";
import { revalidatePath } from "next/cache";

/**
 * Mengarsipkan (status -> REJECTED) seluruh lamaran non-hired yang masih ACTIVE
 * ketika lowongan ditutup (baik karena kuota terpenuhi maupun ditutup manual),
 * disertai catatan riwayat penolakan yang sesuai agar otomatis masuk ke Archived Candidates.
 *
 * Internal server-only helper (NOT exported from a "use server" module).
 */
export async function archiveActiveApplicationsForClosedJob(
  jobId: string,
  reason: string
): Promise<number> {
  const activeApps = await prisma.application.findMany({
    where: {
      jobId,
      status: "ACTIVE",
      deletedAt: null,
    },
    select: { id: true },
  });

  if (activeApps.length === 0) return 0;

  await prisma.$transaction(
    activeApps.map((app) =>
      prisma.application.update({
        where: { id: app.id },
        data: {
          status: "REJECTED",
          history: {
            create: {
              stageName: "Rejected",
              note: `Reason: ${reason}`,
            },
          },
        },
      })
    )
  );

  revalidatePath("/dashboard/archived-candidates");
  revalidatePath("/dashboard/pipeline");
  revalidatePath(`/dashboard/job-openings/${jobId}`);
  revalidatePath("/candidate/jobs");
  revalidatePath("/candidate/history");
  revalidatePath("/candidate/past-applications");

  return activeApps.length;
}
