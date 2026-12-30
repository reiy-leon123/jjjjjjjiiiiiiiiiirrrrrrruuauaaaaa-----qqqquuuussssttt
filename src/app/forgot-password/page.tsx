import Link from "next/link";
import { redirect } from "next/navigation";
import { ForgotPasswordForm } from "@/components/auth/ForgotPasswordForm";
import { getAuthPublicCapabilities } from "@/lib/auth-features";
import { getCurrentSession } from "@/lib/auth-guard";
import { getCharacterByUserId } from "@/lib/character-service";
import { getTurnstilePublicConfig } from "@/lib/turnstile";

export default async function ForgotPasswordPage() {
  const session = await getCurrentSession();
  if (session) {
    const character = await getCharacterByUserId(session.user.id);
    redirect(character ? "/hub" : "/create-character");
  }

  const turnstile = getTurnstilePublicConfig();
  const capabilities = getAuthPublicCapabilities();

  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-3 py-10 sm:px-4 sm:py-12">
      <ForgotPasswordForm
        passwordResetEnabled={capabilities.passwordResetEnabled}
        turnstileSiteKey={turnstile.siteKey}
        turnstileMisconfigured={turnstile.misconfigured}
      />
      <Link
        href="/"
        className="mt-6 text-xs text-slate-500 transition hover:text-slate-300"
      >
        Kembali ke Halaman Utama
      </Link>
    </main>
  );
}
