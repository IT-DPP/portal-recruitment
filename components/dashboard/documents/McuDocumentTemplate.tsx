"use client";

import React from "react";
import {
  McuClinic,
  DEFAULT_MCU_CONTACT,
  formatClinicAddressLines,
} from "@/lib/mcu-clinics";

export interface McuCandidateItem {
  id?: string;
  nama: string;
  nik: string;
  posisi: string;
  kategori: string;
  paketMcu: string;
}

export interface McuDocumentTemplateProps {
  id?: string;
  nomorSurat: string;
  perihal?: string;
  klinik: McuClinic;
  candidates: McuCandidateItem[];
  contact?: typeof DEFAULT_MCU_CONTACT;
  tanggalSurat?: string;
  logoSrc?: string;
  showSignature?: boolean;
}

export default function McuDocumentTemplate({
  id = "mcu-pdf-template",
  nomorSurat,
  perihal = "Surat Pengantar MCU",
  klinik,
  candidates,
  contact = DEFAULT_MCU_CONTACT,
  tanggalSurat,
  logoSrc = "/logo_company.png",
  showSignature = true,
}: McuDocumentTemplateProps) {
  const currentDateFormatted =
    tanggalSurat ||
    new Date().toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    });

  const clinicAddressLines = formatClinicAddressLines(
    klinik?.address || klinik?.alamat
  );

  return (
    <div
      id={id}
      style={{
        width: "794px",
        minHeight: "1118px",
        backgroundColor: "#ffffff",
        padding: "28px 46px 24px 46px",
        fontFamily: "'Times New Roman', Times, serif",
        color: "#000000",
        fontSize: "11pt",
        lineHeight: "1.4",
        boxSizing: "border-box",
        position: "relative",
      }}
    >
      {/* Background Watermark (Subtle) */}
      <div
        style={{
          position: "absolute",
          top: "42%",
          left: "50%",
          transform: "translate(-50%, -50%)",
          opacity: 0.035,
          pointerEvents: "none",
          textAlign: "center",
          zIndex: 0,
        }}
      >
        <img
          src={logoSrc}
          alt=""
          style={{ width: "300px", height: "129px", margin: "0 auto", display: "block", objectFit: "contain" }}
        />
      </div>

      {/* Outer Table Layout guarantees Footer stays pinned at true bottom of A4 in both Browser & html2canvas */}
      <table
        style={{
          position: "relative",
          zIndex: 1,
          width: "100%",
          height: "1066px",
          borderCollapse: "collapse",
        }}
      >
        <tbody>
          <tr>
            <td style={{ verticalAlign: "top", padding: 0 }}>
              {/* Header: No. Surat & Perihal sejajar dengan Logo Company (Top Right) */}
              <table
                style={{
                  width: "100%",
                  marginBottom: "6px",
                  borderCollapse: "collapse",
                }}
              >
                <tbody>
                  <tr>
                    <td style={{ verticalAlign: "middle", padding: 0 }}>
                      {/* No. Surat & Perihal on the top-left */}
                      <table style={{ borderCollapse: "collapse", fontSize: "11pt" }}>
                        <tbody>
                          <tr>
                            <td style={{ width: "80px", padding: "1px 0", verticalAlign: "top" }}>
                              No. Surat
                            </td>
                            <td style={{ width: "16px", padding: "1px 0", verticalAlign: "top" }}>
                              :
                            </td>
                            <td style={{ padding: "1px 0", fontWeight: "normal" }}>
                              {nomorSurat || "DPP/807/SKE/X/2026"}
                            </td>
                          </tr>
                          <tr>
                            <td style={{ padding: "1px 0", verticalAlign: "top" }}>Perihal</td>
                            <td style={{ padding: "1px 0", verticalAlign: "top" }}>:</td>
                            <td style={{ padding: "1px 0" }}>{perihal}</td>
                          </tr>
                        </tbody>
                      </table>
                    </td>
                    <td style={{ textAlign: "right", verticalAlign: "middle", padding: 0, width: "145px" }}>
                      <img
                        src={logoSrc}
                        alt="Logo PT Dian Pandu Pratama"
                        style={{
                          width: "134px",
                          height: "58px",
                          marginLeft: "auto",
                          display: "block",
                          objectFit: "contain",
                        }}
                      />
                    </td>
                  </tr>
                </tbody>
              </table>

              {/* Recipient Section */}
              <div style={{ marginTop: "6px", marginBottom: "12px", lineHeight: "1.4" }}>
                <p style={{ margin: "0 0 6px 0" }}>Kepada Yth,</p>
                <p style={{ margin: "0 0 2px 0", fontWeight: "bold" }}>
                  {klinik?.name || klinik?.nama || "Klinik Rekanan MCU"}
                </p>
                <div style={{ margin: "0 0 2px 0", lineHeight: "1.35" }}>
                  {clinicAddressLines.map((line, idx) => (
                    <p key={idx} style={{ margin: 0, fontWeight: "normal" }}>
                      {line}
                    </p>
                  ))}
                </div>
                <p style={{ margin: 0, fontWeight: "bold" }}>Di-Tempat</p>
              </div>

              {/* Salutation & Intro */}
              <div style={{ marginBottom: "12px" }}>
                <p style={{ margin: "0 0 2px 0" }}>Dengan Hormat,</p>
                <p style={{ margin: 0 }}>
                  Mohon untuk dapat diberikan pelayanan medis kepada karyawan PT. Dian
                  Pandu Pratama, berikut :
                </p>
              </div>

              {/* Table of Candidates */}
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  border: "1px solid #000000",
                  marginBottom: "14px",
                }}
              >
                <thead>
                  <tr style={{ backgroundColor: "#d5dfb5" }}>
                    <th
                      style={{
                        border: "1px solid #000000",
                        padding: "5px 4px",
                        fontSize: "11px",
                        fontWeight: "bold",
                        textAlign: "center",
                        width: "5%",
                      }}
                    >
                      NO
                    </th>
                    <th
                      style={{
                        border: "1px solid #000000",
                        padding: "5px 6px",
                        fontSize: "11px",
                        fontWeight: "bold",
                        textAlign: "center",
                        width: "24%",
                      }}
                    >
                      NAMA
                    </th>
                    <th
                      style={{
                        border: "1px solid #000000",
                        padding: "5px 4px",
                        fontSize: "11px",
                        fontWeight: "bold",
                        textAlign: "center",
                        width: "19%",
                      }}
                    >
                      NIK
                    </th>
                    <th
                      style={{
                        border: "1px solid #000000",
                        padding: "5px 4px",
                        fontSize: "11px",
                        fontWeight: "bold",
                        textAlign: "center",
                        width: "14%",
                      }}
                    >
                      POSISI
                    </th>
                    <th
                      style={{
                        border: "1px solid #000000",
                        padding: "5px 4px",
                        fontSize: "11px",
                        fontWeight: "bold",
                        textAlign: "center",
                        width: "14%",
                      }}
                    >
                      KATEGORI
                    </th>
                    <th
                      style={{
                        border: "1px solid #000000",
                        padding: "5px 6px",
                        fontSize: "11px",
                        fontWeight: "bold",
                        textAlign: "center",
                        width: "24%",
                      }}
                    >
                      PAKET MCU
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {candidates && candidates.length > 0 ? (
                    candidates.map((cand, idx) => (
                      <tr key={cand.id || idx}>
                        <td
                          style={{
                            border: "1px solid #000000",
                            padding: "6px 4px",
                            textAlign: "center",
                            verticalAlign: "middle",
                            fontSize: "11px",
                          }}
                        >
                          {idx + 1}
                        </td>
                        <td
                          style={{
                            border: "1px solid #000000",
                            padding: "6px 8px",
                            textAlign: "center",
                            verticalAlign: "middle",
                            fontWeight: "normal",
                            fontSize: "11px",
                            textTransform: "uppercase",
                          }}
                        >
                          {cand.nama}
                        </td>
                        <td
                          style={{
                            border: "1px solid #000000",
                            padding: "6px 4px",
                            textAlign: "center",
                            verticalAlign: "middle",
                            fontSize: "11px",
                          }}
                        >
                          {cand.nik || "-"}
                        </td>
                        <td
                          style={{
                            border: "1px solid #000000",
                            padding: "6px 4px",
                            textAlign: "center",
                            verticalAlign: "middle",
                            fontSize: "11px",
                            textTransform: "uppercase",
                          }}
                        >
                          {cand.posisi}
                        </td>
                        <td
                          style={{
                            border: "1px solid #000000",
                            padding: "6px 4px",
                            textAlign: "center",
                            verticalAlign: "middle",
                            fontSize: "11px",
                            textTransform: "uppercase",
                          }}
                        >
                          {cand.kategori || "PRE EMPLOYEE"}
                        </td>
                        <td
                          style={{
                            border: "1px solid #000000",
                            padding: "6px 8px",
                            textAlign: "center",
                            verticalAlign: "middle",
                            fontSize: "10px",
                            lineHeight: "1.35",
                            textTransform: "uppercase",
                          }}
                        >
                          {cand.paketMcu || klinik?.defaultPaket}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td
                        colSpan={6}
                        style={{
                          border: "1px solid #000000",
                          padding: "16px",
                          textAlign: "center",
                          color: "#666",
                          fontStyle: "italic",
                        }}
                      >
                        Belum ada kandidat MCU yang dipilih.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>

              {/* Further Medical Attention Contact Section (3x tab indent) */}
              <div
                data-pdf-keep-together="true"
                style={{ marginBottom: "12px", fontSize: "11pt" }}
              >
                <p style={{ margin: "0 0 4px 0" }}>
                  Apabila yang bersangkutan memerlukan tindakan medis lebih lanjut
                  harap segera menghubungi :
                </p>
                <table
                  style={{
                    borderCollapse: "collapse",
                    marginLeft: "144px",
                    marginBottom: "6px",
                    fontSize: "11pt",
                    width: "auto",
                  }}
                >
                  <tbody>
                    <tr>
                      <td style={{ width: "92px", padding: "1px 0" }}>Nama</td>
                      <td style={{ width: "14px", padding: "1px 0" }}>:</td>
                      <td style={{ padding: "1px 0" }}>
                        {contact?.picName || "Annisa Nur Cahya Rahmadani"}
                      </td>
                    </tr>
                    <tr>
                      <td style={{ padding: "1px 0" }}>Jabatan</td>
                      <td style={{ padding: "1px 0" }}>:</td>
                      <td style={{ padding: "1px 0" }}>
                        {contact?.picJabatan || "Recruitment Staff"}
                      </td>
                    </tr>
                    <tr>
                      <td style={{ padding: "1px 0" }}>No. Telepon</td>
                      <td style={{ padding: "1px 0" }}>:</td>
                      <td style={{ padding: "1px 0" }}>
                        {contact?.picPhone || "0895-2305-7314"}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Results Email Instructions */}
              <div
                data-pdf-keep-together="true"
                style={{ marginBottom: "12px", fontSize: "11pt" }}
              >
                <p style={{ margin: "0 0 4px 0" }}>
                  Kemudian untuk hasil MCU <strong>(WAJIB)</strong> harap dikirimkan ke
                  :
                </p>
                <table
                  style={{
                    borderCollapse: "collapse",
                    margin: "2px 0 6px 24px",
                    fontSize: "11pt",
                    lineHeight: "1.4",
                  }}
                >
                  <tbody>
                    {(contact?.resultEmails || [
                      "annisa.rahmadani@dpp.co.id",
                      "indrajid.k@dpp.co.id",
                      "RecruitmentTeam@dpp.co.id",
                      "m.hidayat@dpp.co.id",
                      "pretty.tm@dpp.co.id",
                      "deo.felix@dpp.co.id",
                    ]).map((email, idx) => (
                      <tr key={idx} style={{
                        display: 'flex',
                        alignItems: 'center'
                      }}>
                        <td
                          style={{
                            width: "16px",
                            padding: "1px 0",
                            verticalAlign: "middle",
                          }}
                        >
                          <svg
                            width="5"
                            height="5"
                            viewBox="0 0 6 6"
                            xmlns="http://www.w3.org/2000/svg"
                            style={{ display: "block", marginTop: "2px" }}
                          >
                            <circle cx="3" cy="3" r="2.6" fill="#000000" />
                          </svg>
                        </td>
                        <td style={{ padding: "1px 0", verticalAlign: "middle" }}>
                          <a
                            href={`mailto:${email}`}
                            style={{
                              color: "#0000ee",
                              textDecoration: "underline",
                            }}
                          >
                            {email}
                          </a>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Billing Address Section (Centered) */}
              <div
                data-pdf-keep-together="true"
                style={{
                  margin: "12px auto 14px auto",
                  fontSize: "11pt",
                  lineHeight: "1.4",
                  textAlign: "center",
                }}
              >
                <p style={{ margin: "0 0 2px 0" }}>
                  Tagihan biaya resume medis harap dikirimkan ke:
                </p>
                <p style={{ margin: "0 0 2px 0", fontWeight: "bold" }}>
                  {contact?.billing?.company || "PT. Dian Pandu Pratama"}
                </p>
                <p style={{ margin: "0 0 2px 0" }}>
                  {(() => {
                    const billingUp =
                      contact?.billing?.up ||
                      "M Irfan Dzul Izzudin/ irfandzul@dpp.co.id";
                    const emailMatch = billingUp.match(
                      /([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/
                    );
                    if (!emailMatch) {
                      return <>Up : {billingUp}</>;
                    }
                    const email = emailMatch[1];
                    const before = billingUp.slice(0, emailMatch.index);
                    const after = billingUp.slice(
                      (emailMatch.index ?? 0) + email.length
                    );
                    return (
                      <>
                        Up : {before}
                        <a
                          href={`mailto:${email}`}
                          style={{
                            color: "#0000ee",
                            textDecoration: "underline",
                          }}
                        >
                          {email}
                        </a>
                        {after}
                      </>
                    );
                  })()}
                </p>
                <p style={{ margin: "0 0 1px 0" }}>
                  {contact?.billing?.addressLine1 ||
                    "Jl. Jababeka Blok i Kawasan Industri Jababeka (Patria Pos 7) Desa Harja Mekar,"}
                </p>
                <p style={{ margin: 0 }}>
                  {contact?.billing?.addressLine2 ||
                    "Kec. Cikarang Utara, Kab. Bekasi, Jawa Barat, 17530"}
                </p>
              </div>

              {/* Closing Text & Signatures (Keep Together so never split across PDF pages) */}
              <div data-pdf-keep-together="true">
                <div style={{ marginBottom: "12px", fontSize: "11pt" }}>
                  <p style={{ margin: 0 }}>
                    Atas perhatian dan kerja samanya kami ucapkan terima kasih.
                  </p>
                </div>

                <div style={{ marginTop: "8px", fontSize: "11pt" }}>
                  <p style={{ margin: "0 0 8px 0" }}>
                    {contact?.signee?.city || "Cikarang"},{" "}
                    {currentDateFormatted}
                  </p>
                  <p style={{ margin: "0 0 2px 0" }}>Hormat kami,</p>
                  <p style={{ margin: "0 0 2px 0" }}>
                    {contact?.billing?.company || "PT. Dian Pandu Pratama"}
                  </p>

                  {/* Placeholder Logo DPP (Watermark) pada area tanda tangan */}
                  <div
                    style={{
                      margin: "6px 0 8px 0",
                      minHeight: "48px",
                      display: "flex",
                      alignItems: "center",
                      opacity: 0.22,
                    }}
                  >
                    {showSignature && (
                      <img
                        src={logoSrc}
                        alt="Logo PT Dian Pandu Pratama"
                        style={{
                          width: "96px",
                          height: "41px",
                          display: "block",
                          objectFit: "contain",
                        }}
                      />
                    )}
                  </div>

                  <p
                    style={{
                      margin: "0 0 2px 0",
                      fontWeight: "bold",
                      textDecoration: "underline",
                      fontSize: "11pt",
                    }}
                  >
                    {contact?.signee?.name || "Mursidi"}
                  </p>
                  <p style={{ margin: 0, fontSize: "11pt", color: "#111111" }}>
                    {contact?.signee?.title || "Recruitment & Development Dept. Head"}
                  </p>
                </div>
              </div>
            </td>
          </tr>

          {/* Footer Address Row (Pinned cleanly to bottom-right of A4 page, vertically aligned via table) */}
          <tr>
            <td style={{ verticalAlign: "bottom", padding: "20px 0 0 0" }}>
              <table
                data-pdf-keep-together="true"
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  fontSize: "9.5px",
                  color: "#737373",
                }}
              >
                <tbody>
                  <tr>
                    <td
                      style={{
                        verticalAlign: "middle",
                        textAlign: "right",
                        padding: "0 8px 3px 0",
                        lineHeight: "1.25",
                      }}
                    >
                      <div style={{ margin: 0 }}>
                        Jl. Jababeka XII Blok I Kawasan Industri
                      </div>
                      <div style={{ margin: 0 }}>
                        Jababeka Cikarang 17530 – Indonesia
                      </div>
                    </td>
                    <td style={{ width: "2px", verticalAlign: "middle", padding: 0 }}>
                      <div
                        style={{
                          width: "1.5px",
                          height: "22px",
                          backgroundColor: "#dc2626",
                          display: "block",
                        }}
                      />
                    </td>
                    <td style={{ width: "23px", verticalAlign: "middle", padding: "0 0 0 8px" }}>
                      <svg
                        width="15"
                        height="20"
                        viewBox="0 0 24 32"
                        fill="none"
                        xmlns="http://www.w3.org/2000/svg"
                        style={{ display: "block" }}
                      >
                        <path
                          d="M12 0C5.373 0 0 5.373 0 12C0 20.25 12 32 12 32C12 32 24 20.25 24 12C24 5.373 18.627 0 12 0Z"
                          fill="#A3A3A3"
                        />
                        <circle cx="12" cy="11.5" r="4.5" fill="#FFFFFF" />
                      </svg>
                    </td>
                  </tr>
                </tbody>
              </table>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}
