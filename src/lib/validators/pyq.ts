import { z } from "zod";

export const PYQ_QUESTION_TYPES = ["laq", "saq", "case"] as const;
export type PYQQuestionType = (typeof PYQ_QUESTION_TYPES)[number];

/**
 * Shared Zod schema for creating/updating a single PYQ question.
 * Single source of truth used by both Client UI and Server Actions.
 */
export const PYQInputSchema = z.object({
  subjectId: z.string().uuid("Please select a valid subject"),
  chapterId: z.string().uuid("Please select a valid chapter"),
  questionType: z.enum(PYQ_QUESTION_TYPES, {
    errorMap: () => ({ message: "Question type must be laq, saq, or case" }),
  }),
  questionText: z
    .string()
    .trim()
    .min(5, "Question text must be at least 5 characters")
    .max(5000, "Question text is too long"),
  marks: z.coerce
    .number()
    .int("Marks must be a whole number")
    .min(1, "Marks must be at least 1")
    .max(50, "Marks cannot exceed 50"),
  repeatYears: z
    .string()
    .trim()
    .max(200, "Repeat years text is too long")
    .default(""),
  examName: z
    .string()
    .trim()
    .max(120, "Exam name is too long")
    .optional()
    .transform((v) => v || "University Exam"),
  modelAnswer: z
    .string()
    .trim()
    .min(5, "Model answer must be at least 5 characters")
    .max(30000, "Model answer is too long"),
});

export type PYQInput = z.infer<typeof PYQInputSchema>;

/**
 * Schema for updating an existing PYQ question.
 */
export const PYQUpdateSchema = PYQInputSchema.extend({
  id: z.string().uuid("Invalid question ID"),
});

export type PYQUpdateInput = z.infer<typeof PYQUpdateSchema>;

/**
 * Schemas for Subjects & Chapters.
 */
export const SubjectInputSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, "Subject title must be at least 2 characters")
    .max(120, "Subject title is too long"),
  batchId: z
    .string()
    .trim()
    .max(64, "Batch ID is too long")
    .optional()
    .transform((v) => v || "batch-2025"),
});

export const SubjectUpdateSchema = SubjectInputSchema.extend({
  id: z.string().uuid("Invalid subject ID"),
});

export const ChapterInputSchema = z.object({
  subjectId: z.string().uuid("Please select a valid subject"),
  title: z
    .string()
    .trim()
    .min(2, "Chapter title must be at least 2 characters")
    .max(160, "Chapter title is too long"),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(2, "Slug must be at least 2 characters")
    .max(120, "Slug is too long")
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      "Slug may only contain lowercase letters, numbers, and single hyphens"
    ),
});

export const ChapterUpdateSchema = ChapterInputSchema.extend({
  id: z.string().uuid("Invalid chapter ID"),
});

/**
 * Zod schema for validating each row parsed from an Excel (.xlsx) PYQ workbook.
 * Strictly rejects invalid question_type values instead of silently coercing them.
 */
export const PYQExcelRowSchema = z.object({
  question_type: z.enum(PYQ_QUESTION_TYPES, {
    errorMap: () => ({ message: "question_type must be one of: laq, saq, case" }),
  }),
  question_text: z
    .string()
    .trim()
    .min(5, "Question text must be at least 5 characters")
    .max(5000, "Question text is too long"),
  marks: z.coerce
    .number()
    .int("Marks must be a whole number")
    .min(1, "Marks must be at least 1")
    .max(50, "Marks cannot exceed 50"),
  repeat_years: z
    .string()
    .trim()
    .max(200, "Repeat years text is too long")
    .optional()
    .default(""),
  exam_name: z
    .string()
    .trim()
    .max(120, "Exam name is too long")
    .optional()
    .transform((v) => v || "University Exam"),
  model_answer: z
    .string()
    .trim()
    .min(5, "Model answer must be at least 5 characters")
    .max(30000, "Model answer is too long"),
});

export type PYQExcelRow = z.infer<typeof PYQExcelRowSchema>;

export interface PYQRowValidationError {
  rowNumber: number;
  field: string;
  message: string;
}

export interface PYQParseResult {
  validRows: PYQInput[];
  errors: PYQRowValidationError[];
  totalRows: number;
}

/**
 * Normalizes a raw Excel row object's keys and string values.
 */
export function normalizePYQExcelRow(
  rawRow: Record<string, unknown>
): Record<string, unknown> {
  const normalized: Record<string, unknown> = {};

  for (const [key, val] of Object.entries(rawRow)) {
    const cleanKey = key
      .trim()
      .toLowerCase()
      .replace(/[\s\-_]+/g, "_");

    let mappedKey = cleanKey;
    if (cleanKey === "type" || cleanKey === "q_type") {
      mappedKey = "question_type";
    } else if (cleanKey === "question" || cleanKey === "q_text" || cleanKey === "stem") {
      mappedKey = "question_text";
    } else if (cleanKey === "years" || cleanKey === "repeat_year" || cleanKey === "exam_years") {
      mappedKey = "repeat_years";
    } else if (cleanKey === "exam" || cleanKey === "paper") {
      mappedKey = "exam_name";
    } else if (cleanKey === "answer" || cleanKey === "solution") {
      mappedKey = "model_answer";
    }

    if (mappedKey === "question_type" && typeof val === "string") {
      normalized[mappedKey] = val.trim().toLowerCase();
    } else if (mappedKey === "repeat_years" && (typeof val === "number" || typeof val === "string")) {
      normalized[mappedKey] = String(val).trim();
    } else if (typeof val === "string") {
      normalized[mappedKey] = val.trim();
    } else {
      normalized[mappedKey] = val;
    }
  }

  return normalized;
}

/**
 * Validates parsed Excel rows against PYQExcelRowSchema and attaches subjectId/chapterId.
 * Returns structured validRows and 1-based spreadsheet row errors.
 */
export function validatePYQExcelRows(
  rawRows: Record<string, unknown>[],
  subjectId: string,
  chapterId: string
): PYQParseResult {
  const validRows: PYQInput[] = [];
  const errors: PYQRowValidationError[] = [];

  rawRows.forEach((rawRow, idx) => {
    const rowNumber = idx + 2; // Row 1 is header
    const normalized = normalizePYQExcelRow(rawRow);
    const parsed = PYQExcelRowSchema.safeParse(normalized);

    if (parsed.success) {
      validRows.push({
        subjectId,
        chapterId,
        questionType: parsed.data.question_type,
        questionText: parsed.data.question_text,
        marks: parsed.data.marks,
        repeatYears: parsed.data.repeat_years,
        examName: parsed.data.exam_name,
        modelAnswer: parsed.data.model_answer,
      });
    } else {
      for (const issue of parsed.error.issues) {
        errors.push({
          rowNumber,
          field: issue.path.join(".") || "row",
          message: issue.message,
        });
      }
    }
  });

  return {
    validRows,
    errors,
    totalRows: rawRows.length,
  };
}

/**
 * Utility to generate a clean URL-safe slug from a chapter title.
 */
export function slugifyChapterTitle(title: string): string {
  return title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
