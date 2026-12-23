"use client";

import React from "react";
import { GlassCard } from "@/components/ui/glass";

export default function RootError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <GlassCard className="max-w-md w-full p-7 text-center">
        <h2 className="text-lg font-bold text-white mb-2">
          Something went wrong
        </h2>
        <p className="text-xs text-slate-400 mb-5 leading-relaxed">
          {error.message || "An unexpected error occurred. Your local quiz progress is preserved."}
        </p>
        <button
          type="button"
          onClick={reset}
          className="px-5 py-2.5 rounded-xl liquid-btn-primary text-white text-xs font-semibold transition-all active:scale-95"
        >
          Try Again
        </button>
      </GlassCard>
    </div>
  );
}
