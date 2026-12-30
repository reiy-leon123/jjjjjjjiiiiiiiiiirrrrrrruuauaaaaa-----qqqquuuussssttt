import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth/AuthForm";
import { getCurrentSession } from "@/lib/auth-guard";
import { getCharacterByUserId } from "@/lib/character-service";
import { getLoginNoticeMessage } from "@/lib/session-guard";
import { getTurnstilePublicConfig } from "@/lib/turnstile";

interface LoginPageProps {
  searchParams: Promise<{ reason?: string | string[] }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const session = await getCurrentSession();
  if (session) {
    const character = await getCharacterByUserId(session.user.id);
    redirect(character ? "/hub" : "/create-character");
  }

  const params = await searchParams;
  const noticeMessage = getLoginNoticeMessage(params.reason);
  const turnstile = getTurnstilePublicConfig();

  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-3 py-10 sm:px-4 sm:py-12">
      <AuthForm
        mode="login"
        noticeMessage={noticeMessage}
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
