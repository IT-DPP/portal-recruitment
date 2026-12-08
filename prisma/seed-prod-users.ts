import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

export const PROD_STAFF_USERS: {
  email: string;
  name: string;
  role: "ADMIN" | "RECRUITER";
}[] = [
  { email: "admin@dpp.co.id", name: "Super Admin", role: "ADMIN" },
  { email: "deo@dpp.co.id", name: "Deo", role: "RECRUITER" },
  { email: "indra@dpp.co.id", name: "Indra", role: "RECRUITER" },
  { email: "nisa@dpp.co.id", name: "Nisa", role: "RECRUITER" },
  { email: "hilmi@dpp.co.id", name: "Hilmi", role: "RECRUITER" },
];

const REQUIRED_PIPELINE_STAGES = [
  { id: "stage_1", name: "CV Screening", orderIndex: 1, slaDays: 3 },
  { id: "stage_2", name: "Interview HR", orderIndex: 2, slaDays: 5 },
  { id: "stage_3", name: "Psikotes", orderIndex: 3, slaDays: 7 },
  { id: "stage_4", name: "Technical Test", orderIndex: 4, slaDays: 5 },
  { id: "stage_5", name: "Interview User", orderIndex: 5, slaDays: 5 },
  { id: "stage_6", name: "Offering", orderIndex: 6, slaDays: 3 },
  { id: "stage_7", name: "MCU", orderIndex: 7, slaDays: 5 },
  { id: "stage_8", name: "Training", orderIndex: 8, slaDays: 0 },
  { id: "stage_9", name: "Induction", orderIndex: 9, slaDays: 0 },
  { id: "stage_10", name: "PKWT", orderIndex: 10, slaDays: 0 },
];

async function main() {
  const defaultPassword = (process.env.SEED_DEFAULT_PASSWORD || "").trim();
  const resetPasswords = process.argv.includes("--reset-passwords");

  if (!defaultPassword || defaultPassword.length < 8) {
    console.error(
      "[ERROR] Environment variable SEED_DEFAULT_PASSWORD wajib diisi (minimal 8 karakter)."
    );
    console.error(
      "Contoh: SEED_DEFAULT_PASSWORD='PasswordKuat!2026' npm run db:seed:prod-users"
    );
    process.exit(1);
  }

  console.log("[Seed Prod Users] Memulai seeding 5 akun staff production (@dpp.co.id)...");

  const hashedPassword = await bcrypt.hash(defaultPassword, 10);

  for (const staff of PROD_STAFF_USERS) {
    const user = await prisma.user.upsert({
      where: { email: staff.email },
      update: resetPasswords
        ? { name: staff.name, role: staff.role, password: hashedPassword }
        : {},
      create: {
        email: staff.email,
        name: staff.name,
        role: staff.role,
        password: hashedPassword,
      },
      select: { id: true, email: true, name: true, role: true },
    });
    console.log(
      `  ✔ ${String(user.role || "").padEnd(9)} | ${String(user.email || "").padEnd(18)} | ${user.name} (id: ${user.id})`
    );
  }

  // Pastikan 10 MasterPipelineStage wajib tersedia (idempoten, tidak mengubah data eksisting)
  for (const st of REQUIRED_PIPELINE_STAGES) {
    await prisma.masterPipelineStage.upsert({
      where: { id: st.id },
      update: {},
      create: st,
    });
  }

  console.log("[Seed Prod Users] Selesai.");
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    console.error("[Seed Prod Users] Error:", e);
    await prisma.$disconnect();
    process.exit(1);
  });
