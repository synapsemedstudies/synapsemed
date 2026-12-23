"use server";

import { getCurrentUser, requireAdmin } from "@/lib/auth";
import { db } from "@/db";
import {
  subjects,
  chapters,
  pyqQuestions,
  type Subject,
  type Chapter,
  type PYQQuestion,
} from "@/db/schema";
import { eq, asc, desc, sql, and } from "drizzle-orm";
import { revalidatePath, revalidateTag, unstable_cache } from "next/cache";
import { z } from "zod";
import {
  PYQInputSchema,
  PYQUpdateSchema,
  SubjectInputSchema,
  SubjectUpdateSchema,
  ChapterInputSchema,
  ChapterUpdateSchema,
  type PYQInput,
  type PYQUpdateInput,
} from "@/lib/validators/pyq";

export interface ChapterWithPYQCount extends Chapter {
  pyqCount: number;
}

export interface SubjectWithPYQChapters extends Subject {
  chapters: ChapterWithPYQCount[];
}

export type SubjectWithChapters = Subject & {
  chapters: Chapter[];
};

export type CreatePYQInput = PYQInput;

const UUIDSchema = z.string().uuid("Invalid ID format");

function revalidatePYQViews() {
  revalidateTag("pyq");
  revalidatePath("/admin/pyq");
  revalidatePath("/dashboard/pyq");
  revalidatePath("/admin");
  revalidatePath("/dashboard");
}

function formatDbError(err: unknown, fallback: string): string {
  if (typeof err === "object" && err !== null) {
    const e = err as { code?: string; cause?: { code?: string }; message?: string };
    const code = e.code || e.cause?.code;
    if (code === "23505") {
      return "A record with this unique value (e.g. chapter slug) already exists.";
    }
    if (code === "23503") {
      return "The selected subject or chapter no longer exists.";
    }
    if (code === "22P02") {
      return "Invalid identifier format provided.";
    }
    if (e.message) return e.message;
  }
  return fallback;
}

async function requireAuthenticatedUser() {
  const user = await getCurrentUser();
  if (!user) {
    throw new Error("Authentication required");
  }
  return user;
}

export async function getSubjectsTree(): Promise<SubjectWithChapters[]> {
  return getPYQSyllabusTree();
}

/**
 * Fetch medical college syllabus tree with PYQ count per chapter.
 * Cached for 5 minutes and invalidated on any admin PYQ/subject/chapter mutation.
 */
const getCachedPYQSyllabusTree = unstable_cache(
  async (): Promise<SubjectWithPYQChapters[]> => {
    const [rawSubjects, rawChapters, questionCounts] = await Promise.all([
      db.select().from(subjects).orderBy(asc(subjects.orderIndex), asc(subjects.title)),
      db.select().from(chapters).orderBy(asc(chapters.orderIndex), asc(chapters.title)),
      db
        .select({
          chapterId: pyqQuestions.chapterId,
          count: sql<number>`count(*)::int`,
        })
        .from(pyqQuestions)
        .groupBy(pyqQuestions.chapterId),
    ]);

    if (rawSubjects.length === 0) {
      return [];
    }

    const countMap = new Map<string, number>();
    for (const q of questionCounts) {
      countMap.set(q.chapterId, q.count);
    }

    const chaptersBySubject = new Map<string, ChapterWithPYQCount[]>();
    for (const ch of rawChapters) {
      const chWithCount: ChapterWithPYQCount = {
        ...ch,
        pyqCount: countMap.get(ch.id) || 0,
      };
      const arr = chaptersBySubject.get(ch.subjectId) || [];
      arr.push(chWithCount);
      chaptersBySubject.set(ch.subjectId, arr);
    }

    return rawSubjects.map((s) => ({
      ...s,
      chapters: chaptersBySubject.get(s.id) || [],
    }));
  },
  ["pyq-syllabus-tree"],
  { tags: ["pyq"], revalidate: 300 }
);

export async function getPYQSyllabusTree(): Promise<SubjectWithPYQChapters[]> {
  await requireAuthenticatedUser();
  try {
    return await getCachedPYQSyllabusTree();
  } catch (err) {
    console.error("Error loading syllabus tree from DB:", err);
    return [];
  }
}

/**
 * Fetch all PYQs for a specific chapter, sorted by marks desc (LAQs first, then SAQs).
 * Cached for 5 minutes and invalidated via "pyq" tag.
 */
const getCachedChapterPYQs = unstable_cache(
  async (chapterId: string): Promise<PYQQuestion[]> => {
    return db
      .select()
      .from(pyqQuestions)
      .where(eq(pyqQuestions.chapterId, chapterId))
      .orderBy(desc(pyqQuestions.marks), desc(pyqQuestions.createdAt));
  },
  ["chapter-pyqs"],
  { tags: ["pyq"], revalidate: 300 }
);

export async function getChapterPYQs(chapterId: string): Promise<PYQQuestion[]> {
  await requireAuthenticatedUser();
  if (!UUIDSchema.safeParse(chapterId).success) {
    return [];
  }
  try {
    return await getCachedChapterPYQs(chapterId);
  } catch (err) {
    console.error("Error fetching chapter PYQs from DB:", err);
    return [];
  }
}

/**
 * Verify that a chapter belongs to the given subject before mutating PYQs.
 */
async function assertChapterInSubject(subjectId: string, chapterId: string): Promise<boolean> {
  const [row] = await db
    .select({ id: chapters.id })
    .from(chapters)
    .where(and(eq(chapters.id, chapterId), eq(chapters.subjectId, subjectId)))
    .limit(1);
  return Boolean(row);
}

/**
 * Create a new PYQ question. Role-guarded for Admin faculty.
 */
export async function createPYQQuestion(
  input: CreatePYQInput
): Promise<{ success: boolean; data?: PYQQuestion; error?: string }> {
  await requireAdmin();

  const parsed = PYQInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Invalid question input",
    };
  }

  const valid = parsed.data;

  try {
    const chapterMatches = await assertChapterInSubject(valid.subjectId, valid.chapterId);
    if (!chapterMatches) {
      return {
        success: false,
        error: "Selected chapter does not belong to the selected subject.",
      };
    }

    const [inserted] = await db
      .insert(pyqQuestions)
      .values({
        subjectId: valid.subjectId,
        chapterId: valid.chapterId,
        questionType: valid.questionType,
        questionText: valid.questionText,
        marks: valid.marks,
        repeatYears: valid.repeatYears,
        examName: valid.examName,
        modelAnswer: valid.modelAnswer,
      })
      .returning();

    revalidatePYQViews();
    return { success: true, data: inserted };
  } catch (err) {
    return { success: false, error: formatDbError(err, "Failed to create PYQ question") };
  }
}

/**
 * Update an existing PYQ question. Role-guarded for Admin faculty.
 */
export async function updatePYQQuestion(
  input: PYQUpdateInput
): Promise<{ success: boolean; data?: PYQQuestion; error?: string }> {
  await requireAdmin();

  const parsed = PYQUpdateSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Invalid question update input",
    };
  }

  const valid = parsed.data;

  try {
    const chapterMatches = await assertChapterInSubject(valid.subjectId, valid.chapterId);
    if (!chapterMatches) {
      return {
        success: false,
        error: "Selected chapter does not belong to the selected subject.",
      };
    }

    const [updated] = await db
      .update(pyqQuestions)
      .set({
        subjectId: valid.subjectId,
        chapterId: valid.chapterId,
        questionType: valid.questionType,
        questionText: valid.questionText,
        marks: valid.marks,
        repeatYears: valid.repeatYears,
        examName: valid.examName,
        modelAnswer: valid.modelAnswer,
      })
      .where(eq(pyqQuestions.id, valid.id))
      .returning();

    if (!updated) {
      return { success: false, error: "Question not found." };
    }

    revalidatePYQViews();
    return { success: true, data: updated };
  } catch (err) {
    return { success: false, error: formatDbError(err, "Failed to update PYQ question") };
  }
}

/**
 * Delete a PYQ question. Role-guarded for Admin faculty.
 */
export async function deletePYQQuestion(
  questionId: string
): Promise<{ success: boolean; error?: string }> {
  await requireAdmin();

  if (!UUIDSchema.safeParse(questionId).success) {
    return { success: false, error: "Invalid question ID" };
  }

  try {
    const [deleted] = await db
      .delete(pyqQuestions)
      .where(eq(pyqQuestions.id, questionId))
      .returning({ id: pyqQuestions.id });

    if (!deleted) {
      return { success: false, error: "Question not found." };
    }

    revalidatePYQViews();
    return { success: true };
  } catch (err) {
    return { success: false, error: formatDbError(err, "Failed to delete PYQ question") };
  }
}

/**
 * Create a Subject with auto-incremented orderIndex. Role-guarded for Admin faculty.
 */
export async function createSubject(
  title: string,
  batchId?: string
): Promise<{ success: boolean; data?: Subject; error?: string }> {
  await requireAdmin();

  const parsed = SubjectInputSchema.safeParse({ title, batchId });
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Invalid subject input",
    };
  }

  try {
    const [maxRow] = await db
      .select({ nextOrder: sql<number>`coalesce(max(${subjects.orderIndex}), 0)::int + 1` })
      .from(subjects);

    const [inserted] = await db
      .insert(subjects)
      .values({
        title: parsed.data.title,
        batchId: parsed.data.batchId,
        orderIndex: maxRow?.nextOrder ?? 1,
      })
      .returning();

    revalidatePYQViews();
    return { success: true, data: inserted };
  } catch (err) {
    return { success: false, error: formatDbError(err, "Failed to create subject") };
  }
}

/**
 * Rename / update a Subject. Role-guarded for Admin faculty.
 */
export async function updateSubject(
  id: string,
  title: string,
  batchId?: string
): Promise<{ success: boolean; data?: Subject; error?: string }> {
  await requireAdmin();

  const parsed = SubjectUpdateSchema.safeParse({ id, title, batchId });
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Invalid subject update input",
    };
  }

  try {
    const [updated] = await db
      .update(subjects)
      .set({
        title: parsed.data.title,
        batchId: parsed.data.batchId,
      })
      .where(eq(subjects.id, parsed.data.id))
      .returning();

    if (!updated) {
      return { success: false, error: "Subject not found." };
    }

    revalidatePYQViews();
    return { success: true, data: updated };
  } catch (err) {
    return { success: false, error: formatDbError(err, "Failed to update subject") };
  }
}

/**
 * Delete a Subject (cascades to its chapters and PYQ questions). Role-guarded for Admin faculty.
 */
export async function deleteSubject(
  id: string
): Promise<{ success: boolean; error?: string }> {
  await requireAdmin();

  if (!UUIDSchema.safeParse(id).success) {
    return { success: false, error: "Invalid subject ID" };
  }

  try {
    const [deleted] = await db
      .delete(subjects)
      .where(eq(subjects.id, id))
      .returning({ id: subjects.id });

    if (!deleted) {
      return { success: false, error: "Subject not found." };
    }

    revalidatePYQViews();
    return { success: true };
  } catch (err) {
    return { success: false, error: formatDbError(err, "Failed to delete subject") };
  }
}

/**
 * Create a Chapter with auto-incremented orderIndex. Role-guarded for Admin faculty.
 */
export async function createChapter(
  subjectId: string,
  title: string,
  slug: string
): Promise<{ success: boolean; data?: Chapter; error?: string }> {
  await requireAdmin();

  const parsed = ChapterInputSchema.safeParse({ subjectId, title, slug });
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Invalid chapter input",
    };
  }

  try {
    const [maxRow] = await db
      .select({ nextOrder: sql<number>`coalesce(max(${chapters.orderIndex}), 0)::int + 1` })
      .from(chapters)
      .where(eq(chapters.subjectId, parsed.data.subjectId));

    const [inserted] = await db
      .insert(chapters)
      .values({
        subjectId: parsed.data.subjectId,
        title: parsed.data.title,
        slug: parsed.data.slug,
        orderIndex: maxRow?.nextOrder ?? 1,
      })
      .returning();

    revalidatePYQViews();
    return { success: true, data: inserted };
  } catch (err) {
    return { success: false, error: formatDbError(err, "Failed to create chapter") };
  }
}

/**
 * Update a Chapter's title and slug. Role-guarded for Admin faculty.
 */
export async function updateChapter(
  id: string,
  subjectId: string,
  title: string,
  slug: string
): Promise<{ success: boolean; data?: Chapter; error?: string }> {
  await requireAdmin();

  const parsed = ChapterUpdateSchema.safeParse({ id, subjectId, title, slug });
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || "Invalid chapter update input",
    };
  }

  try {
    const [updated] = await db
      .update(chapters)
      .set({
        title: parsed.data.title,
        slug: parsed.data.slug,
      })
      .where(eq(chapters.id, parsed.data.id))
      .returning();

    if (!updated) {
      return { success: false, error: "Chapter not found." };
    }

    revalidatePYQViews();
    return { success: true, data: updated };
  } catch (err) {
    return { success: false, error: formatDbError(err, "Failed to update chapter") };
  }
}

/**
 * Delete a Chapter (cascades to its PYQ questions). Role-guarded for Admin faculty.
 */
export async function deleteChapter(
  id: string
): Promise<{ success: boolean; error?: string }> {
  await requireAdmin();

  if (!UUIDSchema.safeParse(id).success) {
    return { success: false, error: "Invalid chapter ID" };
  }

  try {
    const [deleted] = await db
      .delete(chapters)
      .where(eq(chapters.id, id))
      .returning({ id: chapters.id });

    if (!deleted) {
      return { success: false, error: "Chapter not found." };
    }

    revalidatePYQViews();
    return { success: true };
  } catch (err) {
    return { success: false, error: formatDbError(err, "Failed to delete chapter") };
  }
}

/**
 * Bulk insert validated PYQ questions from Excel workbook rows in a single transaction.
 */
export async function importPYQsBulk(
  items: CreatePYQInput[]
): Promise<{ success: boolean; insertedCount?: number; error?: string }> {
  await requireAdmin();

  const parsedList = z.array(PYQInputSchema).min(1, "No items provided for import").max(1000, "Maximum 1,000 rows per import").safeParse(items);
  if (!parsedList.success) {
    const first = parsedList.error.issues[0];
    return {
      success: false,
      error: first ? `Validation failed: ${first.message}` : "Invalid import payload",
    };
  }

  const validItems = parsedList.data;

  try {
    // Verify all unique (subjectId, chapterId) pairs exist and match
    const uniquePairs = Array.from(
      new Map(validItems.map((i) => [`${i.subjectId}:${i.chapterId}`, { subjectId: i.subjectId, chapterId: i.chapterId }])).values()
    );
    for (const pair of uniquePairs) {
      const ok = await assertChapterInSubject(pair.subjectId, pair.chapterId);
      if (!ok) {
        return {
          success: false,
          error: "One or more rows reference a chapter that does not belong to the selected subject.",
        };
      }
    }

    let count = 0;
    const CHUNK_SIZE = 100;
    await db.transaction(async (tx) => {
      for (let i = 0; i < validItems.length; i += CHUNK_SIZE) {
        const chunk = validItems.slice(i, i + CHUNK_SIZE);
        await tx.insert(pyqQuestions).values(
          chunk.map((item) => ({
            subjectId: item.subjectId,
            chapterId: item.chapterId,
            questionType: item.questionType,
            questionText: item.questionText,
            marks: item.marks,
            repeatYears: item.repeatYears,
            examName: item.examName,
            modelAnswer: item.modelAnswer,
          }))
        );
        count += chunk.length;
      }
    });

    revalidatePYQViews();
    return { success: true, insertedCount: count };
  } catch (err) {
    return { success: false, error: formatDbError(err, "Failed to import questions") };
  }
}
