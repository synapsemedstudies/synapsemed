"use client";

import React, { useEffect, useState } from "react";
import { FormattedContent } from "@/components/ui/formatted-content";
import { createPYQQuestion, updatePYQQuestion } from "@/actions/pyq";
import { PYQInputSchema, type PYQQuestionType } from "@/lib/validators/pyq";
import type { PYQQuestion } from "@/db/schema";

interface PYQManualFormProps {
  subjectId: string;
  chapterId: string;
  editingQuestion: PYQQuestion | null;
  onCancelEdit: () => void;
  onSaved: (question: PYQQuestion, mode: "create" | "edit") => void;
  onNotify: (type: "success" | "error", text: string) => void;
}

export function PYQManualForm({
  subjectId,
  chapterId,
  editingQuestion,
  onCancelEdit,
  onSaved,
  onNotify,
}: PYQManualFormProps) {
  const [questionType, setQuestionType] = useState<PYQQuestionType>("laq");
  const [marks, setMarks] = useState<number>(10);
  const [repeatYears, setRepeatYears] = useState("2024, 2022, 2019");
  const [examName, setExamName] = useState("University Exam");
  const [questionText, setQuestionText] = useState("");
  const [modelAnswer, setModelAnswer] = useState("");
  const [previewAnswer, setPreviewAnswer] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (editingQuestion) {
      setQuestionType(editingQuestion.questionType);
      setMarks(editingQuestion.marks);
      setRepeatYears(editingQuestion.repeatYears);
      setExamName(editingQuestion.examName || "University Exam");
      setQuestionText(editingQuestion.questionText);
      setModelAnswer(editingQuestion.modelAnswer);
      setPreviewAnswer(false);
    } else {
      setQuestionType("laq");
      setMarks(10);
      setRepeatYears("2024, 2022, 2019");
      setExamName("University Exam");
      setQuestionText("");
      setModelAnswer("");
      setPreviewAnswer(false);
    }
  }, [editingQuestion]);

  const handleTypeChange = (type: PYQQuestionType) => {
    setQuestionType(type);
    if (!editingQuestion) {
      if (type === "laq") setMarks(10);
      else if (type === "saq") setMarks(5);
      else setMarks(10);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const parsed = PYQInputSchema.safeParse({
      subjectId,
      chapterId,
      questionType,
      questionText,
      marks,
      repeatYears,
      examName,
      modelAnswer,
    });

    if (!parsed.success) {
      onNotify("error", parsed.error.issues[0]?.message || "Please check all required fields.");
      return;
    }

    setIsSubmitting(true);
    const res = editingQuestion
      ? await updatePYQQuestion({ ...parsed.data, id: editingQuestion.id })
      : await createPYQQuestion(parsed.data);
    setIsSubmitting(false);

    if (res.success && res.data) {
      onSaved(res.data, editingQuestion ? "edit" : "create");
      if (!editingQuestion) {
        setQuestionText("");
        setModelAnswer("");
        setPreviewAnswer(false);
      }
      onNotify(
        "success",
        editingQuestion
          ? "PYQ question updated successfully!"
          : "PYQ question created successfully!"
      );
    } else {
      onNotify("error", res.error || "Failed to save question.");
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      {editingQuestion && (
        <div className="px-3 py-2 rounded-xl bg-indigo-500/15 border border-indigo-400/30 flex items-center justify-between text-xs text-indigo-200">
          <span className="flex items-center gap-1.5 font-semibold">
            <span className="material-symbols-outlined text-[16px]">edit_note</span>
            Editing existing question
          </span>
          <button
            type="button"
            onClick={onCancelEdit}
            className="text-[11px] font-semibold underline hover:text-white"
          >
            Cancel Edit
          </button>
        </div>
      )}

      {/* Row 1: Type, Marks, Exam Name, Repeat Years */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div>
          <label className="text-[11px] font-['Space_Grotesk'] font-semibold text-slate-300 uppercase tracking-wider mb-1 block">
            Question Type
          </label>
          <div className="flex gap-1">
            {(["laq", "saq", "case"] as const).map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => handleTypeChange(type)}
                className={`flex-1 py-2 rounded-lg text-[11px] font-semibold uppercase transition-colors ${
                  questionType === type
                    ? "bg-indigo-600 text-white"
                    : "bg-white/5 hover:bg-white/10 text-slate-300"
                }`}
              >
                {type}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="text-[11px] font-['Space_Grotesk'] font-semibold text-slate-300 uppercase tracking-wider mb-1 block">
            Marks
          </label>
          <input
            type="number"
            min={1}
            max={50}
            value={marks}
            onChange={(e) => setMarks(Number(e.target.value))}
            className="w-full bg-[#0c0e1a]/80 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-400"
          />
        </div>

        <div>
          <label className="text-[11px] font-['Space_Grotesk'] font-semibold text-slate-300 uppercase tracking-wider mb-1 block">
            Exam Name
          </label>
          <input
            type="text"
            placeholder="e.g. University Annual Exam"
            value={examName}
            onChange={(e) => setExamName(e.target.value)}
            className="w-full bg-[#0c0e1a]/80 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-400"
          />
        </div>

        <div>
          <label className="text-[11px] font-['Space_Grotesk'] font-semibold text-slate-300 uppercase tracking-wider mb-1 block">
            Repeat Years
          </label>
          <input
            type="text"
            placeholder="e.g. 2024, 2022, 2019"
            value={repeatYears}
            onChange={(e) => setRepeatYears(e.target.value)}
            className="w-full bg-[#0c0e1a]/80 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-400 font-mono"
          />
        </div>
      </div>

      {/* Question Text */}
      <div>
        <label className="text-[11px] font-['Space_Grotesk'] font-semibold text-slate-300 uppercase tracking-wider mb-1 block">
          Question Stem (Exact university question text)
        </label>
        <textarea
          rows={2}
          placeholder="e.g. Describe the Brachial Plexus under: Formation, Cords, and Branches. Discuss clinical features of Erb's Palsy."
          value={questionText}
          onChange={(e) => setQuestionText(e.target.value)}
          className="w-full bg-[#0c0e1a]/80 border border-white/10 rounded-xl p-3 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-400 leading-relaxed"
        />
      </div>

      {/* Model Answer with Live Markdown Preview */}
      <div>
        <div className="flex items-center justify-between mb-1">
          <label className="text-[11px] font-['Space_Grotesk'] font-semibold text-slate-300 uppercase tracking-wider">
            Structured Model Answer (Markdown)
          </label>
          <div className="flex items-center gap-1 bg-white/5 p-0.5 rounded-lg border border-white/10">
            <button
              type="button"
              onClick={() => setPreviewAnswer(false)}
              className={`px-2.5 py-1 rounded text-[10px] font-semibold transition-colors ${
                !previewAnswer ? "bg-indigo-600 text-white" : "text-slate-400 hover:text-white"
              }`}
            >
              Write
            </button>
            <button
              type="button"
              onClick={() => setPreviewAnswer(true)}
              className={`px-2.5 py-1 rounded text-[10px] font-semibold transition-colors ${
                previewAnswer ? "bg-indigo-600 text-white" : "text-slate-400 hover:text-white"
              }`}
            >
              Preview
            </button>
          </div>
        </div>

        {previewAnswer ? (
          <div className="min-h-[168px] w-full bg-slate-950/90 border border-white/10 rounded-xl p-4 text-xs text-slate-100 leading-relaxed">
            {modelAnswer.trim() ? (
              <FormattedContent content={modelAnswer} />
            ) : (
              <p className="text-slate-500 italic">Nothing to preview yet.</p>
            )}
          </div>
        ) : (
          <textarea
            rows={8}
            placeholder={"### 1. Introduction & Formation\nFormed by anterior rami of C5-T1...\n\n### 2. Clinical Features\n* Waiter's tip hand\n* Pronated forearm"}
            value={modelAnswer}
            onChange={(e) => setModelAnswer(e.target.value)}
            className="w-full bg-[#0c0e1a]/80 border border-white/10 rounded-xl p-3 text-xs text-white placeholder-slate-500 font-mono focus:outline-none focus:border-indigo-400 leading-relaxed"
          />
        )}
      </div>

      {/* Submit */}
      <div className="flex justify-end gap-2 pt-2">
        {editingQuestion && (
          <button
            type="button"
            onClick={onCancelEdit}
            className="px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 text-xs font-semibold transition-colors"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={isSubmitting || !subjectId || !chapterId}
          className="px-6 py-2.5 rounded-xl liquid-btn-primary text-white text-xs font-['Space_Grotesk'] font-semibold hover:brightness-110 active:scale-95 transition-all flex items-center gap-2 shadow-[0_4px_16px_rgba(99,102,241,0.35)] disabled:opacity-50"
        >
          <span className="material-symbols-outlined text-[18px]">
            {editingQuestion ? "save" : "add_task"}
          </span>
          <span>
            {isSubmitting
              ? "Saving..."
              : editingQuestion
              ? "Update PYQ Question"
              : "Save PYQ Question"}
          </span>
        </button>
      </div>
    </form>
  );
}
