"use client";

import React from "react";
import Link from "next/link";
import { GlassCard } from "@/components/ui/glass";

export default function StudentDashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="max-w-lg mx-auto py-16 px-4">
      <GlassCard className="p-7 text-center">
        <h2 className="font-['Space_Grotesk'] text-xl font-bold text-white mb-2">
          Unable to load this section
        </h2>
        <p className="text-xs sm:text-sm text-slate-400 mb-6 leading-relaxed">
          {error.message || "A temporary connection issue occurred. Your saved quiz answers remain safe on this device."}
        </p>
        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={reset}
            className="px-4 py-2 rounded-xl liquid-btn-primary text-white text-xs font-['Space_Grotesk'] font-semibold active:scale-95 transition-all"
          >
            Retry
          </button>
          <Link
            href="/dashboard"
            className="px-4 py-2 rounded-xl liquid-glass-subtle text-slate-300 hover:text-white text-xs font-semibold transition-colors"
          >
            Back to Dashboard
          </Link>
        </div>
      </GlassCard>
    </div>
  );
}
