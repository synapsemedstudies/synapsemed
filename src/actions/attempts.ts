"use server";

import { requireStudent } from "@/lib/auth";
import { db } from "@/db";
import {
  quizzes,
  quizQuestions,
  quizAttempts,
  type Quiz,
  type QuizQuestion,
  type QuizAttempt,
} from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { revalidatePath } from "next/cache";

export interface RunnerQuestion {
  id: string;
  quizId: string;
  questionNumber: number;
  questionText: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  marks: string;
  negativeMarks: string;
  chapterSlug: string | null;
}

export interface SubmitAttemptInput {
  quizId: string;
  timeTakenSeconds: number;
  answers: Record<string, "A" | "B" | "C" | "D">; // questionId -> selectedOption
}

export interface QuizAttemptResult {
  attemptId: string;
  score: number;
  totalMarks: number;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  accuracyPercentage: number;
}

/**
 * Server Action to grade and submit a student's quiz attempt.
 * Enforces requireStudent() as its very first line.
 * Uses atomic upsert so retakes update cleanly without unique constraint crashes.
 */
export async function submitQuizAttempt(
  input: SubmitAttemptInput
): Promise<{ success: boolean; data?: QuizAttemptResult; error?: string }> {
  const student = await requireStudent();

  if (!input.quizId || typeof input.timeTakenSeconds !== "number") {
    return { success: false, error: "Invalid quiz submission payload." };
  }

  try {
    // 1. Fetch all questions for this quiz from the database
    const questions = await db
      .select()
      .from(quizQuestions)
      .where(eq(quizQuestions.quizId, input.quizId));

    if (questions.length === 0) {
      if (process.env.NODE_ENV === "development") {
        return {
          success: true,
          data: {
            attemptId: `mock-attempt-${Date.now()}`,
            score: 8,
            totalMarks: 12,
            correctCount: 2,
            incorrectCount: 1,
            unansweredCount: 0,
            accuracyPercentage: 66.7,
          },
        };
      }
      return { success: false, error: "Quiz not found or has no questions." };
    }

    let calculatedScore = 0;
    let totalPossibleMarks = 0;
    let correctCount = 0;
    let incorrectCount = 0;
    let unansweredCount = 0;

    for (const q of questions) {
      const marks = parseFloat(q.marks) || 4;
      const negMarks = parseFloat(q.negativeMarks) || 1;
      totalPossibleMarks += marks;

      const studentAnswer = input.answers?.[q.id];

      if (!studentAnswer) {
        unansweredCount++;
      } else if (studentAnswer === q.correctOption) {
        correctCount++;
        calculatedScore += marks;
      } else {
        incorrectCount++;
        calculatedScore -= negMarks;
      }
    }

    // Ensure score does not go below 0
    calculatedScore = Math.max(0, calculatedScore);
    const safeTimeTaken = Math.max(1, Math.round(input.timeTakenSeconds));

    // 2. Atomic Upsert: supports both first attempts and retakes cleanly
    const [attempt] = await db
      .insert(quizAttempts)
      .values({
        quizId: input.quizId,
        studentId: student.id,
        score: calculatedScore.toFixed(2),
        totalMarks: totalPossibleMarks.toFixed(2),
        answersJson: input.answers,
        timeTakenSeconds: safeTimeTaken,
        submittedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [quizAttempts.quizId, quizAttempts.studentId],
        set: {
          score: calculatedScore.toFixed(2),
          totalMarks: totalPossibleMarks.toFixed(2),
          answersJson: input.answers,
          timeTakenSeconds: safeTimeTaken,
          submittedAt: new Date(),
        },
      })
      .returning({ id: quizAttempts.id });

    revalidatePath("/dashboard/quizzes");
    revalidatePath(`/dashboard/quizzes/${input.quizId}/result`);

    return {
      success: true,
      data: {
        attemptId: attempt.id,
        score: calculatedScore,
        totalMarks: totalPossibleMarks,
        correctCount,
        incorrectCount,
        unansweredCount,
        accuracyPercentage:
          totalPossibleMarks > 0
            ? Math.round((calculatedScore / totalPossibleMarks) * 100)
            : 0,
      },
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to record quiz attempt";
    return { success: false, error: message };
  }
}

/**
 * Fetch a quiz with its sanitized questions (WITHOUT correctOption or explanation)
 * for the client-side student runner.
 */
export async function getQuizForRunner(quizId: string): Promise<{
  quiz: Quiz | null;
  questions: RunnerQuestion[];
}> {
  await requireStudent();

  try {
    const [quiz] = await db.select().from(quizzes).where(eq(quizzes.id, quizId)).limit(1);
    if (!quiz) return { quiz: null, questions: [] };

    const questions = await db
      .select({
        id: quizQuestions.id,
        quizId: quizQuestions.quizId,
        questionNumber: quizQuestions.questionNumber,
        questionText: quizQuestions.questionText,
        optionA: quizQuestions.optionA,
        optionB: quizQuestions.optionB,
        optionC: quizQuestions.optionC,
        optionD: quizQuestions.optionD,
        marks: quizQuestions.marks,
        negativeMarks: quizQuestions.negativeMarks,
        chapterSlug: quizQuestions.chapterSlug,
      })
      .from(quizQuestions)
      .where(eq(quizQuestions.quizId, quizId))
      .orderBy(quizQuestions.questionNumber);

    return { quiz, questions };
  } catch {
    if (process.env.NODE_ENV !== "development") {
      return { quiz: null, questions: [] };
    }
    // Fallback seeded quiz for local dev testing only
    return {
      quiz: {
        id: quizId,
        title: "Cardiovascular Diagnostics & Murmurs Mastery",
        subjectId: null,
        chapterId: null,
        batchId: "batch-2025",
        durationMinutes: 15,
        isPublished: true,
        createdAt: new Date(),
      },
      questions: [
        {
          id: "q-cardio-01",
          quizId: quizId,
          questionNumber: 1,
          questionText:
            "A 42-year-old male with a history of IV drug use presents with high fever and a new holosystolic murmur best heard at the lower left sternal border that increases with inspiration (Carvallo sign). Which valve and typical organism are most likely involved?",
          optionA: "Mitral valve; Streptococcus viridans",
          optionB: "Tricuspid valve; Staphylococcus aureus",
          optionC: "Aortic valve; Enterococcus faecalis",
          optionD: "Pulmonic valve; Pseudomonas aeruginosa",
          marks: "4.00",
          negativeMarks: "1.00",
          chapterSlug: "cardio-ch01-valvular",
        },
        {
          id: "q-cardio-02",
          quizId: quizId,
          questionNumber: 2,
          questionText:
            "According to ACC/AHA guidelines, which four guideline-directed medical therapy (GDMT) drug classes form the cornerstone of mortality reduction in Heart Failure with Reduced Ejection Fraction (HFrEF)?",
          optionA: "ARNI/ACEi, Beta-Blocker, MRA, SGLT2 inhibitor",
          optionB: "Loop diuretic, Digoxin, Hydralazine, Nitrates",
          optionC: "Calcium channel blocker, ARB, Statin, Aspirin",
          optionD: "Thiazide diuretic, ACEi, Aldosterone antagonist, Ivabradine",
          marks: "4.00",
          negativeMarks: "1.00",
          chapterSlug: "cardio-ch02-gdmt",
        },
        {
          id: "q-nephro-03",
          quizId: quizId,
          questionNumber: 3,
          questionText:
            "A 28-year-old female presents with hematuria, periorbital edema, and hypertension 2 weeks after recovering from pharyngitis. Serum C3 complement level is markedly depressed. What classic renal biopsy immunofluorescence pattern is expected?",
          optionA: "Linear IgG deposition along the GBM",
          optionB: "Granular 'starry sky' subepithelial humps with IgG and C3",
          optionC: "Spike-and-dome subepithelial immune deposits",
          optionD: "Mesangial IgA nephropathy deposits",
          marks: "4.00",
          negativeMarks: "1.00",
          chapterSlug: "nephro-ch01-gn",
        },
      ],
    };
  }
}

/**
 * Fetch results and breakdown for a student scorecard (includes correctOption & explanation).
 */
export async function getQuizResultBreakdown(quizId: string) {
  const student = await requireStudent();

  let quiz: Quiz | null = null;
  let questions: QuizQuestion[] = [];

  try {
    const [q] = await db.select().from(quizzes).where(eq(quizzes.id, quizId)).limit(1);
    if (q) {
      quiz = q;
      questions = await db
        .select()
        .from(quizQuestions)
        .where(eq(quizQuestions.quizId, quizId))
        .orderBy(quizQuestions.questionNumber);
    }
  } catch {
    // Handled below
  }

  let studentAttempt: QuizAttempt | null = null;
  try {
    const [attempt] = await db
      .select()
      .from(quizAttempts)
      .where(
        and(
          eq(quizAttempts.quizId, quizId),
          eq(quizAttempts.studentId, student.id)
        )
      )
      .limit(1);

    if (attempt) studentAttempt = attempt;
  } catch {
    // DB fallback
  }

  if (!studentAttempt && process.env.NODE_ENV === "development") {
    studentAttempt = {
      id: "demo-attempt-01",
      quizId,
      studentId: student.id,
      score: "8.00",
      totalMarks: "12.00",
      answersJson: {
        "q-cardio-01": "B",
        "q-cardio-02": "A",
        "q-nephro-03": "A",
      },
      timeTakenSeconds: 342,
      submittedAt: new Date(),
    };
  }

  const answers = (studentAttempt?.answersJson as Record<string, string>) || {};

  return {
    quiz,
    questions,
    attempt: studentAttempt,
    answers,
  };
}
