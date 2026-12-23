"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { GlassCard } from "@/components/ui/glass";
import type { SubjectWithPYQChapters } from "@/actions/pyq";
import { deletePYQQuestion } from "@/actions/pyq";
import type { PYQQuestion } from "@/db/schema";
import { SyllabusSidebar } from "./syllabus-sidebar";
import { PYQManualForm } from "./pyq-manual-form";
import { PYQBulkImporter } from "./pyq-bulk-importer";
import { PYQQuestionList } from "./pyq-question-list";

interface AdminPYQManagerProps {
  initialTree: SubjectWithPYQChapters[];
}

export function AdminPYQManager({ initialTree }: AdminPYQManagerProps) {
  const [tree, setTree] = useState<SubjectWithPYQChapters[]>(initialTree);
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(
    initialTree[0]?.id || ""
  );
  const [selectedChapterId, setSelectedChapterId] = useState<string>(
    initialTree[0]?.chapters[0]?.id || ""
  );

  const [activeTab, setActiveTab] = useState<"create" | "import">("create");
  const [questions, setQuestions] = useState<PYQQuestion[]>([]);
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState<PYQQuestion | null>(null);
  const [statusMessage, setStatusMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const notify = useCallback((type: "success" | "error", text: string) => {
    setStatusMessage({ type, text });
  }, []);

  const activeSubject = tree.find((s) => s.id === selectedSubjectId);
  const activeChapter = activeSubject?.chapters.find((c) => c.id === selectedChapterId);

  const updateChapterCount = useCallback(
    (subjectId: string, chapterId: string, delta: number) => {
      setTree((prev) =>
        prev.map((s) =>
          s.id === subjectId
            ? {
                ...s,
                chapters: s.chapters.map((c) =>
                  c.id === chapterId
                    ? { ...c, pyqCount: Math.max(0, c.pyqCount + delta) }
                    : c
                ),
              }
            : s
        )
      );
    },
    []
  );

  const cacheRef = useRef<Map<string, PYQQuestion[]>>(new Map());
  const abortRef = useRef<AbortController | null>(null);
  const requestIdRef = useRef(0);

  const loadQuestions = useCallback(
    async (chapId: string, opts?: { skipCache?: boolean }) => {
      if (!chapId) {
        abortRef.current?.abort();
        setQuestions([]);
        setLoadingQuestions(false);
        return;
      }

      if (!opts?.skipCache && cacheRef.current.has(chapId)) {
        abortRef.current?.abort();
        setQuestions(cacheRef.current.get(chapId) || []);
        setLoadingQuestions(false);
        return;
      }

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      const reqId = ++requestIdRef.current;

      setLoadingQuestions(true);
      try {
        const res = await fetch(
          `/api/pyq?chapterId=${encodeURIComponent(chapId)}`,
          { signal: controller.signal }
        );
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const json = (await res.json()) as { questions?: PYQQuestion[] };
        const data = json.questions || [];
        if (requestIdRef.current === reqId) {
          cacheRef.current.set(chapId, data);
          setQuestions(data);
        }
      } catch (err) {
        if ((err as { name?: string })?.name === "AbortError") {
          return;
        }
        if (requestIdRef.current === reqId) {
          console.error("Failed to load questions:", err);
          notify("error", "Unable to load questions for this chapter.");
        }
      } finally {
        if (requestIdRef.current === reqId) {
          setLoadingQuestions(false);
        }
      }
    },
    [notify]
  );

  useEffect(() => {
    setEditingQuestion(null);
    if (selectedChapterId) {
      loadQuestions(selectedChapterId);
    } else {
      abortRef.current?.abort();
      setQuestions([]);
      setLoadingQuestions(false);
    }
    return () => {
      abortRef.current?.abort();
    };
  }, [selectedChapterId, loadQuestions]);

  const handleQuestionSaved = (saved: PYQQuestion, mode: "create" | "edit") => {
    if (mode === "edit") {
      setQuestions((prev) => {
        const next = prev.map((q) => (q.id === saved.id ? saved : q));
        cacheRef.current.set(saved.chapterId, next);
        return next;
      });
      setEditingQuestion(null);
    } else {
      setQuestions((prev) => {
        const next = [saved, ...prev];
        cacheRef.current.set(saved.chapterId, next);
        return next;
      });
      updateChapterCount(saved.subjectId, saved.chapterId, 1);
    }
  };

  const handleDeleteQuestion = async (questionId: string) => {
    const res = await deletePYQQuestion(questionId);
    if (res.success) {
      setQuestions((prev) => {
        const next = prev.filter((q) => q.id !== questionId);
        if (selectedChapterId) {
          cacheRef.current.set(selectedChapterId, next);
        }
        return next;
      });
      if (editingQuestion?.id === questionId) {
        setEditingQuestion(null);
      }
      if (selectedSubjectId && selectedChapterId) {
        updateChapterCount(selectedSubjectId, selectedChapterId, -1);
      }
      notify("success", "PYQ question deleted.");
    } else {
      notify("error", res.error || "Failed to delete question.");
    }
  };

  const handleEditQuestion = (question: PYQQuestion) => {
    setEditingQuestion(question);
    setActiveTab("create");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleImported = (insertedCount: number) => {
    if (selectedSubjectId && selectedChapterId) {
      cacheRef.current.delete(selectedChapterId);
      updateChapterCount(selectedSubjectId, selectedChapterId, insertedCount);
      loadQuestions(selectedChapterId, { skipCache: true });
    }
    setActiveTab("create");
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Status Alert Banner */}
      {statusMessage && (
        <div
          className={`px-4 py-3 rounded-xl border text-sm font-['Space_Grotesk'] flex items-center justify-between ${
            statusMessage.type === "success"
              ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
              : "bg-rose-500/10 border-rose-500/30 text-rose-300"
          }`}
        >
          <span>{statusMessage.text}</span>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            className="text-xs uppercase hover:underline opacity-80"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main Layout Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Syllabus Structure */}
        <div className="lg:col-span-4 min-w-0 flex flex-col gap-4">
          <SyllabusSidebar
            tree={tree}
            selectedSubjectId={selectedSubjectId}
            selectedChapterId={selectedChapterId}
            onSelectSubject={setSelectedSubjectId}
            onSelectChapter={setSelectedChapterId}
            onTreeChange={setTree}
            onNotify={notify}
          />
        </div>

        {/* Right Column: Question Creator, Bulk Import & List */}
        <div className="lg:col-span-8 min-w-0 flex flex-col gap-6">
          <GlassCard className="p-6 flex flex-col gap-5">
            {/* Tab Selector */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-4">
              <div>
                <h2 className="text-base font-['Space_Grotesk'] font-bold text-white flex items-center gap-2">
                  <span className="material-symbols-outlined text-sky-400 text-[20px]">
                    post_add
                  </span>
                  <span>
                    Manage PYQs &bull;{" "}
                    <span className="text-indigo-300">
                      {activeChapter?.title || "Select Chapter"}
                    </span>
                  </span>
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Add, edit, or bulk-import past university exam questions with model answers.
                </p>
              </div>

              <div className="flex items-center gap-1.5 p-1 rounded-xl bg-white/5 border border-white/10 shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveTab("create")}
                  className={`px-3 py-1 rounded-lg text-xs font-['Space_Grotesk'] font-semibold transition-all ${
                    activeTab === "create"
                      ? "liquid-pill-active text-white shadow-[0_0_12px_rgba(99,102,241,0.5)]"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  {editingQuestion ? "Edit Question" : "Manual Form"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingQuestion(null);
                    setActiveTab("import");
                  }}
                  className={`px-3 py-1 rounded-lg text-xs font-['Space_Grotesk'] font-semibold transition-all ${
                    activeTab === "import"
                      ? "liquid-pill-active text-white shadow-[0_0_12px_rgba(99,102,241,0.5)]"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  Excel Bulk Upload
                </button>
              </div>
            </div>

            {!selectedSubjectId || !selectedChapterId ? (
              <div className="p-6 rounded-xl border border-dashed border-white/15 bg-white/[0.02] text-center flex flex-col items-center gap-2">
                <span className="material-symbols-outlined text-indigo-400 text-[30px]">
                  folder_open
                </span>
                <p className="text-sm font-semibold text-white">
                  {tree.length === 0
                    ? "Get started by creating your first Subject"
                    : "Select or create a Chapter in the sidebar"}
                </p>
                <p className="text-xs text-slate-400 max-w-md">
                  {tree.length === 0
                    ? "Use the Syllabus Structure panel on the left to add a subject (e.g. Human Anatomy) and its chapters."
                    : "Choose a chapter on the left to view, add, edit, or bulk-import PYQ questions."}
                </p>
              </div>
            ) : activeTab === "create" ? (
              <PYQManualForm
                subjectId={selectedSubjectId}
                chapterId={selectedChapterId}
                editingQuestion={editingQuestion}
                onCancelEdit={() => setEditingQuestion(null)}
                onSaved={handleQuestionSaved}
                onNotify={notify}
              />
            ) : (
              <PYQBulkImporter
                subjectId={selectedSubjectId}
                chapterId={selectedChapterId}
                chapterTitle={activeChapter?.title || ""}
                onImported={handleImported}
                onNotify={notify}
              />
            )}
          </GlassCard>

          {selectedChapterId && (
            <PYQQuestionList
              questions={questions}
              loading={loadingQuestions}
              onEdit={handleEditQuestion}
              onDelete={handleDeleteQuestion}
            />
          )}
        </div>
      </div>
    </div>
  );
}
