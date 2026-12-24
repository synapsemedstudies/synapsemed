import React from "react";
import { GlassCard } from "@/components/ui/glass";

export default function QuizTakeLoading() {
  return (
    <main className="w-full min-h-[calc(100vh-4rem)] px-4 sm:px-8 pt-6 pb-20 animate-pulse">
      <div className="max-w-5xl mx-auto flex flex-col gap-6">
        {/* Top Timer Bar Skeleton */}
        <GlassCard className="p-3.5 flex items-center justify-between gap-3">
          <div className="h-5 w-48 bg-white/10 rounded-lg" />
          <div className="flex items-center gap-2">
            <div className="h-8 w-20 bg-sky-500/20 rounded-full" />
            <div className="h-8 w-20 bg-indigo-500/25 rounded-xl" />
          </div>
        </GlassCard>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8">
            <GlassCard className="p-6 flex flex-col gap-5">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <div className="h-6 w-32 bg-white/10 rounded-full" />
                <div className="h-4 w-16 bg-white/5 rounded" />
              </div>
              <div className="h-24 w-full bg-white/[0.06] rounded-xl" />
              <div className="flex flex-col gap-3">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-14 w-full bg-white/[0.04] rounded-xl" />
                ))}
              </div>
            </GlassCard>
          </div>
          <div className="hidden lg:block lg:col-span-4">
            <GlassCard className="p-5">
              <div className="h-4 w-32 bg-white/10 rounded mb-4" />
              <div className="grid grid-cols-5 gap-2">
                {Array.from({ length: 10 }).map((_, i) => (
                  <div key={i} className="h-10 rounded-xl bg-white/5" />
                ))}
              </div>
            </GlassCard>
          </div>
        </div>
      </div>
    </main>
  );
}
