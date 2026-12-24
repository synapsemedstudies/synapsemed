import React from "react";
import { GlassCard } from "@/components/ui/glass";

export default function QuizResultLoading() {
  return (
    <main className="w-full min-h-[calc(100vh-4rem)] px-4 sm:px-8 pt-8 pb-20 animate-pulse">
      <div className="flex flex-col gap-8 max-w-4xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="h-3.5 w-36 bg-sky-500/20 rounded" />
            <div className="h-8 w-64 bg-white/10 rounded-xl" />
          </div>
          <div className="flex gap-3">
            <div className="h-9 w-28 bg-white/10 rounded-xl" />
            <div className="h-9 w-28 bg-indigo-500/25 rounded-xl" />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <GlassCard key={i} className="p-4 space-y-3">
              <div className="h-3 w-20 bg-white/5 rounded" />
              <div className="h-8 w-16 bg-white/10 rounded-lg" />
            </GlassCard>
          ))}
        </div>

        <div className="flex flex-col gap-4">
          {[1, 2].map((i) => (
            <GlassCard key={i} className="p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div className="h-6 w-28 bg-white/10 rounded-full" />
                <div className="h-7 w-36 bg-white/5 rounded-xl" />
              </div>
              <div className="h-5 w-5/6 bg-white/10 rounded" />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {[1, 2, 3, 4].map((j) => (
                  <div key={j} className="h-10 bg-white/[0.04] rounded-xl" />
                ))}
              </div>
            </GlassCard>
          ))}
        </div>
      </div>
    </main>
  );
}
