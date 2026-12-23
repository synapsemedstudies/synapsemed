"use client";

import React, { useMemo, useState } from "react";
import { GlassCard, ReadingSurface } from "@/components/ui/glass";
import { FormattedContent } from "@/components/ui/formatted-content";
import type { PYQQuestion } from "@/db/schema";

interface PYQQuestionListProps {
  questions: PYQQuestion[];
  loading: boolean;
  onEdit: (question: PYQQuestion) => void;
  onDelete: (questionId: string) => Promise<void>;
}

export function PYQQuestionList({
  questions,
  loading,
  onEdit,
  onDelete,
}: PYQQuestionListProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<"all" | "laq" | "saq" | "case">("all");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const filteredQuestions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return questions.filter((item) => {
      if (typeFilter !== "all" && item.questionType !== typeFilter) return false;
      if (!q) return true;
      return (
        item.questionText.toLowerCase().includes(q) ||
        item.modelAnswer.toLowerCase().includes(q) ||
        item.repeatYears.toLowerCase().includes(q) ||
        (item.examName || "").toLowerCase().includes(q)
      );
    });
  }, [questions, searchQuery, typeFilter]);

  const handleConfirmDelete = async (id: string) => {
    setDeletingId(id);
    await onDelete(id);
    setDeletingId(null);
    setConfirmDeleteId(null);
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-1">
        <h3 className="text-sm font-['Space_Grotesk'] font-bold text-white uppercase tracking-wider">
          Existing Questions ({filteredQuestions.length}
          {filteredQuestions.length !== questions.length ? ` of ${questions.length}` : ""})
        </h3>
        {loading && (
          <span className="text-xs text-indigo-300 animate-pulse">Loading...</span>
        )}
      </div>

      {/* Search & Type Filter */}
      {questions.length > 0 && (
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <span className="material-symbols-outlined text-[16px] text-slate-400 absolute left-3 top-1/2 -translate-y-1/2">
              search
            </span>
            <input
              type="text"
              placeholder="Search questions, answers, exam name, or year..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-[#0c0e1a]/80 border border-white/10 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-400"
            />
          </div>
          <div className="flex items-center gap-1 bg-white/5 p-1 rounded-xl border border-white/10 overflow-x-auto max-w-full sm:shrink-0">
            {(["all", "laq", "saq", "case"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTypeFilter(t)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold uppercase transition-colors ${
                  typeFilter === t
                    ? "bg-indigo-600 text-white"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
      )}

      {questions.length === 0 && !loading && (
        <GlassCard className="p-6 text-center text-slate-400 text-xs">
          No PYQ questions added for this chapter yet. Use the form above to add the first question!
        </GlassCard>
      )}

      {questions.length > 0 && filteredQuestions.length === 0 && (
        <GlassCard className="p-6 text-center text-slate-400 text-xs">
          No questions match your current search/filter.
        </GlassCard>
      )}

      <div className="flex flex-col gap-3">
        {filteredQuestions.map((q) => (
          <ReadingSurface key={q.id} className="p-4 flex flex-col gap-2.5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-['Space_Grotesk'] font-bold uppercase ${
                    q.questionType === "laq"
                      ? "bg-indigo-500/20 text-indigo-300 border border-indigo-500/30"
                      : q.questionType === "case"
                      ? "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                      : "bg-sky-500/20 text-sky-300 border border-sky-500/30"
                  }`}
                >
                  {q.questionType === "laq"
                    ? "Long Essay (LAQ)"
                    : q.questionType === "case"
                    ? "Clinical Case"
                    : "Short Note (SAQ)"}
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/10 font-bold text-slate-200">
                  {q.marks} Marks
                </span>
                {q.examName && (
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-slate-300">
                    {q.examName}
                  </span>
                )}
                {q.repeatYears && (
                  <span className="inline-flex items-center gap-1 text-[10px] text-sky-300 font-['Space_Grotesk']">
                    <span className="material-symbols-outlined text-[12px] text-sky-400">
                      history
                    </span>
                    <span>{q.repeatYears}</span>
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => onEdit(q)}
                  className="text-slate-400 hover:text-indigo-300 transition-colors p-1"
                  title="Edit question"
                >
                  <span className="material-symbols-outlined text-[16px]">edit</span>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(confirmDeleteId === q.id ? null : q.id)}
                  className="text-slate-400 hover:text-rose-400 transition-colors p-1"
                  title="Delete question"
                >
                  <span className="material-symbols-outlined text-[16px]">delete</span>
                </button>
              </div>
            </div>

            {confirmDeleteId === q.id && (
              <div className="px-3 py-2 rounded-lg bg-rose-500/10 border border-rose-500/30 flex items-center justify-between gap-2 text-xs">
                <span className="text-rose-200">Delete this PYQ permanently?</span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(null)}
                    className="px-2.5 py-1 rounded bg-white/10 hover:bg-white/15 text-[11px] text-slate-200"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={deletingId === q.id}
                    onClick={() => handleConfirmDelete(q.id)}
                    className="px-2.5 py-1 rounded bg-rose-600 hover:bg-rose-500 text-[11px] font-semibold text-white disabled:opacity-50"
                  >
                    {deletingId === q.id ? "Deleting..." : "Confirm Delete"}
                  </button>
                </div>
              </div>
            )}

            <div className="text-xs font-semibold text-white leading-relaxed">
              <FormattedContent content={q.questionText} />
            </div>

            <details className="mt-1 group">
              <summary className="text-[11px] font-semibold text-indigo-400 cursor-pointer select-none hover:underline inline-flex items-center gap-1">
                <span>View Model Answer</span>
              </summary>
              <div className="mt-2.5 pt-2.5 border-t border-white/10 text-xs bg-black/20 p-3 rounded-lg">
                <FormattedContent content={q.modelAnswer} />
              </div>
            </details>
          </ReadingSurface>
        ))}
      </div>
    </div>
  );
}
