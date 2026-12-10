export interface McuClinic {
  id: string;
  code?: string;
  name?: string;
  nama?: string;
  address?: string;
  alamat?: string;
  provinceId?: string;
  province?: {
    id: string;
    name: string;
    code: string;
  } | null;
  wilayah?: string;
  site?: string;
  defaultPaket?: string;
}

export interface McuCandidateRow {
  id: string;
  nama: string;
  nik: string;
  posisi: string;
  kategori: string;
  paketMcu: string;
  site: string;
  customer: string;
  jobOpeningId?: string;
  applicationId?: string;
}

export const MCU_CLINICS: McuClinic[] = [
  {
    id: "tirta-tambun",
    nama: "Klinik Tirta Medical Tambun",
    wilayah: "Tambun",
    site: "Head Office / Cikarang",
    alamat:
      "Ruko Blok AA 9 No. 1 – 2, Jl. Celebration Boulevard, Kavling 1, Kelurahan Lambangjaya, Kecamatan Tambun Selatan, Kabupaten Bekasi, Jawa Barat, 17510",
    defaultPaket:
      "MCU MELAK + SEROLOGI (HBSAG+ VDRL) + GOLONGAN DARAH (ABO + RHESUS) + URINE DRUG TEST 6 PARAMETER",
  },
  {
    id: "tirta-batukajang",
    nama: "Klinik Tirta Medical",
    wilayah: "Batu Kajang",
    site: "Kideco",
    alamat:
      "Jl. Negara Km. 145, Desa Batu Kajang, Kec. Batu Sopang, Kab. Paser, Kalimantan Timur, 76252",
    defaultPaket:
      "MCU STANDARD TAMBANG + THORAX + NARKOTIKA 6 PARAMETER + AUDIOMETRI & SPIROMETRI",
  },
  {
    id: "tirta-sangatta",
    nama: "Klinik Tirta Medical",
    wilayah: "Sangatta",
    site: "KPC Sangatta",
    alamat:
      "Jl. Yos Sudarso II No. 45, Sangatta Utara, Kabupaten Kutai Timur, Kalimantan Timur, 75611",
    defaultPaket:
      "MCU STANDARD TAMBANG FIT TO WORK + SEROLOGI + DRUG TEST 6 PARAMETER + EKG",
  },
  {
    id: "tirta-berau",
    nama: "Klinik Tirta Medical",
    wilayah: "Tanjung Redeb",
    site: "Berau Coal",
    alamat:
      "Jl. Pemuda No. 88, Kel. Bugis, Kec. Tanjung Redeb, Kabupaten Berau, Kalimantan Timur, 77311",
    defaultPaket:
      "MCU FULL FIT TO WORK + DRUG TEST 6 PARAMETER + RONTGEN THORAX + LAB LENGKAP",
  },
  {
    id: "tirta-melak",
    nama: "Klinik Tirta Medical",
    wilayah: "Melak",
    site: "Kutai Barat (Melak)",
    alamat:
      "Jl. Sendawar Raya No. 12, Melak Ulu, Kec. Melak, Kabupaten Kutai Barat, Kalimantan Timur, 75765",
    defaultPaket:
      "MCU MELAK + SEROLOGI (HBSAG+ VDRL) + GOLONGAN DARAH (ABO + RHESUS) + URINE DRUG TEST 6 PARAMETER",
  },
  {
    id: "kf-balikpapan",
    nama: "Klinik Kimia Farma",
    wilayah: "Balikpapan",
    site: "Transit Point Kaltim",
    alamat:
      "Jl. Jenderal Sudirman No. 34, Klandasan Ilir, Kota Balikpapan, Kalimantan Timur, 76113",
    defaultPaket:
      "MCU PRE EMPLOYEE LEVEL 1 + SEROLOGI + URINE NARKOBA 6 PARAMETER",
  },
  {
    id: "morowali-sehat",
    nama: "Klinik Morowali Sehat",
    wilayah: "Bahodopi",
    site: "Morowali Nickel Site",
    alamat:
      "Jl. Trans Sulawesi, Desa Fatufia, Kec. Bahodopi, Kabupaten Morowali, Sulawesi Tengah, 94974",
    defaultPaket:
      "MCU FIT TO WORK HEAVY INDUSTRY + AUDIOMETRI + DRUG TEST 6 PARAMETER",
  },
  {
    id: "prodia-cikarang",
    nama: "Klinik Prodia",
    wilayah: "Cikarang",
    site: "Jababeka Industrial Estate",
    alamat:
      "Ruko Cikarang Commercial Center Blok B No. 7, Cikarang Utara, Bekasi, Jawa Barat, 17530",
    defaultPaket:
      "MCU PRE EMPLOYEE CORPORATE + DRUG SCREENING 6 PARAMETER + RONTGEN",
  },
];

export const DEFAULT_MCU_CONTACT = {
  picName: process.env.NEXT_PUBLIC_MCU_PIC_NAME || "Annisa Nur Cahya Rahmadani",
  picJabatan: process.env.NEXT_PUBLIC_MCU_PIC_TITLE || "Recruitment Staff",
  picPhone: process.env.NEXT_PUBLIC_MCU_PIC_PHONE || "0895-2305-7314",
  resultEmails: process.env.NEXT_PUBLIC_MCU_RESULT_EMAILS
    ? process.env.NEXT_PUBLIC_MCU_RESULT_EMAILS.split(",").map((e) => e.trim())
    : [
        "annisa.rahmadani@dpp.co.id",
        "indrajid.k@dpp.co.id",
        "RecruitmentTeam@dpp.co.id",
        "m.hidayat@dpp.co.id",
        "pretty.tm@dpp.co.id",
        "deo.felix@dpp.co.id",
      ],
  billing: {
    company: "PT. Dian Pandu Pratama",
    up: "M Irfan Dzul Izzudin/ irfandzul@dpp.co.id",
    addressLine1:
      "Jl. Jababeka Blok i Kawasan Industri Jababeka (Patria Pos 7) Desa Harja Mekar,",
    addressLine2: "Kec. Cikarang Utara, Kab. Bekasi, Jawa Barat, 17530",
    address:
      "Jl. Jababeka Blok i Kawasan Industri Jababeka (Patria Pos 7) Desa Harja Mekar,\nKec. Cikarang Utara, Kab. Bekasi, Jawa Barat, 17530",
  },
  signee: {
    name: process.env.NEXT_PUBLIC_MCU_SIGNEE_NAME || "Mursidi",
    title: "Recruitment & Development Dept. Head",
    city: "Cikarang",
  },
  footerText:
    "Jl. Jababeka XII Blok I Kawasan Industri, Jababeka Cikarang 17530 – Indonesia",
};

export const MOCK_MCU_CANDIDATES: McuCandidateRow[] = [];

/**
 * Formats a clinic address into 3 clean rows:
 * - Row 1: Street / building / RT-RW (e.g. "Jl. Jenderal Sudirman No. 34,")
 * - Row 2: Kel / Kec, Kabupaten / Kota (e.g. "Klandasan Ilir, Balikpapan Kota,")
 * - Row 3: Provinsi & Kode Pos (e.g. "Kalimantan Timur 76113")
 *
 * Preserves explicit multi-line input if newlines are already provided.
 */
export function formatClinicAddressLines(rawAddress?: string): string[] {
  const cleaned = (rawAddress || "").trim();
  if (!cleaned) return ["Alamat klinik belum ditentukan"];

  if (cleaned.includes("\n")) {
    const manualLines = cleaned
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    if (manualLines.length > 0) return manualLines;
  }

  const parts = cleaned
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);

  if (parts.length <= 1) return [cleaned];
  if (parts.length === 2) return [`${parts[0]},`, parts[1]];

  // Row 3: Province & postal code (merge trailing 5-digit postal code if separated by comma)
  let row3: string;
  let rest: string[];
  if (/^\d{5}$/.test(parts[parts.length - 1]) && parts.length >= 4) {
    row3 = `${parts[parts.length - 2]}, ${parts[parts.length - 1]}`;
    rest = parts.slice(0, -2);
  } else {
    row3 = parts[parts.length - 1];
    rest = parts.slice(0, -1);
  }

  if (rest.length <= 1) {
    return [`${rest[0] || parts[0]},`, row3];
  }

  // Row 1: Street / building segments (keep consecutive street/kav/blok/RT/RW parts together)
  const streetContinuationPattern =
    /^(jl\.?|jalan|kav\.?|kavling|blok|rt\.?\s*\d|rw\.?\s*\d|lt\.?|lantai|tower|gedung|no\.?\s*\d)/i;

  let streetEndIdx = 1;
  while (
    streetEndIdx < rest.length - 1 &&
    streetContinuationPattern.test(rest[streetEndIdx])
  ) {
    streetEndIdx++;
  }

  const row1 = `${rest.slice(0, streetEndIdx).join(", ")},`;
  const row2 = `${rest.slice(streetEndIdx).join(", ")},`;

  return [row1, row2, row3];
}
