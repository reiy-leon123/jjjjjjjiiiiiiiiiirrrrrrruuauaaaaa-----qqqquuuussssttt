import { NextResponse } from "next/server";
import { requireOwnedCharacter } from "@/lib/auth-guard";
import { getHistorySummaryForCharacter } from "@/lib/history-service";

export async function GET(request: Request) {
  const auth = await requireOwnedCharacter(request);
  if (!auth.ok) return auth.response;

  const summary = await getHistorySummaryForCharacter(auth.character.id);
  return NextResponse.json(summary);
}
