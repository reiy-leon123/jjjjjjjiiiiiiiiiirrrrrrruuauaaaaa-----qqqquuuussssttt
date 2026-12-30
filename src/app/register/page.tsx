import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth/AuthForm";
import { getAuthPublicCapabilities } from "@/lib/auth-features";
import { getCurrentSession } from "@/lib/auth-guard";
import { getCharacterByUserId } from "@/lib/character-service";
import { getTurnstilePublicConfig } from "@/lib/turnstile";

export default async function RegisterPage() {
  const session = await getCurrentSession();
  if (session) {
    const character = await getCharacterByUserId(session.user.id);
    redirect(character ? "/hub" : "/create-character");
  }

  const turnstile = getTurnstilePublicConfig();
  const capabilities = getAuthPublicCapabilities();

  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-3 py-10 sm:px-4 sm:py-12">
      <AuthForm
        mode="register"
        turnstileSiteKey={turnstile.siteKey}
        turnstileMisconfigured={turnstile.misconfigured}
        googleEnabled={capabilities.googleEnabled}
        passwordResetEnabled={capabilities.passwordResetEnabled}
      />
      <Link
        href="/"
        className="mt-6 text-xs text-slate-500 transition hover:text-slate-300"
      >
        Kembali ke Halaman Utama
      </Link>
      <nav
        aria-label="Tautan Legal"
        className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-slate-500"
      >
        <Link
          href="/privacy"
          className="transition hover:text-slate-300 hover:underline"
        >
          Kebijakan Privasi
        </Link>
        <span aria-hidden="true">·</span>
        <Link
          href="/terms"
          className="transition hover:text-slate-300 hover:underline"
        >
          Ketentuan Layanan
        </Link>
      </nav>
    </main>
  );
}
