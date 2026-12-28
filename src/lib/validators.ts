import { z } from "zod";
import { JLPT_LEVELS, type JlptLevel } from "@/db/schema";

export const jlptLevelSchema = z.enum(JLPT_LEVELS);
export const characterGenderSchema = z.enum(["male", "female"]);

export const createCharacterSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Nama karakter minimal 2 karakter.")
      .max(20, "Nama karakter maksimal 20 karakter.")
      .regex(
        /^[a-zA-Z0-9 ]+$/,
        "Nama karakter hanya boleh berisi huruf, angka, dan spasi.",
      ),
    gender: characterGenderSchema,
  })
  .strict();

export type CreateCharacterInput = z.infer<typeof createCharacterSchema>;

export const INITIAL_CHARACTER_STATS = {
  level: 1,
  exp: 0,
  maxHp: 100,
  atk: 15,
  def: 5,
  coins: 0,
  lastPlayedJlpt: "N5" as JlptLevel,
} as const;

export function expToNextLevel(level: number): number {
  const safeLevel = Math.max(1, Math.floor(level));
  return safeLevel * 50;
}

export function parseJlptLevelParam(raw: string): JlptLevel | null {
  const parsed = jlptLevelSchema.safeParse(raw.trim().toUpperCase());
  return parsed.success ? parsed.data : null;
}
