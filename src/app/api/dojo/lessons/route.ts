import { NextResponse } from "next/server";
import { apiError } from "@/lib/api-response";
import { requireOwnedCharacter } from "@/lib/auth-guard";
import { getDojoLessonsForCharacter } from "@/lib/dojo-service";
import { dojoLessonsQuerySchema } from "@/lib/validators";

export async function GET(request: Request) {
  const auth = await requireOwnedCharacter(request);
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const rawCategory = searchParams.get("category")?.trim().toLowerCase();
  const rawJlpt = searchParams.get("jlpt")?.trim().toUpperCase();
  const rawStatus = searchParams.get("status")?.trim().toLowerCase();

  const parsed = dojoLessonsQuerySchema.safeParse({
    ...(rawCategory ? { category: rawCategory } : {}),
    ...(rawJlpt ? { jlpt: rawJlpt } : {}),
    ...(rawStatus ? { status: rawStatus } : {}),
  });

  if (!parsed.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      "Parameter filter materi Dojo tidak valid.",
    );
  }

  const result = await getDojoLessonsForCharacter(
    auth.character.id,
    parsed.data,
  );
  return NextResponse.json(result);
}
