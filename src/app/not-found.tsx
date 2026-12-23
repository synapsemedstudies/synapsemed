import React from "react";
import Link from "next/link";
import { GlassCard } from "@/components/ui/glass";

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-12">
      <GlassCard className="p-8 sm:p-10 max-w-md w-full text-center flex flex-col items-center gap-3">
        <div className="w-14 h-14 rounded-2xl bg-indigo-500/15 border border-indigo-400/25 text-indigo-300 flex items-center justify-center">
          <span className="material-symbols-outlined text-[30px]">search_off</span>
        </div>
        <h1 className="font-['Space_Grotesk'] text-2xl font-bold text-white">
          Page not found
        </h1>
        <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
          The page you are looking for does not exist or may have been moved.
        </p>
        <div className="flex items-center gap-3 mt-2">
          <Link
            href="/"
            className="px-5 py-2 rounded-xl liquid-btn-primary text-white text-xs font-['Space_Grotesk'] font-semibold"
          >
            Go Home
          </Link>
          <Link
            href="/dashboard"
            className="px-4 py-2 rounded-xl liquid-glass-subtle hover:border-white/20 text-slate-200 text-xs font-['Space_Grotesk'] font-semibold"
          >
            Dashboard
          </Link>
        </div>
      </GlassCard>
    </div>
  );
}
