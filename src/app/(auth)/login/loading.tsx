import React from "react";
import { GlassCard } from "@/components/ui/glass";

export default function LoginLoading() {
  return (
    <div className="min-h-screen flex flex-col justify-center items-center px-4 py-8 sm:py-12 animate-pulse">
      <div className="w-full max-w-md my-auto">
        <div className="flex flex-col items-center mb-8">
          <div className="w-14 h-14 rounded-2xl bg-white/10 mb-4" />
          <div className="h-8 w-40 bg-white/10 rounded-xl" />
        </div>

        <GlassCard className="p-7 flex flex-col gap-4">
          <div className="space-y-2 mb-2">
            <div className="h-6 w-36 bg-white/10 rounded-lg" />
            <div className="h-3.5 w-52 bg-white/5 rounded" />
          </div>
          <div className="space-y-1.5">
            <div className="h-3 w-24 bg-white/5 rounded" />
            <div className="h-11 w-full bg-white/[0.06] rounded-xl" />
          </div>
          <div className="space-y-1.5">
            <div className="h-3 w-20 bg-white/5 rounded" />
            <div className="h-11 w-full bg-white/[0.06] rounded-xl" />
          </div>
          <div className="mt-2 h-11 w-full bg-indigo-500/25 rounded-xl" />
          <div className="h-3.5 w-44 bg-white/5 rounded mx-auto mt-2" />
        </GlassCard>
      </div>
    </div>
  );
}
