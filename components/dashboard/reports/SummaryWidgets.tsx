"use client";

import React from "react";
import {
  Users,
  GitBranch,
  UserCheck,
  AlertTriangle,
  Clock,
  FilePlus2,
  RefreshCw,
} from "lucide-react";

export interface SummaryData {
  totalCandidates: number;
  inPipeline: number;
  mpClosed: number;
  overdue: number;
  onSchedule: number;
  b1Penambahan: number;
  b1PenambahanMp: number;
  b1Pergantian: number;
  b1PergantianMp: number;
}

interface StatCardProps {
  title: string;
  value: number;
  subtitle: string;
  icon: React.ReactNode;
  accentClass: string;
  bgClass: string;
  textClass: string;
  percentage?: number;
  isZeroBaseline?: boolean;
}

function StatCard({
  title,
  value,
  subtitle,
  icon,
  accentClass,
  bgClass,
  textClass,
  percentage,
  isZeroBaseline = false,
}: StatCardProps) {
  return (
    <article className="relative min-w-0 overflow-clip rounded-2xl border border-slate-200/80 bg-white p-3 @[1150px]:p-4 shadow-xs flex flex-col justify-between gap-2.5 hover:shadow-md hover:border-primary/40 transition-all duration-200">
      {/* Subtle decorative corner glow */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -right-4 -top-4 w-16 h-16 rounded-full opacity-10 ${accentClass}`}
      />

      {/* Header: Icon + optional percentage badge */}
      <header className="relative z-10 flex items-center justify-between gap-1.5">
        <div
          className={`w-8 h-8 @[1280px]:w-9 @[1280px]:h-9 rounded-xl ${bgClass} border border-black/5 flex items-center justify-center shrink-0 shadow-2xs`}
        >
          {icon}
        </div>
        {percentage !== undefined && !isZeroBaseline && (
          <span
            className={`text-[11px] font-bold px-2 py-0.5 rounded-full whitespace-nowrap tabular-nums ${bgClass} ${textClass}`}
          >
            {percentage.toFixed(0)}%
          </span>
        )}
      </header>

      {/* Title & Primary Metric */}
      <div className="relative z-10 min-w-0">
        <h3 className="text-xs @[1280px]:text-[13px] font-bold text-slate-700 leading-snug">
          {title}
        </h3>
        <p
          className={`mt-1 text-2xl @[1150px]:text-[28px] @[1360px]:text-3xl font-extrabold tracking-tight leading-none tabular-nums ${
            value === 0 ? "text-slate-800" : textClass
          }`}
        >
          {value.toLocaleString("id-ID")}
        </p>
      </div>

      {/* Footer: Subtitle & proportion bar */}
      <div className="relative z-10 space-y-1.5 pt-0.5">
        <p className="text-[11px] @[1280px]:text-xs text-slate-500 font-medium leading-snug">
          {subtitle}
        </p>
        {percentage !== undefined && !isZeroBaseline ? (
          <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-clip">
            <div
              className={`h-full rounded-full ${accentClass} transition-all duration-700`}
              style={{ width: `${Math.min(Math.max(percentage, 0), 100)}%` }}
            />
          </div>
        ) : (
          <div className="w-full h-1 bg-slate-100/90 rounded-full" />
        )}
      </div>
    </article>
  );
}

interface SummaryWidgetsProps {
  data: SummaryData;
}

export default function SummaryWidgets({ data }: SummaryWidgetsProps) {
  const {
    totalCandidates,
    inPipeline,
    mpClosed,
    overdue,
    onSchedule,
    b1Penambahan,
    b1PenambahanMp,
    b1Pergantian,
    b1PergantianMp,
  } = data;

  const isZeroCandidateBaseline = totalCandidates === 0;
  const isZeroPipelineBaseline = inPipeline === 0;
  const totalB1 = b1Penambahan + b1Pergantian;
  const isZeroB1Baseline = totalB1 === 0;

  const pipelineRate =
    totalCandidates > 0 ? (inPipeline / totalCandidates) * 100 : 0;
  const mpClosedRate =
    totalCandidates > 0 ? (mpClosed / totalCandidates) * 100 : 0;
  const overdueRate = inPipeline > 0 ? (overdue / inPipeline) * 100 : 0;
  const onScheduleRate = inPipeline > 0 ? (onSchedule / inPipeline) * 100 : 0;
  const b1PenambahanRate = totalB1 > 0 ? (b1Penambahan / totalB1) * 100 : 0;
  const b1PergantianRate = totalB1 > 0 ? (b1Pergantian / totalB1) * 100 : 0;

  return (
    <div className="@container w-full">
      <div className="grid grid-cols-2 sm:grid-cols-4 @[860px]:grid-cols-7 gap-2.5 @[1200px]:gap-3.5">
        <StatCard
          title="Total Kandidat"
          value={totalCandidates}
          subtitle="Total MP yang melamar"
          icon={<Users className="w-4 h-4 @[1280px]:w-4.5 @[1280px]:h-4.5 text-primary" />}
          accentClass="bg-primary"
          bgClass="bg-primary/10"
          textClass="text-primary"
          isZeroBaseline={isZeroCandidateBaseline}
        />
        <StatCard
          title="In Pipeline"
          value={inPipeline}
          subtitle="Kandidat sedang diproses"
          icon={<GitBranch className="w-4 h-4 @[1280px]:w-4.5 @[1280px]:h-4.5 text-blue-600" />}
          accentClass="bg-blue-500"
          bgClass="bg-blue-50"
          textClass="text-blue-700"
          percentage={pipelineRate}
          isZeroBaseline={isZeroCandidateBaseline}
        />
        <StatCard
          title="MP Closed"
          value={mpClosed}
          subtitle="MP closed dari pipeline"
          icon={<UserCheck className="w-4 h-4 @[1280px]:w-4.5 @[1280px]:h-4.5 text-emerald-600" />}
          accentClass="bg-emerald-500"
          bgClass="bg-emerald-50"
          textClass="text-emerald-700"
          percentage={mpClosedRate}
          isZeroBaseline={isZeroCandidateBaseline}
        />
        <StatCard
          title="Overdue"
          value={overdue}
          subtitle="Melewati batas SLA"
          icon={<AlertTriangle className="w-4 h-4 @[1280px]:w-4.5 @[1280px]:h-4.5 text-red-600" />}
          accentClass="bg-red-500"
          bgClass="bg-red-50"
          textClass="text-red-700"
          percentage={overdueRate}
          isZeroBaseline={isZeroPipelineBaseline}
        />
        <StatCard
          title="On Schedule"
          value={onSchedule}
          subtitle="Sesuai jadwal SLA"
          icon={<Clock className="w-4 h-4 @[1280px]:w-4.5 @[1280px]:h-4.5 text-teal-600" />}
          accentClass="bg-teal-500"
          bgClass="bg-teal-50"
          textClass="text-teal-700"
          percentage={onScheduleRate}
          isZeroBaseline={isZeroPipelineBaseline}
        />
        <StatCard
          title="B1 Penambahan"
          value={b1Penambahan}
          subtitle={
            b1PenambahanMp > 0
              ? `${b1PenambahanMp.toLocaleString("id-ID")} MP diminta`
              : "Form B1 penambahan"
          }
          icon={<FilePlus2 className="w-4 h-4 @[1280px]:w-4.5 @[1280px]:h-4.5 text-violet-600" />}
          accentClass="bg-violet-500"
          bgClass="bg-violet-50"
          textClass="text-violet-700"
          percentage={b1PenambahanRate}
          isZeroBaseline={isZeroB1Baseline}
        />
        <StatCard
          title="B1 Pergantian"
          value={b1Pergantian}
          subtitle={
            b1PergantianMp > 0
              ? `${b1PergantianMp.toLocaleString("id-ID")} MP diminta`
              : "Form B1 pergantian"
          }
          icon={<RefreshCw className="w-4 h-4 @[1280px]:w-4.5 @[1280px]:h-4.5 text-amber-600" />}
          accentClass="bg-amber-500"
          bgClass="bg-amber-50"
          textClass="text-amber-700"
          percentage={b1PergantianRate}
          isZeroBaseline={isZeroB1Baseline}
        />
      </div>
    </div>
  );
}
