import Link from "next/link";
import { ResetPasswordForm } from "@/components/auth/ResetPasswordForm";

interface ResetPasswordPageProps {
  searchParams: Promise<{
    token?: string | string[];
    error?: string | string[];
  }>;
}

export default async function ResetPasswordPage({
  searchParams,
}: ResetPasswordPageProps) {
  const params = await searchParams;
  const rawToken = Array.isArray(params.token) ? params.token[0] : params.token;
  const rawError = Array.isArray(params.error) ? params.error[0] : params.error;

  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-3 py-10 sm:px-4 sm:py-12">
      <ResetPasswordForm
        initialToken={rawToken ?? ""}
        initialError={rawError ?? null}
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
