"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import InstallAppButton from "@/components/InstallAppButton";
import { LanguageTogglePill, useLanguage } from "@/components/LanguageContext";
import { BotanicalSprigSVG, PaperclipAccent, VintageCoinSVG } from "@/components/VintageArtwork";
import { LANG_PROMPT_SESSION_KEY } from "@/lib/i18n";

export default function LoginPage() {
  const router = useRouter();
  const { t } = useLanguage();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    router.prefetch("/dashboard");
  }, [router]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Login failed");
        setLoading(false);
        return;
      }
      if (typeof window !== "undefined") {
        window.sessionStorage.setItem(LANG_PROMPT_SESSION_KEY, "1");
      }
      router.replace("/dashboard");
    } catch {
      setError(t.networkError);
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-8">
      <div className="relative w-full max-w-md ledger-card ledger-paper rounded-2xl border-2 border-[#C7B38E] shadow-[0_14px_38px_rgba(43,33,24,0.16)] p-6 sm:p-8 overflow-hidden">
        {/* Decorative top manila binding strip */}
        <div className="absolute inset-x-0 top-0 h-2 bg-gradient-to-r from-[#C65B3F] via-[#D99B26] to-[#4A7C59]" />

        {/* Paperclip & botanical sprig */}
        <div className="pointer-events-none absolute top-3 right-5 text-[#7A6A55] opacity-70">
          <PaperclipAccent className="w-5 h-10" />
        </div>
        <div className="pointer-events-none absolute -bottom-4 -left-4 text-[#4A7C59] opacity-20">
          <BotanicalSprigSVG className="w-28 h-28" />
        </div>

        <div className="flex justify-end mb-2 relative z-10 pr-6">
          <LanguageTogglePill />
        </div>

        <div className="text-center mb-7 relative z-10">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl border-2 border-dashed border-[#8E734A] bg-[#F3DFB8] text-[#7A4B12] mb-3 shadow-sm">
            <VintageCoinSVG className="w-9 h-9" />
          </div>
          <h1 className="font-serif-editorial text-3xl font-bold text-[#2B2118] tracking-tight">
            {t.appName}
          </h1>
          <p className="text-[#5E4B3B] text-sm mt-1">{t.loginWelcome}</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 relative z-10">
          <div>
            <label
              htmlFor="login-username"
              className="block text-sm font-semibold text-[#2B2118] mb-1.5"
            >
              {t.usernameLabel}
            </label>
            <input
              id="login-username"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-[#C7B38E] bg-[#FFFDF8] text-[#2B2118] placeholder:text-[#8E7A5F] focus:border-[#1F4E5F] focus:ring-2 focus:ring-[#1F4E5F]/20 outline-none"
              placeholder={t.usernamePlaceholder}
              autoComplete="username"
              required
              autoFocus
            />
          </div>
          <div>
            <label
              htmlFor="login-password"
              className="block text-sm font-semibold text-[#2B2118] mb-1.5"
            >
              {t.passwordLabel}
            </label>
            <input
              id="login-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-[#C7B38E] bg-[#FFFDF8] text-[#2B2118] placeholder:text-[#8E7A5F] focus:border-[#1F4E5F] focus:ring-2 focus:ring-[#1F4E5F]/20 outline-none"
              placeholder="••••••••"
              autoComplete="current-password"
              required
            />
          </div>
          {error && (
            <div
              role="alert"
              className="text-sm text-[#9A2A1D] bg-[#FBEAE6] border border-[#E7B9B0] rounded-lg px-3 py-2"
            >
              {error}
            </div>
          )}
          <button
            type="submit"
            disabled={loading}
            className="w-full min-h-[46px] py-2.5 rounded-xl bg-[#1F4E5F] hover:bg-[#163B48] text-[#FAF5EA] font-semibold transition shadow-sm disabled:opacity-60"
          >
            {loading ? t.signingInBtn : t.signInBtn}
          </button>
        </form>

        <p className="text-[11px] font-mono-type text-center text-[#5E4B3B] mt-3 relative z-10">
          {t.loginLanguageHint}
        </p>

        <div className="relative z-10">
          <InstallAppButton variant="card" />
        </div>
      </div>
    </div>
  );
}
