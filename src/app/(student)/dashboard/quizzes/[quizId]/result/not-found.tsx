import React from "react";
import Link from "next/link";
import { GlassCard } from "@/components/ui/glass";

export default function QuizResultNotFound() {
  return (
    <main className="w-full min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-12">
      <GlassCard className="p-8 sm:p-10 max-w-md w-full text-center flex flex-col items-center gap-3">
        <div className="w-14 h-14 rounded-2xl bg-amber-500/15 border border-amber-400/25 text-amber-300 flex items-center justify-center">
          <span className="material-symbols-outlined text-[30px]">assignment_late</span>
        </div>
        <h1 className="font-['Space_Grotesk'] text-xl font-bold text-white">
          No quiz attempt found
        </h1>
        <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
          You haven&apos;t submitted an attempt for this quiz yet, or the quiz no longer exists.
        </p>
        <Link
          href="/dashboard/quizzes"
          className="mt-2 px-5 py-2 rounded-xl liquid-btn-primary text-white text-xs font-['Space_Grotesk'] font-semibold flex items-center gap-1.5"
        >
          <span className="material-symbols-outlined text-[16px]">arrow_back</span>
          <span>Back to Quiz Center</span>
        </Link>
      </GlassCard>
    </main>
  );
}
