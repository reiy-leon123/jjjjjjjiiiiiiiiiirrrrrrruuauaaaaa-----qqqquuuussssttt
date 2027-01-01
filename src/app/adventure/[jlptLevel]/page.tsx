import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdventureClient } from "@/components/game/AdventureClient";
import { adventureLogs, db, JLPT_LEVELS, stageProgress } from "@/db";
import {
  getOrInitEncounterState,
  parseActiveSkillBuff,
} from "@/lib/adventure-encounter";
import { requireCharacterPage } from "@/lib/character-service";
import { getHighestUnlockedStage } from "@/lib/combat";
import { getEquippedAuraColorHex } from "@/lib/mp-service";
import { getEquippedBonuses, getOwnedConsumables } from "@/lib/shop-service";
import { resolveAdventureAssetManifest } from "@/lib/sprite-manifest";
import { getStageBriefingData } from "@/lib/stage-curriculum";
import { parseJlptLevelParam } from "@/lib/validators";

export const dynamic = "force-dynamic";

interface AdventurePageProps {
  params: Promise<{ jlptLevel: string }>;
}

export default async function AdventureZonePage({
  params,
}: AdventurePageProps) {
  const { character } = await requireCharacterPage();
  const { jlptLevel: rawParam } = await params;
  const jlptLevel = parseJlptLevelParam(rawParam);

  if (!jlptLevel) {
    notFound();
  }

  let [stage] = await db
    .select()
    .from(stageProgress)
    .where(
      and(
        eq(stageProgress.characterId, character.id),
        eq(stageProgress.jlptLevel, jlptLevel),
      ),
    )
    .limit(1);

  if (!stage) {
    const [inserted] = await db
      .insert(stageProgress)
      .values({
        id: `sp-${randomUUID()}`,
        characterId: character.id,
        jlptLevel,
        currentStage: 1,
        lastCheckpoint: 0,
        highestCheckpoint: 0,
        currentHp: character.maxHp,
        updatedAt: Date.now(),
      })
      .returning();
    stage = inserted;
  }

  const highestUnlockedStage = Math.max(
    stage?.currentStage ?? 1,
    getHighestUnlockedStage(stage?.highestCheckpoint ?? 0),
  );

  const [
    manifest,
    bonuses,
    consumables,
    slashAuraColor,
    initialBriefing,
    encounterState,
    adventureLogSample,
  ] = await Promise.all([
    Promise.resolve(
      resolveAdventureAssetManifest(
        character.heroId ?? character.gender,
        jlptLevel,
      ),
    ),
    getEquippedBonuses(character.id),
    getOwnedConsumables(character.id),
    getEquippedAuraColorHex(character.id).catch((err) => {
      console.error("[AdventureZonePage] gagal memuat warna aura:", err);
      return null;
    }),
    getStageBriefingData({
      characterId: character.id,
      jlptLevel,
      stage: stage?.currentStage ?? 1,
      highestUnlockedStage,
    }),
    getOrInitEncounterState(
      character.id,
      jlptLevel,
      stage?.lastCheckpoint ?? 0,
    ),
    db
      .select({ id: adventureLogs.id })
      .from(adventureLogs)
      .where(eq(adventureLogs.characterId, character.id))
      .limit(1),
  ]);
  const showCombatQuickTip =
    !character.onboardingCombatTipDone && adventureLogSample.length === 0;

  return (
    <main className="mx-auto min-h-screen max-w-5xl px-3 py-2.5 sm:px-6 sm:py-3">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/hub"
          className="inline-flex items-center gap-2 rounded-xl border border-slate-800 bg-night-900 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-gold-400/60 hover:text-gold-400"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Kembali ke Hub Utama</span>
        </Link>

        <nav aria-label="Pilih zona JLPT" className="flex flex-wrap gap-1.5">
          {JLPT_LEVELS.map((lvl) => (
            <Link
              key={lvl}
              href={`/adventure/${lvl}`}
              className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                lvl === jlptLevel
                  ? "bg-crimson-600 text-white shadow-sm shadow-crimson-600/40"
                  : "border border-slate-800 bg-night-900 text-slate-300 hover:border-gold-400/50"
              }`}
            >
              {lvl}
            </Link>
          ))}
        </nav>
      </div>

      {stage ? (
        <AdventureClient
          character={character}
          initialStage={stage}
          jlptLevel={jlptLevel}
          manifest={manifest}
          initialBonuses={bonuses}
          initialConsumables={consumables}
          initialBriefing={initialBriefing}
          slashAuraColor={slashAuraColor}
          initialSpiritGauge={encounterState.spiritGauge}
          initialSkillBuff={parseActiveSkillBuff(
            encounterState.activeSkillBuffJson,
          )}
          showCombatQuickTip={showCombatQuickTip}
        />
      ) : null}
    </main>
  );
}
