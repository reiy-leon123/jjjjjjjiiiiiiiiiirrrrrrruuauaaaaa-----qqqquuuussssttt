"use client";

import {
  AlertCircle,
  CheckCircle2,
  Mic,
  MicOff,
  RefreshCw,
  Volume2,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { audioEngine } from "@/lib/audio";
import type { DojoLessonDTO } from "@/lib/dojo-service";
import {
  evaluatePronunciation,
  type PronunciationResult,
} from "@/lib/pronunciation";

interface BrowserSpeechRecognitionAlternative {
  transcript: string;
  confidence: number;
}

interface BrowserSpeechRecognitionResult {
  readonly length: number;
  [index: number]: BrowserSpeechRecognitionAlternative;
}

interface BrowserSpeechRecognitionEvent {
  results: {
    readonly length: number;
    [index: number]: BrowserSpeechRecognitionResult;
  };
}

interface BrowserSpeechRecognitionErrorEvent {
  error: string;
}

interface BrowserSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((event: BrowserSpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => BrowserSpeechRecognition;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

interface PronunciationPracticeProps {
  lesson: DojoLessonDTO;
}

export function PronunciationPractice({ lesson }: PronunciationPracticeProps) {
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);

  const [supported, setSupported] = useState<boolean | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [result, setResult] = useState<PronunciationResult | null>(null);
  const [micError, setMicError] = useState<string | null>(null);

  useEffect(() => {
    setSupported(getSpeechRecognitionCtor() !== null);
  }, []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: reset evaluasi saat berpindah kartu
  useEffect(() => {
    if (recognitionRef.current) {
      recognitionRef.current.abort();
      recognitionRef.current = null;
    }
    setIsListening(false);
    setResult(null);
    setMicError(null);

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.abort();
        recognitionRef.current = null;
      }
    };
  }, [lesson.id]);

  function stopListening() {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Abaikan jika sudah berhenti
      }
    }
    setIsListening(false);
  }

  function startListening() {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setSupported(false);
      return;
    }

    if (recognitionRef.current) {
      recognitionRef.current.abort();
      recognitionRef.current = null;
    }

    setResult(null);
    setMicError(null);

    const recognition = new Ctor();
    recognition.lang = "ja-JP";
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.maxAlternatives = 5;

    recognition.onresult = (event) => {
      const transcripts: string[] = [];
      for (let i = 0; i < event.results.length; i += 1) {
        const res = event.results[i];
        if (!res) continue;
        for (let j = 0; j < res.length; j += 1) {
          const alt = res[j];
          if (alt?.transcript) transcripts.push(alt.transcript);
        }
      }

      const evaluation = evaluatePronunciation(transcripts, lesson);
      setResult(evaluation);
      if (evaluation.verdict === "perfect") {
        audioEngine.playSfx("correct");
      } else {
        audioEngine.playSfx("wrong");
      }
    };

    recognition.onerror = (event) => {
      setIsListening(false);
      if (
        event.error === "not-allowed" ||
        event.error === "service-not-allowed"
      ) {
        setMicError(
          "Izin mikrofon ditolak. Aktifkan izin mikrofon di browser untuk latihan pengucapan.",
        );
      } else if (event.error === "no-speech") {
        setMicError("Tidak ada suara terdeteksi. Coba ucapkan lebih jelas.");
      } else if (event.error === "audio-capture") {
        setMicError("Mikrofon tidak ditemukan pada perangkat ini.");
      } else if (event.error !== "aborted") {
        setMicError("Gagal mengenali suara. Coba ulangi beberapa saat lagi.");
      }
    };

    recognition.onend = () => {
      setIsListening(false);
      recognitionRef.current = null;
    };

    recognitionRef.current = recognition;
    setIsListening(true);
    try {
      recognition.start();
    } catch {
      setIsListening(false);
      recognitionRef.current = null;
      setMicError("Mikrofon sedang sibuk. Coba tekan sekali lagi.");
    }
  }

  return (
    <div className="rounded-2xl border border-violet-500/30 bg-violet-500/10 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-violet-300 uppercase">
          {supported === false ? (
            <MicOff className="h-4 w-4" />
          ) : (
            <Mic className="h-4 w-4" />
          )}
          <span>
            {supported === false ? "Mode Shadowing" : "Latihan Pengucapan"}
          </span>
        </div>
        <button
          type="button"
          onClick={() =>
            audioEngine.speakJapanese(lesson.speechText, lesson.audioUrl, {
              rate: 1,
            })
          }
          className="inline-flex items-center gap-1 rounded-lg border border-violet-400/35 bg-night-950/70 px-2 py-1 text-[11px] font-medium text-violet-200 transition hover:border-violet-300"
        >
          <Volume2 className="h-3 w-3" />
          <span>Contoh</span>
        </button>
      </div>

      {supported === false ? (
        <div className="mt-2.5 space-y-2 text-xs leading-relaxed text-violet-100/90">
          <p>
            Browser ini belum mendukung pengenalan suara Jepang (`ja-JP`).
            Gunakan metode <strong>Shadowing</strong> berikut:
          </p>
          <ol className="list-decimal space-y-1 pl-4 text-violet-200">
            <li>Putar audio lambat (0.7×) dan perhatikan irama bunyinya.</li>
            <li>Tirukan dengan suara lantang sebanyak 3 kali.</li>
            <li>Putar audio normal (1×) untuk menyamakan tempo.</li>
          </ol>
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={() =>
                audioEngine.speakJapanese(lesson.speechText, lesson.audioUrl, {
                  rate: 0.7,
                })
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-violet-400/45 bg-night-950/80 px-3 py-1.5 text-xs font-semibold text-violet-200 transition hover:border-violet-300"
            >
              <Volume2 className="h-3.5 w-3.5" />
              <span>1. Putar Lambat (0.7×)</span>
            </button>
            <button
              type="button"
              onClick={() =>
                audioEngine.speakJapanese(lesson.speechText, lesson.audioUrl, {
                  rate: 1,
                })
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-gold-400/45 bg-night-950/80 px-3 py-1.5 text-xs font-semibold text-gold-300 transition hover:border-gold-400"
            >
              <Volume2 className="h-3.5 w-3.5" />
              <span>2. Putar Normal (1×)</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-2.5 space-y-2.5">
          <p className="text-xs text-violet-100/90">
            Tekan tombol lalu ucapkan{" "}
            <strong className="text-gold-300">{lesson.reading}</strong> dengan
            jelas dalam bahasa Jepang.
          </p>

          <button
            type="button"
            disabled={supported === null}
            onClick={() => (isListening ? stopListening() : startListening())}
            className={`inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold transition disabled:opacity-50 ${
              isListening
                ? "border-rose-400/70 bg-rose-500/20 text-rose-100"
                : "border-violet-400/60 bg-violet-500/20 text-violet-100 hover:bg-violet-500/30"
            }`}
          >
            <Mic className={`h-4 w-4 ${isListening ? "animate-pulse" : ""}`} />
            <span>
              {isListening
                ? "Mendengarkan... (Klik untuk stop)"
                : result
                  ? "Coba Ucapkan Lagi"
                  : "Coba Ucapkan"}
            </span>
          </button>

          {micError ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-100"
            >
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
              <span>{micError}</span>
            </div>
          ) : null}

          {result ? (
            <div
              role="status"
              className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-xs ${
                result.verdict === "perfect"
                  ? "border-emerald-500/45 bg-emerald-500/15 text-emerald-100"
                  : result.verdict === "close"
                    ? "border-amber-500/45 bg-amber-500/15 text-amber-100"
                    : "border-rose-500/45 bg-rose-500/15 text-rose-100"
              }`}
            >
              {result.verdict === "perfect" ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
              ) : (
                <RefreshCw className="mt-0.5 h-4 w-4 shrink-0 text-current" />
              )}
              <span>{result.message}</span>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
