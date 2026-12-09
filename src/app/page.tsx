"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useLanguage } from "@/components/LanguageContext";

export default function Home() {
  const router = useRouter();
  const { t } = useLanguage();
  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => router.replace(d.user ? "/dashboard" : "/login"))
      .catch(() => router.replace("/login"));
  }, [router]);
  return (
    <div className="min-h-screen flex items-center justify-center text-[#5E4B3B] font-serif-editorial text-lg">
      {t.loadingLedger}
    </div>
  );
}
