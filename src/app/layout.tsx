import type { Metadata } from "next";
import { Suspense } from "react";
import { AmbientBackdrop } from "@/components/ui/glass";
import { RouteProgressBar } from "@/components/ui/route-progress-bar";
import "./globals.css";

export const metadata: Metadata = {
  title: "SynapseMed — Medical PYQ & Quiz Portal",
  description: "Medical college previous year university questions (PYQs) with structured model answers and timed MCQ quizzes.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=swap"
        />
      </head>
      <body className="bg-[#07080f] text-[#e2e8f0] font-sans antialiased min-h-screen relative overflow-x-hidden selection:bg-indigo-500/40 selection:text-white">
        <Suspense fallback={null}>
          <RouteProgressBar />
        </Suspense>
        <AmbientBackdrop />
        <div className="relative z-10 flex min-h-screen flex-col">
          {children}
        </div>
      </body>
    </html>
  );
}
