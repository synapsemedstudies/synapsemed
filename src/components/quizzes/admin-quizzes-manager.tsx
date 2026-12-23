"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { GlassCard, ReadingSurface } from "@/components/ui/glass";
import {
  toggleQuizPublished,
  updateQuizMeta,
  deleteQuiz,
  getAdminQuizPreview,
  type AdminQuizSummary,
} from "@/actions/quizzes";
import type { Quiz, QuizQuestion } from "@/db/schema";
import { cn } from "@/lib/utils";

interface AdminQuizzesManagerProps {
  initialQuizzes: AdminQuizSummary[];
}

export function AdminQuizzesManager({ initialQuizzes }: AdminQuizzesManagerProps) {
  const [quizList, setQuizList] = useState<AdminQuizSummary[]>(initialQuizzes);
  const [filter, setFilter] = useState<"all" | "live" | "draft">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Edit metadata modal/inline state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDuration, setEditDuration] = useState(15);
  const [editBatchId, setEditBatchId] = useState("batch-2025");
  const [editPublished, setEditPublished] = useState(true);

  // Delete confirm state
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Preview modal state
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewQuiz, setPreviewQuiz] = useState<Quiz | null>(null);
  const [previewQuestions, setPreviewQuestions] = useState<QuizQuestion[]>([]);

  const counts = useMemo(() => {
    const live = quizList.filter((q) => q.isPublished).length;
    return { all: quizList.length, live, draft: quizList.length - live };
  }, [quizList]);

  const filteredQuizzes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return quizList.filter((item) => {
      if (filter === "live" && !item.isPublished) return false;
      if (filter === "draft" && item.isPublished) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        (item.batchId || "").toLowerCase().includes(q)
      );
    });
  }, [quizList, filter, searchQuery]);

  const handleTogglePublished = async (quiz: AdminQuizSummary) => {
    const nextState = !quiz.isPublished;
    setBusyId(quiz.id);
    setStatusMessage(null);
    const res = await toggleQuizPublished(quiz.id, nextState);
    setBusyId(null);

    if (res.success) {
      setQuizList((prev) =>
        prev.map((q) => (q.id === quiz.id ? { ...q, isPublished: nextState } : q))
      );
      setStatusMessage({
        type: "success",
        text: `"${quiz.title}" is now ${nextState ? "Live for students" : "saved as Draft"}.`,
      });
    } else {
      setStatusMessage({
        type: "error",
        text: res.error || "Failed to update quiz status.",
      });
    }
  };

  const startEdit = (quiz: AdminQuizSummary) => {
    setEditingId(quiz.id);
    setEditTitle(quiz.title);
    setEditDuration(quiz.durationMinutes);
    setEditBatchId(quiz.batchId || "batch-2025");
    setEditPublished(quiz.isPublished);
    setConfirmDeleteId(null);
  };

  const handleSaveEdit = async (e: React.FormEvent, quizId: string) => {
    e.preventDefault();
    setBusyId(quizId);
    setStatusMessage(null);
    const res = await updateQuizMeta({
      id: quizId,
      title: editTitle,
      durationMinutes: editDuration,
      batchId: editBatchId,
      isPublished: editPublished,
    });
    setBusyId(null);

    if (res.success && res.data) {
      setQuizList((prev) =>
        prev.map((q) =>
          q.id === quizId
            ? {
                ...q,
                title: res.data!.title,
                durationMinutes: res.data!.durationMinutes,
                batchId: res.data!.batchId,
                isPublished: res.data!.isPublished,
              }
            : q
        )
      );
      setEditingId(null);
      setStatusMessage({ type: "success", text: `Updated "${res.data.title}".` });
    } else {
      setStatusMessage({ type: "error", text: res.error || "Failed to update quiz." });
    }
  };

  const handleDelete = async (quiz: AdminQuizSummary) => {
    setBusyId(quiz.id);
    setStatusMessage(null);
    const res = await deleteQuiz(quiz.id);
    setBusyId(null);

    if (res.success) {
      setQuizList((prev) => prev.filter((q) => q.id !== quiz.id));
      setConfirmDeleteId(null);
      setStatusMessage({ type: "success", text: `Deleted "${quiz.title}".` });
    } else {
      setStatusMessage({ type: "error", text: res.error || "Failed to delete quiz." });
    }
  };

  const handleOpenPreview = async (quizId: string) => {
    setPreviewOpen(true);
    setPreviewLoading(true);
    setPreviewQuiz(null);
    setPreviewQuestions([]);
    const res = await getAdminQuizPreview(quizId);
    setPreviewLoading(false);

    if (res.success && res.quiz) {
      setPreviewQuiz(res.quiz);
      setPreviewQuestions(res.questions || []);
    } else {
      setPreviewOpen(false);
      setStatusMessage({
        type: "error",
        text: res.error || "Failed to load quiz preview.",
      });
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-['Space_Grotesk'] text-2xl sm:text-3xl font-bold text-white tracking-tight">
            Quizzes Manager
          </h1>
          <p className="text-slate-400 text-xs sm:text-sm mt-1">
            View live and draft quizzes, preview questions, edit details, or publish/unpublish.
          </p>
        </div>

        <Link
          href="/admin/quizzes/new"
          className="px-4 py-2.5 rounded-xl liquid-btn-primary text-white text-xs font-['Space_Grotesk'] font-semibold hover:brightness-110 active:scale-95 transition-all flex items-center gap-2 self-start sm:self-auto"
        >
          <span className="material-symbols-outlined text-[18px]">add_circle</span>
          <span>Create New Quiz</span>
        </Link>
      </div>

      {/* Status Banner */}
      {statusMessage && (
        <div
          className={cn(
            "px-4 py-3 rounded-xl border text-xs font-medium flex items-center justify-between gap-3",
            statusMessage.type === "success"
              ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
              : "bg-rose-500/10 border-rose-500/30 text-rose-300"
          )}
        >
          <span>{statusMessage.text}</span>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            className="text-[11px] uppercase hover:underline opacity-80"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Filter Tabs & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-white/5 border border-white/10 self-start">
          {(
            [
              { key: "all", label: `All (${counts.all})` },
              { key: "live", label: `Live (${counts.live})` },
              { key: "draft", label: `Drafts (${counts.draft})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key)}
              className={cn(
                "px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors",
                filter === tab.key
                  ? "bg-indigo-600 text-white"
                  : "text-slate-400 hover:text-white"
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <span className="material-symbols-outlined text-[16px] text-slate-400 absolute left-3 top-1/2 -translate-y-1/2">
            search
          </span>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by title or batch..."
            className="w-full h-9 pl-9 pr-3 rounded-xl bg-[#0c0e1a]/80 border border-white/10 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-400"
          />
        </div>
      </div>

      {/* Empty States */}
      {quizList.length === 0 ? (
        <GlassCard className="p-10 flex flex-col items-center justify-center text-center gap-3">
          <div className="w-14 h-14 rounded-2xl bg-indigo-500/15 border border-indigo-400/25 text-indigo-300 flex items-center justify-center">
            <span className="material-symbols-outlined text-[30px]">assignment</span>
          </div>
          <h2 className="font-['Space_Grotesk'] text-lg font-bold text-white">
            No quizzes created yet
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 max-w-md">
            Create your first quiz using the interactive builder or by uploading an Excel spreadsheet.
          </p>
          <Link
            href="/admin/quizzes/new"
            className="mt-2 px-5 py-2.5 rounded-xl liquid-btn-primary text-white text-xs font-['Space_Grotesk'] font-semibold"
          >
            Create First Quiz
          </Link>
        </GlassCard>
      ) : filteredQuizzes.length === 0 ? (
        <GlassCard className="p-8 text-center text-slate-400 text-xs">
          No quizzes match your current filter or search.
        </GlassCard>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {filteredQuizzes.map((quiz) => {
            const isEditing = editingId === quiz.id;
            const isConfirmingDelete = confirmDeleteId === quiz.id;
            const isBusy = busyId === quiz.id;

            return (
              <GlassCard key={quiz.id} className="p-5 flex flex-col gap-4">
                {isEditing ? (
                  <form
                    onSubmit={(e) => handleSaveEdit(e, quiz.id)}
                    className="flex flex-col gap-3"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                      <div className="sm:col-span-6">
                        <label className="text-[11px] font-semibold text-slate-300 block mb-1">
                          Quiz Title
                        </label>
                        <input
                          type="text"
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          required
                          className="w-full h-9 px-3 rounded-lg bg-[#0c0e1a]/80 border border-white/10 text-xs text-white focus:outline-none focus:border-indigo-400"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="text-[11px] font-semibold text-slate-300 block mb-1">
                          Minutes
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={360}
                          value={editDuration}
                          onChange={(e) => setEditDuration(Number(e.target.value))}
                          required
                          className="w-full h-9 px-3 rounded-lg bg-[#0c0e1a]/80 border border-white/10 text-xs text-white focus:outline-none focus:border-indigo-400"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="text-[11px] font-semibold text-slate-300 block mb-1">
                          Batch ID
                        </label>
                        <input
                          type="text"
                          value={editBatchId}
                          onChange={(e) => setEditBatchId(e.target.value)}
                          className="w-full h-9 px-3 rounded-lg bg-[#0c0e1a]/80 border border-white/10 text-xs text-white font-mono focus:outline-none focus:border-indigo-400"
                        />
                      </div>
                      <div className="sm:col-span-2 flex items-end">
                        <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer h-9">
                          <input
                            type="checkbox"
                            checked={editPublished}
                            onChange={(e) => setEditPublished(e.target.checked)}
                            className="rounded border-white/20 bg-white/10"
                          />
                          <span>Live</span>
                        </label>
                      </div>
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-slate-300"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={isBusy}
                        className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white disabled:opacity-50"
                      >
                        {isBusy ? "Saving..." : "Save Changes"}
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex flex-col gap-1.5 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={cn(
                            "px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border",
                            quiz.isPublished
                              ? "bg-emerald-500/15 text-emerald-300 border-emerald-400/30"
                              : "bg-amber-500/15 text-amber-300 border-amber-400/30"
                          )}
                        >
                          {quiz.isPublished ? "Live" : "Draft"}
                        </span>
                        {quiz.batchId && (
                          <span className="px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-[10px] font-mono text-slate-300">
                            {quiz.batchId}
                          </span>
                        )}
                      </div>
                      <h3 className="font-['Space_Grotesk'] text-base font-bold text-white truncate">
                        {quiz.title}
                      </h3>
                      <div className="flex items-center gap-4 text-xs text-slate-400 font-mono flex-wrap">
                        <span>{quiz.questionCount} Questions</span>
                        <span>{quiz.durationMinutes} Mins</span>
                        <span>{quiz.attemptCount} Attempts</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap shrink-0">
                      <button
                        type="button"
                        onClick={() => handleOpenPreview(quiz.id)}
                        className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-sky-300 flex items-center gap-1"
                      >
                        <span className="material-symbols-outlined text-[15px]">visibility</span>
                        <span>Preview</span>
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleTogglePublished(quiz)}
                        className={cn(
                          "px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors disabled:opacity-50",
                          quiz.isPublished
                            ? "bg-amber-500/10 hover:bg-amber-500/20 border-amber-400/30 text-amber-200"
                            : "bg-emerald-500/15 hover:bg-emerald-500/25 border-emerald-400/30 text-emerald-200"
                        )}
                      >
                        {quiz.isPublished ? "Unpublish" : "Publish Live"}
                      </button>

                      <button
                        type="button"
                        onClick={() => startEdit(quiz)}
                        className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 flex items-center gap-1"
                      >
                        <span className="material-symbols-outlined text-[15px]">edit</span>
                        <span>Edit</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setConfirmDeleteId(isConfirmingDelete ? null : quiz.id)
                        }
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                        title="Delete quiz"
                      >
                        <span className="material-symbols-outlined text-[18px]">delete</span>
                      </button>
                    </div>
                  </div>
                )}

                {isConfirmingDelete && (
                  <div className="px-3.5 py-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-rose-200">
                      Permanently delete <strong>{quiz.title}</strong> ({quiz.questionCount}{" "}
                      questions, {quiz.attemptCount} attempts)?
                    </span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-3 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-slate-200"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDelete(quiz)}
                        className="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 font-semibold text-white disabled:opacity-50"
                      >
                        {isBusy ? "Deleting..." : "Confirm Delete"}
                      </button>
                    </div>
                  </div>
                )}
              </GlassCard>
            );
          })}
        </div>
      )}

      {/* Admin Preview Modal */}
      {previewOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md p-4 sm:p-6 overflow-y-auto flex items-start justify-center">
          <GlassCard className="w-full max-w-3xl my-8 p-5 sm:p-6 flex flex-col gap-4 border border-white/20">
            <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-3">
              <div>
                <span className="text-[10px] font-mono uppercase tracking-wider text-sky-300">
                  Admin Quiz Preview
                </span>
                <h2 className="font-['Space_Grotesk'] text-lg font-bold text-white mt-0.5">
                  {previewQuiz?.title || "Loading..."}
                </h2>
                {previewQuiz && (
                  <p className="text-xs text-slate-400 font-mono mt-0.5">
                    {previewQuestions.length} Questions &bull; {previewQuiz.durationMinutes} Mins &bull;{" "}
                    {previewQuiz.isPublished ? "Live" : "Draft"}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            {previewLoading ? (
              <div className="py-12 flex flex-col items-center gap-2 text-xs text-slate-400">
                <div className="w-6 h-6 rounded-full border-2 border-indigo-400 border-t-transparent animate-spin" />
                <span>Loading questions...</span>
              </div>
            ) : previewQuestions.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-400">
                This quiz has no questions.
              </p>
            ) : (
              <div className="flex flex-col gap-3 max-h-[65vh] overflow-y-auto pr-1">
                {previewQuestions.map((q) => (
                  <ReadingSurface key={q.id} className="p-4 flex flex-col gap-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-mono font-bold text-indigo-300">
                        Q{q.questionNumber}
                      </span>
                      <span className="text-[11px] font-mono text-slate-400">
                        +{q.marks} / -{q.negativeMarks}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm font-medium text-white leading-relaxed">
                      {q.questionText}
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {(["A", "B", "C", "D"] as const).map((opt) => {
                        const text =
                          opt === "A"
                            ? q.optionA
                            : opt === "B"
                            ? q.optionB
                            : opt === "C"
                            ? q.optionC
                            : q.optionD;
                        const isCorrect = q.correctOption === opt;
                        return (
                          <div
                            key={opt}
                            className={cn(
                              "px-2.5 py-2 rounded-lg text-xs flex items-start gap-2 border",
                              isCorrect
                                ? "bg-emerald-500/15 border-emerald-400/40 text-emerald-100"
                                : "bg-white/[0.02] border-white/10 text-slate-300"
                            )}
                          >
                            <span className="font-mono font-bold shrink-0">{opt}.</span>
                            <span>{text}</span>
                          </div>
                        );
                      })}
                    </div>
                    {q.explanation && (
                      <p className="text-[11px] text-slate-300 bg-black/30 rounded-lg p-2.5 border border-white/5">
                        <strong className="text-indigo-300">Explanation:</strong> {q.explanation}
                      </p>
                    )}
                  </ReadingSurface>
                ))}
              </div>
            )}
          </GlassCard>
        </div>
      )}
    </div>
  );
}
