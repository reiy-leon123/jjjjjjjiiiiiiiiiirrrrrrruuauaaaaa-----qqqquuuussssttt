import { createHash } from "node:crypto";
import { z } from "zod";
import {
  JLPT_LEVELS,
  type JlptLevel,
  type QuestionCategory,
  type QuestionDifficulty,
} from "@/db/schema";

const QUESTION_CATEGORIES = [
  "hiragana",
  "katakana",
  "kanji",
  "vocab",
  "grammar",
] as const;
const QUESTION_DIFFICULTIES = ["normal", "shortcut", "boss"] as const;

export const bulkQuestionInputSchema = z
  .object({
    id: z.string().trim().min(1).max(64).optional(),
    jlptLevel: z.enum(JLPT_LEVELS),
    category: z.enum(QUESTION_CATEGORIES),
    difficulty: z.enum(QUESTION_DIFFICULTIES).default("normal"),
    prompt: z.string().trim().min(3).max(400),
    subPrompt: z.string().trim().max(300).nullable().optional(),
    options: z.tuple([
      z.string().trim().min(1).max(200),
      z.string().trim().min(1).max(200),
      z.string().trim().min(1).max(200),
      z.string().trim().min(1).max(200),
    ]),
    correctIndex: z.number().int().min(0).max(3),
    explanation: z.string().trim().min(3).max(500),
    lessonId: z.string().trim().min(1).max(64).nullable().optional(),
    audioUrl: z
      .string()
      .trim()
      .refine(
        (val) => val.startsWith("/") && !val.startsWith("//"),
        "audioUrl wajib berupa path lokal di public/ (dimulai dengan '/').",
      )
      .nullable()
      .optional(),
  })
  .strict();

export interface NormalizedImportQuestion {
  id: string;
  jlptLevel: JlptLevel;
  category: QuestionCategory;
  difficulty: QuestionDifficulty;
  prompt: string;
  subPrompt: string | null;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
  lessonId: string | null;
  audioUrl: string | null;
}

export interface ImportParseResult {
  valid: NormalizedImportQuestion[];
  errors: Array<{ row: number; message: string }>;
}

export function generateDeterministicQuestionId(row: {
  jlptLevel: JlptLevel;
  category: QuestionCategory;
  difficulty: QuestionDifficulty;
  prompt: string;
  subPrompt?: string | null;
}): string {
  const hash = createHash("sha256")
    .update(
      `${row.jlptLevel}|${row.category}|${row.difficulty}|${row.prompt}|${row.subPrompt ?? ""}`,
    )
    .digest("hex")
    .slice(0, 12);
  return `imp-${row.jlptLevel.toLowerCase()}-${hash}`;
}

export function parseCsvRecords(rawCsv: string): Record<string, string>[] {
  const text = rawCsv.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i] as string;
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentField += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentField += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      currentRow.push(currentField);
      currentField = "";
    } else if (ch === "\r" && next === "\n") {
      currentRow.push(currentField);
      rows.push(currentRow);
      currentRow = [];
      currentField = "";
      i++;
    } else if (ch === "\n" || ch === "\r") {
      currentRow.push(currentField);
      rows.push(currentRow);
      currentRow = [];
      currentField = "";
    } else {
      currentField += ch;
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField);
    rows.push(currentRow);
  }

  const nonEmptyRows = rows.filter((r) =>
    r.some((cell) => cell.trim().length > 0),
  );
  if (nonEmptyRows.length < 2) return [];

  const headers = (nonEmptyRows[0] ?? []).map((h) => h.trim());
  return nonEmptyRows.slice(1).map((cols) => {
    const record: Record<string, string> = {};
    for (let i = 0; i < headers.length; i++) {
      const header = headers[i];
      if (!header) continue;
      record[header] = (cols[i] ?? "").trim();
    }
    return record;
  });
}

function normalizeCsvRow(record: Record<string, string>): unknown {
  let options: unknown;
  if (record.option1 || record.option2 || record.option3 || record.option4) {
    options = [
      record.option1 ?? "",
      record.option2 ?? "",
      record.option3 ?? "",
      record.option4 ?? "",
    ];
  } else if (record.options) {
    try {
      const parsed: unknown = JSON.parse(record.options);
      options = parsed;
    } catch {
      options = record.options.split("|").map((s) => s.trim());
    }
  }

  const rawCorrect = record.correctIndex ?? "";
  const correctIndex =
    rawCorrect.trim().length > 0 ? Number(rawCorrect) : Number.NaN;

  const out: Record<string, unknown> = {
    jlptLevel: (record.jlptLevel ?? "").toUpperCase(),
    category: (record.category ?? "").toLowerCase(),
    difficulty: (record.difficulty || "normal").toLowerCase(),
    prompt: record.prompt ?? "",
    subPrompt: record.subPrompt ? record.subPrompt : null,
    options,
    correctIndex,
    explanation: record.explanation ?? "",
    lessonId: record.lessonId ? record.lessonId : null,
    audioUrl: record.audioUrl ? record.audioUrl : null,
  };
  if (record.id && record.id.trim().length > 0) {
    out.id = record.id.trim();
  }
  return out;
}

export function parseQuestionsPayload(
  raw: string,
  format: "json" | "csv",
): ImportParseResult {
  let rawItems: unknown[] = [];

  if (format === "json") {
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw.replace(/^\uFEFF/, ""));
    } catch (err) {
      return {
        valid: [],
        errors: [
          {
            row: 1,
            message: `JSON tidak valid: ${err instanceof Error ? err.message : "parse error"}`,
          },
        ],
      };
    }

    if (Array.isArray(parsed)) {
      rawItems = parsed;
    } else if (
      parsed &&
      typeof parsed === "object" &&
      Array.isArray((parsed as { questions?: unknown }).questions)
    ) {
      rawItems = (parsed as { questions: unknown[] }).questions;
    } else {
      return {
        valid: [],
        errors: [
          {
            row: 1,
            message:
              "JSON harus berupa array soal atau objek { questions: [...] }.",
          },
        ],
      };
    }
  } else {
    rawItems = parseCsvRecords(raw).map(normalizeCsvRow);
  }

  const valid: NormalizedImportQuestion[] = [];
  const errors: Array<{ row: number; message: string }> = [];
  const seenIds = new Set<string>();

  for (let i = 0; i < rawItems.length; i++) {
    const rowNumber = format === "csv" ? i + 2 : i + 1;
    const checked = bulkQuestionInputSchema.safeParse(rawItems[i]);
    if (!checked.success) {
      const issue = checked.error.issues[0];
      errors.push({
        row: rowNumber,
        message: `${issue?.path.join(".") || "row"}: ${issue?.message ?? "tidak valid"}`,
      });
      continue;
    }

    const v = checked.data;
    const id = v.id ?? generateDeterministicQuestionId(v);
    if (seenIds.has(id)) {
      errors.push({
        row: rowNumber,
        message: `Duplikat ID soal "${id}" dalam satu file impor.`,
      });
      continue;
    }
    seenIds.add(id);

    valid.push({
      id,
      jlptLevel: v.jlptLevel,
      category: v.category,
      difficulty: v.difficulty,
      prompt: v.prompt,
      subPrompt: v.subPrompt ?? null,
      options: v.options,
      correctIndex: v.correctIndex,
      explanation: v.explanation,
      lessonId: v.lessonId ?? null,
      audioUrl: v.audioUrl ?? null,
    });
  }

  return { valid, errors };
}
