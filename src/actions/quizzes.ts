"use server";

import { requireAdmin } from "@/lib/auth";
import { db } from "@/db";
import { quizzes, quizQuestions, type Quiz, type QuizQuestion } from "@/db/schema";
import { QuizRowSchema, type QuizRow, ManualQuizSchema, type ManualQuiz } from "@/lib/validators/quiz";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { asc, desc, eq, sql } from "drizzle-orm";
import { quizAttempts } from "@/db/schema";

const QuizUUIDSchema = z.string().uuid("Invalid quiz ID");

const UpdateQuizMetaSchema = z.object({
  id: z.string().uuid("Invalid quiz ID"),
  title: z.string().trim().min(3, "Quiz title must be at least 3 characters").max(200),
  durationMinutes: z.coerce.number().int().min(1, "Duration must be at least 1 minute").max(360),
  batchId: z.string().trim().max(64).optional().transform((v) => v || "batch-2025"),
  isPublished: z.boolean(),
});

export interface CreateQuizInput {
  title: string;
  subjectId?: string | null;
  chapterId?: string | null;
  batchId?: string;
  durationMinutes: number;
  isPublished?: boolean;
  rows: QuizRow[];
}

/**
 * Server Action to transactionally insert a Quiz and all its Quiz Questions.
 * Calls requireAdmin() as its very first line.
 */
export async function createQuizFromExcel(input: CreateQuizInput) {
  await requireAdmin();

  if (!input.title.trim()) {
    return { success: false, error: "Quiz title is required" };
  }

  if (!input.rows || input.rows.length === 0) {
    return { success: false, error: "At least one valid quiz question is required" };
  }

  // Re-validate every row on the server to ensure zero tampering
  const validatedRows: QuizRow[] = [];
  for (let i = 0; i < input.rows.length; i++) {
    const parseRes = QuizRowSchema.safeParse(input.rows[i]);
    if (!parseRes.success) {
      return {
        success: false,
        error: `Server validation error at row ${i + 2}: ${parseRes.error.issues[0]?.message}`,
      };
    }
    validatedRows.push(parseRes.data);
  }

  try {
    // Atomic Drizzle ORM Transaction: either ALL questions insert or none do
    const newQuizId = await db.transaction(async (tx) => {
      const [insertedQuiz] = await tx
        .insert(quizzes)
        .values({
          title: input.title.trim(),
          subjectId: input.subjectId || null,
          chapterId: input.chapterId || null,
          batchId: input.batchId || "batch-2025",
          durationMinutes: input.durationMinutes || 15,
          isPublished: input.isPublished ?? true,
        })
        .returning({ id: quizzes.id });

      const questionInserts = validatedRows.map((r) => ({
        quizId: insertedQuiz.id,
        questionNumber: r.question_number,
        questionText: r.question_text,
        optionA: r.option_a,
        optionB: r.option_b,
        optionC: r.option_c,
        optionD: r.option_d,
        correctOption: r.correct_option,
        marks: r.marks.toString(),
        negativeMarks: r.negative_marks.toString(),
        chapterSlug: r.chapter_slug,
        explanation: r.explanation,
      }));

      const CHUNK_SIZE = 100;
      for (let i = 0; i < questionInserts.length; i += CHUNK_SIZE) {
        await tx.insert(quizQuestions).values(questionInserts.slice(i, i + CHUNK_SIZE));
      }

      return insertedQuiz.id;
    });

    revalidatePath("/admin");
    revalidatePath("/admin/quizzes/new");
    revalidatePath("/dashboard/quizzes");
    revalidatePath("/dashboard");

    return {
      success: true,
      quizId: newQuizId,
      totalQuestions: validatedRows.length,
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to insert quiz into database";
    return { success: false, error: msg };
  }
}

/**
 * Server Action to transactionally insert a Quiz authored through the
 * Google Forms-style Interactive Quiz Maker.
 */
export async function createInteractiveQuiz(input: ManualQuiz) {
  await requireAdmin();

  const parseRes = ManualQuizSchema.safeParse(input);
  if (!parseRes.success) {
    return {
      success: false,
      error: parseRes.error.issues[0]?.message || "Quiz validation failed",
    };
  }

  const { title, duration_minutes, batch_id, subject_id, chapter_id, is_published, questions } = parseRes.data;

  try {
    const newQuizId = await db.transaction(async (tx) => {
      const [insertedQuiz] = await tx
        .insert(quizzes)
        .values({
          title: title.trim(),
          subjectId: subject_id || null,
          chapterId: chapter_id || null,
          batchId: batch_id || "batch-2025",
          durationMinutes: duration_minutes || 15,
          isPublished: is_published ?? true,
        })
        .returning({ id: quizzes.id });

      const questionInserts = questions.map((q, idx) => ({
        quizId: insertedQuiz.id,
        questionNumber: idx + 1,
        questionText: q.question_text.trim(),
        optionA: q.option_a.trim(),
        optionB: q.option_b.trim(),
        optionC: q.option_c.trim(),
        optionD: q.option_d.trim(),
        correctOption: q.correct_option,
        marks: q.marks.toString(),
        negativeMarks: q.negative_marks.toString(),
        chapterSlug: q.chapter_slug || null,
        explanation: q.explanation || null,
      }));

      const CHUNK_SIZE = 100;
      for (let i = 0; i < questionInserts.length; i += CHUNK_SIZE) {
        await tx.insert(quizQuestions).values(questionInserts.slice(i, i + CHUNK_SIZE));
      }

      return insertedQuiz.id;
    });

    revalidatePath("/admin");
    revalidatePath("/admin/quizzes/new");
    revalidatePath("/dashboard/quizzes");
    revalidatePath("/dashboard");

    return {
      success: true,
      quizId: newQuizId,
      totalQuestions: questions.length,
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to insert interactive quiz into database";
    return { success: false, error: msg };
  }
}


export interface AdminQuizSummary extends Quiz {
  questionCount: number;
  attemptCount: number;
}

/**
 * Fetch all quizzes (live & draft) with question and attempt counts for admin management.
 */
export async function getAdminQuizzes(): Promise<AdminQuizSummary[]> {
  await requireAdmin();

  try {
    const [allQuizzes, questionCounts, attemptCounts] = await Promise.all([
      db.select().from(quizzes).orderBy(desc(quizzes.createdAt)),
      db
        .select({
          quizId: quizQuestions.quizId,
          count: sql<number>`count(*)::int`,
        })
        .from(quizQuestions)
        .groupBy(quizQuestions.quizId),
      db
        .select({
          quizId: quizAttempts.quizId,
          count: sql<number>`count(*)::int`,
        })
        .from(quizAttempts)
        .groupBy(quizAttempts.quizId),
    ]);

    const qCounts = new Map<string, number>();
    for (const q of questionCounts) {
      qCounts.set(q.quizId, q.count);
    }

    const aCounts = new Map<string, number>();
    for (const a of attemptCounts) {
      aCounts.set(a.quizId, a.count);
    }

    return allQuizzes.map((q) => ({
      ...q,
      questionCount: qCounts.get(q.id) || 0,
      attemptCount: aCounts.get(q.id) || 0,
    }));
  } catch (err) {
    console.error("Failed to fetch admin quizzes:", err);
    return [];
  }
}

function revalidateQuizViews(quizId?: string) {
  revalidatePath("/admin");
  revalidatePath("/admin/quizzes");
  revalidatePath("/admin/quizzes/new");
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/quizzes");
  if (quizId) {
    revalidatePath(`/dashboard/quizzes/${quizId}/take`);
    revalidatePath(`/dashboard/quizzes/${quizId}/result`);
  }
}

/**
 * Toggle publish / draft status for a quiz.
 */
export async function toggleQuizPublished(
  quizId: string,
  isPublished: boolean
): Promise<{ success: boolean; error?: string }> {
  await requireAdmin();
  if (!QuizUUIDSchema.safeParse(quizId).success) {
    return { success: false, error: "Invalid quiz ID" };
  }

  try {
    const [updated] = await db
      .update(quizzes)
      .set({ isPublished })
      .where(eq(quizzes.id, quizId))
      .returning({ id: quizzes.id });

    if (!updated) {
      return { success: false, error: "Quiz not found." };
    }

    revalidateQuizViews(quizId);
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to update quiz status.",
    };
  }
}

/**
 * Update quiz metadata (title, duration, batch, publish status).
 */
export async function updateQuizMeta(input: {
  id: string;
  title: string;
  durationMinutes: number;
  batchId?: string;
  isPublished: boolean;
}): Promise<{ success: boolean; data?: Quiz; error?: string }> {
  await requireAdmin();
  const parsed = UpdateQuizMetaSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Invalid quiz update input.",
    };
  }

  try {
    const [updated] = await db
      .update(quizzes)
      .set({
        title: parsed.data.title,
        durationMinutes: parsed.data.durationMinutes,
        batchId: parsed.data.batchId,
        isPublished: parsed.data.isPublished,
      })
      .where(eq(quizzes.id, parsed.data.id))
      .returning();

    if (!updated) {
      return { success: false, error: "Quiz not found." };
    }

    revalidateQuizViews(parsed.data.id);
    return { success: true, data: updated };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to update quiz.",
    };
  }
}

/**
 * Delete a quiz and all its questions/attempts (cascade).
 */
export async function deleteQuiz(
  quizId: string
): Promise<{ success: boolean; error?: string }> {
  await requireAdmin();
  if (!QuizUUIDSchema.safeParse(quizId).success) {
    return { success: false, error: "Invalid quiz ID" };
  }

  try {
    const [deleted] = await db
      .delete(quizzes)
      .where(eq(quizzes.id, quizId))
      .returning({ id: quizzes.id });

    if (!deleted) {
      return { success: false, error: "Quiz not found." };
    }

    revalidateQuizViews(quizId);
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to delete quiz.",
    };
  }
}

/**
 * Fetch a quiz's full questions for Admin Preview (works for both Live & Draft quizzes).
 */
export async function getAdminQuizPreview(quizId: string): Promise<{
  success: boolean;
  quiz?: Quiz;
  questions?: QuizQuestion[];
  error?: string;
}> {
  await requireAdmin();
  if (!QuizUUIDSchema.safeParse(quizId).success) {
    return { success: false, error: "Invalid quiz ID" };
  }

  try {
    const [quiz] = await db
      .select()
      .from(quizzes)
      .where(eq(quizzes.id, quizId))
      .limit(1);

    if (!quiz) {
      return { success: false, error: "Quiz not found." };
    }

    const questions = await db
      .select()
      .from(quizQuestions)
      .where(eq(quizQuestions.quizId, quizId))
      .orderBy(asc(quizQuestions.questionNumber));

    return { success: true, quiz, questions };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to load quiz preview.",
    };
  }
}
