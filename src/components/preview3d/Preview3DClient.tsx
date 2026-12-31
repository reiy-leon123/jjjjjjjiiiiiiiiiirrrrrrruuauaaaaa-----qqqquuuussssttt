"use client";

import {
  ArrowLeft,
  Bone,
  Box,
  Grid3X3,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { buildModel3DUrl, type Model3DEntry } from "@/lib/models-3d-url";
import type { LoadedModelInfo } from "./Model3DCanvas";

const Model3DCanvas = dynamic(
  () => import("./Model3DCanvas").then((mod) => mod.Model3DCanvas),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[460px] w-full items-center justify-center rounded-2xl border border-slate-800 bg-[#090d1c] text-sm text-slate-400 sm:h-[540px] lg:h-[600px]">
        Menyiapkan renderer 3D WebGL...
      </div>
    ),
  },
);

interface Preview3DClientProps {
  models: Model3DEntry[];
}

interface TransitionPreset {
  id: string;
  label: string;
  sequence: string[];
  accent: string;
}

const FF_TRANSITION_PRESETS: readonly TransitionPreset[] = [
  {
    id: "stance-victory",
    label: "Stance → Victory",
    sequence: ["fight_stance", "victory"],
    accent:
      "border-gold-400/50 bg-gold-500/10 text-gold-300 hover:bg-gold-500/20",
  },
  {
    id: "att-normal",
    label: "Attack Normal → Stance",
    sequence: ["att_normal", "fight_stance"],
    accent:
      "border-slate-700 bg-night-850 text-slate-200 hover:border-crimson-500/60",
  },
  {
    id: "att-crit",
    label: "Attack Crit → Stance",
    sequence: ["att_crit", "fight_stance"],
    accent:
      "border-slate-700 bg-night-850 text-slate-200 hover:border-crimson-500/60",
  },
  {
    id: "att-ultimate",
    label: "Ultimate → Stance",
    sequence: ["att_ultimate", "fight_stance"],
    accent:
      "border-crimson-500/50 bg-crimson-500/10 text-rose-200 hover:bg-crimson-500/20",
  },
  {
    id: "dodge",
    label: "Dodge → Stance",
    sequence: ["dodge", "fight_stance"],
    accent:
      "border-slate-700 bg-night-850 text-slate-200 hover:border-sky-400/60",
  },
  {
    id: "hit",
    label: "Hit → Stance",
    sequence: ["hit", "fight_stance"],
    accent:
      "border-slate-700 bg-night-850 text-slate-200 hover:border-amber-400/60",
  },
  {
    id: "step-back",
    label: "Step Back → Stance",
    sequence: ["step_back", "fight_stance"],
    accent:
      "border-slate-700 bg-night-850 text-slate-200 hover:border-sky-400/60",
  },
];

function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return "R2 / Eksternal";
  if (bytes >= 1_048_576) return `${(bytes / 1_048_576).toFixed(2)} MB`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

export function Preview3DClient({ models }: Preview3DClientProps) {
  const [selectedId, setSelectedId] = useState(models[0]?.id ?? "");
  const [useLocalFallback, setUseLocalFallback] = useState(false);
  const [modelInfo, setModelInfo] = useState<LoadedModelInfo | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeClip, setActiveClip] = useState<string | null>(null);
  const [sequence, setSequence] = useState<string[] | null>(null);
  const [playbackNonce, setPlaybackNonce] = useState(0);
  const [loopMode, setLoopMode] = useState<"repeat" | "once">("repeat");
  const [speed, setSpeed] = useState(1);
  const [paused, setPaused] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [currentDuration, setCurrentDuration] = useState(0);
  const [playingClipName, setPlayingClipName] = useState("");
  const [scrubTime, setScrubTime] = useState<number | null>(null);
  const [showGrid, setShowGrid] = useState(true);
  const [showSkeleton, setShowSkeleton] = useState(false);
  const [wireframe, setWireframe] = useState(false);
  const [resetCameraNonce, setResetCameraNonce] = useState(0);

  const selectedModel = useMemo(
    () => models.find((m) => m.id === selectedId) ?? models[0],
    [models, selectedId],
  );
  const primaryUrl = selectedModel ? buildModel3DUrl(selectedModel) : "";
  const localFallbackUrl = selectedModel
    ? buildModel3DUrl(selectedModel, { forceLocal: true })
    : "";
  const modelUrl = useLocalFallback ? localFallbackUrl : primaryUrl;

  const availableClipSet = useMemo(
    () => new Set((modelInfo?.clips ?? []).map((c) => c.name)),
    [modelInfo],
  );

  const handleLoaded = useCallback((info: LoadedModelInfo) => {
    setLoadError(null);
    setModelInfo(info);
    const preferred = info.clips.some((c) => c.name === "fight_stance")
      ? "fight_stance"
      : (info.clips[0]?.name ?? null);
    setActiveClip(preferred);
    setPlayingClipName(preferred ?? "");
    setSequence(null);
  }, []);

  const handleError = useCallback(
    (message: string) => {
      if (
        !useLocalFallback &&
        localFallbackUrl &&
        primaryUrl !== localFallbackUrl
      ) {
        setUseLocalFallback(true);
        setLoadError(null);
        return;
      }
      setLoadError(message);
    },
    [useLocalFallback, primaryUrl, localFallbackUrl],
  );

  const handleTimeUpdate = useCallback(
    (time: number, duration: number, clipName: string) => {
      setCurrentTime(time);
      setCurrentDuration(duration);
      if (clipName) setPlayingClipName(clipName);
    },
    [],
  );

  function handleSelectModel(nextId: string) {
    setSelectedId(nextId);
    setUseLocalFallback(false);
    setModelInfo(null);
    setLoadError(null);
    setActiveClip(null);
    setSequence(null);
    setScrubTime(null);
    setCurrentTime(0);
    setCurrentDuration(0);
  }

  function handlePlayClip(name: string) {
    setSequence(null);
    setActiveClip(name);
    setPlayingClipName(name);
    setScrubTime(null);
    setPaused(false);
    setPlaybackNonce((n) => n + 1);
  }

  function handleRunPreset(preset: TransitionPreset) {
    const valid = preset.sequence.filter((name) => availableClipSet.has(name));
    if (valid.length === 0) return;
    setActiveClip(valid[0] ?? null);
    setSequence(valid);
    setPlayingClipName(valid[0] ?? "");
    setScrubTime(null);
    setPaused(false);
    setPlaybackNonce((n) => n + 1);
  }

  function handleScrub(value: number) {
    setPaused(true);
    setCurrentTime(value);
    setScrubTime(value);
  }

  return (
    <div className="mx-auto min-h-screen max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800/80 pb-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-gold-400/40 bg-gold-500/10">
            <Box className="h-5 w-5 text-gold-400" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-extrabold tracking-tight text-slate-50">
                Lab Preview 3D
              </h1>
              <span className="rounded-full border border-gold-400/40 bg-gold-500/10 px-2 py-0.5 text-[11px] font-semibold text-gold-300">
                Three.js · glTF WebP
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Inspeksi model terkompresi, pose silang tangan, dan transisi
              combat gaya Final Fantasy.
            </p>
          </div>
        </div>

        <Link
          href="/hub"
          className="inline-flex items-center gap-2 rounded-xl border border-slate-700/80 bg-night-900 px-3.5 py-2 text-sm font-medium text-slate-200 transition hover:border-gold-400/60 hover:text-gold-300"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali ke Hub
        </Link>
      </header>

      <main className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        {/* Kolom Kiri: Viewport 3D */}
        <section className="space-y-3">
          <div className="relative">
            {selectedModel ? (
              <Model3DCanvas
                modelUrl={modelUrl}
                activeClip={activeClip}
                playbackNonce={playbackNonce}
                sequence={sequence}
                loopMode={loopMode}
                speed={speed}
                paused={paused}
                scrubTime={scrubTime}
                showGrid={showGrid}
                showSkeleton={showSkeleton}
                wireframe={wireframe}
                resetCameraNonce={resetCameraNonce}
                onLoaded={handleLoaded}
                onError={handleError}
                onTimeUpdate={handleTimeUpdate}
              />
            ) : (
              <div className="flex h-[460px] items-center justify-center rounded-2xl border border-slate-800 bg-[#090d1c] text-sm text-slate-400">
                Belum ada model 3D yang tersedia.
              </div>
            )}

            {/* Overlay Info Teknis Ringkas */}
            <div className="pointer-events-none absolute top-3 left-3 flex flex-wrap gap-1.5">
              <span className="rounded-lg border border-slate-700/80 bg-night-950/80 px-2.5 py-1 text-[11px] font-semibold text-gold-300 backdrop-blur">
                Klip: {playingClipName || "-"}
              </span>
              {modelInfo ? (
                <>
                  <span className="rounded-lg border border-slate-700/80 bg-night-950/80 px-2.5 py-1 text-[11px] text-slate-200 backdrop-blur">
                    {modelInfo.triangleCount.toLocaleString("id-ID")} tris
                  </span>
                  <span className="rounded-lg border border-slate-700/80 bg-night-950/80 px-2.5 py-1 text-[11px] text-slate-200 backdrop-blur">
                    {modelInfo.boneCount} bones
                  </span>
                  <span className="rounded-lg border border-slate-700/80 bg-night-950/80 px-2.5 py-1 text-[11px] text-slate-200 backdrop-blur">
                    {modelInfo.boundingHeight.toFixed(2)} m
                  </span>
                </>
              ) : null}
              <span className="rounded-lg border border-slate-700/80 bg-night-950/80 px-2.5 py-1 text-[11px] text-slate-300 backdrop-blur">
                {formatBytes(selectedModel?.sizeBytes)}
              </span>
              {useLocalFallback ? (
                <span className="rounded-lg border border-amber-400/40 bg-amber-500/15 px-2.5 py-1 text-[11px] font-medium text-amber-200 backdrop-blur">
                  Fallback lokal
                </span>
              ) : null}
            </div>

            <button
              type="button"
              onClick={() => setResetCameraNonce((n) => n + 1)}
              className="absolute right-3 bottom-3 inline-flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-night-950/85 px-3 py-1.5 text-xs font-medium text-slate-200 backdrop-blur transition hover:border-gold-400/60 hover:text-gold-300"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Kamera
            </button>
          </div>

          {loadError ? (
            <div className="rounded-xl border border-crimson-500/40 bg-crimson-500/10 px-4 py-3 text-sm text-rose-200">
              Gagal memuat model 3D: {loadError}
            </div>
          ) : (
            <p className="text-xs text-slate-400">
              Seret mouse/sentuh untuk memutar kamera, scroll/cubit untuk zoom,
              dan klik kanan untuk menggeser.
            </p>
          )}
        </section>

        {/* Kolom Kanan: Panel Kontrol */}
        <aside className="space-y-4">
          {/* Pemilih Model */}
          <div className="rounded-2xl border border-slate-800 bg-night-900 p-4">
            <label
              htmlFor="model-3d-select"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-400"
            >
              Model Karakter / Aset
            </label>
            <select
              id="model-3d-select"
              value={selectedId}
              onChange={(e) => handleSelectModel(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-night-950 px-3 py-2 text-sm text-slate-100 focus:border-gold-400 focus:outline-none"
            >
              {models.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label} ({formatBytes(m.sizeBytes)})
                </option>
              ))}
            </select>
          </div>

          {/* Tes Transisi FF-Style */}
          <div className="rounded-2xl border border-slate-800 bg-night-900 p-4">
            <div className="mb-3 flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-gold-400" />
              <h2 className="text-sm font-bold text-slate-100">
                Tes Transisi FF-Style
              </h2>
            </div>
            <div className="grid grid-cols-1 gap-2">
              {FF_TRANSITION_PRESETS.map((preset) => {
                const disabled = !preset.sequence.every((name) =>
                  availableClipSet.has(name),
                );
                return (
                  <button
                    key={preset.id}
                    type="button"
                    disabled={disabled}
                    onClick={() => handleRunPreset(preset)}
                    className={`rounded-xl border px-3 py-2 text-left text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${preset.accent}`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Kontrol Pemutaran & Timeline */}
          <div className="space-y-3 rounded-2xl border border-slate-800 bg-night-900 p-4">
            <h2 className="text-sm font-bold text-slate-100">
              Pemutaran & Inspeksi
            </h2>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setScrubTime(null);
                  setPaused((p) => !p);
                }}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-gold-400/50 bg-gold-500/15 px-3 py-2 text-xs font-semibold text-gold-300 transition hover:bg-gold-500/25"
              >
                {paused ? (
                  <>
                    <Play className="h-3.5 w-3.5" />
                    Putar
                  </>
                ) : (
                  <>
                    <Pause className="h-3.5 w-3.5" />
                    Jeda
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() =>
                  setLoopMode((m) => (m === "repeat" ? "once" : "repeat"))
                }
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-night-950 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:border-slate-500"
              >
                <Repeat className="h-3.5 w-3.5" />
                {loopMode === "repeat" ? "Loop" : "Sekali"}
              </button>
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between text-xs text-slate-400">
                <label htmlFor="timeline-scrub">Timeline</label>
                <span>
                  {currentTime.toFixed(2)}s / {currentDuration.toFixed(2)}s
                </span>
              </div>
              <input
                id="timeline-scrub"
                type="range"
                min={0}
                max={Math.max(currentDuration, 0.01)}
                step={0.01}
                value={Math.min(currentTime, Math.max(currentDuration, 0.01))}
                onChange={(e) => handleScrub(Number(e.target.value))}
                className="w-full accent-amber-400"
              />
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between text-xs text-slate-400">
                <label htmlFor="speed-slider">Kecepatan Putar</label>
                <span>{speed.toFixed(2)}×</span>
              </div>
              <input
                id="speed-slider"
                type="range"
                min={0.25}
                max={2}
                step={0.05}
                value={speed}
                onChange={(e) => setSpeed(Number(e.target.value))}
                className="w-full accent-rose-500"
              />
            </div>

            <div className="grid grid-cols-3 gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowGrid((v) => !v)}
                className={`inline-flex items-center justify-center gap-1 rounded-xl border px-2 py-1.5 text-[11px] font-semibold transition ${
                  showGrid
                    ? "border-gold-400/60 bg-gold-500/15 text-gold-300"
                    : "border-slate-700 bg-night-950 text-slate-400"
                }`}
              >
                <Grid3X3 className="h-3.5 w-3.5" />
                Grid
              </button>
              <button
                type="button"
                onClick={() => setShowSkeleton((v) => !v)}
                className={`inline-flex items-center justify-center gap-1 rounded-xl border px-2 py-1.5 text-[11px] font-semibold transition ${
                  showSkeleton
                    ? "border-gold-400/60 bg-gold-500/15 text-gold-300"
                    : "border-slate-700 bg-night-950 text-slate-400"
                }`}
              >
                <Bone className="h-3.5 w-3.5" />
                Tulang
              </button>
              <button
                type="button"
                onClick={() => setWireframe((v) => !v)}
                className={`inline-flex items-center justify-center gap-1 rounded-xl border px-2 py-1.5 text-[11px] font-semibold transition ${
                  wireframe
                    ? "border-gold-400/60 bg-gold-500/15 text-gold-300"
                    : "border-slate-700 bg-night-950 text-slate-400"
                }`}
              >
                Wireframe
              </button>
            </div>
          </div>

          {/* Daftar Klip Animasi */}
          <div className="rounded-2xl border border-slate-800 bg-night-900 p-4">
            <h2 className="mb-3 text-sm font-bold text-slate-100">
              Semua Klip ({modelInfo?.clips.length ?? 0})
            </h2>
            {modelInfo ? (
              <div className="flex flex-wrap gap-1.5">
                {modelInfo.clips.map((clip) => {
                  const isActive = playingClipName === clip.name;
                  return (
                    <button
                      key={clip.name}
                      type="button"
                      onClick={() => handlePlayClip(clip.name)}
                      className={`rounded-xl border px-2.5 py-1.5 text-xs font-medium transition ${
                        isActive
                          ? "border-gold-400/70 bg-gold-500/20 text-gold-200"
                          : "border-slate-700/80 bg-night-950 text-slate-300 hover:border-slate-500"
                      }`}
                    >
                      <span>{clip.name}</span>
                      <span className="ml-1.5 text-[10px] text-slate-400">
                        {clip.duration.toFixed(2)}s
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-slate-400">Memuat daftar klip...</p>
            )}
          </div>
        </aside>
      </main>
    </div>
  );
}
