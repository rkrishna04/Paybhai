"use client";
import React from "react";

export function BotanicalSprigSVG({ className = "w-16 h-16" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 96 96"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M16 82C28 62 46 42 78 18"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M32 62C22 57 18 47 22 39C31 41 37 50 32 62Z"
        stroke="currentColor"
        strokeWidth="1.75"
        fill="currentColor"
        fillOpacity="0.14"
        strokeLinejoin="round"
      />
      <path
        d="M44 50C54 52 63 47 67 39C57 36 47 41 44 50Z"
        stroke="currentColor"
        strokeWidth="1.75"
        fill="currentColor"
        fillOpacity="0.14"
        strokeLinejoin="round"
      />
      <path
        d="M52 40C43 34 40 24 44 17C53 20 57 30 52 40Z"
        stroke="currentColor"
        strokeWidth="1.75"
        fill="currentColor"
        fillOpacity="0.14"
        strokeLinejoin="round"
      />
      <path
        d="M64 28C72 30 79 26 83 19C75 16 68 20 64 28Z"
        stroke="currentColor"
        strokeWidth="1.75"
        fill="currentColor"
        fillOpacity="0.14"
        strokeLinejoin="round"
      />
      <circle cx="24" cy="74" r="2.2" fill="currentColor" fillOpacity="0.45" />
      <circle cx="69" cy="49" r="1.8" fill="currentColor" fillOpacity="0.35" />
    </svg>
  );
}

export function VintageCoinSVG({ className = "w-8 h-8" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <circle
        cx="24"
        cy="24"
        r="20"
        stroke="currentColor"
        strokeWidth="2.2"
        fill="currentColor"
        fillOpacity="0.1"
      />
      <circle
        cx="24"
        cy="24"
        r="15.5"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeDasharray="2.5 2.5"
      />
      <path
        d="M18 16H30M18 21.5H30M21.5 16C25 16 26.5 18.2 26.5 21.5C26.5 24.8 24.2 26.8 19.2 26.8L27.5 34"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function VintageReceiptSVG({ className = "w-14 h-14" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M16 10H48V54L42.5 50L37 54L32 50L27 54L21.5 50L16 54V10Z"
        fill="currentColor"
        fillOpacity="0.09"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M22 20H42" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M22 27H36" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M22 34H39" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path
        d="M22 41H30"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeDasharray="2 3"
      />
      <circle cx="40" cy="40" r="4" stroke="currentColor" strokeWidth="1.75" />
    </svg>
  );
}

export function PaperclipAccent({ className = "w-5 h-9" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M8 14V34C8 37.3137 10.6863 40 14 40C17.3137 40 20 37.3137 20 34V10C20 5.58172 16.4183 2 12 2C7.58172 2 4 5.58172 4 10V33"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
    </svg>
  );
}

export type StampTone = "settled" | "pending" | "due" | "rejected" | "neutral";

export function StampedBadge({
  tone,
  children,
  icon,
}: {
  tone: StampTone;
  children: React.ReactNode;
  icon?: React.ReactNode;
}) {
  const styles: Record<StampTone, string> = {
    settled: "border-[#3E7D58] bg-[#E5F2E9] text-[#1F5436]",
    pending: "border-[#C78314] bg-[#FEF3C7] text-[#854D0E]",
    due: "border-[#B33A2B] bg-[#FBEAE6] text-[#9A2A1D]",
    rejected: "border-[#9B2C42] bg-[#FCE8EC] text-[#7D1E31]",
    neutral: "border-[#8E7A5F] bg-[#F3EAD8] text-[#4E3E2F]",
  };

  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-sm border border-dashed font-mono-type text-[11px] font-bold tracking-wider uppercase ${styles[tone]}`}
    >
      {icon}
      <span>{children}</span>
    </span>
  );
}
