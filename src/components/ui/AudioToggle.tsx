"use client";

import { Music, Volume2, VolumeX } from "lucide-react";
import { useEffect, useState } from "react";
import {
  type AudioPreferences,
  audioEngine,
  JAPANESE_VOICE_PACKS,
  type JapaneseVoicePack,
} from "@/lib/audio";

interface AudioToggleProps {
  compact?: boolean;
}

export function AudioToggle({ compact = false }: AudioToggleProps) {
  const [prefs, setPrefs] = useState<AudioPreferences>({
    muted: false,
    bgmMuted: false,
    volume: 0.6,
    speechVoice: "female",
  });

  useEffect(() => {
    return audioEngine.subscribe(setPrefs);
  }, []);

  const isMuted = prefs.muted || prefs.volume === 0;
  const volumePercent = Math.round(prefs.volume * 100);

  return (
    <div className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-night-900/95 px-2.5 py-1.5">
      <button
        type="button"
        aria-label={isMuted ? "Aktifkan suara game" : "Bisukan suara game"}
        aria-pressed={isMuted}
        onClick={() => {
          const nextMuted = !isMuted;
          audioEngine.setMuted(nextMuted);
          if (!nextMuted) {
            audioEngine.playSfx("click");
          }
        }}
        className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-200 transition hover:bg-night-850 hover:text-gold-400"
      >
        {isMuted ? (
          <VolumeX className="h-4 w-4 text-rose-400" />
        ) : (
          <Volume2 className="h-4 w-4 text-emerald-400" />
        )}
      </button>

      <button
        type="button"
        title={prefs.bgmMuted ? "Musik latar nonaktif" : "Musik latar aktif"}
        aria-label={
          prefs.bgmMuted ? "Aktifkan musik latar" : "Bisukan musik latar"
        }
        aria-pressed={prefs.bgmMuted}
        onClick={() => {
          audioEngine.toggleBgmMute();
          if (!isMuted) {
            audioEngine.playSfx("click");
          }
        }}
        className={`inline-flex h-7 w-7 items-center justify-center rounded-lg transition hover:bg-night-850 ${
          prefs.bgmMuted || isMuted
            ? "text-slate-500 hover:text-slate-300"
            : "text-gold-400 hover:text-gold-300"
        }`}
      >
        <Music className="h-3.5 w-3.5" />
      </button>

      {!compact ? (
        <>
          <input
            type="range"
            min={0}
            max={100}
            value={isMuted ? 0 : volumePercent}
            aria-label="Volume audio game"
            onChange={(e) => {
              const nextVol = Number(e.target.value) / 100;
              audioEngine.setVolume(nextVol);
              if (nextVol > 0 && prefs.muted) {
                audioEngine.setMuted(false);
              }
            }}
            className="h-1.5 w-16 cursor-pointer accent-gold-400"
          />

          <div className="h-4 w-px bg-slate-700/80" aria-hidden="true" />

          <select
            aria-label="Pilih suara pelafalan Jepang"
            title="Pilih paket suara pelafalan bahasa Jepang"
            value={prefs.speechVoice}
            onChange={(e) => {
              audioEngine.setSpeechVoice(e.target.value as JapaneseVoicePack);
              if (!isMuted) {
                audioEngine.playSfx("click");
              }
            }}
            className="h-7 cursor-pointer rounded-lg border border-slate-700/80 bg-night-950 px-2 text-xs font-semibold text-gold-300 transition hover:border-gold-400/60 focus:border-gold-400 focus:outline-none"
          >
            {JAPANESE_VOICE_PACKS.map((pack) => (
              <option
                key={pack.id}
                value={pack.id}
                className="bg-night-950 text-slate-100"
              >
                {pack.shortLabel}
              </option>
            ))}
          </select>
        </>
      ) : null}
    </div>
  );
}
