import React from "react";
import { GlassCard } from "@/components/ui/glass";

export default function AdminQuizzesLoading() {
  return (
    <div className="flex flex-col gap-6 animate-pulse">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="h-8 w-48 bg-white/10 rounded-xl" />
          <div className="h-4 w-72 bg-white/5 rounded-lg" />
        </div>
        <div className="h-10 w-36 bg-indigo-500/25 rounded-xl" />
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="h-9 w-60 bg-white/5 rounded-xl" />
        <div className="h-9 w-full sm:w-72 bg-white/5 rounded-xl" />
      </div>

      <div className="grid grid-cols-1 gap-4">
        {[1, 2, 3].map((i) => (
          <GlassCard key={i} className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-2.5 flex-1">
              <div className="flex items-center gap-2">
                <div className="h-5 w-14 bg-white/10 rounded-full" />
                <div className="h-5 w-20 bg-white/5 rounded-full" />
              </div>
              <div className="h-5 w-2/3 bg-white/10 rounded-lg" />
              <div className="flex gap-4">
                <div className="h-3.5 w-20 bg-white/5 rounded" />
                <div className="h-3.5 w-16 bg-white/5 rounded" />
                <div className="h-3.5 w-20 bg-white/5 rounded" />
              </div>
            </div>
            <div className="flex gap-2">
              <div className="h-8 w-20 bg-white/10 rounded-lg" />
              <div className="h-8 w-24 bg-white/10 rounded-lg" />
              <div className="h-8 w-16 bg-white/10 rounded-lg" />
            </div>
          </GlassCard>
        ))}
      </div>
    </div>
  );
}
