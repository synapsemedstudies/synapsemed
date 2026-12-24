import React from "react";

export default function RootLoading() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 gap-3">
      <div className="w-9 h-9 rounded-full border-2 border-indigo-400 border-t-transparent animate-spin" />
      <p className="text-xs font-['Space_Grotesk'] text-slate-400">Loading...</p>
    </div>
  );
}
