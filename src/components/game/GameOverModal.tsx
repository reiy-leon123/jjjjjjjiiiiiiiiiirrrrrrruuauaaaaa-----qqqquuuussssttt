"use client";

import { BookOpen, Home, RotateCcw, Skull } from "lucide-react";
import Link from "next/link";
import { Modal } from "@/components/ui/Modal";
import type { WrongQuestionItem } from "@/stores/useGameStore";

interface GameOverModalProps {
  open: boolean;
  respawning: boolean;
  checkpointNumber: number;
  jlptLevel?: string;
  monstersDefeated?: number;
  questionsCorrect?: number;
  questionsWrong?: number;
  wrongQuestions: WrongQuestionItem[];
  onRespawn: () => void;
}

export function GameOverModal({
  open,
  respawning,
  checkpointNumber,
  jlptLevel,
  monstersDefeated = 0,
  questionsCorrect = 0,
  questionsWrong = 0,
  wrongQuestions,
  onRespawn,
}: GameOverModalProps) {
  return (
    <Modal
      open={open}
      onClose={onRespawn}
      title="Pertarungan Berakhir"
      description="Tenang — seluruh EXP, Level, Koin, Item, dan progres SRS Anda tetap tersimpan aman."
      dismissible={false}
      maxWidthClass="max-w-xl"
    >
      <div className="space-y-4">
        <div className="flex items-center gap-2.5 rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          <Skull className="h-5 w-5 shrink-0 text-rose-400" />
          <span>
            Anda dapat bangkit kembali dengan HP penuh di{" "}
            <strong>
              Checkpoint {checkpointNumber}
              {jlptLevel ? ` (${jlptLevel})` : ""}
            </strong>{" "}
            tanpa kehilangan progres.
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl border border-slate-800 bg-night-950/90 px-2 py-2.5">
            <p className="text-[11px] font-medium text-slate-400">Monster</p>
            <p className="mt-0.5 text-base font-bold text-slate-100">
              {monstersDefeated}
            </p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-night-950/90 px-2 py-2.5">
            <p className="text-[11px] font-medium text-slate-400">
              Benar / Salah
            </p>
            <p className="mt-0.5 text-base font-bold">
              <span className="text-emerald-400">{questionsCorrect}</span>
              <span className="mx-1 text-slate-500">/</span>
              <span className="text-rose-400">{questionsWrong}</span>
            </p>
          </div>
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-2 py-2.5">
            <p className="text-[11px] font-medium text-emerald-300">
              Progres & Koin
            </p>
            <p className="mt-0.5 text-base font-bold text-emerald-200">Aman</p>
          </div>
        </div>

        {wrongQuestions.length > 0 ? (
          <div>
            <h3 className="text-xs font-bold tracking-wider text-slate-400 uppercase">
              Ulasan Soal yang Perlu Dipelajari ({wrongQuestions.length})
            </h3>
            <ul className="mt-2 max-h-56 space-y-2 overflow-y-auto pr-1">
              {wrongQuestions.map((item) => (
                <li
                  key={`${item.questionId}-${item.correctAnswerText}`}
                  className="rounded-xl border border-slate-800 bg-night-950/90 p-3 text-xs"
                >
                  <p className="font-medium text-slate-200">{item.prompt}</p>
                  {item.subPrompt ? (
                    <p className="font-jp mt-1 text-base font-bold text-gold-400">
                      {item.subPrompt}
                    </p>
                  ) : null}
                  <p className="mt-1 text-emerald-300">
                    Jawaban benar: <strong>{item.correctAnswerText}</strong>
                  </p>
                  <p className="mt-0.5 text-slate-400">{item.explanation}</p>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:flex-wrap sm:justify-end">
          <Link
            href="/hub"
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-night-950 px-4 py-2 text-sm font-semibold text-slate-200 transition hover:border-slate-500 hover:text-white"
          >
            <Home className="h-4 w-4" />
            <span>Kembali ke Hub</span>
          </Link>

          <Link
            href="/dojo"
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 text-sm font-semibold text-emerald-200 transition hover:bg-emerald-500/20"
          >
            <BookOpen className="h-4 w-4" />
            <span>Belajar di Dojo</span>
          </Link>

          <button
            type="button"
            disabled={respawning}
            onClick={onRespawn}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-crimson-600 to-crimson-500 px-5 py-2 text-sm font-bold text-white transition hover:from-crimson-500 hover:to-rose-500 disabled:opacity-60"
          >
            <RotateCcw className="h-4 w-4" />
            <span>
              {respawning
                ? "Memulihkan..."
                : `Respawn di CP ${checkpointNumber}`}
            </span>
          </button>
        </div>
      </div>
    </Modal>
  );
}
