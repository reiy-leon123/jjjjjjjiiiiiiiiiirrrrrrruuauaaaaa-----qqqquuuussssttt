"use client";

import { Heart, Shield, Sparkles, Sword } from "lucide-react";
import { motion } from "motion/react";
import { useRouter } from "next/navigation";
import { type FormEvent, useRef, useState } from "react";
import { CharacterAvatar } from "@/components/ui/CharacterAvatar";
import type { CharacterGender } from "@/db/schema";
import { CHARACTER_ASSETS } from "@/lib/assets";
import { audioEngine } from "@/lib/audio";
import { INITIAL_CHARACTER_STATS } from "@/lib/validators";

interface CreateCharacterFormProps {
  suggestedName: string;
}

const GENDER_OPTIONS: CharacterGender[] = ["male", "female"];

export function CreateCharacterForm({
  suggestedName,
}: CreateCharacterFormProps) {
  const router = useRouter();
  const isSubmittingRef = useRef(false);

  const [gender, setGender] = useState<CharacterGender>("male");
  const [name, setName] = useState(suggestedName);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const selectedProfile = CHARACTER_ASSETS[gender];

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmittingRef.current) return;

    const trimmed = name.trim();
    if (trimmed.length < 2 || trimmed.length > 20) {
      setErrorMessage("Nama karakter harus antara 2 hingga 20 karakter.");
      return;
    }
    if (!/^[a-zA-Z0-9 ]+$/.test(trimmed)) {
      setErrorMessage(
        "Nama karakter hanya boleh berisi huruf, angka, dan spasi.",
      );
      return;
    }

    isSubmittingRef.current = true;
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const response = await fetch("/api/character", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed, gender }),
      });

      const payload = (await response.json().catch(() => null)) as {
        error?: { message?: string };
      } | null;

      if (!response.ok) {
        if (response.status === 409) {
          router.replace("/hub");
          router.refresh();
          return;
        }
        setErrorMessage(
          payload?.error?.message ?? "Gagal membuat karakter. Coba lagi.",
        );
        return;
      }

      router.replace("/hub");
      router.refresh();
    } catch {
      setErrorMessage("Tidak dapat terhubung ke server. Coba lagi.");
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="w-full max-w-3xl rounded-3xl border border-slate-800 bg-night-900/95 p-6 shadow-2xl shadow-black/60 sm:p-8"
    >
      <div className="mb-6 text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-gold-500/35 bg-gold-500/10 px-3 py-1 text-xs font-semibold tracking-wider text-gold-400 uppercase">
          <Sparkles className="h-3.5 w-3.5" />
          Langkah Pertama Petualangan
        </span>
        <h1 className="mt-3 text-2xl font-bold text-slate-50 sm:text-3xl">
          Pilih Pahlawan Nihongomu
        </h1>
        <p className="mt-1.5 text-sm text-slate-400">
          Satu karakter bebas menjelajahi seluruh zona JLPT N5 hingga N1 dengan
          checkpoint terpisah.
        </p>
      </div>

      {errorMessage ? (
        <div
          role="alert"
          className="mb-5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200"
        >
          {errorMessage}
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="space-y-6">
        <fieldset>
          <legend className="mb-3 text-sm font-semibold text-slate-200">
            Pilih Karakter &amp; Gender
          </legend>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {GENDER_OPTIONS.map((option) => {
              const profile = CHARACTER_ASSETS[option];
              const active = gender === option;
              return (
                <button
                  key={option}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setGender(option);
                    audioEngine.playCharacterVoice(option, "greeting");
                  }}
                  className={`group flex flex-col rounded-2xl border p-4 text-left transition ${
                    active
                      ? "border-gold-400 bg-night-850 ring-2 ring-gold-400/30"
                      : "border-slate-800 bg-night-950/70 hover:border-slate-700"
                  }`}
                >
                  <CharacterAvatar gender={option} size="lg" />
                  <div className="mt-4 flex items-center justify-between gap-2">
                    <div>
                      <p className="text-lg font-bold text-slate-50">
                        {profile.codeName}
                      </p>
                      <p className="text-xs font-medium text-gold-400">
                        {profile.title} · {profile.genderLabel}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                        active
                          ? "bg-gold-500 text-night-950"
                          : "bg-slate-800 text-slate-400"
                      }`}
                    >
                      {active ? "Dipilih" : "Pilih"}
                    </span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-400">
                    {profile.description}
                  </p>
                </button>
              );
            })}
          </div>
        </fieldset>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label
              htmlFor="character-name"
              className="mb-1.5 block text-sm font-semibold text-slate-200"
            >
              Nama Karakter
            </label>
            <input
              id="character-name"
              name="name"
              type="text"
              required
              minLength={2}
              maxLength={20}
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder={`Contoh: ${selectedProfile.codeName} Arj`}
              className="w-full rounded-xl border border-slate-700/80 bg-night-950 px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-gold-400 focus:outline-none"
            />
            <p className="mt-1.5 text-xs text-slate-400">
              2–20 karakter, huruf, angka, dan spasi saja.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-night-950/80 p-4">
            <p className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
              Statistik Awal (Level {INITIAL_CHARACTER_STATS.level})
            </p>
            <div className="mt-3 grid grid-cols-3 gap-2">
              <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-2.5 text-center">
                <Heart className="mx-auto h-4 w-4 text-emerald-400" />
                <p className="mt-1 text-base font-bold text-slate-50">
                  {INITIAL_CHARACTER_STATS.maxHp}
                </p>
                <p className="text-[11px] text-slate-400">Max HP</p>
              </div>
              <div className="rounded-xl border border-crimson-500/25 bg-crimson-500/10 p-2.5 text-center">
                <Sword className="mx-auto h-4 w-4 text-rose-400" />
                <p className="mt-1 text-base font-bold text-slate-50">
                  {INITIAL_CHARACTER_STATS.atk}
                </p>
                <p className="text-[11px] text-slate-400">ATK</p>
              </div>
              <div className="rounded-xl border border-sky-500/25 bg-sky-500/10 p-2.5 text-center">
                <Shield className="mx-auto h-4 w-4 text-sky-400" />
                <p className="mt-1 text-base font-bold text-slate-50">
                  {INITIAL_CHARACTER_STATS.def}
                </p>
                <p className="text-[11px] text-slate-400">DEF</p>
              </div>
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-crimson-600 to-crimson-500 px-5 py-3.5 text-sm font-bold text-white shadow-lg shadow-crimson-600/25 transition hover:from-crimson-500 hover:to-rose-500 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting
            ? "Menyiapkan karakter & 5 zona JLPT..."
            : `Mulai Petualangan sebagai ${selectedProfile.codeName}`}
        </button>
      </form>
    </motion.div>
  );
}
