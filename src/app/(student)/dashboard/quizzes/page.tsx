import React from "react";
import Link from "next/link";
import { GlassCard } from "@/components/ui/glass";
import { requireStudent } from "@/lib/auth";
import { db } from "@/db";
import { quizzes, quizQuestions, quizAttempts } from "@/db/schema";
import { eq, desc, inArray, and, sql } from "drizzle-orm";

interface QuizCardData {
  id: string;
  title: string;
  durationMinutes: number;
  questionCount: number;
  attempt?: {
    score: string;
    totalMarks: string;
    timeTakenSeconds: number;
  } | null;
}

async function getStudentQuizzes(studentId: string): Promise<{
  quizzes: QuizCardData[];
  loadError: boolean;
}> {
  try {
    const rawQuizzes = await db
      .select()
      .from(quizzes)
      .where(eq(quizzes.isPublished, true))
      .orderBy(desc(quizzes.createdAt));

    if (rawQuizzes.length === 0) {
      return { quizzes: [], loadError: false };
    }

    const quizIds = rawQuizzes.map((q) => q.id);

    const [questionCounts, studentAttempts] = await Promise.all([
      db
        .select({
          quizId: quizQuestions.quizId,
          count: sql<number>`count(*)::int`,
        })
        .from(quizQuestions)
        .where(inArray(quizQuestions.quizId, quizIds))
        .groupBy(quizQuestions.quizId),
      db
        .select({
          quizId: quizAttempts.quizId,
          score: quizAttempts.score,
          totalMarks: quizAttempts.totalMarks,
          timeTakenSeconds: quizAttempts.timeTakenSeconds,
        })
        .from(quizAttempts)
        .where(
          and(
            eq(quizAttempts.studentId, studentId),
            inArray(quizAttempts.quizId, quizIds)
          )
        ),
    ]);

    // Group question count by quizId from SQL aggregate
    const questionCountByQuiz = new Map<string, number>();
    for (const q of questionCounts) {
      questionCountByQuiz.set(q.quizId, q.count);
    }

    // Map student attempt by quizId
    const attemptByQuiz = new Map<string, (typeof studentAttempts)[0]>();
    for (const att of studentAttempts) {
      if (!attemptByQuiz.has(att.quizId)) {
        attemptByQuiz.set(att.quizId, att);
      }
    }

    return {
      quizzes: rawQuizzes.map((q) => {
        const att = attemptByQuiz.get(q.id);
        return {
          id: q.id,
          title: q.title,
          durationMinutes: q.durationMinutes,
          questionCount: questionCountByQuiz.get(q.id) || 0,
          attempt: att
            ? {
                score: att.score,
                totalMarks: att.totalMarks,
                timeTakenSeconds: att.timeTakenSeconds,
              }
            : null,
        };
      }),
      loadError: false,
    };
  } catch (err) {
    console.error("Failed to fetch student quizzes:", err);
    if (process.env.NODE_ENV !== "development") {
      return { quizzes: [], loadError: true };
    }
    // Fallback sample data strictly for local dev when DB is offline
    return {
      quizzes: [
        {
          id: "sample-quiz-01",
          title: "Cardiovascular Diagnostics & Murmurs Mastery",
          durationMinutes: 15,
          questionCount: 3,
          attempt: {
            score: "8.00",
            totalMarks: "12.00",
            timeTakenSeconds: 342,
          },
        },
        {
          id: "sample-quiz-02",
          title: "Heart Failure with Reduced Ejection Fraction (GDMT)",
          durationMinutes: 20,
          questionCount: 4,
          attempt: null,
        },
        {
          id: "sample-quiz-03",
          title: "Glomerulonephritis: Nephrotic vs Nephritic Syndromes",
          durationMinutes: 15,
          questionCount: 3,
          attempt: null,
        },
      ],
      loadError: false,
    };
  }
}

export default async function QuizzesPage() {
  const student = await requireStudent();
  const { quizzes: quizList, loadError } = await getStudentQuizzes(student.id);

  return (
    <main className="w-full min-h-[calc(100vh-4rem)] px-4 sm:px-8 pb-20">
      <div className="flex flex-col w-full max-w-7xl mx-auto pt-6 sm:pt-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="font-['Space_Grotesk'] text-2xl sm:text-3xl font-bold text-white tracking-tight">
              Medical Quiz Center
            </h1>
            <p className="text-slate-400 text-xs sm:text-sm mt-1">
              Timed clinical scenarios with negative marking and instant scoring.
            </p>
          </div>
        </div>

        {/* Error State Banner */}
        {loadError && (
          <GlassCard className="p-6 border border-rose-500/30 bg-rose-500/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <span className="material-symbols-outlined text-rose-400 text-[24px] shrink-0">
                cloud_off
              </span>
              <div>
                <h2 className="font-['Space_Grotesk'] font-bold text-white text-sm">
                  Unable to load quizzes right now
                </h2>
                <p className="text-xs text-rose-200/80 mt-0.5">
                  We couldn&apos;t connect to the quiz server. Please refresh the page in a moment.
                </p>
              </div>
            </div>
            <Link
              href="/dashboard/quizzes"
              className="px-4 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/30 text-white text-xs font-semibold shrink-0"
            >
              Retry
            </Link>
          </GlassCard>
        )}

        {/* Empty State */}
        {!loadError && quizList.length === 0 && (
          <GlassCard className="p-10 sm:p-12 flex flex-col items-center justify-center text-center gap-3 max-w-2xl mx-auto w-full">
            <div className="w-14 h-14 rounded-2xl bg-sky-500/15 border border-sky-400/25 text-sky-300 flex items-center justify-center">
              <span className="material-symbols-outlined text-[30px]">quiz</span>
            </div>
            <h2 className="font-['Space_Grotesk'] text-lg font-bold text-white">
              No quizzes published yet
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 max-w-md leading-relaxed">
              There are no timed quizzes available right now. Once faculty publish quizzes for your batch, they will appear here.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 mt-2">
              <Link
                href="/dashboard/pyq"
                className="px-4 py-2 rounded-xl liquid-btn-primary text-white text-xs font-['Space_Grotesk'] font-semibold flex items-center gap-1.5"
              >
                <span className="material-symbols-outlined text-[16px]">history_edu</span>
                <span>Browse PYQ Bank</span>
              </Link>
              <Link
                href="/dashboard"
                className="px-4 py-2 rounded-xl liquid-glass-subtle hover:border-white/20 text-slate-200 text-xs font-['Space_Grotesk'] font-semibold"
              >
                Back to Dashboard
              </Link>
            </div>
          </GlassCard>
        )}

        {/* Quiz Grid Cards */}
        {!loadError && quizList.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {quizList.map((quiz) => {
            const hasAttempt = !!quiz.attempt;

            return (
              <GlassCard
                key={quiz.id}
                className="p-6 flex flex-col justify-between hover:border-white/30 hover:-translate-y-1 transition-all duration-300 group"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold ${
                        hasAttempt
                          ? "bg-emerald-500/20 text-emerald-300 border border-emerald-400/30"
                          : "liquid-pill-active text-indigo-200"
                      }`}
                    >
                      {hasAttempt ? "Completed" : "New Exam"}
                    </span>

                    <span className="text-xs text-slate-400 font-mono flex items-center gap-1">
                      <span className="material-symbols-outlined text-[15px]">
                        timer
                      </span>
                      {quiz.durationMinutes} mins
                    </span>
                  </div>

                  <h3 className="font-['Space_Grotesk'] font-bold text-lg text-white mb-2 group-hover:text-sky-200 transition-colors">
                    {quiz.title}
                  </h3>

                  <p className="text-xs text-slate-300 leading-relaxed mb-4">
                    {quiz.questionCount > 0
                      ? `${quiz.questionCount} high-yield clinical questions (+4 / -1 marking scheme).`
                      : "Clinical scenarios with step-by-step diagnostic rationales."}
                  </p>
                </div>

                <div className="pt-4 border-t border-white/[0.08] flex items-center justify-between">
                  {hasAttempt ? (
                    <div>
                      <span className="text-[11px] text-slate-400 block font-mono">
                        Score:{" "}
                        <strong className="text-emerald-300 font-bold">
                          {quiz.attempt?.score} / {quiz.attempt?.totalMarks}
                        </strong>
                      </span>
                    </div>
                  ) : (
                    <span className="text-[11px] text-slate-400 font-mono">
                      Not attempted yet
                    </span>
                  )}

                  <div className="flex items-center gap-2">
                    {hasAttempt && (
                      <Link
                        href={`/dashboard/quizzes/${quiz.id}/result`}
                        className="px-3 py-1.5 rounded-xl liquid-glass-subtle text-xs font-semibold text-slate-300 hover:text-white"
                      >
                        Results
                      </Link>
                    )}

                    <Link
                      href={`/dashboard/quizzes/${quiz.id}/take`}
                      className="px-4 py-1.5 rounded-xl liquid-btn-primary text-white text-xs font-['Space_Grotesk'] font-semibold flex items-center gap-1"
                    >
                      <span>{hasAttempt ? "Retake" : "Start Quiz"}</span>
                      <span className="material-symbols-outlined text-[15px]">
                        arrow_forward
                      </span>
                    </Link>
                  </div>
                </div>
              </GlassCard>
            );
          })}
        </div>
        )}
      </div>
    </main>
  );
}
