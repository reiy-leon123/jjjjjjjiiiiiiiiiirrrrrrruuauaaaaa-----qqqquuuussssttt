import type { Metadata } from "next";
import { SessionGuard } from "@/components/auth/SessionGuard";
import { GlobalChatDrawer } from "@/components/chat/GlobalChatDrawer";
import { AudioBootstrap } from "@/components/ui/AudioBootstrap";
import { resolveAvailableAudioTracks } from "@/lib/sprite-manifest";
import "./globals.css";

export const metadata: Metadata = {
  title: "Aruji Quest (主クエスト) — RPG Belajar Bahasa Jepang",
  description:
    "Langkah demi Langkah Menuju Master Nihongo. Belajar Hiragana, Katakana, dan Kanji JLPT N5–N1 sambil berpetualang.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const availableTracks = resolveAvailableAudioTracks();
  const mpWsUrl = (process.env.NEXT_PUBLIC_MP_WS_URL ?? "").trim() || null;

  return (
    <html lang="id" className="dark">
      <body className="min-h-screen bg-night-950 text-slate-100 antialiased selection:bg-crimson-500/30 selection:text-amber-200">
        <AudioBootstrap availableTracks={availableTracks} />
        <SessionGuard>
          {children}
          <GlobalChatDrawer wsUrl={mpWsUrl} />
        </SessionGuard>
      </body>
    </html>
  );
}
