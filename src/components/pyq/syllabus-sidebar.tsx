"use client";

import React, { useState } from "react";
import { GlassCard } from "@/components/ui/glass";
import type { SubjectWithPYQChapters } from "@/actions/pyq";
import {
  createSubject,
  updateSubject,
  deleteSubject,
  createChapter,
  updateChapter,
  deleteChapter,
} from "@/actions/pyq";
import { slugifyChapterTitle } from "@/lib/validators/pyq";

interface SyllabusSidebarProps {
  tree: SubjectWithPYQChapters[];
  selectedSubjectId: string;
  selectedChapterId: string;
  onSelectSubject: (subjectId: string) => void;
  onSelectChapter: (chapterId: string) => void;
  onTreeChange: React.Dispatch<React.SetStateAction<SubjectWithPYQChapters[]>>;
  onNotify: (type: "success" | "error", text: string) => void;
}

export function SyllabusSidebar({
  tree,
  selectedSubjectId,
  selectedChapterId,
  onSelectSubject,
  onSelectChapter,
  onTreeChange,
  onNotify,
}: SyllabusSidebarProps) {
  const activeSubject = tree.find((s) => s.id === selectedSubjectId);

  // Add Subject state
  const [newSubjectTitle, setNewSubjectTitle] = useState("");
  const [newSubjectBatch, setNewSubjectBatch] = useState("batch-2025");
  const [busySubject, setBusySubject] = useState(false);

  // Edit Subject state
  const [editingSubject, setEditingSubject] = useState(false);
  const [editSubjectTitle, setEditSubjectTitle] = useState("");
  const [editSubjectBatch, setEditSubjectBatch] = useState("batch-2025");
  const [confirmDeleteSubject, setConfirmDeleteSubject] = useState(false);

  // Add Chapter state
  const [newChapterTitle, setNewChapterTitle] = useState("");
  const [newChapterSlug, setNewChapterSlug] = useState("");
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(false);
  const [busyChapter, setBusyChapter] = useState(false);

  // Edit / Delete Chapter state
  const [editingChapterId, setEditingChapterId] = useState<string | null>(null);
  const [editChapterTitle, setEditChapterTitle] = useState("");
  const [editChapterSlug, setEditChapterSlug] = useState("");
  const [confirmDeleteChapterId, setConfirmDeleteChapterId] = useState<string | null>(null);

  const handleCreateSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubjectTitle.trim()) return;

    setBusySubject(true);
    const res = await createSubject(newSubjectTitle, newSubjectBatch);
    setBusySubject(false);

    if (res.success && res.data) {
      const created = { ...res.data, chapters: [] };
      onTreeChange((prev) => [...prev, created]);
      onSelectSubject(res.data.id);
      onSelectChapter("");
      setNewSubjectTitle("");
      onNotify("success", `Subject "${res.data.title}" added.`);
    } else {
      onNotify("error", res.error || "Failed to add subject.");
    }
  };

  const handleSaveSubjectEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSubject || !editSubjectTitle.trim()) return;

    setBusySubject(true);
    const res = await updateSubject(activeSubject.id, editSubjectTitle, editSubjectBatch);
    setBusySubject(false);

    if (res.success && res.data) {
      onTreeChange((prev) =>
        prev.map((s) =>
          s.id === activeSubject.id
            ? { ...s, title: res.data!.title, batchId: res.data!.batchId }
            : s
        )
      );
      setEditingSubject(false);
      onNotify("success", `Subject updated to "${res.data.title}".`);
    } else {
      onNotify("error", res.error || "Failed to update subject.");
    }
  };

  const handleDeleteSubject = async () => {
    if (!activeSubject) return;

    setBusySubject(true);
    const res = await deleteSubject(activeSubject.id);
    setBusySubject(false);

    if (res.success) {
      const remaining = tree.filter((s) => s.id !== activeSubject.id);
      onTreeChange(remaining);
      const nextSub = remaining[0];
      onSelectSubject(nextSub?.id || "");
      onSelectChapter(nextSub?.chapters[0]?.id || "");
      setConfirmDeleteSubject(false);
      onNotify("success", `Subject "${activeSubject.title}" deleted.`);
    } else {
      onNotify("error", res.error || "Failed to delete subject.");
    }
  };

  const handleCreateChapter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSubjectId || !newChapterTitle.trim() || !newChapterSlug.trim()) return;

    setBusyChapter(true);
    const res = await createChapter(selectedSubjectId, newChapterTitle, newChapterSlug);
    setBusyChapter(false);

    if (res.success && res.data) {
      const newCh = { ...res.data, pyqCount: 0 };
      onTreeChange((prev) =>
        prev.map((s) =>
          s.id === selectedSubjectId ? { ...s, chapters: [...s.chapters, newCh] } : s
        )
      );
      onSelectChapter(res.data.id);
      setNewChapterTitle("");
      setNewChapterSlug("");
      setSlugManuallyEdited(false);
      onNotify("success", `Chapter "${res.data.title}" added.`);
    } else {
      onNotify("error", res.error || "Failed to add chapter.");
    }
  };

  const handleSaveChapterEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSubjectId || !editingChapterId || !editChapterTitle.trim() || !editChapterSlug.trim()) {
      return;
    }

    setBusyChapter(true);
    const res = await updateChapter(
      editingChapterId,
      selectedSubjectId,
      editChapterTitle,
      editChapterSlug
    );
    setBusyChapter(false);

    if (res.success && res.data) {
      onTreeChange((prev) =>
        prev.map((s) =>
          s.id === selectedSubjectId
            ? {
                ...s,
                chapters: s.chapters.map((c) =>
                  c.id === editingChapterId
                    ? { ...c, title: res.data!.title, slug: res.data!.slug }
                    : c
                ),
              }
            : s
        )
      );
      setEditingChapterId(null);
      onNotify("success", `Chapter "${res.data.title}" updated.`);
    } else {
      onNotify("error", res.error || "Failed to update chapter.");
    }
  };

  const handleDeleteChapter = async (chapterId: string) => {
    setBusyChapter(true);
    const res = await deleteChapter(chapterId);
    setBusyChapter(false);

    if (res.success) {
      const updatedChapters = (activeSubject?.chapters || []).filter((c) => c.id !== chapterId);
      onTreeChange((prev) =>
        prev.map((s) =>
          s.id === selectedSubjectId ? { ...s, chapters: updatedChapters } : s
        )
      );
      if (selectedChapterId === chapterId) {
        onSelectChapter(updatedChapters[0]?.id || "");
      }
      setConfirmDeleteChapterId(null);
      onNotify("success", "Chapter deleted.");
    } else {
      onNotify("error", res.error || "Failed to delete chapter.");
    }
  };

  return (
    <GlassCard className="p-4 flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-['Space_Grotesk'] font-bold text-white uppercase tracking-wider flex items-center gap-2">
          <span className="material-symbols-outlined text-indigo-400 text-[18px]">
            account_tree
          </span>
          <span>Syllabus Structure</span>
        </h2>
      </div>

      {/* Subject Selector */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <label className="text-[11px] font-['Space_Grotesk'] font-semibold text-slate-300 uppercase tracking-wider">
            Select Subject
          </label>
          {activeSubject && !editingSubject && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setEditSubjectTitle(activeSubject.title);
                  setEditSubjectBatch(activeSubject.batchId || "batch-2025");
                  setEditingSubject(true);
                  setConfirmDeleteSubject(false);
                }}
                className="text-slate-400 hover:text-indigo-300 p-1 rounded transition-colors"
                title="Edit subject"
              >
                <span className="material-symbols-outlined text-[15px]">edit</span>
              </button>
              <button
                type="button"
                onClick={() => setConfirmDeleteSubject((v) => !v)}
                className="text-slate-400 hover:text-rose-400 p-1 rounded transition-colors"
                title="Delete subject"
              >
                <span className="material-symbols-outlined text-[15px]">delete</span>
              </button>
            </div>
          )}
        </div>

        <select
          value={selectedSubjectId}
          disabled={tree.length === 0}
          onChange={(e) => {
            const subId = e.target.value;
            onSelectSubject(subId);
            const sub = tree.find((s) => s.id === subId);
            onSelectChapter(sub?.chapters[0]?.id || "");
            setEditingSubject(false);
            setConfirmDeleteSubject(false);
          }}
          className="w-full bg-[#0c0e1a]/80 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-400 disabled:opacity-50"
        >
          {tree.length === 0 && (
            <option value="" className="bg-slate-900 text-slate-400">
              No subjects yet — add one below
            </option>
          )}
          {tree.map((s) => (
            <option key={s.id} value={s.id} className="bg-slate-900 text-white">
              {s.title} ({s.chapters.reduce((acc, c) => acc + c.pyqCount, 0)} questions)
            </option>
          ))}
        </select>

        {editingSubject && activeSubject && (
          <form onSubmit={handleSaveSubjectEdit} className="p-2.5 rounded-xl bg-white/5 border border-white/10 flex flex-col gap-2">
            <input
              type="text"
              value={editSubjectTitle}
              onChange={(e) => setEditSubjectTitle(e.target.value)}
              placeholder="Subject title"
              className="bg-[#0c0e1a]/80 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-indigo-400"
            />
            <input
              type="text"
              value={editSubjectBatch}
              onChange={(e) => setEditSubjectBatch(e.target.value)}
              placeholder="Batch ID (e.g. batch-2025)"
              className="bg-[#0c0e1a]/80 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white font-mono focus:outline-none focus:border-indigo-400"
            />
            <div className="flex justify-end gap-1.5">
              <button
                type="button"
                onClick={() => setEditingSubject(false)}
                className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-[11px] text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busySubject}
                className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-[11px] font-semibold text-white disabled:opacity-50"
              >
                Save
              </button>
            </div>
          </form>
        )}

        {confirmDeleteSubject && activeSubject && (
          <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 flex flex-col gap-2">
            <p className="text-[11px] text-rose-200">
              Delete <strong>{activeSubject.title}</strong> and all its chapters/PYQs?
            </p>
            <div className="flex justify-end gap-1.5">
              <button
                type="button"
                onClick={() => setConfirmDeleteSubject(false)}
                className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-[11px] text-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busySubject}
                onClick={handleDeleteSubject}
                className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-[11px] font-semibold text-white disabled:opacity-50"
              >
                Delete Subject
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Chapter List */}
      <div className="flex flex-col gap-1.5 max-h-[300px] overflow-y-auto pr-1">
        <label className="text-[11px] font-['Space_Grotesk'] font-semibold text-slate-300 uppercase tracking-wider mb-1 block">
          Chapters in Subject
        </label>
        {activeSubject?.chapters.map((ch) => {
          const isEditing = editingChapterId === ch.id;
          const isConfirmingDelete = confirmDeleteChapterId === ch.id;

          if (isEditing) {
            return (
              <form
                key={ch.id}
                onSubmit={handleSaveChapterEdit}
                className="p-2.5 rounded-xl bg-white/5 border border-indigo-400/40 flex flex-col gap-1.5"
              >
                <input
                  type="text"
                  value={editChapterTitle}
                  onChange={(e) => setEditChapterTitle(e.target.value)}
                  className="bg-[#0c0e1a]/80 border border-white/10 rounded-lg px-2 py-1 text-xs text-white focus:outline-none focus:border-indigo-400"
                />
                <input
                  type="text"
                  value={editChapterSlug}
                  onChange={(e) => setEditChapterSlug(e.target.value)}
                  className="bg-[#0c0e1a]/80 border border-white/10 rounded-lg px-2 py-1 text-[11px] text-white font-mono focus:outline-none focus:border-indigo-400"
                />
                <div className="flex justify-end gap-1">
                  <button
                    type="button"
                    onClick={() => setEditingChapterId(null)}
                    className="px-2 py-1 rounded bg-white/5 hover:bg-white/10 text-[10px] text-slate-300"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={busyChapter}
                    className="px-2 py-1 rounded bg-indigo-600 hover:bg-indigo-500 text-[10px] font-semibold text-white disabled:opacity-50"
                  >
                    Save
                  </button>
                </div>
              </form>
            );
          }

          return (
            <div key={ch.id} className="flex flex-col gap-1">
              <div
                className={`px-3 py-2 rounded-xl text-xs transition-all flex items-center justify-between gap-2 ${
                  selectedChapterId === ch.id
                    ? "liquid-btn-primary text-white font-semibold"
                    : "bg-white/[0.03] hover:bg-white/[0.08] text-slate-300 border border-white/5"
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectChapter(ch.id)}
                  className="flex-1 text-left truncate"
                >
                  {ch.title}
                </button>
                <div className="flex items-center gap-1 shrink-0">
                  <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-white/10">
                    {ch.pyqCount}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingChapterId(ch.id);
                      setEditChapterTitle(ch.title);
                      setEditChapterSlug(ch.slug);
                      setConfirmDeleteChapterId(null);
                    }}
                    className="opacity-70 hover:opacity-100 p-0.5 rounded"
                    title="Edit chapter"
                  >
                    <span className="material-symbols-outlined text-[13px]">edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setConfirmDeleteChapterId(isConfirmingDelete ? null : ch.id)
                    }
                    className="opacity-70 hover:opacity-100 hover:text-rose-300 p-0.5 rounded"
                    title="Delete chapter"
                  >
                    <span className="material-symbols-outlined text-[13px]">delete</span>
                  </button>
                </div>
              </div>

              {isConfirmingDelete && (
                <div className="px-2.5 py-2 rounded-lg bg-rose-500/10 border border-rose-500/30 flex items-center justify-between gap-2">
                  <span className="text-[10px] text-rose-200">Delete chapter &amp; PYQs?</span>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteChapterId(null)}
                      className="px-2 py-0.5 rounded bg-white/10 text-[10px] text-slate-200"
                    >
                      No
                    </button>
                    <button
                      type="button"
                      disabled={busyChapter}
                      onClick={() => handleDeleteChapter(ch.id)}
                      className="px-2 py-0.5 rounded bg-rose-600 text-[10px] font-semibold text-white disabled:opacity-50"
                    >
                      Yes
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}

        {(!activeSubject || activeSubject.chapters.length === 0) && (
          <p className="text-xs text-slate-500 italic p-2">No chapters created yet.</p>
        )}
      </div>

      {/* Quick Add Subject / Chapter Forms */}
      <div className="border-t border-white/10 pt-3 flex flex-col gap-3">
        <form onSubmit={handleCreateChapter} className="flex flex-col gap-2">
          <span className="text-[10px] font-['Space_Grotesk'] font-semibold text-slate-400 uppercase tracking-wider">
            + Add Chapter to Current Subject
          </span>
          <input
            type="text"
            placeholder="Chapter Title (e.g. Inguinal Canal)"
            value={newChapterTitle}
            disabled={!selectedSubjectId}
            onChange={(e) => {
              const title = e.target.value;
              setNewChapterTitle(title);
              if (!slugManuallyEdited) {
                setNewChapterSlug(slugifyChapterTitle(title));
              }
            }}
            className="bg-white/5 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-400 disabled:opacity-40"
          />
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="slug (e.g. inguinal-canal)"
              value={newChapterSlug}
              disabled={!selectedSubjectId}
              onChange={(e) => {
                setSlugManuallyEdited(true);
                setNewChapterSlug(e.target.value);
              }}
              className="bg-white/5 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white placeholder-slate-500 flex-1 focus:outline-none focus:border-indigo-400 font-mono disabled:opacity-40"
            />
            <button
              type="submit"
              disabled={!selectedSubjectId || busyChapter}
              className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-semibold text-white transition-colors shrink-0 disabled:opacity-40"
            >
              Add
            </button>
          </div>
        </form>

        <form onSubmit={handleCreateSubject} className="flex flex-col gap-2 border-t border-white/5 pt-2">
          <span className="text-[10px] font-['Space_Grotesk'] font-semibold text-slate-400 uppercase tracking-wider">
            + Add New Subject
          </span>
          <input
            type="text"
            placeholder="Subject Title (e.g. Microbiology)"
            value={newSubjectTitle}
            onChange={(e) => setNewSubjectTitle(e.target.value)}
            className="bg-white/5 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-400"
          />
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Batch ID (e.g. batch-2025)"
              value={newSubjectBatch}
              onChange={(e) => setNewSubjectBatch(e.target.value)}
              className="bg-white/5 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white placeholder-slate-500 flex-1 focus:outline-none focus:border-indigo-400 font-mono"
            />
            <button
              type="submit"
              disabled={busySubject}
              className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-semibold text-white transition-colors shrink-0 disabled:opacity-40"
            >
              Add
            </button>
          </div>
        </form>
      </div>
    </GlassCard>
  );
}
