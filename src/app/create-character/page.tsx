import { redirect } from "next/navigation";
import { CreateCharacterForm } from "@/components/character/CreateCharacterForm";
import {
  getCharacterByUserId,
  requireAuthenticatedPage,
} from "@/lib/character-service";

export default async function CreateCharacterPage() {
  const session = await requireAuthenticatedPage();
  const existing = await getCharacterByUserId(session.user.id);
  if (existing) {
    redirect("/hub");
  }

  const sanitizedSuggestion = session.user.name
    .replace(/[^a-zA-Z0-9 ]/g, "")
    .trim()
    .slice(0, 20);

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <CreateCharacterForm
        suggestedName={
          sanitizedSuggestion.length >= 2 ? sanitizedSuggestion : ""
        }
      />
    </main>
  );
}
