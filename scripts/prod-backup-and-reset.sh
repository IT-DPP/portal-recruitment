#!/usr/bin/env bash
# ==============================================================================
# Production Backup, Transactional Data Cleansing (v1 Pilot Launch), & Admin Seed
# ==============================================================================
# Urutan eksekusi:
#   1. Backup full database PostgreSQL (format .dump & .sql.gz) + verifikasi integritas.
#   2. Hapus HANYA data transaksi & user (Master Data 100% dipertahankan, tanpa CASCADE).
#   3. Seed 1 akun Admin (akses penuh recruiter + manajemen user):
#        - admin@dpp.co.id  (ADMIN)
#   4. Pastikan 10 MasterPipelineStage wajib tersedia & verifikasi akhir jumlah data.
#
# Pemakaian di VM Production:
#   chmod +x scripts/prod-backup-and-reset.sh
#   ./scripts/prod-backup-and-reset.sh                 # Backup + Konfirmasi + Reset + Seed
#   ./scripts/prod-backup-and-reset.sh --backup-only   # Hanya Backup tanpa Reset
# ==============================================================================

set -euo pipefail

BACKUP_ONLY=false
AUTO_YES=false

for arg in "$@"; do
  case "$arg" in
    --backup-only) BACKUP_ONLY=true ;;
    --yes) AUTO_YES=true ;;
    -h|--help)
      sed -n '2,21p' "$0"
      exit 0
      ;;
    *)
      echo "[ERROR] Argumen tidak dikenal: $arg"
      exit 1
      ;;
  esac
done

# ── Load .env jika ada ───────────────────────────────────────────────────────
if [ -f ".env" ]; then
  while IFS='=' read -r raw_key raw_val; do
    key="$(echo "$raw_key" | tr -d '\r' | xargs)"
    [[ -z "$key" || "$key" == \#* ]] && continue
    val="$(echo "${raw_val:-}" | tr -d '\r')"
    val="${val%\"}"
    val="${val#\"}"
    val="${val%\'}"
    val="${val#\'}"
    if [ -z "${!key+x}" ]; then
      export "$key=$val"
    fi
  done < ".env"
fi

PROJECT_NAME="${COMPOSE_PROJECT_NAME:-recruitment_portal}"
DB_CONTAINER="${DB_CONTAINER:-${PROJECT_NAME}_db}"
APP_CONTAINER="${APP_CONTAINER:-${PROJECT_NAME}_app}"
PG_USER="${POSTGRES_USER:-postgres}"
PG_DB="${POSTGRES_DB:-recruitment_db}"
BACKUP_DIR="${BACKUP_DIR:-./backups}"
TIMESTAMP="$(date +%Y%m%d_%H%M%S)"
DUMP_FILE="${BACKUP_DIR}/prod_${PG_DB}_${TIMESTAMP}.dump"
SQL_GZ_FILE="${BACKUP_DIR}/prod_${PG_DB}_${TIMESTAMP}.sql.gz"

echo "=================================================================="
echo "  RECRUITMENT PORTAL — PROD BACKUP, RESET (OPSI A) & SEED USERS"
echo "=================================================================="
echo "  DB Container  : ${DB_CONTAINER}"
echo "  App Container : ${APP_CONTAINER}"
echo "  Database      : ${PG_DB} (user: ${PG_USER})"
echo "  Backup Dir    : ${BACKUP_DIR}"
echo "=================================================================="

# ── Validasi container berjalan ──────────────────────────────────────────────
if ! docker ps --format '{{.Names}}' | grep -qx "$DB_CONTAINER"; then
  echo "[ERROR] Container DB '${DB_CONTAINER}' tidak sedang berjalan!"
  echo "Container aktif:"
  docker ps --format '  - {{.Names}} ({{.Status}})'
  exit 1
fi

# ── STEP 1: BACKUP WAJIB SEBELUM PERUBAHAN APAPUN ────────────────────────────
mkdir -p "$BACKUP_DIR"
echo ""
echo "[1/4] Membuat full backup database production..."

docker exec "$DB_CONTAINER" pg_dump -U "$PG_USER" -d "$PG_DB" -Fc > "$DUMP_FILE"
docker exec "$DB_CONTAINER" pg_dump -U "$PG_USER" -d "$PG_DB" --clean --if-exists | gzip -9 > "$SQL_GZ_FILE"

# Verifikasi file backup valid dan tidak kosong
DUMP_SIZE="$(wc -c < "$DUMP_FILE" | xargs)"
SQL_GZ_SIZE="$(wc -c < "$SQL_GZ_FILE" | xargs)"

if [ "$DUMP_SIZE" -lt 1024 ] || [ "$SQL_GZ_SIZE" -lt 512 ]; then
  echo "[ERROR] File backup terlalu kecil atau kosong! Proses dibatalkan."
  echo "  $DUMP_FILE   = ${DUMP_SIZE} bytes"
  echo "  $SQL_GZ_FILE = ${SQL_GZ_SIZE} bytes"
  exit 1
fi

if ! gzip -t "$SQL_GZ_FILE"; then
  echo "[ERROR] Integritas file gzip backup gagal! Proses dibatalkan."
  exit 1
fi

echo "  ✔ Backup custom format : ${DUMP_FILE} ($(numfmt --to=iec-i --suffix=B "$DUMP_SIZE" 2>/dev/null || echo "${DUMP_SIZE} bytes"))"
echo "  ✔ Backup SQL gzip      : ${SQL_GZ_FILE} ($(numfmt --to=iec-i --suffix=B "$SQL_GZ_SIZE" 2>/dev/null || echo "${SQL_GZ_SIZE} bytes"))"
echo "  ℹ Cara restore jika perlu rollback:"
echo "    gunzip -c ${SQL_GZ_FILE} | docker exec -i ${DB_CONTAINER} psql -U ${PG_USER} -d ${PG_DB}"

if [ "$BACKUP_ONLY" = true ]; then
  echo ""
  echo "[DONE] Mode --backup-only selesai. Tidak ada data yang diubah."
  exit 0
fi

# ── Validasi App container untuk bcrypt/Prisma seed ──────────────────────────
if ! docker ps --format '{{.Names}}' | grep -qx "$APP_CONTAINER"; then
  echo "[ERROR] Container App '${APP_CONTAINER}' tidak sedang berjalan! Dibutuhkan untuk seeding user."
  exit 1
fi

# ── Tampilkan ringkasan data sebelum reset ───────────────────────────────────
echo ""
echo "[Info] Jumlah data SAAT INI sebelum reset:"
docker exec "$DB_CONTAINER" psql -U "$PG_USER" -d "$PG_DB" -c '
  SELECT '\''[CLEAR] User'\'' AS kategori, COUNT(*) FROM "User"
  UNION ALL SELECT '\''[CLEAR] CandidateProfile'\'', COUNT(*) FROM "CandidateProfile"
  UNION ALL SELECT '\''[CLEAR] JobOpening'\'', COUNT(*) FROM "JobOpening"
  UNION ALL SELECT '\''[CLEAR] Application'\'', COUNT(*) FROM "Application"
  UNION ALL SELECT '\''[CLEAR] AuditLog'\'', COUNT(*) FROM "AuditLog"
  UNION ALL SELECT '\''[KEEP ] MasterPipelineStage'\'', COUNT(*) FROM "MasterPipelineStage"
  UNION ALL SELECT '\''[KEEP ] MasterProvince'\'', COUNT(*) FROM "MasterProvince"
  UNION ALL SELECT '\''[KEEP ] MasterCity'\'', COUNT(*) FROM "MasterCity"
  UNION ALL SELECT '\''[KEEP ] MasterCustomer'\'', COUNT(*) FROM "MasterCustomer"
  UNION ALL SELECT '\''[KEEP ] MasterSite'\'', COUNT(*) FROM "MasterSite"
  UNION ALL SELECT '\''[KEEP ] MasterPosition'\'', COUNT(*) FROM "MasterPosition"
  UNION ALL SELECT '\''[KEEP ] MasterDepartment'\'', COUNT(*) FROM "MasterDepartment"
  UNION ALL SELECT '\''[KEEP ] MasterClinic'\'', COUNT(*) FROM "MasterClinic"
  UNION ALL SELECT '\''[KEEP ] MasterInstitute'\'', COUNT(*) FROM "MasterInstitute";
'

# ── Konfirmasi eksplisit ─────────────────────────────────────────────────────
if [ "$AUTO_YES" = false ]; then
  echo ""
  echo "PERINGATAN: Langkah berikutnya akan MENGHAPUS seluruh data transaksi & user"
  echo "(JobOpening, Application, Candidate, Interview, MCU, Offering, PKWT, AuditLog, User)"
  echo "dan mempertahankan seluruh Master Data (Opsi A)."
  read -r -p "Ketik 'RESET PROD DATA' untuk melanjutkan: " CONFIRM
  if [ "$CONFIRM" != "RESET PROD DATA" ]; then
    echo "[BATAL] Konfirmasi tidak cocok. Backup tetap tersimpan aman di ${BACKUP_DIR}."
    exit 1
  fi
fi

# ── Siapkan password awal untuk 1 akun Admin (admin@dpp.co.id) ───────────────
if [ -z "${SEED_DEFAULT_PASSWORD:-}" ]; then
  echo ""
  read -rs -p "Masukkan password awal untuk admin@dpp.co.id (min 8 karakter): " PASS1
  echo ""
  if [ "${#PASS1}" -lt 8 ]; then
    echo "[ERROR] Password minimal 8 karakter. Proses dibatalkan (belum ada data dihapus)."
    exit 1
  fi
  read -rs -p "Ulangi password awal: " PASS2
  echo ""
  if [ "$PASS1" != "$PASS2" ]; then
    echo "[ERROR] Konfirmasi password tidak cocok. Proses dibatalkan (belum ada data dihapus)."
    exit 1
  fi
  SEED_DEFAULT_PASSWORD="$PASS1"
fi

# ── STEP 2: CLEAR DATA TRANSAKSI & USER (OPSI A — TANPA CASCADE) ─────────────
echo ""
echo "[2/4] Menghapus data transaksi & user (Master Data dipertahankan)..."

docker exec -i "$DB_CONTAINER" psql -v ON_ERROR_STOP=1 -U "$PG_USER" -d "$PG_DB" <<'SQL'
BEGIN;
TRUNCATE TABLE
  "ContractMobilization",
  "OfferingLetterRecord",
  "MedicalCheckUp",
  "ApplicationAssessment",
  "Interview",
  "ApplicationHistory",
  "Application",
  "JobTimeline",
  "JobOpening",
  "CandidateDocument",
  "CandidateProfile",
  "AuditLog",
  "VerificationToken",
  "Session",
  "Account",
  "User"
RESTART IDENTITY;
COMMIT;
SQL

echo "  ✔ Data transaksi & user berhasil dibersihkan."

# ── STEP 3: SEED 1 AKUN ADMIN V1 PILOT LAUNCH (admin@dpp.co.id) ──────────────
echo ""
echo "[3/4] Seeding 1 akun Admin v1 pilot launch (admin@dpp.co.id)..."

# Jalankan inline agar selalu konsisten 1 akun admin@dpp.co.id meskipun container belum di-rebuild
docker exec \
  -e SEED_DEFAULT_PASSWORD="$SEED_DEFAULT_PASSWORD" \
  "$APP_CONTAINER" \
  node -e '
    const { PrismaClient } = require("@prisma/client");
    const bcrypt = require("bcryptjs");
    const prisma = new PrismaClient();
    const adminUser = {
      email: "admin@dpp.co.id",
      name: "Super Admin",
      role: "ADMIN",
    };
    const requiredStages = [
      { id: "stage_1", name: "CV Screening", orderIndex: 1, slaDays: 3 },
      { id: "stage_2", name: "Interview HR", orderIndex: 2, slaDays: 5 },
      { id: "stage_3", name: "Psikotes", orderIndex: 3, slaDays: 7 },
      { id: "stage_4", name: "Technical Test", orderIndex: 4, slaDays: 5 },
      { id: "stage_5", name: "Interview User", orderIndex: 5, slaDays: 5 },
      { id: "stage_6", name: "Offering", orderIndex: 6, slaDays: 3 },
      { id: "stage_7", name: "MCU", orderIndex: 7, slaDays: 5 },
      { id: "stage_8", name: "Training", orderIndex: 8, slaDays: 30, reminderDays: 3 },
      { id: "stage_9", name: "Induction", orderIndex: 9, slaDays: 3, reminderDays: 1 },
      { id: "stage_10", name: "PKWT", orderIndex: 10, slaDays: 1, reminderDays: 1 },
    ];
    (async () => {
      const hash = await bcrypt.hash(process.env.SEED_DEFAULT_PASSWORD, 10);
      const created = await prisma.user.upsert({
        where: { email: adminUser.email },
        update: { name: adminUser.name, role: adminUser.role, password: hash },
        create: { email: adminUser.email, name: adminUser.name, role: adminUser.role, password: hash },
        select: { id: true, email: true, name: true, role: true },
      });
      console.log(`  ✔ ${created.role.padEnd(9)} | ${created.email.padEnd(18)} | ${created.name} (id: ${created.id})`);
      for (const st of requiredStages) {
        await prisma.masterPipelineStage.upsert({
          where: { id: st.id },
          update: {},
          create: st,
        });
      }
      await prisma.$disconnect();
    })().catch(async (err) => {
      console.error(err);
      await prisma.$disconnect();
      process.exit(1);
    });
  '

# ── STEP 4: VERIFIKASI AKHIR ─────────────────────────────────────────────────
echo ""
echo "[4/4] Verifikasi hasil akhir di database production:"
docker exec "$DB_CONTAINER" psql -U "$PG_USER" -d "$PG_DB" -c '
  SELECT role, email, name, "createdAt" FROM "User" ORDER BY role ASC, email ASC;
'
docker exec "$DB_CONTAINER" psql -U "$PG_USER" -d "$PG_DB" -c '
  SELECT '\''[CLEARED] JobOpening'\'' AS tabel, COUNT(*) FROM "JobOpening"
  UNION ALL SELECT '\''[CLEARED] CandidateProfile'\'', COUNT(*) FROM "CandidateProfile"
  UNION ALL SELECT '\''[CLEARED] Application'\'', COUNT(*) FROM "Application"
  UNION ALL SELECT '\''[CLEARED] AuditLog'\'', COUNT(*) FROM "AuditLog"
  UNION ALL SELECT '\''[KEPT   ] MasterPipelineStage'\'', COUNT(*) FROM "MasterPipelineStage"
  UNION ALL SELECT '\''[KEPT   ] MasterProvince'\'', COUNT(*) FROM "MasterProvince"
  UNION ALL SELECT '\''[KEPT   ] MasterCity'\'', COUNT(*) FROM "MasterCity"
  UNION ALL SELECT '\''[KEPT   ] MasterCustomer'\'', COUNT(*) FROM "MasterCustomer"
  UNION ALL SELECT '\''[KEPT   ] MasterSite'\'', COUNT(*) FROM "MasterSite"
  UNION ALL SELECT '\''[KEPT   ] MasterPosition'\'', COUNT(*) FROM "MasterPosition"
  UNION ALL SELECT '\''[KEPT   ] MasterDepartment'\'', COUNT(*) FROM "MasterDepartment";
'

echo "=================================================================="
echo "  SELESAI! Backup aman tersimpan di:"
echo "  - ${DUMP_FILE}"
echo "  - ${SQL_GZ_FILE}"
echo "  Akun aktif: admin@dpp.co.id (ADMIN)"
echo "=================================================================="
