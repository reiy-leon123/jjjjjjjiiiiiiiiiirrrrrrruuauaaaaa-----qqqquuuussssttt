import type { GhostOpponentProfile } from "../types";

export interface SimulatedGhostAnswer {
  selectedIndex: 0 | 1 | 2 | 3;
  answerMs: number;
}

/**
 * Mensimulasikan jawaban Shadow/Ghost Opponent untuk 1 ronde Versus.
 * Selalu Web-standard tanpa impor `cloudflare:workers` agar dapat diuji `bun test`.
 */
export function simulateGhostRoundAnswer(params: {
  ghost: GhostOpponentProfile;
  roundIndex: number;
  correctIndex: 0 | 1 | 2 | 3;
  timeLimitMs: number;
  rng?: () => number;
}): SimulatedGhostAnswer {
  const rng = params.rng ?? Math.random;
  const timings = params.ghost.roundTimings;
  const fallback = { correct: true, answerMs: 4200 };
  const timing =
    timings.length > 0
      ? (timings[Math.abs(params.roundIndex) % timings.length] ?? fallback)
      : fallback;

  const jitter = Math.round((rng() - 0.5) * 300);
  const maxMs = Math.max(950, params.timeLimitMs - 250);
  const answerMs = Math.max(
    900,
    Math.min(maxMs, Math.round(timing.answerMs + jitter)),
  );

  if (timing.correct) {
    return { selectedIndex: params.correctIndex, answerMs };
  }

  const wrongIndices = ([0, 1, 2, 3] as const).filter(
    (idx) => idx !== params.correctIndex,
  );
  const pick = Math.min(
    wrongIndices.length - 1,
    Math.max(0, Math.floor(rng() * wrongIndices.length)),
  );
  return {
    selectedIndex:
      wrongIndices[pick] ?? (((params.correctIndex + 1) % 4) as 0 | 1 | 2 | 3),
    answerMs,
  };
}
