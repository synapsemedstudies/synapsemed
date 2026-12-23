import React from "react";
import Link from "next/link";
import { GlassCard } from "@/components/ui/glass";

export default function QuizNotFound() {
  return (
    <main className="w-full min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-12">
      <GlassCard className="p-8 sm:p-10 max-w-md w-full text-center flex flex-col items-center gap-3">
        <div className="w-14 h-14 rounded-2xl bg-sky-500/15 border border-sky-400/25 text-sky-300 flex items-center justify-center">
          <span className="material-symbols-outlined text-[30px]">quiz</span>
        </div>
        <h1 className="font-['Space_Grotesk'] text-xl font-bold text-white">
          Quiz not found
        </h1>
        <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
          This quiz may have been removed or is not currently published for students.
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
