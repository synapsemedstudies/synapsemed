import React from "react";
import { requireStudent } from "@/lib/auth";
import { getPYQSyllabusTree, getChapterPYQs } from "@/actions/pyq";
import { StudentPYQBrowser } from "@/components/pyq/student-pyq-browser";

export default async function StudentPYQPage({
  searchParams,
}: {
  searchParams: { chapter?: string };
}) {
  await requireStudent();
  const syllabus = await getPYQSyllabusTree();

  // Pre-load questions if a specific chapter ID or slug is requested via URL
  const requestedChapter = searchParams.chapter;
  const matchedChapter = requestedChapter
    ? syllabus
        .flatMap((s) => s.chapters)
        .find((c) => c.id === requestedChapter || c.slug === requestedChapter)
    : undefined;
  const initialChapterId = matchedChapter?.id;
  const initialQuestions = initialChapterId
    ? await getChapterPYQs(initialChapterId)
    : [];

  return (
    <div className="w-full min-h-[calc(100vh-4rem)] pb-12">
      <StudentPYQBrowser
        syllabus={syllabus}
        initialChapterId={initialChapterId}
        initialQuestions={initialQuestions}
      />
    </div>
  );
}
