import { HubClient } from "@/components/hub/HubClient";
import {
  getHubProgressBundle,
  requireCharacterPage,
} from "@/lib/character-service";
import { getGoalDashboardData, hasCharacterActivity } from "@/lib/goal-service";
import { EMPTY_EQUIPPED_COSMETICS } from "@/lib/mp-cosmetics";
import { getWeeklyRaidBoss } from "@/lib/mp-raid-rotation";
import { getRankByMmr } from "@/lib/mp-ranking";
import { getCharacterMultiplayerSummary } from "@/lib/mp-service";
import { getHubAccountBanner } from "@/lib/session-guard";
import { getEquippedBonuses } from "@/lib/shop-service";

interface HubPageProps {
  searchParams: Promise<{
    accountNotice?: string | string[];
    accountError?: string | string[];
    error?: string | string[];
  }>;
}

export default async function HubPage({ searchParams }: HubPageProps) {
  const { session, character } = await requireCharacterPage();
  const [params, bundle, bonuses, mpSummary, goalDashboard, isLegacyAccount] =
    await Promise.all([
      searchParams,
      getHubProgressBundle(character.id),
      getEquippedBonuses(character.id),
      getCharacterMultiplayerSummary(character.id).catch((err) => {
        console.error(
          "[HubPage] Gagal memuat ringkasan multiplayer (pastikan bun run db:push sudah dijalankan di Turso):",
          err,
        );
        return null;
      }),
      getGoalDashboardData(character.id),
      hasCharacterActivity(character.id),
    ]);
  const weeklyRaidBoss = getWeeklyRaidBoss();
  const fallbackRank = getRankByMmr(0);
  const accountBanner = getHubAccountBanner(
    params.accountNotice,
    params.error ?? params.accountError,
  );

  return (
    <HubClient
      userEmail={session.user.email}
      accountBanner={accountBanner}
      character={character}
      stageProgress={bundle.stageProgress}
      dojoSummary={bundle.dojoSummary}
      saveSlotCount={bundle.saveSlotCount}
      adventureLogCount={bundle.adventureLogCount}
      bonuses={bonuses}
      goalDashboard={goalDashboard}
      isLegacyAccount={isLegacyAccount}
      mpSummary={{
        honorTokens: mpSummary?.honorTokens ?? 0,
        rankName: mpSummary?.highestRank.name ?? fallbackRank.name,
        rankKanji: mpSummary?.highestRank.kanji ?? fallbackRank.kanji,
        rankBadgeClass:
          mpSummary?.highestRank.badgeClass ?? fallbackRank.badgeClass,
        weeklyBossName: weeklyRaidBoss.name,
        weeklyBossTitle: weeklyRaidBoss.title,
        cosmetics: mpSummary?.cosmetics ?? EMPTY_EQUIPPED_COSMETICS,
      }}
    />
  );
}
